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
    <ul className="divide-y divide-hairline">
      {missions.map(m => (
        <li key={m.id} className="flex min-h-14 items-center gap-3 py-2">
          <span
            className={cn(
              'flex size-5 shrink-0 items-center justify-center rounded-full',
              m.done ? 'bg-brand text-white' : 'border border-hairline-strong bg-surface',
            )}
            aria-hidden
          >
            {m.done && <Check className="size-3" strokeWidth={2.5} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-ink">{m.label}</span>
            <span className="block text-[11px] font-medium text-gold-700 tabular-nums">
              +{m.xp} XP
            </span>
            <span className="sr-only">{m.done ? 'selesai' : 'belum selesai'}</span>
          </span>
          {m.done && !m.claimed && (
            <button
              type="button"
              onClick={() => onClaim(m.id)}
              className="flex min-h-11 shrink-0 items-center rounded-lg bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              aria-label={`Klaim ${m.xp} XP untuk misi ${m.label}`}
            >
              Klaim
            </button>
          )}
          {m.claimed && (
            <span className="shrink-0 pr-1 text-[11px] font-medium text-ink-muted">Diklaim</span>
          )}
        </li>
      ))}
    </ul>
  );
}
