import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  Alert,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Device } from "react-native-ble-plx";
import Bluetooth from "iconsax-react-native/dist/cjs/Bluetooth";
import Bluetooth2 from "iconsax-react-native/dist/cjs/Bluetooth2";
import ArrowLeft from "iconsax-react-native/dist/cjs/ArrowLeft";
import {
  getManager,
  isNeuroShield,
  requestPermissions,
  NEUROSHIELD_DEVICE_NAME,
} from "../../../lib/ble";
import { PairedDevice } from "./index";

const STORAGE_KEY = "neuroshield_paired_devices";

export default function PairScreen() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [scanning, setScanning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const startScan = useCallback(async () => {
    try {
      const hasPermission = await requestPermissions();
      if (!hasPermission) {
        Alert.alert("Permission Required", "Bluetooth and location permissions are needed.");
        return;
      }

      setDevices([]);
      setScanning(true);

      const state = await getManager().state();
      if (state !== "PoweredOn") {
        Alert.alert("Bluetooth Off", "Please enable Bluetooth in your phone settings.");
        setScanning(false);
        return;
      }

      getManager().startDeviceScan(null, null, (error, device) => {
        if (error) {
          console.error("Scan error:", error);
          setScanning(false);
          return;
        }

        if (device && isNeuroShield(device)) {
          setDevices((prev) => {
            if (prev.some((d) => d.id === device.id)) return prev;
            return [...prev, device];
          });
        }
      });

      setTimeout(() => {
        getManager().stopDeviceScan();
        setScanning(false);
      }, 15000);
    } catch (err) {
      console.error("Scan error:", err);
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    startScan();
    return () => {
      getManager().stopDeviceScan();
    };
  }, [startScan]);

  const handlePair = async (device: Device) => {
    try {
      getManager().stopDeviceScan();
      setScanning(false);

      Alert.alert("Pairing", `Connecting to ${device.name || device.id}...`);

      const connected = await device.connect();
      await connected.discoverAllServicesAndCharacteristics();

      // Save to storage
      const existing = await AsyncStorage.getItem(STORAGE_KEY);
      const paired: PairedDevice[] = existing ? JSON.parse(existing) : [];
      if (!paired.some((d) => d.id === device.id)) {
        paired.push({
          id: device.id,
          name: device.name || NEUROSHIELD_DEVICE_NAME,
          pairedAt: Date.now(),
        });
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(paired));
      }

      // Disconnect after pairing (we'll reconnect when needed)
      await connected.cancelConnection();

      Alert.alert("Paired", `${device.name || device.id} has been paired.`, [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      console.error("Pair error:", error);
      Alert.alert("Error", "Failed to pair device.");
    }
  };

  const renderItem = ({ item }: { item: Device }) => (
    <Pressable style={styles.card} onPress={() => handlePair(item)}>
      <View style={styles.cardIcon}>
        <Bluetooth2 size={28} color="#0D9488" variant="Linear" />
      </View>
      <View style={styles.cardInfo}>
        <Text style={styles.cardName}>{item.name || "Unknown Device"}</Text>
        <Text style={styles.cardId}>{item.id}</Text>
        <Text style={styles.cardRssi}>
          Signal: {item.rssi != null ? `${item.rssi} dBm` : "Unknown"}
        </Text>
      </View>
      <Text style={styles.pairBtn}>Pair</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <ArrowLeft size={24} color="#262626" variant="Linear" />
        </Pressable>
        <Text style={styles.title}>Scan</Text>
        <View style={{ width: 24 }} />
      </View>

      <Text style={styles.subtitle}>
        Scanning for NeuroShield Sense devices...
      </Text>

      {/* Device List */}
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || scanning}
            onRefresh={() => {
              if (!scanning) {
                setRefreshing(true);
                startScan().finally(() => setRefreshing(false));
              }
            }}
            colors={["#0D9488"]}
            tintColor="#0D9488"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {scanning ? (
              <>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={styles.emptyText}>Scanning...</Text>
              </>
            ) : (
              <>
                <Bluetooth size={48} color="#D1D5DB" variant="Linear" />
                <Text style={styles.emptyText}>No devices found</Text>
              </>
            )}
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
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: { fontSize: 18, fontWeight: "600", color: "#262626" },
  subtitle: { fontSize: 14, color: "#737373", paddingHorizontal: 20, paddingBottom: 12 },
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
  cardRssi: { fontSize: 12, color: "#737373", marginTop: 2 },
  pairBtn: { fontSize: 14, fontWeight: "600", color: "#0D9488" },
  emptyState: { alignItems: "center", paddingTop: 80 },
  emptyText: { fontSize: 15, color: "#737373", marginTop: 16 },
});
