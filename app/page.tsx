import Link from 'next/link';
import Image from 'next/image';
import { Coins, Lock, QrCode, Rocket, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { EVOLUTION_STAGES } from '@/utils/aseta';
import QrisRoundUpSimulator from '@/components/QrisRoundUpSimulator';

/** Three short reasons to use ASETA — the fintech v2 benefit strip. */
const KEUNGGULAN = [
  {
    Icon: Coins,
    title: 'Receh jadi aset',
    body: 'Pembulatan QRIS ke Rp5.000 terdekat otomatis kamu tabung.',
  },
  {
    Icon: TrendingUp,
    title: 'Auto-invest 60/40',
    body: 'Emas Digital dan Reksadana Pasar Uang bekerja tanpa perlu ribet.',
  },
  {
    Icon: Sparkles,
    title: 'Naga ikut tumbuh',
    body: 'Setiap rupiah jadi XP untuk menetas dan berevolusi sampai Lv 10.',
  },
] as const;

/** Alur kerja ASETA — dipakai pada bagian "Cara kerja". */
const LANGKAH = [
  {
    Icon: QrCode,
    step: '01',
    title: 'Bayar pakai QRIS',
    description: 'Belanja apa pun seperti biasa — cukup pindai kode QRIS untuk membayar.',
  },
  {
    Icon: TrendingUp,
    step: '02',
    title: 'Pembulatan otomatis',
    description:
      'Sisa pembayaran dibulatkan ke Rp5.000 terdekat, lalu diputar ke Emas Digital & Reksadana.',
  },
  {
    Icon: Sparkles,
    step: '03',
    title: 'Naga Aseta berevolusi',
    description:
      'Setiap kembalian memberi XP. Kumpulkan terus sampai Aseta menetas jadi naga dewasa.',
  },
] as const;

/** Per-stage one-liners for the evolution strip (keyed by stage name). */
const EVOLUSI_BLURB: Record<string, string> = {
  'Telur Aseta': 'Masih malu-malu. Sesekali goyang kalau diketuk.',
  'Aseta Muda': 'Menetas! Koin-koin receh mulai menumpuk di sekitarnya.',
  'Aseta Dewasa': 'Naga dewasa — aura emas mulai menyala.',
  'Aseta Legenda': 'Level maksimal. Portofolio 60/40-mu sudah jadi kebiasaan.',
};

/**
 * Landing page ASETA — alabaster clean canvas, Deep Emerald hero and Warm Gold
 * accents, with the dragon mascot, a live simulator and a clear dashboard CTA.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-clip bg-ivory text-forest">
      {/* Bilah atas */}
      <header className="sticky top-0 z-50 border-b border-line/60 bg-ivory/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="ASETA beranda">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-sm font-black text-white">
              A
            </span>
            <span className="text-lg font-black tracking-tight text-forest">ASETA</span>
          </Link>
          <Link
            href="/dashboard"
            className="flex min-h-11 items-center rounded-full border border-gold-200 bg-gold-50 px-4 text-xs font-bold text-gold-700 transition-colors hover:bg-gold-100 sm:text-sm"
          >
            Masuk Dashboard
          </Link>
        </div>
      </header>

      <main>
        {/* Hero — Deep Emerald gradient + Warm Gold */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6 sm:px-6 lg:pt-10">
          <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-dark via-brand to-brand px-6 py-10 text-white shadow-sm sm:px-10 sm:py-14 lg:px-14">
            <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-gold/15 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-28 left-10 size-72 rounded-full bg-sage/15 blur-3xl" />
            <div className="relative grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
              <div className="text-center lg:text-left">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/20 px-3.5 py-1.5 text-xs font-bold text-gold-100 ring-1 ring-gold/40">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Auto Round-Up Investment
                </span>
                <h1 className="mt-4 text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                  Ubah Kembalian Belanja Jadi{' '}
                  <span className="text-gold">Naga Aset Digital</span>
                </h1>
                <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg lg:mx-0">
                  Nabung otomatis lewat pembulatan QRIS sambil merawat naga Aseta sampai berevolusi.
                </p>
                <Link
                  href="/dashboard"
                  className="group mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-gold px-6 py-3.5 text-sm font-black text-forest shadow-sm transition-all duration-200 active:scale-95 hover:bg-gold-200 sm:text-base"
                >
                  Masuk ke Dashboard
                  <Rocket className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </div>

              {/* Panggung naga — gif asli, bukan placeholder */}
              <div className="relative mx-auto flex h-64 w-full max-w-md items-center justify-center sm:h-80">
                <div aria-hidden className="absolute inset-6 rounded-full bg-linear-to-br from-white/25 to-gold/20 blur-2xl" />
                <div aria-hidden className="absolute inset-12 rounded-full ring-1 ring-gold/30" />
                <Image
                  src="/mascot3.gif"
                  alt="Naga Aseta, maskot aplikasi"
                  width={280}
                  height={280}
                  unoptimized
                  priority
                  className="relative h-60 w-60 rounded-full object-contain drop-shadow-2xl sm:h-72 sm:w-72"
                />
                <span className="absolute bottom-2 right-4 rounded-full bg-gold px-3 py-1 text-[11px] font-black text-forest ring-1 ring-gold-200">
                  Lv 3 · Aseta Muda
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3 kartu keunggulan */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {KEUNGGULAN.map(({ Icon, title, body }) => (
              <div
                key={title}
                className="rounded-3xl border border-line bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md sm:p-6"
              >
                <span className="flex size-11 items-center justify-center rounded-2xl bg-gold-50 text-gold-700 ring-1 ring-gold-100">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h2 className="mt-4 text-base font-black text-forest sm:text-lg">{title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Simulator interaktif */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-14 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-black uppercase tracking-widest text-brand">
              Simulasi Interaktif
            </p>
            <h2 className="mt-2 text-2xl font-black text-forest sm:text-3xl">
              Coba hitung round-up-mu sendiri
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
              Geser nominal belanja dan lihat berapa yang otomatis kamu tabung beserta XP untuk
              Aseta.
            </p>
          </div>
          <div className="mx-auto mt-8 max-w-3xl">
            <QrisRoundUpSimulator />
          </div>
        </section>

        {/* Cara kerja */}
        <section className="border-y border-line bg-white/60">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-black uppercase tracking-widest text-brand">Cara kerja</p>
              <h2 className="mt-2 text-2xl font-black text-forest sm:text-3xl">
                Tiga langkah, tanpa drama
              </h2>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {LANGKAH.map(({ Icon, step, title, description }) => (
                <div
                  key={step}
                  className="rounded-3xl border border-line bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md sm:p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand/10 text-brand">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="text-3xl font-black text-forest/15">{step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-black text-forest sm:text-lg">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Strip evolusi */}
        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-black uppercase tracking-widest text-brand">
              Perjalanan evolusi
            </p>
            <h2 className="mt-2 text-2xl font-black text-forest sm:text-3xl">
              Semakin rajin nabung, semakin besar nagamu
            </h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EVOLUTION_STAGES.map(({ fromLevel, toLevel, name, gif }) => (
              <div
                key={name}
                className="flex flex-col items-center rounded-3xl border border-line bg-white p-5 text-center shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
              >
                <span className="inline-flex items-center rounded-full bg-gold-50 px-3 py-1 text-[11px] font-bold text-gold-700 ring-1 ring-gold-200">
                  {fromLevel === toLevel ? `Lv ${fromLevel}` : `Lv ${fromLevel} – ${toLevel}`}
                </span>
                <Image
                  src={gif}
                  alt={`Maskot tahap ${name}`}
                  width={96}
                  height={96}
                  className="mt-3 h-24 w-24 object-contain"
                  unoptimized
                />
                <h3 className="mt-3 text-base font-black text-forest">{name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{EVOLUSI_BLURB[name]}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA akhir */}
        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-gold-200 bg-gold-50 px-6 py-8 sm:flex-row sm:px-10">
            <div>
              <h2 className="text-xl font-black text-forest sm:text-2xl">
                Siap memutar recehmu jadi aset?
              </h2>
              <p className="mt-1 text-sm text-muted">
                Coba simulasi penuhnya — gratis, tanpa uang sungguhan.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-black text-white transition-colors hover:bg-brand-dark"
            >
              Buka Dashboard <Rocket className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      {/* Kaki halaman */}
      <footer className="border-t border-line bg-ivory">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 sm:flex-row sm:px-6">
          <p className="text-xs text-muted">© 2026 ASETA — Naga Penjelajah Asetmu</p>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Lock className="size-3" aria-hidden />
            Investasi mengandung risiko — pantau simulasimu langsung di dashboard.
          </p>
        </div>
      </footer>
    </div>
  );
}
