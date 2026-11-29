/**
 * A browser without the service worker, so that a test can hold or answer requests to the API
 * itself: to show each state of the sync badge.
 */
import type { Browser, BrowserContext, Page } from '@playwright/test';

import { APP_URL } from './urls.js';

export async function openPlainPage(
  browser: Browser,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: APP_URL,
    viewport: { width: 1280, height: 800 },
    serviceWorkers: 'block',
  });
  // As on an installed till. Headless Chrome refuses to keep data, which turns the badge red while
  // a sale waits to upload (ARCH §4.8).
  await context.addInitScript(() => {
    navigator.storage.persisted = () => Promise.resolve(true);
  });
  return { context, page: await context.newPage() };
}

/** Never answers a push, so that sales stay "syncing". Returns what lets them go. */
export async function holdPushes(context: BrowserContext, apiUrl: string) {
  const push = `${apiUrl}/v1/sync/push`;
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await context.route(push, async (route) => {
    await held;
    await route.abort().catch(() => undefined);
  });
  return async () => {
    release();
    await context.unroute(push);
  };
}

/** Answers a push as the server does once it has revoked the terminal. */
export async function refusePushes(context: BrowserContext, apiUrl: string): Promise<void> {
  await context.route(`${apiUrl}/v1/sync/push`, (route) =>
    route.fulfill({
      status: 401,
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'revoked' } }),
    }),
  );
}
