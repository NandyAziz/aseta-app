import { describe, expect, it, vi } from 'vitest';
import {
  INITIAL_STATE,
  MAX_IMPORT_BYTES,
  hasDangerousKeys,
  isValidSavingsState,
  normalizeState,
  sanitizeHistory,
  sanitizePinConfig,
  sanitizePayoutDestinations,
  validateImportedState,
} from '@/lib/state';
import { buildHistoryCsv, escapeCsvField, parseImportedState } from '@/utils/backup';
import {
  computeLiquidationSplit,
  maskAccountNumber,
  referenceIdForTransaction,
  sanitizeAccountNumber,
  sanitizeBankName,
  splitGoldFund,
} from '@/utils/aseta';
import {
  PIN_ALGO_FNV,
  PIN_ALGO_SHA256,
  fallbackPinHash,
  hasSubtleCrypto,
  hashPin,
  isValidPin,
  sanitizePin,
  verifyPin,
} from '@/utils/pin';
import { copyText, safeStorageSet } from '@/utils/clipboard';
import type { SavingsState, Transaction } from '@/types';

const BASE_TX: Transaction = {
  id: 'tx-1',
  merchantName: 'Kopi Kenangan',
  originalAmount: 18200,
  roundedAmount: 20000,
  savingsAmount: 1800,
  timestamp: '2026-12-28T03:00:00.000Z',
  date: '28/12/2026',
};

function baseState(overrides: Partial<SavingsState> = {}): SavingsState {
  return { ...INITIAL_STATE, ...overrides };
}

describe('state sanitization and migration', () => {
  it('migrates legacy single-balance payloads to 60/40 pockets without losing Rp1', () => {
    const migrated = normalizeState({ balance: 1001 } as unknown as SavingsState);
    const split = splitGoldFund(1001);
    expect(migrated.goldBalance).toBe(split.gold);
    expect(migrated.mutualFundBalance).toBe(split.mutualFund);
    expect(migrated.balance).toBe(1001);
    expect(migrated.totalXp).toBe(1001);
    expect(migrated.payoutDestinations).toEqual([]);
    expect(migrated.pinConfig).toEqual({ enabled: false });
  });

  it('fills new optional fields for old persisted states', () => {
    const old = {
      ...INITIAL_STATE,
    } as Record<string, unknown>;
    delete old.payoutDestinations;
    delete old.pinConfig;
    const normalized = normalizeState(old as unknown as SavingsState);
    expect(normalized.payoutDestinations).toEqual([]);
    expect(normalized.pinConfig).toEqual({ enabled: false });
  });

  it('sanitizes payout destinations with strict validation and dedupe', () => {
    const list = sanitizePayoutDestinations([
      { id: 'a', bankOrWallet: '  BCA  ', accountNumber: '1234567890' },
      { id: 'b', bankOrWallet: 'bca', accountNumber: '1234567890' },
      {id: 'c', bankOrWallet: 'Dana', accountNumber: '12'},
      { id: 'd', bankOrWallet: '', accountNumber: '12345' },
      null,
      { id: 'e', bankOrWallet: 'OVO', accountNumber: '0812-3456-7890' },
    ]);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ bankOrWallet: 'BCA', accountNumber: '1234567890' });
    expect(list[1]).toMatchObject({ bankOrWallet: 'OVO', accountNumber: '081234567890' });
    expect(sanitizePayoutDestinations('nope')).toEqual([]);
  });

  it('disables malformed PIN configs and keeps valid ones', () => {
    expect(sanitizePinConfig(null)).toEqual({ enabled: false });
    expect(sanitizePinConfig({ enabled: true, hash: 'short' })).toEqual({ enabled: false });
    expect(sanitizePinConfig({ enabled: false, hash: 'a'.repeat(64) })).toEqual({
      enabled: false,
    });
    const valid = sanitizePinConfig({ enabled: true, hash: 'ab'.repeat(32), algo: 'sha256' });
    expect(valid).toEqual({ enabled: true, hash: 'ab'.repeat(32), algo: 'sha256' });
  });

  it('sanitizes corrupt history entries and preserves optional receipt fields', () => {
    const history = sanitizeHistory([
      null,
      { id: 'x', savingsAmount: -50, originalAmount: 'bad' },
      {
        ...BASE_TX,
        id: 'liq',
        direction: 'liquidation',
        asset: 'both',
        goldAmount: 600,
        fundAmount: 400,
        destinationLabel: 'BCA •••• 7890',
      },
      {
        ...BASE_TX,
        id: 'old',
      },
    ]);
    expect(history).toHaveLength(3);
    expect(history[0]).toMatchObject({
      id: 'x',
      savingsAmount: 0,
      originalAmount: 0,
      roundedAmount: 0,
      merchantName: 'Transaksi',
    });
    expect(history[1]).toMatchObject({
      direction: 'liquidation',
      asset: 'both',
      goldAmount: 600,
      fundAmount: 400,
      destinationLabel: 'BCA •••• 7890',
    });
    expect(history[2]).toEqual({ ...BASE_TX, id: 'old' });
  });

  it('keeps valid legacy goal but drops corrupt or seeded example goals', () => {
    const legacy = normalizeState(
      baseState({ goal: { name: 'Laptop', target: 5_000_000, locked: true } }),
    );
    expect(legacy.goal).toEqual({ name: 'Laptop', target: 5_000_000, locked: true });
    const example = normalizeState(
      baseState({ goal: { name: 'Perbaikan LCD HP', target: 350_000, locked: true } }),
    );
    expect(example.goal).toBeNull();
    expect(
      normalizeState(baseState({ goal: { name: '  ', target: 100, locked: false } })).goal,
    ).toBeNull();
  });

  it('accepts both legacy balance-only and modern state shapes', () => {
    expect(isValidSavingsState({ balance: 10 })).toBe(true);
    expect(isValidSavingsState({ goldBalance: 5, mutualFundBalance: 5 })).toBe(true);
    expect(isValidSavingsState({ balance: Number.NaN })).toBe(false);
    expect(isValidSavingsState([])).toBe(false);
    expect(isValidSavingsState(null)).toBe(false);
  });
});

describe('atomic JSON import validation', () => {
  it('accepts a valid exported state and normalizes optional fields', () => {
    const state = baseState({
      balance: 1000,
      goldBalance: 600,
      mutualFundBalance: 400,
      totalXp: 1000,
      payoutDestinations: [
        { id: 'dest-1', bankOrWallet: 'BCA', accountNumber: '1234567890' },
      ],
      pinConfig: { enabled: false },
    });
    const result = validateImportedState(JSON.parse(JSON.stringify(state)));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.balance).toBe(1000);
      expect(result.state.goldBalance + result.state.mutualFundBalance).toBe(1000);
      expect(result.state.payoutDestinations).toHaveLength(1);
    }
  });

  it('rejects non-plain objects and dangerous prototype keys', () => {
    expect(validateImportedState(null).ok).toBe(false);
    expect(validateImportedState([]).ok).toBe(false);
    expect(validateImportedState('{}').ok).toBe(false);
    const polluted = JSON.parse(
      '{"balance":0,"goldBalance":0,"mutualFundBalance":0,"__proto__":{"polluted":true}}',
    );
    expect(validateImportedState(polluted).ok).toBe(false);
    expect(
      hasDangerousKeys({ nested: { constructor: { prototype: { x: 1 } } } }),
    ).toBe(true);
  });

  it('rejects negative, non-finite, and inconsistent pocket balances', () => {
    expect(
      validateImportedState(baseState({ goldBalance: 600, mutualFundBalance: 400, balance: 1001 }))
        .ok,
    ).toBe(false);
    expect(
      validateImportedState(baseState({ goldBalance: 600, mutualFundBalance: 400, balance: 1000 }))
        .ok,
    ).toBe(true);
    expect(
      validateImportedState(baseState({ dailyCap: Number.POSITIVE_INFINITY })).ok,
    ).toBe(false);
    expect(
      validateImportedState(baseState({ todaySavings: -1 })).ok,
    ).toBe(false);
  });

  it('parseImportedState rejects invalid JSON, oversized files and non-objects', () => {
    expect(parseImportedState('{oops')).toEqual({ ok: false, error: 'File JSON tidak valid.' });
    expect(parseImportedState('[]').ok).toBe(false);
    expect(
      parseImportedState(JSON.stringify(baseState()), MAX_IMPORT_BYTES + 1),
    ).toEqual({ ok: false, error: 'Ukuran file melebihi 2 MB.' });
    const valid = parseImportedState(JSON.stringify(baseState()));
    expect(valid.ok).toBe(true);
  });
});

describe('history CSV export', () => {
  it('starts with a UTF-8 BOM, uses CRLF rows and escapes quotes and formulas', () => {
    expect(escapeCsvField('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvField('+cmd')).toBe('"\'+cmd"');
    expect(escapeCsvField('-1')).toBe('"\'-1"');
    expect(escapeCsvField('@x')).toBe('"\'@x"');
    expect(escapeCsvField('\tx')).toBe('"\'\tx"');
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""');

    const csv = buildHistoryCsv([
      BASE_TX,
      {
        ...BASE_TX,
        id: 'liq',
        merchantName: 'Cairkan Emas Digital',
        direction: 'liquidation',
        asset: 'gold',
        goldAmount: 1800,
        destinationLabel: 'BCA •••• 7890',
        savingsAmount: 1800,
      },
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('\r\n');
    expect(csv.split('\r\n')).toHaveLength(3);
    expect(csv).toContain('"No. Referensi","Tanggal & Waktu (WIB)"');
    expect(csv).toContain('"BCA •••• 7890"');
    expect(csv).toContain('"\'+1.800"');
    expect(csv).toContain('"\'-1.800"');
    expect(csv).toContain('"0"');
  });
});

describe('reference ids, masking and liquidation split', () => {
  it('keeps explicit references, and derives deterministic WIB ids for legacy rows', () => {
    expect(referenceIdForTransaction({ ...BASE_TX, referenceId: 'AST-CUSTOM' })).toBe(
      'AST-CUSTOM',
    );
    const first = referenceIdForTransaction({ ...BASE_TX, id: 'legacy', timestamp: '' });
    const second = referenceIdForTransaction({ ...BASE_TX, id: 'legacy', timestamp: '' });
    expect(first).toBe(second);
    expect(first).toMatch(/^AST-\d{8}-[A-Z0-9]+$/);
    // 2026-12-28T03:00Z is still 28 Dec in WIB (UTC+7).
    const wib = referenceIdForTransaction({ ...BASE_TX, id: 'tz-check' });
    expect(wib.startsWith('AST-20261228-')).toBe(true);
    // 2026-12-27T18:30Z is 28 Dec 01:30 WIB, not UTC 27 Dec.
    const afterMidnight = referenceIdForTransaction({
      ...BASE_TX,
      id: 'tz-check-2',
      timestamp: '2026-12-27T18:30:00.000Z',
    });
    expect(afterMidnight.startsWith('AST-20261228-')).toBe(true);
  });

  it('sanitizes bank names and account numbers and masks safely', () => {
    expect(sanitizeBankName('  Bank   BCA  ')).toBe('Bank BCA');
    expect(sanitizeAccountNumber('0812-3456 7890')).toBe('081234567890');
    expect(maskAccountNumber('')).toBe('');
    expect(maskAccountNumber('12')).toBe('••');
    expect(maskAccountNumber('1234')).toBe('••••');
    expect(maskAccountNumber('1234567890')).toBe('•••• 7890');
  });

  it('clamps both-pocket liquidation split transparently without overdrawing', () => {
    const clamped = computeLiquidationSplit({
      target: 'all',
      amount: 1000,
      goldBalance: 100,
      mutualFundBalance: 900,
    });
    expect(clamped.ok).toBe(true);
    expect(clamped.clamped).toBe(true);
    expect(clamped.goldOut).toBe(100);
    expect(clamped.fundOut).toBe(900);
    expect(clamped.goldOut + clamped.fundOut).toBe(1000);

    const exact = computeLiquidationSplit({
      target: 'all',
      amount: 1000,
      goldBalance: 600,
      mutualFundBalance: 400,
    });
    expect(exact).toMatchObject({ ok: true, clamped: false, goldOut: 600, fundOut: 400 });

    const over = computeLiquidationSplit({
      target: 'all',
      amount: 1001,
      goldBalance: 600,
      mutualFundBalance: 400,
    });
    expect(over.ok).toBe(false);

    const goldOnly = computeLiquidationSplit({
      target: 'gold',
      amount: 700,
      goldBalance: 600,
      mutualFundBalance: 5000,
    });
    expect(goldOnly.ok).toBe(false);

    const zero = computeLiquidationSplit({
      target: 'all',
      amount: 0,
      goldBalance: 600,
      mutualFundBalance: 400,
    });
    expect(zero).toEqual({ goldOut: 0, fundOut: 0, total: 0, clamped: false, ok: false });

    const fundShort = computeLiquidationSplit({
      target: 'all',
      amount: 1000,
      goldBalance: 5000,
      mutualFundBalance: 300,
    });
    expect(fundShort).toMatchObject({
      ok: true,
      clamped: true,
      goldOut: 700,
      fundOut: 300,
      total: 1000,
    });
  });
});

describe('PIN hashing and clipboard helpers', () => {
  it('sanitizes PIN input to six digits and validates shape', () => {
    expect(sanitizePin('12a34-5678')).toBe('123456');
    expect(isValidPin('123456')).toBe(true);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('abcdef')).toBe(false);
  });

  it('uses deterministic fallback hash and verifies against stored config', async () => {
    const hash = fallbackPinHash('aseta-pin-v1:123456');
    expect(fallbackPinHash('aseta-pin-v1:123456')).toBe(hash);
    expect(hash).not.toBe(fallbackPinHash('aseta-pin-v1:123457'));
    const hashed = await hashPin('123456', PIN_ALGO_FNV);
    expect(hashed).toEqual({ hash, algo: PIN_ALGO_FNV });
    expect(
      await verifyPin('123456', { enabled: true, hash, algo: PIN_ALGO_FNV }),
    ).toBe(true);
    expect(
      await verifyPin('654321', { enabled: true, hash, algo: PIN_ALGO_FNV }),
    ).toBe(false);
    // Disabled PIN never blocks the flow.
    expect(await verifyPin('000000', { enabled: false })).toBe(true);
    expect(await verifyPin('000000', undefined)).toBe(true);
    expect(await verifyPin('123456', { enabled: true, hash: '' })).toBe(false);
  });

  it('hashes with Web Crypto SHA-256 when available and detects algorithm mismatch safely', async () => {
    if (!hasSubtleCrypto()) return;
    const hashed = await hashPin('123456');
    expect(hashed.algo).toBe(PIN_ALGO_SHA256);
    expect(hashed.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(await verifyPin('123456', { enabled: true, hash: hashed.hash, algo: hashed.algo })).toBe(
      true,
    );
    // A SHA-256 hash cannot accidentally validate under the fallback algorithm.
    expect(
      await verifyPin('123456', { enabled: true, hash: hashed.hash, algo: PIN_ALGO_FNV }),
    ).toBe(false);
  });

  it('copyText reports failure unless a copy path really succeeds', async () => {
    const originalClipboard = navigator.clipboard;
    const originalExec = document.execCommand;
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      });
      document.execCommand = vi.fn().mockReturnValue(false);
      expect(await copyText('hello')).toBe(false);

      document.execCommand = vi.fn().mockReturnValue(true);
      expect(await copyText('hello')).toBe(true);
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: originalClipboard,
      });
      document.execCommand = originalExec;
    }
  });

  it('safeStorageSet never throws when localStorage is blocked', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(safeStorageSet('k', 'v')).toBe(false);
    spy.mockRestore();
    expect(safeStorageSet('k', 'v')).toBe(true);
    localStorage.removeItem('k');
  });
});

describe('reference ids, masking and split fallbacks', () => {
  it('derives dd/mm/yyyy legacy reference ids and pads unknown dates', () => {
    const legacy = referenceIdForTransaction({
      id: 'legacy-dmy',
      timestamp: '',
      date: '5/3/2026',
    });
    expect(legacy.startsWith('AST-20260305-')).toBe(true);
    const unknown = referenceIdForTransaction({ id: 'legacy-empty', timestamp: '', date: '' });
    expect(unknown.startsWith('AST-00000000-')).toBe(true);
    const digits = referenceIdForTransaction({
      id: 'legacy-digits',
      timestamp: '',
      date: '2026-12',
    });
    expect(digits.startsWith('AST-20261200-')).toBe(true);
    const missing = referenceIdForTransaction({ id: 'legacy-missing' });
    expect(missing.startsWith('AST-00000000-')).toBe(true);
  });

  it('sanitizes bank/account inputs and masks short numbers completely', () => {
    expect(sanitizeBankName('  Bank   Jago  ')).toBe('Bank Jago');
    expect(sanitizeBankName(123)).toBe('');
    expect(sanitizeAccountNumber(null)).toBe('');
    expect(sanitizeAccountNumber('12-34 56789012345678901234')).toBe('12345678901234567890');
    expect(maskAccountNumber('')).toBe('');
    expect(maskAccountNumber('1234')).toBe('••••');
    expect(maskAccountNumber('12345')).toBe('•••• 2345');
  });

  it('handles non-finite split inputs and reksadana/cash-out branches', () => {
    expect(
      computeLiquidationSplit({
        target: 'all',
        amount: Number.NaN,
        goldBalance: Number.POSITIVE_INFINITY,
        mutualFundBalance: -50,
      }),
    ).toEqual({ goldOut: 0, fundOut: 0, total: 0, clamped: false, ok: false });

    expect(
      computeLiquidationSplit({
        target: 'reksadana',
        amount: 400,
        goldBalance: 100,
        mutualFundBalance: 400,
      }),
    ).toMatchObject({ ok: true, goldOut: 0, fundOut: 400, clamped: false });

    expect(
      computeLiquidationSplit({
        target: 'gold',
        amount: 500,
        goldBalance: 400,
        mutualFundBalance: 1000,
      }).ok,
    ).toBe(false);

    expect(
      computeLiquidationSplit({
        target: 'reksadana',
        amount: 0,
        goldBalance: 100,
        mutualFundBalance: 400,
      }).ok,
    ).toBe(false);

    expect(
      computeLiquidationSplit({
        target: 'all',
        amount: 100,
        goldBalance: 100,
        mutualFundBalance: Number.NaN,
      }),
    ).toMatchObject({ ok: true, goldOut: 100, fundOut: 0, clamped: true });
  });
});
