"""
Training pipeline for NeuroShield multi-output EEG classifier.

Usage:
    python train.py                          # Train on synthetic data
    python train.py --data ./data/real.csv   # Train on real data
    python train.py --model eegnet           # Use EEGNet architecture
"""

import argparse
import os
import json
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    roc_auc_score,
    classification_report,
    confusion_matrix,
)
import joblib
from typing import Dict, Tuple

from features import create_synthetic_dataset, extract_features_from_csv
from model import create_model, MultiOutputLoss, EEGFeatureClassifier


def load_data(
    data_path: str = None,
    n_subjects: int = 100,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """Load or generate dataset.

    Args:
        data_path: Path to CSV file (None = synthetic)
        n_subjects: Number of subjects per class (for synthetic)

    Returns:
        features: Feature DataFrame
        labels: Label DataFrame
    """
    if data_path and os.path.exists(data_path):
        print(f"Loading data from {data_path}")
        df = pd.read_csv(data_path)
    else:
        print("Generating synthetic dataset...")
        df = create_synthetic_dataset(n_subjects=n_subjects)

    # Separate features and labels
    label_cols = ["schizophrenia", "alzheimers", "label"]
    label_cols = [c for c in label_cols if c in df.columns]

    feature_cols = [c for c in df.columns if c not in label_cols and c != "subject_id"]
    features = df[feature_cols]
    labels = df[[c for c in ["schizophrenia", "alzheimers"] if c in df.columns]]

    print(f"Features shape: {features.shape}")
    print(f"Labels shape: {labels.shape}")
    print(f"Class distribution:\n{df['label'].value_counts() if 'label' in df.columns else 'N/A'}")

    return features, labels


def prepare_dataloaders(
    features: pd.DataFrame,
    labels: pd.DataFrame,
    batch_size: int = 32,
    test_size: float = 0.2,
) -> Tuple[DataLoader, DataLoader, StandardScaler]:
    """Prepare train/test dataloaders.

    Args:
        features: Feature DataFrame
        labels: Label DataFrame
        batch_size: Batch size
        test_size: Test split ratio

    Returns:
        train_loader, test_loader, scaler
    """
    # Scale features
    scaler = StandardScaler()
    X = scaler.fit_transform(features.values)
    y = labels.values

    # Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=42, stratify=y[:, 0]
    )

    # Convert to tensors
    X_train_t = torch.FloatTensor(X_train)
    X_test_t = torch.FloatTensor(X_test)
    y_train_t = torch.FloatTensor(y_train)
    y_test_t = torch.FloatTensor(y_test)

    # Create datasets
    train_dataset = TensorDataset(X_train_t, y_train_t)
    test_dataset = TensorDataset(X_test_t, y_test_t)

    # Create loaders
    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True)
    test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False)

    print(f"Train samples: {len(train_dataset)}")
    print(f"Test samples: {len(test_dataset)}")

    return train_loader, test_loader, scaler


def train_epoch(
    model: nn.Module,
    loader: DataLoader,
    criterion: MultiOutputLoss,
    optimizer: torch.optim.Optimizer,
    device: torch.device,
) -> Dict[str, float]:
    """Train for one epoch.

    Returns:
        Dictionary of average losses
    """
    model.train()
    total_losses = {"total": 0, "schizophrenia": 0, "alzheimers": 0}
    n_batches = 0

    for batch_X, batch_y in loader:
        batch_X = batch_X.to(device)
        targets = {
            "schizophrenia": batch_y[:, 0].to(device),
            "alzheimers": batch_y[:, 1].to(device),
        }

        optimizer.zero_grad()
        predictions = model(batch_X)
        loss, losses = criterion(predictions, targets, model)
        loss.backward()
        optimizer.step()

        for key in total_losses:
            total_losses[key] += losses[key]
        n_batches += 1

    return {k: v / n_batches for k, v in total_losses.items()}


def evaluate(
    model: nn.Module,
    loader: DataLoader,
    criterion: MultiOutputLoss,
    device: torch.device,
) -> Dict:
    """Evaluate model on test set.

    Returns:
        Dictionary with losses and metrics
    """
    model.eval()
    all_preds = {"schizophrenia": [], "alzheimers": []}
    all_targets = {"schizophrenia": [], "alzheimers": []}
    total_losses = {"total": 0, "schizophrenia": 0, "alzheimers": 0}
    n_batches = 0

    with torch.no_grad():
        for batch_X, batch_y in loader:
            batch_X = batch_X.to(device)
            targets = {
                "schizophrenia": batch_y[:, 0].to(device),
                "alzheimers": batch_y[:, 1].to(device),
            }

            predictions = model(batch_X)
            _, losses = criterion(predictions, targets)

            for key in total_losses:
                total_losses[key] += losses[key]
            n_batches += 1

            all_preds["schizophrenia"].append(predictions["schizophrenia"].cpu().numpy())
            all_preds["alzheimers"].append(predictions["alzheimers"].cpu().numpy())
            all_targets["schizophrenia"].append(targets["schizophrenia"].cpu().numpy())
            all_targets["alzheimers"].append(targets["alzheimers"].cpu().numpy())

    # Concatenate predictions
    y_pred_schizo = np.concatenate(all_preds["schizophrenia"])
    y_pred_alz = np.concatenate(all_preds["alzheimers"])
    y_true_schizo = np.concatenate(all_targets["schizophrenia"])
    y_true_alz = np.concatenate(all_targets["alzheimers"])

    # Compute AUC
    auc_schizo = roc_auc_score(y_true_schizo, y_pred_schizo)
    auc_alz = roc_auc_score(y_true_alz, y_pred_alz)

    # Binary predictions for classification report
    y_pred_schizo_bin = (y_pred_schizo > 0.5).astype(int)
    y_pred_alz_bin = (y_pred_alz > 0.5).astype(int)

    metrics = {
        "loss": {k: v / n_batches for k, v in total_losses.items()},
        "auc_schizophrenia": auc_schizo,
        "auc_alzheimers": auc_alz,
        "y_true": {
            "schizophrenia": y_true_schizo.tolist(),
            "alzheimers": y_true_alz.tolist(),
        },
        "y_pred": {
            "schizophrenia": y_pred_schizo.tolist(),
            "alzheimers": y_pred_alz.tolist(),
        },
    }

    return metrics


def train(
    model_type: str = "feature",
    data_path: str = None,
    n_subjects: int = 100,
    epochs: int = 100,
    batch_size: int = 32,
    learning_rate: float = 0.001,
    save_dir: str = "checkpoints",
) -> Dict:
    """Full training pipeline.

    Args:
        model_type: 'feature', 'cnn_lstm', or 'eegnet'
        data_path: Path to CSV (None = synthetic)
        n_subjects: Subjects per class (synthetic only)
        epochs: Training epochs
        batch_size: Batch size
        learning_rate: Learning rate
        save_dir: Directory to save checkpoints

    Returns:
        Training history
    """
    # Setup
    os.makedirs(save_dir, exist_ok=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")

    # Load data
    features, labels = load_data(data_path, n_subjects)

    # Prepare dataloaders
    train_loader, test_loader, scaler = prepare_dataloaders(
        features, labels, batch_size
    )

    # Create model
    input_dim = features.shape[1]
    model = create_model(model_type, input_dim=input_dim).to(device)
    print(f"\nModel: {model_type}")
    print(f"Parameters: {sum(p.numel() for p in model.parameters()):,}")

    # Loss and optimizer
    criterion = MultiOutputLoss(schizo_weight=1.0, alzheimers_weight=1.0)
    optimizer = torch.optim.Adam(model.parameters(), lr=learning_rate, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
        optimizer, mode="min", factor=0.5, patience=10
    )

    # Training loop
    history = {"train_loss": [], "test_loss": [], "test_auc": []}
    best_auc = 0

    print(f"\nTraining for {epochs} epochs...")
    print("-" * 60)

    for epoch in range(epochs):
        # Train
        train_losses = train_epoch(model, train_loader, criterion, optimizer, device)

        # Evaluate
        metrics = evaluate(model, test_loader, criterion, device)

        # Learning rate scheduling
        scheduler.step(metrics["loss"]["total"])

        # Log
        avg_auc = (metrics["auc_schizophrenia"] + metrics["auc_alzheimers"]) / 2
        history["train_loss"].append(train_losses["total"])
        history["test_loss"].append(metrics["loss"]["total"])
        history["test_auc"].append(avg_auc)

        if (epoch + 1) % 10 == 0 or epoch == 0:
            print(
                f"Epoch {epoch+1:3d}/{epochs} | "
                f"Train Loss: {train_losses['total']:.4f} | "
                f"Test Loss: {metrics['loss']['total']:.4f} | "
                f"AUC (Schizo: {metrics['auc_schizophrenia']:.3f}, "
                f"Alz: {metrics['auc_alzheimers']:.3f})"
            )

        # Save best model
        if avg_auc > best_auc:
            best_auc = avg_auc
            torch.save({
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "optimizer_state_dict": optimizer.state_dict(),
                "metrics": metrics,
                "scaler": scaler,
            }, os.path.join(save_dir, "best_model.pt"))

    print("-" * 60)
    print(f"Best AUC: {best_auc:.4f}")

    # Save final artifacts
    joblib.dump(scaler, os.path.join(save_dir, "scaler.pkl"))
    with open(os.path.join(save_dir, "history.json"), "w") as f:
        json.dump(history, f)

    # Final metrics
    print("\nFinal Classification Report:")
    print("=" * 60)
    for condition in ["schizophrenia", "alzheimers"]:
        y_true = np.array(metrics["y_true"][condition])
        y_pred = (np.array(metrics["y_pred"][condition]) > 0.5).astype(int)
        print(f"\n{condition.upper()}:")
        print(classification_report(y_true, y_pred, target_names=["Healthy", "Patient"]))

    return history


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train NeuroShield EEG classifier")
    parser.add_argument("--model", type=str, default="feature",
                        choices=["feature", "cnn_lstm", "eegnet"])
    parser.add_argument("--data", type=str, default=None,
                        help="Path to CSV data file")
    parser.add_argument("--subjects", type=int, default=100,
                        help="Subjects per class (synthetic only)")
    parser.add_argument("--epochs", type=int, default=100)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=0.001)
    parser.add_argument("--save-dir", type=str, default="checkpoints")

    args = parser.parse_args()

    history = train(
        model_type=args.model,
        data_path=args.data,
        n_subjects=args.subjects,
        epochs=args.epochs,
        batch_size=args.batch_size,
        learning_rate=args.lr,
        save_dir=args.save_dir,
    )
