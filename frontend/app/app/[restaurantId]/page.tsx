"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Columns, ShareBar } from "@/components/charts";
import { buttonClass } from "@/components/button-style";
import { Empty, LoadError, Loading, PageHeader } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import { compactMoney, dayLabel, METHOD_LABEL, money, plural } from "@/lib/format";
import type { Menu, PaymentMethod, SalesReport, TableQr, Team } from "@/lib/types";

const RANGES = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];
const METHOD_COLOR: Record<PaymentMethod, string> = { UPI: "#7a4bb0", CASH: "#d97706", CARD: "#0e8f73" };

function daysAgo(days: number, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(Date.now() - days * 86_400_000),
  );
}

export default function OverviewPage() {
  const { root, restaurant } = useWorkspace();
  const [days, setDays] = useState(7);
  const from = daysAgo(days - 1, restaurant.timezone);
  const { data, error, isValidating, mutate } = useSWR(
    `${root}/reports/sales?from=${from}&to=${daysAgo(0, restaurant.timezone)}`,
    api.get<SalesReport>,
    { keepPreviousData: true, refreshInterval: 60_000 },
  );

  return (
    <>
      <PageHeader title="Overview" />
      <SetupSteps />
      <div role="group" aria-label="Period" className="mb-6 flex w-fit rounded-lg border border-line bg-paper p-1">
        {RANGES.map((range) => (
          <button
            key={range.days}
            type="button"
            aria-pressed={days === range.days}
            onClick={() => setDays(range.days)}
            className="h-9 rounded-md px-3 font-semibold text-muted hover:text-ink aria-pressed:bg-brand aria-pressed:text-white"
          >
            {range.label}
          </button>
        ))}
      </div>
      {error && !data ? (
        <LoadError error={error} retry={() => void mutate()} />
      ) : !data ? (
        <Loading label="Adding up sales" />
      ) : !data.bills ? (
        <Empty title="No sales in this period">Paid bills show up here with your busiest hours and best sellers.</Empty>
      ) : (
        <Sales report={data} loading={isValidating && data.from !== from} />
      )}
    </>
  );
}

function Sales({ report, loading }: { report: SalesReport; loading: boolean }) {
  const currency = report.currencyCode;
  const daily = report.days.length > 1;
  const first = report.hours[0]?.hour ?? 0;
  const last = report.hours.at(-1)?.hour ?? 23;
  const hourName = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric" });
  const hours = Array.from({ length: last - first + 1 }, (_, index) => {
    const hour = first + index;
    return {
      key: String(hour),
      label: hourName(hour),
      detail: `${hourName(hour)} to ${hourName(hour + 1)}`,
      value: report.hours.find((item) => item.hour === hour)?.totalMinor ?? 0,
    };
  });
  const best = Math.max(...report.topItems.map((item) => item.quantity));
  const chart = {
    formatTick: (value: number) => compactMoney(value, currency),
    formatValue: (value: number) => money(value, currency),
    loading,
  };

  return (
    <div className={`space-y-8 transition-opacity ${loading ? "opacity-60" : ""}`}>
      <dl className="flex flex-wrap items-end gap-x-14 gap-y-5">
        <div>
          <dt className="text-lg text-muted">Sales, tax included</dt>
          <dd className="display text-5xl sm:text-6xl">{money(report.totalMinor, currency)}</dd>
        </div>
        <Stat label="Bills" value={String(report.bills)} />
        <Stat label="Average bill" value={money(Math.round(report.totalMinor / report.bills), currency)} />
        <Stat label="Tax collected" value={money(report.taxMinor, currency)} />
      </dl>

      {daily && (
        <Panel title="Sales by day">
          <Columns
            label="Sales by day"
            data={report.days.map((day) => ({
              key: day.date,
              label: dayLabel(day.date),
              detail: `${dayLabel(day.date, { weekday: "short", day: "numeric", month: "short" })} · ${plural(day.bills, "bill")}`,
              value: day.totalMinor,
            }))}
            {...chart}
          />
        </Panel>
      )}
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Sales by hour">
          <Columns label="Sales by hour" data={hours} {...chart} />
        </Panel>
        <Panel title="How guests paid">
          <ShareBar
            parts={(["UPI", "CASH", "CARD"] as PaymentMethod[]).flatMap((method) => {
              const used = report.methods.find((item) => item.method === method);
              return used ? [{ name: METHOD_LABEL[method], value: used.totalMinor, display: money(used.totalMinor, currency), color: METHOD_COLOR[method] }] : [];
            })}
          />
        </Panel>
      </div>
      <Panel title="Best sellers">
        <table className="w-full text-lg">
          <thead className="text-left text-base text-muted">
            <tr>
              <th className="pb-2 font-normal">Dish</th>
              <th className="pb-2 font-normal">Sold</th>
              <th className="pb-2 text-right font-normal">Sales before tax</th>
            </tr>
          </thead>
          <tbody>
            {report.topItems.map((item) => (
              <tr key={item.name} className="border-t border-line">
                <td className="py-2.5 pr-4 font-semibold">{item.name}</td>
                <td className="w-2/5 py-2.5">
                  <span className="flex items-center gap-3">
                    <span className="h-3 rounded-r-sm bg-brand-mid" style={{ width: `${(item.quantity / best) * 75}%` }} aria-hidden />
                    {item.quantity}
                  </span>
                </td>
                <td className="py-2.5 text-right tabular-nums">{money(item.totalMinor, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-paper p-5 sm:p-6">
      <h2 className="mb-6 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Guides a new owner to the first order, then disappears. */
function SetupSteps() {
  const { root, restaurant } = useWorkspace();
  const menu = useSWR(`${root}/menu`, api.get<Menu>).data;
  const tables = useSWR(`${root}/tables`, api.get<TableQr[]>).data;
  const team = useSWR(`${root}/team`, api.get<Team>).data;
  if (!menu || !tables || !team) return null;
  const steps = [
    { done: menu.items.length > 0, title: "Add your menu", text: "Categories, dishes, prices and tax.", path: "menu", action: "Add dishes" },
    { done: tables.length > 0, title: "Set up tables", text: "Print a code for each one.", path: "tables", action: "Add tables" },
    { done: team.members.length + team.invites.length > 1, title: "Invite your team", text: "Kitchen, waiters and cashiers get their own screens.", path: "team", action: "Invite someone" },
    ...(restaurant.currencyCode === "INR"
      ? [{ done: !!restaurant.upiId, title: "Add your UPI ID", text: "Lets guests pay the exact amount from their phone.", path: "settings", action: "Add UPI ID" }]
      : []),
  ];
  const next = steps.find((step) => !step.done);
  if (!next) return null;
  return (
    <section className="mb-8 rounded-xl bg-brand-deep p-5 text-white sm:p-7">
      <h2 className="display text-2xl">Get ready for your first order</h2>
      <ol className="mt-4 divide-y divide-white/12">
        {steps.map((step) => (
          <li key={step.title} className="flex items-center gap-4 py-3">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full ${step.done ? "bg-turmeric text-ink" : "border-2 border-white/35"}`}>
              {step.done && <Check className="size-4" strokeWidth={3} aria-label="Done" />}
            </span>
            <p className="flex-1">
              <span className={`text-lg font-semibold ${step.done ? "text-white/60" : ""}`}>{step.title}</span>
              {!step.done && <span className="block text-white/70">{step.text}</span>}
            </p>
            {!step.done && (
              <Link href={`/app/${restaurant.id}/${step.path}`} className={buttonClass({ variant: step === next ? "accent" : "secondary", size: "sm" })}>
                {step.action}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
