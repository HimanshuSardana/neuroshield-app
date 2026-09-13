"use client";

const stats = [
  { value: "256", unit: "Hz", label: "Sampling Rate" },
  { value: "94.2", unit: "%", label: "Detection Accuracy" },
  { value: "<3", unit: "min", label: "Analysis Time" },
  { value: "2", unit: "conditions", label: "Simultaneous Screening" },
];

export default function Stats() {
  return (
    <section className="py-24 lg:py-32 bg-midnight text-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12">
          {stats.map((stat, index) => (
            <div key={stat.label} className="text-center">
              <div className="flex items-baseline justify-center gap-1 mb-2">
                <span className="text-5xl lg:text-6xl font-bold gradient-text">
                  {stat.value}
                </span>
                <span className="text-lg text-ocean-light">{stat.unit}</span>
              </div>
              <p className="text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-ocean/10 to-transparent rounded-full blur-3xl" />
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-mint/10 to-transparent rounded-full blur-3xl" />
      </div>
    </section>
  );
}
