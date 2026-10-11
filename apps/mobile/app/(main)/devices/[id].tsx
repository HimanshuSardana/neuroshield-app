import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Alert,
  Dimensions,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Device, Characteristic } from "react-native-ble-plx";
import Svg, { Polyline } from "react-native-svg";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  getManager,
  SERVICE_UUID,
  CHARACTERISTIC_UUID,
} from "../../../lib/ble";
import { PairedDevice } from "./index";
import { useAuth } from "../../../context/AuthContext";
import { recordTest, inferenceEEG, InferenceResult } from "../../../lib/api";

const SESSION_DURATION = 30; // seconds
const SAMPLE_RATE = 256;
const TARGET_SAMPLES = SAMPLE_RATE * SESSION_DURATION; // 7680
const MIN_SAMPLES = 1280 * 2; // backend needs >=2 valid 5 s windows
const MAX_POINTS = 768; // 256 Hz × 3 seconds visible
const SCREEN_WIDTH = Dimensions.get("window").width;

type SessionState = "idle" | "connecting" | "ready" | "running" | "finished";

// ── Result interpretation ────────────────────────────────────────────────
// The backend runs two INDEPENDENT binary screens, so there is no measured
// "P(healthy)" — the old three-way list manufactured "0% healthy" out of
// a residual whenever both detectors fired. We show two separate meters
// with qualitative bands instead of false-precision percentages.

type Band = { label: string; color: string };

function bandFor(p: number): Band {
  if (p < 0.35) return { label: "Low", color: "#0D9488" };
  if (p < 0.65) return { label: "Borderline", color: "#B45309" };
  return { label: "Elevated", color: "#C2410C" };
}

function DetectorMeter({ title, mean, std, nValid }: { title: string; mean: number; std: number; nValid: number }) {
  const band = bandFor(mean);
  return (
    <View style={{ width: "100%", marginBottom: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: "#262626" }}>{title}</Text>
        <Text style={{ fontSize: 13, fontWeight: "700", color: band.color }}>{band.label}</Text>
      </View>
      <View style={styles.meterTrack}>
        <View style={[styles.meterFill, { width: `${Math.round(mean * 100)}%`, backgroundColor: band.color }]} />
        <View style={styles.meterThreshold} />
      </View>
      <Text style={{ fontSize: 11, color: "#737373", marginTop: 4 }}>
        {std >= 0.2
          ? `Varied across ${nValid} windows (±${Math.round(std * 100)}) — retake for a clearer read`
          : `Stable across ${nValid} windows (±${Math.round(std * 100)})`}
      </Text>
    </View>
  );
}

function ResultCard({ result, onRetake, onDone }: { result: InferenceResult; onRetake: () => void; onDone: () => void }) {
  const d = result.details;
  const inconclusive = !d || result.top_class === "Uncertain" || d.quality !== "good";
  const elevated = !inconclusive && result.top_class !== "Healthy";

  const banner = inconclusive
    ? { bg: "#FEF3C7", fg: "#92400E", title: "Inconclusive", body: "The recording was too noisy or unstable to interpret. Movement, poor contact, or interference can mask the signal — reseat the headset, sit still, and record again." }
    : elevated
      ? { bg: "#FFEDD5", fg: "#9A3412", title: `${result.top_class} signal elevated`, body: "This research prototype detected an elevated signal. It is not a diagnosis — discuss it with a clinician if you are concerned." }
      : { bg: "#CCFBF1", fg: "#0F766E", title: "No elevated signals", body: `Both screens read low across ${d!.n_valid} windows. Screening only — not a diagnosis.` };

  return (
    <>
      <Text style={styles.finishedTitle}>Analysis Result</Text>
      <View style={[styles.verdictBox, { backgroundColor: banner.bg }]}>
        <Text style={[styles.verdictTitle, { color: banner.fg }]}>{banner.title}</Text>
        <Text style={[styles.verdictBody, { color: banner.fg }]}>{banner.body}</Text>
      </View>
      {d && (
        <>
          <DetectorMeter title="Schizophrenia-related signal" mean={d.mean_p_sz} std={d.std_p_sz} nValid={d.n_valid} />
          <DetectorMeter title="Alzheimer's-related signal" mean={d.mean_p_ad} std={d.std_p_ad} nValid={d.n_valid} />
          <Text style={{ fontSize: 11, color: "#A3A3A3", marginBottom: 8 }}>
            {d.n_valid}/{d.n_windows} windows usable • signal quality: {d.quality}
            {d.rejected_reasons.length > 0 ? ` • flagged: ${d.rejected_reasons.join(", ")}` : ""}
          </Text>
        </>
      )}
      <Text style={{ fontSize: 11, color: "#A3A3A3", textAlign: "center", marginBottom: 16, paddingHorizontal: 8 }}>
        Research screening prototype — not a medical diagnosis. Movement, muscle tension, and electrode contact affect readings.
      </Text>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Pressable style={[styles.button, { backgroundColor: "#0D9488" }]} onPress={onRetake}>
          <Text style={styles.buttonText}>Retake</Text>
        </Pressable>
        <Pressable style={[styles.button, { backgroundColor: "#94A3B8" }]} onPress={onDone}>
          <Text style={styles.buttonText}>Done</Text>
        </Pressable>
      </View>
    </>
  );
}

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [deviceInfo, setDeviceInfo] = useState<PairedDevice | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>("idle");
  const [timeLeft, setTimeLeft] = useState(SESSION_DURATION);
  const [dataPoints, setDataPoints] = useState<number[]>([]);
  const [sampleCount, setSampleCount] = useState(0);
  const [notifyCount, setNotifyCount] = useState(0);
  const [inferenceResult, setInferenceResult] = useState<InferenceResult | null>(null);
  const [inferenceError, setInferenceError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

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
      // cancelConnection exists only on Device, not Characteristic.
      // Releasing the connection is what lets the ESP32 resume
      // advertising so it can be discovered again.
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
      // Critical: firmware sends 64 float32 (256 bytes) per notify. With the
      // default 23-byte MTU Android truncates to 20 bytes (5 samples), so a
      // 30 s session yields ~600 samples instead of 7680. Request a large
      // MTU + high-priority connection before subscribing.
      try {
        if (Platform.OS === "android") {
          await connected.requestMTU(512);
        }
      } catch (e) {
        console.warn("MTU request failed, throughput will be low:", e);
      }
      try {
        await connected.requestConnectionPriority(1);
      } catch (e) {
        console.warn("Connection priority request failed:", e);
      }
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

        const { samples, truncated } = decodeSamples(char.value);
        if (truncated) {
          console.warn("Truncated BLE payload (MTU too small?) — check MTU negotiation");
        }
        if (samples.length === 0) return;

        dataRef.current.push(...samples);
        setNotifyCount((n) => n + 1);
        setSampleCount(dataRef.current.length);
        // Keep ALL samples for inference; only show the latest window for display.
        setDataPoints(dataRef.current.length > MAX_POINTS
          ? dataRef.current.slice(-MAX_POINTS)
          : [...dataRef.current]);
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
    setSampleCount(0);
    setNotifyCount(0);
    setInferenceResult(null);
    setInferenceError(null);

    // Record this test so the linked caregiver can see the last test date.
    if (user?.role === "patient") {
      recordTest().catch((e) => console.error("Failed to record test", e));
    }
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

  // Decode a base64 notification payload into little-endian float32 EEG
  // samples. The firmware batches 64 samples (256 bytes) per notification.
  // Returns trailing-partial-byte info so MTU truncation is visible: a full
  // batch decodes to 64 samples; 5 samples means the link is stuck at MTU 23.
  const decodeSamples = (base64: string): { samples: number[]; truncated: boolean } => {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const usable = bytes.length - (bytes.length % 4);
    const samples = Array.from(new Float32Array(bytes.buffer.slice(0, usable)));
    return { samples, truncated: usable !== bytes.length };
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

    // Scale to the actual signal range (filtered EEG can be negative and
    // exceed the 0-4095 ADC range), with vertical padding
    const min = Math.min(...sampled);
    const max = Math.max(...sampled);
    const range = max - min || 1;
    const pad = PLOT_HEIGHT * 0.12;
    const denominator = sampled.length > 1 ? sampled.length - 1 : 1;

    // Build SVG points string
    const points = sampled
      .map((val, i) => {
        const x = PLOT_PADDING + (i / denominator) * (PLOT_WIDTH - PLOT_PADDING * 2);
        const y = pad + (1 - (val - min) / range) * (PLOT_HEIGHT - pad * 2);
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
          <Text style={styles.plotLabel}>{min.toFixed(0)}</Text>
          <Text style={styles.plotLabel}>{((min + max) / 2).toFixed(0)}</Text>
          <Text style={styles.plotLabel}>{max.toFixed(0)}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#262626" />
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
              {sampleCount}/{TARGET_SAMPLES} samples • {Math.round((sampleCount / TARGET_SAMPLES) * 100)}% • {notifyCount} notifies
            </Text>
            {sessionState === "running" && sampleCount < MIN_SAMPLES && SESSION_DURATION - timeLeft >= 10 && (
              <Text style={{ fontSize: 12, color: "#DC2626", marginTop: 4 }}>
                Low throughput — if this stays under {MIN_SAMPLES} the link is stuck at MTU 23. Keep the phone close.
              </Text>
            )}
          </View>
        )}

        {/* Plot */}
        {(sessionState === "running" || sessionState === "finished") && renderPlot()}

        {/* Action Button */}
        <View style={styles.bottomArea}>
          {sessionState === "finished" ? (
            <View style={styles.finishedBox}>
              {inferenceResult ? (
                <ResultCard
                  result={inferenceResult}
                  onRetake={() => { setInferenceResult(null); setInferenceError(null); setSessionState("ready"); }}
                  onDone={() => { cleanup(); router.back(); }}
                />
              ) : (
                <>
                  <Text style={styles.finishedTitle}>Session Complete</Text>
                  <Text style={styles.finishedSubtitle}>
                    {sampleCount}/{TARGET_SAMPLES} samples collected ({notifyCount} notifies)
                  </Text>
                  {sampleCount < MIN_SAMPLES ? (
                    <Text style={{ fontSize: 13, color: "#DC2626", textAlign: "center", marginBottom: 12, paddingHorizontal: 16 }}>
                      Not enough data — need at least {MIN_SAMPLES} samples (10 s). Got {sampleCount}.
                      {notifyCount > 0 && sampleCount / notifyCount < 20
                        ? " Each notify delivered ~" + Math.round(sampleCount / Math.max(1, notifyCount)) + " samples instead of 64: the BLE link is stuck at MTU 23. Move the phone closer, re-pair, and record again."
                        : " Record again with the headset steady."}
                    </Text>
                  ) : inferenceError ? (
                    <Text style={{ fontSize: 13, color: "#DC2626", textAlign: "center", marginBottom: 12, paddingHorizontal: 16 }}>
                      {inferenceError}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <Pressable
                      style={[styles.button, { backgroundColor: sampleCount < MIN_SAMPLES ? "#94A3B8" : "#0D9488", flexDirection: "row", alignItems: "center" }]}
                      disabled={analyzing || sampleCount < MIN_SAMPLES}
                      onPress={async () => {
                        setAnalyzing(true);
                        setInferenceError(null);
                        const result = await inferenceEEG(dataRef.current);
                        setAnalyzing(false);
                        if (result.data) setInferenceResult(result.data);
                        else setInferenceError(result.error || "Analysis failed. Try again.");
                      }}
                    >
                      {analyzing ? (
                        <Text style={styles.buttonText}>Analyzing...</Text>
                      ) : (
                        <>
                          <MaterialCommunityIcons name="brain" size={20} color="#FFFFFF" />
                          <Text style={[styles.buttonText, { marginLeft: 6 }]}>Analyze</Text>
                        </>
                      )}
                    </Pressable>
                    <Pressable
                      style={[styles.button, { backgroundColor: "#94A3B8" }]}
                      onPress={() => { cleanup(); router.back(); }}
                    >
                      <Text style={styles.buttonText}>Done</Text>
                    </Pressable>
                  </View>
                </>
              )}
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
                  <MaterialCommunityIcons name="play" size={24} color="#FFFFFF" />
                  <Text style={styles.actionButtonText}>Start Recording</Text>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons name="play" size={24} color="#FFFFFF" />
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
  plotSvg: { alignSelf: "center" },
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
  verdictBox: { width: "100%", borderRadius: 12, padding: 14, marginTop: 12, marginBottom: 16 },
  verdictTitle: { fontSize: 16, fontWeight: "700", marginBottom: 4 },
  verdictBody: { fontSize: 13, lineHeight: 19 },
  meterTrack: { height: 10, borderRadius: 5, backgroundColor: "#E5E7EB", overflow: "hidden", position: "relative" },
  meterFill: { height: 10, borderRadius: 5 },
  meterThreshold: { position: "absolute", left: "50%", top: 0, bottom: 0, width: 2, backgroundColor: "#525252", opacity: 0.6 },
  finishedSubtitle: { fontSize: 14, color: "#737373", marginTop: 8, marginBottom: 24 },
  button: {
    backgroundColor: "#0D9488",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 48,
  },
  buttonText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
});
