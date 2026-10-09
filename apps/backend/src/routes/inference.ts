import { Hono } from "hono";
import { z } from "zod";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { readFileSync } from "fs";
import { join } from "path";

const app = new OpenAPIHono();

// ── Models ───────────────────────────────────────────────────────────────
//
// Two independent SINGLE-SOURCE binary detectors, trained in
// `ml/neuroshield_binary.ipynb` and evaluated with subject-grouped splits
// (no subject appears in both train and test):
//
//   neuroshield_sz.onnx  EEGNet       ksz   HC vs Schizophrenia   subj BA 0.777 / AUC 0.773
//   neuroshield_ad.onnx  CNNBiLSTM    ds45  HC vs Alzheimer's     subj BA 0.767 / AUC 0.862
//
// They are deliberately separate: pooling the datasets into one 3-class model
// was invalid because AD and SZ never share a recording source, so the model
// learned which lab recorded a window (source-identity probe: 0.997) instead
// of the pathology. See `ml/neuroshield_binary.ipynb` for the full analysis.
//
// Each ONNX graph takes `eeg_signal` (batch, 1, 1280) and returns `logits`
// (batch, 2) = [Healthy, condition].

const MODEL_DIR = join(import.meta.dir, "../../ml/checkpoints");

const DETECTOR_FILES = [
  { key: "sz", model: "neuroshield_sz.onnx", meta: "neuroshield_sz_meta.json" },
  { key: "ad", model: "neuroshield_ad.onnx", meta: "neuroshield_ad_meta.json" },
] as const;

type DetectorKey = (typeof DETECTOR_FILES)[number]["key"];

interface Detector {
  key: DetectorKey;
  meta: any;
  session: any;
}

const detectors: Partial<Record<DetectorKey, Detector>> = {};
let nSamples = 1280;

async function loadModels() {
  try {
    const ort = await import("onnxruntime-node");
    for (const d of DETECTOR_FILES) {
      try {
        const meta = JSON.parse(readFileSync(join(MODEL_DIR, d.meta), "utf-8"));
        const session = await ort.InferenceSession.create(join(MODEL_DIR, d.model));
        detectors[d.key] = { key: d.key, meta, session };
        if (meta.n_samples) nSamples = meta.n_samples;
        console.log(
          `[inference] ${d.key} ready: ${meta.model} (${meta.source}) classes=${JSON.stringify(meta.classes)}`
        );
      } catch (err: any) {
        // A missing model must not take the whole API down.
        console.error(`[inference] ${d.key} failed to load: ${err.message}`);
      }
    }
    const loaded = Object.keys(detectors);
    console.log(`[inference] ${loaded.length}/${DETECTOR_FILES.length} detectors loaded: ${loaded.join(", ")}`);
  } catch (err: any) {
    console.error("[inference] onnxruntime unavailable:", err.message);
  }
}

// Load eagerly at import time (Bun runs top-level awaits). Errors are logged,
// never thrown, so the service still boots and /health stays green.
await loadModels();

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
    "Accepts 1280 raw EEG samples (5s at 256 Hz). Runs the schizophrenia and Alzheimer's detectors and returns a normalised three-way risk distribution.",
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

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** Softmax over 2 logits → P(condition), i.e. the non-healthy class. */
function conditionProbability(logits: Float32Array): number {
  const max = Math.max(logits[0], logits[1]);
  const e0 = Math.exp(logits[0] - max);
  const e1 = Math.exp(logits[1] - max);
  return e1 / (e0 + e1 + 1e-12);
}

app.openapi(inferenceRoute, async (c) => {
  if (Object.keys(detectors).length === 0) {
    return c.json({ error: "No models loaded. Check server logs." }, 503);
  }

  const { samples } = c.req.valid("json");

  // Pad or truncate to exactly nSamples
  const input = new Float32Array(nSamples);
  const len = Math.min(samples.length, nSamples);
  for (let i = 0; i < len; i++) input[i] = samples[i];

  // Z-score normalize (matching training preprocessing)
  let mean = 0;
  for (let i = 0; i < input.length; i++) mean += input[i];
  mean /= input.length;
  let std = 0;
  for (let i = 0; i < input.length; i++) std += (input[i] - mean) ** 2;
  std = Math.sqrt(std / input.length) + 1e-8;
  for (let i = 0; i < input.length; i++) input[i] = (input[i] - mean) / std;

  const ort = await import("onnxruntime-node");

  const runOne = async (key: DetectorKey): Promise<number> => {
    const d = detectors[key];
    if (!d) return 0;
    const tensor = new ort.Tensor("float32", input, [1, 1, nSamples]);
    const results = await d.session.run({ eeg_signal: tensor });
    return conditionProbability(results.logits.data as Float32Array);
  };

  let pSz = 0;
  let pAd = 0;
  try {
    [pSz, pAd] = await Promise.all([runOne("sz"), runOne("ad")]);
  } catch (err: any) {
    console.error("[inference] run failed:", err.message);
    return c.json({ error: `Inference failed: ${err.message}` }, 503);
  }

  // Combine two independent binary detectors into a three-way distribution.
  // Healthy is the residual: it only stays high when NEITHER detector fires.
  const pHc = Math.max(0, 1 - pSz - pAd);
  const total = pHc + pSz + pAd || 1;
  const probs = [pHc / total, pSz / total, pAd / total];

  const classes = ["Healthy", "Schizophrenia", "Alzheimer's"];
  let topIdx = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[topIdx]) topIdx = i;
  }

  return c.json({
    predictions: {
      healthy: round3(probs[0]),
      schizophrenia: round3(probs[1]),
      alzheimers: round3(probs[2]),
    },
    top_class: classes[topIdx],
    confidence: round3(probs[topIdx]),
  });
});

// ── Model info endpoint ──────────────────────────────────────────────────

app.get("/inference/meta", (c) => {
  const loaded = Object.entries(detectors).map(([key, d]) => ({
    key,
    model: d!.meta.model,
    source: d!.meta.source,
    classes: d!.meta.classes,
    subj_ba: d!.meta.subj_ba,
    subj_auc: d!.meta.subj_auc,
    baseline_subj: d!.meta.baseline_subj,
  }));
  if (loaded.length === 0) return c.json({ error: "No models loaded" }, 503);
  return c.json({
    architecture: "two independent single-source binary detectors",
    n_samples: nSamples,
    target_fs: 256,
    window_sec: 5.0,
    detectors: loaded,
  });
});

export default app;
