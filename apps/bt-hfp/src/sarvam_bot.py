"""
Sarvam AI powered voice conversation bot for NeuroShield.

When active, listens to the remote caller via Sarvam STT,
generates a response using Sarvam Chat API, and speaks it back via Sarvam TTS.

Flow:  incoming PCM audio → Sarvam STT → Sarvam Chat → Sarvam TTS → SCO TX
"""
from __future__ import annotations

import base64
import io
import logging
import os
import subprocess
import tempfile
import threading
import time
import wave
from typing import Callable, Optional

logger = logging.getLogger(__name__)

# How much audio (in seconds) to accumulate before sending for STT
LISTEN_DURATION = 1.5

# Minimum audio bytes before attempting STT (~0.3s)
MIN_AUDIO_BYTES = 4800

# Bot speaker
SPEAKER = "shubh"

# Sarvam API model IDs
TTS_MODEL = "bulbul:v3"
STT_MODEL = "saaras:v3"
CHAT_MODEL = "sarvam-105b"
TARGET_LANG = "hi-IN"

# NeuroShield system prompt
SYSTEM_PROMPT = """You are NeuroShield AI, a helpful health assistant for the NeuroShield project.

About NeuroShield:
- NeuroShield is a portable, AI-driven neurological screening system for early detection of Schizophrenia (SCZ) and Alzheimer's Disease (AD)
- It uses a single EEG channel recorded via ESP32 + BioAmp EXG Pill hardware (costs under ₹1,500)
- A multi-output deep learning model (CNN-LSTM) analyzes EEG signals and produces risk scores for both conditions
- The system includes a React Native mobile app with BLE connectivity and role-based authentication (caregiver/patient)
- It supports Hindi and other Indian languages via Bluetooth HFP voice integration with Sarvam AI

Your role:
- Answer health-related questions in simple, clear language (Hindi preferred)
- Explain how NeuroShield works when asked
- Provide general information about neurological health, EEG, and brain health
- Be empathetic, professional, and reassuring
- Keep responses concise (2-3 sentences) for voice conversation
- If you don't know something, say so honestly
- Never provide medical diagnoses - always recommend consulting a doctor

Respond in the same language the user speaks. Keep responses short and suitable for voice."""


class SarvamBot:
    """
    Manages a conversational bot loop:
      listen → transcribe (Sarvam STT) → respond (Sarvam Chat) → speak (Sarvam TTS) → loop
    """

    def __init__(
        self,
        send_pcm: Callable[[bytes], int],
        on_status: Optional[Callable[[str], None]] = None,
        sample_rate: int = 16000,
        greeting: Optional[str] = None,
        system_prompt: Optional[str] = None,
        language: str = "hi",
    ):
        self.send_pcm = send_pcm
        self.on_status = on_status
        self.sample_rate = sample_rate
        self.sample_width = 2
        self.channels = 1
        self.language = language
        self.target_lang = f"{language}-IN"

        self.running = False
        self._thread: Optional[threading.Thread] = None

        # Audio buffer (locked)
        self._audio_buffer = bytearray()
        self._lock = threading.Lock()

        # Bot is speaking — don't collect audio while speaking
        self._speaking = threading.Event()

        # Sarvam client (lazy)
        self._client = None

        # Conversation history for multi-turn chat
        self._chat_history: list[dict] = []

        # System prompt
        self._system_prompt = system_prompt or SYSTEM_PROMPT
        # Greeting text (can be overridden)
        self._greeting_text = greeting or (
            "नमस्ते! मैं NeuroShield AI सहायक हूँ। "
            "मैं आपके स्वास्थ्य संबंधी सवालों में मदद के लिए यहाँ हूँ। "
            "कृपया बोलिए।"
        )

        # Greeting already spoken
        self._greeted = False

    # ── Public API ────────────────────────────────────────────────────────────

    def start(self):
        """Start the bot conversation loop."""
        self.running = True
        self._speaking.clear()
        self._greeted = False
        self._chat_history = []

        self._status("Bot starting...")
        self._thread = threading.Thread(
            target=self._run, daemon=True, name="sarvam-bot"
        )
        self._thread.start()

    def stop(self):
        """Stop the bot."""
        self.running = False
        if self._thread:
            self._thread.join(timeout=4)
            self._thread = None
        with self._lock:
            self._audio_buffer.clear()
        self._status("Bot stopped")

    def feed_audio(self, pcm_data: bytes):
        """Feed decoded PCM audio (from bridge RX loop). Called from any thread."""
        if not self.running or self._speaking.is_set():
            return
        with self._lock:
            self._audio_buffer.extend(pcm_data)

    @property
    def is_speaking(self) -> bool:
        return self._speaking.is_set()

    # ── Internal runner ──────────────────────────────────────────────────────

    def _run(self):
        """Main loop: listen → transcribe → respond → speak → repeat."""

        # Small delay then greet
        time.sleep(0.3)
        self._speak(self._greeting_text)
        self._greeted = True

        chunk_bytes = int(self.sample_rate * 2 * LISTEN_DURATION)

        while self.running:
            # Wait until we have enough audio
            audio = self._collect_audio(chunk_bytes)
            if not audio:
                continue

            # Transcribe
            text = self._transcribe(audio)
            if not text:
                continue

            self._status(f"🧑 You: {text}")

            # Generate response
            response = self._generate_response(text)
            if not response:
                continue

            self._status(f"🤖 Bot: {response}")

            # Speak response
            self._speak(response)

    def _collect_audio(self, target_bytes: int) -> Optional[bytes]:
        """
        Block until buffer reaches target size or silence is detected.
        Returns the audio chunk (or None if interrupted).
        """
        last_size = 0
        silent_since: Optional[float] = None

        while self.running:
            with self._lock:
                buf_len = len(self._audio_buffer)

            if buf_len >= target_bytes:
                with self._lock:
                    chunk = bytes(self._audio_buffer)
                    self._audio_buffer.clear()
                return chunk

            # Silence detection: if buffer stopped growing, transcribe early
            if buf_len == last_size:
                if silent_since is None:
                    silent_since = time.monotonic()
                elif (
                    time.monotonic() - silent_since >= 0.8
                    and buf_len >= MIN_AUDIO_BYTES
                ):
                    with self._lock:
                        chunk = bytes(self._audio_buffer)
                        self._audio_buffer.clear()
                    return chunk
            else:
                silent_since = None
                last_size = buf_len

            time.sleep(0.02)

        return None

    # ── STT ───────────────────────────────────────────────────────────────────

    def _transcribe(self, audio_data: bytes) -> Optional[str]:
        """Transcribe PCM audio via Sarvam STT API."""
        if len(audio_data) < MIN_AUDIO_BYTES:
            return None

        try:
            client = self._get_client()

            # Write PCM to a temp WAV file (Sarvam STT expects a file)
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
                wav_path = f.name
                with wave.open(f, "wb") as wf:
                    wf.setnchannels(self.channels)
                    wf.setsampwidth(self.sample_width)
                    wf.setframerate(self.sample_rate)
                    wf.writeframes(audio_data)

            logger.debug("STT transcribing %d bytes via %s...", len(audio_data), wav_path)

            with open(wav_path, "rb") as f:
                response = client.speech_to_text.transcribe(
                    file=f,
                    model=STT_MODEL,
                    mode="transcribe",
                )

            # Clean up temp file
            try:
                os.unlink(wav_path)
            except OSError:
                pass

            return response.transcript if response and response.transcript else None

        except Exception as e:
            logger.error("Sarvam STT error: %s", e)
            return None

    # ── Bot response logic ────────────────────────────────────────────────────

    def _generate_response(self, text: str) -> Optional[str]:
        """
        Generate a response using Sarvam Chat API with conversation history.
        Falls back to simple responses if API fails.
        """
        try:
            client = self._get_client()

            # Add user message to history
            self._chat_history.append({"role": "user", "content": text})

            # Keep history manageable (last 10 turns)
            if len(self._chat_history) > 20:
                self._chat_history = self._chat_history[-20:]

            response = client.chat.completions(
                model=CHAT_MODEL,
                messages=[
                    {"role": "system", "content": self._system_prompt},
                    *self._chat_history,
                ],
                max_tokens=150,
                temperature=0.7,
            )

            if response and response.choices:
                assistant_text = response.choices[0].message.content
                if assistant_text:
                    # Add assistant response to history
                    self._chat_history.append({"role": "assistant", "content": assistant_text})
                    return assistant_text.strip()

            return None

        except Exception as e:
            logger.error("Sarvam Chat error: %s", e)
            # Fallback to simple response
            return self._fallback_response(text)

    def _fallback_response(self, text: str) -> str:
        """Simple fallback response when Chat API fails."""
        text_lower = text.lower()

        if any(g in text_lower for g in ["नमस्ते", "नमस्कार", "हैलो", "hello", "hi"]):
            return "नमस्ते! मैं NeuroShield AI हूँ। आप कैसे हैं?"

        if any(g in text_lower for g in ["धन्यवाद", "शुक्रिया", "thanks", "thank you"]):
            return "आपका स्वागत है! क्या कोई और सवाल है?"

        if any(g in text_lower for g in ["अलविदा", "bye", "गुडबाय"]):
            return "अलविदा! फिर मिलेंगे।"

        return "मैं समझ गया। कृपया और बताइए।"

    # ── TTS ───────────────────────────────────────────────────────────────────

    def _speak(self, text: str):
        """Convert text to speech and play through SCO TX."""
        if not text:
            return

        self._speaking.set()
        try:
            pcm = self._text_to_pcm(text)
            if pcm:
                logger.debug("Bot speaking %d bytes PCM", len(pcm))
                self.send_pcm(pcm)
        except Exception as e:
            logger.error("Bot speak error: %s", e)
        finally:
            self._speaking.clear()

    def _text_to_pcm(self, text: str) -> Optional[bytes]:
        """Convert text to PCM audio via Sarvam TTS + ffmpeg."""
        try:
            client = self._get_client()

            response = client.text_to_speech.convert(
                model=TTS_MODEL,
                text=text,
                language_code=self.target_lang,
                speaker=SPEAKER,
                output_audio_codec="wav",
                speech_sample_rate=self.sample_rate,
            )

            if not response or not response.audios:
                logger.error("TTS returned no audio")
                return None

            # response.audios is List[str] of base64-encoded WAV audio
            audio_data = base64.b64decode(response.audios[0])

            # Convert to raw PCM via ffmpeg
            return self._convert_to_pcm(audio_data)

        except Exception as e:
            logger.error("Sarvam TTS error: %s", e)
            return None

    def _convert_to_pcm(self, audio_data: bytes) -> Optional[bytes]:
        """Convert any audio format to s16le PCM at the correct sample rate."""
        try:
            proc = subprocess.run(
                [
                    "ffmpeg", "-y", "-i", "pipe:0",
                    "-ar", str(self.sample_rate),
                    "-ac", "1",
                    "-sample_fmt", "s16",
                    "-f", "s16le",
                    "pipe:1",
                ],
                input=audio_data,
                capture_output=True,
                timeout=30,
            )
            if proc.returncode == 0 and proc.stdout:
                return proc.stdout
            logger.warning(
                "ffmpeg PCM conversion failed: %s", proc.stderr.decode(errors="replace")[:200]
            )
            return None
        except FileNotFoundError:
            logger.error("ffmpeg not found — install ffmpeg to use TTS")
            return None
        except subprocess.TimeoutExpired:
            logger.error("ffmpeg timed out")
            return None

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _get_client(self):
        if self._client is None:
            from sarvamai import SarvamAI

            api_key = os.environ.get("SARVAM_API_KEY")
            if not api_key:
                raise RuntimeError(
                    "SARVAM_API_KEY environment variable not set. "
                    "Set it before running: export SARVAM_API_KEY=your_key_here"
                )
            self._client = SarvamAI(api_subscription_key=api_key)
        return self._client

    def _status(self, msg: str):
        """Log and optionally display a status message."""
        logger.info("[Bot] %s", msg)
        if self.on_status:
            self.on_status(msg)
