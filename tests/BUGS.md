# ASETA Bug Audit & Test Report

> **Status:** all proven bugs and required feature gaps listed below are **fixed**
> (Batches 1–4), plus the bank-grade e-wallet extension (Section 6). The
> `BUG` / `FEATURE` regression tests are kept and now pass; they remain named
> after the original findings so the audit trail stays clear.
>
> **Scope at audit time:** active codebase only (`app/page.tsx`,
> `app/dashboard/page.tsx`, `components/aseta/*`,
> `components/QrisRoundUpSimulator.tsx`, `lib/aseta.ts`, `utils/*`,
> `types/index.ts`). No application code was modified during the audit itself.
>
> **Canonical rules:** see `tests/RULES.md` (decisions C0.1–C0.8 and R1–R15).
>
> **Final verification (latest — bank-grade extension)**
> - `npm test` → Vitest (jsdom, TZ `Asia/Jakarta`): **163 tests — 161 pass,
>   0 fail, 2 todo** (7 test files, 7 passing). The 2 `it.todo` entries are the
>   known streak gaps (G1).
> - `npm run test:e2e` → Playwright (Chromium, TZ `Asia/Jakarta`): **15 tests —
>   14 pass, 1 skipped (`test.fixme`)**. The skipped test is the known streak gap
>   (G1). New files: `tests/e2e/features.spec.ts` (5 tests) and
>   `tests/e2e/mobile-audit.spec.ts` (1 mobile overflow/screenshot audit).
> - `npm run check` → typecheck + lint + build green (0 errors, 0 warnings).
> - `utils/aseta.ts` coverage (v8): **100% statements (118/118), 100% branches
>   (93/93), 100% functions (19/19), 100% lines (109/109)**.

---

## 1. Proven Bugs — all fixed

| Bug | Regression test | Fix / resolution | Status |
|---|---|---|---|
| **P1 — XP rate landing ≠ dashboard.** Landing simulator used `roundUp / 10` XP while the dashboard uses 1 Rp = 1 XP. | `tests/e2e/aseta.spec.ts` → `BUG (P1, A1): landing simulator uses the canonical 1 rupiah = 1 XP rate` | Batch 4: `XP_PER_RUPIAH = 1`, `xpGain = Math.round(roundUp * XP_PER_RUPIAH)`, copy "1 rupiah = 1 XP untuk Aseta" in `components/QrisRoundUpSimulator.tsx`. | ✅ Fixed |
| **P1 — Landing hero badge contradicted mascot stage names.** Hard-coded "Lv 3 · Aseta Muda" vs `MASCOT_NAMES` (Lv 3 = Telur Aseta). | `tests/e2e/aseta.spec.ts` → `BUG (P2, B1/B3): landing hero badge uses MASCOT_NAMES as the single source of truth` | Batch 4: `app/page.tsx` derives the badge from `mascotInfoForLevel(3)`; copy is `Lv 3 · Telur Aseta`. | ✅ Fixed |
| **P1 — Cash-out ("Cairkan Dana") drove balance negative on rapid double-click.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A3): rapid double-click on Konfirmasi Pencairan over-liquidates and drives balance negative` | Batch 2: synchronous `useRef` in-flight lock + latest-state validation (`stateRef`, `applyState`, `tryLock`) in `app/dashboard/page.tsx`; single confirmation liquidates at most available once, balance never negative. | ✅ Fixed |
| **P1 — QRIS "Bayar" double-click exceeded daily cap and duplicated transaction.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A4): rapid double-click on Bayar exceeds dailyCap and duplicates the transaction` | Batches 1–2: atomic lock/validation, unique transaction ids, side effects fire once; A4 fixture adapted to the approved cap rule and now asserts rejection of the second click. | ✅ Fixed |
| **P1 — "Setor Manual" double-click exceeded cap and created duplicate ids.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A5): rapid double-click on Setor Manual exceeds dailyCap and creates duplicate ids` | Batch 1–3: free-nominal modal + atomic lock; deposit commits once, unique id via `crypto.randomUUID()` fallback. | ✅ Fixed |
| **P1 — Duplicate mission claim fired success effects twice.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A13): double-clicking a mission claim fires success effects twice` | Batch 2: claim side effects (confetti, coin sound, toast) run only after validated commit; test asserts mission XP rule (`totalXp +100`, no balance change). | ✅ Fixed |
| **P1 — Corrupt `history` item (`null`) crashed the dashboard.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A9): corrupt history containing null crashes the dashboard` | Batch 1: defensive `normalizeState`/sanitization drops invalid history items and renders safely. | ✅ Fixed |
| **P1 — Searching Riwayat with non-string `merchantName` crashed.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A9): searching history with a non-string merchantName crashes Riwayat` | Batch 1: merchant names validated/coerced during normalization; `history-view.tsx` guards search. | ✅ Fixed |
| **P1 — Goal Target input snapped back when cleared; could not submit validation.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A8): clearing the goal target input snaps back to the old value`; `BUG (P1, A8): submitting an empty goal target should validate and keep the editor open` | Batch 3: `components/aseta/locked-goal.tsx` uses a string draft (`""` stays empty), validation/error only on submit, editor stays open. | ✅ Fixed |
| **P1 — Camera stream leaked when leaving Scan while `getUserMedia` was pending.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A11): a getUserMedia promise resolving after unmount leaks a live camera track` | Batch 3: `components/aseta/scan-view.tsx` cancelled/mounted refs stop tracks resolved after unmount/navigation. | ✅ Fixed |
| **P1 — No Back navigation in sub-screens/modals; Escape did not close modals.** | `tests/flow/dashboard.test.tsx` → `BUG (P1, A10): Scan sub-screen has no accessible Back button`, `BUG (P1, A10/B10): Escape does not close the reset confirmation modal`, `FEATURE (R13): Back returns from Scan to Beranda`; `tests/e2e/aseta.spec.ts` → `BUG (P1, A10): Scan sub-screen exposes a 44px Back button that returns to Beranda` | Batch 3: `top-nav.tsx` Back button (44×44, `aria-label="Kembali"`), internal history + `popstate` sync, draft/modal close on Back/Escape, `use-modal-a11y.ts` focus trap/restore, reset/liquidation modal 44px targets. | ✅ Fixed |
| **P2 — Daily-cap input snapped back when cleared.** | `tests/flow/dashboard.test.tsx` → `BUG (P2, B2): clearing the daily cap input snaps back to the old value` | Batch 3: `components/aseta/qris-roundup.tsx` keeps an empty draft until Simpan; error clears on typing. | ✅ Fixed |
| **P2 — Hero claimed hard-coded `+4,2% p.a.` at Rp0.** | `tests/flow/dashboard.test.tsx` → `BUG (P2, B8): hero balance claims a hard-coded +4,2% p.a even at Rp0` | Batch 4: removed static badge from `components/aseta/hero-balance.tsx` (honest data-only treatment like `portfolio-card.tsx`). | ✅ Fixed |
| **P2 — Default goal was auto-seeded (Contoh/Dummy) instead of an empty state.** | `tests/flow/dashboard.test.tsx` → `BUG (P2, B1): fresh state has no example goal and shows the create empty state`; plus goal lifecycle and `tests/e2e/aseta.spec.ts` goal flow | Revisi goal: fresh state and Reset Data use `goal: null`; corrupt stored goals fall back to `null`; the empty state opens a manual "Buat Target Tabungan" form with empty drafts, submit-only validation, edit/lock/delete, and an always-active Cairkan Dana button. | ✅ Fixed |
| **P2 — Rapid 4th mascot tap bypassed daily limit feedback.** | `tests/flow/dashboard.test.tsx` → `BUG (P2, B7): rapid 4th mascot tap bypasses the daily limit feedback` | Batch 2: tap gate evaluated atomically against latest state; 4th rapid tap plays limit sound/toast while count stays capped at 3. | ✅ Fixed |
| **P3 — `goalProgress(100, Infinity)` returned non-finite values.** | `tests/unit/aseta.test.ts` → `BUG (P3, C2): goalProgress with Infinity target should return finite values` | Batch 1 + unit additions: non-finite inputs sanitized in `goalProgress`; output always finite and non-negative. | ✅ Fixed |
| **P3 — QRIS sub-rupiah amount accepted as Rp0.** | `tests/unit/qris.test.ts` → `BUG (P3, C5): sub-rupiah amount 0.40 should be rejected, not returned as Rp0` | Batch 1: `utils/qris.ts` rejects amounts that round to ≤ 0. | ✅ Fixed |

---

## 2. Required Feature Gaps — all implemented

| Gap | Regression test | Fix / resolution | Status |
|---|---|---|---|
| **P1 — Setor Manual was a fixed Rp5.000 instant deposit; no free-nominal form.** | `tests/flow/dashboard.test.tsx` → `FEATURE (P1, A12): Setor Manual opens a free nominal form instead of instantly depositing Rp5.000`; `FEATURE (R12): Setor Manual sanitises weird drafts and supports Enter submit` | Batch 3: new `components/aseta/deposit-modal.tsx` with string draft, digits-only sanitization, Enter submit, error reset on typing, double-submit lock, atomic state update, 60/40 pockets, `totalXp`, history, growth, streak. | ✅ Fixed |
| **P1 — Single `balance` instead of two pockets and no `totalXp`; cash-out could lower level.** | `tests/flow/dashboard.test.tsx` → `FEATURE (R14): cash-out keeps separate gold and mutual-fund pockets and preserves totalXp`; `FEATURE (R14): cash-out does not reduce the mascot level (totalXp stays cumulative)`; `FEATURE (R14): legacy single-balance state migrates to two pockets and totalXp without losing Rp1` | Batch 1: `SavingsState` has `goldBalance`, `mutualFundBalance`, cumulative `totalXp`; `splitGoldFund` conserves every Rupiah; legacy migration/sanitization in `app/dashboard/page.tsx`; XP/level derived from `totalXp`. | ✅ Fixed |
| **P1 — Cash-out modal offered only Emas/Reksadana/Semua (no Keduanya), never disabled Rp0 options.** | `tests/flow/dashboard.test.tsx` → `FEATURE (R14): cash-out modal offers "Keduanya" and disables Rp0 asset options` | Batch 3: three explicit modes (`Emas Digital`, `Reksadana`, `Keduanya`), Rp0 options disabled, proportional validation and asset detail in history; resets on reopen. | ✅ Fixed |
| **P1 — No e-wallet style Back button or internal history.** | `tests/flow/dashboard.test.tsx` → `FEATURE (R13): Back returns from Scan to Beranda` (+ A10 tests); `tests/e2e/aseta.spec.ts` → `BUG (P1, A10)` | Batch 3: `top-nav.tsx` Back (44×44), internal history stack + safe fallback to Beranda, `popstate` sync, draft clearing; verified at 320–390px. | ✅ Fixed |

---

## 3. Remaining Observations & Known Gaps

These were not part of the approved bug-fix scope and remain documented for the roadmap:

- **Known gap G1 (streak):** streak is not recomputed on mount before the first
  transaction, and no broken-streak notification toast exists
  (`tests/flow/dashboard.test.tsx` has two `it.todo` entries;
  `tests/e2e/aseta.spec.ts` has one `test.fixme`). Left skipped as designed.
- **Resolved during reviewer follow-up:** mount daily reset and
  `transactionDayKey` now share the local date semantics; stored legacy goals
  keep their `locked` flag (defaulting to `true` only when missing); browser
  Back/Forward syncs via `popstate`;
  liquidation validates raw string drafts (`1e5`/decimals rejected); shared
  `utils/amount.ts` sanitizer handles decimals/scientific/grouping; portfolio
  card uses real pockets; `sr-only` table no longer causes horizontal overflow;
  fresh-day taps/claims reset stale daily savings; invalid claims are silent.
- **Minor audit notes not requiring regression tests yet:** toast timer not
  cleared on unmount; storage quota/write failure only warns; static SVG
  gradient id `asetaPortfolioFill` in `portfolio-card.tsx`; dead/unrendered
  `components/aseta/mascot-stage.tsx`; "Pembulatan QRIS" vs "QRIS Round-Up"
  copy difference; numeric-string coercion inconsistency across helpers.
- **Quest reward rule:** claims add only `totalXp` (100/200/50), never cash or
  pockets; quest claims bypass daily cap and do not change `todaySavings`
  (C0.3/R3.6/R4.13).

---

## 4. Coverage — `utils/aseta.ts`

From `npx vitest run --coverage` (v8; `coverage/coverage-summary.json`):

| File | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| `utils/aseta.ts` | **100%** (65/65) | **100%** (36/36) | **100%** (13/13) | **100%** (61/61) |

---

## 5. Passing-Proof Tests Worth Noting

These pass and pin correct behaviour so fixes do not regress it:

- Round-up basics, rounding properties (`fast-check`: multiple of 5.000, range
  `[0,5000)`, gold + fund == total, non-negative, `formatRupiah` safe), level
  thresholds and `MASCOT_NAMES`, goal helpers, `splitGoldFund` conservation,
  QRIS parsing.
- Daily reset at `00:30 WIB` resets `todaySavings` + quests while preserving
  balance/history (jsdom fake timers and Playwright clock with
  `timezoneId: 'Asia/Jakarta'`).
- Reload preserves balance/history with zero console errors (Playwright).
- Sequential mascot taps cap at 3 with limit sound; unfinished/claimed mission
  hides the claim button; level-up crossing 4.900 → 6.700 plays level-up and
  shows Lv 2/10; dailyCap 0 disables QRIS payment button; streak increments on
  consecutive-day savings; corrupt JSON falls back to initial state.

---

## 6. Bank-Grade E-Wallet Extension (2026-12-29)

Delivered: receipt detail sheet, multi-step liquidation review with payout
destination + optional simulated 6-digit PIN, centralized Settings menu, saved
payout destinations, JSON/CSV backup export + atomic JSON import, QRIS Undo,
hidden bottom tab bar on focused screens, shared swipeable bottom sheet, and
mobile overflow/screenshot audit.

### Bugs found and fixed during this extension

| Bug | Regression test | Fix |
|---|---|---|
| **PIN unlock sheet closed immediately.** Locked Goal `confirmWarning` set `warning='pin'` and then unconditionally reset `warning=null`, bypassing the PIN step. | `tests/flow/features.test.tsx` → `requires the PIN before unlocking a locked goal when PIN is enabled` | Early return after `setWarning('pin')` in `components/aseta/locked-goal.tsx`; wrong PIN blocks unlock, correct PIN unlocks. |
| **QRIS Undo could chain-undo older rows.** After undoing the latest QRIS round-up, an older row that pockets still covered became undoable if the page stayed open. | `tests/flow/features.test.tsx` → `auto-disables undo after one successful undo even when an older QRIS row is still sufficient` | One-shot `undoConsumed` state in `app/dashboard/page.tsx`; reset by new QRIS/manual deposit/liquidation/import/reset. Undo also refuses rows whose pocket deltas are not covered. |
| **Undo duplicated growth snapshot.** Restored balance was appended even when the last snapshot belonged to the undone transaction. | `tests/flow/features.test.tsx` → undo tests (`growth` equals `[0]`) | Drop the last growth snapshot when it equals the current balance instead of appending a duplicate. |
| **Undo on a previous WIB day could subtract from today's cap.** | `tests/flow/features.test.tsx` → `does not reduce today savings when undo targets a previous WIB day and disables invalid undo` | Only subtract `todaySavings` when the transaction's WIB day equals today; floor at 0; quest `qrisDone` recomputed from remaining same-day QRIS rows. |
| **Stale liquidation after PIN verification showed a wrong-PIN error.** Balance changes between review and PIN execution were treated as an invalid PIN. | `tests/flow/features.test.tsx` → PIN liquidation test + `tests/flow/dashboard.test.tsx` validation coverage | `executeLiquidation` re-validates latest pockets/balances under `useRef` lock; PIN accepted when hash matches, execution error returns to review and is shown as an alert. |
| **Overlapping sheets could steal focus during exit animation.** Old sheet cleanup restored focus even while a newer sheet was open. | Focus assertions in `tests/flow/features.test.tsx` (receipt + nested Escape flows) | `use-modal-a11y.ts` uses ref-counted scroll locks and only restores previous focus when the last open sheet closes, guarded by `document.contains`; layout-effect timing keeps restore synchronous on the client. |
| **Settings daily-cap draft went stale after JSON import.** Importing changed `state.dailyCap` but the editor kept the old draft and could overwrite the imported cap on save. | `tests/flow/features.test.tsx` → `exports backup files and imports JSON atomically with inline errors` (asserts `35.000` after import) | `SettingsView` derives the cap value from state when no draft override is active and clears the override on successful import. |
| **Misleading manual-destination copy.** Liquidation detail said `Tersimpan sebagai …` before the destination was actually saved. | Manual review | Copy changed to `Nomor tujuan: •••• 1234`. |
| **Duplicate PIN hint text.** Settings PIN sheet rendered the hint in both the sheet header and `PinPad`. | `tests/flow/features.test.tsx` PIN test (`findAllByText`) | Passed hint only once (sheet header). |
| **Blob URL revoked too early for async downloads.** Immediate `URL.revokeObjectURL` after `anchor.click()` risks cancelled downloads in some browsers. | `tests/flow/features.test.tsx` export test (fake URL stubs) | Revocation delayed 1000 ms in `utils/backup.ts`. |

### Feature coverage summary

- **Unit (23 tests, `tests/unit/state.test.ts`):** migration/legacy pockets +
  `totalXp`, sanitization (destinations, PIN config, history, quests), atomic
  import rejection (>2 MB, invalid JSON, non-plain, dangerous keys, negative /
  non-finite values, `balance !== gold + fund`), CSV BOM/quote/formula guarding,
  deterministic reference IDs, WIB vs UTC legacy dates, account masking,
  clamped liquidation split, SHA-256/FNV PIN hashing + verification, clipboard
  and storage failure paths.
- **Flow (17 tests, `tests/flow/features.test.tsx`):** receipt rows/fallbacks/
  copy failure, liquidation destination validation + review split/clamped note/
  XP warning + success receipt + stored metadata + PIN wrong/correct, goal
  unlock PIN, nested Escape order, tab bar hidden on Scan/Pengaturan, settings
  cap/destinations/PIN create-disable/export-import/reset, QRIS undo (same day,
  previous day, one-shot auto-disable), swipe-down threshold on handle only.
- **E2E (6 new tests):** 5 mobile feature flows (settings, Scan undo, receipt
  sheet + Escape + scroll lock, liquidation review/success/receipt, PIN gate)
  and 1 mobile audit at 390×844 / 320×720 checking zero horizontal overflow for
  Scan, Pengaturan, receipt, liquidation step 1 & 2, PIN sheet; captures the
  seven screenshots in `tmp/ui-audit/`; zero console/page errors.
- **Audit note:** the `@reviewer` and `@ui-check` background sub-agents could not
  run because the provider usage limit was reached; the diff and new mobile
  layouts were reviewed inline by the implementing agent, including reading
  code and the 390×844 screenshots, and fixes above were applied.
