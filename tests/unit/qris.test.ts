import { describe, expect, it } from 'vitest';
import { parseQrPayload } from '@/utils/qris';

function field(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, '0')}${value}`;
}

function payload(amount?: string): string {
  const head = '000201';
  const body =
    field('53', '360') +
    (amount !== undefined ? field('54', amount) : '') +
    field('58', 'ID') +
    field('59', 'Warung Test') +
    field('63', 'ABCD');
  return head + body;
}

describe('parseQrPayload', () => {
  it('parses a valid QRIS payload', () => {
    const result = parseQrPayload(payload('18200'));
    expect(result).toEqual({ amount: 18200, merchantName: 'Warung Test', currency: '360' });
  });

  it('accepts comma decimals and rounds to whole rupiah', () => {
    expect(parseQrPayload(payload('18200,50')).amount).toBe(18201);
  });

  it('returns nulls for non-EMV payloads', () => {
    expect(parseQrPayload('hello')).toEqual({ amount: null, merchantName: null, currency: null });
    expect(parseQrPayload('')).toEqual({ amount: null, merchantName: null, currency: null });
  });

  it('rejects missing, negative, non-numeric and oversized amounts', () => {
    expect(parseQrPayload(payload()).amount).toBeNull();
    expect(parseQrPayload(payload('-5')).amount).toBeNull();
    expect(parseQrPayload(payload('abc')).amount).toBeNull();
    expect(parseQrPayload(payload('2000000000')).amount).toBeNull();
  });

  // BUG C5: sub-rupiah amount is accepted and rounded down to 0.
  it('BUG (P3, C5): sub-rupiah amount 0.40 should be rejected, not returned as Rp0', () => {
    expect(parseQrPayload(payload('0.40')).amount).toBeNull();
  });
});
