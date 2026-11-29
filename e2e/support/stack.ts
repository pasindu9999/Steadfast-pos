/**
 * The real API and database: each test starts from the freshly seeded demo shop, with as many tills
 * as it needs, each in a browser context of its own.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { test as base, type BrowserContext, expect, type Page } from '@playwright/test';

import { type Owner, signInOwner } from './admin-api.js';
import { lastSyncedAt } from './local-db.js';
import { E2E_DATABASE_URL } from './stack-env.js';
import { awaitServiceWorker, enrol, logIn } from './till.js';
import { API_URL, APP_URL } from './urls.js';

const RESET = fileURLToPath(
  new URL('../../apps/api/dist-seed/scripts/e2e-reset.js', import.meta.url),
);

export interface Till {
  context: BrowserContext;
  page: Page;
}

interface Shop {
  /** Enrolled, stored on the device and logged in. */
  openTill: (terminal: 'T1' | 'T2') => Promise<Till>;
  owner: Owner;
}

export const test = base.extend<{ shop: Shop }>({
  shop: async ({ browser }, use) => {
    // Compiled by the API's `start:e2e`, which Playwright runs before any test.
    execFileSync(process.execPath, [RESET], { env: { ...process.env, E2E_DATABASE_URL } });
    const contexts: BrowserContext[] = [];

    await use({
      async openTill(terminal) {
        const context = await browser.newContext({ baseURL: APP_URL });
        contexts.push(context);
        const page = await context.newPage();
        await enrol(page, API_URL, `DEMO-S01-${terminal}`);
        await awaitServiceWorker(page);
        await logIn(page);
        return { context, page };
      },
      owner: await signInOwner(API_URL),
    });

    await Promise.all(contexts.map((context) => context.close()));
  },
});

const badge = (page: Page) => page.getByTestId('sync-badge');

export const expectBadge = (page: Page, text: string) => expect(badge(page)).toHaveText(text);

/** The back-off after an offline spell can be long, so this waits longer than other checks. */
export const expectSynced = (page: Page) =>
  expect(badge(page)).toHaveText('Online · All synced', { timeout: 90_000 });

/** Presses "Sync now" and waits for a round to finish after that. */
export async function syncNow(page: Page): Promise<void> {
  await badge(page).click();
  const pressed = Date.now();
  await page.getByRole('button', { name: 'Sync now' }).click();
  await expect.poll(() => lastSyncedAt(page)).toBeGreaterThanOrEqual(pressed);
  await page.getByRole('button', { name: 'Close' }).click();
}

export { expect } from '@playwright/test';
