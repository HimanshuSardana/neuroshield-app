import { Hono } from "hono";
import { z } from "zod";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";

const app = new OpenAPIHono();

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const SARVAM_BASE = "https://api.sarvam.ai";

// ── Schemas ──────────────────────────────────────────────

const TtsRequestSchema = z.object({
  text: z.string().min(1, "Text is required"),
  language_code: z.string().default("en-IN"),
});

const TtsResponseSchema = z.object({
  audio_base64: z.string(),
});

const SttResponseSchema = z.object({
  transcript: z.string(),
});

const ErrorResponse = z.object({
  error: z.string(),
});

// ── TTS Route ────────────────────────────────────────────

const ttsRoute = createRoute({
  method: "post",
  path: "/voice/tts",
  tags: ["Voice"],
  summary: "Text to Speech",
  description: "Converts text to speech using Sarvam's Bulbul TTS model.",
  request: {
    body: {
      content: { "application/json": { schema: TtsRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: TtsResponseSchema } },
      description: "Audio returned as base64",
    },
    500: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "TTS failed",
    },
  },
});

app.openapi(ttsRoute, async (c) => {
  const { text, language_code } = c.req.valid("json");

  try {
    const res = await fetch(`${SARVAM_BASE}/text-to-speech`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SARVAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: {
          text,
          target_language_code: language_code.split("-")[0],
        },
        config: {
          model: "bulbul",
          audio_format: "wav",
          encoding: "pcm_s16le",
          sample_rate_hz: 8000,
        },
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      console.error("[TTS Error]", err);
      return c.json({ error: err.error?.message || "TTS failed" }, 500);
    }

    const data = await res.json();
    return c.json({ audio_base64: data.audios[0] });
  } catch (err: any) {
    console.error("[TTS Error]", err);
    return c.json({ error: err.message || "Network error" }, 500);
  }
});

// ── STT Route ────────────────────────────────────────────

const sttRoute = createRoute({
  method: "post",
  path: "/voice/stt",
  tags: ["Voice"],
  summary: "Speech to Text",
  description: "Transcribes audio to text using Sarvam's Saarika STT model.",
  request: {
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({
            file: z.string().describe("Audio file (base64 encoded)"),
            language_code: z.string().default("en-IN"),
          }),
        },
      },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: SttResponseSchema } },
      description: "Transcribed text",
    },
    500: {
      content: { "application/json": { schema: ErrorResponse } },
      description: "STT failed",
    },
  },
});

app.openapi(sttRoute, async (c) => {
  try {
    const body = await c.req.parseBody();
    const file = body["file"] as File;
    const language_code = (body["language_code"] as string) || "en-IN";

    if (!file) {
      return c.json({ error: "No audio file provided" }, 400);
    }

    // Convert file to array buffer and create new File for Sarvam
    const arrayBuffer = await file.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: file.type || "audio/m4a" });

    const sarvamFormData = new FormData();
    sarvamFormData.append("file", blob, file.name || "recording.m4a");
    sarvamFormData.append("model", "saarika:v2.5");
    sarvamFormData.append("language_code", language_code);

    const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SARVAM_API_KEY}`,
      },
      body: sarvamFormData,
    });

    if (!res.ok) {
      const err = await res.json();
      console.error("[STT Error]", err);
      return c.json({ error: err.error?.message || "STT failed" }, 500);
    }

    const data = await res.json();
    return c.json({ transcript: data.transcript });
  } catch (err: any) {
    console.error("[STT Error]", err);
    return c.json({ error: err.message || "Network error" }, 500);
  }
});

// ── Simple AI Response Route ─────────────────────────────

const chatRequestSchema = z.object({
  message: z.string().min(1),
  language_code: z.string().default("en-IN"),
});

const chatResponseSchema = z.object({
  response: z.string(),
});

const chatRoute = createRoute({
  method: "post",
  path: "/voice/chat",
  tags: ["Voice"],
  summary: "Chat with AI",
  description: "Generates an AI response based on user message and language.",
  request: {
    body: {
      content: { "application/json": { schema: chatRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      content: { "application/json": { schema: chatResponseSchema } },
      description: "AI response",
    },
  },
});

app.openapi(chatRoute, async (c) => {
  const { message, language_code } = c.req.valid("json");
  const lang = language_code.split("-")[0];

  const responses: Record<string, string[]> = {
    en: [
      "I understand. How can I help you further?",
      "That's interesting. Tell me more about that.",
      "I'm here to help. What would you like to know?",
      "Got it. Is there anything specific you'd like assistance with?",
      "Thank you for sharing. Let me know if you need anything.",
    ],
    hi: [
      "मैं समझ गया। मैं आपकी और कैसे मदद कर सकता हूं?",
      "यह दिलचस्प है। मुझे इसके बारे में और बताएं।",
      "मैं यहां मदद के लिए हूं। आप क्या जानना चाहेंगे?",
      "समझ गया। क्या कोई विशेष बात है जिसमें मैं आपकी सहायता कर सकता हूं?",
    ],
    ta: [
      "நான் புரிந்துகொண்டேன். நான் உங்களுக்கு எவ்வாறு உதவ முடியும்?",
      "அது சுவாரஸ்யமானது. அதைப் பற்றி மேலும் கூறுங்கள்.",
      "நான் உதவ இங்கே இருக்கிறேன். நீங்கள் என்ன அறிய விரும்புகிறீர்கள்?",
    ],
    te: [
      "నేను అర్థం చేసుకున్నాను. నేను మీకు మరింత ఎలా సహాయం చేయగలను?",
      "అది ఆసక్తికరంగా ఉంది. దాని గురించి మరింత చెప్పండి.",
      "నేను సహాయం కోసం ఇక్కడ ఉన్నాను. మీరు ఏమి తెలుసుకోవాలనుకుంటున్నారు?",
    ],
    bn: [
      "আমি বুঝেছি। আমি আপনাকে আরো কিভাবে সাহায্য করতে পারি?",
      "এটি আকর্ষণীয়। এর সম্পর্কে আরো বলুন।",
      "আমি সাহায্যের জন্য এখানে আছি। আপনি কী জানতে চান?",
    ],
  };

  const langResponses = responses[lang] || responses.en;
  const response = langResponses[Math.floor(Math.random() * langResponses.length)];

  return c.json({ response });
});

export default app;
