"use client";

import { BellRing, Check, Printer, ReceiptText, Smartphone } from "lucide-react";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { api, ApiError } from "@/lib/api";
import { summarizeCart } from "@/lib/cart";
import { duration, METHOD_LABEL, minutesSince, money, plural, STATUS_LABEL } from "@/lib/format";
import { useLive, useNow, useStored } from "@/lib/hooks";
import type { Cart, GuestMenu, Order, ServiceRequest, TableSession } from "@/lib/types";
import { MenuBrowser } from "./menu-browser";
import { OrderSheet } from "./order-sheet";
import { Receipt } from "./receipt";
import { useToast } from "./toast";
import { buttonClass } from "./button-style";
import { ActionButton, Badge, Button, Empty, LoadError, Loading } from "./ui";

interface TableState {
  session: TableSession | null;
  requests: ServiceRequest[];
}

const EMPTY_CART: Cart = {};

export function GuestTable({ token }: { token: string }) {
  const root = `/public/qr/${token}`;
  const menu = useSWR(root, api.get<GuestMenu>);
  const { mutate } = useSWRConfig();
  /** Re-reads the menu, the open bill and the last visit. */
  const refresh = () =>
    mutate((key) => typeof key === "string" && key.startsWith(root));
  const [visitId, setVisitId] = useStored<string | null>(`visit:${token}`, null);
  const [cart, setCart] = useStored<Cart>(`cart:${token}`, EMPTY_CART);
  const [view, setView] = useState<"menu" | "table">("menu");
  const [reviewing, setReviewing] = useState(false);
  const toast = useToast();

  const connected = useLive({ qrToken: token }, (event) => {
    if (event === "menu:updated") void mutate(root);
    else void mutate((key) => typeof key === "string" && key.startsWith(`${root}/`));
  });
  const table = useSWR(menu.data ? `${root}/table` : null, api.get<TableState>, {
    refreshInterval: connected ? 45_000 : 6_000,
  });
  const session = table.data?.session ?? null;
  // The bill this phone ordered on, kept so it can be opened after payment.
  const visit = useSWR(
    visitId && table.data && visitId !== session?.id ? `${root}/sessions/${visitId}` : null,
    api.get<TableSession>,
    { shouldRetryOnError: false },
  );
  const paid = visit.data?.payment ? visit.data : null;

  if (menu.error && !menu.data) {
    const gone = menu.error instanceof ApiError && menu.error.status === 404;
    return (
      <main className="mx-auto max-w-lg p-5 pt-24">
        {gone ? (
          <Empty title="This code is no longer active">Ask a member of staff for the current one.</Empty>
        ) : (
          <LoadError error={menu.error} retry={() => void refresh()} />
        )}
      </main>
    );
  }
  if (!menu.data) return <Loading label="Opening the menu" />;

  const { restaurant } = menu.data;
  const inclusive = restaurant.taxPricingMode === "INCLUSIVE";
  const summary = summarizeCart(cart, menu.data, inclusive);
  const openOrders = session?.orders.length ?? 0;

  return (
    <div className="mx-auto min-h-dvh max-w-2xl print:max-w-none">
      <header className="bg-brand-deep px-4 pt-5 pb-4 text-white sm:rounded-b-2xl print:hidden">
        <p className="text-lg text-turmeric">{menu.data.table.name}</p>
        <h1 className="display text-3xl">{restaurant.name}</h1>
      </header>
      <div role="tablist" className="sticky top-0 z-20 grid grid-cols-2 bg-ground px-4 pt-2 print:hidden">
        {(["menu", "table"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={view === tab}
            onClick={() => {
              setView(tab);
              window.scrollTo({ top: 0 });
            }}
            className="h-11 border-b-2 border-line text-lg font-semibold text-muted aria-selected:border-brand aria-selected:text-brand"
          >
            {tab === "menu" ? "Menu" : `Your table${openOrders ? ` (${openOrders})` : ""}`}
          </button>
        ))}
      </div>

      <main className="px-4 pb-32 print:p-0">
        {view === "menu" ? (
          <MenuBrowser menu={menu.data} currency={restaurant.currencyCode} cart={cart} onCart={setCart} stickyTop="top-[3.2rem]" />
        ) : session ? (
          <OpenBill root={root} session={session} requests={table.data!.requests} restaurant={restaurant} refresh={() => table.mutate()} onMenu={() => setView("menu")} />
        ) : paid ? (
          <PaidBill
            session={paid}
            restaurant={restaurant}
            onAgain={() => {
              setVisitId(null);
              setView("menu");
            }}
          />
        ) : (
          <div className="pt-6">
            <Empty title="Nothing ordered yet" action={<Button onClick={() => setView("menu")}>See the menu</Button>}>
              Orders from everyone at the table appear here, with one shared bill.
            </Empty>
            <CallButtons root={root} requests={table.data?.requests ?? []} refresh={() => table.mutate()} />
          </div>
        )}
      </main>

      {view === "menu" && summary.count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-2xl p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setReviewing(true)}
            className="flex h-15 w-full animate-rise items-center justify-between rounded-xl bg-brand px-5 text-lg font-semibold text-white shadow-xl hover:bg-brand-deep"
          >
            <span>{plural(summary.count, "dish", "dishes")} · {money(summary.totalMinor, restaurant.currencyCode)}</span>
            <span className="text-turmeric">Review order</span>
          </button>
        </div>
      )}
      {reviewing && (
        <OrderSheet
          menu={menu.data}
          currency={restaurant.currencyCode}
          inclusive={inclusive}
          cart={cart}
          onCart={setCart}
          path={`${root}/orders`}
          onClose={() => setReviewing(false)}
          onStale={() => void refresh()}
          onPlaced={({ sessionId, order }) => {
            setVisitId(sessionId);
            setCart(null);
            setReviewing(false);
            setView("table");
            window.scrollTo({ top: 0 });
            toast.show(order.status === "ACCEPTED" ? "The kitchen has your order" : "Order sent");
            void table.mutate();
          }}
        />
      )}
    </div>
  );
}

const STEPS = ["PENDING_APPROVAL", "ACCEPTED", "PREPARING", "READY", "SERVED"] as const;
const PROGRESS_TEXT: Record<Order["status"], string> = {
  PENDING_APPROVAL: "Waiting for the restaurant to accept",
  ACCEPTED: "Accepted. The kitchen starts soon",
  PREPARING: "Being cooked now",
  READY: "Ready, on its way to you",
  SERVED: "Served. Enjoy",
  REJECTED: "The restaurant could not take this order",
  CANCELLED: "Cancelled",
};

function OpenBill({
  root,
  session,
  requests,
  restaurant,
  refresh,
  onMenu,
}: {
  root: string;
  session: TableSession;
  requests: ServiceRequest[];
  restaurant: GuestMenu["restaurant"];
  refresh: () => Promise<unknown>;
  onMenu: () => void;
}) {
  const now = useNow();
  const toast = useToast();
  const live = session.orders.filter((order) => order.status !== "REJECTED" && order.status !== "CANCELLED");
  const allServed = live.length > 0 && live.every((order) => order.status === "SERVED");
  const { totalMinor, taxMinor } = session.bill;
  const upi =
    restaurant.upiId && allServed
      ? `upi://pay?${new URLSearchParams({
          pa: restaurant.upiId,
          pn: restaurant.name,
          am: (totalMinor / 100).toFixed(2),
          cu: "INR",
          tn: `${session.table.name} bill`,
        }).toString().replace(/\+/g, "%20")}`
      : null;

  return (
    <div className="pt-5">
      <ol className="space-y-4">
        {[...session.orders].reverse().map((order) => {
          const step = STEPS.indexOf(order.status as (typeof STEPS)[number]);
          const dropped = step < 0;
          return (
            <li key={order.id} className="rounded-xl border border-line bg-paper p-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-lg font-bold">Order {order.roundNumber}</h2>
                <span className="text-muted">{duration(minutesSince(order.createdAt, now))} ago</span>
              </div>
              {dropped ? (
                <div className="mt-1">
                  <Badge tone="bad">{STATUS_LABEL[order.status]}</Badge>
                  <p className="mt-1 font-medium">{order.rejectionReason ?? PROGRESS_TEXT[order.status]}</p>
                </div>
              ) : (
                <>
                  <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden>
                    {STEPS.map((name, index) => (
                      <span key={name} className={`h-1.5 rounded-full ${index <= step ? (order.status === "READY" || order.status === "SERVED" ? "bg-leaf" : "bg-turmeric") : "bg-line"}`} />
                    ))}
                  </div>
                  <p className="mt-2 font-semibold" aria-live="polite">{PROGRESS_TEXT[order.status]}</p>
                </>
              )}
              <ul className={`mt-2 border-t border-line pt-2 ${dropped ? "text-muted line-through" : ""}`}>
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-0.5">
                    <span>{item.quantity} {item.itemNameSnapshot}{item.note && <span className="text-muted"> · {item.note}</span>}</span>
                    <span>{money(item.lineSubtotalMinor, session.currencyCode)}</span>
                  </li>
                ))}
              </ul>
              {order.status === "PENDING_APPROVAL" && !order.placedBy && (
                <ActionButton
                  size="sm"
                  variant="danger"
                  className="mt-2 -ml-3"
                  action={() =>
                    toast.run(async () => {
                      await api.post(`${root}/orders/${order.id}/cancel`).finally(refresh);
                    }, "Order cancelled")
                  }
                >
                  Cancel this order
                </ActionButton>
              )}
            </li>
          );
        })}
      </ol>
      {live.length > 0 && (
        <div className="mt-6 flex items-end justify-between gap-4">
          <p className="text-muted">
            <span className="block text-lg font-semibold text-ink">Bill so far</span>
            Includes {money(taxMinor, session.currencyCode)} tax
          </p>
          <p className="display text-4xl">{money(totalMinor, session.currencyCode)}</p>
        </div>
      )}
      {upi && (
        <div className="mt-5 rounded-xl bg-brand-wash p-4">
          <a href={upi} className={`${buttonClass({ size: "lg" })} w-full`}>
            <Smartphone className="size-5" /> Pay {money(totalMinor, session.currencyCode)} by UPI
          </a>
          <p className="mt-2 text-center text-muted">Then show the confirmation to your cashier, who closes the bill.</p>
        </div>
      )}
      <CallButtons root={root} requests={requests} refresh={refresh} withBill={live.length > 0} />
      <Button variant="ghost" className="mt-3 w-full" onClick={onMenu}>Order something else</Button>
    </div>
  );
}

function CallButtons({ root, requests, refresh, withBill }: { root: string; requests: ServiceRequest[]; refresh: () => Promise<unknown>; withBill?: boolean }) {
  const toast = useToast();
  const options = [
    { type: "ASSISTANCE" as const, icon: BellRing, label: "Call a waiter", asked: "A waiter is coming" },
    ...(withBill ? [{ type: "BILL" as const, icon: ReceiptText, label: "Ask for the bill", asked: "Bill requested" }] : []),
  ];
  return (
    <div className={`mt-6 grid gap-2 ${withBill ? "grid-cols-2" : ""}`}>
      {options.map((option) => {
        const waiting = requests.some((request) => request.type === option.type);
        return (
          <ActionButton
            key={option.type}
            variant="secondary"
            size="lg"
            className="px-2!"
            disabled={waiting}
            action={() =>
              toast.run(async () => {
                await api.post(`${root}/service-requests`, { type: option.type });
                await refresh();
              })
            }
          >
            {waiting ? <Check className="size-5" /> : <option.icon className="size-5" />}
            {waiting ? option.asked : option.label}
          </ActionButton>
        );
      })}
    </div>
  );
}

function PaidBill({ session, restaurant, onAgain }: { session: TableSession; restaurant: GuestMenu["restaurant"]; onAgain: () => void }) {
  return (
    <div className="pt-6 print:pt-0">
      <div className="mb-5 text-center print:hidden">
        <h2 className="display text-3xl">Thank you for coming</h2>
        <p className="mt-1 text-lg text-muted">Paid by {session.payment!.method === "UPI" ? "UPI" : METHOD_LABEL[session.payment!.method].toLowerCase()}. Here is your bill.</p>
      </div>
      <div className="ticket rounded-t-lg px-5 pt-6 print:p-0">
        <Receipt session={session} issuer={restaurant} />
        <div className="h-5" />
      </div>
      <div className="mt-5 grid gap-2 print:hidden">
        <Button onClick={() => window.print()}><Printer className="size-5" /> Save or print</Button>
        <Button variant="ghost" onClick={onAgain}>Start a new order</Button>
      </div>
    </div>
  );
}
