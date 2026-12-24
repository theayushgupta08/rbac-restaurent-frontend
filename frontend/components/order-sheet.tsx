"use client";

import { useRef, useState } from "react";
import { api, ApiError, errorMessage } from "@/lib/api";
import { newOrderKey, setQuantity, summarizeCart } from "@/lib/cart";
import { money } from "@/lib/format";
import type { Cart, GuestMenu, Order } from "@/lib/types";
import { Stepper } from "./menu-browser";
import { Button, Dialog, Field, Input } from "./ui";

/** Reviews the cart and sends it. Retrying after a failure never orders twice. */
export function OrderSheet({
  menu,
  currency,
  inclusive,
  cart,
  onCart,
  path,
  onClose,
  onPlaced,
  onStale,
}: {
  menu: Pick<GuestMenu, "categories" | "items">;
  currency: string;
  inclusive: boolean;
  cart: Cart;
  onCart: (cart: Cart) => void;
  path: string;
  onClose: () => void;
  onPlaced: (result: { sessionId: string; order: Order }) => void;
  /** Called when the menu or table changed under the guest. */
  onStale: () => void;
}) {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = useRef<string | null>(null);
  const summary = summarizeCart(cart, menu, inclusive);

  const place = async () => {
    setBusy(true);
    setError("");
    key.current ??= newOrderKey();
    try {
      const result = await api.post<{ sessionId: string; order: Order }>(path, {
        idempotencyKey: key.current,
        notes: notes.trim() || undefined,
        items: summary.lines.map(({ item, quantity, note }) => ({
          menuItemId: item.id,
          quantity,
          note: note?.trim() || undefined,
        })),
      });
      onPlaced(result);
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiError && caught.status) {
        // The server answered, so nothing is pending under this key.
        key.current = null;
        onStale();
      }
      setBusy(false);
    }
  };

  return (
    <Dialog
      title="Your order"
      onClose={onClose}
      footer={
        <Button size="lg" className="w-full" onClick={place} busy={busy} disabled={!summary.count}>
          Place order · {money(summary.totalMinor, currency)}
        </Button>
      }
    >
      {summary.count === 0 && <p className="text-muted">Nothing here yet. Add a dish from the menu.</p>}
      <ul className="divide-y divide-line">
        {summary.lines.map(({ item, quantity, note }) => (
          <li key={item.id} className="py-3 first:pt-0">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{item.name}</p>
                <p className="text-muted">
                  {money(item.priceMinor * quantity, currency)}
                  {!item.isAvailable && <strong className="text-chili"> · Sold out</strong>}
                </p>
              </div>
              <Stepper
                name={item.name}
                quantity={quantity}
                onChange={(next) => onCart(setQuantity(cart, item.id, next))}
              />
            </div>
            <Input
              value={note ?? ""}
              maxLength={140}
              onChange={(event) => onCart({ ...cart, [item.id]: { quantity, note: event.target.value } })}
              placeholder="Add a request, like no onion"
              aria-label={`Request for ${item.name}`}
              className="mt-2 h-10"
            />
          </li>
        ))}
      </ul>
      {summary.count > 0 && (
        <>
          <Field label="Note for the kitchen" className="mt-3">
            <Input value={notes} maxLength={300} onChange={(event) => setNotes(event.target.value)} placeholder="Allergies or timing" />
          </Field>
          <dl className="mt-5 space-y-1">
            {!inclusive && summary.taxMinor > 0 && (
              <>
                <Row label="Dishes" value={money(summary.listedMinor, currency)} />
                <Row label="Tax" value={money(summary.taxMinor, currency)} />
              </>
            )}
            <div className="flex justify-between text-lg font-bold">
              <dt>Total{inclusive && " including tax"}</dt>
              <dd>{money(summary.totalMinor, currency)}</dd>
            </div>
          </dl>
        </>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-chili-wash p-3 font-medium text-chili">
          {error}
        </p>
      )}
    </Dialog>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
