import { ArrowDownLeft, Coins, Landmark, Repeat } from 'lucide-react';
import { rupiah, type Activity, type ActivityKind } from '@/lib/aseta';

const KIND: Record<ActivityKind, { icon: typeof Repeat; tint: string }> = {
  roundup: { icon: Repeat, tint: 'bg-emerald-50 text-brand' },
  deposit: { icon: ArrowDownLeft, tint: 'bg-sky-50 text-sky-600' },
  gold: { icon: Coins, tint: 'bg-gold-50 text-gold-700' },
  fund: { icon: Landmark, tint: 'bg-emerald-50 text-brand' },
};

type Props = {
  items: Activity[];
  /** Number of rows to show; defaults to 5. */
  limit?: number;
  title?: string;
  id?: string;
  onViewAll?: () => void;
};

export function RecentActivity({
  items,
  limit = 5,
  title = 'Aktivitas Terbaru',
  id = 'aktivitas',
  onViewAll,
}: Props) {
  const visible = limit > 0 ? items.slice(0, limit) : items;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 rounded-3xl border border-line bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="text-sm font-semibold text-muted">{title}</h2>
        {onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="min-h-11 text-xs font-bold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
          >
            Lihat semua
          </button>
        ) : (
          <span className="text-xs font-medium text-muted">{items.length} transaksi</span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-line bg-ivory p-4 text-xs text-muted">
          Belum ada transaksi. Bayar QRIS pertamamu untuk melihat recehnya di sini.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3" aria-live="polite">
          {visible.map((a) => {
            const { icon: Icon, tint } = KIND[a.kind];
            return (
              <li key={a.id} className="flex items-start gap-3">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tint}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-forest">
                    {a.title} <span className="font-normal text-muted">· {a.detail}</span>
                  </p>
                  <p className="text-xs text-muted">{a.time}</p>
                  <p className="mt-0.5 text-[11px] text-muted tabular-nums">
                    Belanja {rupiah(a.originalAmount)} · Bayar {rupiah(a.totalAmount)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-brand tabular-nums">
                  +{rupiah(a.amount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
