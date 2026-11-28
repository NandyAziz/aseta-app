'use client';

import { useState } from 'react';
import { ArrowRight, Bike, Check, Coffee, Settings2, ShoppingBasket, Utensils } from 'lucide-react';
import { calculateRoundUp, clampDailyCap } from '@/utils/aseta';
import { MERCHANTS, rupiah, type Merchant } from '@/lib/aseta';
import { cn } from '@/lib/utils';

const ICONS = {
  kopken: Coffee,
  indomaret: ShoppingBasket,
  makan: Utensils,
  gojek: Bike,
} as const;

type Props = {
  dailyCap: number;
  remainingCap: number;
  walletBalance: number;
  onPay: (merchant: Merchant) => void;
  onManualPay: (amount: number) => void;
  onSaveDailyCap: (value: number) => void;
};

export function QrisRoundUp({
  dailyCap,
  remainingCap,
  walletBalance,
  onPay,
  onManualPay,
  onSaveDailyCap,
}: Props) {
  // Drafts start from constants/empty strings, never from localStorage.
  const [amountText, setAmountText] = useState<string>('');
  const [capOpen, setCapOpen] = useState(false);
  const [capDraft, setCapDraft] = useState<string>('');

  const amount = Number.parseInt(amountText, 10) || 0;
  const manualRoundUp = calculateRoundUp(amount);
  const manualBlocked =
    manualRoundUp <= 0 || manualRoundUp > remainingCap || manualRoundUp > walletBalance;

  const capValueText = capDraft === '' ? String(dailyCap) : capDraft;
  const capPreview = clampDailyCap(Number.parseInt(capValueText.replace(/\D/g, ''), 10) || 0);

  function saveCap() {
    onSaveDailyCap(capPreview);
    setCapDraft('');
    setCapOpen(false);
  }

  return (
    <section
      id="qris"
      aria-labelledby="qris-title"
      className="scroll-mt-20 rounded-3xl border border-line bg-white p-5 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="qris-title" className="text-sm font-semibold text-muted">QRIS Round-Up</h2>
        <button
          type="button"
          onClick={() => setCapOpen((open) => !open)}
          aria-expanded={capOpen}
          aria-controls="daily-cap-panel"
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-ivory px-3 text-xs font-medium text-muted tabular-nums transition-colors hover:bg-gold-50 hover:text-gold-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
        >
          <Settings2 className="size-3.5" aria-hidden />
          Sisa limit hari ini: {rupiah(remainingCap)}
        </button>
      </div>

      {capOpen && (
        <div id="daily-cap-panel" className="mt-3 rounded-2xl border border-line bg-ivory p-3">
          <label htmlFor="daily-cap-input" className="text-xs font-semibold text-forest">
            Ubah batas harian (Rp)
          </label>
          <p className="mt-0.5 text-[11px] text-muted">
            Saat ini {rupiah(dailyCap)} · maksimal Rp10.000.000
          </p>
          <div className="mt-2 flex gap-2">
            <input
              id="daily-cap-input"
              type="text"
              inputMode="numeric"
              value={capValueText.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              onChange={(e) => setCapDraft(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="input-focus min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm tabular-nums text-forest"
            />
            <button
              type="button"
              onClick={saveCap}
              className="flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-brand px-3 text-xs font-bold text-white transition-colors hover:bg-brand-dark sm:min-h-0"
            >
              <Check className="size-3.5" aria-hidden />
              Simpan
            </button>
          </div>
        </div>
      )}

      <ul className="mt-3 divide-y divide-line">
        {MERCHANTS.map((m) => {
          const Icon = ICONS[m.id as keyof typeof ICONS] ?? Coffee;
          const roundUp = calculateRoundUp(m.price);
          const blocked = roundUp > remainingCap || roundUp > walletBalance;
          return (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-ivory text-forest">
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-forest">{m.name}</p>
                <p className="flex items-center gap-1.5 text-xs text-muted tabular-nums">
                  {rupiah(m.price)}
                  <ArrowRight className="size-3" aria-label="menjadi" />
                  <span className="font-semibold text-brand">+{rupiah(roundUp)}</span>
                </p>
                {blocked && (
                  <p className="mt-0.5 text-[11px] text-danger">
                    {roundUp > remainingCap
                      ? `Melebihi sisa limit (${rupiah(remainingCap)})`
                      : 'Saldo dompet tidak cukup'}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={blocked}
                onClick={() => onPay(m)}
                aria-label={`Bayar ${m.name} dan tabung receh ${rupiah(roundUp)}`}
                className={cn(
                  'flex min-h-11 min-w-20 items-center justify-center rounded-full px-4 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0',
                  blocked
                    ? 'cursor-not-allowed bg-ivory text-muted opacity-70 ring-1 ring-line'
                    : 'bg-brand text-white shadow-sm hover:bg-brand-dark active:scale-95',
                )}
              >
                Bayar
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 rounded-2xl border border-line bg-ivory p-4">
        <label htmlFor="manual-qris" className="text-xs font-semibold text-forest">
          Nominal transaksi manual (Rp)
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="manual-qris"
            type="text"
            inputMode="numeric"
            placeholder="Contoh: 18200"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value.replace(/\D/g, '').slice(0, 12))}
            className="input-focus min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm tabular-nums text-forest"
          />
          <button
            type="button"
            disabled={manualBlocked}
            onClick={() => {
              onManualPay(amount);
              setAmountText('');
            }}
            className={cn(
              'min-h-11 shrink-0 rounded-xl px-4 text-sm font-bold text-white transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
              manualBlocked
                ? 'cursor-not-allowed bg-slate-300'
                : 'bg-brand hover:bg-brand-dark active:scale-95',
            )}
          >
            Bayar &amp; Tabung
          </button>
        </div>
        <p className="mt-2 text-xs text-muted tabular-nums" aria-live="polite">
          {amount <= 0
            ? 'Masukkan nominal untuk melihat recehnya.'
            : manualRoundUp === 0
              ? 'Nominal sudah kelipatan Rp5.000.'
              : manualRoundUp > remainingCap
                ? `Melebihi sisa limit (${rupiah(remainingCap)})`
                : manualRoundUp > walletBalance
                  ? 'Saldo dompet tidak cukup.'
                  : `Receh ditabung +${rupiah(manualRoundUp)} · XP +${manualRoundUp}`}
        </p>
      </div>
    </section>
  );
}
