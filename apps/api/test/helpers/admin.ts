/** Back-office staff and signed-in requests. */
import { adminSessionResponseSchema, hashPin, type StaffRole } from '@pos/core';
import { v7 as uuidv7 } from 'uuid';
import { expect } from 'vitest';

import type { PrismaClient } from '../../src/generated/prisma/client.js';
import type { TestApp } from './app.js';

export const MANAGER_PIN = '48261937';

export async function createStaff(
  prisma: PrismaClient,
  storeId: string,
  {
    pin = MANAGER_PIN,
    role = 'manager',
    name = 'Morgan Manager',
    isActive = true,
  }: { pin?: string; role?: StaffRole; name?: string; isActive?: boolean } = {},
) {
  // Few iterations: these tests are not about how slow a guess is.
  const pinHash = await hashPin(pin, { iterations: 1000 });
  return prisma.staff.create({
    data: { id: uuidv7(), storeId, name, role, pinHash, isActive },
  });
}

export const signIn = (app: TestApp, pin = MANAGER_PIN, storeCode = 'S01') =>
  app.request('/v1/admin/session', { json: { storeCode, pin } });

export async function adminToken(app: TestApp, pin = MANAGER_PIN, storeCode = 'S01') {
  const response = await signIn(app, pin, storeCode);
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return adminSessionResponseSchema.parse(response.body).token;
}
