import { ChevronRight, Coins, Landmark, Layers, Repeat, Wallet } from 'lucide-react';
import { groupActivitiesByDay, rupiah, type Activity, type ActivityKind } from '@/lib/aseta';
import type { Transaction } from '@/types';

const KIND: Record<ActivityKind, { icon: typeof Repeat; tint: string }> = {
  roundup: { icon: Repeat, tint: 'bg-brand-soft text-brand' },
  deposit: { icon: Wallet, tint: 'bg-gold-50 text-gold-700' },
  gold: { icon: Coins, tint: 'bg-gold-50 text-gold-700' },
  fund: { icon: Landmark, tint: 'bg-brand-soft text-brand' },
  both: { icon: Layers, tint: 'bg-subtle text-ink-soft' },
};

type Props = {
  items: Activity[];
  /** Rows shown on Beranda; 0 renders the full day-grouped Riwayat list. */
  limit?: number;
  title?: string;
  id?: string;
  onViewAll?: () => void;
  /** Opens the receipt sheet for the tapped row. */
  onSelect?: (tx: Transaction) => void;
  /** Filled by the parent effect; 0 keeps the first render hydration-safe. */
  now?: number;
};

/** One compact mutation row: icon + label on the left, amount on the right. */
function ActivityRow({
  activity,
  onSelect,
}: {
  activity: Activity;
  onSelect?: (tx: Transaction) => void;
}) {
  const { icon: Icon, tint } = KIND[activity.kind];
  const isLiquidation =
    activity.kind === 'gold' || activity.kind === 'fund' || activity.kind === 'both';
  const subtitle = isLiquidation
    ? `${activity.time} · Pencairan aset`
    : activity.kind === 'deposit'
      ? `${activity.time} · Setoran langsung`
      : `${activity.time} · Belanja ${rupiah(activity.originalAmount)} · Bayar ${rupiah(activity.totalAmount)}`;
  const signed = isLiquidation ? `−${rupiah(activity.amount)}` : `+${rupiah(activity.amount)}`;

  const content = (
    <>
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tint}`}>
        <Icon className="size-4" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 select-text">
        <p className="truncate text-[13px] font-medium text-ink">{activity.title}</p>
        <p className="truncate text-[11px] text-ink-muted tabular-nums">{subtitle}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end select-text">
        <span
          className={`text-[13px] font-semibold tabular-nums ${isLiquidation ? 'text-ink' : 'text-brand'}`}
        >
          {signed}
        </span>
        {isLiquidation && activity.detail && (
          <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-ink-muted">
            {activity.detail}
          </span>
        )}
      </div>
    </>
  );

  const tx = activity.transaction;
  const canOpen = Boolean(onSelect && tx);

  return (
    <li>
      {canOpen && tx ? (
        <button
          type="button"
          onClick={() => onSelect?.(tx)}
          aria-label={`Lihat resi ${activity.title} ${signed}`}
          className="-mx-1 flex min-h-[44px] w-[calc(100%+0.5rem)] items-center gap-3 rounded-lg px-1 py-3 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {content}
          <ChevronRight className="size-3.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden />
        </button>
      ) : (
        <div className="flex items-center gap-3 py-3">{content}</div>
      )}
    </li>
  );
}

export function RecentActivity({
  items,
  limit = 4,
  title = 'Aktivitas Terbaru',
  id = 'aktivitas',
  onViewAll,
  onSelect,
  now = 0,
}: Props) {
  const visible = limit > 0 ? items.slice(0, limit) : [];
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-20 rounded-2xl border border-hairline bg-surface px-4 py-3"
    >
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 id={`${id}-title`} className="text-sm font-semibold text-ink-soft">
          {title}
        </h2>
        {onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="min-h-11 text-xs font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Lihat semua
          </button>
        ) : (
          <span className="text-[11px] font-medium text-ink-muted tabular-nums">
            {items.length} transaksi
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="border-t border-hairline py-4 text-xs leading-relaxed text-ink-muted">
          Belum ada transaksi. Bayar QRIS pertamamu untuk melihat recehnya di sini.
        </p>
      ) : limit === 0 ? (
        <div>
          {groupActivitiesByDay(items, now).map((day) => (
            <div key={day.key} className="border-t border-hairline pt-2 first:border-t-0">
              <h3 className="pb-0.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                {day.heading}
              </h3>
              <ul aria-live="polite" className="divide-y divide-hairline">
                {day.items.map((activity) => (
                  <ActivityRow key={activity.id} activity={activity} onSelect={onSelect} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-hairline" aria-live="polite">
          {visible.map((activity) => (
            <ActivityRow key={activity.id} activity={activity} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </section>
  );
}
