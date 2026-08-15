import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { login } from "../../lib/api";
import PhoneInput from "../../components/PhoneInput";

export default function LoginScreen() {
  const [phone, setPhone] = useState("+91");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!phone.startsWith("+") || phone.length < 10) {
      Alert.alert("Error", "Please enter a valid phone number");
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

          {/* Phone Input with Country Code */}
          <View style={{ marginBottom: 32 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#404040", marginBottom: 8 }}>
              Phone Number
            </Text>
            <PhoneInput
              value={phone}
              onChangeText={setPhone}
              placeholder="98765 43210"
              autoFocus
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
                <MaterialCommunityIcons name="arrow-right" size={20} color="#FFFFFF" />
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
