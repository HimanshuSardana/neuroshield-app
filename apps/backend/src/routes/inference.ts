import { Hono } from "hono";
import { z } from "zod";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { readFileSync } from "fs";
import { join } from "path";

const app = new OpenAPIHono();

// ── Load model at startup ────────────────────────────────────────────────

const MODEL_DIR = join(import.meta.dir, "../../ml/checkpoints");
const META_PATH = join(MODEL_DIR, "model_meta.json");
const MODEL_PATH = join(MODEL_DIR, "neuroshield_transformer.onnx");

let meta: any = null;
let inferenceSession: any = null;

async function loadModel() {
  try {
    meta = JSON.parse(readFileSync(META_PATH, "utf-8"));
    console.log("[inference] Loaded model meta:", meta.classes);

    const ort = await import("onnxruntime-node");
    inferenceSession = await ort.InferenceSession.create(MODEL_PATH);
    console.log("[inference] ONNX session created successfully");
  } catch (err: any) {
    console.error("[inference] Failed to load model:", err.message);
  }
}

// Load eagerly at import time (Bun runs top-level awaits)
await loadModel();

// ── Schemas ──────────────────────────────────────────────────────────────

const InferenceRequest = z.object({
  samples: z
    .array(z.number())
    .min(1280, "Need at least 1280 samples (5s at 256 Hz)")
    .describe("Raw EEG samples (float32, 256 Hz, bandpass-filtered)"),
});

const InferenceResponse = z.object({
  predictions: z.object({
    healthy: z.number(),
    schizophrenia: z.number(),
    alzheimers: z.number(),
  }),
  top_class: z.string(),
  confidence: z.number(),
});

const ErrorResponse = z.object({ error: z.string() });

// ── Route ────────────────────────────────────────────────────────────────

const inferenceRoute = createRoute({
  method: "post",
  path: "/inference",
  tags: ["ML"],
  summary: "Run EEG inference",
  description:
    "Accepts 1280 raw EEG samples (5s at 256 Hz) and returns class probabilities for Healthy, Schizophrenia, and Alzheimer's.",
  request: {
    body: {
      content: { "application/json": { schema: InferenceRequest } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: InferenceResponse } },
      description: "Inference result",
    },
    503: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "Model not loaded",
    },
  },
});

app.openapi(inferenceRoute, async (c) => {
  if (!inferenceSession || !meta) {
    return c.json({ error: "Model not loaded. Check server logs." }, 503);
  }

  const { samples } = c.req.valid("json");

  // Pad or truncate to exactly 1280 samples
  let input = new Float32Array(meta.n_samples);
  const len = Math.min(samples.length, meta.n_samples);
  for (let i = 0; i < len; i++) input[i] = samples[i];

  // Z-score normalize (matching training preprocessing)
  let mean = 0;
  for (let i = 0; i < input.length; i++) mean += input[i];
  mean /= input.length;
  let std = 0;
  for (let i = 0; i < input.length; i++) std += (input[i] - mean) ** 2;
  std = Math.sqrt(std / input.length) + 1e-8;
  for (let i = 0; i < input.length; i++) input[i] = (input[i] - mean) / std;

  // Build input tensor: (1, 1, 1280)
  const inputTensor = new Float32Array(input);
  const dims = [1, 1, meta.n_samples];

  const ort = await import("onnxruntime-node");
  const tensor = new ort.Tensor("float32", inputTensor, dims);

  // Run inference
  const results = await inferenceSession.run({ eeg_signal: tensor });
  const logits = results.logits.data as Float32Array;

  // Softmax
  const maxLogit = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxLogit));
  const sumExps = exps.reduce((a, b) => a + b, 0);
  const probs = exps.map((v) => v / sumExps);

  // Find top class
  let topIdx = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[topIdx]) topIdx = i;
  }

  return c.json({
    predictions: {
      healthy: Math.round(probs[0] * 1000) / 1000,
      schizophrenia: Math.round(probs[1] * 1000) / 1000,
      alzheimers: Math.round(probs[2] * 1000) / 1000,
    },
    top_class: meta.classes[topIdx],
    confidence: Math.round(probs[topIdx] * 1000) / 1000,
  });
});

// ── Model info endpoint ──────────────────────────────────────────────────

app.get("/inference/meta", (c) => {
  if (!meta) return c.json({ error: "Model not loaded" }, 503);
  return c.json(meta);
});

export default app;
