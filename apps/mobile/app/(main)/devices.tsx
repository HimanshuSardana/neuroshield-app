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
  AudioPlayer,
} from "expo-audio";
import Microphone from "iconsax-react-native/dist/cjs/Microphone";
import MicrophoneSlash from "iconsax-react-native/dist/cjs/MicrophoneSlash";
import { useLanguage } from "../../context/LanguageContext";
import { speechToText, textToSpeech, streamChat, LANGUAGES } from "../../lib/sarvam";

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
  const playerRef = useRef<AudioPlayer | null>(null);
  const preparedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const streamCleanupRef = useRef<(() => void) | null>(null);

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

  const playAudio = async (uri: string): Promise<void> => {
    return new Promise((resolve) => {
      try {
        const player = createAudioPlayer(uri);
        playerRef.current = player;
        isPlayingRef.current = true;

        // Wait for load then play
        const checkReady = setInterval(() => {
          if (player.isLoaded) {
            clearInterval(checkReady);
            player.play();

            // Check for completion
            const checkDone = setInterval(() => {
              if (!isPlayingRef.current || !playerRef.current) {
                clearInterval(checkDone);
                resolve();
                return;
              }
              // Audio finished when not playing and we've progressed
              if (player.isLoaded && !player.playing && player.currentTime > 0 && player.duration > 0) {
                clearInterval(checkDone);
                isPlayingRef.current = false;
                try { player.remove(); } catch (e) {}
                playerRef.current = null;
                setState("idle");
                resolve();
              }
            }, 50);
          }
        }, 50);

        // Timeout fallback - stop after 30 seconds
        setTimeout(() => {
          if (isPlayingRef.current) {
            clearInterval(checkReady);
            isPlayingRef.current = false;
            try { player.remove(); } catch (e) {}
            playerRef.current = null;
            setState("idle");
            resolve();
          }
        }, 30000);
      } catch (err) {
        console.log("Playback error:", err);
        isPlayingRef.current = false;
        playerRef.current = null;
        setState("idle");
        resolve();
      }
    });
  };

  const startRecording = useCallback(async () => {
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        Alert.alert("Permission Required", "Please grant microphone access.");
        return;
      }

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

      // Transcribe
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

      // Stream response
      setState("speaking");
      const agentMessageId = (Date.now() + 1).toString();

      // Add empty agent message
      setMessages((prev) => [
        ...prev,
        { id: agentMessageId, role: "agent", text: "" },
      ]);

      let responseText = "";

      // Use streaming
      streamCleanupRef.current = streamChat(
        userText,
        language,
        // onChunk
        (chunk) => {
          responseText += chunk;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === agentMessageId ? { ...msg, text: responseText } : msg
            )
          );
        },
        // onDone
        async () => {
          streamCleanupRef.current = null;

          if (!responseText) {
            setState("idle");
            return;
          }

          // TTS
          const ttsResult = await textToSpeech(responseText, language);

          if (ttsResult.error) {
            console.log("TTS Error:", ttsResult.error);
            setState("idle");
            return;
          }

          if (ttsResult.audioUri) {
            await playAudio(ttsResult.audioUri);
          } else {
            setState("idle");
          }
        },
        // onError
        (error) => {
          streamCleanupRef.current = null;
          Alert.alert("Error", error);
          setState("idle");
        }
      );
    } catch (err) {
      console.log("Error:", err);
      Alert.alert("Error", "Something went wrong.");
      setState("idle");
    }
  }, [language, recorder, recorderState]);

  const handlePressIn = () => {
    // Stop current streaming
    if (streamCleanupRef.current) {
      streamCleanupRef.current();
      streamCleanupRef.current = null;
    }

    // Stop current playback
    if (state === "speaking" && isPlayingRef.current) {
      isPlayingRef.current = false;
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch (e) {}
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
              {msg.text || "..."}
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
          {state === "speaking" && "🔊 Agent is speaking... Tap to stop"}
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
