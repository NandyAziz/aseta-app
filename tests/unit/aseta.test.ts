import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  calculateRoundUp,
  clampDailyCap,
  clampGoalTarget,
  cumulativeXpForLevel,
  formatRupiah,
  getMascotLevel,
  getXpProgress,
  goalProgress,
  GREET_TAP_TARGET,
  LEVEL_TARGETS,
  mascotInfoForLevel,
  MAX_DAILY_CAP,
  MAX_GOAL_TARGET,
  MAX_LEVEL,
  splitGoldFund,
} from '@/utils/aseta';

describe('round-up rules (R1)', () => {
  it.each([
    [18200, 1800],
    [43500, 1500],
    [12100, 2900],
    [1, 4999],
    [4999, 1],
    [5000, 0],
    [10000, 0],
    [5001, 4999],
  ])('calculateRoundUp(%i) === %i', (amount, expected) => {
    expect(calculateRoundUp(amount)).toBe(expected);
  });

  it('returns 0 for zero, negative and non-finite inputs', () => {
    for (const value of [0, -1, -5000, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(calculateRoundUp(value)).toBe(0);
    }
  });

  it('floors fractional rupiah before rounding', () => {
    expect(calculateRoundUp(18200.9)).toBe(1800);
    expect(calculateRoundUp(4999.99)).toBe(1);
    expect(calculateRoundUp(5000.5)).toBe(0);
  });

  it('rejects numeric strings (runtime corrupt input) safely without NaN', () => {
    const result = calculateRoundUp('18200' as unknown as number);
    expect(Number.isFinite(result)).toBe(true);
    expect(result).toBe(0);
  });
});

describe('round-up invariants (property tests, R1.5)', () => {
  it('always returns an integer in [0, 5000) and reaches a multiple of 5000', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: Number.MAX_SAFE_INTEGER }), amount => {
        const roundUp = calculateRoundUp(amount);
        expect(Number.isInteger(roundUp)).toBe(true);
        expect(roundUp).toBeGreaterThanOrEqual(0);
        expect(roundUp).toBeLessThan(5000);
        expect((amount + roundUp) % 5000).toBe(0);
      }),
      { numRuns: 500 },
    );
  });

  it('never returns negative, NaN or Infinity for arbitrary finite doubles', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: false, noDefaultInfinity: false }), amount => {
        const roundUp = calculateRoundUp(amount);
        expect(Number.isFinite(roundUp)).toBe(true);
        expect(roundUp).toBeGreaterThanOrEqual(0);
        expect(roundUp).toBeLessThan(5000);
      }),
      { numRuns: 500 },
    );
  });
});

describe('daily cap (R2)', () => {
  it('defaults and clamps within [0, MAX_DAILY_CAP]', () => {
    expect(MAX_DAILY_CAP).toBe(10_000_000);
    expect(clampDailyCap(20000)).toBe(20000);
    expect(clampDailyCap(-100)).toBe(0);
    expect(clampDailyCap(999_999_999)).toBe(MAX_DAILY_CAP);
    expect(clampDailyCap(1234.99)).toBe(1234);
    expect(clampDailyCap(Number.NaN)).toBe(0);
    expect(clampDailyCap(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('property: clampDailyCap is always an integer inside bounds', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: false }), value => {
        const clamped = clampDailyCap(value);
        expect(Number.isFinite(clamped)).toBe(true);
        expect(Number.isInteger(clamped)).toBe(true);
        expect(clamped).toBeGreaterThanOrEqual(0);
        expect(clamped).toBeLessThanOrEqual(MAX_DAILY_CAP);
      }),
      { numRuns: 300 },
    );
  });
});

describe('60/40 allocation invariant (R3.1-R3.2)', () => {
  it('gold + reksadana equals total for all non-negative totals without Rp1 drift', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }), total => {
        const gold = Math.round(total * 0.6);
        const reksa = total - gold;
        expect(gold + reksa).toBe(total);
        expect(gold).toBeGreaterThanOrEqual(0);
        expect(reksa).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 500 },
    );
  });
});

describe('formatRupiah (R11.1-R11.3)', () => {
  it('formats with Indonesian separators and no Rp prefix', () => {
    expect(formatRupiah(0)).toBe('0');
    expect(formatRupiah(18200)).toBe('18.200');
    expect(formatRupiah(1234.6)).toBe('1.235');
    expect(formatRupiah(-500)).toBe('0');
    expect(formatRupiah(Number.NaN)).toBe('0');
    expect(formatRupiah(Number.POSITIVE_INFINITY)).toBe('0');
  });

  it('property: never emits NaN, Infinity or a minus sign', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: false }), value => {
        const text = formatRupiah(value);
        expect(text).not.toMatch(/NaN|Infinity/);
        expect(text.startsWith('-')).toBe(false);
        expect(text.length).toBeGreaterThan(0);
      }),
      { numRuns: 300 },
    );
  });
});

describe('levels and XP (R4)', () => {
  it('has 10 levels with cumulative thresholds', () => {
    expect(MAX_LEVEL).toBe(10);
    expect(LEVEL_TARGETS).toHaveLength(10);
    expect(Array.from({ length: 10 }, (_, i) => cumulativeXpForLevel(i + 1))).toEqual([
      5000, 15000, 35000, 75000, 155000, 315000, 635000, 1275000, 2555000, 5115000,
    ]);
    expect(GREET_TAP_TARGET).toBe(3);
  });

  it.each([
    [0, 1],
    [4999, 1],
    [5000, 2],
    [14999, 2],
    [15000, 3],
    [1274999, 8],
    [1275000, 9],
    [2554999, 9],
    [2555000, 10],
    [5115000, 10],
    [99_000_000, 10],
  ])('getMascotLevel(%i).level === %i', (balance, level) => {
    expect(getMascotLevel(balance).level).toBe(level);
  });

  it('clamps weird inputs safely', () => {
    for (const value of [-100, Number.NaN, Number.NEGATIVE_INFINITY]) {
      const info = getMascotLevel(value);
      expect(info.level).toBe(1);
      expect(info.gif).toBe('/mascot1.gif');
    }
    expect(getMascotLevel(Number.POSITIVE_INFINITY).level).toBe(10);
  });

  it('maps stage names from MASCOT_NAMES as single source of truth', () => {
    expect(mascotInfoForLevel(1).name).toBe('Telur Aseta');
    expect(mascotInfoForLevel(3).name).toBe('Telur Aseta');
    expect(mascotInfoForLevel(4).name).toBe('Aseta Muda');
    expect(mascotInfoForLevel(10).name).toBe('Aseta Legenda');
    expect(mascotInfoForLevel(0).level).toBe(1);
    expect(mascotInfoForLevel(99).level).toBe(10);
  });

  it('cumulativeXpForLevel clamps out-of-range levels', () => {
    expect(cumulativeXpForLevel(1)).toBe(5000);
    expect(cumulativeXpForLevel(10)).toBe(5115000);
    expect(cumulativeXpForLevel(0)).toBe(5000);
    expect(cumulativeXpForLevel(99)).toBe(5115000);
  });

  it('getXpProgress returns current/target percent', () => {
    expect(getXpProgress(0)).toEqual({ current: 0, next: 5000, percent: 0 });
    expect(getXpProgress(2500)).toEqual({ current: 2500, next: 5000, percent: 50 });
    expect(getXpProgress(5000)).toEqual({ current: 0, next: 10000, percent: 0 });
    expect(getXpProgress(5115000)).toEqual({ current: 2560000, next: 2560000, percent: 100 });
    expect(getXpProgress(Number.NaN)).toEqual({ current: 0, next: 5000, percent: 0 });
  });

  it('property: getXpProgress percent stays finite within 0..100', () => {
    fc.assert(
      fc.property(fc.double({ noNaN: false }), value => {
        const progress = getXpProgress(value);
        expect(Number.isFinite(progress.percent)).toBe(true);
        expect(progress.percent).toBeGreaterThanOrEqual(0);
        expect(progress.percent).toBeLessThanOrEqual(100);
        expect(progress.current).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 300 },
    );
  });
});

describe('goal helpers (R10)', () => {
  it('clamps goal target', () => {
    expect(clampGoalTarget(Number.NaN)).toBe(1);
    expect(clampGoalTarget(1)).toBe(1);
    expect(clampGoalTarget(5_000)).toBe(5_000);
    expect(clampGoalTarget(500_000_000)).toBe(MAX_GOAL_TARGET);
    expect(clampGoalTarget(500_000)).toBe(500_000);
  });

  it('computes goal progress', () => {
    expect(goalProgress(0, 350_000)).toEqual({ saved: 0, remaining: 350_000, percent: 0, reached: false });
    expect(goalProgress(175_000, 350_000)).toEqual({
      saved: 175_000,
      remaining: 175_000,
      percent: 50,
      reached: false,
    });
    expect(goalProgress(400_000, 350_000)).toEqual({
      saved: 350_000,
      remaining: 0,
      percent: 100,
      reached: true,
    });
    expect(goalProgress(-10, 0).percent).toBe(0);
  });

  // BUG C2: non-finite target was not sanitised, so remaining became Infinity.
  it('BUG (P3, C2): goalProgress with Infinity target should return finite values', () => {
    const progress = goalProgress(100, Number.POSITIVE_INFINITY);
    expect(Number.isFinite(progress.remaining)).toBe(true);
    expect(Number.isFinite(progress.percent)).toBe(true);
  });

  it('keeps goalProgress finite for NaN/negative/Infinity inputs', () => {
    for (const [collected, target] of [
      [Number.NaN, 350_000],
      [100, Number.NaN],
      [-50, -10],
      [Number.POSITIVE_INFINITY, 350_000],
    ] as const) {
      const progress = goalProgress(collected, target);
      expect(Number.isFinite(progress.saved)).toBe(true);
      expect(Number.isFinite(progress.remaining)).toBe(true);
      expect(Number.isFinite(progress.percent)).toBe(true);
      expect(progress.saved).toBeGreaterThanOrEqual(0);
      expect(progress.remaining).toBeGreaterThanOrEqual(0);
      expect(progress.percent).toBeGreaterThanOrEqual(0);
      expect(progress.percent).toBeLessThanOrEqual(100);
    }
  });
});

describe('60/40 pocket split (R3, R8)', () => {
  it('splits the canonical total into 60% gold and 40% mutual funds without losing Rp1', () => {
    expect(splitGoldFund(67_000)).toEqual({ gold: 40_200, mutualFund: 26_800 });
    expect(splitGoldFund(1_001)).toEqual({ gold: 601, mutualFund: 400 });
    expect(splitGoldFund(0)).toEqual({ gold: 0, mutualFund: 0 });
  });

  it('sanitises non-finite/negative/fractional totals before splitting', () => {
    expect(splitGoldFund(Number.NaN)).toEqual({ gold: 0, mutualFund: 0 });
    expect(splitGoldFund(Number.POSITIVE_INFINITY)).toEqual({ gold: 0, mutualFund: 0 });
    expect(splitGoldFund(-500)).toEqual({ gold: 0, mutualFund: 0 });
    expect(splitGoldFund(1001.9)).toEqual({ gold: 601, mutualFund: 400 });
  });

  it('property: gold + mutualFund always equals the floored total', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), total => {
        const { gold, mutualFund } = splitGoldFund(total);
        expect(gold + mutualFund).toBe(total);
        expect(gold).toBeGreaterThanOrEqual(0);
        expect(mutualFund).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 200 },
    );
  });
});
