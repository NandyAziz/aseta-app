'use client';

import { Check } from 'lucide-react';
import type { Mission, QuestKind } from '@/lib/aseta';
import { cn } from '@/lib/utils';

type Props = {
  missions: Mission[];
  onClaim: (kind: QuestKind) => void;
};

/** Daily quest rows with a claim button for every completed, unclaimed quest. */
export function MissionList({ missions, onClaim }: Props) {
  return (
    <ul className="flex flex-col gap-2">
      {missions.map((m) => (
        <li key={m.id} className="flex items-center gap-2">
          <span
            className={cn(
              'flex min-w-0 flex-1 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1',
              m.done ? 'bg-emerald-50 text-brand ring-line' : 'bg-white text-muted ring-line',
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
          {m.claimed && <span className="shrink-0 text-[11px] font-semibold text-muted">Diklaim</span>}
        </li>
      ))}
    </ul>
  );
}
