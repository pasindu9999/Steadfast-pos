/**
 * Browser tests against the built app: service workers don't run on the Vite dev server. `pnpm e2e`
 * builds the app and the API first.
 *
 * - `shell`: the app alone, with a stub API (install, offline, updates, printing).
 * - `stack`: the app with the real API and Postgres (task P8-5).
 * - `screens`: screenshots for design review, only when `E2E_SCREENS` names the folder.
 * - `perf`: timings with 4,000 variants, only when `E2E_PERF` is set (docs/PERFORMANCE.md).
 * - `smoke`: read-only checks of a deployment, run instead of the others when `E2E_BASE_URL` is set.
 */
import { defineConfig, devices } from '@playwright/test';

import { E2E_DATABASE_URL } from './support/stack-env.js';
import { API_URL, APP_URL, UPDATE_APP_URL } from './support/urls.js';

const deployedUrl = process.env['E2E_BASE_URL'];
const chrome = devices['Desktop Chrome'];
const screens = process.env['E2E_SCREENS'];
const perf = process.env['E2E_PERF'];

const preview = (url: string, args = '') =>
  `pnpm --filter pos exec vite preview --port ${new URL(url).port} --strictPort ${args}`;

const shared = defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  // The tests share two preview servers and one database.
  workers: 1,
  forbidOnly: !!process.env['CI'],
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : [['list']],
});

const local = defineConfig(shared, {
  timeout: 60_000,
  use: { baseURL: APP_URL, trace: 'retain-on-failure' },
  projects: [
    { name: 'shell', testIgnore: ['stack/**', 'smoke/**', 'screens/**', 'perf/**'], use: chrome },
    // Two tills, each waiting for its own sync.
    { name: 'stack', testMatch: 'stack/**/*.spec.ts', timeout: 180_000, use: chrome },
    ...(screens
      ? [{ name: 'screens', testMatch: 'screens/**/*.spec.ts', timeout: 300_000, use: chrome }]
      : []),
    ...(perf
      ? [{ name: 'perf', testMatch: 'perf/**/*.spec.ts', timeout: 600_000, use: chrome }]
      : []),
  ],
  webServer: [
    { command: preview(APP_URL), url: APP_URL, reuseExistingServer: false },
    {
      // A copy of the build, so a test can publish a "new version" of it.
      command: `node support/copy-dist.mjs && ${preview(UPDATE_APP_URL, '--outDir ../../e2e/.tmp/dist')}`,
      url: UPDATE_APP_URL,
      reuseExistingServer: false,
    },
    {
      // Migrates the test database, then serves the built API. Needs Postgres to be running.
      command: 'pnpm --filter api start:e2e',
      url: `${API_URL}/v1/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        E2E_DATABASE_URL,
        DATABASE_URL: E2E_DATABASE_URL,
        NODE_ENV: 'test',
        PORT: new URL(API_URL).port,
        CORS_ORIGINS: APP_URL,
        DEMO_MODE: 'true',
        TRUST_PROXY_HOPS: '0',
        // Every test comes from one address, and polls.
        RATE_LIMIT_PER_MINUTE: '100000',
        ENROL_RATE_LIMIT_PER_MINUTE: '1000',
        LOG_LEVEL: 'warn',
      },
    },
  ],
});

const smoke = defineConfig(shared, {
  // A free API instance can take about a minute to wake.
  timeout: 180_000,
  expect: { timeout: 90_000 },
  use: { ...(deployedUrl ? { baseURL: deployedUrl } : {}), trace: 'retain-on-failure' },
  projects: [{ name: 'smoke', testMatch: 'smoke/**/*.spec.ts', use: chrome }],
});

export default deployedUrl ? smoke : local;
