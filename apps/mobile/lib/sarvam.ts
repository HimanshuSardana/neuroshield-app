import { readAsStringAsync, writeAsStringAsync, EncodingType, cacheDirectory } from "expo-file-system/legacy";

const API_BASE = "https://02e8-2409-40d1-b-ce02-26d8-bb6e-a098-9db6.ngrok-free.app";

// ── Language Codes ───────────────────────────────────────

export const LANGUAGES = [
  { code: "en-IN", name: "English", nativeName: "English" },
  { code: "hi-IN", name: "Hindi", nativeName: "हिन्दी" },
  { code: "bn-IN", name: "Bengali", nativeName: "বাংলা" },
  { code: "ta-IN", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te-IN", name: "Telugu", nativeName: "తెలుగు" },
  { code: "mr-IN", name: "Marathi", nativeName: "मराठी" },
  { code: "gu-IN", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml-IN", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "or-IN", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "pa-IN", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "as-IN", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "ne-IN", name: "Nepali", nativeName: "नेपाली" },
];

// ── Speech to Text ───────────────────────────────────────

export async function speechToText(
  audioUri: string,
  languageCode: string = "en-IN"
): Promise<{ text?: string; error?: string }> {
  try {
    const base64 = await readAsStringAsync(audioUri, {
      encoding: EncodingType.Base64,
    });

    const res = await fetch(`${API_BASE}/voice/stt`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
      },
      body: JSON.stringify({
        audio_base64: base64,
        language_code: languageCode,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return { error: data.error || "STT failed" };
    }

    return { text: data.transcript };
  } catch (err: any) {
    return { error: err.message || "Network error" };
  }
}

// ── Text to Speech ───────────────────────────────────────

export async function textToSpeech(
  text: string,
  languageCode: string = "en-IN"
): Promise<{ audioUri?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/voice/tts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
      },
      body: JSON.stringify({
        text,
        language_code: languageCode,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return { error: data.error || "TTS failed" };
    }

    const filePath = `${cacheDirectory}tts_${Date.now()}.wav`;
    await writeAsStringAsync(filePath, data.audio_base64, {
      encoding: EncodingType.Base64,
    });

    return { audioUri: filePath };
  } catch (err: any) {
    return { error: err.message || "Network error" };
  }
}

// ── Chat (Streaming) ─────────────────────────────────────

export async function* streamChat(
  message: string,
  language: string
): AsyncGenerator<string, void, unknown> {
  try {
    const res = await fetch(`${API_BASE}/voice/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
      },
      body: JSON.stringify({
        message,
        language_code: language,
        stream: true,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      yield `Error: ${err.error || "Chat failed"}`;
      return;
    }

    const body = res.body;
    if (!body) {
      yield "Error: No response body";
      return;
    }

    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete lines
      const lines = buffer.split("\n");
      buffer = lines.pop() || ""; // Keep incomplete line in buffer

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith("data:")) continue;

        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") return;

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            yield content;
          }
        } catch {}
      }
    }
  } catch (err: any) {
    yield `Error: ${err.message || "Network error"}`;
  }
}

// ── Chat (Non-streaming) ─────────────────────────────────

export async function generateResponse(
  message: string,
  language: string
): Promise<{ text?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/voice/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
      },
      body: JSON.stringify({
        message,
        language_code: language,
        stream: false,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return { error: data.error || "Chat failed" };
    }

    return { text: data.response };
  } catch (err: any) {
    return { error: err.message || "Network error" };
  }
}
