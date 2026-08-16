"""
Text-to-Speech engine for HFP calls.

Uses gTTS (Google Text-to-Speech) to generate high-quality speech audio,
converts it to the proper format (8 kHz, s16le, mono) via ffmpeg, and returns
raw PCM data for streaming over the SCO audio bridge.
"""
from __future__ import annotations

import logging
import os
import subprocess
import tempfile
from typing import Optional

logger = logging.getLogger(__name__)

# Audio format (s16le mono)
SAMPLE_WIDTH = 2


def text_to_pcm(text: str, lang: str = "en", rate: int = 8000) -> Optional[bytes]:
    """
    Convert text to raw PCM bytes at the given sample rate (s16le mono).

    Use rate=8000 for CVSD, rate=16000 for mSBC.
    Returns None on failure.
    """
    wav_path = None
    try:
        wav_path = _generate_wav(text, lang, rate)
        if not wav_path:
            return None

        import wave
        with wave.open(wav_path, 'rb') as wf:
            if wf.getnchannels() != 1:
                logger.warning("WAV has %d channels, expected 1", wf.getnchannels())
                return None
            if wf.getsampwidth() != 2:
                logger.warning("WAV has %d-byte samples, expected 2", wf.getsampwidth())
                return None
            data = wf.readframes(wf.getnframes())

        logger.debug("TTS: %d bytes PCM at %d Hz for %r", len(data), rate, text[:50])
        return data

    except Exception as e:
        logger.error("TTS failed: %s", e)
        return None
    finally:
        if wav_path and os.path.exists(wav_path):
            try:
                os.unlink(wav_path)
            except OSError:
                pass


def _generate_wav(text: str, lang: str, rate: int) -> Optional[str]:
    """Generate a WAV file from text at the given sample rate."""
    wav = _gtts_to_wav(text, lang, rate)
    if wav:
        return wav
    wav = _espeak_to_wav(text, rate)
    if wav:
        return wav
    logger.error("No TTS backend available (tried gtts, espeak)")
    return None


def _gtts_to_wav(text: str, lang: str, rate: int = 8000) -> Optional[str]:
    """Use gTTS + ffmpeg to produce a properly-formatted WAV at the given rate."""
    try:
        from gtts import gTTS
    except ImportError:
        logger.debug("gTTS not installed")
        return None

    tmp_mp3 = ""
    tmp_wav = ""
    try:
        # Generate MP3 via gTTS
        fd, tmp_mp3 = tempfile.mkstemp(suffix=".mp3")
        os.close(fd)

        tts = gTTS(text=text, lang=lang, slow=False)
        tts.save(tmp_mp3)

        # Convert to WAV via ffmpeg
        fd, tmp_wav = tempfile.mkstemp(suffix=".wav")
        os.close(fd)

        result = subprocess.run(
            [
                "ffmpeg", "-y",
                "-i", tmp_mp3,
                "-ar", str(rate),
                "-ac", "1",
                "-sample_fmt", "s16",
                "-f", "wav",
                tmp_wav,
            ],
            capture_output=True,
            timeout=30,
        )
        if result.returncode != 0:
            logger.warning("ffmpeg conversion failed: %s",
                           result.stderr.decode(errors="replace")[:200])
            return None

        if not os.path.getsize(tmp_wav) > 44:  # WAV header is 44 bytes
            logger.warning("ffmpeg produced empty WAV")
            return None

        logger.debug("gTTS: generated WAV via ffmpeg (%d bytes)",
                     os.path.getsize(tmp_wav))
        return tmp_wav

    except FileNotFoundError:
        logger.debug("ffmpeg not found — cannot convert audio")
        return None
    except Exception as e:
        logger.warning("gTTS/ffmpeg TTS failed: %s", e)
        return None
    finally:
        if tmp_mp3 and os.path.exists(tmp_mp3):
            try:
                os.unlink(tmp_mp3)
            except OSError:
                pass


def _espeak_to_wav(text: str, rate: int = 8000) -> Optional[str]:
    """Use espeak-ng as fallback TTS."""
    tmp_wav = ""
    try:
        fd, tmp_wav = tempfile.mkstemp(suffix=".wav")
        os.close(fd)

        for cmd in ("espeak-ng", "espeak"):
            try:
                result = subprocess.run(
                    [cmd, "-w", tmp_wav, "-s", str(int(rate / 80)), "--", text],
                    capture_output=True, timeout=30,
                )
                if result.returncode == 0 and os.path.getsize(tmp_wav) > 44:
                    logger.debug("espeak: generated %s", tmp_wav)
                    return tmp_wav
            except FileNotFoundError:
                continue
            except Exception as e:
                logger.debug("espeak error: %s", e)
                continue

        return None
    except Exception as e:
        logger.warning("espeak TTS failed: %s", e)
        return None
    finally:
        if tmp_wav and os.path.exists(tmp_wav) and not os.path.getsize(tmp_wav) > 44:
            try:
                os.unlink(tmp_wav)
            except OSError:
                pass


def tts_available() -> bool:
    """Check if any TTS backend is available."""
    try:
        from gtts import gTTS  # noqa: F401
        # Check ffmpeg too since we need it for conversion
        subprocess.run(["ffmpeg", "-version"], capture_output=True, timeout=5)
        return True
    except ImportError:
        pass
    except FileNotFoundError:
        pass
    except Exception:
        pass

    for cmd in ("espeak-ng", "espeak"):
        try:
            subprocess.run([cmd, "--version"], capture_output=True, timeout=5)
            return True
        except FileNotFoundError:
            continue
        except Exception:
            continue

    return False
