/**
 * Normalizes pasted or typed rupiah drafts for text inputs.
 *
 * - Empty / negative drafts become `""`.
 * - Scientific notation (e.g. `1e5`) is evaluated and floored.
 * - A single decimal separator followed by 1–2 digits (e.g. `12.9`) is treated
 *   as a decimal and floored to whole rupiah.
 * - Otherwise separators are treated as thousands grouping (`25.000`,
 *   `25,000`) and stripped, keeping only digits.
 * - Leading zeros are removed and the result is capped at `maxDigits`.
 */
export function sanitizeAmountDraft(raw: string, maxDigits = 15): string {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed.startsWith('-')) return '';
  if (/^\d+(?:[.,]\d+)?e[+-]?\d+$/i.test(trimmed)) {
    const value = Number(trimmed.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) return '';
    if (value >= 10 ** maxDigits) return '9'.repeat(maxDigits);
    return Math.floor(value).toString().slice(0, maxDigits);
  }
  const cleaned = trimmed.replace(/[^\d.,]/g, '');
  if (cleaned === '') return '';
  const only = cleaned.match(/^(\d+)[.,](\d{1,2})$/);
  const digits = only ? only[1] : cleaned.replace(/[.,]/g, '');
  if (digits === '') return '';
  return digits.replace(/^0+(?=\d)/, '').slice(0, maxDigits);
}
