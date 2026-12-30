import { formatRupiah, maskAccountNumber, referenceIdForTransaction } from '@/utils/aseta';
import { transactionDateTime, transactionTypeLabel } from '@/lib/aseta';
import type { SavingsState, Transaction } from '@/types';
import { MAX_IMPORT_BYTES, isPlainObject, validateImportedState, type ImportValidation } from '@/lib/state';
import { isNativePlatform } from '@/lib/native';

export { MAX_IMPORT_BYTES };

/** Serializes the full state as pretty JSON (backup file body). */
export function exportStateJson(state: SavingsState): string {
  return JSON.stringify(state, null, 2);
}

/** Triggers a local browser download; returns false if the browser blocks it. */
export function downloadTextFile(filename: string, content: string, mime: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  // Android WebView blocks blob-anchor downloads without a native download
  // listener; fail honestly so Settings can offer the clipboard fallback.
  if (isNativePlatform()) return false;
  let url = '';
  try {
    if (typeof URL.createObjectURL !== 'function') return false;
    const blob = new Blob([content], { type: mime });
    url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } catch {
    return false;
  } finally {
    if (url) {
      // Delay revocation so browsers that resolve downloads asynchronously keep
      // the blob URL alive long enough to finish saving the file.
      setTimeout(() => {
        try {
          if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
        } catch {
          // Ignore revoke failures.
        }
      }, 1000);
    }
  }
}

/** Parses and validates an imported JSON backup string atomically. */
export function parseImportedState(
  text: string,
  byteLength?: number,
): ImportValidation {
  const size = byteLength ?? (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(text).length : text.length);
  if (size > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Ukuran file melebihi 2 MB.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File JSON tidak valid.' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Struktur file cadangan tidak dikenali.' };
  }
  return validateImportedState(parsed);
}

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** Escapes a CSV field: formula-injection guard then quote doubling. */
export function escapeCsvField(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (text.includes('"')) {
    text = text.replace(/"/g, '""');
  }
  return `"${text}"`;
}

function signedAmount(tx: Transaction): string {
  const sign = tx.direction === 'liquidation' ? '-' : '+';
  return `${sign}${formatRupiah(tx.savingsAmount)}`;
}

function destinationText(tx: Transaction): string {
  if (tx.direction !== 'liquidation') return '';
  if (tx.destinationLabel) return tx.destinationLabel;
  if (tx.bankOrWallet) {
    const masked = tx.maskedAccount || maskAccountNumber(undefined);
    return masked ? `${tx.bankOrWallet} ${masked}` : tx.bankOrWallet;
  }
  return 'Dompet utama';
}

/** Builds a UTF-8 BOM CSV export of the mutation history. */
export function buildHistoryCsv(history: Transaction[]): string {
  const header = [
    'No. Referensi',
    'Tanggal & Waktu (WIB)',
    'Jenis Transaksi',
    'Sumber / Merchant',
    'Tujuan Pencairan',
    'Nominal (Rp)',
    'Emas Digital (Rp)',
    'Reksadana (Rp)',
    'XP Didapat',
    'Biaya Admin (Rp)',
  ];
  const rows = history.map(tx => {
    const isLiquidation = tx.direction === 'liquidation';
    const xp = isLiquidation ? 0 : tx.savingsAmount;
    return [
      referenceIdForTransaction(tx),
      transactionDateTime(tx),
      transactionTypeLabel(tx),
      tx.merchantName,
      destinationText(tx),
      signedAmount(tx),
      tx.goldAmount ?? 0,
      tx.fundAmount ?? 0,
      xp,
      0,
    ]
      .map(escapeCsvField)
      .join(',');
  });
  return `\uFEFF${[header.map(escapeCsvField).join(','), ...rows].join('\r\n')}`;
}
