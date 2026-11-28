/** The "count needed" list and its resolution (ARCH §5.2). */
import {
  adminDiscrepanciesResponseSchema,
  MISC_SKU,
  resolveDiscrepancyResponseSchema,
} from '@pos/core';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';
import { adminToken, createStaff } from './helpers/admin.js';
import { startApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';
import { saleEvent } from './helpers/events.js';
import { addVariant, createShop, ledgerSum, onHand, type Shop } from './helpers/shop.js';
import { errorCode, pushOk } from './helpers/sync.js';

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
  shop = await createShop(prisma, { stock: 1 });
  managerId = (await createStaff(prisma, shop.store.id)).id;
  token = await adminToken(app);
});

async function list(as = token) {
  const response = await app.request('/v1/admin/discrepancies', { token: as });
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return adminDiscrepanciesResponseSchema.parse(response.body).discrepancies;
}

const resolve = (id: string, body: unknown, as = token) =>
  app.request(`/v1/admin/discrepancies/${id}`, { token: as, json: body, method: 'PATCH' });

const count = (countedQty: number, onHandSeen: number, fields: object = {}) => ({
  countedQty,
  onHandSeen,
  reason: 'missed_receipt',
  note: null,
  ...fields,
});

/** Both tills sell the last shirt: stock −1 and one open discrepancy. */
async function sellTheLastShirtTwice() {
  const first = saleEvent(shop, shop.t1, { seq: 1 });
  const second = saleEvent(shop, shop.t2, { seq: 1 });
  await pushOk(app, shop.t1, [first]);
  await pushOk(app, shop.t2, [second]);
  const [discrepancy] = await list();
  return { id: discrepancy!.id, second };
}

const adjustments = () => prisma.stockMovement.findMany({ where: { reason: 'adjustment' } });

describe('GET /v1/admin/discrepancies', () => {
  it('lists what needs counting, with the sale that took it below zero', async () => {
    const { second } = await sellTheLastShirtTwice();

    expect(await list()).toEqual([
      {
        id: expect.any(String) as string,
        productId: shop.product.id,
        productName: 'Linen Shirt',
        color: 'Black',
        size: 'M',
        sku: 'LIN-BLK-M',
        onHand: -1,
        onHandAtDetection: -1,
        detectedAt: expect.any(String) as string,
        trigger: { receiptNo: second.payload.receiptNo, terminalCode: 'T2' },
      },
    ]);
  });

  it('shows the level as it is now', async () => {
    await sellTheLastShirtTwice();
    await pushOk(app, shop.t1, [saleEvent(shop, shop.t1, { seq: 2 })]);

    expect(await list()).toMatchObject([{ onHand: -2, onHandAtDetection: -1 }]);
  });

  it('is empty when nothing went below zero, and for another store', async () => {
    expect(await list()).toEqual([]);
    await sellTheLastShirtTwice();
    const other = await prisma.store.create({ data: { id: uuidv7(), code: 'S02', name: 'Other' } });
    await createStaff(prisma, other.id, { name: 'Sam', pin: '13579' });

    expect(await list(await adminToken(app, '13579', 'S02'))).toEqual([]);
  });
});

describe('the placeholder item', () => {
  async function sellMisc() {
    const misc = await prisma.productVariant.create({
      data: {
        id: uuidv7(),
        productId: shop.product.id,
        sku: MISC_SKU,
        size: 'One Size',
        color: 'Assorted',
        priceCents: 0,
      },
    });
    const sale = saleEvent(shop, shop.t1, {
      seq: 1,
      lines: [{ variantId: misc.id, unitPriceCents: 500 }],
    });
    await pushOk(app, shop.t1, [sale]);
    return { misc, sale };
  }

  it('never asks to be counted, though its sale is still flagged', async () => {
    const { misc, sale } = await sellMisc();

    expect(await prisma.stockDiscrepancy.count()).toBe(0);
    expect(await onHand(prisma, shop, misc.id)).toBe(-1);
    expect(
      (await prisma.sale.findUniqueOrThrow({ where: { id: sale.payload.saleId } })).flags,
    ).toContain('price_drift');
  });

  it('is left out even if an older discrepancy exists', async () => {
    const { misc } = await sellMisc();
    await prisma.stockDiscrepancy.deleteMany();
    await prisma.stockDiscrepancy.create({
      data: { id: uuidv7(), storeId: shop.store.id, variantId: misc.id, onHandAtDetection: -1 },
    });

    expect(await list()).toEqual([]);
  });
});

describe('PATCH /v1/admin/discrepancies/:id', () => {
  it('adjusts the stock to the count and closes the discrepancy', async () => {
    const { id } = await sellTheLastShirtTwice();

    const response = await resolve(
      id,
      count(2, -1, { reason: 'unlogged_return', note: 'Found in the fitting room' }),
    );

    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(resolveDiscrepancyResponseSchema.parse(response.body)).toEqual({
      onHand: 2,
      adjustment: 3,
    });
    expect(await onHand(prisma, shop)).toBe(2);
    expect(await ledgerSum(prisma, shop)).toBe(2);
    expect(await adjustments()).toMatchObject([
      {
        delta: 3,
        storeId: shop.store.id,
        staffId: managerId,
        sourceType: 'discrepancy',
        sourceId: id,
        note: 'unlogged_return: Found in the fitting room',
      },
    ]);
    expect(await prisma.stockDiscrepancy.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: 'resolved',
      resolvedBy: managerId,
      resolvedAt: expect.any(Date) as Date,
      resolutionNote: 'unlogged_return: Found in the fitting room',
    });
    expect(await list()).toEqual([]);
  });

  it('can lower the stock too', async () => {
    const { id } = await sellTheLastShirtTwice();
    await prisma.stockMovement.create({
      data: {
        id: uuidv7(),
        storeId: shop.store.id,
        variantId: shop.variant.id,
        delta: 5,
        reason: 'receive',
        occurredAt: new Date(),
      },
    });
    await prisma.inventoryLevel.updateMany({ data: { onHand: 4 } });

    const response = await resolve(id, count(1, 4, { reason: 'theft_or_loss' }));

    expect(response.body).toEqual({ onHand: 1, adjustment: -3 });
    expect(await ledgerSum(prisma, shop)).toBe(1);
    expect(await adjustments()).toMatchObject([{ delta: -3, note: 'theft_or_loss' }]);
  });

  it('adds no movement when the count matches', async () => {
    const { id } = await sellTheLastShirtTwice();
    await prisma.inventoryLevel.updateMany({ data: { onHand: 0 } });

    const response = await resolve(id, count(0, 0, { reason: 'miscount' }));

    expect(response.body).toEqual({ onHand: 0, adjustment: 0 });
    expect(await adjustments()).toEqual([]);
    expect(await list()).toEqual([]);
  });

  it('writes nothing if the stock changed since the list was read', async () => {
    const { id } = await sellTheLastShirtTwice();
    await pushOk(app, shop.t1, [saleEvent(shop, shop.t1, { seq: 2 })]);

    const response = await resolve(id, count(2, -1));

    expect([response.status, errorCode(response.body)]).toEqual([409, 'STOCK_CHANGED']);
    expect(await onHand(prisma, shop)).toBe(-2);
    expect(await adjustments()).toEqual([]);
    expect(await list()).toHaveLength(1);
  });

  it('resolves once', async () => {
    const { id } = await sellTheLastShirtTwice();
    await resolve(id, count(2, -1));

    const again = await resolve(id, count(2, 2));

    expect([again.status, errorCode(again.body)]).toEqual([409, 'ALREADY_RESOLVED']);
    expect(await adjustments()).toHaveLength(1);
  });

  it('resolves once when two counts arrive together', async () => {
    const { id } = await sellTheLastShirtTwice();

    const statuses = await Promise.all(
      [1, 2, 3, 4].map(async (qty) => (await resolve(id, count(qty, -1))).status),
    );

    expect(statuses.sort()).toEqual([200, 409, 409, 409]);
    expect(await adjustments()).toHaveLength(1);
    expect(await ledgerSum(prisma, shop)).toBe(await onHand(prisma, shop));
  });

  it('keeps the ledger right when a sale arrives at the same moment', async () => {
    const small = await addVariant(prisma, shop, 'S', 1);
    let seq = 1;
    // Repeated, so that both orders happen: the count first, or the sale first.
    for (let round = 0; round < 8; round += 1) {
      const variantId = small.id;
      const sell = () => saleEvent(shop, shop.t1, { seq: seq++, lines: [{ variantId }] });
      while ((await onHand(prisma, shop, variantId)) >= 0) await pushOk(app, shop.t1, [sell()]);
      const [open] = await list();
      const sale = sell();

      const [counted] = await Promise.all([
        resolve(open!.id, count(0, open!.onHand)),
        pushOk(app, shop.t1, [sale]),
      ]);

      expect([200, 409]).toContain(counted.status);
      const level = await onHand(prisma, shop, variantId);
      expect(await ledgerSum(prisma, shop, variantId)).toBe(level);
      // Still below zero means something still asks for a count.
      if (level < 0) expect(await list()).toHaveLength(1);
    }
  });

  it('opens a new discrepancy if the stock goes below zero again', async () => {
    const { id } = await sellTheLastShirtTwice();
    await resolve(id, count(0, -1));

    await pushOk(app, shop.t1, [saleEvent(shop, shop.t1, { seq: 2 })]);

    const [next] = await list();
    expect(next).toMatchObject({ onHand: -1 });
    expect(next!.id).not.toBe(id);
  });

  it('reaches the tills with the next pull', async () => {
    const { id } = await sellTheLastShirtTwice();
    await resolve(id, count(2, -1));

    const pull = await app.request('/v1/sync/pull', { token: shop.t1.token });

    expect((pull.body as { inventory: unknown }).inventory).toContainEqual({
      variantId: shop.variant.id,
      onHand: 2,
    });
  });

  it('answers 404 for an unknown id and for another store’s', async () => {
    const { id } = await sellTheLastShirtTwice();
    const other = await prisma.store.create({ data: { id: uuidv7(), code: 'S02', name: 'Other' } });
    await createStaff(prisma, other.id, { name: 'Sam', pin: '13579' });

    const unknown = await resolve(uuidv7(), count(0, -1));
    const foreign = await resolve(id, count(0, -1), await adminToken(app, '13579', 'S02'));

    expect([unknown.status, foreign.status]).toEqual([404, 404]);
    expect(await adjustments()).toEqual([]);
  });

  it.each<[string, object]>([
    ['no reason', { reason: undefined }],
    ['an unknown reason', { reason: 'because' }],
    ['a negative count', { countedQty: -1 }],
  ])('refuses %s', async (_, fields) => {
    const { id } = await sellTheLastShirtTwice();

    const response = await resolve(id, count(1, -1, fields));

    expect(response.status).toBe(400);
    expect(await adjustments()).toEqual([]);
  });

  it('needs an admin token', async () => {
    const { id } = await sellTheLastShirtTwice();

    expect((await resolve(id, count(1, -1), shop.t1.token)).status).toBe(401);
    expect((await app.request('/v1/admin/discrepancies')).status).toBe(401);
  });
});
