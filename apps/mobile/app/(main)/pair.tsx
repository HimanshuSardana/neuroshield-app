import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  Pressable,
  Alert,
  ActivityIndicator,
  StyleSheet,
  Platform,
  PermissionsAndroid,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { BleManager, Device } from "react-native-ble-plx";
import Bluetooth from "iconsax-react-native/dist/cjs/Bluetooth";
import Bluetooth2 from "iconsax-react-native/dist/cjs/Bluetooth2";
import TickCircle from "iconsax-react-native/dist/cjs/TickCircle";
import Refresh from "iconsax-react-native/dist/cjs/Refresh";

// NeuroShield manufacturer data constants (must match firmware)
const NEUROSHIELD_COMPANY_ID = 0x4e53;
const NEUROSHIELD_DEVICE_NAME = "NeuroShield Sense";

// BleManager is created lazily - native module not available at import time
let bleManager: BleManager | null = null;
function getManager(): BleManager {
  if (!bleManager) {
    bleManager = new BleManager();
  }
  return bleManager;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Check if the advertisement contains our manufacturer-specific data */
function isNeuroShield(device: Device): boolean {
  if (device.name === NEUROSHIELD_DEVICE_NAME) return true;

  // Also check manufacturer data raw bytes
  const manufData = device.manufacturerData;
  if (!manufData) return false;

  // Manufacturer data starts with 2-byte company ID (little-endian)
  if (manufData.length < 2) return false;
  const companyId = manufData.charCodeAt(0) | (manufData.charCodeAt(1) << 8);
  return companyId === NEUROSHIELD_COMPANY_ID;
}

let requestingPermissions = false;

/** Request BLE permissions on Android (checks first, only requests if needed) */
async function requestPermissions(): Promise<boolean> {
  console.log("[Perm] requestPermissions called");

  if (requestingPermissions) {
    console.log("[Perm] Already requesting, skipping");
    return false;
  }
  requestingPermissions = true;
  console.log("[Perm] Lock acquired");

  try {
    console.log("[Perm] Platform.OS:", Platform.OS);

    if (Platform.OS !== "android") {
      console.log("[Perm] Not Android, returning true");
      return true;
    }

    const apiLevel = Platform.Version;
    console.log("[Perm] Android API level:", apiLevel);

    if (apiLevel < 31) {
      console.log("[Perm] Pre-Android 12 path");
      const alreadyGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      console.log("[Perm] ACCESS_FINE_LOCATION already granted:", alreadyGranted);
      if (alreadyGranted) return true;

      console.log("[Perm] Requesting ACCESS_FINE_LOCATION...");
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      console.log("[Perm] ACCESS_FINE_LOCATION result:", granted);
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }

    console.log("[Perm] Android 12+ path");

    const scanOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN);
    const connectOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    const locationOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    console.log("[Perm] scan:", scanOk, "connect:", connectOk, "location:", locationOk);

    if (scanOk && connectOk && locationOk) {
      console.log("[Perm] All already granted");
      return true;
    }

    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ]);
    console.log("[Perm] Results:", JSON.stringify(results));

    const allGranted = Object.values(results).every(
      (v) => v === PermissionsAndroid.RESULTS.GRANTED
    );
    console.log("[Perm] All granted:", allGranted);
    return allGranted;
  } finally {
    requestingPermissions = false;
    console.log("[Perm] Lock released");
  }
}

// ── Component ────────────────────────────────────────────────────────────────

export default function PairScreen() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [scanning, setScanning] = useState(false);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const [connectedId, setConnectedId] = useState<string | null>(null);

  const startScan = useCallback(async () => {
    console.log("[Pair] =======================================");
    console.log("[Pair] Scan button pressed at", new Date().toISOString());

    try {
      setRequestingPerm(true);
      console.log("[Pair] Calling requestPermissions...");
      const hasPermission = await requestPermissions();
      setRequestingPerm(false);
      console.log("[Pair] requestPermissions returned:", hasPermission);

      if (!hasPermission) {
        console.log("[Pair] Permissions denied, showing alert");
        Alert.alert(
          "Permission Required",
          "Bluetooth and location permissions are needed. Please enable them in app settings.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Open Settings",
              onPress: () => {
                if (Platform.OS === "android") {
                  Linking.openSettings();
                }
              },
            },
          ]
        );
        return;
      }

      console.log("[Pair] Permissions OK, clearing devices and starting scan");
      setDevices([]);
      setScanning(true);

      console.log("[Pair] Checking BLE manager state...");
      const state = await getManager().state();
      console.log("[Pair] BLE state:", state);

      if (state !== "PoweredOn") {
        console.log("[Pair] BLE not powered on, showing alert");
        Alert.alert(
          "Bluetooth Off",
          "Please enable Bluetooth and Location Services in your phone settings."
        );
        setScanning(false);
        return;
      }

      console.log("[Pair] Starting BLE scan...");
      getManager().startDeviceScan(null, null, (error, device) => {
        if (error) {
          console.error("BLE Scan ERROR:", JSON.stringify(error));
          Alert.alert("Scan Error", error.message || "Unknown error");
          setScanning(false);
          return;
        }

        if (device) {
          console.log("Found device:", {
            name: device.name,
            id: device.id,
            manufacturerData: device.manufacturerData,
            isNeuroShield: isNeuroShield(device),
          });

          setDevices((prev) => {
            if (prev.some((d) => d.id === device.id)) return prev;
            return [...prev, device];
          });
        }
      });

      // Stop scan after 15 seconds
      setTimeout(() => {
        console.log("[Pair] Scan timeout - stopping");
        getManager().stopDeviceScan();
        setScanning(false);
      }, 15000);
    } catch (err) {
      console.error("[Pair] Unexpected error:", err);
      Alert.alert("Error", "Something went wrong.");
      setScanning(false);
    }
  }, []);

  // Start scanning on mount
  useEffect(() => {
    startScan();
    return () => {
      getManager().stopDeviceScan();
    };
  }, [startScan]);

  const handleConnect = async (device: Device) => {
    try {
      setScanning(false);
      getManager().stopDeviceScan();

      Alert.alert("Connecting", `Connecting to ${device.name || device.id}...`);

      const connected = await device.connect();
      setConnectedId(connected.id);

      Alert.alert(
        "Connected",
        `Successfully connected to ${connected.name || connected.id}`
      );

      await connected.discoverAllServicesAndCharacteristics();
      console.log("Services:", await connected.services());
    } catch (error) {
      console.log("Connection error:", error);
      Alert.alert("Error", "Failed to connect to device.");
      setConnectedId(null);
    }
  };

  const handleDisconnect = async (device: Device) => {
    try {
      await device.cancelConnection();
      setConnectedId(null);
      Alert.alert("Disconnected", "Device disconnected.");
    } catch (error) {
      console.log("Disconnect error:", error);
    }
  };

  const renderItem = ({ item }: { item: Device }) => {
    const isConnected = connectedId === item.id;
    const isNeuro = isNeuroShield(item);
    const rssi = item.rssi != null ? `${item.rssi} dBm` : "Unknown";

    return (
      <Pressable
        style={[styles.deviceCard, isConnected && styles.deviceCardConnected]}
        onPress={() =>
          isConnected ? handleDisconnect(item) : handleConnect(item)
        }
      >
        <View style={styles.deviceIcon}>
          {isConnected ? (
            <TickCircle size={28} color="#0D9488" variant="Bold" />
          ) : (
            <Bluetooth2 size={28} color={isNeuro ? "#0D9488" : "#737373"} variant="Linear" />
          )}
        </View>

        <View style={styles.deviceInfo}>
          <Text style={styles.deviceName}>
            {item.name || "Unknown Device"}
            {isNeuro ? " ✓" : ""}
          </Text>
          <Text style={styles.deviceId}>{item.id}</Text>
          <Text style={styles.deviceRssi}>Signal: {rssi}</Text>
        </View>

        <View style={styles.deviceAction}>
          <Text
            style={[
              styles.actionText,
              isConnected ? styles.disconnectText : styles.connectText,
            ]}
          >
            {isConnected ? "Disconnect" : "Pair"}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Pair Device</Text>
        <Text style={styles.subtitle}>
          Scan for NeuroShield Sense devices
        </Text>
        {devices.length > 0 && (
          <Text style={styles.deviceCount}>
            {devices.length} device{devices.length !== 1 ? "s" : ""} found
          </Text>
        )}
      </View>

      {/* Device List */}
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {scanning ? (
              <>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={styles.emptyText}>Scanning for devices...</Text>
              </>
            ) : (
              <>
                <Bluetooth size={48} color="#D1D5DB" variant="Linear" />
                <Text style={styles.emptyText}>
                  {devices.length === 0
                    ? "No devices found"
                    : "Pull down to scan again"}
                </Text>
              </>
            )}
          </View>
        }
      />

      {/* Scan Button */}
      <View style={styles.footer}>
        <Pressable
          style={[styles.scanButton, (scanning || requestingPerm) && styles.scanButtonActive]}
          onPress={() => {
            if (!scanning && !requestingPerm) startScan();
          }}
          disabled={scanning || requestingPerm}
        >
          {scanning || requestingPerm ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Refresh size={20} color="#FFFFFF" variant="Linear" />
          )}
          <Text style={styles.scanButtonText}>
            {requestingPerm ? "Requesting permissions..." : scanning ? "Scanning..." : "Scan Again"}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFB",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#262626",
  },
  subtitle: {
    fontSize: 14,
    color: "#737373",
    marginTop: 4,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  deviceCard: {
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
  deviceCardConnected: {
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#0D9488",
  },
  deviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#262626",
  },
  deviceId: {
    fontSize: 12,
    color: "#9CA3AF",
    marginTop: 2,
  },
  deviceRssi: {
    fontSize: 12,
    color: "#737373",
    marginTop: 2,
  },
  deviceAction: {
    marginLeft: 12,
  },
  actionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  connectText: {
    color: "#0D9488",
  },
  disconnectText: {
    color: "#EF4444",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyText: {
    fontSize: 15,
    color: "#737373",
    marginTop: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  scanButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0D9488",
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  scanButtonActive: {
    backgroundColor: "#14B8A6",
  },
  scanButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});
