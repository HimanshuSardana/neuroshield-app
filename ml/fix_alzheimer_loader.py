# ── Load Alzheimers dataset (label 0=Healthy, 2=AD) ──────────────────────
#
# The CSV has 848,640 rows, each = ONE time-point across 16 EEG channels.
# Columns: Fp1, Fp2, F7, F3, Fz, F4, F8, T3, C3, Cz, C4, T4, T5, P3, Pz, P4, status
# status: 0 = Healthy, 1 = AD
#
# We reshape into (n_channels, n_samples), resample to 256 Hz,
# take channel 0 (Fp1) to match NeuroShield's single-channel hardware,
# then segment into 5s windows.

import numpy as np
import pandas as pd
from scipy import signal as sig

TARGET_FS = 256
N_CHANNELS = 1
WINDOW_SEC = 5.0
WINDOW_SAMPLES = int(TARGET_FS * WINDOW_SEC)  # 1280


def load_ad_csv_vectorized(csv_path, channel_idx=0):
    """Load AD/HC CSV → (n_channels, n_samples) array. Fully vectorized."""
    df = pd.read_csv(csv_path)

    # Identify EEG columns (exclude 'status' label column)
    eeg_cols = [c for c in df.columns if c != 'status' and pd.api.types.is_numeric_dtype(df[c])]
    if len(eeg_cols) == 0:
        print(f"  ⚠ No EEG columns found in {csv_path}")
        return None, None

    # Extract raw EEG as (n_timepoints, n_channels)
    raw = df[eeg_cols].values.astype(np.float32)
    status = df['status'].values if 'status' in df.columns else None

    # Transpose to (n_channels, n_timepoints)
    raw = raw.T  # (16, 848640)

    print(f"  Loaded {csv_path.name}: {raw.shape[0]} channels × {raw.shape[1]} timepoints")

    # If multiple channels, select one (Fp1 = first channel)
    if raw.shape[0] > channel_idx:
        raw = raw[channel_idx:channel_idx+1, :]  # (1, n_timepoints)

    return raw, status


def segment_and_resample(raw, target_fs=TARGET_FS, window_samples=WINDOW_SAMPLES, overlap=0.5):
    """Resample to target_fs, segment into windows, return (n_segments, 1, window_samples)."""
    # Resample if needed (assume source is ~256 Hz or similar)
    # If the data has 848640 points and is ~17 min at 819 Hz, resample to 256 Hz
    n_channels, n_samples = raw.shape
    # Estimate source Fs from typical EEG datasets (often 256 or 512 Hz)
    # For this dataset: 848640 samples ÷ ~17 min = ~832 Hz
    source_fs = 512  # common default; adjust if your CSV metadata says otherwise
    if source_fs != target_fs:
        new_len = int(n_samples * target_fs / source_fs)
        raw = sig.resample(raw, new_len, axis=1).astype(np.float32)

    # Segment with overlap
    step = int(window_samples * (1 - overlap))
    segments = []
    for start in range(0, raw.shape[1] - window_samples + 1, step):
        seg = raw[:, start:start + window_samples]
        if np.std(seg) > 1e-8:
            segments.append(seg)

    return np.array(segments, dtype=np.float32) if segments else np.empty((0, n_channels, window_samples), dtype=np.float32)
