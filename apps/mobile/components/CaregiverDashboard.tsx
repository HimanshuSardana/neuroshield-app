import React, { useState, useCallback } from "react";
import { View, Text, FlatList, Pressable, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getPatients, PatientSummary } from "../lib/api";

function formatRelative(iso: string | null): string {
  if (!iso) return "No tests yet";
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const day = 24 * 60 * 60 * 1000;
  if (diff < 60 * 1000) return "Just now";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))}m ago`;
  if (diff < day) return `${Math.floor(diff / (60 * 60 * 1000))}h ago`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`;
  return new Date(iso).toLocaleDateString();
}

function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function CaregiverDashboard() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await getPatients();
    if (res.error) {
      setError(res.error);
      setLoading(false);
      return;
    }
    setPatients(res.data?.patients ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const renderItem = ({ item }: { item: PatientSummary }) => (
    <Pressable
      onPress={() => router.push(`/(main)/patients/${item.id}`)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.surface,
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
      }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.primaryLight,
          alignItems: "center",
          justifyContent: "center",
          marginRight: 14,
        }}
      >
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.primary }}>
          {initials(item.name)}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{item.name}</Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>{item.phone}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
          <MaterialCommunityIcons
            name="calendar-check"
            size={14}
            color={item.lastTestAt ? colors.primary : colors.textTertiary}
            style={{ marginRight: 6 }}
          />
          <Text
            style={{
              fontSize: 13,
              color: item.lastTestAt ? colors.textSecondary : colors.textTertiary,
            }}
          >
            {item.lastTestAt ? `Last test: ${formatRelative(item.lastTestAt)}` : "No tests yet"}
          </Text>
        </View>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textTertiary} />
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 20,
        }}
      >
        <View>
          <Text style={{ fontSize: 14, color: colors.textSecondary }}>Caregiver Dashboard</Text>
          <Text style={{ fontSize: 24, fontWeight: "700", color: colors.text, marginTop: 2 }}>
            {user?.name || "Caregiver"}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/(main)/patients/add")}
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.primary,
            borderRadius: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
          }}
        >
          <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontWeight: "600", marginLeft: 6 }}>Add Patient</Text>
        </Pressable>
      </View>

      {/* Section Title */}
      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
        <Text
          style={{
            fontSize: 13,
            fontWeight: "600",
            color: colors.textSecondary,
            textTransform: "uppercase",
            letterSpacing: 1,
          }}
        >
          Your Patients
        </Text>
      </View>

      {/* List */}
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 }}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.textTertiary} />
          <Text style={{ fontSize: 15, color: colors.textSecondary, marginTop: 12, textAlign: "center" }}>
            {error}
          </Text>
        </View>
      ) : patients.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40 }}>
          <MaterialCommunityIcons name="account-group-outline" size={56} color={colors.textTertiary} />
          <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text, marginTop: 16 }}>
            No patients linked yet
          </Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 8, textAlign: "center" }}>
            Tap “Add Patient” and enter their pairing code to start monitoring.
          </Text>
          <Pressable
            onPress={() => router.push("/(main)/patients/add")}
            style={{
              marginTop: 20,
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.primary,
              borderRadius: 12,
              paddingVertical: 12,
              paddingHorizontal: 20,
            }}
          >
            <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", fontWeight: "600", marginLeft: 6 }}>Add Patient</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={patients}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        />
      )}
    </SafeAreaView>
  );
}
