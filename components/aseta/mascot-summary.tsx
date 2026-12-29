'use client';

import { ChevronRight } from 'lucide-react';
import { getMascotLevel, getXpProgress } from '@/utils/aseta';

type Props = {
  totalXp: number;
  onViewEvolution: () => void;
};

/** Compact single-row mascot strip for the Beranda overview. */
export function MascotSummary({ totalXp, onViewEvolution }: Props) {
  const mascot = getMascotLevel(totalXp);
  const xp = getXpProgress(totalXp);

  return (
    <section
      aria-labelledby="mascot-summary-title"
      className="rounded-2xl border border-hairline bg-surface p-2"
    >
      <h2 id="mascot-summary-title" className="sr-only">
        Naga Aseta
      </h2>
      <button
        type="button"
        onClick={onViewEvolution}
        aria-label={`Lihat Evolusi, ${mascot.name} level ${mascot.level}`}
        className="flex min-h-14 w-full items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-colors active:bg-subtle/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF mascot */}
        <img
          src={mascot.gif}
          alt={`Maskot naga ASETA level ${mascot.level}`}
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-xl bg-gold-50 object-contain"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="truncate text-[13px] font-semibold text-ink">{mascot.name}</p>
              <span className="shrink-0 rounded-md bg-gold-50 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-gold-700 tabular-nums">
                Lv {mascot.level}
              </span>
            </div>
            <span className="shrink-0 text-[11px] text-ink-muted tabular-nums">
              {xp.current.toLocaleString('id-ID')} / {xp.next.toLocaleString('id-ID')} XP
            </span>
          </div>
          <div className="xp-track mt-2 h-1 overflow-hidden rounded-full" aria-hidden>
            <div className="xp-fill h-full rounded-full" style={{ width: `${xp.percent}%` }} />
          </div>
        </div>
        <ChevronRight className="size-4 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
      </button>
    </section>
  );
}
