"""
Generate matplotlib diagrams for NeuroShield report.
Replaces fletcher/cetz diagrams with PNG images.
"""

import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch
import numpy as np
import os

# Create assets directory if it doesn't exist
os.makedirs('assets', exist_ok=True)

# Color scheme
COLORS = {
    'primary': '#1976D2',
    'secondary': '#388E3C',
    'accent': '#F57C00',
    'light_blue': '#E3F2FD',
    'light_green': '#C8E6C9',
    'light_orange': '#FFF3E0',
    'light_purple': '#F3E5F5',
    'light_pink': '#FCE4EC',
    'light_yellow': '#FFF9C4',
    'dark': '#212121',
    'gray': '#757575',
}

def draw_rounded_box(ax, x, y, width, height, text, color, fontsize=10, textcolor='black'):
    """Draw a rounded rectangle with centered text."""
    box = FancyBboxPatch((x - width/2, y - height/2), width, height,
                         boxstyle="round,pad=0.1", 
                         facecolor=color, edgecolor='#616161', linewidth=1.5)
    ax.add_patch(box)
    ax.text(x, y, text, ha='center', va='center', fontsize=fontsize, 
            fontweight='bold', color=textcolor, wrap=True)

def draw_arrow(ax, x1, y1, x2, y2, text='', color='#616161'):
    """Draw an arrow between two points."""
    ax.annotate('', xy=(x2, y2), xytext=(x1, y1),
               arrowprops=dict(arrowstyle='->', color=color, lw=2))
    if text:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        ax.text(mx + 0.1, my, text, fontsize=8, color='#424242', ha='left')


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 1: System Architecture Overview
# ══════════════════════════════════════════════════════════════════════════════

def plot_system_architecture():
    fig, ax = plt.subplots(figsize=(12, 6))
    ax.set_xlim(-1, 11)
    ax.set_ylim(-1, 5)
    ax.axis('off')
    
    # Title
    ax.text(5, 4.5, 'NeuroShield System Architecture Overview', 
            fontsize=14, fontweight='bold', ha='center', color=COLORS['dark'])
    
    # Main components
    draw_rounded_box(ax, 1, 2, 2.5, 1.2, 'ESP32 +\nBioAmp EXG\nPill', COLORS['light_blue'])
    draw_rounded_box(ax, 4.5, 2, 2.5, 1.2, 'Mobile App\n(React Native)', COLORS['light_blue'])
    draw_rounded_box(ax, 8, 2, 2.5, 1.2, 'Backend\n(Bun/Hono)', COLORS['light_blue'])
    
    # Secondary components
    draw_rounded_box(ax, 1, 0.5, 2.2, 0.9, 'Bluetooth HFP\nBridge (Sarvam AI)', COLORS['light_pink'], fontsize=9)
    draw_rounded_box(ax, 4.5, 0.5, 2.2, 0.9, 'ML Model\n(PyTorch)', COLORS['light_green'], fontsize=9)
    draw_rounded_box(ax, 8, 0.5, 2.2, 0.9, 'Database\n(Drizzle)', COLORS['light_orange'], fontsize=9)
    
    # Arrows
    draw_arrow(ax, 2.25, 2, 3.25, 2, 'BLE\nEEG Data')
    draw_arrow(ax, 5.75, 2, 6.75, 2, 'REST API\nAuth + Data')
    draw_arrow(ax, 4.5, 1.4, 4.5, 0.95, '')
    draw_arrow(ax, 8, 1.4, 8, 0.95, '')
    draw_arrow(ax, 1, 1.4, 1, 0.95, '')
    
    plt.tight_layout()
    plt.savefig('assets/01_system_architecture.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()
    print("✓ 1/4 System Architecture")


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 2: Layered System Architecture
# ══════════════════════════════════════════════════════════════════════════════

def plot_layered_architecture():
    fig, ax = plt.subplots(figsize=(10, 8))
    ax.set_xlim(-1, 7)
    ax.set_ylim(-1, 9)
    ax.axis('off')
    
    # Title
    ax.text(3, 8.5, 'Layered System Architecture', fontsize=14, fontweight='bold', ha='center')
    
    # Layer labels (left side)
    layers = [
        (3.5, 7, 'PRESENTATION\nTIER', '#90CAF9', ['#BBDEFB', '#BBDEFB']),
        (3.5, 5, 'API\nTIER', '#A5D6A7', ['#C8E6C9']),
        (3.5, 3, 'DATA\nTIER', '#FFF176', ['#FFF9C4', '#FFF9C4']),
        (3.5, 1, 'ACQUISITION\nTIER', '#FFAB91', ['#FFCCBC']),
    ]
    
    for y, _, tier_name, tier_color, comp_colors in layers:
        # Tier background
        tier_box = FancyBboxPatch((0, y - 0.8), 6, 1.6, boxstyle="round,pad=0.1",
                                  facecolor=tier_color, edgecolor='#9E9E9E', linewidth=1, alpha=0.5)
        ax.add_patch(tier_box)
        ax.text(-0.3, y, tier_name, fontsize=8, fontweight='bold', ha='right', va='center',
                color='#424242', rotation=0)
    
    # Components
    # Presentation Tier
    draw_rounded_box(ax, 1.5, 7.2, 2.2, 0.8, 'React Native App\n(iOS / Android)', '#E3F2FD', fontsize=9)
    draw_rounded_box(ax, 4.5, 7.2, 2.2, 0.8, 'Web Dashboard\n(Next.js)', '#E3F2FD', fontsize=9)
    
    # API Tier
    draw_rounded_box(ax, 3, 5, 4.5, 0.9, 'Bun / Hono REST API (Port 3001)\n/auth (OTP, JWT)  /voice  /calls\nOpenAPI 3.1 docs', '#C8E6C9', fontsize=8)
    
    # Data Tier
    draw_rounded_box(ax, 1.5, 3, 2.2, 0.8, 'Drizzle ORM\nPostgreSQL', '#FFF9C4', fontsize=9)
    draw_rounded_box(ax, 4.5, 3, 2.2, 0.8, 'OpenTelemetry\nCollector', '#FFF9C4', fontsize=9)
    
    # Acquisition Tier
    draw_rounded_box(ax, 3, 1, 5, 0.9, 'ESP32 + BioAmp EXG Pill → BLE GATT → Mobile\nBluetooth HFP Bridge → Sarvam AI (Voice)', '#FFCCBC', fontsize=8)
    
    # Arrows
    draw_arrow(ax, 1.5, 6.8, 2.5, 5.45, '')
    draw_arrow(ax, 4.5, 6.8, 3.5, 5.45, '')
    draw_arrow(ax, 2.5, 4.55, 1.5, 3.4, '')
    draw_arrow(ax, 3.5, 4.55, 4.5, 3.4, '')
    draw_arrow(ax, 3, 0.55, 3, 0.9, '')
    
    plt.tight_layout()
    plt.savefig('assets/02_layered_architecture.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()
    print("✓ 2/4 Layered Architecture")


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 3: CNN-LSTM Model Architecture
# ══════════════════════════════════════════════════════════════════════════════

def plot_cnn_lstm_architecture():
    fig, ax = plt.subplots(figsize=(8, 12))
    ax.set_xlim(-3, 3)
    ax.set_ylim(-1, 13)
    ax.axis('off')
    
    # Title
    ax.text(0, 12.5, 'CNN-LSTM Multi-Output Model Architecture', 
            fontsize=13, fontweight='bold', ha='center')
    
    # Layers (bottom to top)
    layers = [
        (0, 0.5, 'Input: (batch, 4, 7500)\nRaw EEG', '#E8EAF6', 4.5),
        (0, 2.2, 'Conv1D Block 1\n4 → 32 ch, kernel=7\nBatchNorm + ReLU\nMaxPool(2) + Dropout(0.2)', '#E3F2FD', 4.5),
        (0, 4, 'Conv1D Block 2\n32 → 64 ch, kernel=5\nBatchNorm + ReLU\nMaxPool(2) + Dropout(0.2)', '#E3F2FD', 4.5),
        (0, 5.8, 'Conv1D Block 3\n64 → 128 ch, kernel=3\nBatchNorm + ReLU\nMaxPool(2) + Dropout(0.2)', '#E3F2FD', 4.5),
        (0, 7.6, 'Bi-LSTM (×2)\n128 → 64 hidden, 2 layers\nDropout(0.3)', '#F3E5F5', 4.5),
        (0, 9.4, 'Attention Weighted Sum\nLinear(128→64) → Tanh → Linear(64→1)\nContext: (batch, 128)', '#FCE4EC', 4.5),
    ]
    
    for x, y, text, color, width in layers:
        draw_rounded_box(ax, x, y, width, 1.2, text, color, fontsize=8)
    
    # Output heads (split)
    draw_rounded_box(ax, -1.5, 11, 2.2, 0.9, 'Schizo Head\n128→32→1\nSigmoid', '#FFF3E0', fontsize=8)
    draw_rounded_box(ax, 1.5, 11, 2.2, 0.9, "Alzheimer's Head\n128→32→1\nSigmoid", '#FFF3E0', fontsize=8)
    
    # Risk outputs
    ax.text(-1.5, 12, 'Risk: 0–1', ha='center', va='center', fontsize=10, 
            fontweight='bold', color='#F57C00',
            bbox=dict(boxstyle='round,pad=0.3', facecolor='#FFECB3', edgecolor='#F57C00'))
    ax.text(1.5, 12, 'Risk: 0–1', ha='center', va='center', fontsize=10, 
            fontweight='bold', color='#F57C00',
            bbox=dict(boxstyle='round,pad=0.3', facecolor='#FFECB3', edgecolor='#F57C00'))
    
    # Arrows (main flow)
    for y in [1.1, 2.8, 4.6, 6.4, 8.2]:
        ax.annotate('', xy=(0, y + 0.6), xytext=(0, y),
                   arrowprops=dict(arrowstyle='->', color='#616161', lw=2))
    
    # Arrows to heads
    ax.annotate('', xy=(-1.5, 10.55), xytext=(-0.3, 10),
               arrowprops=dict(arrowstyle='->', color='#616161', lw=2))
    ax.annotate('', xy=(1.5, 10.55), xytext=(0.3, 10),
               arrowprops=dict(arrowstyle='->', color='#616161', lw=2))
    
    # Arrows to risk
    ax.annotate('', xy=(-1.5, 11.5), xytext=(-1.5, 11.45),
               arrowprops=dict(arrowstyle='->', color='#616161', lw=2))
    ax.annotate('', xy=(1.5, 11.5), xytext=(1.5, 11.45),
               arrowprops=dict(arrowstyle='->', color='#616161', lw=2))
    
    plt.tight_layout()
    plt.savefig('assets/03_cnn_lstm_architecture.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()
    print("✓ 3/4 CNN-LSTM Architecture")


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 4: Mobile App Navigation Flow
# ══════════════════════════════════════════════════════════════════════════════

def plot_navigation_flow():
    fig, ax = plt.subplots(figsize=(10, 8))
    ax.set_xlim(-1, 9)
    ax.set_ylim(-1, 9)
    ax.axis('off')
    
    # Title
    ax.text(4, 8.5, 'Mobile App Navigation Flow', fontsize=14, fontweight='bold', ha='center')
    
    # Onboarding Flow
    draw_rounded_box(ax, 4, 7, 5, 1.2, 'Onboarding Flow\nMeet NeuroShield → How It Works →\nWho Are You? → You\'re All Set', '#E8EAF6', fontsize=9)
    
    # Login Options
    draw_rounded_box(ax, 2, 4.5, 2.2, 1, 'Caregiver\nLogin (OTP)', '#C8E6C9', fontsize=10)
    draw_rounded_box(ax, 6, 4.5, 2.2, 1, 'Patient\nLogin (OTP)', '#C8E6C9', fontsize=10)
    
    # Dashboards
    draw_rounded_box(ax, 2, 2, 2.2, 1.2, 'Dashboard\n• Patients\n• Alerts\n• Calls', '#BBDEFB', fontsize=9)
    draw_rounded_box(ax, 6, 2, 2.2, 1.2, 'My Results\n• Risk Score\n• History\n• Device', '#BBDEFB', fontsize=9)
    
    # Arrows
    draw_arrow(ax, 3, 6.4, 2, 5.05, '')
    draw_arrow(ax, 5, 6.4, 6, 5.05, '')
    draw_arrow(ax, 2, 3.95, 2, 2.6, '')
    draw_arrow(ax, 6, 3.95, 6, 2.6, '')
    
    # Labels
    ax.text(2, 0.5, 'Caregiver Portal', fontsize=11, fontweight='bold', ha='center', color='#1976D2')
    ax.text(6, 0.5, 'Patient Portal', fontsize=11, fontweight='bold', ha='center', color='#1976D2')
    
    plt.tight_layout()
    plt.savefig('assets/04_navigation_flow.png', dpi=300, bbox_inches='tight', facecolor='white')
    plt.close()
    print("✓ 4/4 Navigation Flow")


# ══════════════════════════════════════════════════════════════════════════════
# MAIN
# ══════════════════════════════════════════════════════════════════════════════

if __name__ == '__main__':
    print("Generating diagrams...")
    print("=" * 50)
    
    plot_system_architecture()
    plot_layered_architecture()
    plot_cnn_lstm_architecture()
    plot_navigation_flow()
    
    print("=" * 50)
    print(f"✅ All diagrams saved to assets/")
