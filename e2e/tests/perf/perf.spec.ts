/**
 * The till's speed with 4,000 variants (task P9-3). Run on demand with `E2E_PERF=1`; the figures
 * go into `docs/PERFORMANCE.md`. It uses a database of its own, which is only ever added to.
 *
 * Times are taken inside the page: from the key that asks, to the frame that shows the answer.
 */
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { cpus, release, totalmem, type } from 'node:os';
import { fileURLToPath } from 'node:url';

import { chromium, expect, type Page, test } from '@playwright/test';

import { E2E_DATABASE_URL } from '../../support/stack-env.js';
import { awaitServiceWorker, enrol, logIn, scan } from '../../support/till.js';
import { API_URL, APP_URL } from '../../support/urls.js';

const SEED = fileURLToPath(new URL('../../../apps/api/dist-seed/prisma/seed.js', import.meta.url));
/** The demo seed's cashier. */
const PIN = '1111';

const SCANS = 100;
/** Lines in each sale before it is cleared: a long sale for a clothing shop. */
const SALE = 20;
const COLD_STARTS = 7;
const QUERIES = ['stu', 'lin', 'tee', 'shi', 'cit', 'eve', 'bla', 'nav', 'dre', 'wee'];

const TARGET_SCAN_MS = 50;
const TARGET_COLD_MS = 2000;

interface Timing {
  /** To the change in the page. */
  dom: number;
  /** To the next frame after it. */
  paint: number;
}

interface Probe {
  timing: Promise<Timing>;
}

/** Waits for a key, then for the page to show what it asked for. */
async function arm(
  page: Page,
  from: 'enter' | 'third letter',
  until: 'total changes' | 'results' | 'scan box',
): Promise<void> {
  await page.evaluate(
    ([from, until]) => {
      const text = () => document.querySelector('[data-testid="total"]')?.textContent;
      const before = text();
      const done = () => {
        if (until === 'total changes') return text() !== before;
        if (until === 'results') return document.querySelector('[role="option"]') !== null;
        return document.activeElement?.getAttribute('role') === 'combobox';
      };
      (window as unknown as Probe).timing = new Promise((resolve) => {
        let start: number | undefined;
        let found = false;
        const look = () => {
          if (found || start === undefined || !done()) return;
          found = true;
          observer.disconnect();
          const began = start;
          const dom = performance.now() - began;
          requestAnimationFrame(() =>
            setTimeout(() => resolve({ dom, paint: performance.now() - began })),
          );
        };
        const observer = new MutationObserver(look);
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        const begin = (event: Event) => {
          if (from === 'enter' && (event as KeyboardEvent).key !== 'Enter') return;
          if (from !== 'enter' && (event.target as HTMLInputElement).value.length !== 3) return;
          start = event.timeStamp;
          window.removeEventListener(from === 'enter' ? 'keydown' : 'input', begin, true);
          // The answer may need no further change, such as a focus alone.
          requestAnimationFrame(look);
        };
        window.addEventListener(from === 'enter' ? 'keydown' : 'input', begin, true);
      });
    },
    [from, until] as const,
  );
}

const timing = (page: Page) => page.evaluate(() => (window as unknown as Probe).timing);

async function throttle(page: Page, rate: number): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate });
}

/** Every barcode of the till's catalogue, read from its own database. */
function barcodes(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('pos');
        open.onerror = () => reject(new Error('no database'));
        open.onsuccess = () => {
          const request = open.result.transaction('variants').objectStore('variants').getAll();
          request.onsuccess = () => {
            open.result.close();
            const rows = request.result as { barcode: string | null }[];
            resolve(rows.flatMap(({ barcode }) => (barcode === null ? [] : [barcode])));
          };
        };
      }),
  );
}

function summary(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (share: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!;
  const round = (value: number) => Math.round(value * 10) / 10;
  return { median: round(at(0.5)), p95: round(at(0.95)), max: round(sorted.at(-1)!) };
}

const report = (name: string, rate: number, timings: Timing[]) => {
  for (const key of ['dom', 'paint'] as const) {
    const { median, p95, max } = summary(timings.map((each) => each[key]));
    console.log(
      `| ${name} (${key}) | ${rate}× | ${median} | ${p95} | ${max} | ${timings.length} |`,
    );
  }
};

async function timeScans(page: Page, codes: string[]): Promise<Timing[]> {
  const timings: Timing[] = [];
  const clear = async () => {
    await page.getByRole('button', { name: 'Clear sale' }).click();
    await page.getByRole('button', { name: 'Yes, clear it' }).click();
    await expect(page.getByTestId('total')).toHaveText('$0.00');
  };
  for (let n = 0; n < SCANS; n += 1) {
    // Spread across the catalogue; every fifth is the item before, scanned again.
    const code = codes[((n % 5 === 4 ? n - 1 : n) * 397) % codes.length]!;
    await arm(page, 'enter', 'total changes');
    await page.keyboard.type(code);
    await page.keyboard.press('Enter');
    timings.push(await timing(page));
    if ((n + 1) % SALE === 0) await clear();
  }
  return timings;
}

async function timeSearches(page: Page): Promise<Timing[]> {
  const box = page.getByRole('combobox', { name: 'Scan or search' });
  const timings: Timing[] = [];
  for (const query of [...QUERIES, ...QUERIES]) {
    await arm(page, 'third letter', 'results');
    await box.pressSequentially(query, { delay: 80 });
    timings.push(await timing(page));
    await box.press('Escape');
    await expect(page.getByRole('listbox')).toBeHidden();
  }
  return timings;
}

/** Opens the app in a browser started afresh on the till's own profile, with no network. */
async function coldStart(profile: string, rate: number) {
  const context = await chromium.launchPersistentContext(profile, { baseURL: APP_URL });
  await context.setOffline(true);
  // Records when the sign-in can be used, counted from the start of the navigation.
  await context.addInitScript(() => {
    const record = window as unknown as { ready: Promise<number> };
    record.ready = new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector('ul[aria-label="Staff"] button')) return;
        observer.disconnect();
        requestAnimationFrame(() => setTimeout(() => resolve(performance.now())));
      });
      observer.observe(document, { subtree: true, childList: true });
    });
  });
  const page = context.pages()[0] ?? (await context.newPage());
  await throttle(page, rate);
  await page.goto('/');
  const toSignIn = await page.evaluate(
    () => (window as unknown as { ready: Promise<number> }).ready,
  );
  await page.getByRole('button', { name: /Casey Cashier/ }).click();
  await page.getByLabel('PIN').fill(PIN);
  await arm(page, 'enter', 'scan box');
  await page.getByLabel('PIN').press('Enter');
  const toScanBox = (await timing(page)).paint;
  await context.close();
  return { toSignIn, toScanBox, total: toSignIn + toScanBox };
}

// Playwright reads the names of the fixtures a test needs from this pattern.
// eslint-disable-next-line no-empty-pattern
test('with 4,000 variants', async ({}, testInfo) => {
  execFileSync(process.execPath, [SEED, '--large'], {
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL, DIRECT_URL: E2E_DATABASE_URL },
    stdio: 'inherit',
  });
  const profile = testInfo.outputPath('profile');
  const context = await chromium.launchPersistentContext(profile, { baseURL: APP_URL });
  const page = context.pages()[0] ?? (await context.newPage());
  await enrol(page, API_URL, 'DEMO-S01-T1');
  await awaitServiceWorker(page);
  const codes = await barcodes(page);
  expect(codes.length).toBeGreaterThanOrEqual(3999);

  const version = context.browser()?.version() ?? 'Chromium';
  console.log(
    `Machine: ${cpus()[0]!.model.trim()}, ${cpus().length} threads, ` +
      `${Math.round(totalmem() / 2 ** 30)} GB, ${type()} ${release()}; Chromium ${version}; ` +
      `${codes.length} barcodes`,
  );
  console.log('| Measure | CPU slowdown | Median ms | p95 ms | Max ms | Samples |');

  await context.setOffline(true);
  for (const rate of [1, 4]) {
    await page.reload();
    await logIn(page);
    // The first scan after a start pays for code that has not run yet; it is one of the samples.
    await throttle(page, rate);
    const scans = await timeScans(page, codes);
    report('Scan to cart', rate, scans);
    const paints = scans.map((each) => each.paint);
    const slow = paints.flatMap((ms, n) =>
      ms > TARGET_SCAN_MS ? [`#${n + 1}: ${ms.toFixed(1)} ms`] : [],
    );
    console.log(`Scans over ${TARGET_SCAN_MS} ms at ${rate}×: ${slow.join(', ') || 'none'}`);
    const searches = await timeSearches(page);
    report('3-letter search', rate, searches);
    if (rate === 1) {
      expect.soft(summary(scans.map((each) => each.paint)).p95).toBeLessThan(TARGET_SCAN_MS);
    }
    await throttle(page, 1);
  }

  // A sale already on the till's books, so that starting reads a real database.
  await scan(page, codes[0]!);
  await context.close();

  for (const rate of [1, 4]) {
    const starts = [];
    for (let n = 0; n < COLD_STARTS; n += 1) starts.push(await coldStart(profile, rate));
    for (const key of ['toSignIn', 'toScanBox', 'total'] as const) {
      const { median, p95, max } = summary(starts.map((each) => each[key]));
      console.log(
        `| Cold start: ${key} | ${rate}× | ${median} | ${p95} | ${max} | ${starts.length} |`,
      );
    }
    if (rate === 1) {
      expect.soft(summary(starts.map((each) => each.total)).max).toBeLessThan(TARGET_COLD_MS);
    }
  }
  // The profile holds the till's token, so it is not kept.
  rmSync(profile, { recursive: true, force: true });
});
