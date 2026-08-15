"""
Multi-output EEG Classification Model for NeuroShield.

Predicts risk scores for:
- Schizophrenia (0-1)
- Alzheimer's Disease (0-1)

Supports both:
- Tabular feature input (XGBoost, MLP)
- Raw EEG input (CNN-LSTM)
"""

import numpy as np
import torch
import torch.nn as nn
from typing import Dict, Tuple, Optional


# ── Feature-Based Models ─────────────────────────────────────────────────────


class EEGFeatureClassifier(nn.Module):
    """MLP for tabular EEG features with multi-output heads.

    Input: Extracted features (bandpower, ratios, Hjorth, etc.)
    Output: Two risk scores (schizophrenia, alzheimers)
    """

    def __init__(
        self,
        input_dim: int = 20,
        hidden_dims: list = [128, 64, 32],
        dropout: float = 0.3,
    ):
        super().__init__()

        # Shared feature extractor
        layers = []
        prev_dim = input_dim
        for h_dim in hidden_dims:
            layers.extend([
                nn.Linear(prev_dim, h_dim),
                nn.BatchNorm1d(h_dim),
                nn.ReLU(),
                nn.Dropout(dropout),
            ])
            prev_dim = h_dim
        self.shared = nn.Sequential(*layers)

        # Schizophrenia head
        self.schizo_head = nn.Sequential(
            nn.Linear(hidden_dims[-1], 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid(),
        )

        # Alzheimer's head
        self.alzheimers_head = nn.Sequential(
            nn.Linear(hidden_dims[-1], 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> Dict[str, torch.Tensor]:
        shared_features = self.shared(x)
        schizo_risk = self.schizo_head(shared_features)
        alzheimers_risk = self.alzheimers_head(shared_features)

        return {
            "schizophrenia": schizo_risk.squeeze(-1),
            "alzheimers": alzheimers_risk.squeeze(-1),
        }


# ── Raw EEG Models ───────────────────────────────────────────────────────────


class EEGConvBlock(nn.Module):
    """Convolutional block for EEG feature extraction."""

    def __init__(self, in_channels: int, out_channels: int, kernel_size: int = 7):
        super().__init__()
        self.conv = nn.Conv1d(in_channels, out_channels, kernel_size, padding=kernel_size // 2)
        self.bn = nn.BatchNorm1d(out_channels)
        self.relu = nn.ReLU()
        self.pool = nn.MaxPool1d(2)
        self.dropout = nn.Dropout(0.2)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.conv(x)
        x = self.bn(x)
        x = self.relu(x)
        x = self.pool(x)
        x = self.dropout(x)
        return x


class EEGNetRaw(nn.Module):
    """CNN-LSTM for raw EEG input with multi-output heads.

    Architecture:
    - Conv1D blocks for spatial-temporal feature extraction
    - LSTM for temporal dynamics
    - Separate output heads for each condition

    Input: (batch, channels, time_samples)
    Output: Two risk scores
    """

    def __init__(
        self,
        n_channels: int = 4,
        n_samples: int = 7500,  # 30s at 250Hz
        hidden_size: int = 64,
        num_layers: int = 2,
        dropout: float = 0.3,
    ):
        super().__init__()

        # CNN feature extractor
        self.conv_block1 = EEGConvBlock(n_channels, 32, kernel_size=7)
        self.conv_block2 = EEGConvBlock(32, 64, kernel_size=5)
        self.conv_block3 = EEGConvBlock(64, 128, kernel_size=3)

        # Calculate LSTM input size
        conv_output_size = n_samples // 8  # After 3 pooling layers

        # LSTM for temporal modeling
        self.lstm = nn.LSTM(
            input_size=128,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout if num_layers > 1 else 0,
            bidirectional=True,
        )

        # Attention mechanism
        self.attention = nn.Sequential(
            nn.Linear(hidden_size * 2, 64),
            nn.Tanh(),
            nn.Linear(64, 1),
        )

        # Output heads
        self.schizo_head = nn.Sequential(
            nn.Linear(hidden_size * 2, 32),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(32, 1),
            nn.Sigmoid(),
        )

        self.alzheimers_head = nn.Sequential(
            nn.Linear(hidden_size * 2, 32),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(32, 1),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> Dict[str, torch.Tensor]:
        # CNN feature extraction
        x = self.conv_block1(x)
        x = self.conv_block2(x)
        x = self.conv_block3(x)

        # Reshape for LSTM: (batch, time, features)
        x = x.permute(0, 2, 1)

        # LSTM
        lstm_out, _ = self.lstm(x)

        # Attention-weighted aggregation
        attn_weights = torch.softmax(self.attention(lstm_out), dim=1)
        context = torch.sum(attn_weights * lstm_out, dim=1)

        # Multi-output heads
        schizo_risk = self.schizo_head(context)
        alzheimers_risk = self.alzheimers_head(context)

        return {
            "schizophrenia": schizo_risk.squeeze(-1),
            "alzheimers": alzheimers_risk.squeeze(-1),
        }


# ── EEGNet (Compact Architecture) ────────────────────────────────────────────


class EEGNet(nn.Module):
    """EEGNet: Compact CNN for EEG classification.

    Reference: Lawhern et al., "EEGNet: A Compact Convolutional Neural Network
    for EEG-based Brain-Computer Interfaces", JNER 2018.

    Modified for multi-output prediction.
    """

    def __init__(
        self,
        n_channels: int = 4,
        n_samples: int = 7500,
        F1: int = 8,
        D: int = 2,
        F2: int = 16,
        dropout: float = 0.5,
    ):
        super().__init__()

        # Temporal convolution
        self.temporal_conv = nn.Sequential(
            nn.Conv2d(1, F1, (1, 64), padding=(0, 32), bias=False),
            nn.BatchNorm2d(F1),
        )

        # Spatial convolution (depthwise)
        self.spatial_conv = nn.Sequential(
            nn.Conv2d(F1, F1 * D, (n_channels, 1), groups=F1, bias=False),
            nn.BatchNorm2d(F1 * D),
            nn.ELU(),
            nn.AvgPool2d((1, 4)),
            nn.Dropout(dropout),
        )

        # Separable convolution
        self.separable_conv = nn.Sequential(
            nn.Conv2d(F1 * D, F1 * D, (1, 16), padding=(0, 8), groups=F1 * D, bias=False),
            nn.Conv2d(F1 * D, F2, (1, 1), bias=False),
            nn.BatchNorm2d(F2),
            nn.ELU(),
            nn.AvgPool2d((1, 8)),
            nn.Dropout(dropout),
        )

        # Calculate flattened size
        self._flat_size = self._get_flat_size(n_channels, n_samples)

        # Output heads
        self.schizo_head = nn.Linear(self._flat_size, 1)
        self.alzheimers_head = nn.Linear(self._flat_size, 1)

    def _get_flat_size(self, n_channels: int, n_samples: int) -> int:
        dummy = torch.zeros(1, 1, n_channels, n_samples)
        x = self.temporal_conv(dummy)
        x = self.spatial_conv(x)
        x = self.separable_conv(x)
        return x.view(1, -1).size(1)

    def forward(self, x: torch.Tensor) -> Dict[str, torch.Tensor]:
        # Add channel dimension: (batch, channels, time) → (batch, 1, channels, time)
        if x.ndim == 3:
            x = x.unsqueeze(1)

        x = self.temporal_conv(x)
        x = self.spatial_conv(x)
        x = self.separable_conv(x)
        x = x.flatten(1)

        schizo_risk = torch.sigmoid(self.schizo_head(x)).squeeze(-1)
        alzheimers_risk = torch.sigmoid(self.alzheimers_head(x)).squeeze(-1)

        return {
            "schizophrenia": schizo_risk,
            "alzheimers": alzheimers_risk,
        }


# ── Loss Function ────────────────────────────────────────────────────────────


class MultiOutputLoss(nn.Module):
    """Combined loss for multi-output prediction.

    Supports:
    - Weighted BCE for each output
    - Optional L2 regularization
    """

    def __init__(
        self,
        schizo_weight: float = 1.0,
        alzheimers_weight: float = 1.0,
        l2_lambda: float = 0.001,
    ):
        super().__init__()
        self.schizo_weight = schizo_weight
        self.alzheimers_weight = alzheimers_weight
        self.l2_lambda = l2_lambda

    def forward(
        self,
        predictions: Dict[str, torch.Tensor],
        targets: Dict[str, torch.Tensor],
        model: Optional[nn.Module] = None,
    ) -> Tuple[torch.Tensor, Dict[str, float]]:

        # BCE losses
        schizo_loss = nn.functional.binary_cross_entropy(
            predictions["schizophrenia"],
            targets["schizophrenia"],
            reduction="mean",
        )

        alzheimers_loss = nn.functional.binary_cross_entropy(
            predictions["alzheimers"],
            targets["alzheimers"],
            reduction="mean",
        )

        # Weighted combination
        total_loss = (
            self.schizo_weight * schizo_loss
            + self.alzheimers_weight * alzheimers_loss
        )

        # L2 regularization
        if model is not None and self.l2_lambda > 0:
            l2_reg = sum(p.pow(2).sum() for p in model.parameters())
            total_loss += self.l2_lambda * l2_reg

        losses = {
            "total": total_loss.item(),
            "schizophrenia": schizo_loss.item(),
            "alzheimers": alzheimers_loss.item(),
        }

        return total_loss, losses


# ── Model Factory ────────────────────────────────────────────────────────────


def create_model(
    model_type: str = "feature",
    input_dim: int = 20,
    n_channels: int = 4,
    n_samples: int = 7500,
    **kwargs,
) -> nn.Module:
    """Create model by type.

    Args:
        model_type: 'feature', 'cnn_lstm', or 'eegnet'
        input_dim: Number of features (for feature-based models)
        n_channels: Number of EEG channels (for raw EEG models)
        n_samples: Number of time samples (for raw EEG models)

    Returns:
        PyTorch model
    """
    if model_type == "feature":
        return EEGFeatureClassifier(input_dim=input_dim, **kwargs)
    elif model_type == "cnn_lstm":
        return EEGNetRaw(n_channels=n_channels, n_samples=n_samples, **kwargs)
    elif model_type == "eegnet":
        return EEGNet(n_channels=n_channels, n_samples=n_samples, **kwargs)
    else:
        raise ValueError(f"Unknown model type: {model_type}")
