import { Sparkles, TrendingUp, Wallet } from 'lucide-react';

/**
 * "Total Tabungan & Aset" block — a three-row breakdown plus the primary figure.
 *
 * Permanently lives inside the mascot hero card (not a separate card) so the
 * information hierarchy stays mascot → assets.
 *
 * **Breakpoint-specific:**
 * - Mobile (`< lg`) — the primary figure is NOT repeated here, because it was
 *   moved to the header badge (see `app/dashboard/page.tsx`). What remains is a
 *   roomier breakdown card: full-row stacked lines with larger badge icons,
 *   heavier figures, and balanced padding. All mobile classes come first and
 *   are overridden by `lg:` so the desktop look stays exactly as before.
 * - Desktop (`lg:`) — the primary figure appears in full above the breakdown
 *   (the original structure), stepped up to `lg:text-4xl` so the total is
 *   clearly ONE step above every other figure; the breakdown style reverts to
 *   the old compact version, its chrome is flattened (no inner panel), and
 *   static rows carry NO hover state — hover implies an affordance, and these
 *   rows are not interactive.
 *
 * The primary figure is the portfolio balance (`totalSavings`), i.e. exactly the
 * amount split 60/40 by `PortfolioAllocation`. The wallet is shown separately as
 * the source of transactions. The mobile header badge reads the same figure, so
 * there is no different number source between mobile and desktop.
 */
export default function TotalAssetsSummary({
  totalSavings,
  monthlyReturn,
  invested,
  wallet,
  today,
}: {
  /** Savings invested in the portfolio — the same figure used by the 60/40 split. */
  totalSavings: number;
  monthlyReturn: number;
  invested: number;
  wallet: number;
  today: number;
}) {
  // A single formatting pass is used for both the header badge and the hero
  // card so the figures on mobile and desktop can never differ.
  const totalLabel = `Rp${totalSavings.toLocaleString('id-ID')}`;

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-ivory/60 p-3 lg:gap-1.5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
      {/* Primary figure — desktop only (mobile: header badge). */}
      <div className="hidden lg:block">
        <p className="text-center text-xs font-medium text-muted">Total Tabungan &amp; Aset</p>
        <p className="text-center text-xl font-black tabular-nums whitespace-nowrap text-forest sm:text-2xl lg:text-3xl transition-colors duration-300">
          {totalLabel}
        </p>
      </div>

      {/* Monthly return — visible at every breakpoint. */}
      <p className="text-center text-[11px] font-medium text-muted lg:text-[11px] transition-colors duration-300">
        +Rp{monthlyReturn.toLocaleString('id-ID')} (+4,2% p.a) bulan ini
      </p>

      {/* Breakdown: Tabungan · Saldo Dompet · Hari Ini. Mobile uses white rows
          with larger icons; from `sm:` each row stays on one line, and `lg:`
          flattens it back to the compact desktop style. These rows are static —
          no hover state, no elevation. */}
      <ul className="mt-2 flex flex-col gap-2 border-t border-line/70 pt-2 lg:mt-1.5 lg:gap-1 lg:pt-1.5">
        <li className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white/70 px-3 py-2.5 sm:flex-nowrap lg:rounded-none lg:bg-transparent lg:p-0">
          <span className="flex min-w-24 items-center gap-3 text-sm font-medium text-forest sm:min-w-0 lg:gap-2 lg:text-xs lg:text-muted">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 lg:h-6 lg:w-6 lg:rounded-md touch-target">
              <TrendingUp className="h-4.5 w-4.5 text-brand lg:h-3.5 lg:w-3.5" aria-hidden />
            </span>
            <span className="truncate">Tabungan</span>
          </span>
          <span className="ml-auto shrink-0 text-sm font-bold tabular-nums text-forest lg:text-xs lg:font-semibold lg:text-muted transition-colors duration-300">
            +Rp{invested.toLocaleString('id-ID')}
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white/70 px-3 py-2.5 sm:flex-nowrap lg:rounded-none lg:bg-transparent lg:p-0">
          <span className="flex min-w-24 items-center gap-3 text-sm font-medium text-forest sm:min-w-0 lg:gap-2 lg:text-xs lg:text-muted">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sage/15 lg:h-6 lg:w-6 lg:rounded-md touch-target">
              <Wallet className="h-4.5 w-4.5 text-sage lg:h-3.5 lg:w-3.5" aria-hidden />
            </span>
            <span className="truncate">Saldo Dompet</span>
          </span>
          <span className="ml-auto shrink-0 text-sm font-bold tabular-nums text-forest lg:text-xs lg:font-semibold lg:text-muted transition-colors duration-300">
            Rp{wallet.toLocaleString('id-ID')}
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white/70 px-3 py-2.5 sm:flex-nowrap lg:rounded-none lg:bg-transparent lg:p-0">
          <span className="flex min-w-24 items-center gap-3 text-sm font-medium text-forest sm:min-w-0 lg:gap-2 lg:text-xs lg:text-muted">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold-50 lg:h-6 lg:w-6 lg:rounded-md touch-target">
              <Sparkles className="h-4.5 w-4.5 text-gold-600 lg:h-3.5 lg:w-3.5" aria-hidden />
            </span>
            <span className="truncate">Hari Ini</span>
          </span>
          <span className="ml-auto shrink-0 text-sm font-bold tabular-nums text-brand lg:text-xs lg:font-semibold transition-colors duration-300">
            +Rp{today.toLocaleString('id-ID')}
          </span>
        </li>
      </ul>
    </div>
  );
}