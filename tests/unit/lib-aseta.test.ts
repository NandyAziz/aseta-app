import { describe, expect, it } from 'vitest';
import {
  activitiesFromHistory,
  dayHeading,
  groupActivitiesByDay,
  MANUAL_DEPOSIT_NAME,
  missionsFromState,
  transactionClock,
  transactionDayKey,
} from '@/lib/aseta';
import type { SavingsState, Transaction } from '@/types';

const baseState: SavingsState = {
  balance: 0,
  goldBalance: 0,
  mutualFundBalance: 0,
  totalXp: 0,
  dailyCap: 20000,
  todaySavings: 0,
  history: [],
  walletBalance: 2_500_000,
  streak: 0,
  lastActiveDate: '',
  quests: {
    date: '',
    qrisDone: false,
    qrisClaimed: false,
    depositClaimed: false,
    greetCount: 0,
    greetClaimed: false,
  },
  growth: [],
  goal: { name: 'Perbaikan LCD HP', target: 350000, locked: true },
};

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: '1',
    merchantName: 'Kopi Kenangan',
    originalAmount: 18200,
    roundedAmount: 20000,
    savingsAmount: 1800,
    timestamp: '2026-12-28T03:00:00.000Z',
    date: '28/12/2026',
    ...overrides,
  };
}

describe('missionsFromState (R5)', () => {
  it('derives deposit and greet completion from daily state', () => {
    const missions = missionsFromState({
      ...baseState,
      todaySavings: 5000,
      quests: { ...baseState.quests, qrisDone: true, greetCount: 3 },
    });
    expect(missions.find(m => m.id === 'qris')?.done).toBe(true);
    expect(missions.find(m => m.id === 'deposit')?.done).toBe(true);
    expect(missions.find(m => m.id === 'greet')?.done).toBe(true);
    expect(missions.map(m => m.xp)).toEqual([100, 200, 50]);
  });

  it('marks missions incomplete below thresholds', () => {
    const missions = missionsFromState({ ...baseState, todaySavings: 4999 });
    expect(missions.map(m => m.done)).toEqual([false, false, false]);
    expect(missions.map(m => m.claimed)).toEqual([false, false, false]);
  });
});

describe('date and day helpers in Asia/Jakarta (R7.1)', () => {
  it('uses the local timezone (UTC+7), not UTC, at 00:30 WIB', () => {
    const local = new Date('2026-12-27T17:30:00.000Z');
    expect(local.getTimezoneOffset()).toBe(-420);
    expect(`${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`).toBe(
      '2026-12-28',
    );
  });

  it('buckets a 00:30 WIB transaction into the new local day', () => {
    const item = tx({ timestamp: '2026-12-27T17:30:00.000Z', date: '28/12/2026' });
    expect(transactionDayKey(item)).toBe('2026-12-28');
    expect(transactionClock(item)).toBe('00:30');
  });

  it('falls back to stored date for unparseable timestamps', () => {
    const item = tx({ timestamp: 'not-a-date', date: '28/12/2026' });
    expect(transactionDayKey(item)).toBe('2026-12-28');
    expect(transactionClock(item)).toBe('28/12/2026');
  });

  it('dayHeading returns raw key before mount then relative labels', () => {
    const now = new Date('2026-12-28T03:00:00.000Z').getTime();
    expect(dayHeading('2026-12-28', 0)).toBe('2026-12-28');
    expect(dayHeading('2026-12-28', now)).toBe('Hari Ini');
    expect(dayHeading('2026-12-27', now)).toBe('Kemarin');
    expect(dayHeading('2026-12-02', now)).toMatch(/2026/);
  });
});

describe('activitiesFromHistory', () => {
  it('classifies manual deposits and round-ups', () => {
    const activities = activitiesFromHistory([
      tx({ id: 'a', merchantName: MANUAL_DEPOSIT_NAME, originalAmount: 5000, savingsAmount: 5000 }),
      tx({ id: 'b' }),
    ]);
    expect(activities.map(a => a.kind)).toEqual(['deposit', 'roundup']);
    expect(activities[0].title).toBe(MANUAL_DEPOSIT_NAME);
  });

  it('groups activities by local day', () => {
    const activities = activitiesFromHistory([
      tx({ id: 'a', timestamp: '2026-12-27T17:30:00.000Z' }),
      tx({ id: 'b', timestamp: '2026-12-28T04:00:00.000Z' }),
      tx({ id: 'c', timestamp: '2026-12-26T18:00:00.000Z' }),
      tx({ id: 'd', timestamp: '2026-12-26T04:00:00.000Z' }),
    ]);
    const groups = groupActivitiesByDay(activities, new Date('2026-12-28T05:00:00.000Z').getTime());
    expect(groups.map(g => g.key)).toEqual(['2026-12-28', '2026-12-27', '2026-12-26']);
    expect(groups[0].items).toHaveLength(2);
  });

  it('passes degenerate corrupt values through as-is (UI must guard them)', () => {
    const corrupt = [tx({ merchantName: null as unknown as string })];
    expect(() => activitiesFromHistory(corrupt)).not.toThrow();
    expect(activitiesFromHistory(corrupt)[0].title).toBeNull();
  });
});
