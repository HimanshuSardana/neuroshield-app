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

const SttRequestSchema = z.object({
  audio_base64: z.string().min(1, "Audio data is required"),
  language_code: z.string().default("en-IN"),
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
  description: "Transcribes audio to text using Sarvam's Saarika STT model.",
  request: {
    body: {
      content: { "application/json": { schema: SttRequestSchema } },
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
    const { audio_base64, language_code } = c.req.valid("json");

    // Convert base64 to Blob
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
    pa: [
      "ਮੈਂ ਸਮਝ ਗਿਆ। ਮੈਂ ਤੁਹਾਡੀ ਕਿਵੇਂ ਹੋਰ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ?",
      "ਇਹ ਦਿਲਚਸਪ ਹੈ। ਇਸ ਬਾਰੇ ਹੋਰ ਦੱਸੋ।",
      "ਮੈਂ ਮਦਦ ਲਈ ਇੱਥੇ ਹਾਂ। ਤੁਸੀਂ ਕੀ ਜਾਣਨਾ ਚਾਹੁੰਦੇ ਹੋ?",
    ],
    mr: [
      "मला समजले। मी तुम्हाला आणखी कशी मदत करू शकतो?",
      "हे रोचक आहे। याबद्दल अधिक सांगा।",
      "मी मदतीसाठी येथे आहे। तुम्हाला काय जाणून आहे?",
    ],
    gu: [
      "હું સમજી ગયો। હું તમને વધુ કેવી રીતે મદદ કરી શકું?",
      "આ રસપ્રદ છે। આ વિશે વધુ કહો।",
      "હું મદદ માટે અહીં છું. તમે શું જાણવા માંગો છો?",
    ],
    kn: [
      "ನಾನು ಅರ್ಥಮಾಡಿಕೊಂಡೆ. ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
      "ಇದು ಆಸಕ್ತಿಕರವಾಗಿದೆ. ಇದರ ಬಗ್ಗೆ ಹೆಚ್ಚು ಹೇಳಿ.",
      "ನಾನು ಸಹಾಯಕ್ಕಾಗಿ ಇಲ್ಲಿದ್ದೇನೆ. ನೀವು ಏನು ತಿಳಿಯಬೇಕು?",
    ],
    ml: [
      "ഞാൻ മനസ്സിലാക്കി. ഞാൻ നിങ്ങളെ കൂടുതൽ എങ്ങനെ സഹായിക്കാം?",
      "ഇത് രസകരമാണ്. ഇതിനെ കുറിച്ച് കൂടുതൽ പറയൂ.",
      "ഞാൻ സഹായത്തിനായി ഇവിടെ ഉണ്ട്. നിങ്ങൾ എന്താണ് അറിയാൻ ആഗ്രഹിക്കുന്നത്?",
    ],
    or: [
      "ମୁଁ ବୁଝିଲି। ମୁଁ ଆପଣଙ୍କୁ ଆଉ କିପରି ସାହାଯ୍ୟ କରିପାରିବି?",
      "ଏହା ଆକର୍ଷଣୀୟ। ଏ ବିଷୟରେ ଆଉ କୁହନ୍ତୁ।",
      "ମୁଁ ସାହାଯ୍ୟ ପାଇଁ ଏଠାରେ ଅଛି। ଆପଣ କ'ଣ ଜାଣିବାକୁ ଚାହୁଁଛନ୍ତି?",
    ],
    ne: [
      "मलाई बुझियो। म तपाईंलाई अझै कसरी सहयोग गर्न सक्छु?",
      "यो रोचक छ। यसबारे थप भन्नुहोस्।",
      "म सहयोगको लागि यहाँ छु। तपाईंले के जान्न चाहनुहुन्छ?",
    ],
  };

  const langResponses = responses[lang] || responses.en;
  const response = langResponses[Math.floor(Math.random() * langResponses.length)];

  return c.json({ response });
});

export default app;
