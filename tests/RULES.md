# ASETA Business Rules (Canonical Baseline)

> Normative baseline for the bug-finding test suite. Derived from the code,
> `docs/architecture.md`, `PROJECT_STATE.md`, user-facing copy, and the product
> owner's canonical decisions (Section 0). Rules marked **[DECIDED]** were
> confirmed by the owner; **[CONFLICT]** / **[GAP]** items are audit findings
> that the current code violates.
>
> Paths are relative to the repository root.

---

## 0. Canonical Decisions (Locked)

| # | Decision |
|---|---|
| C0.1 | **XP rate: `1 Rupiah = 1 XP`.** The dashboard behaviour is canonical; the landing simulator (`XP_PER_RUPIAH = 10`) must be aligned to it. |
| C0.2 | **Cash-out must not reduce XP/level.** `totalXp` is a cumulative lifetime counter that never decreases when liquidating. `SavingsState` needs separate `totalXp`; legacy persisted state without `totalXp` migrates with `totalXp = balance`. |
| C0.3 | **60/40 base is real savings** (QRIS round-up + manual deposit). Quest XP rewards must not add Rupiah to the invested `balance`; if they still do, treat it as a **[CONFLICT]**. |
| C0.4 | **`MASCOT_NAMES` in `utils/aseta.ts` is the single source of truth** for stage names shown on the landing page. |
| C0.5 | **`+4,2% p.a.` in `hero-balance.tsx`** must follow the same data-honesty rules as `portfolio-card.tsx` (no fabricated percentage). |
| C0.6 | **`todaySavings` cap covers QRIS round-ups + manual deposits.** Quest claims bypass the daily cap. |
| C0.7 | **Streak on mount / broken-streak notification** are known roadmap gaps → documented with `it.todo`, not reported as regression bugs (current stale-streak behaviour is asserted as-is and marked known gap). |
| C0.8 | **Goal target input** (`locked-goal.tsx`) must allow clearing to `""` without snapping back to the old number/0; numeric validation happens only on submit. |

---

## 1. Round-Up (`utils/aseta.ts:3-9`, `app/dashboard/page.tsx:278-334`)

| # | Rule |
|---|---|
| R1.1 | A QRIS payment is rounded **up** to the next multiple of **Rp5,000**: `roundUp = ceil(amount / 5000) * 5000 - amount`. |
| R1.2 | Exact multiples of Rp5,000 save **0** and are rejected with an error toast. |
| R1.3 | Non-positive / non-finite amounts (`0`, negatives, `NaN`, `±Infinity`) save **0**. |
| R1.4 | Fractional inputs are floored first: `18200.9` behaves like `18200` (round-up 1,800). |
| R1.5 | **Invariant:** for finite non-negative integer `amount`, `amount + roundUp` is a multiple of 5,000 and `0 <= roundUp < 5000`. |
| R1.6 | `roundedAmount = originalAmount + savingsAmount`; transaction stores `id`, `merchantName`, `originalAmount`, `roundedAmount`, `savingsAmount`, `timestamp`, `date`. |
| R1.7 | A round-up is rejected when `todaySavings + roundUp > dailyCap` or `roundUp > walletBalance`; on success `balance += roundUp`, `todaySavings += roundUp`, `walletBalance -= roundUp`, `growth` appends the new real-savings total (max 7), `history` prepends the transaction (max 50), `quests.qrisDone = true`, and `totalXp += roundUp`. |
| R1.8 | Rapid double-click/rapid taps on the same "Bayar" action must produce **at most one** transaction; guards must be evaluated atomically against the latest state (inside the functional updater or synchronously locked), never against a stale render closure. |
| R1.9 | Each committed transaction gets a unique `id` (never `Date.now().toString()` alone). |

## 2. Daily Cap (`utils/aseta.ts:16,44-47`, `app/dashboard/page.tsx:284-287,448-452`)

| # | Rule |
|---|---|
| R2.1 | `dailyCap` defaults to **Rp20,000**; `clampDailyCap` floors and clamps to `[0, 10_000_000]`; non-finite → `0`. |
| R2.2 | A transaction that would push `todaySavings` above `dailyCap` is rejected without mutating state. `remainingCap = max(0, dailyCap - todaySavings)`. |
| R2.3 | **`dailyCap = 0` blocks every round-up and every manual deposit**; the user can still raise the cap via the "Sisa limit hari ini" panel. |
| R2.4 | **[DECIDED]** `todaySavings` is shared by QRIS round-ups and manual deposits; `dailyCap` caps both combined. |
| R2.5 | **[DECIDED]** Quest XP/reward claims bypass `dailyCap` and do not change `todaySavings`. |
| R2.6 | The daily cap input must allow an empty draft `""` while typing (no snap-back), digits only, and validate/clamp only on submit. |

## 3. 60/40 Portfolio Allocation (`components/aseta/portfolio-card.tsx:33-34`, `components/QrisRoundUpSimulator.tsx:80-81`)

| # | Rule |
|---|---|
| R3.1 | **[DECIDED]** Total invested savings = QRIS round-ups + manual deposits only. Gold = `Math.round(total * 0.6)` (60%), mutual funds = `total - gold` (40%). |
| R3.2 | **Invariant:** `goldBalance + mutualFundBalance === totalSavings` exactly at all times (no Rp1 drift). |
| R3.3 | Landing simulator may illustrate the split on the round-up amount as long as `goldShare + reksaShare === roundUp` and the XP rate is 1:1. |
| R3.4 | The portfolio growth badge is shown only with ≥ 2 real `growth` snapshots and equals `max(0, total - firstSnapshot)` in rupiah; no fabricated percentage. |
| R3.5 | `growth` keeps at most the last **7** snapshots; `history` keeps the newest **50** items. |
| R3.6 | **[CONFLICT]** Quest claim rewards currently add XP directly to `balance` (`page.tsx:399`), so the 60/40 portfolio and goal progress include XP money. Canonical: XP rewards must not inflate the real savings balance. |
| R3.7 | **[CONFLICT]** `components/aseta/hero-balance.tsx:34-37` hard-codes `+4,2% p.a`; canonical C0.5 requires removing it or deriving it from real data like `portfolio-card.tsx`. |

## 4. XP, Levels & Mascot (`utils/aseta.ts:49-190,233-243`, `app/dashboard/page.tsx:215-235,382-413`)

| # | Rule |
|---|---|
| R4.1 | `MAX_LEVEL = 10`; `LEVEL_TARGETS = [5000, 10000, 20000, 40000, 80000, 160000, 320000, 640000, 1280000, 2560000]`; cumulative thresholds `[5000,15000,35000,75000,155000,315000,635000,1275000,2555000,5115000]`. |
| R4.2 | `getMascotLevel(xp)` floors, clamps `>= 0`, starts at Lv 1, increments while `xp >= LEVEL_CUMULATIVE[level-1]`, caps at Lv 10. Stage names: Lv 1–3 Telur Aseta, Lv 4–6 Aseta Muda, Lv 7–9 Aseta Dewasa, Lv 10 Aseta Legenda; gif `/mascot{level}.gif`. |
| R4.3 | `getXpProgress(xp)`: Lv < 10 → `current = xp - LEVEL_CUMULATIVE[level-2]` (Lv 1 → 0), `next = LEVEL_TARGETS[level-1]`, `percent = clamp(0, 100, current/next*100)`. At Lv 10 → `{ current: 2560000, next: 2560000, percent: 100 }`. |
| R4.4 | `mascotInfoForLevel(level)` and `cumulativeXpForLevel(level)` clamp out-of-range inputs to `1..10`. |
| R4.5 | **[DECIDED]** Dashboard XP is **1 Rupiah = 1 XP**. Every saved rupiah (QRIS round-up, manual deposit, quest XP reward) adds to cumulative `totalXp`; quest rewards are 100 (`qris`), 200 (`deposit`), 50 (`greet`) XP. |
| R4.6 | **[DECIDED]** Mascot display level and XP progress are derived from `totalXp`, not from `balance`. `totalXp` never decreases, so cash-out never lowers level. Legacy state without `totalXp` normalizes to `totalXp = balance`. |
| R4.7 | A level-up (next level > previous level) fires `playLevelUpSound()` and confetti. |
| R4.8 | Mascot tap increments `quests.greetCount` capped at `GREET_TAP_TARGET = 3` per day; the 4th+ tap in the same day plays `playLimitSound()` and shows a friendly limit toast. **[CONFLICT]** Rapid 4th tap before re-render currently still passes the stale closure gate (`page.tsx:217-219`) and plays the tap sound. |
| R4.9 | **[CONFLICT]** Landing simulator `components/QrisRoundUpSimulator.tsx:40,77,199` uses `XP_PER_RUPIAH = 10` (`xpGain = Math.round(roundUp / 10)`, copy "10 rupiah = 1 XP"). Canonical: `xpGain = roundUp` (1:1), update copy to "1 rupiah = 1 XP". |
| R4.10 | **[CONFLICT]** Landing hero `app/page.tsx:123-125` labels `/mascot3.gif` as "Lv 3 · Aseta Muda"; `MASCOT_NAMES` (`utils/aseta.ts:106-117`) says Lv 3 = "Telur Aseta" (Aseta Muda starts Lv 4). Use `mascotInfoForLevel(3)` / `MASCOT_NAMES` as single source. |
| R4.11 | **[CONFLICT]** Cash-out currently reduces `balance` (`page.tsx:431-435`), which is also XP, so level can regress. Canonical: `totalXp` is untouched by liquidation. |
| R4.12 | **[CONFLICT]** `claimQuest` (`page.tsx:382-413`) checks done/claimed inside the functional updater, but plays coin sound/confetti and shows the success toast unconditionally (lines 410-412). Invalid or already-claimed claims must be silent no-ops. |
| R4.13 | Quest claim rewards are XP only and must not be added to real invested savings (`balance` / `goldBalance` / `mutualFundBalance`) or goal savings. |

## 5. Daily Quests & Missions (`lib/aseta.ts:38-85`, `app/dashboard/page.tsx:382-413`)

| # | Rule |
|---|---|
| R5.1 | Quests: `qris` (`quests.qrisDone`, +100 XP), `deposit` (`todaySavings >= 5000`, +200 XP), `greet` (`greetCount >= 3`, +50 XP). |
| R5.2 | `missionsFromState()` derives `depositDone` from `todaySavings` and `greetDone` from `greetCount`. |
| R5.3 | Claim allowed only when `done && !claimed`; sets the matching `*Claimed` flag and grants XP exactly once. |
| R5.4 | Completed-unclaimed shows "Klaim"; claimed shows "Diklaim" (`mission-list.tsx:36-46`). |
| R5.5 | New local day resets all quest flags/counters (`applyDailyReset`). |

## 6. Streak (`app/dashboard/page.tsx:95-107,292-315,355-376`)

| # | Rule |
|---|---|
| R6.1 | `todayKey()` uses local `YYYY-MM-DD`; `daysBetween(a,b)` parses local midnight (`T00:00:00`) and rounds ms/86,400,000. |
| R6.2 | On a savings mutation: same day → unchanged; previous local day → `streak + 1`; otherwise → `1`. |
| R6.3 | **[KNOWN GAP — it.todo]** After a missed day, `streak` is not recomputed on mount (`applyDailyReset` preserves it) and no broken-streak toast exists. Documented current behaviour; not a regression bug. |

## 7. Daily Reset & Date Handling (`app/dashboard/page.tsx:88-99,122-128,250-275`)

| # | Rule |
|---|---|
| R7.1 | A new **local** day starts at `00:00` device time (tests use `Asia/Jakarta`, UTC+7). At `00:30 WIB` next day, `todayKey()`, `daysBetween()`, `transactionDayKey()`, `dayHeading()` must treat it as the new day — never UTC `toISOString().slice(0,10)` (which would lag until 07:00 WIB). |
| R7.2 | On mount, if `localStorage['aseta_last_active_date']` differs from today's local key, `applyDailyReset()` resets **only** `todaySavings = 0` and `quests = { ...INITIAL_STATE.quests, date: today }`; all other state is preserved. |
| R7.3 | The mount effect and mutation handlers must agree on one local date-key generator. **[CONFLICT]** Mount uses `new Date().toLocaleDateString('en-CA')` (`page.tsx:255`) while mutations use `todayKey()` (`page.tsx:88-93`). |
| R7.4 | `transactionClock()` / `transactionDayKey()` parse `timestamp` into local time; fallback to stored `date` for unparseable timestamps. **[CONFLICT]** `buildTransaction` stores UTC `toISOString()` + local `id-ID` date; `transactionDayKey` fallback returns raw local `id-ID` string, not `YYYY-MM-DD`. |
| R7.5 | Daily views use local time; the timestamp stored in `Transaction` may be UTC ISO as long as display/grouping converts to local. |

## 8. Cairkan Dana / Liquidation (`app/dashboard/page.tsx:415-446,568-650`)

| # | Rule |
|---|---|
| R8.1 | **Dual pockets [DECIDED]:** real savings are split into `goldBalance` (60%) and `mutualFundBalance` (40%); `goldBalance + mutualFundBalance === totalSavings` (no Rp1 lost, including odd nominal totals such as Rp1,001 → 601 + 400). |
| R8.2 | Three explicit modes: **Emas Digital only** (max `goldBalance`), **Reksadana only** (max `mutualFundBalance`), or **Keduanya** (split proportionally/clearly, validated against both pockets). Options whose balance is Rp0 are disabled. |
| R8.3 | Liquidating Gold must not reduce Reksadana and vice versa; liquidating both reduces each pocket by its validated share and conserves Rupiah (`pocketAfter = pocketBefore - share`, sum of shares = amount). |
| R8.4 | Valid amount is a positive integer `> 0` and `<= available`; scientific notation, decimals, negatives, empty and non-numeric input are rejected with an error toast and no state change. |
| R8.5 | On success: selected pocket(s) decrease, `balance`/`totalSavings` decreases by amount, `walletBalance += amount`, `growth` appends the updated real-savings total (max 7), **`totalXp` and level are unchanged**, history records the liquidation with asset detail (gold/fund/both), simulation labeling is visible, and the modal closes/clears its input. |
| R8.6 | Double-submit/rapid double-click must never liquidate more than available, overdraw a pocket, or credit the wallet twice. **[CONFLICT]** current handler validates against a stale closure and subtracts twice (`page.tsx:415-436`). |
| R8.7 | Legacy single-`balance` localStorage migrates into the two pockets without losing Rp1 (`gold = Math.round(balance*0.6)`, `fund = balance - gold`, `totalXp = balance`). |
| R8.8 | Reopening the liquidation modal resets the selected mode/amount to safe defaults (current code keeps the previous target, `page.tsx:443-446`). |

## 9. Persistence, Hydration & Corrupt Data (`app/dashboard/page.tsx:66-75,130-190,237-247`)

| # | Rule |
|---|---|
| R9.1 | Storage keys remain `aseta-savings-state` (JSON `SavingsState`) and `aseta_last_active_date` (local `YYYY-MM-DD`); `aseta_tour_completed` is legacy/unused. |
| R9.2 | Server/first client render uses `INITIAL_STATE` via `isMounted` (`useSyncExternalStore`) → no hydration mismatch. |
| R9.3 | Corrupt JSON / blocked `localStorage` falls back to `INITIAL_STATE` without crashing; writes failing (quota/private mode) do not crash the app. |
| R9.4 | `isValidSavingsState` + `normalizeState` validate every field type: numbers finite & non-negative (unless stated), `dailyCap` via `clampDailyCap`, `quests` per-field types, `goal` via `normalizeGoal` (valid legacy goal kept, corrupt → `null`), `growth` sanitized non-negative last 7, `streak >= 0`, `lastActiveDate` string, plus new `totalXp`, `goldBalance`, `mutualFundBalance` with legacy migration (`totalXp = balance`, split from `balance`). |
| R9.5 | Invalid `history` items (`null`, missing/non-string `merchantName`, non-finite `savingsAmount`, bad timestamps) must be dropped or sanitized so views never crash (`history-view.tsx:35` `merchantName.toLowerCase()`) nor show `NaN` totals (`history-view.tsx:32`). |
| R9.6 | Transaction ids must be unique (current `Date.now().toString()` at `page.tsx:82` collides within the same millisecond → duplicate React keys in `recent-activity.tsx:84,93`). |
| R9.7 | Reload preserves persisted state; only daily accumulators reset when the local day changes. |
| R9.8 | `localStorage` quota/blocked writes need user-safe handling; the mount reset effect must not reset a fresh local session on every mount solely because storage is unavailable (known limitation). |

## 10. Goal ("Kantong Tujuan") (`utils/aseta.ts`, `components/aseta/locked-goal.tsx`)

| # | Rule |
|---|---|
| R10.1 | Fresh state and **Reset Data** start with `goal: null`; there is no default/example/dummy goal and no auto-seed (`Contoh`/`Dummy` UI flags are removed). |
| R10.2 | A legacy stored goal stays readable when valid (name non-empty, finite target `> 0`, `locked` coerced to boolean); corrupt/missing data and legacy seeded `isExample: true` goals fall back to `null` without crashing. |
| R10.3 | When `goal === null`, the card shows an empty state with a **"Buat Target Tabungan"** button/form. Name and Target fields start empty (`""`); example text appears only in placeholders. The form stays open on invalid submit. |
| R10.4 | Validation runs only on submit: **Nama Target** must be non-empty after `trim` (max 40 chars) and **Target (Rp)** must be digits-only `> 0`; inline error clears as soon as the user types again. |
| R10.5 | Target draft is a string with `inputMode="numeric"`; clearing it stays `""` (no snap-back). Drafts reset on cancel/exit. Edit, lock/unlock, and delete (back to `goal: null`) remain available. |
| R10.6 | `goalProgress(collected, target)` returns finite `saved = min(collected,target)`, `remaining = max(0,target-collected)`, `percent = clamp(0,100,saved/target*100)`, `reached = collected >= target`; even `Infinity`/`NaN` targets must not leak `Infinity`/`NaN`. With `goal === null` no progress maths renders. |
| R10.7 | Goal progress uses real savings (`balance`/totalSavings), never XP rewards. **Cairkan Dana** stays active when `goal === null`; a goal is only locked when the user explicitly creates and locks it. Unlock/withdraw confirmations keep their one-step warning. |

## 11. Input Sanitisation Invariants (`utils/aseta.ts`)

| # | Rule |
|---|---|
| R11.1 | `calculateRoundUp`, `formatRupiah`, `clampDailyCap`, `clampGoalTarget`, `goalProgress`, `getMascotLevel`, `getXpProgress`, `mascotInfoForLevel`, `cumulativeXpForLevel` never return `NaN` or `±Infinity` or negatives for weird inputs (`0`, negatives, `NaN`, `±Infinity`, decimals, `Number.MAX_VALUE`, `Number.MAX_SAFE_INTEGER`, numeric strings, non-numeric strings, `null`, `undefined`). |
| R11.2 | `gold + reksa === total` for all finite non-negative totals. |
| R11.3 | `formatRupiah`: non-finite → `'0'`; negatives → `'0'`; `< 1e12` full `id-ID` grouping; `>= 1e12` compact notation. |
| R11.4 | `parseQrPayload`: invalid/empty/malformed payloads return `null`; amount `> 1e9` or non-positive/invalid returns invalid; amounts are whole rupiah (`0.4` must not become a valid `0`-rupiah payment — either reject or round consistently; flagged P3). |

## 12. Setor Manual — Free Nominal Input (New Feature, Audited as Missing)

| # | Rule |
|---|---|
| R12.1 | The dashboard provides a **Setor Manual** form with a local `string` draft (digits-only, may be `""`, `inputMode="numeric"`). Quick Actions must open/route to this form instead of instantly depositing a fixed Rp5,000 (`quick-actions.tsx:24`, `page.tsx:345-379`). |
| R12.2 | Input edge cases: deleting to empty stays empty (no snap-back); paste `"Rp 25.000"`, `"25,000"`, spaces, letters, emoji, negative signs, decimals, scientific notation (`1e5`), leading zeros (`0005000`) are sanitized without producing wrong amounts (digits-only, no accidental `1e5` → `15`); `""`/`0`/invalid rejected on submit; amounts above `remainingCap` or `walletBalance` rejected with a visible error; `MAX_SAFE_INTEGER`/very long input must not overflow/NaN or freeze. |
| R12.3 | Submit works via button click and `Enter`; rapid double-click/Enter must commit **at most one** deposit and never exceed `dailyCap` or `walletBalance`. |
| R12.4 | Validation error clears as soon as the user types again. Draft resets only on successful submit. |
| R12.5 | Successful deposit updates atomically: `balance`/real savings `+= amount`, `goldBalance`/`mutualFundBalance` split 60/40 conserving every Rupiah, `totalXp += amount`, `todaySavings += amount`, `walletBalance -= amount`, prepends a `Setor Manual` history row (unique id), appends a `growth` snapshot (max 7), updates streak, and grants deposit-quest progress (`todaySavings >= 5000`, +200 XP claimable). |

## 13. Back Navigation (E-Wallet Style, New Feature)

| # | Rule |
|---|---|
| R13.1 | Every menu/sub-screen other than main Beranda (Scan, Riwayat, Evolusi, and edit/modal/drawer states) shows a Back button `←` with `aria-label="Kembali"` and hit area at least `44×44px`. |
| R13.2 | Back uses an internal navigation history stack with safe fallback to Beranda (never traps the user, never exits the site when opening a sub-menu directly/reloading on it). |
| R13.3 | Back stays in sync with the browser Back button (`popstate` / history entries) and `Escape` closes modals/overlays. |
| R13.4 | Leaving Scan via Back unmounts/stops the camera: every `MediaStreamTrack` is stopped (`MediaStreamTrack.stop()`), including when `getUserMedia` resolves after navigation (current race leaks the stream, `scan-view.tsx:37-48`). |
| R13.5 | Navigating Back out of an edit form/drawer/modal discards unsaved drafts without persisting them. |
| R13.6 | `TopNav` at `320px–390px` shows Back + title + other icons without horizontal overflow, wrapping, or overlapping (current `top-nav.tsx:15-91` has no Back and tight right cluster). |
| R13.7 | Modals have focus management (focus trap or at least initial focus + restore), `Escape` to close, accessible labels, and touch targets `>= 44×44px` on mobile (current close ~28px `page.tsx:593-600`, radios ~36px `603-623`, reset buttons ~40px `547-560`). |

## 14. Dual-Asset Cash-Out (New Feature)

| # | Rule |
|---|---|
| R14.1 | State stores `goldBalance` and `mutualFundBalance` (plus `totalXp`); `goldBalance + mutualFundBalance === real savings` at all times. Gold is the 60% pocket, Reksadana the 40% pocket. |
| R14.2 | The liquidation modal offers three modes — Emas Digital, Reksadana, Keduanya — and disables options with Rp0 balance. Mode `gold` only debits `goldBalance`; mode `reksadana` only debits `mutualFundBalance`; mode `both` splits by a clearly displayed/validated rule (e.g. proportionally to current pockets or explicit split fields) and conserves every Rupiah. |
| R14.3 | History rows for liquidation record which asset(s) were sold and the amount per asset; `ActivityKind` already has `'gold' | 'fund'` but `activitiesFromHistory` (`lib/aseta.ts:154-168`) never emits them. |
| R14.4 | Chart snapshots (`growth`) reflect the post-liquidation real savings total accurately; `totalXp`/level unchanged. Simulation label remains visible. |
| R14.5 | Double-submit blocked atomically; legacy single-`balance` state migrates to two pockets + `totalXp` without losing Rp1. |

---

## 15. Micro-Bug Audit Findings (from active codebase)

Priority: **P1** broken / wrong calculation / data loss / security-adjacent;
**P2** functional bug / feature gap / notable UX; **P3** cosmetic / edge.

### P1 — Broken, wrong calculation, data loss

| ID | Finding | File & lines |
|---|---|---|
| A1 | Landing simulator XP rate `XP_PER_RUPIAH = 10` (`xpGain = round(roundUp/10)`, copy "10 rupiah = 1 XP") contradicts canonical 1 Rp = 1 XP (also landing copy line 23). | `components/QrisRoundUpSimulator.tsx:40,77,199`; `app/page.tsx:23`; `components/aseta/qris-roundup.tsx:185` |
| A2 | `balance` doubles as XP: no `totalXp`; cash-out subtracts from `balance` so level can regress; level/XP uses `state.balance`. | `types/index.ts:32-48`; `app/dashboard/page.tsx:417-435`; `components/aseta/dashboard.tsx:50`; `evolve-view.tsx:48,53`; `mascot-summary.tsx:11-12`; `utils/aseta.ts:183-190,233-243` |
| A3 | Liquidate validates against stale render closure then subtracts in functional updater → rapid double-click can over-liquidate / drive balance negative and credit wallet twice. | `app/dashboard/page.tsx:415-436` (guards 423-430, setState 431-436) |
| A4 | `commitSavings` validates daily cap/wallet against stale `state` closure → rapid double-click exceeds `dailyCap` and can make wallet negative. | `app/dashboard/page.tsx:278-318` (guards 280-291) |
| A5 | `handleManualDeposit` same stale-closure double-click bug; also hard-fixed Rp5,000 with no nominal input. | `app/dashboard/page.tsx:345-379`; `components/aseta/quick-actions.tsx:21-25` |
| A6 | No dual asset pockets (`goldBalance`/`mutualFundBalance`): handler computes gold/reksa limits but always debits single `balance`; no three-mode split, conservation, or asset detail in history; `activitiesFromHistory` never emits `gold`/`fund`. | `types/index.ts:32-48`; `app/dashboard/page.tsx:415-436`; `lib/aseta.ts:131,154-168`; `components/aseta/portfolio-card.tsx:33-34` |
| A7 | Quest claims add Rupiah to `balance` → 60/40 portfolio, goal progress and "total assets" include XP rewards. Canonical C0.3 conflict. | `app/dashboard/page.tsx:399-400`; `components/aseta/home-view.tsx:41-43`; `portfolio-card.tsx:33-34` |
| A8 | Goal target/name input snap-back: empty draft replaced by old goal value; submit on empty silently falls back to old target instead of validation error. | `components/aseta/locked-goal.tsx` |
| A9 | Weak `localStorage` validation: `isValidSavingsState` checks only 4 fields; `normalizeState` passes `history` through unsanitized, shallow-merges `quests` without type checks; corrupt history crashes `merchantName.toLowerCase()` / produces `NaN` total; no `totalXp`/dual-pocket migration. | `app/dashboard/page.tsx:66-75,130-147`; `lib/aseta.ts:154-168`; `components/aseta/history-view.tsx:32-35` |
| A10 | No Back navigation at all: no `←` button, no internal history stack, browser Back leaves site, no `Escape`/focus trap in modals, no draft clearing. | `app/dashboard/page.tsx:192-212,518-650`; `components/aseta/top-nav.tsx:15-91` |
| A11 | Camera stream leak: if user navigates away while `getUserMedia` promise is pending, unmount cleanup sees `streamRef.current === null`; promise then resolves and stores a live stream on unmounted component, never stopped. | `components/aseta/scan-view.tsx:12-48` |
| A12 | Setor Manual free-nominal form is entirely absent (fixed quick-deposit only): no draft, `inputMode`, edge-case sanitization, Enter submit, error reset, cap/wallet feedback. | `components/aseta/quick-actions.tsx:21-25`; `app/dashboard/page.tsx:345-379`; `components/aseta/qris-roundup.tsx` |
| A13 | `claimQuest` runs success side effects (coin sound, confetti, success toast) unconditionally even when quest is not done or already claimed; rapid double-click shows double toast though XP is granted once. | `app/dashboard/page.tsx:382-413` (side effects 410-412) |

### P2 — Functional bugs / feature gaps / UX

| ID | Finding | File & lines |
|---|---|---|
| B1 | Default goal was an auto-seeded example instead of `goal: null`; empty-state UI, manual create form, and delete flow are required. | `types/index.ts`; `app/dashboard/page.tsx`; `components/aseta/locked-goal.tsx` |
| B2 | Daily-cap input snap-back on empty (`capDraft === '' ? String(dailyCap) : capDraft`); clearing does not stay empty until submit. | `components/aseta/qris-roundup.tsx:43,72-99` |
| B3 | Duplicate transaction ids (`Date.now().toString()`) for same-millisecond commits → duplicate React keys in lists. | `app/dashboard/page.tsx:79-86` (id line 82); `components/aseta/recent-activity.tsx:84,93` |
| B4 | Manual QRIS input draft is cleared unconditionally even when payment rejected (cap/wallet), losing user input. | `components/aseta/qris-roundup.tsx:159-174` (clear line 164) |
| B5 | Liquidate modal input `type="number"` + `parseInt` accepts `"1e5"` as `1`, `"12.9"` as `12`; doesn't reset target on reopen (`liquidateTarget` persists); error toast not cleared on typing; no Enter; no asset-detail mode UI (only gold/reksadana/all on single balance). | `app/dashboard/page.tsx:415-416,443-446,629-646` |
| B6 | Two date-key generators: mount daily reset uses `toLocaleDateString('en-CA')` while mutations/handlers use local `todayKey()`; `buildTransaction` uses UTC `toISOString()` + local `id-ID` date; fallback day key returns raw non-ISO `date`. | `app/dashboard/page.tsx:79-86,88-93,250-275` (line 255); `lib/aseta.ts:95-109` |
| B7 | Mascot tap gate reads stale `state.quests` closure: rapid 4th+ tap before re-render plays tap sound instead of limit sound/toast (updater still clamps `greetCount` to 3). | `app/dashboard/page.tsx:215-235` (gate 217-219) |
| B8 | Hero balance shows hard-coded `+4,2% p.a` regardless of real data/zero balance; contradicts honest portfolio-card treatment. | `components/aseta/hero-balance.tsx:34-37` |
| B9 | History/activity supports `gold`/`fund` kinds in type/icon map but `activitiesFromHistory` never emits them; `ActivityRow` has no liquidation subtitle branch. | `lib/aseta.ts:131,154-168`; `components/aseta/recent-activity.tsx:4-9,23-44` |
| B10 | Modal a11y & touch targets: liquidation close button `p-1.5` (~28px), radio rows `py-2.5` (~36px), reset modal buttons `py-2.5` (~40px) all under 44px; no focus trap, no initial focus/restore, no Escape handler. | `app/dashboard/page.tsx:518-565,568-650` (close 593-600, radios 603-623, reset 547-560) |
| B11 | TopNav at 320–390px has no Back button; right cluster (streak + level badges without `whitespace-nowrap` + 44px reset) is tight against fixed `h-16` and can wrap/overflow. | `components/aseta/top-nav.tsx:15-91` (18, 64-87) |
| B12 | Toast timer ref is not cleared on unmount; `localStorage` quota failure only `console.warn`s with no user feedback; blocked storage makes mount daily-reset run every mount (`storedDate === null`). | `app/dashboard/page.tsx:199-206,237-275` |
| B13 | `handleLiquidate` does not append any history row for the cash-out; liquidation not traceable in Riwayat. | `app/dashboard/page.tsx:431-436` |
| B14 | QRIS manual input strips all non-digits so `"1e5"` becomes `15`; no explicit handling/feedback for scientific notation, negative, decimal, emoji paste beyond silent stripping. | `components/aseta/qris-roundup.tsx:150-158` |

### P3 — Cosmetic / edge

| ID | Finding | File & lines |
|---|---|---|
| C1 | Landing hero badge "Lv 3 · Aseta Muda" contradicts `MASCOT_NAMES` (Lv 3 = Telur Aseta). | `app/page.tsx:123-125`; `utils/aseta.ts:106-117` |
| C2 | `goalProgress(100, Infinity)` returns `remaining: Infinity` violating finite-output invariant (also `target` non-finite not sanitized though `clampGoalTarget` is). | `utils/aseta.ts:221-231` |
| C3 | `cumulativeXpForLevel` doc comment says out-of-range values returned as-is, code clamps 1..10. | `utils/aseta.ts:174-181` |
| C4 | Numeric-string coercion inconsistent: `calculateRoundUp`/`formatRupiah`/`clampDailyCap` reject strings via `Number.isFinite` → 0, while `getMascotLevel`/`getGoal` helpers coerce via `Math.floor`/`Math.max`. | `utils/aseta.ts:3-9,27-37,44-47,183-190,207-210,221-231` |
| C5 | `parseQrPayload` accepts sub-rupiah amount `0.4` → rounds to `0` and returns `amount: 0` instead of invalid/rounded-up. | `utils/qris.ts:68-79` (72-78) |
| C6 | Static SVG gradient id `asetaPortfolioFill` can duplicate if two PortfolioCards mount. | `components/aseta/portfolio-card.tsx:56` |
| C7 | Scan fallback copy "Pembulatan QRIS" differs from heading "QRIS Round-Up". | `components/aseta/scan-view.tsx:57`; `components/aseta/qris-roundup.tsx:59` |
| C8 | `mascot-stage.tsx` appears unrendered dead component still using balance-based XP helpers. | `components/aseta/mascot-stage.tsx:18-19` |
| C9 | `getXpProgress` at Lv 10 shows `current = next = 2,560,000` rather than total XP toward Lv 10 threshold (display-only; keep rule R4.3 unless changed). | `utils/aseta.ts:233-243` |
| C10 | `html lang="id"` and metadata fine; `formatRupiah` compact threshold exact; no bug found. | `app/layout.tsx`; `utils/aseta.ts:27-37` |

### Known Gaps (`it.todo`, not regression bugs)

- **G1** Streak is not recomputed/persisted on mount before first transaction; stale streak remains visible after a missed day; no broken-streak notification toast (C0.7). `app/dashboard/page.tsx:250-275`; `PROJECT_STATE.md` roadmap.
- **G2** Mobile/landing accessibility sweep beyond active dashboard (roadmap).
- **G3** Unit tests (this suite is the first).

---

## 16. Bank-Grade E-Wallet Extensions (New Features)

| # | Rule |
|---|---|
| R16.1 | **Receipt detail sheet:** tapping a transaction row in Beranda or Riwayat opens a flat bottom sheet titled `Resi Transaksi` showing factual status `Berhasil`, signed amount (`+Rp` brand for savings, `−Rp` ink for liquidation), No. Referensi, Tanggal & Waktu (WIB), Jenis Transaksi, Sumber / Merchant, Tujuan Pencairan (liquidation only), Rincian Aset, XP Didapat, Biaya Admin `Rp0`, and the disclaimer `Transaksi ini adalah simulasi lokal ASETA.` Legacy records without optional fields render safe fallbacks. Copy actions never claim success when both clipboard paths fail. |
| R16.2 | **Liquidation review flow:** `Cairkan Aset` has Step 1 detail (source radios with zero pockets disabled, digits-only amount draft, live clamped split breakdown, saved or manual bank/e-wallet destination with validation and optional save), Step 2 review (actual split, destination, admin `Rp0`, total received, `Mode Simulasi`, warning `Level dan XP maskot tidak berkurang saat dana dicairkan.`, `Konfirmasi Pencairan`), and optional Step 3 PIN. Execution re-validates latest balances/pockets under a `useRef` lock; `totalXp` is unchanged; destination metadata is stored on the liquidation history entry. |
| R16.3 | **Optional simulated PIN:** `pinConfig` defaults to `{ enabled: false }` so existing flows are unchanged when disabled. When enabled, both liquidation execution and Locked Goal unlock require the 6-digit PIN. PIN hashing uses Web Crypto SHA-256 over `aseta-pin-v1:<pin>` (fallback FNV-1a with `algo` marker); changing/disabling PIN verifies the old PIN first; UI always shows `PIN simulasi lokal — jangan gunakan PIN bank asli`. Wrong PIN shows an inline error, plays a reduced-motion-safe shake and never mutates state. |
| R16.4 | **Settings menu:** the Beranda TopNav exposes a 44×44 `Pengaturan` button; TopNav shows Back + title on subviews; bottom tab bar is hidden on Scan and Pengaturan and shown on Beranda/Riwayat/Evolusi. Settings contains live-synced daily cap (remaining cap clamps at Rp0), PIN configuration, saved payout destinations (masked, deduped, validated), backup export/import (input value reset, inline errors) and Reset Data (2-step confirm, clears history/growth/destinations/PIN/locks/navigation/modals and returns home). Reset Data is no longer on Beranda. |
| R16.5 | **Atomic import & export:** JSON import rejects files >2 MB, invalid JSON, non-plain objects, dangerous keys (`__proto__`, `constructor`, `prototype`), non-finite/negative fields, or `balance !== goldBalance + mutualFundBalance`; failure leaves active state untouched and successful import uses the same `normalizeState` sanitization. CSV export uses UTF-8 BOM, CRLF, doubled quotes and neutralizes formula prefixes `=`, `+`, `-`, `@`, tab and CR with a leading `'` (including signed amount columns). JSON export downloads the normalized state. |
| R16.6 | **Saved payout destinations:** normalized to `[]`, strict string trim/limits, deduped by normalized bank + account, displayed masked (`•••• 7890`) and stored without leaking full numbers into UI labels. |
| R16.7 | **QRIS Undo:** valid only when the newest history entry is a QRIS round-up (not manual deposit/liquidation), pockets cover the exact deltas, and Undo has not already been consumed; action is one-shot and auto-disables after undo or after any new QRIS/deposit/liquidation/import/reset action. It restores pockets, balance, `totalXp`, wallet, `todaySavings` (floored at 0 for WIB day changes), removes the transaction, and keeps growth consistent (removes the matching last snapshot without duplicating the restored balance). A `useRef` lock prevents double undo. |
| R16.8 | **Sheet accessibility & gestures:** all modal sheets are `BottomSheet`-based with handle bar, Escape, focus trap/focus restore (`document.contains` guard), ref-counted body scroll lock (always restored), nested Escape order (receipt closes before leaving Riwayat; PIN → review → detail → close), 44×44 close/back controls, and swipe-down only on the handle bar (`touch-action: none`, threshold >80px). |
| R16.9 | **Migration & safety:** legacy state without `referenceId`, `payoutDestinations`, `pinConfig` or payout metadata migrates safely; reference IDs are deterministic (`AST-YYYYMMDD-...` using WIB local date, dd/mm/yyyy fallback) and never generated during render; every `localStorage.setItem` is guarded (`try/catch`); no new runtime dependency and `package-lock.json` untouched. |
| R16.10 | **New test files:** `tests/unit/state.test.ts` (23 tests), `tests/flow/features.test.tsx` (17 tests), `tests/e2e/features.spec.ts` (5 tests), `tests/e2e/mobile-audit.spec.ts` (1 mobile overflow/screenshot audit). |

---

## 17. Intentional Test Updates (2026-12-29 Bank-Grade Features)

Existing assertions were preserved except where the approved UX intentionally changed the navigation or flow; every change is listed here.

| Area | Existing test(s) | Intentional update |
|---|---|---|
| Reset Data moved to Settings | `tests/flow/dashboard.test.tsx` → `Reset Data restores goal to null and the empty state`; `BUG (P1, A10/B10): Escape does not close the reset confirmation modal`; `tests/e2e/aseta.spec.ts` reset coverage | Tests now open `Pengaturan` before finding `Reset Data`; the reset confirmation dialog and resulting empty state are unchanged. |
| Liquidation review + destination | `tests/flow/dashboard.test.tsx` → `BUG (P1, A3)`, `FEATURE (R14)` (cash-out pockets, Keduanya, level preservation), liquidation validation/pocket-allocation tests | Tests fill `#payout-bank`/`#payout-account` in Step 1, advance with `Lanjut ke Tinjauan`, then confirm in Step 2 with `Konfirmasi Pencairan`. Assertions on balances, pockets, XP, double-click safety and disabled Rp0 options are unchanged. |
| Scan hides bottom tab bar | `tests/e2e/mobile-audit.spec.ts`, `tests/e2e/features.spec.ts` | Bottom navigation is asserted absent on Scan/Pengaturan and present again on Beranda/Riwayat/Evolusi; Back returns to Beranda. |
| New flows only | `tests/flow/features.test.tsx`, `tests/e2e/features.spec.ts`, `tests/unit/state.test.ts` | Added coverage for receipts, review/PIN, settings, atomic import/export, QRIS undo, saved destinations, swipe sheets, mobile overflow and screenshots. No existing assertions were loosened or deleted. |
| Test timeout/overlay | `tests/e2e/mobile-audit.spec.ts` | Hides the Next.js dev `<nextjs-portal>` overlay in test only because it overlaps the bottom-left fixed tab at 390px; no product code changed for this. |

---

## 18. Capacitor 9 Android Packaging Rules (2026-12-29)

| # | Rule |
|---|---|
| R18.1 | **Web-safe native code:** every Capacitor plugin call lives in `lib/native.ts` behind `Capacitor.isNativePlatform()` and `try/catch`; web, SSR/static export, jsdom and Playwright must only see no-op promises. `tests/unit/native.test.ts` locks the web fallbacks. |
| R18.2 | **Static export contract:** `next.config.ts` keeps `output: "export"`, `images.unoptimized`, `trailingSlash: true`; `app/manifest.ts` must keep `dynamic = "force-static"`; `out/` is the Capacitor `webDir`. `cacheComponents`/`partialPrefetching` stay removed (Next 16 static export rejects PPR). |
| R18.3 | **Android back hierarchy:** receipt sheet → liquidation step back/close → deposit/reset → Locked Goal warning/PIN → settings PIN sheet → home from any subview → `App.exitApp()` only from a clean Beranda. |
| R18.4 | **Native config guardrails:** `id.aseta.app`, `appName: 'ASETA'`, `server.androidScheme: 'https'`, `SystemBars` `insetsHandling: 'css'` + `initialViewportFitValueHint: 'cover'` + `style: 'DARK'`, `SplashScreen` `#0F5C46` + `launchAutoHide: false`. Do not introduce deprecated `@capacitor/status-bar` APIs, `adjustMarginsForEdgeToEdge`, or `Keyboard.resizeOnFullScreen`. |
| R18.5 | **Safe areas, keyboard & system bars:** use `var(--safe-area-inset-top, env(safe-area-inset-top, 0px))` and `var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))` via the `.safe-*` helpers; sheets keep `.sheet-safe` max-height scrolling. Chrome (`nav`/`button`) is non-selectable; inputs, receipt references and activity text stay selectable. The dark Scan QRIS viewfinder uses `SystemBarsStyle.Dark` (light icons); every other light tab restores `SystemBarsStyle.Light` (dark icons). Camera access is declared in the Capacitor manifest alongside `INTERNET` with `android.hardware.camera` marked not required. |
| R18.6 | **Storage:** `localStorage` remains the synchronous source of truth; Preferences mirroring is best-effort after successful storage writes and restore only runs on native when `localStorage` is empty. Domain schema, pins and localStorage keys are unchanged. |
| R18.7 | **CI-only Android builds:** never run Gradle/Android Studio/emulators locally; `.github/workflows/android-apk.yml` builds the debug APK on `ubuntu-latest` (Node 24, Java 21). Signing secrets must never be committed. |
| R18.8 | **Test stabilization:** Vitest `testTimeout: 15s`, RTL `asyncUtilTimeout: 5s`, and mobile-audit hydration/trailingSlash waits only widen timing on low-RAM Windows; assertions and test coverage are unchanged. `tests/e2e/mobile-audit.spec.ts` matches `/dashboard` with `startsWith` because `trailingSlash: true` serves `/dashboard/`. |
