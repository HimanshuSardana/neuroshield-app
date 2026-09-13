"""
NeuroShield Report Plots Generator
Run this cell after training to save all plots for your report.
"""

import os
import zipfile
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from scipy import signal
from sklearn.metrics import roc_curve, auc, confusion_matrix

plt.style.use('seaborn-v0_8-whitegrid')
OUTPUT_DIR = "report_plots"
os.makedirs(OUTPUT_DIR, exist_ok=True)

# ── Helper function to extract predictions from metrics ───────────────────────
def get_predictions(metrics):
    """Handle both metrics formats."""
    if 'y_true' in metrics:
        return (np.array(metrics['y_true']['schizophrenia']),
                np.array(metrics['y_pred']['schizophrenia']),
                np.array(metrics['y_true']['alzheimers']),
                np.array(metrics['y_pred']['alzheimers']))
    elif 'targets' in metrics:
        t = np.array(metrics['targets'])
        return (t[:, 0], np.array(metrics['preds_s']),
                t[:, 1], np.array(metrics['preds_a']))
    return None, None, None, None

# ── Plot 1: Architecture ──────────────────────────────────────────────────────
def plot_architecture():
    fig, ax = plt.subplots(figsize=(12, 6))
    ax.set_xlim(0, 10); ax.set_ylim(0, 6); ax.axis('off')
    ax.set_title('NeuroShield Multi-Output Model Architecture', fontsize=16, fontweight='bold', pad=20)
    
    boxes = [
        (0.5, 2.5, 1.8, 1, 'EEG Input\n(13 features)', '#E8F4FD'),
        (2.8, 2.5, 1.8, 1, 'Shared\nMLP Layers', '#D4EDDA'),
        (5.1, 3.5, 1.8, 0.7, 'Schizophrenia\nHead', '#CCE5FF'),
        (5.1, 1.8, 1.8, 0.7, "Alzheimer's\nHead", '#F8D7DA'),
        (7.4, 3.5, 1.8, 0.7, 'Risk Score\n(0-1)', '#CCE5FF'),
        (7.4, 1.8, 1.8, 0.7, 'Risk Score\n(0-1)', '#F8D7DA'),
    ]
    for x, y, w, h, text, color in boxes:
        ax.add_patch(plt.Rectangle((x, y), w, h, lw=2, ec='#333', fc=color, zorder=2))
        ax.text(x+w/2, y+h/2, text, ha='center', va='center', fontsize=9, fontweight='bold')
    
    for x1, y1, x2, y2 in [(2.3,3,2.8,3), (4.6,3,5.1,3.85), (4.6,3,5.1,2.15),
                            (6.9,3.85,7.4,3.85), (6.9,2.15,7.4,2.15)]:
        ax.annotate('', xy=(x2,y2), xytext=(x1,y1), arrowprops=dict(arrowstyle='->', color='#555', lw=2))
    
    ax.text(8.3, 4.5, 'Schizophrenia', fontsize=10, ha='center', color='#0066CC', fontweight='bold')
    ax.text(8.3, 1.2, "Alzheimer's", fontsize=10, ha='center', color='#CC0033', fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/01_architecture.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 2: Feature Distributions ─────────────────────────────────────────────
def plot_feature_distributions(df):
    fig, axes = plt.subplots(2, 3, figsize=(15, 10))
    key_features = ['alpha_power', 'theta_power', 'gamma_power', 
                    'theta_alpha_ratio', 'peak_alpha_freq', 'spectral_entropy']
    colors = {'healthy': '#34d399', 'schizophrenia': '#0ea5e9', 'alzheimers': '#f472b6'}
    
    for idx, feat in enumerate(key_features):
        ax = axes.flatten()[idx]
        for label in ['healthy', 'schizophrenia', 'alzheimers']:
            mask = df['label'] == label
            if mask.sum() > 0:
                ax.hist(df.loc[mask, feat], bins=25, alpha=0.6, label=label, 
                       density=True, color=colors[label], edgecolor='white')
        ax.set_xlabel(feat.replace('_', ' ').title(), fontsize=11)
        ax.set_ylabel('Density', fontsize=11)
        ax.legend(fontsize=9)
    plt.suptitle('EEG Feature Distributions by Condition', fontsize=14, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/02_feature_distributions.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 3: Correlation Matrix ────────────────────────────────────────────────
def plot_correlation(df, feature_names):
    fig, ax = plt.subplots(figsize=(12, 10))
    corr = df[feature_names + ['schizophrenia', 'alzheimers']].corr()
    mask = np.triu(np.ones_like(corr, dtype=bool), k=1)
    sns.heatmap(corr, mask=mask, annot=True, fmt='.2f', cmap='RdBu_r', center=0,
                vmin=-1, vmax=1, square=True, linewidths=0.5, ax=ax)
    ax.set_title('Feature Correlation Matrix', fontsize=14, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/03_correlation_matrix.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 4: ROC Curves ────────────────────────────────────────────────────────
def plot_roc(metrics):
    ys, ps, ya, pa = get_predictions(metrics)
    if ys is None:
        print("  Skipping ROC (metrics format not recognized)")
        return
    
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    for ax, y_true, y_pred, title, color in [
        (axes[0], ys, ps, 'Schizophrenia', '#0ea5e9'),
        (axes[1], ya, pa, "Alzheimer's", '#f472b6')
    ]:
        if len(np.unique(y_true)) < 2:
            ax.text(0.5, 0.5, 'Single class\nNo ROC', ha='center', va='center')
            ax.set_title(f'{title} - ROC Curve')
            continue
        fpr, tpr, _ = roc_curve(y_true, y_pred)
        roc_auc = auc(fpr, tpr)
        ax.plot(fpr, tpr, color=color, lw=2.5, label=f'ROC (AUC = {roc_auc:.3f})')
        ax.plot([0, 1], [0, 1], color='gray', lw=1, linestyle='--', alpha=0.5)
        ax.fill_between(fpr, tpr, alpha=0.2, color=color)
        ax.set_xlabel('False Positive Rate'); ax.set_ylabel('True Positive Rate')
        ax.set_title(f'{title} - ROC Curve', fontsize=13, fontweight='bold')
        ax.legend(loc='lower right'); ax.set_xlim([-0.02, 1.02]); ax.set_ylim([-0.02, 1.02])
        ax.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/04_roc_curves.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 5: Confusion Matrices ────────────────────────────────────────────────
def plot_confusion(metrics):
    ys, ps, ya, pa = get_predictions(metrics)
    if ys is None:
        print("  Skipping confusion matrices (metrics format not recognized)")
        return
    
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    for ax, y_true, y_pred, title, cmap in [
        (axes[0], ys, ps, 'Schizophrenia', 'Blues'),
        (axes[1], ya, pa, "Alzheimer's", 'Reds')
    ]:
        if len(np.unique(y_true)) < 2:
            ax.text(0.5, 0.5, 'Single class\nNo CM', ha='center', va='center')
            ax.set_title(f'{title} - Confusion Matrix')
            continue
        cm = confusion_matrix(y_true, (y_pred > 0.5).astype(int))
        sns.heatmap(cm, annot=True, fmt='d', cmap=cmap,
                   xticklabels=['Healthy', 'Patient'], yticklabels=['Healthy', 'Patient'],
                   ax=ax, annot_kws={"size": 16})
        ax.set_xlabel('Predicted'); ax.set_ylabel('True')
        ax.set_title(f'{title} - Confusion Matrix', fontsize=13, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/05_confusion_matrices.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 6: Training History ──────────────────────────────────────────────────
def plot_history(history):
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    axes[0].plot(history['train_loss'], label='Train Loss', color='#0ea5e9', lw=2)
    if 'val_loss' in history:
        axes[0].plot(history['val_loss'], label='Val Loss', color='#f472b6', lw=2)
    axes[0].set_xlabel('Epoch'); axes[0].set_ylabel('Loss')
    axes[0].set_title('Training & Validation Loss', fontweight='bold')
    axes[0].legend(); axes[0].grid(True, alpha=0.3)
    
    auc_key = 'val_auc' if 'val_auc' in history else 'test_auc'
    if auc_key in history:
        axes[1].plot(history[auc_key], color='#34d399', lw=2)
    axes[1].set_xlabel('Epoch'); axes[1].set_ylabel('AUC')
    axes[1].set_title('Validation AUC', fontweight='bold')
    axes[1].grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/06_training_history.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 7: CV Results ────────────────────────────────────────────────────────
def plot_cv(results_df):
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    x = np.arange(len(results_df)); w = 0.35
    
    axes[0].bar(x-w/2, results_df['auc_schizo'], w, label='Schizophrenia', color='#0ea5e9')
    axes[0].bar(x+w/2, results_df['auc_alz'], w, label="Alzheimer's", color='#f472b6')
    axes[0].set_xlabel('Fold'); axes[0].set_ylabel('AUC')
    axes[0].set_title('AUC by Fold', fontweight='bold')
    axes[0].set_xticks(x); axes[0].set_xticklabels([f'Fold {i}' for i in results_df['fold']])
    axes[0].legend(); axes[0].set_ylim(0.5, 1.05); axes[0].grid(True, alpha=0.3, axis='y')
    
    bp = axes[1].boxplot([results_df['auc_schizo'], results_df['auc_alz']],
                        labels=['Schizophrenia', "Alzheimer's"], patch_artist=True)
    for patch, c in zip(bp['boxes'], ['#0ea5e9', '#f472b6']):
        patch.set_facecolor(c); patch.set_alpha(0.6)
    axes[1].set_ylabel('AUC'); axes[1].set_title('AUC Distribution', fontweight='bold')
    axes[1].set_ylim(0.5, 1.05); axes[1].grid(True, alpha=0.3, axis='y')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/07_cv_results.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 8: EEG Comparison ────────────────────────────────────────────────────
def plot_eeg():
    fig, axes = plt.subplots(3, 2, figsize=(14, 10))
    fs, dur = 250, 5
    t = np.linspace(0, dur, fs*dur)
    
    signals = [
        ('Healthy', 10.5, 1.0, 0.4, 0.3, 0.2, '#34d399'),
        ('Schizophrenia', 10.0, 0.3, 1.2, 0.8, 0.3, '#0ea5e9'),
        ("Alzheimer's", 8.0, 0.5, 1.2, 0.3, 0.6, '#f472b6'),
    ]
    
    for i, (label, af, ap, tp, gp, dp, c) in enumerate(signals):
        sig_data = dp*np.sin(2*np.pi*2.5*t) + tp*np.sin(2*np.pi*6*t) + \
              ap*np.sin(2*np.pi*af*t) + gp*np.sin(2*np.pi*40*t) + 0.3*np.random.randn(len(t))
        
        axes[i,0].plot(t[:500], sig_data[:500], color=c, lw=1)
        axes[i,0].set_title(f'{label} - EEG Signal', fontweight='bold')
        axes[i,0].set_xlabel('Time (s)'); axes[i,0].set_ylabel('Amplitude (μV)')
        axes[i,0].set_xlim([0, 2]); axes[i,0].grid(True, alpha=0.3)
        
        # Use 2D input to ensure psd has correct shape
        freqs, psd = signal.welch(sig_data.reshape(1, -1), fs=fs, nperseg=256)
        axes[i,1].semilogy(freqs, psd[0], color=c, lw=2)
        axes[i,1].fill_between(freqs, psd[0], alpha=0.3, color=c)
        axes[i,1].set_title(f'{label} - Power Spectrum', fontweight='bold')
        axes[i,1].set_xlabel('Frequency (Hz)'); axes[i,1].set_ylabel('Power')
        axes[i,1].set_xlim([0, 55]); axes[i,1].grid(True, alpha=0.3)
    
    plt.suptitle('EEG Signal Comparison by Condition', fontsize=14, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/08_eeg_comparison.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 9: Biomarker Summary ─────────────────────────────────────────────────
def plot_biomarkers():
    fig, ax = plt.subplots(figsize=(10, 6))
    biomarkers = ['Alpha\nPower', 'Theta\nPower', 'Gamma\nPower', 'Theta/Alpha\nRatio', 
                  'Peak Alpha\nFreq', 'Delta\nPower']
    x = np.arange(len(biomarkers)); w = 0.25
    
    ax.bar(x-w, [1.0]*6, w, label='Healthy', color='#34d399')
    ax.bar(x, [0.35, 2.2, 2.5, 3.0, 0.98, 1.2], w, label='Schizophrenia', color='#0ea5e9')
    ax.bar(x+w, [0.55, 2.0, 0.9, 2.2, 0.82, 2.0], w, label="Alzheimer's", color='#f472b6')
    ax.axhline(y=1.0, color='gray', linestyle='--', alpha=0.5)
    ax.set_ylabel('Relative Value (Healthy = 1.0)')
    ax.set_title('EEG Biomarkers by Condition', fontsize=14, fontweight='bold')
    ax.set_xticks(x); ax.set_xticklabels(biomarkers)
    ax.legend(); ax.grid(True, alpha=0.3, axis='y')
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/09_biomarker_summary.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ── Plot 10: System Overview ──────────────────────────────────────────────────
def plot_system():
    fig, ax = plt.subplots(figsize=(14, 5))
    ax.set_xlim(0, 14); ax.set_ylim(0, 5); ax.axis('off')
    ax.set_title('NeuroShield System Architecture', fontsize=16, fontweight='bold', pad=20)
    
    comps = [(0.5, 1.5, 2.5, 2, 'ESP32 +\nBioAmp EXG', '#E8F4FD'),
             (3.5, 1.5, 2.5, 2, 'BLE\nTransmission', '#D4EDDA'),
             (6.5, 1.5, 2.5, 2, 'Multi-Output\nCNN-LSTM', '#FFF3CD'),
             (9.5, 1.5, 2.5, 2, 'Mobile App\n(React Native)', '#F8D7DA'),
             (12.5, 1.5, 1, 2, '☁️', '#E2E3E5')]
    
    for x, y, w, h, text, c in comps:
        ax.add_patch(plt.Rectangle((x,y), w, h, lw=2, ec='#333', fc=c))
        ax.text(x+w/2, y+h/2, text, ha='center', va='center', fontsize=9, fontweight='bold')
    for i in range(len(comps)-1):
        ax.annotate('', xy=(comps[i+1][0], 2.5), xytext=(comps[i][0]+comps[i][2], 2.5),
                   arrowprops=dict(arrowstyle='->', color='#555', lw=2))
    plt.tight_layout()
    plt.savefig(f'{OUTPUT_DIR}/10_system_overview.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()

# ══════════════════════════════════════════════════════════════════════════════
# MAIN: Generate All Plots
# ══════════════════════════════════════════════════════════════════════════════

def generate_all_plots(df=None, metrics=None, history=None, results_df=None, feature_names=None):
    """Generate all report plots."""
    
    print("Generating report plots...")
    print("=" * 50)
    
    # Always generate (no data needed)
    plot_architecture()
    print("✓ Architecture diagram")
    
    plot_eeg()
    print("✓ EEG signal comparison")
    
    plot_biomarkers()
    print("✓ Biomarker summary")
    
    plot_system()
    print("✓ System overview")
    
    # Generate if data provided
    if df is not None:
        try:
            plot_feature_distributions(df)
            print("✓ Feature distributions")
        except Exception as e:
            print(f"✗ Feature distributions: {e}")
        
        if feature_names:
            try:
                plot_correlation(df, feature_names)
                print("✓ Correlation matrix")
            except Exception as e:
                print(f"✗ Correlation matrix: {e}")
    
    if metrics is not None:
        try:
            plot_roc(metrics)
            print("✓ ROC curves")
        except Exception as e:
            print(f"✗ ROC curves: {e}")
        
        try:
            plot_confusion(metrics)
            print("✓ Confusion matrices")
        except Exception as e:
            print(f"✗ Confusion matrices: {e}")
    
    if history is not None:
        try:
            plot_history(history)
            print("✓ Training history")
        except Exception as e:
            print(f"✗ Training history: {e}")
    
    if results_df is not None:
        try:
            plot_cv(results_df)
            print("✓ CV results")
        except Exception as e:
            print(f"✗ CV results: {e}")
    
    print("=" * 50)
    return OUTPUT_DIR


def create_zip_report(output_zip='neuroshield_report_plots.zip'):
    """Create zip file with all generated plots."""
    
    with zipfile.ZipFile(output_zip, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for f in os.listdir(OUTPUT_DIR):
            if f.endswith('.png'):
                zipf.write(os.path.join(OUTPUT_DIR, f), f)
    
    n_plots = len([f for f in os.listdir(OUTPUT_DIR) if f.endswith('.png')])
    print(f"\n✅ Saved {n_plots} plots to {output_zip}")
    return output_zip


# ══════════════════════════════════════════════════════════════════════════════
# USAGE
# ══════════════════════════════════════════════════════════════════════════════
#
# After training, run this in a notebook cell:
#
#   %cd /home/himanshu/projects/capstone/ml
#   from save_report_plots import generate_all_plots, create_zip_report
#
#   generate_all_plots(
#       df=df,
#       metrics=metrics,
#       history=history,
#       results_df=results_df,
#       feature_names=FEATURE_NAMES
#   )
#
#   create_zip_report('neuroshield_report_plots.zip')
#
