/**
 * No serious or critical axe violation on any main screen (task P9-2): the till, Returns and the
 * back office, with the demo shop's data.
 */
import type { BrowserContext, Page } from '@playwright/test';

import { MANAGER } from '../../support/admin-api.js';
import { expectAccessible } from '../../support/axe.js';
import { holdPushes, openPlainPage, refusePushes } from '../../support/plain-till.js';
import { expect, expectBadge, expectSynced, test } from '../../support/stack.js';
import { enrol, logIn, payCash, scan } from '../../support/till.js';
import { API_URL } from '../../support/urls.js';

const LAST_SHIRT = 'LIN-BLK-M';
const UNKNOWN = '9999999999999';

const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });

async function approve(page: Page): Promise<void> {
  await button(page, new RegExp(MANAGER.name)).click();
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await page.getByLabel('PIN').press('Enter');
}

test('the till', async ({ browser, shop }) => {
  void shop;
  const { context, page } = await openPlainPage(browser);
  contexts.push(context);
  const check = (screen: string) => expectAccessible(page, screen);
  /** Opens a step, checks it and closes it with Escape. */
  const checkDialog = async (open: () => Promise<void>, name: string) => {
    await open();
    await expect(dialog(page, name)).toBeVisible();
    await check(name);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };

  await page.goto('/');
  await expect(button(page, 'Set up terminal')).toBeVisible();
  await check('enrolment');
  await enrol(page, API_URL, 'DEMO-S01-T1');
  await check('staff list');
  await button(page, /Casey Cashier/).click();
  await page.getByLabel('PIN').fill('0000');
  await page.getByLabel('PIN').press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await check('wrong PIN');
  await button(page, 'Someone else').click();
  await logIn(page);
  await expectSynced(page);
  await check('empty sale, badge green');

  const box = page.getByRole('combobox', { name: 'Scan or search' });
  await box.fill('linen');
  await box.press('ArrowDown');
  await check('search results');
  await box.press('Escape');

  // Sold once, so that the next sale shows the stock warning.
  await scan(page, LAST_SHIRT);
  await payCash(page);
  await check('sale complete');
  await button(page, 'New sale').click();

  await scan(page, LAST_SHIRT);
  await scan(page, 'TEE-NVY-L');
  await scan(page, 'TEE-NVY-L');
  await expect(page.getByText('System shows 0')).toBeVisible();
  await box.fill(UNKNOWN);
  await box.press('Enter');
  await expect(page.getByTestId('notice')).toBeVisible();
  await check('sale with a stock warning and a notice');
  await checkDialog(() => button(page, 'Add misc item').click(), 'Misc item');
  await checkDialog(() => button(page, /^Edit quantity of Summer Tee/).click(), 'Quantity');
  await checkDialog(() => button(page, /^Discount on Summer Tee/).click(), 'Line discount');
  await checkDialog(() => button(page, /^Cart discount/).click(), 'Cart discount');
  await checkDialog(() => button(page, 'Clear sale').click(), 'Clear this sale?');
  await checkDialog(() => button(page, /^Card/).click(), 'Card payment');

  // Over the limit: the approval step, then the warning left when it is asked for again.
  await button(page, /^Discount on Summer Tee/).click();
  await page.getByLabel('Percent off').fill('25');
  await page.getByLabel('Percent off').press('Enter');
  await expect(dialog(page, 'Manager approval')).toBeVisible();
  await check('approval, staff');
  await button(page, new RegExp(MANAGER.name)).click();
  await check('approval, PIN');
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await page.getByLabel('PIN').press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await button(page, /^Cash/).click();
  await page.getByLabel('Cash received').fill('999999');
  await check('cash, refused amount');
  await page.getByLabel('Cash received').fill('500');
  await check('cash, change due');
  await box.page().keyboard.type(UNKNOWN, { delay: 2 });
  await page.keyboard.press('Enter');
  await expect(page.getByText(/scan ignored/i)).toBeVisible();
  await check('scan ignored');
  await page.keyboard.press('Escape');

  await button(page, 'Park sale').click();
  await expect(page.getByTestId('total')).toHaveText('$0.00');
  await checkDialog(() => button(page, /^Parked sales/).click(), 'Parked sales');

  await page.keyboard.press('F8');
  await expect(button(page, /^S01-T1-000001/)).toBeVisible();
  await check('recent sales');
  const find = page.getByLabel('Receipt number or receipt code');
  await find.fill('S01-T1-999999');
  await find.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await check('sale not found');
  await button(page, /^S01-T1-000001/).click();
  await button(page, /^One more of Linen Shirt/).click();
  await button(page, 'Wrong size').click();
  await check('return form');
  await page.getByRole('radio', { name: /card/i }).check();
  await button(page, 'Complete return').click();
  await expect(dialog(page, 'Card refund')).toBeVisible();
  await check('card refund');
  await button(page, 'Yes, approved').click();
  await expect(page.getByRole('heading', { name: 'Return complete' })).toBeVisible();
  await check('return complete');
  await button(page, 'Done').click();

  await scan(page, 'TEE-NVY-L');
  await payCash(page);
  await button(page, 'New sale').click();
  await page.keyboard.press('F8');
  await button(page, /^S01-T1-000002/).click();
  await button(page, 'Void sale').click();
  await check('void');
  await approve(page);
  await expect(page.getByRole('heading', { name: 'Sale voided' })).toBeVisible();
  await check('voided receipt');
  await button(page, 'New sale').click();
  await expectSynced(page);

  const badge = page.getByTestId('sync-badge');
  const sell = async () => {
    await scan(page, 'TEE-NVY-L');
    await payCash(page);
    await button(page, 'New sale').click();
  };
  const release = await holdPushes(context, API_URL);
  await sell();
  await expectBadge(page, 'Syncing · 1');
  await check('badge blue');
  await context.setOffline(true);
  await release();
  await expect(badge).toHaveText(/^Offline/, { timeout: 30_000 });
  await badge.click();
  await check('badge amber, with details');
  await button(page, 'Close').click();
  await refusePushes(context, API_URL);
  await context.setOffline(false);
  await expect(badge).toHaveText('Needs attention', { timeout: 90_000 });
  await badge.click();
  await check('badge red, with details');
});

test('the back office', async ({ browser, shop }) => {
  // Something to count and a return the server is holding, so that no screen is empty.
  const first = await shop.openTill('T1');
  const second = await shop.openTill('T2');
  for (const { context } of [first, second]) await context.setOffline(true);
  for (const { page } of [first, second]) {
    await scan(page, LAST_SHIRT);
    await payCash(page);
  }
  for (const { context, page } of [first, second]) {
    await context.setOffline(false);
    await expectSynced(page);
    await button(page, 'New sale').click();
  }
  await first.context.setOffline(true);
  await scan(first.page, 'TEE-NVY-L');
  await payCash(first.page);
  const code = await first.page
    .getByRole('img', { name: /^QR code for/ })
    .getAttribute('data-payload');
  const till = second.page;
  await till.keyboard.press('F8');
  const find = till.getByLabel('Receipt number or receipt code');
  await find.fill(code ?? '');
  await find.press('Enter');
  await button(till, /^One more of Summer Tee/).click();
  await expectAccessible(till, 'return from another terminal');
  await button(till, 'Wrong size').click();
  await till.getByRole('radio', { name: /cash/i }).check();
  await button(till, 'Complete return').click();
  await approve(till);
  await expect.poll(async () => (await shop.owner.syncIssues()).length).toBe(1);

  const { context, page } = await openPlainPage(browser);
  contexts.push(context);
  const check = (screen: string) => expectAccessible(page, screen);
  const link = (name: string) => page.getByRole('link', { name, exact: true });

  await page.goto('/admin');
  await page.getByLabel('Server address').fill(API_URL);
  await check('back office sign-in');
  await page.getByLabel('Store code').fill('S01');
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await button(page, 'Sign in').click();
  await expect(page.getByRole('cell', { name: 'Linen Shirt' })).toBeVisible();
  await check('products');
  await link('New product').click();
  await page.getByLabel('Product name').fill('Merino Cardigan');
  await page.getByLabel('Colours, separated by commas').fill('Black, Camel');
  await expect(page.getByRole('row', { name: /Camel \/ XL/ })).toBeVisible();
  await check('new product');
  await button(page, 'Create product').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await check('new product, with a problem');
  await link('Products').click();
  await link('Linen Shirt').click();
  await expect(page.getByRole('heading', { name: 'Variants' })).toBeVisible();
  await check('product');
  await link('Receive stock').click();
  await expect(page.getByLabel('Note (optional)')).toBeVisible();
  await check('receive stock');
  await link('Count needed').click();
  await expect(page.getByRole('article')).toBeVisible();
  await check('count needed');
  await link('Sync issues').click();
  await expect(page.getByRole('table')).toBeVisible();
  await check('sync issues');
  await link('Sales').click();
  await expect(page.getByText('Net sales')).toBeVisible();
  await check('sales');
  await context.setOffline(true);
  await expect(page.getByText('Requires connection')).toBeVisible({ timeout: 30_000 });
  await check('back office offline');
});
