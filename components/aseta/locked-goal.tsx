'use client';

import { useState } from 'react';
import { Lock, LockOpen, Pencil, Smartphone } from 'lucide-react';
import {
  clampGoalTarget,
  goalProgress,
  MAX_GOAL_NAME_LENGTH,
} from '@/utils/aseta';
import { rupiah } from '@/lib/aseta';
import type { SavingsGoal } from '@/types';
import { cn } from '@/lib/utils';

type Props = {
  goal: SavingsGoal;
  saved: number;
  onUpdateGoal: (patch: Partial<SavingsGoal>) => void;
  onLiquidate: () => void;
};

type Warning = 'unlock' | 'withdraw' | null;

export function LockedGoal({ goal, saved, onUpdateGoal, onLiquidate }: Props) {
  // Drafts start from constants/empty strings; current values are used as the
  // displayed fallback until the user types, so no effect is needed.
  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [targetDraft, setTargetDraft] = useState('');
  const [warning, setWarning] = useState<Warning>(null);

  const progress = goalProgress(saved, goal.target);
  const nameValue = nameDraft === '' ? goal.name : nameDraft;
  const targetValue = targetDraft === '' ? String(goal.target) : targetDraft;

  function openEditor() {
    setNameDraft(goal.name);
    setTargetDraft(String(goal.target));
    setEditing(true);
  }

  function saveEdits() {
    onUpdateGoal({
      name: nameValue.trim() || goal.name,
      target: clampGoalTarget(Number.parseInt(targetValue.replace(/\D/g, ''), 10) || goal.target),
    });
    setNameDraft('');
    setTargetDraft('');
    setEditing(false);
  }

  function handleLockToggle() {
    // Unlocking needs the warning panel; relocking is a harmless reversal.
    if (goal.locked) setWarning('unlock');
    else onUpdateGoal({ locked: true });
  }

  return (
    <section id="kantong" aria-labelledby="goal-title" className="scroll-mt-20 rounded-3xl border border-line bg-white p-5">
      <div className="flex items-center justify-between">
        <h2 id="goal-title" className="text-sm font-semibold text-muted">Kantong Terkunci</h2>
        <span
          className={cn(
            'flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1',
            goal.locked
              ? 'bg-emerald-50 text-brand ring-line'
              : 'bg-ivory text-muted ring-line',
          )}
        >
          {goal.locked ? <Lock className="size-3" aria-hidden /> : <LockOpen className="size-3" aria-hidden />}
          {goal.locked ? 'Terkunci' : 'Terbuka'}
        </span>
      </div>

      {editing ? (
        <div className="mt-4 flex flex-col gap-2">
          <label htmlFor="goal-name" className="text-xs font-semibold text-forest">Nama tujuan</label>
          <input
            id="goal-name"
            type="text"
            maxLength={MAX_GOAL_NAME_LENGTH}
            value={nameValue}
            onChange={(e) => setNameDraft(e.target.value)}
            className="input-focus min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-forest"
          />
          <label htmlFor="goal-target" className="text-xs font-semibold text-forest">Target (Rp)</label>
          <input
            id="goal-target"
            type="text"
            inputMode="numeric"
            value={targetValue.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
            onChange={(e) => setTargetDraft(e.target.value.replace(/\D/g, '').slice(0, 12))}
            className="input-focus min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm tabular-nums text-forest"
          />
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              onClick={() => { setEditing(false); setNameDraft(''); setTargetDraft(''); }}
              className="min-h-11 flex-1 rounded-xl border border-line px-3 text-xs font-semibold text-muted transition-colors hover:bg-ivory sm:min-h-0"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={saveEdits}
              className="min-h-11 flex-1 rounded-xl bg-brand px-3 text-xs font-bold text-white transition-colors hover:bg-brand-dark sm:min-h-0"
            >
              Simpan
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-brand ring-1 ring-line">
              <Smartphone className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-forest">{goal.name}</p>
              <p className="text-sm text-muted tabular-nums">
                <span className="font-semibold text-forest">{rupiah(progress.saved)}</span> / {rupiah(goal.target)}
              </p>
            </div>
            <button
              type="button"
              onClick={openEditor}
              aria-label={`Edit target ${goal.name}`}
              className="flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-semibold text-muted transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
            >
              <Pencil className="size-3.5" aria-hidden /> Edit
            </button>
          </div>

          <div
            className="mt-4 h-2 overflow-hidden rounded-full bg-ivory"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.percent)}
            aria-label="Progres kantong"
          >
            <div
              className="h-full rounded-full bg-linear-to-r from-brand to-sage motion-safe:transition-[width] motion-safe:duration-500"
              style={{ width: `${Math.max(progress.percent, 2)}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted tabular-nums">
              {progress.percent.toLocaleString('id-ID', { maximumFractionDigits: 1 })}% ·
              {' '}{progress.reached ? 'Target tercapai' : `Kurang ${rupiah(progress.remaining)}`}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleLockToggle}
                className="flex min-h-11 min-w-11 -mx-2 items-center justify-center self-center px-2 font-semibold text-muted underline-offset-4 hover:text-forest hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                {goal.locked ? 'Buka Kunci' : 'Kunci Lagi'}
              </button>
              <button
                type="button"
                onClick={() => setWarning('withdraw')}
                className="min-h-11 rounded-xl border border-line px-3 font-semibold text-brand transition-colors hover:bg-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-0"
              >
                Cairkan Dana
              </button>
            </div>
          </div>
        </>
      )}

      {/* Keep the live region mounted so inserting the confirmation is announced. */}
      <div
        role="group"
        aria-live="polite"
        aria-labelledby={warning ? 'goal-warning-title' : undefined}
        aria-describedby={warning ? 'goal-warning-desc' : undefined}
        className={warning ? 'mt-4 rounded-2xl border border-gold-200 bg-gold-50 p-4' : undefined}
      >
        {warning && (
          <>
            <p id="goal-warning-title" className="text-sm font-bold text-forest">
              {warning === 'unlock' ? 'Buka kunci kantong?' : 'Cairkan dana kantong?'}
            </p>
            <p id="goal-warning-desc" className="mt-1 text-xs leading-relaxed text-muted">
              {warning === 'unlock'
                ? 'Kantong ini melindungi tabunganmu dari belanja impulsif. Buka kunci hanya jika kamu benar-benar ingin mengubahnya.'
                : 'Pencairan memindahkan dana dari portofolio kembali ke dompet. Ini hanya simulasi — tidak ada uang sungguhan yang berpindah.'}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setWarning(null)}
                className="min-h-11 flex-1 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-muted transition-colors hover:bg-ivory sm:min-h-0"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (warning === 'unlock') onUpdateGoal({ locked: false });
                  else onLiquidate();
                  setWarning(null);
                }}
                className="min-h-11 flex-1 rounded-xl bg-brand px-3 text-xs font-bold text-white transition-colors hover:bg-brand-dark sm:min-h-0"
              >
                {warning === 'unlock' ? 'Ya, buka kunci' : 'Ya, lanjutkan'}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
