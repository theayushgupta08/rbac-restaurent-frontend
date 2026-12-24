"use client";

import { Bell, BellOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { useToast } from "@/components/toast";
import { ActionButton, Button, Dialog, LoadError, Loading, PageHeader } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import { chime } from "@/lib/chime";
import { duration, minutesSince } from "@/lib/format";
import { useNow, useStored } from "@/lib/hooks";
import type { KitchenOrder, OrderStatus } from "@/lib/types";

const COLUMNS: Array<{ status: OrderStatus; title: string; empty: string }> = [
  { status: "PENDING_APPROVAL", title: "New", empty: "No orders waiting" },
  { status: "ACCEPTED", title: "Up next", empty: "Nothing queued" },
  { status: "PREPARING", title: "Cooking", empty: "Nothing on the stove" },
  { status: "READY", title: "Ready to serve", empty: "The pass is clear" },
];
const REASONS = ["A dish has sold out", "The kitchen is closing", "Too busy right now"];

export default function KitchenPage() {
  const { root, pollMs, role } = useWorkspace();
  const { data, error, mutate } = useSWR(`${root}/orders`, api.get<KitchenOrder[]>, {
    refreshInterval: pollMs,
  });
  const [sound, setSound] = useStored("kitchenSound", false);
  const [declining, setDeclining] = useState<KitchenOrder | null>(null);
  const now = useNow();
  const toast = useToast();
  useNewOrderChime(data, sound);
  useWakeLock();

  const move = (order: KitchenOrder, status: OrderStatus, reason?: string) =>
    toast.run(async () => {
      await api.patch(`${root}/orders/${order.id}/status`, { status, reason });
      await mutate();
    });

  if (error && !data) return <LoadError error={error} retry={() => void mutate()} />;
  if (!data) return <Loading label="Loading orders" />;
  const active = data.filter((order) => order.status !== "SERVED");

  return (
    <>
      <PageHeader title="Kitchen">
        <Button
          variant="secondary"
          aria-pressed={sound}
          onClick={() => {
            if (!sound) chime();
            setSound(!sound);
          }}
        >
          {sound ? <Bell className="size-5" /> : <BellOff className="size-5" />}
          {sound ? "Sound on" : "Sound off"}
        </Button>
      </PageHeader>
      <div className="-mx-4 min-h-[70dvh] bg-brand-deep px-4 py-5 sm:mx-0 sm:rounded-xl">
        {!active.length ? (
          <div className="grid min-h-[60dvh] place-items-center text-center text-white">
            <div>
              <p className="display text-3xl">All caught up</p>
              <p className="mt-2 text-lg text-white/70">New orders appear here the moment they are placed.</p>
            </div>
          </div>
        ) : (
          <div className="flex snap-x gap-5 overflow-x-auto pb-3 xl:grid xl:grid-cols-4">
            {COLUMNS.map((column) => {
              const orders = active.filter((order) => order.status === column.status);
              return (
                <section key={column.status} className="w-[82vw] max-w-80 shrink-0 snap-start xl:w-auto xl:max-w-none">
                  <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-white">
                    {column.title}
                    {orders.length > 0 && (
                      <span className={`rounded-md px-2 ${column.status === "PENDING_APPROVAL" ? "bg-turmeric text-ink" : "bg-white/15"}`}>
                        {orders.length}
                      </span>
                    )}
                  </h2>
                  <div className="space-y-4">
                    {!orders.length && <p className="text-white/60">{column.empty}</p>}
                    {orders.map((order) => (
                      <Ticket key={order.id} order={order} now={now}>
                        {order.status === "PENDING_APPROVAL" && (
                          <>
                            <ActionButton className="flex-1" action={() => move(order, "ACCEPTED")}>Accept</ActionButton>
                            <Button variant="danger" onClick={() => setDeclining(order)}>Decline</Button>
                          </>
                        )}
                        {order.status === "ACCEPTED" && (
                          <ActionButton className="flex-1" action={() => move(order, "PREPARING")}>Start cooking</ActionButton>
                        )}
                        {order.status === "PREPARING" && (
                          <ActionButton variant="good" className="flex-1" action={() => move(order, "READY")}>Mark ready</ActionButton>
                        )}
                        {order.status === "READY" && role === "OWNER_ADMIN" && (
                          <ActionButton variant="secondary" className="flex-1" action={() => move(order, "SERVED")}>Mark served</ActionButton>
                        )}
                        {(order.status === "ACCEPTED" || order.status === "PREPARING") && (
                          <Button variant="danger" onClick={() => setDeclining(order)}>Cancel</Button>
                        )}
                      </Ticket>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
      {declining && (
        <Dialog
          title={`${declining.status === "PENDING_APPROVAL" ? "Decline" : "Cancel"} the order for ${declining.session.table.name}?`}
          onClose={() => setDeclining(null)}
        >
          <p className="mb-4 text-muted">The guests see the reason you choose.</p>
          <div className="grid gap-2">
            {REASONS.map((reason) => (
              <ActionButton
                key={reason}
                variant="secondary"
                action={async () => {
                  const status = declining.status === "PENDING_APPROVAL" ? "REJECTED" : "CANCELLED";
                  await move(declining, status, reason);
                  setDeclining(null);
                }}
              >
                {reason}
              </ActionButton>
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}

function Ticket({ order, now, children }: { order: KitchenOrder; now: number; children: React.ReactNode }) {
  const minutes = minutesSince(order.createdAt, now);
  const late = order.status !== "READY" && minutes >= 20;
  const slow = order.status !== "READY" && minutes >= 10;
  return (
    <article className="ticket animate-print rounded-t-lg">
      <header
        className={`flex items-baseline justify-between gap-2 rounded-t-lg px-4 py-2.5 ${
          late ? "bg-chili text-white" : slow ? "bg-turmeric" : "bg-brand-wash"
        }`}
      >
        <h3 className="display text-xl">{order.session.table.name}</h3>
        <span className="font-semibold">{duration(minutes)}</span>
      </header>
      <ul className="px-4 pt-3 text-lg leading-snug">
        {order.items.map((item) => (
          <li key={item.id} className="flex gap-3 py-1">
            <span className="min-w-5 font-bold">{item.quantity}</span>
            <span>
              {item.itemNameSnapshot}
              {item.note && <em className="block text-base font-semibold text-chili not-italic">{item.note}</em>}
            </span>
          </li>
        ))}
      </ul>
      {order.notes && <p className="mx-4 mt-2 rounded-md bg-turmeric-wash px-3 py-1.5 font-semibold">{order.notes}</p>}
      <p className="px-4 pt-2 text-sm text-muted">
        Order {order.roundNumber}
        {order.placedBy ? ` · taken by ${order.placedBy.name}` : " · from the table"}
      </p>
      <div className="flex gap-1 px-3 pt-2 pb-3">{children}</div>
    </article>
  );
}

function useNewOrderChime(orders: KitchenOrder[] | undefined, enabled: boolean) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!orders) return;
    const isNew = seen.current && orders.some((order) => !seen.current!.has(order.id));
    seen.current = new Set(orders.map((order) => order.id));
    if (isNew && enabled) chime();
  }, [orders, enabled]);
}

/** Keeps a wall-mounted tablet from going to sleep. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let ended = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await navigator.wakeLock?.request("screen").catch(() => undefined);
      if (ended) void next?.release();
      else lock = next;
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
}
