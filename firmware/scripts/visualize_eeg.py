#!/usr/bin/env python3
"""Real-time EEG visualization with filtering indicator."""

import serial
import matplotlib.pyplot as plt
import matplotlib.animation as animation
from collections import deque
import numpy as np

PORT = "/dev/ttyUSB0"
BAUD = 115200
MAX_POINTS = 500  # ~2 seconds at 256 Hz
WINDOW_SEC = 2

values = deque(maxlen=MAX_POINTS)

ser = serial.Serial(PORT, BAUD, timeout=0.1)

fig, ax = plt.subplots(figsize=(12, 5))
fig.patch.set_facecolor("#0a0a0a")
ax.set_facecolor("#0a0a0a")

(line,) = ax.plot([], [], color="#00ffcc", linewidth=1.2)
ax.set_ylim(-500, 500)
ax.set_xlim(0, WINDOW_SEC)
ax.set_xlabel("Time (s)", color="#666", fontsize=10)
ax.set_ylabel("Amplitude", color="#666", fontsize=10)
ax.set_title("⚡ EEG Filtered (0.5–29.5 Hz)", color="#00ffcc", fontsize=13, fontweight="bold", pad=12)
ax.tick_params(colors="#444", labelsize=9)
ax.spines[:].set_color("#222")
ax.grid(True, alpha=0.1, color="#00ffcc")

# Add band labels
ax.axhspan(8, 13, alpha=0.05, color="green", label="Alpha (8-13 Hz)")
ax.axhspan(13, 30, alpha=0.05, color="yellow", label="Beta (13-30 Hz)")
ax.axhspan(-13, -8, alpha=0.05, color="green")
ax.axhspan(-30, -13, alpha=0.05, color="yellow")
ax.legend(loc="upper right", fontsize=8, facecolor="#111", edgecolor="#333", labelcolor="#aaa")


def read_serial():
    while ser.in_waiting:
        try:
            line = ser.readline().decode("ascii", errors="ignore").strip()
            if line:
                val = float(line)
                values.append(val)
        except (ValueError, UnicodeDecodeError):
            pass


def animate(frame):
    read_serial()

    if len(values) < 2:
        return (line,)

    t = np.linspace(0, len(values) / 256, len(values))
    line.set_data(t, list(values))

    if t[-1] > WINDOW_SEC:
        ax.set_xlim(t[-1] - WINDOW_SEC, t[-1])
    else:
        ax.set_xlim(0, WINDOW_SEC)

    # Auto-scale Y
    if len(values) > 10:
        recent = list(values)[-100:]
        y_max = max(abs(min(recent)), abs(max(recent)))
        y_lim = max(y_max * 1.2, 100)
        ax.set_ylim(-y_lim, y_lim)

    return (line,)


ani = animation.FuncAnimation(fig, animate, interval=16, blit=True)

plt.tight_layout()
plt.show()

ser.close()
