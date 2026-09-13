#!/usr/bin/env python3
"""
call_agent.py — Make a call and run a Sarvam AI voice agent on the line.

This script:
  1. Connects to a paired phone via Bluetooth HFP
  2. Dials a given phone number
  3. When the call connects, activates a Sarvam AI voice agent
     that greets the recipient and holds a Hindi conversation

Usage:
    python call_agent.py <phone_number> [--lang hi] [--greeting "नमस्ते"]

Examples:
    python call_agent.py +919876543210
    python call_agent.py +919876543210 --lang hi --greeting "नमस्ते, मैं न्यूरोशील्ड से बोल रहा हूँ"

Requirements:
    sudo apt install bluez python3-dbus python3-gi
    pip install sarvamai gtts pydub SpeechRecognition
    export SARVAM_API_KEY=your_key_here
"""
from __future__ import annotations

import argparse
import logging
import os
import platform
import sys
import threading
import time
from typing import Optional

logger = logging.getLogger("call_agent")

# ── Globals ───────────────────────────────────────────────────────────────────

_slc = None
_bridge = None
_bot = None
_loop = None
_bus = None
_connected_device = None
_current_call_active = False
_negotiated_codec = 1  # 1=CVSD, 2=mSBC
_profile_registered = threading.Event()
_profile_registration_ok = False

# Agent config
_agent_language = "hi"
_agent_greeting = None
_agent_system_prompt = None

HFP_HF_UUID = "0000111e-0000-1000-8000-00805f9b34fb"
HFP_AG_UUID = "0000111f-0000-1000-8000-00805f9b34fb"
PROFILE_DBUS_PATH = "/com/callagent/HfpProfile"

# Target phone number to dial
_target_number: Optional[str] = None
_call_dialed = False
_call_answered = threading.Event()


# ── D-Bus Profile ─────────────────────────────────────────────────────────────

def register_profile():
    """Register HFP HF profile with BlueZ (runs in GLib thread)."""
    global _bus, _loop, _profile_registration_ok

    import dbus
    import dbus.mainloop.glib
    import dbus.service
    from gi.repository import GLib

    dbus.mainloop.glib.DBusGMainLoop(set_as_default=True)
    _bus = dbus.SystemBus()
    _loop = GLib.MainLoop()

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

            device_name = _get_device_name(str(device_path))
            device_addr = _addr_from_path(str(device_path))
            _connected_device = {"path": str(device_path),
                                 "name": device_name,
                                 "address": device_addr}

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

    from dbus.service import Object as DbusObject
    hfp_profile = HfpProfile(_bus, PROFILE_DBUS_PATH)

    profile_mgr = dbus.Interface(
        _bus.get_object("org.bluez", "/org/bluez"),
        "org.bluez.ProfileManager1",
    )

    options = {
        "Name": dbus.String("CallAgent"),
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
                "Quick fix:\n"
                "  mkdir -p ~/.config/wireplumber/wireplumber.conf.d\n"
                "  echo 'monitor.bluez.properties = {\n"
                '    bluez5.hfphsp-backend = "none",\n'
                "  }' > ~/.config/wireplumber/wireplumber.conf.d/51-disable-hfp.conf\n"
                "  systemctl --user restart wireplumber"
            )
        else:
            logger.error("Failed to register HFP profile: %s", e)
        _profile_registered.set()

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
        agent = Agent(_bus, "/com/callagent/Agent")
        agent_mgr = dbus.Interface(
            _bus.get_object("org.bluez", "/org/bluez"),
            "org.bluez.AgentManager1",
        )
        agent_mgr.RegisterAgent("/com/callagent/Agent", "NoInputNoOutput")
        agent_mgr.RequestDefaultAgent("/com/callagent/Agent")
        logger.debug("Pairing agent registered")
    except Exception as e:
        logger.warning("Could not register pairing agent: %s", e)


def _get_device_name(device_path: str) -> str:
    try:
        import dbus
        device = _bus.get_object("org.bluez", device_path)
        props = dbus.Interface(device, "org.freedesktop.DBus.Properties")
        return str(props.Get("org.bluez.Device1", "Alias"))
    except Exception:
        return device_path.split("/")[-1]


def _addr_from_path(device_path: str) -> str:
    try:
        dev = device_path.split("/")[-1]
        if dev.startswith("dev_"):
            return dev[4:].replace("_", ":")
    except Exception:
        pass
    return ""


# ── SLC callbacks ─────────────────────────────────────────────────────────────

def _on_slc_established(device_path: str):
    global _target_number, _call_dialed
    logger.info("SLC established — dialing %s", _target_number)
    print(f"[call-agent] SLC established, dialing {_target_number}...")
    # Auto-dial the target number once SLC is ready
    if _slc and _target_number and not _call_dialed:
        time.sleep(0.5)
        _slc.dial(_target_number)
        _call_dialed = True
        print(f"[call-agent] Dialing {_target_number}...")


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
    print("[call-agent] Phone disconnected")


def _on_incoming_call(number: str):
    logger.info("Incoming call from %s — auto-answering", number)
    if _slc:
        time.sleep(1.0)
        _slc.answer()


def _on_call_active():
    global _current_call_active, _bridge, _bot
    _current_call_active = True
    logger.info("Call active — starting voice agent")
    print("[call-agent] Call active! Starting Sarvam AI voice agent...")
    _call_answered.set()
    _open_sco_audio()


def _on_call_ended():
    global _current_call_active, _bridge
    _current_call_active = False
    logger.info("Call ended")
    print("[call-agent] Call ended")
    _stop_bot()
    if _bridge:
        try:
            _bridge.stop_rx()
            _bridge.close()
        except Exception:
            pass
        _bridge = None
    # Signal that we're done
    _call_answered.set()


def _on_codec_negotiated(codec: int):
    global _negotiated_codec
    _negotiated_codec = codec
    name = "mSBC" if codec == 2 else "CVSD"
    logger.info("Codec: %s", name)


def _on_outgoing_alerting():
    logger.info("Outgoing call: remote is ringing...")
    print("[call-agent] Remote phone is ringing...")


def _on_transcription(text: str):
    """Called when incoming audio is transcribed to text."""
    print(f"\r[Remote] {text}")


def _open_sco_audio():
    """Open SCO audio channel and start the voice agent."""
    global _bridge, _bot, _negotiated_codec, _agent_language, _agent_greeting

    if not _connected_device:
        logger.error("No connected device for SCO")
        return

    from bridge import SCOBridge
    _bridge = SCOBridge()

    address = _connected_device["address"]
    device_path = _connected_device["path"]
    if not address:
        logger.error("Cannot derive BT address")
        _bridge = None
        return

    # Try MediaTransport1 first
    if _bus is not None:
        logger.info("Attempting MediaTransport1 SCO acquisition...")
        ok = _bridge.connect_via_transport(device_path, _bus)
        if ok:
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

    # Start RX (hear remote caller) with transcription
    ok = _bridge.start_rx(on_transcription=_on_transcription)
    if not ok:
        logger.error("SCO RX failed to start")
        _bridge = None
        return

    logger.info("SCO audio active — launching voice agent")
    print("[call-agent] SCO audio active, voice agent is live!")

    # Start the Sarvam AI voice agent
    _start_voice_agent()


def _start_voice_agent():
    """Start the Sarvam AI voice agent bot."""
    global _bot, _bridge, _negotiated_codec, _agent_language, _agent_greeting, _agent_system_prompt

    if not _bridge:
        print("[call-agent] No audio bridge available")
        return

    if not os.environ.get("SARVAM_API_KEY"):
        print("[call-agent] SARVAM_API_KEY not set! Voice agent cannot start.")
        print("            Set it: export SARVAM_API_KEY=your_key_here")
        return

    # Disable Google transcription (bot handles its own STT)
    if _bridge._transcriber:
        _bridge._transcriber.set_enabled(False)

    from sarvam_bot import SarvamBot

    rate = 16000 if _negotiated_codec == 2 else 8000

    def on_status(msg: str):
        print(f"  {msg}")

    _bot = SarvamBot(
        send_pcm=_bridge.send_pcm,
        on_status=on_status,
        sample_rate=rate,
        greeting=_agent_greeting,
        system_prompt=_agent_system_prompt,
        language=_agent_language,
    )

    _bot.start()
    _bridge.set_pcm_handler(_bot.feed_audio)

    print(f"[call-agent] Voice agent active (language: {_agent_language}, rate: {rate} Hz)")


def _stop_bot():
    """Stop the bot if running."""
    global _bot
    if _bot:
        try:
            _bot.stop()
        except Exception:
            pass
        _bot = None
    if _bridge:
        try:
            _bridge.set_pcm_handler(None)
        except Exception:
            pass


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
    import subprocess
    logger.info("Connecting to %s...", device_path)
    for attempt in range(3):
        try:
            result = subprocess.run(
                [
                    "gdbus", "call", "--system",
                    "--dest", "org.bluez",
                    "--object-path", device_path,
                    "--method", "org.bluez.Device1.ConnectProfiles",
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


# ── Main ──────────────────────────────────────────────────────────────────────

def parse_args():
    parser = argparse.ArgumentParser(
        description="Call Agent — Make a call with Sarvam AI voice agent"
    )
    parser.add_argument(
        "number",
        help="Phone number to call (e.g., +919876543210)"
    )
    parser.add_argument(
        "--lang",
        default="hi",
        choices=["hi", "en", "bn", "ta", "te", "mr", "gu", "kn", "ml", "or", "pa"],
        help="Agent language (default: hi)"
    )
    parser.add_argument(
        "--greeting",
        default=None,
        help="Custom greeting text (default: auto-generated based on language)"
    )
    parser.add_argument(
        "--system-prompt",
        default=None,
        help="System prompt for the AI agent"
    )
    parser.add_argument(
        "--debug",
        action="store_true",
        help="Enable debug logging"
    )
    return parser.parse_args()


def main():
    global _target_number, _agent_language, _agent_greeting, _agent_system_prompt

    args = parse_args()

    _target_number = args.number.strip()
    _agent_language = args.lang
    _agent_greeting = args.greeting
    _agent_system_prompt = args.system_prompt

    # Default greetings per language
    default_greetings = {
        "hi": "नमस्ते, मैं न्यूरोशील्ड AI सहायक हूँ। मैं आपकी स्वास्थ्य संबंधी सहायता के लिए यहाँ हूँ। कृपया बोलिए।",
        "en": "Hello, I'm the NeuroShield AI assistant. I'm here to help you with health-related queries. Please speak.",
        "bn": "নমস্কার, আমি নিউরোশিল্ড AI সহকারী। আমি আপনার স্বাস্থ্য সম্পর্কিত প্রশ্নে সাহায্য করতে এখানে আছি। অনুগ্রহ করে কথা বলুন।",
        "ta": "வணக்கம், நான் நியூரோஷீல்ட் AI உதவியாளர். உங்கள் சுகாதார கேள்விகளில் உதவ நான் இங்கே இருக்கிறேன். தயவுசெய்து பேசுங்கள்.",
        "te": "నమస్కారం, నేను న్యూరోషీల్డ్ AI సహాయకుడిని. మీ ఆరోగ్య ప్రశ్నలలో సహాయం చేయడానికి నేను ఇక్కడ ఉన్నాను. దయచేసి మాట్లాడండి.",
        "mr": "नमस्कार, मी न्यूरोशील्ड AI सहायक आहे. तुमच्या आरोग्य संबंधीच्या प्रश्नांमध्ये मदत करण्यासाठी मी येथे आहे. कृपया बोला.",
        "gu": "નમસ્તે, હું ન્યુરોશીલ્ડ AI સહાયક છું. તમારા આરોગ્ય સંબંધિત પ્રશ્નોમાં મદદ કરવા માટે હું અહીં છું. કૃપા કરીને બોલો.",
        "kn": "ನಮಸ್ಕಾರ, ನಾನು ನ್ಯೂರೋಶೀಲ್ಡ್ AI ಸಹಾಯಕ. ನಿಮ್ಮ ಆರೋಗ್ಯ ಸಂಬಂಧಿತ ಪ್ರಶ್ನೆಗಳಲ್ಲಿ ಸಹಾಯ ಮಾಡಲು ನಾನು ಇಲ್ಲಿದ್ದೇನೆ. ದಯವಿಟ್ಟು ಮಾತನಾಡಿ.",
        "ml": "നമസ്കാരം, ഞാൻ ന്യൂറോഷീൽഡ് AI അസിസ്റ്റന്റ് ആണ്. നിങ്ങളുടെ ആരോഗ്യ സംബന്ധമായ ചോദ്യങ്ങളിൽ സഹായിക്കാൻ ഞാൻ ഇവിടെയുണ്ട്. ദയവായി സംസാരിക്കൂ.",
        "or": "ନମସ୍କାର, ମୁଁ ନ୍ୟୁରୋଶିଲ୍ଡ AI ସହାୟକ। ଆପଣଙ୍କ ସ୍ୱାସ୍ଥ୍ୟ ସମ୍ପର୍କିତ ପ୍ରଶ୍ନରେ ସାହାଯ୍ୟ କରିବାକୁ ମୁଁ ଏଠାରେ ଅଛି। ଦୟାକରି କଥା କୁହନ୍ତୁ।",
        "pa": "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ਨਿਊਰੋਸ਼ੀਲਡ AI ਸਹਾਇਕ ਹਾਂ। ਤੁਹਾਡੀਆਂ ਸਿਹਤ ਸੰਬੰਧੀ ਸਵਾਲਾਂ ਵਿੱਚ ਮਦਦ ਕਰਨ ਲਈ ਮੈਂ ਇੱਥੇ ਹਾਂ। ਕਿਰਪਾ ਕਰਕੇ ਬੋਲੋ।",
    }

    if not _agent_greeting:
        _agent_greeting = default_greetings.get(_agent_language, default_greetings["hi"])

    # Logging setup
    level = logging.DEBUG if args.debug else logging.INFO
    logging.basicConfig(
        level=level,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%H:%M:%S",
    )
    logging.getLogger("dbus").setLevel(logging.WARNING)
    logging.getLogger("gi").setLevel(logging.WARNING)

    if platform.system() != "Linux":
        print("[!] HFP is only supported on Linux.")
        sys.exit(1)

    # Check SARVAM_API_KEY
    if not os.environ.get("SARVAM_API_KEY"):
        print("[!] SARVAM_API_KEY environment variable not set.")
        print("    Set it: export SARVAM_API_KEY=your_key_here")
        sys.exit(1)

    print("╔══════════════════════════════════════════════════════════╗")
    print("║            Call Agent — Sarvam AI Voice                  ║")
    print("╠══════════════════════════════════════════════════════════╣")
    print(f"║  Target: {_target_number:<46} ║")
    print(f"║  Language: {_agent_language:<44} ║")
    print("║                                                          ║")
    print("║  Waiting for Bluetooth connection...                     ║")
    print("║  Make sure your phone is paired and nearby.              ║")
    print("╚══════════════════════════════════════════════════════════╝")
    print()

    # Start D-Bus/GLib thread
    t = threading.Thread(target=register_profile, daemon=True, name="DBus-GLib")
    t.start()

    # Wait for profile registration
    _profile_registered.wait(timeout=5.0)

    if not _profile_registration_ok:
        print("[!] HFP profile could not be registered.")
        print("    Check if WirePlumber is claiming the HFP profile.")
        sys.exit(1)

    # Wait for phone connection
    print("[call-agent] Waiting for phone connection...")
    _wait_for_connection(timeout=30)

    if not _connected_device:
        print("[!] No phone connected within 30 seconds.")
        print("    Make sure your phone is paired and Bluetooth is on.")
        sys.exit(1)

    print(f"[call-agent] Connected to {_connected_device['name']}")

    # Wait for call to be answered (or timeout)
    print(f"[call-agent] Waiting for {_target_number} to answer...")
    answered = _call_answered.wait(timeout=60)

    if not answered and not _current_call_active:
        print("[!] Call was not answered within 60 seconds.")
        _cleanup()
        sys.exit(1)

    # Keep running until call ends
    print("[call-agent] Voice agent is running. Press Ctrl+C to stop.")
    try:
        while _current_call_active:
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\n[call-agent] Stopping...")
    finally:
        _cleanup()


def _wait_for_connection(timeout: float = 30):
    """Wait for a phone to connect via HFP."""
    global _connected_device
    start = time.monotonic()
    while not _connected_device and (time.monotonic() - start) < timeout:
        # Try to auto-connect to a paired device
        if not _connected_device:
            devices = find_paired_hfp_devices()
            for d in devices:
                if d["connected"]:
                    _connected_device = d
                    break
            if not _connected_device and devices:
                # Try to connect to the first available device
                target = devices[0]
                print(f"[call-agent] Auto-connecting to {target['name']}...")
                connect_to_device(target["path"])
        time.sleep(1.0)


def _cleanup():
    """Clean up all resources."""
    _stop_bot()
    if _slc:
        try:
            _slc.hangup()
            _slc.stop()
        except Exception:
            pass
    if _bridge:
        try:
            _bridge.stop_rx()
            _bridge.close()
        except Exception:
            pass
    if _loop:
        try:
            _loop.quit()
        except Exception:
            pass


if __name__ == "__main__":
    main()
