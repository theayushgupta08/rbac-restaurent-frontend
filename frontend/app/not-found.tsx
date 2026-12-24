import Link from "next/link";
import { AuthPage } from "@/components/auth-page";
import { buttonClass } from "@/components/button-style";

export default function NotFound() {
  return (
    <AuthPage title="This page does not exist" text="The link may be old or mistyped.">
      <Link href="/" className={buttonClass()}>Go to the start</Link>
    </AuthPage>
  );
}
