import { BadRequestException } from '@nestjs/common';
import { DiningOrderStatus } from '@prisma/client';
import { assertMinorAmount, calculateTaxMinor, computeBill } from './money';

const order = (
  status: DiningOrderStatus,
  ...items: Array<[amount: number, rate: number]>
) => ({
  status,
  items: items.map(([lineSubtotalMinor, taxRateBpsSnapshot]) => ({
    lineSubtotalMinor,
    taxRateBpsSnapshot,
  })),
});

describe('money', () => {
  it('adds tax to exclusive prices and extracts it from inclusive ones', () => {
    expect(calculateTaxMinor(10000, 500, false)).toBe(500);
    expect(calculateTaxMinor(10000, 500, true)).toBe(476);
    expect(calculateTaxMinor(999, 0, true)).toBe(0);
  });

  it('rejects negative and out-of-range totals', () => {
    expect(() => assertMinorAmount(-1)).toThrow(BadRequestException);
    expect(() => assertMinorAmount(2147483648)).toThrow(BadRequestException);
  });

  it('bills only orders that were not rejected or cancelled', () => {
    const bill = computeBill(
      [
        order('SERVED', [10000, 500], [4000, 0]),
        order('SERVED', [2000, 1800], [10000, 500]),
        order('REJECTED', [99999, 500]),
        order('CANCELLED', [99999, 500]),
      ],
      false,
    );
    expect(bill).toEqual({
      subtotalMinor: 26000,
      taxMinor: 1360,
      totalMinor: 27360,
      taxByRate: [
        { rateBps: 500, amountMinor: 1000 },
        { rateBps: 1800, amountMinor: 360 },
      ],
    });
  });

  it('keeps the listed total when prices include tax', () => {
    const bill = computeBill([order('SERVED', [10000, 500])], true);
    expect(bill.totalMinor).toBe(10000);
    expect(bill.subtotalMinor + bill.taxMinor).toBe(10000);
  });
});
