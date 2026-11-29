/** What a screen reader is told when the sale changes. */
import { findLine } from './cart';
import type { CartStore } from './cart-store';
import { discountAmount } from './describe-discount';

export type SpokenCart = Pick<CartStore, 'lines' | 'cartDiscount' | 'scanHistory' | 'committing'>;

/** `null` when there is nothing to say. */
export function describeCartChange(before: SpokenCart, after: SpokenCart): string | null {
  if (after.lines.length === 0) {
    const [first] = before.lines;
    // A sale that was saved or parked says so itself.
    if (!first || before.committing) return null;
    return before.lines.length === 1 ? `Removed ${first.name}` : 'Sale cleared';
  }

  const units = after.lines.reduce((sum, line) => sum + line.qty, 0);
  // Several at once into an empty till: a parked sale brought back.
  if (before.lines.length === 0 && units > 1) return `${units} items on the sale`;

  const removed = before.lines.find((line) => !findLine(after, line.key));
  if (removed) return `Removed ${removed.name}`;

  // A scan or a search pick adds to the history; a quantity button doesn't.
  const picked =
    after.scanHistory.length > before.scanHistory.length ? after.scanHistory.at(-1) : undefined;

  for (const { key, name, qty, discount } of after.lines) {
    const old = findLine(before, key);
    if (!old || old.qty !== qty) {
      if (old && picked !== key) return `${name}, quantity ${qty}`;
      return qty === 1 ? `Added ${name}` : `Added ${name}, quantity ${qty}`;
    }
    if ((discount ?? null) !== (old.discount ?? null)) {
      return discount
        ? `Discount of ${discountAmount(discount)} on ${name}`
        : `Discount removed from ${name}`;
    }
  }

  if (after.cartDiscount === before.cartDiscount) return null;
  return after.cartDiscount
    ? `Cart discount of ${discountAmount(after.cartDiscount)}`
    : 'Cart discount removed';
}
