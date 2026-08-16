"""
Speech-to-text for incoming call audio.

Transcribes PCM audio using SpeechRecognition (Google free STT API).
Accumulates audio in sliding windows and transcribes in background threads.
"""
from __future__ import annotations

import io
import logging
import threading
import wave
from typing import Callable, Optional

logger = logging.getLogger(__name__)

# Transcribe every N seconds of audio
CHUNK_DURATION = 3.0  # seconds

# Minimum PCM data to attempt transcription (~0.5s)
MIN_CHUNK_BYTES = 4000

# Lazy-imported speech_recognition module reference (set on first use)
_sr = None


def _get_sr():
    """Import speech_recognition once and cache the module reference."""
    global _sr
    if _sr is None:
        import speech_recognition as _sr_mod
        _sr = _sr_mod
    return _sr


class SpeechTranscriber:
    """
    Accumulates PCM audio and periodically transcribes it.
    Call feed() with decoded PCM data; transcriptions come back via callback.
    """

    def __init__(
        self,
        *,
        sample_rate: int = 16000,
        channels: int = 1,
        sample_width: int = 2,  # s16le
        on_transcription: Optional[Callable[[str], None]] = None,
        on_error: Optional[Callable[[str], None]] = None,
    ):
        self.sample_rate = sample_rate
        self.channels = channels
        self.sample_width = sample_width

        self.on_transcription = on_transcription
        self.on_error = on_error

        self._buffer = bytearray()
        self._chunk_bytes = int(sample_rate * sample_width * channels * CHUNK_DURATION)
        self._lock = threading.Lock()
        self._enabled = True

        # Lazy-created Recognizer instance
        self._recognizer = None

    def _get_recognizer(self):
        if self._recognizer is None:
            sr = _get_sr()
            self._recognizer = sr.Recognizer()
            # Lower energy threshold since we're feeding clean PCM
            self._recognizer.energy_threshold = 300
            self._recognizer.dynamic_energy_threshold = False
        return self._recognizer

    def feed(self, pcm_data: bytes):
        """Feed decoded PCM audio for transcription."""
        if not self._enabled or not pcm_data:
            return

        with self._lock:
            self._buffer.extend(pcm_data)

            # Transcribe when we have enough data
            if len(self._buffer) >= self._chunk_bytes:
                chunk = bytes(self._buffer[: self._chunk_bytes])
                # Keep remaining for overlap — prevents cutting off words
                self._buffer = self._buffer[int(self._chunk_bytes * 0.5):]
            else:
                return

        # Transcribe in background thread (non-blocking for audio path)
        threading.Thread(
            target=self._transcribe,
            args=(chunk,),
            daemon=True,
            name="stt-transcribe",
        ).start()

    def _transcribe(self, pcm_data: bytes):
        """Run speech recognition on a PCM chunk."""
        if len(pcm_data) < MIN_CHUNK_BYTES:
            return

        try:
            sr = _get_sr()
            recognizer = self._get_recognizer()

            # Wrap PCM in a WAV in-memory (speech_recognition needs WAV format)
            wav_io = io.BytesIO()
            with wave.open(wav_io, "wb") as wf:
                wf.setnchannels(self.channels)
                wf.setsampwidth(self.sample_width)
                wf.setframerate(self.sample_rate)
                wf.writeframes(pcm_data)
            wav_io.seek(0)

            with sr.AudioFile(wav_io) as source:
                audio = recognizer.record(source)

            text = recognizer.recognize_google(audio)
            if text and self.on_transcription:
                self.on_transcription(text)

        except sr.UnknownValueError:
            pass  # No speech detected or couldn't understand
        except sr.RequestError as e:
            logger.warning("STT API error: %s", e)
            if self.on_error:
                self.on_error(f"STT error: {e}")
        except Exception as e:
            logger.debug("Transcription exception: %s", e)

    def reset_buffer(self):
        """Clear accumulated audio (e.g., on call start)."""
        with self._lock:
            self._buffer.clear()

    def set_enabled(self, enabled: bool):
        """Enable/disable transcription."""
        self._enabled = enabled

    def close(self):
        """Shut down transcriber."""
        self._enabled = False
        with self._lock:
            self._buffer.clear()
