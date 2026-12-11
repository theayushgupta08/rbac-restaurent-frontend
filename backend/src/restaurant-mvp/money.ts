import { BadRequestException } from '@nestjs/common';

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
