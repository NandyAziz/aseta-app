'use client';

import { ArrowLeft, Flame, Settings } from 'lucide-react';
import type { AsetaTab } from '@/lib/aseta';
import { cn } from '@/lib/utils';
import { AsetaLogo } from './aseta-logo';

type Props = {
  streak: number;
  level: number;
  active: AsetaTab;
  onNavigate: (tab: AsetaTab) => void;
  onBack?: () => void;
};

const NAV_ITEMS: { id: AsetaTab; label: string }[] = [
  { id: 'home', label: 'Beranda' },
  { id: 'scan', label: 'Scan' },
  { id: 'history', label: 'Riwayat' },
  { id: 'evolve', label: 'Evolusi' },
];

const TAB_TITLES: Record<AsetaTab, string> = {
  home: 'Beranda',
  scan: 'Scan',
  history: 'Riwayat',
  evolve: 'Evolusi',
  settings: 'Pengaturan',
};

export function TopNav({ streak, level, active, onNavigate, onBack }: Props) {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-surface pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {active !== 'home' ? (
            <>
              <button
                type="button"
                onClick={() => (onBack ? onBack() : onNavigate('home'))}
                aria-label="Kembali"
                title="Kembali"
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <ArrowLeft className="size-5" aria-hidden />
              </button>
              <span className="min-w-0 truncate text-base font-semibold tracking-tight text-ink">
                {TAB_TITLES[active]}
              </span>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex min-h-11 min-w-11 shrink-0 items-center gap-2 rounded-lg pr-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              aria-label="ASETA beranda"
            >
              <AsetaLogo className="size-8" />
              <span className="text-[17px] font-bold tracking-tight text-ink">ASETA</span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span className="flex h-8 items-center gap-1 whitespace-nowrap rounded-full bg-subtle px-2.5 text-xs font-semibold text-ink-soft tabular-nums">
            <Flame className="size-3.5 text-gold-600" aria-hidden />
            {streak}
            <span className="sr-only">hari beruntun</span>
          </span>
          <span className="flex h-8 items-center whitespace-nowrap rounded-full bg-gold-50 px-2.5 text-xs font-semibold text-gold-700 tabular-nums">
            Lv {level}
          </span>
          {active === 'home' && (
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Pengaturan"
              title="Pengaturan"
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Settings className="size-4" strokeWidth={1.75} aria-hidden />
            </button>
          )}
          <AsetaLogo
            className="hidden size-8 shrink-0 rounded-lg sm:block"
            label="Profil ASETA"
          />
        </div>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="hidden border-t border-hairline px-2 md:flex"
      >
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            aria-current={active === item.id ? 'page' : undefined}
            className={cn(
              'relative flex min-h-11 flex-1 items-center justify-center text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand',
              active === item.id ? 'font-semibold text-brand' : 'text-ink-soft hover:text-ink',
            )}
          >
            {item.label}
            {active === item.id && (
              <span
                aria-hidden
                className="absolute inset-x-5 bottom-0 h-0.5 rounded-full bg-brand"
              />
            )}
          </button>
        ))}
      </nav>
    </header>
  );
}
