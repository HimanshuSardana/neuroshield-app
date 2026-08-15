import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { OpenAPIHono } from "@hono/zod-openapi";
import { swaggerUI } from "@hono/swagger-ui";
import { apiReference } from "@scalar/hono-api-reference";
import authRoutes from "./routes/auth";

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

// Health check
app.get("/health", (c) => {
  return c.json({ status: "ok" });
});

// ── 404 fallback ─────────────────────────────────────────

app.notFound((c) => {
  return c.json({ error: "Not Found" }, 404);
});

export default {
  port: 3001,
  fetch: app.fetch,
};
