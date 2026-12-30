'use client';

import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { formatRupiah } from '@/utils/aseta';
import { sanitizeAmountDraft } from '@/utils/amount';
import { useModalA11y } from './use-modal-a11y';

type Props = {
  walletBalance: number;
  remainingCap: number;
  onClose: () => void;
  onSubmit: (amount: number) => boolean;
};

/** Turn a pasted or typed amount into a plain digits-only draft (or ""). */
export function sanitizeDepositDraft(raw: string): string {
  return sanitizeAmountDraft(raw, 15);
}

/** Free-nominal manual deposit form with inline validation. */
export function DepositModal({ walletBalance, remainingCap, onClose, onSubmit }: Props) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalA11y(true, onClose, dialogRef);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const amount = Number.parseInt(draft, 10) || 0;
    if (amount <= 0) {
      setError('Masukkan nominal setor yang valid.');
      return;
    }
    if (amount > remainingCap) {
      setError(`Melebihi sisa limit hari ini (Rp${formatRupiah(remainingCap)}).`);
      return;
    }
    if (amount > walletBalance) {
      setError('Saldo dompet tidak cukup untuk setor manual.');
      return;
    }
    const ok = onSubmit(amount);
    if (!ok) {
      setError('Setoran gagal diproses. Coba lagi.');
      return;
    }
    setDraft('');
    setError('');
    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="sheet-viewport z-50 flex items-end justify-center bg-black/45"
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Setor Manual"
        initial={{ y: 32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 32, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        onClick={event => event.stopPropagation()}
        className="safe-bottom-sheet sheet-safe w-full max-w-[430px] rounded-t-3xl border-t border-hairline bg-surface px-5 pt-2.5"
      >
        <div className="mx-auto h-1 w-9 rounded-full bg-hairline-strong" aria-hidden />

        <div className="mt-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">Setor Manual</h2>
            <p className="mt-0.5 text-xs leading-snug text-ink-soft tabular-nums">
              Dompet Rp{formatRupiah(walletBalance)} · Sisa limit Rp{formatRupiah(remainingCap)}
            </p>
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

        <form onSubmit={submit} className="mt-4">
          <label htmlFor="deposit-amount" className="block text-xs font-medium text-ink-soft">
            Nominal setor (Rp)
          </label>
          <div className="mt-1.5 flex items-baseline gap-2 rounded-xl bg-canvas px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-brand">
            <span className="text-base font-medium text-ink-muted" aria-hidden>
              Rp
            </span>
            <input
              id="deposit-amount"
              type="text"
              inputMode="numeric"
              enterKeyHint="done"
              placeholder="Contoh: 5000"
              value={draft}
              onChange={event => {
                setDraft(sanitizeDepositDraft(event.target.value));
                setError('');
              }}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  submit();
                }
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'deposit-error' : undefined}
              className="min-h-11 w-full min-w-0 bg-transparent text-2xl font-semibold tracking-tight text-ink tabular-nums outline-none placeholder:text-base placeholder:font-normal placeholder:text-ink-muted"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
            Sisa limit hari ini Rp{formatRupiah(remainingCap)}
          </p>
          {error && (
            <p id="deposit-error" role="alert" className="mt-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="mt-4 h-12 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Setor Sekarang
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}
