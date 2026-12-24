"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { io } from "socket.io-client";
import { api, API_ORIGIN, tokens } from "./api";

/** State kept in localStorage and shared between components and tabs. */
export function useStored<T>(key: string, fallback: T): [T, (value: T | null) => void] {
  const raw = useSyncExternalStore(
    useCallback((notify: () => void) => {
      window.addEventListener("storage", notify);
      window.addEventListener("stored", notify);
      return () => {
        window.removeEventListener("storage", notify);
        window.removeEventListener("stored", notify);
      };
    }, []),
    () => localStorage.getItem(key),
    () => null,
  );
  const [initial] = useState(fallback);
  const value = useMemo(() => {
    if (raw === null) return initial;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return initial;
    }
  }, [raw, initial]);
  const set = useCallback(
    (next: T | null) => {
      if (next === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event("stored"));
    },
    [key],
  );
  return [value, set];
}

/** The current time, updated often enough for "12 min" labels. */
export function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export type LiveEvent =
  | "order:created"
  | "order:updated"
  | "session:closed"
  | "service:requested"
  | "service:resolved"
  | "menu:updated"
  | "floor:updated";

/**
 * Subscribes to changes for a restaurant (staff) or a table (guests).
 * Returns whether the connection is up, so callers can poll when it is not.
 */
export function useLive(
  target: { restaurantId: string } | { qrToken: string },
  onEvent: (event: LiveEvent) => void,
) {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });
  const restaurantId = "restaurantId" in target ? target.restaurantId : null;
  const qrToken = "qrToken" in target ? target.qrToken : null;

  useEffect(() => {
    const socket = io(`${API_ORIGIN}/live`, {
      auth: (send) =>
        send(restaurantId ? { restaurantId, accessToken: tokens.access() } : { qrToken }),
    });
    let retry: ReturnType<typeof setTimeout>;
    let first = true;
    socket.on("connect", () => {
      setConnected(true);
      // Anything may have changed while the connection was down.
      if (!first) handler.current("floor:updated");
      first = false;
    });
    socket.on("disconnect", (reason) => {
      setConnected(false);
      // The server refused us, most likely over an expired token.
      if (reason === "io server disconnect") {
        retry = setTimeout(async () => {
          if (restaurantId) await api.get("/auth/me").catch(() => null);
          socket.connect();
        }, 5_000);
      }
    });
    socket.onAny((event: LiveEvent) => handler.current(event));
    return () => {
      clearTimeout(retry);
      socket.disconnect();
    };
  }, [restaurantId, qrToken]);

  return connected;
}
