# NeuroShield ML — Schizophrenia & Alzheimer's Prediction

Multi-output EEG classification model for early detection of neurological disorders.

## Setup

```bash
pip install -r requirements.txt
```

## Usage

```bash
# Train on public dataset
python train.py --dataset eegmmidb

# Train on custom CSV
python train.py --data ./data/subjects.csv

# Predict on new recording
python predict.py --input recording.edf
```

## Datasets

| Dataset | Condition | Subjects | Link |
|---------|-----------|----------|------|
| PhysioNet EEG MMI | Schizophrenia | 10+ | physionet.org |
| TUH EEG Corpus | Schizophrenia | 400+ | isip.piconepress.com |
| DEED | Alzheimer's | 96 | openneuro.org |
| ADNI | Alzheimer's | 800+ | adni-info.org |
| COBRA | Schizophrenia | 174 | openneuro.org |

## Model Architecture

Multi-output neural network with shared EEG feature extractor:
- Input: Raw EEG or extracted features
- Shared layers: Conv1D + LSTM
- Output heads: Schizophrenia risk (0-1), Alzheimer's risk (0-1)
