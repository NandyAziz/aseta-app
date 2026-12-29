'use client';

import { useState } from 'react';
import { Eye, EyeOff, Wallet } from 'lucide-react';
import { rupiah } from '@/lib/aseta';

type Props = {
  total: number;
  wallet: number;
  gold: number;
  mutualFund: number;
};

/** Flat account-balance card with the two investment pockets visible at a glance. */
export function HeroBalance({ total, wallet, gold, mutualFund }: Props) {
  const [hidden, setHidden] = useState(false);
  const mask = (value: string) => (hidden ? 'Rp•••••' : value);

  return (
    <section
      aria-label="Ringkasan saldo"
      className="overflow-hidden rounded-2xl bg-brand p-5 text-white"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-white/80">Total Aset</span>
        <button
          type="button"
          onClick={() => setHidden((value) => !value)}
          aria-label={hidden ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
          aria-pressed={hidden}
          className="flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {hidden ? (
            <EyeOff className="size-[18px]" strokeWidth={1.75} aria-hidden />
          ) : (
            <Eye className="size-[18px]" strokeWidth={1.75} aria-hidden />
          )}
        </button>
      </div>

      <p
        className="-mt-1.5 text-[30px] leading-tight font-semibold tracking-tight tabular-nums"
        aria-live="polite"
      >
        {mask(rupiah(total))}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="h-7 w-[3px] shrink-0 rounded-full bg-gold" />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-white/75">Emas Digital</p>
            <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums">
              {mask(rupiah(gold))}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="h-7 w-[3px] shrink-0 rounded-full bg-sage" />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-white/75">Reksadana</p>
            <p className="mt-0.5 truncate text-[13px] font-semibold tabular-nums">
              {mask(rupiah(mutualFund))}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-1.5 border-t border-white/15 pt-3 text-xs text-white/80">
        <Wallet className="size-3.5" strokeWidth={1.75} aria-hidden />
        <span>Saldo dompet</span>
        <span className="ml-auto font-semibold text-white tabular-nums">{mask(rupiah(wallet))}</span>
      </div>
    </section>
  );
}
