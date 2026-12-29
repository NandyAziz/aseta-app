# DESIGN.md — ASETA Mobile E-Wallet Design System

## 1. Product Identity & Character
- Mode: **Operate** (a daily mobile finance app, not a marketing brochure).
- Reference feel: the clarity of Indonesian digital banks and e-wallets (GoPay, Bank Jago, SeaBank) plus the typographic calm of Wise/Stripe.
- Brand identity: **ASETA green-gold** — mature, trustworthy, clean. Playful character belongs only inside the **mascot illustration/GIF area**, not across the whole interface.

## 2. Anti-AI-Slop Rules (Mandatory)
- Never stack cards inside cards (card inside card inside card).
- Never use heavy blurred drop shadows, glow effects, excessive glassmorphism, or decorative gradient blobs on app screens.
- Never use emoji as button icons, navigation labels, status indicators, or empty-state art. Use monochrome SVG icons from one family with a consistent `strokeWidth` of `1.6–1.8`.
- Never place colorful pill badges in every corner of a card. Keep at most one neutral/semantic status indicator per row or section.
- Never write over-enthusiastic or promotional microcopy inside the app (avoid excess exclamation marks, long greetings, or "Yuk... sekarang!" phrasing).
- **Pinned test exception:** the QRIS first-save toast keeps the exact substring `misi ☕ siap diklaim` because the flow test asserts it. Do not duplicate the emoji elsewhere or add new UI emoji.

## 3. Colour Tokens (Mature Green-Gold, WCAG AA >= 4.5:1)
Define these as CSS variables and Tailwind v4 `@theme` tokens in `app/globals.css`:
- `--bg-canvas`: `#F4F5F3` (neutral grey-green canvas; avoid glaring pure white or heavy cream)
- `--bg-surface`: `#FFFFFF` (flat primary surface for panels, rows, sheets)
- `--bg-subtle`: `#EEF1EE` (secondary controls, inactive chips, progress tracks)
- `--border-hairline`: `#E2E6E1` (1px row dividers and surface borders)
- `--border-strong`: `#C7CEC6` (neutral focus/active input border)
- `--text-primary`: `#111816` (headings and monetary values)
- `--text-secondary`: `#515B56` (labels, timestamps, metadata — must stay >= 4.5:1 on `#FFFFFF` and `#F4F5F3`)
- `--text-muted`: `#66706B` (placeholders and subtle captions; keep informational text AA-compliant and use full opacity)
- `--brand-primary`: `#0F5C46` (mature forest/emerald green for primary CTAs, active tabs, progress)
- `--brand-primary-pressed`: `#0B4736`
- `--brand-soft`: `#E7F2EE` (soft tint behind active icons / primary actions)
- `--accent-gold`: `#9A6B0E` (AA contrast gold text/icons on light) and `#C9931E` (visual lines/indicators for Emas Digital & XP). The darker `gold-700` shade (`#8A5D0A`) backs small gold text on `gold-50` to clear 4.5:1.
- `--accent-gold-soft`: `#FAF3E3` (soft tint reserved for Emas Digital / XP contexts)
- `--danger`: `#B42318` / `--danger-soft`: `#FEF3F2` (errors, limits, delete, reset)
- `--success`: `#0F5C46` (incoming `+Rp...` amounts — aligned with brand primary to keep the palette calm)
- `--bg-viewfinder`: `#0D1110` (scanner camera canvas)
- `--logo-emerald`, `--logo-ivory`, `--logo-amber`: logo mark colours synced manually with the PWA icons.

*Usage rule:* Green marks primary actions and incoming money. Gold **only** distinguishes the **Emas Digital** pocket and **XP/Mascot**. Outgoing/liquidation amounts use `--text-primary` (or `--danger` only for destructive actions/errors).

## 4. Typography & Financial Numbers
- Use the clean geometric/neo-grotesque sans already configured in the project or from `next/font/google` (Geist via `--font-geist-sans`; never mix more than two families).
- Apply `font-variant-numeric: tabular-nums` (`tabular-nums`) to **every** Rupiah amount, XP value, percentage, time, and daily limit so numeric columns line up.
- Compact scale:
  - Hero balance: `28–32px`, `font-bold`, `tracking-tight`, `leading-none` (the `Rp` prefix may sit slightly lighter/smaller at `18–20px` for balance)
  - Screen title (`TopNav`): `16–17px`, `font-semibold`
  - Section title: `14–15px`, `font-semibold`
  - Primary row (merchant/mission): `14px`, `font-medium`
  - Metadata/subtext: `12px`, `font-normal`, `--text-secondary`
  - Compact labels/tabs: `11–12px`, `font-medium` (never render text below 11px)

## 5. Surface, Radius & Spacing System
- Screen structure: **flat white sections** separated by an `8–12px` canvas gap (`bg-[var(--bg-canvas)]`) **or** a 1px `--border-hairline` divider. Static elements need no shadow.
- Consistent radii:
  - Flat panel/card: `rounded-2xl` (`16px`)
  - Inputs and primary buttons: `rounded-xl` (`12px`)
  - Bottom sheet / mobile modal: `rounded-t-3xl` (`24px`)
  - Chips / round icons / badges: `rounded-full`
- Grid spacing: multiples of `4px`; consistent horizontal screen padding of `16px` (`px-4`); bottom safe area must respect `env(safe-area-inset-bottom)`.

## 6. Signature E-Wallet Component Patterns
- **Header (`TopNav`)**: `56px` tall, `--bg-surface` background, bottom hairline only when needed; on Beranda show compact ASETA identity + right-side icon actions (Reset/utility) at `44×44px`; on sub-menus (Scan, Riwayat, Evolusi) show a `44×44px` Back button (`aria-label="Kembali"`) + left-aligned/title text that never overflows at `320px`.
- **Bottom Tab Bar**: solid `--bg-surface` with `border-t` `--border-hairline`, 4 tabs (Beranda, Scan, Riwayat, Evolusi per current structure) + a tidy center **Scan QRIS** button (tinted `--brand-primary`, clean circle/squircle, no neon glow).
- **Mutations / Mission Lists**: **always a list-row model (`divide-y`)**, never separate boxes. Left: flat `36–40px` circular icon + title + one-line time/description. Right: right-aligned `tabular-nums` amount/XP or compact action button.
- **Modal → Mobile Bottom Sheet**: slide/dock from the bottom on phones (`rounded-t-3xl`), thin `36×4px` handle bar, header title + `44×44px` close/back button, tidy content, full-width `48px` CTA at the bottom. Must still support `Escape`, focus trap, and safe backdrop click.
- **Empty State**: clean, centered/lightly left-aligned, one thin-line icon in a `--bg-subtle` circle, one factual headline, one short explanatory line, one clear action button. No excessive generic illustrations or emoji.
- **Financial Microcopy (Example Changes)**:
  - ❌ `"Yuk mulai nabung receh & klaim XP kamu sekarang!"` → ✅ `"1 misi selesai · +50 XP"`
  - ❌ `"Wah saldo kamu masih kosong nih!"` → ✅ `"Belum ada saldo tersimpan"`
  - ❌ `"Keren! Kantong berhasil diamankan!"` → ✅ `"Target dikunci"`
  - ❌ `"Cairkan cuan kamu"` → ✅ `"Cairkan dana"`

## 7. Technical, Responsive & A11y Standards
- Primary target `390×844`, zero horizontal overflow down to `320px`.
- Every interactive control is at least `44×44px` (`min-h-11 min-w-11`).
- Preserve all Vitest/Playwright-asserted `data-testid`, `aria-label`, `aria-live`, `role="group"`, chart `sr-only` tables, numeric input semantics, and functional behaviour.
