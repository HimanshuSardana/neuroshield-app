import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../../../context/ThemeContext";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { getPatient, PatientTest } from "../../../lib/api";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatRelative(iso: string | null): string {
  if (!iso) return "No tests taken yet";
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const day = 24 * 60 * 60 * 1000;
  if (diff < 60 * 1000) return "Just now";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))} minutes ago`;
  if (diff < day) return `${Math.floor(diff / (60 * 60 * 1000))} hours ago`;
  if (diff < 7 * day) return `${Math.floor(diff / day)} days ago`;
  return formatDate(iso);
}

export default function PatientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [lastTestAt, setLastTestAt] = useState<string | null>(null);
  const [tests, setTests] = useState<PatientTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await getPatient(id);
    if (res.error) {
      setError(res.error);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    const data = res.data;
    if (data) {
      setName(data.patient.name);
      setPhone(data.patient.phone);
      setLastTestAt(data.lastTestAt);
      setTests(data.tests);
    }
    setLoading(false);
    setRefreshing(false);
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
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
          {name || "Patient"}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={load}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {error ? (
          <View style={{ alignItems: "center", paddingTop: 60 }}>
            <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.textTertiary} />
            <Text style={{ fontSize: 15, color: colors.textSecondary, marginTop: 12, textAlign: "center" }}>
              {error}
            </Text>
          </View>
        ) : (
          <>
            {/* Patient card */}
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: 16,
                marginBottom: 20,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: colors.primaryLight,
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 12,
                  }}
                >
                  <MaterialCommunityIcons name="account" size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>{name}</Text>
                  <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>{phone}</Text>
                </View>
              </View>
            </View>

            {/* Last test card */}
            <View
              style={{
                backgroundColor: colors.primary,
                borderRadius: 20,
                padding: 24,
                marginBottom: 24,
              }}
            >
              <Text style={{ fontSize: 13, color: colors.primaryLight, marginBottom: 8 }}>
                Last Test Taken
              </Text>
              <Text style={{ fontSize: 30, fontWeight: "700", color: "#FFFFFF" }}>
                {lastTestAt ? formatDate(lastTestAt) : "—"}
              </Text>
              <Text style={{ fontSize: 13, color: colors.primaryLight, marginTop: 8 }}>
                {formatRelative(lastTestAt)}
              </Text>
            </View>

            {/* Recent tests */}
            <Text
              style={{
                fontSize: 13,
                fontWeight: "600",
                color: colors.textSecondary,
                textTransform: "uppercase",
                letterSpacing: 1,
                marginBottom: 12,
              }}
            >
              Recent Tests
            </Text>

            {tests.length === 0 ? (
              <View
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 16,
                  padding: 24,
                  alignItems: "center",
                }}
              >
                <MaterialCommunityIcons name="calendar-blank" size={32} color={colors.textTertiary} />
                <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 8 }}>
                  No tests recorded yet
                </Text>
              </View>
            ) : (
              <FlatList
                data={tests}
                keyExtractor={(item) => item.id}
                scrollEnabled={false}
                renderItem={({ item }) => (
                  <View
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
                        width: 40,
                        height: 40,
                        borderRadius: 12,
                        backgroundColor: colors.primaryLight,
                        alignItems: "center",
                        justifyContent: "center",
                        marginRight: 14,
                      }}
                    >
                      <MaterialCommunityIcons name="brain" size={20} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>
                        {formatDate(item.takenAt)}
                      </Text>
                      <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>
                        {formatTime(item.takenAt)}
                      </Text>
                    </View>
                  </View>
                )}
              />
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
