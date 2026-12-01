# PROJECT_STATE — ASETA

> A **fintech gamified** app for automatically saving the "change" from QRIS
> transaction round-ups (Auto Round-Up Investment). The dragon mascot "Aseta"
> evolves as assets accumulate. Stack: **Next.js 16 · React 19 · Tailwind v4 ·
> TypeScript**.

**Build status:** ✅ `tsc` 0 errors · `eslint` 0 errors/0 warnings · `npm run
build` succeeds (static `/`)

---

## ✅ Completed Features

### Transaction list, Evolusi guide & mobile footer polish (2026-12-02)
- [x] `RecentActivity` uses the merchant/transaction name as the title (no more
      "Round-up QRIS · " prefix) with a one-line subtitle: a gold Wallet icon +
      "Setoran langsung" for direct deposits, an emerald Repeat icon + purchase
      and paid amounts for QRIS round-ups; saved amount stays on the right.
- [x] Beranda shows at most 4 rows (`divide-y divide-line/60`, `py-3`); Riwayat
      groups the full list by local day under "Hari Ini" / "Kemarin" /
      "2 Des 2026" headings via `groupActivitiesByDay()`.
- [x] Evolusi's four "Cara Kerja Aseta" items are compact horizontal rows
      (36×36 icon box on the left, title + short body on the right).
- [x] The raw portfolio-figure disclaimer was replaced by one global
      "Mode Simulasi Edukasi" banner in `dashboard.tsx`, and the root now uses
      `pb-28 md:pb-10` so the footer clears the mobile bottom tab bar.
- [x] Final ASETA logo (fractional-circle / round-up geometry) applied through
      the reusable `components/aseta/aseta-logo.tsx` in both headers, with the
      same mark in `app/icon.svg` and a rasterized `app/favicon.ico` fallback —
      no new dependency.

### PWA app icons & splash screen (2026-12-02)
- [x] Rasterized the Fractional Circle mark from `app/icon.svg` with the
      already-installed `sharp` (no new dependency): `app/apple-icon.png`
      (180×180 Apple touch icon), `public/icons/icon-192.png`,
      `public/icons/icon-512.png` and `public/icons/icon-maskable-512.png`.
      Every PNG is opaque with a full-bleed `#064E3B` background; the maskable
      variant scales the mark to ~55% so it stays inside Android's 72% circular
      safe zone. Verified dimensions, alpha channel and mark bounding boxes.
- [x] Rewrote `app/manifest.ts` (served at `/manifest.webmanifest`): name
      "ASETA — Tabungan Receh & Investasi Otomatis", short name ASETA,
      `start_url: /dashboard`, `display: standalone`, `background_color` and
      `theme_color` both `#064E3B`, and the three PNG icons with the correct
      `any` / `maskable` purposes. No `public/manifest.json` exists, so the
      manifest is not duplicated.
- [x] Removed the last leftover letter-"A" placeholder box: the top-nav profile
      avatar now renders `<AsetaLogo label="Profil ASETA" />`, matching the
      dashboard header and the PWA splash artwork. No `loading.tsx` files exist.

### Four distinct dashboard views + landing v2 (2026-11-28)
- [x] Navigation is no longer smooth-scroll on one long page: Beranda, Scan,
      Riwayat and Evolusi switch between separate view components with a short
      `AnimatePresence` transition (respects `prefers-reduced-motion`). Top nav
      and bottom tab bar share the same four destinations.
- [x] Beranda = executive overview (Hero Balance, 4 Quick Actions, 60/40
      Portfolio, LockedGoal, compact mascot summary, up to 4 activities +
      "Lihat semua"). Quick Actions navigate to Scan/Evolusi, deposit manually,
      or focus the goal card.
- [x] Scan = `lg:grid-cols-12` with an interactive camera frame (viewfinder
      brackets, `getUserMedia` start/stop, safe fallback) and the QRIS
      Round-Up panel on the right.
- [x] Riwayat = full mutation log with count/total-saved header, merchant
      search, Semua/7 Hari/30 Hari chips and day-grouped transactions with
      local `HH:mm`.
- [x] Evolusi = Lv 1–10 mascot slider (`/mascot1.gif`…`/mascot10.gif`, default
      at the current level) + XP target, daily mission claims and four compact
      horizontal "Cara Kerja Aseta" rows.
- [x] Landing page restyled for fintech v2: alabaster canvas, Deep Emerald
      hero gradient, Warm Gold accents, real `/mascot3.gif`, three benefit
      cards, simulator, evolution strip and CTA to `/dashboard`.

### Connected `components/aseta/` view — now the only dashboard (2026-11-28)
- [x] `lib/aseta.ts` is a thin adapter: view models (`Merchant`, `Mission`,
      `Activity`) and formatting delegate to `utils/aseta.ts` and
      `types/index.ts`; no domain formula is duplicated and no dependency was
      added.
- [x] The legacy shell (sidebar, Beranda/Scan/Riwayat/Evolusi tab panels,
      onboarding tour, camera/QR scan UI, "Ringkas" duplicate tab) was removed
      from `app/dashboard/page.tsx`. It now renders only
      `components/aseta/dashboard.tsx`, with the guarded `SavingsState` and
      parent handlers; Reset Data, Cairkan Dana and toast remain shared.
- [x] Top nav and bottom tab bar both expose the same four destinations —
      Beranda, Scan, Riwayat, Evolusi — implemented as smooth scrolls to section
      ids in the single view (with `prefers-reduced-motion` fallback). The
      profile badge uses `<AsetaLogo />` instead of a letter placeholder.
- [x] Mascot uses `getMascotLevel(balance).gif` (`/mascot1.gif`…
      `/mascot10.gif`), is tappable for the greet quest, and daily missions are
      claimable through `claimQuest()`.
- [x] QRIS presets can be paid repeatedly (no "Lunas" lock) and are disabled
      with a clear muted style only when the round-up exceeds the remaining
      daily cap or the wallet. The "Sisa limit hari ini" badge opens a compact
      panel for editing the daily cap, saved through `handleSaveDailyCap()`.
      Successful round-ups add XP via `commitSavings()`.
- [x] Locked goal edits the persisted `state.goal` and shows a one-step warning
      before unlocking or withdrawing. Portfolio shows the real 60/40 split,
      real growth snapshots and a rupiah growth difference (or "+4,2% p.a"
      instead of a misleading percentage). Activity rows show date, `HH:mm`,
      purchase, total paid and round-up difference.

### Design Batch 2 — Color Consolidation & Honesty (design-critique round 2, 2026-11-12)
- [x] **Color token consolidation** — a full gold ramp (`--color-gold-50/100/
      200/300/600/700`, same 41° hue as `--color-gold`) now backs every gold
      accent; all `amber-*`, `sky-*`, `blue-*`, `teal-*`, and `orange-*`
      usages were remapped: aura rings/glows (`MascotAura`), level & streak
      badges, gold share bars (dashboard + landing simulator), "Hari Ini"
      icon (gold), wallet icon (sage), preset chips (gold/sage/emerald
      families), chart line & dots (`var(--color-brand)`, no more #0d9488).
- [x] **Toast severity tones** — `showToast(message, tone)` with 'success' /
      'info' / 'error'; the dot colour + border differ per tone and error
      toasts announce with `aria-live="assertive"`.
- [x] **Focus-ring CSS fixed** — `.focus-visible-ring` used Tailwind-only
      `ring`/`ring-color` declarations (invalid plain CSS, ring never
      rendered); replaced with a real `outline`, and both focus styles now
      use `--color-brand` (clears the 3:1 focus-visibility floor that
      #10b981 missed).
- [x] **Honest growth chart** — `buildGrowthSeries()` (fabricated
      "+1.1%/day" curve) deleted; `GrowthChart` shows an explicit empty
      state until ≥2 real `growth` snapshots exist.
- [x] **Evolution strip on landing** — new "Perjalanan Evolusi" section with
      the 4 representative stages, sourced from a new `EVOLUTION_STAGES`
      export in `utils/aseta.ts` (docs previously claimed 3 non-existent
      gifs; the real system is one gif per level, `/mascot{level}.gif`).
- [x] **Uniform tab-title scale** — Beranda/Scan/Riwayat/Evolusi page titles
      all use `text-lg font-black tracking-tight sm:text-xl`.
- Verified visually via Playwright MCP (landing + dashboard at 320px and
  1024px; evolution gifs load, no horizontal overflow).

### Claimable-Mission Visibility Loop (design-critique round 1, 2026-11-12)
- [x] **Mobile claim loop** — the "Misi Harian (n/3)" hero chip now counts
      *done* missions (`missionsDone`, done-or-claimed) instead of claimed-only,
      and lights up gold with a `✨ n siap diklaim` pill when XP is waiting
      (`missionsClaimable`). A gold pulse dot (`.quest-dot-pulse`, respects
      `prefers-reduced-motion`) marks the "Evolusi" item on the mobile bottom
      nav and the desktop sidebar. The first round-up of the day points at the
      claim via the success toast ("… misi ☕ siap diklaim di tab Evolusi").
- [x] **Desktop hero hierarchy** — `TotalAssetsSummary` lost its fake hover
      states (static rows must not imply affordances), the inner panel is
      flattened at `lg:`, the total figure steps up to `lg:text-4xl`, breakdown
      figures demote to `text-muted` at `lg:`, and the hero card body splits
      `lg:grid-cols-[3fr_2fr]` (mascot gets the bigger share; gif is
      `lg:h-36`). The chip's literal `→` was replaced with a `ChevronRight`
      icon (per the coding standard).
- [x] **Missions never dead-end** — `DailyMissions` gained an optional
      `onNavigate` prop; unfinished rows become "Belum selesai · Buka Scan" /
      "· Sapa Aseta" action buttons (touch-target standard kept, full
      `aria-label`/`title`). Wired via `setActiveTab` in both usages.

### Application Core
- [x] **Auto Round-Up** — rounds transactions up to the nearest thousand and
      saves the difference.
- [x] **Hero Mascot Stage** — a large mascot (gif per evolution level) with
      radial glow, sparkle particles, a golden level badge, and an altar with
      golden coins.
- [x] **3 Mascot Evolution Stages** — Egg → Young Aseta → Independent Aseta
      (`getMascotLevel` in `utils/aseta.ts`), with spring `AnimatePresence`
      transitions.
- [x] **Pet Speech Bubble** — random dialogue when the mascot is tapped
      (`PET_LINES`), with a bounce effect.
- [x] **XP Evolution Progress Bar** — `h-6` emerald-teal gradient pill + glossy
      effect (`getXpProgress`), with dynamic "current / next XP" text per level.

### Financial (Fintech-grade)
- [x] **"Total Tabungan & Aset" card** — the invested balance (identical to the
      60/40 allocation base) with return indicator "+Rp… (+4,2% p.a) bulan ini".
      On **mobile** the primary figure moves to the header badge (right of the
      ASETA bar) and the hero card shows only the Tabungan/Dompet/Hari Ini
      breakdown; on desktop (`lg:`) the headline stays inside the hero card.
- [x] **Automatic 60/40 Portfolio Allocation** — split bar 🟡 Emas Digital 60% &
      🟢 Reksadana Pasar Uang 40% (proportional to the actual balance).
- [x] **Statistics Widget** — Hari Ini / Transaksi / Dompet (`gap-3` grid, safe
      font sizes).
- [x] **Daily Cap** — input + an emerald-styled save button.
- [x] **Quick Transaction Presets** — Kopi Kenangan / Indomaret / Makan Siang
      (1 tap).
- [x] **History Tab** — a list of stored transactions (localStorage).

### Advanced Gamification (Track 2)
- [x] **Daily Streak** — a "🔥 N Hari" badge in the header; increases with
      consecutive-day activity and resets after a gap.
- [x] **Daily Quests (Misi Hari Ini)** — 3 interactive checklist items
      (☕ QRIS +100 XP · 🪙 Save ≥Rp5,000 +200 XP · 🐉 Greet Aseta 3× +50 XP) with
      a "Klaim XP" button and an automatic reset each new date. On **mobile**
      this card moves to the **"Evolusi" tab** (below the evolution card) and
      Beranda only needs the shortcut chip `🎯 Misi Harian (n/3) →` that jumps to
      that tab; on **desktop** the quest card stays in the Beranda right column
      and the chip is hidden.
- [x] **Web Audio API SFX** — synthetic sound effects with no mp3 files (immune
      to 404s): `playTapSound`, `playCoinSound`, `playLevelUpSound` (on
      tap/deposit/claim/level up).

### Realistic Financial Behaviour (Track 3)
- [x] **Asset Liquidation Modal** — liquidate Gold/Mutual Funds/All from the
      portfolio back into the main Wallet Balance (with amount validation).
- [x] **7-Day Growth Chart** — a responsive mini SVG line chart (`GrowthChart`).

### Onboarding & UX
- [x] **Interactive Walkthrough / Onboarding Tour** — 4 steps (Hero Mascot →
      Portfolio → XP Bar → Scan Button), `bg-black/75 z-40` backdrop + sharp
      spotlight (`z-55` emerald ring) + modal tooltip (`z-60`) with a mini mascot
      avatar. Status is stored in `localStorage` (`aseta_tour_completed`) and can
      be replayed via the `?` button.
- [x] **Hydration Safety** — every localStorage-based render is guarded by
      `isMounted` (via `useSyncExternalStore`) → no hydration mismatches.
- [x] **Mobile Frame + Bottom Navbar** — `max-w-md` container, a single fixed
      glassmorphism navbar (no double tabs), `pb-28` so content is not covered.

---

### Visual Polish & Micro-Interactions (Latest)
- [x] **Hero Stage Parallax Tilt** — `TiltStage` in `HeroMascot3D` tilts the
      entire stage content following the cursor (`perspective: 900` + spring).
- [x] **Interactive Aseta Egg** — a "breathing" animation (CSS), a shake on
      click, and a "chirp" SFX (`playEggChirpSound`) from `utils/sound.ts`.
- [x] **Simulator Allocation Bar** — a mini Emas Digital 60% / Reksadana 40%
      strip that follows the round-up value in real time.
- [x] **Mascot Tap Micro-interaction** — `whileTap` scale-95, CSS bounce
      `animate-mascot-tap`, and a floating "+50 XP" particle on every tap.
- [x] **Savings Projection Widget** — a daily compound-interest calculator
      (Rp5,000–Rp50,000/day) with 1/3/5-year estimates @ +4.2% p.a; the "hasil"
      subtext subtracts cumulative deposits `daily × 365 × years`.
- [x] **Centralised Audio** — all Web Audio API SFX moved to `utils/sound.ts`
      (shared by the landing page and the dashboard).

### Responsive Layout (Latest)
- [x] **2-column desktop grid** — `lg:grid-cols-12`: left column 7 (mascot hero
      card + total assets + Portfolio Allocation), right column 5 (Misi Hari Ini
      → Proyeksi Tabungan → Batas Harian). Misi Hari Ini appears in the right
      column only at `lg:` (on mobile it moves to the "Evolusi" tab plus a
      shortcut chip).
- [x] **Cards extracted to `components/dashboard/`** —
      `TotalAssetsSummary`, `PortfolioAllocation`, `SavingsProjection`,
      `AnalyticsTabs`, `QuickTransactions`, `DailyMissions`, `DailyLimit`,
      `GrowthChart`. `app/dashboard/page.tsx` now only holds state, mascot
      animation, camera/QR, modals, and the tour.
- [x] **2-tab analytics widget (mobile)** — "Portofolio" and "Proyeksi" merged
      into a single tab card so the main feed does not require much scrolling.
- [x] **Responsive, animated growth chart** — `GrowthChart` uses
      `viewBox` 320×104 + `preserveAspectRatio="xMidYMid meet"` with an `aspect`
      of the same ratio (uniform scale, no distortion/letterbox/overflow from
      320px to desktop). Every `d` coordinate, curve height, and grid line is
      computed from the `series` prop (no static numbers); a Catmull-Rom curve
      with 18% headroom keeps the trend off the edges. Axis labels moved to HTML
      so font sizes scale via breakpoints and are never clipped. Animation: the
      line draws in (`pathLength=1` → `stroke-dashoffset`), the area fades in, an
      end-point halo, and `transition d/cx/cy 500ms` when data changes — all pure
      CSS (SSR-safe, no hydration mismatch) with a `prefers-reduced-motion` guard.
      The gradient `id` uses `useId()` because 2 instances are live in the DOM at
      once.
- [x] **Interactive chart points** — every `growthSeries` point is clickable/tappable
      (local `selectedIndex` state). Hit areas are **full-height `rect` columns**
      (not small circles): tap zones split at the midpoint between adjacent
      points so they never overlap, and stay ≥ the 44×44 reference at a 320px
      viewport (measured 36.7×75.4px ≈ 2770px² after accounting for the
      `px-4` + `p-5` + `p-3` padding). The detail card shows the period, the exact
      figure (`Rp…`), and the %/Rp change from the previous period; it uses normal
      flow (not `absolute` over the chart) so it cannot possibly be clipped on a
      narrow screen, with a pointer notch clamped to the active point. Keyboard
      support: `←/→/Home/End` move between points, `Esc` closes; a single tab stop
      for the whole group, with `role="status" aria-live="polite"` on the card.
      The SVG deliberately does **not** use `role="img"` (that would hide the
      interactive points from screen readers); decorative layers use `aria-hidden`.
- [x] **`growth` data caveat** — `growth` is appended **per transaction**
      (`page.tsx` `handleQuickSave`/quest/liquidate), not per day, and stores no
      timestamp. That is why the default point labels use "Periode N" rather than
      dates. `GrowthChart` accepts an optional `labels?: readonly string[]` prop so
      real dates can be supplied later without changing the component. The
      "Pertumbuhan Aset · 7 Hari" header in `PortfolioAllocation` still says
      "Hari" — it should be aligned if accuracy matters.
- [x] **Quick Transactions moved to the "Scan" tab** — this card is REMOVED from
      the **Beranda** feed at every breakpoint (mobile & desktop) so the right
      column focuses on missions, projection, and the daily limit. Quick-deposit
      actions remain available in the "Scan" tab (`QuickTransactions`, label
      "Bayar"), so `handleQuickSave` and `QUICK_PRESETS` stay in use.
- [x] **Daily Limit becomes an accordion on mobile** — closed by default, with
      the usage summary still visible in the header.
- [x] **Validated daily-limit input** — `maxLength={8}`, digits only, clamped by
      `clampDailyCap()`; it never overflows the card.

## 📋 Next Tasks (Roadmap)

### High Priority
- [ ] **Persist the streak on mount** — make sure the streak is computed and
      displayed correctly even before the first transaction of the day (it
      currently only increments via `commitSavings`).
- [ ] **Automatic daily quest reset on mount** — call the date-based reset when
      the component mounts (not only on deposit) so the checklist is accurate
      every day.
- [ ] **Broken-streak notification** — a friendly toast/warning if the user
      misses a day.

### Medium Priority
- [ ] **Real growth history** — store daily `growth` snapshots (not just on
      transactions) so the 7-day chart is more accurate.
- [ ] **Level-up confetti animation** — extend the visual effect when the mascot
      evolves (level up).
- [ ] **Accessibility** — ensure every interactive element has an ARIA label and
      keyboard focus.

### Low Priority / Exploration
- [ ] **Unit tests** — add tests for `utils/aseta.ts` (round-up, level, XP).
- [ ] **Re-run onboarding after a feature update** — tour versioning
      (`aseta_tour_v2`).
- [ ] **Dynamic gold price & return** — source it from simulated data/API rather
      than constants.

---

## 🗂️ Context Files
- `.agents/rules/aseta-coding-standards.md` — the mandatory coding standard and
  project rules (primary source of truth).
- `skills-lock.json` — skill registry (source + hash per installed skill).
- `PROJECT_STATE.md` — this document (progress & roadmap).
- `docs/architecture.md` — architecture, data model, and domain constants
  (verified against the code).
- `AGENTS.md` — agent context summary (below the nextjs-agent-rules block).
- `opencode.json` — the list of instructions loaded by the agent.
