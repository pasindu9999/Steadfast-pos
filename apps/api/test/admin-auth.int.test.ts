/** Back-office sign-in and its token (ARCH §11). */
import { adminSessionResponseSchema } from '@pos/core';
import { JwtService } from '@nestjs/jwt';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';
import { adminToken, createStaff, MANAGER_PIN, signIn } from './helpers/admin.js';
import { startApp, type TestApp } from './helpers/app.js';
import { resetDb, testPrisma } from './helpers/db.js';
import { createShop, type Shop } from './helpers/shop.js';
import { errorCode } from './helpers/sync.js';

const SECRET = 'test-secret-that-is-long-enough-to-sign-with';

let prisma: PrismaClient;
let app: TestApp;
let shop: Shop;
let managerId: string;

beforeAll(() => {
  prisma = testPrisma();
});

afterAll(async () => {
  await prisma.$disconnect();
});

// A new app each time: failed sign-ins are remembered in memory.
beforeEach(async () => {
  await resetDb(prisma);
  shop = await createShop(prisma);
  managerId = (await createStaff(prisma, shop.store.id)).id;
  app = await startApp({ env: { ADMIN_JWT_SECRET: SECRET } });
});

afterEach(async () => {
  await app.close();
});

const probe = (token?: string) => app.request('/v1/admin/categories', { token });

describe('POST /v1/admin/session', () => {
  it('gives a manager a 30 minute token for the back office', async () => {
    const before = Date.now();

    const response = await signIn(app);

    expect(response.status, JSON.stringify(response.body)).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.has('set-cookie')).toBe(false);
    const session = adminSessionResponseSchema.parse(response.body);
    expect(session.staff).toEqual({ id: managerId, name: 'Morgan Manager', role: 'manager' });
    expect(session.store).toEqual({
      code: 'S01',
      name: 'Test Store',
      timezone: 'Australia/Sydney',
      currency: 'AUD',
    });
    const lasts = Date.parse(session.expiresAt) - before;
    expect(lasts).toBeGreaterThan(29 * 60_000);
    expect(lasts).toBeLessThanOrEqual(30 * 60_000 + 5000);
    expect((await probe(session.token)).status).toBe(200);
  });

  it('lets an owner in, however the store code is typed', async () => {
    await createStaff(prisma, shop.store.id, { role: 'owner', pin: '24680', name: 'Olive Owner' });

    const response = await signIn(app, '24680', ' s01 ');

    expect(adminSessionResponseSchema.parse(response.body).staff.role).toBe('owner');
  });

  it('answers a cashier, a wrong PIN, an unknown store and a leaver alike', async () => {
    await createStaff(prisma, shop.store.id, { role: 'cashier', pin: '1111', name: 'Casey' });
    await createStaff(prisma, shop.store.id, { pin: '2222', name: 'Lee', isActive: false });

    const refused = [
      await signIn(app, '1111'),
      await signIn(app, '0000'),
      await signIn(app, MANAGER_PIN, 'S99'),
      await signIn(app, '2222'),
    ];

    expect(refused.map((response) => response.status)).toEqual([401, 401, 401, 401]);
    for (const response of refused) expect(response.body).toEqual(refused[0]!.body);
    expect(errorCode(refused[0]!.body)).toBe('INVALID_CREDENTIALS');
  });

  it('signs nobody in with a PIN that two managers share', async () => {
    await createStaff(prisma, shop.store.id, { name: 'Max' });

    expect((await signIn(app)).status).toBe(401);
  });

  it('looks only at the staff of the store named', async () => {
    const other = await prisma.store.create({
      data: { id: uuidv7(), code: 'S02', name: 'Other' },
    });
    await createStaff(prisma, other.id, { name: 'Sam' });

    const session = adminSessionResponseSchema.parse((await signIn(app)).body);

    expect(session.staff.id).toBe(managerId);
    expect(session.store.code).toBe('S01');
  });

  it.each([{}, { storeCode: 'S01' }, { storeCode: 'S01', pin: 'abcd' }])(
    'refuses the malformed request %o',
    async (json) => {
      expect((await app.request('/v1/admin/session', { json })).status).toBe(400);
    },
  );

  it('locks sign-in after five wrong PINs, even for the right one', async () => {
    for (let i = 0; i < 5; i += 1) expect((await signIn(app, '0000')).status).toBe(401);

    const locked = await signIn(app);

    expect(locked.status).toBe(429);
    expect(errorCode(locked.body)).toBe('LOGIN_LOCKED');
    expect((locked.body as { retryAfterSeconds: number }).retryAfterSeconds).toBeGreaterThan(290);
  });

  it('holds the limit against guesses sent together', async () => {
    const responses = await Promise.all(Array.from({ length: 20 }, () => signIn(app, '0000')));

    expect(responses.filter((response) => response.status === 401)).toHaveLength(5);
    expect(responses.filter((response) => response.status === 429)).toHaveLength(15);
  });

  it('starts counting again after a successful sign-in', async () => {
    for (let i = 0; i < 4; i += 1) await signIn(app, '0000');
    expect((await signIn(app)).status).toBe(200);
    for (let i = 0; i < 4; i += 1) await signIn(app, '0000');

    expect((await signIn(app)).status).toBe(200);
  });

  it('has the strict rate limit', async () => {
    const strict = await startApp({ env: { ENROL_RATE_LIMIT_PER_MINUTE: '2' } });
    try {
      await signIn(strict);
      await signIn(strict);
      const third = await signIn(strict);

      expect(third.status).toBe(429);
      expect(errorCode(third.body)).toBe('RATE_LIMITED');
    } finally {
      await strict.close();
    }
  });
});

describe('the admin token', () => {
  const sign = (claims: object = {}, options: Parameters<JwtService['sign']>[1] = {}): string =>
    new JwtService().sign(
      { storeId: shop.store.id, ...claims },
      {
        secret: SECRET,
        algorithm: 'HS256',
        subject: managerId,
        audience: 'pos-admin',
        issuer: 'pos-api',
        expiresIn: 60,
        ...options,
      },
    );

  it('is accepted when signed as the API signs it', async () => {
    expect((await probe(sign())).status).toBe(200);
  });

  it.each<[string, () => string | undefined]>([
    ['missing', () => undefined],
    ['not a token', () => 'x'.repeat(43)],
    ['expired', () => sign({}, { expiresIn: -10 })],
    ['signed with another secret', () => sign({}, { secret: `${SECRET}!` })],
    ['meant for something else', () => sign({}, { audience: 'pos-sync' })],
    ['from another issuer', () => sign({}, { issuer: 'someone' })],
    ['altered', () => `${sign().slice(0, -3)}abc`],
    [
      'unsigned',
      () => {
        const [, payload] = sign().split('.');
        const header = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url');
        return `${header}.${payload}.`;
      },
    ],
    ['for another store', () => sign({ storeId: uuidv7() })],
    ['for nobody', () => sign({}, { subject: uuidv7() })],
    ['without a store', () => sign({ storeId: undefined })],
    ['a device token', () => shop.t1.token],
  ])('is refused when %s', async (_, token) => {
    const response = await probe(token());

    expect(response.status).toBe(401);
    expect(errorCode(response.body)).toBe('UNAUTHORIZED');
  });

  it('does not work as a device token', async () => {
    const response = await app.request('/v1/sync/pull', { token: await adminToken(app) });

    expect(response.status).toBe(401);
  });

  it.each([
    ['deactivated', { isActive: false }],
    ['made a cashier', { role: 'cashier' }],
  ])('stops working as soon as its holder is %s', async (_, data) => {
    const token = await adminToken(app);
    await prisma.staff.update({ where: { id: managerId }, data });

    expect((await probe(token)).status).toBe(401);
  });
});
