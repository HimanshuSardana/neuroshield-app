import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Device, Characteristic } from "react-native-ble-plx";
import Svg, { Polyline } from "react-native-svg";
import ArrowLeft from "iconsax-react-native/dist/cjs/ArrowLeft";
import Play from "iconsax-react-native/dist/cjs/Play";
import {
  getManager,
  SERVICE_UUID,
  CHARACTERISTIC_UUID,
} from "../../../lib/ble";
import { PairedDevice } from "./index";

const SESSION_DURATION = 30; // seconds
const MAX_POINTS = 750; // 250 Hz × 3 seconds visible
const SCREEN_WIDTH = Dimensions.get("window").width;

type SessionState = "idle" | "connecting" | "ready" | "running" | "finished";

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [deviceInfo, setDeviceInfo] = useState<PairedDevice | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>("idle");
  const [timeLeft, setTimeLeft] = useState(SESSION_DURATION);
  const [dataPoints, setDataPoints] = useState<number[]>([]);

  const connectedDevice = useRef<Device | null>(null);
  const characteristicRef = useRef<Characteristic | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const dataRef = useRef<number[]>([]);

  // Load device info
  useEffect(() => {
    AsyncStorage.getItem("neuroshield_paired_devices").then((json) => {
      if (json) {
        const devices: PairedDevice[] = JSON.parse(json);
        const found = devices.find((d) => d.id === id);
        if (found) setDeviceInfo(found);
      }
    });
  }, [id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  const cleanup = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    try {
      if (characteristicRef.current) {
        await characteristicRef.current.cancelConnection();
      }
      if (connectedDevice.current) {
        await connectedDevice.current.cancelConnection();
      }
    } catch (e) {}
    connectedDevice.current = null;
    characteristicRef.current = null;
  };

  const startSession = async () => {
    try {
      setSessionState("connecting");

      // Scan for the specific device by ID
      const device = await new Promise<Device>((resolve, reject) => {
        const timeout = setTimeout(() => {
          getManager().stopDeviceScan();
          reject(new Error("Device not found. Make sure it's powered on and nearby."));
        }, 10000);

        getManager().startDeviceScan(null, null, (error, device) => {
          if (error) {
            clearTimeout(timeout);
            getManager().stopDeviceScan();
            reject(error);
            return;
          }
          if (device?.id === id) {
            clearTimeout(timeout);
            getManager().stopDeviceScan();
            resolve(device);
          }
        });
      });

      const connected = await device.connect();
      await connected.discoverAllServicesAndCharacteristics();
      connectedDevice.current = connected;

      // Find the characteristic
      const services = await connected.services();
      for (const service of services) {
        const chars = await service.characteristics();
        for (const char of chars) {
          if (char.uuid === CHARACTERISTIC_UUID) {
            characteristicRef.current = char;
            break;
          }
        }
        if (characteristicRef.current) break;
      }

      if (!characteristicRef.current) {
        throw new Error("Could not find EEG characteristic");
      }

      // Subscribe to notifications
      characteristicRef.current.monitor((error, char) => {
        if (error || !char?.value) return;

        // Decode 2-byte big-endian ADC value
        const raw = char.value;
        const value = (raw.charCodeAt(0) << 8) | raw.charCodeAt(1);

        dataRef.current.push(value);
        if (dataRef.current.length > MAX_POINTS) {
          dataRef.current = dataRef.current.slice(-MAX_POINTS);
        }
        setDataPoints([...dataRef.current]);
      });

      setSessionState("ready");
    } catch (error) {
      console.error("Connect error:", error);
      Alert.alert("Error", "Failed to connect to device.");
      setSessionState("idle");
    }
  };

  const beginRecording = () => {
    setSessionState("running");
    setTimeLeft(SESSION_DURATION);
    dataRef.current = [];
    setDataPoints([]);

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setSessionState("finished");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleReady = () => {
    if (sessionState === "ready") {
      beginRecording();
    } else {
      startSession();
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  // SVG waveform plot
  const PLOT_WIDTH = SCREEN_WIDTH - 40;
  const PLOT_HEIGHT = 200;
  const PLOT_PADDING = 20;

  const renderPlot = () => {
    if (dataPoints.length < 2) return null;

    // Sample down to fit plot width
    const maxVisible = 300;
    const step = Math.max(1, Math.floor(dataPoints.length / maxVisible));
    const sampled = dataPoints.filter((_, i) => i % step === 0).slice(-maxVisible);

    // Build SVG points string
    const points = sampled
      .map((val, i) => {
        const x = PLOT_PADDING + (i / (maxVisible - 1)) * (PLOT_WIDTH - PLOT_PADDING * 2);
        const y = PLOT_HEIGHT - (val / 4095) * PLOT_HEIGHT;
        return `${x},${y}`;
      })
      .join(" ");

    return (
      <View style={styles.plotContainer}>
        <Svg width={PLOT_WIDTH} height={PLOT_HEIGHT} style={styles.plotSvg}>
          {/* Grid lines */}
          <Polyline
            points={`0,${PLOT_HEIGHT / 2} ${PLOT_WIDTH},${PLOT_HEIGHT / 2}`}
            stroke="#333"
            strokeWidth={0.5}
            strokeDasharray="4,4"
          />
          {/* Glow */}
          <Polyline
            points={points}
            stroke="#0D9488"
            strokeWidth={4}
            fill="none"
            opacity={0.3}
          />
          {/* Main line */}
          <Polyline
            points={points}
            stroke="#14B8A6"
            strokeWidth={2}
            fill="none"
          />
        </Svg>
        <View style={styles.plotLabels}>
          <Text style={styles.plotLabel}>0</Text>
          <Text style={styles.plotLabel}>2048</Text>
          <Text style={styles.plotLabel}>4095</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <ArrowLeft size={24} color="#262626" variant="Linear" />
        </Pressable>
        <Text style={styles.title}>{deviceInfo?.name || "Device"}</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Content */}
      <View style={styles.content}>
        {sessionState === "idle" && (
          <View style={styles.instructions}>
            <Text style={styles.instructionTitle}>Prepare for EEG Recording</Text>
            <View style={styles.instructionList}>
              <Text style={styles.instructionItem}>1. Sit in a quiet, comfortable position</Text>
              <Text style={styles.instructionItem}>2. Place the headset on your head</Text>
              <Text style={styles.instructionItem}>3. Ensure electrodes make good contact</Text>
              <Text style={styles.instructionItem}>4. Relax and stay still during recording</Text>
            </View>
          </View>
        )}

        {sessionState === "connecting" && (
          <View style={styles.statusBox}>
            <Text style={styles.statusText}>Connecting to device...</Text>
          </View>
        )}

        {sessionState === "ready" && (
          <View style={styles.statusBox}>
            <Text style={styles.statusText}>Connected! Tap when ready to begin.</Text>
          </View>
        )}

        {(sessionState === "running" || sessionState === "finished") && (
          <View style={styles.sessionView}>
            <Text style={styles.timer}>{formatTime(timeLeft)}</Text>
            <Text style={styles.sampleCount}>
              {dataPoints.length} samples • 250 Hz
            </Text>
          </View>
        )}

        {/* Plot */}
        {(sessionState === "running" || sessionState === "finished") && renderPlot()}

        {/* Action Button */}
        <View style={styles.bottomArea}>
          {sessionState === "finished" ? (
            <View style={styles.finishedBox}>
              <Text style={styles.finishedTitle}>Session Complete</Text>
              <Text style={styles.finishedSubtitle}>
                {dataPoints.length} samples collected
              </Text>
              <Pressable
                style={styles.button}
                onPress={() => {
                  cleanup();
                  router.back();
                }}
              >
                <Text style={styles.buttonText}>Done</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={[
                styles.actionButton,
                sessionState === "connecting" && styles.actionButtonDisabled,
              ]}
              onPress={handleReady}
              disabled={sessionState === "connecting"}
            >
              {sessionState === "connecting" ? (
                <Text style={styles.actionButtonText}>Connecting...</Text>
              ) : sessionState === "ready" ? (
                <>
                  <Play size={24} color="#FFFFFF" variant="Bold" />
                  <Text style={styles.actionButtonText}>Start Recording</Text>
                </>
              ) : (
                <>
                  <Play size={24} color="#FFFFFF" variant="Bold" />
                  <Text style={styles.actionButtonText}>I'm Ready</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      </View>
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
  content: { flex: 1, paddingHorizontal: 20 },
  instructions: { paddingTop: 40 },
  instructionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#262626",
    marginBottom: 24,
  },
  instructionList: { gap: 16 },
  instructionItem: { fontSize: 16, color: "#525252", lineHeight: 24 },
  statusBox: { alignItems: "center", paddingTop: 60 },
  statusText: { fontSize: 16, color: "#737373" },
  sessionView: { alignItems: "center", paddingTop: 20 },
  timer: { fontSize: 48, fontWeight: "700", color: "#0D9488", fontVariant: ["tabular-nums"] },
  sampleCount: { fontSize: 14, color: "#737373", marginTop: 8 },
  plotContainer: { flex: 1, justifyContent: "center" },
  plot: {
    height: 200,
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 8,
    overflow: "hidden",
  },
  plotBar: { width: 1, marginRight: 0.5 },
  plotLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    marginTop: 4,
  },
  plotLabel: { fontSize: 10, color: "#9CA3AF" },
  bottomArea: { paddingBottom: 20 },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0D9488",
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
  },
  actionButtonDisabled: { backgroundColor: "#94A3B8" },
  actionButtonText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
  finishedBox: { alignItems: "center" },
  finishedTitle: { fontSize: 20, fontWeight: "700", color: "#262626" },
  finishedSubtitle: { fontSize: 14, color: "#737373", marginTop: 8, marginBottom: 24 },
  button: {
    backgroundColor: "#0D9488",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 48,
  },
  buttonText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
});
