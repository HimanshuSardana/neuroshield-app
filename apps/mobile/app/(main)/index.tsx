import React from "react";
import { View, Text, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import { useNavigation } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function MainIndex() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFB" }}>
      {/* Header */}
      <View
        style={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 24,
        }}
      >
        <Text style={{ fontSize: 14, color: "#737373" }}>{greeting} 👋</Text>
        <Text
          style={{
            fontSize: 28,
            fontWeight: "700",
            color: "#262626",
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
            backgroundColor: "#0D9488",
            borderRadius: 20,
            padding: 24,
          }}
        >
          <Text style={{ fontSize: 13, color: "#99F6E4", marginBottom: 8 }}>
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
          <Text style={{ fontSize: 13, color: "#CCFBF1", marginTop: 8 }}>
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
            color: "#737373",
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
            backgroundColor: "#FFFFFF",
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
              backgroundColor: "#F0FDFA",
              alignItems: "center",
              justifyContent: "center",
              marginRight: 14,
            }}
          >
            <MaterialCommunityIcons name="bluetooth" size={24} color="#0D9488" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>
              Connect Device
            </Text>
            <Text style={{ fontSize: 13, color: "#737373", marginTop: 2 }}>
              Pair your NeuroShield headset
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#D1D5DB" />
        </Pressable>

        {/* Secondary Actions Row */}
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Pressable
            style={{
              flex: 1,
              backgroundColor: "#FFFFFF",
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
                backgroundColor: "#FEF3C7",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <MaterialCommunityIcons name="chart-line" size={20} color="#F59E0B" />
            </View>
            <Text
              style={{
                fontSize: 13,
                fontWeight: "500",
                color: "#404040",
                textAlign: "center",
              }}
            >
              Reports
            </Text>
          </Pressable>

          <Pressable
            style={{
              flex: 1,
              backgroundColor: "#FFFFFF",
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
                backgroundColor: "#FEE2E2",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 10,
              }}
            >
              <MaterialCommunityIcons name="heart-pulse" size={20} color="#EF4444" />
            </View>
            <Text
              style={{
                fontSize: 13,
                fontWeight: "500",
                color: "#404040",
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
