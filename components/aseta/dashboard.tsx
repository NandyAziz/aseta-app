'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { getMascotLevel } from '@/utils/aseta';
import { MANUAL_DEPOSIT_NAME, type AsetaTab, type Merchant, type QuestKind } from '@/lib/aseta';
import type { SavingsGoal, SavingsState, Transaction } from '@/types';
import { TopNav } from './top-nav';
import { BottomTabBar } from './bottom-tab-bar';
import { HomeView } from './home-view';
import { ScanView } from './scan-view';
import { HistoryView } from './history-view';
import { EvolveView } from './evolve-view';
import { SettingsView } from './settings-view';

export type DashboardProps = {
  /** Already guarded by `isMounted` in the parent — safe for hydration. */
  state: SavingsState;
  active: AsetaTab;
  onNavigate: (tab: AsetaTab) => void;
  onBack: () => void;
  onPay: (merchant: Merchant) => void;
  onManualPay: (amount: number) => boolean;
  onDeposit: () => void;
  onClaimMission: (kind: QuestKind) => void;
  onMascotTap: () => void;
  onUpdateGoal: (patch: Partial<SavingsGoal>) => void;
  onDeleteGoal: () => void;
  onCreateGoal: (draft: { name: string; target: number }) => void;
  onLiquidate: () => void;
  onSaveDailyCap: (value: number) => void;
  onReset: () => void;
  onShowReceipt: (tx: Transaction) => void;
  onUndoQris: () => void;
  canUndoQris: boolean;
  verifyPin: (pin: string) => Promise<boolean>;
  onSetPin: (hash: string, algo: string) => void;
  onDisablePin: () => void;
  onAddDestination: (
    bankOrWallet: string,
    accountNumber: string,
  ) => { ok: true; id: string } | { ok: false; error: string };
  onDeleteDestination: (id: string) => void;
  onExportJson: () => boolean;
  onImportJson: (text: string, byteLength: number) => { ok: true } | { ok: false; error: string };
  onExportCsv: () => boolean;
  lockedGoalBackRef?: { current: (() => boolean) | null };
  settingsBackRef?: { current: (() => boolean) | null };
  /** Web keeps the centred 430px frame; native fills the phone viewport edge to edge. */
  variant?: 'web' | 'mobile';
};

/**
 * Single-view dashboard shell. The tabs render genuinely different views (not
 * sections of one long page) with a short enter/exit transition. On desktop
 * the experience stays inside a centred 430px app frame.
 */
export function Dashboard({
  state,
  active,
  onNavigate,
  onBack,
  onPay,
  onManualPay,
  onDeposit,
  onClaimMission,
  onMascotTap,
  onUpdateGoal,
  onDeleteGoal,
  onCreateGoal,
  onLiquidate,
  onSaveDailyCap,
  onReset,
  onShowReceipt,
  onUndoQris,
  canUndoQris,
  verifyPin,
  onSetPin,
  onDisablePin,
  onAddDestination,
  onDeleteDestination,
  onExportJson,
  onImportJson,
  onExportCsv,
  lockedGoalBackRef,
  settingsBackRef,
  variant = 'web',
}: DashboardProps) {
  const reduceMotion = useReducedMotion();
  const mascot = getMascotLevel(state.totalXp);
  const remainingCap = Math.max(0, state.dailyCap - state.todaySavings);
  const pinEnabled = state.pinConfig?.enabled === true;
  const latest = state.history[0];
  const lastQrisTx =
    latest && latest.direction !== 'liquidation' && latest.merchantName !== MANUAL_DEPOSIT_NAME
      ? latest
      : null;
  const showTabBar = active === 'home' || active === 'history' || active === 'evolve';

  const isMobile = variant === 'mobile';

  return (
    <div className="min-h-dvh w-full bg-canvas text-ink">
      <div
        className={`flex min-h-dvh w-full flex-col overflow-x-clip bg-canvas ${
          isMobile
            ? ''
            : 'mx-auto max-w-[430px] sm:border-x sm:border-hairline'
        } ${showTabBar ? 'safe-frame-tabbar' : 'safe-frame-plain'}`}
      >
        <TopNav
          streak={state.streak}
          level={mascot.level}
          active={active}
          onNavigate={onNavigate}
          onBack={onBack}
        />
        <main className="w-full min-w-0 flex-1 px-4 pt-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {active === 'home' && (
                <HomeView
                  state={state}
                  onNavigate={onNavigate}
                  onDeposit={onDeposit}
                  onUpdateGoal={onUpdateGoal}
                  onDeleteGoal={onDeleteGoal}
                  onCreateGoal={onCreateGoal}
                  onLiquidate={onLiquidate}
                  onShowReceipt={onShowReceipt}
                  pinEnabled={pinEnabled}
                  verifyPin={verifyPin}
                  backHandlerRef={lockedGoalBackRef}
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
                  lastTransaction={lastQrisTx}
                  canUndo={canUndoQris}
                  onUndo={onUndoQris}
                  onShowReceipt={onShowReceipt}
                />
              )}
              {active === 'history' && (
                <HistoryView history={state.history} onSelectTransaction={onShowReceipt} />
              )}
              {active === 'evolve' && (
                <EvolveView
                  state={state}
                  onClaimMission={onClaimMission}
                  onMascotTap={onMascotTap}
                />
              )}
              {active === 'settings' && (
                <SettingsView
                  state={state}
                  onSaveDailyCap={onSaveDailyCap}
                  onSetPin={onSetPin}
                  onDisablePin={onDisablePin}
                  verifyPin={verifyPin}
                  onAddDestination={onAddDestination}
                  onDeleteDestination={onDeleteDestination}
                  onExportJson={onExportJson}
                  onImportJson={onImportJson}
                  onExportCsv={onExportCsv}
                  onReset={onReset}
                  backHandlerRef={settingsBackRef}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <footer className="mt-6 mb-4 flex items-start gap-2 px-1 text-[11px] leading-snug text-ink-muted">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-brand" aria-hidden />
            <p>
              <span className="font-semibold text-ink-soft">Mode Simulasi Edukasi</span> — transaksi,
              saldo, dan imbal hasil adalah simulasi prototipe tanpa uang sungguhan.
            </p>
          </footer>
        </main>
        <BottomTabBar active={active} onNavigate={onNavigate} fullBleed={isMobile} />
      </div>
    </div>
  );
}
