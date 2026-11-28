import { TrendingUp } from 'lucide-react';
import GrowthChart from './GrowthChart';

/**
 * Contents of "Alokasi Portofolio": the 60/40 split bar, the two share cards,
 * and the 7-day chart. Asset liquidation is deliberately not offered here —
 * it lives behind the locked goal pocket's "Cairkan Dana" flow instead.
 *
 * Designed for TWO contexts without duplicating its contents:
 * - as a complete card (desktop, left column) → `bare` unset;
 * - as the body of the "Portofolio" tab inside the analytics widget (mobile) →
 *   `bare` is set so the card chrome is not nested inside another card.
 *
 * The `data-tour="portfolio"` prop is intentionally placed on the outer element
 * in both contexts: the tour uses `querySelectorAll` + visibility measurements
 * so only the visible element is highlighted.
 */
export default function PortfolioAllocation({
  goldValue,
  reksaValue,
  goldGrams,
  growthSeries,
  bare = false,
  highlight = false,
}: {
  goldValue: number;
  reksaValue: number;
  goldGrams: number;
  growthSeries: number[];
  bare?: boolean;
  highlight?: boolean;
}) {
  const shellClass = bare
    ? ''
    : 'rounded-2xl border border-line bg-white p-4 sm:p-5 lg:p-4 card-elevate';
  const ringClass = highlight ? 'relative z-50 ring-4 ring-emerald-400 ring-offset-2' : '';

  return (
    <section data-tour="portfolio" className={`flex flex-col ${shellClass} ${ringClass}`}>
      {!bare && (
        <div className="mb-3 lg:mb-2">
          <h2 className="text-base font-bold text-forest">Alokasi Portofolio</h2>
          <p className="text-xs text-muted">Pembagian otomatis dari total asetmu</p>
        </div>
      )}

      {/* Split bar 60/40 */}
      <div
        className="flex h-3.5 w-full overflow-hidden rounded-full ring-1 ring-inset ring-line touch-target"
        role="img"
        aria-label="Alokasi aset: Emas Digital 60 persen, Reksadana Pasar Uang 40 persen"
      >
        <div className="h-full bg-gold" style={{ width: '60%' }} />
        <div className="h-full w-0.5 bg-white" />
        <div className="h-full flex-1 bg-emerald-500" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 lg:mt-2.5">
        <div className="rounded-xl border border-gold-200 bg-gold-50/60 p-3 card-elevate transition-all duration-200">
          <p className="text-xs font-bold text-gold-700">Emas Digital · 60%</p>
          <p className="mt-0.5 text-base font-black tabular-nums wrap-break-word text-forest transition-colors duration-300">
            Rp{goldValue.toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-muted">~{goldGrams.toLocaleString('id-ID', { maximumFractionDigits: 4 })} gram</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 card-elevate transition-all duration-200">
          <p className="text-xs font-bold text-brand">Reksadana · 40%</p>
          <p className="mt-0.5 text-base font-black tabular-nums wrap-break-word text-forest transition-colors duration-300">
            Rp{reksaValue.toLocaleString('id-ID')}
          </p>
          <p className="text-xs text-muted">Pasar Uang · likuid</p>
        </div>
      </div>

      {/* Seven-day growth chart */}
      <div className="mt-4 rounded-xl bg-ivory/60 p-3 card-elevate transition-all duration-200 lg:mt-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">
            Pertumbuhan Aset
          </p>
          <TrendingUp className="h-4 w-4 text-brand" aria-hidden />
        </div>
        <GrowthChart series={growthSeries} />
      </div>

    </section>
  );
}