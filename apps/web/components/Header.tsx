"use client";

import { useState, useEffect } from "react";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "glass shadow-sm" : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          {/* Logo */}
          <a href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-ocean to-mint flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z" />
                <path d="M8 12l2 2 4-4" />
              </svg>
            </div>
            <span className="text-xl font-semibold tracking-tight">
              NeuroShield
            </span>
          </a>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8">
            <a
              href="#features"
              className="text-sm text-warm-gray hover:text-midnight transition-colors"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="text-sm text-warm-gray hover:text-midnight transition-colors"
            >
              How It Works
            </a>
            <a
              href="#use-cases"
              className="text-sm text-warm-gray hover:text-midnight transition-colors"
            >
              Use Cases
            </a>
            <a
              href="#faq"
              className="text-sm text-warm-gray hover:text-midnight transition-colors"
            >
              FAQ
            </a>
          </nav>

          {/* CTA */}
          <div className="flex items-center gap-4">
            <a
              href="#contact"
              className="hidden sm:inline-flex text-sm text-warm-gray hover:text-midnight transition-colors"
            >
              Contact
            </a>
            <a
              href="#request-access"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-midnight rounded-full hover:bg-obsidian transition-colors"
            >
              Request Access
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}
