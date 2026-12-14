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
│   ├── page.tsx             # Landing v2 (server component): Deep Emerald hero +
│                            #   /mascot3.gif, 3 benefit cards, simulator, CTA
│   ├── globals.css          # Tailwind v4 (@import "tailwindcss") + @theme tokens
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
  renders the self-contained `HeroMascot3D` and `QrisRoundUpSimulator`.

---

## 2. Component Roles & Data Flow

### `app/page.tsx` (Landing v2)

- Renders the header, a Deep Emerald hero panel with the `/mascot3.gif` dragon
  and CTA to `/dashboard`, three benefit cards, `QrisRoundUpSimulator`, the
  "Cara kerja" card, the evolution strip, a final CTA and the footer.
- Holds no application state — all state lives in the simulator child.
- `HeroMascot3D` remains available (egg fallback / optional Spline) but is not
  mounted on the landing page in v2.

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
  `roundUp = calculateRoundUp(amount)` and `xpGain = Math.round(roundUp /
  XP_PER_RUPIAH)`.
- Below "Total jadi setelah dibulatkan" there is a mini 60/40 allocation bar
  (`goldShare = roundUp * 0.6`, `reksaShare` = the remainder) that updates in
  real time.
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

### Beranda tab layout (legacy, no longer rendered)

Main grid `grid grid-cols-1 items-start gap-6 lg:grid-cols-12` with **two column
wrappers** (not per-card auto-placement) so each column's height follows its own
content and no dangling whitespace appears:

| | Mobile (single column) | Desktop `lg:` |
|---|---|---|
| Left column (`lg:col-span-7`) | mascot hero card (mascot stage → asset breakdown (the primary figure lives in the header badge) → XP bar → "Misi Harian (n/3)" chip `lg:hidden`), then the 2-tab analytics widget, then "Kantong Tujuan" (`LockedGoalCard`) | mascot hero card (card body split into 2 inner columns **weighted `lg:grid-cols-[3fr_2fr]`**: mascot stage (with the gif at `lg:h-36`) \| asset summary + XP, no chip), then Portfolio Allocation, then "Kantong Tujuan" (`LockedGoalCard`) |

The mobile bar (`header` `md:hidden`) carries the logo + "ASETA" on the left
and the **Total Tabungan** badge on the right (`text-[10px] text-muted` label
above a `text-sm font-semibold tabular-nums text-forest` figure). That badge is
where the primary figure lives on mobile, so `TotalAssetsSummary` hides its own
figure block below `lg`. Both read from the same `investedPortion` (the portfolio
balance), so mobile and desktop can never display different numbers, and the
headline always matches the amount split 60/40 by `PortfolioAllocation`. The
wallet is a separate breakdown row — the source of transactions, not invested
assets. The bar is a compact one-row `h-14`. At `lg:` the mobile header is not
rendered at all (the sticky, scrollable `md:flex` sidebar, `w-56`, takes over)
and the hero card shows the "Total Tabungan & Aset" headline again as normal.

Sidebar and container sizing are tuned for 1366×768 laptops: the desktop
sidebar is `w-56`, every tab `main` uses `px-4` on mobile and `px-5` at `md:`,
with `pt-4` and `pb-24` on mobile (`md:pb-4` when the bottom nav is gone). Card
internals tighten at `lg:` (`lg:p-4`, `lg:gap-2`/`lg:gap-3`) while the two column
wrappers keep the mandatory `gap-6` spacing.

| Right column (`lg:col-span-5`) | Misi Hari Ini (`hidden lg:block`) → Batas Harian (closed accordion) | Misi Hari Ini (`hidden lg:block`) → Proyeksi Tabungan → Batas Harian (fully open) |

The **Transaksi Cepat** card has been removed entirely from the Beranda feed at
every screen size (mobile & desktop); the right column now focuses on missions,
projection, and the daily limit. Quick-deposit actions remain available in the
"Scan" tab, which uses `QuickTransactions` with the "Bayar" label — so
`handleQuickSave()` and `QUICK_PRESETS` stay in use and the component is not
imported needlessly.

The **Misi Hari Ini** relocation is mobile-specific (`< lg`):

- **Mobile** — the quest card is hidden from the Beranda feed
  (`hidden lg:block`), moves to the "Evolusi" tab, and is reached via the
  interactive chip `🎯 Misi Harian (n/3)` below the XP bar in the mascot hero
  card. Pressing the chip calls `setActiveTab('evolve')` so the user jumps
  straight to the quest list to claim XP. The `n` counter counts quests that
  are **done (whether claimed or not)** — `missionsDone` — while a separate
  `missionsClaimable` derivation (done but unclaimed) lights the chip up in
  gold (`border-gold/60 bg-gold/10`) and swaps the `ChevronRight` icon for a
  gold pill `✨ n siap diklaim`. Both derive from quest status guarded by
  `isMounted`. When a quest is claimable, a small **gold pulse dot**
  (`.quest-dot-pulse` keyframe in `globals.css`, disabled under
  `prefers-reduced-motion`) also appears on the "Evolusi" item in the mobile
  bottom nav and the desktop sidebar. The first successful round-up of the
  day additionally points at the claim via the success toast:
  "Berhasil! +Rp… — misi ☕ siap diklaim di tab Evolusi".
- **Desktop `lg:`** — the original layout is preserved: the quest card stays
  visible in the Beranda right column, the chip is hidden (`lg:hidden`), and the
  quest slot in the "Evolusi" tab is hidden too so nothing is duplicated.

### Scan tab layout

The Scan tab uses its own 12-column grid with two wrapper columns:
`lg:col-span-5` holds the "Scan QRIS" card (compact `h-56` / `sm:h-64` camera
frame with thin corner-bracket viewfinder accents), and `lg:col-span-7` holds
`QuickTransactions` ("Preset Belanja", button label "Bayar") plus the manual
entry card (button label "Bayar & Tabung"). Mobile stacks the two columns in the
same order. No new route or state is involved — the camera flow is unchanged.

### Active layout — four genuinely distinct views (`components/aseta/`)

`app/dashboard/page.tsx` renders `components/aseta/dashboard.tsx` as its only
view. The top nav and bottom tab bar expose the same four destinations —
**Beranda, Scan, Riwayat, Evolusi** — and `active` selects a different view
component (not a section of one long page). `AnimatePresence mode="wait"` gives
a short enter/exit transition, disabled under `prefers-reduced-motion`.

| Tab | Component | Contents |
|---|---|---|
| Beranda | `home-view.tsx` | Hero Balance, 4 Quick Actions, PortfolioCard (60/40), LockedGoal, compact MascotSummary and up to 4 recent activities with "Lihat semua" → Riwayat. Quick Actions navigate to Scan/Evolusi, trigger a manual deposit, or focus the goal card. |
| Scan | `scan-view.tsx` | `lg:grid-cols-12`: left (5) camera frame with viewfinder brackets, `getUserMedia` start/stop and a safe fallback when permission/API is missing; right (7) `QrisRoundUp` with presets, manual amount and the daily-cap panel. Camera preview is simulation only — no real QR transaction. |
| Riwayat | `history-view.tsx` | Summary cards (transaction count + total saved), merchant search, "Semua / 7 Hari / 30 Hari" chips and the full transaction list grouped under local-day headings. "Now" is filled by an effect so render stays pure and is passed to the list as `now`. |
| Evolusi | `evolve-view.tsx` | `lg:grid-cols-12`: left (5) mascot stage with an Lv 1–10 slider (`/mascot1.gif`…`/mascot10.gif`, default = current level) and XP target; right (7) daily missions with claim buttons and 4 compact horizontal "Cara Kerja Aseta" rows. |

Shared rules:

- `components/aseta/dashboard.tsx` receives the fully `isMounted`-guarded
  `SavingsState` plus parent handlers — it holds no financial state of its own.
- `lib/aseta.ts` adapts that state into view models (`Mission`, `Activity`,
  `Merchant`, quest rewards) and re-exports formatting; every formula still
  delegates to `utils/aseta.ts` (`calculateRoundUp`, `getMascotLevel`,
  `getXpProgress`, `formatRupiah`, `goalProgress`, `clampGoalTarget`,
  `GREET_TAP_TARGET`).
- Mascot gifs come from `getMascotLevel(balance).gif` and
  `mascotInfoForLevel(level).gif` (Lv 1–10). Claim buttons call `claimQuest()`.
- QRIS presets and manual amounts use `calculateRoundUp()` with the same
  daily-cap and wallet guards; presets can be paid repeatedly and are disabled
  (muted) only when the round-up exceeds the remaining cap or the wallet. The
  "Sisa limit hari ini" badge opens a compact panel that edits `state.dailyCap`
  through `handleSaveDailyCap()`. XP is added by `commitSavings()` (balance is XP).
- `PortfolioCard` plots only real `growth` snapshots, splits `balance` 60/40
  with `Math.round(balance * 0.6)`, and shows a rupiah growth difference only
  when at least two snapshots exist; below that the badge is hidden (no
  fallback percentage). `RecentActivity` renders compact two-line
  rows: merchant/transaction name as the title, then local `HH:mm` plus either
  "Setoran langsung" (direct deposit, gold Wallet icon) or the purchase and
  paid amounts (QRIS round-up, emerald Repeat icon), with the saved amount on
  the right. `limit = 4` on Beranda with hairline dividers and `py-3`;
  `limit = 0` in Riwayat buckets the full list by local day via
  `groupActivitiesByDay()` under "Hari Ini" / "Kemarin" / "2 Des 2026" headings.
- `components/aseta/dashboard.tsx` hosts one global simulation banner below
  `<main>` ("Mode Simulasi Edukasi …") so every tab shares a single disclaimer;
  the root reserves `pb-28 md:pb-10` to clear the fixed bottom tab bar.
- The Reset Data and Cairkan Dana modals and the toast remain in `page.tsx`
  outside the views, so all actions share them.

### Landing page — fintech v2 (`app/page.tsx`)

Alabaster (`--color-ivory`) canvas, a Deep Emerald hero panel
(`bg-linear-to-br from-brand-dark via-brand to-brand`), Warm Gold accents and
the real `/mascot3.gif` dragon. Three short benefit cards, the interactive
round-up simulator, the 3-step walkthrough, the 4-stage evolution strip and a
final CTA all link to `/dashboard`. The server component renders no app state.

### Mission rows are never dead ends

`DailyMissions` accepts an optional **`onNavigate?: (tab: 'scan' | 'home') => void`**
(the page passes `setActiveTab`). While a quest is not done, its passive
"Belum selesai" pill becomes a compact action button — "Belum selesai ·
Buka Scan" for the ☕ QRIS and 🪙 deposit quests (`onNavigate('scan')`), and
"Belum selesai · Sapa Aseta" for the 🐉 greet quest (`onNavigate('home')`).
Buttons keep the `min-h-11 sm:min-h-0` touch-target standard and carry a full
`aria-label`/`title` describing where the action leads.

### "Evolusi & Panduan" tab layout (`components/EvolveGuideView.tsx`)

Grid `grid grid-cols-1 items-start gap-6 lg:grid-cols-12`. The "Misi Hari Ini"
card is injected through a **`missions?: ReactNode` slot** from
`app/dashboard/page.tsx` wrapped in `lg:hidden`, which keeps this view purely
presentational — it never touches state and only shows quests on mobile. The
preview slider receives `currentLevel` from the dashboard balance and starts
there; it only diverges once the user moves the slider (`previewLevel` state).
The walkthrough uses the `±4,2%` symbol.

| | Mobile | Desktop `lg:` |
|---|---|---|
| Evolution card (`LevelShowcase`) | row 1 | left column `lg:col-span-5` |
| Misi Hari Ini card (`missions` slot) | row 2, directly below the evolution card | hidden (`lg:hidden`) |
| "Cara Kerja Aseta" walkthrough | row 3 | right column `lg:col-span-7`, card `sm:grid-cols-2` |

Breakpoint-specific cards are wrapped in `<div className="hidden lg:block">` /
`lg:hidden` rather than stacking `hidden` with `flex` on the same element.

---

## 3. Data Model

### `SavingsState` (`types/index.ts`)

| Field | Type | Default (`INITIAL_STATE`) | Notes |
|---|---|---|---|
| `balance` | number | `0` | Total savings **and the mascot's cumulative XP** |
| `dailyCap` | number | `20000` | Daily round-up ceiling (`MAX_DAILY_CAP` = 10,000,000) |
| `todaySavings` | number | `0` | Today's accumulated round-up |
| `history` | `Transaction[]` | `[]` | Max **50** most recent entries (index 0 = newest) |
| `walletBalance` | number | `2500000` | Simulated wallet balance |
| `streak` | number | `0` | Consecutive days |
| `lastActiveDate` | string | `''` | `YYYY-MM-DD` of last activity |
| `quests` | `QuestState` | see below | Daily quests |
| `growth` | number[] | `[]` | `balance` snapshots, max **7** entries |
| `goal` | `SavingsGoal` | `{ name: 'Perbaikan LCD HP', target: 350000, locked: true }` | Locked goal pocket ("Kantong Tujuan"). Progress is derived from `balance`; no separate allocation |

### `QuestState`

`date` (`YYYY-MM-DD` of the last reset), `qrisDone`, `qrisClaimed`,
`depositClaimed`, `greetCount`, `greetClaimed` — default `false`/`0`/`''`.
Note: `depositDone` is **not stored** — it is derived at render time from
`todaySavings >= 5000`; `greetDone` from `greetCount >= 3`.

### `Transaction`

`id` (string from `Date.now()`), `merchantName`, `originalAmount`,
`roundedAmount` (= original + roundUp), `savingsAmount` (= roundUp),
`timestamp` (ISO), `date` (`toLocaleDateString('id-ID')`). `lib/aseta.ts`
derives a local `HH:mm` and a `YYYY-MM-DD` day bucket from `timestamp`;
entries with an unparseable timestamp fall back to `date` alone.

### localStorage keys

| Key | Value | Purpose |
|---|---|---|
| `aseta-savings-state` | JSON `SavingsState` | Main application state |
| `aseta_last_active_date` | `YYYY-MM-DD` | Triggers the automatic daily reset on mount |
| `aseta_tour_completed` | `'1'` | Marks the onboarding tour as finished |

### `normalizeState(parsed)` & migration rules

Called only after `isValidSavingsState()` passes (required: `balance`,
`dailyCap`, `todaySavings` are numbers and `history` is an array).
Normalization steps:

1. `{ ...INITIAL_STATE, ...parsed }` — new fields absent from old data
   **automatically get their default** from `INITIAL_STATE` (safe forward
   migration).
2. Numbers normalized via `num(v, fallback)` (must be `number` +
   `Number.isFinite`), then `Math.max(0, …)` for `balance`, `dailyCap`,
   `todaySavings`, `walletBalance`.
3. `quests: { ...INITIAL_STATE.quests, ...parsed.quests }` — merged field by
   field.
4. `growth`: if an array → each element forced ≥ 0 then `.slice(-7)`; if not an
   array → `[]`.
5. `history`: if an array, used as-is, otherwise `[]`. `streak`:
   `Math.max(0, Math.floor(...))`. `lastActiveDate`: if a string it is used,
   otherwise `''`. `goal`: `normalizeGoal(parsed.goal)` — name trimmed to
   `MAX_GOAL_NAME_LENGTH` (falls back to `DEFAULT_GOAL_NAME` when blank), target
   clamped by `clampGoalTarget()`, `locked` coerced to a boolean (default `true`).
6. Corrupt JSON / blocked localStorage → straight to `INITIAL_STATE` without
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
- `getMascotLevel(balance)`: balance is floored and forced ≥ 0; the level
  starts at 1 and rises while `balance >= LEVEL_CUMULATIVE[level-1]` (max Lv
  10).
- `getXpProgress(balance)`: `current = balance - LEVEL_CUMULATIVE[level-2]`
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

- **In the dashboard, `balance` IS the XP** — every round-up and quest reward
  increases `balance` directly, so the mascot level rises from that same
  balance.
- Landing simulator: `XP_PER_RUPIAH = 10` →
  `xpGain = Math.round(roundUp / 10)` (10 rupiah of round-up = 1 XP). This
  simulator does not affect the dashboard.

### Round-up — `calculateRoundUp(amount)`

- Guard: if `!Number.isFinite(amount) || amount <= 0` → `0`.
- `remainder = Math.floor(amount) % 5000`; `remainder === 0` → `0`, otherwise
  `5000 - remainder` (rounded up to the nearest Rp5,000 multiple).
- Amounts already an exact 5000 multiple → 0 round-up (rejected with a toast).
- Simulator: `ROUND_UP_BASE = 5000`, slider Rp1,000–Rp100,000 (step 100),
  default Rp18,200 (`DEFAULT_AMOUNT`).

### Kantong Tujuan (locked goal) — `utils/aseta.ts`

- Constants: `DEFAULT_GOAL_NAME = 'Perbaikan LCD HP'`,
  `DEFAULT_GOAL_TARGET = 350_000`, `MIN_GOAL_TARGET = 10_000`,
  `MAX_GOAL_TARGET = 100_000_000`, `MAX_GOAL_NAME_LENGTH = 40`.
- `clampGoalTarget(v)` clamps to `[MIN_GOAL_TARGET, MAX_GOAL_TARGET]`; a
  non-finite input falls back to `DEFAULT_GOAL_TARGET`.
- `goalProgress(collected, target)` → `{ saved, remaining, percent, reached }`.
  `saved` is capped at the target, so the bar never passes 100%.
- **Progress is derived from `balance`** (the same figure the 60/40 split uses) —
  the pocket moves no money, so the portfolio split stays untouched.
- Locking is UI-only positive friction: `Cairkan Dana` and the `Kunci Kantong`
  toggle both open a one-step warning panel before `locked` becomes `false`.
  Default is `locked: true`, and `handleReset()` restores the default object.

### 60/40 portfolio split & returns — dashboard

- `goldValue = Math.round(balance * 0.6)` (Emas Digital),
  `reksaValue = balance - goldValue` (Reksadana Pasar Uang). Liquidation
  (`handleLiquidate`) uses the same gold-share formula.
- Monthly return: `monthlyReturn = Math.round((balance * 0.042) / 12)`, shown in
  the UI with the label **"+4.2% p.a"**.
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

Every mascot tap in the dashboard also spawns a floating "+50 XP" particle
(`xpBurstId` used as the `key`, one-shot Framer Motion animation).

### Touch targets & micro-interactions

- Compact buttons (presets, "Klaim XP", "Cairkan Dana", "Simpan", "Bayar") use
  `min-h-11 sm:min-h-0` → touch height ≥ 44px on mobile, restored automatically
  on desktop. Labels use text only — **never a literal arrow** (neither `->`
  nor `→`) anywhere.
- The mobile bottom nav (`md:hidden fixed bottom-0`) gives all four tab buttons
  `min-h-11` and pads the row with
  `pb-[max(0.375rem,env(safe-area-inset-bottom))]`; the dashboard root reserves
  `pb-28 md:pb-10` so the last transaction row and the global simulation banner
  clear the nav on tall 6.7-inch phones.
- The "Batas Harian" input uses `type="text" inputMode="numeric"`, non-digit
  filtering and `clampDailyCap()`. Its displayed value is grouped with
  Indonesian separators (`20.000`), so `maxLength` uses the formatted length of
  `MAX_DAILY_CAP` (10 chars) while the parent state stays a clean number.
  Browsers ignore `maxLength` on `type="number"`, which is why `text` was chosen.
- Sliders (`input[type=range]`) use `h-11 sm:h-5` so their hit area is
  adequate on touch screens.
- Primary action buttons use `transition-all duration-200 active:scale-95`; cards
  use `shadow-sm` + `hover:shadow-md`.

A claim is only valid when the quest is complete and not yet claimed; the reward
directly increases `balance` and pushes to `growth`, then sets the matching
`*Claimed` flag. All flags reset automatically when `quests.date` ≠ today.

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
