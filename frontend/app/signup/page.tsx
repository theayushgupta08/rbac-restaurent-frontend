import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { SignupFields } from "@/components/signup-fields";

export const metadata: Metadata = { title: "Set up your restaurant" };

export default function SignupPage() {
  return (
    <AuthPage
      title="Set up your restaurant"
      text="Add your menu and tables next. You can take a first order today."
      footer={<>Already set up? <Link href="/login" className="font-semibold text-turmeric underline">Sign in</Link></>}
    >
      <AuthForm path="/auth/register" submit="Create restaurant">
        <SignupFields />
      </AuthForm>
    </AuthPage>
  );
}
