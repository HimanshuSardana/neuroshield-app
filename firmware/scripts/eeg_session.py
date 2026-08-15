#!/usr/bin/env python3
"""Interactive EEG session with questions and live stats."""

import serial
import matplotlib.pyplot as plt
import matplotlib.animation as animation
from collections import deque
import time
import threading
import sys

PORT = "/dev/ttyUSB0"
BAUD = 115200
MAX_POINTS = 750
WINDOW_SEC = 3

# Stats tracking
timestamps = deque(maxlen=MAX_POINTS)
values = deque(maxlen=MAX_POINTS)
session_log = []
session_start = time.time()

# Questions to ask
QUESTIONS = [
    "How are you feeling right now? (relaxed / focused / tired / anxious)",
    "Close your eyes for 10 seconds. What do you notice?",
    "Think about a math problem: 17 × 23. What's the answer?",
    "Take 3 deep breaths. How's the signal now?",
    "回忆一下你今天吃了什么。 (Think about what you ate today.)",
    "Now try to relax completely for 10 seconds.",
    "Think about a happy memory. What is it?",
    "Open your eyes wide and raise your eyebrows.",
    "Clench your jaw tightly for 5 seconds... now release.",
    "Final question: how would you rate your focus 1-10?",
]

question_idx = 0

ser = serial.Serial(PORT, BAUD, timeout=0.1)

# ── Plot setup ──
fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(14, 7), height_ratios=[3, 1],
                                gridspec_kw={"hspace": 0.3})
fig.patch.set_facecolor("#0a0a0a")

# Waveform
ax1.set_facecolor("#0a0a0a")
(line_glow,) = ax1.plot([], [], color="#00d4aa", linewidth=4, alpha=0.3)
(line,) = ax1.plot([], [], color="#00ffcc", linewidth=1.5)
ax1.set_ylim(0, 4095)
ax1.set_xlim(0, WINDOW_SEC)
ax1.set_ylabel("Amplitude", color="#666", fontsize=10)
ax1.set_title("⚡ NeuroShield EEG — Interactive Session", color="#00ffcc",
              fontsize=13, fontweight="bold", pad=12)
ax1.tick_params(colors="#444", labelsize=9)
ax1.spines[:].set_color("#222")
ax1.grid(True, alpha=0.08, color="#00ffcc")

# Stats bar
ax2.set_facecolor("#0a0a0a")
ax2.set_xlim(0, 10)
ax2.set_ylim(0, 1)
ax2.axis("off")

# Stats text elements
stats_text = ax2.text(0.02, 0.7, "", color="#00ffcc", fontsize=11,
                      fontfamily="monospace", transform=ax2.transAxes)
question_text = ax2.text(0.02, 0.2, "", color="#ffcc00", fontsize=12,
                         fontweight="bold", transform=ax2.transAxes)
time_text = ax2.text(0.98, 0.7, "", color="#666", fontsize=10,
                     ha="right", transform=ax2.transAxes)


def read_serial():
    while ser.in_waiting:
        try:
            line = ser.readline().decode("ascii", errors="ignore").strip()
            if not line or line.startswith("raw"):
                continue
            parts = line.split(",")
            if len(parts) == 2:
                val = int(parts[0])
                ts = int(parts[1]) / 1_000_000
                timestamps.append(ts)
                values.append(val)
        except (ValueError, UnicodeDecodeError):
            pass


def ask_question():
    global question_idx
    if question_idx < len(QUESTIONS):
        q = QUESTIONS[question_idx]
        question_text.set_text(f"💬 {q}")
        session_log.append({
            "time": time.time() - session_start,
            "question": q,
        })
        question_idx += 1
    else:
        question_text.set_text("✅ Session complete! Great work.")


def animate(frame):
    read_serial()

    # Update waveform
    if len(timestamps) >= 2:
        t0 = timestamps[0]
        t = [x - t0 for x in timestamps]
        line.set_data(t, list(values))
        line_glow.set_data(t, list(values))

        if t[-1] > WINDOW_SEC:
            ax1.set_xlim(t[-1] - WINDOW_SEC, t[-1])
        else:
            ax1.set_xlim(0, WINDOW_SEC)

    # Update stats
    if len(values) >= 10:
        recent = list(values)[-100:]
        mean_val = sum(recent) / len(recent)
        min_val = min(recent)
        max_val = max(recent)
        variance = sum((x - mean_val) ** 2 for x in recent) / len(recent)
        import math
        std_dev = math.sqrt(variance)

        stats_text.set_text(
            f"Mean: {mean_val:.0f}  |  "
            f"Min: {min_val}  |  Max: {max_val}  |  "
            f"StdDev: {std_dev:.1f}  |  "
            f"Samples: {len(values)}"
        )

    # Update time
    elapsed = time.time() - session_start
    mins, secs = divmod(int(elapsed), 60)
    time_text.set_text(f"{mins:02d}:{secs:02d}")

    return (line, line_glow, stats_text, question_text, time_text)


# Ask questions every 20 seconds
def question_timer():
    while True:
        time.sleep(20)
        ask_question()


timer_thread = threading.Thread(target=question_timer, daemon=True)
timer_thread.start()

# Ask first question immediately
ask_question()

ani = animation.FuncAnimation(fig, animate, interval=16, blit=True)

plt.tight_layout()
plt.show()

# Save session log
import json
log_file = f"eeg_session_{int(session_start)}.json"
with open(log_file, "w") as f:
    json.dump({
        "start_time": session_start,
        "duration_sec": time.time() - session_start,
        "total_samples": len(values),
        "log": session_log,
    }, f, indent=2)
print(f"\nSession saved to {log_file}")

ser.close()
