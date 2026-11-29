/** The back office's requests and responses (ARCH §7.1, §11, Appendix A). Online only. */
import { z } from 'zod';

import { MISC_SKU } from '../catalogue.js';
import { RECEIPT_CODE_PATTERN } from '../receipt-no.js';
import { apiErrorSchema } from './errors.js';
import { SKU_MAX_LENGTH } from './events.js';
import {
  centsSchema,
  deviceIdSchema,
  seqSchema,
  signedCentsSchema,
  utcDateTimeSchema,
  uuidSchema,
} from './primitives.js';
import { inventoryLevelSchema, staffRoleSchema } from './sync.js';

// Short enough that `Name — Colour / Size` fits a sale line (ARCH §6.2).
export const PRODUCT_NAME_MAX_LENGTH = 120;
export const PRODUCT_COLOUR_MAX_LENGTH = 40;
export const PRODUCT_SIZE_MAX_LENGTH = 20;
export const PRODUCT_BRAND_MAX_LENGTH = 80;
export const PRODUCT_DESCRIPTION_MAX_LENGTH = 1000;
export const BARCODE_MAX_LENGTH = 64;
export const MAX_PRODUCT_VARIANTS = 200;
/** The most units one delivery line can add: more is a typing slip. */
export const MAX_STOCK_QTY = 100_000;
export const MAX_RECEIVE_LINES = 200;
export const STOCK_NOTE_MAX_LENGTH = 200;
export const SEARCH_QUERY_MAX_LENGTH = 100;
export const ADMIN_PAGE_SIZE = 25;

// Control characters, and half a surrogate pair: Postgres can't store some, and none belong here.
const UNSTORABLE = /[\p{Cc}\p{Cs}]/u;
/** A code a scanner can type: no spaces. */
const CODE = /^[^\s\p{Cc}\p{Cs}]*$/u;
const UNSTORABLE_MESSAGE = 'holds a character that can’t be used';

const storable = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => !UNSTORABLE.test(value), UNSTORABLE_MESSAGE);
const requiredText = (max: number) => storable(max).pipe(z.string().min(1));
/** Blank means none. */
const optionalText = (max: number) =>
  storable(max)
    .nullable()
    .transform((value) => value || null);

const productNameSchema = requiredText(PRODUCT_NAME_MAX_LENGTH);
const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(SKU_MAX_LENGTH)
  .regex(CODE, 'can’t hold spaces')
  .refine((value) => value !== MISC_SKU, `${MISC_SKU} is kept for unknown items`);
const barcodeSchema = z
  .string()
  .trim()
  .max(BARCODE_MAX_LENGTH)
  .regex(CODE, 'can’t hold spaces')
  .nullable()
  .transform((value) => value || null);
const stockQtySchema = z.int().min(1).max(MAX_STOCK_QTY);

/** At least one field: a change of nothing is a mistake. */
const changesSomething = (value: object) => Object.values(value).some((v) => v !== undefined);

// Sign-in ---------------------------------------------------------------------------

export const adminLoginRequestSchema = z.object({
  storeCode: z.string().trim().toUpperCase().regex(RECEIPT_CODE_PATTERN),
  /** A manager's or owner's staff PIN. */
  pin: z.string().regex(/^[0-9]{4,8}$/),
});
export type AdminLoginRequest = z.infer<typeof adminLoginRequestSchema>;

export const adminSessionResponseSchema = z.object({
  /** A short-lived bearer token for `/v1/admin/*` only. */
  token: z.string().min(1),
  expiresAt: utcDateTimeSchema,
  staff: z.object({ id: uuidSchema, name: z.string().min(1), role: staffRoleSchema }),
  store: z.object({
    code: z.string(),
    name: z.string().min(1),
    timezone: z.string().min(1),
    currency: z.string().length(3),
  }),
});
export type AdminSessionResponse = z.infer<typeof adminSessionResponseSchema>;

// Catalogue ---------------------------------------------------------------------------

export const adminCategoriesResponseSchema = z.object({
  categories: z.array(z.object({ id: uuidSchema, name: z.string().min(1) })),
});
export type AdminCategoriesResponse = z.infer<typeof adminCategoriesResponseSchema>;

export const adminProductListQuerySchema = z.object({
  /** Part of a name, SKU or barcode. */
  q: z.string().trim().max(SEARCH_QUERY_MAX_LENGTH).default(''),
  archived: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;

export const adminProductSummarySchema = z.object({
  id: uuidSchema,
  name: z.string().min(1),
  brand: z.string().nullable(),
  categoryName: z.string().nullable(),
  isActive: z.boolean(),
  /** Variants on sale. */
  variantCount: z.int().nonnegative(),
  /** `null` when no variant is on sale. */
  minPriceCents: centsSchema.nullable(),
  maxPriceCents: centsSchema.nullable(),
  /** Units at this store, across all variants. May be negative (ARCH §5). */
  onHand: z.int(),
});
export type AdminProductSummary = z.infer<typeof adminProductSummarySchema>;

export const adminProductListResponseSchema = z.object({
  products: z.array(adminProductSummarySchema),
  page: z.int().positive(),
  pageSize: z.int().positive(),
  total: z.int().nonnegative(),
});
export type AdminProductListResponse = z.infer<typeof adminProductListResponseSchema>;

export const adminVariantSchema = z.object({
  id: uuidSchema,
  sku: z.string().min(1),
  barcode: z.string().nullable(),
  size: z.string().min(1),
  sizeSort: z.int32(),
  color: z.string().min(1),
  priceCents: centsSchema,
  isActive: z.boolean(),
  onHand: z.int32(),
});
export type AdminVariant = z.infer<typeof adminVariantSchema>;

export const adminProductSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1),
  brand: z.string().nullable(),
  categoryId: uuidSchema.nullable(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  variants: z.array(adminVariantSchema),
});
export type AdminProduct = z.infer<typeof adminProductSchema>;

export const adminProductResponseSchema = z.object({ product: adminProductSchema });
export type AdminProductResponse = z.infer<typeof adminProductResponseSchema>;

export const newVariantSchema = z.object({
  sku: skuSchema,
  barcode: barcodeSchema,
  size: requiredText(PRODUCT_SIZE_MAX_LENGTH),
  color: requiredText(PRODUCT_COLOUR_MAX_LENGTH),
  priceCents: centsSchema,
  /** Posted as a `receive` movement (ARCH §7.1). */
  initialQty: z.int().min(0).max(MAX_STOCK_QTY),
});
export type NewVariant = z.infer<typeof newVariantSchema>;

function isUnique(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

export const createProductRequestSchema = z.object({
  name: productNameSchema,
  brand: optionalText(PRODUCT_BRAND_MAX_LENGTH),
  categoryId: uuidSchema.nullable(),
  description: optionalText(PRODUCT_DESCRIPTION_MAX_LENGTH),
  variants: z
    .array(newVariantSchema)
    .min(1)
    .max(MAX_PRODUCT_VARIANTS)
    .refine((variants) => isUnique(variants.map(({ sku }) => sku)), 'two variants share a SKU')
    .refine(
      (variants) => isUnique(variants.flatMap(({ barcode }) => (barcode ? [barcode] : []))),
      'two variants share a barcode',
    )
    .refine(
      (variants) =>
        isUnique(variants.map(({ size, color }) => JSON.stringify([size, color]).toLowerCase())),
      'two variants have the same size and colour',
    ),
});
export type CreateProductRequest = z.infer<typeof createProductRequestSchema>;

/** `isActive: false` archives the product: nothing is ever deleted (ARCH §5.4). */
export const updateProductRequestSchema = z
  .object({
    name: productNameSchema.optional(),
    brand: optionalText(PRODUCT_BRAND_MAX_LENGTH).optional(),
    categoryId: uuidSchema.nullable().optional(),
    description: optionalText(PRODUCT_DESCRIPTION_MAX_LENGTH).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(changesSomething, 'nothing to change');
export type UpdateProductRequest = z.infer<typeof updateProductRequestSchema>;

export const updateVariantRequestSchema = z
  .object({
    sku: skuSchema.optional(),
    barcode: barcodeSchema.optional(),
    priceCents: centsSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(changesSomething, 'nothing to change');
export type UpdateVariantRequest = z.infer<typeof updateVariantRequestSchema>;

/** The error body for a taken SKU or barcode, naming the values to change. */
export const duplicateValuesSchema = apiErrorSchema.extend({ values: z.array(z.string()) });

// Stock ---------------------------------------------------------------------------

export const receiveStockRequestSchema = z.object({
  lines: z
    .array(
      z.object({
        /** Made by the client and kept for a retry, so a delivery is never counted twice. */
        movementId: deviceIdSchema,
        variantId: uuidSchema,
        qty: stockQtySchema,
      }),
    )
    .min(1)
    .max(MAX_RECEIVE_LINES)
    .refine((lines) => isUnique(lines.map(({ movementId }) => movementId)), 'a repeated id'),
  note: optionalText(STOCK_NOTE_MAX_LENGTH),
});
export type ReceiveStockRequest = z.infer<typeof receiveStockRequestSchema>;

export const receiveStockResponseSchema = z.object({
  /** Lines added now; 0 when the same request had already been applied. */
  added: z.int().nonnegative(),
  inventory: z.array(inventoryLevelSchema),
});
export type ReceiveStockResponse = z.infer<typeof receiveStockResponseSchema>;

// Count needed (ARCH §5.2) ------------------------------------------------------------

export const DISCREPANCY_REASONS = [
  'missed_receipt',
  'unlogged_return',
  'theft_or_loss',
  'miscount',
] as const;
export const discrepancyReasonSchema = z.enum(DISCREPANCY_REASONS);
export type DiscrepancyReason = z.infer<typeof discrepancyReasonSchema>;

export const adminDiscrepancySchema = z.object({
  id: uuidSchema,
  productId: uuidSchema,
  productName: z.string().min(1),
  color: z.string().min(1),
  size: z.string().min(1),
  sku: z.string().min(1),
  /** The level now, which the owner's count replaces. */
  onHand: z.int32(),
  onHandAtDetection: z.int32(),
  detectedAt: utcDateTimeSchema,
  /** The sale that took the stock below zero. */
  trigger: z.object({ receiptNo: z.string(), terminalCode: z.string() }).nullable(),
});
export type AdminDiscrepancy = z.infer<typeof adminDiscrepancySchema>;

/** The open discrepancies of the signed-in person's store, oldest first. */
export const adminDiscrepanciesResponseSchema = z.object({
  discrepancies: z.array(adminDiscrepancySchema),
});
export type AdminDiscrepanciesResponse = z.infer<typeof adminDiscrepanciesResponseSchema>;

export const resolveDiscrepancyRequestSchema = z.object({
  /** What is on the shelf. */
  countedQty: z.int().min(0).max(MAX_STOCK_QTY),
  /** The level the count was compared with. If it has changed since, nothing is written. */
  onHandSeen: z.int32(),
  reason: discrepancyReasonSchema,
  note: optionalText(STOCK_NOTE_MAX_LENGTH),
});
export type ResolveDiscrepancyRequest = z.infer<typeof resolveDiscrepancyRequestSchema>;

export const resolveDiscrepancyResponseSchema = z.object({
  onHand: z.int32(),
  /** The `adjustment` movement that was added; 0 when the count matched. */
  adjustment: z.int32(),
});
export type ResolveDiscrepancyResponse = z.infer<typeof resolveDiscrepancyResponseSchema>;

// Sync issues ---------------------------------------------------------------------------

/** The most events the sync issues list returns, newest first. */
export const MAX_SYNC_ISSUES = 200;

/** An event that is waiting for another, or was refused (ARCH §4.4). Its payload is not sent. */
export const adminSyncIssueSchema = z.object({
  eventId: uuidSchema,
  terminalCode: z.string().min(1),
  seq: seqSchema,
  /** Any string: an unknown type is itself a reason for rejection. */
  type: z.string(),
  status: z.enum(['parked', 'rejected']),
  /** `null` while parked. */
  errorCode: z.string().nullable(),
  /** The receipt or return number, if the event holds a readable one. */
  documentNo: z.string().nullable(),
  occurredAt: utcDateTimeSchema,
  receivedAt: utcDateTimeSchema,
});
export type AdminSyncIssue = z.infer<typeof adminSyncIssueSchema>;

export const adminSyncIssuesResponseSchema = z.object({
  issues: z.array(adminSyncIssueSchema),
  /** All of them, which may be more than are listed. */
  total: z.int().nonnegative(),
});
export type AdminSyncIssuesResponse = z.infer<typeof adminSyncIssuesResponseSchema>;

// Daily sales ---------------------------------------------------------------------------

export const adminDailySalesQuerySchema = z.object({
  /** A calendar day in the store's time zone; today when omitted. */
  date: z.iso.date().optional(),
});
export type AdminDailySalesQuery = z.infer<typeof adminDailySalesQuerySchema>;

const countSchema = z.int().nonnegative();
/** A day's total, which can pass the int4 limit of one document. */
const totalCentsSchema = z.int();

export const adminDailySalesResponseSchema = z.object({
  date: z.iso.date(),
  timezone: z.string().min(1),
  totals: z.object({
    /** Completed sales. A voided sale counts only under voids. */
    saleCount: countSchema,
    salesCents: totalCentsSchema,
    /** GST in the completed sales, before returns. */
    taxCents: totalCentsSchema,
    cashCents: totalCentsSchema,
    cardCents: totalCentsSchema,
    voidCount: countSchema,
    voidedCents: totalCentsSchema,
    returnCount: countSchema,
    /** Money handed back, cash rounding included. */
    refundCents: totalCentsSchema,
    cashRefundCents: totalCentsSchema,
    cardRefundCents: totalCentsSchema,
    /** Sales less refunds. */
    netCents: totalCentsSchema,
  }),
  /** Newest first. */
  sales: z.array(
    z.object({
      id: uuidSchema,
      receiptNo: z.string(),
      terminalCode: z.string(),
      occurredAt: utcDateTimeSchema,
      status: z.enum(['completed', 'voided']),
      methods: z.array(z.string()),
      totalCents: signedCentsSchema,
      /** Such as `total_mismatch` (ARCH §5.4). */
      flags: z.array(z.string()),
    }),
  ),
  returns: z.array(
    z.object({
      id: uuidSchema,
      returnNo: z.string(),
      receiptNo: z.string(),
      terminalCode: z.string(),
      occurredAt: utcDateTimeSchema,
      methods: z.array(z.string()),
      refundCents: signedCentsSchema,
    }),
  ),
});
export type AdminDailySalesResponse = z.infer<typeof adminDailySalesResponseSchema>;
