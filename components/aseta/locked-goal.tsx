'use client';

import { useEffect, useRef, useState } from 'react';
import { Lock, LockOpen, Pencil, PiggyBank, Plus, Trash2, X } from 'lucide-react';
import {
  goalProgress,
  MAX_GOAL_NAME_LENGTH,
  MAX_GOAL_TARGET,
} from '@/utils/aseta';
import { rupiah } from '@/lib/aseta';
import { PIN_DISCLAIMER } from '@/utils/pin';
import { triggerHaptic } from '@/lib/native';
import type { SavingsGoal } from '@/types';
import { cn } from '@/lib/utils';
import { useModalA11y } from './use-modal-a11y';
import { PinPad } from './pin-pad';

type Props = {
  goal: SavingsGoal | null;
  saved: number;
  onUpdateGoal: (patch: Partial<SavingsGoal>) => void;
  onDeleteGoal: () => void;
  onCreateGoal: (draft: { name: string; target: number }) => void;
  onLiquidate: () => void;
  pinEnabled?: boolean;
  verifyPin?: (pin: string) => Promise<boolean>;
  backHandlerRef?: { current: (() => boolean) | null };
};

type Warning = 'unlock' | 'withdraw' | 'delete' | 'pin' | null;
type FormMode = 'create' | 'edit' | null;
type ErrorField = 'name' | 'target' | null;

function formatDots(digits: string): string {
  if (digits === '') return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function LockedGoal({
  goal,
  saved,
  onUpdateGoal,
  onDeleteGoal,
  onCreateGoal,
  onLiquidate,
  pinEnabled = false,
  verifyPin,
  backHandlerRef,
}: Props) {
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [targetDraft, setTargetDraft] = useState('');
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState<ErrorField>(null);
  const [warning, setWarning] = useState<Warning>(null);
  const withdrawButtonRef = useRef<HTMLButtonElement | null>(null);
  const createButtonRef = useRef<HTMLButtonElement | null>(null);
  const editButtonRef = useRef<HTMLButtonElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const targetInputRef = useRef<HTMLInputElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const wasShowingForm = useRef(false);
  const restoreFocusTo = useRef<'create' | 'edit' | null>(null);

  const progress = goal ? goalProgress(saved, goal.target) : null;
  const showingForm = formMode === 'create' || (formMode === 'edit' && goal !== null);

  useModalA11y(warning !== null, () => setWarning(null), sheetRef, {
    disableInitialInputFocus: warning === 'pin',
  });

  useEffect(() => {
    const ref = backHandlerRef;
    if (!ref) return;
    ref.current = () => {
      if (warning !== null) {
        setWarning(null);
        return true;
      }
      return false;
    };
    return () => {
      ref.current = null;
    };
  }, [warning, backHandlerRef]);

  useEffect(() => {
    if (showingForm) {
      wasShowingForm.current = true;
      nameInputRef.current?.focus();
      return;
    }
    if (wasShowingForm.current) {
      wasShowingForm.current = false;
      if (restoreFocusTo.current === 'create') createButtonRef.current?.focus();
      else if (restoreFocusTo.current === 'edit') editButtonRef.current?.focus();
      restoreFocusTo.current = null;
    }
  }, [showingForm]);

  function clearError() {
    setError('');
    setErrorField(null);
  }

  function resetForm(restore: 'create' | 'edit' | null = null) {
    restoreFocusTo.current = restore;
    setFormMode(null);
    setNameDraft('');
    setTargetDraft('');
    clearError();
  }

  function openCreate() {
    setNameDraft('');
    setTargetDraft('');
    clearError();
    setWarning(null);
    setFormMode('create');
  }

  function openEditor() {
    if (!goal) return;
    setNameDraft(goal.name);
    setTargetDraft(String(goal.target));
    clearError();
    setWarning(null);
    setFormMode('edit');
  }

  function submitForm() {
    const name = nameDraft.trim().slice(0, MAX_GOAL_NAME_LENGTH);
    const digits = targetDraft.replace(/\D/g, '');
    const target = digits === '' ? NaN : Number.parseInt(digits, 10);
    if (name === '') {
      setError('Nama target wajib diisi.');
      setErrorField('name');
      nameInputRef.current?.focus();
      return;
    }
    if (!Number.isSafeInteger(target) || target <= 0) {
      setError('Target tabungan harus lebih dari Rp0.');
      setErrorField('target');
      targetInputRef.current?.focus();
      return;
    }
    if (target > MAX_GOAL_TARGET) {
      setError(`Target maksimal Rp${MAX_GOAL_TARGET.toLocaleString('id-ID')}.`);
      setErrorField('target');
      targetInputRef.current?.focus();
      return;
    }
    if (formMode === 'create') {
      onCreateGoal({ name, target });
    } else if (formMode === 'edit' && goal) {
      onUpdateGoal({ name, target });
    }
    resetForm('edit');
  }

  function handleLockToggle() {
    // Unlocking needs the warning sheet; relocking is a harmless reversal.
    if (goal?.locked) {
      setWarning('unlock');
    } else {
      onUpdateGoal({ locked: true });
      void triggerHaptic('success');
    }
  }

  async function handleUnlockPin(pin: string): Promise<boolean> {
    if (!verifyPin) return false;
    const ok = await verifyPin(pin);
    if (!ok) return false;
    onUpdateGoal({ locked: false });
    setWarning(null);
    void triggerHaptic('success');
    return true;
  }

  function confirmWarning() {
    if (warning === 'unlock') {
      if (pinEnabled && verifyPin) {
        setWarning('pin');
        return;
      }
      onUpdateGoal({ locked: false });
      void triggerHaptic('success');
    } else if (warning === 'delete') {
      onDeleteGoal();
      resetForm();
    } else if (warning === 'withdraw') {
      // Move focus to a stable trigger before the warning sheet unmounts, so
      // the modal can restore focus after closing.
      withdrawButtonRef.current?.focus();
      onLiquidate();
    }
    setWarning(null);
  }

  const warningTitle =
    warning === 'unlock'
      ? 'Buka kunci kantong?'
      : warning === 'pin'
        ? 'Konfirmasi PIN'
        : warning === 'delete'
          ? 'Hapus kantong tujuan?'
          : 'Cairkan dana kantong?';
  const warningDesc =
    warning === 'unlock'
      ? 'Kantong ini melindungi tabunganmu dari belanja impulsif. Buka kunci hanya jika kamu benar-benar ingin mengubahnya.'
      : warning === 'pin'
        ? `Masukkan PIN 6 digit untuk membuka kunci kantong. ${PIN_DISCLAIMER}.`
        : warning === 'delete'
          ? 'Kantong tujuan akan dihapus. Tabungan dan riwayatmu tetap aman.'
          : 'Pencairan memindahkan dana dari portofolio kembali ke dompet. Ini hanya simulasi — tidak ada uang sungguhan yang berpindah.';

  const inputClass =
    'input-focus min-h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-base text-ink placeholder:text-ink-muted';

  return (
    <section
      id="kantong"
      aria-labelledby="goal-title"
      className="scroll-mt-20 rounded-2xl border border-hairline bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="goal-title" className="text-sm font-semibold text-ink-soft">
          Kantong Terkunci
        </h2>
        {goal && !showingForm && (
          <span
            className={cn(
              'flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold',
              goal.locked ? 'bg-brand-soft text-brand' : 'bg-subtle text-ink-soft',
            )}
          >
            {goal.locked ? (
              <Lock className="size-3" strokeWidth={1.75} aria-hidden />
            ) : (
              <LockOpen className="size-3" strokeWidth={1.75} aria-hidden />
            )}
            {goal.locked ? 'Terkunci' : 'Terbuka'}
          </span>
        )}
      </div>

      {showingForm ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submitForm();
          }}
          className="mt-3 flex flex-col gap-3"
        >
          <p className="text-sm font-semibold text-ink">
            {formMode === 'create' ? 'Buat Target Tabungan' : 'Edit Target Tabungan'}
          </p>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-name" className="text-xs font-medium text-ink-soft">
              Nama Target
            </label>
            <input
              ref={nameInputRef}
              id="goal-name"
              type="text"
              enterKeyHint="next"
              maxLength={MAX_GOAL_NAME_LENGTH}
              placeholder="Contoh: Dana Darurat"
              value={nameDraft}
              onChange={(event) => {
                setNameDraft(event.target.value);
                clearError();
              }}
              aria-invalid={errorField === 'name' ? true : undefined}
              aria-describedby={errorField === 'name' ? 'goal-form-error' : undefined}
              className={inputClass}
            />
            {error && errorField === 'name' && (
              <p id="goal-form-error" role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="goal-target" className="text-xs font-medium text-ink-soft">
              Target (Rp)
            </label>
            <div className="relative">
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-muted"
              >
                Rp
              </span>
              <input
                ref={targetInputRef}
                id="goal-target"
                type="text"
                inputMode="numeric"
                enterKeyHint="done"
                placeholder="Contoh: 350000"
                value={formatDots(targetDraft)}
                onChange={(event) => {
                  setTargetDraft(event.target.value.replace(/\D/g, '').slice(0, 12));
                  clearError();
                }}
                aria-invalid={errorField === 'target' ? true : undefined}
                aria-describedby={errorField === 'target' ? 'goal-form-error' : undefined}
                className={`${inputClass} pl-9 tabular-nums`}
              />
            </div>
            {error && errorField === 'target' && (
              <p id="goal-form-error" role="alert" className="text-xs font-medium text-danger">
                {error}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => resetForm(formMode === 'create' ? 'create' : 'edit')}
              className="min-h-11 flex-1 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-ink-soft transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-11 flex-1 rounded-xl bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Simpan
            </button>
          </div>
        </form>
      ) : goal && progress ? (
        <>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <PiggyBank className="size-[18px]" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-ink">{goal.name}</p>
              <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                <span className="font-semibold text-ink">{rupiah(progress.saved)}</span> /{' '}
                {rupiah(goal.target)}
              </p>
            </div>
            <button
              ref={editButtonRef}
              type="button"
              onClick={openEditor}
              aria-label={`Edit target ${goal.name}`}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden /> Edit
            </button>
          </div>

          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress.percent)}
            aria-label="Progres kantong"
          >
            <div
              className={cn(
                'h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500',
                progress.reached ? 'bg-gold' : 'bg-brand',
              )}
              style={{ width: `${Math.max(progress.percent, 2)}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
            <span className="min-w-0 truncate text-ink-muted tabular-nums">
              {progress.percent.toLocaleString('id-ID', { maximumFractionDigits: 1 })}% ·{' '}
              {progress.reached ? 'Target tercapai' : `Kurang ${rupiah(progress.remaining)}`}
            </span>
            <button
              type="button"
              onClick={handleLockToggle}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center px-1 text-xs font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {goal.locked ? 'Buka Kunci' : 'Kunci'}
            </button>
          </div>

          <div className="mt-1 flex items-center gap-2">
            <button
              ref={withdrawButtonRef}
              type="button"
              onClick={() => setWarning('withdraw')}
              className="min-h-11 flex-1 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Cairkan Dana
            </button>
            <button
              type="button"
              onClick={() => setWarning('delete')}
              aria-label={`Hapus kantong ${goal.name}`}
              className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-surface text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        </>
      ) : (
        <div className="mt-3 border-t border-hairline px-1 pt-4 text-center">
          <p className="text-sm font-semibold text-ink">Belum ada target tabungan.</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            Buat target pertamamu untuk mulai mengumpulkan tabungan.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <button
              ref={createButtonRef}
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Plus className="size-3.5" strokeWidth={1.75} aria-hidden /> Buat Target Tabungan
            </button>
            <button
              ref={withdrawButtonRef}
              type="button"
              onClick={() => setWarning('withdraw')}
              className="min-h-11 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Cairkan Dana
            </button>
          </div>
        </div>
      )}

      {/* Keep the live region mounted so inserting the confirmation is announced. */}
      <div
        role="group"
        aria-live="polite"
        aria-labelledby={warning ? 'goal-warning-title' : undefined}
        aria-describedby={warning ? 'goal-warning-desc' : undefined}
      >
        {warning && (
          <div
            className="animate-overlay-in sheet-viewport z-50 flex items-end justify-center bg-black/45"
            onClick={(event) => {
              if (event.target === event.currentTarget) setWarning(null);
            }}
          >
            <div
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="goal-warning-title"
              aria-describedby="goal-warning-desc"
              tabIndex={-1}
              className="animate-sheet-up safe-bottom-sheet sheet-safe w-full max-w-[430px] rounded-t-3xl bg-surface px-5 pt-3"
            >
              <div aria-hidden className="mx-auto h-1 w-9 rounded-full bg-hairline-strong" />
              <div className="mt-3 flex items-start justify-between gap-3">
                <p id="goal-warning-title" className="min-w-0 flex-1 pt-2 text-base font-semibold text-ink">
                  {warningTitle}
                </p>
                <button
                  type="button"
                  onClick={() => setWarning(null)}
                  aria-label="Tutup"
                  className="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <X className="size-4" strokeWidth={1.75} aria-hidden />
                </button>
              </div>
              <p id="goal-warning-desc" className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
                {warningDesc}
              </p>
              {warning === 'pin' ? (
                <>
                  <PinPad onSubmit={handleUnlockPin} wrongMessage="PIN salah. Coba lagi." />
                  <button
                    type="button"
                    onClick={() => setWarning(null)}
                    className="mt-3 h-12 w-full rounded-xl border border-hairline bg-surface px-3 text-sm font-semibold text-ink-soft transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    Batal
                  </button>
                </>
              ) : (
                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setWarning(null)}
                    className="h-12 flex-1 rounded-xl border border-hairline bg-surface px-3 text-sm font-semibold text-ink-soft transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={confirmWarning}
                    className="h-12 flex-1 rounded-xl bg-brand px-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {warning === 'unlock' ? 'Ya, buka kunci' : warning === 'delete' ? 'Ya, hapus' : 'Ya, lanjutkan'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
