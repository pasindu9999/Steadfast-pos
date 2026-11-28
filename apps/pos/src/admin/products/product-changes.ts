/** What differs between a form and the stored product: only that is sent. */
import {
  type AdminProduct,
  type AdminVariant,
  parseAUDToCents,
  type UpdateProductRequest,
  updateProductRequestSchema,
  type UpdateVariantRequest,
  updateVariantRequestSchema,
} from '@pos/core';

import type { ProductDetails } from './ProductFields';

/** `changes` is `null` when there is nothing to send. */
export type Changes<T> = { ok: true; changes: T | null } | { ok: false; problem: string };

const differing = (next: Record<string, unknown>, now: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== now[key]));

const FIELD_NAMES: Readonly<Record<string, string>> = {
  name: 'product name',
  brand: 'brand',
  description: 'description',
  sku: 'SKU',
  barcode: 'barcode',
};

export const detailsOf = (product: AdminProduct): ProductDetails => ({
  name: product.name,
  brand: product.brand ?? '',
  categoryId: product.categoryId ?? '',
  description: product.description ?? '',
});

export function productChanges(
  product: AdminProduct,
  values: ProductDetails,
): Changes<UpdateProductRequest> {
  const changed = differing(
    {
      name: values.name.trim(),
      brand: values.brand.trim() || null,
      categoryId: values.categoryId || null,
      description: values.description.trim() || null,
    },
    { ...product },
  );
  if (Object.keys(changed).length === 0) return { ok: true, changes: null };
  const parsed = updateProductRequestSchema.safeParse(changed);
  if (parsed.success) return { ok: true, changes: parsed.data };
  const field = String(parsed.error.issues[0]!.path[0]);
  return { ok: false, problem: `Check the ${FIELD_NAMES[field] ?? 'details'}.` };
}

export interface VariantValues {
  sku: string;
  barcode: string;
  price: string;
}

export function variantChanges(
  variant: AdminVariant,
  label: string,
  { sku, barcode, price }: VariantValues,
): Changes<UpdateVariantRequest> {
  const priceCents = parseAUDToCents(price);
  if (priceCents === null) return { ok: false, problem: `${label}: enter a price, such as 89.00.` };
  const changed = differing(
    { sku: sku.trim().toUpperCase(), barcode: barcode.trim() || null, priceCents },
    { ...variant },
  );
  if (Object.keys(changed).length === 0) return { ok: true, changes: null };
  const parsed = updateVariantRequestSchema.safeParse(changed);
  if (parsed.success) return { ok: true, changes: parsed.data };
  const field = String(parsed.error.issues[0]!.path[0]);
  return { ok: false, problem: `${label}: check the ${FIELD_NAMES[field] ?? 'price'}.` };
}
