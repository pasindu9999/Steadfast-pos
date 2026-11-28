import { MISC_SKU } from '@pos/core';

import { ApiException } from '../../common/api-exception.js';
import { Prisma } from '../../generated/prisma/client.js';

/** The placeholder for unknown items belongs to the till (ARCH §13). */
export function assertEditable(variants: readonly { sku: string }[]): void {
  if (variants.some((variant) => variant.sku === MISC_SKU)) {
    throw new ApiException(409, 'NOT_EDITABLE', 'The placeholder item can’t be changed');
  }
}

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Answers `409` naming the SKUs, or else the barcodes, that another variant already has. */
export async function assertUnused(
  db: Prisma.TransactionClient,
  {
    skus,
    barcodes,
    exceptVariantId,
  }: { skus: string[]; barcodes: string[]; exceptVariantId?: string },
): Promise<void> {
  if (skus.length === 0 && barcodes.length === 0) return;
  const taken = await db.productVariant.findMany({
    where: {
      OR: [{ sku: { in: skus } }, { barcode: { in: barcodes } }],
      ...(exceptVariantId && { id: { not: exceptVariantId } }),
    },
    select: { sku: true, barcode: true },
  });

  const takenSkus = skus.filter((sku) => taken.some((variant) => variant.sku === sku));
  if (takenSkus.length > 0) {
    throw new ApiException(409, 'DUPLICATE_SKU', 'A SKU is already in use', {
      values: takenSkus,
    });
  }
  const takenBarcodes = barcodes.filter((code) =>
    taken.some((variant) => variant.barcode === code),
  );
  if (takenBarcodes.length > 0) {
    throw new ApiException(409, 'DUPLICATE_BARCODE', 'A barcode is already in use', {
      values: takenBarcodes,
    });
  }
}
