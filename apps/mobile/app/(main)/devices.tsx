import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  Animated,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  createAudioPlayer,
} from "expo-audio";
import Microphone from "iconsax-react-native/dist/cjs/Microphone";
import MicrophoneSlash from "iconsax-react-native/dist/cjs/MicrophoneSlash";
import { useLanguage } from "../../context/LanguageContext";
import { speechToText, textToSpeech, generateResponse, LANGUAGES } from "../../lib/sarvam";

type AgentState = "idle" | "recording" | "processing" | "speaking";

interface Message {
  id: string;
  role: "user" | "agent";
  text: string;
}

export default function NeuroScreen() {
  const { language } = useLanguage();
  const [state, setState] = useState<AgentState>("idle");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "agent",
      text: "Hello! I'm your NeuroShield AI assistant. Press and hold the mic button to speak.",
    },
  ]);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const playerRef = useRef<any>(null);
  const preparedRef = useRef(false);
  const intervalsRef = useRef<{ waitForLoad?: NodeJS.Timeout; checkPlayback?: NodeJS.Timeout }>({});

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);

  const startPulse = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const stopPulse = () => {
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);
  };

  const startRecording = useCallback(async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert("Permission Required", "Please grant microphone access.");
        return;
      }

      // Only prepare if not already prepared and not recording
      if (!preparedRef.current && !recorderState.isRecording) {
        await recorder.prepareToRecordAsync();
        preparedRef.current = true;
      }

      recorder.record();
      setState("recording");
      startPulse();
    } catch (err) {
      console.log("Recording error:", err);
      Alert.alert("Error", "Failed to start recording.");
    }
  }, [recorder, recorderState]);

  const stopRecording = useCallback(async () => {
    stopPulse();

    if (!recorderState.isRecording) {
      setState("idle");
      return;
    }

    setState("processing");

    try {
      await recorder.stop();
      const uri = recorder.uri;
      preparedRef.current = false;

      if (!uri) {
        setState("idle");
        return;
      }

      // Transcribe with backend STT
      const sttResult = await speechToText(uri, language);

      if (sttResult.error) {
        Alert.alert("Error", sttResult.error);
        setState("idle");
        return;
      }

      const userText = sttResult.text || "I couldn't understand that.";

      // Add user message
      const userMessage: Message = {
        id: Date.now().toString(),
        role: "user",
        text: userText,
      };
      setMessages((prev) => [...prev, userMessage]);

      // Generate response via backend
      const responseResult = await generateResponse(userText, language);
      const responseText = responseResult.text || "I'm not sure how to respond.";

      // Add agent message
      const agentMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "agent",
        text: responseText,
      };
      setMessages((prev) => [...prev, agentMessage]);

      // Speak response via backend TTS
      setState("speaking");
      const ttsResult = await textToSpeech(responseText, language);

      if (ttsResult.error) {
        console.log("TTS Error:", ttsResult.error);
        setState("idle");
        return;
      }

      if (ttsResult.audioUri) {
        console.log("[TTS] Playing audio from:", ttsResult.audioUri);
        const player = createAudioPlayer(ttsResult.audioUri);
        playerRef.current = player;

        // Clear any existing intervals
        if (intervalsRef.current.waitForLoad) clearInterval(intervalsRef.current.waitForLoad);
        if (intervalsRef.current.checkPlayback) clearInterval(intervalsRef.current.checkPlayback);

        // Wait for player to load before playing
        intervalsRef.current.waitForLoad = setInterval(() => {
          if (player.isLoaded) {
            clearInterval(intervalsRef.current.waitForLoad);
            console.log("[TTS] Audio loaded, playing...");
            player.play();
          }
        }, 50);

        // Poll for completion
        intervalsRef.current.checkPlayback = setInterval(() => {
          if (!playerRef.current) {
            clearInterval(intervalsRef.current.checkPlayback);
            return;
          }
          // Check if audio finished playing
          if (player.isLoaded && !player.playing && player.currentTime >= player.duration - 0.1) {
            clearInterval(intervalsRef.current.checkPlayback);
            console.log("[TTS] Playback finished");
            setState("idle");
            playerRef.current = null;
          }
        }, 200);
      } else {
        setState("idle");
      }
    } catch (err) {
      console.log("Error:", err);
      Alert.alert("Error", "Something went wrong.");
      setState("idle");
    }
  }, [language, recorder, recorderState]);

  const handlePressIn = () => {
    if (state === "speaking") {
      // Stop speaking
      if (playerRef.current) {
        playerRef.current.stop();
        playerRef.current.release();
        playerRef.current = null;
      }
    }
    startRecording();
  };

  const handlePressOut = () => {
    if (state === "recording") {
      stopRecording();
    }
  };

  const languageName = LANGUAGES.find((l) => l.code === language)?.name || "English";

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFB" }}>
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 }}>
        <Text style={{ fontSize: 22, fontWeight: "700", color: "#262626" }}>Neuro</Text>
        <Text style={{ fontSize: 14, color: "#737373", marginTop: 4 }}>
          AI Voice Agent • {languageName}
        </Text>
      </View>

      {/* Messages */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((msg) => (
          <View
            key={msg.id}
            style={{
              alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
              backgroundColor: msg.role === "user" ? "#0D9488" : "#FFFFFF",
              borderRadius: 20,
              borderBottomLeftRadius: msg.role === "agent" ? 4 : 20,
              borderBottomRightRadius: msg.role === "user" ? 4 : 20,
              paddingHorizontal: 16,
              paddingVertical: 12,
              marginBottom: 12,
              maxWidth: "85%",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.05,
              shadowRadius: 4,
              elevation: 1,
            }}
          >
            <Text
              style={{
                fontSize: 15,
                color: msg.role === "user" ? "#FFFFFF" : "#262626",
                lineHeight: 22,
              }}
            >
              {msg.text}
            </Text>
          </View>
        ))}
      </ScrollView>

      {/* Push to Talk Button */}
      <View style={{ alignItems: "center", paddingBottom: 40, paddingHorizontal: 20 }}>
        {/* State Label */}
        <Text
          style={{
            fontSize: 13,
            fontWeight: "500",
            color: state === "recording" ? "#EF4444" : state === "processing" ? "#F59E0B" : state === "speaking" ? "#0D9488" : "#737373",
            marginBottom: 16,
          }}
        >
          {state === "recording" && "🔴 Listening... Release to send"}
          {state === "processing" && "⏳ Processing..."}
          {state === "speaking" && "🔊 Agent is speaking..."}
          {state === "idle" && "Press and hold to speak"}
        </Text>

        {/* Mic Button */}
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={state === "processing"}
        >
          <Animated.View
            style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              backgroundColor: state === "recording" ? "#FEE2E2" : state === "speaking" ? "#F0FDFA" : "#0D9488",
              alignItems: "center",
              justifyContent: "center",
              transform: [{ scale: state === "recording" ? pulseAnim : 1 }],
              shadowColor: state === "recording" ? "#EF4444" : "#0D9488",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
            }}
          >
            {state === "processing" ? (
              <ActivityIndicator size="large" color="#FFFFFF" />
            ) : state === "recording" ? (
              <MicrophoneSlash size={32} color="#EF4444" variant="Bold" />
            ) : (
              <Microphone size={32} color="#FFFFFF" variant="Bold" />
            )}
          </Animated.View>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
