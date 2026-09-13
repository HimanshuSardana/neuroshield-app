import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "../../../context/ThemeContext";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { linkPatient } from "../../../lib/api";

export default function AddPatientScreen() {
  const { colors } = useTheme();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLink = async () => {
    const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (normalized.length < 4) {
      Alert.alert("Error", "Please enter the patient's pairing code.");
      return;
    }

    setLoading(true);
    const res = await linkPatient(normalized);
    setLoading(false);

    if (res.error) {
      Alert.alert("Could not link", res.error);
      return;
    }

    Alert.alert("Patient Linked", `${res.data?.patient.name} has been added to your patients.`, [
      { text: "OK", onPress: () => router.back() },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 12,
          }}
        >
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
          <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginLeft: 12 }}>
            Add Patient
          </Text>
        </View>

        <View style={{ paddingHorizontal: 24, paddingTop: 16 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: colors.primaryLight,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 20,
            }}
          >
            <MaterialCommunityIcons name="account-plus" size={32} color={colors.primary} />
          </View>

          <Text style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>
            Link a patient
          </Text>
          <Text style={{ fontSize: 15, color: colors.textSecondary, marginTop: 8, lineHeight: 22 }}>
            Ask the patient to open Settings and share their pairing code. Enter it below to start
            monitoring their brain-health tests.
          </Text>

          <View style={{ marginTop: 28 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 8 }}>
              Pairing Code
            </Text>
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder="e.g. K7M2P9XQ"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
              maxLength={12}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 12,
                padding: 16,
                fontSize: 22,
                fontWeight: "700",
                color: colors.text,
                letterSpacing: 4,
                textAlign: "center",
                borderWidth: 1,
                borderColor: colors.border,
              }}
            />
          </View>

          <Pressable
            onPress={handleLink}
            disabled={loading}
            style={{
              backgroundColor: loading ? colors.primaryLight : colors.primary,
              borderRadius: 14,
              paddingVertical: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              marginTop: 28,
              opacity: loading ? 0.8 : 1,
            }}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <MaterialCommunityIcons name="link" size={20} color="#FFFFFF" />
                <Text style={{ color: "#FFFFFF", fontWeight: "600", fontSize: 16, marginLeft: 8 }}>
                  Link Patient
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
