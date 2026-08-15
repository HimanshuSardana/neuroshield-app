import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, Modal, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { LANGUAGES } from "../../lib/sarvam";
import { MaterialCommunityIcons } from "@expo/vector-icons";

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);

  const currentLanguage = LANGUAGES.find((l) => l.code === language);

  const handleLogout = async () => {
    await logout();
    router.replace("/(auth)/login");
  };

  const menuItems = [
    {
      icon: "translate" as const,
      label: "Voice Language",
      subtitle: currentLanguage?.name || "English",
      color: "#DBEAFE",
      onPress: () => setShowLanguagePicker(true),
    },
    {
      icon: "cog" as const,
      label: "Settings",
      subtitle: "App preferences",
      color: "#F3F4F6",
      onPress: () => {},
    },
    {
      icon: "bell-outline" as const,
      label: "Notifications",
      subtitle: "Alert preferences",
      color: "#FEF3C7",
      onPress: () => {},
    },
    {
      icon: "shield-check" as const,
      label: "Privacy & Security",
      subtitle: "Data protection",
      color: "#FEE2E2",
      onPress: () => {},
    },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F8FAFB" }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}>
          <Text style={{ fontSize: 22, fontWeight: "700", color: "#262626" }}>Settings</Text>
        </View>

        {/* Profile Card */}
        <View
          style={{
            marginHorizontal: 20,
            backgroundColor: "#FFFFFF",
            borderRadius: 20,
            padding: 20,
            marginBottom: 24,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 2,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: "#CCFBF1",
                alignItems: "center",
                justifyContent: "center",
                marginRight: 16,
              }}
            >
              <MaterialCommunityIcons name="account" size={32} color="#0D9488" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: "#262626" }}>{user?.name || "User"}</Text>
              <Text style={{ fontSize: 14, color: "#737373", marginTop: 2 }}>{user?.phone || ""}</Text>
              <View
                style={{
                  backgroundColor: user?.role === "caregiver" ? "#EFF6FF" : "#F0FDF4",
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 12,
                  alignSelf: "flex-start",
                  marginTop: 8,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: user?.role === "caregiver" ? "#2563EB" : "#16A34A",
                  }}
                >
                  {user?.role === "caregiver" ? "Caregiver" : "Patient"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
          {menuItems.map((item, index) => (
            <Pressable
              key={index}
              onPress={item.onPress}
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
                  backgroundColor: item.color,
                  alignItems: "center",
                  justifyContent: "center",
                  marginRight: 14,
                }}
              >
                <MaterialCommunityIcons name={item.icon} size={22} color="#404040" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: "#262626" }}>{item.label}</Text>
                <Text style={{ fontSize: 13, color: "#737373", marginTop: 2 }}>{item.subtitle}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={16} color="#D1D5DB" />
            </Pressable>
          ))}
        </View>

        {/* Logout Button */}
        <View style={{ paddingHorizontal: 20 }}>
          <Pressable
            onPress={handleLogout}
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: "#FEE2E2",
            }}
          >
            <MaterialCommunityIcons name="logout" size={20} color="#EF4444" />
            <Text style={{ fontSize: 15, fontWeight: "600", color: "#EF4444", marginLeft: 10 }}>Log Out</Text>
          </Pressable>
        </View>

        {/* Version */}
        <View style={{ alignItems: "center", marginTop: 24 }}>
          <Text style={{ fontSize: 12, color: "#A3A3A3" }}>NeuroShield v1.0.0</Text>
        </View>
      </ScrollView>

      {/* Language Picker Modal */}
      <Modal visible={showLanguagePicker} transparent animationType="slide">
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
          onPress={() => setShowLanguagePicker(false)}
        >
          <View
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              backgroundColor: "#FFFFFF",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              maxHeight: "70%",
              paddingTop: 20,
            }}
          >
            {/* Handle */}
            <View style={{ alignItems: "center", paddingBottom: 16 }}>
              <View style={{ width: 40, height: 5, borderRadius: 2.5, backgroundColor: "#D1D5DB" }} />
            </View>

            <View style={{ paddingHorizontal: 20, marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: "#262626" }}>Voice Language</Text>
              <Text style={{ fontSize: 14, color: "#737373", marginTop: 4 }}>
                Select language for voice interactions
              </Text>
            </View>

            <FlatList
              data={LANGUAGES}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setLanguage(item.code);
                    setShowLanguagePicker(false);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 20,
                    paddingVertical: 14,
                    borderBottomWidth: 1,
                    borderBottomColor: "#F5F5F5",
                    backgroundColor: language === item.code ? "#F0FDFA" : "#FFFFFF",
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: "500", color: "#262626" }}>
                      {item.name}
                    </Text>
                    <Text style={{ fontSize: 14, color: "#737373", marginTop: 2 }}>
                      {item.nativeName}
                    </Text>
                  </View>
                  {language === item.code && (
                    <MaterialCommunityIcons name="check" size={18} color="#0D9488" />
                  )}
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
