/** The new product form: what was typed, the variants it makes, and the request they become. */
import {
  buildVariantMatrix,
  type CreateProductRequest,
  createProductRequestSchema,
  MAX_PRODUCT_VARIANTS,
  parseAUDToCents,
} from '@pos/core';

import { parseQty } from './quantity';

/** The fields of one variant that can be typed over. */
export interface RowEdit {
  sku?: string;
  barcode?: string;
  price?: string;
  qty?: string;
}

export interface ProductForm {
  name: string;
  brand: string;
  /** Empty for none. */
  categoryId: string;
  description: string;
  /** Separated by commas. */
  colours: string;
  sizes: string;
  /** Used by every variant without its own. */
  price: string;
  openingQty: string;
  /** By row key. */
  edits: Readonly<Record<string, RowEdit>>;
}

export const EMPTY_FORM: ProductForm = {
  name: '',
  brand: '',
  categoryId: '',
  description: '',
  colours: '',
  sizes: 'XS, S, M, L, XL',
  price: '',
  openingQty: '0',
  edits: {},
};

export interface FormRow {
  key: string;
  /** `Black / M` */
  label: string;
  color: string;
  size: string;
  sku: string;
  barcode: string;
  price: string;
  qty: string;
}

export function formRows(form: ProductForm): FormRow[] {
  const matrix = buildVariantMatrix({
    name: form.name,
    colours: form.colours.split(','),
    sizes: form.sizes.split(','),
  });
  return matrix.map(({ color, size, sku }) => {
    // Not the row's position: what was typed stays with its colour and size.
    const key = JSON.stringify([color, size]).toLowerCase();
    return {
      key,
      label: `${color} / ${size}`,
      color,
      size,
      sku,
      barcode: '',
      price: form.price,
      qty: form.openingQty,
      ...form.edits[key],
    };
  });
}

const FIELD_NAMES: Readonly<Record<string, string>> = {
  name: 'product name',
  brand: 'brand',
  description: 'description',
  sku: 'SKU',
  barcode: 'barcode',
  size: 'size',
  color: 'colour',
};

/** Words the first thing the shared contract found wrong. */
function problemFrom(
  { path, message }: { path: PropertyKey[]; message: string },
  rows: readonly FormRow[],
): string {
  const [first, index, field] = path;
  if (first === 'variants') {
    if (typeof index === 'number') {
      return `${rows[index]!.label}: check the ${FIELD_NAMES[String(field)] ?? 'details'}.`;
    }
    // A rule about the variants together, such as two with one SKU.
    return `${message.charAt(0).toUpperCase()}${message.slice(1)}.`;
  }
  return `Check the ${FIELD_NAMES[String(first)] ?? 'details'}.`;
}

export type FormResult =
  { ok: true; request: CreateProductRequest } | { ok: false; problem: string };

export function toCreateRequest(form: ProductForm): FormResult {
  const refuse = (problem: string): FormResult => ({ ok: false, problem });
  if (form.name.trim() === '') return refuse('Enter a product name.');
  const rows = formRows(form);
  if (rows.length === 0) return refuse('Enter at least one colour and one size.');
  if (rows.length > MAX_PRODUCT_VARIANTS) {
    return refuse(`A product holds at most ${MAX_PRODUCT_VARIANTS} variants.`);
  }

  const variants = [];
  for (const { label, sku, barcode, size, color, price, qty } of rows) {
    const priceCents = parseAUDToCents(price);
    if (priceCents === null) return refuse(`${label}: enter a price, such as 89.00.`);
    const initialQty = qty.trim() === '' ? 0 : parseQty(qty);
    if (initialQty === null) return refuse(`${label}: enter a whole quantity, 0 or more.`);
    variants.push({ sku, barcode, size, color, priceCents, initialQty });
  }

  const parsed = createProductRequestSchema.safeParse({
    name: form.name,
    brand: form.brand,
    categoryId: form.categoryId || null,
    description: form.description,
    variants,
  });
  return parsed.success
    ? { ok: true, request: parsed.data }
    : refuse(problemFrom(parsed.error.issues[0]!, rows));
}
