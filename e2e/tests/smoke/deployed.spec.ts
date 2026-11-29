/**
 * Checks of a deployed till and API. Set `E2E_BASE_URL` (the till) and `E2E_API_URL`. Everything is
 * read-only, except the last test, which runs only with `E2E_ENROL_CODE` and moves that terminal to
 * this browser: its old device can no longer sync.
 */
import { healthResponseSchema } from '@pos/core';

import { expect, test } from '@playwright/test';

import { awaitServiceWorker, enrol } from '../../support/till.js';

const appOrigin = new URL(process.env['E2E_BASE_URL'] ?? 'http://unset').origin;
const apiUrl = (process.env['E2E_API_URL'] ?? '').replace(/\/+$/, '');

test.beforeAll(() => {
  if (!apiUrl) throw new Error('Set E2E_API_URL to the deployed API.');
});

test('the API is healthy', async ({ request }) => {
  // The first request may have to wake the instance.
  const response = await request.get(`${apiUrl}/v1/health`, { timeout: 150_000 });

  expect(response.status()).toBe(200);
  healthResponseSchema.parse(await response.json());
});

test('the API answers this till, and no other site', async ({ request }) => {
  const allowedFor = async (origin: string) => {
    const response = await request.fetch(`${apiUrl}/v1/sync/push`, {
      method: 'OPTIONS',
      headers: { origin, 'access-control-request-method': 'POST' },
      timeout: 150_000,
    });
    return response.headers()['access-control-allow-origin'];
  };

  expect(await allowedFor(appOrigin)).toBe(appOrigin);
  expect(await allowedFor('https://not-the-till.example.com')).toBeUndefined();
});

test('files that change are not cached, and hashed ones are kept', async ({ request }) => {
  const cacheControl = async (path: string) => {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    return response.headers()['cache-control'] ?? '';
  };

  for (const path of ['/', '/sw.js', '/manifest.webmanifest']) {
    expect(await cacheControl(path), path).toContain('no-cache');
  }
  const html = await (await request.get('/')).text();
  const script = /\/assets\/[^"]+\.js/.exec(html)?.[0];
  expect(script).toBeDefined();
  expect(await cacheControl(script!)).toContain('immutable');
});

test('an address inside the app serves the app', async ({ request }) => {
  const response = await request.get('/receipt/00000000-0000-7000-8000-000000000000');

  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('id="root"');
});

test('the till opens again with no network', async ({ page, context }) => {
  await page.goto('/');
  await awaitServiceWorker(page);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByLabel('Enrolment code')).toBeVisible();
});

test('a terminal can be set up', async ({ page }) => {
  const code = process.env['E2E_ENROL_CODE'];
  test.skip(!code, 'E2E_ENROL_CODE is not set');

  await enrol(page, apiUrl, code!);
});
