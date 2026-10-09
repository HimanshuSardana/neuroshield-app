import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { OpenAPIHono } from "@hono/zod-openapi";
import { swaggerUI } from "@hono/swagger-ui";
import { apiReference } from "@scalar/hono-api-reference";
import authRoutes from "./routes/auth";
import voiceRoutes from "./routes/voice";
import callsRoutes from "./routes/calls";
import careRoutes from "./routes/care";
import inferenceRoutes from "./routes/inference";
import { runMigrations } from "./db/migrate";
import { initTelemetry, shutdownTelemetry } from "./otel";

// Load .env.local
const envFile = Bun.file(".env.local");
if (await envFile.exists()) {
  const text = await envFile.text();
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

// Initialize OpenTelemetry
initTelemetry();

// Apply pending DB migrations (idempotent)
runMigrations();

process.on("SIGTERM", async () => {
  await shutdownTelemetry();
  process.exit(0);
});

export const app = new OpenAPIHono();

// ── Middleware ────────────────────────────────────────────

app.use("/*", logger());
app.use("/*", cors());

// ── OpenAPI Spec ─────────────────────────────────────────

app.doc("/openapi.json", {
  openapi: "3.1.0",
  info: {
    title: "Capstone API",
    version: "0.1.0",
    description: "Healthcare app backend API",
  },
  servers: [{ url: "http://localhost:3001" }],
});

// ── Scalar API Reference UI ──────────────────────────────

app.get("/docs", apiReference({
  spec: { url: "/openapi.json" },
  pageTitle: "Capstone API Docs",
  theme: "kepler",
  layout: "modern",
}));

// Also support Swagger UI at /swagger
app.get("/swagger", swaggerUI({ url: "/openapi.json" }));

// ── Routes ───────────────────────────────────────────────

app.route("/", authRoutes);
app.route("/", voiceRoutes);
app.route("/", callsRoutes);
app.route("/", inferenceRoutes);

// Health check
app.get("/health", (c) => {
  return c.json({ status: "ok" });
});

// careRoutes registers a catch-all `requireAuth` middleware, so it must be
// mounted after the public routes or it will intercept them.
app.route("/", careRoutes);

// ── 404 fallback ─────────────────────────────────────────

app.notFound((c) => {
  return c.json({ error: "Not Found" }, 404);
});

export default {
  port: 3001,
  fetch: app.fetch,
};
