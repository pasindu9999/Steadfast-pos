/**
 * Every main screen at iPad landscape, iPad portrait and Chromebook sizes, for reviewing the look
 * (Phase 9). Run on demand with `E2E_SCREENS=before` or `after`; the images go to
 * `artifacts/<value>/`. Roles and labels only, so the same steps work whatever the layout.
 */
import type { Browser, BrowserContext, Page } from '@playwright/test';

import { MANAGER } from '../../support/admin-api.js';
import { holdPushes, openPlainPage, refusePushes } from '../../support/plain-till.js';
import { screenRecorder } from '../../support/screens.js';
import { expect, expectBadge, expectSynced, test } from '../../support/stack.js';
import { enrol, logIn, payCash, scan } from '../../support/till.js';
import { API_URL } from '../../support/urls.js';

const SET = process.env['E2E_SCREENS'] || 'before';
const LAST_SHIRT = 'LIN-BLK-M';
const MANY = [
  'LIN-WHT-M',
  'OXF-NVY-L',
  'TEE-COR-S',
  'WRP-BLK-M',
  'SLP-EMR-L',
  'TLR-NVY-M',
  'WDL-SND-XL',
  'BLT-TAN-OS',
  'TOT-NAT-OS',
  'SCF-RST-OS',
];
const UNKNOWN = '9999999999999';

const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()));
});

/** No service worker, so that requests to the API can be held or answered by the test. */
async function newPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const opened = await openPlainPage(browser);
  contexts.push(opened.context);
  return opened;
}

async function openTill(browser: Browser, terminal: 'T1' | 'T2') {
  const till = await newPage(browser);
  await enrol(till.page, API_URL, `DEMO-S01-${terminal}`);
  await logIn(till.page);
  await expectSynced(till.page);
  return till;
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });
const scanBox = (page: Page) => page.getByRole('combobox', { name: 'Scan or search' });

/** The highlight after a scan lasts a second; wait for it to go. */
const settled = (page: Page) => expect(page.locator('[data-flash="true"]')).toHaveCount(0);

async function approve(page: Page): Promise<void> {
  await button(page, new RegExp(MANAGER.name)).click();
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await page.getByLabel('PIN').press('Enter');
}

/** Characters as close together as a scanner sends them. */
async function hardwareScan(page: Page, code: string): Promise<void> {
  await page.keyboard.type(code, { delay: 2 });
  await page.keyboard.press('Enter');
}

test('enrolment and sign-in', async ({ browser, shop }) => {
  void shop;
  const shoot = screenRecorder(SET, 'enrolment', 1);
  const { page } = await newPage(browser);

  await page.goto('/');
  await expect(button(page, 'Set up terminal')).toBeVisible();
  await shoot(page, 'enrolment');
  await page.getByLabel('Server address').fill(API_URL);
  await page.getByLabel('Enrolment code').fill('WRONG-CODE-1');
  await button(page, 'Set up terminal').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await shoot(page, 'enrolment-error');

  await enrol(page, API_URL, 'DEMO-S01-T1');
  await shoot(page, 'login-staff');
  await button(page, /Casey Cashier/).click();
  await shoot(page, 'login-pin');
  await page.getByLabel('PIN').fill('0000');
  await page.getByLabel('PIN').press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await shoot(page, 'login-wrong-pin');
});

test('checkout', async ({ browser, shop }) => {
  void shop;
  const shoot = screenRecorder(SET, 'checkout', 10);
  const { page } = await openTill(browser, 'T1');

  await shoot(page, 'checkout-empty');
  await scanBox(page).fill('linen');
  await expect(page.getByRole('listbox')).toBeVisible();
  await scanBox(page).press('ArrowDown');
  await shoot(page, 'checkout-search');
  await scanBox(page).press('Escape');

  // Sold once, so that the next sale shows the stock warning.
  await scan(page, LAST_SHIRT);
  await payCash(page);
  await button(page, 'New sale').click();

  await scan(page, LAST_SHIRT);
  await scan(page, 'TEE-NVY-L');
  await scan(page, 'TEE-NVY-L');
  await scan(page, 'SCR-AST-OS');
  await button(page, /^Discount on Summer Tee/).click();
  await shoot(page, 'dialog-line-discount');
  await page.getByLabel('Percent off').fill('25');
  await page.getByLabel('Percent off').press('Enter');
  await expect(dialog(page, 'Manager approval')).toBeVisible();
  await shoot(page, 'dialog-approval-staff');
  await button(page, new RegExp(MANAGER.name)).click();
  await shoot(page, 'dialog-approval-pin');
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await page.getByLabel('PIN').press('Enter');
  await button(page, /^Cart discount/).click();
  await page.getByLabel('Percent off').fill('7');
  await shoot(page, 'dialog-cart-discount');
  await page.getByLabel('Percent off').press('Enter');
  // The cart discount takes the discounted line further over the limit.
  await approve(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await settled(page);
  await shoot(page, 'checkout-cart');

  await button(page, /^Edit quantity of Summer Tee/).click();
  await shoot(page, 'dialog-quantity');
  await page.keyboard.press('Escape');
  await hardwareScan(page, UNKNOWN);
  await expect(page.getByTestId('notice')).toBeVisible();
  await shoot(page, 'checkout-not-found');
  await button(page, 'Add misc item').click();
  await shoot(page, 'dialog-misc');
  await hardwareScan(page, UNKNOWN);
  await expect(page.getByText(/scan ignored/i)).toBeVisible();
  await shoot(page, 'dialog-scan-ignored');
  await page.keyboard.press('Escape');
  await button(page, 'Clear sale').click();
  await shoot(page, 'dialog-clear');
  await button(page, 'Keep sale').click();

  await button(page, /^Cash/).click();
  const cash = dialog(page, 'Cash payment');
  await shoot(page, 'dialog-cash');
  await cash.getByLabel('Cash received').fill('10');
  await shoot(page, 'dialog-cash-short');
  await cash.getByLabel('Cash received').fill('999999');
  await shoot(page, 'dialog-cash-error');
  await cash.getByLabel('Cash received').fill('200');
  await shoot(page, 'dialog-cash-ready');
  await page.keyboard.press('Escape');
  await button(page, /^Card/).click();
  await shoot(page, 'dialog-card');
  await page.keyboard.press('Escape');

  await button(page, 'Park sale').click();
  await expect(page.getByTestId('total')).toHaveText('$0.00');
  await shoot(page, 'checkout-parked-notice');
  await button(page, /^Parked sales/).click();
  await shoot(page, 'dialog-parked');
  await button(page, /^Resume sale/).click();

  for (const sku of MANY) await scan(page, sku);
  /** Scans the last item again and takes it back, so that the till scrolls to it at this size. */
  const rescan = async () => {
    await scan(page, MANY.at(-1)!);
    await button(page, 'Undo last scan').click();
  };
  await shoot(page, 'checkout-long-cart-just-scanned', rescan);
  await settled(page);
  await shoot(page, 'checkout-long-cart');

  await button(page, /^Cash/).click();
  await dialog(page, 'Cash payment').getByLabel('Cash received').fill('1000');
  // The tallest the dialog gets: with a rounding line.
  await shoot(page, 'dialog-cash-rounding');
  await dialog(page, 'Cash payment').getByRole('button', { name: 'Complete sale' }).click();
  await expect(page.getByRole('heading', { name: 'Sale complete' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled();
  await shoot(page, 'receipt-sale-complete');
});

test('sync badge', async ({ browser, shop }) => {
  void shop;
  const shoot = screenRecorder(SET, 'badge', 50);
  const { context, page } = await openTill(browser, 'T1');
  const badge = page.getByTestId('sync-badge');
  const sell = async () => {
    await scan(page, 'TEE-NVY-L');
    await payCash(page);
    await button(page, 'New sale').click();
  };

  await shoot(page, 'badge-green');

  const release = await holdPushes(context, API_URL);
  await sell();
  await expectBadge(page, 'Syncing · 1');
  await shoot(page, 'badge-blue');

  await context.setOffline(true);
  await release();
  await sell();
  await expect(badge).toHaveText(/^Offline/, { timeout: 30_000 });
  await shoot(page, 'badge-amber');
  await badge.click();
  await shoot(page, 'badge-amber-details');
  await button(page, 'Close').click();

  await refusePushes(context, API_URL);
  await context.setOffline(false);
  await expect(badge).toHaveText('Needs attention', { timeout: 90_000 });
  await shoot(page, 'badge-red');
  await badge.click();
  await shoot(page, 'badge-red-details');
});

test('returns and voids', async ({ browser, shop }) => {
  void shop;
  const shoot = screenRecorder(SET, 'returns', 60);
  const { page } = await openTill(browser, 'T1');
  const find = page.getByLabel('Receipt number or receipt code');

  await page.keyboard.press('F8');
  await expect(find).toBeFocused();
  await shoot(page, 'returns-empty');
  await button(page, 'Back to sale').click();

  for (const sku of ['TEE-NVY-L', 'LIN-WHT-M', 'BLT-TAN-OS']) {
    await scan(page, sku);
    await payCash(page);
    await button(page, 'New sale').click();
  }
  for (const sku of ['LIN-WHT-M', 'LIN-WHT-M', 'WRP-BLK-M']) await scan(page, sku);
  await payCash(page);
  await button(page, 'New sale').click();

  await page.keyboard.press('F8');
  await expect(button(page, /^S01-T1-000004/)).toBeVisible();
  await shoot(page, 'returns-recent');
  await find.fill('S01-T1-999999');
  await find.press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await shoot(page, 'returns-not-found');

  await button(page, /^S01-T1-000004/).click();
  await expect(button(page, 'Complete return')).toBeVisible();
  await shoot(page, 'returns-sale');
  await button(page, /^One more of Linen Shirt/).click();
  await button(page, /^One more of Linen Shirt/).click();
  await button(page, /^One more of Wrap Dress/).click();
  await button(page, 'Wrong size').click();
  await page.getByRole('radio', { name: /card/i }).check();
  await shoot(page, 'returns-selected');
  await button(page, 'Complete return').click();
  await expect(dialog(page, 'Manager approval')).toBeVisible();
  await shoot(page, 'returns-approval');
  await approve(page);
  await expect(dialog(page, 'Card refund')).toBeVisible();
  await shoot(page, 'returns-card-refund');
  await button(page, 'Yes, approved').click();
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled();
  await shoot(page, 'return-receipt');
  await button(page, 'Done').click();

  await page.keyboard.press('F8');
  await button(page, /^S01-T1-000004/).click();
  await expect(page.getByText('Everything on this sale has been returned.')).toBeVisible();
  await shoot(page, 'returns-all-returned');
  await button(page, 'Close').click();
  await button(page, /^S01-T1-000001/).click();
  await button(page, 'Void sale').click();
  await shoot(page, 'returns-void');
  await approve(page);
  await expect(page.getByRole('heading', { name: 'Sale voided' })).toBeVisible();
  await shoot(page, 'receipt-voided');
});

test('back office', async ({ browser, shop }) => {
  const shoot = screenRecorder(SET, 'admin', 80);

  // Something to count, and a return the server holds: two tills, as in the browser tests.
  const first = await openTill(browser, 'T1');
  const second = await openTill(browser, 'T2');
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
  await shoot(till, 'returns-other-terminal');
  await button(till, 'Wrong size').click();
  await till.getByRole('radio', { name: /cash/i }).check();
  await button(till, 'Complete return').click();
  await approve(till);
  await expectSynced(till);
  await expect.poll(async () => (await shop.owner.syncIssues()).length).toBe(1);

  const { context, page } = await newPage(browser);
  await page.goto('/admin');
  await page.getByLabel('Server address').fill(API_URL);
  await shoot(page, 'admin-sign-in');
  await page.getByLabel('Store code').fill('S01');
  await page.getByLabel('PIN').fill(MANAGER.pin);
  await button(page, 'Sign in').click();
  const link = (name: string) => page.getByRole('link', { name, exact: true });
  await expect(page.getByRole('cell', { name: 'Linen Shirt' })).toBeVisible();
  await shoot(page, 'admin-products');

  await link('New product').click();
  await page.getByLabel('Product name').fill('Merino Cardigan');
  await page.getByLabel('Colours, separated by commas').fill('Black, Camel');
  await page.getByLabel('Price for every variant').fill('119');
  await expect(page.getByRole('row', { name: /Camel \/ XL/ })).toBeVisible();
  await shoot(page, 'admin-new-product');

  await link('Products').click();
  await link('Linen Shirt').click();
  await expect(page.getByRole('heading', { name: 'Variants' })).toBeVisible();
  await shoot(page, 'admin-product');
  await link('Receive stock').click();
  await expect(page.getByLabel('Note (optional)')).toBeVisible();
  await shoot(page, 'admin-receive-stock');

  await link('Count needed').click();
  await expect(page.getByRole('article')).toBeVisible();
  await shoot(page, 'admin-count-needed');
  await link('Sync issues').click();
  await expect(page.getByRole('table')).toBeVisible();
  await shoot(page, 'admin-sync-issues');
  await link('Sales').click();
  await expect(page.getByText('Net sales')).toBeVisible();
  await shoot(page, 'admin-sales');

  await context.setOffline(true);
  await expect(page.getByText('Requires connection')).toBeVisible({ timeout: 30_000 });
  await shoot(page, 'admin-offline');
});
