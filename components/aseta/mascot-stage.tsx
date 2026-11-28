'use client';

import { Check, Sparkles } from 'lucide-react';
import { getMascotLevel, getXpProgress, LEVEL_TITLES } from '@/utils/aseta';
import { missionsFromState, type Mission, type QuestKind } from '@/lib/aseta';
import type { SavingsState } from '@/types';
import { cn } from '@/lib/utils';

type Props = {
  state: SavingsState;
  onClaim: (kind: QuestKind) => void;
  onMascotTap: () => void;
};

const fmt = (n: number) => new Intl.NumberFormat('id-ID').format(n);

export function MascotStage({ state, onClaim, onMascotTap }: Props) {
  const mascot = getMascotLevel(state.balance);
  const xp = getXpProgress(state.balance);
  const pct = Math.min(100, xp.percent);
  const missions: Mission[] = missionsFromState(state);

  return (
    <section id="misi" aria-labelledby="mascot-title" className="scroll-mt-20 overflow-hidden rounded-3xl border border-line bg-white">
      <div className="relative flex flex-col items-center bg-linear-to-b from-emerald-50 to-white px-5 pt-6 pb-4">
        <div className="flex w-full items-center justify-between">
          <h2 id="mascot-title" className="text-sm font-semibold text-muted">{mascot.name}</h2>
          <span className="flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-700 ring-1 ring-gold-200">
            <Sparkles className="size-3" aria-hidden />
            Level {mascot.level}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted">{LEVEL_TITLES[mascot.level - 1]}</p>

        <div className="relative mt-4 flex size-44 items-center justify-center">
          <div aria-hidden className="absolute inset-0 animate-pulse rounded-full bg-sage/30 blur-2xl" />
          <div aria-hidden className="absolute inset-3 rounded-full bg-linear-to-br from-white to-emerald-100 ring-1 ring-line" />
          <div aria-hidden className="absolute bottom-3 h-4 w-28 rounded-full bg-forest/10 blur-md" />
          <button
            type="button"
            onClick={onMascotTap}
            aria-label={`Sapa ${mascot.name} untuk progres misi harian`}
            className="relative flex size-36 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF mascot */}
            <img
              src={mascot.gif}
              alt={`Maskot naga ASETA level ${mascot.level}`}
              width={150}
              height={150}
              className="size-36 rounded-full object-cover mix-blend-multiply"
            />
          </button>
        </div>
      </div>

      <div className="px-5 pb-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-forest">XP</span>
          <span className="text-muted tabular-nums">
            <span className="font-semibold text-forest">{fmt(xp.current)}</span> / {fmt(xp.next)} XP
          </span>
        </div>
        <div
          className="xp-track mt-2 h-2 overflow-hidden rounded-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={xp.next}
          aria-valuenow={xp.current}
          aria-label="Progres XP"
        >
          <div className="xp-fill h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>

        <h3 className="mt-5 text-xs font-semibold text-muted">Misi Harian</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {missions.map((m) => (
            <li key={m.id} className="flex items-center gap-2">
              <span
                className={cn(
                  'flex min-w-0 flex-1 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1',
                  m.done
                    ? 'bg-emerald-50 text-brand ring-line'
                    : 'bg-white text-muted ring-line',
                )}
              >
                <span
                  className={cn(
                    'flex size-4 items-center justify-center rounded-full',
                    m.done ? 'bg-brand text-white' : 'ring-1 ring-line',
                  )}
                >
                  {m.done && <Check className="size-2.5" strokeWidth={3} aria-hidden />}
                </span>
                {m.label}
                <span className="font-semibold text-gold-700 tabular-nums">+{m.xp}</span>
                <span className="sr-only">{m.done ? 'selesai' : 'belum selesai'}</span>
              </span>
              {m.done && !m.claimed && (
                <button
                  type="button"
                  onClick={() => onClaim(m.id)}
                  className="flex min-h-11 shrink-0 items-center rounded-full bg-brand px-3 text-xs font-bold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
                  aria-label={`Klaim ${m.xp} XP untuk misi ${m.label}`}
                >
                  Klaim
                </button>
              )}
              {m.claimed && (
                <span className="shrink-0 text-[11px] font-semibold text-muted">Diklaim</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
