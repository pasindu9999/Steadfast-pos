/** Catalogue rules shared by the back office and the API (ARCH §7.1). */
import { SKU_MAX_LENGTH } from './contracts/events.js';

/**
 * The SKU of the one placeholder variant that sells an item the catalogue does not know, at a price
 * typed by a manager (ARCH §13).
 */
export const MISC_SKU = 'MISC';

const LETTER_SIZES: Readonly<Record<string, number>> = {
  XXXS: -1,
  XXS: 0,
  'ONE SIZE': 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  '2XL': 6,
  XXXL: 7,
  '3XL': 7,
  '4XL': 8,
  '5XL': 9,
};
const NUMBER_SIZE = /^\d+(\.\d+)?$/;
/** Number sizes sort after letter sizes, and anything else after both. */
const FIRST_NUMBER_SORT = 100;
const LAST_NUMBER_SORT = 1_000_000;
const FIRST_OTHER_SORT = 2_000_000;

const collapse = (text: string) => text.trim().replace(/\s+/g, ' ');

/**
 * The display order of a size: XS to XL as the demo catalogue numbers them, then larger letter
 * sizes, then number sizes by value. `position` keeps sizes it doesn't know in the order given.
 */
export function sizeSortFor(size: string, position = 0): number {
  const key = collapse(size).toUpperCase();
  const letter = LETTER_SIZES[key];
  if (letter !== undefined) return letter;
  if (NUMBER_SIZE.test(key)) {
    // Tenths, so that half sizes keep their place.
    return Math.min(FIRST_NUMBER_SORT + Math.round(Number(key) * 10), LAST_NUMBER_SORT);
  }
  return FIRST_OTHER_SORT + position;
}

/** The upper-case words of a text, without accents or punctuation. */
const codeWords = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((word) => word !== '');

/** A SKU such as `LINSHI-BLA-M`. It is only a suggestion: the database decides if it is free. */
export function suggestSku(name: string, colour: string, size: string): string {
  const nameCode = codeWords(name)
    .slice(0, 2)
    .map((word) => word.slice(0, 3))
    .join('');
  const colourCode = codeWords(colour).join('').slice(0, 3);
  const sizeWords = codeWords(size).join('');
  const sizeCode = sizeWords === 'ONESIZE' ? 'OS' : sizeWords.slice(0, 10);
  return `${nameCode || 'ITEM'}-${colourCode || 'X'}-${sizeCode || 'X'}`.slice(0, SKU_MAX_LENGTH);
}

export interface VariantMatrixRow {
  color: string;
  size: string;
  sizeSort: number;
  sku: string;
}

/** Without blanks and repeats, whatever their case. */
function distinct(values: readonly string[]): string[] {
  const seen = new Map<string, string>();
  for (const value of values.map(collapse)) {
    const key = value.toLowerCase();
    if (value !== '' && !seen.has(key)) seen.set(key, value);
  }
  return [...seen.values()];
}

/** The first of `sku`, `sku-2`, `sku-3`… not already used. */
function unused(sku: string, used: ReadonlySet<string>): string {
  let candidate = sku;
  for (let number = 2; used.has(candidate); number += 1) {
    const suffix = `-${number}`;
    candidate = `${sku.slice(0, SKU_MAX_LENGTH - suffix.length)}${suffix}`;
  }
  return candidate;
}

/** One variant for each colour and size, with a SKU suggested for each. */
export function buildVariantMatrix({
  name,
  colours,
  sizes,
}: {
  name: string;
  colours: readonly string[];
  sizes: readonly string[];
}): VariantMatrixRow[] {
  const orderedSizes = distinct(sizes)
    .map((size, position) => ({ size, sizeSort: sizeSortFor(size, position) }))
    .sort((a, b) => a.sizeSort - b.sizeSort);
  const used = new Set<string>();
  return distinct(colours).flatMap((color) =>
    orderedSizes.map(({ size, sizeSort }) => {
      const sku = unused(suggestSku(name, color, size), used);
      used.add(sku);
      return { color, size, sizeSort, sku };
    }),
  );
}
