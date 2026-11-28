'use client';

import { useId, useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { MAX_DAILY_CAP, clampDailyCap, formatRupiah } from '@/utils/aseta';

/**
 * Maximum number of digits allowed in the daily limit input.
 * 8 digits = the `MAX_DAILY_CAP` value (Rp10.000.000). Used as a real `maxLength`
 * because `type="number"` ignores that attribute — the input uses
 * `type="text" inputMode="numeric"` so the limit actually works.
 */
const DAILY_CAP_MAX_DIGITS = String(MAX_DAILY_CAP).length;
/** The grouped value ("10.000.000") is longer than its digits — maxLength must
 *  allow the separators or the last digits could never be typed. */
const DAILY_CAP_DISPLAY_MAX_LENGTH = formatRupiah(MAX_DAILY_CAP).length;

/**
 * "Batas Harian" card.
 *
 * MOBILE (`collapsible`): rendered as an accordion closed by default so the
 * main dashboard feed stays compact. The summary (progress bar + amount spent)
 * is still visible in the header while collapsed.
 * DESKTOP: always fully open, because there is no vertical space pressure.
 *
 * Input validation: digits only, max 8 digits, then clamped to
 * `[0, MAX_DAILY_CAP]` by `clampDailyCap`. The visible value is grouped with
 * Indonesian separators while the parent keeps a clean numeric draft.
 */
export default function DailyLimit({
  today,
  cap,
  remaining,
  percent,
  exhausted,
  draft,
  onDraftChange,
  onSave,
  collapsible = false,
  className = '',
}: {
  today: number;
  cap: number;
  remaining: number;
  percent: number;
  exhausted: boolean;
  draft: number;
  onDraftChange: (value: number) => void;
  onSave: () => void;
  collapsible?: boolean;
  className?: string;
}) {
  // Local accordion state is initialised from a constant (`false`) → hydration-safe.
  const [open, setOpen] = useState<boolean>(false);
  const panelId = useId();
  const expanded = !collapsible || open;

  function handleDraftChange(value: string) {
    const digits = value.replace(/\D+/g, '').slice(0, DAILY_CAP_MAX_DIGITS);
    onDraftChange(clampDailyCap(digits === '' ? 0 : Number(digits)));
  }

  return (
    <section
      className={`flex flex-col rounded-2xl border border-line bg-white p-4 sm:p-5 lg:p-4 card-elevate ${className}`}
    >
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen(value => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-center justify-between gap-3 text-left btn-press focus-visible-ring rounded-xl p-2 hover:bg-ivory/50"
        >
          <span className="min-w-0">
            <span className="block text-base font-bold text-forest">Batas Harian</span>
            <span className="block text-xs text-muted">
              Terpakai Rp{formatRupiah(today)} dari Rp{formatRupiah(cap)}
            </span>
          </span>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>
      ) : (
        <div className="mb-3 lg:mb-2">
          <h2 className="text-base font-bold text-forest">Batas Harian</h2>
          <p className="text-xs text-muted">Batas tabungan maksimal per hari</p>
        </div>
      )}

      {/* The progress bar stays visible even while the accordion is collapsed, so
          today's usage status can be read without opening the panel. */}
      <div
        className={`w-full overflow-hidden rounded-full bg-slate-100 ${collapsible ? 'mt-3' : ''}`}
      >
        <div
          className="h-2.5 rounded-full bg-brand progress-bar-smooth"
          style={{ width: `${percent}%` }}
          role="progressbar"
          aria-valuenow={Math.round(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Penggunaan batas harian ${Math.round(percent)} persen`}
        />
      </div>

      {expanded && (
        <div id={panelId} className="mt-4 flex flex-col gap-4 lg:mt-3 lg:gap-3">
          <p className="truncate text-xs font-medium text-muted">
            Terpakai Rp{formatRupiah(today)} dari Rp{formatRupiah(cap)}
          </p>

          {/* Remaining quota still savable today. Not decoration — the
              number is filled in real time. `truncate` keeps a long
              amount clipped neatly inside the card, never overflowing. */}
          <div className="flex max-w-full items-center justify-between gap-2 overflow-hidden rounded-xl border border-emerald-100/60 bg-emerald-50/50 px-3.5 py-3 card-elevate lg:py-2.5">
            <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden />
              <span className="max-w-full truncate">Sisa Limit Tabungan</span>
            </span>
            <span
              className={`min-w-0 max-w-full truncate text-sm font-black tabular-nums ${exhausted ? 'text-rose-600' : 'text-brand'}`}
              title={`Rp${formatRupiah(remaining)}`}
            >
              Rp{formatRupiah(remaining)}
            </span>
          </div>

          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <span
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted"
              >
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9.]*"
                maxLength={DAILY_CAP_DISPLAY_MAX_LENGTH}
                aria-label="Nominal batas harian"
                aria-describedby={`${panelId}-hint`}
                value={draft.toLocaleString('id-ID')}
                onChange={event => handleDraftChange(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-line bg-white py-2.5 pl-9 pr-3 text-sm tabular-nums text-forest input-focus"
              />
            </div>
            <button
              type="button"
              onClick={onSave}
              disabled={draft === cap}
              className="min-h-11 shrink-0 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white btn-press hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-muted focus-visible-ring"
            >
              Simpan
            </button>
          </div>
          <p id={`${panelId}-hint`} className="-mt-2 text-[11px] text-muted">
            Maksimal {formatRupiah(MAX_DAILY_CAP)} per hari.
          </p>
        </div>
      )}
    </section>
  );
}