/** Two offline tills sell the last item: both sales stand, and it is counted (P8-5b, ARCH §5.2). */
import { expect, expectSynced, test } from '../../support/stack.js';
import { payCash, scan } from '../../support/till.js';

/** The demo seed stocks exactly one. */
const LAST_SHIRT = 'LIN-BLK-M';

test('both receipts are stored, stock is -1 and one count is needed', async ({ shop }) => {
  const first = await shop.openTill('T1');
  const second = await shop.openTill('T2');
  const tills = [first, second];
  expect(await shop.owner.onHand(LAST_SHIRT)).toBe(1);

  for (const { context } of tills) await context.setOffline(true);
  for (const { page } of tills) {
    await scan(page, LAST_SHIRT);
    await payCash(page);
  }
  for (const { context, page } of tills) {
    await context.setOffline(false);
    await expectSynced(page);
  }

  const { sales } = await shop.owner.today();
  expect(sales.map(({ receiptNo, status }) => [receiptNo, status]).sort()).toEqual([
    ['S01-T1-000001', 'completed'],
    ['S01-T2-000001', 'completed'],
  ]);
  expect(await shop.owner.onHand(LAST_SHIRT)).toBe(-1);
  expect(await shop.owner.openDiscrepancies()).toMatchObject([
    {
      sku: LAST_SHIRT,
      onHand: -1,
      // T1 synced first, so T2's sale is the one that went below zero.
      trigger: { receiptNo: 'S01-T2-000001', terminalCode: 'T2' },
    },
  ]);
  expect(await shop.owner.syncIssues()).toEqual([]);
});
