import type { Diet, OrderStatus, PaymentMethod, Role } from "./types";

const localeFor = (currency: string) => (currency === "INR" ? "en-IN" : undefined);

/** Whole amounts drop their decimals; receipts pass `exact`. */
export function money(minor: number, currency: string, exact = false) {
  return new Intl.NumberFormat(localeFor(currency), {
    style: "currency",
    currency,
    minimumFractionDigits: exact || minor % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function compactMoney(minor: number, currency: string) {
  return new Intl.NumberFormat(localeFor(currency), {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
  }).format(minor / 100);
}

export const percent = (bps: number) => `${bps / 100}%`;

export const clock = (iso: string, timeZone?: string) =>
  new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  });

export const dayLabel = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    ...options,
    timeZone: "UTC",
  });

export function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000));
}

export function duration(minutes: number) {
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** "250.50" to 25050, without floating-point surprises. */
export function toMinor(value: string) {
  return Math.round(Number(value) * 100);
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER_ADMIN: "Owner",
  KITCHEN: "Kitchen",
  WAITER: "Waiter",
  CASHIER: "Cashier",
};

export const ROLE_SUMMARY: Record<Role, string> = {
  OWNER_ADMIN: "Everything, including menu, team and reports",
  KITCHEN: "Accepts orders, cooks them, marks dishes sold out",
  WAITER: "Takes orders, serves, answers calls",
  CASHIER: "Takes payment, closes bills, sees the day's sales",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_APPROVAL: "Waiting",
  ACCEPTED: "Accepted",
  PREPARING: "Cooking",
  READY: "Ready",
  SERVED: "Served",
  REJECTED: "Declined",
  CANCELLED: "Cancelled",
};

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Cash",
  UPI: "UPI",
  CARD: "Card",
};

export const DIET_LABEL: Record<Diet, string> = {
  VEG: "Vegetarian",
  EGG: "Contains egg",
  NON_VEG: "Non-vegetarian",
  VEGAN: "Vegan",
};
