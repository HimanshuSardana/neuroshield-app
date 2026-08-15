"""
Dataset utilities for NeuroShield ML.

Downloads and prepares public EEG datasets for:
- Schizophrenia prediction
- Alzheimer's prediction

Available Datasets:
1. PhysioNet EEG MMI (Schizophrenia)
2. DEED (Dementia/Alzheimer's)
3. Synthetic (for prototyping)
"""

import os
import subprocess
import numpy as np
import pandas as pd
from typing import Optional


# ── Dataset Registry ──────────────────────────────────────────────────────────

DATASETS = {
    "schizophrenia": {
        "physionet_eegmmidb": {
            "name": "PhysioNet EEG MMI",
            "description": "Motor imagery EEG, can be used for schizophrenia studies",
            "url": "https://physionet.org/files/eegmmidb/1.0.0/",
            "size": "~7GB",
            "subjects": 109,
            "channels": 64,
            "fs": 160,
            "license": "Open Access",
            "download_cmd": "wget -r -np -nH --cut-dirs=3 https://physionet.org/files/eegmmidb/1.0.0/",
        },
        "cobra": {
            "name": "COBRA",
            "description": "EEG from schizophrenia patients and controls",
            "url": "https://openneuro.org/datasets/ds004167",
            "size": "~2GB",
            "subjects": 174,
            "channels": 64,
            "fs": 500,
            "license": "CC BY 4.0",
            "download_cmd": "openneuro-cli download --dataset ds004167",
        },
        "tu_schizophrenia": {
            "name": "TUH Schizophrenia",
            "description": "Temple University Hospital schizophrenia EEG corpus",
            "url": "https://isip.piconepress.com/projects/tuh_eeg/",
            "size": "~50GB",
            "subjects": 400,
            "channels": 64-128,
            "fs": 250,
            "license": "DUA required",
            "download_cmd": "Contact TUH for access",
        },
    },
    "alzheimers": {
        "deed": {
            "name": "DEED (Dementia EEG Dataset)",
            "description": "EEG from dementia/Alzheimer's patients",
            "url": "https://openneuro.org/datasets/ds004504",
            "size": "~1GB",
            "subjects": 96,
            "channels": 19,
            "fs": 256,
            "license": "CC BY 4.0",
            "download_cmd": "openneuro-cli download --dataset ds004504",
        },
        "physionet_eegdementia": {
            "name": "PhysioNet EEGementia",
            "description": "EEG recordings from dementia patients",
            "url": "https://physionet.org/files/eegdementia/1.0.0/",
            "size": "~500MB",
            "subjects": 68,
            "channels": 19,
            "fs": 256,
            "license": "Open Access",
            "download_cmd": "wget -r -np -nH --cut-dirs=3 https://physionet.org/files/eegdementia/1.0.0/",
        },
        "adni": {
            "name": "ADNI",
            "description": "Alzheimer's Disease Neuroimaging Initiative (MRI + some EEG)",
            "url": "https://adni-info.org/",
            "size": "~100GB+",
            "subjects": 800,
            "channels": "Varies",
            "fs": "Varies",
            "license": "DUA required",
            "download_cmd": "Apply at adni-info.org",
        },
    },
    "general": {
        "synthetic": {
            "name": "Synthetic EEG",
            "description": "Generated synthetic EEG for prototyping",
            "url": "N/A (generated locally)",
            "size": "N/A",
            "subjects": "Custom",
            "channels": 4,
            "fs": 250,
            "license": "N/A",
            "download_cmd": "python features.py",
        },
    },
}


def list_datasets(condition: Optional[str] = None):
    """List available datasets.

    Args:
        condition: Filter by 'schizophrenia', 'alzheimers', or None for all
    """
    print("\n" + "=" * 70)
    print("  Available Datasets for NeuroShield ML")
    print("=" * 70)

    for cat, datasets in DATASETS.items():
        if condition and cat != condition:
            continue

        print(f"\n  [{cat.upper()}]")
        for key, info in datasets.items():
            print(f"\n    {info['name']}")
            print(f"      Description: {info['description']}")
            print(f"      Subjects: {info['subjects']}")
            print(f"      Channels: {info['channels']}")
            print(f"      Size: {info['size']}")
            print(f"      License: {info['license']}")
            print(f"      URL: {info['url']}")

    print("\n" + "=" * 70)


def download_dataset(
    dataset_key: str,
    condition: str,
    output_dir: str = "data",
):
    """Download a dataset.

    Args:
        dataset_key: Dataset key (e.g., 'physionet_eegmmidb')
        condition: 'schizophrenia', 'alzheimers', or 'general'
        output_dir: Output directory
    """
    if condition not in DATASETS or dataset_key not in DATASETS[condition]:
        print(f"Dataset '{dataset_key}' not found in '{condition}'")
        print("Use list_datasets() to see available options")
        return

    info = DATASETS[condition][dataset_key]
    print(f"\nDownloading: {info['name']}")
    print(f"URL: {info['url']}")
    print(f"This may take a while ({info['size']})...\n")

    os.makedirs(output_dir, exist_ok=True)

    if dataset_key == "synthetic":
        from features import create_synthetic_dataset
        df = create_synthetic_dataset(n_subjects=100)
        df.to_csv(os.path.join(output_dir, "synthetic_eeg.csv"), index=False)
        print(f"Saved synthetic dataset to {output_dir}/synthetic_eeg.csv")
        return

    # Check if openneuro-cli is available
    if "openneuro" in info["download_cmd"]:
        try:
            subprocess.run(["openneuro-cli", "--version"], capture_output=True)
        except FileNotFoundError:
            print("openneuro-cli not found. Install with:")
            print("  npm install -g openneuro-cli")
            return

    # Run download command
    print(f"Running: {info['download_cmd']}")
    result = subprocess.run(
        info["download_cmd"],
        shell=True,
        cwd=output_dir,
        capture_output=True,
        text=True,
    )

    if result.returncode == 0:
        print(f"Download complete! Files saved to {output_dir}/")
    else:
        print(f"Download failed: {result.stderr}")
        print("\nManual download instructions:")
        print(f"  1. Visit: {info['url']}")
        print(f"  2. Download the dataset")
        print(f"  3. Extract to {output_dir}/")


def prepare_dataset(
    raw_dir: str,
    output_path: str,
    fs: int = 250,
):
    """Prepare raw EEG files into a single CSV for training.

    Args:
        raw_dir: Directory with raw EEG files (EDF/CSV)
        output_path: Output CSV path
        fs: Target sampling frequency
    """
    from features import extract_features_from_eeg

    all_features = []
    all_labels = []

    for root, dirs, files in os.walk(raw_dir):
        for file in files:
            if file.endswith((".edf", ".csv")):
                filepath = os.path.join(root, file)

                # Determine label from filename/path
                if "schizo" in filepath.lower():
                    label = "schizophrenia"
                elif "alz" in filepath.lower() or "dementia" in filepath.lower():
                    label = "alzheimers"
                else:
                    label = "healthy"

                print(f"Processing: {filepath} -> {label}")

                try:
                    if file.endswith(".edf"):
                        import mne
                        raw = mne.io.read_raw_edf(filepath, verbose=False)
                        data = raw.get_data()
                        sfreq = int(raw.info["sfreq"])
                    else:
                        df = pd.read_csv(filepath)
                        eeg_cols = [c for c in df.columns if c.startswith("ch")]
                        data = df[eeg_cols].values.T
                        sfreq = fs

                    features = extract_features_from_eeg(data, sfreq)
                    features["label"] = label
                    features["schizophrenia"] = 1.0 if label == "schizophrenia" else 0.0
                    features["alzheimers"] = 1.0 if label == "alzheimers" else 0.0

                    all_features.append(features)

                except Exception as e:
                    print(f"  Error processing {filepath}: {e}")

    if all_features:
        df = pd.DataFrame(all_features)
        df.to_csv(output_path, index=False)
        print(f"\nSaved {len(df)} samples to {output_path}")
        print(f"Class distribution:\n{df['label'].value_counts()}")
    else:
        print("No files processed. Check the raw directory.")


if __name__ == "__main__":
    import sys

    if len(sys.argv) < 2:
        list_datasets()
    elif sys.argv[1] == "download":
        if len(sys.argv) < 4:
            print("Usage: python datasets.py download <condition> <dataset_key>")
            print("Example: python datasets.py download general synthetic")
        else:
            download_dataset(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "prepare":
        if len(sys.argv) < 4:
            print("Usage: python datasets.py prepare <raw_dir> <output.csv>")
        else:
            prepare_dataset(sys.argv[2], sys.argv[3])
    else:
        print(f"Unknown command: {sys.argv[1]}")
        print("Usage: python datasets.py [list|download|prepare]")
