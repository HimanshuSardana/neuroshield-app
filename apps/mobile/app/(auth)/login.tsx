import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import ArrowRight from "iconsax-react-native/dist/cjs/ArrowRight";
import { login } from "../../lib/api";

export default function LoginScreen() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  const formatPhone = (text: string) => {
    const cleaned = text.replace(/[^0-9+]/g, "");
    if (/^[9876]/.test(cleaned) && !cleaned.startsWith("+")) {
      setPhone("+91" + cleaned);
    } else {
      setPhone(cleaned);
    }
  };

  const handleLogin = async () => {
    if (!phone.startsWith("+") || phone.length < 10) {
      Alert.alert("Error", "Please enter a valid phone number with country code");
      return;
    }

    setLoading(true);
    const result = await login(phone);
    setLoading(false);

    if (result.error) {
      Alert.alert("Error", result.error);
      return;
    }

    // Navigate to OTP verification
    router.push({
      pathname: "/(auth)/verify",
      params: { phone, flow: "login" },
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={{ marginBottom: 40 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: "#CCFBF1",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: "700", color: "#0D9488" }}>N</Text>
            </View>
            <Text style={{ fontSize: 28, fontWeight: "700", color: "#262626" }}>
              Welcome Back
            </Text>
            <Text style={{ fontSize: 16, color: "#737373", marginTop: 8 }}>
              Enter your phone number to continue
            </Text>
          </View>

          {/* Phone Input */}
          <View style={{ marginBottom: 32 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#404040", marginBottom: 8 }}>
              Phone Number
            </Text>
            <TextInput
              value={phone}
              onChangeText={formatPhone}
              placeholder="+91 98765 43210"
              placeholderTextColor="#A3A3A3"
              keyboardType="phone-pad"
              autoFocus
              style={{
                backgroundColor: "#F5F5F5",
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 16,
                fontSize: 16,
                color: "#262626",
                borderWidth: 1,
                borderColor: "#E5E5E5",
              }}
            />
          </View>

          {/* Login Button */}
          <Pressable
            onPress={handleLogin}
            disabled={loading}
            style={{
              backgroundColor: loading ? "#99F6E4" : "#0D9488",
              borderRadius: 16,
              paddingVertical: 18,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={{ fontSize: 18, fontWeight: "600", color: "#FFFFFF", marginRight: 8 }}>
                  Send OTP
                </Text>
                <ArrowRight size={20} color="#FFFFFF" variant="Bold" />
              </>
            )}
          </Pressable>

          {/* Sign Up Link */}
          <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 24 }}>
            <Text style={{ fontSize: 15, color: "#737373" }}>Don't have an account? </Text>
            <Pressable onPress={() => router.push("/(auth)/signup")}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#0D9488" }}>Sign Up</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
