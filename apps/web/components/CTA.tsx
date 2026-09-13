"use client";

export default function CTA() {
  return (
    <section id="request-access" className="py-24 lg:py-32 bg-white relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 mesh-gradient" />
      <div className="absolute inset-0 grid-pattern opacity-30" />
      
      <div className="relative max-w-4xl mx-auto px-6 lg:px-8 text-center">
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight text-midnight mb-6">
          Ready to transform{" "}
          <span className="gradient-text">neurological screening</span>?
        </h2>
        <p className="text-lg md:text-xl text-warm-gray max-w-2xl mx-auto mb-10">
          Join the waitlist for early access to NeuroShield. Be among the first
          to deploy AI-powered EEG analysis in your clinical practice or
          research.
        </p>

        {/* Email form */}
        <form className="max-w-md mx-auto flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            placeholder="Enter your email"
            className="flex-1 px-5 py-3.5 text-base border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-ocean/20 focus:border-ocean transition-all"
          />
          <button
            type="submit"
            className="px-8 py-3.5 text-base font-medium text-white bg-midnight rounded-full hover:bg-obsidian transition-all hover:shadow-lg hover:shadow-midnight/20"
          >
            Request Access
          </button>
        </form>

        <p className="mt-4 text-sm text-warm-gray">
          No spam. Unsubscribe anytime. We&apos;ll only email you about NeuroShield.
        </p>

        {/* Trust badges */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-warm-gray">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-mint" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
            </svg>
            <span>Free for research</span>
          </div>
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-mint" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
            </svg>
            <span>No credit card required</span>
          </div>
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-mint" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
            </svg>
            <span>HIPAA compliant</span>
          </div>
        </div>
      </div>
    </section>
  );
}
