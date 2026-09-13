Input Layer: (Batch Size, 1, 7500) -> 7500 is ~30s of data sampled at 256Hz

## Conv1D Feature Extractor (Spatial-Temporal Trunk)

The feature extraction stack consists of 3 sequential 1D Convolutional blocks
that progressively downsample temporal length while extracting high-level
feature maps:

Block 1:
    Conv1d(1 -> 32 channels, kernel_size=7, padding=3)
    BatchNorm1d(32) + ReLU activation
    MaxPool1d(kernel_size=2) (Halves sequence length)
    Dropout(p=0.2)

Block 2:
    Conv1d(32 -> 64 channels, kernel_size=5, padding=2)
    BatchNorm1d(64) + ReLU activation
    MaxPool1d(kernel_size=2)
    Dropout(p=0.2)

Block 3:
    Conv1d(64 -> 128 channels, kernel_size=3, padding=1)
    BatchNorm1d(128) + ReLU activation
    MaxPool1d(kernel_size=2)
    Dropout(p=0.2)

## Bidirectional LSTM Stack (Temporal Modeling)
To capture long-range temporal dynamics, frequency transitions, and sequential dependencies across time:Layer: nn.LSTM(input_size=128, hidden_size=64, num_layers=2, batch_first=True, bidirectional=True)Output: (batch_size, seq_len, 128) (due to $64 \times 2 = 128$ bidirectional hidden units).Dropout: $0.3$ between LSTM layers.
