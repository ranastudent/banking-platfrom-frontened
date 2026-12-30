import axios from "axios";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";
import { tokenStorage } from "./tokenStorage";

const configuredOrigin = import.meta.env.VITE_API_BASE_URL?.trim();
if (!configuredOrigin) {
  throw new Error(
    "VITE_API_BASE_URL is required. Configure the backend origin in the environment; no production API fallback is used.",
  );
}
const API_ORIGIN = configuredOrigin.replace(/\/+$/, "");
const API_PREFIX = "/api/v1";
export const API_BASE_URL = `${API_ORIGIN}${API_PREFIX}`;

/** Tells the app the server may be asleep or busy rebuilding the demo. */
export const SERVER_UNAVAILABLE_EVENT = "banking:server-unavailable";

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

/**
 * A random id that stays in this browser, so the server can tell a known device
 * from a new one (for the "Signed-in devices" list and new-device emails).
 */
const DEVICE_KEY = "banking.deviceId";
export const deviceId = (): string => {
  try {
    let value = localStorage.getItem(DEVICE_KEY);
    if (!value || !/^[A-Za-z0-9_-]{16,100}$/.test(value)) {
      value = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, value);
    }
    return value;
  } catch {
    return "";
  }
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  withCredentials: true,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  withCredentials: true,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

let refreshPromise: Promise<string> | null = null;
const AUTH_PATHS = [
  "/auth/login",
  "/auth/login/verify-otp",
  "/auth/register",
  "/auth/verify-email",
  "/auth/refresh",
  "/auth/logout",
  "/auth/reset-password/request",
  "/auth/reset-password/verify-otp",
  "/auth/reset-password",
  "/auth/passkey",
];

for (const client of [api, refreshClient]) {
  client.interceptors.request.use((config) => {
    const id = deviceId();
    if (id) config.headers["X-Device-Id"] = id;
    return config;
  });
}

api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token && config.url && !config.url.includes("/auth/refresh")) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    window.dispatchEvent(new Event("banking:server-answered"));
    return response;
  },
  async (error: AxiosError) => {
    const status = error.response?.status;
    if (error.code !== "ERR_CANCELED" && (status === undefined || status === 502 || status === 503 || status === 504)) {
      window.dispatchEvent(new Event(SERVER_UNAVAILABLE_EVENT));
    }
    const original = error.config as RetryConfig | undefined;
    const requestUrl = original?.url ?? "";
    const isAuthRequest = AUTH_PATHS.some((path) => requestUrl.includes(path));
    if (error.response?.status !== 401 || !original || original._retry || isAuthRequest) {
      return Promise.reject(error);
    }

    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      tokenStorage.clear();
      window.dispatchEvent(new Event("banking:session-expired"));
      return Promise.reject(error);
    }

    original._retry = true;
    try {
      if (!refreshPromise) {
        refreshPromise = refreshClient.post("/auth/refresh", { refreshToken })
          .then((response) => {
            const payload = response.data?.data ?? response.data;
            if (!payload?.accessToken || !payload?.refreshToken) {
              throw new Error("Refresh response did not contain both tokens.");
            }
            tokenStorage.setTokens(payload.accessToken, payload.refreshToken);
            return payload.accessToken as string;
          })
          .finally(() => { refreshPromise = null; });
      }
      const newAccessToken = await refreshPromise;
      original.headers = original.headers ?? {};
      original.headers.Authorization = `Bearer ${newAccessToken}`;
      return api(original);
    } catch (refreshError) {
      tokenStorage.clear();
      window.dispatchEvent(new Event("banking:session-expired"));
      return Promise.reject(refreshError);
    }
  },
);
