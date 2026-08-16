"""
HFP Service Level Connection (SLC) state machine.

Manages the RFCOMM socket and AT command exchange with a connected phone.
Drives the mandatory AT handshake, then handles ongoing call events.
"""
from __future__ import annotations

import logging
import socket
import threading
import time
from typing import Callable, Optional

from at_handler import (
    ATEvent,
    CODEC_CVSD,
    parse_line,
    cmd_brsf,
    cmd_bac,
    cmd_cind_test,
    cmd_cind_read,
    cmd_cmer,
    cmd_chld_test,
    cmd_clip_enable,
    cmd_dial,
    cmd_hangup,
    cmd_answer,
    cmd_bcs_confirm,
    cmd_bcc,
    cmd_clcc,
)

logger = logging.getLogger(__name__)

SLCState = str
SLCStates = {
    "IDLE": "IDLE",
    "BRSF": "BRSF_SENT",
    "BAC": "BAC_SENT",
    "CIND_TEST": "CIND_TEST_SENT",
    "CIND_READ": "CIND_READ_SENT",
    "CMER": "CMER_SENT",
    "CHLD_TEST": "CHLD_TEST_SENT",
    "CLIP": "CLIP_SENT",
    "ESTABLISHED": "ESTABLISHED",
    "DISCONNECTED": "DISCONNECTED",
}


class SLCConnection:
    """
    Manages one RFCOMM SLC session with a phone.

    Callbacks (called from the SLC thread):
        on_established(device_path)
        on_disconnected(device_path)
        on_incoming_call(number)
        on_call_active()
        on_call_ended()
        on_codec_negotiated(codec)
    """

    def __init__(
        self,
        sock: socket.socket,
        device_path: str,
        preferred_codec: str = "cvsd",
        on_established: Optional[Callable] = None,
        on_disconnected: Optional[Callable] = None,
        on_incoming_call: Optional[Callable] = None,
        on_call_active: Optional[Callable] = None,
        on_call_ended: Optional[Callable] = None,
        on_codec_negotiated: Optional[Callable] = None,
        on_outgoing_alerting: Optional[Callable] = None,
    ):
        self._sock = sock
        self._sock.settimeout(5.0)
        self._device_path = device_path
        self._preferred_codec = preferred_codec
        self._state = "IDLE"
        self._call_state = "IDLE"  # IDLE, INCOMING, OUTGOING, ACTIVE
        self._stop = threading.Event()
        self._send_lock = threading.Lock()

        self._on_established = on_established
        self._on_disconnected = on_disconnected
        self._on_incoming_call = on_incoming_call
        self._on_call_active = on_call_active
        self._on_call_ended = on_call_ended
        self._on_codec_negotiated = on_codec_negotiated
        self._on_outgoing_alerting = on_outgoing_alerting

        self._indicator_map: dict[int, str] = {}
        self._caller_number: str = ""
        self._last_activity = time.monotonic()
        self._keepalive_interval = 10.0
        self._keepalive_timer: Optional[threading.Timer] = None
        self._established = threading.Event()  # signalled when SLC is ready

        # Negotiated codec (1=CVSD, 2=mSBC). Defaults to CVSD.
        self.negotiated_codec = CODEC_CVSD

        self._thread = threading.Thread(
            target=self._run, name=f"SLC-{device_path}", daemon=True
        )

    def start(self):
        self._thread.start()

    def stop(self):
        self._stop.set()

    def wait_established(self, timeout: float = 10.0) -> bool:
        """Block until SLC handshake completes. Returns True if established."""
        return self._established.wait(timeout=timeout)

    @property
    def is_established(self) -> bool:
        return self._state == "ESTABLISHED"

    @property
    def device_path(self) -> str:
        return self._device_path

    @property
    def call_active(self) -> bool:
        return self._call_state == "ACTIVE"

    # ── Public command API ────────────────────────────────────────────────────

    def dial(self, number: str):
        self._send(cmd_dial(number))

    def hangup(self):
        self._send(cmd_hangup())

    def answer(self):
        self._send(cmd_answer())

    def open_sco(self):
        """Request SCO audio connection."""
        self._send(cmd_bcc())

    def query_calls(self):
        """List current calls (AT+CLCC)."""
        self._send(cmd_clcc())

    # ── Internal ──────────────────────────────────────────────────────────────

    def _send(self, cmd: str):
        data = (cmd + "\r").encode("ascii")
        with self._send_lock:
            try:
                self._sock.sendall(data)
                logger.debug("→ %s", cmd)
                self._last_activity = time.monotonic()
            except OSError as e:
                logger.error("Send error: %s", e)
                self._state = "DISCONNECTED"
                self._stop.set()

    def _run(self):
        """Main loop: SLC handshake, then event loop."""
        logger.info("SLC thread started for %s", self._device_path)
        try:
            self._do_handshake()
            if self._state != "ESTABLISHED":
                return
            self._established.set()
            self._start_keepalive()
            while not self._stop.is_set() and self._state != "DISCONNECTED":
                line = self._read_line()
                if line is None:
                    continue
                self._last_activity = time.monotonic()
                self._dispatch(line)
        except Exception as e:
            logger.exception("SLC error: %s", e)
        finally:
            self._stop_keepalive()
            self._state = "DISCONNECTED"
            try:
                self._sock.close()
            except OSError:
                pass
            logger.info("SLC disconnected from %s", self._device_path)
            if self._on_disconnected:
                self._on_disconnected(self._device_path)

    def _do_handshake(self):
        """Full SLC handshake per HFP 1.8 §4.2."""
        self._send(cmd_brsf(self._preferred_codec))
        self._state = "BRSF_SENT"

        while not self._stop.is_set() and self._state != "ESTABLISHED":
            line = self._read_line()
            if line is None:
                continue
            event = parse_line(line)

            if self._state == "BRSF_SENT":
                if event.kind in ("brsf", "ok"):
                    if event.kind == "brsf":
                        logger.debug("AG features: 0x%x", event.params.get("features", 0))
                    elif event.kind == "ok":
                        self._send(cmd_bac(self._preferred_codec))
                        self._state = "BAC_SENT"

            elif self._state == "BAC_SENT":
                if event.kind == "ok":
                    self._send(cmd_cind_test())
                    self._state = "CIND_TEST_SENT"
                elif event.kind == "error":
                    self._send(cmd_cind_test())
                    self._state = "CIND_TEST_SENT"

            elif self._state == "CIND_TEST_SENT":
                if event.kind == "cind_format":
                    self._parse_cind_format(line)
                elif event.kind == "ok":
                    self._send(cmd_cind_read())
                    self._state = "CIND_READ_SENT"

            elif self._state == "CIND_READ_SENT":
                if event.kind == "cind_values":
                    self._apply_cind_values(event.params.get("values", []))
                elif event.kind == "ok":
                    self._send(cmd_cmer())
                    self._state = "CMER_SENT"

            elif self._state == "CMER_SENT":
                if event.kind == "ok":
                    self._send(cmd_chld_test())
                    self._state = "CHLD_TEST_SENT"

            elif self._state == "CHLD_TEST_SENT":
                if event.kind in ("ok", "error", "chld"):
                    if event.kind in ("ok", "error"):
                        self._send(cmd_clip_enable())
                        self._state = "CLIP_SENT"

            elif self._state == "CLIP_SENT":
                if event.kind in ("ok", "error"):
                    self._state = "ESTABLISHED"
                    logger.info("SLC established with %s", self._device_path)
                    if self._on_established:
                        self._on_established(self._device_path)

    def _dispatch(self, line: str):
        event = parse_line(line)

        if event.kind == "ring":
            self._call_state = "INCOMING"
            logger.info("RING from %s", self._caller_number or "unknown")
            if self._on_incoming_call:
                self._on_incoming_call(self._caller_number)

        elif event.kind == "clip":
            self._caller_number = event.params.get("number", "")
            logger.info("CLIP: %s", self._caller_number)
            if self._call_state == "INCOMING" and self._on_incoming_call:
                self._on_incoming_call(self._caller_number)

        elif event.kind == "ciev":
            self._handle_ciev(event.params)

        elif event.kind == "bcs":
            codec = event.params.get("codec", CODEC_CVSD)
            name = "mSBC" if codec == CODEC_MSBC else "CVSD"
            logger.info("Codec selected: %s (codec=%d)", name, codec)
            self.negotiated_codec = codec
            self._send(cmd_bcs_confirm(codec))
            if self._on_codec_negotiated:
                self._on_codec_negotiated(codec)

        elif event.kind == "no_carrier":
            self._call_state = "IDLE"
            self._caller_number = ""
            if self._on_call_ended:
                self._on_call_ended()

        elif event.kind == "ok":
            pass  # Generic acknowledgement

        elif event.kind == "error":
            logger.debug("AG returned ERROR for previous command")

        elif event.kind == "unknown":
            logger.debug("Unhandled: %r", event.raw)

    def _handle_ciev(self, params: dict):
        index = params.get("index", 0)
        value = params.get("value", 0)
        name = self._indicator_map.get(index, f"ind{index}")
        logger.debug("CIEV: %s=%d", name, value)

        if name == "call":
            if value == 1 and self._call_state != "ACTIVE":
                self._call_state = "ACTIVE"
                if self._on_call_active:
                    self._on_call_active()
            elif value == 0 and self._call_state in ("ACTIVE", "INCOMING", "OUTGOING"):
                self._call_state = "IDLE"
                self._caller_number = ""
                if self._on_call_ended:
                    self._on_call_ended()

        elif name == "callsetup":
            if value == 0:
                pass  # Idle
            elif value == 2:
                # Outgoing dialing
                self._call_state = "OUTGOING"
            elif value == 3:
                # Outgoing alerting (remote ringing)
                self._call_state = "OUTGOING"
                if self._on_outgoing_alerting:
                    self._on_outgoing_alerting()

    def _parse_cind_format(self, line: str):
        import re
        names = re.findall(r'"([^"]+)"', line)
        self._indicator_map = {i + 1: name for i, name in enumerate(names)}

    def _apply_cind_values(self, values: list[int]):
        for i, val in enumerate(values):
            name = self._indicator_map.get(i + 1)
            if name == "call" and val == 1:
                self._call_state = "ACTIVE"

    # ── Keepalive (iPhone drops idle HFP after ~50s) ──────────────────────────

    def _start_keepalive(self):
        self._keepalive_timer = threading.Timer(
            self._keepalive_interval, self._send_keepalive
        )
        self._keepalive_timer.daemon = True
        self._keepalive_timer.start()

    def _stop_keepalive(self):
        if self._keepalive_timer:
            self._keepalive_timer.cancel()
            self._keepalive_timer = None

    def _send_keepalive(self):
        if self._stop.is_set() or self._state == "DISCONNECTED":
            return
        idle_for = time.monotonic() - self._last_activity
        if idle_for >= self._keepalive_interval - 1:
            logger.debug("Keepalive → AT+CIND? (idle %.0fs)", idle_for)
            self._send(cmd_cind_read())
        self._start_keepalive()

    # ── Socket I/O ────────────────────────────────────────────────────────────

    def _read_line(self) -> Optional[str]:
        buf = b""
        try:
            while not self._stop.is_set():
                chunk = self._sock.recv(1)
                if not chunk:
                    self._state = "DISCONNECTED"
                    self._stop.set()
                    return None
                buf += chunk
                if buf.endswith(b"\r") or buf.endswith(b"\n"):
                    line = buf.decode("ascii", errors="replace").strip()
                    if line:
                        logger.debug("← %s", line)
                    return line if line else None
        except socket.timeout:
            return None
        except OSError as e:
            logger.error("Socket read error: %s", e)
            self._state = "DISCONNECTED"
            self._stop.set()
            return None
        return None
