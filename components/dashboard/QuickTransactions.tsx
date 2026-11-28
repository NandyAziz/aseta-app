'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, Coins, Coffee, ShoppingBasket, Utensils } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { calculateRoundUp, formatRupiah } from '@/utils/aseta';
import type { Transaction } from '@/types';

/**
 * Quick-transaction presets. `tone` gives each merchant a coloured badge icon
 * of its own (coffee gold, retail sage, food emerald) so the list is not a
 * monotonous slab of green and can be told apart instantly. All three tones
 * come from the @theme token families (gold / sage / brand) — no stray palette
 * hues.
 */
export interface QuickPreset {
  id: string;
  label: string;
  merchant: string;
  amount: number;
  Icon: LucideIcon;
  tone: string;
}

export const QUICK_PRESETS: readonly QuickPreset[] = [
  {
    id: 'kopi',
    label: 'Kopi Kenangan',
    merchant: 'Kopi Kenangan',
    amount: 18200,
    Icon: Coffee,
    tone: 'bg-gold-100 text-gold-700',
  },
  {
    id: 'indomaret',
    label: 'Indomaret',
    merchant: 'Indomaret',
    amount: 43500,
    Icon: ShoppingBasket,
    tone: 'bg-sage/20 text-forest',
  },
  {
    id: 'makan',
    label: 'Makan Siang',
    merchant: 'Makan Siang',
    amount: 12100,
    Icon: Utensils,
    tone: 'bg-emerald-50 text-brand',
  },
];

/** Last committed round-up, kept only for the card's own micro-feedback. */
interface SavedBurst {
  id: number;
  amount: number;
}

/** How long the "+Rp… ditabung" pill stays visible (ms). */
const BURST_VISIBLE_MS = 2600;

function formatTransactionTime(transaction: Transaction) {
  const timestamp = Date.parse(transaction.timestamp);
  if (Number.isNaN(timestamp)) return transaction.date;
  const time = new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return `${transaction.date} · ${time}`;
}

/**
 * "Transaksi Cepat" / "Preset Belanja" card.
 *
 * MOBILE: a horizontally scrollable row of action chips — the row height stays
 * compact so it does not lengthen the main feed.
 * DESKTOP: a vertical list, because its column is only 5 of the 12 columns,
 * so the chips stack downwards instead of becoming three narrow columns.
 *
 * Every chip previews the round-up chain (amount, rounded total, saved change)
 * and is disabled when the round-up cannot be committed — the same three guards
 * as `commitSavings()` in the dashboard: no change to round up, daily cap, and
 * wallet balance. `onSave` returns whether the commit succeeded, so the card
 * only animates the confirmation pill for real mutations.
 *
 * The button label comes from `actionLabel` ('Tabung' on the Beranda tab,
 * 'Bayar' on the Scan tab) — text only, with neither a literal `->` nor an
 * arrow glyph.
 */
export default function QuickTransactions({
  title = 'Transaksi Cepat',
  subtitle = 'Simulasi bayar & recehnya langsung ditabung',
  actionLabel = 'Tabung',
  todaySavings,
  dailyCap,
  walletBalance,
  onSave,
  recentTransactions,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  actionLabel?: string;
  /** Round-up already saved today — compared against `dailyCap`. */
  todaySavings: number;
  /** Daily round-up ceiling set in the "Batas Harian" card. */
  dailyCap: number;
  /** Simulated wallet balance; the round-up may never exceed it. */
  walletBalance: number;
  /** Returns `true` when the round-up was actually committed. */
  onSave: (preset: QuickPreset) => boolean;
  recentTransactions?: readonly Transaction[];
  className?: string;
}) {
  const [burst, setBurst] = useState<SavedBurst | null>(null);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReducedMotion();

  // Drop the pending feedback timer when the card unmounts (tab switch).
  useEffect(
    () => () => {
      if (burstTimer.current) clearTimeout(burstTimer.current);
    },
    []
  );

  function handlePresetClick(preset: QuickPreset, roundUp: number) {
    const saved = onSave(preset);
    if (!saved) return;
    setBurst(prev => ({ id: (prev?.id ?? 0) + 1, amount: roundUp }));
    if (burstTimer.current) clearTimeout(burstTimer.current);
    burstTimer.current = setTimeout(() => setBurst(null), BURST_VISIBLE_MS);
  }

  return (
    <section
      className={`relative flex w-full min-w-0 max-w-full flex-col rounded-2xl border border-line bg-white p-4 sm:p-5 card-elevate ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-forest">{title}</h2>
          <p className="text-xs text-muted">{subtitle}</p>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-brand">
          Sisa limit hari ini: Rp{formatRupiah(Math.max(0, dailyCap - todaySavings))}
        </span>
      </div>

      {/* Reserved slot: the confirmation pill appears here without shifting the
          chip row, and screen readers get the announcement for free. */}
      <div className="mb-2 flex min-h-5 items-center" aria-live="polite">
        <AnimatePresence initial={false}>
          {burst && (
            <motion.span
              key={burst.id}
              initial={reduceMotion ? false : { opacity: 0, y: 4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-brand ring-1 ring-emerald-200/70"
            >
              <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate">
                +Rp{formatRupiah(burst.amount)} ditabung · XP +{formatRupiah(burst.amount)}
              </span>
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <ul className="custom-scrollbar flex w-full min-w-0 max-w-full gap-3 overflow-x-auto overscroll-x-contain pb-2 lg:flex-col lg:gap-2 lg:overflow-visible lg:pb-0">
        {QUICK_PRESETS.map(preset => {
          const roundUp = calculateRoundUp(preset.amount);
          const total = preset.amount + roundUp;
          // Mirror the guards in `commitSavings()` so the UI never offers an
          // action the dashboard would reject with an error toast.
          const remainingToday = Math.max(0, dailyCap - todaySavings);
          const blockedReason =
            roundUp <= 0
              ? 'Nominal sudah kelipatan Rp5.000, tidak ada receh.'
              : roundUp > remainingToday
                ? `Melebihi sisa limit (Rp${formatRupiah(remainingToday)}).`
                : roundUp > walletBalance
                  ? 'Saldo dompet tidak cukup untuk menutup round-up ini.'
                  : null;
          const blocked = blockedReason !== null;
          // Short, visible explanation; the full sentence stays in aria-label/title.
          const blockedLabel =
            roundUp <= 0
              ? 'Sudah kelipatan Rp5.000'
              : roundUp > remainingToday
                ? `Melebihi sisa limit (Rp${formatRupiah(remainingToday)})`
                : roundUp > walletBalance
                  ? 'Saldo dompet kurang'
                  : 'Belum bisa ditabung';
          const summary = `Belanja Rp${formatRupiah(preset.amount)}, total bayar Rp${formatRupiah(
            total
          )}, receh ditabung Rp${formatRupiah(roundUp)}.`;

          return (
            <li
              key={preset.id}
              className="flex w-52 max-w-full shrink-0 snap-start flex-col gap-2 rounded-xl border border-transparent bg-slate-50/80 p-3 transition-colors duration-200 hover:bg-slate-100/80 lg:w-auto lg:shrink lg:flex-row lg:items-center lg:gap-3 lg:p-2.5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {/* Coloured per-merchant badge with a soft hover scale. */}
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 hover:scale-105 touch-target ${preset.tone}`}
                >
                  <preset.Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-forest">{preset.label}</p>
                  <p className="text-xs tabular-nums text-muted">Rp{formatRupiah(preset.amount)}</p>
                  <p
                    className={`mt-1 inline-flex max-w-full items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      blocked ? 'bg-slate-100 text-muted' : 'bg-gold/15 text-gold-700'
                    }`}
                  >
                    <Coins className="h-2.5 w-2.5 shrink-0" aria-hidden />
                    <span className="truncate">
                      {blocked ? blockedLabel : `+Rp${formatRupiah(roundUp)} ditabung`}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handlePresetClick(preset, roundUp)}
                disabled={blocked}
                aria-label={blocked ? `${preset.label}: ${blockedReason}` : `${actionLabel} di ${preset.label}. ${summary}`}
                title={blocked ? blockedReason : summary}
                className="inline-flex min-h-11 w-full shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white btn-press hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:hover:bg-slate-200 lg:min-h-0 lg:w-auto focus-visible-ring"
              >
                {actionLabel}
              </button>
            </li>
          );
        })}
      </ul>

      {recentTransactions && (
        <section aria-label="Aktivitas terbaru" className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-800">Aktivitas terbaru</h3>
            <span className="text-[10px] font-medium text-slate-400">Tabunganmu</span>
          </div>
          {recentTransactions.length > 0 ? (
            <ul className="space-y-1.5">
              {recentTransactions.slice(0, 3).map((transaction, index) => (
                <li key={transaction.id} className="flex min-w-0 items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-slate-50">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-black ${index === 0 ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`} aria-hidden>
                    {transaction.merchantName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-slate-700">{transaction.merchantName}</span>
                    <span className="block truncate text-[10px] text-slate-400">{formatTransactionTime(transaction)}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs font-bold tabular-nums text-emerald-800">+Rp{formatRupiah(transaction.savingsAmount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-3 text-[11px] leading-relaxed text-slate-500">Belum ada transaksi. Mulai dari preset di atas, recehnya langsung masuk ke tabungan.</p>
          )}
        </section>
      )}
    </section>
  );
}
