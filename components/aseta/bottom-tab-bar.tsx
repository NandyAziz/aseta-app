'use client';

import { History, Home, QrCode, Sparkles } from 'lucide-react';
import type { AsetaTab } from '@/lib/aseta';
import { cn } from '@/lib/utils';

const TABS: { id: AsetaTab; label: string; icon: typeof Home; primary?: boolean }[] = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'scan', label: 'Scan', icon: QrCode, primary: true },
  { id: 'history', label: 'Riwayat', icon: History },
  { id: 'evolve', label: 'Evolusi', icon: Sparkles },
];

type Props = { active: AsetaTab; onNavigate: (tab: AsetaTab) => void; fullBleed?: boolean };

export function BottomTabBar({ active, onNavigate, fullBleed = false }: Props) {
  // Focused sub-screens (Scan QRIS, Pengaturan) hide the bottom tab bar.
  if (active !== 'home' && active !== 'history' && active !== 'evolve') return null;
  return (
    <nav
      aria-label="Tab bawah"
      className={cn(
        'safe-tabbar fixed inset-x-0 bottom-0 z-30 w-full border-t border-hairline bg-surface md:hidden',
        fullBleed ? '' : 'mx-auto max-w-[430px]',
      )}
    >
      <ul className="flex items-end justify-between px-2 pt-2">
        {TABS.map(({ id, label, icon: Icon, primary }) => {
          const selected = active === id;
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 w-full flex-col items-center gap-0.5 pb-0.5 text-[11px] font-medium leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                  selected ? 'text-brand' : 'text-ink-muted',
                )}
              >
                {primary ? (
                  <span
                    className={cn(
                      '-mt-5 flex size-12 items-center justify-center rounded-full border-4 border-surface bg-brand text-white transition-colors',
                      selected && 'bg-brand-dark',
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                ) : (
                  <Icon className="size-5" strokeWidth={selected ? 2 : 1.75} aria-hidden />
                )}
                <span className={cn(primary && 'mt-0.5', selected && 'font-semibold')}>
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
