# TASKS.md — Build Plan

Phases are ordered so that **a working, deployed, offline-capable POS exists as early as possible**. Final polish comes last (Phase 9).
Each task has an ID, acceptance criteria (AC) and a rough estimate. Tick `[x]` only when the AC pass (see "Definition of done" in `CLAUDE.md`).

**Legend:** 🟥 must-have for submission · 🟨 should-have · 🟩 stretch
**Total estimate:** must-haves ≈ 26 h; everything including should-haves ≈ 33 h. If time is short, use the **Cut list** at the bottom.

**Suggested Claude Code prompt per task:**
> "Implement TASKS.md item P3-2. Read ARCHITECTURE.md §4.2 and §6.3 first. Write the tests first, then the code. Run lint/typecheck/tests and report the results. Tick the box when the AC pass."

---

## Phase 0 — Repo and tooling foundation (≈ 2 h)
- [x] **P0-1** 🟥 Scaffold the pnpm + Turborepo monorepo: `apps/pos` (Vite React TS), `apps/api` (NestJS), `packages/core`, `packages/tsconfig`, `e2e/`.
  - AC: `pnpm install && pnpm build` succeeds; `pnpm dev` starts both apps.
- [x] **P0-2** 🟥 ESLint (typescript-eslint, react-hooks), Prettier, strict tsconfig, `.editorconfig`, `.gitignore`, `.env.example` per app.
  - AC: `pnpm lint` and `pnpm typecheck` pass on the empty scaffold.
- [x] **P0-3** 🟥 Vitest set up in `core`, `pos` and `api`; `docker-compose.yml` with Postgres 17 for local dev.
  - AC: a sample test passes in each workspace; `docker compose up -d db` gives a reachable database.
- [x] **P0-4** 🟥 GitHub Actions `ci.yml`: install (pnpm cache) → lint → typecheck → test → build.
  - AC: green run on the first push.
- [x] **P0-5** 🟥 Add a `LICENSE` (PolyForm Noncommercial 1.0.0 or "All rights reserved") and a README stub with the project name and "Demo / assessment project" notice. Make sure `ARCHITECTURE.md`, `CLAUDE.md` and `TASKS.md` are in the repo root.
  - AC: files present in the repo root.

## Phase 1 — Domain core: `packages/core` (≈ 3 h)
- [x] **P1-1** 🟥 Money utilities: integer-cents guards, `formatAUD`, half-up rounding, `roundCash5c`.
  - AC: tests cover 0, 1c, 2c, 3c, 7c and large values.
- [x] **P1-2** 🟥 Tax: GST inclusive and exclusive modes, rates in basis points (ARCH §6.4).
  - AC: $25.00 inclusive → $2.27 GST; exclusive mode gives the correct added tax; per-line tax sums to the cart tax.
- [x] **P1-3** 🟥 Discounts: line discounts (% or fixed), cart discount allocated pro-rata with the largest-remainder method, validation (0–100%, cap at subtotal, manager threshold flag).
  - AC: property test confirms allocations always sum exactly to the discount; no negative line totals.
- [x] **P1-4** 🟥 `calculateCart(lines, cartDiscount, storeConfig, tender)` → `{ lines[], subtotal, discount, tax, rounding, total }`.
  - AC: snapshot tests for 5 representative carts, including cash-rounded totals.
- [x] **P1-5** 🟥 Return refund calculation: `refundForLines(saleLines, returnQtys)` using net line prices.
  - AC: refunding all lines equals the sale total minus rounding; partial returns are exact.
- [x] **P1-6** 🟥 Receipt and return number formatters and parsers (`S01-T2-000123`, `R-S01-T2-000017`).
- [x] **P1-7** 🟥 Zod contracts: event envelope, `SALE_COMPLETED`, `SALE_VOIDED`, `RETURN_COMPLETED` payloads, push/pull request and response DTOs, error codes.
  - AC: types are exported with `z.infer`; valid and invalid fixture tests.

## Phase 2 — Cloud: database and sync API (≈ 5 h)
- [x] **P2-1** 🟥 Prisma schema implementing ARCH §6.2: all tables, unique and partial indexes; `on_hand` with no `>= 0` check. Use a raw SQL migration for the partial unique index.
  - AC: `db:migrate` succeeds on a clean database; the schema matches the DDL.
- [x] **P2-2** 🟥 Seed script: 1 store (S01), 2 terminals (T1, T2) with enrolment codes, staff (cashier PIN 1111, manager PIN 9999), 4 categories, about 15 products and 120 variants (sizes XS–XL, 3–4 colours), stock via `receive` movements. Include **"Linen Shirt — Black / M" with qty 1** for the conflict demo. Add `db:seed:large` for 4,000 variants.
  - AC: the seed is idempotent; the large seed completes in under 30 s.
- [x] **P2-3** 🟥 `GET /v1/health`, config via a Zod-validated env, Helmet, CORS allow-list, throttler, Pino logging, standard error shape.
- [x] **P2-4** 🟥 `POST /v1/terminals/enrol` (enrolment code → device token, stored hashed) and a device-token auth guard.
  - AC: an invalid or revoked token returns 401; re-enrolling returns the counter high-water marks.
- [x] **P2-5** 🟥 `POST /v1/sync/push` implementing ARCH §4.4 steps 1–8 (row lock, duplicate, `SEQ_REUSED`, gap → 409, validate, apply, inbox, advance seq), with one transaction per event. Response includes the fresh inventory for touched variants.
- [x] **P2-6** 🟥 Event appliers: `SALE_COMPLETED` (sale, lines, payments, movements, atomic `on_hand += delta`, discrepancy on < 0, server recompute → `total_mismatch` flag), `SALE_VOIDED`, `RETURN_COMPLETED` (over-return check under lock; parking when the sale is missing; re-apply parked events after a sale is inserted).
- [x] **P2-7** 🟥 `GET /v1/sync/pull?cursor=`: products, variants, staff, inventory for the terminal's store, `nextCursor` and `lastAppliedSeq`.
- [x] **P2-8** 🟥 Integration tests (Testcontainers):
  - duplicate push applies once
  - gap returns 409 with `expectedSeq`
  - seq reuse is rejected
  - **concurrent T1 + T2 sales of the last Linen Shirt → on_hand −1, one open discrepancy, both sales stored**
  - a parked return is applied after its sale arrives
  - over-return is rejected
  - an invalid payload is rejected and the queue advances
  - AC: all green in CI.
- [x] **P2-9** 🟨 `GET /v1/receipts/:receiptNo` (online cross-terminal lookup).

## Phase 3 — Terminal: local data layer (≈ 4 h)
- [x] **P3-1** 🟥 Dexie schema per ARCH §6.3, typed tables, `navigator.storage.persist()` request at start-up.
- [x] **P3-2** 🟥 Enrolment screen (one-time, online): enter the API URL and enrolment code, then store the settings and counters.
- [x] **P3-3** 🟥 Initial pull and catalogue bootstrap into Dexie; in-memory `CatalogIndex` (barcode/SKU `Map` plus name token index) built at start-up.
  - AC: with 4,000 variants, index build takes under 300 ms and a scan lookup under 1 ms (measured in a test).
- [x] **P3-4** 🟥 Stock projection: `available = serverOnHand + Σ unsynced local deltas`; a hook `useAvailable(variantId)`.
- [x] **P3-5** 🟥 `commitSale(cart, tender)`: a single Dexie transaction per ARCH §4.2 (counters, sale, lines, payments, movements, outbox event).
  - AC (fake-indexeddb): a forced throw mid-transaction leaves zero rows and an unchanged counter; 100 sequential sales give seq 1..100 with no gaps.
- [x] **P3-6** 🟥 Offline staff PIN verification (PBKDF2 via WebCrypto) for login and manager overrides.

## Phase 4 — Terminal: checkout UI (≈ 4 h)
- [x] **P4-1** 🟥 App shell and layout: scan/search bar (always focused), cart panel, totals panel, sync badge slot, cashier login.
- [x] **P4-2** 🟥 Scanner and search input: HID timing detection plus Enter → exact match add; text → top-8 name results with keyboard navigation; same scan increments quantity; beep and flash feedback; "not found" toast with a misc-item option (manager PIN).
- [x] **P4-3** 🟥 Cart: quantity +/−/edit, remove, undo last scan, line discount, cart discount (% or $), manager PIN above the threshold, amber "system shows 0" chip.
- [x] **P4-4** 🟥 Payment: Cash (quick tender buttons, keypad, change in large type, block when tendered < total, 5c rounding shown) and Card ("Approved?" confirmation plus optional reference/last 4).
- [x] **P4-5** 🟥 Receipt view (`/receipt/:id`) from local data, with the QR code (ARCH §7.4 payload).
- [x] **P4-6** 🟨 Keyboard shortcuts (F2 Cash, F3 Card, F4 Discount, Esc), "park sale".

## Phase 5 — Terminal: sync engine and status badge (≈ 3 h)
- [x] **P5-1** 🟥 Sync worker inside `navigator.locks.request('sync')`: push pending outbox events in `seq` batches of 50; handle `applied`/`duplicate`/`parked` (mark synced) and `rejected` (mark failed, red badge); handle 409 by resending from `expectedSeq`.
  - AC: the network call happens outside Dexie transactions; acks are applied in a new transaction.
- [x] **P5-2** 🟥 Triggers and connectivity: after-commit (500 ms debounce), `online`, `visibilitychange`, a 30 s timer only while pending, pull every 5 min; health check with a 3 s timeout; exponential backoff with jitter (1 s → 60 s).
- [x] **P5-3** 🟥 Pull apply: upsert the catalogue, set `serverOnHand`, mark outbox events with `seq ≤ lastAppliedSeq` and their movements as synced, all in **one transaction**; rebuild the index if the catalogue changed.
- [x] **P5-4** 🟥 Sync status badge with `useLiveQuery` (green, blue, amber, red states per ARCH §4.8), a details sheet with last sync time, pending count and a "Sync now" button. BroadcastChannel keeps the badge in step across tabs.

## Phase 6 — Returns and voids (≈ 2.5 h)
- [x] **P6-1** 🟥 Receipt lookup offline: by receipt number, recent sales list, and QR scan or paste (decode the QR payload for sales from the other terminal).
- [x] **P6-2** 🟥 Return flow: select lines and quantities (capped at sold minus returned, including unsynced local returns), reason, restock toggle, refund method defaults to the original tender; `commitReturn` in one transaction (+movements, outbox `RETURN_COMPLETED`); return receipt.
- [x] **P6-3** 🟨 Void: same terminal, same business day, manager PIN → `SALE_VOIDED`.

## Phase 7 — PWA offline shell and printing (≈ 2 h)
- [x] **P7-1** 🟥 `vite-plugin-pwa`: precache the app shell, `navigateFallback` to `index.html`, `registerType: 'prompt'`, an update toast that only applies between sales; web manifest and icons (installable).
  - AC: DevTools → Offline → reload → the app loads and can make a sale. (A *hard* reload bypasses every service worker by design.)
- [x] **P7-2** 🟥 Print stylesheet for 80 mm thermal paper (`@page { size: 80mm auto; margin: 0 }`), a Print button, an auto-print-after-sale setting, and reprint from history.
  - AC: print preview fits 80 mm with no clipping and the QR code is legible.

## Phase 8 — Deployment, back office and end-to-end tests (≈ 4 h)
- [x] **P8-1** 🟥 Neon project (Singapore), Render web service (Singapore, Starter or Free for the demo) with `prisma migrate deploy`, Cloudflare Pages for `apps/pos` with `VITE_API_URL`; production seed run.
  - AC: the public URLs work, and a demo terminal can be enrolled using codes listed in the README.
- [x] **P8-2** 🟥 Minimal back office (online): product list, create a product plus the size × colour variant matrix, edit price/SKU/barcode, receive stock (movement), archive.
  - AC: a new product appears on the terminal after the next pull.
- [x] **P8-3** 🟨 Owner screens: discrepancy "count needed" list with an adjustment and reason; sync issues (parked and rejected); today's sales.
- [x] **P8-4** 🟥 `backup.yml`: nightly `pg_dump` → gzip → encrypt → upload to R2 (or a workflow artifact as a fallback), plus documented restore steps.
- [x] **P8-5** 🟥 Playwright end-to-end tests:
  - (a) offline reload + 3 sales → badge "3 unsynced" → online → server has exactly 3
  - (b) two contexts as T1/T2, both offline, both sell the Linen Shirt M/Black → reconnect → both receipts on the server, on_hand −1, discrepancy present
  - (c) offline return restores local stock and syncs
  - (d) receipt print view renders
  - AC: green locally and in CI on `main`.
- [x] **P8-6** 🟨 Uptime monitor on `/v1/health`; Sentry DSNs set via env (optional).

## Phase 9 — Final polish and submission (≈ 3–4 h, last)
- [x] **P9-1** 🟨 UI polish: consistent spacing and typography, empty and loading states, toasts, size ordering XS→XL, colour swatches, tablet layout check (iPad and Android sizes).
- [x] **P9-2** 🟨 Accessibility pass: keyboard-only checkout, focus outlines, aria-live for scan feedback and badge changes, contrast check.
- [x] **P9-3** 🟨 Performance check with `db:seed:large`: time a scan to the cart updating, cold start offline. Record the numbers in the README.
- [ ] **P9-4** 🟥 README.md: overview, live URLs, demo enrolment codes and PINs, a 2-minute "how to test offline" script (DevTools → Offline steps, two-tab conflict demo), local setup, scripts, architecture link, known limitations.
- [ ] **P9-5** 🟥 Final review of `ARCHITECTURE.md`: matches what was built; mark anything designed but not built as "Designed, not built in MVP".
- [x] **P9-6** 🟥 Demo watermark: footer and receipt header "Demo — © Udara Kurukulasooriya"; demo data only.
- [ ] **P9-7** 🟨 Screen recording (2–3 min): offline sale → badge → reconnect sync → −1 conflict → offline return → print. Link it in the README.
- [ ] **P9-8** 🟥 Submission: repo link, live URL, short email/WhatsApp summary highlighting the sync guarantees and the cost (≈ US$8/month).

---

## Suggested 5-day schedule
| Day | Focus | Tasks |
|---|---|---|
| 1 | Foundation and domain | P0-*, P1-*, start P2-1/P2-2 |
| 2 | Cloud sync | P2-3 → P2-8 (integration tests green) |
| 3 | Terminal data and checkout | P3-*, P4-1 → P4-5 |
| 4 | Sync, returns, offline, print, deploy | P5-*, P6-1/P6-2, P7-*, P8-1, P8-2 |
| 5 | Tests and polish | P8-4, P8-5, Phase 9 |

**Checkpoint rule:** by the end of Day 4 there must be a deployed URL where an offline sale syncs. If not, cut stretch items and finish the core path first.

## Cut list (drop in this order if behind)
1. P9-1 / P9-2 depth (keep it basic but tidy)
2. P8-6 monitoring, P9-7 video (describe them in the README instead)
3. P4-6 shortcuts and park sale
4. P6-3 void (document it as designed)
5. P8-3 owner screens (show the discrepancy via an API response or a SQL query in the README)
6. P2-9 online receipt lookup

**Never cut:** P3-5 atomic commit, P2-5/P2-6 idempotent ordered sync, P2-8 / P8-5(a,b) tests, P7-1 offline reload, P9-4 README, P9-5 ARCHITECTURE review.

---

## Follow-ups (log items found during work; don't fix silently)
- **Check on hardware:** the scan box keeps the focus, which may open the on-screen keyboard on a tablet. Left as it is: suppressing the keyboard would stop typed search there.
- **No task yet:** a fully returned sale says "Part of this sale has been returned, so it can't be voided".
- **No task yet:** after a recent sale is picked in Returns, the lookup box still shows the previous entry.
- **No task yet:** the back office can't add a size or colour to an existing product, change one's size or colour, or manage categories.
- **No task yet:** error reports have no messages, and the till's stack traces are minified (no source maps are uploaded), so a till error may be hard to trace.
- **No task yet:** error monitoring misses failures while the API starts, failures the till handles itself (such as sync) and anything that happens offline.
- **No task yet:** the alert for rejected or parked events older than 24 h (ARCH §8.1) is not built.
- **No task yet:** back-office sign-in is a short staff PIN, its lockout is in memory, and anyone who knows a store code can lock that store's sign-in for 5 minutes. A real shop needs a password or second factor (ARCH §11).
- **No task yet:** two managers with the same PIN can't sign in to the back office, and nothing warns them why.
- **No task yet:** the back office's sales view shows one day, with no range or export, and its GST is not reduced for returns.
- **Handoff, Phase 9 polish (P9-1, P9-2, P9-3, P9-6):** a fitted sale screen, restyled returns, enrolment and back office, colour swatches, screen-reader announcements, axe and keyboard tests, speed figures (docs/PERFORMANCE.md) and the demo footer.
- **Handoff, decisions made:** portrait docks totals and payment below the cart; the tablet keyboard is left alone; the watermark is in the footers, not the receipt header; the first beep plays just after the item is drawn; there is no animation.
- **Handoff, working here:** `wide:` and `fit:` are in `index.css`; `print.css` styles receipts through `TotalRow`'s `flex` and `data-large`; `E2E_SCREENS=<folder>` takes screenshots (git-ignored for `before/` and `after/`) and `E2E_PERF=1` times the till.
- **Handoff, verified:** on 29 Nov lint, typecheck, unit, integration and browser tests passed, and screens were reviewed at 1024×768, 820×1180 and 1280×800 (layout also tested once at 800×1280 and 960×600). No real device or screen reader was used.
- **Handoff, left to do:** P9-4 (link docs/PERFORMANCE.md from the README), P9-5, P9-7 and P9-8.
- **No task yet:** the "Update available" message can cover the bottom of a full cart in landscape, and covers the end of the scan box in portrait.
- **No task yet:** swatches come from a fixed list in `catalog/colour-swatch.ts`; a colour name added in the back office has none.
- **No task yet:** a change of the sync badge during a payment or approval step isn't read out, as the screen behind the step is inert.
- **No task yet:** in portrait, the refund and "Complete return" are below the lines, so a long sale needs scrolling to reach them.
- **Check by hand:** accessibility is checked by axe and keyboard tests only; no screen reader (VoiceOver, TalkBack, NVDA) has been tried.
- **Handoff, Phase 8 built (P8-1 to P8-6):** the demo is live on Render, Neon and Pages; back office (`admin/`, ARCH §5.2, §7.1); `backup.yml`; Playwright against the real API, and smoke checks (§12); optional Sentry (`monitoring/`, §8.1).
- **Handoff, decisions made:** the back-office token is kept in memory only; `DEMO_MODE` makes enrolment codes reusable; Render waits for every check on a commit, Pages does not; error reports are an allow-list with no messages.
- **Handoff, working here:** `pnpm e2e` needs the Docker database and empties `pos_e2e`; without a DSN neither app sends anything; monitoring tests capture reports through the `transport` argument.
- **Handoff, verified:** CI was green on `main` at 1c5ed6f, and the live smoke checks passed; a backup to R2 was restored and an offline sale on the live till synced on 29 Nov. Error monitoring has never been tried against a real Sentry project.
- **Handoff, left to do (Phase 8):** the uptime monitor is set up; Sentry DSNs are optional (docs/DEPLOY.md §10).
- **Handoff, Phase 7 built (P7-1, P7-2):** `pwa/` (updater, idle rule, toast) with `pwa.config.ts`; `print/` (print service, `print.css`, auto-print, reprint); Playwright in `e2e/` with a stub API (ARCH §7.5, §7.6).
- **Handoff, decisions made:** updates apply only on a tap between sales and never reload another busy tab; auto-print is off by default; the ABN is a placeholder; the print service adds the measured page length.
- **Handoff, working here:** `pnpm e2e` builds first and rewrites `e2e/artifacts/*.pdf`; run `playwright install chromium` once; jsdom loads no images, so tests fire `load` on the QR before expecting a print.
- **Handoff, verified:** besides the tests (headless Chromium), the sample PDFs and screens were looked at. No printer, scanner, iPad, Android tablet or installed app was tried, and no printed QR was scanned.
- **No task yet:** 58 mm paper is not supported; the layout and QR sizes assume 80 mm.
- **No task yet:** direct ESC/POS printing (WebUSB or Web Serial) and the cash-drawer kick are not built; every print goes through the browser's dialog.
- **Check on hardware:** the till states the page length (`80mm × length`). A driver with a shorter fixed paper size might shrink or split a long receipt.
- **Check on hardware:** QR legibility on thermal paper (a 45-line code has about 3 dots a module), AirPrint from the installed iPad app, and printing from an Android tablet.
- **No task yet:** a reprinted receipt is not marked as a copy, and receipts show no SKUs.
- **No task yet:** the enrolment screen shows no update toast; a new version applies there at the next start.
- **Handoff, Phase 6 built (P6-1 to P6-3):** `returns/` has lookup, quote, `commitReturn`, `commitVoid` and their screens; `print/` has the return receipt; core gained `decodeReceiptQr`, `receiptQrLines` and `requiresReturnApproval` (ARCH §7.4).
- **Handoff, decisions made:** the QR format is unchanged (a line's position is its number); manager PIN above $100.00 and for every sale known only from its code, whose refund method the cashier chooses; F8 opens Returns; a void's `staffId` is the manager.
- **Handoff, for printing (P7):** `/receipt/:id` and `/return/:id` render from local data and neither has print styles or a button yet; a voided sale's receipt says "VOIDED" and has no QR code.
- **Handoff, working here:** make a Dexie transaction callback `async` (a plain arrow returning an async call raised `PrematureCommitError`); a field marked `data-own-entry` reads its own scan; `test/return-fixtures.ts` makes sales and receipt codes.
- **Handoff, verified:** besides the tests, headless Chrome on the built POS and a local API ran offline sales and a void on T1, then two QR returns on T2, synced T2 first (parked) and T1 second (applied), and checked Postgres. No hardware scanner was used.
- **No task yet:** camera scanning of the receipt QR is not built; a code arrives from a 2D HID scanner or the clipboard (ARCH §7.4).
- **No task yet:** the till does not use `GET /v1/receipts/:receiptNo`, so another terminal's sale without a readable code (over about 45 lines, or a lost receipt) can be returned only where it was made, and returns made elsewhere are not counted until the server rejects the excess.
- **No task yet:** the receipt QR is not signed. A manager PIN guards sales a terminal has no record of; a forged unknown sale would stay parked on the server.
- **No task yet:** a void on one terminal and a QR return of the same sale on the other are both accepted locally; the server rejects whichever arrives second, after the money has moved. It shows under Sync issues.
- **No task yet:** a sale the server rejected can still be voided or returned locally; the server then rejects the void, or parks the return for good.
- **No task yet:** returns offer no store credit, the $100.00 approval threshold is a constant in `core`, and a return does not record which manager approved it.
- **No task yet:** a scan while a field other than the lookup box has the focus also leaves its characters in that field, such as the return reason.
- **Handoff, Phase 5 built (P5-1 to P5-4):** `sync/` has the lock, push, pull, cycle, scheduler, triggers, `BroadcastChannel` status and the badge with its details sheet (ARCH §4.4–§4.8).
- **Handoff, for returns (P6):** commit the event to the outbox as `commitSale` does; the sync layer watches the outbox and sends it, so checkout and returns never import `sync/`.
- **Handoff, decisions made:** `SEQ_REUSED` events stay `pending`; a halt is saved in `settings.syncHalt` and only "Sync now" retries it; a pull runs only after a complete push; a resent rejected event answers `rejected`.
- **Handoff, working here:** `test/fake-sync-server.ts` mocks the API with MSW (`onUnhandledFrame`, MSW 3); fake only `setInterval` or `setTimeout` when a database is involved; Web Locks, channel and browser events are injected.
- **Handoff, verified:** besides the tests, headless Chrome ran offline sales, two tabs, two terminals selling the last shirt, a revoked token and "Sync now" against a local API. Offline *reload* needs P7-1.
- **No task yet:** on a browser that refuses persistent storage the badge turns red for a moment after every online sale (ARCH §4.8). Installing the app (P7-1) should grant it; not yet checked on a device.
- **No task yet:** after the next pull, a rejected sale's stock movement counts as synced, so the local figure returns to the server's although the garment has left (ARCH §4.6).
- **Handoff, Phase 4 built (P4-1 to P4-6):** login, scan and search, cart, discounts and approval (`staff/`, `checkout/`), cash and card, receipt with QR (`print/`), F2–F4 and Esc, parked sales.
- **Handoff, for returns and print (P6, P7):** `receiptQrSchema` in core reads the QR; `loadReceipt` and `/receipt/:id` can serve history and reprint.
- **Handoff, decisions made:** manager PIN rules, 50 ms scanner gap, `MISC` placeholder, change capped at $1,000, parked sales kept in `settings` (ARCH §6.3, §7.2–§7.4, §9).
- **Handoff, working here:** screen tests start with `// @vitest-environment jsdom` and use `test/render.tsx` and `test/key-clock.ts`; rules live in plain modules beside the components.
- **No task yet:** a sale does not record which manager approved a discount, quantity or misc item.
- **No task yet:** the sale on the till and the cashier login are in memory, so a manual reload or a closed tab loses them (parked sales survive). An app update waits until no sale is open.
- **No task yet:** returns are listed on the till only under their sale, so a return of a sale known only from its code is listed only while that code is looked up.
- **No task yet:** while a dialog is open a scan cannot confirm it, but its characters still land in the focused field.
- **No task yet:** any cashier can resume or discard any parked sale, approvals included, and parked sales never expire.
- **Check on hardware:** the till has run only in headless desktop Chrome. Not tried: an iPad, Android tablet or Chromebook, a real scanner, PIN hashing speed on a tablet, or the cold-start target on a laptop (docs/PERFORMANCE.md).
- **Handoff, Phase 3 built (P3-1 to P3-6):** `apps/pos` has the Dexie database (`db/`), enrolment, API client and pull (`sync/`), catalogue index and `useAvailable` (`catalog/`), `commitSale` (`checkout/`) and PIN checks (`staff/`).
- **Handoff, for the UI (P4):** call `commitSale(cart, tender)` with price, SKU and name snapshots from the `CatalogIndex` entry; word each `CheckoutError` code for the cashier; log in with `listLoginStaff` then `verifyStaffPin` (`minRole: 'manager'` for approvals).
- **Handoff, decisions made:** re-enrolling is refused; `https` API only (`http` on localhost); pull already marks events up to `lastAppliedSeq` synced; 5 wrong PINs lock one person for 5 minutes (ARCH §6.3, §11).
- **Handoff, working here:** POS tests run on `fake-indexeddb` with no DOM (`src/test/` has the fixtures); ESLint allows `fetch` only in `sync/api-client.ts`; rebuild `@pos/core` after changing it.
- **No task yet:** synced stock movements and sent outbox events are never pruned, so each variant's movement history grows.
- **No task yet:** the PIN lock follows the device clock, nobody can unlock it early, and clearing site data removes it.
- **Handoff, Phase 2 built (P2-1 to P2-9):** schema, demo seed, enrolment and device auth, ordered idempotent push with the three appliers, snapshot pull and receipt lookup, all covered by Testcontainers tests. The API the terminal needs for Phases 3–6 is complete; admin endpoints are Phase 8.
- **Handoff, client rules for push:** mark `applied`, `duplicate` and `parked` as synced and show `rejected` as needing attention; on `409` resend from `expectedSeq`; `SEQ_REUSED` means enrol again; a batch is at most 50 events in ascending `seq` (ARCH §4.4).
- **Handoff, client rules for pull:** send back `nextCursor`, upsert (rows repeat for 60 s), treat `isActive: false` as retired, and mark events up to `lastAppliedSeq` synced in the same transaction as the new stock levels (ARCH §4.6).
- **Handoff, decisions made:** stored UUIDs are lower-cased by the contracts; a paid sale is only flagged; the rejection codes are in ARCH §4.4; locks go terminal row, sale id, sale row, then stock in order, and a deadlocked event is retried three times.
- **Handoff, working here:** start Docker before `pnpm test:int` (about 3 minutes); rebuild `@pos/core` after changing it; new API modules go in `app.module.ts`; `apps/api/test/helpers` builds shops, events and pushes.
- **Handoff, Phase 1 built:** `@pos/core` has money, GST, discounts, `calculateCart`, refunds, receipt/return numbers and Zod event/push/pull contracts, all imported from the package root.
- **Handoff, pricing decisions:** whole-percent discounts; manager PIN when one line's combined discount is above 20%; only cash rounds to 5c; refunds are exact shares of the line total, with cash rounding kept in `roundingCents` (ARCH §6.4).
- **Handoff, contract decisions:** return lines use `saleLineNo` (the QR carries line totals, ARCH §7.4); pull includes `store` (§4.6); schemas check shape and limits, never arithmetic.
- **No task yet:** a terminal is not told when a return it saw as `parked` is later rejected (for example `OVER_RETURN`). It shows only under Sync issues in the back office.
- **No task yet:** `ShortcutsAndParking.test.tsx` ("ignores them on an empty cart") sometimes fails in a full run (seen again in Phases 7 and 9) and passes on rerun; it may fire the key before the listener is attached.
- **No task yet:** rejected events, and parked returns whose sale never arrives or was rejected, are listed under Sync issues but can't be replayed or dismissed, so the list only grows.
- **No task yet:** the server does not recompute refund amounts, return totals or refund rounding, and `returns` has no flags column. It does not enforce the same-day void rule either.
- **No task yet:** contracts allow any int4 quantity. An absurd one is accepted and flagged `total_mismatch`; only one that overflows a stock column is rejected. Consider a cap in `core`.
- **No task yet:** pull sends `categoryId` but no category names, so the terminal can't show or filter by category.
- **No task yet:** a device that is already enrolled can't enrol again, so a terminal halted by a revoked token, `SEQ_REUSED` or `SEQ_GAP` stays red until the server side is fixed. Re-enrolling must keep unsynced events and set each counter to the higher of local and server.
- **No task yet:** once a push or pull acknowledges a `parked` return, its restock leaves the local figure until the server has the sale and applies it.
- **No task yet:** with the real API under test, `pg` warns that `client.query()` was called while a query was running; the trace goes through Prisma's `adapter-pg`. Check before moving to `pg` 9.
- **No task yet:** `pnpm audit` in CI and Dependabot (ARCH §11).
- **No task yet:** `stores` has no column for the ABN or returns policy printed on receipts (ARCH §7.5), so both are fixed text in `print/receipt-text.ts`, nor for the manager discount threshold (`core` defaults it to 20%).
- **P4-2:** a "misc item" has no variant, but `sale_lines.variant_id` and the `SALE_COMPLETED` contract require one.
- **No task yet:** two terminals that each partially return the same line without knowing of the other can differ from the line total by 1c.
