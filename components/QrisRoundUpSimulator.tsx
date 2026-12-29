'use client';

import { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Coffee, ShoppingBasket, Sparkles, TrendingUp, Utensils } from 'lucide-react';
import { calculateRoundUp, splitGoldFund } from '@/utils/aseta';
import { sanitizeAmountDraft } from '@/utils/amount';

/** Indonesian-style rupiah formatter — pure, safe to call during render. */
function formatRp(value: number): string {
  return `Rp${value.toLocaleString('id-ID')}`;
}

interface QrisPreset {
  id: string;
  label: string;
  amount: number;
  Icon: typeof Coffee;
}

/** Fast shopping presets — mirroring typical daily QRIS transactions. */
const QRIS_PRESETS: QrisPreset[] = [
  { id: 'kopi', label: 'Kopi Rp18.200', amount: 18200, Icon: Coffee },
  { id: 'indomaret', label: 'Indomaret Rp43.500', amount: 43500, Icon: ShoppingBasket },
  { id: 'makan', label: 'Makan Siang Rp12.100', amount: 12100, Icon: Utensils },
];

const DEFAULT_AMOUNT = 18200;
const MIN_AMOUNT = 1000;
const MAX_AMOUNT = 100000;
const STEP_AMOUNT = 100;
/** Mascot XP rate: 1 rupiah of round-up = 1 XP. */
const XP_PER_RUPIAH = 1;
/** QRIS round-up always lands on a multiple of this. */
const ROUND_UP_BASE = 5000;

/** Figure that transitions smoothly every time its value changes. */
function AnimatedNumber({ value, className }: { value: string; className?: string }) {
  return (
    <span className={`relative inline-block overflow-hidden align-bottom ${className ?? ''}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: '0.7em', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-0.7em', opacity: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="inline-block whitespace-nowrap tabular-nums"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * QRIS round-up simulation: the amount can be changed through the input or the
 * slider, then the round-up result and mascot XP update in real time.
 */
export default function QrisRoundUpSimulator() {
  // Stored as a digit-only string → undefined amounts never leak into
  // calculations.
  const [amountText, setAmountText] = useState(String(DEFAULT_AMOUNT));

  const amount = amountText.length > 0 ? Number(amountText) : 0;
  const roundUp = calculateRoundUp(amount);
  const xpGain = Math.round(roundUp * XP_PER_RUPIAH);
  const totalTarget = amount + roundUp;
  // Automatic allocation of the round-up result (same canonical split as the dashboard).
  const { gold: goldShare, mutualFund: reksaShare } = splitGoldFund(roundUp);
  const sliderValue = Math.min(MAX_AMOUNT, Math.max(MIN_AMOUNT, amount));
  const displayAmount = amountText.length > 0 ? amount.toLocaleString('id-ID') : '';
  const activePresetId = QRIS_PRESETS.find(preset => preset.amount === amount)?.id ?? '';

  function handleAmountChange(raw: string) {
    setAmountText(sanitizeAmountDraft(raw, 7));
  }

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-labelledby="judul-simulator"
        className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[26px] border border-hairline bg-surface"
      >
      {/* App-screen header */}
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
        <div className="min-w-0">
          <h2 id="judul-simulator" className="text-sm font-semibold text-ink">
            QRIS Round-Up
          </h2>
          <p className="text-[11px] text-ink-muted">Simulasi transaksi</p>
        </div>
        <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink-soft">
          Mode simulasi
        </span>
      </div>

      <div className="space-y-4 px-4 py-4">
        {/* Quick presets */}
        <div>
          <p className="text-[11px] font-medium text-ink-soft">Belanja cepat</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QRIS_PRESETS.map(({ id, label, amount: presetAmount, Icon }) => {
              const isActive = activePresetId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAmountText(String(presetAmount))}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[11px] font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    isActive ? 'bg-brand text-white' : 'bg-subtle text-ink-soft hover:text-ink'
                  }`}
                >
                  <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Purchase amount */}
        <div>
          <label htmlFor="nominal-qris" className="block text-[11px] font-medium text-ink-soft">
            Nominal belanja (Rp)
          </label>
          <div className="mt-1.5 flex items-baseline gap-2 rounded-xl bg-canvas px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-brand">
            <span className="text-base font-medium text-ink-muted" aria-hidden>
              Rp
            </span>
            <input
              id="nominal-qris"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={displayAmount}
              onChange={event => handleAmountChange(event.target.value)}
              placeholder="0"
              className="min-h-11 w-full min-w-0 bg-transparent text-2xl font-semibold tracking-tight text-ink tabular-nums outline-none placeholder:text-ink-muted"
            />
          </div>
          <input
            type="range"
            min={MIN_AMOUNT}
            max={MAX_AMOUNT}
            step={STEP_AMOUNT}
            value={sliderValue}
            onChange={event => setAmountText(event.target.value)}
            aria-label="Geser untuk mengubah nominal belanja"
            className="mt-2 h-11 w-full cursor-pointer accent-brand"
          />
          <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
            <span>Rp1.000</span>
            <span>Rp100.000</span>
          </div>
        </div>

        {/* Real-time result */}
        <div className="divide-y divide-hairline border-y border-hairline">
          <div className="flex items-baseline justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                <TrendingUp className="size-3.5" strokeWidth={1.75} aria-hidden />
                Nabung Round-Up
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Dibulatkan ke kelipatan {formatRp(ROUND_UP_BASE)}
              </p>
            </div>
            <p className="shrink-0 text-xl font-semibold text-brand tabular-nums">
              <AnimatedNumber value={`+${formatRp(roundUp)}`} />
            </p>
          </div>

          <div className="flex items-baseline justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                <Sparkles className="size-3.5 text-gold-700" strokeWidth={1.75} aria-hidden />
                Maskot XP
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                {XP_PER_RUPIAH} rupiah = 1 XP untuk Aseta
              </p>
            </div>
            <p className="shrink-0 text-xl font-semibold text-gold-700 tabular-nums">
              <AnimatedNumber value={`+${xpGain.toLocaleString('id-ID')} XP`} />
            </p>
          </div>

          <div className="flex items-baseline justify-between gap-3 py-3">
            <span className="text-[11px] font-medium text-ink-soft">
              Total setelah dibulatkan
            </span>
            <span className="shrink-0 text-base font-semibold text-ink tabular-nums">
              <AnimatedNumber value={formatRp(totalTarget)} />
            </span>
          </div>
        </div>

        {/* Automatic allocation of the round-up result: 60% Emas Digital · 40% Reksadana */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-ink-soft">Alokasi otomatis</p>
            <p className="text-[11px] text-ink-muted">Emas 60% · Reksadana 40%</p>
          </div>
          <div
            className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-subtle"
            role="img"
            aria-label={`Alokasi tabungan: Emas Digital ${formatRp(goldShare)}, Reksadana Pasar Uang ${formatRp(reksaShare)}`}
          >
            <div className="h-full w-3/5 bg-gold" />
            <div className="h-full w-2/5 bg-brand" />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-[11px] font-medium tabular-nums">
            <span className="flex items-center gap-1.5 text-gold-700">
              <span className="size-1.5 shrink-0 rounded-full bg-gold" aria-hidden />
              <AnimatedNumber value={formatRp(goldShare)} />
            </span>
            <span className="flex items-center gap-1.5 text-brand">
              <AnimatedNumber value={formatRp(reksaShare)} />
              <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
            </span>
          </div>
        </div>
      </div>
      </section>
    </MotionConfig>
  );
}
