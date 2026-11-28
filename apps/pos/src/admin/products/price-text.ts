import { type Cents, formatAUD } from '@pos/core';

/** `$89.00`, `$89.00 – $99.00`, or a dash when nothing is on sale. */
export function priceRange(min: Cents | null, max: Cents | null): string {
  if (min === null || max === null) return '—';
  return min === max ? formatAUD(min) : `${formatAUD(min)} – ${formatAUD(max)}`;
}

/** An amount as it would be typed: `1234.50`. */
export const priceInput = (cents: Cents) => formatAUD(cents).replace(/[$,]/g, '');
