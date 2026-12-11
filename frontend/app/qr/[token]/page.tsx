"use client";

import axios from "axios";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { mvpApi } from "@/lib/mvp-api";
import { MvpMenuItem, MvpTableSession } from "@/types";

type QrMenu = {
  restaurant: {
    id: string;
    name: string;
    currencyCode: string;
    taxPricingMode: "INCLUSIVE" | "EXCLUSIVE";
  };
  table: { id: string; name: string };
  sessionId: string | null;
  menuItems: MvpMenuItem[];
};

type PaidBill = MvpTableSession & {
  restaurant: { name: string; currencyCode: string };
  payment: { amountMinor: number; method: string; createdAt: string };
};

function money(amountMinor: number, currencyCode: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currencyCode,
  }).format(amountMinor / 100);
}

export default function QrOrderingPage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [menu, setMenu] = useState<QrMenu | null>(null);
  const [session, setSession] = useState<MvpTableSession | null>(null);
  const [bill, setBill] = useState<PaidBill | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const idempotencyKey = useRef<string | null>(null);

  const refreshSession = useCallback(async (sessionId: string) => {
    const updated = await mvpApi.getPublicSession(token, sessionId);
    setSession(updated);
    if (updated.status === "CLOSED") {
      const paidBill = await mvpApi.getPaidBill(token, sessionId);
      setBill(paidBill);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    mvpApi
      .getQrMenu(token)
      .then(async (result) => {
        if (!active) return;
        setMenu(result);
        const storageKey = `tableSession:${token}`;
        const storedSessionId = window.localStorage.getItem(storageKey);
        let currentSession: MvpTableSession | null = null;
        if (storedSessionId) {
          try {
            currentSession = await mvpApi.getPublicSession(token, storedSessionId);
          } catch (caught) {
            if (!axios.isAxiosError(caught) || caught.response?.status !== 404) {
              throw caught;
            }
            window.localStorage.removeItem(storageKey);
          }
        }
        if (!currentSession && result.sessionId) {
          currentSession = await mvpApi.getPublicSession(token, result.sessionId);
        }
        if (!currentSession) {
          currentSession = await mvpApi.startGuestSession(token);
        }
        if (!active) return;
        window.localStorage.setItem(storageKey, currentSession.id);
        setSession(currentSession);
        if (currentSession.status === "CLOSED") {
          setBill(await mvpApi.getPaidBill(token, currentSession.id));
        }
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Could not load this table.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!session?.id || session.status === "CLOSED") return;
    const timer = window.setInterval(() => {
      void refreshSession(session.id).catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Could not refresh the table session.");
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [session?.id, session?.status, refreshSession]);

  const cartTotal = useMemo(() => {
    if (!menu) return 0;
    return Object.entries(cart).reduce((sum, [id, quantity]) => {
      const item = menu.menuItems.find((candidate) => candidate.id === id);
      return sum + (item?.priceMinor ?? 0) * quantity;
    }, 0);
  }, [cart, menu]);

  const changeQuantity = (itemId: string, delta: number) => {
    setCart((current) => {
      const next = { ...current };
      const quantity = (next[itemId] ?? 0) + delta;
      if (quantity <= 0) delete next[itemId];
      else next[itemId] = Math.min(quantity, 50);
      return next;
    });
  };

  const submitOrder = async () => {
    if (!menu || !session || !Object.keys(cart).length) return;
    setSubmitting(true);
    setError("");
    if (!idempotencyKey.current) {
      idempotencyKey.current = window.crypto.randomUUID();
    }
    try {
      const result = await mvpApi.submitGuestOrder(token, {
        sessionId: session.id,
        idempotencyKey: idempotencyKey.current,
        items: Object.entries(cart).map(([menuItemId, quantity]) => ({
          menuItemId,
          quantity,
        })),
      });
      idempotencyKey.current = null;
      setCart({});
      await refreshSession(result.sessionId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your order could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };

  const cancelOrder = async (orderId: string) => {
    try {
      await mvpApi.cancelGuestOrder(token, orderId);
      if (session) await refreshSession(session.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Order cancellation failed.");
    }
  };

  const startNewSession = async () => {
    try {
      const newSession = await mvpApi.startGuestSession(token);
      window.localStorage.setItem(`tableSession:${token}`, newSession.id);
      setSession(newSession);
      setBill(null);
      setCart({});
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start a new table session.");
    }
  };

  const displaySession = bill ?? session;
  const currencyCode = menu?.restaurant.currencyCode ?? bill?.currencyCodeSnapshot ?? "INR";

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <p className="text-slate-600">Loading this table&apos;s menu…</p>
      </main>
    );
  }

  if (!menu) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow">
          <h1 className="text-2xl font-bold">This QR code is unavailable</h1>
          <p className="mt-3 text-slate-600">{error || "Ask a staff member for help."}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
              QR table ordering
            </p>
            <h1 className="mt-1 text-2xl font-bold">{menu.restaurant.name}</h1>
          </div>
          <div className="rounded-xl bg-slate-100 px-4 py-2 text-right">
            <p className="text-xs text-slate-500">Your table</p>
            <p className="font-semibold">{menu.table.name}</p>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.8fr)]">
        <section className="print:hidden">
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Menu</h2>
            <p className="mt-1 text-sm text-slate-500">
              Add dishes to your cart. You can place additional order rounds at any time.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {menu.menuItems.map((item) => (
              <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      {item.category?.name ?? "Menu"}
                    </p>
                    <h3 className="mt-1 font-semibold">{item.name}</h3>
                    {item.description && (
                      <p className="mt-1 text-sm text-slate-500">{item.description}</p>
                    )}
                  </div>
                  <p className="whitespace-nowrap font-semibold">
                    {money(item.priceMinor, currencyCode)}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs text-slate-500">
                    Tax {item.taxRateBps / 100}%
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => changeQuantity(item.id, -1)}
                      aria-label={`Remove one ${item.name}`}
                      className="h-9 w-9 rounded-full border border-slate-300 text-lg hover:bg-slate-50"
                    >
                      −
                    </button>
                    <span className="w-5 text-center text-sm font-semibold">
                      {cart[item.id] ?? 0}
                    </span>
                    <button
                      onClick={() => changeQuantity(item.id, 1)}
                      aria-label={`Add one ${item.name}`}
                      className="h-9 w-9 rounded-full bg-slate-900 text-lg text-white hover:bg-slate-700"
                    >
                      +
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Your order</h2>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
                {Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)} items
              </span>
            </div>
            {Object.keys(cart).length === 0 ? (
              <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                Your cart is empty. Choose an item from the menu.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {Object.entries(cart).map(([id, quantity]) => {
                  const item = menu.menuItems.find((candidate) => candidate.id === id);
                  if (!item) return null;
                  return (
                    <li key={id} className="flex justify-between gap-3 text-sm">
                      <span>{quantity} × {item.name}</span>
                      <span className="font-medium">
                        {money(item.priceMinor * quantity, currencyCode)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 flex justify-between border-t border-slate-200 pt-4 font-semibold">
              <span>Listed price total</span>
              <span>{money(cartTotal, currencyCode)}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Final tax is calculated at session closure using each item&apos;s tax rate.
              {menu.restaurant.taxPricingMode === "INCLUSIVE"
                ? " Listed prices include tax."
                : " Tax is added to listed prices."}
            </p>
            {error && (
              <p className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800" role="alert">
                {error}
              </p>
            )}
            <button
              disabled={!Object.keys(cart).length || submitting || session?.status === "CLOSED"}
              onClick={() => void submitOrder()}
              className="mt-5 w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? "Sending order…" : "Place order round"}
            </button>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:border-0 print:shadow-none">
            {bill && (
              <div className="mb-5 hidden print:block">
                <h1 className="text-2xl font-bold">{bill.restaurant.name}</h1>
                <p className="mt-1 text-sm">
                  Paid bill · Table {bill.table.name} ·{" "}
                  {bill.closedAt ? new Date(bill.closedAt).toLocaleString() : ""}
                </p>
              </div>
            )}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Table session</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Status refreshes every five seconds.
                </p>
              </div>
              {displaySession?.status === "CLOSED" && (
                <button
                  onClick={() => window.print()}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 print:hidden"
                >
                  Print bill
                </button>
              )}
            </div>
            {displaySession && (
              <>
                <div className="mt-4 space-y-3">
                  {displaySession.orders.map((order) => (
                    <article key={order.id} className="rounded-xl bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">
                          Round {order.roundNumber}
                        </p>
                        <span className="text-xs font-semibold text-slate-600">
                          {order.status.replaceAll("_", " ")}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-sm text-slate-600">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex justify-between gap-3">
                            <span>{item.quantity} × {item.itemNameSnapshot}</span>
                            {bill && (
                              <span>{money(item.lineSubtotalMinor, currencyCode)}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                      {order.status === "PENDING_APPROVAL" && (
                        <button
                          onClick={() => void cancelOrder(order.id)}
                          className="mt-3 text-xs font-semibold text-rose-700 hover:underline"
                        >
                          Cancel pending order
                        </button>
                      )}
                    </article>
                  ))}
                  {displaySession.orders.length === 0 && (
                    <p className="text-sm text-slate-500">No order rounds yet.</p>
                  )}
                </div>
                {displaySession.status === "CLOSED" && bill && (
                  <div className="mt-5 border-t border-slate-200 pt-4">
                    <h3 className="font-semibold">Paid bill</h3>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <dt>Subtotal</dt>
                        <dd>{money(bill.subtotalMinor ?? 0, currencyCode)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Tax</dt>
                        <dd>{money(bill.taxMinor ?? 0, currencyCode)}</dd>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                        <dt>Total paid</dt>
                        <dd>{money(bill.totalMinor ?? 0, currencyCode)}</dd>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <dt>Payment</dt>
                        <dd>Cash</dd>
                      </div>
                    </dl>
                    <button
                      onClick={() => void startNewSession()}
                      className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 print:hidden"
                    >
                      Start a new table session
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
