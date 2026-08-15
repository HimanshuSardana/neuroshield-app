import React from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../../context/AuthContext";
import Notification from "iconsax-react-native/dist/cjs/Notification";
import ArrowRight2 from "iconsax-react-native/dist/cjs/ArrowRight2";
import Heart from "iconsax-react-native/dist/cjs/Heart";
import BatteryCharging from "iconsax-react-native/dist/cjs/BatteryCharging";
import Graph from "iconsax-react-native/dist/cjs/Graph";
import setting from "iconsax-react-native/dist/cjs/Setting";
import Logout from "iconsax-react-native/dist/cjs/Logout";
import { router } from "expo-router";

const { width: SCREEN_W } = Dimensions.get("window");

export default function MainIndex() {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    router.replace("/(auth)/login");
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFB" }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 20,
          }}
        >
          <View>
            <Text style={{ fontSize: 14, color: "#737373" }}>Good morning 👋</Text>
            <Text style={{ fontSize: 22, fontWeight: "700", color: "#262626", marginTop: 4 }}>
              {user?.name || "User"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#FFFFFF",
                alignItems: "center",
                justifyContent: "center",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.05,
                shadowRadius: 8,
                elevation: 2,
              }}
            >
              <Notification size={22} color="#404040" variant="Bulk" />
            </Pressable>
            <Pressable
              onPress={handleLogout}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "#FEF2F2",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Logout size={22} color="#EF4444" variant="Bulk" />
            </Pressable>
          </View>
        </View>

        {/* Role Badge */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          <View
            style={{
              backgroundColor: user?.role === "caregiver" ? "#EFF6FF" : "#F0FDF4",
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 20,
              alignSelf: "flex-start",
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "600",
                color: user?.role === "caregiver" ? "#2563EB" : "#16A34A",
              }}
            >
              {user?.role === "caregiver" ? "🏥 Caregiver" : "🩺 Patient"}
            </Text>
          </View>
        </View>

        {/* Status Card */}
        <View
          style={{
            marginHorizontal: 20,
            backgroundColor: "#0D9488",
            borderRadius: 20,
            padding: 24,
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, color: "#99F6E4", marginBottom: 4 }}>Brain Health Score</Text>
              <Text style={{ fontSize: 42, fontWeight: "700", color: "#FFFFFF" }}>85</Text>
              <Text style={{ fontSize: 14, color: "#CCFBF1", marginTop: 4 }}>+5 from last week</Text>
            </View>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: "rgba(255,255,255,0.2)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Graph size={28} color="#FFFFFF" variant="Bold" />
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626", marginBottom: 16 }}>
            Quick Actions
          </Text>
          <View style={{ flexDirection: "row", gap: 12 }}>
            {[
              { icon: Heart, label: "Health\nCheck", color: "#FEE2E2", iconColor: "#EF4444" },
              { icon: BatteryCharging, label: "Device\nStatus", color: "#FEF3C7", iconColor: "#F59E0B" },
              { icon: Graph, label: "View\nReports", color: "#DBEAFE", iconColor: "#3B82F6" },
            ].map((item, i) => (
              <Pressable
                key={i}
                style={{
                  flex: 1,
                  backgroundColor: "#FFFFFF",
                  borderRadius: 16,
                  padding: 16,
                  alignItems: "center",
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.05,
                  shadowRadius: 8,
                  elevation: 2,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: item.color,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 12,
                  }}
                >
                  <item.icon size={24} color={item.iconColor} variant="Bulk" />
                </View>
                <Text style={{ fontSize: 13, fontWeight: "500", color: "#404040", textAlign: "center" }}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Recent Activity */}
        <View style={{ paddingHorizontal: 20 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626", marginBottom: 16 }}>
            Recent Activity
          </Text>
          {[
            { title: "Daily Check-in", time: "Today, 9:00 AM", status: "Completed" },
            { title: "Brain Wave Analysis", time: "Yesterday", status: "Completed" },
            { title: "Device Sync", time: "2 days ago", status: "Completed" },
          ].map((item, i) => (
            <Pressable
              key={i}
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#FFFFFF",
                borderRadius: 16,
                padding: 16,
                marginBottom: 12,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.03,
                shadowRadius: 4,
                elevation: 1,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: "#F0FDF4",
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <Heart size={20} color="#0D9488" variant="Bulk" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: "#262626" }}>{item.title}</Text>
                <Text style={{ fontSize: 13, color: "#737373", marginTop: 2 }}>{item.time}</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: "500", color: "#0D9488" }}>{item.status}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
