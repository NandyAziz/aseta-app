'use client';

import { useState } from 'react';
import { Bike, Check, Coffee, Settings2, ShoppingBasket, Utensils } from 'lucide-react';
import { calculateRoundUp, clampDailyCap } from '@/utils/aseta';
import { sanitizeAmountDraft } from '@/utils/amount';
import { MERCHANTS, rupiah, type Merchant } from '@/lib/aseta';
import type { Transaction } from '@/types';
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
  onManualPay: (amount: number) => boolean;
  onSaveDailyCap: (value: number) => void;
  /** Latest QRIS round-up transaction, if undo/receipt applies. */
  lastTransaction?: Transaction | null;
  /** False when the latest transaction can no longer be undone safely. */
  canUndo?: boolean;
  onUndo?: () => void;
  onShowReceipt?: (tx: Transaction) => void;
};

export function QrisRoundUp({
  dailyCap,
  remainingCap,
  walletBalance,
  onPay,
  onManualPay,
  onSaveDailyCap,
  lastTransaction,
  canUndo = false,
  onUndo,
  onShowReceipt,
}: Props) {
  // Drafts start from constants/empty strings, never from localStorage.
  const [amountText, setAmountText] = useState<string>('');
  const [capOpen, setCapOpen] = useState(false);
  const [capDraft, setCapDraft] = useState<string>('');

  const amount = Number.parseInt(amountText, 10) || 0;
  const manualRoundUp = calculateRoundUp(amount);
  const manualBlocked =
    manualRoundUp <= 0 || manualRoundUp > remainingCap || manualRoundUp > walletBalance;

  const capPreview = clampDailyCap(Number.parseInt(capDraft.replace(/\D/g, ''), 10) || 0);

  function saveCap() {
    onSaveDailyCap(capPreview);
    setCapDraft('');
    setCapOpen(false);
  }

  const helperText =
    amount <= 0
      ? 'Masukkan nominal untuk melihat recehnya.'
      : manualRoundUp === 0
        ? 'Nominal sudah kelipatan Rp5.000.'
        : manualRoundUp > remainingCap
          ? `Melebihi sisa limit (${rupiah(remainingCap)})`
          : manualRoundUp > walletBalance
            ? 'Saldo dompet tidak cukup.'
            : `Receh ditabung +${rupiah(manualRoundUp)} · XP +${manualRoundUp.toLocaleString('id-ID')}`;
  const helperIsError =
    amount > 0 &&
    (manualRoundUp > remainingCap ||
      manualRoundUp > walletBalance ||
      (manualRoundUp > 0 && manualBlocked));

  return (
    <section
      id="qris"
      aria-labelledby="qris-title"
      className="scroll-mt-20 rounded-2xl border border-hairline bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="qris-title" className="text-sm font-semibold text-ink-soft">
          QRIS Round-Up
        </h2>
        <button
          type="button"
          onClick={() => {
            const nextOpen = !capOpen;
            if (nextOpen) setCapDraft(String(dailyCap));
            setCapOpen(nextOpen);
          }}
          aria-expanded={capOpen}
          aria-controls="daily-cap-panel"
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-subtle px-3 text-[11px] font-medium text-ink-soft tabular-nums transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Settings2 className="size-3.5" strokeWidth={1.75} aria-hidden />
          Sisa limit hari ini: {rupiah(remainingCap)}
        </button>
      </div>

      {capOpen && (
        <div id="daily-cap-panel" className="mt-3 border-t border-hairline pt-3">
          <label htmlFor="daily-cap-input" className="text-xs font-medium text-ink-soft">
            Ubah batas harian (Rp)
          </label>
          <p className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
            Saat ini {rupiah(dailyCap)} · maksimal Rp10.000.000
          </p>
          <div className="mt-2 flex gap-2">
            <input
              id="daily-cap-input"
              type="text"
              inputMode="numeric"
              enterKeyHint="done"
              value={capDraft.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              onChange={(event) => setCapDraft(sanitizeAmountDraft(event.target.value, 10))}
              className="input-focus min-h-11 w-full min-w-0 rounded-lg border border-hairline bg-surface px-3 text-base text-ink tabular-nums"
            />
            <button
              type="button"
              onClick={saveCap}
              className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Check className="size-3.5" strokeWidth={1.75} aria-hidden />
              Simpan
            </button>
          </div>
        </div>
      )}

      <div className="mt-3">
        <label htmlFor="manual-qris" className="text-xs font-medium text-ink-soft">
          Nominal transaksi manual (Rp)
        </label>
        <div className="mt-1.5 flex items-baseline gap-2 rounded-xl bg-canvas px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-brand">
          <span aria-hidden className="text-base font-medium text-ink-muted">
            Rp
          </span>
          <input
            id="manual-qris"
            type="text"
            inputMode="numeric"
            enterKeyHint="done"
            placeholder="Contoh: 18200"
            value={amountText}
            onChange={(event) => setAmountText(sanitizeAmountDraft(event.target.value, 12))}
            className="min-h-11 w-full min-w-0 bg-transparent text-2xl font-semibold tracking-tight text-ink tabular-nums outline-none placeholder:text-base placeholder:font-normal placeholder:text-ink-muted"
          />
        </div>
      </div>

      <div className="mt-4 divide-y divide-hairline border-y border-hairline text-xs">
        <div className="flex items-center justify-between gap-2 py-2.5">
          <span className="text-ink-soft">Belanja</span>
          <span className="font-medium text-ink tabular-nums">{rupiah(amount)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 py-2.5">
          <span className="text-ink-soft">Pembulatan</span>
          <span className="font-semibold text-brand tabular-nums">+{rupiah(manualRoundUp)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 py-2.5">
          <span className="text-ink-soft">Sisa limit harian</span>
          <span className="font-medium text-ink tabular-nums">{rupiah(remainingCap)}</span>
        </div>
      </div>

      <p
        className={cn(
          'mt-2.5 text-xs tabular-nums',
          helperIsError ? 'text-danger' : 'text-ink-muted',
        )}
        aria-live="polite"
      >
        {helperText}
      </p>

      <button
        type="button"
        disabled={manualBlocked}
        onClick={() => {
          if (onManualPay(amount) !== false) setAmountText('');
        }}
        className={cn(
          'mt-3 h-12 w-full rounded-xl text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
          manualBlocked
            ? 'cursor-not-allowed bg-subtle text-ink-muted'
            : 'bg-brand text-white hover:bg-brand-dark active:bg-brand-dark',
        )}
      >
        Bayar &amp; Tabung
      </button>

      {lastTransaction && (
        <div className="mt-4 rounded-xl border border-hairline bg-canvas px-3.5 py-3">
          <p className="text-xs font-medium text-ink">Transaksi QRIS terakhir</p>
          <p className="mt-0.5 truncate text-xs text-ink-soft tabular-nums">
            {lastTransaction.merchantName} · +{rupiah(lastTransaction.savingsAmount)}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {onShowReceipt && (
              <button
                type="button"
                onClick={() => onShowReceipt(lastTransaction)}
                className="min-h-11 flex-1 rounded-lg border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Lihat Resi
              </button>
            )}
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="min-h-11 flex-1 rounded-lg border border-hairline bg-surface px-3 text-xs font-semibold text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-45"
              >
                Batalkan QRIS Terakhir
              </button>
            )}
          </div>
          {!canUndo && (
            <p className="mt-2 text-[11px] leading-snug text-ink-muted">
              Transaksi terakhir tidak bisa dibatalkan lagi.
            </p>
          )}
        </div>
      )}

      <div className="mt-5 border-t border-hairline pt-4">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
          Bayar cepat
        </p>
        <ul className="mt-2 flex flex-col gap-2">
          {MERCHANTS.map((m) => {
            const Icon = ICONS[m.id as keyof typeof ICONS] ?? Coffee;
            const roundUp = calculateRoundUp(m.price);
            const blocked = roundUp > remainingCap || roundUp > walletBalance;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => onPay(m)}
                  aria-label={`Bayar ${m.name} dan tabung receh ${rupiah(roundUp)}`}
                  className={cn(
                    'flex min-h-12 w-full items-center gap-3 rounded-xl bg-subtle px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                    blocked
                      ? 'cursor-not-allowed opacity-50'
                      : 'hover:bg-brand-soft active:bg-brand-soft',
                  )}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink-soft">
                    <Icon className="size-4" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink">
                      {m.name}
                    </span>
                    <span className="block text-[11px] text-ink-muted tabular-nums">
                      {rupiah(m.price)}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-brand tabular-nums">
                    +{rupiah(roundUp)}
                  </span>
                </button>
                {blocked && (
                  <p className="mt-1 px-1 text-[11px] text-danger">
                    {roundUp > remainingCap
                      ? `Melebihi sisa limit (${rupiah(remainingCap)})`
                      : 'Saldo dompet tidak cukup'}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
