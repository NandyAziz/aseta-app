'use client';

import { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { formatRupiah, referenceIdForTransaction, splitGoldFund } from '@/utils/aseta';
import { transactionDateTime, transactionTypeLabel, MANUAL_DEPOSIT_NAME } from '@/lib/aseta';
import { copyText } from '@/utils/clipboard';
import type { Transaction } from '@/types';
import { BottomSheet } from './bottom-sheet';

export function receiptReference(tx: Transaction): string {
  return referenceIdForTransaction(tx);
}

export function receiptSummary(tx: Transaction): string {
  const reference = receiptReference(tx);
  const signed = tx.direction === 'liquidation' ? '-' : '+';
  const lines = [
    'Resi Mutasi ASETA',
    `No. Referensi: ${reference}`,
    `Tanggal: ${transactionDateTime(tx)}`,
    `Jenis: ${transactionTypeLabel(tx)}`,
    `Sumber: ${tx.merchantName}`,
    `Nominal: ${signed}Rp${formatRupiah(tx.savingsAmount)}`,
    `Biaya Admin: Rp0`,
    'Simulasi lokal ASETA.',
  ];
  if (tx.direction === 'liquidation' && tx.destinationLabel) {
    lines.splice(5, 0, `Tujuan: ${tx.destinationLabel}`);
  }
  return lines.join('\n');
}

export function receiptDestination(tx: Transaction): string {
  if (tx.destinationLabel) return tx.destinationLabel;
  if (tx.bankOrWallet) {
    return tx.maskedAccount ? `${tx.bankOrWallet} ${tx.maskedAccount}` : tx.bankOrWallet;
  }
  return 'Dompet utama';
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <dt className="shrink-0 text-xs text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-right text-xs font-medium text-ink tabular-nums">{children}</dd>
    </div>
  );
}

type Props = {
  tx: Transaction;
  onClose: () => void;
};

/** Flat bottom sheet showing a single mutation receipt. */
export function ReceiptSheet({ tx, onClose }: Props) {
  const [feedback, setFeedback] = useState<'' | 'copied-ref' | 'copied-summary' | 'failed'>('');
  const reference = receiptReference(tx);
  const isLiquidation = tx.direction === 'liquidation';
  const isDeposit = tx.merchantName === MANUAL_DEPOSIT_NAME;
  const goldAmount = tx.goldAmount ?? (isLiquidation ? 0 : splitGoldFund(tx.savingsAmount).gold);
  const fundAmount =
    tx.fundAmount ??
    (isLiquidation ? 0 : tx.savingsAmount - splitGoldFund(tx.savingsAmount).gold);
  const xpEarned = isLiquidation ? 0 : tx.savingsAmount;

  async function handleCopy(kind: 'ref' | 'summary') {
    const ok = await copyText(kind === 'ref' ? reference : receiptSummary(tx));
    if (ok) {
      setFeedback(kind === 'ref' ? 'copied-ref' : 'copied-summary');
    } else {
      setFeedback('failed');
    }
  }

  return (
    <BottomSheet onClose={onClose} labelledBy="receipt-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
            Resi Detail Mutasi
          </p>
          <h2 id="receipt-title" className="mt-0.5 text-base font-semibold text-ink">
            Resi Transaksi
          </h2>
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

      <div className="mt-2 flex flex-col items-center border-b border-hairline pb-4 text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand">
          <CheckCircle2 className="size-6" strokeWidth={1.75} aria-hidden />
        </span>
        <p className="mt-2 text-xs font-medium text-brand">Berhasil</p>
        <p
          className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${
            isLiquidation ? 'text-ink' : 'text-brand'
          }`}
        >
          {isLiquidation ? '−' : '+'}Rp{formatRupiah(tx.savingsAmount)}
        </p>
        <p className="mt-1 text-xs text-ink-soft">{transactionTypeLabel(tx)}</p>
      </div>

      <dl className="divide-y divide-hairline border-b border-hairline text-xs">
        <DetailRow label="No. Referensi">
          <span className="select-text break-all">{reference}</span>
        </DetailRow>
        <DetailRow label="Tanggal & Waktu (WIB)">{transactionDateTime(tx)}</DetailRow>
        <DetailRow label="Jenis Transaksi">{transactionTypeLabel(tx)}</DetailRow>
        <DetailRow label="Sumber / Merchant">{tx.merchantName}</DetailRow>
        {isLiquidation && (
          <DetailRow label="Tujuan Pencairan">{receiptDestination(tx)}</DetailRow>
        )}
        <DetailRow label="Rincian Aset">
          <span className="block">
            {isLiquidation
              ? 'Potongan pencairan'
              : isDeposit
                ? `Setoran langsung +Rp${formatRupiah(tx.savingsAmount)}`
                : `Pembulatan QRIS +Rp${formatRupiah(tx.savingsAmount)}`}
          </span>
          {goldAmount > 0 && (
            <span className="block text-ink-soft">
              {isLiquidation ? 'Emas Digital −' : 'Emas Digital +'}Rp{formatRupiah(goldAmount)}
            </span>
          )}
          {fundAmount > 0 && (
            <span className="block text-ink-soft">
              {isLiquidation ? 'Reksadana −' : 'Reksadana +'}Rp{formatRupiah(fundAmount)}
            </span>
          )}
        </DetailRow>
        <DetailRow label="XP Didapat">{xpEarned > 0 ? `+${xpEarned.toLocaleString('id-ID')} XP` : '0 XP'}</DetailRow>
        <DetailRow label="Biaya Admin">Rp0</DetailRow>
      </dl>

      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        Transaksi ini adalah simulasi lokal ASETA.
      </p>

      <div className="mt-4 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => handleCopy('ref')}
          className="min-h-11 w-full rounded-xl border border-hairline bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Salin No. Referensi
        </button>
        <button
          type="button"
          onClick={() => handleCopy('summary')}
          className="min-h-11 w-full rounded-xl border border-hairline bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Salin Ringkasan Resi
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Tutup
        </button>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={`mt-2 min-h-4 text-center text-[11px] font-medium ${
          feedback === 'failed' ? 'text-danger' : 'text-brand'
        }`}
      >
        {feedback === 'copied-ref' && 'Nomor referensi tersalin.'}
        {feedback === 'copied-summary' && 'Ringkasan resi tersalin.'}
        {feedback === 'failed' && 'Gagal menyalin. Salin manual dari detail di atas.'}
      </p>
    </BottomSheet>
  );
}
