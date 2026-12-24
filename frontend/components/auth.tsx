"use client";

import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import useSWR from "swr";
import { api, ApiError, tokens } from "@/lib/api";
import type { AuthSession, User } from "@/lib/types";

interface AuthApi {
  /** undefined while loading, null when signed out. */
  user: User | null | undefined;
  error: Error | undefined;
  signIn: (session: AuthSession) => Promise<void>;
  signOut: () => void;
  reload: () => Promise<unknown>;
}

const AuthContext = createContext<AuthApi | null>(null);

async function loadUser(): Promise<User | null> {
  if (!tokens.access()) return null;
  try {
    return await api.get<User>("/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data, error, mutate } = useSWR("user", loadUser, {
    revalidateOnFocus: false,
  });

  useEffect(() => {
    const end = () => void mutate(null, { revalidate: false });
    window.addEventListener("session-ended", end);
    return () => window.removeEventListener("session-ended", end);
  }, [mutate]);

  const signIn = useCallback(
    async (session: AuthSession) => {
      tokens.save(session);
      await mutate(session.user, { revalidate: false });
    },
    [mutate],
  );
  const signOut = useCallback(() => {
    tokens.clear();
    void mutate(null, { revalidate: false });
  }, [mutate]);

  const value = useMemo(
    () => ({ user: data, error, signIn, signOut, reload: () => mutate() }),
    [data, error, signIn, signOut, mutate],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth needs an AuthProvider");
  return context;
}
