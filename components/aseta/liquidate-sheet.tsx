'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, X } from 'lucide-react';
import {
  computeLiquidationSplit,
  formatRupiah,
  maskAccountNumber,
  sanitizeAccountNumber,
  sanitizeBankName,
} from '@/utils/aseta';
import { copyText } from '@/utils/clipboard';
import { triggerHaptic } from '@/lib/native';
import type { PayoutDestination, SavingsState, Transaction } from '@/types';
import { BottomSheet } from './bottom-sheet';
import { PinPad } from './pin-pad';
import { receiptSummary } from './receipt-sheet';

type Target = 'gold' | 'reksadana' | 'all';
type Step = 'detail' | 'review' | 'pin' | 'success';

export type ExecuteLiquidationInput = {
  target: Target;
  amount: number;
  bankOrWallet: string;
  accountNumber: string;
  saveDestination: boolean;
};

export type ExecuteLiquidationResult =
  | { ok: true; tx: Transaction }
  | { ok: false; error: string };

type Props = {
  state: SavingsState;
  destinations: PayoutDestination[];
  pinEnabled: boolean;
  onClose: () => void;
  onExecute: (input: ExecuteLiquidationInput) => ExecuteLiquidationResult;
  verifyPin: (pin: string) => Promise<boolean>;
  onShowReceipt: (tx: Transaction) => void;
  backHandlerRef?: { current: (() => boolean) | null };
};

const TARGETS: { id: Target; label: string }[] = [
  { id: 'gold', label: 'Emas Digital' },
  { id: 'reksadana', label: 'Reksadana' },
  { id: 'all', label: 'Keduanya' },
];

export function LiquidateSheet({
  state,
  destinations,
  pinEnabled,
  onClose,
  onExecute,
  verifyPin,
  onShowReceipt,
  backHandlerRef,
}: Props) {
  const [step, setStep] = useState<Step>('detail');
  const [target, setTarget] = useState<Target>(() => {
    if (state.goldBalance > 0) return 'gold';
    if (state.mutualFundBalance > 0) return 'reksadana';
    return 'all';
  });
  const [amountDraft, setAmountDraft] = useState('');
  const [error, setError] = useState('');
  const [destMode, setDestMode] = useState<string>(destinations[0]?.id ?? 'manual');
  const [manualBank, setManualBank] = useState('');
  const [manualAccount, setManualAccount] = useState('');
  const [saveDestination, setSaveDestination] = useState(false);
  const [review, setReview] = useState<{
    target: Target;
    amount: number;
    bankOrWallet: string;
    accountNumber: string;
    saveDestination: boolean;
  } | null>(null);
  const [resultTx, setResultTx] = useState<Transaction | null>(null);
  const [copyFeedback, setCopyFeedback] = useState('');
  const executingRef = useRef(false);

  const goldAvailable = state.goldBalance;
  const fundAvailable = state.mutualFundBalance;
  const available =
    target === 'gold' ? goldAvailable : target === 'reksadana' ? fundAvailable : state.balance;

  const selectedSaved = destinations.find(dest => dest.id === destMode);

  function validateDetail(): { ok: true; amount: number; bank: string; account: string; save: boolean } | { ok: false; error: string } {
    const trimmed = amountDraft.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { ok: false, error: 'Masukkan nominal pencairan yang valid.' };
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      return { ok: false, error: 'Masukkan nominal pencairan yang valid.' };
    }
    if (available <= 0) {
      return { ok: false, error: 'Belum ada aset untuk dicairkan pada pilihan ini.' };
    }
    if (parsed > available) {
      return { ok: false, error: `Maksimal Rp${formatRupiah(available)} untuk pilihan ini.` };
    }
    const split = computeLiquidationSplit({
      target,
      amount: parsed,
      goldBalance: goldAvailable,
      mutualFundBalance: fundAvailable,
    });
    if (!split.ok) {
      return { ok: false, error: 'Saldo kantong tidak mencukupi untuk nominal ini.' };
    }
    if (selectedSaved) {
      return {
        ok: true,
        amount: parsed,
        bank: selectedSaved.bankOrWallet,
        account: selectedSaved.accountNumber,
        save: false,
      };
    }
    const bank = sanitizeBankName(manualBank);
    const account = sanitizeAccountNumber(manualAccount);
    if (!bank) {
      return { ok: false, error: 'Nama bank atau e-wallet tujuan wajib diisi.' };
    }
    if (account.length < 4) {
      return { ok: false, error: 'Nomor rekening/HP tujuan minimal 4 digit.' };
    }
    return { ok: true, amount: parsed, bank, account, save: saveDestination };
  }

  function goToReview() {
    const checked = validateDetail();
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setError('');
    setReview({
      target,
      amount: checked.amount,
      bankOrWallet: checked.bank,
      accountNumber: checked.account,
      saveDestination: checked.save,
    });
    setStep('review');
  }

  function execute(input: ExecuteLiquidationInput): boolean {
    if (executingRef.current) return false;
    executingRef.current = true;
    const outcome = onExecute(input);
    if (!outcome.ok) {
      executingRef.current = false;
      setError(outcome.error);
      return false;
    }
    setResultTx(outcome.tx);
    setError('');
    setStep('success');
    void triggerHaptic('success');
    return true;
  }

  function confirmReview() {
    if (!review) return;
    if (pinEnabled) {
      setError('');
      setStep('pin');
      return;
    }
    execute({
      target: review.target,
      amount: review.amount,
      bankOrWallet: review.bankOrWallet,
      accountNumber: review.accountNumber,
      saveDestination: review.saveDestination,
    });
  }

  async function handlePinSubmit(pin: string): Promise<boolean> {
    const valid = await verifyPin(pin);
    if (!valid) return false;
    if (!review) return true;
    const ok = execute({
      target: review.target,
      amount: review.amount,
      bankOrWallet: review.bankOrWallet,
      accountNumber: review.accountNumber,
      saveDestination: review.saveDestination,
    });
    // A stale-balance failure is not a wrong PIN: close the keypad (accepted)
    // and return to the review step where the execution error is shown.
    if (!ok) setStep('review');
    return true;
  }

  function handleBack() {
    if (step === 'pin') {
      setError('');
      setStep('review');
      return;
    }
    if (step === 'review') {
      setError('');
      setStep('detail');
      return;
    }
    onClose();
  }

  useEffect(() => {
    const ref = backHandlerRef;
    if (!ref) return;
    ref.current = () => {
      if (step === 'pin') {
        setError('');
        setStep('review');
        return true;
      }
      if (step === 'review') {
        setError('');
        setStep('detail');
        return true;
      }
      onClose();
      return true;
    };
    return () => {
      ref.current = null;
    };
  }, [step, onClose, backHandlerRef]);

  async function handleCopySummary() {
    if (!resultTx) return;
    const ok = await copyText(receiptSummary(resultTx));
    setCopyFeedback(ok ? 'copied' : 'failed');
  }

  const liveSplit = review
    ? computeLiquidationSplit({
        target: review.target,
        amount: review.amount,
        goldBalance: state.goldBalance,
        mutualFundBalance: state.mutualFundBalance,
      })
    : null;

  return (
    <BottomSheet
      onClose={handleBack}
      label={step === 'success' ? 'Pencairan berhasil' : 'Pencairan aset portofolio'}
      disableInitialInputFocus={step === 'pin'}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-1">
          {step !== 'detail' && step !== 'success' && (
            <button
              type="button"
              onClick={handleBack}
              aria-label={step === 'pin' ? 'Kembali ke tinjauan' : 'Kembali ke detail'}
              className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <ArrowLeft className="size-5" aria-hidden />
            </button>
          )}
          <div className="min-w-0 pt-1">
            <h2 className="text-base font-semibold text-ink">
              {step === 'detail'
                ? 'Cairkan Aset'
                : step === 'review'
                  ? 'Tinjauan Pencairan'
                  : step === 'pin'
                    ? 'Konfirmasi PIN'
                    : 'Pencairan Berhasil'}
            </h2>
            {step === 'detail' && (
              <p className="mt-0.5 text-xs leading-snug text-ink-soft">
                Dana masuk kembali ke Saldo Dompet utama
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <X className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>

      {step === 'detail' && (
        <>
          <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Pilih sumber pencairan">
            {TARGETS.map(option => {
              const balance =
                option.id === 'gold'
                  ? goldAvailable
                  : option.id === 'reksadana'
                    ? fundAvailable
                    : state.balance;
              const disabled = balance <= 0;
              const checked = !disabled && target === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  disabled={disabled}
                  onClick={() => {
                    setTarget(option.id);
                    setError('');
                  }}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    checked ? 'border-brand bg-brand-soft' : 'border-hairline bg-surface hover:bg-subtle'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex size-4 items-center justify-center rounded-full border ${
                        checked ? 'border-brand' : 'border-hairline-strong'
                      }`}
                      aria-hidden
                    >
                      {checked && <span className="size-2 rounded-full bg-brand" />}
                    </span>
                    <span className={`text-[13px] font-medium ${checked ? 'text-brand' : 'text-ink'}`}>
                      {option.label}
                    </span>
                  </span>
                  <span className="text-xs text-ink-soft tabular-nums">
                    Rp{formatRupiah(balance)}
                  </span>
                </button>
              );
            })}
          </div>

          <label htmlFor="liquidateAmount" className="mt-4 block text-xs font-medium text-ink-soft">
            Nominal pencairan (Rp)
          </label>
          <div className="mt-1.5 flex items-baseline gap-2 rounded-xl bg-canvas px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-brand">
            <span className="text-base font-medium text-ink-muted" aria-hidden>
              Rp
            </span>
            <input
              id="liquidateAmount"
              type="text"
              inputMode="numeric"
              enterKeyHint="next"
              placeholder="0"
              value={amountDraft}
              onChange={event => {
                setAmountDraft(event.target.value);
                setError('');
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'liquidate-error' : undefined}
              className="min-h-11 w-full min-w-0 bg-transparent text-2xl font-semibold tracking-tight text-ink tabular-nums outline-none placeholder:text-base placeholder:font-normal placeholder:text-ink-muted"
            />
          </div>

          <fieldset className="mt-4">
            <legend className="text-xs font-medium text-ink-soft">Tujuan Pencairan</legend>
            <div className="mt-2 flex flex-col gap-2">
              {destinations.map(dest => {
                const checked = destMode === dest.id;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => {
                      setDestMode(dest.id);
                      setError('');
                    }}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                      checked ? 'border-brand bg-brand-soft' : 'border-hairline bg-surface hover:bg-subtle'
                    }`}
                  >
                    <span className="min-w-0 truncate text-[13px] font-medium text-ink">
                      {dest.bankOrWallet}
                    </span>
                    <span className="shrink-0 text-xs text-ink-soft tabular-nums">
                      {maskAccountNumber(dest.accountNumber)}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                role="radio"
                aria-checked={destMode === 'manual'}
                onClick={() => {
                  setDestMode('manual');
                  setError('');
                }}
                className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition-colors ${
                  destMode === 'manual'
                    ? 'border-brand bg-brand-soft'
                    : 'border-hairline bg-surface hover:bg-subtle'
                }`}
              >
                <span className="text-[13px] font-medium text-ink">Input manual</span>
                <span className="text-[11px] text-ink-muted">Bank / e-wallet lain</span>
              </button>
            </div>
          </fieldset>

          {destMode === 'manual' && (
            <div className="mt-3 flex flex-col gap-2.5">
              <div>
                <label htmlFor="payout-bank" className="block text-xs font-medium text-ink-soft">
                  Nama Bank / E-Wallet
                </label>
                <input
                  id="payout-bank"
                  type="text"
                  enterKeyHint="next"
                  maxLength={32}
                  placeholder="Contoh: BCA / Dana"
                  value={manualBank}
                  onChange={event => {
                    setManualBank(event.target.value);
                    setError('');
                  }}
                  className="input-focus mt-1.5 min-h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-base text-ink placeholder:text-ink-muted"
                />
              </div>
              <div>
                <label htmlFor="payout-account" className="block text-xs font-medium text-ink-soft">
                  Nomor Rekening / HP
                </label>
                <input
                  id="payout-account"
                  type="text"
                  inputMode="numeric"
                  enterKeyHint="done"
                  maxLength={20}
                  placeholder="Contoh: 1234567890"
                  value={manualAccount}
                  onChange={event => {
                    setManualAccount(sanitizeAccountNumber(event.target.value));
                    setError('');
                  }}
                  className="input-focus mt-1.5 min-h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-base text-ink tabular-nums placeholder:text-ink-muted"
                />
                {manualAccount.length > 0 && (
                  <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                    Nomor tujuan: {maskAccountNumber(manualAccount)}
                  </p>
                )}
              </div>
              <label className="flex min-h-11 items-center gap-2 text-xs text-ink-soft">
                <input
                  type="checkbox"
                  checked={saveDestination}
                  onChange={event => setSaveDestination(event.target.checked)}
                  className="size-4 accent-brand"
                />
                Simpan tujuan ini untuk pencairan berikutnya
              </label>
            </div>
          )}

          {error && (
            <p id="liquidate-error" role="alert" className="mt-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={goToReview}
            disabled={state.balance <= 0}
            className="mt-4 h-12 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted"
          >
            Lanjut ke Tinjauan
          </button>
        </>
      )}

      {step === 'review' && review && liveSplit && (
        <>
          <div className="mt-4 divide-y divide-hairline border-y border-hairline text-xs">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-soft">Nominal Ditarik</span>
              <span className="font-semibold text-ink tabular-nums">
                Rp{formatRupiah(review.amount)}
              </span>
            </div>
            <div className="py-2.5">
              <p className="text-ink-soft">Rincian Potongan</p>
              <div className="mt-1 flex flex-col gap-1 text-ink tabular-nums">
                <div className="flex justify-between gap-3">
                  <span className="text-ink-soft">Emas Digital</span>
                  <span>−Rp{formatRupiah(liveSplit.goldOut)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-ink-soft">Reksadana</span>
                  <span>−Rp{formatRupiah(liveSplit.fundOut)}</span>
                </div>
              </div>
              {liveSplit.clamped && (
                <p className="mt-1.5 text-[11px] leading-snug text-gold-700">
                  Pembagian disesuaikan dengan saldo tiap kantong agar total tetap sama.
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-soft">Tujuan Transfer</span>
              <span className="text-right font-medium text-ink tabular-nums">
                {review.bankOrWallet} {maskAccountNumber(review.accountNumber)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-soft">Biaya Admin</span>
              <span className="font-medium text-ink tabular-nums">Rp0</span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-soft">Total Diterima</span>
              <span className="font-semibold text-brand tabular-nums">
                Rp{formatRupiah(review.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-ink-soft">Mode</span>
              <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                Mode Simulasi
              </span>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-ink-soft">
            Level dan XP maskot tidak berkurang saat dana dicairkan.
          </p>

          {!liveSplit.ok && (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              Saldo kantong terbaru tidak cukup. Kembali dan sesuaikan nominal.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={confirmReview}
            disabled={!liveSplit.ok}
            className="mt-4 h-12 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted"
          >
            Konfirmasi Pencairan
          </button>
        </>
      )}

      {step === 'pin' && (
        <div>
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">
            Masukkan PIN 6 digit untuk mengonfirmasi pencairan Rp{formatRupiah(review?.amount ?? 0)}.
          </p>
          <PinPad onSubmit={handlePinSubmit} />
        </div>
      )}

      {step === 'success' && resultTx && (
        <div className="mt-2 flex flex-col items-center text-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand">
            <CheckCircle2 className="size-6" strokeWidth={1.75} aria-hidden />
          </span>
          <p className="mt-2 text-sm font-semibold text-ink">Berhasil dicairkan</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular-nums">
            Rp{formatRupiah(resultTx.savingsAmount)}
          </p>
          <p className="mt-1 text-xs text-ink-soft tabular-nums">
            No. Referensi: {resultTx.referenceId ?? '-'}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            Tujuan: {resultTx.destinationLabel ?? 'Dompet utama'}
          </p>

          <div className="mt-4 flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={() => onShowReceipt(resultTx)}
              className="min-h-11 w-full rounded-xl border border-hairline bg-surface px-4 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Lihat Resi
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-11 w-full rounded-xl border border-hairline bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Salin Ringkasan
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Selesai
            </button>
          </div>
          <p
            role="status"
            aria-live="polite"
            className={`mt-2 min-h-4 text-[11px] font-medium ${
              copyFeedback === 'failed' ? 'text-danger' : 'text-brand'
            }`}
          >
            {copyFeedback === 'copied' && 'Ringkasan resi tersalin.'}
            {copyFeedback === 'failed' && 'Gagal menyalin ringkasan.'}
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
