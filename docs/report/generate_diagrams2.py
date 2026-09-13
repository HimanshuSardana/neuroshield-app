import os
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, BoxStyle
import numpy as np

# Create output directory for exported diagram assets
os.makedirs('assets', exist_ok=True)

# ══════════════════════════════════════════════════════════════════════════════
# DESIGN SYSTEM & COLOR PALETTE (Modern Tech Theme)
# ══════════════════════════════════════════════════════════════════════════════

# Modern high-contrast color palette with soft background tints and crisp accents
COLORS = {
    # System theme neutrals
    'bg': '#FFFFFF',
    'card_bg': '#FFFFFF',
    'shadow': '#000000',
    'text_primary': '#0F172A',
    'text_secondary': '#475569',
    'text_muted': '#64748B',
    'border_light': '#CBD5E1',
    'border_dark': '#475569',
    
    # Tier & Component Tints (Fills)
    'blue_fill': '#EFF6FF',
    'blue_border': '#3B82F6',
    'blue_header': '#1E40AF',
    
    'emerald_fill': '#ECFDF5',
    'emerald_border': '#10B981',
    'emerald_header': '#065F46',
    
    'purple_fill': '#F5F3FF',
    'purple_border': '#8B5CF6',
    'purple_header': '#5B21B6',
    
    'amber_fill': '#FFFBEB',
    'amber_border': '#F59E0B',
    'amber_header': '#92400E',

    'rose_fill': '#FFF1F2',
    'rose_border': '#F43F5E',
    'rose_header': '#9F1239',

    'indigo_fill': '#EEF2FF',
    'indigo_border': '#6366F1',
    'indigo_header': '#3730A3',

    'slate_fill': '#F8FAFC',
    'slate_border': '#94A3B8',
    'slate_header': '#334155',

    # Connector & Arrow accents
    'arrow_dark': '#334155',
    'arrow_accent': '#2563EB',
    'badge_bg': '#FFFFFF',
}

# ══════════════════════════════════════════════════════════════════════════════
# HELPER FUNCTIONS FOR RENDERING HIGH-QUALITY GRAPHICS
# ══════════════════════════════════════════════════════════════════════════════

def add_drop_shadow(ax, x, y, width, height, pad=0.15, offset_x=0.06, offset_y=-0.06):
    """Draws a soft drop shadow beneath a rectangle card."""
    shadow = FancyBboxPatch(
        (x - width / 2 + offset_x, y - height / 2 + offset_y),
        width, height,
        boxstyle=f"round,pad={pad},rounding_size=0.15",
        facecolor='#000000',
        edgecolor='none',
        alpha=0.07,
        zorder=1
    )
    ax.add_patch(shadow)

def draw_card(ax, x, y, width, height, main_text, sub_text="", fill_color='#FFFFFF', 
              border_color='#CBD5E1', text_color='#0F172A', title_color=None,
              fontsize=9.5, sub_fontsize=8, badge_text="", badge_bg='#E2E8F0', badge_color='#334155'):
    """
    Renders a modern UI card component with:
    - Subtle drop shadow depth
    - Rounded corners
    - Bold primary text and optional secondary description
    - Optional inline badge pill
    """
    # 1. Drop shadow
    add_drop_shadow(ax, x, y, width, height, pad=0.1)
    
    # 2. Main card background
    box = FancyBboxPatch(
        (x - width / 2, y - height / 2),
        width, height,
        boxstyle="round,pad=0.1,rounding_size=0.15",
        facecolor=fill_color,
        edgecolor=border_color,
        linewidth=1.6,
        zorder=2
    )
    ax.add_patch(box)

    # 3. Card text rendering
    if sub_text:
        # Title text (top center of card)
        ax.text(x, y + height * 0.18, main_text, ha='center', va='center',
                fontsize=fontsize, fontweight='bold', color=title_color or text_color,
                zorder=4, wrap=True)
        # Subtitle text (lower center of card)
        ax.text(x, y - height * 0.20, sub_text, ha='center', va='center',
                fontsize=sub_fontsize, fontweight='normal', color=COLORS['text_secondary'],
                zorder=4, wrap=True)
    else:
        # Single line / centered multiline text
        ax.text(x, y, main_text, ha='center', va='center',
                fontsize=fontsize, fontweight='bold', color=title_color or text_color,
                zorder=4, wrap=True)

    # 4. Optional pill badge on top corner
    if badge_text:
        badge_w = len(badge_text) * 0.11 + 0.3
        badge_h = 0.35
        bx = x + width/2 - badge_w/2 - 0.05
        by = y + height/2 + 0.05
        
        badge_box = FancyBboxPatch(
            (bx - badge_w/2, by - badge_h/2), badge_w, badge_h,
            boxstyle="round,pad=0.05,rounding_size=0.1",
            facecolor=badge_bg, edgecolor=border_color, linewidth=1, zorder=5
        )
        ax.add_patch(badge_box)
        ax.text(bx, by, badge_text, ha='center', va='center',
                fontsize=7.5, fontweight='bold', color=badge_color, zorder=6)

def draw_arrow(ax, x1, y1, x2, y2, text="", color=COLORS['arrow_dark'], style="->", rad=0.0, lw=1.8):
    """Draws a sleek connecting arrow with optional inline capsule badge."""
    connectionstyle = f"arc3,rad={rad}" if rad != 0 else "arc3,rad=0"
    
    arrow = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle=style,
        connectionstyle=connectionstyle,
        color=color,
        linewidth=lw,
        mutation_scale=14,
        zorder=3
    )
    ax.add_patch(arrow)
    
    if text:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        # Pill background for arrow label
        badge_w = len(text) * 0.1 + 0.4
        badge_h = 0.38
        
        badge = FancyBboxPatch(
            (mx - badge_w/2, my - badge_h/2), badge_w, badge_h,
            boxstyle="round,pad=0.05,rounding_size=0.1",
            facecolor=COLORS['badge_bg'], edgecolor=COLORS['border_light'],
            linewidth=1.0, zorder=4
        )
        ax.add_patch(badge)
        ax.text(mx, my, text, fontsize=7.5, color=COLORS['text_primary'],
                ha='center', va='center', fontweight='semibold', zorder=5)

def draw_tier_container(ax, x, y, width, height, title, fill_color, border_color, title_color):
    """Draws a grouped background container for architecture tiers."""
    container = FancyBboxPatch(
        (x, y), width, height,
        boxstyle="round,pad=0.15,rounding_size=0.2",
        facecolor=fill_color,
        edgecolor=border_color,
        linewidth=1.4,
        linestyle='--',
        alpha=0.65,
        zorder=1
    )
    ax.add_patch(container)
    
    # Tier side banner tag
    tag_box = FancyBboxPatch(
        (x + 0.2, y + height - 0.55), 2.2, 0.42,
        boxstyle="round,pad=0.05,rounding_size=0.08",
        facecolor=border_color,
        edgecolor='none',
        zorder=2
    )
    ax.add_patch(tag_box)
    ax.text(x + 1.3, y + height - 0.34, title, fontsize=8.5, fontweight='bold',
            color='#FFFFFF', ha='center', va='center', zorder=3)


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 1: System Architecture Overview
# ══════════════════════════════════════════════════════════════════════════════

def plot_system_architecture():
    fig, ax = plt.subplots(figsize=(13, 6.5), dpi=300)
    ax.set_xlim(-0.5, 11.5)
    ax.set_ylim(-0.5, 5.0)
    ax.axis('off')

    # Color definitions for main tiers
    hw_color = (COLORS['blue_fill'], COLORS['blue_border'], COLORS['blue_header'])
    app_color = (COLORS['indigo_fill'], COLORS['indigo_border'], COLORS['indigo_header'])
    api_color = (COLORS['emerald_fill'], COLORS['emerald_border'], COLORS['emerald_header'])

    # Tier 1: Core System Flow (Main Horizontal Pipeline)
    draw_card(ax, 1.8, 3.4, 2.8, 1.5,
              main_text="ESP32 + BioAmp EXG",
              sub_text="EEG Hardware Acquisition\nAnalog Signal Amplification",
              fill_color=hw_color[0], border_color=hw_color[1], title_color=hw_color[2],
              badge_text="HARDWARE")

    draw_card(ax, 5.5, 3.4, 2.8, 1.5,
              main_text="Mobile Application",
              sub_text="React Native Frontend\nReal-time Signal Visualization",
              fill_color=app_color[0], border_color=app_color[1], title_color=app_color[2],
              badge_text="CLIENT")

    draw_card(ax, 9.2, 3.4, 2.8, 1.5,
              main_text="Backend Services",
              sub_text="Bun / Hono Framework\nHigh-Performance REST API",
              fill_color=api_color[0], border_color=api_color[1], title_color=api_color[2],
              badge_text="SERVER")

    # Tier 2: Specialized Subcomponents (Connected Bottom Nodes)
    draw_card(ax, 1.8, 1.0, 2.6, 1.2,
              main_text="Sarvam AI Bridge",
              sub_text="Bluetooth HFP Telephony\nVoice Stream Processing",
              fill_color=COLORS['rose_fill'], border_color=COLORS['rose_border'],
              title_color=COLORS['rose_header'], fontsize=8.5, sub_fontsize=7.5)

    draw_card(ax, 5.5, 1.0, 2.6, 1.2,
              main_text="PyTorch ML Model",
              sub_text="CNN-LSTM Multi-Output\nNeurological Risk Inference",
              fill_color=COLORS['purple_fill'], border_color=COLORS['purple_border'],
              title_color=COLORS['purple_header'], fontsize=8.5, sub_fontsize=7.5)

    draw_card(ax, 9.2, 1.0, 2.6, 1.2,
              main_text="Database Tier",
              sub_text="Drizzle ORM + PostgreSQL\nSecure User & Metrics Storage",
              fill_color=COLORS['amber_fill'], border_color=COLORS['amber_border'],
              title_color=COLORS['amber_header'], fontsize=8.5, sub_fontsize=7.5)

    # Connecting Flow Arrows with Pill Labels
    draw_arrow(ax, 3.2, 3.4, 4.1, 3.4, text="BLE Stream")
    draw_arrow(ax, 6.9, 3.4, 7.8, 3.4, text="REST / HTTPS")

    # Vertical Subsystem Connections
    draw_arrow(ax, 1.8, 2.65, 1.8, 1.6, text="HFP Audio", color=COLORS['rose_border'])
    draw_arrow(ax, 5.5, 2.65, 5.5, 1.6, text="Inference", color=COLORS['purple_border'])
    draw_arrow(ax, 9.2, 2.65, 9.2, 1.6, text="Persist Data", color=COLORS['amber_border'])

    plt.tight_layout()
    plt.savefig('assets/01_system_architecture.png', dpi=300, bbox_inches='tight', facecolor=COLORS['bg'])
    plt.close()
    print("✓ 1/4 System Architecture Diagram generated cleanly")


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 2: Layered System Architecture
# ══════════════════════════════════════════════════════════════════════════════

def plot_layered_architecture():
    fig, ax = plt.subplots(figsize=(11, 10), dpi=300)
    ax.set_xlim(-0.5, 9.5)
    ax.set_ylim(-0.5, 9.5)
    ax.axis('off')

    # 1. Presentation Tier (Top)
    draw_tier_container(ax, 0.2, 7.0, 9.0, 2.0, "PRESENTATION TIER",
                        COLORS['blue_fill'], COLORS['blue_border'], COLORS['blue_header'])
    draw_card(ax, 2.7, 7.8, 3.4, 1.1, "React Native Mobile App", "Cross-Platform iOS & Android UI",
              fill_color='#FFFFFF', border_color=COLORS['blue_border'], title_color=COLORS['blue_header'])
    draw_card(ax, 6.7, 7.8, 3.4, 1.1, "Next.js Web Dashboard", "Clinical Monitoring & Analytics Portal",
              fill_color='#FFFFFF', border_color=COLORS['blue_border'], title_color=COLORS['blue_header'])

    # 2. API Tier
    draw_tier_container(ax, 0.2, 4.7, 9.0, 1.9, "API & LOGIC TIER",
                        COLORS['emerald_fill'], COLORS['emerald_border'], COLORS['emerald_header'])
    draw_card(ax, 4.7, 5.5, 7.4, 1.1, "Bun / Hono High-Performance REST API",
              "Port 3001  •  /auth (OTP, JWT)  •  /voice  •  /calls  •  OpenAPI 3.1 Specs",
              fill_color='#FFFFFF', border_color=COLORS['emerald_border'], title_color=COLORS['emerald_header'])

    # 3. Data Tier
    draw_tier_container(ax, 0.2, 2.4, 9.0, 1.9, "DATA TIER",
                        COLORS['amber_fill'], COLORS['amber_border'], COLORS['amber_header'])
    draw_card(ax, 2.7, 3.2, 3.4, 1.1, "Drizzle ORM & PostgreSQL", "Type-safe Relational Database",
              fill_color='#FFFFFF', border_color=COLORS['amber_border'], title_color=COLORS['amber_header'])
    draw_card(ax, 6.7, 3.2, 3.4, 1.1, "OpenTelemetry Collector", "Observability & Metric Pipeline",
              fill_color='#FFFFFF', border_color=COLORS['amber_border'], title_color=COLORS['amber_header'])

    # 4. Acquisition Tier (Bottom)
    draw_tier_container(ax, 0.2, 0.1, 9.0, 1.9, "ACQUISITION TIER",
                        COLORS['rose_fill'], COLORS['rose_border'], COLORS['rose_header'])
    draw_card(ax, 4.7, 0.9, 7.4, 1.1, "Hardware Signal Acquisition & Telephony",
              "ESP32 + BioAmp EXG Pill  → BLE GATT  |  Bluetooth HFP Bridge  →  Sarvam AI Voice",
              fill_color='#FFFFFF', border_color=COLORS['rose_border'], title_color=COLORS['rose_header'])

    # Inter-layer Connection Arrows
    draw_arrow(ax, 2.7, 7.25, 3.5, 6.05, text="REST")
    draw_arrow(ax, 6.7, 7.25, 5.9, 6.05, text="HTTPS")
    
    draw_arrow(ax, 3.5, 4.95, 2.7, 3.75, text="Query / Write")
    draw_arrow(ax, 5.9, 4.95, 6.7, 3.75, text="Telemetry")

    draw_arrow(ax, 4.7, 1.45, 4.7, 2.4, text="Ingest Raw Stream", color=COLORS['rose_header'])

    plt.tight_layout()
    plt.savefig('assets/02_layered_architecture.png', dpi=300, bbox_inches='tight', facecolor=COLORS['bg'])
    plt.close()
    print("✓ 2/4 Layered Architecture Diagram generated cleanly")


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 3: CNN-LSTM Model Architecture
# ══════════════════════════════════════════════════════════════════════════════

def plot_cnn_lstm_architecture():
    fig, ax = plt.subplots(figsize=(9, 13.5), dpi=300)
    ax.set_xlim(-4, 4)
    ax.set_ylim(-0.5, 12.8)
    ax.axis('off')

    # Sequential Neural Network Stack Layers (Bottom to Top)
    layers_def = [
        (0.4, "Raw EEG Input Signal", "Shape: (Batch, 4 Channels, 7500 Time Steps)", 
         COLORS['slate_fill'], COLORS['slate_border'], COLORS['slate_header'], "INPUT"),
        
        (2.0, "Conv1D Block 1", "4 → 32 Channels  |  Kernel: 7  |  BatchNorm + ReLU\nMaxPool(2)  |  Dropout (0.2)", 
         COLORS['blue_fill'], COLORS['blue_border'], COLORS['blue_header'], "FEATURE EXTRACTOR"),
        
        (3.8, "Conv1D Block 2", "32 → 64 Channels  |  Kernel: 5  |  BatchNorm + ReLU\nMaxPool(2)  |  Dropout (0.2)", 
         COLORS['blue_fill'], COLORS['blue_border'], COLORS['blue_header'], "FEATURE EXTRACTOR"),
        
        (5.6, "Conv1D Block 3", "64 → 128 Channels  |  Kernel: 3  |  BatchNorm + ReLU\nMaxPool(2)  |  Dropout (0.2)", 
         COLORS['blue_fill'], COLORS['blue_border'], COLORS['blue_header'], "FEATURE EXTRACTOR"),
        
        (7.4, "Bi-Directional LSTM", "128 → 64 Hidden Units  |  2 Stacked Layers\nDropout (0.3)  |  Temporal Sequence Modeling", 
         COLORS['purple_fill'], COLORS['purple_border'], COLORS['purple_header'], "RECURRENT LAYER"),
        
        (9.2, "Attention Pooling Module", "Linear(128 → 64) → Tanh → Linear(64 → 1)\nContext Vector: (Batch, 128)", 
         COLORS['rose_fill'], COLORS['rose_border'], COLORS['rose_header'], "ATTENTION MECHANISM")
    ]

    # Render Main Stack Nodes
    for y, title, desc, fill, border, header_color, tag in layers_def:
        draw_card(ax, 0, y, 6.2, 1.25, title, desc,
                  fill_color=fill, border_color=border, title_color=header_color,
                  fontsize=9.5, sub_fontsize=8, badge_text=tag, badge_bg='#FFFFFF', badge_color=border)

    # Connecting Flow Arrows between main stack blocks
    for y_start, y_end in [(1.025, 1.375), (2.625, 3.175), (4.425, 4.975), (6.225, 6.775), (8.025, 8.575)]:
        draw_arrow(ax, 0, y_start, 0, y_end, lw=2.0)

    # Multi-Output Classification Heads (Top Branching)
    draw_card(ax, -2.1, 11.0, 3.0, 1.1, "Schizophrenia Head", "Linear(128 → 32 → 1)\nSigmoid Activation",
              fill_color=COLORS['amber_fill'], border_color=COLORS['amber_border'],
              title_color=COLORS['amber_header'], fontsize=8.5, sub_fontsize=7.5)

    draw_card(ax, 2.1, 11.0, 3.0, 1.1, "Alzheimer's Head", "Linear(128 → 32 → 1)\nSigmoid Activation",
              fill_color=COLORS['emerald_fill'], border_color=COLORS['emerald_border'],
              title_color=COLORS['emerald_header'], fontsize=8.5, sub_fontsize=7.5)

    # Branching arrows from Attention to Heads
    draw_arrow(ax, -0.8, 9.825, -2.1, 10.45, color=COLORS['amber_border'], lw=2.0)
    draw_arrow(ax, 0.8, 9.825, 2.1, 10.45, color=COLORS['emerald_border'], lw=2.0)

    # Final Risk Badges
    draw_card(ax, -2.1, 12.3, 2.4, 0.6, "Risk Score: 0.0 – 1.0",
              fill_color='#FFFFFF', border_color=COLORS['amber_border'], title_color=COLORS['amber_header'],
              fontsize=8.5)
    draw_card(ax, 2.1, 12.3, 2.4, 0.6, "Risk Score: 0.0 – 1.0",
              fill_color='#FFFFFF', border_color=COLORS['emerald_border'], title_color=COLORS['emerald_header'],
              fontsize=8.5)

    draw_arrow(ax, -2.1, 11.55, -2.1, 12.0, color=COLORS['amber_border'])
    draw_arrow(ax, 2.1, 11.55, 2.1, 12.0, color=COLORS['emerald_border'])

    plt.tight_layout()
    plt.savefig('assets/03_cnn_lstm_architecture.png', dpi=300, bbox_inches='tight', facecolor=COLORS['bg'])
    plt.close()
    print("✓ 3/4 CNN-LSTM Architecture Diagram generated cleanly")


# ══════════════════════════════════════════════════════════════════════════════
# DIAGRAM 4: Mobile App Navigation Flow
# ══════════════════════════════════════════════════════════════════════════════

def plot_navigation_flow():
    fig, ax = plt.subplots(figsize=(11, 8.5), dpi=300)
    ax.set_xlim(-0.5, 9.5)
    ax.set_ylim(-0.5, 8.5)
    ax.axis('off')

    # Step 1: Entry Onboarding Flow (Top)
    draw_card(ax, 4.5, 7.3, 7.5, 1.4,
              main_text="Onboarding & Welcome Carousel",
              sub_text="Meet NeuroShield  →  How It Works  →  Role Selection (Persona)  →  Setup Complete",
              fill_color=COLORS['indigo_fill'], border_color=COLORS['indigo_border'],
              title_color=COLORS['indigo_header'], badge_text="ENTRY POINT", badge_bg='#FFFFFF',
              badge_color=COLORS['indigo_border'])

    # Step 2: Authentication Decision Split
    draw_card(ax, 2.2, 4.8, 3.2, 1.2,
              main_text="Caregiver Login",
              sub_text="OTP Verification & JWT Auth",
              fill_color=COLORS['emerald_fill'], border_color=COLORS['emerald_border'],
              title_color=COLORS['emerald_header'])

    draw_card(ax, 6.8, 4.8, 3.2, 1.2,
              main_text="Patient Login",
              sub_text="OTP Verification & Quick Key",
              fill_color=COLORS['blue_fill'], border_color=COLORS['blue_border'],
              title_color=COLORS['blue_header'])

    # Step 3: Portal Dashboards (Bottom)
    draw_card(ax, 2.2, 2.0, 3.2, 1.8,
              main_text="Caregiver Portal",
              sub_text="• Monitored Patient List\n• Real-Time Risk Alerts\n• Tele-consult & Call Hub\n• Patient Profile Management",
              fill_color='#FFFFFF', border_color=COLORS['emerald_border'],
              title_color=COLORS['emerald_header'], fontsize=9, sub_fontsize=8)

    draw_card(ax, 6.8, 2.0, 3.2, 1.8,
              main_text="Patient Portal",
              sub_text="• Diagnostic Risk Score\n• Historical Session Logs\n• BLE Hardware Status\n• Simplified Emergency SOS",
              fill_color='#FFFFFF', border_color=COLORS['blue_border'],
              title_color=COLORS['blue_header'], fontsize=9, sub_fontsize=8)

    # Portal Labels at the Bottom
    draw_card(ax, 2.2, 0.3, 2.8, 0.5, "Caregiver Portal Active",
              fill_color=COLORS['emerald_fill'], border_color=COLORS['emerald_border'],
              title_color=COLORS['emerald_header'], fontsize=8)

    draw_card(ax, 6.8, 0.3, 2.8, 0.5, "Patient Portal Active",
              fill_color=COLORS['blue_fill'], border_color=COLORS['blue_border'],
              title_color=COLORS['blue_header'], fontsize=8)

    # Navigation Arrows
    draw_arrow(ax, 3.0, 6.6, 2.2, 5.4, text="Caregiver Route")
    draw_arrow(ax, 6.0, 6.6, 6.8, 5.4, text="Patient Route")

    draw_arrow(ax, 2.2, 4.2, 2.2, 2.9, text="Authenticate", color=COLORS['emerald_border'])
    draw_arrow(ax, 6.8, 4.2, 6.8, 2.9, text="Authenticate", color=COLORS['blue_border'])

    draw_arrow(ax, 2.2, 1.1, 2.2, 0.55, color=COLORS['emerald_border'])
    draw_arrow(ax, 6.8, 1.1, 6.8, 0.55, color=COLORS['blue_border'])

    plt.tight_layout()
    plt.savefig('assets/04_navigation_flow.png', dpi=300, bbox_inches='tight', facecolor=COLORS['bg'])
    plt.close()
    print("✓ 4/4 Navigation Flow Diagram generated cleanly")


# ══════════════════════════════════════════════════════════════════════════════
# MAIN ENTRY POINT
# ══════════════════════════════════════════════════════════════════════════════

if __name__ == '__main__':
    print("Generating refined NeuroShield diagrams (without titles)...")
    print("=" * 60)

    plot_system_architecture()
    plot_layered_architecture()
    plot_cnn_lstm_architecture()
    plot_navigation_flow()

    print("=" * 60)
    print("✅ All high-resolution diagrams generated and saved in assets/")
