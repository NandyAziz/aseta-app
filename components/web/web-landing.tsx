import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Coins, Lock, QrCode, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { EVOLUTION_STAGES, mascotInfoForLevel } from '@/utils/aseta';
import QrisRoundUpSimulator from '@/components/QrisRoundUpSimulator';
import { AsetaLogo } from '@/components/aseta/aseta-logo';

const HERO_MASCOT = mascotInfoForLevel(3);

/** Three short reasons to use ASETA. */
const BENEFITS = [
  {
    Icon: Coins,
    title: 'Receh jadi aset',
    body: 'Pembulatan QRIS ke Rp5.000 terdekat otomatis ditabung.',
  },
  {
    Icon: TrendingUp,
    title: 'Alokasi 60/40',
    body: 'Masuk ke Emas Digital dan Reksadana Pasar Uang.',
  },
  {
    Icon: Sparkles,
    title: 'Naga ikut tumbuh',
    body: 'Setiap rupiah menjadi XP hingga level 10.',
  },
] as const;

/** How ASETA works — rendered in the "Cara kerja" section. */
const STEPS = [
  {
    Icon: QrCode,
    step: '01',
    title: 'Bayar pakai QRIS',
    description: 'Pindai kode QRIS dan bayar seperti biasa.',
  },
  {
    Icon: TrendingUp,
    step: '02',
    title: 'Pembulatan otomatis',
    description: 'Sisa pembayaran ke Rp5.000 terdekat masuk portofolio 60/40.',
  },
  {
    Icon: Sparkles,
    step: '03',
    title: 'Aseta berevolusi',
    description: 'Setiap rupiah menambah XP untuk menaikkan level Aseta.',
  },
] as const;

/** Per-stage one-liners for the evolution strip (keyed by stage name). */
const EVOLUTION_BLURB: Record<string, string> = {
  'Telur Aseta': 'Mulai mengumpulkan receh pertama.',
  'Aseta Muda': 'Menetas setelah tabungan bertambah.',
  'Aseta Dewasa': 'Terbiasa menabung otomatis tiap hari.',
  'Aseta Legenda': 'Level maksimal dengan portofolio 60/40.',
};

/**
 * Landing page ASETA — flat green-gold surfaces sharing the dashboard design
 * tokens, a compact product story, and an interactive QRIS simulator.
 */
export default function WebLanding() {
  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-clip bg-canvas text-ink antialiased">
      {/* Top bar */}
      <header className="safe-top sticky top-0 z-30 border-b border-hairline bg-surface">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-2" aria-label="ASETA beranda">
            <AsetaLogo className="size-8" />
            <span className="text-base font-semibold tracking-tight text-ink">ASETA</span>
          </Link>
          <Link
            href="/dashboard"
            className="flex min-h-11 items-center rounded-xl bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:text-sm"
          >
            Masuk Dashboard
          </Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto w-full max-w-5xl px-4 pb-10 pt-8 sm:px-6 sm:pt-12">
          <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-medium text-brand">
                <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden />
                Auto Round-Up Investment
              </span>
              <h1 className="mt-4 text-[32px] font-semibold leading-[1.12] tracking-tight text-ink sm:text-4xl lg:text-[44px]">
                Ubah kembalian belanja jadi{' '}
                <span className="text-brand">naga aset digital.</span>
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-soft sm:text-base">
                Tabung otomatis lewat pembulatan QRIS, terbagi ke Emas Digital dan Reksadana
                Pasar Uang. Aseta tumbuh seiring XP-mu.
              </p>
              <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                <Link
                  href="/dashboard"
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-auto"
                >
                  Masuk ke Dashboard
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
                </Link>
                <a
                  href="#simulasi"
                  className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-hairline bg-surface px-5 text-sm font-medium text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-auto"
                >
                  Coba simulator
                </a>
              </div>
            </div>

            <div className="mx-auto flex w-full max-w-sm flex-col items-center rounded-2xl border border-hairline bg-surface p-6">
              <div className="flex size-56 items-center justify-center rounded-xl bg-gold-50 sm:size-64">
                <Image
                  src="/mascot3.gif"
                  alt="Naga Aseta, maskot aplikasi"
                  width={224}
                  height={224}
                  unoptimized
                  priority
                  className="size-48 object-contain sm:size-56"
                />
              </div>
              <div className="mt-4 flex w-full items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink">Aseta</p>
                  <p className="text-[11px] text-ink-muted">Maskot penjelajah asetmu</p>
                </div>
                <span className="shrink-0 rounded-full bg-gold-50 px-2.5 py-1 text-[11px] font-medium text-gold-700 tabular-nums">
                  Lv 3 · {HERO_MASCOT.name}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="border-y border-hairline bg-surface">
          <div className="mx-auto grid w-full max-w-5xl divide-y divide-hairline px-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {BENEFITS.map(({ Icon, title, body }) => (
              <div key={title} className="flex items-start gap-3 px-4 py-4 sm:px-6 sm:py-5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-ink">{title}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive simulator */}
        <section id="simulasi" className="mx-auto w-full max-w-5xl scroll-mt-16 px-4 py-10 sm:px-6 sm:py-12">
          <div className="mx-auto max-w-md text-center">
            <p className="text-[11px] font-semibold text-brand">Simulasi</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              Coba hitung round-up-mu
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Ubah nominal belanja untuk melihat tabungan dan XP yang didapat Aseta.
            </p>
          </div>
          <div className="mt-6">
            <QrisRoundUpSimulator />
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-hairline bg-surface">
          <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
            <div className="max-w-md">
              <p className="text-[11px] font-semibold text-brand">Cara kerja</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
                Tiga langkah sederhana
              </h2>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-3 sm:gap-8">
              {STEPS.map(({ Icon, step, title, description }) => (
                <div key={step} className="min-w-0">
                  <div className="flex items-center gap-2 text-ink-muted">
                    <Icon className="size-4 text-brand" strokeWidth={1.75} aria-hidden />
                    <span className="text-[11px] font-medium tabular-nums">{step}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-ink">{title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Evolution strip */}
        <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="mx-auto max-w-md text-center">
            <p className="text-[11px] font-semibold text-brand">Perjalanan evolusi</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
              Semakin rutin, semakin kuat
            </h2>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EVOLUTION_STAGES.map(({ fromLevel, toLevel, name, gif }) => (
              <div
                key={name}
                className="flex min-w-0 flex-col items-center rounded-2xl border border-hairline bg-surface p-4 text-center"
              >
                <span className="inline-flex items-center rounded-full bg-gold-50 px-2.5 py-1 text-[11px] font-medium text-gold-700 tabular-nums">
                  {fromLevel === toLevel ? `Lv ${fromLevel}` : `Lv ${fromLevel}–${toLevel}`}
                </span>
                <Image
                  src={gif}
                  alt={`Maskot tahap ${name}`}
                  width={88}
                  height={88}
                  className="mt-2 size-20 object-contain sm:size-24"
                  unoptimized
                />
                <h3 className="mt-2 text-sm font-semibold text-ink">{name}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
                  {EVOLUTION_BLURB[name]}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto w-full max-w-5xl px-4 pb-12 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-hairline bg-brand-soft px-5 py-6 sm:flex-row sm:items-center sm:px-6">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
                Siap menabung receh?
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                Coba prototipe simulasi lengkapnya di dashboard.
              </p>
            </div>
            <Link
              href="/dashboard"
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Buka Dashboard
              <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-hairline bg-surface">
        <div className="safe-frame-plain mx-auto flex w-full max-w-5xl flex-col items-start justify-between gap-2 px-4 pt-6 sm:flex-row sm:items-center sm:px-6">
          <p className="text-[11px] text-ink-muted">© 2027 ASETA — Naga Penjelajah Asetmu</p>
          <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <Lock className="size-3" strokeWidth={1.75} aria-hidden />
            Prototipe simulasi — tanpa uang sungguhan.
          </p>
        </div>
      </footer>
    </div>
  );
}
