# Performance with 4,000 variants

Measured on 29 November 2026 (TASKS.md P9-3).

## Result

| Measure | Target | Measured (normal speed) | Measured (4× CPU slowdown) |
|---|---|---|---|
| Scan to the cart on screen, 95th percentile | under 50 ms | 32–33 ms | 33–34 ms |
| Scan to the cart on screen, slowest of 100 | under 50 ms | 34 ms | 36–55 ms |
| Offline cold start to a usable scan box, slowest of 7 | under 2 s | 0.39–0.81 s | 0.79–0.86 s |
| 3-letter search to results on screen, slowest of 20 | none set | 16–18 ms | 18–19 ms |

Each range covers three runs. All targets are met at normal speed. At 4× slowdown, one scan in 300 took 54.5 ms; it did not recur in the other two runs.

## Test machine

Intel Core i5-11400F (6 cores, 12 threads, 2.6 GHz), 16 GB, Windows 10, headless Chromium 159.

This is a desktop PC, not the mid-range laptop of the cold-start target. The 4× slowdown (Chrome DevTools CPU throttling) stands in for slower hardware. **No laptop, tablet or hardware scanner has been measured.**

## Method

The built app, its service worker and the real API ran against a local Postgres database seeded with `--large` (209 products, 4,000 variants). All timings were taken with the network off, inside the page, and end at the frame after the change is drawn.

| Measure | Starts | Ends | Not included |
|---|---|---|---|
| Scan | the scanner's closing Enter | the new total is drawn | the scanner typing the code (about 0.4 s for 13 digits) |
| Search | the third letter is typed | results are drawn | |
| Cold start, part 1 | a freshly started browser opens the app | the staff list is drawn | the operating system starting the browser |
| Cold start, part 2 | Enter after the PIN | the scan box has the focus | choosing a name and typing the PIN |

- **Scans:** 100 per run, spread across the catalogue, every fifth a repeat of the item before. The sale is cleared every 20 lines.
- **Cold start:** 7 per run. The target applies to the sum of both parts, each run on its own.
- **Search:** 20 queries per run.

## Detail

Milliseconds, as ranges over three runs.

| Measure | CPU | Median | 95th percentile | Slowest |
|---|---|---|---|---|
| Scan, page updated | 1× | 4–5 | 14–16 | 18 |
| Scan, drawn | 1× | 20–21 | 32–33 | 34 |
| Scan, page updated | 4× | 11 | 18–19 | 21–35 |
| Scan, drawn | 4× | 25–27 | 33–34 | 36–55 |
| Search, drawn | 1× | 7–10 | 16–18 | 16–18 |
| Search, drawn | 4× | 10–12 | 18–19 | 18–19 |
| Cold start to the staff list | 1× | 253–290 | | 323–738 |
| PIN to the scan box | 1× | 69–70 | | 71–72 |
| Cold start, both parts | 1× | 320–348 | | 391–807 |
| Cold start to the staff list | 4× | 628–654 | | 633–710 |
| PIN to the scan box | 4× | 150–151 | | 159–164 |
| Cold start, both parts | 4× | 781–806 | | 788–859 |

## One miss, fixed

The first scan after the browser started took 56–58 ms (three runs). All others were under 50 ms. With sound turned off, none was over, because the first confirmation beep opened the audio device before the screen could update. The till now opens it just after the item is drawn, so the first beep sounds about 0.1 s later (`apps/pos/src/ui/beep.ts`).

## Limits

- The database held few sales. The till never prunes synced stock movements (see Follow-ups in `TASKS.md`), and a long history has not been measured.
- The app is one JavaScript file of about 734 kB (232 kB gzipped). It is stored on the device, so it costs start-up time but no network after installation.

## Run it again

```bash
docker compose up -d db
pnpm build
E2E_PERF=1 pnpm --filter e2e exec playwright test --project=perf
```

In PowerShell, set the variable first: `$env:E2E_PERF = '1'`. The run uses its own local database, `pos_e2e_perf`, and prints the figures. It fails if the 95th-percentile scan or any cold start misses its target at normal speed.
