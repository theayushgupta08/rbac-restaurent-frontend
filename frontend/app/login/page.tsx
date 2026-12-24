import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { Field, Input } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthPage title="Sign in" footer={<>New here? <Link href="/signup" className="font-semibold text-turmeric underline">Set up your restaurant</Link></>}>
      <AuthForm path="/auth/login" submit="Sign in">
        <Field label="Email"><Input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password"><Input name="password" type="password" required autoComplete="current-password" /></Field>
        <p><Link href="/forgot" className="font-semibold text-brand underline">Forgot your password?</Link></p>
      </AuthForm>
    </AuthPage>
  );
}
