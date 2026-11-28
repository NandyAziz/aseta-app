'use client';

import { useId, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const windows = [
  { key: 'week', label: '7H' },
  { key: 'month', label: '1B' },
  { key: 'year', label: '1T' },
  { key: 'all', label: 'Semua' },
] as const;
type WindowKey = (typeof windows)[number]['key'];

function formatCompactIDR(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (value >= 1_000) return `${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return value.toLocaleString('id-ID');
}

function formatRupiah(value: number) {
  return `Rp${Math.round(value).toLocaleString('id-ID')}`;
}

function PortfolioGrowthChart({ series }: { series: number[] }) {
  const [windowKey, setWindowKey] = useState<WindowKey>('week');
  const fillId = `asetaPortfolioFill-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const chartData = useMemo(() => {
    const clean = series.filter(Number.isFinite);
    const limit = windowKey === 'week' ? 7 : windowKey === 'month' ? 30 : windowKey === 'year' ? 365 : clean.length;
    return clean.slice(-limit).map((value, index, values) => ({
      period: `Periode ${clean.length - values.length + index + 1}`,
      value,
    }));
  }, [series, windowKey]);
  const hasGrowth = chartData.length > 1;

  return (
    <div className="mt-4 rounded-2xl border border-emerald-100/70 bg-ivory/60 p-3.5 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-slate-500">Perjalanan portofolio</p>
          <p className="mt-1 text-xs text-slate-500">Nilai aset dari setoran yang tercatat</p>
        </div>
        <div aria-label="Rentang grafik" className="inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200/70" role="group">
          {windows.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={windowKey === key}
              onClick={() => setWindowKey(key)}
              className={`min-h-8 rounded-lg px-2.5 text-[10px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${windowKey === key ? 'bg-brand text-white' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {hasGrowth ? (
        <div className="h-44 w-full" role="group" aria-label="Grafik pertumbuhan aset dengan rincian interaktif">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0.015} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="4 5" />
              <XAxis dataKey="period" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 10 }} minTickGap={26} />
              <YAxis
                width={42}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--color-muted)', fontSize: 10 }}
                tickFormatter={formatCompactIDR}
                domain={['dataMin', 'dataMax']}
              />
              <Tooltip
                cursor={{ stroke: 'var(--color-sage)', strokeDasharray: '4 4' }}
                formatter={(value) => [formatRupiah(Number(value)), 'Nilai aset']}
                contentStyle={{ borderRadius: 12, border: '1px solid var(--color-line)', fontSize: 12 }}
                labelStyle={{ color: 'var(--color-muted)', marginBottom: 4 }}
              />
              <Area type="monotone" dataKey="value" stroke="var(--color-brand)" strokeWidth={2.5} fill={`url(#${fillId})`} activeDot={{ r: 4, strokeWidth: 2, stroke: 'white' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-44 flex-col items-center justify-center text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-800">
            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true"><path d="m3 16 5-5 4 3 7-8M15 6h4v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <p className="mt-2 text-xs font-semibold text-slate-700">Grafikmu segera dimulai</p>
          <p className="mt-1 max-w-56 text-[11px] leading-relaxed text-slate-500">Catat tabungan beberapa kali untuk melihat perubahan nilai portofolio.</p>
        </div>
      )}
    </div>
  );
}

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

      <PortfolioGrowthChart series={growthSeries} />

    </section>
  );
}
