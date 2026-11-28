'use client';

import { PiggyBank, PlusCircle, QrCode, Trophy } from 'lucide-react';
import type { AsetaTab } from '@/lib/aseta';

type Props = {
  onDeposit: () => void;
  onNavigate: (tab: AsetaTab) => void;
  onFocusGoal: () => void;
};

export function QuickActions({ onDeposit, onNavigate, onFocusGoal }: Props) {
  const actions = [
    {
      label: 'Scan QRIS',
      icon: QrCode,
      tint: 'bg-emerald-50 text-brand ring-line',
      onClick: () => onNavigate('scan'),
    },
    {
      label: 'Setor Manual',
      icon: PlusCircle,
      tint: 'bg-gold-50 text-gold-700 ring-gold-100',
      onClick: onDeposit,
    },
    {
      label: 'Kantong',
      icon: PiggyBank,
      tint: 'bg-sage/20 text-forest ring-line',
      onClick: onFocusGoal,
    },
    {
      label: 'Misi XP',
      icon: Trophy,
      tint: 'bg-gold-50 text-gold-700 ring-gold-100',
      onClick: () => onNavigate('evolve'),
    },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 rounded-2xl border border-line bg-white p-3 md:p-4">
      {actions.map(({ label, icon: Icon, tint, onClick }) => (
        <button
          key={label}
          type="button"
          onClick={onClick}
          className="group flex min-h-11 flex-col items-center gap-2 rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
        >
          <span className={`flex size-12 items-center justify-center rounded-full ring-1 transition-transform group-hover:scale-105 group-active:scale-95 ${tint}`}>
            <Icon className="size-5" aria-hidden />
          </span>
          <span className="text-center text-xs font-medium leading-tight text-forest">{label}</span>
        </button>
      ))}
    </div>
  );
}
