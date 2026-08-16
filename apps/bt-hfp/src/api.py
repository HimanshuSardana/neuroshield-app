"""
bt-hfp API — FastAPI wrapper around the Bluetooth HFP service.

Exposes endpoints for:
- POST /call — make an outbound call
- GET /status — get connection and call status
- POST /speak — speak text over an active call
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import subprocess
import threading
import time
from typing import Optional

app = FastAPI(title="bt-hfp API", version="0.1.0")

# ── State ────────────────────────────────────────────────────────────────────

_call_state = {
    "connected": False,
    "device_name": None,
    "device_address": None,
    "call_active": False,
    "current_number": None,
    "call_history": [],
}

# ── Models ───────────────────────────────────────────────────────────────────

class CallRequest(BaseModel):
    number: str

class SpeakRequest(BaseModel):
    text: str

class StatusResponse(BaseModel):
    connected: bool
    device_name: Optional[str] = None
    device_address: Optional[str] = None
    call_active: bool
    current_number: Optional[str] = None
    call_history: list[str]

class CallResponse(BaseModel):
    status: str
    number: str
    message: str

# ── HFP Process ──────────────────────────────────────────────────────────────

_hfp_process: Optional[subprocess.Popen] = None

def _start_hfp_process():
    """Start the HFP process in the background."""
    global _hfp_process
    import os
    src_dir = os.path.join(os.path.dirname(__file__))
    _hfp_process = subprocess.Popen(
        ["python3", "main.py", "--api-mode"],
        cwd=src_dir,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

# ── Endpoints ────────────────────────────────────────────────────────────────

@app.get("/status", response_model=StatusResponse)
async def get_status():
    """Get current connection and call status."""
    return StatusResponse(**_call_state)

@app.post("/call", response_model=CallResponse)
async def make_call(request: CallRequest):
    """Make an outbound call to a phone number."""
    if not _call_state["connected"]:
        raise HTTPException(
            status_code=503,
            detail="No phone connected. Connect a phone via Bluetooth first."
        )

    if _call_state["call_active"]:
        raise HTTPException(
            status_code=409,
            detail="A call is already in progress."
        )

    number = request.number.strip()
    if not number:
        raise HTTPException(status_code=400, detail="Phone number is required")

    # Send command to HFP process
    if _hfp_process and _hfp_process.poll() is None:
        _hfp_process.stdin.write(f"call {number}\n")
        _hfp_process.stdin.flush()
    else:
        # Fallback: send AT command directly via D-Bus
        _send_at_command(f"ATD{number};")

    _call_state["call_active"] = True
    _call_state["current_number"] = number
    _call_state["call_history"].append(number)

    return CallResponse(
        status="dialing",
        number=number,
        message=f"Dialing {number}..."
    )

@app.post("/hangup")
async def hangup():
    """Hang up the current call."""
    if not _call_state["call_active"]:
        raise HTTPException(status_code=400, detail="No active call")

    if _hfp_process and _hfp_process.poll() is None:
        _hfp_process.stdin.write("hangup\n")
        _hfp_process.stdin.flush()

    _call_state["call_active"] = False
    _call_state["current_number"] = None

    return {"status": "hung_up", "message": "Call ended"}

@app.post("/speak")
async def speak(request: SpeakRequest):
    """Speak text over an active call using TTS."""
    if not _call_state["call_active"]:
        raise HTTPException(status_code=400, detail="No active call")

    if _hfp_process and _hfp_process.poll() is None:
        _hfp_process.stdin.write(f'speak "{request.text}"\n')
        _hfp_process.stdin.flush()

    return {"status": "speaking", "text": request.text}

@app.post("/answer")
async def answer():
    """Answer an incoming call."""
    if _hfp_process and _hfp_process.poll() is None:
        _hfp_process.stdin.write("answer\n")
        _hfp_process.stdin.flush()

    return {"status": "answered"}

# ── Startup ──────────────────────────────────────────────────────────────────

@app.on_event("startup")
async def startup():
    """Start the HFP process on server startup."""
    _start_hfp_process()
    # Give it time to initialize
    time.sleep(2)

@app.on_event("shutdown")
async def shutdown():
    """Stop the HFP process on server shutdown."""
    global _hfp_process
    if _hfp_process:
        _hfp_process.terminate()
        _hfp_process.wait(timeout=5)
        _hfp_process = None
