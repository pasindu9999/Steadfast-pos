/**
 * A whole checkout without touching the screen (task P9-2): every control is reached with Tab or
 * its key, shows where the focus is, and hands the focus back to the scan box.
 */
import type { Locator, Page } from '@playwright/test';

import { CASHIER, ITEMS } from '../support/stub-api.js';
import { expect, test } from '../support/test.js';
import { setUpTill } from '../support/till.js';

/** Presses Tab until the control has the focus, and checks that it can be seen to have it. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  for (let press = 0; press < 80; press += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
  const outline = await target.evaluate((element) => {
    const { outlineStyle, outlineWidth } = getComputedStyle(element);
    return { style: outlineStyle, width: parseFloat(outlineWidth) };
  });
  expect(outline.style).not.toBe('none');
  expect(outline.width).toBeGreaterThanOrEqual(2);
}

test('sells with the keyboard alone', async ({ page, api }) => {
  await setUpTill(page, api);
  const { keyboard } = page;
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const scanBox = page.getByRole('combobox', { name: 'Scan or search' });
  const total = page.getByTestId('total');
  const dialog = page.getByRole('dialog');
  /** Reaches a button, presses it, and expects the scan box to have the focus again. */
  const use = async (name: string | RegExp, key = 'Enter') => {
    await tabTo(page, button(name));
    await keyboard.press(key);
    await expect(scanBox).toBeFocused();
  };

  await expect(button(new RegExp(CASHIER.name))).toBeFocused();
  await keyboard.press('Enter');
  await expect(page.getByLabel('PIN')).toBeFocused();
  await keyboard.type(CASHIER.pin);
  await keyboard.press('Enter');
  await expect(scanBox).toBeFocused();

  // A scanner, then a person searching.
  await keyboard.type(ITEMS.linen.barcode);
  await keyboard.press('Enter');
  await expect(total).toHaveText('$89.00');
  await keyboard.type('summer', { delay: 80 });
  await keyboard.press('ArrowDown');
  await keyboard.press('Enter');
  await expect(total).toHaveText('$124.00');
  await expect(scanBox).toBeFocused();
  await keyboard.type('lin', { delay: 80 });
  await keyboard.press('Escape');
  await expect(scanBox).toHaveValue('');

  await use(/^Increase quantity of Linen Shirt/);
  await expect(total).toHaveText('$213.00');
  await use(/^Decrease quantity of Linen Shirt/, 'Space');
  await expect(total).toHaveText('$124.00');

  await tabTo(page, button(/^Edit quantity of Summer Tee/));
  await keyboard.press('Enter');
  await expect(dialog.getByLabel('Quantity')).toBeFocused();
  await keyboard.type('3');
  await keyboard.press('Enter');
  await expect(total).toHaveText('$194.00');
  await expect(scanBox).toBeFocused();
  await use(/^Remove Summer Tee/);
  await expect(total).toHaveText('$89.00');

  await keyboard.type(ITEMS.tee.barcode);
  await keyboard.press('Enter');
  await use('Undo last scan');
  await expect(total).toHaveText('$89.00');

  await keyboard.press('F4');
  await expect(dialog.getByLabel('Percent off')).toBeFocused();
  await keyboard.type('10');
  await keyboard.press('Enter');
  await expect(total).toHaveText('$80.10');
  await expect(scanBox).toBeFocused();

  await use('Park sale');
  await expect(total).toHaveText('$0.00');
  await tabTo(page, button(/^Parked sales/));
  await keyboard.press('Enter');
  await expect(button(/^Resume sale/)).toBeFocused();
  await keyboard.press('Enter');
  await expect(total).toHaveText('$80.10');
  await expect(scanBox).toBeFocused();

  await tabTo(page, button('Clear sale'));
  await keyboard.press('Enter');
  await expect(button('Keep sale')).toBeFocused();
  await keyboard.press('Enter');
  await expect(scanBox).toBeFocused();
  await expect(total).toHaveText('$80.10');

  // Cash: F2, F2 again for the exact amount, Enter, and Enter for the next sale.
  await keyboard.press('F2');
  await expect(dialog.getByLabel('Cash received')).toBeFocused();
  await keyboard.press('Escape');
  await expect(scanBox).toBeFocused();
  await keyboard.press('F2');
  await keyboard.press('F2');
  await keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Sale complete' })).toBeVisible();
  await expect(button('New sale')).toBeFocused();
  await keyboard.press('Enter');
  await expect(scanBox).toBeFocused();

  // Card: the approval is a button of its own, which Enter in a field never presses.
  await keyboard.type(ITEMS.tee.barcode);
  await keyboard.press('Enter');
  await keyboard.press('F3');
  await expect(dialog.getByLabel('Reference (optional)')).toBeFocused();
  await keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await tabTo(page, button('Yes, approved'));
  await keyboard.press('Enter');
  await expect(button('New sale')).toBeFocused();
  await keyboard.press('Enter');
  await expect(scanBox).toBeFocused();

  const badge = page.getByTestId('sync-badge');
  await tabTo(page, badge);
  await keyboard.press('Enter');
  await expect(button('Sync now')).toBeFocused();
  await keyboard.press('Escape');
  await expect(scanBox).toBeFocused();
});
