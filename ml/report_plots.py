"""
NeuroShield Report Plots Generator
Paste this entire file into a Kaggle cell or import it.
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
OUT = "report_plots"
os.makedirs(OUT, exist_ok=True)


def get_preds(m):
    """Handle both metrics formats."""
    if 'y_true' in m:
        return (m['y_true']['schizophrenia'], m['y_pred']['schizophrenia'],
                m['y_true']['alzheimers'], m['y_pred']['alzheimers'])
    elif 'targets' in m:
        t = np.array(m['targets'])
        return t[:, 0], np.array(m['preds_s']), t[:, 1], np.array(m['preds_a'])
    return None, None, None, None


def plot_01_architecture():
    fig, ax = plt.subplots(figsize=(12, 6))
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 6)
    ax.axis('off')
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
    
    arrows = [(2.3, 3, 2.8, 3), (4.6, 3, 5.1, 3.85), (4.6, 3, 5.1, 2.15),
              (6.9, 3.85, 7.4, 3.85), (6.9, 2.15, 7.4, 2.15)]
    for x1, y1, x2, y2 in arrows:
        ax.annotate('', xy=(x2, y2), xytext=(x1, y1),
                   arrowprops=dict(arrowstyle='->', color='#555', lw=2))
    
    ax.text(8.3, 4.5, 'Schizophrenia', fontsize=10, ha='center', color='#0066CC', fontweight='bold')
    ax.text(8.3, 1.2, "Alzheimer's", fontsize=10, ha='center', color='#CC0033', fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUT}/01_architecture.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_02_feature_distributions(df):
    fig, axes = plt.subplots(2, 3, figsize=(15, 10))
    feats = ['alpha_power', 'theta_power', 'gamma_power',
             'theta_alpha_ratio', 'peak_alpha_freq', 'spectral_entropy']
    cols = {'healthy': '#34d399', 'schizophrenia': '#0ea5e9', 'alzheimers': '#f472b6'}
    
    for i, f in enumerate(feats):
        ax = axes.flatten()[i]
        for l in ['healthy', 'schizophrenia', 'alzheimers']:
            mask = df['label'] == l
            if mask.sum() > 0:
                ax.hist(df.loc[mask, f], bins=25, alpha=0.6, label=l,
                       density=True, color=cols[l], edgecolor='white')
        ax.set_xlabel(f.replace('_', ' ').title(), fontsize=11)
        ax.set_ylabel('Density', fontsize=11)
        ax.legend(fontsize=9)
    plt.suptitle('EEG Feature Distributions by Condition', fontsize=14, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUT}/02_feature_distributions.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_03_correlation(df, feature_names):
    fig, ax = plt.subplots(figsize=(12, 10))
    corr = df[feature_names + ['schizophrenia', 'alzheimers']].corr()
    mask = np.triu(np.ones_like(corr, dtype=bool), k=1)
    sns.heatmap(corr, mask=mask, annot=True, fmt='.2f', cmap='RdBu_r',
                center=0, square=True, linewidths=0.5, ax=ax)
    ax.set_title('Feature Correlation Matrix', fontsize=14, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUT}/03_correlation_matrix.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_04_roc(metrics):
    ys, ps, ya, pa = get_preds(metrics)
    if ys is None:
        return
    
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    for ax, yt, yp, title, c in [(axes[0], ys, ps, 'Schizophrenia', '#0ea5e9'),
                                  (axes[1], ya, pa, "Alzheimer's", '#f472b6')]:
        if len(np.unique(yt)) < 2:
            ax.text(0.5, 0.5, 'Single class', ha='center', va='center')
            ax.set_title(f'{title} - ROC')
            continue
        fpr, tpr, _ = roc_curve(yt, yp)
        r = auc(fpr, tpr)
        ax.plot(fpr, tpr, color=c, lw=2.5, label=f'ROC (AUC = {r:.3f})')
        ax.plot([0, 1], [0, 1], 'gray', lw=1, ls='--', alpha=0.5)
        ax.fill_between(fpr, tpr, alpha=0.2, color=c)
        ax.set_xlabel('FPR')
        ax.set_ylabel('TPR')
        ax.set_title(f'{title} - ROC Curve', fontweight='bold')
        ax.legend(loc='lower right')
        ax.grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(f'{OUT}/04_roc_curves.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_05_confusion(metrics):
    ys, ps, ya, pa = get_preds(metrics)
    if ys is None:
        return
    
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    for ax, yt, yp, title, cmap in [(axes[0], ys, ps, 'Schizophrenia', 'Blues'),
                                     (axes[1], ya, pa, "Alzheimer's", 'Reds')]:
        if len(np.unique(yt)) < 2:
            ax.text(0.5, 0.5, 'Single class', ha='center', va='center')
            ax.set_title(f'{title} - CM')
            continue
        cm = confusion_matrix(yt, (yp > 0.5).astype(int))
        sns.heatmap(cm, annot=True, fmt='d', cmap=cmap,
                   xticklabels=['Healthy', 'Patient'],
                   yticklabels=['Healthy', 'Patient'],
                   ax=ax, annot_kws={"size": 16})
        ax.set_xlabel('Predicted')
        ax.set_ylabel('True')
        ax.set_title(f'{title} - Confusion Matrix', fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUT}/05_confusion_matrices.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_06_history(history):
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    axes[0].plot(history['train_loss'], label='Train', color='#0ea5e9', lw=2)
    if 'val_loss' in history:
        axes[0].plot(history['val_loss'], label='Val', color='#f472b6', lw=2)
    axes[0].set_xlabel('Epoch')
    axes[0].set_ylabel('Loss')
    axes[0].set_title('Loss', fontweight='bold')
    axes[0].legend()
    axes[0].grid(True, alpha=0.3)
    
    k = 'val_auc' if 'val_auc' in history else 'test_auc'
    if k in history:
        axes[1].plot(history[k], color='#34d399', lw=2)
    axes[1].set_xlabel('Epoch')
    axes[1].set_ylabel('AUC')
    axes[1].set_title('Validation AUC', fontweight='bold')
    axes[1].grid(True, alpha=0.3)
    plt.tight_layout()
    plt.savefig(f'{OUT}/06_training_history.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_07_cv(results_df):
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))
    x = np.arange(len(results_df))
    w = 0.35
    
    axes[0].bar(x - w/2, results_df['auc_schizo'], w, label='Schizophrenia', color='#0ea5e9')
    axes[0].bar(x + w/2, results_df['auc_alz'], w, label="Alzheimer's", color='#f472b6')
    axes[0].set_xticks(x)
    axes[0].set_xticklabels([f'Fold {i}' for i in results_df['fold']])
    axes[0].legend()
    axes[0].set_ylim(0.5, 1.05)
    axes[0].set_title('AUC by Fold', fontweight='bold')
    
    bp = axes[1].boxplot([results_df['auc_schizo'], results_df['auc_alz']],
                        labels=['Schizo', 'Alz'], patch_artist=True)
    for p, c in zip(bp['boxes'], ['#0ea5e9', '#f472b6']):
        p.set_facecolor(c)
        p.set_alpha(0.6)
    axes[1].set_ylabel('AUC')
    axes[1].set_title('AUC Distribution', fontweight='bold')
    axes[1].set_ylim(0.5, 1.05)
    plt.tight_layout()
    plt.savefig(f'{OUT}/07_cv_results.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_08_eeg():
    fig, axes = plt.subplots(3, 2, figsize=(14, 10))
    fs, dur = 250, 5
    t = np.linspace(0, dur, fs * dur)
    
    sigs = [
        ('Healthy', 10.5, 1.0, 0.4, 0.3, 0.2, '#34d399'),
        ('Schizophrenia', 10.0, 0.3, 1.2, 0.8, 0.3, '#0ea5e9'),
        ("Alzheimer's", 8.0, 0.5, 1.2, 0.3, 0.6, '#f472b6'),
    ]
    
    for i, (lab, af, ap, tp, gp, dp, c) in enumerate(sigs):
        s = (dp * np.sin(2*np.pi*2.5*t) + tp * np.sin(2*np.pi*6*t) +
             ap * np.sin(2*np.pi*af*t) + gp * np.sin(2*np.pi*40*t) +
             0.3 * np.random.randn(len(t)))
        
        axes[i, 0].plot(t[:500], s[:500], color=c, lw=1)
        axes[i, 0].set_title(f'{lab} - EEG Signal', fontweight='bold')
        axes[i, 0].set_xlim([0, 2])
        axes[i, 0].grid(True, alpha=0.3)
        
        f, psd = signal.welch(s.reshape(1, -1), fs=fs, nperseg=256)
        axes[i, 1].semilogy(f, psd[0], color=c, lw=2)
        axes[i, 1].fill_between(f, psd[0], alpha=0.3, color=c)
        axes[i, 1].set_title(f'{lab} - Power Spectrum', fontweight='bold')
        axes[i, 1].set_xlim([0, 55])
        axes[i, 1].grid(True, alpha=0.3)
    
    plt.suptitle('EEG Signal Comparison', fontsize=14, fontweight='bold')
    plt.tight_layout()
    plt.savefig(f'{OUT}/08_eeg_comparison.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_09_biomarkers():
    fig, ax = plt.subplots(figsize=(10, 6))
    b = ['Alpha\nPower', 'Theta\nPower', 'Gamma\nPower',
         'Theta/Alpha\nRatio', 'Peak Alpha\nFreq', 'Delta\nPower']
    x = np.arange(6)
    w = 0.25
    
    ax.bar(x - w, [1]*6, w, label='Healthy', color='#34d399')
    ax.bar(x, [0.35, 2.2, 2.5, 3.0, 0.98, 1.2], w, label='Schizophrenia', color='#0ea5e9')
    ax.bar(x + w, [0.55, 2.0, 0.9, 2.2, 0.82, 2.0], w, label="Alzheimer's", color='#f472b6')
    ax.axhline(1, color='gray', ls='--', alpha=0.5)
    ax.set_xticks(x)
    ax.set_xticklabels(b)
    ax.set_ylabel('Relative Value (Healthy=1)')
    ax.set_title('EEG Biomarkers by Condition', fontweight='bold')
    ax.legend()
    plt.tight_layout()
    plt.savefig(f'{OUT}/09_biomarker_summary.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def plot_10_system():
    fig, ax = plt.subplots(figsize=(14, 5))
    ax.set_xlim(0, 14)
    ax.set_ylim(0, 5)
    ax.axis('off')
    ax.set_title('NeuroShield System Architecture', fontsize=16, fontweight='bold', pad=20)
    
    cs = [
        (0.5, 1.5, 2.5, 2, 'ESP32 +\nBioAmp', '#E8F4FD'),
        (3.5, 1.5, 2.5, 2, 'BLE\nTransmission', '#D4EDDA'),
        (6.5, 1.5, 2.5, 2, 'Multi-Output\nCNN-LSTM', '#FFF3CD'),
        (9.5, 1.5, 2.5, 2, 'Mobile App\n(React Native)', '#F8D7DA'),
        (12.5, 1.5, 1, 2, '☁️', '#E2E3E5'),
    ]
    for x, y, w, h, t, c in cs:
        ax.add_patch(plt.Rectangle((x, y), w, h, lw=2, ec='#333', fc=c))
        ax.text(x+w/2, y+h/2, t, ha='center', va='center', fontsize=9, fontweight='bold')
    for i in range(4):
        ax.annotate('', xy=(cs[i+1][0], 2.5), xytext=(cs[i][0]+cs[i][2], 2.5),
                   arrowprops=dict(arrowstyle='->', color='#555', lw=2))
    plt.tight_layout()
    plt.savefig(f'{OUT}/10_system_overview.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()


def generate_all_plots(df=None, metrics=None, history=None, results_df=None, feature_names=None):
    """Generate all report plots."""
    print("Generating report plots...")
    print("=" * 50)
    
    # Always generate
    plot_01_architecture()
    print("✓ 1/10 Architecture")
    
    plot_08_eeg()
    print("✓ 2/10 EEG comparison")
    
    plot_09_biomarkers()
    print("✓ 3/10 Biomarkers")
    
    plot_10_system()
    print("✓ 4/10 System overview")
    
    # Data-dependent
    if df is not None:
        try:
            plot_02_feature_distributions(df)
            print("✓ 5/10 Feature distributions")
        except Exception as e:
            print(f"✗ 5/10 {e}")
        
        if feature_names:
            try:
                plot_03_correlation(df, feature_names)
                print("✓ 6/10 Correlation matrix")
            except Exception as e:
                print(f"✗ 6/10 {e}")
    
    if metrics is not None:
        try:
            plot_04_roc(metrics)
            print("✓ 7/10 ROC curves")
        except Exception as e:
            print(f"✗ 7/10 {e}")
        
        try:
            plot_05_confusion(metrics)
            print("✓ 8/10 Confusion matrices")
        except Exception as e:
            print(f"✗ 8/10 {e}")
    
    if history is not None:
        try:
            plot_06_history(history)
            print("✓ 9/10 Training history")
        except Exception as e:
            print(f"✗ 9/10 {e}")
    
    if results_df is not None:
        try:
            plot_07_cv(results_df)
            print("✓ 10/10 CV results")
        except Exception as e:
            print(f"✗ 10/10 {e}")
    
    print("=" * 50)
    return OUT


def create_zip_report(output_zip='neuroshield_report_plots.zip'):
    """Create zip file with all generated plots."""
    with zipfile.ZipFile(output_zip, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in os.listdir(OUT):
            if f.endswith('.png'):
                z.write(os.path.join(OUT, f), f)
    
    n = len([f for f in os.listdir(OUT) if f.endswith('.png')])
    print(f"\n✅ {n} plots saved to {output_zip}")
    return output_zip


# ══════════════════════════════════════════════════════════════════════════════
# MAIN
# ══════════════════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    generate_all_plots(
        df=df if 'df' in dir() else None,
        metrics=metrics if 'metrics' in dir() else None,
        history=history if 'history' in dir() else None,
        results_df=results_df if 'results_df' in dir() else None,
        feature_names=FEATURE_NAMES if 'FEATURE_NAMES' in dir() else None,
    )
    create_zip_report()
