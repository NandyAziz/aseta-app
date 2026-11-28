'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { getMascotLevel } from '@/utils/aseta';
import type { AsetaTab, Merchant, QuestKind } from '@/lib/aseta';
import type { SavingsGoal, SavingsState } from '@/types';
import { TopNav } from './top-nav';
import { BottomTabBar } from './bottom-tab-bar';
import { HomeView } from './home-view';
import { ScanView } from './scan-view';
import { HistoryView } from './history-view';
import { EvolveView } from './evolve-view';

type Props = {
  /** Already guarded by `isMounted` in the parent — safe for hydration. */
  state: SavingsState;
  active: AsetaTab;
  onNavigate: (tab: AsetaTab) => void;
  onPay: (merchant: Merchant) => void;
  onManualPay: (amount: number) => void;
  onDeposit: () => void;
  onClaimMission: (kind: QuestKind) => void;
  onMascotTap: () => void;
  onUpdateGoal: (patch: Partial<SavingsGoal>) => void;
  onLiquidate: () => void;
  onSaveDailyCap: (value: number) => void;
  onReset: () => void;
};

/**
 * Single-view dashboard shell. The four tabs render genuinely different
 * views (not sections of one long page) with a short enter/exit transition.
 */
export function Dashboard({
  state,
  active,
  onNavigate,
  onPay,
  onManualPay,
  onDeposit,
  onClaimMission,
  onMascotTap,
  onUpdateGoal,
  onLiquidate,
  onSaveDailyCap,
  onReset,
}: Props) {
  const reduceMotion = useReducedMotion();
  const mascot = getMascotLevel(state.balance);
  const remainingCap = Math.max(0, state.dailyCap - state.todaySavings);

  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-hidden bg-ivory pb-24 md:pb-10">
      <TopNav
        streak={state.streak}
        level={mascot.level}
        active={active}
        onReset={onReset}
        onNavigate={onNavigate}
      />
      <main className="mx-auto w-full max-w-6xl px-4 pt-4 md:px-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
            {active === 'home' && (
              <HomeView
                state={state}
                onNavigate={onNavigate}
                onDeposit={onDeposit}
                onUpdateGoal={onUpdateGoal}
                onLiquidate={onLiquidate}
              />
            )}
            {active === 'scan' && (
              <ScanView
                dailyCap={state.dailyCap}
                remainingCap={remainingCap}
                walletBalance={state.walletBalance}
                onPay={onPay}
                onManualPay={onManualPay}
                onSaveDailyCap={onSaveDailyCap}
              />
            )}
            {active === 'history' && <HistoryView history={state.history} />}
            {active === 'evolve' && (
              <EvolveView state={state} onClaimMission={onClaimMission} onMascotTap={onMascotTap} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      <BottomTabBar active={active} onNavigate={onNavigate} />
    </div>
  );
}
