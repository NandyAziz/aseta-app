# ASETA Architecture

> Technical context document. Every figure and name below was verified
> directly against the code on 2026-10-12. Read this file before changing
> structure, state, or domain constants. Coding standard:
> `.agents/rules/aseta-coding-standards.md` · Progress: `PROJECT_STATE.md`.

---

## 1. File Structure Map

```text
aseta-app/
├── app/
│   ├── layout.tsx           # Root layout: Geist font, metadata, lang="id"
│   ├── page.tsx             # Landing (server component): flat green-gold hero +
│                            #   /mascot3.gif, benefits, simulator, evolution, CTA
│   ├── globals.css          # Tailwind v4 (@import "tailwindcss") + semantic tokens
│                            #   from DESIGN.md (`--bg-canvas`, `--brand-primary`…)
│   ├── icon.svg             # Official ASETA favicon (fractional-circle mark)
│   ├── favicon.ico          # Same mark, rasterized 32px PNG-in-ICO fallback
│   ├── apple-icon.png       # 180×180 Apple touch icon, full-bleed #064E3B
│   ├── manifest.ts          # PWA manifest (`/manifest.webmanifest`) → /dashboard,
│                            #   standalone, deep-emerald colours + 3 PNG icons
│   └── dashboard/page.tsx   # State/logic core ('use client'): localStorage,
│                            #   handlers, shared modals & toast; renders only
│                            #   components/aseta/dashboard.tsx
├── components/
│   ├── HeroMascot3D.tsx     # 3D hero stage: Aseta Egg (fallback) + optional Spline
│   ├── QrisRoundUpSimulator.tsx  # Interactive round-up simulator on the landing page
│   ├── EvolveGuideView.tsx  # "Evolusi & Panduan" tab (Lv 1–10 preview + daily-quest slot)
│   ├── MascotAura.tsx       # Per-level mascot aura/glow map + evolution particles
│   ├── aseta/               # THE dashboard view — pure props; state/handlers
│   │                        #   are supplied by app/dashboard/page.tsx
│   │   └── aseta-logo.tsx   # Reusable official SVG mark in both headers
│   └── dashboard/           # Presentational cards for the Beranda tab (pure props)
│       ├── TotalAssetsSummary.tsx   # "Total Tabungan & Aset" figure + 3-row breakdown
│       ├── PortfolioAllocation.tsx  # 60/40 split bar, gold/mutual-fund shares, chart
│       ├── SavingsProjection.tsx    # Compound-interest calculator + projection constants
│       ├── AnalyticsTabs.tsx         # 2-tab MOBILE widget (Portofolio | Proyeksi)
│       ├── QuickTransactions.tsx     # Quick-transaction card + QUICK_PRESETS
│       ├── DailyMissions.tsx         # Daily-quests card + QuestRow
│       ├── DailyLimit.tsx            # Daily-limit card (accordion on mobile)
│       ├── LockedGoalCard.tsx        # "Kantong Tujuan" locked savings goal (progress from balance)
│       └── GrowthChart.tsx           # 7-day SVG line chart (responsive + animated)
├── lib/aseta.ts             # Adapter for components/aseta/: view models & formatting
│                            #   that delegate to utils/aseta.ts + types/index.ts
├── lib/utils.ts            # cn() helper (clsx + tailwind-merge)
├── utils/aseta.ts           # Pure logic: calculateRoundUp, getMascotLevel, getXpProgress,
│                            #   formatRupiah, clampDailyCap, MAX_DAILY_CAP
├── utils/sound.ts           # Synthetic Web Audio API sound effects (used by dashboard & hero)
├── types/index.ts           # Types: Transaction, QuestState, SavingsState
├── public/
│   ├── mascot1.gif … mascot10.gif
│   │                         # Used — one gif per level (`stageForLevel()`)
│   │                         #   → Lv 1–3 "Telur Aseta", 4–6 "Aseta Muda",
│   │                         #     7–9 "Aseta Dewasa", 10 "Aseta Legenda"
│   ├── icons/               # Canonical PWA icon set (see §7) — from app/icon.svg
│   │   ├── icon-192.png     # 192×192, full-bleed #064E3B, purpose "any"
│   │   ├── icon-512.png     # 512×512, full-bleed #064E3B, purpose "any"
│   │   └── icon-maskable-512.png  # 512×512, mark in central safe zone, "maskable"
│   │                        # All four PNGs are rasterized with installed `sharp`.
│   ├── icon-192.png · icon-512.png   # Legacy root copies, no longer referenced
│   ├── assets/              # EMPTY folder (contains nothing)
│   └── file.svg · globe.svg · next.svg · vercel.svg · window.svg
│                           # Leftover create-next-app templates — not referenced by any
│                           # code file (DO NOT delete without permission)
├── DESIGN.md                # Design system: green-gold tokens, flat surfaces, sheets
├── docs/architecture.md     # This document
├── AGENTS.md                # Agent context summary (new content BELOW the nextjs-agent-rules block)
├── PROJECT_STATE.md         # Feature progress & roadmap
├── .agents/rules/aseta-coding-standards.md  # MANDATORY coding standard (primary source of truth)
├── skills-lock.json         # Skill registry (source + hash per installed skill)
├── .githooks/pre-commit     # Pre-commit gate: runs `npm run check` (activate via core.hooksPath)
├── opencode.json            # Agent instructions: coding standard + architecture + project state
├── .env.example             # NEXT_PUBLIC_SPLINE_SCENE_URL= (empty, disabled by default)
└── package.json             # scripts: dev, build, start, lint, typecheck, check
```

**Important notes:**

- `app/dashboard/page.tsx` is **not leftover scaffolding** — the "Masuk ke
  Dashboard" button on the landing page (`app/page.tsx`) links to `/dashboard`.
  It now holds only state persistence, all financial mutations, the shared
  Reset/Cairkan modals and the toast; the visible UI lives in
  `components/aseta/`.
- `app/page.tsx` is a *server component* (no `'use client'`) because it only
  renders the self-contained `QrisRoundUpSimulator` and static landing sections.

---

## 2. Component Roles & Data Flow

### `app/page.tsx` (Landing)

- Renders a flat hairline header, a green-gold hero with `/mascot3.gif` and
  CTA to `/dashboard`, factual benefit steps, the phone-framed
  `QrisRoundUpSimulator`, the evolution strip, a final CTA and the footer.
- Holds no application state — all state lives in the simulator child.
- `HeroMascot3D` remains available (egg fallback / optional Spline) but is not
  mounted on the landing page.

### `components/HeroMascot3D.tsx`

- Accepts an optional `sceneUrl` (default
  `process.env.NEXT_PUBLIC_SPLINE_SCENE_URL ?? ''`).
- Empty URL → renders only `DragonEgg` (CSS/SVG egg animated with framer-motion).
  See section 5.
- `TiltStage` wraps the entire stage content: springy X/Y rotation following the
  cursor (3D parallax tilt), with `perspective: 900`.
- `DragonEgg` accepts `shakeId` (increments on every tap) plus `onPoke`.
  `shakeId` is used as the `key` on the `motion.button` so the shake keyframes
  replay; the `playEggChirpSound()` SFX fires from `onPointerDown` (an event
  handler, not during render). Transform layers are separated: the wrapper
  handles floating (Framer Motion), the button handles shaking, and the inner
  `span` runs `animate-egg-breathe` (CSS).

### `components/QrisRoundUpSimulator.tsx`

- Local state `amountText` (digits-only string). Computes pure derivations:
  `roundUp = calculateRoundUp(amount)` and `xpGain = Math.round(roundUp *
  XP_PER_RUPIAH)` with `XP_PER_RUPIAH = 1`.
- Allocation uses the canonical `splitGoldFund(roundUp)` helper (no ad-hoc
  percentage math) and renders as a flat phone-app frame matching
  `QrisRoundUp`.
- Wrapped in Framer Motion `MotionConfig reducedMotion="user"` so number
  ticker animations respect reduced motion.
- **Not connected to dashboard state** — landing simulator figures never affect
  any balance.

### `app/dashboard/page.tsx` (application core)

Data flow:

1. **Load** — `useState(() => ...)`: read
   `localStorage['aseta-savings-state']`, parse JSON → if it passes
   `isValidSavingsState()` → `normalizeState()`; if parsing fails or the data
   is corrupt → fall back to `INITIAL_STATE`.
2. **Mutation** — only from explicit event handlers: `commitSavings()`
   (preset/manual), `claimQuest()`, `handleLiquidate()`, `handleSaveDailyCap()`,
   `handleReset()`, `handleMascotTap()`. All go through `setState(prev => ...)`.
3. **Persistence** — the `saveState()` effect rewrites `localStorage` on every
   `state` change (wrapped in try/catch in case storage is blocked).
4. **Daily reset** — an effect on mount: compare
   `localStorage['aseta_last_active_date']` with today (`en-CA` `YYYY-MM-DD`
   format); if different → `applyDailyReset()` + persist the new date.
5. **Render derivation** — a single `viewState = isMounted ? state : INITIAL_STATE`
   is passed to `components/aseta/dashboard.tsx`; all values shown there derive
   from that guarded snapshot inside pure presentational components.

The old shell (sidebar, 4 tab panels, onboarding tour, camera/QR scan UI) has
been removed. `components/dashboard/` remains in the tree as legacy
presentational code but is **not rendered** by the dashboard any more. The
shared modals (Reset Data, Cairkan Dana) and the toast live in `page.tsx`
outside the view, so every action in the new design can still use them.

Legacy components in `components/dashboard/` (kept, not rendered):

| Component | Contents | Used in |
|---|---|---|
| `TotalAssetsSummary` | primary "Total Tabungan & Aset" figure (`lg:` only) — the same invested balance the 60/40 split uses — + breakdown (Tabungan · Dompet · Hari Ini) + monthly return | inside the hero card, left column |
| `PortfolioAllocation` | 60/40 split bar, two share cards, 7-day chart. No liquidation button — that exit lives in `LockedGoalCard` | left column (desktop, full card) **and** the "Portofolio" tab (`bare`) |
| `SavingsProjection` | daily-deposit slider + 1/3/5-year estimate | right column (desktop, full card) **and** the "Proyeksi" tab (`bare`) |
| `AnalyticsTabs` | 2-tab mobile-only widget | mobile only (`lg:hidden`) |
| `QuickTransactions` | preset action chips + `QUICK_PRESETS`; a header badge shows "Sisa limit hari ini: Rp…", and a chip blocked by the cap explains why ("Melebihi sisa limit (Rp…)"). Each chip previews the round-up (`+Rp… ditabung`) and is disabled when the same three guards as `commitSavings()` fail (zero round-up, daily cap, wallet). `onSave` returns `boolean`, and a framer-motion pill (`aria-live`) confirms `+Rp… ditabung · XP +…` after a real commit | "Scan" tab only (label "Bayar") — already removed from the Beranda feed |
| `DailyMissions` | 3 daily quests + `QuestRow` (optional `onNavigate` prop turns unfinished rows into "Buka Scan"/"Sapa Aseta" action buttons) | Beranda right column (`hidden lg:block`) **and** the "Evolusi" tab (`lg:hidden`) |
| `DailyLimit` | progress, remaining quota, daily-limit input | right column (full on desktop · accordion on mobile) |
| `GrowthChart` | SVG line chart (Catmull-Rom curve, relative domain + 18% headroom, `viewBox` 320×104 + `preserveAspectRatio="xMidYMid meet"`, axis labels in HTML, **data points are tappable** → detail card with amount + change %) | used by `PortfolioAllocation` (desktop + mobile "Portofolio" tab, so 2 instances are live at once → gradient `id` via `useId()`) |
| `LockedGoalCard` | "Kantong Tujuan": one editable goal (name + target, default "Perbaikan LCD HP" / Rp350.000), progress bar derived from `balance`, `Kunci Kantong` toggle and `Cairkan Dana` — both unlocking paths go through a one-step warning panel (positive friction). `Cairkan Dana` is also the single entry point to the portfolio-liquidation modal (via `onLiquidate`), styled as a secondary action while the pocket is locked. Local UI state only: drafts, edit mode, confirm panel | Beranda left column, one instance for mobile + desktop (after `PortfolioAllocation` / `AnalyticsTabs`) |

The `bare` prop and `data-tour` markers are legacy hooks from the removed
shell; they are no longer wired to any active UI or tour.

### Legacy shell layouts (removed)

The old multi-tab shell, sidebar/desktop 12-column Beranda grid, mobile
Total Tabungan header badge, 12-column Scan grid and legacy `DailyMissions`
/ `EvolveGuideView` walkthrough were removed when the centred 430px
`components/aseta/` views replaced the legacy shell. The files under
`components/dashboard/`, `components/EvolveGuideView.tsx` and
`components/mascot-stage.tsx` remain unrendered reference code only.

### Active layout — four genuinely distinct views (`components/aseta/`)

`app/dashboard/page.tsx` renders `components/aseta/dashboard.tsx` as its only
view. The top nav and bottom tab bar expose the same four destinations —
**Beranda, Scan, Riwayat, Evolusi** — and `active` selects a different view
component (not a section of one long page). `AnimatePresence mode="wait"` gives
a short enter/exit transition, disabled under `prefers-reduced-motion`.

| Tab | Component | Contents |
|---|---|---|
| Beranda | `home-view.tsx` | Single-column flat stack inside the 430px frame: solid-brand Hero Balance (total, dual pockets), 4 Quick Actions, MascotSummary strip, PortfolioCard (60/40), LockedGoal and up to 4 recent activities with "Lihat semua" → Riwayat. |
| Scan | `scan-view.tsx` | Single column: `#0D1110` viewfinder with thin corners, `Mode Simulasi QRIS` pill, `getUserMedia` start/stop and safe fallback when permission/API is missing; below it `QrisRoundUp` with presets, manual amount and the daily-cap panel. Camera preview is simulation only — no real QR transaction. |
| Riwayat | `history-view.tsx` | Flat two-column recap (transaction count + total saved), subtle merchant search, horizontally scrollable "Semua / 7 Hari / 30 Hari" chips and the full transaction list grouped under local-day headings. "Now" is filled by an effect so render stays pure and is passed to the list as `now`. |
| Evolusi | `evolve-view.tsx` | Single column: calm flat mascot stage with an Lv 1–10 slider (`/mascot1.gif`…`/mascot10.gif`, default = current level) and XP target; daily missions with claim buttons and 4 compact "Cara Kerja Aseta" rows. |

Shared rules:

- `components/aseta/dashboard.tsx` receives the fully `isMounted`-guarded
  `SavingsState` plus parent handlers — it holds no financial state of its own.
- `lib/aseta.ts` adapts that state into view models (`Mission`, `Activity`,
  `Merchant`, quest rewards) and re-exports formatting; every formula still
  delegates to `utils/aseta.ts` (`calculateRoundUp`, `getMascotLevel`,
  `getXpProgress`, `formatRupiah`, `goalProgress`, `clampGoalTarget`,
  `GREET_TAP_TARGET`).
- Mascot gifs come from `getMascotLevel(totalXp).gif` and
  `mascotInfoForLevel(level).gif` (Lv 1–10). Claim buttons call `claimQuest()`.
- QRIS presets and manual amounts use `calculateRoundUp()` with the same
  daily-cap and wallet guards; presets can be paid repeatedly and are disabled
  (muted) only when the round-up exceeds the remaining cap or the wallet. The
  "Sisa limit hari ini" badge opens a compact panel that edits `state.dailyCap`
  through `handleSaveDailyCap()`. `commitSavings()` adds real savings to the
  60/40 pockets and XP to cumulative `totalXp` (mission claims add XP only).
- `PortfolioCard` plots only real `growth` snapshots, reads the real
  `goldBalance` / `mutualFundBalance` pockets, and shows a rupiah growth
  difference only when at least two snapshots exist; the snapshot badge and
  growth figure are hidden below two snapshots (no fallback percentage).
  `RecentActivity` renders dense `divide-y` rows: 36px tinted icon, merchant /
  transaction title, local `HH:mm` plus "Setoran langsung" or purchase/paid
  amounts; liquidation rows show neutral `−Rp…` with a small `Emas` /
  `Reksadana` / `Kedua aset` label. `limit = 4` on Beranda; `limit = 0` in
  Riwayat buckets the full list by local day via `groupActivitiesByDay()`
  under "Hari Ini" / "Kemarin" / "2 Des 2026" headings.
- `components/aseta/dashboard.tsx` renders the centred `max-w-[430px]` app
  frame (hairline side borders on desktop, full-bleed mobile), flat 56px
  `TopNav`, four views and the solid `BottomTabBar` (safe-area aware). One
  global simulation note sits below the views inside `<main>`.
- Setor Manual, Cairkan Aset, Reset Data and goal unlock/delete/withdraw
  confirmations use the mobile bottom-sheet pattern (handle, `bg-black/45`
  backdrop, safe-area padding, 44px close, focus trap / Escape / focus restore).
  The Reset/Cairkan sheets and toast remain in `page.tsx`; goal confirmation
  sheets stay inside `#kantong` so scoped selectors keep working.
- Visual rules (tokens, flat surfaces, hairline dividers, typography, bottom
  sheets) are documented in `DESIGN.md`; components use semantic CSS variables
  instead of raw hex values.

### Landing page — flat green-gold (`app/page.tsx`)

`--bg-canvas` background, flat hairline surfaces, solid `--brand-primary` CTAs
and gold accents, with the real `/mascot3.gif` dragon in a calm stage card.
Short benefit/how-it-works/evolution sections, the phone-framed interactive
round-up simulator (`components/QrisRoundUpSimulator.tsx`) and final CTA link to
`/dashboard`. The server component renders no app state.

---

## 3. Data Model

### `SavingsState` (`types/index.ts`)

| Field | Type | Default (`INITIAL_STATE`) | Notes |
|---|---|---|---|
| `balance` | number | `0` | Real-savings total; always equals `goldBalance + mutualFundBalance` |
| `goldBalance` | number | `0` | Emas Digital pocket (60% of real savings, Rp1-safe remainder split) |
| `mutualFundBalance` | number | `0` | Reksadana Pasar Uang pocket; `splitGoldFund(total)` sets `fund = total - gold` |
| `totalXp` | number | `0` | Cumulative lifetime XP; never decreases on cash-out |
| `dailyCap` | number | `20000` | Daily cap covering QRIS round-ups + manual deposits (`MAX_DAILY_CAP` = 10,000,000) |
| `todaySavings` | number | `0` | Today's accumulated QRIS round-ups + manual deposits |
| `history` | `Transaction[]` | `[]` | Max **50** most recent entries (index 0 = newest), including liquidation rows |
| `walletBalance` | number | `2500000` | Simulated wallet balance |
| `streak` | number | `0` | Consecutive days |
| `lastActiveDate` | string | `''` | `YYYY-MM-DD` of last activity |
| `quests` | `QuestState` | see below | Daily quests |
| `growth` | number[] | `[]` | Real-savings snapshots, max **7** entries |
| `goal` | `SavingsGoal \| null` | `null` | Optional goal pocket ("Kantong Tujuan"). `null` renders the empty state with a manual "Buat Target Tabungan" form; there is no default/dummy seed. Progress derives from `balance`; no separate allocation |

### `QuestState`

`date` (`YYYY-MM-DD` of the last reset), `qrisDone`, `qrisClaimed`,
`depositClaimed`, `greetCount`, `greetClaimed` — default `false`/`0`/`''`.
Note: `depositDone` is **not stored** — it is derived at render time from
`todaySavings >= 5000`; `greetDone` from `greetCount >= 3`.

### `Transaction`

`id` (unique string via `crypto.randomUUID()` with fallback),
`merchantName`, `originalAmount`, `roundedAmount` (= original + roundUp),
`savingsAmount` (= roundUp or full deposit amount), `timestamp` (ISO), `date`
(`toLocaleDateString('id-ID')`). Liquidation rows additionally carry
`direction: 'liquidation'`, `asset: 'gold' | 'fund' | 'both'`, `goldAmount`
and `fundAmount`. `lib/aseta.ts` derives a local `HH:mm` and a `YYYY-MM-DD` day
bucket from `timestamp`; entries with an unparseable timestamp fall back to
`date` alone.

### localStorage keys

| Key | Value | Purpose |
|---|---|---|
| `aseta-savings-state` | JSON `SavingsState` | Main application state |
| `aseta_last_active_date` | `YYYY-MM-DD` | Triggers the automatic daily reset on mount |
| `aseta_tour_completed` | `'1'` | Marks the onboarding tour as finished |

### `normalizeState(parsed)` & migration rules

Called only after `isValidSavingsState()` passes. Normalization steps:

1. `{ ...INITIAL_STATE, ...parsed }` — new fields absent from old data get
   their default from `INITIAL_STATE` (safe forward migration).
2. Numbers normalized via `num(v, fallback)` (must be `number` +
   `Number.isFinite`), then `Math.max(0, …)` for `balance`, `dailyCap`,
   `todaySavings`, `walletBalance`, `streak`.
3. Legacy single-`balance` migration: when `goldBalance`/`mutualFundBalance`
   are absent, `splitGoldFund(balance)` derives both pockets (Rp1-safe:
   `mutualFund = balance - gold`) and `totalXp` defaults to `balance`.
   When pockets are present, `balance` is recomputed as their sum so the
   invariant always holds.
4. `quests`: per-field type validation merged onto `INITIAL_STATE.quests`.
5. `growth`: if an array → each finite item forced ≥ 0 then `.slice(-7)`; if
   not an array → `[]`.
6. `history`: non-array → `[]`; invalid items (`null`, non-object, non-string
   `merchantName`, non-finite amounts) are sanitized/dropped. `goal`:
   `normalizeGoal(parsed.goal)` — `null`/missing/corrupt values and legacy
   seeded example goals (including saves where the old `isExample` flag was
   already stripped) become `null`; valid legacy goals keep a
   trimmed name (`MAX_GOAL_NAME_LENGTH`) and finite target `> 0` (capped at
   `MAX_GOAL_TARGET`), with `locked` coerced to boolean (default `true` when
   absent). The removed `isExample` field is stripped from normalized output.
7. Corrupt JSON / blocked localStorage → straight to `INITIAL_STATE` without
   crashing.

### Daily reset (`applyDailyReset(prev, today)`)

Resets **only** `todaySavings = 0` and
`quests = { ...INITIAL_STATE.quests, date: today }`. Balance, wallet, history,
streak, growth, and the locked goal pocket are **preserved**.

---

## 4. Domain Constants (exactly as in the code)

### Mascot levels — `utils/aseta.ts`

- `MAX_LEVEL = 10`; XP target per level (`LEVEL_TARGETS`, index 0 = Lv 1):
  **5000 · 10000 · 20000 · 40000 · 80000 · 160000 · 320000 · 640000 · 1280000 · 2560000**.
- Cumulative thresholds (`LEVEL_CUMULATIVE`, total XP needed to advance *from*
  that level): **5000 · 15000 · 35000 · 75000 · 155000 · 315000 · 635000 · 1275000 · 2555000 · 5115000**.
- `getMascotLevel(xp)`: `xp` (the dashboard passes `totalXp`) is floored and
  forced ≥ 0; the level starts at 1 and rises while
  `xp >= LEVEL_CUMULATIVE[level-1]` (max Lv 10).
- `getXpProgress(xp)`: `current = xp - LEVEL_CUMULATIVE[level-2]`
  (Lv 1 → 0), `next = LEVEL_TARGETS[level-1]`, `percent = current/next*100`
  (clamped 0–100); at Lv 10 → `{ current: 2560000, next: 2560000, percent: 100 }`.
- Level titles (`LEVEL_TITLES`): "Penabung Pemula" → "Pengumpul Koin" →
  "Perencana Keuangan" → "Pemburu Aset" → "Investor Muda" → "Ahli Portofolio" →
  "Master Finansial" → "Sultan Investasi" → "Aseta Legend" → "Sultan Aseta 🏆".
- Stage gifs — `stageForLevel()` in `utils/aseta.ts` maps **each level to its
  own gif**: `/mascot{level}.gif` (mascot1.gif … mascot10.gif in `public/`),
  grouped into name stages: Lv 1–3 "Telur Aseta", Lv 4–6 "Aseta Muda",
  Lv 7–9 "Aseta Dewasa", Lv 10 "Aseta Legenda" (`MASCOT_NAMES`).
  `EVOLUTION_STAGES` (also exported from `utils/aseta.ts`) condenses the
  journey into 4 representative stages (levels 1, 4, 7, 10) for surfaces like
  the landing-page evolution strip, so no page invents its own gif paths.

### XP

- **Canonical XP rate: 1 Rupiah = 1 XP**, stored in cumulative `totalXp`.
  Real savings (QRIS round-ups + manual deposits) increase `totalXp` by their
  saved amount; mission claims add only `totalXp` rewards (100/200/50) and
  never touch `balance` or the pockets. `totalXp` never decreases on cash-out.
  Legacy state migrates with `totalXp = balance`.
- Landing simulator uses the same rate: `XP_PER_RUPIAH = 1` →
  `xpGain = Math.round(roundUp * XP_PER_RUPIAH)` (copy: "1 rupiah = 1 XP untuk
  Aseta").

### Round-up — `calculateRoundUp(amount)`

- Guard: if `!Number.isFinite(amount) || amount <= 0` → `0`.
- `remainder = Math.floor(amount) % 5000`; `remainder === 0` → `0`, otherwise
  `5000 - remainder` (rounded up to the nearest Rp5,000 multiple).
- Amounts already an exact 5000 multiple → 0 round-up (rejected with a toast).
- Simulator: `ROUND_UP_BASE = 5000`, slider Rp1,000–Rp100,000 (step 100),
  default Rp18,200 (`DEFAULT_AMOUNT`).

### Kantong Tujuan (locked goal) — `utils/aseta.ts`

- Constants: `MIN_GOAL_TARGET = 10_000` (legacy UI only), `MAX_GOAL_TARGET =
  100_000_000`, `MAX_GOAL_NAME_LENGTH = 40`. There is no default goal seed.
- `clampGoalTarget(v)` clamps targets to `[1, MAX_GOAL_TARGET]`; a non-finite
  input falls back to `1` (never a fabricated default target).
- `goalProgress(collected, target)` → `{ saved, remaining, percent, reached }`.
  `saved` is capped at the target, so the bar never passes 100%; non-finite
  inputs are sanitized so outputs stay finite and non-negative.
- **Progress is derived from `balance`** (the same figure the 60/40 split uses) —
  the pocket moves no money, so the portfolio split stays untouched.
- Fresh state and **Reset Data** start with `goal: null`; there is no
  default/Contoh/Dummy seed. The empty state offers **Buat Target Tabungan**
  with empty Name/Target fields (placeholders only) and an active **Cairkan
  Dana** button. User-created goals start unlocked and can be locked, unlocked,
  edited, or deleted back to `null`.
- Target draft is a digits-only string (`inputMode="numeric"`) that may be
  cleared to `""` without snap-back; drafts reset on cancel/exit. Validation
  runs on submit only (name non-empty after trim, target `> 0`), inline errors
  clear when typing, and an invalid submit keeps the form open.
- `handleReset()` restores `goal: null` with the rest of `INITIAL_STATE`.

### 60/40 portfolio split & returns — dashboard

- The authoritative pockets are `goldBalance` and `mutualFundBalance`;
  `splitGoldFund(total)` sets `gold = Math.round(total * 0.6)` and
  `mutualFund = total - gold`, so `gold + fund === total` with no lost Rp1.
  `PortfolioCard` reads these pockets directly instead of recomputing from
  `balance`.
- Liquidation offers three modes — `Emas Digital`, `Reksadana`, `Keduanya`
  (options with Rp0 are disabled) — debits only the selected pocket(s), credits
  `walletBalance`, appends a liquidation history row with asset detail, and
  leaves `totalXp`/level unchanged.
- The hero balance shows no hard-coded return percentage; `portfolio-card.tsx`
  shows growth only from real `growth` snapshots (≥ 2).
- `GOLD_GRAM_PRICE = 1_200_000` Rp/gram (a simulated figure) →
  `goldGrams = goldValue / GOLD_GRAM_PRICE` for the gram display.
- The **Proyeksi Tabungan** widget (`SavingsProjection`) is a full card in the
  **right column** (5 of 12 columns) at `lg:`, and becomes the "Proyeksi" tab
  inside `AnalyticsTabs` on mobile: daily-deposit slider
  `PROJECTION_MIN/MAX/STEP = 5000 / 50000 / 1000`, default
  `PROJECTION_DEFAULT = 10000`; the pure helper `projectSavings(daily, years)`
  uses a daily rate of `0.042 / 365` and an annuity-due model (deposits at the
  start of the day). Display horizons: `PROJECTION_HORIZONS = [1, 3, 5]` years.
  The "hasil" subtext = `total - projectContribution(daily, years)` where
  `projectContribution = daily × 365 × years` — **the `years` factor must be
  included**, otherwise the 3- and 5-year horizons show zero earnings.
  Figures are **simulated**, not real returns.

### Daily quests & XP rewards — `claimQuest()`

| Quest | Completion condition | Reward |
|---|---|---|
| ☕ QRIS | `quests.qrisDone` (already rounded up today) | **+100 XP** |
| 🪙 Deposit | `todaySavings >= 5000` (derived at render, not stored) | **+200 XP** |
| 🐉 Greet | `greetCount >= 3` (mascot taps) | **+50 XP** |

Every mascot tap in the active Evolusi view replays a bounce, a short
Indonesian speech bubble, and a one-shot "+50 XP" particle (CSS classes,
disabled under `prefers-reduced-motion`).

### Touch targets & micro-interactions

- Compact buttons (presets, "Klaim XP", "Cairkan Dana", "Simpan", "Bayar")
  use `min-h-11` so touch targets stay ≥ 44px at every breakpoint. Labels use
  text only — **never a literal arrow** (neither `->` nor `→`) anywhere.
- The mobile bottom nav (`md:hidden fixed bottom-0`) gives all four tab buttons
  `min-h-11` and pads the row with
  `pb-[max(0.4rem,env(safe-area-inset-bottom))]`; the 430px app frame reserves
  `pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-0` so the raised Scan
  tab and content clear the bar on notched phones.
- The "Batas Harian" input uses `type="text" inputMode="numeric"`, non-digit
  filtering and `clampDailyCap()`. Its displayed value is grouped with
  Indonesian separators (`20.000`), so `maxLength` uses the formatted length of
  `MAX_DAILY_CAP` (10 chars) while the parent state stays a clean number.
  Browsers ignore `maxLength` on `type="number"`, which is why `text` was chosen.
- Sliders (`input[type=range]`) use `h-11` so their hit area is adequate
  on touch screens.
- Primary action buttons use flat `--brand-primary` fills with a pressed tone;
  cards and sheets are flat hairline surfaces without drop shadows.

A claim is only valid when the quest is complete and not yet claimed; the reward
increases only `totalXp` (never `balance`, pockets, or `growth`), then sets the
matching `*Claimed` flag. Side effects (coin sound, confetti, toast) fire once
after a validated commit. All flags reset automatically when `quests.date` ≠
today.

### Streak — inside `commitSavings()`

- If `lastActiveDate === today` → the streak does not change.
- If the day differs: `daysBetween(lastActiveDate, today) === 1` → `streak + 1`;
  otherwise (a gap / the first transaction) → **reset to 1**. `todayKey()` uses
  local-time `YYYY-MM-DD` format (`daysBetween` based on 86,400,000 ms).

### Other limits & caps

- `dailyCap` default **20000**: a round-up is rejected when
  `todaySavings + roundUp > dailyCap` (changeable via the input + "Simpan").
  Clamped to the range `[0, MAX_DAILY_CAP]` = **10,000,000** by
  `clampDailyCap()` — used in the input `onChange`, in `handleSaveDailyCap()`,
  and in `normalizeState()` (so old state in localStorage heals too).
- A round-up is rejected when `roundUp > walletBalance` (the wallet must never
  go negative).
- Quick-transaction presets: Kopi Kenangan **18200**, Indomaret **43500**,
  Makan Siang **12100** (all three are also used as simulator presets).
- `history` is trimmed with `.slice(0, 50)`; `growth` is trimmed with
  `.slice(-7)` on every mutation.
- The growth chart has no fabricated fallback series: it shows an explicit empty
  state until at least 2 real `growth` snapshots exist.

---

## 5. HeroMascot3D — Optional Spline (Disabled by Default)

- URL source: `DEFAULT_SPLINE_SCENE = process.env.NEXT_PUBLIC_SPLINE_SCENE_URL ?? ''`
  → **empty by default**, so `HeroMascot3D` renders only "Telur Aseta" (CSS
  gradient + SVG vines and golden embers, framer-motion animated).
  `.env.example` contains `NEXT_PUBLIC_SPLINE_SCENE_URL=` (empty) as the
  official reference.
- **Do not fill in a scene URL** without user permission. Note: a URL that was
  tried previously (`prod.spline.design/...`) returns **403 AccessDenied** —
  that is why the default is empty (see the comment on lines 8–16 of
  `HeroMascot3D.tsx`).
- **Do not delete** the egg fallback (`DragonEgg`) or `SplineErrorBoundary` —
  both guarantee there is never a black box or blank page.
- Mechanism when the URL is set: `dynamic(() => import('@splinetool/react-spline'),
  { ssr: false })` lazy-loads the scene on the client; timeout
  `LOAD_TIMEOUT_MS = 20000` ms → status `gagal` → the Spline layer is hidden
  (the egg stays visible); runtime errors (dead WebGL, broken scene) are caught
  by `SplineErrorBoundary` (fallback `null`, logged via `console.warn`).
- Scene status: `'memuat' | 'siap' | 'gagal'`; the "Memuat naga 3D…" chip shows
  only while `memuat`; the Spline canvas fades in over the egg once `siap`.
- Parallax tilt is handled **once** in `TiltStage` (springy X/Y rotation
  following the cursor), so `InteractiveSpline` no longer stacks its own
  rotation; it still has a hover-scale plus a very slow automatic rotation.

---

## 5b. Audio — `utils/sound.ts`

- All sound effects are synthetic (Web Audio API, no mp3 files) and centralised
  in `utils/sound.ts`: `playTapSound` (mascot tap), `playEggChirpSound` (egg
  tap in the hero), `playCoinSound` (deposit), `playLevelUpSound` (level up).
- Called only from event handlers; a single `AudioContext` is reused, and
  failures (`resume()` rejected, API absent) are swallowed so nothing crashes.

---

## 6. Project Constraints

- **Pure frontend simulation**: no backend, API, database, or payment
  connection. Everything is stored in the browser's `localStorage`.
- **No real money**: "Emas Digital", "Reksadana", wallet balance, gold price
  (Rp1,200,000/gram), and the 4.2% p.a. return are simulated figures for
  demo/education — not a real investment product.
- QRIS transactions are nothing more than rounding maths in the UI (numeric
  input, presets, slider); there is no real QRIS scanning or transaction.
- Because state is per-browser, data does not sync across devices and is lost
  if storage is cleared (falling back to `INITIAL_STATE` via `normalizeState`).

---

## 7. PWA Icons & Splash Screen

All icon artwork is derived from the single official Fractional Circle source,
`app/icon.svg` (background `#064E3B`, mark `#FAFAF7`, accent `#F59E0B`). The
PNGs are rasterized with the `sharp` package already installed by Next.js —
**no new dependency** is added. The generator removes the SVG's `rx="16"` so
every icon has a full-bleed, opaque `#064E3B` square (verified: `hasAlpha=false`)
and flattens over the same colour as a safety net.

| File | Size | Background | Mark | Purpose |
|---|---|---|---|---|
| `app/apple-icon.png` | 180×180 | full `#064E3B` | 62.8% × 61.7%, centred | iOS / Apple touch icon |
| `public/icons/icon-192.png` | 192×192 | full `#064E3B` | 62.0% × 60.9%, centred | PWA install icon (`any`) |
| `public/icons/icon-512.png` | 512×512 | full `#064E3B` | 62.1% × 61.1%, centred | PWA install + Android splash (`any`) |
| `public/icons/icon-maskable-512.png` | 512×512 | full `#064E3B` | 54.7% × 53.9%, centred | Android adaptive mask (`maskable`) |

The maskable variant wraps the two mark paths in
`translate(32 32) scale(0.88) translate(-32 -32)` around the 64×64 viewBox
centre. The resulting bounding box is ~55% of the canvas — comfortably inside
the central **72% safe zone** — so the circular/squircle Android mask cannot
clip the mark. The two older root files `public/icon-192.png` and
`public/icon-512.png` are legacy copies and are no longer referenced.

`app/manifest.ts` (served by Next.js at `/manifest.webmanifest`) declares:

- `name`: "ASETA — Tabungan Receh & Investasi Otomatis", `short_name`: "ASETA".
- `start_url`: `/dashboard`, `display`: `standalone`.
- `background_color` and `theme_color`: `#064E3B` (deep emerald). Together with
  `icon-512.png` these drive the Android splash screen.
- `icons`: the 192 `any`, 512 `any`, and 512 `maskable` entries above.

There is no `public/manifest.json` / `public/manifest.webmanifest`: the file
convention in `app/` is the single source of truth, so the manifest is never
duplicated. There are also no `loading.tsx` files — the old letter-"A" avatar
box in `components/aseta/top-nav.tsx` was the last placeholder of that kind and
now renders `<AsetaLogo label="Profil ASETA" />`; the dashboard header and the
PWA splash therefore share the same official mark.
