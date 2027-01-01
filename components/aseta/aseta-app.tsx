'use client';

import { useState, useSyncExternalStore, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  calculateRoundUp,
  clampDailyCap,
  clampGoalTarget,
  computeLiquidationSplit,
  deterministicHash,
  formatRupiah,
  getMascotLevel,
  GREET_TAP_TARGET,
  maskAccountNumber,
  MAX_GOAL_NAME_LENGTH,
  MAX_GOAL_TARGET,
  referenceIdForTransaction,
  sanitizeAccountNumber,
  sanitizeBankName,
  splitGoldFund,
} from '@/utils/aseta';
import { playCoinSound, playLevelUpSound, playLimitSound, playTapSound } from '@/utils/sound';
import { safeStorageSet } from '@/utils/clipboard';
import { buildHistoryCsv, downloadTextFile, exportStateJson, parseImportedState } from '@/utils/backup';
import { verifyPin as verifyPinHash } from '@/utils/pin';
import {
  INITIAL_STATE,
  isValidSavingsState,
  LAST_ACTIVE_KEY,
  normalizeState,
  STORAGE_KEY,
  validateImportedState,
} from '@/lib/state';
import {
  isNativePlatform,
  mirrorStateToPreferences,
  registerAndroidBackButton,
  restoreStateFromPreferencesDetailed,
  setNativeSystemBarsStyle,
  triggerHaptic,
} from '@/lib/native';
import type { PayoutDestination, SavingsGoal, SavingsState, Transaction } from '@/types';
import {
  DEPOSIT_QUEST_AMOUNT,
  MANUAL_DEPOSIT_NAME,
  QUEST_REWARDS,
  type AsetaTab,
  type Merchant,
} from '@/lib/aseta';
import { Dashboard } from '@/components/aseta/dashboard';
import { DepositModal } from '@/components/aseta/deposit-modal';
import { BottomSheet } from '@/components/aseta/bottom-sheet';
import { LiquidateSheet, type ExecuteLiquidationInput, type ExecuteLiquidationResult } from '@/components/aseta/liquidate-sheet';
import { ReceiptSheet } from '@/components/aseta/receipt-sheet';
import WebDashboardShell from '@/components/web/web-dashboard-shell';
import MobileDashboardShell from '@/components/mobile/mobile-dashboard-shell';
import { isNativeTarget } from '@/lib/platform';

// Friendly replies once the daily greet limit is reached.
const PET_LINES_LIMIT = [
  'Aku udah kekenyangan sapa hari ini, deh!',
  'Batas sapa hari ini habis — tapi maskotmu tetap senang kok!',
  'Oke, cukup sapa buat hari ini. Yuk, tabung receh!',
] as const;

type ToastTone = 'success' | 'info' | 'error';

const TOAST_DOT: Record<ToastTone, string> = {
  success: 'bg-emerald-400',
  info: 'bg-gold',
  error: 'bg-danger',
};

let txIdCounter = 0;

/** Unique transaction id with a safe fallback when crypto.randomUUID is absent. */
function createTransactionId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the timestamp/counter fallback.
  }
  txIdCounter += 1;
  return `${Date.now().toString(36)}-${txIdCounter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Transaction creation lives at module scope so it stays free of React
// Compiler purity rules — it is only called from event handlers.
function buildTransaction(
  tx: Omit<Transaction, 'id' | 'timestamp' | 'date' | 'referenceId'>,
): Transaction {
  const id = createTransactionId();
  const now = new Date();
  const timestamp = now.toISOString();
  const date = now.toLocaleDateString('id-ID');
  const referenceId = referenceIdForTransaction({ id, timestamp, date });
  return { ...tx, id, referenceId, timestamp, date };
}

function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localDayKeyFromTimestamp(timestamp: string): string | null {
  const ts = Date.parse(timestamp);
  if (Number.isNaN(ts)) return null;
  return todayKey(new Date(ts));
}

function daysBetween(aKey: string, bKey: string): number {
  const a = new Date(`${aKey}T00:00:00`);
  const b = new Date(`${bKey}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

// Shared streak derivation for both round-up commits and manual deposits.
function nextStreak(prev: SavingsState, today: string): number {
  if (prev.lastActiveDate === today) return prev.streak;
  return prev.lastActiveDate && daysBetween(prev.lastActiveDate, today) === 1
    ? prev.streak + 1
    : 1;
}

/**
 * Adds new savings without breaking the 60/40 split or losing Rp1. When the
 * pockets already follow the canonical split of the total, the combined total
 * is re-split; after a single-pocket cash-out, the new amount is split itself.
 */
function addSavingsToPockets(gold: number, mutualFund: number, amount: number) {
  const canonical = splitGoldFund(gold + mutualFund);
  if (gold === canonical.gold && mutualFund === canonical.mutualFund) {
    return splitGoldFund(gold + mutualFund + amount);
  }
  const add = splitGoldFund(amount);
  return { gold: gold + add.gold, mutualFund: mutualFund + add.mutualFund };
}

// Resets only the daily accumulator and quests; persistent data is preserved.
function applyDailyReset(prev: SavingsState, today: string): SavingsState {
  return {
    ...prev,
    todaySavings: 0,
    quests: { ...INITIAL_STATE.quests, date: today },
  };
}

function persistLastActive(today: string) {
  safeStorageSet(LAST_ACTIVE_KEY, today);
}

interface UndoQrisInfo {
  tx: Transaction;
  goldDelta: number;
  fundDelta: number;
}

/** Undo is valid only when the newest row is an undoable QRIS round-up. */
function getUndoQrisInfo(prev: SavingsState): UndoQrisInfo | null {
  const latest = prev.history[0];
  if (!latest) return null;
  if (latest.direction === 'liquidation') return null;
  if (latest.merchantName === MANUAL_DEPOSIT_NAME) return null;
  const amount = Number.isFinite(latest.savingsAmount)
    ? Math.max(0, Math.floor(latest.savingsAmount))
    : 0;
  if (amount <= 0) return null;
  const fallback = splitGoldFund(amount);
  const goldDelta =
    typeof latest.goldAmount === 'number' && Number.isFinite(latest.goldAmount)
      ? Math.max(0, Math.floor(latest.goldAmount))
      : fallback.gold;
  const fundDelta =
    typeof latest.fundAmount === 'number' && Number.isFinite(latest.fundAmount)
      ? Math.max(0, Math.floor(latest.fundAmount))
      : amount - fallback.gold;
  if (goldDelta + fundDelta !== amount) return null;
  if (prev.goldBalance < goldDelta || prev.mutualFundBalance < fundDelta) return null;
  return { tx: latest, goldDelta, fundDelta };
}

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

export default function AsetaApp() {
  const isMounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const [state, setState] = useState<SavingsState>(() => {
    if (typeof window === 'undefined') return INITIAL_STATE;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return INITIAL_STATE;
      const parsed = JSON.parse(raw);
      return isValidSavingsState(parsed) ? normalizeState(parsed) : INITIAL_STATE;
    } catch {
      // Blocked storage / corrupt JSON → defaults, never a crash.
      return INITIAL_STATE;
    }
  });

  const [activeSection, setActiveSection] = useState<AsetaTab>('home');
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const [showResetModal, setShowResetModal] = useState<boolean>(false);
  const [showLiquidateModal, setShowLiquidateModal] = useState<boolean>(false);
  const [showDepositModal, setShowDepositModal] = useState<boolean>(false);
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  // Undo applies once per latest QRIS round-up; any newer action resets it.
  const [undoConsumed, setUndoConsumed] = useState(false);
  const navHistory = useRef<AsetaTab[]>([]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const petLineIndex = useRef<number>(0);
  const stateRef = useRef<SavingsState>(state);
  const actionLocks = useRef<Record<string, number>>({});
  const nativeReadyRef = useRef(true);
  const liquidateBackRef = useRef<(() => boolean) | null>(null);
  const lockedGoalBackRef = useRef<(() => boolean) | null>(null);
  const settingsBackRef = useRef<(() => boolean) | null>(null);
  const backStateRef = useRef({
    receiptOpen: false,
    liquidateOpen: false,
    depositOpen: false,
    resetOpen: false,
    active: 'home' as AsetaTab,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  /** Commits the next state to both the synchronous ref and React state. */
  function applyState(next: SavingsState) {
    stateRef.current = next;
    setState(next);
  }

  /** Returns false when the same action was already submitted milliseconds ago. */
  function tryLock(key: string, windowMs = 400): boolean {
    const now = Date.now();
    const last = actionLocks.current[key];
    if (last !== undefined && now >= last && now - last < windowMs) return false;
    actionLocks.current[key] = now;
    return true;
  }

  function showToast(message: string, tone: ToastTone = 'success') {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  /** Switch the active view — each tab renders a distinct page. */
  function handleNavigate(tab: AsetaTab) {
    if (tab !== activeSection) {
      navHistory.current = [...navHistory.current, activeSection].slice(-20);
      if (typeof window !== 'undefined') window.history.pushState({ asetaTab: tab }, '');
    }
    // Close any open sheet so body scroll always restores on tab switch.
    setReceiptTx(null);
    setShowLiquidateModal(false);
    setShowResetModal(false);
    setShowDepositModal(false);
    setActiveSection(tab);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /** E-wallet style Back: receipts first, then previous tab or Beranda. */
  function handleBack() {
    if (receiptTx) {
      setReceiptTx(null);
      return;
    }
    const target =
      navHistory.current.length > 0 ? navHistory.current[navHistory.current.length - 1] : 'home';
    navHistory.current = navHistory.current.slice(0, -1);
    if (typeof window !== 'undefined') {
      window.history.replaceState({ asetaTab: target }, '');
    }
    setActiveSection(target);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // Keep browser Back/Forward entries in sync with the active dashboard tab.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.history.replaceState({ asetaTab: 'home' }, '');
    function onPopState(event: PopStateEvent) {
      const raw = (event.state as { asetaTab?: string } | null)?.asetaTab;
      const tab: AsetaTab =
        raw === 'scan' || raw === 'history' || raw === 'evolve' || raw === 'settings'
          ? raw
          : 'home';
      navHistory.current = [];
      setReceiptTx(null);
      setShowLiquidateModal(false);
      setShowResetModal(false);
      setShowDepositModal(false);
      setActiveSection(tab);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Best-effort Preferences restore when localStorage is empty. The native
  // shell itself boots from the root layout so it also runs on the landing page.
  useEffect(() => {
    if (!isNativePlatform()) return;
    // Hold localStorage writes until the Preferences read settles so an empty
    // WebView cannot overwrite the backed-up state with INITIAL_STATE.
    nativeReadyRef.current = false;
    let cancelled = false;
    void (async () => {
      let hasLocal = false;
      let restoreFailed = false;
      try {
        try {
          hasLocal = localStorage.getItem(STORAGE_KEY) !== null;
        } catch {
          hasLocal = false;
        }
        if (!hasLocal) {
          const restored = await restoreStateFromPreferencesDetailed();
          if (!restored.ok) {
            // A timed-out read must not let the initial empty state overwrite
            // a potentially newer native Preferences backup.
            restoreFailed = true;
          } else if (restored.value && !cancelled) {
            try {
              const validated = validateImportedState(JSON.parse(restored.value));
              if (validated.ok) {
                applyState(validated.state);
                setUndoConsumed(false);
              }
            } catch {
              // Corrupt backup payload — keep the initial state.
            }
          }
        }
      } catch {
        restoreFailed = true;
      } finally {
        if (!cancelled) {
          nativeReadyRef.current = true;
          if (!(restoreFailed && !hasLocal)) {
            try {
              const serialized = JSON.stringify(stateRef.current);
              if (safeStorageSet(STORAGE_KEY, serialized)) {
                void mirrorStateToPreferences(serialized);
              }
            } catch {
              // Storage failures must never break the rendered dashboard.
            }
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The dark Scan QRIS viewfinder uses light system-bar icons; all other tabs
  // are light surfaces with dark icons.
  useEffect(() => {
    void setNativeSystemBarsStyle(activeSection === 'scan' ? 'dark' : 'light');
  }, [activeSection]);

  // Keep the native back handler pointed at the latest sheet/tab state.
  useEffect(() => {
    backStateRef.current = {
      receiptOpen: receiptTx !== null,
      liquidateOpen: showLiquidateModal,
      depositOpen: showDepositModal,
      resetOpen: showResetModal,
      active: activeSection,
    };
  }, [receiptTx, showLiquidateModal, showDepositModal, showResetModal, activeSection]);

  // Single Android hardware-back listener following the e-wallet hierarchy.
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let disposed = false;
    void registerAndroidBackButton(() => {
      const current = backStateRef.current;
      if (current.receiptOpen) {
        setReceiptTx(null);
        return true;
      }
      if (current.liquidateOpen) {
        if (liquidateBackRef.current) return liquidateBackRef.current();
        setShowLiquidateModal(false);
        return true;
      }
      if (current.depositOpen) {
        setShowDepositModal(false);
        return true;
      }
      if (current.resetOpen) {
        setShowResetModal(false);
        return true;
      }
      if (current.active === 'home' && lockedGoalBackRef.current?.()) return true;
      if (current.active === 'settings' && settingsBackRef.current?.()) return true;
      if (current.active !== 'home') {
        navHistory.current = [];
        if (typeof window !== 'undefined') {
          window.history.replaceState({ asetaTab: 'home' }, '');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        setActiveSection('home');
        return true;
      }
      // Unhandled on Beranda: let lib/native.ts call App.exitApp().
      return false;
    }).then(remove => {
      if (disposed) remove();
      else cleanup = remove;
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  /** Mascot tap — progress for the greet quest, with a gentle daily limit. */
  function handleMascotTap() {
    const today = todayKey();
    const prev = stateRef.current;
    const base = prev.quests.date === today ? prev : applyDailyReset(prev, today);
    const questsToday = base.quests;
    const tapsUsed = Math.min(questsToday.greetCount, GREET_TAP_TARGET);
    if (tapsUsed >= GREET_TAP_TARGET) {
      playLimitSound();
      showToast(PET_LINES_LIMIT[petLineIndex.current % PET_LINES_LIMIT.length], 'info');
      petLineIndex.current += 1;
      return;
    }
    playTapSound();
    petLineIndex.current += 1;
    applyState({
      ...base,
      quests: {
        ...questsToday,
        greetCount: Math.min(questsToday.greetCount + 1, GREET_TAP_TARGET),
      },
    });
  }

  const saveState = useCallback(() => {
    if (!nativeReadyRef.current) return;
    const serialized = JSON.stringify(state);
    const ok = safeStorageSet(STORAGE_KEY, serialized);
    if (!ok) {
      console.warn('Failed to save state');
      return;
    }
    void mirrorStateToPreferences(serialized);
  }, [state]);

  useEffect(() => {
    saveState();
  }, [state, saveState]);

  // Daily auto-reset keyed by `aseta_last_active_date` (client-only, safe).
  useEffect(() => {
    if (!isMounted) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      const todayStr = todayKey();
      let storedDate: string | null = null;
      try {
        storedDate = localStorage.getItem(LAST_ACTIVE_KEY);
      } catch {
        storedDate = null;
      }
      if (storedDate !== todayStr) {
        applyState(applyDailyReset(stateRef.current, todayStr));
        persistLastActive(todayStr);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isMounted]);

  // Core round-up transaction: add assets, debit the wallet, streak, quest & growth.
  function commitSavings(merchant: string, originalAmount: number): boolean {
    const roundUp = calculateRoundUp(originalAmount);
    if (roundUp <= 0) {
      showToast('Nominal sudah kelipatan Rp5.000 — tidak ada receh untuk ditabung.', 'error');
      return false;
    }
    const prev = stateRef.current;
    if (prev.todaySavings + roundUp > prev.dailyCap) {
      showToast(`Batas harian Rp${prev.dailyCap.toLocaleString('id-ID')} terlampaui. Besok lagi ya!`, 'error');
      return false;
    }
    if (roundUp > prev.walletBalance) {
      showToast('Saldo dompet tidak cukup untuk menutup round-up ini.', 'error');
      return false;
    }
    if (!tryLock('pay')) return false;
    const today = todayKey();
    persistLastActive(today);
    const prevLevel = getMascotLevel(prev.totalXp).level;
    const nextTotalXp = prev.totalXp + roundUp;
    const nextLevel = getMascotLevel(nextTotalXp).level;
    const pockets = addSavingsToPockets(prev.goldBalance, prev.mutualFundBalance, roundUp);
    const nextBalance = pockets.gold + pockets.mutualFund;
    const tx = buildTransaction({
      merchantName: merchant,
      originalAmount,
      roundedAmount: originalAmount + roundUp,
      savingsAmount: roundUp,
      goldAmount: pockets.gold - prev.goldBalance,
      fundAmount: pockets.mutualFund - prev.mutualFundBalance,
    });

    const freshDay = prev.quests.date !== today;
    const quests = freshDay ? { ...INITIAL_STATE.quests, date: today } : prev.quests;
    const next: SavingsState = {
      ...prev,
      balance: nextBalance,
      goldBalance: pockets.gold,
      mutualFundBalance: pockets.mutualFund,
      totalXp: nextTotalXp,
      todaySavings: (freshDay ? 0 : prev.todaySavings) + roundUp,
      walletBalance: prev.walletBalance - roundUp,
      streak: nextStreak(prev, today),
      lastActiveDate: today,
      quests: { ...quests, date: today, qrisDone: true },
      growth: [...prev.growth, nextBalance].slice(-7),
      history: [tx, ...prev.history].slice(0, 50),
    };
    applyState(next);
    setUndoConsumed(false);
    void triggerHaptic('success');

    playCoinSound();
    if (nextLevel > prevLevel) {
      playLevelUpSound();
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      showToast(`Level ${nextLevel}! ${getMascotLevel(nextTotalXp).name} menetas!`);
    } else {
      const qrisMissionReady = !quests.qrisDone;
      showToast(
        qrisMissionReady
          ? `Berhasil! +Rp${roundUp.toLocaleString('id-ID')} — misi ☕ siap diklaim di tab Evolusi`
          : `Berhasil! Tabungan +Rp${roundUp.toLocaleString('id-ID')}`,
      );
    }
    return true;
  }

  function handlePayMerchant(merchant: Merchant): boolean {
    return commitSavings(merchant.name, merchant.price);
  }

  function handleManualPay(amount: number): boolean {
    return commitSavings('Transaksi Manual', amount);
  }

  /** Undo the newest QRIS round-up, restoring pockets, wallet and XP safely. */
  function handleUndoQris() {
    const prev = stateRef.current;
    const info = getUndoQrisInfo(prev);
    if (!info) {
      showToast('Transaksi terakhir tidak bisa dibatalkan.', 'error');
      return;
    }
    if (!tryLock('undo-qris')) return;
    const { tx, goldDelta, fundDelta } = info;
    const today = todayKey();
    const nextGold = prev.goldBalance - goldDelta;
    const nextFund = prev.mutualFundBalance - fundDelta;
    const nextBalance = nextGold + nextFund;
    const txDay = localDayKeyFromTimestamp(tx.timestamp);
    const sameDay = txDay === today;
    const nextTodaySavings = sameDay
      ? Math.max(0, prev.todaySavings - tx.savingsAmount)
      : prev.todaySavings;
    const remainingHistory = prev.history.slice(1);
    const hasAnotherQrisToday = remainingHistory.some(
      item =>
        item.direction !== 'liquidation' &&
        item.merchantName !== MANUAL_DEPOSIT_NAME &&
        localDayKeyFromTimestamp(item.timestamp) === today,
    );
    const quests =
      prev.quests.date === today
        ? {
            ...prev.quests,
            qrisDone: prev.quests.qrisClaimed ? prev.quests.qrisDone : hasAnotherQrisToday,
          }
        : prev.quests;
    // The newest snapshot was appended by this transaction; drop it instead of
    // appending a duplicate of the restored balance.
    const nextGrowth =
      prev.growth.length > 0 && prev.growth[prev.growth.length - 1] === prev.balance
        ? prev.growth.slice(0, -1)
        : prev.growth;
    applyState({
      ...prev,
      balance: nextBalance,
      goldBalance: nextGold,
      mutualFundBalance: nextFund,
      totalXp: Math.max(0, prev.totalXp - tx.savingsAmount),
      todaySavings: nextTodaySavings,
      walletBalance: prev.walletBalance + tx.savingsAmount,
      growth: nextGrowth,
      history: remainingHistory,
      quests,
    });
    setUndoConsumed(true);
    showToast(`QRIS dibatalkan — Rp${formatRupiah(tx.savingsAmount)} kembali ke Dompet.`);
  }

  /** Manual deposit: debits the wallet and advances the deposit quest. */
  function handleManualDeposit(amount: number | string = DEPOSIT_QUEST_AMOUNT): boolean {
    const trimmed = typeof amount === 'string' ? amount.trim() : '';
    const nominal =
      typeof amount === 'string'
        ? /^\d+$/.test(trimmed)
          ? Number(trimmed)
          : 0
        : Math.floor(amount);
    if (!Number.isFinite(nominal) || nominal <= 0) {
      showToast('Masukkan nominal setor yang valid.', 'error');
      return false;
    }
    const prev = stateRef.current;
    if (prev.todaySavings + nominal > prev.dailyCap) {
      showToast(`Batas harian Rp${formatRupiah(prev.dailyCap)} terlampaui. Besok lagi ya!`, 'error');
      return false;
    }
    if (nominal > prev.walletBalance) {
      showToast('Saldo dompet tidak cukup untuk setor manual.', 'error');
      return false;
    }
    if (!tryLock('deposit')) return false;
    const today = todayKey();
    persistLastActive(today);
    const pockets = addSavingsToPockets(prev.goldBalance, prev.mutualFundBalance, nominal);
    const nextBalance = pockets.gold + pockets.mutualFund;
    const tx = buildTransaction({
      merchantName: MANUAL_DEPOSIT_NAME,
      originalAmount: nominal,
      roundedAmount: nominal,
      savingsAmount: nominal,
      goldAmount: pockets.gold - prev.goldBalance,
      fundAmount: pockets.mutualFund - prev.mutualFundBalance,
    });
    const freshDay = prev.quests.date !== today;
    const quests = freshDay ? { ...INITIAL_STATE.quests, date: today } : prev.quests;
    const nextLevel = getMascotLevel(prev.totalXp + nominal).level;
    const prevLevel = getMascotLevel(prev.totalXp).level;
    applyState({
      ...prev,
      balance: nextBalance,
      goldBalance: pockets.gold,
      mutualFundBalance: pockets.mutualFund,
      totalXp: prev.totalXp + nominal,
      todaySavings: (freshDay ? 0 : prev.todaySavings) + nominal,
      walletBalance: prev.walletBalance - nominal,
      streak: nextStreak(prev, today),
      lastActiveDate: today,
      quests: { ...quests, date: today },
      growth: [...prev.growth, nextBalance].slice(-7),
      history: [tx, ...prev.history].slice(0, 50),
    });
    setUndoConsumed(false);
    void triggerHaptic('success');
    playCoinSound();
    if (nextLevel > prevLevel) {
      playLevelUpSound();
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
    }
    showToast(`Setor berhasil! +${formatRupiah(nominal)} masuk portofolio.`);
    return true;
  }

  /** Daily quest reward — adds XP only, never Rupiah to the portfolio. */
  function claimQuest(kind: 'qris' | 'deposit' | 'greet') {
    const today = todayKey();
    const xpReward = QUEST_REWARDS[kind];
    const prev = stateRef.current;
    const freshDay = prev.quests.date !== today;
    const base = freshDay ? applyDailyReset(prev, today) : prev;
    const quests = base.quests;
    const done =
      kind === 'qris' ? quests.qrisDone
      : kind === 'deposit' ? base.todaySavings >= DEPOSIT_QUEST_AMOUNT
      : quests.greetCount >= GREET_TAP_TARGET;
    const claimed =
      kind === 'qris' ? quests.qrisClaimed
      : kind === 'deposit' ? quests.depositClaimed
      : quests.greetClaimed;
    // Invalid or already-claimed quests are silent no-ops.
    if (!done || claimed) return;
    if (!tryLock(`claim-${kind}`)) return;
    const prevLevel = getMascotLevel(base.totalXp).level;
    const nextTotalXp = base.totalXp + xpReward;
    const nextLevel = getMascotLevel(nextTotalXp).level;
    applyState({
      ...base,
      totalXp: nextTotalXp,
      quests: {
        ...quests,
        date: today,
        qrisClaimed: kind === 'qris' ? true : quests.qrisClaimed,
        depositClaimed: kind === 'deposit' ? true : quests.depositClaimed,
        greetClaimed: kind === 'greet' ? true : quests.greetClaimed,
      },
    });
    void triggerHaptic('success');
    playCoinSound();
    if (nextLevel > prevLevel) playLevelUpSound();
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    showToast(`Misi selesai! +${xpReward} XP untuk Aseta`);
  }

  /**
   * Final liquidation execution called by the review/PIN sheet. Always
   * re-reads the latest state from `stateRef` so stale steps can never
   * overdraw a pocket, and leaves `totalXp` untouched.
   */
  function executeLiquidation(input: ExecuteLiquidationInput): ExecuteLiquidationResult {
    const amount = Math.floor(input.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return { ok: false, error: 'Masukkan nominal pencairan yang valid.' };
    }
    const bank = sanitizeBankName(input.bankOrWallet);
    const account = sanitizeAccountNumber(input.accountNumber);
    if (!bank) {
      return { ok: false, error: 'Nama bank atau e-wallet tujuan wajib diisi.' };
    }
    if (account.length < 4) {
      return { ok: false, error: 'Nomor rekening/HP tujuan minimal 4 digit.' };
    }
    const prev = stateRef.current;
    const available =
      input.target === 'gold'
        ? prev.goldBalance
        : input.target === 'reksadana'
          ? prev.mutualFundBalance
          : prev.balance;
    if (available <= 0) {
      return { ok: false, error: 'Belum ada aset untuk dicairkan pada pilihan ini.' };
    }
    if (amount > available) {
      return { ok: false, error: `Maksimal Rp${formatRupiah(available)} untuk pilihan ini.` };
    }
    const split = computeLiquidationSplit({
      target: input.target,
      amount,
      goldBalance: prev.goldBalance,
      mutualFundBalance: prev.mutualFundBalance,
    });
    if (!split.ok) {
      return { ok: false, error: 'Saldo kantong tidak mencukupi untuk nominal ini.' };
    }
    if (!tryLock('liquidate')) {
      return { ok: false, error: 'Pencairan sedang diproses.' };
    }
    const asset =
      input.target === 'gold' ? 'gold' : input.target === 'reksadana' ? 'fund' : 'both';
    const masked = maskAccountNumber(account);
    const destinationLabel = `${bank} ${masked}`;
    const tx = buildTransaction({
      merchantName:
        asset === 'gold'
          ? 'Cairkan Emas Digital'
          : asset === 'fund'
            ? 'Cairkan Reksadana'
            : 'Cairkan Aset',
      originalAmount: amount,
      roundedAmount: amount,
      savingsAmount: amount,
      direction: 'liquidation',
      asset,
      goldAmount: split.goldOut,
      fundAmount: split.fundOut,
      destinationLabel,
      bankOrWallet: bank,
      maskedAccount: masked,
    });
    const gold = prev.goldBalance - split.goldOut;
    const mutualFund = prev.mutualFundBalance - split.fundOut;
    const nextBalance = gold + mutualFund;
    let payoutDestinations = prev.payoutDestinations ?? [];
    if (input.saveDestination) {
      const exists = payoutDestinations.some(
        dest =>
          dest.bankOrWallet.toLowerCase() === bank.toLowerCase() &&
          dest.accountNumber === account,
      );
      if (!exists && payoutDestinations.length < 20) {
        payoutDestinations = [
          ...payoutDestinations,
          {
            id: `dest-${deterministicHash(`${bank.toLowerCase()}|${account}`)}`,
            bankOrWallet: bank,
            accountNumber: account,
            createdAt: new Date().toISOString(),
          } satisfies PayoutDestination,
        ];
      }
    }
    applyState({
      ...prev,
      balance: nextBalance,
      goldBalance: gold,
      mutualFundBalance: mutualFund,
      walletBalance: prev.walletBalance + amount,
      payoutDestinations,
      growth: [...prev.growth, nextBalance].slice(-7),
      history: [tx, ...prev.history].slice(0, 50),
    });
    setUndoConsumed(false);
    void triggerHaptic('success');
    playCoinSound();
    return { ok: true, tx };
  }

  function handleOpenLiquidate() {
    setShowLiquidateModal(true);
  }

  function handleSaveDailyCap(value: number) {
    const safe = clampDailyCap(value);
    applyState({ ...stateRef.current, dailyCap: safe });
    showToast(`Batas harian diperbarui: Rp${formatRupiah(safe)}`);
  }

  function handleUpdateGoal(patch: Partial<SavingsGoal>) {
    const prev = stateRef.current;
    if (!prev.goal) return;
    const base = prev.goal;
    const name =
      patch.name !== undefined
        ? patch.name.trim().slice(0, MAX_GOAL_NAME_LENGTH) || base.name
        : base.name;
    const target = patch.target !== undefined ? clampGoalTarget(patch.target) : base.target;
    const locked = patch.locked !== undefined ? patch.locked : base.locked;
    applyState({ ...prev, goal: { name, target, locked } });
  }

  function handleDeleteGoal() {
    const prev = stateRef.current;
    applyState({ ...prev, goal: null });
  }

  function handleCreateGoal(draft: { name: string; target: number }) {
    const prev = stateRef.current;
    const name = draft.name.trim().slice(0, MAX_GOAL_NAME_LENGTH);
    const target = Math.min(MAX_GOAL_TARGET, Math.floor(draft.target));
    if (!name || !Number.isFinite(target) || target <= 0) return;
    applyState({ ...prev, goal: { name, target, locked: false } });
  }

  function handleSetPin(hash: string, algo: string) {
    applyState({
      ...stateRef.current,
      pinConfig: { enabled: true, hash, algo },
    });
    showToast('PIN transaksi diaktifkan.');
  }

  function handleDisablePin() {
    applyState({ ...stateRef.current, pinConfig: { enabled: false } });
    showToast('PIN transaksi dinonaktifkan.');
  }

  async function verifyPinForAction(pin: string): Promise<boolean> {
    return verifyPinHash(pin, stateRef.current.pinConfig);
  }

  function handleAddDestination(
    bankRaw: string,
    accountRaw: string,
  ): { ok: true; id: string } | { ok: false; error: string } {
    const bank = sanitizeBankName(bankRaw);
    const account = sanitizeAccountNumber(accountRaw);
    if (!bank) return { ok: false, error: 'Nama bank atau e-wallet wajib diisi.' };
    if (account.length < 4) {
      return { ok: false, error: 'Nomor rekening/HP minimal 4 digit.' };
    }
    const prev = stateRef.current;
    const list = prev.payoutDestinations ?? [];
    if (
      list.some(
        dest =>
          dest.bankOrWallet.toLowerCase() === bank.toLowerCase() &&
          dest.accountNumber === account,
      )
    ) {
      return { ok: false, error: 'Rekening ini sudah tersimpan.' };
    }
    if (list.length >= 20) {
      return { ok: false, error: 'Maksimal 20 rekening tersimpan.' };
    }
    const id = `dest-${deterministicHash(`${bank.toLowerCase()}|${account}`)}`;
    if (list.some(dest => dest.id === id)) {
      return { ok: false, error: 'Rekening ini sudah tersimpan.' };
    }
    applyState({
      ...prev,
      payoutDestinations: [
        ...list,
        {
          id,
          bankOrWallet: bank,
          accountNumber: account,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    return { ok: true, id };
  }

  function handleDeleteDestination(id: string) {
    const prev = stateRef.current;
    applyState({
      ...prev,
      payoutDestinations: (prev.payoutDestinations ?? []).filter(dest => dest.id !== id),
    });
  }

  function handleExportJson(): boolean {
    return downloadTextFile(
      `aseta-backup-${todayKey()}.json`,
      exportStateJson(stateRef.current),
      'application/json',
    );
  }

  function handleExportCsv(): boolean {
    return downloadTextFile(
      `aseta-riwayat-${todayKey()}.csv`,
      buildHistoryCsv(stateRef.current.history),
      'text/csv;charset=utf-8',
    );
  }

  function handleImportJson(
    text: string,
    byteLength: number,
  ): { ok: true } | { ok: false; error: string } {
    const result = parseImportedState(text, byteLength);
    if (!result.ok) return { ok: false, error: result.error };
    applyState(result.state);
    setUndoConsumed(false);
    actionLocks.current = {};
    persistLastActive(todayKey());
    return { ok: true };
  }

  function handleReset() {
    const today = todayKey();
    persistLastActive(today);
    applyState({
      ...INITIAL_STATE,
      history: [],
      growth: [],
      payoutDestinations: [],
      pinConfig: { enabled: false },
      quests: { ...INITIAL_STATE.quests, date: today },
    });
    actionLocks.current = {};
    navHistory.current = [];
    setUndoConsumed(false);
    setActiveSection('home');
    setShowResetModal(false);
    setShowLiquidateModal(false);
    setShowDepositModal(false);
    setReceiptTx(null);
    if (typeof window !== 'undefined') {
      window.history.replaceState({ asetaTab: 'home' }, '');
    }
    showToast('Semua data berhasil direset.');
  }

  // Server and first client render both see INITIAL_STATE → no hydration mismatch.
  const viewState = isMounted ? state : INITIAL_STATE;
  const canUndoQris = !undoConsumed && getUndoQrisInfo(viewState) !== null;
  const nativeTarget = isNativeTarget();
  const Shell = nativeTarget ? MobileDashboardShell : WebDashboardShell;

  return (
    <MotionConfig reducedMotion="user">
      <Shell>
      <Dashboard
        variant={nativeTarget ? 'mobile' : 'web'}
        state={viewState}
        active={activeSection}
        onNavigate={handleNavigate}
        onBack={handleBack}
        onPay={handlePayMerchant}
        onManualPay={handleManualPay}
        onDeposit={() => setShowDepositModal(true)}
        onClaimMission={claimQuest}
        onMascotTap={handleMascotTap}
        onUpdateGoal={handleUpdateGoal}
        onDeleteGoal={handleDeleteGoal}
        onCreateGoal={handleCreateGoal}
        onLiquidate={handleOpenLiquidate}
        onSaveDailyCap={handleSaveDailyCap}
        onReset={() => setShowResetModal(true)}
        onShowReceipt={tx => setReceiptTx(tx)}
        onUndoQris={handleUndoQris}
        canUndoQris={canUndoQris}
        verifyPin={verifyPinForAction}
        onSetPin={handleSetPin}
        onDisablePin={handleDisablePin}
        onAddDestination={handleAddDestination}
        onDeleteDestination={handleDeleteDestination}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onExportCsv={handleExportCsv}
        lockedGoalBackRef={lockedGoalBackRef}
        settingsBackRef={settingsBackRef}
      />

      <AnimatePresence>
        {showDepositModal && (
          <DepositModal
            walletBalance={viewState.walletBalance}
            remainingCap={Math.max(0, viewState.dailyCap - viewState.todaySavings)}
            onClose={() => setShowDepositModal(false)}
            onSubmit={handleManualDeposit}
          />
        )}
      </AnimatePresence>

      {/* ===== Bottom sheet: Pencairan Aset (detail → review → PIN → success) ===== */}
      <AnimatePresence>
        {showLiquidateModal && (
          <LiquidateSheet
            key="liquidate"
            state={viewState}
            destinations={viewState.payoutDestinations ?? []}
            pinEnabled={viewState.pinConfig?.enabled === true}
            onClose={() => setShowLiquidateModal(false)}
            onExecute={executeLiquidation}
            verifyPin={verifyPinForAction}
            onShowReceipt={(tx) => {
              setShowLiquidateModal(false);
              setReceiptTx(tx);
            }}
            backHandlerRef={liquidateBackRef}
          />
        )}
      </AnimatePresence>

      {/* ===== Bottom sheet: Receipt detail ===== */}
      <AnimatePresence>
        {receiptTx && (
          <ReceiptSheet key={receiptTx.id} tx={receiptTx} onClose={() => setReceiptTx(null)} />
        )}
      </AnimatePresence>

      {/* ===== Toast — shared by every action in the connected view ===== */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={`${toast.tone}-${toast.message}`}
            role="status"
            aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className="safe-toast-top fixed left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-[13px] font-medium text-white"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${TOAST_DOT[toast.tone]}`} aria-hidden />
            <span className="min-w-0 break-words text-left">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== Bottom sheet: Reset Data ===== */}
      <AnimatePresence>
        {showResetModal && (
          <BottomSheet
            key="reset-sheet"
            onClose={() => setShowResetModal(false)}
            label="Konfirmasi reset data"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                  <RotateCcw className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <h2 className="text-base font-semibold text-ink">Reset semua data?</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                aria-label="Tutup"
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <X className="size-4" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Tabungan, XP, streak, misi, rekening tersimpan, PIN, dan riwayat akan dihapus
              permanen. Saldo dompet kembali ke Rp2.500.000.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="h-12 flex-1 rounded-xl border border-hairline bg-surface px-4 text-sm font-medium text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="h-12 flex-1 rounded-xl bg-danger px-4 text-sm font-semibold text-white transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Ya, Reset
              </button>
            </div>
          </BottomSheet>
        )}
      </AnimatePresence>
      </Shell>
    </MotionConfig>
  );
}
