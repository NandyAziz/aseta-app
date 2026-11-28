'use client';

import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Lock, Pencil, Target, Unlock } from 'lucide-react';
import {
  MAX_GOAL_NAME_LENGTH,
  MAX_GOAL_TARGET,
  MIN_GOAL_TARGET,
  clampGoalTarget,
  formatRupiah,
  goalProgress,
} from '@/utils/aseta';
import type { SavingsGoal } from '@/types';

/** `MAX_GOAL_TARGET` has 9 digits — used as a real `maxLength` on a text input. */
const MAX_GOAL_TARGET_DIGITS = String(MAX_GOAL_TARGET).length;

/**
 * "Kantong Tujuan Terkunci" (locked savings goal) card.
 *
 * Shows ONE named goal (default: "Perbaikan LCD HP", Rp350.000) whose progress
 * is derived from the round-up balance — no separate allocation, so the 60/40
 * portfolio split is untouched. The user can rename it and change the target
 * inline, and the pocket can be locked so the money is framed as untouchable.
 *
 * Positive friction: unlocking never happens in one tap. The "Cairkan Dana"
 * button and the "Kunci Kantong" toggle both open a short warning panel first,
 * because the whole point of the pocket is to stop impulse spending. The same
 * "Cairkan Dana" button is the only entry point to portfolio liquidation, so
 * the alert and the money flow stay in one place.
 *
 * The component is presentational: the goal object and every mutation live in
 * the dashboard state (and therefore in localStorage).
 */
export default function LockedGoalCard({
  goal,
  collected,
  onUpdate,
  onLiquidate,
  className = '',
}: {
  goal: SavingsGoal;
  /** Current round-up balance used to derive the progress. */
  collected: number;
  /** Persists a partial goal update in the dashboard state. */
  onUpdate: (patch: Partial<SavingsGoal>) => void;
  /** Opens the portfolio-liquidation modal — the single exit for invested funds. */
  onLiquidate?: () => void;
  className?: string;
}) {
  const [editing, setEditing] = useState<boolean>(false);
  const [nameDraft, setNameDraft] = useState<string>('');
  const [targetDraft, setTargetDraft] = useState<string>('');
  const [confirmUnlock, setConfirmUnlock] = useState<boolean>(false);
  const reduceMotion = useReducedMotion();
  const nameFieldId = useId();
  const targetFieldId = useId();
  const progress = goalProgress(collected, goal.target);

  // Drafts are filled from props inside the handler (never during render), so
  // the first paint stays identical on server and client.
  function handleStartEdit() {
    setNameDraft(goal.name);
    setTargetDraft(String(goal.target));
    setConfirmUnlock(false);
    setEditing(true);
  }

  function handleCancelEdit() {
    setEditing(false);
  }

  function handleTargetDraftChange(value: string) {
    setTargetDraft(value.replace(/\D+/g, '').slice(0, MAX_GOAL_TARGET_DIGITS));
  }

  function handleSubmitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = nameDraft.trim();
    const target = Number(targetDraft);
    if (!name || !Number.isFinite(target) || target < MIN_GOAL_TARGET) return;
    onUpdate({ name, target: clampGoalTarget(target) });
    setEditing(false);
  }

  // Locking is instant; unlocking always goes through the warning panel.
  function handleToggleLock() {
    if (goal.locked) {
      setEditing(false);
      setConfirmUnlock(true);
      return;
    }
    setConfirmUnlock(false);
    onUpdate({ locked: true });
  }

  function handleConfirmUnlock() {
    setConfirmUnlock(false);
    onUpdate({ locked: false });
    // Unlocking and liquidation are one deliberate exit path.
    onLiquidate?.();
  }

  const canSave = nameDraft.trim().length > 0 && Number(targetDraft) >= MIN_GOAL_TARGET;

  return (
    <section
      className={`flex w-full min-w-0 max-w-full flex-col rounded-2xl border border-line bg-white p-4 sm:p-5 lg:p-4 card-elevate ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold-700">
            <Target className="h-4.5 w-4.5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-forest">Kantong Tujuan</h2>
            <p className="text-xs text-muted">Pisahkan dana khusus dari pengeluaran mendadak</p>
          </div>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={handleStartEdit}
            aria-label="Ubah nama dan target kantong tujuan"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-muted transition-colors hover:bg-ivory sm:h-9 sm:w-9 btn-press focus-visible-ring"
          >
            <Pencil className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {/* Lock state is stated in words, not only by the icon colour. */}
      <p
        className={`mt-3 flex items-start gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold leading-snug lg:mt-2.5 lg:py-1.5 ${
          goal.locked
            ? 'border-emerald-200/70 bg-emerald-50 text-brand'
            : 'border-line bg-ivory text-muted'
        }`}
      >
        {goal.locked ? (
          <Lock className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
        ) : (
          <Unlock className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
        )}
        <span>
          {goal.locked
            ? 'Dana Terkunci · Aman dari Pengeluaran Mendadak'
            : 'Kantong Terbuka · Dana bisa dipakai kapan saja'}
        </span>
      </p>

      {editing ? (
        <form
          onSubmit={handleSubmitEdit}
          className="mt-3 flex flex-col gap-2 rounded-xl border border-line bg-ivory/60 p-3"
        >
          <label htmlFor={nameFieldId} className="text-[11px] font-semibold text-muted">
            Nama kantong
          </label>
          <input
            id={nameFieldId}
            type="text"
            maxLength={MAX_GOAL_NAME_LENGTH}
            value={nameDraft}
            onChange={event => setNameDraft(event.target.value)}
            placeholder="Contoh: Perbaikan LCD HP"
            className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-forest input-focus"
          />
          <label htmlFor={targetFieldId} className="text-[11px] font-semibold text-muted">
            Target nominal (Rp)
          </label>
          <input
            id={targetFieldId}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={MAX_GOAL_TARGET_DIGITS}
            value={targetDraft}
            onChange={event => handleTargetDraftChange(event.target.value)}
            placeholder="350000"
            className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm tabular-nums text-forest input-focus"
          />
          <p className="text-[11px] text-muted">
            Minimal Rp{formatRupiah(MIN_GOAL_TARGET)} · maksimal Rp{formatRupiah(MAX_GOAL_TARGET)}.
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!canSave}
              className="min-h-11 flex-1 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-white btn-press hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-muted focus-visible-ring"
            >
              Simpan
            </button>
            <button
              type="button"
              onClick={handleCancelEdit}
              className="min-h-11 flex-1 rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-forest btn-press hover:bg-ivory focus-visible-ring"
            >
              Batal
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 lg:mt-2.5">
          <p className="break-words text-sm font-bold text-forest">{goal.name}</p>

          <div className="mt-2 flex items-baseline justify-between gap-2 lg:mt-1.5">
            <span className="truncate text-sm font-black tabular-nums text-forest">
              Rp{formatRupiah(progress.saved)}
            </span>
            <span className="shrink-0 text-[11px] tabular-nums text-muted">
              dari Rp{formatRupiah(goal.target)}
            </span>
          </div>

          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 lg:mt-1">
            <div
              className="h-2.5 rounded-full bg-linear-to-r from-gold to-brand progress-bar-smooth"
              style={{ width: `${progress.percent}%` }}
              role="progressbar"
              aria-valuenow={Math.round(progress.percent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progres kantong ${goal.name}`}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="tabular-nums text-muted">{Math.round(progress.percent)}% terkumpul</span>
            <span
              className={`truncate tabular-nums ${progress.reached ? 'font-bold text-brand' : 'text-muted'}`}
            >
              {progress.reached
                ? 'Target tercapai 🎉'
                : `Kurang Rp${formatRupiah(progress.remaining)}`}
            </span>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row lg:mt-3">
        <button
          type="button"
          onClick={handleToggleLock}
          aria-pressed={goal.locked}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors btn-press focus-visible-ring ${
            goal.locked
              ? 'border-gold/60 bg-gold/10 text-gold-700 hover:bg-gold/20'
              : 'border-line bg-white text-muted hover:bg-ivory'
          }`}
        >
          {goal.locked ? (
            <Lock className="h-4 w-4 shrink-0" aria-hidden />
          ) : (
            <Unlock className="h-4 w-4 shrink-0" aria-hidden />
          )}
          <span>Kunci Kantong</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              goal.locked ? 'bg-gold/25 text-gold-700' : 'bg-slate-100 text-muted'
            }`}
          >
            {goal.locked ? 'Aktif' : 'Nonaktif'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => (goal.locked ? setConfirmUnlock(true) : onLiquidate?.())}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors btn-press focus-visible-ring ${
            goal.locked
              ? 'border-line bg-ivory text-muted hover:bg-slate-100 hover:text-forest'
              : 'border-brand/30 bg-brand/10 text-brand hover:bg-brand/15'
          }`}
        >
          <Unlock className="h-4 w-4 shrink-0" aria-hidden />
          Cairkan Dana
        </button>
      </div>

      {/* Positive friction: one extra deliberate step before the pocket opens. */}
      <AnimatePresence initial={false}>
        {confirmUnlock && (
          <motion.div
            key="confirm-unlock"
            initial={reduceMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3"
          >
            <p role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold leading-snug text-amber-900">
              <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>
                Yakin mau dicairkan? Rp{formatRupiah(progress.saved)} bisa langsung terpakai untuk
                jajan. Kantong ini dibuat untuk {goal.name}.
              </span>
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmUnlock(false)}
                className="min-h-11 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-forest btn-press hover:bg-ivory focus-visible-ring"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmUnlock}
                className="min-h-11 flex-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white btn-press hover:bg-amber-700 focus-visible-ring"
              >
                Ya, buka kunci
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
