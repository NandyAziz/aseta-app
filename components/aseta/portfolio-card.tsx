'use client';

import { useMemo } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Coins, Landmark } from 'lucide-react';
import { rupiah } from '@/lib/aseta';

type TooltipProps = { active?: boolean; payload?: { value: number }[]; label?: string };

function ChartTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 shadow-sm">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="text-sm font-bold text-forest tabular-nums">{rupiah(payload[0].value)}</p>
    </div>
  );
}

type Props = { total: number; growth: number[] };

export function PortfolioCard({ total, growth }: Props) {
  // Only real balance snapshots are plotted — no fabricated history.
  const data = useMemo(
    () => growth.slice(-7).map((value, index) => ({ label: `Ke-${index + 1}`, value })),
    [growth],
  );
  const first = data[0]?.value ?? 0;
  // Show a rupiah difference instead of a percentage that could look inflated.
  // Fewer than two snapshots means there is no growth to report, so hide it.
  const hasGrowth = data.length >= 2;
  const growthLabel = hasGrowth ? `+${rupiah(Math.max(0, total - first))}` : '';
  const gold = Math.round(total * 0.6);
  const fund = total - gold;

  return (
    <section aria-labelledby="portfolio-title" className="rounded-3xl border border-line bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="portfolio-title" className="text-sm font-semibold text-muted">Pertumbuhan Portofolio</h2>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-forest">{rupiah(total)}</span>
            {hasGrowth && (
              <span className="text-sm font-semibold text-brand tabular-nums">{growthLabel}</span>
            )}
          </p>
        </div>
        <span className="rounded-full bg-ivory px-3 py-1 text-xs font-semibold text-muted">7 snapshot terakhir</span>
      </div>

      {data.length >= 2 ? (
        <div className="mt-4 h-48 md:h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart accessibilityLayer data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="asetaPortfolioFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
                interval="preserveStartEnd"
              />
              <YAxis hide domain={['dataMin - 500', 'dataMax + 500']} />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: 'var(--color-brand)', strokeDasharray: '4 4', strokeOpacity: 0.4 }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--color-brand)"
                strokeWidth={2.5}
                fill="url(#asetaPortfolioFill)"
                activeDot={{ r: 5, fill: 'var(--color-brand)', stroke: 'var(--color-ivory)', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
          <table className="sr-only">
            <caption>Data pertumbuhan portofolio, maksimal tujuh snapshot terakhir</caption>
            <thead>
              <tr>
                <th scope="col">Periode</th>
                <th scope="col">Nilai</th>
              </tr>
            </thead>
            <tbody>
              {data.map((point) => (
                <tr key={point.label}>
                  <th scope="row">{point.label}</th>
                  <td>{rupiah(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 flex h-48 items-center justify-center rounded-2xl border border-dashed border-line bg-ivory text-center text-xs text-muted md:h-56">
          Grafik muncul setelah ada dua catatan tabungan.
        </div>
      )}

      <div className="mt-5">
        <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label="Alokasi: 60% emas, 40% reksadana">
          <div className="w-3/5 bg-linear-to-r from-gold to-gold-600" />
          <div className="w-2/5 bg-linear-to-r from-brand to-brand-dark" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-gold-50 p-4 ring-1 ring-gold-100">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                <Coins className="size-4" aria-hidden />
              </span>
              <span className="text-xs font-semibold text-gold-700">60%</span>
            </div>
            <p className="mt-3 text-sm font-medium text-forest">Emas Digital</p>
            <p className="text-base font-bold tabular-nums text-forest">{rupiah(gold)}</p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-line">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand/10 text-brand">
                <Landmark className="size-4" aria-hidden />
              </span>
              <span className="text-xs font-semibold text-brand">40%</span>
            </div>
            <p className="mt-3 text-sm font-medium text-forest">Reksadana Pasar Uang</p>
            <p className="text-base font-bold tabular-nums text-forest">{rupiah(fund)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
