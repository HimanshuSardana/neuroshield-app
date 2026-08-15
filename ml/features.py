"""
EEG Feature Extraction for NeuroShield ML Pipeline.

Extracts features from raw EEG data or tabular CSV for predicting
Schizophrenia and Alzheimer's risk.
"""

import numpy as np
import pandas as pd
from scipy import signal
from scipy.stats import entropy
from typing import Dict, List, Tuple, Optional


# ── Frequency Bands ───────────────────────────────────────────────────────────
FREQ_BANDS = {
    "delta": (1, 4),
    "theta": (4, 8),
    "alpha": (8, 13),
    "beta": (13, 30),
    "gamma": (30, 50),
}

SCHIZOPHRENIA_BANDS = {
    "theta_alpha_ratio": ("theta", "alpha"),
    "gamma_power": ("gamma",),
    "alpha_suppression": ("alpha",),
}

ALZHEIMERS_BANDS = {
    "theta_alpha_ratio": ("theta", "alpha"),
    "peak_alpha_shift": ("alpha",),
    "delta_increase": ("delta",),
}


def compute_psd(
    data: np.ndarray,
    fs: int = 250,
    nperseg: int = 256,
    noverlap: int = 128,
) -> Tuple[np.ndarray, np.ndarray]:
    """Compute Power Spectral Density using Welch's method.

    Args:
        data: Raw EEG data (n_channels, n_samples) or (n_samples,)
        fs: Sampling frequency
        nperseg: FFT segment length
        noverlap: Overlap between segments

    Returns:
        freqs: Frequency array
        psd: Power spectral density
    """
    if data.ndim == 1:
        data = data.reshape(1, -1)

    freqs, psd = signal.welch(
        data, fs=fs, nperseg=nperseg, noverlap=noverlap, axis=-1
    )
    return freqs, psd


def extract_bandpower(
    psd: np.ndarray,
    freqs: np.ndarray,
    band: Tuple[float, float],
) -> np.ndarray:
    """Extract average power in a frequency band.

    Args:
        psd: Power spectral density
        freqs: Frequency array
        band: (low_freq, high_freq)

    Returns:
        Average power in the band
    """
    mask = (freqs >= band[0]) & (freqs <= band[1])
    return np.mean(psd[:, mask], axis=1)


def extract_all_bandpowers(
    data: np.ndarray,
    fs: int = 250,
) -> Dict[str, np.ndarray]:
    """Extract power in all standard EEG frequency bands.

    Args:
        data: Raw EEG (n_channels, n_samples)
        fs: Sampling frequency

    Returns:
        Dictionary of band powers
    """
    freqs, psd = compute_psd(data, fs)

    features = {}
    for band_name, (low, high) in FREQ_BANDS.items():
        features[f"{band_name}_power"] = extract_bandpower(psd, freqs, (low, high))

    return features


def compute_peak_frequency(
    data: np.ndarray,
    fs: int = 250,
    band: Tuple[float, float] = (8, 13),
) -> np.ndarray:
    """Find peak frequency in a band (e.g., peak alpha frequency).

    Args:
        data: Raw EEG (n_channels, n_samples)
        fs: Sampling frequency
        band: Frequency band to search

    Returns:
        Peak frequency per channel
    """
    freqs, psd = compute_psd(data, fs)
    mask = (freqs >= band[0]) & (freqs <= band[1])

    peak_freqs = []
    for i in range(psd.shape[0]):
        band_psd = psd[i, mask]
        band_freqs = freqs[mask]
        peak_idx = np.argmax(band_psd)
        peak_freqs.append(band_freqs[peak_idx])

    return np.array(peak_freqs)


def compute_spectral_entropy(
    data: np.ndarray,
    fs: int = 250,
) -> np.ndarray:
    """Compute spectral entropy (measure of signal complexity).

    Args:
        data: Raw EEG (n_channels, n_samples)
        fs: Sampling frequency

    Returns:
        Spectral entropy per channel
    """
    freqs, psd = compute_psd(data, fs)

    entropies = []
    for i in range(psd.shape[0]):
        # Normalize PSD to probability distribution
        psd_norm = psd[i, :] / (np.sum(psd[i, :]) + 1e-10)
        ent = entropy(psd_norm)
        entropies.append(ent)

    return np.array(entropies)


def compute_hjorth_parameters(
    data: np.ndarray,
) -> Dict[str, np.ndarray]:
    """Compute Hjorth parameters (Activity, Mobility, Complexity).

    Args:
        data: Raw EEG (n_channels, n_samples)

    Returns:
        Dictionary with activity, mobility, complexity
    """
    if data.ndim == 1:
        data = data.reshape(1, -1)

    n_channels = data.shape[0]

    activity = np.var(data, axis=1)

    # First derivative
    diff1 = np.diff(data, axis=1)
    mobility_num = np.sqrt(np.var(diff1, axis=1) / (activity + 1e-10))

    # Second derivative
    diff2 = np.diff(diff1, axis=1)
    mobility2_num = np.sqrt(np.var(diff2, axis=1) / (np.var(diff1, axis=1) + 1e-10))

    complexity = mobility2_num / (mobility_num + 1e-10)

    return {
        "hjorth_activity": activity,
        "hjorth_mobility": mobility_num,
        "hjorth_complexity": complexity,
    }


def compute_coherence(
    data: np.ndarray,
    fs: int = 250,
    band: Tuple[float, float] = (8, 13),
) -> np.ndarray:
    """Compute magnitude squared coherence between channel pairs.

    Args:
        data: Raw EEG (n_channels, n_samples)
        fs: Sampling frequency
        band: Frequency band

    Returns:
        Mean coherence in the band
    """
    n_channels = data.shape[0]
    coherence_matrix = np.zeros((n_channels, n_channels))

    for i in range(n_channels):
        for j in range(i + 1, n_channels):
            f, coh = signal.coherence(data[i], data[j], fs=fs, nperseg=256)
            mask = (f >= band[0]) & (f <= band[1])
            coherence_matrix[i, j] = np.mean(coh[mask])
            coherence_matrix[j, i] = coherence_matrix[i, j]

    # Return upper triangle values (excluding diagonal)
    return coherence_matrix[np.triu_indices(n_channels, k=1)]


def extract_features_from_eeg(
    data: np.ndarray,
    fs: int = 250,
    include_coherence: bool = False,
) -> Dict[str, float]:
    """Extract all features from raw EEG data.

    Args:
        data: Raw EEG (n_channels, n_samples)
        fs: Sampling frequency
        include_coherence: Whether to compute coherence (slow for many channels)

    Returns:
        Dictionary of features
    """
    features = {}

    # Band powers
    bandpowers = extract_all_bandpowers(data, fs)
    for key, val in bandpowers.items():
        features[key] = np.mean(val)  # Average across channels

    # Ratios (important biomarkers)
    features["theta_alpha_ratio"] = (
        features["theta_power"] / (features["alpha_power"] + 1e-10)
    )
    features["delta_theta_ratio"] = (
        features["delta_power"] / (features["theta_power"] + 1e-10)
    )
    features["beta_alpha_ratio"] = (
        features["beta_power"] / (features["alpha_power"] + 1e-10)
    )

    # Peak alpha frequency (shifts in Alzheimer's)
    features["peak_alpha_freq"] = np.mean(compute_peak_frequency(data, fs))

    # Spectral entropy
    features["spectral_entropy"] = np.mean(compute_spectral_entropy(data, fs))

    # Hjorth parameters
    hjorth = compute_hjorth_parameters(data)
    for key, val in hjorth.items():
        features[key] = np.mean(val)

    # Coherence (optional, slow for many channels)
    if include_coherence and data.shape[0] <= 20:
        coh = compute_coherence(data, fs)
        features["mean_coherence"] = np.mean(coh)
        features["std_coherence"] = np.std(coh)

    return features


def extract_features_from_csv(
    df: pd.DataFrame,
    label_cols: Optional[List[str]] = None,
) -> Tuple[pd.DataFrame, Optional[pd.DataFrame]]:
    """Extract or select features from a tabular CSV.

    Args:
        df: DataFrame with EEG features or raw values
        label_cols: Column names for labels (e.g., ['schizo', 'alzheimers'])

    Returns:
        features: DataFrame of features
        labels: DataFrame of labels (if present)
    """
    if label_cols is None:
        label_cols = []

    # Check if raw EEG columns exist (e.g., "ch1", "ch2", ...)
    eeg_cols = [c for c in df.columns if c.startswith("ch") or c.startswith("EEG")]

    if eeg_cols:
        # Raw EEG values — compute features
        eeg_data = df[eeg_cols].values.T  # (n_channels, n_samples)
        features_dict = extract_features_from_eeg(eeg_data)
        features = pd.DataFrame([features_dict])
    else:
        # Already computed features
        feature_cols = [c for c in df.columns if c not in label_cols]
        features = df[feature_cols]

    labels = df[label_cols] if label_cols and all(c in df.columns for c in label_cols) else None

    return features, labels


def create_synthetic_dataset(
    n_subjects: int = 200,
    fs: int = 250,
    duration_sec: float = 30.0,
    seed: int = 42,
) -> pd.DataFrame:
    """Create synthetic EEG dataset for prototyping.

    Simulates:
    - Healthy controls
    - Schizophrenia patients (reduced alpha, increased theta)
    - Alzheimer's patients (increased theta/alpha ratio, slowed alpha)

    Args:
        n_subjects: Number of subjects per class
        fs: Sampling frequency
        duration_sec: Recording duration
        seed: Random seed

    Returns:
        DataFrame with features and labels
    """
    np.random.seed(seed)

    n_samples = int(fs * duration_sec)
    n_channels = 4  # Simplified for demo

    records = []

    for subject_id in range(n_subjects * 3):
        # Determine class
        if subject_id < n_subjects:
            label = "healthy"
            class_idx = 0
        elif subject_id < 2 * n_subjects:
            label = "schizophrenia"
            class_idx = 1
        else:
            label = "alzheimers"
            class_idx = 2

        # Generate synthetic EEG
        t = np.linspace(0, duration_sec, n_samples)

        # Base signal (alpha rhythm ~10 Hz)
        alpha_freq = 10 + np.random.randn() * 1.5

        if label == "schizophrenia":
            # Reduced alpha, increased theta
            alpha_power = 0.3 + np.random.rand() * 0.2
            theta_power = 1.5 + np.random.rand() * 0.5
            gamma_power = 1.2 + np.random.rand() * 0.3
        elif label == "alzheimers":
            # Slowed alpha, increased theta/alpha ratio
            alpha_freq = 8 + np.random.rand() * 1.5  # Slower alpha
            alpha_power = 0.5 + np.random.rand() * 0.2
            theta_power = 1.8 + np.random.rand() * 0.4
            gamma_power = 0.5 + np.random.rand() * 0.2
        else:
            # Healthy
            alpha_power = 1.0 + np.random.rand() * 0.3
            theta_power = 0.6 + np.random.rand() * 0.2
            gamma_power = 0.4 + np.random.rand() * 0.1

        # Generate multi-channel EEG
        data = np.zeros((n_channels, n_samples))
        for ch in range(n_channels):
            # Alpha rhythm
            data[ch] += alpha_power * np.sin(2 * np.pi * alpha_freq * t + np.random.rand() * 2 * np.pi)
            # Theta rhythm
            data[ch] += theta_power * np.sin(2 * np.pi * 6 * t + np.random.rand() * 2 * np.pi)
            # Gamma
            data[ch] += gamma_power * np.sin(2 * np.pi * 40 * t + np.random.rand() * 2 * np.pi)
            # Noise
            data[ch] += 0.3 * np.random.randn(n_samples)

        # Extract features
        features = extract_features_from_eeg(data, fs)
        features["subject_id"] = subject_id
        features["label"] = label
        features["schizophrenia"] = 1.0 if label == "schizophrenia" else 0.0
        features["alzheimers"] = 1.0 if label == "alzheimers" else 0.0

        records.append(features)

    return pd.DataFrame(records)


if __name__ == "__main__":
    print("Generating synthetic dataset...")
    df = create_synthetic_dataset(n_subjects=50)
    df.to_csv("data/synthetic_eeg.csv", index=False)
    print(f"Dataset shape: {df.shape}")
    print(f"Class distribution:\n{df['label'].value_counts()}")
    print(f"\nSample features:\n{df.head()}")
