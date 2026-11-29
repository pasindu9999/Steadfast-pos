import { describe, expect, it } from 'vitest';

import { LINE_NAME_MAX_LENGTH } from './events.js';
import {
  adminLoginRequestSchema,
  adminProductListQuerySchema,
  createProductRequestSchema,
  adminDailySalesQuerySchema,
  resolveDiscrepancyRequestSchema,
  MAX_PRODUCT_VARIANTS,
  MAX_STOCK_QTY,
  PRODUCT_COLOUR_MAX_LENGTH,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_SIZE_MAX_LENGTH,
  receiveStockRequestSchema,
  updateProductRequestSchema,
  updateVariantRequestSchema,
} from './admin.js';

const uuidv7 = (n: number) => `01920f3a-7b2c-7000-8000-${String(n).padStart(12, '0')}`;

const variant = (overrides: Record<string, unknown> = {}) => ({
  sku: 'LIN-BLK-M',
  barcode: '2000000000015',
  size: 'M',
  color: 'Black',
  priceCents: 8900,
  initialQty: 3,
  ...overrides,
});

const product = (overrides: Record<string, unknown> = {}) => ({
  name: 'Linen Shirt',
  brand: null,
  categoryId: null,
  description: null,
  variants: [variant()],
  ...overrides,
});

const accepts = (value: unknown) => createProductRequestSchema.safeParse(value).success;

describe('adminLoginRequestSchema', () => {
  it('reads the store code without regard to case or spaces', () => {
    expect(adminLoginRequestSchema.parse({ storeCode: ' s01 ', pin: '9999' })).toEqual({
      storeCode: 'S01',
      pin: '9999',
    });
  });

  it.each([
    { storeCode: '', pin: '9999' },
    { storeCode: 'S 01', pin: '9999' },
    { storeCode: 'S01', pin: '999' },
    { storeCode: 'S01', pin: '123456789' },
    { storeCode: 'S01', pin: 'abcd' },
    { storeCode: 'S01' },
  ])('refuses %o', (value) => {
    expect(adminLoginRequestSchema.safeParse(value).success).toBe(false);
  });
});

describe('createProductRequestSchema', () => {
  it('accepts a product with its variants', () => {
    expect(createProductRequestSchema.parse(product())).toEqual(product());
  });

  it('trims text, upper-cases SKUs and reads blank optional text as none', () => {
    const parsed = createProductRequestSchema.parse(
      product({
        name: '  Linen Shirt ',
        brand: '   ',
        description: '',
        variants: [variant({ sku: ' lin-blk-m ', barcode: '  ', color: ' Black ' })],
      }),
    );

    expect(parsed).toMatchObject({ name: 'Linen Shirt', brand: null, description: null });
    expect(parsed.variants[0]).toMatchObject({ sku: 'LIN-BLK-M', barcode: null, color: 'Black' });
  });

  it('keeps the till’s item name within the sale line limit', () => {
    const longest = `${'n'.repeat(PRODUCT_NAME_MAX_LENGTH)} — ${'c'.repeat(
      PRODUCT_COLOUR_MAX_LENGTH,
    )} / ${'s'.repeat(PRODUCT_SIZE_MAX_LENGTH)}`;

    expect(longest.length).toBeLessThanOrEqual(LINE_NAME_MAX_LENGTH);
  });

  it.each<[string, Record<string, unknown>]>([
    ['a blank name', { name: '  ' }],
    ['a long name', { name: 'n'.repeat(121) }],
    ['a control character', { name: 'Linen\u0000Shirt' }],
    ['half of a surrogate pair', { name: 'Linen \ud800' }],
    ['no variants', { variants: [] }],
    ['a bad category', { categoryId: 'shirts' }],
    [
      'too many variants',
      {
        variants: Array.from({ length: MAX_PRODUCT_VARIANTS + 1 }, (_, i) =>
          variant({ sku: `S${i}`, barcode: null, size: `${i}` }),
        ),
      },
    ],
  ])('refuses %s', (_, overrides) => {
    expect(accepts(product(overrides))).toBe(false);
  });

  it.each<[string, Record<string, unknown>]>([
    ['a blank SKU', { sku: ' ' }],
    ['a long SKU', { sku: 'S'.repeat(65) }],
    ['a SKU with a space', { sku: 'LIN BLK' }],
    ['the placeholder SKU', { sku: 'misc' }],
    ['a long barcode', { barcode: '1'.repeat(65) }],
    ['a barcode with a space', { barcode: '20 15' }],
    ['a long size', { size: 's'.repeat(21) }],
    ['a long colour', { color: 'c'.repeat(41) }],
    ['a negative price', { priceCents: -1 }],
    ['a fraction of a cent', { priceCents: 10.5 }],
    ['a price the database cannot hold', { priceCents: 2_147_483_648 }],
    ['negative stock', { initialQty: -1 }],
    ['an absurd quantity', { initialQty: MAX_STOCK_QTY + 1 }],
  ])('refuses a variant with %s', (_, overrides) => {
    expect(accepts(product({ variants: [variant(overrides)] }))).toBe(false);
  });

  it.each<[string, Record<string, unknown>]>([
    ['the same SKU twice', { sku: 'lin-blk-m', barcode: null, size: 'L' }],
    ['the same barcode twice', { sku: 'OTHER', size: 'L' }],
    ['the same size and colour twice', { sku: 'OTHER', barcode: null, color: 'BLACK', size: 'm' }],
  ])('refuses %s', (_, overrides) => {
    expect(accepts(product({ variants: [variant(), variant(overrides)] }))).toBe(false);
  });

  it('allows several variants without a barcode', () => {
    const variants = [
      variant({ barcode: null }),
      variant({ sku: 'LIN-BLK-L', barcode: null, size: 'L' }),
    ];

    expect(accepts(product({ variants }))).toBe(true);
  });
});

describe('updates', () => {
  it('changes only the fields given', () => {
    expect(updateProductRequestSchema.parse({ isActive: false })).toEqual({ isActive: false });
    expect(updateVariantRequestSchema.parse({ priceCents: 9900 })).toEqual({ priceCents: 9900 });
    expect(updateVariantRequestSchema.parse({ barcode: '' })).toEqual({ barcode: null });
  });

  it.each([{}, { unknown: 1 }])('refuses a change of nothing: %o', (value) => {
    expect(updateProductRequestSchema.safeParse(value).success).toBe(false);
    expect(updateVariantRequestSchema.safeParse(value).success).toBe(false);
  });
});

describe('receiveStockRequestSchema', () => {
  const line = (overrides: Record<string, unknown> = {}) => ({
    movementId: uuidv7(1),
    variantId: uuidv7(2),
    qty: 4,
    ...overrides,
  });

  it('accepts lines with their own ids', () => {
    const request = { lines: [line()], note: 'Invoice 42' };

    expect(receiveStockRequestSchema.parse(request)).toEqual(request);
  });

  it.each<[string, unknown]>([
    ['no lines', { lines: [], note: null }],
    ['a quantity of zero', { lines: [line({ qty: 0 })], note: null }],
    ['a negative quantity', { lines: [line({ qty: -1 })], note: null }],
    ['an absurd quantity', { lines: [line({ qty: MAX_STOCK_QTY + 1 })], note: null }],
    ['an id that is not a UUIDv7', { lines: [line({ movementId: 'one' })], note: null }],
    ['the same id twice', { lines: [line(), line({ variantId: uuidv7(3) })], note: null }],
    ['a long note', { lines: [line()], note: 'n'.repeat(201) }],
  ])('refuses %s', (_, value) => {
    expect(receiveStockRequestSchema.safeParse(value).success).toBe(false);
  });
});

describe('adminProductListQuerySchema', () => {
  it('defaults to the first page of products on sale', () => {
    expect(adminProductListQuerySchema.parse({})).toEqual({ q: '', archived: false, page: 1 });
  });

  it('reads the query string', () => {
    expect(
      adminProductListQuerySchema.parse({ q: ' linen ', archived: 'true', page: '2' }),
    ).toEqual({ q: 'linen', archived: true, page: 2 });
  });

  it.each([{ page: '0' }, { page: 'x' }, { archived: 'yes' }, { q: 'q'.repeat(101) }])(
    'refuses %o',
    (value) => {
      expect(adminProductListQuerySchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('resolveDiscrepancyRequestSchema', () => {
  const request = { countedQty: 0, onHandSeen: -1, reason: 'missed_receipt', note: null };

  it.each(['missed_receipt', 'unlogged_return', 'theft_or_loss', 'miscount'])(
    'accepts the reason %s',
    (reason) => {
      expect(resolveDiscrepancyRequestSchema.parse({ ...request, reason })).toEqual({
        ...request,
        reason,
      });
    },
  );

  it('reads a blank note as none', () => {
    expect(resolveDiscrepancyRequestSchema.parse({ ...request, note: '  ' }).note).toBeNull();
  });

  it.each<[string, Record<string, unknown>]>([
    ['no reason', { reason: undefined }],
    ['an unknown reason', { reason: 'lost' }],
    ['a negative count', { countedQty: -1 }],
    ['part of a unit', { countedQty: 1.5 }],
    ['an absurd count', { countedQty: MAX_STOCK_QTY + 1 }],
    ['no level seen', { onHandSeen: undefined }],
    ['a long note', { note: 'n'.repeat(201) }],
  ])('refuses %s', (_, fields) => {
    expect(resolveDiscrepancyRequestSchema.safeParse({ ...request, ...fields }).success).toBe(
      false,
    );
  });
});

describe('adminDailySalesQuerySchema', () => {
  it('takes a calendar date, or none for today', () => {
    expect(adminDailySalesQuerySchema.parse({})).toEqual({});
    expect(adminDailySalesQuerySchema.parse({ date: '2028-02-29' })).toEqual({
      date: '2028-02-29',
    });
  });

  it.each(['2026-02-29', '2026-13-01', '29/11/2026', 'today', ''])('refuses %o', (date) => {
    expect(adminDailySalesQuerySchema.safeParse({ date }).success).toBe(false);
  });
});
