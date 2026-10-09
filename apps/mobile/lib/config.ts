/**
 * Central API configuration for the mobile app.
 *
 * The production backend lives behind Caddy at api.neuroshield.in.
 * Override at build/dev time with `EXPO_PUBLIC_API_URL` (Expo inlines any
 * `EXPO_PUBLIC_*` variable at bundle time), e.g. for a local backend:
 *
 *   EXPO_PUBLIC_API_URL=http://192.168.1.20:3001 bun expo start
 */
const configured = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE = (configured || "https://api.neuroshield.in").replace(
  /\/+$/,
  ""
);
