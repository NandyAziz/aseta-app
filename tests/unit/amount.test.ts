import { describe, expect, it } from 'vitest';
import { sanitizeAmountDraft } from '@/utils/amount';
import { sanitizeDepositDraft } from '@/components/aseta/deposit-modal';

describe('sanitizeAmountDraft', () => {
  it.each([
    ['', ''],
    ['   ', ''],
    ['-5000', ''],
    ['Rp 25.000', '25000'],
    ['25,000', '25000'],
    ['1.250.000', '1250000'],
    ['0005000', '5000'],
    ['12.9', '12'],
    ['12,5', '12'],
    ['abc5000xyz', '5000'],
    ['1e5', '100000'],
    ['2,5e3', '2500'],
    ['0', '0'],
  ])('sanitizeAmountDraft(%j) === %j', (raw, expected) => {
    expect(sanitizeAmountDraft(raw)).toBe(expected);
  });

  it('caps very long and huge scientific inputs to maxDigits', () => {
    expect(sanitizeAmountDraft('12345678901234567890', 12)).toBe('123456789012');
    expect(sanitizeAmountDraft('1e30', 7)).toBe('9999999');
    expect(sanitizeAmountDraft('12.9', 1)).toBe('1');
  });

  it('exposes the same sanitizer through the deposit modal wrapper', () => {
    expect(sanitizeDepositDraft('1e5')).toBe('100000');
    expect(sanitizeDepositDraft('12.9')).toBe('12');
  });
});
