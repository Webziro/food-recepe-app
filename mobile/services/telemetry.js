import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "../constants/api";

const DEVICE_ID_STORAGE_KEY = "@recipe_app/telemetry_device_id";
const REQUEST_TIMEOUT_MS = 8000;

let cachedDeviceId = null;

export function generateUuid() {
  const globalCrypto = globalThis?.crypto;
  if (typeof globalCrypto?.randomUUID === "function") {
    return globalCrypto.randomUUID();
  }
  if (typeof globalCrypto?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    globalCrypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getOrCreateDeviceId() {
  if (cachedDeviceId) return cachedDeviceId;

  try {
    const stored = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (stored) {
      cachedDeviceId = stored;
      return stored;
    }

    const created = generateUuid();
    cachedDeviceId = created;
    await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    cachedDeviceId = cachedDeviceId || generateUuid();
    return cachedDeviceId;
  }
}

export async function sendTelemetryHeartbeat({ deviceId, sessionId, isAuthenticated }) {
  const telemetryKey = process.env.EXPO_PUBLIC_TELEMETRY_KEY?.trim();
  if (!API_URL || !telemetryKey || !deviceId || !sessionId) {
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    await fetch(`${API_URL}/telemetry/heartbeat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": telemetryKey,
      },
      body: JSON.stringify({
        deviceId,
        sessionId,
        isAuthenticated: Boolean(isAuthenticated),
      }),
      signal: controller.signal,
    });
  } catch {
    // Fail silently so Render cold starts or offline states never block or crash the app UI.
  } finally {
    clearTimeout(timeoutId);
  }
}
