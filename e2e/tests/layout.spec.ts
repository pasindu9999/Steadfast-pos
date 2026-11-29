/**
 * The sale screen on tablets and a Chromebook (task P9-1): what a cashier needs stays on the screen,
 * however long the sale.
 */
import { VIEWPORTS } from '../support/screens.js';
import { BULK_ITEMS } from '../support/stub-api.js';
import { expect, test } from '../support/test.js';
import { logIn, scan, setUpTill } from '../support/till.js';

for (const viewport of VIEWPORTS) {
  test.describe(`at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test('a long sale keeps the scan box, the total, payment and the newest line in view', async ({
      page,
      api,
    }) => {
      await setUpTill(page, api);
      await logIn(page);
      const items = BULK_ITEMS.slice(0, 14);
      for (const { barcode } of items) await scan(page, barcode);

      const inView = { ratio: 0.99 };
      const scanBox = page.getByRole('combobox', { name: 'Scan or search' });
      const lines = page.getByRole('region', { name: 'Cart' }).getByRole('listitem');
      await expect(lines).toHaveCount(items.length);
      await expect(scanBox).toBeInViewport(inView);
      await expect(scanBox).toBeFocused();
      await expect(page.getByTestId('total')).toBeInViewport(inView);
      await expect(page.getByRole('button', { name: /^Cash/ })).toBeInViewport(inView);
      await expect(page.getByRole('button', { name: /^Card/ })).toBeInViewport(inView);
      await expect(lines.last()).toBeInViewport(inView);

      // One more of the first item, which has scrolled away.
      await expect(lines.first()).not.toBeInViewport();
      await scan(page, items[0]!.barcode);
      await expect(lines.first()).toBeInViewport(inView);

      // Neither the page nor the cart scrolls sideways, and the page doesn't scroll at all.
      const overflow = await page.evaluate(() => {
        const cart = document.querySelector('[aria-label="Cart"]')!;
        const root = document.documentElement;
        return {
          pageSideways: root.scrollWidth - window.innerWidth,
          pageDown: root.scrollHeight - window.innerHeight,
          cartSideways: cart.scrollWidth - cart.clientWidth,
        };
      });
      expect(overflow).toEqual({ pageSideways: 0, pageDown: 0, cartSideways: 0 });

      // Every button can be tapped.
      for (const button of await page.getByRole('button').all()) {
        const box = (await button.boundingBox())!;
        expect.soft(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(47.5);
      }

      // The cash step fits too, with its error showing.
      await page.getByRole('button', { name: /^Cash/ }).click();
      const cash = page.getByRole('dialog', { name: 'Cash payment' });
      await cash.getByLabel('Cash received').fill('999999');
      await expect(cash.getByRole('alert')).toBeVisible();
      await expect(cash).toBeInViewport({ ratio: 1 });
    });
  });
}
