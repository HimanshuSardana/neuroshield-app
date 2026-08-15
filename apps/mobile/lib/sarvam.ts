import { readAsStringAsync, writeAsStringAsync, EncodingType, cacheDirectory } from "expo-file-system/legacy";

const API_BASE = "https://e4b9-2409-40d1-b-ce02-26d8-bb6e-a098-9db6.ngrok-free.app";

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

    const text = await res.text();

    // Check if response is HTML (ngrok browser warning)
    if (text.startsWith("<!DOCTYPE") || text.startsWith("<html")) {
      return { error: "Server returned HTML instead of JSON. Check if backend is running." };
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return { error: `Invalid response: ${text.substring(0, 100)}` };
    }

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

// ── Chat ─────────────────────────────────────────────────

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
