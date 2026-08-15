# Datasets Compatible with BioAmp EXG Pill Setup

Your hardware:
- **1 channel** (single electrode pair)
- **250 Hz** sampling rate
- **Dry electrodes** (higher impedance)
- **Analog frontend** (BioAmp EXG Pill)

## Best Datasets for Your Setup

### Tier 1: Directly Compatible (Few Channels)

| Dataset | Channels | Subjects | Condition | Link | Why It Works |
|---------|----------|----------|-----------|------|--------------|
| **DEED** | 19 | 96 | Alzheimer's/Dementia | [OpenNeuro ds004504](https://openneuro.org/datasets/ds004504) | Can use single channel, similar freq |
| **PhysioNet EEG Dementia** | 19 | 68 | Alzheimer's | [PhysioNet](https://physionet.org/content/eegdementia/1.0.0/) | Small, single-channel friendly |
| **EEG During Mental Arithmetic** | 1 | 36 | Cognitive load | [PhysioNet](https://physionet.org/content/eegmat/1.0.0/) | **Single channel!** Perfect match |
| **EEG Eye State** | 14 | 1 | Eye open/close | [UCI ML Repository](https://archive.ics.uci.edu/ml/datasets/EEG+Eye+State) | Single trial, easy to subset |

### Tier 2: Compatible with Feature Extraction

| Dataset | Channels | Subjects | Condition | Link | Adaptation |
|---------|----------|----------|-----------|------|------------|
| **PhysioNet Motor Imagery** | 64 | 109 | Motor tasks | [PhysioNet](https://physionet.org/content/eegmmidb/1.0.0/) | Extract features from 1 channel |
| **OpenBMI** | 62 | 54 | Motor + EMG | [GitHub](https://github.com/medtechlab/OpenBMI) | EMG channels match BioAmp |
| **BCI Competition IV 2a** | 22 | 9 | Motor imagery | [BCI Competition](https://www.bbci.de/competition/iv/) | Can use subset of channels |
| **Tufts EEG Database** | 1 | 26 | Multiple tasks | [PhysioNet](https://physionet.org/content/taeeg/1.0.0/) | **Single channel!** |

### Tier 3: EMG/EOG (BioAmp Specialty)

| Dataset | Type | Subjects | Condition | Link | Why It Works |
|---------|------|----------|-----------|------|--------------|
| **EMG Physical Action** | EMG | 8 | Physical actions | [UCI](https://archive.ics.uci.edu/ml/datasets/EMG+Physical+Action+Dataset) | BioAmp can capture EMG |
| **WESAD** | EMG + ECG + EDA | 15 | Stress/Wellness | [UCI](https://archive.ics.uci.edu/ml/datasets/wesad+(wearable+stress+and+affection+detection)) | Multi-modal, EMG included |
| **DREAMER** | EEG + ECG | 23 | Emotion | [IEEE](https://doi.org/10.1109/TAFFC.2018.2863611) | Can use ECG channel |

## Recommended Data Collection Protocol

Since public datasets don't perfectly match your hardware, **record your own data**:

### Minimum Viable Dataset

```
Protocol: Record yourself (or volunteers) doing these tasks

1. RESTING STATE (5 min each)
   - Eyes open (baseline)
   - Eyes closed (alpha increases)
   
2. COGNITIVE TASKS (2 min each)  
   - Mental arithmetic (100 - 7 = 93 - 7 = ...)
   - Memory recall (count backwards from 100 by 7s)
   - Attention focus (count specific letters in text)
   
3. MOTOR TASKS (2 min each)
   - Hand clenching (right hand)
   - Foot tapping (right foot)
   - Jaw clenching (muscle artifact reference)
   
4. EMOTIONAL STATES (2 min each)
   - Relaxed (calm breathing)
   - Stressed (quick breathing, tension)
   - Happy (recall happy memory)
   
5. SLEEP/WAKE (if possible)
   - Drowsy state
   - Alert state
```

### Recording Setup

```python
# Script to record labeled sessions
import serial
import time
import csv
from datetime import datetime

def record_session(port, duration_sec, label, output_dir="data/recordings"):
    """Record a labeled EEG session."""
    ser = serial.Serial(port, 115200)
    filename = f"{output_dir}/{label}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    
    print(f"Recording {label} for {duration_sec}s...")
    print("Press Ctrl+C to stop early")
    
    with open(filename, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['timestamp', 'raw_adc', 'filtered', 'label'])
        
        start = time.time()
        while time.time() - start < duration_sec:
            line = ser.readline().decode('ascii', errors='ignore').strip()
            if line:
                writer.writerow([time.time(), line, label])
    
    print(f"Saved to {filename}")
    return filename
```

## Feature Engineering for Single Channel

Since you have 1 channel, focus on **temporal features**:

```python
def extract_single_channel_features(data, fs=250):
    """Features that work with single-channel EEG."""
    
    features = {}
    
    # Band power (from PSD)
    freqs, psd = signal.welch(data, fs=fs)
    for band, (low, high) in FREQ_BANDS.items():
        mask = (freqs >= low) & (freqs <= high)
        features[f'{band}_power'] = np.mean(psd[mask])
    
    # Temporal features
    features['variance'] = np.var(data)
    features['std'] = np.std(data)
    features['peak_to_peak'] = np.max(data) - np.min(data)
    features['rms'] = np.sqrt(np.mean(data**2))
    features['zero_crossings'] = np.sum(np.diff(np.sign(data)) != 0)
    
    # Hjorth parameters
    diff1 = np.diff(data)
    diff2 = np.diff(diff1)
    activity = np.var(data)
    mobility = np.sqrt(np.var(diff1) / (activity + 1e-10))
    complexity = np.sqrt(np.var(diff2) / (np.var(diff1) + 1e-10)) / (mobility + 1e-10)
    
    features['hjorth_activity'] = activity
    features['hjorth_mobility'] = mobility
    features['hjorth_complexity'] = complexity
    
    # Autocorrelation features
    autocorr = np.correlate(data - np.mean(data), data - np.mean(data), mode='full')
    autocorr = autocorr[len(autocorr)//2:]
    autocorr = autocorr / autocorr[0]
    features['autocorr_lag10'] = autocorr[10] if len(autocorr) > 10 else 0
    features['autocorr_lag50'] = autocorr[50] if len(autocorr) > 50 else 0
    
    return features
```

## Summary

| Approach | Dataset | Effort | Accuracy |
|----------|---------|--------|----------|
| Use public dataset | DEED, PhysioNet Dementia | Low | Medium (domain gap) |
| Record own data | Custom protocol | Medium | High (matched hardware) |
| Hybrid | Public + fine-tune | High | Highest |

**Recommendation:** Start with **PhysioNet EEG During Mental Arithmetic** (single channel!) to prototype, then record your own data for the clinical model.
