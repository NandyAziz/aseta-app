'use client';

import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Coins, Landmark } from 'lucide-react';
import { rupiah } from '@/lib/aseta';

type TooltipProps = { active?: boolean; payload?: { value: number }[]; label?: string };

function ChartTooltip({ active, payload, label }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-hairline bg-surface px-2.5 py-1.5">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="text-xs font-semibold text-ink tabular-nums">{rupiah(payload[0].value)}</p>
    </div>
  );
}

type Props = { total: number; gold: number; mutualFund: number; growth: number[] };

export function PortfolioCard({ total, gold, mutualFund, growth }: Props) {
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
  const goldPct = total > 0 ? Math.round((gold / total) * 100) : 0;
  const fundPct = total > 0 ? 100 - goldPct : 0;

  return (
    <section
      aria-labelledby="portfolio-title"
      className="rounded-2xl border border-hairline bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="portfolio-title" className="text-sm font-semibold text-ink-soft">
            Pertumbuhan Portofolio
          </h2>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
              {rupiah(total)}
            </span>
            {hasGrowth && (
              <span className="text-xs font-semibold text-brand tabular-nums">{growthLabel}</span>
            )}
          </p>
        </div>
        {hasGrowth && (
          <span className="rounded-full bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink-muted tabular-nums">
            {data.length} snapshot terakhir
          </span>
        )}
      </div>

      {data.length >= 2 ? (
        <div className="mt-4 h-44 sm:h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              accessibilityLayer
              data={data}
              margin={{ top: 8, right: 2, left: 2, bottom: 0 }}
            >
              <defs>
                <linearGradient id="asetaPortfolioFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-hairline)" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: 'var(--color-ink-muted)' }}
                interval="preserveStartEnd"
              />
              <YAxis hide domain={['dataMin - 500', 'dataMax + 500']} />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: 'var(--color-brand)', strokeDasharray: '3 3', strokeOpacity: 0.3 }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--color-brand)"
                strokeWidth={2}
                fill="url(#asetaPortfolioFill)"
                dot={false}
                activeDot={{ r: 4, fill: 'var(--color-brand)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
          <div className="sr-only">
            <table>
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
        </div>
      ) : (
        <div className="mt-4 flex h-40 flex-col items-center justify-center gap-1 border-y border-hairline px-4 text-center">
          <p className="text-xs font-medium text-ink-soft">
            Belum ada catatan pertumbuhan.
          </p>
          <p className="text-[11px] text-ink-muted">
            Grafik muncul setelah ada dua catatan tabungan.
          </p>
        </div>
      )}

      <div className="mt-4 border-t border-hairline pt-4">
        <div
          className="flex h-1.5 overflow-hidden rounded-full bg-subtle"
          role="img"
          aria-label={`Alokasi: ${goldPct}% emas, ${fundPct}% reksadana`}
        >
          <div style={{ width: `${goldPct}%` }} className="bg-gold" />
          <div style={{ width: `${fundPct}%` }} className="bg-brand" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
              <Coins className="size-3.5 shrink-0 text-gold-700" strokeWidth={1.75} aria-hidden />
              <span className="truncate">Emas Digital</span>
              <span className="ml-auto tabular-nums text-ink-muted">{goldPct}%</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink tabular-nums">{rupiah(gold)}</p>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
              <Landmark className="size-3.5 shrink-0 text-brand" strokeWidth={1.75} aria-hidden />
              <span className="truncate">Reksadana</span>
              <span className="ml-auto tabular-nums text-ink-muted">{fundPct}%</span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink tabular-nums">{rupiah(mutualFund)}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
