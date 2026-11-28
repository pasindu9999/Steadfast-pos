import { describe, expect, it } from 'vitest';

import { priceInput, priceRange } from './price-text';

describe('priceRange', () => {
  it.each([
    [8900, 8900, '$89.00'],
    [8900, 9900, '$89.00 – $99.00'],
    [null, null, '—'],
    [0, 0, '$0.00'],
  ])('words %s to %s', (min, max, text) => {
    expect(priceRange(min, max)).toBe(text);
  });
});

describe('priceInput', () => {
  it.each([
    [0, '0.00'],
    [5, '0.05'],
    [123456789, '1234567.89'],
  ])('writes %i cents as it would be typed', (cents, text) => {
    expect(priceInput(cents)).toBe(text);
  });
});
