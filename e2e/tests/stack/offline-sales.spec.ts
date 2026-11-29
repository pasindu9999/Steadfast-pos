/** Sales made with no network reach the database once each (task P8-5a, ARCH §4.4). */
import { expect, expectBadge, expectSynced, syncNow, test } from '../../support/stack.js';
import { logIn, payCash, scan } from '../../support/till.js';

const SKU = 'LIN-WHT-M';
const RECEIPTS = ['S01-T1-000001', 'S01-T1-000002', 'S01-T1-000003'];

test('reload offline, sell three, reconnect: the server has exactly three', async ({ shop }) => {
  const { context, page } = await shop.openTill('T1');
  const stocked = await shop.owner.onHand(SKU);

  await context.setOffline(true);
  await page.reload();
  await logIn(page);
  for (let sale = 0; sale < RECEIPTS.length; sale += 1) {
    await scan(page, SKU);
    await payCash(page);
    await page.getByRole('button', { name: 'New sale' }).click();
  }
  await expectBadge(page, 'Offline · 3 unsynced receipts');
  expect((await shop.owner.today()).sales).toEqual([]);

  await context.setOffline(false);
  await expectSynced(page);

  async function expectExactlyThree() {
    const { sales, totals } = await shop.owner.today();
    expect(sales.map(({ receiptNo }) => receiptNo).sort()).toEqual(RECEIPTS);
    expect(totals.saleCount).toBe(3);
    expect(await shop.owner.onHand(SKU)).toBe(stocked - 3);
    expect(await shop.owner.syncIssues()).toEqual([]);
  }
  await expectExactlyThree();

  // Syncing again, and starting the app again, send nothing twice.
  await syncNow(page);
  await page.reload();
  await logIn(page);
  await syncNow(page);
  await expectExactlyThree();
});
