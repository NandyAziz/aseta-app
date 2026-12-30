'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { formatRupiah } from '@/utils/aseta';
import { activitiesFromHistory } from '@/lib/aseta';
import type { Transaction } from '@/types';
import { RecentActivity } from './recent-activity';

type Range = 0 | 7 | 30;

const FILTERS: { id: Range; label: string }[] = [
  { id: 0, label: 'Semua' },
  { id: 7, label: '7 Hari' },
  { id: 30, label: '30 Hari' },
];

type Props = {
  history: Transaction[];
  onSelectTransaction?: (tx: Transaction) => void;
};

/** Full mutation log — search, range filter and the complete transaction list. */
export function HistoryView({ history, onSelectTransaction }: Props) {
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<Range>(0);
  // "Now" is filled by an effect so render stays pure and hydration-safe.
  const [nowTs, setNowTs] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setNowTs(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  const totalSaved = history.reduce((sum, tx) => {
    if (tx.direction === 'liquidation') return sum;
    return sum + (Number.isFinite(tx.savingsAmount) ? tx.savingsAmount : 0);
  }, 0);
  const needle = query.trim().toLowerCase();
  const filtered = history.filter(tx => {
    if (!tx || typeof tx !== 'object') return false;
    const merchant = typeof tx.merchantName === 'string' ? tx.merchantName : '';
    const matches = needle === '' || merchant.toLowerCase().includes(needle);
    if (!matches) return false;
    if (range === 0 || nowTs === 0) return true;
    const ts = Date.parse(tx.timestamp);
    return !Number.isNaN(ts) && ts >= nowTs - range * 86_400_000;
  });
  const items = activitiesFromHistory(filtered);

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="grid grid-cols-2 rounded-2xl border border-hairline bg-surface">
        <div className="min-w-0 border-r border-hairline p-4">
          <p className="text-[11px] font-medium text-ink-muted">Jumlah Transaksi</p>
          <p className="mt-1 text-xl font-semibold text-ink tabular-nums">{history.length}</p>
        </div>
        <div className="min-w-0 p-4">
          <p className="text-[11px] font-medium text-ink-muted">Total Tabungan Terkumpul</p>
          <p
            className="mt-1 block min-w-0 truncate text-lg font-semibold text-ink tabular-nums"
            title={`Rp${formatRupiah(totalSaved)}`}
          >
            Rp{formatRupiah(totalSaved)}
          </p>
        </div>
      </div>

      <section aria-labelledby="history-filter-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="history-filter-title" className="text-sm font-semibold text-ink-soft">
            Riwayat Mutasi
          </h2>
          <span className="text-[11px] font-medium text-ink-muted tabular-nums">
            {items.length} hasil
          </span>
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.75}
            aria-hidden
          />
          <label htmlFor="history-search" className="sr-only">
            Cari merchant
          </label>
          <input
            id="history-search"
            type="search"
            placeholder="Cari nama merchant..."
            value={query}
            onChange={event => setQuery(event.target.value)}
            enterKeyHint="search"
            className="min-h-11 w-full rounded-xl bg-subtle pl-9 pr-3 text-base text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          />
        </div>

        <div
          className="scrollbar-hide flex w-full min-w-0 gap-2 overflow-x-auto"
          role="group"
          aria-label="Filter rentang waktu"
        >
          {FILTERS.map(filter => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={range === filter.id}
              onClick={() => setRange(filter.id)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                range === filter.id
                  ? 'bg-brand font-semibold text-white'
                  : 'bg-subtle text-ink-soft hover:text-ink'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </section>

      <RecentActivity
        items={items}
        limit={0}
        id="riwayat-list"
        title="Semua Transaksi"
        now={nowTs}
        onSelect={onSelectTransaction}
      />
    </div>
  );
}
