import Link from "next/link";
import { Logo } from "./brand";

export function AuthPage({ title, text, children, footer }: { title: string; text?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-brand-deep px-4 pb-10">
      <Link href="/" className="mx-auto py-8 text-white"><Logo /></Link>
      <main className="mx-auto w-full max-w-md rounded-2xl bg-paper p-6 sm:p-8">
        <h1 className="display text-3xl">{title}</h1>
        {text && <p className="mt-2 text-lg text-muted">{text}</p>}
        <div className="mt-6">{children}</div>
      </main>
      {footer && <p className="mt-6 text-center text-lg text-white/80">{footer}</p>}
    </div>
  );
}
