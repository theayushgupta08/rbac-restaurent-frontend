import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { Field, Input } from "@/components/ui";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false },
  referrer: "no-referrer",
};

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <AuthPage
      title="Choose a new password"
      text="You will be signed out on your other devices."
      footer={<Link href="/forgot" className="font-semibold text-turmeric underline">Send me a new link</Link>}
    >
      <AuthForm path="/auth/reset-password" submit="Save and sign in" extra={{ token }}>
        <Field label="New password" hint="At least 8 characters">
          <Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        </Field>
      </AuthForm>
    </AuthPage>
  );
}
