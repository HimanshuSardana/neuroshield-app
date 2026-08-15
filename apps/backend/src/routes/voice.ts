import { Hono } from "hono";
import { stream } from "hono/streaming";
import { withSpan } from "../otel";
import { GoogleGenAI } from "@google/genai";

const app = new Hono();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const SARVAM_BASE = "https://api.sarvam.ai";

const genai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

// ── TTS Route (Sarvam) ──────────────────────────────────

app.post("/voice/tts", async (c) => {
  const { text, language_code } = await c.req.json();

  return withSpan(
    "voice.tts",
    {
      "tts.language": language_code,
      "tts.text_length": String(text.length),
    },
    async () => {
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
          throw new Error(err.error?.message || "TTS failed");
        }

        const data = await res.json();
        return c.json({ audio_base64: data.audios[0] });
      } catch (err: any) {
        console.error("[TTS Error]", err);
        return c.json({ error: err.message || "TTS failed" }, 500);
      }
    }
  );
});

// ── STT Route (Sarvam) ──────────────────────────────────

app.post("/voice/stt", async (c) => {
  const { audio_base64, language_code } = await c.req.json();

  return withSpan(
    "voice.stt",
    {
      "stt.language": language_code,
      "stt.audio_size": String(audio_base64.length),
    },
    async () => {
      try {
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
          throw new Error(err.error?.message || "STT failed");
        }

        const data = await res.json();
        return c.json({ transcript: data.transcript });
      } catch (err: any) {
        console.error("[STT Error]", err);
        return c.json({ error: err.message || "STT failed" }, 500);
      }
    }
  );
});

// ── Chat Route (Gemini) ─────────────────────────────────

app.post("/voice/chat", async (c) => {
  const { message, language_code, stream: shouldStream } = await c.req.json();

  return withSpan(
    "voice.chat",
    {
      "chat.language": language_code,
      "chat.message_length": String(message.length),
      "chat.stream": String(shouldStream),
    },
    async () => {
      try {
        const systemInstruction = `You are a helpful healthcare AI assistant called NeuroShield. Respond in the same language the user speaks. Keep responses concise (1-2 sentences max). Be friendly and helpful. Language: ${language_code}`;

        // Non-streaming
        if (!shouldStream) {
          const response = await genai.models.generateContent({
            model: "gemini-flash-latest",
            contents: [{ role: "user", parts: [{ text: message }] }],
            config: {
              systemInstruction,
              maxOutputTokens: 200,
            },
          });

          const responseText = response.candidates?.[0]?.content?.parts?.[0]?.text || "I'm not sure how to respond.";
          return c.json({ response: responseText });
        }

        // Streaming
        c.header("Content-Type", "text/event-stream");
        c.header("Cache-Control", "no-cache");
        c.header("Connection", "keep-alive");

        return stream(c, async (stream) => {
          const response = await genai.models.generateContentStream({
            model: "gemini-flash-latest",
            contents: [{ role: "user", parts: [{ text: message }] }],
            config: {
              systemInstruction,
              maxOutputTokens: 200,
            },
          });

          for await (const chunk of response) {
            const text = chunk.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
              await stream.write(`data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`);
            }
          }

          await stream.write("data: [DONE]\n\n");
        });
      } catch (err: any) {
        console.error("[Chat Error]", err);
        return c.json({ error: err.message || "Chat failed" }, 500);
      }
    }
  );
});

export default app;
