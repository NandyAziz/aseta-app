'use client';

import { useState, useSyncExternalStore, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  calculateRoundUp,
  clampDailyCap,
  clampGoalTarget,
  DEFAULT_GOAL_NAME,
  DEFAULT_GOAL_TARGET,
  formatRupiah,
  getMascotLevel,
  GREET_TAP_TARGET,
  MAX_GOAL_NAME_LENGTH,
} from '@/utils/aseta';
import { playCoinSound, playLevelUpSound, playLimitSound, playTapSound } from '@/utils/sound';
import type { SavingsGoal, SavingsState, Transaction } from '@/types';
import { DEPOSIT_QUEST_AMOUNT, QUEST_REWARDS, type AsetaTab, type Merchant } from '@/lib/aseta';
import { Dashboard } from '@/components/aseta/dashboard';

const STORAGE_KEY = 'aseta-savings-state';
const LAST_ACTIVE_KEY = 'aseta_last_active_date';
const DEFAULT_WALLET_BALANCE = 2500000;

const INITIAL_STATE: SavingsState = {
  balance: 0,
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
  goal: {
    name: DEFAULT_GOAL_NAME,
    target: DEFAULT_GOAL_TARGET,
    locked: true,
  },
};

// Friendly replies once the daily greet limit is reached.
const PET_LINES_LIMIT = [
  'Aku udah kekenjangan sapa hari ini, deh! 😴',
  'Batas sapa hari ini habis — tapi maskotmu tetap senang kok!',
  'Oke, cukup sapa buat hari ini. Yuk, tabung receh! 🐉',
] as const;

type ToastTone = 'success' | 'info' | 'error';

const TOAST_DOT: Record<ToastTone, string> = {
  success: 'bg-emerald-400',
  info: 'bg-gold',
  error: 'bg-danger',
};

function isValidSavingsState(obj: unknown): obj is SavingsState {
  if (typeof obj !== 'object' || obj === null) return false;
  const s = obj as Partial<SavingsState>;
  return (
    typeof s.balance === 'number' &&
    typeof s.dailyCap === 'number' &&
    typeof s.todaySavings === 'number' &&
    Array.isArray(s.history)
  );
}

// Transaction creation lives at module scope so it stays free of React
// Compiler purity rules — it is only called from event handlers.
function buildTransaction(tx: Omit<Transaction, 'id' | 'timestamp' | 'date'>): Transaction {
  return {
    ...tx,
    id: Date.now().toString(),
    timestamp: new Date().toISOString(),
    date: new Date().toLocaleDateString('id-ID'),
  };
}

function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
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
  try {
    localStorage.setItem(LAST_ACTIVE_KEY, today);
  } catch {
    /* localStorage unavailable — in-memory state is good enough */
  }
}

function normalizeState(parsed: SavingsState): SavingsState {
  return {
    ...INITIAL_STATE,
    ...parsed,
    balance: Math.max(0, num(parsed.balance, 0)),
    dailyCap: clampDailyCap(num(parsed.dailyCap, INITIAL_STATE.dailyCap)),
    todaySavings: Math.max(0, num(parsed.todaySavings, 0)),
    walletBalance: Math.max(0, num(parsed.walletBalance, DEFAULT_WALLET_BALANCE)),
    quests: { ...INITIAL_STATE.quests, ...(parsed.quests ?? {}) },
    growth: Array.isArray(parsed.growth)
      ? parsed.growth.map((v) => Math.max(0, num(v, 0))).slice(-7)
      : [],
    history: Array.isArray(parsed.history) ? parsed.history : [],
    streak: Math.max(0, Math.floor(num(parsed.streak, 0))),
    lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : '',
    goal: normalizeGoal(parsed.goal),
  };
}

/** Heals the persisted "Kantong Tujuan" from old or corrupt saves. */
function normalizeGoal(value: unknown): SavingsGoal {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Partial<SavingsGoal>;
  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, MAX_GOAL_NAME_LENGTH)
      : DEFAULT_GOAL_NAME;
  const target =
    typeof raw.target === 'number' && Number.isFinite(raw.target)
      ? clampGoalTarget(raw.target)
      : DEFAULT_GOAL_TARGET;
  return {
    name,
    target,
    locked: typeof raw.locked === 'boolean' ? raw.locked : true,
  };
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
  const [liquidateTarget, setLiquidateTarget] = useState<'gold' | 'reksadana' | 'all'>('gold');
  const [liquidateAmount, setLiquidateAmount] = useState<string>('');

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const petLineIndex = useRef<number>(0);

  function showToast(message: string, tone: ToastTone = 'success') {
    setToast({ message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  /** Switch the active view — each tab renders a distinct page. */
  function handleNavigate(tab: AsetaTab) {
    setActiveSection(tab);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /** Mascot tap — progress for the greet quest, with a gentle daily limit. */
  function handleMascotTap() {
    const today = todayKey();
    const questsToday =
      state.quests.date === today ? state.quests : { ...INITIAL_STATE.quests, date: today };
    const tapsUsed = Math.min(questsToday.greetCount, GREET_TAP_TARGET);
    if (tapsUsed >= GREET_TAP_TARGET) {
      playLimitSound();
      showToast(PET_LINES_LIMIT[petLineIndex.current % PET_LINES_LIMIT.length], 'info');
      petLineIndex.current += 1;
      return;
    }
    playTapSound();
    petLineIndex.current += 1;
    setState(prev => {
      const quests = prev.quests.date === today ? prev.quests : { ...INITIAL_STATE.quests, date: today };
      return {
        ...prev,
        quests: { ...quests, greetCount: Math.min(quests.greetCount + 1, GREET_TAP_TARGET) },
      };
    });
  }

  const saveState = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save state', e);
    }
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
      const todayStr = new Date().toLocaleDateString('en-CA');
      let storedDate: string | null = null;
      try {
        storedDate = localStorage.getItem(LAST_ACTIVE_KEY);
      } catch {
        storedDate = null;
      }
      if (storedDate !== todayStr) {
        setState(prev => applyDailyReset(prev, todayStr));
        try {
          localStorage.setItem(LAST_ACTIVE_KEY, todayStr);
        } catch {
          /* localStorage unavailable — state is still reset in memory */
        }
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
    if (state.todaySavings + roundUp > state.dailyCap) {
      showToast(`Batas harian Rp${state.dailyCap.toLocaleString('id-ID')} terlampaui. Besok lagi ya!`, 'error');
      return false;
    }
    if (roundUp > state.walletBalance) {
      showToast('Saldo dompet tidak cukup untuk menutup round-up ini.', 'error');
      return false;
    }
    const today = todayKey();
    persistLastActive(today);
    const prevLevel = getMascotLevel(state.balance).level;
    const nextBalance = state.balance + roundUp;
    const nextLevel = getMascotLevel(nextBalance).level;
    const tx = buildTransaction({
      merchantName: merchant,
      originalAmount,
      roundedAmount: originalAmount + roundUp,
      savingsAmount: roundUp,
    });

    setState(prev => {
      const freshDay = prev.quests.date !== today;
      const quests = freshDay ? { ...INITIAL_STATE.quests, date: today } : prev.quests;
      return {
        ...prev,
        balance: prev.balance + roundUp,
        todaySavings: (freshDay ? 0 : prev.todaySavings) + roundUp,
        walletBalance: prev.walletBalance - roundUp,
        streak: nextStreak(prev, today),
        lastActiveDate: today,
        quests: { ...quests, date: today, qrisDone: true },
        growth: [...prev.growth, prev.balance + roundUp].slice(-7),
        history: [tx, ...prev.history].slice(0, 50),
      };
    });

    playCoinSound();
    if (nextLevel > prevLevel) {
      playLevelUpSound();
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      showToast(`Level ${nextLevel}! ${getMascotLevel(nextBalance).name} menetas!`);
    } else {
      const qrisMissionReady = !state.quests.qrisDone;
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

  /** Manual deposit: debits the wallet and advances the deposit quest. */
  function handleManualDeposit() {
    const amount = DEPOSIT_QUEST_AMOUNT;
    if (state.todaySavings + amount > state.dailyCap) {
      showToast(`Batas harian Rp${formatRupiah(state.dailyCap)} terlampaui. Besok lagi ya!`, 'error');
      return;
    }
    if (amount > state.walletBalance) {
      showToast('Saldo dompet tidak cukup untuk setor manual.', 'error');
      return;
    }
    const today = todayKey();
    persistLastActive(today);
    const tx = buildTransaction({
      merchantName: 'Setor Manual',
      originalAmount: amount,
      roundedAmount: amount,
      savingsAmount: amount,
    });
    setState(prev => {
      const quests = prev.quests.date === today ? prev.quests : { ...INITIAL_STATE.quests, date: today };
      return {
        ...prev,
        balance: prev.balance + amount,
        todaySavings: (quests.date === prev.quests.date ? prev.todaySavings : 0) + amount,
        walletBalance: prev.walletBalance - amount,
        streak: nextStreak(prev, today),
        lastActiveDate: today,
        quests: { ...quests, date: today },
        growth: [...prev.growth, prev.balance + amount].slice(-7),
        history: [tx, ...prev.history].slice(0, 50),
      };
    });
    playCoinSound();
    showToast(`Setor berhasil! +${formatRupiah(amount)} masuk portofolio.`);
  }

  /** Daily quest reward — increases balance, which is the mascot's XP. */
  function claimQuest(kind: 'qris' | 'deposit' | 'greet') {
    const today = todayKey();
    const xpReward = QUEST_REWARDS[kind];
    setState(prev => {
      const freshDay = prev.quests.date !== today;
      const quests = freshDay ? { ...INITIAL_STATE.quests, date: today } : prev.quests;
      const done =
        kind === 'qris' ? quests.qrisDone
        : kind === 'deposit' ? prev.todaySavings >= DEPOSIT_QUEST_AMOUNT
        : quests.greetCount >= GREET_TAP_TARGET;
      const claimed =
        kind === 'qris' ? quests.qrisClaimed
        : kind === 'deposit' ? quests.depositClaimed
        : quests.greetClaimed;
      if (!done || claimed) return prev;
      return {
        ...prev,
        balance: prev.balance + xpReward,
        growth: [...prev.growth, prev.balance + xpReward].slice(-7),
        quests: {
          ...quests,
          date: today,
          qrisClaimed: kind === 'qris' ? true : quests.qrisClaimed,
          depositClaimed: kind === 'deposit' ? true : quests.depositClaimed,
          greetClaimed: kind === 'greet' ? true : quests.greetClaimed,
        },
      };
    });
    playCoinSound();
    confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    showToast(`Misi selesai! +${xpReward} XP untuk Aseta 🎉`);
  }

  function handleLiquidate() {
    const amount = parseInt(liquidateAmount, 10) || 0;
    const goldPart = Math.round(state.balance * 0.6);
    const reksaPart = state.balance - goldPart;
    const available =
      liquidateTarget === 'gold' ? goldPart
      : liquidateTarget === 'reksadana' ? reksaPart
      : state.balance;
    if (amount <= 0) {
      showToast('Masukkan nominal pencairan yang valid.', 'error');
      return;
    }
    if (amount > available) {
      showToast(`Maksimal Rp${available.toLocaleString('id-ID')} untuk pilihan ini.`, 'error');
      return;
    }
    setState(prev => ({
      ...prev,
      balance: prev.balance - amount,
      walletBalance: prev.walletBalance + amount,
      growth: [...prev.growth, prev.balance - amount].slice(-7),
    }));
    playCoinSound();
    showToast(`Berhasil cairkan Rp${amount.toLocaleString('id-ID')} ke Dompet.`);
    setShowLiquidateModal(false);
    setLiquidateAmount('');
  }

  function handleOpenLiquidate() {
    setShowLiquidateModal(true);
    setLiquidateAmount('');
  }

  function handleSaveDailyCap(value: number) {
    const safe = clampDailyCap(value);
    setState(prev => ({ ...prev, dailyCap: safe }));
    showToast(`Batas harian diperbarui: Rp${formatRupiah(safe)}`);
  }

  function handleUpdateGoal(patch: Partial<SavingsGoal>) {
    setState(prev => {
      const name =
        patch.name !== undefined
          ? patch.name.trim().slice(0, MAX_GOAL_NAME_LENGTH) || prev.goal.name
          : prev.goal.name;
      const target =
        patch.target !== undefined ? clampGoalTarget(patch.target) : prev.goal.target;
      const locked = patch.locked !== undefined ? patch.locked : prev.goal.locked;
      return { ...prev, goal: { name, target, locked } };
    });
  }

  function handleReset() {
    const today = todayKey();
    persistLastActive(today);
    setState({ ...INITIAL_STATE, quests: { ...INITIAL_STATE.quests, date: today } });
    setActiveSection('home');
    setShowResetModal(false);
    setShowLiquidateModal(false);
    setLiquidateAmount('');
    showToast('Semua data berhasil direset.');
  }

  // Server and first client render both see INITIAL_STATE → no hydration mismatch.
  const viewState = isMounted ? state : INITIAL_STATE;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-ivory text-forest antialiased">
      <Dashboard
        state={viewState}
        active={activeSection}
        onNavigate={handleNavigate}
        onPay={handlePayMerchant}
        onManualPay={handleManualPay}
        onDeposit={handleManualDeposit}
        onClaimMission={claimQuest}
        onMascotTap={handleMascotTap}
        onUpdateGoal={handleUpdateGoal}
        onLiquidate={handleOpenLiquidate}
        onSaveDailyCap={handleSaveDailyCap}
        onReset={() => setShowResetModal(true)}
      />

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
            className={`fixed left-1/2 top-5 z-50 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold text-white shadow-sm ${toast.tone === 'error' ? 'border-danger/50 bg-slate-900' : 'border-slate-700 bg-slate-900'}`}
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${TOAST_DOT[toast.tone]}`} aria-hidden />
            <span className="truncate">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== Modal Reset Data ===== */}
      <AnimatePresence>
        {showResetModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowResetModal(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Konfirmasi reset data"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-line bg-white p-6 shadow-sm"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50">
                <RotateCcw className="h-6 w-6 text-rose-500" aria-hidden />
              </span>
              <h2 className="mt-4 text-lg font-black text-forest">Reset semua data?</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Tabungan, XP, streak, misi, dan riwayat akan dihapus permanen. Saldo dompet
                kembali ke Rp2.500.000.
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="flex-1 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-muted transition-colors hover:bg-ivory"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-rose-700"
                >
                  Ya, Reset
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== Modal Pencairan Aset ===== */}
      <AnimatePresence>
        {showLiquidateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setShowLiquidateModal(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Pencairan aset portofolio"
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-line bg-white p-6 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-forest">Cairkan Aset</h2>
                  <p className="text-xs text-muted">Dana masuk kembali ke Saldo Dompet utama</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLiquidateModal(false)}
                  aria-label="Tutup"
                  className="rounded-full p-1.5 text-muted transition-colors hover:bg-line"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Pilih sumber pencairan">
                {([
                  { id: 'gold', label: 'Emas' },
                  { id: 'reksadana', label: 'Reksadana' },
                  { id: 'all', label: 'Semua' },
                ] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={liquidateTarget === opt.id}
                    onClick={() => setLiquidateTarget(opt.id)}
                    className={`rounded-xl border px-2 py-2.5 text-xs font-bold transition-colors ${
                      liquidateTarget === opt.id
                        ? 'border-emerald-500 bg-emerald-50 text-brand'
                        : 'border-line text-muted hover:border-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label htmlFor="liquidateAmount" className="mt-4 block text-xs font-semibold text-muted">
                Nominal pencairan (Rp)
              </label>
              <input
                id="liquidateAmount"
                type="number"
                min={0}
                inputMode="numeric"
                placeholder="0"
                value={liquidateAmount}
                onChange={e => setLiquidateAmount(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm tabular-nums text-forest outline-none transition-colors focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
              />

              <button
                type="button"
                onClick={handleLiquidate}
                className="mt-4 w-full rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
              >
                Konfirmasi Pencairan
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
