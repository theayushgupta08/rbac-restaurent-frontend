"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { Receipt } from "@/components/receipt";
import { Button, Dialog, Empty, Input, LoadError, Loading, PageHeader } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import { clock, METHOD_LABEL, money, plural } from "@/lib/format";
import type { PaymentMethod, TableSession } from "@/lib/types";

export default function BillsPage() {
  const { root, restaurant, pollMs } = useWorkspace();
  const [date, setDate] = useState("");
  const { data, error, mutate } = useSWR(
    `${root}/bills${date && `?date=${date}`}`,
    api.get<{ date: string; sessions: TableSession[] }>,
    { refreshInterval: pollMs, keepPreviousData: true },
  );
  const [open, setOpen] = useState<TableSession | null>(null);

  if (error && !data) return <LoadError error={error} retry={() => void mutate()} />;
  if (!data) return <Loading label="Loading bills" />;
  const total = data.sessions.reduce((sum, session) => sum + session.bill.totalMinor, 0);
  const methods = (["CASH", "UPI", "CARD"] as PaymentMethod[]).flatMap((method) => {
    const paid = data.sessions.filter((session) => session.payment?.method === method);
    return paid.length ? [{ method, count: paid.length, amount: paid.reduce((sum, session) => sum + session.bill.totalMinor, 0) }] : [];
  });

  return (
    <>
      <PageHeader title="Bills">
        <Input type="date" aria-label="Date" value={date || data.date} onChange={(event) => setDate(event.target.value)} className="w-44!" />
      </PageHeader>
      {!data.sessions.length ? (
        <Empty title="No bills on this day">Bills appear here once a table has paid.</Empty>
      ) : (
        <div className="print:hidden">
          <div className="mb-5 flex flex-wrap items-baseline gap-x-8 gap-y-2">
            <p><strong className="display text-3xl">{money(total, restaurant.currencyCode)}</strong> <span className="text-lg text-muted">from {plural(data.sessions.length, "bill")}</span></p>
            {methods.map(({ method, count, amount }) => (
              <p key={method} className="text-lg"><span className="font-semibold">{METHOD_LABEL[method]}</span> {money(amount, restaurant.currencyCode)} <span className="text-muted">({count})</span></p>
            ))}
          </div>
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper tabular-nums">
            {data.sessions.map((session) => (
              <li key={session.id}>
                <button type="button" onClick={() => setOpen(session)} className="grid w-full grid-cols-[4rem_1fr_auto] items-center gap-3 px-4 py-3 text-left hover:bg-ground sm:grid-cols-[5rem_1fr_6rem_6rem_7rem]">
                  <span className="text-muted">{session.billNumber === null ? "" : `No. ${session.billNumber}`}</span>
                  <span className="font-semibold">{session.table.name}</span>
                  <span className="hidden text-muted sm:block">{session.closedAt && clock(session.closedAt, restaurant.timezone)}</span>
                  <span className="hidden sm:block">{session.payment && METHOD_LABEL[session.payment.method]}</span>
                  <span className="text-right text-lg font-bold">{money(session.bill.totalMinor, session.currencyCode)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open && (
        <Dialog title={open.billNumber === null ? "Bill" : `Bill ${open.billNumber}`} onClose={() => setOpen(null)} footer={<Button onClick={() => window.print()}><Printer className="size-5" /> Print receipt</Button>}>
          <Receipt session={open} issuer={restaurant} />
        </Dialog>
      )}
    </>
  );
}
