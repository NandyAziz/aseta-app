export type LiquidationAsset = 'gold' | 'fund' | 'both';

export interface Transaction {
  id: string;
  /** Human-readable mutation reference. Optional for legacy rows. */
  referenceId?: string;
  merchantName: string;
  originalAmount: number;
  roundedAmount: number;
  savingsAmount: number;
  timestamp: string;
  date: string;
  // Optional liquidation detail. Savings rows leave direction undefined.
  direction?: 'savings' | 'liquidation';
  asset?: LiquidationAsset;
  /** Signed asset split: pocket delta for savings rows, debit for liquidation. */
  goldAmount?: number;
  fundAmount?: number;
  // Payout destination snapshot for liquidation rows (safe if missing on legacy rows).
  destinationLabel?: string;
  bankOrWallet?: string;
  maskedAccount?: string;
}

/** Saved payout destination (bank / e-wallet + account or phone number). */
export interface PayoutDestination {
  id: string;
  bankOrWallet: string;
  accountNumber: string;
  createdAt?: string;
}

/**
 * Local simulated 6-digit PIN. Defaults to disabled so demos and legacy data
 * never get locked out. `algo` records which hashing path produced `hash`.
 */
export interface PinConfig {
  enabled: boolean;
  hash?: string;
  algo?: string;
}

// Daily quest progress. Auto-resets when the date changes.
export interface QuestState {
  date: string; // YYYY-MM-DD of when the quest was last reset
  qrisDone: boolean; // already did 1 QRIS round-up today
  qrisClaimed: boolean;
  depositClaimed: boolean; // depositDone is derived from todaySavings >= 5000
  greetCount: number; // number of mascot taps today
  greetClaimed: boolean;
}

/**
 * Locked savings goal ("Kantong Tujuan") — a single named target the user
 * protects from impulse spending. `locked` only guards the simulation UI; no
 * money is actually moved.
 */
export interface SavingsGoal {
  name: string;
  target: number;
  locked: boolean;
}

export interface SavingsState {
  // Derived real-savings total: always goldBalance + mutualFundBalance.
  balance: number;
  goldBalance: number;
  mutualFundBalance: number;
  // Cumulative lifetime XP. Never decreases on cash-out.
  totalXp: number;
  dailyCap: number;
  todaySavings: number;
  history: Transaction[];
  // Main wallet balance (simulated bank/e-wallet) used for QRIS payments
  walletBalance: number;
  // Gamification: daily streak & last activity date
  streak: number;
  lastActiveDate: string;
  // Daily quests
  quests: QuestState;
  // Snapshot of portfolio values (max 7 latest entries) for the growth chart
  growth: number[];
  // Locked savings goal ("Kantong Tujuan") — persisted with the rest of the state
  goal: SavingsGoal | null;
  // Optional fields kept backward-compatible for older persisted payloads.
  payoutDestinations?: PayoutDestination[];
  pinConfig?: PinConfig;
}
