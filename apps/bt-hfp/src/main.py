#!/usr/bin/env python3
"""
mock-hfp — Bluetooth HFP console app.

Makes your laptop act as a hands-free kit:
  - Connect your phone via Bluetooth
  - Make outbound calls with `call <number>`
  - Speak TTS audio over active calls with `speak "text"`
  - Answer incoming calls automatically

Usage:
    python main.py [--debug]

Requirements:
    sudo apt install bluez python3-dbus python3-gi
    pip install gtts pydub
"""
from __future__ import annotations

import argparse
import logging
import os
import platform
import re
import subprocess
import sys
import threading
import time
from typing import Optional

logger = logging.getLogger("hfp")

# ── Globals (set up during init) ──────────────────────────────────────────────

_hfp_profile = None
_slc = None
_bridge = None
_loop = None
_bus = None
_connected_device = None  # {"path": ..., "name": ..., "address": ...}
_current_call_active = False
_device_path_to_connect: Optional[str] = None
_profile_registered = threading.Event()
_profile_registration_ok = False  # True if HFP profile registered successfully
_negotiated_codec = 1  # 1=CVSD, 2=mSBC
_bot = None  # SarvamBot instance (when in bot mode)

HFP_HF_UUID = "0000111e-0000-1000-8000-00805f9b34fb"
HFP_AG_UUID = "0000111f-0000-1000-8000-00805f9b34fb"
PROFILE_DBUS_PATH = "/com/mockhfp/HfpProfile"


# ── D-Bus Profile ─────────────────────────────────────────────────────────────

def register_profile():
    """Register HFP HF profile with BlueZ (runs in GLib thread)."""
    global _hfp_profile, _bus, _loop, _profile_registration_ok

    import dbus
    import dbus.mainloop.glib
    import dbus.service
    from gi.repository import GLib

    dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)
    _bus = dbus.SystemBus()
    _loop = GLib.MainLoop()

    # ── Profile object ────────────────────────────────────────────────────────
    class HfpProfile(dbus.service.Object):
        @dbus.service.method("org.bluez.Profile1",
                             in_signature="oha{sv}")
        def NewConnection(self, device_path, fd, fd_properties):
            global _slc, _connected_device
            raw_fd = fd.take()
            import socket
            sock = socket.fromfd(raw_fd, socket.AF_BLUETOOTH,
                                 socket.SOCK_STREAM, socket.BTPROTO_RFCOMM)
            os.close(raw_fd)
            logger.info("Phone connected: %s", device_path)

            # Look up device name
            device_name = _get_device_name(str(device_path))
            device_addr = _addr_from_path(str(device_path))
            _connected_device = {"path": str(device_path),
                                 "name": device_name,
                                 "address": device_addr}

            # Create SLC connection
            from slc import SLCConnection
            _slc = SLCConnection(
                sock=sock,
                device_path=str(device_path),
                preferred_codec="cvsd",
                on_established=_on_slc_established,
                on_disconnected=_on_slc_disconnected,
                on_incoming_call=_on_incoming_call,
                on_call_active=_on_call_active,
                on_call_ended=_on_call_ended,
                on_codec_negotiated=_on_codec_negotiated,
                on_outgoing_alerting=_on_outgoing_alerting,
            )
            _slc.start()

        @dbus.service.method("org.bluez.Profile1",
                             in_signature="o")
        def RequestDisconnection(self, device_path):
            logger.info("Phone disconnecting: %s", device_path)

        @dbus.service.method("org.bluez.Profile1",
                             in_signature="")
        def Release(self):
            logger.info("Profile released by BlueZ")

    # Register the D-Bus object
    _hfp_profile = HfpProfile(_bus, PROFILE_DBUS_PATH)

    # Register with BlueZ ProfileManager
    profile_mgr = dbus.Interface(
        _bus.get_object("org.bluez", "/org/bluez"),
        "org.bluez.ProfileManager1",
    )

    options = {
        "Name": dbus.String("MockHFP"),
        "Role": dbus.String("client"),
        "Channel": dbus.UInt16(0),
        "AutoConnect": dbus.Boolean(True),
        "RequireAuthentication": dbus.Boolean(True),
        "RequireAuthorization": dbus.Boolean(False),
    }

    try:
        profile_mgr.RegisterProfile(
            dbus.ObjectPath(PROFILE_DBUS_PATH),
            dbus.String(HFP_HF_UUID),
            options,
        )
        logger.info("HFP HF profile registered")
        _profile_registration_ok = True
        _profile_registered.set()
    except Exception as e:
        _profile_registration_ok = False
        error_name = getattr(e, "_dbus_error_name", "")
        if "AlreadyExists" in error_name or "NotPermitted" in error_name:
            logger.error(
                "HFP profile already registered (WirePlumber conflict).\n"
                "Quick fix (WirePlumber 0.5+):\n"
                "  mkdir -p ~/.config/wireplumber/wireplumber.conf.d\n"
                "  echo 'monitor.bluez.properties = {\n"
                '    bluez5.hfphsp-backend = "none",\n'
                "  }' > ~/.config/wireplumber/wireplumber.conf.d/51-disable-hfp.conf\n"
                "  systemctl --user restart wireplumber"
            )
        else:
            logger.error("Failed to register HFP profile: %s", e)
        _profile_registered.set()  # Let main thread know we tried

    # Register pairing agent
    _register_agent()

    _loop.run()


def _register_agent():
    """Register a NoInputNoOutput pairing agent."""
    import dbus
    import dbus.service

    class Agent(dbus.service.Object):
        @dbus.service.method("org.bluez.Agent1",
                             in_signature="", out_signature="")
        def Release(self):
            pass

        @dbus.service.method("org.bluez.Agent1",
                             in_signature="o", out_signature="")
        def RequestAuthorization(self, device):
            logger.info("Auto-authorizing pairing for %s", device)

        @dbus.service.method("org.bluez.Agent1",
                             in_signature="o", out_signature="s")
        def RequestPinCode(self, device):
            return "0000"

        @dbus.service.method("org.bluez.Agent1",
                             in_signature="o", out_signature="u")
        def RequestPasskey(self, device):
            return dbus.UInt32(0)

        @dbus.service.method("org.bluez.Agent1",
                             in_signature="ou", out_signature="")
        def RequestConfirmation(self, device, passkey):
            logger.info("Auto-confirming passkey %06u for %s", passkey, device)

        @dbus.service.method("org.bluez.Agent1",
                             in_signature="os", out_signature="")
        def AuthorizeService(self, device, uuid):
            logger.info("Auto-authorizing service %s for %s", uuid, device)

        @dbus.service.method("org.bluez.Agent1",
                             in_signature="", out_signature="")
        def Cancel(self):
            pass

    try:
        agent = Agent(_bus, "/com/mockhfp/Agent")
        agent_mgr = dbus.Interface(
            _bus.get_object("org.bluez", "/org/bluez"),
            "org.bluez.AgentManager1",
        )
        agent_mgr.RegisterAgent("/com/mockhfp/Agent", "NoInputNoOutput")
        agent_mgr.RequestDefaultAgent("/com/mockhfp/Agent")
        logger.debug("Pairing agent registered")
    except Exception as e:
        logger.warning("Could not register pairing agent: %s", e)


def _get_device_name(device_path: str) -> str:
    """Look up the device's friendly name from BlueZ."""
    try:
        import dbus
        device = _bus.get_object("org.bluez", device_path)
        props = dbus.Interface(device, "org.freedesktop.DBus.Properties")
        return str(props.Get("org.bluez.Device1", "Alias"))
    except Exception:
        return device_path.split("/")[-1]


def _addr_from_path(device_path: str) -> str:
    """Extract MAC from .../dev_F8_3D_C6_88_41_9B"""
    try:
        dev = device_path.split("/")[-1]
        if dev.startswith("dev_"):
            return dev[4:].replace("_", ":")
    except Exception:
        pass
    return ""


# ── SLC callbacks (called from SLC thread) ────────────────────────────────────

def _on_slc_established(device_path: str):
    logger.info("SLC established")
    _print_status()


def _stop_bot():
    """Stop the bot if running."""
    global _bot
    if _bot:
        try:
            _bot.stop()
        except Exception:
            pass
        _bot = None
    # Also remove pcm handler on bridge
    if _bridge:
        try:
            _bridge.set_pcm_handler(None)
        except Exception:
            pass


def _on_slc_disconnected(device_path: str):
    global _connected_device, _slc, _current_call_active, _bridge
    logger.info("Phone disconnected")
    _connected_device = None
    _slc = None
    _current_call_active = False
    _stop_bot()
    if _bridge:
        try:
            _bridge.stop_rx()
            _bridge.close()
        except Exception:
            pass
        _bridge = None
    _print_status()


def _on_incoming_call(number: str):
    logger.info("Incoming call from %s — auto-answering", number)
    if _slc:
        time.sleep(1.0)
        _slc.answer()


def _on_call_active():
    global _current_call_active
    _current_call_active = True
    logger.info("Call active")
    _open_sco_audio()
    _print_status()


def _on_call_ended():
    global _current_call_active, _bridge
    _current_call_active = False
    logger.info("Call ended")
    _stop_bot()
    if _bridge:
        try:
            _bridge.stop_rx()
            _bridge.close()
        except Exception:
            pass
        _bridge = None
    _print_status()


def _on_codec_negotiated(codec: int):
    global _negotiated_codec
    _negotiated_codec = codec
    name = "mSBC" if codec == 2 else "CVSD"
    logger.info("Codec: %s", name)


def _on_outgoing_alerting():
    logger.info("Outgoing call: remote is ringing...")


def _on_transcription(text: str):
    """Called when incoming audio is transcribed to text."""
    # Print transcription with a distinct format so it stands out
    print(f"\r[Remote] {text}")
    # Re-print the prompt
    print("hfp> ", end="", flush=True)


def _open_sco_audio():
    """Open SCO audio channel and start RX (hear remote caller)."""
    global _bridge, _negotiated_codec

    if not _connected_device:
        logger.error("No connected device for SCO")
        _bridge = None
        return

    from bridge import SCOBridge
    _bridge = SCOBridge()

    address = _connected_device["address"]
    device_path = _connected_device["path"]
    if not address:
        logger.error("Cannot derive BT address")
        _bridge = None
        return

    # Try MediaTransport1 first (BlueZ handles codec configuration)
    if _bus is not None:
        logger.info("Attempting MediaTransport1 SCO acquisition...")
        ok = _bridge.connect_via_transport(device_path, _bus)
        if ok:
            # Set the codec on the bridge to match negotiation
            _bridge.set_codec(_negotiated_codec)
            logger.info("SCO acquired via MediaTransport1 (codec=%d)", _negotiated_codec)
        else:
            logger.info("MediaTransport1 unavailable, trying direct SCO connect...")
            use_msbc = (_negotiated_codec == 2)
            ok = _bridge.connect(address, use_msbc=use_msbc)
    else:
        use_msbc = (_negotiated_codec == 2)
        ok = _bridge.connect(address, use_msbc=use_msbc)

    if not ok:
        logger.error("SCO connection failed")
        _bridge = None
        return

    ok = _bridge.start_rx(on_transcription=_on_transcription)
    if not ok:
        logger.error("SCO RX failed to start")
        _bridge = None
        return

    logger.info("SCO audio active")


# ── Phone discovery and connection ────────────────────────────────────────────

def find_paired_hfp_devices() -> list[dict]:
    """Find paired devices that support HFP AG."""
    if _bus is None:
        return []
    try:
        import dbus
        manager = dbus.Interface(
            _bus.get_object("org.bluez", "/"),
            "org.freedesktop.DBus.ObjectManager",
        )
        objects = manager.GetManagedObjects()
        devices = []
        for path, interfaces in objects.items():
            if "org.bluez.Device1" in interfaces:
                props = interfaces["org.bluez.Device1"]
                if not props.get("Paired", False):
                    continue
                uuids = [str(u).lower() for u in props.get("UUIDs", [])]
                if HFP_AG_UUID not in uuids:
                    continue
                devices.append({
                    "path": str(path),
                    "name": str(props.get("Alias", props.get("Name", "Unknown"))),
                    "address": str(props.get("Address", "")),
                    "connected": bool(props.get("Connected", False)),
                })
        return devices
    except Exception as e:
        logger.debug("Device enumeration error: %s", e)
        return []


def connect_to_device(device_path: str) -> bool:
    """Connect to a device using HFP AG profile via gdbus."""
    logger.info("Connecting to %s...", device_path)
    for attempt in range(3):
        try:
            result = subprocess.run(
                [
                    "gdbus", "call", "--system",
                    "--dest", "org.bluez",
                    "--object-path", device_path,
                    "--method", "org.bluez.Device1.ConnectProfile",
                    HFP_AG_UUID,
                ],
                timeout=15,
                capture_output=True,
                text=True,
            )
            output = (result.stdout + result.stderr).strip()
            if result.returncode == 0:
                logger.info("ConnectProfile succeeded")
                return True
            if "AlreadyConnected" in output or "AlreadyExists" in output:
                logger.debug("Already connected")
                return True
            if "InProgress" in output or "br-connection-busy" in output:
                logger.debug("Connection busy (attempt %d)", attempt + 1)
                time.sleep(2)
                continue
            logger.error("ConnectProfile failed: %s", output)
            return False
        except subprocess.TimeoutExpired:
            logger.warning("Connect timed out (attempt %d)", attempt + 1)
    return False


# ── Interactive console ───────────────────────────────────────────────────────

def _print_status():
    """Print current connection and call status."""
    if _connected_device:
        call_status = "ACTIVE" if _current_call_active else "idle"
        print(f"\n[HFP] Connected to {_connected_device['name']} "
              f"({_connected_device['address']}) — call: {call_status}")
    else:
        print("\n[HFP] Disconnected")


CALL_HISTORY = []  # list of numbers called in this session


def _cmd_call(args: str):
    """Make an outbound call: call <number>"""
    global _current_call_active

    if not _slc or not _slc.is_established:
        print("[!] No phone connected. Connect your phone first.")
        return

    if not args.strip():
        print("[!] Usage: call <phone_number>")
        return

    number = args.strip()
    # Format: if it starts with a local prefix (no +), add +91 for India
    # Actually, just pass through as-is — the phone will format it
    if not number.startswith("+"):
        # Could be a local number; pass it as-is, phone handles it
        pass

    print(f"[HFP] Dialing {number}...")
    CALL_HISTORY.append(number)
    _current_call_active = False
    _slc.dial(number)


def _cmd_speak(args: str):
    """Speak text over active call: speak \"some text\""""
    if not _current_call_active:
        print("[!] No active call. Make a call first with `call <number>`.")
        return

    if not _bridge:
        print("[!] SCO audio not active (call might not be fully connected yet).")
        return

    if not args.strip():
        print('[!] Usage: speak "some text"')
        return

    text = args.strip()
    # Strip surrounding quotes if present
    if (text.startswith('"') and text.endswith('"')) or \
       (text.startswith("'") and text.endswith("'")):
        text = text[1:-1]

    if not text:
        print("[!] Empty text.")
        return

    print(f'[HFP] Speaking: "{text[:60]}{"..." if len(text) > 60 else ""}"')

    from tts import text_to_pcm
    rate = 16000 if _negotiated_codec == 2 else 8000
    pcm = text_to_pcm(text, rate=rate)
    if pcm is None:
        print("[!] TTS failed. Check that gtts + ffmpeg are installed.")
        return

    _bridge.send_pcm(pcm)
    duration = len(pcm) / 2 / rate
    print(f"[HFP] Done speaking ({len(pcm) // 2} samples, {duration:.1f}s)")


def _cmd_hangup(args: str = ""):
    """Hang up current call."""
    if not _slc:
        print("[!] No phone connected.")
        return
    print("[HFP] Hanging up...")
    _slc.hangup()


def _cmd_status(args: str = ""):
    """Show current status."""
    _print_status()
    if _connected_device:
        print(f"  Device path: {_connected_device['path']}")
    if _slc:
        print(f"  SLC state: {_slc._state}")
    if _current_call_active:
        print("  Call: ACTIVE")
    if _bot and _bot.running:
        print(f"  Bot: RUNNING (Hindi, Sarvam AI)")
    if _bridge and _bridge._transcriber:
        print(f"  Transcription: {'ON' if _bridge._transcriber._enabled else 'OFF'}")
    if CALL_HISTORY:
        print(f"  History: {', '.join(CALL_HISTORY[-5:])}")


def _cmd_transcribe(args: str = ""):
    """Toggle transcription on/off."""
    if not _bridge or not _bridge._transcriber:
        print("[!] No active call with transcription available.")
        return

    setting = args.strip().lower()
    if setting in ("on", "1", "enable", "yes"):
        _bridge._transcriber.set_enabled(True)
        _bridge._transcriber.reset_buffer()
        print("[HFP] Transcription enabled")
    elif setting in ("off", "0", "disable", "no"):
        _bridge._transcriber.set_enabled(False)
        print("[HFP] Transcription disabled")
    else:
        current = _bridge._transcriber._enabled
        print(f"[HFP] Transcription is {'ON' if current else 'OFF'}")
        print("    Usage: transcribe on  — enable transcription")
        print("           transcribe off — disable transcription")


def _cmd_bot_call(args: str = ""):
    """Start a Hindi AI bot conversation over the active call."""
    global _bot

    if not _current_call_active:
        print("[!] No active call. Make or receive a call first.")
        return

    if not _bridge:
        print("[!] No audio bridge available.")
        return

    if _bot:
        print("[!] Bot is already running. Use 'bot-stop' to stop it.")
        return

    # Check for API key
    if not os.environ.get("SARVAM_API_KEY"):
        print("[!] SARVAM_API_KEY environment variable not set.")
        print("    Set it: export SARVAM_API_KEY=your_key_here")
        return

    # Disable Google transcription if running
    if _bridge._transcriber:
        _bridge._transcriber.set_enabled(False)
        print("[HFP] Transcription paused for bot mode")

    from sarvam_bot import SarvamBot

    rate = 16000 if _negotiated_codec == 2 else 8000

    def on_status(msg: str):
        print(f"\r{msg}")
        print("hfp> ", end="", flush=True)

    _bot = SarvamBot(
        send_pcm=_bridge.send_pcm,
        on_status=on_status,
        sample_rate=rate,
    )
    _bot.start()

    # Route raw audio from bridge to the bot
    _bridge.set_pcm_handler(_bot.feed_audio)

    print(f"[HFP] Bot started (language: Hindi, rate: {rate} Hz)")
    print("      Type 'bot-stop' to end the conversation.")


def _cmd_bot_stop(args: str = ""):
    """Stop the running bot conversation."""
    global _bot
    if not _bot:
        print("[!] No bot is running.")
        return
    _stop_bot()
    if _bridge:
        _bridge.set_pcm_handler(None)
    print("[HFP] Bot stopped")


def _cmd_help(args: str = ""):
    """Show help."""
    print("""
╔══════════════════════════════════════════════════════════╗
║                 Mock HFP — Commands                      ║
╠══════════════════════════════════════════════════════════╣
║  call <number>   Make an outbound call via phone         ║
║  speak "text"    Speak text over active call (TTS)       ║
║  hangup          Hang up current call                    ║
║  status          Show connection and call status          ║
║  connect         Try to auto-connect to paired phone     ║
║  transcribe on/off  Enable/disable live transcription     ║
║  bot-call        Start AI bot conversation (Hindi)       ║
║  bot-stop        Stop the bot conversation               ║
║  help            Show this help message                   ║
║  quit / exit     Exit the application                    ║
╚══════════════════════════════════════════════════════════╝
""")


def _cmd_connect(args: str = ""):
    """Try to connect to a paired HFP phone."""
    devices = find_paired_hfp_devices()
    if not devices:
        print("[!] No paired HFP devices found.")
        print("    Pair your phone via Bluetooth settings first.")
        return

    # Show available devices
    print(f"[HFP] Found {len(devices)} paired HFP device(s):")
    for i, d in enumerate(devices):
        status = "connected" if d["connected"] else "not connected"
        print(f"  {i}: {d['name']} ({d['address']}) — {status}")

    # Try to connect to the first one that's not already connected
    target = None
    for d in devices:
        if not d["connected"]:
            target = d
            break
    if not target:
        target = devices[0]

    print(f"[HFP] Connecting to {target['name']}...")
    success = connect_to_device(target["path"])
    if success:
        print(f"[HFP] Waiting for SLC handshake...")
        # Wait a bit for NewConnection + SLC
        import time as _t
        _t.sleep(2)
        if _connected_device and _slc and _slc.is_established:
            print(f"[HFP] Connected to {_connected_device['name']}!")
        else:
            print("[!] Connection established but SLC not ready.")
            print("    This usually means another app (WirePlumber) has claimed")
            print("    the HFP profile. Check the startup logs for instructions.")
    else:
        print(f"[!] Failed to connect.")


def _cmd_redial(args: str = ""):
    """Redial the last called number."""
    if not CALL_HISTORY:
        print("[!] No previous calls.")
        return
    _cmd_call(CALL_HISTORY[-1])


def interactive_loop():
    """Main interactive console loop."""
    # Wait for HFP profile registration
    _profile_registered.wait(timeout=5.0)

    print()
    print("╔════════════════════════════════════════════════╗")
    print("║          Mock HFP — Bluetooth Hands-Free        ║")
    print("╠════════════════════════════════════════════════╣")
    print("║  Connect your phone via Bluetooth:             ║")
    print("║  1. Go to your phone's Bluetooth settings      ║")
    print("║  2. Pair with this computer                    ║")
    print("║  3. Type 'connect' to establish HFP link       ║")
    print("║                                                ║")
    print("║  Or type 'help' for available commands.        ║")
    print("╚════════════════════════════════════════════════╝")
    print()

    _print_status()

    # Warn if HFP profile couldn't be registered
    if not _profile_registration_ok:
        print()
        print("╔══════════════════════════════════════════════════╗")
        print("║  ⚠  HFP profile NOT registered                  ║")
        print("║                                                 ║")
        print("║  Another app (usually WirePlumber) already      ║")
        print("║  registered the HFP UUID. The app cannot         ║")
        print("║  intercept calls until this is fixed.            ║")
        print("║                                                 ║")
        print("║  Quick fix (WirePlumber 0.5+):                   ║")
        print("║  mkdir -p ~/.config/wireplumber/wireplumber.conf.d  ║")
        print("║  bash scripts/disable-wireplumber-hfp.sh        ║")
        print("║  (or run the fix commands from the logs above)   ║")
        print("╚══════════════════════════════════════════════════╝")
        print()

    while True:
        try:
            line = input("hfp> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break

        if not line:
            continue

        # Parse command and arguments
        parts = line.split(maxsplit=1)
        cmd = parts[0].lower()
        args = parts[1] if len(parts) > 1 else ""

        if cmd in ("quit", "exit", "q"):
            break
        elif cmd == "help":
            _cmd_help()
        elif cmd == "call":
            _cmd_call(args)
        elif cmd == "speak":
            _cmd_speak(args)
        elif cmd in ("hangup", "end", "h"):
            _cmd_hangup()
        elif cmd in ("status", "st"):
            _cmd_status()
        elif cmd in ("connect", "conn"):
            _cmd_connect()
        elif cmd == "redial":
            _cmd_redial()
        elif cmd == "transcribe":
            _cmd_transcribe(args)
        elif cmd in ("bot-call", "botcall", "bot"):
            _cmd_bot_call(args)
        elif cmd in ("bot-stop", "botstop"):
            _cmd_bot_stop(args)
        else:
            print(f"[!] Unknown command: {cmd}. Type 'help' for commands.")

    # Cleanup
    print("\nShutting down...")
    _stop_bot()
    if _slc:
        _slc.hangup()
        _slc.stop()
    if _bridge:
        _bridge.stop_rx()
        _bridge.close()
    if _loop:
        _loop.quit()


# ── Entry point ───────────────────────────────────────────────────────────────

def check_dependencies():
    """Check required packages are available."""
    import sys as _sys
    missing = []
    try:
        import dbus  # noqa: F401
    except ImportError:
        missing.append(
            "python-dbus  (Debian: sudo apt install python3-dbus  |  "
            "Arch: sudo pacman -S python-dbus)"
        )

    try:
        from gi.repository import GLib  # noqa: F401
    except ImportError:
        missing.append(
            "PyGObject  (Debian: sudo apt install python3-gi  |  "
            "Arch: sudo pacman -S python-gobject)"
        )

    try:
        import gtts  # noqa: F401
    except ImportError:
        missing.append("gtts (pip install gtts)")

    try:
        import speech_recognition  # noqa: F401
    except ImportError:
        missing.append("SpeechRecognition (pip install SpeechRecognition)")

    if missing:
        print("Missing dependencies:")
        for m in missing:
            print(f"  • {m}")
        print()
        # Check if running under uv (which uses an isolated Python)
        if _sys.prefix != _sys.base_prefix:
            pass  # Already in a venv, just missing the packages
        # If outside a venv but still failing, suggest using system Python
        if _sys.prefix == _sys.base_prefix:
            # Non-venv: if we're here despite packages being installed,
            # we might be in an isolated uv shim.
            import os as _os
            uv_path = _os.environ.get("UV_PYTHON")
            if uv_path is not None:
                print(
                    "You're running under uv, which uses an isolated Python.\n"
                    "  Try: python main.py   (uses your system Python)\n"
                    "  Or create a venv with: python -m venv .venv --system-site-packages\n"
                    "    source .venv/bin/activate && pip install gtts && python main.py"
                )
        print()


def parse_args():
    parser = argparse.ArgumentParser(
        description="Mock HFP — Bluetooth Hands-Free console app"
    )
    parser.add_argument("--debug", action="store_true", help="Enable debug logging")
    return parser.parse_args()


def main():
    args = parse_args()

    level = logging.DEBUG if args.debug else logging.INFO
    logging.basicConfig(
        level=level,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%H:%M:%S",
    )
    # Quiet D-Bus logging
    logging.getLogger("dbus").setLevel(logging.WARNING)
    logging.getLogger("gi").setLevel(logging.WARNING)

    if platform.system() != "Linux":
        print("HFP is only supported on Linux.")
        sys.exit(1)

    check_dependencies()

    # Start D-Bus/GLib thread (runs the BlueZ profile)
    t = threading.Thread(target=register_profile, daemon=True, name="DBus-GLib")
    t.start()

    # Small delay for profile registration
    time.sleep(0.5)

    # Interactive loop on main thread
    interactive_loop()


if __name__ == "__main__":
    main()
