import { describe, expect, it } from 'vitest';

import { colourSwatch } from './colour-swatch';

/** Every colour of the demo seed (`apps/api/prisma/seed/catalogue.ts`). */
const DEMO_COLOURS = [
  'Assorted',
  'Black',
  'Camel',
  'Champagne',
  'Charcoal',
  'Coral',
  'Emerald',
  'Ivory',
  'Natural',
  'Navy',
  'Olive',
  'Rust',
  'Sage',
  'Sand',
  'Sky',
  'Stone',
  'Tan',
  'Terracotta',
  'White',
];

describe('colour swatches', () => {
  it('has one for every demo colour', () => {
    expect(DEMO_COLOURS.filter((colour) => colourSwatch(colour) === undefined)).toEqual([]);
  });

  it('ignores case and surrounding spaces', () => {
    expect(colourSwatch('  navy ')).toBe(colourSwatch('Navy'));
  });

  it('has none for a name it does not know, rather than a wrong one', () => {
    expect(colourSwatch('Heathered Charcoal')).toBeUndefined();
    expect(colourSwatch('')).toBeUndefined();
    // Not a property every object has.
    expect(colourSwatch('constructor')).toBeUndefined();
  });

  it('uses no remote image', () => {
    for (const colour of DEMO_COLOURS) expect(colourSwatch(colour)).not.toContain('url(');
  });
});
