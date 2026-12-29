import {
  clampDailyCap,
  GREET_TAP_TARGET,
  MAX_GOAL_NAME_LENGTH,
  MAX_GOAL_TARGET,
  sanitizeAccountNumber,
  sanitizeBankName,
  splitGoldFund,
} from '@/utils/aseta';
import { deterministicHash } from '@/utils/aseta';
import type {
  PayoutDestination,
  PinConfig,
  SavingsGoal,
  SavingsState,
  Transaction,
} from '@/types';

export const STORAGE_KEY = 'aseta-savings-state';
export const LAST_ACTIVE_KEY = 'aseta_last_active_date';
export const DEFAULT_WALLET_BALANCE = 2_500_000;
/** Hard cap for imported JSON backups (2 MB). */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export const INITIAL_STATE: SavingsState = {
  balance: 0,
  goldBalance: 0,
  mutualFundBalance: 0,
  totalXp: 0,
  dailyCap: 20000,
  todaySavings: 0,
  history: [],
  walletBalance: DEFAULT_WALLET_BALANCE,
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
  goal: null,
  payoutDestinations: [],
  pinConfig: { enabled: false },
};

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Recursively checks for prototype-pollution keys without reading values. */
export function hasDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 20) return true;
  if (Array.isArray(value)) {
    return value.some(item => hasDangerousKeys(item, depth + 1));
  }
  if (typeof value === 'object' && value !== null) {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) return true;
      if (hasDangerousKeys((value as Record<string, unknown>)[key], depth + 1)) return true;
    }
  }
  return false;
}

export function isValidSavingsState(obj: unknown): obj is SavingsState {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return false;
  const s = obj as Record<string, unknown>;
  const hasBalance = typeof s.balance === 'number' && Number.isFinite(s.balance);
  const hasPockets =
    typeof s.goldBalance === 'number' &&
    Number.isFinite(s.goldBalance) &&
    typeof s.mutualFundBalance === 'number' &&
    Number.isFinite(s.mutualFundBalance);
  return hasBalance || hasPockets;
}

function nonNegativeFloor(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Sanitizes saved payout destinations: strict shape, bounded, deduplicated. */
export function sanitizePayoutDestinations(value: unknown): PayoutDestination[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const seenIds = new Set<string>();
  const out: PayoutDestination[] = [];
  value.forEach((raw, index) => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return;
    const r = raw as Record<string, unknown>;
    const bankOrWallet = sanitizeBankName(r.bankOrWallet);
    const accountNumber = sanitizeAccountNumber(r.accountNumber);
    if (!bankOrWallet || accountNumber.length < 4) return;
    const dedupeKey = `${bankOrWallet.toLowerCase()}|${accountNumber}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    let id =
      typeof r.id === 'string' && r.id.trim()
        ? r.id.trim().slice(0, 80)
        : `dest-${deterministicHash(dedupeKey)}`;
    while (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    const item: PayoutDestination = {
      id,
      bankOrWallet: bankOrWallet.slice(0, 32),
      accountNumber,
    };
    if (typeof r.createdAt === 'string' && r.createdAt.trim()) {
      item.createdAt = r.createdAt.slice(0, 40);
    }
    out.push(item);
    if (out.length >= 20) return;
  });
  return out.slice(0, 20);
}

/** Sanitizes the optional simulated PIN config. Invalid data disables PIN. */
export function sanitizePinConfig(value: unknown): PinConfig {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { enabled: false };
  }
  const raw = value as Record<string, unknown>;
  if (raw.enabled !== true) return { enabled: false };
  if (typeof raw.hash !== 'string' || !/^[a-f0-9]{16,64}$/i.test(raw.hash)) {
    return { enabled: false };
  }
  const algo =
    typeof raw.algo === 'string' && raw.algo.trim() ? raw.algo.trim().slice(0, 24) : undefined;
  return {
    enabled: true,
    hash: raw.hash,
    ...(algo ? { algo } : {}),
  };
}

/**
 * Keeps only well-formed transaction objects and normalizes optional fields so
 * views (search, totals, day grouping) can never crash on corrupt storage.
 */
export function sanitizeHistory(value: unknown): Transaction[] {
  if (!Array.isArray(value)) return [];
  const seenIds = new Set<string>();
  const out: Transaction[] = [];
  value.forEach((raw, index) => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return;
    const r = raw as Record<string, unknown>;
    const savingsAmount = nonNegativeFloor(r.savingsAmount);
    const originalAmount = nonNegativeFloor(r.originalAmount);
    const roundedAmount =
      typeof r.roundedAmount === 'number' && Number.isFinite(r.roundedAmount)
        ? Math.max(0, Math.floor(r.roundedAmount))
        : originalAmount + savingsAmount;
    let id = typeof r.id === 'string' && r.id.trim() ? r.id : `legacy-${index}`;
    while (seenIds.has(id)) id = `${id}-${index}`;
    seenIds.add(id);
    const merchantName =
      typeof r.merchantName === 'string' && r.merchantName.trim()
        ? r.merchantName
        : 'Transaksi';
    const tx: Transaction = {
      id,
      merchantName,
      originalAmount,
      roundedAmount,
      savingsAmount,
      timestamp: typeof r.timestamp === 'string' ? r.timestamp : '',
      date: typeof r.date === 'string' ? r.date : '',
    };
    if (typeof r.referenceId === 'string' && r.referenceId.trim()) {
      tx.referenceId = r.referenceId.trim().slice(0, 80);
    }
    if (r.direction === 'liquidation' || r.asset === 'gold' || r.asset === 'fund' || r.asset === 'both') {
      tx.direction = 'liquidation';
      tx.asset = r.asset === 'gold' || r.asset === 'fund' || r.asset === 'both' ? r.asset : 'both';
      tx.goldAmount = nonNegativeFloor(r.goldAmount);
      tx.fundAmount = nonNegativeFloor(r.fundAmount);
    } else if (
      typeof r.goldAmount === 'number' ||
      typeof r.fundAmount === 'number'
    ) {
      const safeGold =
        typeof r.goldAmount === 'number' && Number.isFinite(r.goldAmount) && r.goldAmount >= 0
          ? Math.floor(r.goldAmount)
          : undefined;
      const safeFund =
        typeof r.fundAmount === 'number' && Number.isFinite(r.fundAmount) && r.fundAmount >= 0
          ? Math.floor(r.fundAmount)
          : undefined;
      if (safeGold !== undefined) tx.goldAmount = safeGold;
      if (safeFund !== undefined) tx.fundAmount = safeFund;
    }
    if (typeof r.destinationLabel === 'string' && r.destinationLabel.trim()) {
      tx.destinationLabel = r.destinationLabel.trim().slice(0, 80);
    }
    if (typeof r.bankOrWallet === 'string' && r.bankOrWallet.trim()) {
      tx.bankOrWallet = sanitizeBankName(r.bankOrWallet);
    }
    if (typeof r.maskedAccount === 'string' && r.maskedAccount.trim()) {
      tx.maskedAccount = r.maskedAccount.trim().slice(0, 40);
    }
    out.push(tx);
  });
  return out.slice(0, 50);
}

export function sanitizeQuests(value: unknown): SavingsState['quests'] {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  return {
    date: typeof raw.date === 'string' ? raw.date : '',
    qrisDone: raw.qrisDone === true,
    qrisClaimed: raw.qrisClaimed === true,
    depositClaimed: raw.depositClaimed === true,
    greetCount: Math.min(
      GREET_TAP_TARGET,
      typeof raw.greetCount === 'number' && Number.isFinite(raw.greetCount)
        ? Math.max(0, Math.floor(raw.greetCount))
        : 0,
    ),
    greetClaimed: raw.greetClaimed === true,
  };
}

/**
 * Heals a persisted goal. Valid legacy goals stay readable; corrupt or missing
 * goal data falls back to `null` so the user starts with a clean empty state.
 */
export function normalizeGoal(value: unknown): SavingsGoal | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const name =
    typeof raw.name === 'string' ? raw.name.trim().slice(0, MAX_GOAL_NAME_LENGTH) : '';
  const target =
    typeof raw.target === 'number' && Number.isFinite(raw.target)
      ? Math.min(MAX_GOAL_TARGET, Math.floor(raw.target))
      : 0;
  if (!name || target <= 0) return null;
  // Remove legacy seeded example/dummy goals, including saves where the old
  // isExample flag was already stripped during an earlier normalization pass.
  const isLegacyExample =
    raw.isExample === true || (name === 'Perbaikan LCD HP' && target === 350_000);
  if (isLegacyExample) return null;
  return {
    name,
    target,
    locked: typeof raw.locked === 'boolean' ? raw.locked : true,
  };
}

export function normalizeState(parsed: SavingsState): SavingsState {
  const raw = parsed as unknown as Record<string, unknown>;
  const storedBalance = nonNegativeFloor(raw.balance);
  const hasGold = typeof raw.goldBalance === 'number' && Number.isFinite(raw.goldBalance);
  const hasFund =
    typeof raw.mutualFundBalance === 'number' && Number.isFinite(raw.mutualFundBalance);

  let gold: number;
  let mutualFund: number;
  if (hasGold && hasFund) {
    gold = nonNegativeFloor(raw.goldBalance);
    mutualFund = nonNegativeFloor(raw.mutualFundBalance);
  } else if (hasGold) {
    gold = nonNegativeFloor(raw.goldBalance);
    mutualFund = Math.max(0, storedBalance - gold);
  } else if (hasFund) {
    mutualFund = nonNegativeFloor(raw.mutualFundBalance);
    gold = Math.max(0, storedBalance - mutualFund);
  } else {
    // Legacy single-balance migration: 60/40 split without losing Rp1.
    const split = splitGoldFund(storedBalance);
    gold = split.gold;
    mutualFund = split.mutualFund;
  }
  const balance = gold + mutualFund;
  const totalXp =
    typeof raw.totalXp === 'number' && Number.isFinite(raw.totalXp)
      ? Math.max(0, Math.floor(raw.totalXp))
      : balance;

  return {
    ...INITIAL_STATE,
    balance,
    goldBalance: gold,
    mutualFundBalance: mutualFund,
    totalXp,
    dailyCap: clampDailyCap(num(parsed.dailyCap, INITIAL_STATE.dailyCap)),
    todaySavings: Math.max(0, Math.floor(num(parsed.todaySavings, 0))),
    walletBalance: Math.max(0, Math.floor(num(parsed.walletBalance, DEFAULT_WALLET_BALANCE))),
    quests: sanitizeQuests(raw.quests),
    growth: Array.isArray(raw.growth)
      ? raw.growth
          .map(v => Math.max(0, Math.floor(num(v, 0))))
          .filter(v => Number.isFinite(v))
          .slice(-7)
      : [],
    history: sanitizeHistory(raw.history),
    streak: Math.max(0, Math.floor(num(parsed.streak, 0))),
    lastActiveDate: typeof raw.lastActiveDate === 'string' ? raw.lastActiveDate : '',
    goal: normalizeGoal(raw.goal),
    payoutDestinations: sanitizePayoutDestinations(raw.payoutDestinations),
    pinConfig: sanitizePinConfig(raw.pinConfig),
  };
}

function findInvalidNumber(value: unknown, depth = 0): boolean {
  if (depth > 20) return true;
  if (typeof value === 'number') {
    return !Number.isFinite(value) || value < 0;
  }
  if (Array.isArray(value)) return value.some(item => findInvalidNumber(item, depth + 1));
  if (typeof value === 'object' && value !== null) {
    return Object.values(value as Record<string, unknown>).some(v =>
      findInvalidNumber(v, depth + 1),
    );
  }
  return false;
}

export type ImportValidation =
  | { ok: true; state: SavingsState }
  | { ok: false; error: string };

/**
 * Validates an imported JSON backup atomically before it can touch live state.
 * Rejects non-plain objects, prototype-pollution keys, non-finite/negative
 * numbers, and broken pocket invariants (`balance !== gold + fund`).
 */
export function validateImportedState(value: unknown): ImportValidation {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Struktur file cadangan tidak dikenali.' };
  }
  if (hasDangerousKeys(value)) {
    return { ok: false, error: 'File cadangan berisi kunci yang tidak diizinkan.' };
  }
  if (!isValidSavingsState(value)) {
    return { ok: false, error: 'File cadangan tidak berisi data tabungan ASETA.' };
  }
  if (findInvalidNumber(value)) {
    return { ok: false, error: 'File cadangan berisi angka negatif atau tidak valid.' };
  }
  const raw = value as Record<string, unknown>;
  const hasBalance = typeof raw.balance === 'number';
  const hasPockets =
    typeof raw.goldBalance === 'number' && typeof raw.mutualFundBalance === 'number';
  if (hasPockets) {
    const gold = Math.floor(raw.goldBalance as number);
    const fund = Math.floor(raw.mutualFundBalance as number);
    if (hasBalance) {
      const balance = Math.floor(raw.balance as number);
      if (balance !== gold + fund) {
        return { ok: false, error: 'Saldo tidak sama dengan total Emas Digital dan Reksadana.' };
      }
    }
  }
  return { ok: true, state: normalizeState(value as unknown as SavingsState) };
}
