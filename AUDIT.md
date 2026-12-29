# Audit Proyek ASETA

**Ringkasan (maks. 10 baris)**
1. ASETA adalah prototipe aplikasi fintech bergamifikasi (simulasi edukasi, tanpa uang nyata) berbasis Next.js 16 App Router + React 19: round-up QRIS otomatis, portofolio 60% Emas Digital / 40% Reksadana Pasar Uang, maskot naga ber-evolusi Lv 1–10, misi harian, streak, dan target tabungan terkunci.
2. Kondisi build sehat: `npm run check` (typecheck, lint, build) lulus 0 error/0 warning dan menghasilkan 8 halaman statis; namun tidak ada automated test, tidak ada CI, dan hook pre-commit tidak aktif di clone ini.
3. Tidak ada backend/API/database/autentikasi; seluruh status disimpan di `localStorage` browser dengan kunci `aseta-savings-state` dan `aseta_last_active_date`.
4. Temuan utama P1: label pertumbuhan `+4,2% p.a` di-hardcode di `hero-balance.tsx:36` sehingga tampil walau saldo Rp0/belum ada snapshot.
5. Temuan utama P1: `app/dashboard/page.tsx` memvalidasi memakai closure `state` sebelum `setState(prev => …)` (berisiko race/double-klik), `claimQuest()` memberi efek sukses tanpa syarat, dan `streak` tidak dihitung ulang saat mount setelah hari terlewat.
6. Temuan utama P1: model XP tidak konsisten antar-permukaan — landing menyatakan 10 rupiah = 1 XP (`QrisRoundUpSimulator.tsx:199`), sedangkan dashboard memakai `balance` rupiah langsung sebagai XP (`dashboard.tsx:50`, `utils/aseta.ts:183-190`).
7. Temuan utama P1: `npm audit` melaporkan 10 kerentanan (1 critical, 1 high, 8 moderate; mayoritas transitif dev); `npm audit --omit=dev` menyisakan 1 moderate (`semver` via `sharp`).
8. Temuan utama P2: QR scanner hanya pratinjau kamera tanpa decoding (`jsqr` dan `utils/qris.ts` tidak terpakai), banyak komponen legacy mati, dependensi tak terpakai, README masih boilerplate, dan dokumentasi arsitektur kedaluwarsa.
9. Repositori cukup berat: 371 file terlacak ±103,25 MB (PDF/GIF maskot ±74 MB di `public/`, executable `.agents` 21,3 MB); `.next` ±314 MB dan `node_modules` ±531,5 MB (diabaikan git).
10. Tidak ditemukan kerentanan P0 terverifikasi, tidak ada nilai rahasia/API key di tree atau riwayat git; hanya nama variabel `NEXT_PUBLIC_SPLINE_SCENE_URL` di `.env.example` (kosong).

> **Istilah teknis singkat:** *hydration mismatch* = perbedaan render server dan browser; *closure* = nilai variabel yang "tertangkap" saat fungsi dibuat; *race condition* = dua aksi cepat saling menimpa state; *transitive dependency* = paket bawaan dari paket lain; *pre-commit hook* = skrip otomatis sebelum commit; *SSR* = render di server; *PWA* = aplikasi web yang bisa dipasang seperti aplikasi; *RLS* = aturan keamanan baris database; *CORS* = kebijakan akses lintas domain; *CI/CD* = otomasi build/test/deploy.

---

## 1. Gambaran Proyek

ASETA adalah prototipe simulasi keuangan bergamifikasi berbahasa Indonesia. Aplikasi berjalan sepenuhnya di sisi klien: pengguna memasukkan nominal transaksi QRIS, sistem menghitung pembulatan ke kelipatan Rp5.000, lalu "menabung" selisihnya ke portofolio simulasi 60% Emas Digital / 40% Reksadana Pasar Uang. Maskot naga berevolusi sesuai akumulasi XP, ada misi harian, streak, target tabungan terkunci, grafik pertumbuhan, serta PWA manifest dan ikon.

**Status fitur di kode (terverifikasi statis; runtime browser tidak diuji):**

| Area | Status | Bukti |
|---|---|---|
| Landing page + simulator round-up | Ada, statis | `app/page.tsx` mengimpor `QrisRoundUpSimulator` (`components/QrisRoundUpSimulator.tsx`), `EVOLUTION_STAGES`, `AsetaLogo`. |
| Dashboard 4 tampilan (Beranda, Scan, Riwayat, Evolusi) | Ada, diimplementasikan | `components/aseta/dashboard.tsx:71-93` memilih `HomeView`, `ScanView`, `HistoryView`, `EvolveView`. |
| Navigasi atas & bawah | Ada | `components/aseta/top-nav.tsx`, `components/aseta/bottom-tab-bar.tsx`; dipasang di `dashboard.tsx`. |
| Round-up QRIS & batas harian | Ada logika; simpan cap = 0 dapat terjadi jika input kosong | `components/aseta/qris-roundup.tsx:44-47`; `utils/aseta.ts:3-9`. |
| Portofolio 60/40 + grafik | Ada, memakai snapshot per transaksi (bukan deret harian) | `components/aseta/portfolio-card.tsx:17-103`. |
| Maskot evolusi Lv 1–10 | Ada, memakai `/mascot{level}.gif` | `utils/aseta.ts:59-61,119-125,183-190`. |
| Misi harian, klaim XP, streak | Ada, namun ada bug logika (lihat §7) | `app/dashboard/page.tsx:102-120,278-413`. |
| Target tabungan terkunci | Ada | `components/aseta/locked-goal.tsx`; `app/dashboard/page.tsx`. |
| Modal cairkan dana & reset data | Ada; modal belum punya focus trap/Esc | `app/dashboard/page.tsx:415-476,517-642`. |
| Scan kamera QR | Hanya pratinjau kamera; tidak ada decoding QR | `components/aseta/scan-view.tsx:25-76`; `jsqr` tidak diimpor. |
| Spline 3D | Komponen mati/tidak dirender | `components/HeroMascot3D.tsx`; tidak diimpor dari `app/`. |
| PWA manifest & ikon | Ada | `app/manifest.ts:18-48`; `public/icons/icon-*.png`. |
| Auth/login/backend/database | Tidak ada (memang simulasi) | Tidak ada folder API/database; data di `localStorage`. |
| Automated test | Tidak ada | Tidak ada file test; `package.json` tidak punya script `test`. |

---

## 2. Struktur Proyek (peta 3 level)

```text
aseta-app/
├── app/                         # Route & layout Next.js App Router
│   ├── layout.tsx, page.tsx, globals.css, manifest.ts
│   ├── icon.svg, favicon.ico, apple-icon.png
│   └── dashboard/
│       └── page.tsx             # Halaman client dashboard (state utama)
├── components/
│   ├── aseta/                   # Komponen dashboard aktif
│   │   ├── dashboard.tsx, top-nav.tsx, bottom-tab-bar.tsx, aseta-logo.tsx
│   │   ├── home-view.tsx, scan-view.tsx, history-view.tsx, evolve-view.tsx
│   │   ├── hero-balance.tsx, quick-actions.tsx, portfolio-card.tsx
│   │   ├── locked-goal.tsx, mascot-summary.tsx, recent-activity.tsx
│   │   ├── mission-list.tsx, qris-roundup.tsx, camera-frame.tsx
│   │   └── mascot-stage.tsx     # Tidak diimpor (mati)
│   ├── dashboard/               # 10 komponen legacy, semuanya tidak diimpor
│   │   ├── AnalyticsTabs.tsx, DailyLimit.tsx, DailyMissions.tsx
│   │   ├── DashboardHeroPanel.tsx, GrowthChart.tsx, LockedGoalCard.tsx
│   │   ├── PortfolioAllocation.tsx, QuickTransactions.tsx
│   │   └── SavingsProjection.tsx, TotalAssetsSummary.tsx
│   ├── ui/button.tsx            # Mati; memakai token shadcn yang tak terdefinisi
│   ├── HeroMascot3D.tsx         # Mati; fallback Spline/egg opsional
│   ├── EvolveGuideView.tsx, MascotAura.tsx  # Mati
│   └── QrisRoundUpSimulator.tsx # Aktif di landing
├── lib/                         # Adapter view-model & util kelas
│   ├── aseta.ts                 # Delegasi ke utils/aseta + nama merchant/quest
│   └── utils.ts                 # cn() = clsx + tailwind-merge
├── utils/
│   ├── aseta.ts                 # Domain: round-up, level, XP, goal, format Rupiah
│   ├── sound.ts                 # SFX Web Audio API
│   └── qris.ts                  # Parser EMVCo; tidak diimpor (mati)
├── types/index.ts               # Tipe Transaction, QuestState, SavingsGoal, SavingsState
├── public/                      # GIF maskot 1–10, ikon PWA, SVG template, legacy ikon
├── docs/architecture.md         # Arsitektur & domain; sebagian kedaluwarsa
├── .githooks/pre-commit         # Hook opsional; belum aktif di clone ini
├── .opencode/, .agents/, .codex/# Tooling agen & skill (bukan runtime aplikasi)
├── package.json, package-lock.json, next.config.ts, eslint.config.mjs, tsconfig.json
├── README.md, PROJECT_STATE.md, AGENTS.md, opencode.json, skills-lock.json
└── preview-mobile.png           # Aset root, tidak direferensikan kode
```

**Titik masuk utama:**
- `app/layout.tsx` — root layout, font Google `Geist`/`Geist_Mono`, metadata `"ASETA — Naga Penjelajah Asetmu"`, memuat `globals.css`.
- `app/page.tsx` — route `/` (landing) dengan `QrisRoundUpSimulator`, pita evolusi, CTA ke `/dashboard`.
- `app/dashboard/page.tsx` — route `/dashboard` (client component `'use client'`): memuat state dari `localStorage`, seluruh handler transaksi/klaim/cairkan/reset, modal, toast, lalu merender `components/aseta/dashboard.tsx`.
- `app/manifest.ts` — manifest PWA (`/manifest.webmanifest`), `start_url: /dashboard`, `display: standalone`.
- Tidak ada route handler API (`app/api`) dan tidak ada `middleware.ts`.

**Fungsi folder utama:** `app/` = routing/tampilan Next.js; `components/aseta/` = UI dashboard aktif; `components/dashboard/` = UI legacy tak terpakai; `lib/` = adapter view-model dan util kelas; `utils/` = logika domain murni dan SFX; `types/` = kontrak tipe TypeScript; `docs/` = dokumentasi arsitektur (perlu sinkronisasi); `.agents/` + `.opencode/` + `.codex/` = konfigurasi/skill/plugin agen pengembangan (tidak ikut runtime).

---

## 3. Tools & Teknologi

Versi runtime dari perintah aktual (`node -v`, `npm -v`, `git --version`) dan versi terpasang dari `npm ls --depth=0`/`package.json`.

| Nama | Versi | Fungsi | Bukti |
|---|---|---|---|
| Node.js | v24.22.2 | Runtime JavaScript | `node -v`; tidak ada pin `.nvmrc`/`engines` di `package.json`. |
| npm | 11.19.1 | Package manager & runner script | `npm -v`; `package-lock.json` ada. |
| Git | 2.56.0.windows.4 | Version control | `git --version`. |
| TypeScript | 5.9.3 (range `^5`) | Pemeriksaan tipe strict | `npm ls`, `package.json:39`, `tsconfig.json` (`strict: true`). |
| Next.js | 16.4.5 | Framework React App Router, build Turbopack | `npm ls`, `package.json:24`; `next.config.ts`. |
| React / React DOM | 19.3.0 / 19.3.0 | Library UI | `npm ls`, `package.json:25-26`. |
| Tailwind CSS | 4.3.3 (`^4`) | Utility CSS v4 `@theme` | `npm ls`, `package.json:38`; `app/globals.css`. |
| @tailwindcss/turbopack | 4.3.3 (`^4`) | Loader CSS di Turbopack | `package.json:29`, `next.config.ts`. |
| ESLint | 9.39.5 (`^9`) | Linter | `package.json:36`; `eslint.config.mjs`. |
| eslint-config-next | 16.4.0 (exact) | Konfigurasi lint Next.js | `package.json:37`. |
| framer-motion | 14.0.0 (`^14`) | Animasi UI | `package.json:20`; aktif di `components/aseta/*`. |
| recharts | 3.11.2 (`^3.11.2`) | Grafik portofolio | `package.json:27`; `portfolio-card.tsx`. |
| lucide-react | 1.53.0 (`^1.53.0`) | Ikon SVG | `package.json:23`; aktif. |
| canvas-confetti | 1.9.4 | Efek confetti | `package.json:18`; `app/dashboard/page.tsx`. |
| Formatter (Prettier/Biome) | Tidak ada | — | Tidak ada config/dependensi formatter. |
| Test runner | Tidak ada | — | Tidak ada file `*.test.*`/`*.spec.*`; tidak ada script `test`. |
| CI/CD | Tidak ada | — | Tidak ada `.github/` atau workflow lain di `git ls-files`. |
| Docker | Tidak ada | — | Tidak ada `Dockerfile`/compose. |
| Hosting | Tidak terkonfigurasi khusus | — | Tidak ada `vercel.json`; README masih teks template Vercel; hanya `.gitignore` menyebut `.vercel`. |
| Git hook | Skrip ada, tidak aktif | Menjalankan `npm run check` | `.githooks/pre-commit:1-41`; `git config --get core.hooksPath` kosong/exit 1. |
| PWA manifest | Ada | Manifest aplikasi web | `app/manifest.ts:18-48`. |

Catatan: `AGENTS.md` menyebut `opencode` dan skrip agen di `.opencode/plugins/auto-gate.ts` (memakai `@opencode/plugin`, bukan dependensi aplikasi), tetapi ini tooling pengembangan, bukan bagian runtime aplikasi.

---

## 4. Dependensi

### 4.1 Paket produksi (14) — `package.json:13-28`

| Paket | Versi | Fungsi | Status pemakaian |
|---|---|---|---|
| `@base-ui/react` | ^1.9.0 | Primitif UI headless | **Tidak terpakai di runtime aktif**; hanya di `components/ui/button.tsx` yang mati. |
| `@splinetool/react-spline` | ^4.1.0 | Komponen scene 3D Spline | **Tidak aktif**; hanya di `components/HeroMascot3D.tsx` yang tidak diimpor. |
| `@splinetool/runtime` | ^2.0.75 | Runtime Spline | Mendukung `@splinetool/react-spline` di komponen mati. |
| `canvas-confetti` | ^1.9.4 | Efek confetti | Aktif di handler level-up/klaim (`app/dashboard/page.tsx`). |
| `class-variance-authority` | ^0.7.1 | Varian kelas CSS | **Tidak terpakai aktif**; hanya `components/ui/button.tsx` mati. |
| `clsx` | ^2.1.1 | Penggabung className | Aktif via `lib/utils.ts` (`cn`). |
| `framer-motion` | ^14.0.0 | Animasi React | Aktif di sejumlah komponen `aseta` (transisi tampilan, mikro-interaksi). |
| `jsqr` | ^1.4.0 | Dekode QR dari gambar/kamera | **Tidak diimpor di mana pun** di `app/components/lib/utils/types`. |
| `lucide-react` | ^1.53.0 | Set ikon | Aktif di komponen UI. |
| `next` | 16.4.5 | Framework & build | Aktif; `app/` router. |
| `react` | 19.3.0 | Library UI | Aktif. |
| `react-dom` | 19.3.0 | Renderer DOM React | Aktif. |
| `recharts` | ^3.11.2 | Grafik area portofolio | Aktif di `components/aseta/portfolio-card.tsx`. |
| `tailwind-merge` | ^3.7.1 | Resolusi konflik kelas Tailwind | Aktif via `lib/utils.ts` (`cn`). |

### 4.2 Paket pengembangan (9) — `package.json:29-39`

| Paket | Versi | Fungsi | Status |
|---|---|---|---|
| `@tailwindcss/turbopack` | ^4 | Loader CSS untuk Turbopack | Dipakai `next.config.ts`. |
| `@types/canvas-confetti` | ^1.9.0 | Tipe TypeScript confetti | Dipakai typecheck. |
| `@types/node` | ^20 | Tipe Node.js | Dipakai typecheck. |
| `@types/react` | ^19 | Tipe React | Dipakai typecheck. |
| `@types/react-dom` | ^19 | Tipe React DOM | Dipakai typecheck. |
| `eslint` | ^9 | Linter | Dipakai `npm run lint`. |
| `eslint-config-next` | 16.4.0 | Konfigurasi lint Next.js | Dipakai `eslint.config.mjs`. |
| `tailwindcss` | ^4 | Framework CSS utility | Dipakai `app/globals.css`. |
| `typescript` | ^5 | Compiler/typechecker | Dipakai `npm run typecheck`. |

### 4.3 Dependensi tidak terpakai, outdated, dan kerentanan

- **Unused (terverifikasi statis):** `@base-ui/react`, `class-variance-authority`, `@splinetool/react-spline`, `@splinetool/runtime`, `jsqr`. Pemindaian seluruh sumber aktif (42 file `.ts/.tsx`) menunjukkan `@base-ui/react` dan `class-variance-authority` hanya muncul di `components/ui/button.tsx` (mati), `@splinetool/*` hanya di `components/HeroMascot3D.tsx` (mati), `jsqr` tidak muncul sama sekali. Catatan: `npx depcheck` dan `npx knip` gagal karena paket tidak terpasang dan tidak boleh diinstal (`--no-install`); kesimpulan unused berasal dari pemindaian statis, bukan output kedua alat tersebut.
- **Outdated (`npm outdated` exit 1):** antara lain `next 16.4.5 → 16.5.3` (wanted 16.4.5), `react/react-dom 19.3.0 → 19.3.1` (wanted 19.3.0), `framer-motion 14.0.0 → 14.14.0` (latest 15.0.3), `lucide-react 1.53.0 → 1.96.0`, `recharts 3.11.2 → 3.11.3`, `@splinetool/runtime 2.0.75 → 2.0.259`, `typescript 5.9.3 → 7.1.2` (wanted 5.9.3), `eslint 9.39.5 → 10.17.0` (wanted 9.39.5), `eslint-config-next 16.4.0 → 16.5.3`, `@types/node 20.19.43 → 26.6.12`, `@types/react 19.3.0 → 19.3.4`, `@tailwindcss/turbopack` & `tailwindcss` 4.3.3 → 4.3.5, `@base-ui/react 1.9.0 → 1.10.0`, `@splinetool/react-spline 4.1.0 → 4.2.0`, `tailwind-merge 3.7.1 → 3.7.3` (wanted & latest 3.7.3).
- **Kerentanan (`npm audit --json`, exit 1):** total **10** (1 critical, 1 high, 8 moderate), semuanya transitif:
  - **Critical:** `cross-spawn >=7.0.0 <7.1.1` (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f; command/argument injection di Windows) — jalur dev `eslint@9.39.5`.
  - **High:** `zod <4.6.6` (GHSA-mrhx-c7xc-m3w5; memory exhaustion, CVSS 7.5) — jalur dev `eslint-config-next → eslint-plugin-react-hooks@7.1.1`.
  - **Moderate:** `semver` (ReDoS; termasuk `node_modules/sharp/node_modules/semver`), `minimatch` (DoS/escape), `@typescript-eslint/*`, `typescript-eslint`.
- **Produksi saja (`npm audit --omit=dev`, exit 1):** hanya **1 moderate**, yaitu `semver` 7.0.0–7.8.5 via `node_modules/sharp/node_modules/semver` (GHSA-rfgr-cjwv-66j6, CVSS 6.2). Metadata audit: 82 prod, 381 dev, 88 optional, 500 total. Tidak ada `npm install`/`audit fix` yang dijalankan (hanya baca).

**Rekomendasi:** evaluasi upgrade (`npm audit fix`/pembaruan terkontrol) setelah persetujuan pemilik; hapus dependensi mati saat komponen legacy dibersihkan.

---

## 5. Layanan Eksternal & Database

| Komponen | Kondisi | Bukti |
|---|---|---|
| Backend/API | Tidak ada | Tidak ada `app/api/`, server action, atau fetch ke API eksternal di sumber aktif. |
| Database | Tidak ada | Tidak ada ORM/driver/migrasi/schema; semua state di browser. |
| Auth & RLS | Tidak ada | Tidak ada login/role/aturan baris; dashboard dapat dibuka tanpa autentikasi (sesuai prototipe simulasi). |
| Penyimpanan data | `localStorage` browser | `app/dashboard/page.tsx:23-24`: kunci `aseta-savings-state` dan `aseta_last_active_date`; riwayat dibatasi 50 item, `growth` 7 snapshot. |
| Spline (3D) | Opsional & tidak aktif | `components/HeroMascot3D.tsx:17` membaca `process.env.NEXT_PUBLIC_SPLINE_SCENE_URL ?? ''`; komponen tidak diimpor route aktif. |
| Google Fonts | Dibuat saat build/runtime | `app/layout.tsx` memakai `next/font/google` (`Geist`, `Geist_Mono`); build berhasil. |
| Kamera perangkat | Pratinjau lokal saja | `components/aseta/scan-view.tsx:38-41` memanggil `getUserMedia`; track dihentikan saat unmount; tidak ada upload/decoding QR. |

**Variabel lingkungan (hanya nama, tanpa nilai):**

| Variabel | Lokasi | Status |
|---|---|---|
| `NEXT_PUBLIC_SPLINE_SCENE_URL` | `.env.example` (satu-satunya isi, nilai kosong); dibaca `components/HeroMascot3D.tsx:17` | Berprefiks `NEXT_PUBLIC_` sehingga akan terekspos ke klien bila diisi; saat ini hanya dibaca komponen mati, nilai kosong. Tidak ada nilai rahasia yang ditemukan. |

Catatan keamanan data: tidak ada file `.env`/`.env.local` di root; tidak ada secret yang ditemukan di working tree maupun riwayat git (pemindaian nama file historis hanya menemukan `.env.example`). `.gitignore` mengabaikan `.env*` kecuali `!.env.example`.

---

## 6. Cara Menjalankan dari Nol

**Langkah setup yang dapat dilakukan (sesuai batasan audit):**
1. Prasyarat: Node.js v24.22.2 dan npm 11.19.1 terpasang. Tidak ada pin versi Node di repo.
2. Bila `node_modules` kosong, sesuai aturan proyek jalankan `npm ci` (mengikuti `package-lock.json` tanpa mengubahnya). **Tidak dijalankan** karena `node_modules` sudah ada dan audit melarang instalasi.
3. `npm ls --depth=0` exit 0 — semua paket terpasang dan teresolusi (tidak ada missing/invalid).
4. Jalankan aplikasi dengan `npm run dev` (tidak dijalankan agar audit tetap read-only; tidak ada verifikasi visual/browser).
5. Untuk produksi: `npm run build` lalu `npm run start` (`start` tidak dijalankan).

**Semua script di `package.json:5-12`:**

| Script | Perintah | Fungsi | Hasil audit |
|---|---|---|---|
| `dev` | `next dev` | Server pengembangan | Tidak dijalankan (read-only). |
| `build` | `next build` | Build produksi Turbopack | Exit 0; 8 halaman statis. |
| `start` | `next start` | Server produksi | Tidak dijalankan. |
| `lint` | `eslint app/ components/ utils/ types/` | Linter | Exit 0, 0 error/warning. |
| `typecheck` | `tsc --noEmit` | Cek tipe tanpa menghasilkan file | Exit 0. |
| `check` | `npm run typecheck && npm run lint && npm run build` | Gerbang mutu gabungan | Exit 0. |
| `test` | — | Tidak ada script | `npm run test` gagal: `Missing script: "test"` (exit 1). |

Keterangan: `README.md` tidak menjelaskan langkah khusus ASETA maupun variabel lingkungan; isinya template bawaan `create-next-app`.

---

## 7. Kesehatan Proyek

### 7.1 Hasil pemeriksaan otomatis

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | **Lulus**, exit 0, tanpa output error. |
| Lint | `npm run lint` (`eslint app/ components/ utils/ types/`) | **Lulus**, exit 0, 0 error/0 warning (dikonfirmasi langsung via `eslint.cmd` dan exit code). |
| Build | `npm run build` | **Lulus**, exit 0; Next.js 16.4.5 Turbopack, 8 halaman statis (`/`, `/dashboard`, `/_not-found`, `/apple-icon.png`, `/icon.svg`, `/manifest.webmanifest`, dll.). |
| Check gabungan | `npm run check` | **Lulus**, exit 0 (typecheck + lint + build). |
| Test | `npm run test` | **Gagal** karena script tidak ada; tidak ada test suite di repo. |
| Dependensi terpasang | `npm ls --depth=0` | Exit 0; tidak ada paket hilang/invalid. |
| Audit dependensi | `npm audit` / `--omit=dev` | Lihat §4.3 (10 temuan; produksi 1 moderate). |
| Hook pre-commit | `git config --get core.hooksPath` | Tidak aktif (output kosong, exit 1); `.githooks/pre-commit` tidak berjalan otomatis. |

### 7.2 Temuan kualitas kode (terverifikasi statis)

1. **Bug logika di `app/dashboard/page.tsx`:**
   - `commitSavings` (baris 278–334) memvalidasi batas harian dan saldo wallet memakai `state` closure (baris 284–290), lalu memperbarui state via `setState(prev => …)` (baris 304–318). Pada pemanggilan cepat/beruntun (mis. double-click), validasi bisa memakai nilai lama sehingga batas harian/saldo dapat terlewati — **dampak race = dugaan** (belum direproduksi di runtime), pola kodenya terverifikasi.
   - `handleManualDeposit` (baris 345–379) dan `handleLiquidate` (baris 415–441) memiliki pola closure serupa; `handleLiquidate` mengurangi `prev.balance` tanpa validasi ulang di dalam updater, berpotensi negatif bila terjadi race (**dugaan**). Amount dipotong dengan `parseInt` (baris 416), desimal dibuang.
   - `claimQuest` (baris 382–413): updater `setState` mengembalikan `prev` bila misi belum selesai/sudah diklaim (baris 385–396), tetapi `playCoinSound()`, confetti, dan toast sukses tetap dijalankan tanpa syarat (baris 410–412) — **terverifikasi statis**; UI bisa saja menonaktifkan tombol, namun fungsi tidak menjaga dirinya sendiri.
   - `mascot tap` (baris 215–235) memakai pola closure serupa untuk batas 3 tap (**dugaan** dampak).
2. **Streak tidak disinkronkan saat mount:** `nextStreak` hanya menghitung pada transaksi (baris 102–107, dipanggil di `commitSavings`/`handleManualDeposit`), sedangkan `applyDailyReset` (baris 113–120) dan effect mount (baris 249–275) hanya mereset `todaySavings` dan daftar quest. Bila pengguna melewatkan hari, streak lama tetap tampil sampai transaksi berikutnya (baru turun ke 1). **Terverifikasi statis**; ini juga masih tercantum sebagai roadmap di `PROJECT_STATE.md`.
3. **Klaim +4,2% p.a selalu tampil:** `components/aseta/hero-balance.tsx:34-37` (khususnya baris 36) selalu merender badge `+4,2% p.a` tanpa memeriksa saldo/snapshot — **terverifikasi**. Legacy `components/dashboard/DashboardHeroPanel.tsx:35` juga memuat hardcode serupa. Ini berpotensi menyesatkan pada aplikasi finansial walau berlabel simulasi.
4. **Inkonsistensi model XP:** landing memakai `XP_PER_RUPIAH = 10` (`components/QrisRoundUpSimulator.tsx:39-40,77,199`: 10 rupiah = 1 XP), sedangkan dashboard memakai `state.balance` rupiah langsung sebagai XP (`components/aseta/dashboard.tsx:50` memanggil `getMascotLevel(state.balance)`; `utils/aseta.ts:183-190` membandingkan dengan target 5.000 rupiah; reward quest +50/100/200 ditambahkan ke `balance` di `app/dashboard/page.tsx:399-400`). **Terverifikasi statis**; perlu penyelarasan konsep.
5. **Snapshot pertumbuhan bukan deret waktu harian:** `growth` ditambahkan per transaksi/klaim/cairkan tanpa timestamp (`app/dashboard/page.tsx`), label grafik "Ke-N" (`portfolio-card.tsx:25`), dan `growthLabel` memakai `Math.max(0, total - first)` (`portfolio-card.tsx:32`) sehingga kerugian tidak pernah tampil negatif — **terverifikasi**.
6. **Scan QR belum mendekode QR:** `scan-view.tsx` hanya menampilkan kamera dan status "Mode simulasi"; `jsqr` dan `utils/qris.ts` (parser EMVCo) tidak diimpor — **terverifikasi**.
7. **Validasi state lokal dangkal:** `isValidSavingsState` (baris 66–75) hanya mengecek angka pokok dan `history` array; `normalizeState` (baris 130–147) menyebarkan `history` tanpa validasi tiap item. Data `localStorage` yang rusak/manuel dapat menghasilkan item riwayat aneh; React melakukan escaping sehingga risiko XSS tidak ditemukan — **terverifikasi statis**.
8. **CSS ganda/tak terpakai:** `app/globals.css` mendefinisikan `@keyframes chart-card-in` dua kali (baris 267 & 445) dan `.chart-card` dua kali (271 & 449), banyak nilai `rgba()` mentah (mis. baris 225, 248–249, 259–260, 300, 323, 328, 345), serta util animasi legacy yang tidak dipakai — **terverifikasi**. `components/aseta/aseta-logo.tsx` memakai hex langsung `#064E3B`, `#FAFAF7`, `#F59E0B` (baris 22, 27, 31); menurut `PROJECT_STATE.md` amber dipertahankan sengaja.
9. **Komponen mati/duplikat:** `components/dashboard/*` (10 file), `components/HeroMascot3D.tsx`, `components/EvolveGuideView.tsx`, `components/MascotAura.tsx`, `components/ui/button.tsx`, `components/aseta/mascot-stage.tsx`, `utils/qris.ts` tidak diimpor dari route aktif (**terverifikasi**). `components/ui/button.tsx` memakai token semantik (`bg-primary`, `border-border`, `ring-ring`, dll.) yang tidak didefinisikan di `app/globals.css` sehingga akan rusak bila dihidupkan.
10. **TODO/FIXME:** pemindaian pola `TODO/FIXME/HACK` pada file sumber aktif tidak menemukan TODO/FIXME; hanya ditemukan `console.warn` pada `app/dashboard/page.tsx:241` (`Failed to save state`). Tidak ditemukan `dangerouslySetInnerHTML`/`eval` di sumber aktif.

### 7.3 Ukuran repo, build, dan file besar

- **Repo terpetakan:** 371 file terlacak, total ±103,25 MB (dari `git ls-files` + ukuran file).
- **Folder besar:** `public/` ±74,1 MB (terutama GIF maskot), `.next/` ±314 MB (hasil build, diabaikan git), `node_modules/` ±531,53 MB (diabaikan git), `.git/` ±119 MB, `.agents/` ±23 MB.
- **GIF maskot:** `mascot6.gif` 15,1 MB; `mascot5.gif` 14,1 MB; `mascot2.gif` 9,5 MB; `mascot3.gif` 8,6 MB; `mascot7.gif` 7,3 MB; `mascot10.gif` 5,9 MB; `mascot8.gif` 5,3 MB; `mascot4.gif` 5,1 MB; `mascot9.gif` 5,0 MB; `mascot1.gif` 1,7 MB — total ±74 MB aset gambar yang berpotensi memperlambat muat awal.
- **File terlacak terbesar:** `.agents/skills/impeccable/scripts/bin/windows-x64/impeccable.exe` 21,33 MB; `.agents/skills/impeccable/.../data/font-index.json` 1,1 MB; `package-lock.json` 270 KB.
- **Ukuran halaman/build:** output `next build` Turbopack tidak menampilkan tabel ukuran per-route; `.next` total ±314 MB termasuk artefak dev/build. `preview-mobile.png` (79 KB) di root tidak direferensikan dan ikut terlacak.
- **Tidak diperiksa:** isi `node_modules/`, `.next/`, lockfile, serta isi file besar non-sumber sesuai instruksi audit.

---

## 8. Keamanan

| Aspek | Temuan | Bukti / status |
|---|---|---|
| Rahasia di working tree | Tidak ada file `.env`/`.env.local`/kunci; `.env.example` hanya berisi nama variabel `NEXT_PUBLIC_SPLINE_SCENE_URL` dengan nilai kosong | Daftar root + pembacaan `.env.example` tanpa nilai sensitif; **terverifikasi**. |
| Rahasia di riwayat git | Pemindaian `git log --all --name-only` untuk pola env/secret/credential/pem/key hanya menemukan `.env.example`; pemindaian pola `sk-`, `AKIA`, `ghp_`, `api_key`, `password` di sumber tidak menemukan nilai rahasia | **Terverifikasi**. |
| `.gitignore` | `.env*` diabaikan kecuali `.env.example`; `node_modules`, `.next`, `*.tsbuildinfo`, `.playwright-mcp/` diabaikan | `.gitignore`; **terverifikasi**. |
| Variabel client-exposed | `NEXT_PUBLIC_SPLINE_SCENE_URL` akan terekspos ke browser bila diisi; hanya dibaca komponen mati | `HeroMascot3D.tsx:17`; tidak ada nilai. |
| Autentikasi/otorisasi | Tidak ada login/sesi/peran; dashboard terbuka untuk siapa pun yang membuka `/dashboard` | Tidak ada route auth/middleware; sesuai prototipe simulasi, bukan siap produksi finansial. |
| Database/RLS | Tidak ada database/RLS | Tidak ada dependensi/konfigurasi DB. |
| API/CORS/header keamanan | Tidak ada API route; `next.config.ts:1-20` tidak mengatur `headers`/CSP/HSTS | **Terverifikasi**; header bawaan Next.js saja. |
| Validasi input | Input nominal dan cap dibersihkan menjadi digit (`qris-roundup.tsx:86,156`), cap dibatasi `clampDailyCap` (`utils/aseta.ts:44-47`), round-up menolak non-finite/non-positif (`utils/aseta.ts:3-9`), target goal di-clamp (`utils/aseta.ts:207-210`); validasi state `localStorage` dangkal (riwayat tidak divalidasi per item) | **Terverifikasi statis**. |
| XSS/injeksi | Tidak ditemukan `dangerouslySetInnerHTML`/`eval` di sumber aktif; React meng-escape output | **Terverifikasi** pada pemindaian sumber aktif. |
| Privasi kamera | `getUserMedia` hanya untuk pratinjau lokal, track dihentikan saat unmount, tidak ada pengiriman/decoding | `scan-view.tsx:17-23,38-41`; **terverifikasi statis**. |
| Modal/aksesibilitas | Modal punya `role="dialog"`/`aria-modal`, tidak ada `onKeyDown` Escape atau focus trap di `app/dashboard/page.tsx` | **Terverifikasi statis** (P2). |
| Klaim finansial | Badge `+4,2% p.a` hardcoded (`hero-balance.tsx:36`) dan grafik tanpa kerugian negatif (`portfolio-card.tsx:32`) berisiko menyesatkan; ada banner "Mode Simulasi Edukasi" (`dashboard.tsx:97-103`) | **Terverifikasi**. |
| Dependensi rentan | 10 temuan audit (1 critical, 1 high, 8 moderate); produksi: 1 moderate `semver` via `sharp` | `npm audit`, lihat §4.3; **terverifikasi**. |
| Tooling agen | `.opencode/plugins/auto-gate.ts` mengimpor `@opencode/plugin` (tidak ada di `package.json`, runtime OpenCode saja); `.agents/` memuat executable Windows 21 MB; `.githooks/pre-commit` tidak aktif | **Terverifikasi**; bukan celah runtime aplikasi tetapi menambah permukaan/ukuran repo. |

---

## 9. Dokumentasi & Git

### 9.1 Dokumentasi

| Dokumen | Kualitas | Temuan |
|---|---|---|
| `README.md` | **Buruk/kurang** | Masih boilerplate `create-next-app` 36 baris (tautan Next.js/Vercel, `npm run dev`); tidak menyebut ASETA, fitur, arsitektur, env var, atau perintah `check`. |
| `docs/architecture.md` | **Kedaluwarsa sebagian** | 522 baris; header menyatakan "verified 2026-10-12", padahal kode berubah setelahnya. Baris 86 menyatakan `app/page.tsx` merender `HeroMascot3D` + `QrisRoundUpSimulator`, padahal `app/page.tsx` hanya mengimpor `QrisRoundUpSimulator` (tanpa `HeroMascot3D`). Masih berguna untuk data domain/localStorage, perlu sinkronisasi. |
| `PROJECT_STATE.md` | **Baik namun perlu pembersihan** | Sangat detail (fitur selesai, roadmap, build status); masih memuat bagian historis/legacy dan roadmap yang sebagian sudah/berbeda dari kode (mis. catatan streak/quest). |
| `AGENTS.md` & `.agents/rules/aseta-coding-standards.md` | **Detail, ada ketidakselarasan** | Standar proyek jelas (larangan library baru, larangan lockfile, standar bahasa), tetapi beberapa dokumen/komentar masih campur bahasa Indonesia/Inggris dan ada referensi yang tidak sinkron dengan struktur aktif. |
| `opencode.json`, `skills-lock.json`, `.codex/`, `.opencode/` | Tooling pengembangan | Berfungsi sebagai konfigurasi agen; `.agents/skills` menyimpan banyak file/skill termasuk executable 21 MB yang membebani repo. |

### 9.2 Statistik Git

| Metrik | Nilai |
|---|---|
| Jumlah commit | 56 |
| Kontributor | 4: Nandy Aziz `<nandyaziz99@gmail.com>` (45 commit), Nanddyyy `<saefulaziz877@gmail.com>` (8), v0 `<it+v0agent@vercel.com>` (2), vercel[bot] `<35613825+vercel[bot]@users.noreply.github.com>` (1) |
| Commit pertama | `1f14f66` — 2026-10-09 — Nanddyyy — "init" |
| Commit terakhir | `25677de` — 2026-12-14 — Nandy Aziz — "chore: align mobile ui spacing, theme tokens, and project state" |
| Branch lokal | `main` (ahead 1 dari `origin/main`: `## main...origin/main [ahead 1]`), `redesign/fintech-v2` |
| Remote | `origin` → `origin/main` |
| Status working tree | Bersih sebelum audit (`git status --short` kosong); setelah audit hanya `AUDIT.md` yang dibuat. |
| Hook pre-commit | `.githooks/pre-commit` ada (menjalankan `npm run check`), tetapi `core.hooksPath` belum diatur sehingga hook tidak aktif di clone ini. |
| Riwayat keamanan | Tidak ada file secret yang pernah dilacak; hanya `.env.example`. |

---

## Ringkasan Temuan Berprioritas

### P0 — Rusak/berbahaya

Tidak ada temuan P0 yang terverifikasi. Aplikasi berhasil di-typecheck, di-lint, dan di-build; tidak ada kebocoran secret yang ditemukan.

### P1 — Penting

| Masalah | Bukti | Dampak | Saran perbaikan | Usaha |
|---|---|---|---|---|
| Klaim pertumbuhan `+4,2% p.a` selalu tampil | `components/aseta/hero-balance.tsx:34-37` (baris 36 hardcode), tanpa cek saldo/snapshot. **Terverifikasi.** | Menyesatkan pengguna soal performa investasi, bahkan saat saldo Rp0 atau belum ada data; risiko kepercayaan pada aplikasi finansial. | Tampilkan hanya jika ada ≥2 snapshot nyata dan hitung dari data; hilangkan fallback hardcode; tambahkan label simulasi yang jelas. | Kecil |
| Validasi state dashboard memakai closure (potensi race) | `app/dashboard/page.tsx:278-318` (`commitSavings`), `345-376` (`handleManualDeposit`), `415-441` (`handleLiquidate`); validasi di luar updater. **Terverifikasi statis; dampak race dugaan (belum direproduksi).** | Double-click/aksi cepat dapat melampaui batas harian, mengurangi saldo melebihi saldo, atau saldo negatif. | Pindahkan validasi ke dalam updater `setState(prev => …)` atau gunakan `useReducer`/ref sinkron; tolak aksi atomik bila validasi gagal. | Sedang |
| `claimQuest` memberi umpan sukses walau klaim gagal | `app/dashboard/page.tsx:382-413`: updater mengembalikan `prev` bila tidak valid (`385-396`), tetapi suara/confetti/toast sukses tetap jalan (`410-412`). **Terverifikasi statis.** | Umpan balik palsu dan efek berulang saat klik ganda/misi belum selesai; pengguna mengira XP naik padahal tidak. | Kembalikan status berhasil/gagal dari updater atau validasi dulu sebelum efek samping; tampilkan toast hanya bila benar-benar diberi reward. | Kecil |
| Streak tidak dihitung ulang saat mount setelah hari terlewat | `app/dashboard/page.tsx:102-107,113-120,249-275`; `applyDailyReset` tidak menyentuh `streak`; hanya update saat transaksi (`312`/`370`). **Terverifikasi statis.** | Streak basi ditampilkan hingga transaksi berikutnya; pengguna salah melihat streak. | Hitung ulang streak di `applyDailyReset`/effect mount berdasarkan `lastActiveDate`; ikuti roadmap `PROJECT_STATE.md`. | Kecil |
| Model XP tidak konsisten antara landing dan dashboard | Land: `components/QrisRoundUpSimulator.tsx:39-40,77,199` (10 rupiah = 1 XP). Dashboard: `components/aseta/dashboard.tsx:50` + `utils/aseta.ts:183-190` (1 rupiah = 1 XP); reward quest menambah `balance` (`app/dashboard/page.tsx:399-400`). **Terverifikasi statis.** | Pengguna mendapat janji/angka evolusi berbeda antara simulasi landing dan dashboard; membingungkan dan sulit diuji. | Tetapkan satu model XP (mis. saldo/10 atau field XP terpisah) dan pakai di semua permukaan serta dokumentasi. | Sedang |
| Tidak ada automated test, script `test`, CI, dan hook pre-commit tidak aktif | `package.json:5-12` tanpa `test`; tidak ada file `*.test.*`/`*.spec.*`; tidak ada `.github/`; `git config core.hooksPath` kosong; `.githooks/pre-commit` ada tetapi manual. **Terverifikasi.** | Regresi logika keuangan/streak/klaim tidak tertangkap; gerbang mutu bergantung disiplin manual. | Tambah unit test domain (`utils/aseta.ts`) dengan runner yang disetujui, aktifkan hook via dokumentasi/ setup, tambahkan CI minimal typecheck+lint+build. | Sedang |
| Dependensi rentan (terutama dev critical/high; prod moderate) | `npm audit`: 1 critical (`cross-spawn` via `eslint`), 1 high (`zod` via `eslint-config-next`), 8 moderate; `--omit=dev`: 1 moderate (`semver` via `sharp`). **Terverifikasi.** | Risiko supply chain/DoS pada tooling atau produksi; critical berefek Windows untuk tooling dev. | Jadwalkan update dependensi/`npm audit fix` setelah persetujuan; kunci versi yang kompatibel; ulangi audit. | Kecil–sedang |

### P2 — Peningkatan

| Masalah | Bukti | Dampak | Saran perbaikan | Usaha |
|---|---|---|---|---|
| QR scanner tidak mendekode QR | `components/aseta/scan-view.tsx:25-76` hanya `getUserMedia`; `jsqr` tidak diimpor; `utils/qris.ts` tidak dipakai. **Terverifikasi statis.** | Fitur "Scan" hanya pratinjau kamera; ekspektasi fitur tidak terpenuhi. | Implementasikan decoding dengan `jsqr` yang sudah ada atau hapus dependensi/klaim fitur jika simulasi memang disengaja; dokumentasikan. | Sedang |
| Banyak kode & aset mati | `components/dashboard/*` (10 file), `HeroMascot3D`, `EvolveGuideView`, `MascotAura`, `ui/button`, `aseta/mascot-stage`, `utils/qris.ts`, SVG template, `public/icon-192/512.png` legacy, `preview-mobile.png`. **Terverifikasi.** | Biaya perawatan, kebingungan kontributor, ukuran repo, dan dependensi tak terpakai. | Putuskan hapus/arsipkan komponen legacy; bersihkan impor/dependensi (`@base-ui/react`, `class-variance-authority`, `@splinetool/*`, `jsqr`) dan aset stale. | Sedang |
| Dependensi tak terpakai | `package.json:13-28`; pemindaian statis: `@base-ui/react`, `class-variance-authority`, `@splinetool/react-spline`, `@splinetool/runtime`, `jsqr`. **Terverifikasi statis** (depcheck/knip tidak tersedia). | Build/install lebih berat dan potensi kerentanan tanpa manfaat. | Hapus setelah persetujuan pemilik; pastikan tidak ada rencana menghidupkan Spline/QR. | Kecil |
| README tidak menjelaskan proyek | `README.md:1-36` masih template create-next-app. **Terverifikasi.** | Onboarding developer baru sulit; setup/env var tidak terdokumentasi. | Tulis ulang README: deskripsi ASETA, fitur, prasyarat Node, `npm ci`, script, env var (`NEXT_PUBLIC_SPLINE_SCENE_URL`), catatan simulasi. | Kecil |
| `docs/architecture.md` kedaluwarsa | Baris 3–4 "verified 2026-10-12"; baris 86 menyebut `app/page.tsx` merender `HeroMascot3D`, padahal impor aktif tidak ada. **Terverifikasi.** | Kontributor/agen bisa mengubah kode berdasarkan peta yang salah. | Sinkronkan arsitektur dengan struktur aktif atau tandai bagian legacy; perbarui tanggal verifikasi. | Kecil |
| Grafik pertumbuhan tidak akurat secara finansial | `components/aseta/portfolio-card.tsx:25,32`: label `Ke-N`, `Math.max(0, total - first)`; `growth` per transaksi tanpa timestamp. **Terverifikasi.** | Tidak bisa melihat kerugian/deret harian; interpretasi performa menyesatkan. | Simpan snapshot harian bertimestamp dan izinkan nilai negatif; tampilkan periode nyata. | Sedang |
| CSS/token tidak konsisten & duplikat | `app/globals.css:267,271,445,449` duplikat `chart-card`; nilai `rgba()` mentah; hex langsung di `aseta-logo.tsx:22,27,31`; `ui/button.tsx` memakai token tak terdefinisi; komentar CSS Indonesia. **Terverifikasi.** | Perawatan tema sulit; komponen mati berpotensi rusak bila dipakai. | Konsolidasikan keyframes/aturan, pakai token `@theme`, hapus util legacy, selaraskan bahasa komentar ke Inggris sesuai standar. | Kecil–sedang |
| Aksesibilitas modal & detail kecil | `app/dashboard/page.tsx` modal `517-642` tanpa focus trap/Escape; `qris-roundup.tsx:44-47` bisa menyimpan cap 0 dari input kosong; `isValidSavingsState` dangkal. **Terverifikasi statis.** | Navigasi keyboard kurang baik; batas harian tak sengaja 0; data localStorage rusak merambat. | Tambah focus trap/Esc/restore focus; validasi cap minimal; validasi item history per field. | Kecil–sedang |
| Repo besar & aset tidak optimal | 371 file ±103 MB; `public` ±74 MB (GIF hingga 15 MB); `impeccable.exe` 21 MB di `.agents`; `.git` ±119 MB. **Terverifikasi.** | Clone/CI lambat, beban bandwidth hosting, gambar berat di perangkat mobile. | Kompres/konversi GIF ke WebP/AVIF atau streaming sesuai level; keluarkan executable/skill berat dari repo (git-lfs/submodule/unduh terpisah). | Sedang |
| Dokumentasi campur bahasa & roadmap basi | `.agents/rules/aseta-coding-standards.md` §12 mewajibkan agen berbahasa Inggris, namun beberapa dokumen/komentar/echo hook berbahasa Indonesia; `PROJECT_STATE.md` masih mencantumkan roadmap yang sudah/berbeda dari kode. **Terverifikasi.** | Standar tidak konsisten dijalankan; roadmap membingungkan. | Audit bahasa pada file agen/dokumen; bersihkan roadmap yang sudah selesai/legacy. | Kecil |
| Klaim/penanda simulasi perlu penguatan | Banner "Mode Simulasi Edukasi" ada di `components/aseta/dashboard.tsx:97-103`, tetapi angka `+4,2% p.a` dan grafik tetap terlihat seperti performa nyata. **Terverifikasi.** | Ekspektasi pengguna terhadap produk finansial nyata dapat keliru. | Perjelas label simulasi di dekat angka performa dan grafik, bukan hanya footer. | Kecil |

---

## Tidak Bisa Diperiksa

Hal-hal berikut dilewati atau tidak dapat diverifikasi dalam audit read-only ini:

1. **Interaksi browser/runtime nyata** — `npm run dev`/`npm run start` tidak dijalankan, tidak ada pengujian visual, klik, atau pengecekan hydration mismatch di konsol browser; temuan perilaku race hanya dari analisis statis (**dugaan** untuk dampak runtime).
2. **Kamera/QR fisik** — izin `getUserMedia`, tampilan kamera di perangkat/HTTPS, dan perilaku `utils/qris.ts` (yang tidak dipakai) tidak diuji.
3. **`npm ci` dari nol** — tidak dijalankan karena `node_modules` sudah terisi dan audit melarang instalasi; hanya `npm ls --depth=0` yang diverifikasi.
4. **`depcheck`/`knip`** — tidak terpasang; `npx --no-install` gagal tanpa opsi instalasi; status dependensi tak terpakai berasal dari pemindaian impor statis.
5. **Automated test** — tidak ada test suite/script untuk dijalankan.
6. **CI/CD, Docker, dan hosting** — tidak ada konfigurasi terkait di repo; deployment nyata tidak diuji.
7. **Scene Spline eksternal** — `NEXT_PUBLIC_SPLINE_SCENE_URL` kosong dan komponen `HeroMascot3D` tidak dirender; tidak ada panggilan jaringan eksternal yang diuji.
8. **Isi `node_modules`, `.next`, dan `package-lock.json`** — diabaikan sesuai instruksi; hanya ukuran/status build yang dilaporkan. File biner besar (GIF, executable) hanya diperiksa keberadaan/ukurannya, bukan isinya.
9. **Formatter** — tidak ada konfigurasi/tool formatter untuk diperiksa.
10. **Sumber eksternal/layanan pihak ketiga** — tidak ada backend/API/database; Google Fonts diakses saat build dan berhasil, tetapi ketersediaan jaringan runtime tidak diuji.
