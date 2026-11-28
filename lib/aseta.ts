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

/** History label: stored date plus local HH:mm when the timestamp parses. */
export function transactionWhen(tx: Transaction): string {
  const ts = Date.parse(tx.timestamp);
  if (Number.isNaN(ts)) return tx.date;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${tx.date} · ${hh}:${mm}`;
}

export type ActivityKind = 'roundup' | 'deposit' | 'gold' | 'fund';

export interface Activity {
  id: string;
  title: string;
  detail: string;
  amount: number;
  time: string;
  kind: ActivityKind;
  /** Original purchase amount, before the round-up. */
  originalAmount: number;
  /** Amount actually paid after the round-up. */
  totalAmount: number;
}

/** Map persisted transactions into the activity rows shown by the new UI. */
export function activitiesFromHistory(history: Transaction[]): Activity[] {
  return history.map(tx => ({
    id: tx.id,
    title: 'Round-up QRIS',
    detail: tx.merchantName,
    amount: tx.savingsAmount,
    time: transactionWhen(tx),
    kind: 'roundup' as const,
    originalAmount: tx.originalAmount,
    totalAmount: tx.roundedAmount,
  }));
}
