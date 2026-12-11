import { BadRequestException } from '@nestjs/common';
import { assertMinorAmount, calculateTaxMinor } from './money';

describe('restaurant money calculations', () => {
  it('calculates tax added to tax-exclusive prices in minor units', () => {
    expect(calculateTaxMinor(10000, 500, false)).toBe(500);
  });

  it('extracts tax from tax-inclusive prices with per-line rounding', () => {
    expect(calculateTaxMinor(10000, 500, true)).toBe(476);
  });

  it('returns zero tax for zero-rate items', () => {
    expect(calculateTaxMinor(999, 0, false)).toBe(0);
    expect(calculateTaxMinor(999, 0, true)).toBe(0);
  });

  it('rejects negative and out-of-range totals', () => {
    expect(() => assertMinorAmount(-1)).toThrow(BadRequestException);
    expect(() => assertMinorAmount(2147483648)).toThrow(BadRequestException);
  });
});
