import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { API_BASE_URL } from "./constants";

/**
 * Shared API client. The backend sets HTTP-only cookies, but browsers can block
 * them when the API is on another domain, so the stored access token is also
 * sent as a Bearer header. An expired token is refreshed once and retried.
 */
export const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

type RetriableConfig = InternalAxiosRequestConfig & { retried?: boolean };

const stored = (key: string) =>
  typeof window === "undefined" ? null : localStorage.getItem(key);

http.interceptors.request.use((config) => {
  const token = stored("token");
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

// Shared so that several requests failing together trigger a single refresh.
let refreshing: Promise<void> | null = null;

async function refreshTokens(refreshToken: string): Promise<void> {
  const { data } = await axios.post<{ accessToken: string; refreshToken: string }>(
    `${API_BASE_URL}/auth/refresh`,
    { refreshToken },
    { withCredentials: true },
  );
  localStorage.setItem("token", data.accessToken);
  localStorage.setItem("refreshToken", data.refreshToken);
}

function endSession() {
  localStorage.removeItem("user");
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  window.location.assign("/login");
}

http.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableConfig | undefined;
  const refreshToken = stored("refreshToken");
  if (error.response?.status !== 401 || !config || config.retried || !refreshToken) {
    throw error;
  }

  config.retried = true;
  try {
    refreshing ??= refreshTokens(refreshToken).finally(() => {
      refreshing = null;
    });
    await refreshing;
  } catch (refreshError) {
    // Only a rejected token ends the session; a network failure does not.
    if (axios.isAxiosError(refreshError) && [400, 401].includes(refreshError.response?.status ?? 0)) {
      endSession();
    }
    throw error;
  }
  return http(config);
});
