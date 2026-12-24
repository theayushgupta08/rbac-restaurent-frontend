"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AuthSession } from "@/lib/types";
import { useAuth } from "./auth";
import { useToast } from "./toast";
import { Button, Dialog, Field, Input } from "./ui";

export function AccountDialog({ onClose }: { onClose: () => void }) {
  const { user, signIn, signOut } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title="Your account" onClose={onClose}>
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0">
          <span className="block text-lg font-semibold">{user?.name}</span>
          <span className="block truncate text-muted">{user?.email}</span>
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            signOut();
            router.replace("/login");
          }}
        >
          <LogOut className="size-4" /> Sign out
        </Button>
      </div>
      <form
        className="mt-6 space-y-4 border-t border-line pt-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const body = Object.fromEntries(new FormData(event.currentTarget));
          setBusy(true);
          const changed = await toast.run(
            async () => signIn(await api.post<AuthSession>("/auth/change-password", body)),
            "Password changed",
          );
          setBusy(false);
          if (changed) onClose();
        }}
      >
        <h3 className="text-lg font-bold">Change password</h3>
        <Field label="Current password">
          <Input name="currentPassword" type="password" required autoComplete="current-password" />
        </Field>
        <Field label="New password" hint="At least 8 characters. Your other devices are signed out.">
          <Input name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        </Field>
        <Button type="submit" busy={busy}>Change password</Button>
      </form>
    </Dialog>
  );
}
