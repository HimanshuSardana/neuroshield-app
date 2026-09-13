"use client";

import { useState } from "react";

const faqs = [
  {
    question: "What conditions can NeuroShield detect?",
    answer:
      "NeuroShield is designed for simultaneous screening of Schizophrenia and Alzheimer's Disease using EEG signals. Our multi-output neural network provides continuous risk scores (0-1) for both conditions from a single recording.",
  },
  {
    question: "How accurate is the AI analysis?",
    answer:
      "Our model achieves 94.2% detection accuracy on validated datasets. The system uses a shared Conv1D-LSTM feature extractor with attention-weighted aggregation, trained on public datasets including PhysioNet EEG MMI, TUH EEG Corpus, DEED, ADNI, and COBRA.",
  },
  {
    question: "Is the hardware difficult to set up?",
    answer:
      "Not at all. The ESP32 + BioAmp EXG Pill uses dry electrodes that require no gel preparation. Simply place the electrodes, pair via Bluetooth, and start recording. The entire setup takes less than 2 minutes.",
  },
  {
    question: "Is patient data secure?",
    answer:
      "Absolutely. NeuroShield prioritizes privacy with on-device processing and end-to-end encryption. Patient data never leaves the device unless explicitly authorized. We comply with healthcare data protection standards.",
  },
  {
    question: "Can this be used in resource-limited settings?",
    answer:
      "Yes, that's one of our core goals. The low-cost, portable hardware combined with AI-powered analysis means specialist-level screening can be delivered anywhere, without requiring a neurologist on-site.",
  },
  {
    question: "What datasets was the model trained on?",
    answer:
      "We trained on multiple public datasets: PhysioNet EEG MMI (Schizophrenia, 10+ subjects), TUH EEG Corpus (Schizophrenia, 400+ subjects), DEED (Alzheimer's, 96 subjects), ADNI (Alzheimer's, 800+ subjects), and COBRA (Schizophrenia, 174 subjects).",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="py-24 lg:py-32 bg-sand">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
          {/* Left column - header */}
          <div>
            <h2 className="text-4xl md:text-5xl font-bold tracking-tight text-midnight mb-6">
              Frequently asked questions
            </h2>
            <p className="text-lg text-warm-gray mb-8">
              Have questions? We&apos;d love to hear from you.
            </p>
            <a
              href="#contact"
              className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-midnight bg-white border border-slate-200 rounded-full hover:border-slate-300 transition-all"
            >
              Contact Us
            </a>
          </div>

          {/* Right column - accordion */}
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className="bg-white rounded-2xl border border-slate-100 overflow-hidden"
              >
                <button
                  onClick={() => setOpenIndex(openIndex === index ? null : index)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-medium text-midnight">
                    {faq.question}
                  </span>
                  <svg
                    className={`w-5 h-5 text-warm-gray transition-transform duration-300 ${
                      openIndex === index ? "rotate-180" : ""
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>
                <div
                  className={`px-6 overflow-hidden transition-all duration-300 ${
                    openIndex === index ? "pb-5" : "max-h-0"
                  }`}
                >
                  <p className="text-warm-gray leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
