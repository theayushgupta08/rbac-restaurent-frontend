"use client";

import { BellRing, HandPlatter, Plus, Printer, ReceiptText } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { MenuBrowser } from "@/components/menu-browser";
import { OrderSheet } from "@/components/order-sheet";
import { Receipt } from "@/components/receipt";
import { useToast } from "@/components/toast";
import { buttonClass } from "@/components/button-style";
import { ActionButton, Badge, Button, Dialog, Empty, Field, Input, LoadError, Loading, PageHeader } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import { summarizeCart } from "@/lib/cart";
import { duration, METHOD_LABEL, minutesSince, money, plural, STATUS_LABEL } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { Cart, FloorTable, Menu, Order, OrderStatus, PaymentMethod, TableSession } from "@/lib/types";
import Link from "next/link";

const billed = (order: Order) => order.status !== "CANCELLED" && order.status !== "REJECTED";

function tableState(table: FloorTable) {
  const orders = table.session?.orders.filter(billed) ?? [];
  const has = (status: OrderStatus) => orders.some((order) => order.status === status);
  if (!table.session) return { label: "Free", tone: "neutral" as const };
  if (table.requests.some((request) => request.type === "BILL")) return { label: "Wants the bill", tone: "wait" as const };
  if (has("READY")) return { label: "Food ready", tone: "good" as const };
  if (has("PENDING_APPROVAL")) return { label: "New order", tone: "wait" as const };
  if (has("PREPARING") || has("ACCEPTED")) return { label: "In the kitchen", tone: "neutral" as const };
  if (has("SERVED")) return { label: "Served", tone: "neutral" as const };
  return { label: "No live orders", tone: "bad" as const };
}

export default function FloorPage() {
  const { root, pollMs, restaurant, role } = useWorkspace();
  const { data, error, mutate } = useSWR(`${root}/floor`, api.get<FloorTable[]>, { refreshInterval: pollMs });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paid, setPaid] = useState<TableSession | null>(null);
  const now = useNow();
  const toast = useToast();

  if (error && !data) return <LoadError error={error} retry={() => void mutate()} />;
  if (!data) return <Loading label="Loading tables" />;

  const selected = data.find((table) => table.id === selectedId);
  const calls = data.flatMap((table) => table.requests.map((request) => ({ table, request })));
  const ready = data.flatMap((table) =>
    (table.session?.orders ?? []).filter((order) => order.status === "READY").map((order) => ({ table, order })),
  );
  const occupied = data.filter((table) => table.session).length;
  const act = (work: () => Promise<unknown>, done?: string) =>
    toast.run(async () => {
      await work();
      await mutate();
    }, done);

  return (
    <>
      <PageHeader title="Floor">
        {data.length > 0 && (
          <p className="text-lg text-muted">
            {occupied} of {plural(data.length, "table")} in use
          </p>
        )}
      </PageHeader>

      {(calls.length > 0 || ready.length > 0) && (
        <section aria-label="Needs attention" className="mb-7 divide-y divide-line rounded-xl border border-line bg-paper print:hidden">
          {calls.map(({ table, request }) => (
            <div key={request.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <BellRing className="size-5 text-turmeric-ink" aria-hidden />
              <p className="flex-1 text-lg">
                <strong>{table.name}</strong> {request.type === "BILL" ? "wants the bill" : "is calling"}
                <span className="text-muted"> · {duration(minutesSince(request.createdAt, now))}</span>
              </p>
              <ActionButton variant="accent" size="sm" action={() => act(() => api.post(`${root}/service-requests/${request.id}/resolve`))}>
                On my way
              </ActionButton>
            </div>
          ))}
          {ready.map(({ table, order }) => (
            <div key={order.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <HandPlatter className="size-5 text-leaf" aria-hidden />
              <p className="flex-1 text-lg">
                <strong>{table.name}</strong> {order.items.map((item) => `${item.quantity} ${item.itemNameSnapshot}`).join(", ")}
              </p>
              {role === "CASHIER" ? (
                <Badge tone="good">Ready</Badge>
              ) : (
                <ActionButton variant="good" size="sm" action={() => act(() => api.patch(`${root}/orders/${order.id}/status`, { status: "SERVED" }))}>
                  Mark served
                </ActionButton>
              )}
            </div>
          ))}
        </section>
      )}

      {!data.length ? (
        <Empty
          title="No tables yet"
          action={role === "OWNER_ADMIN" && <Link href={`/app/${restaurant.id}/tables`} className={buttonClass()}>Add tables</Link>}
        >
          Add your tables to print their codes and start taking orders.
        </Empty>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 print:hidden">
          {data.map((table) => {
            const state = tableState(table);
            return (
              <li key={table.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(table.id)}
                  className={`flex h-36 w-full flex-col justify-between rounded-xl border p-4 text-left transition-colors hover:border-brand-mid ${
                    table.session ? "border-line bg-paper" : "border-dashed border-[#cbc1d8]"
                  }`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="display text-xl">{table.name}</span>
                    {table.session && <span className="text-muted">{duration(minutesSince(table.session.openedAt, now))}</span>}
                  </span>
                  <span className="flex flex-wrap items-end justify-between gap-1">
                    {table.session ? <Badge tone={state.tone}>{state.label}</Badge> : <span className="text-muted">Free</span>}
                    {table.session && <span className="text-lg font-bold">{money(table.session.bill.totalMinor, restaurant.currencyCode)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && !paid && (
        <TableDialog table={selected} act={act} onClose={() => setSelectedId(null)} onPaid={(session) => { setPaid(session); void mutate(); }} />
      )}
      {paid && (
        <Dialog
          title="Paid"
          onClose={() => { setPaid(null); setSelectedId(null); }}
          footer={<Button onClick={() => window.print()}><Printer className="size-5" /> Print receipt</Button>}
        >
          <Receipt session={paid} issuer={restaurant} />
        </Dialog>
      )}
    </>
  );
}

function TableDialog({
  table,
  act,
  onClose,
  onPaid,
}: {
  table: FloorTable;
  act: (work: () => Promise<unknown>, done?: string) => Promise<boolean>;
  onClose: () => void;
  onPaid: (session: TableSession) => void;
}) {
  const { root, role, restaurant } = useWorkspace();
  const [view, setView] = useState<"orders" | "order" | "pay">("orders");
  const { session } = table;
  const orders = session?.orders ?? [];
  const live = orders.filter(billed);
  const unfinished = live.filter((order) => order.status !== "SERVED").length;
  const canSettle = role === "OWNER_ADMIN" || role === "CASHIER";

  if (view === "order") return <TakeOrder table={table} onClose={() => setView("orders")} />;
  if (view === "pay" && session) return <Settle session={session} onClose={() => setView("orders")} onPaid={onPaid} />;

  return (
    <Dialog
      title={table.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={() => setView("order")}>
            <Plus className="size-5" /> Add order
          </Button>
          {session && !live.length && (
            <ActionButton
              action={async () => {
                if (await act(() => api.post(`${root}/sessions/${session.id}/release`), `${table.name} is free`)) onClose();
              }}
            >
              Free the table
            </ActionButton>
          )}
          {live.length > 0 && canSettle && (
            <Button onClick={() => setView("pay")} disabled={unfinished > 0}>
              <ReceiptText className="size-5" /> Take payment
            </Button>
          )}
        </>
      }
    >
      {!session && <p className="text-lg text-muted">This table is free. Guests can order from their phones, or you can take an order here.</p>}
      <ol className="space-y-5">
        {orders.map((order) => (
          <li key={order.id}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold">
                Order {order.roundNumber}
                {order.placedBy && <span className="font-normal text-muted"> · {order.placedBy.name}</span>}
              </h3>
              <Badge tone={order.status === "READY" ? "good" : order.status === "PENDING_APPROVAL" ? "wait" : billed(order) ? "neutral" : "bad"}>
                {STATUS_LABEL[order.status]}
              </Badge>
            </div>
            <ul className={`mt-1 ${billed(order) ? "" : "text-muted line-through"}`}>
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-0.5">
                  <span>
                    {item.quantity} {item.itemNameSnapshot}
                    {item.note && <span className="text-muted"> · {item.note}</span>}
                  </span>
                  <span>{money(item.lineSubtotalMinor, session!.currencyCode)}</span>
                </li>
              ))}
            </ul>
            {order.notes && <p className="mt-1 text-muted">Note: {order.notes}</p>}
            {order.rejectionReason && <p className="mt-1 text-muted">Reason: {order.rejectionReason}</p>}
            <div className="mt-1 -ml-3 flex">
              {order.status === "READY" && role !== "CASHIER" && (
                <ActionButton size="sm" variant="ghost" action={() => act(() => api.patch(`${root}/orders/${order.id}/status`, { status: "SERVED" }))}>
                  Mark served
                </ActionButton>
              )}
              {role === "OWNER_ADMIN" && billed(order) && order.status !== "PENDING_APPROVAL" && (
                <RemoveOrder order={order} act={act} />
              )}
            </div>
          </li>
        ))}
      </ol>
      {session && live.length > 0 && (
        <div className="mt-5 border-t border-line pt-3">
          <p className="flex justify-between text-xl font-bold">
            <span>Total</span>
            <span>{money(session.bill.totalMinor, session.currencyCode)}</span>
          </p>
          <p className="text-muted">
            Includes {money(session.bill.taxMinor, session.currencyCode)} tax
            {canSettle && unfinished > 0 && `. ${plural(unfinished, "order")} still to be served before payment.`}
          </p>
        </div>
      )}
      {restaurant.autoAcceptOrders || !orders.some((order) => order.status === "PENDING_APPROVAL") ? null : (
        <p className="mt-3 text-muted">New orders are accepted on the kitchen screen.</p>
      )}
    </Dialog>
  );
}

function RemoveOrder({ order, act }: { order: Order; act: (work: () => Promise<unknown>, done?: string) => Promise<boolean> }) {
  const { root } = useWorkspace();
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button size="sm" variant="danger" onClick={() => setAsking(true)}>Take off the bill</Button>;
  return (
    <span className="flex flex-wrap items-center gap-1 pl-3">
      Remove this order?
      <ActionButton
        size="sm"
        variant="danger"
        action={() => act(() => api.patch(`${root}/orders/${order.id}/status`, { status: "CANCELLED", reason: "Removed by the owner" }), "Order removed")}
      >
        Remove
      </ActionButton>
      <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>Keep</Button>
    </span>
  );
}

function TakeOrder({ table, onClose }: { table: FloorTable; onClose: () => void }) {
  const { root, restaurant, refresh } = useWorkspace();
  const { data, error, mutate } = useSWR(`${root}/menu`, api.get<Menu>);
  const [cart, setCart] = useState<Cart>({});
  const [reviewing, setReviewing] = useState(false);
  const toast = useToast();
  const inclusive = restaurant.taxPricingMode === "INCLUSIVE";

  if (!data) {
    return (
      <Dialog title={`Order for ${table.name}`} onClose={onClose}>
        {error ? <LoadError error={error} retry={() => void mutate()} /> : <Loading />}
      </Dialog>
    );
  }
  const categories = data.categories.filter((category) => category.isActive);
  const menu = {
    categories,
    items: data.items.filter(
      (item) => item.isActive && (!item.categoryId || categories.some((category) => category.id === item.categoryId)),
    ),
  };
  const summary = summarizeCart(cart, menu, inclusive);

  if (reviewing) {
    return (
      <OrderSheet
        menu={menu}
        currency={restaurant.currencyCode}
        inclusive={inclusive}
        cart={cart}
        onCart={setCart}
        path={`${root}/tables/${table.id}/orders`}
        onClose={() => setReviewing(false)}
        onStale={() => void mutate()}
        onPlaced={() => {
          toast.show("Sent to the kitchen");
          void refresh();
          onClose();
        }}
      />
    );
  }
  return (
    <Dialog
      wide
      title={`Order for ${table.name}`}
      onClose={onClose}
      footer={
        <Button size="lg" className="w-full" disabled={!summary.count} onClick={() => setReviewing(true)}>
          {summary.count ? `Review ${plural(summary.count, "dish", "dishes")} · ${money(summary.totalMinor, restaurant.currencyCode)}` : "Choose dishes"}
        </Button>
      }
    >
      <div className="-m-5 bg-ground px-4 pb-6">
        <MenuBrowser menu={menu} currency={restaurant.currencyCode} cart={cart} onCart={setCart} stickyTop="top-0" />
      </div>
    </Dialog>
  );
}

function Settle({ session, onClose, onPaid }: { session: TableSession; onClose: () => void; onPaid: (session: TableSession) => void }) {
  const { root, restaurant } = useWorkspace();
  const [method, setMethod] = useState<PaymentMethod>(restaurant.currencyCode === "INR" ? "UPI" : "CARD");
  const [reference, setReference] = useState("");
  const [tendered, setTendered] = useState("");
  const toast = useToast();
  const total = session.bill.totalMinor;
  const change = Math.round(Number(tendered) * 100) - total;
  const methods: PaymentMethod[] = restaurant.currencyCode === "INR" ? ["UPI", "CASH", "CARD"] : ["CARD", "CASH"];

  return (
    <Dialog
      title={`Payment for ${session.table.name}`}
      onClose={onClose}
      footer={
        <ActionButton
          size="lg"
          className="w-full"
          action={() =>
            toast.run(async () => {
              onPaid(
                await api.post<TableSession>(`${root}/sessions/${session.id}/settle`, {
                  method,
                  expectedTotalMinor: total,
                  reference: method === "CASH" ? undefined : reference.trim() || undefined,
                }),
              );
            })
          }
        >
          {METHOD_LABEL[method]} received · {money(total, session.currencyCode, true)}
        </ActionButton>
      }
    >
      <p className="text-center">
        <span className="text-muted">To pay</span>
        <strong className="display block text-5xl">{money(total, session.currencyCode, true)}</strong>
      </p>
      <fieldset className="mt-6">
        <legend className="mb-2 font-semibold">How did they pay?</legend>
        <div className="grid grid-flow-col gap-2">
          {methods.map((option) => (
            <label
              key={option}
              className="grid h-14 place-items-center rounded-lg border border-line text-lg font-semibold has-checked:border-brand has-checked:bg-brand-wash has-focus-visible:outline-2 has-focus-visible:outline-brand-mid"
            >
              <input type="radio" name="method" className="sr-only" checked={method === option} onChange={() => setMethod(option)} />
              {METHOD_LABEL[option]}
            </label>
          ))}
        </div>
      </fieldset>
      {method === "CASH" ? (
        <Field label="Cash given (optional)" className="mt-5" hint={tendered && change >= 0 ? `Give back ${money(change, session.currencyCode, true)}` : undefined}>
          <Input type="number" inputMode="decimal" min="0" step="0.01" value={tendered} onChange={(event) => setTendered(event.target.value)} />
        </Field>
      ) : (
        <Field label="Reference (optional)" className="mt-5" hint="The last digits of the transaction help if a payment is disputed.">
          <Input value={reference} maxLength={60} onChange={(event) => setReference(event.target.value)} />
        </Field>
      )}
    </Dialog>
  );
}
