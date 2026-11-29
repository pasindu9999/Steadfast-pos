/** Each browser test starts from the freshly seeded demo shop (task P8-5). */
import { v7 as uuidv7 } from 'uuid';
import { afterAll, describe, expect, it } from 'vitest';

import { resetToDemoData } from '../scripts/e2e/reset.js';
import { testPrisma } from './helpers/db.js';

const prisma = testPrisma();
afterAll(() => prisma.$disconnect());

async function shop() {
  const shirt = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'LIN-BLK-M' } });
  const level = await prisma.inventoryLevel.findFirstOrThrow({ where: { variantId: shirt.id } });
  return {
    lastShirt: level.onHand,
    products: await prisma.product.count(),
    terminals: await prisma.terminal.count(),
    movements: await prisma.stockMovement.count(),
  };
}

describe('resetToDemoData', () => {
  it('seeds the demo shop', async () => {
    await resetToDemoData(prisma);

    expect(await shop()).toMatchObject({ lastShirt: 1, terminals: 2 });
  });

  it('undoes what a test changed, and enrolled terminals', async () => {
    await resetToDemoData(prisma);
    const fresh = await shop();
    await prisma.product.create({ data: { id: uuidv7(), name: 'Left over' } });
    await prisma.inventoryLevel.updateMany({ data: { onHand: -5 } });
    await prisma.terminal.updateMany({
      where: { code: 'T1' },
      data: { lastAppliedSeq: 7, deviceTokenHash: 'used' },
    });

    await resetToDemoData(prisma);

    expect(await shop()).toEqual(fresh);
    const terminals = await prisma.terminal.findMany();
    expect(terminals.map((t) => [Number(t.lastAppliedSeq), t.deviceTokenHash])).toEqual([
      [0, null],
      [0, null],
    ]);
  });
});
