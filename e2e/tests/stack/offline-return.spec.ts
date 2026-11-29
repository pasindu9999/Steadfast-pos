/**
 * A return made offline on the other till, from the receipt's code, restores stock and syncs, even
 * when it reaches the server before its sale (task P8-5c, ARCH §4.5, §7.3).
 */
import { MANAGER } from '../../support/admin-api.js';
import { localStock } from '../../support/local-db.js';
import { expect, expectSynced, syncNow, test } from '../../support/stack.js';
import { payCash, scan } from '../../support/till.js';

const SKU = 'LIN-BLK-M';

test('restores local stock at once, and the server once both have synced', async ({ shop }) => {
  const seller = await shop.openTill('T1');
  const returner = await shop.openTill('T2');
  expect(await localStock(returner.page, SKU)).toBe(1);

  await seller.context.setOffline(true);
  await returner.context.setOffline(true);

  await scan(seller.page, SKU);
  await payCash(seller.page);
  const code = await seller.page
    .getByRole('img', { name: /^QR code for/ })
    .getAttribute('data-payload');
  expect(code).toBeTruthy();

  // T2 has never seen the sale: only the code on the receipt tells it.
  const page = returner.page;
  await page.keyboard.press('F8');
  const lookup = page.getByLabel('Receipt number or receipt code');
  await lookup.fill(code!);
  await lookup.press('Enter');
  await page.getByRole('button', { name: /^One more of Linen Shirt/ }).click();
  await page.getByRole('button', { name: 'Wrong size' }).click();
  await page.getByRole('radio', { name: /card/i }).check();
  await page.getByRole('button', { name: 'Complete return' }).click();
  await page.getByRole('button', { name: new RegExp(MANAGER.name) }).click();
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, approved' }).click();
  await expect(page.getByRole('heading', { name: 'Return complete' })).toBeVisible();

  expect(await localStock(page, SKU)).toBe(2);
  expect((await shop.owner.today()).returns).toEqual([]);

  // The return arrives first, and waits for its sale.
  await returner.context.setOffline(false);
  await expectSynced(page);
  expect(await shop.owner.syncIssues()).toMatchObject([
    { status: 'parked', documentNo: 'R-S01-T2-000001' },
  ]);
  expect(await shop.owner.onHand(SKU)).toBe(1);

  await seller.context.setOffline(false);
  await expectSynced(seller.page);

  // Sold and returned: back where it started.
  expect(await shop.owner.syncIssues()).toEqual([]);
  expect(await shop.owner.onHand(SKU)).toBe(1);
  const { sales, returns } = await shop.owner.today();
  expect(sales.map(({ receiptNo }) => receiptNo)).toEqual(['S01-T1-000001']);
  expect(returns.map((each) => [each.returnNo, each.receiptNo])).toEqual([
    ['R-S01-T2-000001', 'S01-T1-000001'],
  ]);
  expect(await shop.owner.openDiscrepancies()).toEqual([]);

  await syncNow(page);
  await expect.poll(() => localStock(page, SKU)).toBe(1);
});
