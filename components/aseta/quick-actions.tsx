'use client';

import { PiggyBank, PlusCircle, QrCode, Trophy } from 'lucide-react';
import type { AsetaTab } from '@/lib/aseta';

type Props = {
  onDeposit: () => void;
  onNavigate: (tab: AsetaTab) => void;
  onFocusGoal: () => void;
};

/** Four primary actions in a single flat row. */
export function QuickActions({ onDeposit, onNavigate, onFocusGoal }: Props) {
  const actions = [
    {
      label: 'Scan QRIS',
      icon: QrCode,
      tint: 'bg-brand-soft text-brand',
      onClick: () => onNavigate('scan'),
    },
    {
      label: 'Setor Manual',
      icon: PlusCircle,
      tint: 'bg-brand-soft text-brand',
      onClick: onDeposit,
    },
    {
      label: 'Kantong',
      icon: PiggyBank,
      tint: 'bg-subtle text-ink-soft',
      onClick: onFocusGoal,
    },
    {
      label: 'Misi XP',
      icon: Trophy,
      tint: 'bg-gold-50 text-gold-700',
      onClick: () => onNavigate('evolve'),
    },
  ];

  return (
    <nav aria-label="Aksi cepat" className="rounded-2xl border border-hairline bg-surface px-2 py-3">
      <div className="grid grid-cols-4 gap-1">
        {actions.map(({ label, icon: Icon, tint, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl px-1 py-1.5 transition-colors active:bg-subtle/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <span className={`flex size-11 items-center justify-center rounded-full ${tint}`}>
              <Icon className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="text-center text-[12px] font-medium leading-tight text-ink">{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
