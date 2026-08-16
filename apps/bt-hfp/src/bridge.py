"""
SCO audio bridge for HFP calls.

Opens a BTPROTO_SCO socket to the phone and bridges audio:
  - CVSD (codec=1): 8 kHz PCM, kernel converts ↔ CVSD, 48-byte packets
  - mSBC (codec=2): 16 kHz PCM, user-space SBC encode/decode via libsbc,
    60-byte H2-framed packets. Requires libsbc.

Python's socket module is broken for BTPROTO_SCO on Python 3.10+,
so we use libc ctypes for socket(), bind(), connect().
"""
from __future__ import annotations

import ctypes as ct
import logging
import os
import struct
import subprocess
import threading
from ctypes.util import find_library
from typing import Callable, Optional

from stt import SpeechTranscriber

logger = logging.getLogger(__name__)

# CVSD: 8 kHz, s16le, mono, 48-byte packets
CVSD_RATE = 8000
CVSD_MTU = 48
CVSD_CHUNK = int(CVSD_RATE * 2 * 0.030)  # 480 bytes = 30 ms

# mSBC: 16 kHz, s16le, mono, 60-byte packets
MSBC_RATE = 16000
MSBC_MTU = 60
MSBC_PCM_FRAME = 240  # bytes per SBC frame (120 samples × 2 bytes)

FORMAT = "s16le"
CHANNELS = 1

# Bluetooth constants
_AF_BLUETOOTH = 31
_SOCK_SEQPACKET = 5
_BTPROTO_SCO = 2
_SOL_SOCKET = 1
_SO_SNDTIMEO = 13
_SOL_BLUETOOTH = 274
_BT_VOICE = 11

# Voice settings
BT_VOICE_CVSD_16BIT = 0x0060
BT_VOICE_TRANSPARENT = 0x0003


class _sockaddr_sco(ct.Structure):
    _fields_ = [
        ("sco_family", ct.c_uint16),
        ("sco_bdaddr", ct.c_uint8 * 6),
    ]


class SCOBridge:
    """
    Bridges SCO audio to/from pacat.
    Call connect(), then start_rx(), then send_pcm() for TTS.
    """

    CODEC_CVSD = 1
    CODEC_MSBC = 2

    def __init__(self):
        self._sco_fd: int = -1
        self._play_proc: Optional[subprocess.Popen] = None
        self._running = False
        self._rx_thread: Optional[threading.Thread] = None
        self._tx_lock = threading.Lock()
        self._codec = self.CODEC_CVSD
        self._msbc_codec = None  # MSBCCodec instance for TX
        self._msbc_rx_codec = None  # MSBCCodec instance for RX
        self._transcriber: Optional[SpeechTranscriber] = None
        self._pcm_handler: Optional[Callable[[bytes], None]] = None

    # ── Connection ────────────────────────────────────────────────────────────

    def connect(self, remote_addr: str, use_msbc: bool = False,
                attempts: int = 8, retry_delay: float = 0.4) -> bool:
        """Open and connect a SCO socket via direct connect (fallback)."""
        self._codec = self.CODEC_MSBC if use_msbc else self.CODEC_CVSD
        voice = BT_VOICE_TRANSPARENT if use_msbc else BT_VOICE_CVSD_16BIT

        for i in range(attempts):
            fd = _sco_connect(remote_addr, timeout_sec=2.0, voice_setting=voice)
            if fd >= 0:
                self._sco_fd = fd
                logger.info("SCO direct-connect to %s (attempt %d, codec=%s)",
                            remote_addr, i + 1, "mSBC" if use_msbc else "CVSD")
                return True
            if i < attempts - 1:
                threading.Event().wait(retry_delay)

        logger.error("SCO direct-connect failed after %d attempts", attempts)
        return False

    def connect_via_transport(self, device_path: str, bus) -> bool:
        """
        Acquire SCO fd via BlueZ MediaTransport1 D-Bus interface.
        Preferred method — BlueZ handles codec setup.
        """
        HFP_HF_UUID = "0000111e-0000-1000-8000-00805f9b34fb"
        try:
            import dbus
            manager = dbus.Interface(
                bus.get_object("org.bluez", "/"),
                "org.freedesktop.DBus.ObjectManager",
            )
            for path, ifaces in manager.GetManagedObjects().items():
                if "org.bluez.MediaTransport1" not in ifaces:
                    continue
                props = ifaces["org.bluez.MediaTransport1"]
                if (str(props.get("Device", "")) == device_path and
                        HFP_HF_UUID in str(props.get("UUID", "")).lower()):
                    transport = dbus.Interface(
                        bus.get_object("org.bluez", path),
                        "org.bluez.MediaTransport1",
                    )
                    fd_obj, mtu_r, mtu_w = transport.Acquire()
                    raw_fd = fd_obj.take()
                    self._sco_fd = raw_fd
                    self._codec = self.CODEC_CVSD  # assume CVSD; caller can override
                    logger.info("MediaTransport1 fd=%d (mtu_r=%d, mtu_w=%d)",
                                raw_fd, mtu_r, mtu_w)
                    return True
        except Exception as e:
            logger.debug("MediaTransport1 unavailable: %s", e)
        return False

    def set_codec(self, codec: int):
        """Set negotiated codec (called after connect if needed)."""
        self._codec = codec

    def set_pcm_handler(self, handler: Optional[Callable[[bytes], None]]):
        """
        Set a callback that receives every decoded PCM audio chunk from
        the RX stream. Used by the bot to get raw audio for STT.
        """
        self._pcm_handler = handler

    def close(self):
        """Close the SCO socket."""
        if self._msbc_codec:
            try:
                self._msbc_codec.close()
            except Exception:
                pass
            self._msbc_codec = None
        if self._msbc_rx_codec:
            try:
                self._msbc_rx_codec.close()
            except Exception:
                pass
            self._msbc_rx_codec = None
        if self._transcriber:
            try:
                self._transcriber.close()
            except Exception:
                pass
            self._transcriber = None
        self._pcm_handler = None
        if self._sco_fd >= 0:
            try:
                _libc_close(self._sco_fd)
            except Exception:
                pass
            self._sco_fd = -1

    # ── RX (hear remote caller) ──────────────────────────────────────────────

    def start_rx(self, output_sink: str = "",
                 on_transcription: Optional[Callable[[str], None]] = None) -> bool:
        """Start forwarding SCO RX → pacat --playback.

        If on_transcription is provided, incoming audio is also transcribed
        to text and the callback is called with each transcription result.
        """
        if self._sco_fd < 0:
            logger.error("SCO not connected")
            return False

        rate = MSBC_RATE if self._codec == self.CODEC_MSBC else CVSD_RATE

        play_cmd = [
            "pacat", "--playback", "--raw",
            f"--format={FORMAT}", f"--rate={rate}", f"--channels={CHANNELS}",
        ]
        if output_sink:
            play_cmd.append(f"--device={output_sink}")

        try:
            self._play_proc = subprocess.Popen(
                play_cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL,
            )
        except Exception as e:
            logger.error("Failed to start pacat: %s", e)
            return False

        # Init mSBC RX codec if needed
        if self._codec == self.CODEC_MSBC:
            from msbc import MSBCCodec
            try:
                self._msbc_rx_codec = MSBCCodec()
            except Exception as e:
                logger.error("Failed to init mSBC RX codec: %s", e)
                self._codec = self.CODEC_CVSD
                rate = CVSD_RATE

        # Init speech transcriber if callback was provided
        self._transcriber: Optional[SpeechTranscriber] = None
        if on_transcription:
            try:
                self._transcriber = SpeechTranscriber(
                    sample_rate=rate,
                    on_transcription=on_transcription,
                    on_error=lambda msg: logger.warning("STT: %s", msg),
                )
                logger.info("Speech transcription enabled (rate=%d)", rate)
            except Exception as e:
                logger.warning("Failed to init speech transcriber: %s", e)

        self._running = True
        name = "SCO-RX-MSBC" if self._codec == self.CODEC_MSBC else "SCO-RX"
        self._rx_thread = threading.Thread(target=self._rx_loop, daemon=True, name=name)
        self._rx_thread.start()
        logger.info("SCO RX %s, out=%s",
                    "mSBC" if self._codec == self.CODEC_MSBC else "CVSD",
                    output_sink or "(default)")
        return True

    def stop_rx(self):
        """Stop the RX loop and pacat."""
        self._running = False
        if self._play_proc:
            try:
                self._play_proc.terminate()
                self._play_proc.wait(timeout=2)
            except Exception:
                try:
                    self._play_proc.kill()
                except Exception:
                    pass
            self._play_proc = None
        if self._rx_thread:
            self._rx_thread.join(timeout=3)
            self._rx_thread = None
        if self._msbc_rx_codec:
            try:
                self._msbc_rx_codec.close()
            except Exception:
                pass
            self._msbc_rx_codec = None
        if self._transcriber:
            try:
                self._transcriber.close()
            except Exception:
                pass
            self._transcriber = None
        self._pcm_handler = None

    # ── TX (send TTS audio to caller) ─────────────────────────────────────────

    def send_pcm(self, pcm_data: bytes) -> int:
        """
        Send PCM audio through the SCO socket.
        Auto-encodes for mSBC if needed.
        Returns bytes sent (of original PCM), or -1 on error.
        """
        if self._sco_fd < 0:
            return -1

        if self._codec == self.CODEC_MSBC:
            return self._send_msbc(pcm_data)
        else:
            return self._send_cvsd(pcm_data)

    def _send_cvsd(self, pcm_data: bytes) -> int:
        """Send PCM as 48-byte CVSD SCO packets."""
        sent = 0
        chunk_size = CVSD_MTU
        with self._tx_lock:
            for i in range(0, len(pcm_data), chunk_size):
                chunk = pcm_data[i:i + chunk_size]
                if len(chunk) < chunk_size:
                    chunk += b'\x00' * (chunk_size - len(chunk))
                n = _libc_send(self._sco_fd, chunk)
                if n < 0:
                    return sent
                sent += n
        return sent

    def _send_msbc(self, pcm_data: bytes) -> int:
        """
        Send PCM via mSBC: encode with SBC, send 60-byte packets.
        PCM must be 16 kHz s16le mono.
        Returns bytes of original PCM sent (not encoded size).
        """
        from msbc import MSBCCodec, PCM_BYTES

        if self._msbc_codec is None:
            try:
                self._msbc_codec = MSBCCodec()
            except Exception as e:
                logger.error("Failed to init mSBC TX codec: %s", e)
                return -1

        sent_pcm = 0
        with self._tx_lock:
            for i in range(0, len(pcm_data), PCM_BYTES):
                frame = pcm_data[i:i + PCM_BYTES]
                if len(frame) < PCM_BYTES:
                    frame += b'\x00' * (PCM_BYTES - len(frame))
                try:
                    packet = self._msbc_codec.encode(frame)
                    n = _libc_send(self._sco_fd, packet)
                    if n < 0:
                        return sent_pcm
                    sent_pcm += len(frame)
                except Exception as e:
                    logger.error("mSBC send error: %s", e)
                    return sent_pcm
        return sent_pcm

    # ── Internal RX loops ─────────────────────────────────────────────────────

    def _rx_loop(self):
        """SCO receive → pacat playback stdin."""
        proc = self._play_proc
        is_msbc = self._codec == self.CODEC_MSBC
        mtu = MSBC_MTU if is_msbc else CVSD_MTU
        chunk = int(MSBC_RATE * 2 * 0.030) if is_msbc else CVSD_CHUNK  # 30ms

        buf = bytearray()
        try:
            while self._running and proc and proc.stdin:
                data = _libc_recv(self._sco_fd, mtu)
                if not data:
                    break

                if is_msbc and self._msbc_rx_codec:
                    # Decode mSBC packet to PCM
                    pcm = self._msbc_rx_codec.decode(data)
                    if pcm:
                        buf += pcm
                        # Feed decoded PCM to transcriber
                        if self._transcriber:
                            self._transcriber.feed(pcm)
                        if self._pcm_handler:
                            self._pcm_handler(pcm)
                elif not is_msbc:
                    buf += data
                    # Feed raw CVSD-decoded PCM to transcriber
                    if self._transcriber:
                        self._transcriber.feed(data)
                    if self._pcm_handler:
                        self._pcm_handler(data)

                if len(buf) >= chunk:
                    try:
                        proc.stdin.write(bytes(buf[:chunk]))
                        proc.stdin.flush()
                    except BrokenPipeError:
                        break
                    buf = buf[chunk:]
        except Exception:
            pass
        logger.debug("SCO-RX loop ended")


# ── ctypes helpers ────────────────────────────────────────────────────────────

_libc = None


def _get_libc():
    global _libc
    if _libc is None:
        name = find_library("c") or "libc.so.6"
        _libc = ct.CDLL(name, use_errno=True)
    return _libc


def _mac_to_bdaddr(mac: str):
    octets = [int(x, 16) for x in mac.split(":")]
    octets.reverse()
    return (ct.c_uint8 * 6)(*octets)


def _sco_connect(remote_mac: str, timeout_sec: float = 2.0,
                 voice_setting: int = BT_VOICE_CVSD_16BIT) -> int:
    try:
        libc = _get_libc()
        fd = libc.socket(_AF_BLUETOOTH, _SOCK_SEQPACKET, _BTPROTO_SCO)
        if fd < 0:
            return -1

        # Set voice setting before connect
        vs = struct.pack("@H", voice_setting & 0xFFFF)
        vs_buf = (ct.c_char * len(vs))(*vs)
        if libc.setsockopt(fd, _SOL_BLUETOOTH, _BT_VOICE, vs_buf, len(vs)) < 0:
            err = ct.get_errno()
            libc.close(fd)
            logger.debug("BT_VOICE setsockopt failed (voice=0x%04x, errno=%d)",
                         voice_setting, err)
            return -1

        # Bind to any local adapter
        local = _sockaddr_sco(_AF_BLUETOOTH, _mac_to_bdaddr("00:00:00:00:00:00"))
        if libc.bind(fd, ct.byref(local), ct.sizeof(local)) < 0:
            libc.close(fd)
            return -1

        # Set connect timeout
        tv = struct.pack("@ll", int(timeout_sec), 0)
        tv_buf = (ct.c_char * len(tv))(*tv)
        libc.setsockopt(fd, _SOL_SOCKET, _SO_SNDTIMEO, tv_buf, len(tv))

        remote = _sockaddr_sco(_AF_BLUETOOTH, _mac_to_bdaddr(remote_mac))
        if libc.connect(fd, ct.byref(remote), ct.sizeof(remote)) < 0:
            libc.close(fd)
            return -1

        return fd
    except Exception as e:
        logger.debug("_sco_connect exception: %s", e)
        return -1


def _libc_send(fd: int, data: bytes) -> int:
    libc = _get_libc()
    return libc.send(fd, data, len(data), 0)


def _libc_recv(fd: int, size: int) -> bytes:
    libc = _get_libc()
    buf = ct.create_string_buffer(size)
    n = libc.recv(fd, buf, size, 0)
    if n <= 0:
        return b""
    return bytes(buf[:n])


def _libc_close(fd: int):
    libc = _get_libc()
    libc.close(fd)


def addr_from_device_path(device_path: str) -> str:
    """Extract Bluetooth MAC from a BlueZ device path."""
    try:
        dev_part = device_path.split("/")[-1]
        if dev_part.startswith("dev_"):
            return dev_part[4:].replace("_", ":")
    except Exception:
        pass
    return ""
