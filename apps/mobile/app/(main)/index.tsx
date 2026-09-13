import React, { useState, useCallback } from "react";
import { View, Text, Pressable, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import CaregiverDashboard from "../../components/CaregiverDashboard";
import { getTests, TestSession } from "../../lib/api";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const day = 24 * 60 * 60 * 1000;
  if (diff < 60 * 1000) return "Just now";
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / (60 * 1000))}m ago`;
  if (diff < day) return `${Math.floor(diff / (60 * 60 * 1000))}h ago`;
  if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`;
  return formatDate(iso);
}

export default function MainIndex() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [tests, setTests] = useState<TestSession[]>([]);

  useFocusEffect(
    useCallback(() => {
      getTests().then((res) => {
        if (res.data) setTests(res.data.tests);
      });
    }, [])
  );

  const lastTest = tests[0] ?? null;

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  })();

  // Caregivers get a different dashboard (patient list + add patient).
  if (user?.role === "caregiver") {
    return <CaregiverDashboard />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 }}>
        <Text style={{ fontSize: 14, color: colors.textSecondary }}>{greeting} 👋</Text>
        <Text style={{ fontSize: 28, fontWeight: "700", color: colors.text, marginTop: 4 }}>
          {user?.name || "User"}
        </Text>
      </View>

      {/* Last Test Card */}
      <View style={{ paddingHorizontal: 20, marginBottom: 32 }}>
        <View style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 24 }}>
          <Text style={{ fontSize: 13, color: colors.primaryLight, marginBottom: 8 }}>
            Last Test
          </Text>
          {lastTest ? (
            <>
              <Text style={{ fontSize: 28, fontWeight: "700", color: "#FFFFFF" }}>
                {formatDate(lastTest.takenAt)}
              </Text>
              <Text style={{ fontSize: 13, color: colors.primaryLight, marginTop: 8 }}>
                {formatRelative(lastTest.takenAt)}
              </Text>
            </>
          ) : (
            <>
              <Text style={{ fontSize: 28, fontWeight: "700", color: "#FFFFFF" }}>—</Text>
              <Text style={{ fontSize: 13, color: colors.primaryLight, marginTop: 8 }}>
                No tests recorded yet
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Quick Actions */}
      <View style={{ paddingHorizontal: 20, marginBottom: 32 }}>
        <Text
          style={{
            fontSize: 13,
            fontWeight: "600",
            color: colors.textSecondary,
            textTransform: "uppercase",
            letterSpacing: 1,
            marginBottom: 16,
          }}
        >
          Quick Actions
        </Text>

        <Pressable
          onPress={() => navigation.navigate("(main)", { screen: "devices" })}
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface,
            borderRadius: 16,
            padding: 16,
          }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              backgroundColor: colors.primaryLight,
              alignItems: "center",
              justifyContent: "center",
              marginRight: 14,
            }}
          >
            <MaterialCommunityIcons name="bluetooth" size={24} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
              Connect Device
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>
              Pair your NeuroShield headset
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textTertiary} />
        </Pressable>
      </View>

      {/* Recent Tests */}
      <View style={{ paddingHorizontal: 20, flex: 1 }}>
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
            <Text style={{ fontSize: 13, color: colors.textTertiary, marginTop: 4, textAlign: "center" }}>
              Connect your device and run a session to see results here.
            </Text>
          </View>
        ) : (
          <FlatList
            data={tests}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: colors.surface,
                  borderRadius: 16,
                  padding: 16,
                  marginBottom: 10,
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
                    {formatRelative(item.takenAt)}
                  </Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}
