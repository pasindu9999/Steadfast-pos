/** A receipt of the real shop's catalogue, as it goes on paper (task P8-5d, ARCH §7.5). */
import { expect, test } from '../../support/stack.js';
import { expectAppHidden, payCash, scan } from '../../support/till.js';

test('the print view shows the receipt and nothing else', async ({ shop }) => {
  const { page } = await shop.openTill('T1');
  await scan(page, 'LIN-BLK-M');
  await payCash(page);
  const receipt = page.getByRole('article', { name: 'Receipt S01-T1-000001' });
  // Enabled once everything on the receipt is drawn.
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled();

  // 80 mm, in CSS pixels.
  await page.setViewportSize({ width: 302, height: 1000 });
  await page.emulateMedia({ media: 'print' });

  for (const text of [
    'Demo Boutique',
    'S01-T1-000001',
    'Served by Casey Cashier',
    'Linen Shirt — Black / M',
    '$89.00',
    'GST included',
  ]) {
    await expect(receipt).toContainText(text);
  }
  const code = receipt.getByRole('img', { name: /^QR code for/ });
  await expect(code).toBeVisible();
  await expect(code).toHaveAttribute('data-payload', /S01-T1-000001/);
  await expectAppHidden(page);
});
