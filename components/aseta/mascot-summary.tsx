import { ChevronRight, Sparkles } from 'lucide-react';
import { getMascotLevel, getXpProgress } from '@/utils/aseta';

type Props = {
  balance: number;
  onViewEvolution: () => void;
};

/** Compact mascot card for the Beranda overview. */
export function MascotSummary({ balance, onViewEvolution }: Props) {
  const mascot = getMascotLevel(balance);
  const xp = getXpProgress(balance);

  return (
    <section aria-labelledby="mascot-summary-title" className="rounded-3xl border border-line bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 id="mascot-summary-title" className="text-sm font-semibold text-muted">Naga Aseta</h2>
        <span className="flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-700 ring-1 ring-gold-200">
          <Sparkles className="size-3" aria-hidden />
          Lv {mascot.level}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF mascot */}
        <img
          src={mascot.gif}
          alt={`Maskot naga ASETA level ${mascot.level}`}
          width={64}
          height={64}
          className="size-16 shrink-0 rounded-2xl bg-emerald-50 object-contain"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-forest">{mascot.title}</p>
          <p className="mt-0.5 text-xs text-muted tabular-nums">
            {xp.current.toLocaleString('id-ID')} / {xp.next.toLocaleString('id-ID')} XP
          </p>
          <div className="xp-track mt-2 h-1.5 overflow-hidden rounded-full">
            <div className="xp-fill h-full rounded-full" style={{ width: `${xp.percent}%` }} />
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onViewEvolution}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border border-line text-xs font-bold text-brand transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
      >
        Lihat Evolusi <ChevronRight className="size-3.5" aria-hidden />
      </button>
    </section>
  );
}
