/** Back-office catalogue and deliveries (ARCH §7.1). */
import {
  adminCategoriesResponseSchema,
  adminProductListResponseSchema,
  adminProductResponseSchema,
  type CreateProductRequest,
  duplicateValuesSchema,
  MISC_SKU,
  pullResponseSchema,
  receiveStockResponseSchema,
} from '@pos/core';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';
import { adminToken, createStaff, MANAGER_PIN, signIn } from './helpers/admin.js';
import { startApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';
import { addVariant, createShop, ledgerSum, onHand, type Shop } from './helpers/shop.js';
import { errorCode } from './helpers/sync.js';

let prisma: PrismaClient;
let app: TestApp;
let shop: Shop;
let managerId: string;
let token: string;

beforeAll(async () => {
  prisma = testPrisma();
  app = await startApp();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

beforeEach(async () => {
  await resetDb(prisma);
  shop = await createShop(prisma, { stock: 3 });
  managerId = (await createStaff(prisma, shop.store.id)).id;
  token = await adminToken(app);
});

const get = (path: string, as = token) => app.request(`/v1/admin${path}`, { token: as });
const post = (path: string, json: unknown, as = token) =>
  app.request(`/v1/admin${path}`, { token: as, json });
const patch = (path: string, json: unknown, as = token) =>
  app.request(`/v1/admin${path}`, { token: as, json, method: 'PATCH' });

async function list(query = '', as?: string) {
  const response = await get(`/products${query}`, as);
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return adminProductListResponseSchema.parse(response.body);
}

async function detail(productId: string, as?: string) {
  const response = await get(`/products/${productId}`, as);
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return adminProductResponseSchema.parse(response.body).product;
}

const newProduct = (overrides: Partial<CreateProductRequest> = {}): CreateProductRequest => ({
  name: 'Summer Tee',
  brand: 'Harbour & Co',
  categoryId: null,
  description: null,
  variants: ['S', 'M'].map((size, index) => ({
    sku: `TEE-NVY-${size}`,
    barcode: `200000000100${index}`,
    size,
    color: 'Navy',
    priceCents: 3500,
    initialQty: index === 0 ? 4 : 0,
  })),
  ...overrides,
});

const withVariant = (overrides: Partial<CreateProductRequest['variants'][number]>) => {
  const product = newProduct();
  return { ...product, variants: [{ ...product.variants[0]!, ...overrides }] };
};

async function create(body = newProduct()) {
  const response = await post('/products', body);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return adminProductResponseSchema.parse(response.body).product;
}

async function createMisc() {
  const product = await prisma.product.create({
    data: { id: uuidv7(), name: 'Miscellaneous item' },
  });
  const variant = await prisma.productVariant.create({
    data: {
      id: uuidv7(),
      productId: product.id,
      sku: MISC_SKU,
      size: 'One Size',
      color: 'Assorted',
      priceCents: 0,
    },
  });
  return { product, variant };
}

async function otherStoreToken() {
  const store = await prisma.store.create({ data: { id: uuidv7(), code: 'S02', name: 'Other' } });
  await createStaff(prisma, store.id, { name: 'Sam', pin: '13579' });
  return { store, token: await adminToken(app, '13579', 'S02') };
}

const counts = async () => ({
  products: await prisma.product.count(),
  variants: await prisma.productVariant.count(),
  movements: await prisma.stockMovement.count(),
});

describe('every back-office route', () => {
  const id = uuidv7();

  it.each<[string, string]>([
    ['GET', '/categories'],
    ['GET', '/products'],
    ['GET', `/products/${id}`],
    ['POST', '/products'],
    ['PATCH', `/products/${id}`],
    ['PATCH', `/variants/${id}`],
    ['POST', '/stock/receive'],
  ])('%s %s needs an admin token', async (method, path) => {
    for (const credentials of [undefined, shop.t1.token]) {
      const response = await app.request(`/v1/admin${path}`, {
        method,
        token: credentials,
        ...(method === 'GET' ? {} : { json: {} }),
      });
      expect(response.status).toBe(401);
    }
  });
});

// Here rather than with the sign-in tests: the logger keeps writing to the first app a test file
// starts, and this file starts only one.
describe('back-office logging', () => {
  it('records who signed in and changed stock, never the PIN or the token', async () => {
    const session = await adminToken(app);
    await signIn(app, '97531864');
    await get('/categories', session);

    const logs = app.logs.join('');
    expect(logs).toContain(managerId);
    expect(logs).not.toContain(MANAGER_PIN);
    expect(logs).not.toContain('97531864');
    expect(logs).not.toContain(session);
  });
});

describe('GET /v1/admin/categories', () => {
  it('lists them by name', async () => {
    for (const name of ['Trousers', 'Dresses']) {
      await prisma.category.create({ data: { id: uuidv7(), name } });
    }

    const response = await get('/categories');

    expect(response.headers.get('cache-control')).toBe('no-store');
    const { categories } = adminCategoriesResponseSchema.parse(response.body);
    expect(categories.map((category) => category.name)).toEqual(['Dresses', 'Trousers']);
  });
});

describe('GET /v1/admin/products', () => {
  it('summarises each product with this store’s stock', async () => {
    const category = await prisma.category.create({ data: { id: uuidv7(), name: 'Shirts' } });
    await prisma.product.update({
      where: { id: shop.product.id },
      data: { categoryId: category.id },
    });
    const large = await addVariant(prisma, shop, 'L', 2);
    await prisma.productVariant.update({ where: { id: large.id }, data: { priceCents: 9900 } });
    const retired = await addVariant(prisma, shop, 'XL', 1);
    await prisma.productVariant.update({
      where: { id: retired.id },
      data: { isActive: false, priceCents: 100 },
    });

    const { products, total } = await list();

    expect(total).toBe(1);
    expect(products).toEqual([
      {
        id: shop.product.id,
        name: 'Linen Shirt',
        brand: null,
        categoryName: 'Shirts',
        isActive: true,
        variantCount: 2,
        minPriceCents: 8900,
        maxPriceCents: 9900,
        // The shelf holds the archived size too.
        onHand: 6,
      },
    ]);
  });

  it('leaves out the placeholder item', async () => {
    await createMisc();

    expect((await list()).products.map((product) => product.name)).toEqual(['Linen Shirt']);
    expect((await list('?q=misc')).total).toBe(0);
  });

  it.each(['linen', 'SHIRT', 'lin-blk-m', 'BLK', '2000000000015', '0000015'])(
    'finds a product by part of its name, SKU or barcode: %s',
    async (q) => {
      await create();

      expect((await list(`?q=${q}`)).products.map((product) => product.name)).toEqual([
        'Linen Shirt',
      ]);
    },
  );

  it.each(['%25', '_', 'nothing'])('takes %s literally', async (q) => {
    expect((await list(`?q=${q}`)).total).toBe(0);
  });

  it('shows archived products only when asked', async () => {
    await create();
    await prisma.product.update({ where: { id: shop.product.id }, data: { isActive: false } });

    expect((await list()).products.map((product) => product.name)).toEqual(['Summer Tee']);
    expect((await list('?archived=true')).products.map((product) => product.name)).toEqual([
      'Linen Shirt',
    ]);
  });

  it('returns pages of 25 in name order', async () => {
    await prisma.product.createMany({
      data: Array.from({ length: 29 }, (_, i) => ({
        id: uuidv7(),
        name: `Item ${String(i).padStart(2, '0')}`,
      })),
    });

    const first = await list();
    const second = await list('?page=2');

    expect(first).toMatchObject({ page: 1, pageSize: 25, total: 30 });
    expect(first.products).toHaveLength(25);
    expect(first.products[0]!.name).toBe('Item 00');
    expect(second.products.map((product) => product.name)).toEqual([
      'Item 25',
      'Item 26',
      'Item 27',
      'Item 28',
      'Linen Shirt',
    ]);
  });

  it('refuses a bad query', async () => {
    expect((await get('/products?page=0')).status).toBe(400);
  });
});

describe('GET /v1/admin/products/:id', () => {
  it('gives the variants by colour and size, with stock', async () => {
    await addVariant(prisma, shop, 'L');
    await prisma.productVariant.updateMany({ where: { size: 'L' }, data: { sizeSort: 4 } });
    await prisma.productVariant.update({ where: { id: shop.variant.id }, data: { sizeSort: 3 } });

    const product = await detail(shop.product.id);

    expect(product.variants.map((v) => [v.sku, v.onHand])).toEqual([
      ['LIN-BLK-M', 3],
      ['LIN-BLK-L', 0],
    ]);
  });

  it('shows another store its own stock of the shared catalogue', async () => {
    const other = await otherStoreToken();

    expect((await detail(shop.product.id, other.token)).variants[0]!.onHand).toBe(0);
    expect((await list('', other.token)).products[0]!.onHand).toBe(0);
  });

  it('answers 404 for an unknown product and for the placeholder', async () => {
    const misc = await createMisc();

    for (const id of [uuidv7(), misc.product.id]) {
      const response = await get(`/products/${id}`);
      expect(response.status).toBe(404);
      expect(errorCode(response.body)).toBe('NOT_FOUND');
    }
    expect((await get('/products/one')).status).toBe(400);
  });
});

describe('POST /v1/admin/products', () => {
  it('creates the product and variants, and receives the opening stock', async () => {
    const category = await prisma.category.create({ data: { id: uuidv7(), name: 'Shirts' } });

    const product = await create(newProduct({ categoryId: category.id }));

    expect(product).toMatchObject({
      name: 'Summer Tee',
      brand: 'Harbour & Co',
      categoryId: category.id,
      isActive: true,
    });
    expect(product.variants.map((v) => [v.sku, v.size, v.sizeSort, v.onHand])).toEqual([
      ['TEE-NVY-S', 'S', 2, 4],
      ['TEE-NVY-M', 'M', 3, 0],
    ]);
    const movements = await prisma.stockMovement.findMany({
      where: { variantId: { in: product.variants.map((v) => v.id) } },
    });
    expect(movements).toMatchObject([
      {
        storeId: shop.store.id,
        variantId: product.variants[0]!.id,
        delta: 4,
        reason: 'receive',
        sourceType: 'back_office',
        staffId: managerId,
        terminalId: null,
      },
    ]);
    expect(await onHand(prisma, shop, product.variants[0]!.id)).toBe(4);
  });

  it('reaches the till with the next pull', async () => {
    const first = await app.request('/v1/sync/pull', { token: shop.t1.token });
    const { nextCursor } = pullResponseSchema.parse(first.body);

    const product = await create();
    const next = pullResponseSchema.parse(
      (await app.request(`/v1/sync/pull?cursor=${nextCursor}`, { token: shop.t1.token })).body,
    );

    expect(next.products.map((p) => p.id)).toContain(product.id);
    expect(next.variants.map((v) => v.sku)).toEqual(
      expect.arrayContaining(['TEE-NVY-S', 'TEE-NVY-M']),
    );
    expect(next.inventory).toContainEqual({ variantId: product.variants[0]!.id, onHand: 4 });
  });

  it.each([
    ['DUPLICATE_SKU', { sku: 'lin-blk-m', barcode: null }, 'LIN-BLK-M'],
    ['DUPLICATE_BARCODE', { barcode: '2000000000015' }, '2000000000015'],
  ])('answers %s and writes nothing', async (code, overrides, value) => {
    const before = await counts();

    const response = await post('/products', withVariant(overrides));

    expect(response.status).toBe(409);
    expect(duplicateValuesSchema.parse(response.body)).toMatchObject({
      error: { code },
      values: [value],
    });
    expect(await counts()).toEqual(before);
  });

  it('creates once when the same SKUs arrive together', async () => {
    const statuses = await Promise.all(
      Array.from({ length: 4 }, async () => (await post('/products', newProduct())).status),
    );

    expect(statuses.sort()).toEqual([201, 409, 409, 409]);
    expect(await prisma.product.count({ where: { name: 'Summer Tee' } })).toBe(1);
    expect(await prisma.stockMovement.count({ where: { sourceType: 'back_office' } })).toBe(1);
  });

  it.each<[string, unknown]>([
    ['an unknown category', newProduct({ categoryId: uuidv7() })],
    ['no variants', newProduct({ variants: [] })],
    ['the placeholder SKU', withVariant({ sku: MISC_SKU })],
    ['a negative price', withVariant({ priceCents: -5 })],
  ])('refuses %s', async (_, body) => {
    const before = await counts();

    const response = await post('/products', body);

    expect(response.status).toBe(400);
    expect(errorCode(response.body)).toBe('VALIDATION_FAILED');
    expect(await counts()).toEqual(before);
  });
});

describe('PATCH /v1/admin/products/:id', () => {
  it('changes only what is given', async () => {
    const response = await patch(`/products/${shop.product.id}`, { name: 'Linen Overshirt' });

    expect(response.status).toBe(200);
    expect(adminProductResponseSchema.parse(response.body).product).toMatchObject({
      name: 'Linen Overshirt',
      isActive: true,
    });
  });

  it('archives and restores, and the till hears of it', async () => {
    const { nextCursor } = pullResponseSchema.parse(
      (await app.request('/v1/sync/pull', { token: shop.t1.token })).body,
    );

    await patch(`/products/${shop.product.id}`, { isActive: false });
    const next = pullResponseSchema.parse(
      (await app.request(`/v1/sync/pull?cursor=${nextCursor}`, { token: shop.t1.token })).body,
    );

    expect(next.products).toMatchObject([{ id: shop.product.id, isActive: false }]);
    expect(await prisma.product.count()).toBe(1);
    const restored = await patch(`/products/${shop.product.id}`, { isActive: true });
    expect(adminProductResponseSchema.parse(restored.body).product.isActive).toBe(true);
  });

  it('refuses an empty change, an unknown product and the placeholder', async () => {
    const misc = await createMisc();

    expect((await patch(`/products/${shop.product.id}`, {})).status).toBe(400);
    expect((await patch(`/products/${uuidv7()}`, { name: 'x' })).status).toBe(404);
    const refused = await patch(`/products/${misc.product.id}`, { isActive: false });
    expect(refused.status).toBe(409);
    expect(errorCode(refused.body)).toBe('NOT_EDITABLE');
  });
});

describe('PATCH /v1/admin/variants/:id', () => {
  const path = () => `/variants/${shop.variant.id}`;

  it('changes the price, SKU and barcode, and answers with the product', async () => {
    const response = await patch(path(), { priceCents: 9500, sku: 'lin-blk-md', barcode: '' });

    expect(response.status).toBe(200);
    expect(adminProductResponseSchema.parse(response.body).product.variants[0]).toMatchObject({
      sku: 'LIN-BLK-MD',
      barcode: null,
      priceCents: 9500,
      onHand: 3,
    });
  });

  it('keeps its own SKU and barcode without calling them taken', async () => {
    const response = await patch(path(), { sku: 'LIN-BLK-M', barcode: '2000000000015' });

    expect(response.status).toBe(200);
  });

  it('refuses another variant’s SKU or barcode', async () => {
    await create();

    const sku = await patch(path(), { sku: 'TEE-NVY-S' });
    const barcode = await patch(path(), { barcode: '2000000001000' });

    expect([sku.status, errorCode(sku.body)]).toEqual([409, 'DUPLICATE_SKU']);
    expect([barcode.status, errorCode(barcode.body)]).toEqual([409, 'DUPLICATE_BARCODE']);
  });

  it('archives one variant and sends it to the till', async () => {
    const { nextCursor } = pullResponseSchema.parse(
      (await app.request('/v1/sync/pull', { token: shop.t1.token })).body,
    );

    await patch(path(), { isActive: false });
    const next = pullResponseSchema.parse(
      (await app.request(`/v1/sync/pull?cursor=${nextCursor}`, { token: shop.t1.token })).body,
    );

    expect(next.variants).toMatchObject([{ id: shop.variant.id, isActive: false }]);
  });

  it('refuses an unknown variant and the placeholder', async () => {
    const misc = await createMisc();

    expect((await patch(`/variants/${uuidv7()}`, { priceCents: 1 })).status).toBe(404);
    const refused = await patch(`/variants/${misc.variant.id}`, { priceCents: 1 });
    expect([refused.status, errorCode(refused.body)]).toEqual([409, 'NOT_EDITABLE']);
  });
});

describe('POST /v1/admin/stock/receive', () => {
  const line = (qty: number, variantId = shop.variant.id) => ({
    movementId: uuidv7(),
    variantId,
    qty,
  });

  async function receive(body: unknown, as?: string) {
    const response = await post('/stock/receive', body, as);
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return receiveStockResponseSchema.parse(response.body);
  }

  it('adds a receive movement and raises the level', async () => {
    const result = await receive({ lines: [line(5)], note: 'Invoice 42' });

    expect(result).toEqual({ added: 1, inventory: [{ variantId: shop.variant.id, onHand: 8 }] });
    expect(await ledgerSum(prisma, shop)).toBe(8);
    expect(
      await prisma.stockMovement.findFirst({ where: { sourceType: 'back_office' } }),
    ).toMatchObject({ delta: 5, reason: 'receive', staffId: managerId, note: 'Invoice 42' });
  });

  it('adds two lines of one variant together', async () => {
    const result = await receive({ lines: [line(2), line(3)], note: null });

    expect(result).toEqual({ added: 2, inventory: [{ variantId: shop.variant.id, onHand: 8 }] });
  });

  it('counts a delivery once, however often it is sent', async () => {
    const body = { lines: [line(5)], note: null };
    await receive(body);

    const again = await receive(body);

    expect(again).toEqual({ added: 0, inventory: [{ variantId: shop.variant.id, onHand: 8 }] });
    expect(await onHand(prisma, shop)).toBe(8);
  });

  it('counts it once when the copies arrive together', async () => {
    const body = { lines: [line(5)], note: null };

    const results = await Promise.all([receive(body), receive(body), receive(body)]);

    expect(results.map((result) => result.added).sort()).toEqual([0, 0, 1]);
    expect(await onHand(prisma, shop)).toBe(8);
  });

  it('refuses an id already used for something else, and adds none of the request', async () => {
    const first = line(5);
    await receive({ lines: [first], note: null });

    const response = await post('/stock/receive', {
      lines: [{ ...first, qty: 6 }, line(1)],
      note: null,
    });

    expect([response.status, errorCode(response.body)]).toEqual([409, 'DUPLICATE_ID']);
    expect(await onHand(prisma, shop)).toBe(8);
  });

  it('keeps each store’s stock to itself', async () => {
    const other = await otherStoreToken();
    const delivery = line(5);
    await receive({ lines: [line(2)], note: null }, other.token);
    await receive({ lines: [delivery], note: null });

    const response = await post('/stock/receive', { lines: [delivery], note: null }, other.token);

    expect(response.status).toBe(409);
    expect(await onHand(prisma, shop)).toBe(8);
    expect(
      await prisma.inventoryLevel.findFirst({ where: { storeId: other.store.id } }),
    ).toMatchObject({ onHand: 2 });
  });

  it('refuses an unknown variant and the placeholder, writing nothing', async () => {
    const misc = await createMisc();

    const unknown = await post('/stock/receive', {
      lines: [line(1), line(1, uuidv7())],
      note: null,
    });
    const placeholder = await post('/stock/receive', {
      lines: [line(1, misc.variant.id)],
      note: null,
    });

    expect([unknown.status, errorCode(unknown.body)]).toEqual([404, 'NOT_FOUND']);
    expect([placeholder.status, errorCode(placeholder.body)]).toEqual([409, 'NOT_EDITABLE']);
    expect(await onHand(prisma, shop)).toBe(3);
  });

  it.each([0, -1])('refuses a quantity of %i', async (qty) => {
    expect((await post('/stock/receive', { lines: [line(qty)], note: null })).status).toBe(400);
  });
});
