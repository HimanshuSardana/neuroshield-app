const SARVAM_API_KEY = "sk_kw0g0jql_fBvNc25NO1mdn03RTF9hrCvy";
const SARVAM_BASE = "https://api.sarvam.ai";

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
    const formData = new FormData();
    formData.append("file", {
      uri: audioUri,
      type: "audio/x-m4a",
      name: "recording.m4a",
    } as any);
    formData.append("model", "saarika:v2.5");
    formData.append("language_code", languageCode);

    const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SARVAM_API_KEY}`,
      },
      body: formData,
    });

    const data = await res.json();

    if (!res.ok) {
      return { error: data.error?.message || "STT failed" };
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
    const res = await fetch(`${SARVAM_BASE}/text-to-speech`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SARVAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: {
          text,
          target_language_code: languageCode.split("-")[0],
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
      return { error: err.error?.message || "TTS failed" };
    }

    const data = await res.json();
    return { audioUri: `data:audio/wav;base64,${data.audios[0]}` };
  } catch (err: any) {
    return { error: err.message || "Network error" };
  }
}

// ── Simple AI Response (placeholder) ─────────────────────

export function generateResponse(transcript: string, language: string): string {
  const lang = language.split("-")[0];

  const responses: Record<string, string[]> = {
    en: [
      "I understand. How can I help you further?",
      "That's interesting. Tell me more about that.",
      "I'm here to help. What would you like to know?",
      "Got it. Is there anything specific you'd like assistance with?",
    ],
    hi: [
      "मैं समझ गया। मैं आपकी और कैसे मदद कर सकता हूं?",
      "यह दिलचस्प है। मुझे इसके बारे में और बताएं।",
      "मैं यहां मदद के लिए हूं। आप क्या जानना चाहेंगे?",
    ],
    ta: [
      "நான் புரிந்துகொண்டேன். நான் உங்களுக்கு எவ்வாறு உதவ முடியும்?",
      "அது சுவாரஸ்யமானது. அதைப் பற்றி மேலும் கூறுங்கள்.",
    ],
    te: [
      "నేను అర్థం చేసుకున్నాను. నేను మీకు మరింత ఎలా సహాయం చేయగలను?",
      "అది ఆసక్తికరంగా ఉంది. దాని గురించి మరింత చెప్పండి.",
    ],
  };

  const langResponses = responses[lang] || responses.en;
  return langResponses[Math.floor(Math.random() * langResponses.length)];
}
