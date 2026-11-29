/** The quantities typed for a delivery, turned into movements. */
import type { AdminVariant, ReceiveStockRequest } from '@pos/core';

import { parseQty } from './quantity';

export type Delivery =
  { ok: true; lines: ReceiveStockRequest['lines']; units: number } | { ok: false; problem: string };

/**
 * `idFor` gives a variant the same movement id until the delivery is recorded, so sending it again
 * adds nothing (ARCH §7.1).
 */
export function readDelivery(
  variants: readonly AdminVariant[],
  typed: Readonly<Record<string, string>>,
  idFor: (variantId: string) => string,
): Delivery {
  const lines = [];
  for (const { id, color, size } of variants) {
    const text = typed[id]?.trim() ?? '';
    if (text === '') continue;
    const qty = parseQty(text);
    if (qty === null || qty === 0) {
      return { ok: false, problem: `${color} / ${size}: enter a whole quantity of at least 1.` };
    }
    lines.push({ movementId: idFor(id), variantId: id, qty });
  }
  if (lines.length === 0) {
    return { ok: false, problem: 'Enter a quantity for at least one variant.' };
  }
  return { ok: true, lines, units: lines.reduce((sum, line) => sum + line.qty, 0) };
}
