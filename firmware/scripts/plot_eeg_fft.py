#!/usr/bin/env python3
"""Real-time EEG with FFT frequency analysis."""

import serial
import matplotlib.pyplot as plt
import matplotlib.animation as animation
import numpy as np
from collections import deque

PORT = "/dev/ttyUSB0"
BAUD = 115200
SAMPLE_RATE = 250
FFT_SIZE = 512  # ~2 seconds of data for FFT
MAX_WAVEFORM = 750

# Ring buffers
filtered_values = deque(maxlen=MAX_WAVEFORM)
timestamps = deque(maxlen=MAX_WAVEFORM)

ser = serial.Serial(PORT, BAUD, timeout=0.1)

# ── Figure setup ──
fig, (ax_wave, ax_fft) = plt.subplots(2, 1, figsize=(14, 8),
                                       height_ratios=[2, 1],
                                       gridspec_kw={"hspace": 0.3})
fig.patch.set_facecolor("#0a0a0a")

# ── Waveform plot ──
ax_wave.set_facecolor("#0a0a0a")
(line_glow,) = ax_wave.plot([], [], color="#00d4aa", linewidth=4, alpha=0.2)
(line_filt,) = ax_wave.plot([], [], color="#00ffcc", linewidth=1.5)
ax_wave.set_ylim(0, 4095)
ax_wave.set_xlim(0, 3)
ax_wave.set_ylabel("Amplitude", color="#666", fontsize=10)
ax_wave.set_title("⚡ NeuroShield EEG — Real-time FFT", color="#00ffcc",
                  fontsize=13, fontweight="bold", pad=12)
ax_wave.tick_params(colors="#444", labelsize=9)
ax_wave.spines[:].set_color("#222")
ax_wave.grid(True, alpha=0.08, color="#00ffcc")

# ── FFT plot ──
ax_fft.set_facecolor("#0a0a0a")

# Brain wave bands
BANDS = [
    {"name": "Delta", "range": (1, 4), "color": "#9333ea"},   # purple
    {"name": "Theta", "range": (4, 8), "color": "#3b82f6"},   # blue
    {"name": "Alpha", "range": (8, 13), "color": "#22c55e"},  # green
    {"name": "Beta", "range": (13, 30), "color": "#eab308"},  # yellow
    {"name": "Gamma", "range": (30, 50), "color": "#ef4444"}, # red
]

# Create bar containers for each band
band_bars = []
band_labels = []
band_powers = []
for i, band in enumerate(BANDS):
    bar = ax_fft.bar(i, 0, color=band["color"], alpha=0.7, width=0.7)
    band_bars.append(bar)
    label = ax_fft.text(i, -5, band["name"], ha="center", color=band["color"],
                        fontsize=10, fontweight="bold")
    band_labels.append(label)
    power = ax_fft.text(i, 0, "", ha="center", color="white", fontsize=8,
                        va="bottom")
    band_powers.append(power)

ax_fft.set_xlim(-0.5, len(BANDS) - 0.5)
ax_fft.set_ylim(0, 100)
ax_fft.set_ylabel("Power", color="#666", fontsize=10)
ax_fft.set_xlabel("Brain Wave Band", color="#666", fontsize=10)
ax_fft.set_title("Frequency Spectrum", color="#aaa", fontsize=11, pad=8)
ax_fft.tick_params(colors="#444", labelsize=9)
ax_fft.set_xticks([])
ax_fft.spines[:].set_color("#222")
ax_fft.grid(True, alpha=0.08, color="#00ffcc", axis="y")

# Dominant band indicator
dominant_text = ax_fft.text(len(BANDS) - 0.5, 90, "", ha="right",
                            color="#00ffcc", fontsize=11, fontweight="bold")


def read_serial():
    while ser.in_waiting:
        try:
            line = ser.readline().decode("ascii", errors="ignore").strip()
            if not line or line.startswith("raw_a"):
                continue
            parts = line.split(",")
            if len(parts) >= 2:
                filt = int(parts[1])
                ts = int(parts[2]) / 1_000_000 if len(parts) > 2 else len(filtered_values) * 0.004
                filtered_values.append(filt)
                timestamps.append(ts)
        except (ValueError, UnicodeDecodeError):
            pass


def compute_fft():
    """Compute FFT and return band powers."""
    if len(filtered_values) < FFT_SIZE:
        return None

    # Get last FFT_SIZE samples
    data = np.array(list(filtered_values)[-FFT_SIZE:], dtype=float)

    # Apply Hanning window
    window = np.hanning(FFT_SIZE)
    data = data * window

    # FFT
    fft = np.fft.rfft(data)
    magnitudes = np.abs(fft) * 2 / FFT_SIZE

    # Frequency axis
    freqs = np.fft.rfftfreq(FFT_SIZE, 1.0 / SAMPLE_RATE)

    # Compute band powers
    band_powers_list = []
    for band in BANDS:
        mask = (freqs >= band["range"][0]) & (freqs < band["range"][1])
        power = np.mean(magnitudes[mask]) * 1000  # Scale up for visibility
        band_powers_list.append(power)

    return band_powers_list


def animate(frame):
    read_serial()

    # Update waveform
    if len(timestamps) >= 2:
        t0 = timestamps[0]
        t = [x - t0 for x in timestamps]
        line_filt.set_data(t, list(filtered_values))
        line_glow.set_data(t, list(filtered_values))
        if t[-1] > 3:
            ax_wave.set_xlim(t[-1] - 3, t[-1])
        else:
            ax_wave.set_xlim(0, 3)

    # Update FFT
    band_powers_list = compute_fft()
    if band_powers_list:
        max_power = max(band_powers_list) if max(band_powers_list) > 0 else 1
        dominant_idx = np.argmax(band_powers_list)

        for i, (bar, power_val) in enumerate(zip(band_bars, band_powers_list)):
            height = (power_val / max_power) * 90 if max_power > 0 else 0
            bar[0].set_height(height)
            band_powers[i].set_y(height + 2)
            band_powers[i].set_text(f"{power_val:.1f}")

        dominant_band = BANDS[dominant_idx]
        dominant_text.set_text(
            f"Dominant: {dominant_band['name']} "
            f"({dominant_band['range'][0]}-{dominant_band['range'][1]} Hz)"
        )

    return (line_filt, line_glow)


ani = animation.FuncAnimation(fig, animate, interval=32, blit=True)

plt.tight_layout()
plt.show()

ser.close()
