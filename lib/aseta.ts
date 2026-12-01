/**
 * Adapter between the `components/aseta/` view models and the project's
 * canonical domain logic (`utils/aseta.ts` + `types/index.ts`).
 *
 * No formula is reimplemented here: round-up, XP, levels, rupiah formatting
 * and goal progress all delegate to the shared helpers.
 */

import { calculateRoundUp, formatRupiah, GREET_TAP_TARGET } from '@/utils/aseta';
import type { SavingsState, Transaction } from '@/types';

// The view components use the shorter names; both point at the same helpers.
export const roundUpOf = calculateRoundUp;

export function rupiah(value: number): string {
  return `Rp${formatRupiah(value)}`;
}

/** Simulated merchant presets — the same amounts as QUICK_PRESETS in the Scan tab. */
export interface Merchant {
  id: string;
  name: string;
  price: number;
}

export const MERCHANTS: readonly Merchant[] = [
  { id: 'kopken', name: 'Kopi Kenangan', price: 18200 },
  { id: 'indomaret', name: 'Indomaret', price: 43500 },
  { id: 'makan', name: 'Makan Siang', price: 12100 },
] as const;

export type QuestKind = 'qris' | 'deposit' | 'greet';

/** The four sections of the single connected dashboard view. */
export type AsetaTab = 'home' | 'scan' | 'history' | 'evolve';

/** XP rewards for the three daily quests, shared with the dashboard claims. */
export const QUEST_REWARDS: Record<QuestKind, number> = {
  qris: 100,
  deposit: 200,
  greet: 50,
};

/** A manual deposit completes the deposit quest at this amount. */
export const DEPOSIT_QUEST_AMOUNT = 5000;

export interface Mission {
  id: QuestKind;
  label: string;
  xp: number;
  done: boolean;
  claimed: boolean;
}

/**
 * Daily quests derived from persisted state. `depositDone` and `greetDone`
 * are intentionally not stored — they are computed from the daily accumulator
 * and the tap counter, matching the main dashboard's derivation.
 */
export function missionsFromState(state: SavingsState): Mission[] {
  const q = state.quests;
  return [
    {
      id: 'qris',
      label: 'Bayar QRIS',
      xp: QUEST_REWARDS.qris,
      done: q.qrisDone,
      claimed: q.qrisClaimed,
    },
    {
      id: 'deposit',
      label: `Setor ${rupiah(DEPOSIT_QUEST_AMOUNT)}`,
      xp: QUEST_REWARDS.deposit,
      done: state.todaySavings >= DEPOSIT_QUEST_AMOUNT,
      claimed: q.depositClaimed,
    },
    {
      id: 'greet',
      label: `Sapa Aseta ${GREET_TAP_TARGET}x`,
      xp: QUEST_REWARDS.greet,
      done: q.greetCount >= GREET_TAP_TARGET,
      claimed: q.greetClaimed,
    },
  ];
}

/** Local `YYYY-MM-DD` key, used to bucket transactions by day. */
function localDayKey(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** Local wall-clock `HH:mm`; unparseable timestamps fall back to the stored date. */
export function transactionClock(tx: Transaction): string {
  const ts = Date.parse(tx.timestamp);
  if (Number.isNaN(ts)) return tx.date;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Local day bucket for a transaction; unparseable timestamps use the stored label. */
export function transactionDayKey(tx: Transaction): string {
  const ts = Date.parse(tx.timestamp);
  if (Number.isNaN(ts)) return tx.date;
  return localDayKey(new Date(ts));
}

/**
 * Heading for a day bucket: "Hari Ini" / "Kemarin", otherwise "2 Des 2026".
 * `now = 0` returns the raw key so the first render stays hydration-safe;
 * the caller supplies the real timestamp from an effect.
 */
export function dayHeading(dayKey: string, now: number): string {
  if (!now) return dayKey;
  if (dayKey === localDayKey(new Date(now))) return 'Hari Ini';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey === localDayKey(yesterday)) return 'Kemarin';
  const [year, month, day] = dayKey.split('-').map(Number);
  if (!year || !month || !day) return dayKey;
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export type ActivityKind = 'roundup' | 'deposit' | 'gold' | 'fund';

export interface Activity {
  id: string;
  /** Merchant name for QRIS payments, "Setor Manual" for a direct deposit. */
  title: string;
  /** The saved amount: the round-up for QRIS, the full amount for a deposit. */
  amount: number;
  /** Local `HH:mm` (or the stored date when the timestamp cannot be parsed). */
  time: string;
  /** Local `YYYY-MM-DD` bucket for the Riwayat day headings. */
  dayKey: string;
  kind: ActivityKind;
  /** Original purchase amount, before the round-up. */
  originalAmount: number;
  /** Amount actually paid after the round-up. */
  totalAmount: number;
}

/** Direct deposits are stored with their full amount as the round-up. */
export const MANUAL_DEPOSIT_NAME = 'Setor Manual';

/** Map persisted transactions into the activity rows shown by the new UI. */
export function activitiesFromHistory(history: Transaction[]): Activity[] {
  return history.map(tx => ({
    id: tx.id,
    title: tx.merchantName,
    amount: tx.savingsAmount,
    time: transactionClock(tx),
    dayKey: transactionDayKey(tx),
    kind:
      tx.merchantName === MANUAL_DEPOSIT_NAME || tx.savingsAmount === tx.originalAmount
        ? ('deposit' as const)
        : ('roundup' as const),
    originalAmount: tx.originalAmount,
    totalAmount: tx.roundedAmount,
  }));
}

export interface ActivityDay {
  key: string;
  heading: string;
  items: Activity[];
}

/** Bucket the newest-first `items` into days without reordering them. */
export function groupActivitiesByDay(items: Activity[], now: number): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const item of items) {
    let day = days.find(group => group.key === item.dayKey);
    if (!day) {
      day = { key: item.dayKey, heading: dayHeading(item.dayKey, now), items: [] };
      days.push(day);
    }
    day.items.push(item);
  }
  return days;
}
