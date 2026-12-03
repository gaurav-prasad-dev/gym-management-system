import { Prisma } from '@prisma/client';

export type MoneyInput = number | string | Prisma.Decimal;

/**
 * Converts a monetary amount into integer paise/cents to avoid floating-point drift.
 */
export function toCents(amount: MoneyInput): number {
  const num = typeof amount === 'string' ? Number(amount) : Number(amount.toString());
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid monetary value: ${String(amount)}`);
  }
  return Math.round(num * 100);
}

/**
 * Converts integer paise/cents back to a standard 2-decimal number.
 */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Converts integer paise/cents to a fixed-precision Prisma.Decimal.
 */
export function centsToDecimal(cents: number): Prisma.Decimal {
  return new Prisma.Decimal((Math.round(cents) / 100).toFixed(2));
}

/**
 * Converts any valid MoneyInput into a fixed-precision Prisma.Decimal.
 */
export function toDecimal(amount: MoneyInput): Prisma.Decimal {
  return centsToDecimal(toCents(amount));
}

export function sumCents(values: MoneyInput[]): number {
  return values.reduce<number>((acc, val) => acc + toCents(val), 0);
}
