import React, { useState, useEffect } from "react";
import { View, Text, FlatList, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Bluetooth2 from "iconsax-react-native/dist/cjs/Bluetooth2";
import Add from "iconsax-react-native/dist/cjs/Add";
import Trash from "iconsax-react-native/dist/cjs/Trash";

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
  const [devices, setDevices] = useState<PairedDevice[]>([]);

  useEffect(() => {
    loadDevices().then(setDevices);
  }, []);

  const removeDevice = async (id: string) => {
    const updated = devices.filter((d) => d.id !== id);
    setDevices(updated);
    await saveDevices(updated);
  };

  const renderItem = ({ item }: { item: PairedDevice }) => (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/(main)/devices/${item.id}`)}
    >
      <View style={styles.cardIcon}>
        <Bluetooth2 size={28} color="#0D9488" variant="Linear" />
      </View>
      <View style={styles.cardInfo}>
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardId}>{item.id}</Text>
        <Text style={styles.cardDate}>
          Paired {new Date(item.pairedAt).toLocaleDateString()}
        </Text>
      </View>
      <Pressable
        style={styles.deleteBtn}
        onPress={() => removeDevice(item.id)}
        hitSlop={12}
      >
        <Trash size={20} color="#EF4444" variant="Linear" />
      </Pressable>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Devices</Text>
          <Text style={styles.subtitle}>Your paired NeuroShield devices</Text>
        </View>
        <Pressable
          style={styles.addBtn}
          onPress={() => router.push("/(main)/devices/pair")}
        >
          <Add size={24} color="#FFFFFF" variant="Bold" />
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
            <Bluetooth2 size={48} color="#D1D5DB" variant="Linear" />
            <Text style={styles.emptyTitle}>No devices paired</Text>
            <Text style={styles.emptySubtitle}>
              Tap the + button to scan and pair a NeuroShield device
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFB" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: { fontSize: 22, fontWeight: "700", color: "#262626" },
  subtitle: { fontSize: 14, color: "#737373", marginTop: 4 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#0D9488",
    alignItems: "center",
    justifyContent: "center",
  },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F0FDFA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 16, fontWeight: "600", color: "#262626" },
  cardId: { fontSize: 12, color: "#9CA3AF", marginTop: 2 },
  cardDate: { fontSize: 12, color: "#737373", marginTop: 2 },
  deleteBtn: { padding: 8 },
  emptyState: { alignItems: "center", paddingTop: 100 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: "#262626", marginTop: 16 },
  emptySubtitle: { fontSize: 14, color: "#737373", marginTop: 8, textAlign: "center", paddingHorizontal: 40 },
});
