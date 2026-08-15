import { Hono } from "hono";
import { stream } from "hono/streaming";
import { withSpan } from "../otel";

const app = new Hono();

const SARVAM_API_KEY = process.env.SARVAM_API_KEY;
const SARVAM_BASE = "https://api.sarvam.ai";

// ── TTS Route ────────────────────────────────────────────

app.post("/voice/tts", async (c) => {
  const { text, language_code } = await c.req.json();

  return withSpan(
    "voice.tts",
    {
      "tts.language": language_code,
      "tts.text_length": String(text.length),
    },
    async () => {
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
    }
  );
});

// ── STT Route ────────────────────────────────────────────

app.post("/voice/stt", async (c) => {
  const { audio_base64, language_code } = await c.req.json();

  return withSpan(
    "voice.stt",
    {
      "stt.language": language_code,
      "stt.audio_size": String(audio_base64.length),
    },
    async () => {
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
    }
  );
});

// ── Chat Route ───────────────────────────────────────────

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
        stream: shouldStream,
      };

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

      // Non-streaming
      if (!shouldStream) {
        const data = await res.json();
        const response = data.choices[0]?.message?.content || "I'm not sure how to respond.";
        return c.json({ response });
      }

      // Streaming: pipe directly
      c.header("Content-Type", "text/event-stream");
      c.header("Cache-Control", "no-cache");
      c.header("Connection", "keep-alive");

      return stream(c, async (stream) => {
        const reader = res.body?.getReader();
        if (!reader) {
          stream.write("data: {\"error\": \"No stream\"}\n\n");
          return;
        }

        const decoder = new TextDecoder();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            await stream.write(chunk);
          }
        } catch (err) {
          console.error("[Chat Stream Error]", err);
        }
      });
    }
  );
});

export default app;
