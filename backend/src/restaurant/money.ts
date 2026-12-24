import { BadRequestException } from '@nestjs/common';
import { DiningOrderStatus } from '@prisma/client';

/** Prices are stored in 1/100 units, so only two-decimal currencies work. */
export const SUPPORTED_CURRENCIES = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'SGD',
  'AUD',
  'CAD',
  'NZD',
  'MYR',
  'SAR',
  'QAR',
  'LKR',
  'NPR',
  'BDT',
  'ZAR',
];

const NOT_BILLED: DiningOrderStatus[] = [
  DiningOrderStatus.CANCELLED,
  DiningOrderStatus.REJECTED,
];

interface BillableOrder {
  status: DiningOrderStatus;
  items: Array<{ lineSubtotalMinor: number; taxRateBpsSnapshot: number }>;
}

export function calculateTaxMinor(
  amountMinor: number,
  taxRateBps: number,
  inclusive: boolean,
) {
  const denominator = inclusive ? 10000 + taxRateBps : 10000;
  return Math.floor((amountMinor * taxRateBps + denominator / 2) / denominator);
}

export function assertMinorAmount(amountMinor: number) {
  if (
    !Number.isSafeInteger(amountMinor) ||
    amountMinor < 0 ||
    amountMinor > 2147483647
  ) {
    throw new BadRequestException('Amount exceeds the supported range');
  }
}

export const isBilled = (order: { status: DiningOrderStatus }) =>
  !NOT_BILLED.includes(order.status);

/** Totals for a table: tax is rounded per line, then summed. */
export function computeBill(orders: BillableOrder[], inclusive: boolean) {
  let listedMinor = 0;
  let taxMinor = 0;
  const taxByRate = new Map<number, number>();
  for (const order of orders.filter(isBilled)) {
    for (const item of order.items) {
      const tax = calculateTaxMinor(
        item.lineSubtotalMinor,
        item.taxRateBpsSnapshot,
        inclusive,
      );
      listedMinor += item.lineSubtotalMinor;
      taxMinor += tax;
      if (item.taxRateBpsSnapshot > 0) {
        taxByRate.set(
          item.taxRateBpsSnapshot,
          (taxByRate.get(item.taxRateBpsSnapshot) ?? 0) + tax,
        );
      }
    }
  }
  const bill = {
    subtotalMinor: inclusive ? listedMinor - taxMinor : listedMinor,
    taxMinor,
    totalMinor: inclusive ? listedMinor : listedMinor + taxMinor,
    taxByRate: [...taxByRate]
      .sort(([a], [b]) => a - b)
      .map(([rateBps, amountMinor]) => ({ rateBps, amountMinor })),
  };
  assertMinorAmount(bill.totalMinor);
  return bill;
}
