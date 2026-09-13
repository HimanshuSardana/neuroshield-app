"use client";

const steps = [
  {
    number: "01",
    title: "Connect the EEG Device",
    description:
      "Pair the ESP32 + BioAmp EXG Pill with your smartphone via Bluetooth Low Energy. Dry electrodes mean no gel preparation — just place and go.",
    visual: (
      <div className="relative w-full aspect-square max-w-xs mx-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-ocean/20 to-mint/20 rounded-3xl" />
        <div className="absolute inset-4 bg-white rounded-2xl shadow-xl flex flex-col items-center justify-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-ocean to-ocean-dark flex items-center justify-center">
            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3" />
            </svg>
          </div>
          <div className="text-center">
            <p className="font-semibold text-midnight">BLE Connected</p>
            <p className="text-sm text-warm-gray">ESP32 + BioAmp</p>
          </div>
          <div className="flex gap-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="w-2 h-2 rounded-full bg-mint animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />
            ))}
          </div>
        </div>
      </div>
    ),
  },
  {
    number: "02",
    title: "Record EEG Signals",
    description:
      "Capture single-channel EEG at 256 Hz with clinical-grade accuracy. The system extracts band powers, ratios, and spectral features in real-time.",
    visual: (
      <div className="relative w-full aspect-square max-w-xs mx-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-mint/20 to-emerald-200/20 rounded-3xl" />
        <div className="absolute inset-4 bg-white rounded-2xl shadow-xl p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-red-400 animate-pulse" />
            <span className="text-sm font-medium text-midnight">Recording...</span>
          </div>
          <div className="flex-1 flex items-center">
            <svg className="w-full h-24" viewBox="0 0 200 80">
              <path
                d="M0,40 Q25,40 30,20 T60,40 Q75,40 80,60 T110,40 Q125,40 130,30 T160,40 Q175,40 180,50 T200,40"
                fill="none"
                stroke="url(#eeg-gradient)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="eeg-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0ea5e9" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div className="flex justify-between text-xs text-warm-gray">
            <span>0s</span>
            <span>1s</span>
            <span>2s</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    number: "03",
    title: "AI Risk Assessment",
    description:
      "Our multi-output neural network analyzes EEG patterns and provides continuous risk scores (0-1) for Schizophrenia and Alzheimer's Disease.",
    visual: (
      <div className="relative w-full aspect-square max-w-xs mx-auto">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-200/20 to-coral/20 rounded-3xl" />
        <div className="absolute inset-4 bg-white rounded-2xl shadow-xl p-6 flex flex-col justify-center gap-6">
          <div className="text-center">
            <p className="text-sm text-warm-gray mb-2">Analysis Complete</p>
            <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-mint to-ocean flex items-center justify-center">
              <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-midnight">Schizophrenia</span>
              <span className="text-sm font-semibold text-mint">0.12</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-midnight">Alzheimer&apos;s</span>
              <span className="text-sm font-semibold text-mint">0.08</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 lg:py-32 bg-sand mesh-gradient">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        {/* Section header */}
        <div className="text-center max-w-3xl mx-auto mb-16 lg:mb-20">
          <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-midnight mb-6">
            How it works
          </h2>
          <p className="text-lg text-warm-gray">
            Three simple steps from EEG recording to clinical-grade risk
            assessment.
          </p>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">
          {steps.map((step, index) => (
            <div key={step.number} className="relative">
              {/* Connector line */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-16 left-[calc(50%+60px)] w-[calc(100%-120px)] h-[2px]">
                  <div className="w-full h-full bg-gradient-to-r from-ocean/30 to-mint/30" />
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-mint/50" />
                </div>
              )}

              <div className="text-center">
                {/* Step number */}
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-midnight text-white font-bold text-sm mb-6">
                  {step.number}
                </div>

                {/* Visual */}
                <div className="mb-8">{step.visual}</div>

                {/* Content */}
                <h3 className="text-xl font-semibold text-midnight mb-3">
                  {step.title}
                </h3>
                <p className="text-warm-gray leading-relaxed max-w-sm mx-auto">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
