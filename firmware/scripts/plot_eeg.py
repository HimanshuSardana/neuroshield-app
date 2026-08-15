#!/usr/bin/env python3
"""Real-time EEG waveform with raw + filtered signal."""

import serial
import matplotlib.pyplot as plt
import matplotlib.animation as animation
from collections import deque

PORT = "/dev/ttyUSB0"
BAUD = 115200
MAX_POINTS = 750
WINDOW_SEC = 3

raw_values = deque(maxlen=MAX_POINTS)
filtered_values = deque(maxlen=MAX_POINTS)
timestamps = deque(maxlen=MAX_POINTS)

ser = serial.Serial(PORT, BAUD, timeout=0.1)

fig, ax = plt.subplots(figsize=(14, 5))
fig.patch.set_facecolor("#0a0a0a")
ax.set_facecolor("#0a0a0a")

# Raw signal (dim)
(line_raw,) = ax.plot([], [], color="#334455", linewidth=0.8, alpha=0.5, label="Raw")
# Filtered signal (bright)
(line_filt,) = ax.plot([], [], color="#00ffcc", linewidth=1.5, antialiased=True, label="Filtered")
# Glow
(line_glow,) = ax.plot([], [], color="#00d4aa", linewidth=4, alpha=0.2)

ax.set_ylim(0, 4095)
ax.set_xlim(0, WINDOW_SEC)
ax.set_xlabel("Time (s)", color="#666", fontsize=10)
ax.set_ylabel("Amplitude", color="#666", fontsize=10)
ax.set_title("⚡ NeuroShield EEG — Filtered", color="#00ffcc", fontsize=13, fontweight="bold", pad=12)
ax.tick_params(colors="#444", labelsize=9)
ax.spines[:].set_color("#222")
ax.grid(True, alpha=0.08, color="#00ffcc")
ax.legend(loc="upper right", facecolor="#111", edgecolor="#333", labelcolor="#aaa")


def read_serial():
    while ser.in_waiting:
        try:
            line = ser.readline().decode("ascii", errors="ignore").strip()
            if not line or line.startswith("raw_a"):
                continue
            parts = line.split(",")
            if len(parts) == 3:
                raw = int(parts[0])
                filt = int(parts[1])
                ts = int(parts[2]) / 1_000_000
                raw_values.append(raw)
                filtered_values.append(filt)
                timestamps.append(ts)
        except (ValueError, UnicodeDecodeError):
            pass


def animate(frame):
    read_serial()

    if len(timestamps) < 2:
        return (line_raw, line_filt, line_glow)

    t0 = timestamps[0]
    t = [x - t0 for x in timestamps]

    line_raw.set_data(t, list(raw_values))
    line_filt.set_data(t, list(filtered_values))
    line_glow.set_data(t, list(filtered_values))

    if t[-1] > WINDOW_SEC:
        ax.set_xlim(t[-1] - WINDOW_SEC, t[-1])
    else:
        ax.set_xlim(0, WINDOW_SEC)

    return (line_raw, line_filt, line_glow)


ani = animation.FuncAnimation(fig, animate, interval=16, blit=True)

plt.tight_layout()
plt.show()

ser.close()
