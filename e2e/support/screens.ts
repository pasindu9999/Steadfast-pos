/**
 * Screenshots of one screen at each tablet and laptop size, with the measurements that a review by
 * eye can miss: sideways scrolling, small tap targets and key controls below the fold.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { Page } from '@playwright/test';

export const VIEWPORTS = [
  { width: 1024, height: 768 },
  { width: 820, height: 1180 },
  { width: 1280, height: 800 },
] as const;

export interface Measurement {
  screen: string;
  viewport: string;
  /** The page, or a box inside it, scrolls sideways. */
  sideways: string[];
  /** The page is taller than the viewport by this many pixels. */
  extraHeight: number;
  /** Tap targets under 48 px in either direction. */
  small: string[];
  /** Key controls that are not wholly inside the viewport. */
  belowFold: string[];
}

function measure(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const label = (element: Element) =>
      (element.getAttribute('aria-label') || element.textContent || element.tagName)
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 50);
    const shown = (element: Element) =>
      element.getClientRects().length > 0 &&
      !element.closest('[inert], .sr-only') &&
      getComputedStyle(element).visibility !== 'hidden';

    const sideways: string[] = [];
    if (root.scrollWidth > window.innerWidth) sideways.push(`page (${root.scrollWidth}px)`);
    for (const element of document.body.querySelectorAll('*')) {
      const { overflowX } = getComputedStyle(element);
      if (overflowX !== 'auto' && overflowX !== 'scroll') continue;
      if (element.scrollWidth > element.clientWidth + 1) {
        sideways.push(`${element.tagName.toLowerCase()} (${element.scrollWidth}px)`);
      }
    }

    const small: string[] = [];
    const targets = 'a[href], button, input, select, textarea, [role="option"]';
    for (const element of document.querySelectorAll<HTMLInputElement>(targets)) {
      // A tick box or radio button is tapped through its label.
      const box = ['checkbox', 'radio'].includes(element.type)
        ? (element.closest('label') ?? element)
        : element;
      if (!shown(box)) continue;
      const { width, height } = box.getBoundingClientRect();
      if (width < 47.5 || height < 47.5) {
        small.push(`${label(box)} ${Math.round(width)}x${Math.round(height)}`);
      }
    }

    const belowFold: string[] = [];
    const key = document.querySelectorAll(
      '[data-testid="total"], [data-testid="change"], [data-testid="change-due"],' +
        '[data-testid="refund-due"], button',
    );
    const wanted =
      /^(Cash F2|Card F3|Complete sale|Complete return|Yes, approved|New sale|Done|Approve)$/;
    for (const element of key) {
      if (element.tagName === 'BUTTON' && !wanted.test(label(element))) continue;
      if (!shown(element)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.bottom > window.innerHeight + 0.5 || rect.top < -0.5) {
        belowFold.push(element.getAttribute('data-testid') ?? label(element));
      }
    }

    return {
      sideways,
      extraHeight: Math.max(0, root.scrollHeight - window.innerHeight),
      small,
      belowFold,
    };
  });
}

/** Saves one group's screenshots into `artifacts/<set>/`, numbered from `first`. */
export function screenRecorder(set: string, group: string, first: number) {
  const folder = fileURLToPath(new URL(`../artifacts/${set}/`, import.meta.url));
  mkdirSync(folder, { recursive: true });
  const measurements: Measurement[] = [];
  let number = first;

  /** `arrange` runs after each change of size, for a state that a change of size would disturb. */
  return async function shoot(
    page: Page,
    screen: string,
    arrange?: () => Promise<void>,
  ): Promise<void> {
    const name = `${String(number).padStart(2, '0')}-${screen}`;
    number += 1;
    const original = page.viewportSize();
    for (const viewport of VIEWPORTS) {
      const size = `${viewport.width}x${viewport.height}`;
      await page.setViewportSize(viewport);
      await page.evaluate(() => window.scrollTo(0, 0));
      await arrange?.();
      const found = await measure(page);
      await page.screenshot({ path: `${folder}${name}@${size}.png`, animations: 'disabled' });
      if (found.extraHeight > 0) {
        await page.screenshot({
          path: `${folder}${name}@${size}-full.png`,
          animations: 'disabled',
          fullPage: true,
        });
      }
      measurements.push({ screen: name, viewport: size, ...found });
    }
    if (original) await page.setViewportSize(original);
    writeFileSync(`${folder}metrics-${group}.json`, `${JSON.stringify(measurements, null, 2)}\n`);
  };
}
