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
import User from "iconsax-react-native/dist/cjs/User";
import People from "iconsax-react-native/dist/cjs/People";
import ArrowRight from "iconsax-react-native/dist/cjs/ArrowRight";
import { register } from "../../lib/api";

type Role = "patient" | "caregiver";

export default function SignupScreen() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [loading, setLoading] = useState(false);

  const formatPhone = (text: string) => {
    // Allow only digits and +
    const cleaned = text.replace(/[^0-9+]/g, "");
    // Auto-add +91 if user starts with 9/8/7/6
    if (/^[9876]/.test(cleaned) && !cleaned.startsWith("+")) {
      setPhone("+91" + cleaned);
    } else {
      setPhone(cleaned);
    }
  };

  const handleSignup = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Please enter your name");
      return;
    }
    if (!phone.startsWith("+") || phone.length < 10) {
      Alert.alert("Error", "Please enter a valid phone number with country code");
      return;
    }
    if (!role) {
      Alert.alert("Error", "Please select your role");
      return;
    }

    setLoading(true);
    const result = await register({ name: name.trim(), phone, role });
    setLoading(false);

    if (result.error) {
      Alert.alert("Error", result.error);
      return;
    }

    // Navigate to OTP verification
    router.push({
      pathname: "/(auth)/verify",
      params: { phone, flow: "register" },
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
              Create Account
            </Text>
            <Text style={{ fontSize: 16, color: "#737373", marginTop: 8 }}>
              Join NeuroShield and start your brain health journey
            </Text>
          </View>

          {/* Name Input */}
          <View style={{ marginBottom: 20 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#404040", marginBottom: 8 }}>
              Full Name
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Enter your name"
              placeholderTextColor="#A3A3A3"
              autoCapitalize="words"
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

          {/* Phone Input */}
          <View style={{ marginBottom: 24 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#404040", marginBottom: 8 }}>
              Phone Number
            </Text>
            <TextInput
              value={phone}
              onChangeText={formatPhone}
              placeholder="+91 98765 43210"
              placeholderTextColor="#A3A3A3"
              keyboardType="phone-pad"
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

          {/* Role Selection */}
          <View style={{ marginBottom: 32 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#404040", marginBottom: 12 }}>
              I am a...
            </Text>

            {/* Patient Card */}
            <Pressable
              onPress={() => setRole("patient")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                borderRadius: 16,
                borderWidth: 2,
                borderColor: role === "patient" ? "#0D9488" : "#E5E5E5",
                backgroundColor: role === "patient" ? "#F0FDFA" : "#FFFFFF",
                paddingHorizontal: 20,
                paddingVertical: 20,
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 12,
                  backgroundColor: role === "patient" ? "#CCFBF1" : "#F5F5F5",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 16,
                }}
              >
                <User size={28} color={role === "patient" ? "#0D9488" : "#A3A3A3"} variant="Bold" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>
                  I'm a Patient
                </Text>
                <Text style={{ fontSize: 14, color: "#737373", marginTop: 2 }}>
                  Track my own brain health
                </Text>
              </View>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: role === "patient" ? "#0D9488" : "#D4D4D4",
                  backgroundColor: role === "patient" ? "#0D9488" : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {role === "patient" && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#FFFFFF" }} />}
              </View>
            </Pressable>

            {/* Caregiver Card */}
            <Pressable
              onPress={() => setRole("caregiver")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                borderRadius: 16,
                borderWidth: 2,
                borderColor: role === "caregiver" ? "#0D9488" : "#E5E5E5",
                backgroundColor: role === "caregiver" ? "#F0FDFA" : "#FFFFFF",
                paddingHorizontal: 20,
                paddingVertical: 20,
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 12,
                  backgroundColor: role === "caregiver" ? "#CCFBF1" : "#F5F5F5",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 16,
                }}
              >
                <People size={28} color={role === "caregiver" ? "#0D9488" : "#A3A3A3"} variant="Bold" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>
                  I'm a Caregiver
                </Text>
                <Text style={{ fontSize: 14, color: "#737373", marginTop: 2 }}>
                  Monitor someone I care for
                </Text>
              </View>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 2,
                  borderColor: role === "caregiver" ? "#0D9488" : "#D4D4D4",
                  backgroundColor: role === "caregiver" ? "#0D9488" : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {role === "caregiver" && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: "#FFFFFF" }} />}
              </View>
            </Pressable>
          </View>

          {/* Sign Up Button */}
          <Pressable
            onPress={handleSignup}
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
                  Continue
                </Text>
                <ArrowRight size={20} color="#FFFFFF" variant="Bold" />
              </>
            )}
          </Pressable>

          {/* Login Link */}
          <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 24 }}>
            <Text style={{ fontSize: 15, color: "#737373" }}>Already have an account? </Text>
            <Pressable onPress={() => router.push("/(auth)/login")}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#0D9488" }}>Log In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
