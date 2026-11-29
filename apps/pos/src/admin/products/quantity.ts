import { MAX_STOCK_QTY } from '@pos/core';

/** A typed number of units, from 0 to the most one entry may add. `null` for anything else. */
export function parseQty(text: string): number | null {
  const digits = text.trim();
  if (!/^\d+$/.test(digits)) return null;
  const qty = Number(digits);
  return qty <= MAX_STOCK_QTY ? qty : null;
}
