import { randomBytes } from "crypto";

// Human-friendly alphabet without ambiguous characters (no 0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generate a unique, readable pairing code (e.g. "K7M2P9XQ").
 * 8 characters keeps manual entry short while remaining reasonably unique.
 */
export function generatePairingCode(): string {
  const length = 8;
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

/**
 * Normalize a pairing code typed by a caregiver: uppercase and strip
 * spaces/dashes so "K7M2 P9XQ" and "k7m2p9xq" both resolve.
 */
export function normalizePairingCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
