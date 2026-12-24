import type { AuthSession } from "./types";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api"
).replace(/\/$/, "");
export const API_ORIGIN = API_URL.replace(/\/api$/, "");

const ACCESS = "token";
const REFRESH = "refreshToken";

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 when the server could not be reached. */
    readonly status: number,
  ) {
    super(message);
  }
}

export const tokens = {
  access: () =>
    typeof window === "undefined" ? null : localStorage.getItem(ACCESS),
  save(session: Pick<AuthSession, "accessToken" | "refreshToken">) {
    localStorage.setItem(ACCESS, session.accessToken);
    localStorage.setItem(REFRESH, session.refreshToken);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = tokens.access();
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      cache: "no-store",
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("No connection. Check the internet and try again.", 0);
  }
  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const message = Array.isArray(json?.message) ? json.message[0] : json?.message;
    throw new ApiError(
      response.status >= 500 || !message
        ? "Something went wrong on our side. Try again in a moment."
        : message,
      response.status,
    );
  }
  return json.data as T;
}

// Shared, so requests that fail together trigger one refresh.
let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const refreshToken = localStorage.getItem(REFRESH);
    if (!refreshToken) return false;
    try {
      tokens.save(
        await send<AuthSession>("POST", "/auth/refresh", { refreshToken }),
      );
      return true;
    } catch (error) {
      // Only a rejected token ends the session; a dropped connection does not.
      if (error instanceof ApiError && error.status === 401) {
        tokens.clear();
        window.dispatchEvent(new Event("session-ended"));
      }
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    return await send<T>(method, path, body);
  } catch (error) {
    const expired =
      error instanceof ApiError &&
      error.status === 401 &&
      (path.startsWith("/staff") || path === "/auth/me" || path === "/auth/change-password");
    if (expired && (await refreshSession())) return send<T>(method, path, body);
    throw error;
  }
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};

export const imageUrl = (imageId: string) => `${API_URL}/public/images/${imageId}`;

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";
