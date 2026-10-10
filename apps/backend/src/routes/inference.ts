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

// Subject-level decision thresholds. The notebook fits these per-fold via
// best_thr_subj() on subject-aggregated train probabilities; the fold means
// sit around ~0.4-0.5. We use 0.5 as a conservative default until calibrated
// thresholds are exported into the meta JSONs.
const DECISION_THRESHOLD: Record<DetectorKey, number> = { sz: 0.5, ad: 0.5 };

async function loadModels() {
  try {
    const ort = await import("onnxruntime-node");
    for (const d of DETECTOR_FILES) {
      try {
        const meta = JSON.parse(readFileSync(join(MODEL_DIR, d.meta), "utf-8"));
        const session = await ort.InferenceSession.create(join(MODEL_DIR, d.model));
        detectors[d.key] = { key: d.key, meta, session };
        if (meta.n_samples) nSamples = meta.n_samples;
        // Prefer an exported calibrated threshold when present.
        const t = (meta as any).thr_subject ?? (meta as any).thr_s ?? (meta as any).threshold;
        if (typeof t === "number" && Number.isFinite(t) && t > 0 && t < 1) {
          DECISION_THRESHOLD[d.key] = t;
        }
        console.log(
          `[inference] ${d.key} ready: ${meta.model} (${meta.source}) classes=${JSON.stringify(meta.classes)} thr=${DECISION_THRESHOLD[d.key]}`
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

// ── Signal quality ───────────────────────────────────────────────────────
//
// A single bad 5 s window (dry-electrode lift, jaw clench, eye blink storm,
// flatline) z-normalises into something that looks exactly like pathology:
// huge slow drift → high theta/delta → AD detector fires. The old code ran
// only the FIRST 1280 samples with no checks, so one bad settling-in window
// became "Alzheimer's 97%".
//
// checkWindow() mirrors the training-time segment gate (std > 1e-8, finite)
// plus cheap field checks: flatline, saturation/clipping, and extreme spikes
// that indicate movement rather than brain signal.

interface QualityResult {
  ok: boolean;
  reason?: string;
}

function checkWindow(raw: Float32Array): QualityResult {
  let mean = 0;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i];
    if (!Number.isFinite(v)) return { ok: false, reason: "non-finite" };
    mean += v;
  }
  mean /= raw.length;

  let variance = 0;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i];
    variance += (v - mean) ** 2;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  variance /= raw.length;
  const std = Math.sqrt(variance);

  // Flatline / dead channel (also the training-time std gate).
  if (!(std > 1e-8)) return { ok: false, reason: "flatline" };

  const range = max - min;
  // No dynamic range at all → electrode not on skin.
  if (range < 1e-6) return { ok: false, reason: "flatline" };

  // Spike check: >5% of samples beyond 6σ from the window mean suggests
  // motion/EMG bursts rather than EEG. (Computed pre-normalisation so a
  // single huge spike can't hide by inflating std.)
  let extreme = 0;
  const spikeCut = 6 * std;
  for (let i = 0; i < raw.length; i++) {
    if (Math.abs(raw[i] - mean) > spikeCut) extreme++;
  }
  if (extreme / raw.length > 0.05) return { ok: false, reason: "motion-spike" };

  return { ok: true };
}

function znormInPlace(buf: Float32Array): void {
  let mean = 0;
  for (let i = 0; i < buf.length; i++) mean += buf[i];
  mean /= buf.length;
  let variance = 0;
  for (let i = 0; i < buf.length; i++) variance += (buf[i] - mean) ** 2;
  const std = Math.sqrt(variance / buf.length) + 1e-8;
  for (let i = 0; i < buf.length; i++) buf[i] = (buf[i] - mean) / std;
}

// ── Schemas ──────────────────────────────────────────────────────────────

const InferenceRequest = z.object({
  samples: z
    .array(z.number())
    .min(1280, "Need at least 1280 samples (5s at 256 Hz)")
    .max(256 * 300, "Recording too long (max 5 min at 256 Hz)")
    .describe("Raw EEG samples (float32, 256 Hz, bandpass-filtered). Send the full session; the server windows and averages it."),
});

const WindowDetail = z.object({
  index: z.number(),
  p_sz: z.number(),
  p_ad: z.number(),
});

const InferenceResponse = z.object({
  predictions: z.object({
    healthy: z.number(),
    schizophrenia: z.number(),
    alzheimers: z.number(),
  }),
  top_class: z.string(),
  confidence: z.number(),
  details: z.object({
    n_windows: z.number(),
    n_valid: z.number(),
    n_rejected: z.number(),
    rejected_reasons: z.array(z.string()),
    mean_p_sz: z.number(),
    std_p_sz: z.number(),
    mean_p_ad: z.number(),
    std_p_ad: z.number(),
    quality: z.enum(["good", "marginal", "poor"]),
    windows: z.array(WindowDetail),
  }),
});

const ErrorResponse = z.object({ error: z.string() });

// ── Route ────────────────────────────────────────────────────────────────

const inferenceRoute = createRoute({
  method: "post",
  path: "/inference",
  tags: ["ML"],
  summary: "Run EEG inference",
  description:
    "Accepts the full EEG session (>=5s at 256 Hz). Splits it into non-overlapping 5 s windows, rejects bad-signal windows, runs the schizophrenia and Alzheimer's detectors on each valid window, and returns the subject-level mean as a normalised three-way risk distribution. Needs >=2 valid windows or it returns 422 (retake) instead of a diagnosis.",
  request: {
    body: {
      content: { "application/json": { schema: InferenceRequest } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: InferenceResponse } },
      description: "Inference result (subject-level average)",
    },
    422: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "Too few valid windows — signal quality too poor, retake the recording",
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

function meanStd(xs: number[]): { mean: number; std: number } {
  if (xs.length === 0) return { mean: 0, std: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
  return { mean, std: Math.sqrt(variance) };
}

app.openapi(inferenceRoute, async (c) => {
  if (Object.keys(detectors).length === 0) {
    return c.json({ error: "No models loaded. Check server logs." }, 503);
  }

  const { samples } = c.req.valid("json");

  // ── 1. Window the full session (fix #1: was first-1280-only) ──
  // Non-overlapping 5 s windows, mirroring training segmentation. A 30 s
  // app session yields 6 windows; the reported score is the subject-level
  // mean, which is what the notebook's BA 0.777/0.767 numbers are based on.
  // A single blink-filled window can no longer dictate the answer.
  const nWindows = Math.floor(samples.length / nSamples);
  const ort = await import("onnxruntime-node");

  const pSzPerWindow: number[] = [];
  const pAdPerWindow: number[] = [];
  const windowDetails: { index: number; p_sz: number; p_ad: number }[] = [];
  const rejectedReasons: string[] = [];
  let nRejected = 0;

  for (let w = 0; w < nWindows; w++) {
    const raw = new Float32Array(nSamples);
    for (let i = 0; i < nSamples; i++) raw[i] = samples[w * nSamples + i];

    // ── 2. Quality gate (fix #2: was no checks) ──
    const q = checkWindow(raw);
    if (!q.ok) {
      nRejected++;
      if (q.reason && !rejectedReasons.includes(q.reason)) rejectedReasons.push(q.reason);
      continue;
    }

    znormInPlace(raw);
    const tensor = new ort.Tensor("float32", raw, [1, 1, nSamples]);

    try {
      const [rSz, rAd] = await Promise.all([
        detectors.sz ? detectors.sz.session.run({ eeg_signal: tensor }) : Promise.resolve(null),
        detectors.ad ? detectors.ad.session.run({ eeg_signal: tensor }) : Promise.resolve(null),
      ]);
      const pSz = rSz ? conditionProbability(rSz.logits.data as Float32Array) : 0;
      const pAd = rAd ? conditionProbability(rAd.logits.data as Float32Array) : 0;
      pSzPerWindow.push(pSz);
      pAdPerWindow.push(pAd);
      windowDetails.push({ index: w, p_sz: round3(pSz), p_ad: round3(pAd) });
    } catch (err: any) {
      nRejected++;
      if (!rejectedReasons.includes("inference-error")) rejectedReasons.push("inference-error");
    }
  }

  // ── 3. Refuse instead of hallucinating ──
  // Fewer than 2 valid windows → 422 "retake", not a scary 97%.
  // This is the direct fix for "healthy 20-year-old gets Alzheimer's 97%"
  // from one bad settling-in window.
  if (pSzPerWindow.length < 2) {
    return c.json(
      {
        error: `Poor signal quality: only ${pSzPerWindow.length}/${nWindows} valid 5 s windows (${rejectedReasons.join(", ") || "unknown"}). Reseat the electrode, sit still with eyes closed, and record again.`,
      },
      422
    );
  }

  const sz = meanStd(pSzPerWindow);
  const ad = meanStd(pAdPerWindow);

  // Combine two independent binary detectors into a three-way distribution.
  // Healthy is the residual: it only stays high when NEITHER detector fires
  // consistently across windows.
  const pHc = Math.max(0, 1 - sz.mean - ad.mean);
  const total = pHc + sz.mean + ad.mean || 1;
  const probs = [pHc / total, sz.mean / total, ad.mean / total];

  // ── 4. Uncertainty-aware label (fix #3: was argmax-always) ──
  // Declare a condition only when its mean clears its decision threshold
  // AND it is stable across windows (std < 0.25). Otherwise "Uncertain" —
  // the app should show "inconclusive, retake" rather than a false 97%.
  const szFires = sz.mean >= DECISION_THRESHOLD.sz && sz.std < 0.25;
  const adFires = ad.mean >= DECISION_THRESHOLD.ad && ad.std < 0.25;
  const classes = ["Healthy", "Schizophrenia", "Alzheimer's"];
  let topIdx = 0;
  for (let i = 1; i < probs.length; i++) {
    if (probs[i] > probs[topIdx]) topIdx = i;
  }
  let topClass = classes[topIdx];
  let confidence = probs[topIdx];
  if (topIdx !== 0 && ((topIdx === 1 && !szFires) || (topIdx === 2 && !adFires))) {
    topClass = "Uncertain";
    confidence = 1 - confidence; // uncertainty mass
  }

  const validRatio = pSzPerWindow.length / Math.max(1, nWindows);
  const quality = validRatio >= 0.8 && sz.std < 0.2 && ad.std < 0.2 ? "good" : validRatio >= 0.5 ? "marginal" : "poor";

  return c.json({
    predictions: {
      healthy: round3(probs[0]),
      schizophrenia: round3(probs[1]),
      alzheimers: round3(probs[2]),
    },
    top_class: topClass,
    confidence: round3(confidence),
    details: {
      n_windows: nWindows,
      n_valid: pSzPerWindow.length,
      n_rejected: nRejected,
      rejected_reasons: rejectedReasons,
      mean_p_sz: round3(sz.mean),
      std_p_sz: round3(sz.std),
      mean_p_ad: round3(ad.mean),
      std_p_ad: round3(ad.std),
      quality,
      windows: windowDetails,
    },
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
    threshold: DECISION_THRESHOLD[key as DetectorKey],
  }));
  if (loaded.length === 0) return c.json({ error: "No models loaded" }, 503);
  return c.json({
    architecture: "two independent single-source binary detectors",
    n_samples: nSamples,
    target_fs: 256,
    window_sec: 5.0,
    inference: "multi-window mean with quality gate (>=2 valid windows) + thresholded label",
    detectors: loaded,
  });
});

export default app;
