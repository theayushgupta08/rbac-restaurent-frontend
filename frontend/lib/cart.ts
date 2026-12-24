import type { Cart, GuestMenu } from "./types";

type PricedMenu = Pick<GuestMenu, "items" | "categories">;

export function setQuantity(cart: Cart, id: string, quantity: number): Cart {
  const next = { ...cart };
  if (quantity <= 0) delete next[id];
  else next[id] = { ...next[id], quantity: Math.min(quantity, 50) };
  return next;
}

/** Cart lines that still match a dish on the menu, with an estimated total. */
export function summarizeCart(cart: Cart, menu: PricedMenu, inclusive: boolean) {
  const lines = Object.entries(cart).flatMap(([id, line]) => {
    const item = menu.items.find((candidate) => candidate.id === id);
    return item ? [{ item, ...line }] : [];
  });
  let listed = 0;
  let tax = 0;
  for (const { item, quantity } of lines) {
    const amount = item.priceMinor * quantity;
    const rate =
      item.taxRateBps ??
      menu.categories.find((category) => category.id === item.categoryId)?.taxRateBps ??
      0;
    listed += amount;
    // Same per-line rounding as the server.
    if (!inclusive) tax += Math.floor((amount * rate + 5000) / 10000);
  }
  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    listedMinor: listed,
    taxMinor: tax,
    totalMinor: listed + tax,
  };
}

/** A v4 UUID per order attempt. `crypto.randomUUID` only exists on https pages, this works everywhere. */
export function newOrderKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
