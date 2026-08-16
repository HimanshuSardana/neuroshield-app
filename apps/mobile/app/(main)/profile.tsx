import React, { useState, useCallback, useRef, useEffect } from "react";
import { View, Text, ScrollView, Pressable, FlatList, TextInput, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { LANGUAGES } from "../../lib/sarvam";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";

const API_BASE = "http://172.17.134.30:3001";
export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { isDark, colors, setTheme, theme } = useTheme();

  const languageSheetRef = useRef<BottomSheetModal>(null);
  const themeSheetRef = useRef<BottomSheetModal>(null);
  const reminderSheetRef = useRef<BottomSheetModal>(null);

  const [reminderPhone, setReminderPhone] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [isCalling, setIsCalling] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);

  const currentLanguage = LANGUAGES.find((l) => l.code === language);
  const currentLanguage = LANGUAGES.find((l) => l.code === language);

  const handleLogout = async () => {
    await logout();
    router.replace("/(auth)/login");
  };

  const menuItems = [
    {
      icon: "phone" as const,
      label: "Test Call",
      subtitle: "Place a test call via Bluetooth",
      color: colors.primaryLight,
      iconColor: colors.primary,
      onPress: () => handleTestCall(),
    },
    {
      icon: "clock-outline" as const,
      label: "Schedule Reminder",
      subtitle: "Set up automated reminder calls",
      color: colors.infoLight,
      iconColor: colors.info,
      onPress: () => reminderSheetRef.current?.present(),
    },
    {
      icon: "translate" as const,
      label: "Voice Language",
      subtitle: currentLanguage?.name || "English",
      color: colors.infoLight,
      iconColor: colors.info,
      onPress: () => languageSheetRef.current?.present(),
    },
    {
      icon: "theme-light-dark" as const,
      label: "Appearance",
      subtitle: theme === "system" ? "Follow system" : theme === "dark" ? "Dark" : "Light",
      color: colors.warningLight,
      iconColor: colors.warning,
      onPress: () => themeSheetRef.current?.present(),
    },
    {
      icon: "bell-outline" as const,
      label: "Notifications",
      subtitle: "Alert preferences",
      color: colors.warningLight,
      iconColor: colors.warning,
      onPress: () => {},
    },
    {
      icon: "shield-check" as const,
      label: "Privacy & Security",
      subtitle: "Data protection",
      color: colors.dangerLight,
      iconColor: colors.danger,
      onPress: () => {},
    },
  ];

  const handleTestCall = async () => {
    if (!user?.phone) {
      Alert.alert("Error", "No phone number found for your account.");
      return;
    }

    setIsCalling(true);
    try {
      const res = await fetch(`${API_BASE}/calls/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: user.phone }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert("Call Initiated", data.message);
      } else {
        Alert.alert("Error", data.error || "Failed to place call");
      }
    } catch (err) {
      Alert.alert("Error", "Could not reach the call service.");
    } finally {
      setIsCalling(false);
    }
  };

  const handleScheduleReminder = async () => {
    if (!reminderPhone || !reminderTime) {
      Alert.alert("Error", "Please enter phone number and time.");
      return;
    }

    setIsScheduling(true);
    try {
      const res = await fetch(`${API_BASE}/calls/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: reminderPhone,
          scheduledAt: new Date(reminderTime).toISOString(),
          message: reminderMessage || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert("Scheduled", "Reminder call has been scheduled.");
        reminderSheetRef.current?.dismiss();
        setReminderPhone("");
        setReminderTime("");
        setReminderMessage("");
      } else {
        Alert.alert("Error", data.error || "Failed to schedule");
      }
    } catch (err) {
      Alert.alert("Error", "Could not reach the call service.");
    } finally {
      setIsScheduling(false);
    }
  };

  const themeOptions = [
    { value: "system" as const, label: "Follow System", icon: "cellphone" as const },
    { value: "light" as const, label: "Light", icon: "weather-sunny" as const },
    { value: "dark" as const, label: "Dark", icon: "weather-night" as const },
  ];

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={1} disappearsOnIndex={0} />
    ),
    []
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 }}>
          <Text style={{ fontSize: 22, fontWeight: "700", color: colors.text }}>Settings</Text>
        </View>

        {/* Profile Card */}
        <View
          style={{
            marginHorizontal: 20,
            backgroundColor: colors.surface,
            borderRadius: 20,
            padding: 20,
            marginBottom: 24,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: colors.primaryLight,
                alignItems: "center",
                justifyContent: "center",
                marginRight: 16,
              }}
            >
              <MaterialCommunityIcons name="account" size={32} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>{user?.name || "User"}</Text>
              <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 2 }}>{user?.phone || ""}</Text>
              <View
                style={{
                  backgroundColor: user?.role === "caregiver" ? colors.infoLight : colors.primaryLight,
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
                    color: user?.role === "caregiver" ? colors.info : colors.primary,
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
                backgroundColor: colors.surface,
                borderRadius: 16,
                padding: 16,
                marginBottom: 12,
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
                <MaterialCommunityIcons name={item.icon} size={22} color={item.iconColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{item.label}</Text>
                <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2 }}>{item.subtitle}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={16} color={colors.textTertiary} />
            </Pressable>
          ))}
        </View>

        {/* Logout Button */}
        <View style={{ paddingHorizontal: 20 }}>
          <Pressable
            onPress={handleLogout}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: colors.dangerLight,
            }}
          >
            <MaterialCommunityIcons name="logout" size={20} color={colors.danger} />
            <Text style={{ fontSize: 15, fontWeight: "600", color: colors.danger, marginLeft: 10 }}>Log Out</Text>
          </Pressable>
        </View>

        {/* Version */}
        <View style={{ alignItems: "center", marginTop: 24 }}>
          <Text style={{ fontSize: 12, color: colors.textTertiary }}>NeuroShield v1.0.0</Text>
        </View>
      </ScrollView>

      {/* Theme Bottom Sheet */}
      <BottomSheetModal
        ref={themeSheetRef}
        snapPoints={["30%"]}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.surface }}
        handleIndicatorStyle={{ backgroundColor: colors.border }}
      >
        <BottomSheetView style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>Appearance</Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 4 }}>
              Choose your preferred theme
            </Text>
          </View>

          {themeOptions.map((option) => (
            <Pressable
              key={option.value}
              onPress={() => {
                setTheme(option.value);
                themeSheetRef.current?.dismiss();
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 20,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                backgroundColor: theme === option.value ? colors.primaryLight : "transparent",
              }}
            >
              <MaterialCommunityIcons
                name={option.icon}
                size={22}
                color={theme === option.value ? colors.primary : colors.text}
                style={{ marginRight: 14 }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "500", color: colors.text }}>
                  {option.label}
                </Text>
              </View>
              {theme === option.value && (
                <MaterialCommunityIcons name="check" size={18} color={colors.primary} />
              )}
            </Pressable>
          ))}
        </BottomSheetView>
      </BottomSheetModal>

      {/* Language Bottom Sheet */}
      <BottomSheetModal
        ref={languageSheetRef}
        snapPoints={["50%"]}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.surface }}
        handleIndicatorStyle={{ backgroundColor: colors.border }}
      >
        <BottomSheetScrollView style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>Voice Language</Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 4 }}>
              Select language for voice interactions
            </Text>
          </View>

          {LANGUAGES.map((item) => (
            <Pressable
              key={item.code}
              onPress={() => {
                setLanguage(item.code);
                languageSheetRef.current?.dismiss();
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 20,
                paddingVertical: 14,
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
                backgroundColor: language === item.code ? colors.primaryLight : "transparent",
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "500", color: colors.text }}>
                  {item.name}
                </Text>
                <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 2 }}>
                  {item.nativeName}
                </Text>
              </View>
              {language === item.code && (
                <MaterialCommunityIcons name="check" size={18} color={colors.primary} />
              )}
            </Pressable>
          ))}
        </BottomSheetScrollView>
      </BottomSheetModal>

      {/* Reminder Call Bottom Sheet */}
      <BottomSheetModal
        ref={reminderSheetRef}
        snapPoints={["60%"]}
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: colors.surface }}
        handleIndicatorStyle={{ backgroundColor: colors.border }}
      >
        <BottomSheetScrollView style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: "600", color: colors.text }}>Schedule Reminder Call</Text>
            <Text style={{ fontSize: 14, color: colors.textSecondary, marginTop: 4 }}>
              Set up an automated reminder call
            </Text>
          </View>

          <View style={{ paddingHorizontal: 20, gap: 16 }}>
            <View>
              <Text style={{ fontSize: 13, fontWeight: "500", color: colors.textSecondary, marginBottom: 6 }}>
                Phone Number
              </Text>
              <TextInput
                style={{
                  backgroundColor: colors.surfaceSecondary,
                  borderRadius: 12,
                  padding: 14,
                  fontSize: 16,
                  color: colors.text,
                }}
                placeholder="+919876543210"
                placeholderTextColor={colors.textTertiary}
                value={reminderPhone}
                onChangeText={setReminderPhone}
                keyboardType="phone-pad"
              />
            </View>

            <View>
              <Text style={{ fontSize: 13, fontWeight: "500", color: colors.textSecondary, marginBottom: 6 }}>
                Date & Time
              </Text>
              <TextInput
                style={{
                  backgroundColor: colors.surfaceSecondary,
                  borderRadius: 12,
                  padding: 14,
                  fontSize: 16,
                  color: colors.text,
                }}
                placeholder="2024-12-25T09:00:00"
                placeholderTextColor={colors.textTertiary}
                value={reminderTime}
                onChangeText={setReminderTime}
              />
            </View>

            <View>
              <Text style={{ fontSize: 13, fontWeight: "500", color: colors.textSecondary, marginBottom: 6 }}>
                Message (optional)
              </Text>
              <TextInput
                style={{
                  backgroundColor: colors.surfaceSecondary,
                  borderRadius: 12,
                  padding: 14,
                  fontSize: 16,
                  color: colors.text,
                }}
                placeholder="Time to take your medication"
                placeholderTextColor={colors.textTertiary}
                value={reminderMessage}
                onChangeText={setReminderMessage}
              />
            </View>

            <Pressable
              onPress={handleScheduleReminder}
              disabled={isScheduling}
              style={{
                backgroundColor: colors.primary,
                borderRadius: 12,
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                opacity: isScheduling ? 0.7 : 1,
              }}
            >
              {isScheduling ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <MaterialCommunityIcons name="clock-check" size={20} color="#FFFFFF" />
              )}
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#FFFFFF", marginLeft: 8 }}>
                {isScheduling ? "Scheduling..." : "Schedule Reminder"}
              </Text>
            </Pressable>
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
