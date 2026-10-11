import { API_BASE } from "./config";

// Auth token is injected by AuthContext so every request is authorized.
let AUTH_TOKEN: string | null = null;
export function setAuthToken(token: string | null) {
  AUTH_TOKEN = token;
}

interface ApiResponse<T> {
  data?: T;
  error?: string;
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE}${path}`;
  console.log("[API] Requesting:", url);
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
        ...(AUTH_TOKEN ? { Authorization: `Bearer ${AUTH_TOKEN}` } : {}),
        ...options.headers,
      },
    });

    console.log("[API] Response status:", res.status);
    const body = await res.json();
    console.log("[API] Body:", JSON.stringify(body));

    if (!res.ok) {
      return { error: body.error || "Something went wrong" };
    }

    return { data: body };
  } catch (err: any) {
    console.log("[API] Full error:", JSON.stringify(err));
    return { error: err?.message || "Network error. Please try again." };
  }
}

// ── Auth API ─────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  phone: string;
  role: "caregiver" | "patient";
  // Unique code patients share so a caregiver can link them.
  pairingCode?: string | null;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export async function register(data: {
  name: string;
  phone: string;
  role: "caregiver" | "patient";
}) {
  return request<{ message: string }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function login(phone: string) {
  return request<{ message: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
}

export async function verifyOtp(phone: string, code: string) {
  return request<AuthResponse>("/auth/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code }),
  });
}

// ── Account / Caregiver API ─────────────────────────────

export interface PatientSummary {
  id: string;
  name: string;
  phone: string;
  // ISO timestamp of the patient's most recent test, or null if none.
  lastTestAt: string | null;
}

export interface PatientTest {
  id: string;
  takenAt: string;
}

export interface PatientDetail {
  id: string;
  name: string;
  phone: string;
}

// GET /me — current user (includes pairingCode for patients)
export async function getMe() {
  return request<{ user: User }>("/me");
}

// GET /patients — patients linked to the caregiver
export async function getPatients() {
  return request<{ patients: PatientSummary[] }>("/patients");
}

// POST /patients/link — link a patient via their pairing code
export async function linkPatient(pairingCode: string) {
  return request<{ patient: PatientDetail }>("/patients/link", {
    method: "POST",
    body: JSON.stringify({ pairingCode }),
  });
}

// GET /patients/:id — patient detail + last test date + recent tests
export async function getPatient(id: string) {
  return request<{
    patient: PatientDetail;
    lastTestAt: string | null;
    tests: PatientTest[];
  }>(`/patients/${id}`);
}

// POST /tests — record that the patient took a test
export async function recordTest() {
  return request<{ id: string; takenAt: string }>("/tests", {
    method: "POST",
  });
}

// POST /inference — run EEG classification on raw samples
export interface InferenceDetails {
  n_windows: number;
  n_valid: number;
  n_rejected: number;
  rejected_reasons: string[];
  mean_p_sz: number;
  std_p_sz: number;
  mean_p_ad: number;
  std_p_ad: number;
  quality: "good" | "marginal" | "poor";
  windows: { index: number; p_sz: number; p_ad: number }[];
}

export interface InferenceResult {
  predictions: { healthy: number; schizophrenia: number; alzheimers: number };
  top_class: string;
  confidence: number;
  details?: InferenceDetails;
}

export async function inferenceEEG(samples: number[]) {
  return request<InferenceResult>("/inference", {
    method: "POST",
    body: JSON.stringify({ samples }),
  });
}

// GET /tests — patient's test history
export interface TestSession {
  id: string;
  takenAt: string;
}

export async function getTests() {
  return request<{ tests: TestSession[] }>("/tests");
}
