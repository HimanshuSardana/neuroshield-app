import React from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Bluetooth from "iconsax-react-native/dist/cjs/Bluetooth";
import BatteryFull from "iconsax-react-native/dist/cjs/BatteryFull";
import Wifi from "iconsax-react-native/dist/cjs/Wifi";

export default function DevicesScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFB" }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}>
          <Text style={{ fontSize: 22, fontWeight: "700", color: "#262626" }}>Devices</Text>
          <Text style={{ fontSize: 14, color: "#737373", marginTop: 4 }}>Manage your connected devices</Text>
        </View>

        {/* Connected Device Card */}
        <View
          style={{
            marginHorizontal: 20,
            backgroundColor: "#FFFFFF",
            borderRadius: 20,
            padding: 20,
            marginBottom: 20,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 2,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                backgroundColor: "#F0FDFA",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 14,
              }}
            >
              <Bluetooth size={28} color="#0D9488" variant="Bold" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>NeuroShield Pro</Text>
              <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#22C55E", marginRight: 6 }} />
                <Text style={{ fontSize: 13, color: "#22C55E", fontWeight: "500" }}>Connected</Text>
              </View>
            </View>
          </View>

          {/* Device Stats */}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1, backgroundColor: "#F8FAFB", borderRadius: 12, padding: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                <BatteryFull size={16} color="#22C55E" />
                <Text style={{ fontSize: 12, color: "#737373", marginLeft: 6 }}>Battery</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>87%</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: "#F8FAFB", borderRadius: 12, padding: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                <Wifi size={16} color="#0D9488" />
                <Text style={{ fontSize: 12, color: "#737373", marginLeft: 6 }}>Signal</Text>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "600", color: "#262626" }}>Strong</Text>
            </View>
          </View>
        </View>

        {/* Add Device Button */}
        <View style={{ paddingHorizontal: 20 }}>
          <Pressable
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              alignItems: "center",
              borderWidth: 2,
              borderColor: "#E5E5E5",
              borderStyle: "dashed",
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: "#F5F5F5",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 24, color: "#737373" }}>+</Text>
            </View>
            <Text style={{ fontSize: 15, fontWeight: "600", color: "#404040" }}>Add New Device</Text>
            <Text style={{ fontSize: 13, color: "#737373", marginTop: 4 }}>Pair a new NeuroShield device</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
