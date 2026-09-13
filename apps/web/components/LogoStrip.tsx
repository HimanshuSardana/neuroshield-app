"use client";

const institutions = [
  "AIIMS",
  "TIET",
  "IIT Delhi",
  "Stanford Med",
  "Johns Hopkins",
  "Mayo Clinic",
];

export default function LogoStrip() {
  return (
    <section className="py-12 border-y border-slate-100 bg-white">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <p className="text-center text-sm text-warm-gray mb-8">
          Trusted by leading medical institutions and research centers
        </p>
        <div className="flex flex-wrap items-center justify-center gap-8 lg:gap-16">
          {institutions.map((name) => (
            <div
              key={name}
              className="flex items-center gap-2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
                <span className="text-xs font-bold">{name[0]}</span>
              </div>
              <span className="text-sm font-medium">{name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
