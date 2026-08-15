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

const SttRequestSchema = z.object({
  audio_base64: z.string().min(1, "Audio data is required"),
  language_code: z.string().default("en-IN"),
});

const ChatRequestSchema = z.object({
  message: z.string().min(1),
  language_code: z.string().default("en-IN"),
  stream: z.boolean().default(false),
});

// ── TTS Route ────────────────────────────────────────────

const ttsRoute = createRoute({
  method: "post",
  path: "/voice/tts",
  tags: ["Voice"],
  summary: "Text to Speech",
  request: {
    body: {
      content: { "application/json": { schema: TtsRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: { description: "Audio returned as base64" },
    500: { description: "TTS failed" },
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
        text,
        target_language_code: language_code,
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
  request: {
    body: {
      content: { "application/json": { schema: SttRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: { description: "Transcribed text" },
    500: { description: "STT failed" },
  },
});

app.openapi(sttRoute, async (c) => {
  try {
    const { audio_base64, language_code } = c.req.valid("json");

    const binaryString = atob(audio_base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "audio/x-m4a" });

    const sarvamFormData = new FormData();
    sarvamFormData.append("file", blob, "recording.m4a");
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

// ── Chat Route ───────────────────────────────────────────

const chatRoute = createRoute({
  method: "post",
  path: "/voice/chat",
  tags: ["Voice"],
  summary: "Chat with AI",
  request: {
    body: {
      content: { "application/json": { schema: ChatRequestSchema } },
      required: true,
    },
  },
  responses: {
    200: { description: "AI response" },
  },
});

app.openapi(chatRoute, async (c) => {
  const { message, language_code, stream } = c.req.valid("json");

  const sarvamBody = {
    model: "sarvam-105b",
    messages: [
      {
        role: "system",
        content: `You are a helpful healthcare AI assistant called NeuroShield. Respond in the same language the user speaks. Keep responses concise (1-2 sentences max). Language: ${language_code}`,
      },
      { role: "user", content: message },
    ],
    language_code,
    stream,
  };

  try {
    const res = await fetch(`${SARVAM_BASE}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SARVAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(sarvamBody),
    });

    if (!res.ok) {
      const err = await res.json();
      console.error("[Chat Error]", err);
      return c.json({ error: err.error?.message || "Chat failed" }, 500);
    }

    // Streaming: pipe directly from Sarvam
    if (stream) {
      c.header("Content-Type", "text/event-stream");
      c.header("Cache-Control", "no-cache");
      c.header("Connection", "keep-alive");

      const reader = res.body?.getReader();
      if (!reader) {
        return c.json({ error: "No stream" }, 500);
      }

      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      return new Response(
        new ReadableStream({
          async start(controller) {
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                controller.enqueue(encoder.encode(chunk));
              }
            } catch (err) {
              console.error("[Chat Stream Error]", err);
            } finally {
              controller.close();
            }
          },
        }),
        {
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
          },
        }
      );
    }

    // Non-streaming
    const data = await res.json();
    const response = data.choices[0]?.message?.content || "I'm not sure how to respond.";
    return c.json({ response });
  } catch (err: any) {
    console.error("[Chat Error]", err);
    return c.json({ error: err.message || "Network error" }, 500);
  }
});

export default app;
