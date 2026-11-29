/** Sync issues and a day's sales for the owner (ARCH Appendix A). */
import {
  adminDailySalesResponseSchema,
  adminSyncIssuesResponseSchema,
  MAX_SYNC_ISSUES,
} from '@pos/core';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';
import { adminToken, createStaff } from './helpers/admin.js';
import { startApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';
import { returnEvent, saleEvent, voidEvent } from './helpers/events.js';
import { createShop, type Shop } from './helpers/shop.js';
import { errorCode, pushOk, pushOutcomes } from './helpers/sync.js';

let prisma: PrismaClient;
let app: TestApp;
let shop: Shop;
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
  shop = await createShop(prisma, { stock: 20 });
  await createStaff(prisma, shop.store.id);
  token = await adminToken(app);
});

async function otherStoreToken() {
  const store = await prisma.store.create({ data: { id: uuidv7(), code: 'S02', name: 'Other' } });
  await createStaff(prisma, store.id, { name: 'Sam', pin: '13579' });
  return adminToken(app, '13579', 'S02');
}

describe('GET /v1/admin/sync/issues', () => {
  async function issues(as = token) {
    const response = await app.request('/v1/admin/sync/issues', { token: as });
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return { ...adminSyncIssuesResponseSchema.parse(response.body), raw: response.body };
  }

  it('is empty when everything applied', async () => {
    await pushOk(app, shop.t1, [saleEvent(shop, shop.t1, { seq: 1 })]);

    expect(await issues()).toMatchObject({ issues: [], total: 0 });
  });

  it('shows parked and rejected events with their codes, newest first', async () => {
    // A return of a sale the server has not seen is parked.
    const unseen = saleEvent(shop, shop.t2, { seq: 1 });
    const parked = returnEvent(shop, shop.t1, unseen, { seq: 1 });
    const sale = saleEvent(shop, shop.t1, { seq: 2, receiptSeq: 1 });
    const returned = returnEvent(shop, shop.t1, sale, { seq: 3, returnSeq: 2 });
    const tooMany = returnEvent(shop, shop.t1, sale, { seq: 4, returnSeq: 3 });
    expect(await pushOutcomes(app, shop.t1, [parked, sale, returned, tooMany])).toEqual([
      'parked',
      'applied',
      'applied',
      'rejected:OVER_RETURN',
    ]);

    const result = await issues();

    expect(result.total).toBe(2);
    expect(result.issues).toEqual([
      {
        eventId: tooMany.eventId,
        terminalCode: 'T1',
        seq: 4,
        type: 'RETURN_COMPLETED',
        status: 'rejected',
        errorCode: 'OVER_RETURN',
        documentNo: tooMany.payload.returnNo,
        occurredAt: tooMany.occurredAt,
        receivedAt: expect.any(String) as string,
      },
      expect.objectContaining({
        eventId: parked.eventId,
        seq: 1,
        status: 'parked',
        errorCode: null,
        documentNo: parked.payload.returnNo,
      }),
    ]);
    // Neither the payload nor the server's wording leaves.
    expect(JSON.stringify(result.raw)).not.toContain('Wrong size');
    expect(JSON.stringify(result.raw)).not.toContain('payload');
  });

  it('copes with a payload that holds no number', async () => {
    const bad = { ...saleEvent(shop, shop.t1, { seq: 1 }), payload: { receiptNo: 42 } };
    expect(await pushOutcomes(app, shop.t1, [bad])).toEqual(['rejected:INVALID_PAYLOAD']);

    expect((await issues()).issues).toMatchObject([
      { errorCode: 'INVALID_PAYLOAD', documentNo: null, type: 'SALE_COMPLETED' },
    ]);
  });

  it('lists only the newest, and says how many there are', async () => {
    await prisma.syncInbox.createMany({
      data: Array.from({ length: MAX_SYNC_ISSUES + 5 }, (_, index) => ({
        eventId: uuidv7(),
        terminalId: shop.t1.id,
        seq: index + 1,
        type: 'SALE_COMPLETED',
        status: 'rejected',
        payload: {},
        error: 'INVALID_PAYLOAD: nothing',
        occurredAt: new Date(),
        receivedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, index)),
      })),
    });

    const result = await issues();

    expect(result.total).toBe(MAX_SYNC_ISSUES + 5);
    expect(result.issues).toHaveLength(MAX_SYNC_ISSUES);
    expect(result.issues[0]!.seq).toBe(MAX_SYNC_ISSUES + 5);
  });

  it('keeps each store to its own terminals', async () => {
    await pushOk(app, shop.t1, [
      returnEvent(shop, shop.t1, saleEvent(shop, shop.t2, { seq: 1 }), { seq: 1 }),
    ]);

    expect((await issues(await otherStoreToken())).total).toBe(0);
  });

  it('needs an admin token', async () => {
    expect((await app.request('/v1/admin/sync/issues', { token: shop.t1.token })).status).toBe(401);
  });
});

describe('GET /v1/admin/sales/today', () => {
  async function day(date?: string, as = token) {
    const query = date === undefined ? '' : `?date=${date}`;
    const response = await app.request(`/v1/admin/sales/today${query}`, { token: as });
    expect(response.status, JSON.stringify(response.body)).toBe(200);
    return adminDailySalesResponseSchema.parse(response.body);
  }

  /** Midday in Sydney on 20 November 2026 is 01:00 UTC. */
  const AT = '2026-11-20T01:00:00.000Z';

  it('totals the day’s sales, voids, returns and refunds', async () => {
    const cash = saleEvent(shop, shop.t1, { seq: 1, occurredAt: AT });
    const card = saleEvent(shop, shop.t1, {
      seq: 2,
      tender: 'card',
      lines: [{ qty: 2 }],
      occurredAt: '2026-11-20T02:00:00.000Z',
    });
    const mistake = saleEvent(shop, shop.t1, { seq: 3, occurredAt: AT });
    const voided = voidEvent(shop.t1, mistake, { seq: 4 });
    const back = returnEvent(shop, shop.t1, card, {
      seq: 5,
      returnSeq: 1,
      qtys: [[1, 1]],
      method: 'card',
      occurredAt: '2026-11-20T03:00:00.000Z',
    });
    await pushOk(app, shop.t1, [cash, card, mistake, voided, back]);

    const result = await day('2026-11-20');

    expect(result.date).toBe('2026-11-20');
    expect(result.timezone).toBe('Australia/Sydney');
    expect(result.totals).toEqual({
      saleCount: 2,
      salesCents: 8900 + 17800,
      taxCents: cash.payload.taxCents + card.payload.taxCents,
      cashCents: 8900,
      cardCents: 17800,
      voidCount: 1,
      voidedCents: 8900,
      returnCount: 1,
      refundCents: 8900,
      cashRefundCents: 0,
      cardRefundCents: 8900,
      netCents: 8900 + 17800 - 8900,
    });
    expect(result.sales.map((sale) => [sale.receiptNo, sale.status, sale.methods])).toEqual([
      [card.payload.receiptNo, 'completed', ['card']],
      expect.arrayContaining(['voided']),
      expect.arrayContaining(['completed']),
    ]);
    expect(result.returns).toEqual([
      {
        id: back.payload.returnId,
        returnNo: back.payload.returnNo,
        receiptNo: card.payload.receiptNo,
        terminalCode: 'T1',
        occurredAt: back.occurredAt,
        methods: ['card'],
        refundCents: 8900,
      },
    ]);
  });

  it('counts a return on the day it was made, not the day of the sale', async () => {
    const sale = saleEvent(shop, shop.t1, { seq: 1, occurredAt: AT });
    const back = returnEvent(shop, shop.t1, sale, {
      seq: 2,
      returnSeq: 1,
      occurredAt: '2026-11-22T01:00:00.000Z',
    });
    await pushOk(app, shop.t1, [sale, back]);

    expect((await day('2026-11-20')).totals).toMatchObject({ saleCount: 1, returnCount: 0 });
    expect((await day('2026-11-22')).totals).toMatchObject({
      saleCount: 0,
      returnCount: 1,
      netCents: -8900,
    });
  });

  /** The first and last moment of a Sydney day, and their neighbours outside it. */
  it.each([
    ['an ordinary day', '2026-11-20', '2026-11-19T13:00:00.000Z', '2026-11-20T13:00:00.000Z'],
    ['the 23 hour day', '2026-10-04', '2026-10-03T14:00:00.000Z', '2026-10-04T13:00:00.000Z'],
    ['the 25 hour day', '2026-04-05', '2026-04-04T13:00:00.000Z', '2026-04-05T14:00:00.000Z'],
  ])('cuts %s at the store’s midnights', async (_, date, start, end) => {
    const times = [
      new Date(Date.parse(start) - 1).toISOString(),
      start,
      new Date(Date.parse(end) - 1).toISOString(),
      end,
    ];
    const sales = times.map((occurredAt, index) =>
      saleEvent(shop, shop.t1, { seq: index + 1, occurredAt }),
    );
    await pushOk(app, shop.t1, sales);

    const result = await day(date);

    expect(result.sales.map((sale) => sale.receiptNo)).toEqual([
      sales[2]!.payload.receiptNo,
      sales[1]!.payload.receiptNo,
    ]);
  });

  it('means the store’s today when no date is given', async () => {
    await pushOk(app, shop.t1, [saleEvent(shop, shop.t1, { seq: 1 })]);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney' });
    const before = today.format(new Date());

    const result = await day();

    // Either side of midnight, if the test runs across it.
    expect([before, today.format(new Date())]).toContain(result.date);
    if (result.date === before) expect(result.totals.saleCount).toBe(1);
  });

  it('shows the flags of a sale that needs a look', async () => {
    const sale = saleEvent(shop, shop.t1, {
      seq: 1,
      occurredAt: AT,
      lines: [{ unitPriceCents: 100 }],
    });
    await pushOk(app, shop.t1, [sale]);

    expect((await day('2026-11-20')).sales[0]!.flags).toEqual(['price_drift']);
  });

  it('is all zeros for a quiet day, and for another store', async () => {
    await pushOk(app, shop.t1, [saleEvent(shop, shop.t1, { seq: 1, occurredAt: AT })]);
    const other = await otherStoreToken();

    for (const result of [await day('2020-01-01'), await day('2026-11-20', other)]) {
      expect(result.sales).toEqual([]);
      expect(Object.values(result.totals).every((value) => value === 0)).toBe(true);
    }
  });

  it.each(['2026-02-29', 'yesterday'])('refuses the date %s', async (date) => {
    const response = await app.request(`/v1/admin/sales/today?date=${date}`, { token });

    expect([response.status, errorCode(response.body)]).toEqual([400, 'VALIDATION_FAILED']);
  });

  it('needs an admin token', async () => {
    expect((await app.request('/v1/admin/sales/today', { token: shop.t1.token })).status).toBe(401);
  });
});
