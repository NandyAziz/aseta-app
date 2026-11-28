'use client';

import { useState } from 'react';
import { Eye, EyeOff, TrendingUp, Wallet } from 'lucide-react';
import { rupiah } from '@/lib/aseta';

type Props = { total: number; wallet: number };

export function HeroBalance({ total, wallet }: Props) {
  const [hidden, setHidden] = useState(false);
  const mask = (v: string) => (hidden ? 'Rp•••••' : v);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-dark via-brand to-brand p-6 text-white shadow-sm md:p-7">
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-sage/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-20 left-10 size-48 rounded-full bg-gold/15 blur-3xl" />

      <div className="relative flex items-center justify-between">
        <span className="text-sm font-medium text-white/80">Total Aset</span>
        <button
          type="button"
          onClick={() => setHidden((h) => !h)}
          aria-label={hidden ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
          className="flex size-8 min-h-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-0"
        >
          {hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>

      <div className="relative mt-2 flex flex-wrap items-end gap-3">
        <p className="text-4xl font-extrabold tracking-tight tabular-nums md:text-5xl" aria-live="polite">
          {mask(rupiah(total))}
        </p>
        <span className="mb-1.5 flex items-center gap-1 rounded-full bg-gold/20 px-2.5 py-1 text-xs font-semibold text-gold-100 ring-1 ring-gold/30 tabular-nums">
          <TrendingUp className="size-3.5" aria-hidden />
          +4,2% p.a
        </span>
      </div>

      <div className="relative mt-6 flex items-center gap-2 border-t border-white/10 pt-4 text-sm text-white/85">
        <Wallet className="size-4" aria-hidden />
        <span>Saldo Dompet:</span>
        <span className="font-semibold text-white tabular-nums">{mask(rupiah(wallet))}</span>
      </div>
    </div>
  );
}
