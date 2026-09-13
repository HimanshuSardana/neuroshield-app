import React, { useState, useCallback } from "react";
import { View, Text, FlatList, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTheme } from "../../../context/ThemeContext";

export interface PairedDevice {
  id: string;
  name: string;
  pairedAt: number;
}

const STORAGE_KEY = "neuroshield_paired_devices";

async function loadDevices(): Promise<PairedDevice[]> {
  const json = await AsyncStorage.getItem(STORAGE_KEY);
  return json ? JSON.parse(json) : [];
}

async function saveDevices(devices: PairedDevice[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
}

export default function DevicesScreen() {
  const { colors } = useTheme();
  const [devices, setDevices] = useState<PairedDevice[]>([]);

  // Reload whenever the screen gains focus so a device paired on the
  // Scan screen shows up immediately (no app reload needed).
  useFocusEffect(
    useCallback(() => {
      loadDevices().then(setDevices);
    }, [])
  );

  const removeDevice = async (id: string) => {
    const updated = devices.filter((d) => d.id !== id);
    setDevices(updated);
    await saveDevices(updated);
  };

  const renderItem = ({ item }: { item: PairedDevice }) => (
    <Pressable
      style={[styles.card, { backgroundColor: colors.surface }]}
      onPress={() => router.push(`/(main)/devices/${item.id}`)}
    >
      <View style={[styles.cardIcon, { backgroundColor: colors.primaryLight }]}>
        <MaterialCommunityIcons name="bluetooth" size={28} color={colors.primary} />
      </View>
      <View style={styles.cardInfo}>
        <Text style={[styles.cardName, { color: colors.text }]}>{item.name}</Text>
        <Text style={[styles.cardId, { color: colors.textTertiary }]}>{item.id}</Text>
        <Text style={[styles.cardDate, { color: colors.textSecondary }]}>
          Paired {new Date(item.pairedAt).toLocaleDateString()}
        </Text>
      </View>
      <Pressable
        style={styles.deleteBtn}
        onPress={() => removeDevice(item.id)}
        hitSlop={12}
      >
        <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.danger} />
      </Pressable>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Devices</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Your paired NeuroShield devices</Text>
        </View>
        <Pressable
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/(main)/devices/pair")}
        >
          <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Device List */}
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="bluetooth-off" size={48} color={colors.textTertiary} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No devices paired</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
              Tap the + button to scan and pair a NeuroShield device
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 14, marginTop: 4 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: "600" },
  cardId: { fontSize: 12, marginTop: 2 },
  cardDate: { fontSize: 12, marginTop: 2 },
  deleteBtn: { padding: 8 },
  emptyState: { alignItems: "center", paddingTop: 100 },
  emptyTitle: { fontSize: 18, fontWeight: "600", marginTop: 16 },
  emptySubtitle: { fontSize: 14, marginTop: 8, textAlign: "center", paddingHorizontal: 40 },
});
