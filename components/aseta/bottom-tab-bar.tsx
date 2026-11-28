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

type Props = { active: AsetaTab; onNavigate: (tab: AsetaTab) => void };

export function BottomTabBar({ active, onNavigate }: Props) {
  return (
    <nav
      aria-label="Tab bawah"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-end justify-between px-2 pt-2 pb-1">
        {TABS.map(({ id, label, icon: Icon, primary }) => (
          <li key={id} className="flex-1">
            <button
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={active === id ? 'page' : undefined}
              className={cn(
                'flex min-h-11 w-full flex-col items-center gap-1 text-[11px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                active === id ? 'text-brand' : 'text-muted',
              )}
            >
              {primary ? (
                <span className="-mt-6 flex size-12 items-center justify-center rounded-full bg-linear-to-br from-brand-dark to-brand text-white shadow-lg shadow-brand/25 ring-4 ring-ivory">
                  <Icon className="size-5" aria-hidden />
                </span>
              ) : (
                <Icon className="size-5" aria-hidden />
              )}
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
