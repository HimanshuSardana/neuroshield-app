import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { verifyOtp } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";

export default function VerifyScreen() {
  const { phone, flow } = useLocalSearchParams<{ phone: string; flow: string }>();
  const { login: authLogin } = useAuth();
  const [code, setCode] = useState(["", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);

  // Auto-focus first input
  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  const handleCodeChange = (text: string, index: number) => {
    // Only allow digits
    const digit = text.replace(/[^0-9]/g, "").slice(-1);
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);

    // Auto-advance to next input
    if (digit && index < 3) {
      inputs.current[index + 1]?.focus();
    }

    // Auto-submit when all 4 digits entered
    if (digit && index === 3) {
      const fullCode = newCode.join("");
      if (fullCode.length === 4) {
        handleVerify(fullCode);
      }
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    // Handle backspace
    if (key === "Backspace" && !code[index] && index > 0) {
      const newCode = [...code];
      newCode[index - 1] = "";
      setCode(newCode);
      inputs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (otpCode?: string) => {
    const finalCode = otpCode || code.join("");

    if (finalCode.length !== 4) {
      Alert.alert("Error", "Please enter the 4-digit OTP");
      return;
    }

    if (!phone) {
      Alert.alert("Error", "Phone number not found. Please go back.");
      return;
    }

    setLoading(true);
    const result = await verifyOtp(phone, finalCode);
    setLoading(false);

    if (result.error) {
      Alert.alert("Error", result.error);
      setCode(["", "", "", ""]);
      inputs.current[0]?.focus();
      return;
    }

    // Save auth state
    if (result.data) {
      await authLogin(result.data.user, result.data.token);
      router.replace("/(main)");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 20 }}>
          {/* Header */}
          <View style={{ alignItems: "center", marginBottom: 48 }}>
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: "#F0FDFA",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 24,
              }}
            >
              <MaterialCommunityIcons name="shield-check" size={40} color="#0D9488" />
            </View>
            <Text style={{ fontSize: 24, fontWeight: "700", color: "#262626", textAlign: "center" }}>
              Verify Your Number
            </Text>
            <Text style={{ fontSize: 15, color: "#737373", marginTop: 8, textAlign: "center" }}>
              We sent a 4-digit code to{"\n"}
              <Text style={{ fontWeight: "600", color: "#404040" }}>{phone}</Text>
            </Text>
          </View>

          {/* OTP Inputs */}
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, marginBottom: 32 }}>
            {code.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => { inputs.current[index] = ref; }}
                value={digit}
                onChangeText={(text) => handleCodeChange(text, index)}
                onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
                keyboardType="number-pad"
                maxLength={1}
                selectTextOnFocus
                style={{
                  width: 64,
                  height: 72,
                  borderRadius: 16,
                  backgroundColor: digit ? "#F0FDFA" : "#F5F5F5",
                  borderWidth: 2,
                  borderColor: digit ? "#0D9488" : "#E5E5E5",
                  fontSize: 28,
                  fontWeight: "700",
                  color: "#262626",
                  textAlign: "center",
                }}
              />
            ))}
          </View>

          {/* Verify Button */}
          <Pressable
            onPress={() => handleVerify()}
            disabled={loading || code.join("").length !== 4}
            style={{
              backgroundColor: loading || code.join("").length !== 4 ? "#D1D5DB" : "#0D9488",
              borderRadius: 16,
              paddingVertical: 18,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={{ fontSize: 18, fontWeight: "600", color: "#FFFFFF" }}>
                Verify
              </Text>
            )}
          </Pressable>

          {/* Hint */}
          <View style={{ alignItems: "center", marginTop: 32 }}>
            <Text style={{ fontSize: 14, color: "#A3A3A3" }}>
              For demo, use OTP: 0000
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
