import React from "react";
import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function MainIndex() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const navigation = useNavigation<any>();

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 24,
        }}
      >
        <Text style={{ fontSize: 14, color: colors.textSecondary }}>{greeting} 👋</Text>
        <Text
          style={{
            fontSize: 28,
            fontWeight: "700",
            color: colors.text,
            marginTop: 4,
          }}
        >
          {user?.name || "User"}
        </Text>
      </View>

      {/* Status Card */}
      <View style={{ paddingHorizontal: 20, marginBottom: 32 }}>
        <View
          style={{
            backgroundColor: colors.primary,
            borderRadius: 20,
            padding: 24,
          }}
        >
          <Text style={{ fontSize: 13, color: colors.primaryLight, marginBottom: 8 }}>
            Brain Health Score
          </Text>
          <Text
            style={{
              fontSize: 56,
              fontWeight: "700",
              color: "#FFFFFF",
              lineHeight: 60,
            }}
          >
            85
          </Text>
          <Text style={{ fontSize: 13, color: colors.primaryLight, marginTop: 8 }}>
            +5 from last week
          </Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={{ paddingHorizontal: 20 }}>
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

        {/* Primary Action */}
        <Pressable
          onPress={() => navigation.navigate("(main)", { screen: "devices" })}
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

        {/* Secondary Actions Row */}
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Pressable
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: 16,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: colors.warningLight,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <MaterialCommunityIcons name="chart-line" size={20} color={colors.warning} />
            </View>
            <Text
              style={{
                fontSize: 13,
                fontWeight: "500",
                color: colors.text,
                textAlign: "center",
              }}
            >
              Reports
            </Text>
          </Pressable>

          <Pressable
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: 16,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: colors.dangerLight,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <MaterialCommunityIcons name="heart-pulse" size={20} color={colors.danger} />
            </View>
            <Text
              style={{
                fontSize: 13,
                fontWeight: "500",
                color: colors.text,
                textAlign: "center",
              }}
            >
              Health
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}
