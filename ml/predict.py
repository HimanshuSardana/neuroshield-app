"""
Prediction script for NeuroShield EEG classifier.

Usage:
    python predict.py --input recording.edf
    python predict.py --input data.csv
"""

import argparse
import os
import numpy as np
import pandas as pd
import torch
import joblib
from typing import Dict

from features import extract_features_from_eeg, extract_features_from_csv
from model import create_model


def load_model(
    checkpoint_path: str,
    model_type: str = "feature",
    input_dim: int = 19,
) -> tuple:
    """Load trained model and scaler.

    Args:
        checkpoint_path: Path to saved checkpoint
        model_type: Model architecture type
        input_dim: Input feature dimension

    Returns:
        model, scaler, device
    """
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    # Load scaler
    scaler_path = os.path.join(os.path.dirname(checkpoint_path), "scaler.pkl")
    if os.path.exists(scaler_path):
        scaler = joblib.load(scaler_path)
    else:
        print("Warning: No scaler found, using raw features")
        scaler = None

    # Create and load model
    model = create_model(model_type, input_dim=input_dim)
    checkpoint = torch.load(checkpoint_path, map_location=device)
    model.load_state_dict(checkpoint["model_state_dict"])
    model.to(device)
    model.eval()

    return model, scaler, device


def predict_eeg_file(
    file_path: str,
    model,
    scaler,
    device: torch.device,
    fs: int = 250,
) -> Dict[str, float]:
    """Predict from EEG file (EDF or CSV).

    Args:
        file_path: Path to EEG file
        model: Trained model
        scaler: Feature scaler
        device: Torch device
        fs: Sampling frequency

    Returns:
        Dictionary with risk scores
    """
    if file_path.endswith(".csv"):
        # Load CSV
        df = pd.read_csv(file_path)

        # Check if raw EEG or features
        eeg_cols = [c for c in df.columns if c.startswith("ch") or c.startswith("EEG")]

        if eeg_cols:
            # Raw EEG — extract features
            eeg_data = df[eeg_cols].values.T
            features = extract_features_from_eeg(eeg_data, fs)
            feature_array = np.array([list(features.values())])
        else:
            # Assume pre-extracted features
            feature_array = df.values
    elif file_path.endswith(".edf"):
        import mne
        raw = mne.io.read_raw_edf(file_path, verbose=False)
        eeg_data = raw.get_data()
        features = extract_features_from_eeg(eeg_data, int(raw.info["sfreq"]))
        feature_array = np.array([list(features.values())])
    else:
        raise ValueError(f"Unsupported file format: {file_path}")

    # Scale
    if scaler:
        feature_array = scaler.transform(feature_array)

    # Predict
    with torch.no_grad():
        x = torch.FloatTensor(feature_array).to(device)
        predictions = model(x)

    return {
        "schizophrenia_risk": predictions["schizophrenia"].item(),
        "alzheimers_risk": predictions["alzheimers"].item(),
    }


def predict_from_device_data(
    data: np.ndarray,
    model,
    scaler,
    device: torch.device,
    fs: int = 250,
) -> Dict[str, float]:
    """Predict from raw EEG data (e.g., from ESP32).

    Args:
        data: Raw EEG (channels, samples) or (samples,)
        model: Trained model
        scaler: Feature scaler
        device: Torch device
        fs: Sampling frequency

    Returns:
        Dictionary with risk scores
    """
    if data.ndim == 1:
        data = data.reshape(1, -1)

    # Extract features
    features = extract_features_from_eeg(data, fs)
    feature_array = np.array([list(features.values())])

    # Scale
    if scaler:
        feature_array = scaler.transform(feature_array)

    # Predict
    with torch.no_grad():
        x = torch.FloatTensor(feature_array).to(device)
        predictions = model(x)

    return {
        "schizophrenia_risk": predictions["schizophrenia"].item(),
        "alzheimers_risk": predictions["alzheimers"].item(),
    }


def print_prediction(result: Dict[str, float]):
    """Pretty print prediction results."""
    print("\n" + "=" * 50)
    print("  NeuroShield EEG Analysis Results")
    print("=" * 50)

    schizo = result["schizophrenia_risk"]
    alz = result["alzheimers_risk"]

    # Risk levels
    def risk_level(score):
        if score < 0.3:
            return "LOW"
        elif score < 0.6:
            return "MODERATE"
        else:
            return "HIGH"

    print(f"\n  Schizophrenia Risk:  {schizo:.1%}  [{risk_level(schizo)}]")
    print(f"  Alzheimer's Risk:    {alz:.1%}  [{risk_level(alz)}]")

    print("\n" + "-" * 50)
    print("  ⚠️  This is a screening tool, not a diagnosis.")
    print("  Consult a healthcare professional for clinical assessment.")
    print("=" * 50 + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="NeuroShield EEG Prediction")
    parser.add_argument("--input", type=str, required=True,
                        help="Path to EEG file (EDF or CSV)")
    parser.add_argument("--checkpoint", type=str, default="checkpoints/best_model.pt",
                        help="Path to model checkpoint")
    parser.add_argument("--model", type=str, default="feature",
                        choices=["feature", "cnn_lstm", "eegnet"])

    args = parser.parse_args()

    # Load model
    print("Loading model...")
    model, scaler, device = load_model(args.checkpoint, args.model)

    # Predict
    print(f"Analyzing {args.input}...")
    result = predict_eeg_file(args.input, model, scaler, device)

    # Print results
    print_prediction(result)
