# PROJECT_STATE — ASETA

> A **fintech gamified** app for automatically saving the "change" from QRIS
> transaction round-ups (Auto Round-Up Investment). The dragon mascot "Aseta"
> evolves as assets accumulate. Stack: **Next.js 16 · React 19 · Tailwind v4 ·
> TypeScript**.

**Build status:** ✅ `npm run check` (typecheck + lint + build) — 0 errors /
0 warnings; `next build` emits 8 static pages (including `/` and `/dashboard`)

---

## ✅ Completed Features

### Android packaging with Capacitor 9 (2026-12-29)
- [x] **Environment & versions:** Node v24.22.2 / npm 11.19.1 → Capacitor
      **9** pinned packages (`@capacitor/core`/`cli`/`android` 9.2.1,
      `@capacitor/app` 9.0.3, `@capacitor/haptics` 9.0.0, `@capacitor/keyboard`
      9.0.0, `@capacitor/splash-screen` 9.0.3, `@capacitor/preferences` 9.0.3);
      Android project targets JDK 21, `targetSdk 37`, `minSdk 26`. No other
      runtime dependency added; `package-lock.json` changed only by the required
      Capacitor installation.
- [x] **Static export:** `next.config.ts` sets `output: "export"`,
      `images: { unoptimized: true }`, `trailingSlash: true`, keeping
      `experimental.agentFeedback` and the Turbopack CSS rule. Next 16 rejects
      PPR/cacheComponents with static export, so `cacheComponents` and
      `partialPrefetching` were removed. `app/manifest.ts` keeps
      `/manifest.webmanifest` with `dynamic = "force-static"`. `npm run build`
      emits `out/` with 8 static routes.
- [x] **Capacitor & Android:** `capacitor.config.ts` uses appId `id.aseta.app`,
      appName `ASETA`, webDir `out`, `server.androidScheme: 'https'` (keeps
      `crypto.subtle` available for PIN SHA-256), `plugins.SystemBars`
      (`insetsHandling: 'css'`, `initialViewportFitValueHint: 'cover'`,
      `style: 'DARK'`) and `plugins.SplashScreen`
      (`backgroundColor: '#0F5C46'`, `launchAutoHide: false`). The Capacitor
      manifest keeps `INTERNET` and adds `android.permission.CAMERA` plus
      `uses-feature android.hardware.camera` (`required="false"`) for the Scan
      QRIS viewfinder. No deprecated StatusBar/Keyboard APIs or
      `Keyboard.resizeOnFullScreen`. `android/` was generated with
      `npx cap add android` + `npx cap sync android` (5 plugins); Gradle was not
      run locally.
- [x] **Native shell:** `lib/native.ts` wraps every plugin in
      `Capacitor.isNativePlatform()` + `try/catch`: Android hardware back
      hierarchy (receipt → liquidation step → deposit/reset → Locked Goal →
      settings PIN sheet → home from subviews → `App.exitApp()`), haptics
      (QRIS pay, manual deposit, XP claim, lock/unlock goal, liquidation
      success, wrong PIN), `initNativeShell()` (splash hide with 800 ms safety
      retry), per-screen system-bar tone (`SystemBarsStyle.Dark` light icons
      while Scan QRIS is active, `SystemBarsStyle.Light` dark icons on all
      light tabs), and best-effort Preferences mirror/restore (restore only
      when `localStorage` is empty; `localStorage` stays the synchronous source
      of truth).
- [x] **Mobile polish:** `app/globals.css` adds `overscroll-behavior: none`,
      chrome-only `user-select: none` (inputs, receipt references and activity
      text stay selectable), safe-area helpers using
      `var(--safe-area-inset-top, env(safe-area-inset-top, 0px))` /
      `var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))` wired
      into TopNav, BottomTabBar, BottomSheet, DepositModal, LockedGoal, the
      dashboard frame, toast and landing shell, plus `.sheet-safe` max-height
      scrolling so inputs and the PIN keypad remain reachable above the virtual
      keyboard.
- [x] **CI:** `.github/workflows/android-apk.yml` builds a debug APK on
      `ubuntu-latest` for `workflow_dispatch` and pushes to `main` (Node 24,
      npm cache, Temurin Java 21, `android-actions/setup-android@v4` plus
      `sdkmanager "platforms;android-37"` for compileSdk 37, `npm ci`,
      `npm run build`, `npx cap sync android`,
      `chmod +x gradlew && ./gradlew assembleDebug`, upload `app-debug.apk`).
      Comments explain signed release APKs via GitHub
      Secrets and note Capacitor 9 enables R8 minification by default in
      release builds (test on a physical device first).
- [x] **GIF optimization:** skipped — `gif2webp`, `cwebp` and `ffmpeg` are not
      installed; `public/mascot1..10.gif` remain untouched.
- [x] **Verification:** `tests/unit/native.test.ts` (4 web-fallback tests);
      Vitest **165 pass, 0 fail, 2 todo (167 tests, 8 files)**; Playwright
      **14 pass, 0 fail, 1 skipped fixme**; `npm run check` 0 errors /
      0 warnings; `npx cap doctor` reports Android looking great with a warning
      that npm blocked the install script for transitive `unrs-resolver@1.12.2`
      (Capacitor plugins are unaffected); 320×720 overflow audit and 7
      screenshots at 390×844 remain clean with zero console/page errors.
      Test-only stabilization on 8 GB Windows: Vitest `testTimeout: 15s`,
      RTL `asyncUtilTimeout: 5s`, mobile-audit seed handles `trailingSlash`
      `/dashboard/` and waits for hydration; no assertions removed or weakened.

### Bank-grade e-wallet extension (2026-12-29)
- [x] **Model, migration & helpers:** `types/index.ts` gained optional
      `referenceId`, liquidation payout metadata, `payoutDestinations`, and
      `pinConfig`. `lib/state.ts` is the single source for `INITIAL_STATE`,
      `normalizeState` (legacy pocket/`totalXp` migration, safe sanitization),
      `sanitizeHistory`/`sanitizeQuests`/`normalizeGoal`, and atomic
      `validateImportedState`. `utils/pin.ts` (SHA-256 + FNV fallback with
      `algo` marker + disclaimer), `utils/clipboard.ts` (honest copy +
      `safeStorageSet`), `utils/backup.ts` (JSON export/import + BOM CSV with
      quote doubling and formula-prefix neutralization), and
      `utils/aseta.ts` helpers (`referenceIdForTransaction` deterministic WIB
      `AST-YYYYMMDD-…`, account sanitize/mask, `computeLiquidationSplit`).
      All `localStorage.setItem` calls are guarded.
- [x] **Receipt detail sheet:** new `components/aseta/receipt-sheet.tsx` opened
      from Beranda/Riwayat rows and after QRIS/liquidation success; factual
      status/amount/reference/WIB time/type/merchant/destination/asset split/XP/
      admin `Rp0`/simulation note; copy reference or summary with failure
      state; safe fallbacks for legacy rows.
- [x] **Liquidation review flow:** `components/aseta/liquidate-sheet.tsx`
      replaces the old modal with Step 1 detail (source radios, amount draft,
      clamped split, saved/manual destination + optional save), Step 2 review
      (split, destination, admin `Rp0`, total, `Mode Simulasi`, XP warning,
      `Konfirmasi Pencairan`), optional Step 3 PIN (`pin-pad.tsx` keypad +
      keyboard, ref lock, shake), and success step (`Berhasil dicairkan`, ref,
      `Lihat Resi`, `Salin Ringkasan`, `Selesai`). `executeLiquidation`
      re-validates latest pockets under lock and preserves `totalXp`; Locked
      Goal unlock also requires PIN when enabled.
- [x] **Settings & backup:** `components/aseta/settings-view.tsx` hosted via
      TopNav `Pengaturan` (44×44, Back returns; tab bar hidden on Scan and
      Pengaturan). Sections: live daily cap editor, PIN create/change/disable
      with old-PIN verification + disclaimer, saved destinations
      (add/validate/dedupe/mask/delete), JSON/CSV export, atomic JSON import
      (input reset + inline errors + cap draft sync), About/Simulasi, and
      Reset Data moved here with 2-step confirm.
- [x] **QRIS Undo & sheets:** Scan shows the newest QRIS card with `Lihat Resi`
      and one-shot `Batalkan QRIS Terakhir` (valid only for newest QRIS with
      covered pocket deltas; restores pockets, balance, `totalXp`, wallet,
      `todaySavings` WIB-aware floored at 0, growth deduped; auto-disables after
      undo or newer action). New shared `bottom-sheet.tsx` (handle swipe-down
      >80px only on handle, `touch-action: none`, backdrop, scroll lock) and
      hardened `use-modal-a11y.ts` (ref-counted scroll/focus, safe restore).
- [x] **Verification:** `npm run check` 0 errors / 0 warnings; Vitest
      **161 pass, 0 fail, 2 todo (163 tests, 7 files)**; Playwright
      **14 pass, 1 skipped fixme** (new `features.spec.ts` 5 + `mobile-audit.spec.ts`
      1); `utils/aseta.ts` coverage **100% statements/branches/functions/lines**;
      320×720 overflow audit clean for Scan, Pengaturan, receipt, liquidation
      step 1/2, PIN; 7 screenshots in `tmp/ui-audit/` at 390×844; zero
      console/page errors.

### Bug-audit remediation — Batches 1–4 (2026-12-29)
- [x] **Batch 1 — state/domain hardening:** `SavingsState` now stores dual
      pockets (`goldBalance`, `mutualFundBalance`), cumulative `totalXp`, and
      liquidation asset detail; `splitGoldFund()` splits real savings 60/40
      while conserving every Rupiah (`mutualFund = total - gold`). Legacy
      single-balance localStorage migrates safely with `totalXp = balance` and
      Rp1-safe pockets; corrupt history/quests/goal data is sanitized; ids use
      `crypto.randomUUID()` with fallback; `goalProgress` is finite-safe; QRIS
      sub-rupiah amounts (`"0.40"`) are rejected; dead `stageForLevel` branch
      removed.
- [x] **Batch 2 — atomic actions:** QRIS pay, manual deposit, mission claim,
      liquidation, and mascot tap use a synchronous `useRef` in-flight lock plus
      latest-state validation (`stateRef`/`applyState`/`tryLock`). Side effects
      (toast, confetti, SFX, level-up) fire once only after a validated commit;
      mission claims add only `totalXp` (no balance/pocket change).
- [x] **Batch 3 — UX & accessibility:** new `deposit-modal.tsx` free-nominal
      Setor Manual form (string draft, digits-only sanitization, Enter submit,
      error reset, validation); three-mode liquidation modal (`Emas Digital` /
      `Reksadana` / `Keduanya`, Rp0 options disabled); goal draft string with
      submit-only validation and delete empty state (later revised to start
      from `goal: null` with a manual create form); daily-cap draft no snap-back;
      44×44 Back button in sub-screens with internal history/`popstate` sync;
      `use-modal-a11y.ts` Escape/focus trap/focus restore; camera cleanup on
      cancelled/pending `getUserMedia`.
- [x] **Batch 4 — honest landing surfaces:** landing simulator uses canonical
      1 Rp = 1 XP (`XP_PER_RUPIAH = 1`) and updated copy; landing hero badge
      derives `Lv 3 · Telur Aseta` from `mascotInfoForLevel(3)`; removed the
      hard-coded `+4,2% p.a.` hero badge from `hero-balance.tsx`.
- [x] **Reviewer & UI audit follow-up:** fixed camera catch reachability,
      portfolio card now reads real `goldBalance`/`mutualFundBalance` and wraps
      its `sr-only` table to prevent mobile overflow, liquidation validates
      raw string drafts (`1e5`/decimals rejected) with Enter/error/disabled
      states and restores focus to `Cairkan Dana`, daily reset uses `todayKey`,
      fresh-day actions reset stale `todaySavings`,
      invalid claims are silent, claims play level-up sound, browser
      `popstate` syncs tabs, shared `utils/amount.ts` sanitizer handles
      decimals/scientific/grouping, liquidation rows show neutral `−Rp`, and
      touched landing files/copy follow the English-comment rule. Added
      regression tests for these cases.
- [x] **Goal revision — manual target from empty state:** fresh state and
      Reset Data now use `goal: null` (no default/dummy/Contoh seed). Valid
      legacy stored goals stay readable; corrupt goal data falls back to `null`.
      The empty state exposes **Buat Target Tabungan** with empty Name/Target
      fields (placeholders only), digits-only target draft with no snap-back,
      submit-only validation (name non-empty after trim, target `> 0`) with
      inline errors clearing on typing, and preserves edit, lock/unlock, delete
      back to `null`, plus an always-active **Cairkan Dana** button when
      `goal === null`.
- [x] **Tests & docs:** all `tests/` `BUG`/`FEATURE` proofs now pass; added
      goal lifecycle/empty-state/migration tests for Vitest and Playwright,
      plus `splitGoldFund`/finite `goalProgress`/sanitizer unit tests. Final
      verification:
      Vitest **123 tests — 121 pass, 0 fail, 2 todo** (known streak G1);
      Playwright **9 tests — 8 pass, 1 skipped** (`test.fixme`, G1);
      `npm run check` 0 errors / 0 warnings. `utils/aseta.ts` coverage: 100%
      statements/branches/functions/lines. See `tests/BUGS.md` and
      `tests/RULES.md`.

### Full UI overhaul — e-wallet / bank shell (2026-12-29)
- [x] **Design system & tokens:** root `DESIGN.md` defines the mature
      green-gold system (flat surfaces, hairline dividers, no card-in-card, no
      UI emoji, short financial microcopy, mobile bottom-sheet pattern).
      `app/globals.css` exposes semantic tokens: `--bg-canvas #F4F5F3`,
      `--bg-surface #FFFFFF`, `--bg-subtle #EEF1EE`, `--border-hairline`,
      `--text-primary/secondary/muted`, `--brand-primary #0F5C46` (+ soft /
      pressed), `--accent-gold #9A6B0E` / `#C9931E` (+ soft), `--danger`,
      `--bg-viewfinder #0D1110`; Geist is the active sans and all numeric
      surfaces use `tabular-nums`. No raw hex remains in components.
- [x] **App shell:** dashboard lives in a centred `max-w-[430px]` app frame
      with hairline side borders on desktop and full-bleed mobile. Flat 56px
      TopNav with a 44px Back button on subviews (plus secondary desktop nav),
      solid BottomTabBar with safe-area padding and a restrained brand Scan
      button. Focus/keyboard/SR flows and `popstate` back sync are intact.
- [x] **Beranda:** flat solid-brand Hero Balance (`Total Aset`, eye toggle,
      Emas Digital / Reksadana pocket row), 4 flat Quick Actions, single-strip
      Mascot Summary, calm Recharts growth card with honest empty state and
      `sr-only` table, LockedGoal empty/create/edit/active states with hairline
      inputs and bottom-sheet confirmations, divide-y RecentActivity rows with
      neutral liquidation amounts and asset labels.
- [x] **Scan & Riwayat:** `#0D1110` viewfinder with thin corners and `Mode
      Simulasi QRIS` pill, graceful camera-denied fallback, QRIS Round-Up
      payment panel with key-value summary and flat preset rows; Riwayat flat
      two-column recap, subtle search field, one-row scrollable filter chips
      and day-grouped mutation rows.
- [x] **Evolusi & modals:** calm flat gold-soft mascot stage (no glow), XP
      target block, divide-y daily missions with compact 44px claim buttons,
      level slider. Setor Manual, Cairkan Aset, Reset Data and goal
      unlock/delete/withdraw confirmations now use the mobile bottom-sheet
      pattern (handle, `bg-black/45` backdrop, safe-area padding, 44px close,
      focus trap / Escape / focus restore preserved; goal confirm buttons stay
      inside `#kantong` for E2E scoping).
- [x] **Landing & simulator:** flat green-gold landing without blobs, heavy
      shadows or frothy badges; benefits/how-it-works/evolution/CTA trimmed to
      factual copy; QRIS simulator framed as a phone app screen. Required
      strings stay exact and unique: `1 rupiah = 1 XP untuk Aseta`, `Lv 3 ·
      Telur Aseta` (derived from `mascotInfoForLevel(3)`), `Masuk ke
      Dashboard`.
- [x] **Verification:** business logic, state schema, localStorage keys,
      locks, sanitization and camera cleanup untouched (`lib/aseta.ts` adapter
      restored from HEAD when missing on disk with baseline fixes only:
      dd/mm/yyyy day-key normalization and liquidation activity mapping).
      `npm run check` 0 errors / 0 warnings; Vitest 121 pass / 2 todo;
      Playwright 8 pass / 1 skipped fixme; 9 states checked zero horizontal
      overflow at 320×720; screenshots at 390×844 saved in `tmp/ui-audit/`
      (untracked, not committed).
- [x] **Post-audit remediation:** addressed reviewer and mobile UI audit
      findings — `gold-700` darkened to `#8A5D0A` (AA on `bg-gold-50`),
      full-opacity placeholders and focus rings, 44px QRIS manual input,
      restored Evolusi tap bubble / `+50 XP` particle / bounce, flat
      non-nested empty states, conditional snapshot badge, `viewportFit:
      cover` + safe-area padding, `MotionConfig reducedMotion="user"`, and
      synced architecture/coding-standard docs.

### OpenCode V2 modular tooling & quality gates (2026-12-14)
- [x] Global `~/.config/opencode/opencode.json` registers
      `@tarquinen/opencode-dcp@latest`, `open-plan-annotator@latest` and
      `envsitter-guard@latest`. The existing `rtk.ts` plugin auto-loads from
      `plugins/` and was left untouched; no heavy MCP servers or parallel
      multi-agent plugins were added (8 GB RAM constraint).
- [x] Project `opencode.json` permissions migrated from the V1 object form to
      the ordered V2 `permissions` array: `read`/`edit`/`shell` allow on `*`,
      plus `external_directory` ask on `*` (accesses outside the project now
      confirm). `opencode debug config` reports no schema warnings.
- [x] `.opencode/plugins/auto-gate.ts` hooks `execute.after` for
      `write`/`edit`/`patch` on `.ts`/`.tsx` under `app/` or `components/` and
      appends `npx tsc --noEmit` diagnostics to the tool result so the agent
      sees and fixes them. It uses the V2 SDK `@opencode/plugin` (the requested
      `@opencode-ai/plugin` is V1-only); verified not to affect `npm run check`.
- [x] `.opencode/agents/reviewer.md` is a read-only `subagent` that audits the
      latest `git diff` against the coding standard, the `aseta-quality-gate`
      skill and domain edge cases. Shell access is limited to `git diff*` and
      `git status*`; `edit` and `subagent` are denied.
- [x] Verified with `opencode debug config` / `opencode debug agents` and the
      server log (all five plugins load, reviewer is registered, `envsitter_*`
      and `annotate_plan` tools become available).

### Mobile UI audit & repair (2026-12-14)
- [x] **Contrast and touch targets** — `--color-gold-700` darkened to
      `#92671e` (4.617:1 on `bg-gold-50`, WCAG AA); `top-nav.tsx` and
      `hero-balance.tsx` icon buttons now use `size-11 … sm:size-9` (44×44 on
      mobile); the goal lock toggle is `min-h-11 min-w-11 … self-center px-2`.
      `components/aseta/aseta-logo.tsx:31` keeps `#F59E0B` amber-500 by
      explicit request so it stays in sync with the PWA icons.
- [x] **Overflow and safe area** — `history-view.tsx` total-savings card is
      `min-w-0` with `truncate text-lg sm:text-2xl` and a `title` carrying the
      full value; `dashboard.tsx` root padding became
      `pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-10` so the raised Scan
      tab clears notched devices too.
- [x] **Token cleanup** — stale `sky-*` in `locked-goal.tsx` →
      `bg-emerald-50 text-brand ring-line`; raw hex in `app/globals.css` hover
      border / slider track → `var(--color-sage)` / `var(--color-line)`;
      Recharts tick/activeDot and the 60/40 bar → `var(--color-muted)`,
      `var(--color-ivory)`, `w-3/5` / `w-2/5`.
- [x] **Accessibility sweep (active dashboard views)** — camera status is
      `role="status" aria-live="polite"`; the goal confirmation is an
      always-mounted `role="group" aria-live="polite"` with conditional
      `aria-labelledby`/`aria-describedby` (no `hidden`, so the live region is
      registered before content is inserted); `AreaChart` uses
      `accessibilityLayer` plus an `sr-only` data table, and every interactive
      element in Beranda/Scan/Riwayat/Evolusi has a label, keyboard path and
      44px target. Re-audit: 20/20, zero P0–P3, PASS.
- [x] **Honest state and motion** — `PortfolioCard` hides the growth badge
      below two snapshots (no `+4,2% p.a` fallback); the "Klaim XP-nya" badge
      only renders when a mission is `done && !claimed`;
      `home-view.tsx` uses `matchMedia('(prefers-reduced-motion: reduce)')`
      for `scrollIntoView` and `locked-goal.tsx` uses
      `motion-safe:transition-[width]`.
- [x] **Copy and docs** — Scan fallback/helper copy is breakpoint-neutral
      ("di panel Pembulatan QRIS"); `recharts@^3.11.2` is listed in coding
      standard §9; `docs/architecture.md` and `PROJECT_STATE.md` no longer
      claim a `+4,2% p.a` growth-chart fallback.
- [x] **Standard alignment follow-ups** — `home-view.tsx` grid and both column
      wrappers now use `gap-6` per coding-standard §10; the remaining raw hex
      in `app/globals.css` slider thumb/track and scrollbar rules was replaced
      with `var(--color-brand)`, `var(--color-line)`, `var(--color-slate-300)`
      and `var(--color-slate-400)`; the `formatRupiah` JSDoc now documents the
      >= 1 trillion compaction threshold and the UI-side `truncate` guard.
- [x] **Verification** — `npm run check` green (0 errors/0 warnings);
      `@ui-check` + impeccable audit improved 14/20 → 20/20, PASS;
      `@reviewer` PASS with zero remaining findings. No new dependencies and
      `package-lock.json` untouched.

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
      `pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-10` so the footer clears
      the mobile bottom tab bar even with a notched safe-area inset.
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
      Beranda, Scan, Riwayat, Evolusi — switching between separate view
      components with a short `AnimatePresence` transition (with
      `prefers-reduced-motion` fallback). The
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
      real growth snapshots and a rupiah growth difference only when at least
      two snapshots exist (no fallback percentage). Activity rows show date, `HH:mm`,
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
- [x] **Auto Round-Up** — rounds transactions up to the next multiple of
      Rp5,000 and saves the difference.
- [x] **Hero Mascot Stage** — a large mascot (gif per evolution level) with
      radial glow, sparkle particles, a golden level badge, and an altar with
      golden coins.
- [x] **One mascot GIF per level** — `/mascot1.gif` through `/mascot10.gif`,
      condensed into 4 representative stages (Telur Aseta, Aseta Muda, Aseta
      Dewasa, Aseta Legenda) by `getMascotLevel` in `utils/aseta.ts`.
- [x] **Pet Speech Bubble** — random dialogue when the mascot is tapped
      (`PET_LINES`), with a bounce effect.
- [x] **XP Evolution Progress Bar** — `h-6` emerald-teal gradient pill + glossy
      effect (`getXpProgress`), with dynamic "current / next XP" text per level.

### Financial (Fintech-grade)
> Historical note: the cards below live in `components/dashboard/` and are not
> imported by `app/` or `components/aseta/`; the active equivalents are in
> `components/aseta/`. See the roadmap reconciliation item before treating these
> as current behaviour.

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
      Beranda only needs the shortcut chip `🎯 Misi Harian (n/3)` that jumps to
      that tab; on **desktop** the quest card stays in the Beranda right column
      and the chip is hidden.
- [x] **Web Audio API SFX** — synthetic sound effects with no mp3 files (immune
      to 404s): `playTapSound`, `playCoinSound`, `playLevelUpSound` (on
      tap/deposit/claim/level up).

### Realistic Financial Behaviour (Track 3)
> Historical note: `GrowthChart` is in the unrendered `components/dashboard/`
> folder; the active portfolio view uses `components/aseta/portfolio-card.tsx`
> with Recharts. Liquidation is still wired through the current dashboard state.

- [x] **Asset Liquidation Modal** — liquidate Gold/Mutual Funds/All from the
      portfolio back into the main Wallet Balance (with amount validation).
- [x] **7-Day Growth Chart** — a responsive mini SVG line chart (`GrowthChart`).

### Onboarding & UX
> Historical note: the 4-step walkthrough (`aseta_tour_completed`, `z-55`
> spotlight, `z-60` tooltip) was removed together with the legacy shell and no
> tour code remains in `app/`. See the roadmap reconciliation item.

- [x] **Hydration Safety** — every localStorage-based render is guarded by
      `isMounted` (via `useSyncExternalStore`) → no hydration mismatches.
- [x] **Mobile Frame + Bottom Navbar** — `max-w-md` container, a single fixed
      glassmorphism navbar (no double tabs), safe-area-aware root padding
      (`pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-10`) so content is not
      covered.

---

### Visual Polish & Micro-Interactions (Latest)
> Historical note: `TiltStage`, the interactive egg and `playEggChirpSound`
> belong to `components/HeroMascot3D.tsx`, which no route or active view
> imports; the landing now uses GIFs and the QRIS simulator. Keep as history
> until the roadmap reconciliation item decides whether to remove it.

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
> Historical note: the extracted `components/dashboard/` cards are legacy and
> unrendered; the active dashboard uses `components/aseta/`. The chart
> implementation below describes the legacy `GrowthChart`, not the active
> Recharts `PortfolioCard`. See the roadmap reconciliation item.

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
- [x] **Validated daily-limit input** — `maxLength={10}`, digits only, clamped by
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
- [ ] **Extend the accessibility sweep beyond the active dashboard views** —
      the 20/20 audit covered `components/aseta/` at 390×844 only; the landing
      page and the legacy `components/dashboard/` folder were not audited.
- [ ] **Align the Scan panel wording** — the fallback/helper copy says
      "Pembulatan QRIS" while the `qris-roundup.tsx` heading is "QRIS Round-Up";
      confirm one canonical label (the user-requested copy is kept for now).

### Low Priority / Exploration
- [ ] **Unit tests** — add tests for `utils/aseta.ts` (round-up, level, XP).
- [ ] **Re-run onboarding after a feature update** — tour versioning
      (`aseta_tour_v2`). The tour itself is currently removed, so this depends on
      the reconciliation item below.
- [ ] **Dynamic gold price & return** — source it from simulated data/API rather
      than constants.
- [ ] **Reconcile stale feature sections** — "Application Core" (Hero Mascot
      Stage), "Visual Polish & Micro-Interactions", "Financial", "Realistic
      Financial Behaviour", "Onboarding & UX" (walkthrough) and "Responsive
      Layout" describe `components/HeroMascot3D.tsx`, `components/dashboard/*`
      or the removed tour; none are imported by the active routes. Decide to
      remove or explicitly relabel them as legacy.
- [ ] **Consolidate chart screen-reader text** — `portfolio-card.tsx` renders
      both Recharts `accessibilityLayer` and an `sr-only` data table; keep one
      canonical source if the duplication proves verbose.
- [ ] **Align chip-row guidance** — `history-view.tsx` uses `flex-wrap` (safe)
      while §10 prescribes `w-full min-w-0 overflow-x-auto`; align doc or code.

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
- `.opencode/plugins/auto-gate.ts` — post-edit typecheck hook for TypeScript files
  under `app/` and `components/`.
- `.opencode/agents/reviewer.md` — read-only diff auditor used for handoff
  verification.
