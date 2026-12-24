import Link from "next/link";
import { Logo } from "@/components/brand";
import { HeroDemo } from "@/components/hero-demo";
import { buttonClass } from "@/components/button-style";
import { BRAND } from "@/lib/brand";

const SERVICE = [
  { who: "Guest", does: "Scans the code on the table, orders from the menu and adds more whenever they like. No app, no account." },
  { who: "Kitchen", does: "Accepts the ticket, cooks it, marks it ready. Late tickets change colour, and sold-out dishes leave the menu with one switch." },
  { who: "Waiter", does: "Sees which table is calling and which plates are ready, and can take an order for guests who prefer to talk." },
  { who: "Cashier", does: "Takes cash, UPI or card against a bill that is already added up, tax included, and prints the receipt." },
];
const DETAILS = [
  ["One bill per table", "Everyone at the table orders from their own phone onto the same bill."],
  ["Orders that survive bad signal", "If the connection drops mid-order, sending again never orders twice."],
  ["Tax worked out per dish", "Set a rate per category or dish, included in prices or added on top. GST is itemised on the bill."],
  ["UPI for the exact amount", "Guests open their UPI app with the total filled in. The money goes straight to you."],
  ["Every person, their own access", "Waiters cannot close bills, cooks cannot see sales. You can remove access in a tap."],
  ["Sales you can act on", "Best sellers, busiest hours and payment split for any week or month."],
];

export default function LandingPage() {
  return (
    <>
      <div className="bg-brand-deep text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Logo />
          <nav className="flex items-center gap-2">
            <Link href="/login" className="px-3 py-2 text-lg font-semibold hover:text-turmeric">Sign in</Link>
            <Link href="/signup" className={`${buttonClass({ variant: "accent" })} max-sm:hidden`}>Set up your restaurant</Link>
          </nav>
        </header>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-20 lg:grid-cols-[1fr_1.1fr] lg:pt-16 lg:pb-28">
          <div>
            <h1 className="display text-5xl sm:text-6xl">Your tables take their own orders</h1>
            <p className="mt-6 max-w-lg text-xl leading-relaxed text-white/80">
              Guests scan the code on the table and order from their phone. The ticket reaches your kitchen that second, and the bill adds itself up.
            </p>
            <Link href="/signup" className={`${buttonClass({ variant: "accent", size: "lg" })} mt-8`}>Set up your restaurant</Link>
          </div>
          <HeroDemo />
        </section>
      </div>

      <main>
        <section className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
          <h2 className="display max-w-2xl text-4xl sm:text-5xl">A screen for each person on shift, and nothing they don&apos;t need</h2>
          <dl className="mt-12 border-t border-line">
            {SERVICE.map((row) => (
              <div key={row.who} className="grid gap-2 border-b border-line py-7 md:grid-cols-[16rem_1fr] md:gap-10">
                <dt className="display text-3xl text-brand">{row.who}</dt>
                <dd className="max-w-2xl text-xl leading-relaxed text-muted">{row.does}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-paper">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[1fr_2fr] lg:py-28">
            <h2 className="display text-4xl sm:text-5xl">Built for a full house</h2>
            <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
              {DETAILS.map(([title, text]) => (
                <div key={title}>
                  <dt className="text-xl font-bold">{title}</dt>
                  <dd className="mt-1.5 text-lg leading-relaxed text-muted">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="bg-turmeric">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-5 py-16 md:flex-row md:items-center md:justify-between lg:py-20">
            <div>
              <h2 className="display text-4xl sm:text-5xl">Ready before tonight&apos;s service</h2>
              <p className="mt-4 max-w-xl text-xl">Type in your menu, say how many tables you have, print the codes. It runs in the browser on the phones and tablets you already own.</p>
            </div>
            <Link href="/signup" className={`${buttonClass({ size: "lg" })} shrink-0`}>Set up your restaurant</Link>
          </div>
        </section>
      </main>
      <footer className="bg-brand-deep text-white/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8">
          <Logo className="text-white" />
          <p>© {new Date().getFullYear()} {BRAND.name}</p>
        </div>
      </footer>
    </>
  );
}
