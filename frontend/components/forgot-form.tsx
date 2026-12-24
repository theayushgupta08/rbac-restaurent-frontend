"use client";

import Link from "next/link";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { AuthPage } from "./auth-page";
import { Button, Field, Input } from "./ui";

export function ForgotForm() {
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const footer = <Link href="/login" className="font-semibold text-turmeric underline">Back to sign in</Link>;

  if (sentTo) {
    return (
      <AuthPage
        title="Check your email"
        text={`If ${sentTo} has an account, a link to choose a new password is on its way. It works for one hour.`}
        footer={footer}
      >
        <p className="text-muted">Nothing after a few minutes? Look in your spam folder, or check the address.</p>
        <Button variant="secondary" className="mt-5" onClick={() => setSentTo("")}>Try another address</Button>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Reset your password" text="Enter your email and we will send you a link." footer={footer}>
      <form
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const email = String(new FormData(event.currentTarget).get("email")).trim();
          setBusy(true);
          setError("");
          try {
            await api.post("/auth/forgot-password", { email });
            setSentTo(email);
          } catch (caught) {
            setError(errorMessage(caught));
          }
          setBusy(false);
        }}
      >
        <Field label="Email"><Input name="email" type="email" required maxLength={254} autoComplete="email" /></Field>
        {error && <p role="alert" className="rounded-lg bg-chili-wash p-3 font-medium text-chili">{error}</p>}
        <Button type="submit" size="lg" busy={busy} className="w-full">Send the link</Button>
      </form>
    </AuthPage>
  );
}
