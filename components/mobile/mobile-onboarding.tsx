'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, ShieldCheck, Sparkles, TrendingUp, Wallet } from 'lucide-react';
import { registerAndroidBackButton } from '@/lib/native';

type MobileOnboardingProps = {
  onComplete: () => void;
};

const SLIDE_COUNT = 3;

/** Full-screen native onboarding with three horizontal snap slides. */
export default function MobileOnboarding({ onComplete }: MobileOnboardingProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const slideIndexRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  function moveTo(next: number) {
    const clamped = Math.max(0, Math.min(SLIDE_COUNT - 1, next));
    slideIndexRef.current = clamped;
    setSlideIndex(clamped);
    const container = scrollRef.current;
    if (!container) return;
    const left = container.clientWidth * clamped;
    try {
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ left, behavior: 'smooth' });
      } else {
        container.scrollLeft = left;
      }
    } catch {
      container.scrollLeft = left;
    }
  }

  function handleScroll() {
    const container = scrollRef.current;
    if (!container || container.clientWidth <= 0) return;
    const next = Math.max(
      0,
      Math.min(SLIDE_COUNT - 1, Math.round(container.scrollLeft / container.clientWidth)),
    );
    if (next !== slideIndexRef.current) {
      slideIndexRef.current = next;
      setSlideIndex(next);
    }
  }

  // Hardware Back steps through onboarding slides while this screen is mounted.
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void registerAndroidBackButton(() => {
      const current = slideIndexRef.current;
      if (current <= 0) return false;
      const next = current - 1;
      slideIndexRef.current = next;
      setSlideIndex(next);
      const container = scrollRef.current;
      if (container) {
        const left = container.clientWidth * next;
        try {
          if (typeof container.scrollTo === 'function') {
            container.scrollTo({ left, behavior: 'smooth' });
          } else {
            container.scrollLeft = left;
          }
        } catch {
          container.scrollLeft = left;
        }
      }
      return true;
    })
      .then(remove => {
        if (disposed) remove();
        else cleanup = remove;
      })
      .catch(() => {});
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  const isLast = slideIndex === SLIDE_COUNT - 1;

  return (
    <div
      data-testid="mobile-onboarding"
      className="safe-top safe-bottom flex min-h-dvh w-full flex-col bg-canvas text-ink antialiased"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-3">
        <span className="text-sm font-semibold tracking-tight text-brand">ASETA</span>
        <button
          type="button"
          onClick={onComplete}
          className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Lewati
        </button>
      </header>

      <div
        ref={scrollRef}
        data-testid="onboarding-slides"
        onScroll={handleScroll}
        className="flex w-full min-w-0 snap-x snap-mandatory overflow-x-auto"
        style={{ touchAction: 'pan-x pan-y' }}
      >
        {/* Slide 1 — tabung receh jadi aset */}
        <section
          aria-label="Slide 1 dari 3: Tabung receh jadi aset"
          className="flex w-full shrink-0 snap-start snap-always flex-col justify-center px-5 py-6"
        >
          <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
            <div className="flex size-48 items-center justify-center rounded-2xl bg-gold-50 sm:size-56">
              <Image
                src="/mascot3.gif"
                alt="Maskot Aseta"
                width={192}
                height={192}
                unoptimized
                className="size-40 object-contain sm:size-48"
              />
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-medium text-brand">
              <Wallet className="size-3.5" strokeWidth={1.75} aria-hidden />
              Tabungan otomatis
            </span>
            <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-ink">
              Tabung receh jadi aset
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
              Setiap receh dari pembulatan transaksi QRIS-mu otomatis masuk ke portofolio 60/40.
            </p>
          </div>
        </section>

        {/* Slide 2 — pembulatan QRIS & alokasi 60/40 */}
        <section
          aria-label="Slide 2 dari 3: Pembulatan QRIS dan alokasi 60/40"
          className="flex w-full shrink-0 snap-start snap-always flex-col justify-center px-5 py-6"
        >
          <div className="mx-auto flex w-full max-w-md flex-col">
            <div className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <TrendingUp className="size-9" strokeWidth={1.75} aria-hidden />
            </div>
            <h2 className="mt-6 text-center text-2xl font-semibold leading-tight tracking-tight text-ink">
              Pembulatan QRIS &amp; alokasi 60/40
            </h2>
            <p className="mt-3 text-center text-sm leading-relaxed text-ink-soft">
              Selisih pembayaran ke Rp5.000 terdekat dibagi otomatis:
            </p>
            <div className="mt-5 grid gap-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3">
                <span className="text-sm font-medium text-ink">Emas Digital</span>
                <span className="text-sm font-semibold tabular-nums text-gold-700">60%</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-4 py-3">
                <span className="text-sm font-medium text-ink">Reksadana Pasar Uang</span>
                <span className="text-sm font-semibold tabular-nums text-brand">40%</span>
              </div>
            </div>
            <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden />
              1 rupiah = 1 XP untuk Aseta
            </p>
          </div>
        </section>

        {/* Slide 3 — evolusi Aseta */}
        <section
          aria-label="Slide 3 dari 3: Aseta ikut berevolusi"
          className="flex w-full shrink-0 snap-start snap-always flex-col justify-center px-5 py-6"
        >
          <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
            <div className="flex items-end justify-center gap-2 rounded-2xl bg-gold-50 px-5 py-3">
              <Image
                src="/mascot1.gif"
                alt="Aseta level 1"
                width={88}
                height={88}
                unoptimized
                className="size-20 object-contain sm:size-24"
              />
              <Image
                src="/mascot10.gif"
                alt="Aseta level 10"
                width={112}
                height={112}
                unoptimized
                className="size-24 object-contain sm:size-28"
              />
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-gold-50 px-3 py-1 text-[11px] font-medium text-gold-700">
              <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden />
              Lv 1–10
            </span>
            <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-ink">
              Aseta ikut berevolusi
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
              Kumpulkan XP dari setiap tabungan dan saksikan Aseta tumbuh dari telur hingga
              legenda di Lv 1–10.
            </p>
          </div>
        </section>
      </div>

      <footer className="flex shrink-0 flex-col items-center gap-3 px-5 pb-4 pt-2">
        <div className="flex items-center gap-1.5" aria-hidden>
          {Array.from({ length: SLIDE_COUNT }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all ${
                index === slideIndex ? 'w-5 bg-brand' : 'w-1.5 bg-hairline'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => (isLast ? onComplete() : moveTo(slideIndex + 1))}
          className="flex h-12 w-full max-w-md items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {isLast ? 'Mulai' : 'Lanjut'}
          {!isLast && <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />}
        </button>
      </footer>
    </div>
  );
}
