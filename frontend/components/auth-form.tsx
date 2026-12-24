"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { AuthSession } from "@/lib/types";
import { useAuth } from "./auth";
import { Button } from "./ui";

/** Posts its fields to an endpoint that returns a session, then opens the app. */
export function AuthForm({ path, submit, extra, children }: { path: string; submit: string; extra?: Record<string, string>; children: React.ReactNode }) {
  const { signIn } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const body = { ...Object.fromEntries(new FormData(event.currentTarget)), ...extra };
        setBusy(true);
        setError("");
        try {
          await signIn(await api.post<AuthSession>(path, body));
          router.replace("/app");
        } catch (caught) {
          setError(errorMessage(caught));
          setBusy(false);
        }
      }}
    >
      {children}
      {error && <p role="alert" className="rounded-lg bg-chili-wash p-3 font-medium text-chili">{error}</p>}
      <Button type="submit" size="lg" busy={busy} className="w-full">{submit}</Button>
    </form>
  );
}
