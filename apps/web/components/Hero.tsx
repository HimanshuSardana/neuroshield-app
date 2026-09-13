"use client";

export default function Hero() {
  return (
    <section className="relative pt-32 pb-20 lg:pt-40 lg:pb-32 overflow-hidden mesh-gradient">
      {/* Background decoration */}
      <div className="absolute inset-0 grid-pattern opacity-50" />
      
      {/* Floating orbs */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-ocean/10 rounded-full blur-3xl animate-float" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-mint/10 rounded-full blur-3xl animate-float-delayed" />

      <div className="relative max-w-7xl mx-auto px-6 lg:px-8">
        <div className="text-center max-w-4xl mx-auto">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 border border-slate-200 mb-8 animate-fade-in">
            <span className="w-2 h-2 rounded-full bg-mint animate-pulse" />
            <span className="text-sm text-warm-gray">
              Early Detection. Better Outcomes.
            </span>
          </div>

          {/* Headline */}
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.1] mb-6 animate-slide-up">
            AI-Powered{" "}
            <span className="gradient-text">Neurological</span>{" "}
            Screening
          </h1>

          {/* Subheadline */}
          <p className="text-lg md:text-xl text-warm-gray max-w-2xl mx-auto mb-10 animate-slide-up" style={{ animationDelay: "0.1s" }}>
            Real-time EEG analysis for early detection of Schizophrenia and
            Alzheimer&apos;s Disease. Portable, affordable, and clinically validated.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up" style={{ animationDelay: "0.2s" }}>
            <a
              href="#request-access"
              className="inline-flex items-center justify-center px-8 py-4 text-base font-medium text-white bg-midnight rounded-full hover:bg-obsidian transition-all hover:shadow-lg hover:shadow-midnight/20"
            >
              Request Access
              <svg
                className="w-4 h-4 ml-2"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14 5l7 7m0 0l-7 7m7-7H3"
                />
              </svg>
            </a>
            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center px-8 py-4 text-base font-medium text-midnight bg-white border border-slate-200 rounded-full hover:border-slate-300 transition-all"
            >
              See How It Works
            </a>
          </div>
        </div>

        {/* Product Showcase */}
        <div className="mt-20 lg:mt-28 relative max-w-5xl mx-auto animate-slide-up" style={{ animationDelay: "0.3s" }}>
          {/* Main device frame */}
          <div className="relative rounded-2xl lg:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden glow-ocean">
            {/* Browser bar */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
              </div>
              <div className="flex-1 mx-4">
                <div className="flex items-center gap-2 px-4 py-1.5 bg-slate-50 rounded-lg">
                  <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span className="text-sm text-slate-500">app.neuroshield.io/dashboard</span>
                </div>
              </div>
            </div>

            {/* Dashboard content */}
            <div className="p-6 lg:p-8 bg-gradient-to-br from-slate-50 to-white">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left panel - Patient info */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-midnight">Patient Dashboard</h3>
                      <p className="text-sm text-warm-gray">Real-time EEG Analysis</p>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-mint/10 rounded-full">
                      <span className="w-2 h-2 rounded-full bg-mint" />
                      <span className="text-sm font-medium text-mint">Recording</span>
                    </div>
                  </div>

                  {/* EEG Waveform */}
                  <div className="p-4 bg-white rounded-xl border border-slate-100">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-xs font-medium text-warm-gray">EEG Signal - Channel 1</span>
                      <span className="text-xs text-slate-400">256 Hz</span>
                    </div>
                    <div className="h-24 flex items-center justify-center gap-1">
                      {[...Array(40)].map((_, i) => (
                        <div
                          key={i}
                          className="w-1 bg-gradient-to-t from-ocean to-mint rounded-full"
                          style={{
                            height: `${Math.random() * 40 + 10}px`,
                            animationDelay: `${i * 0.05}s`,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Risk scores */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-white rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-ocean/10 flex items-center justify-center">
                          <svg className="w-4 h-4 text-ocean" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                          </svg>
                        </div>
                        <span className="text-sm font-medium text-midnight">Schizophrenia</span>
                      </div>
                      <div className="flex items-end gap-2">
                        <span className="text-3xl font-bold text-midnight">0.12</span>
                        <span className="text-sm text-mint mb-1">Low Risk</span>
                      </div>
                      <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full w-[12%] bg-gradient-to-r from-mint to-ocean rounded-full" />
                      </div>
                    </div>

                    <div className="p-4 bg-white rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-coral/10 flex items-center justify-center">
                          <svg className="w-4 h-4 text-coral" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                          </svg>
                        </div>
                        <span className="text-sm font-medium text-midnight">Alzheimer&apos;s</span>
                      </div>
                      <div className="flex items-end gap-2">
                        <span className="text-3xl font-bold text-midnight">0.08</span>
                        <span className="text-sm text-mint mb-1">Low Risk</span>
                      </div>
                      <div className="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full w-[8%] bg-gradient-to-r from-mint to-ocean rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right panel - Device status */}
                <div className="space-y-4">
                  <div className="p-4 bg-white rounded-xl border border-slate-100">
                    <h4 className="text-sm font-medium text-midnight mb-3">Connected Device</h4>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-ocean to-ocean-dark flex items-center justify-center">
                        <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-midnight">ESP32 + BioAmp</p>
                        <p className="text-xs text-mint">Connected</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-xl border border-slate-100">
                    <h4 className="text-sm font-medium text-midnight mb-3">Signal Quality</h4>
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <div className="flex gap-1">
                          {[...Array(5)].map((_, i) => (
                            <div
                              key={i}
                              className={`h-8 rounded ${
                                i < 4 ? "bg-gradient-to-t from-ocean to-mint" : "bg-slate-100"
                              }`}
                              style={{ width: `${20 - i * 2}%`, height: `${16 + i * 4}px` }}
                            />
                          ))}
                        </div>
                      </div>
                      <span className="text-2xl font-bold text-midnight">82%</span>
                    </div>
                  </div>

                  <div className="p-4 bg-gradient-to-br from-midnight to-obsidian rounded-xl text-white">
                    <h4 className="text-sm font-medium mb-2">Recording Time</h4>
                    <p className="text-3xl font-bold">04:32</p>
                    <p className="text-xs text-slate-400 mt-1">256 Hz • Single Channel</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Floating elements */}
          <div className="absolute -top-6 -right-6 lg:-top-8 lg:-right-8 w-24 h-24 lg:w-32 lg:h-32 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 animate-float hidden md:block">
            <div className="w-full h-full rounded-xl bg-gradient-to-br from-ocean/10 to-mint/10 flex flex-col items-center justify-center gap-1">
              <svg className="w-6 h-6 text-ocean" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span className="text-xs font-medium text-midnight">256 Hz</span>
            </div>
          </div>

          <div className="absolute -bottom-4 -left-4 lg:-bottom-6 lg:-left-6 w-20 h-20 lg:w-24 lg:h-24 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 animate-float-delayed hidden md:block">
            <div className="w-full h-full rounded-xl bg-gradient-to-br from-mint/10 to-ocean/10 flex flex-col items-center justify-center gap-1">
              <div className="eeg-wave">
                <span /><span /><span /><span /><span /><span /><span /><span />
              </div>
              <span className="text-[10px] font-medium text-midnight">EEG</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
