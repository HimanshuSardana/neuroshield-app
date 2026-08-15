import { Platform, PermissionsAndroid, Linking } from "react-native";
import { BleManager, Device } from "react-native-ble-plx";

// ── Constants ────────────────────────────────────────────────────────────────
export const NEUROSHIELD_COMPANY_ID = 0x4e53;
export const NEUROSHIELD_DEVICE_NAME = "NeuroShield Sense";
export const SERVICE_UUID = "4fafc201-1fb5-459e-8fcc-c5c9c331914b";
export const CHARACTERISTIC_UUID = "beb5483e-36e1-4688-b7f5-ea07361b26a8";

// ── BleManager (lazy singleton) ──────────────────────────────────────────────
let bleManager: BleManager | null = null;
export function getManager(): BleManager {
  if (!bleManager) {
    bleManager = new BleManager();
  }
  return bleManager;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
export function isNeuroShield(device: Device): boolean {
  if (device.name === NEUROSHIELD_DEVICE_NAME) return true;
  const manufData = device.manufacturerData;
  if (!manufData || manufData.length < 2) return false;
  const companyId = manufData.charCodeAt(0) | (manufData.charCodeAt(1) << 8);
  return companyId === NEUROSHIELD_COMPANY_ID;
}

// ── Permissions ──────────────────────────────────────────────────────────────
let requestingPermissions = false;

export async function requestPermissions(): Promise<boolean> {
  if (requestingPermissions) return false;
  requestingPermissions = true;

  try {
    if (Platform.OS !== "android") return true;

    const apiLevel = Platform.Version;

    if (apiLevel < 31) {
      const alreadyGranted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      if (alreadyGranted) return true;

      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }

    const scanOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN);
    const connectOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT);
    const locationOk = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);

    if (scanOk && connectOk && locationOk) return true;

    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ]);

    return Object.values(results).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
  } finally {
    requestingPermissions = false;
  }
}
