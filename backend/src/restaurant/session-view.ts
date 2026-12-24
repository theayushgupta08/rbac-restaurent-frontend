import { Prisma, TaxPricingMode } from '@prisma/client';
import { computeBill } from './money';

export const ORDER_SELECT = {
  id: true,
  roundNumber: true,
  status: true,
  autoAccepted: true,
  notes: true,
  rejectionReason: true,
  createdAt: true,
  approvedAt: true,
  readyAt: true,
  updatedAt: true,
  placedBy: { select: { name: true } },
  items: {
    select: {
      id: true,
      menuItemId: true,
      itemNameSnapshot: true,
      quantity: true,
      note: true,
      unitPriceMinorSnapshot: true,
      taxRateBpsSnapshot: true,
      lineSubtotalMinor: true,
    },
  },
} satisfies Prisma.DiningOrderSelect;

export const SESSION_SELECT = {
  id: true,
  status: true,
  openedAt: true,
  closedAt: true,
  billNumber: true,
  taxPricingModeSnapshot: true,
  currencyCodeSnapshot: true,
  restaurant: { select: { currencyCode: true, taxPricingMode: true } },
  table: { select: { id: true, name: true } },
  orders: { orderBy: { roundNumber: 'asc' }, select: ORDER_SELECT },
  payment: {
    select: {
      amountMinor: true,
      method: true,
      reference: true,
      createdAt: true,
    },
  },
} satisfies Prisma.TableSessionSelect;

type SessionRow = Prisma.TableSessionGetPayload<{
  select: typeof SESSION_SELECT;
}>;

/** One shape for guests, staff and receipts, with the running or final bill. */
export function toSessionView(session: SessionRow) {
  const {
    restaurant,
    taxPricingModeSnapshot,
    currencyCodeSnapshot,
    ...visible
  } = session;
  const taxPricingMode = taxPricingModeSnapshot ?? restaurant.taxPricingMode;
  return {
    ...visible,
    currencyCode: currencyCodeSnapshot ?? restaurant.currencyCode,
    taxPricingMode,
    bill: computeBill(
      session.orders,
      taxPricingMode === TaxPricingMode.INCLUSIVE,
    ),
  };
}
