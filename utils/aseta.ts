export type MascotExpression = 'idle' | 'tap' | 'celebrate';

export function calculateRoundUp(amount: number): number {
  // Guard against NaN/Infinity/fractions so undefined values never leak
  // into balance (floored → always an integer).
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  const remainder = Math.floor(amount) % 5000;
  return remainder === 0 ? 0 : 5000 - remainder;
}

/**
 * Ceiling for the user-settable daily cap: Rp10,000,000.
 * Anything above this is unrealistic for a daily round-up simulation and
 * pushes the numbers on the "Batas Harian" card past the card edge.
 */
export const MAX_DAILY_CAP = 10_000_000;

/**
 * Formats an amount as Indonesian rupiah text with guards:
 * non-finite values become "0", negative values are clamped to 0, and only
 * amounts >= 1 trillion use compact notation (e.g. "Rp1,2 T"). Smaller
 * amounts keep full separators, so narrow containers (e.g. the Riwayat total
 * card) apply `truncate` in the UI instead of relying on this helper.
 *
 * Used by every amount display — including the "Batas Harian" card.
 */
export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const safe = Math.max(0, Math.round(value));
  if (safe >= 1_000_000_000_000) {
    return new Intl.NumberFormat('id-ID', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(safe);
  }
  return safe.toLocaleString('id-ID');
}

/**
 * Clamps a daily-cap input to [0, MAX_DAILY_CAP] and rounds it to an
 * integer. The single entry point for `dailyCap` values coming from the
 * UI or from persisted state.
 */
export function clampDailyCap(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_DAILY_CAP, Math.max(0, Math.floor(value)));
}

// ============================================================
// Aseta's exponential level system — 10 levels (2x multiplier).
// XP target per level: Lv1 5,000 → Lv10 2,560,000 (MAX).
// Available image assets: Egg (Lv 1-3), Baby Dragon (Lv 4-6),
// Adult Dragon (Lv 7-10).
// ============================================================

export const MAX_LEVEL = 10;

// XP required to COMPLETE each level (index 0 = Lv 1).
export const LEVEL_TARGETS = [
  5000, 10000, 20000, 40000, 80000, 160000, 320000, 640000, 1280000, 2560000,
] as const;

export const LEVEL_TITLES = [
  'Penabung Pemula',
  'Pengumpul Koin',
  'Perencana Keuangan',
  'Pemburu Aset',
  'Investor Muda',
  'Ahli Portofolio',
  'Master Finansial',
  'Sultan Investasi',
  'Aseta Legend',
  'Sultan Aseta 🏆',
] as const;

/**
 * Daily mascot tap limit for the "Sapa Aseta (Tap Maskot 3x)" quest.
 * Once this limit is reached, taps still give a visual reaction (shake +
 * spoken reply) but no longer play the "+50 XP" animation.
 *
 * The 50 XP for this quest is still granted once via
 * `claimQuest('greet')` in the dashboard — not on every tap. The "+50 XP"
 * particles only mark progress toward that claim, not a balance increase.
 */
export const GREET_TAP_TARGET = 3;

// Cumulative thresholds: total XP needed to GO UP from that level.
// Example: 5,000 XP to clear Lv 1, 15,000 total to clear Lv 2.
const LEVEL_CUMULATIVE: number[] = (() => {
  const cum: number[] = [];
  let total = 0;
  for (const target of LEVEL_TARGETS) {
    total += target;
    cum.push(total);
  }
  return cum;
})();

export interface MascotInfo {
  level: number;
  name: string;
  title: string;
  gif: string;
}

const MASCOT_NAMES = [
  'Telur Aseta',
  'Telur Aseta',
  'Telur Aseta',
  'Aseta Muda',
  'Aseta Muda',
  'Aseta Muda',
  'Aseta Dewasa',
  'Aseta Dewasa',
  'Aseta Dewasa',
  'Aseta Legenda',
] as const;

function stageForLevel(clamped: number): { name: string; gif: string } {
  return {
    name: MASCOT_NAMES[clamped - 1],
    gif: `/mascot${clamped}.gif`,
  };
}

/**
 * Resolves `MascotInfo` for a SINGLE level — used by `getMascotLevel()`
 * below and by the dashboard's "Evolusi & Panduan" tab to showcase the
 * Lv 1-10 evolution.
 *
 * Split out so there are no more copies of `stageForLevel()` /
 * `LEVEL_TITLES[]` outside this module: GIF, stage name, and rank are
 * guaranteed to come from one source.
 *
 * The level is clamped to 1..MAX_LEVEL so out-of-range input
 * (e.g. a slider on the guide page or corrupted localStorage data) never
 * touches a non-existent array index.
 */
export function mascotInfoForLevel(level: number): MascotInfo {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level) || 1));
  const stage = stageForLevel(clamped);
  return {
    level: clamped,
    name: stage.name,
    title: LEVEL_TITLES[clamped - 1],
    gif: stage.gif,
  };
}

/**
 * The evolution stages as name groups (Lv 1–3, 4–6, 7–9, 10), each with the
 * representative gif of the group's first level. Exported for surfaces that
 * present the whole journey (landing page evolution strip) so they reuse the
 * same `mascotInfoForLevel()` source instead of inventing their own paths.
 */
const STAGE_STARTS = [1, 4, 7, 10] as const;
export const EVOLUTION_STAGES: readonly {
  fromLevel: number;
  toLevel: number;
  name: string;
  gif: string;
}[] = STAGE_STARTS.map((level, i) => {
  const next = STAGE_STARTS[i + 1];
  const info = mascotInfoForLevel(level);
  return {
    fromLevel: level,
    toLevel: next !== undefined ? next - 1 : MAX_LEVEL,
    name: info.name,
    gif: info.gif,
  };
});

/**
 * Total cumulative XP needed to reach `level` (index 0 = Lv 1).
 * Out-of-range inputs clamp to the 1..MAX_LEVEL range.
 */
export function cumulativeXpForLevel(level: number): number {
  const idx = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level) || 1)) - 1;
  return LEVEL_CUMULATIVE[idx];
}

export function getMascotLevel(balance: number): MascotInfo {
  const safe = Math.max(0, Math.floor(balance) || 0);
  let level = 1;
  while (level < MAX_LEVEL && safe >= LEVEL_CUMULATIVE[level - 1]) {
    level += 1;
  }
  return mascotInfoForLevel(level);
}

// ============================================================
// Locked savings goal ("Kantong Tujuan") — one named target the user protects
// from impulse spending. Progress is derived from the round-up balance; no
// money is moved and nothing is locked outside the simulation.
// ============================================================

/** Target bounds, so the input and the progress bar stay sane. */
export const MIN_GOAL_TARGET = 10_000;
export const MAX_GOAL_TARGET = 100_000_000;
/** Max length of a user-typed goal name (the card uses it as `maxLength`). */
export const MAX_GOAL_NAME_LENGTH = 40;

export function clampGoalTarget(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_GOAL_TARGET, Math.max(1, Math.floor(value)));
}

export interface GoalProgress {
  /** Collected amount, capped at the target so the bar never passes 100%. */
  saved: number;
  /** Missing amount (0 once the target is reached). */
  remaining: number;
  percent: number;
  reached: boolean;
}

export function goalProgress(collected: number, target: number): GoalProgress {
  // Non-finite targets (e.g. Infinity) must never leak into progress maths.
  const safeTarget = Number.isFinite(target) ? Math.max(1, Math.floor(target)) : 1;
  const safeCollected = Number.isFinite(collected) ? Math.max(0, Math.floor(collected)) : 0;
  const saved = Math.min(safeCollected, safeTarget);
  return {
    saved,
    remaining: Math.max(0, safeTarget - safeCollected),
    percent: Math.min(100, Math.max(0, (saved / safeTarget) * 100)),
    reached: safeCollected >= safeTarget,
  };
}

/**
 * Splits a real-savings total into the 60% gold pocket and 40% mutual-fund
 * pocket while conserving every Rupiah (second pocket is the remainder).
 */
export function splitGoldFund(total: number): { gold: number; mutualFund: number } {
  const safe = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const gold = Math.max(0, Math.round(safe * 0.6));
  return { gold, mutualFund: safe - gold };
}

export function getXpProgress(balance: number): { current: number; next: number; percent: number } {
  const safe = Math.max(0, Math.floor(balance) || 0);
  const { level } = getMascotLevel(safe);
  if (level >= MAX_LEVEL) {
    return { current: LEVEL_TARGETS[MAX_LEVEL - 1], next: LEVEL_TARGETS[MAX_LEVEL - 1], percent: 100 };
  }
  const prevCum = level === 1 ? 0 : LEVEL_CUMULATIVE[level - 2];
  const target = LEVEL_TARGETS[level - 1];
  const current = Math.min(target, Math.max(0, safe - prevCum));
  return { current, next: target, percent: Math.min(100, Math.max(0, (current / target) * 100)) };
}

// ============================================================
// Mutation references, account masking & clamped liquidation split
// ============================================================

/** Deterministic 32-bit FNV-1a hash rendered as uppercase base-36. */
export function deterministicHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(6, '0');
}

/**
 * Deterministic reference id for a transaction. New rows carry `referenceId`;
 * legacy rows derive a stable id from their own id + date (no randomness or
 * clock reads during render).
 */
export function referenceIdForTransaction(tx: {
  id: string;
  referenceId?: string;
  timestamp?: string;
  date?: string;
}): string {
  if (typeof tx.referenceId === 'string' && tx.referenceId.trim() !== '') {
    return tx.referenceId.trim();
  }
  const dateSource = `${tx.date ?? ''}|${tx.timestamp ?? ''}`;
  let dayKey = '';
  const ts = tx.timestamp ? Date.parse(tx.timestamp) : NaN;
  if (!Number.isNaN(ts)) {
    const d = new Date(ts);
    dayKey = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  } else {
    const stored = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(tx.date ?? '');
    if (stored) {
      dayKey = `${stored[3]}${stored[2].padStart(2, '0')}${stored[1].padStart(2, '0')}`;
    } else {
      dayKey = (tx.date ?? '').replace(/\D/g, '').slice(0, 8).padEnd(8, '0');
    }
  }
  return `AST-${dayKey}-${deterministicHash(`${tx.id}|${dateSource}`)}`;
}

/** Keeps only digits from an account / phone number input. */
export function sanitizeAccountNumber(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') return '';
  return String(raw).replace(/\D/g, '').slice(0, 20);
}

/**
 * Masks an account / phone number safely. Long numbers keep only the last 4
 * digits; short numbers are fully masked so no full short number leaks.
 */
export function maskAccountNumber(raw: unknown): string {
  const digits = sanitizeAccountNumber(raw);
  if (digits === '') return '';
  if (digits.length <= 4) return '•'.repeat(digits.length);
  return `•••• ${digits.slice(-4)}`;
}

/** Trims and bounds a bank / e-wallet label. */
export function sanitizeBankName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').slice(0, 32);
}

export interface LiquidationSplitInput {
  target: 'gold' | 'reksadana' | 'all';
  amount: number;
  goldBalance: number;
  mutualFundBalance: number;
}

export interface LiquidationSplit {
  goldOut: number;
  fundOut: number;
  total: number;
  clamped: boolean;
  ok: boolean;
}

/**
 * Computes the actual pocket split for a liquidation without losing Rp1.
 * `Keduanya` starts from a naive 60/40 split and clamps each side to its
 * available pocket, shifting the remainder when a pocket is short.
 */
export function computeLiquidationSplit({
  target,
  amount,
  goldBalance,
  mutualFundBalance,
}: LiquidationSplitInput): LiquidationSplit {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  const goldAvailable = Number.isFinite(goldBalance) ? Math.max(0, Math.floor(goldBalance)) : 0;
  const fundAvailable = Number.isFinite(mutualFundBalance)
    ? Math.max(0, Math.floor(mutualFundBalance))
    : 0;
  if (safeAmount <= 0) {
    return { goldOut: 0, fundOut: 0, total: 0, clamped: false, ok: false };
  }
  if (target === 'gold') {
    const ok = safeAmount <= goldAvailable;
    return {
      goldOut: ok ? safeAmount : 0,
      fundOut: 0,
      total: ok ? safeAmount : 0,
      clamped: false,
      ok,
    };
  }
  if (target === 'reksadana') {
    const ok = safeAmount <= fundAvailable;
    return {
      goldOut: 0,
      fundOut: ok ? safeAmount : 0,
      total: ok ? safeAmount : 0,
      clamped: false,
      ok,
    };
  }
  const totalAvailable = goldAvailable + fundAvailable;
  if (safeAmount > totalAvailable) {
    return { goldOut: 0, fundOut: 0, total: 0, clamped: false, ok: false };
  }
  const naiveGold = Math.round(safeAmount * 0.6);
  const naiveFund = safeAmount - naiveGold;
  let goldOut = Math.min(naiveGold, goldAvailable);
  let fundOut = safeAmount - goldOut;
  if (fundOut > fundAvailable) {
    fundOut = fundAvailable;
    goldOut = safeAmount - fundOut;
  }
  const clamped = goldOut !== naiveGold || fundOut !== naiveFund;
  const ok = goldOut >= 0 && fundOut >= 0 && goldOut + fundOut === safeAmount;
  return { goldOut, fundOut, total: goldOut + fundOut, clamped, ok };
}
