'use client';

import { Flame, RotateCcw, Sparkles } from 'lucide-react';
import type { AsetaTab } from '@/lib/aseta';

type Props = {
  streak: number;
  level: number;
  active: AsetaTab;
  onReset: () => void;
  onNavigate: (tab: AsetaTab) => void;
};

export function TopNav({ streak, level, active, onReset, onNavigate }: Props) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-ivory/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 md:px-6">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          aria-label="ASETA beranda"
        >
          <span className="flex size-8 items-center justify-center rounded-xl bg-linear-to-br from-brand-dark to-brand text-sm font-extrabold text-white">
            A
          </span>
          <span className="text-lg font-extrabold tracking-tight text-forest">ASETA</span>
        </button>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-6 text-sm font-medium text-muted md:flex">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-current={active === 'home' ? 'page' : undefined}
            className={active === 'home' ? 'font-semibold text-brand' : 'transition-colors hover:text-forest'}
          >
            Beranda
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            aria-current={active === 'scan' ? 'page' : undefined}
            className={active === 'scan' ? 'font-semibold text-brand' : 'transition-colors hover:text-forest'}
          >
            Scan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            aria-current={active === 'history' ? 'page' : undefined}
            className={active === 'history' ? 'font-semibold text-brand' : 'transition-colors hover:text-forest'}
          >
            Riwayat
          </button>
          <button
            type="button"
            onClick={() => onNavigate('evolve')}
            aria-current={active === 'evolve' ? 'page' : undefined}
            className={active === 'evolve' ? 'font-semibold text-brand' : 'transition-colors hover:text-forest'}
          >
            Evolusi
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-700 tabular-nums ring-1 ring-gold-100">
            <Flame className="size-3.5" aria-hidden />
            {streak}
            <span className="sr-only">hari beruntun</span>
          </span>
          <span className="flex items-center gap-1 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-700 ring-1 ring-gold-200">
            <Sparkles className="size-3.5" aria-hidden />
            Lv {level}
          </span>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset semua data"
            title="Reset Data"
            className="flex size-9 min-h-11 items-center justify-center rounded-full border border-line bg-white text-muted transition-colors hover:text-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
          >
            <RotateCcw className="size-4" aria-hidden />
          </button>
          <span
            aria-label="Profil ASETA"
            role="img"
            className="hidden size-9 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand ring-1 ring-line sm:flex"
          >
            A
          </span>
        </div>
      </div>
    </header>
  );
}
