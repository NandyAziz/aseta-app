import { Coins, Landmark, Repeat, Wallet } from 'lucide-react';
import { groupActivitiesByDay, rupiah, type Activity, type ActivityKind } from '@/lib/aseta';

const KIND: Record<ActivityKind, { icon: typeof Repeat; tint: string }> = {
  roundup: { icon: Repeat, tint: 'bg-emerald-50 text-brand' },
  deposit: { icon: Wallet, tint: 'bg-gold-50 text-gold-700' },
  gold: { icon: Coins, tint: 'bg-gold-50 text-gold-700' },
  fund: { icon: Landmark, tint: 'bg-emerald-50 text-brand' },
};

type Props = {
  items: Activity[];
  /** Rows shown on Beranda; 0 renders the full day-grouped Riwayat list. */
  limit?: number;
  title?: string;
  id?: string;
  onViewAll?: () => void;
  /** Filled by the parent effect; 0 keeps the first render hydration-safe. */
  now?: number;
};

/** One compact row: icon + two-line label on the left, saved amount on the right. */
function ActivityRow({ activity }: { activity: Activity }) {
  const { icon: Icon, tint } = KIND[activity.kind];
  const subtitle =
    activity.kind === 'deposit'
      ? `${activity.time} · Setoran langsung`
      : `${activity.time} · Belanja ${rupiah(activity.originalAmount)} → ${rupiah(activity.totalAmount)}`;

  return (
    <li className="flex items-center gap-3 py-3">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tint}`}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-forest">{activity.title}</p>
        <p className="truncate text-xs text-muted tabular-nums">{subtitle}</p>
      </div>
      <span className="shrink-0 text-sm font-semibold text-brand tabular-nums">
        +{rupiah(activity.amount)}
      </span>
    </li>
  );
}

export function RecentActivity({
  items,
  limit = 4,
  title = 'Aktivitas Terbaru',
  id = 'aktivitas',
  onViewAll,
  now = 0,
}: Props) {
  const visible = limit > 0 ? items.slice(0, limit) : [];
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
      ) : limit === 0 ? (
        <div className="mt-1 divide-y divide-line/60">
          {groupActivitiesByDay(items, now).map(day => (
            <div key={day.key} className="pt-2">
              <h3 className="pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                {day.heading}
              </h3>
              <ul aria-live="polite">
                {day.items.map(activity => (
                  <ActivityRow key={activity.id} activity={activity} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className="mt-1 divide-y divide-line/60" aria-live="polite">
          {visible.map(activity => (
            <ActivityRow key={activity.id} activity={activity} />
          ))}
        </ul>
      )}
    </section>
  );
}
