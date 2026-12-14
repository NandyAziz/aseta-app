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

type Props = { history: Transaction[] };

/** Full mutation log — search, range filter and the complete transaction list. */
export function HistoryView({ history }: Props) {
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<Range>(0);
  // "Now" is filled by an effect so render stays pure and hydration-safe.
  const [nowTs, setNowTs] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setNowTs(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  const totalSaved = history.reduce((sum, tx) => sum + tx.savingsAmount, 0);
  const needle = query.trim().toLowerCase();
  const filtered = history.filter(tx => {
    const matches = needle === '' || tx.merchantName.toLowerCase().includes(needle);
    if (!matches) return false;
    if (range === 0 || nowTs === 0) return true;
    const ts = Date.parse(tx.timestamp);
    return !Number.isNaN(ts) && ts >= nowTs - range * 86_400_000;
  });
  const items = activitiesFromHistory(filtered);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="text-xs font-semibold text-muted">Jumlah Transaksi</p>
          <p className="mt-1 text-2xl font-black tabular-nums text-forest">{history.length}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-gold-200 bg-gold-50 p-4">
          <p className="text-xs font-semibold text-gold-700">Total Tabungan Terkumpul</p>
          <p
            className="mt-1 block min-w-0 truncate text-lg font-black tabular-nums text-forest sm:text-2xl"
            title={`Rp${formatRupiah(totalSaved)}`}
          >
            Rp{formatRupiah(totalSaved)}
          </p>
        </div>
      </div>

      <section aria-labelledby="history-filter-title" className="rounded-3xl border border-line bg-white p-5">
        <h2 id="history-filter-title" className="text-sm font-semibold text-muted">Riwayat Mutasi</h2>
        <label htmlFor="history-search" className="sr-only">Cari merchant</label>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="history-search"
            type="search"
            placeholder="Cari nama merchant..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="input-focus min-h-11 w-full rounded-xl border border-line bg-white pl-9 pr-3 py-2 text-sm text-forest"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter rentang waktu">
          {FILTERS.map(filter => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={range === filter.id}
              onClick={() => setRange(filter.id)}
              className={`min-h-11 rounded-full px-4 text-xs font-bold transition-colors sm:min-h-0 ${
                range === filter.id
                  ? 'bg-brand text-white'
                  : 'border border-line bg-ivory text-muted hover:text-brand'
              }`}
            >
              {filter.label}
            </button>
          ))}
          <span className="ml-auto self-center text-xs text-muted tabular-nums">
            {items.length} hasil
          </span>
        </div>
      </section>

      <RecentActivity
        items={items}
        limit={0}
        id="riwayat-list"
        title="Semua Transaksi"
        now={nowTs}
      />
    </div>
  );
}
