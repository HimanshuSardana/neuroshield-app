const API_BASE = "https://02e8-2409-40d1-b-ce02-26d8-bb6e-a098-9db6.ngrok-free.app";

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
