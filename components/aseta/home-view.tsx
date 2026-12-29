'use client';

import { activitiesFromHistory, type AsetaTab, type Activity } from '@/lib/aseta';
import type { SavingsGoal, SavingsState, Transaction } from '@/types';
import { HeroBalance } from './hero-balance';
import { QuickActions } from './quick-actions';
import { PortfolioCard } from './portfolio-card';
import { LockedGoal } from './locked-goal';
import { MascotSummary } from './mascot-summary';
import { RecentActivity } from './recent-activity';

type Props = {
  state: SavingsState;
  onNavigate: (tab: AsetaTab) => void;
  onDeposit: () => void;
  onUpdateGoal: (patch: Partial<SavingsGoal>) => void;
  onDeleteGoal: () => void;
  onCreateGoal: (draft: { name: string; target: number }) => void;
  onLiquidate: () => void;
  onShowReceipt?: (tx: Transaction) => void;
  pinEnabled?: boolean;
  verifyPin?: (pin: string) => Promise<boolean>;
  backHandlerRef?: { current: (() => boolean) | null };
};

/** Account-style Beranda view: flat surface sections separated by canvas gaps. */
export function HomeView({
  state,
  onNavigate,
  onDeposit,
  onUpdateGoal,
  onDeleteGoal,
  onCreateGoal,
  onLiquidate,
  onShowReceipt,
  pinEnabled = false,
  verifyPin,
  backHandlerRef,
}: Props) {
  const activities: Activity[] = activitiesFromHistory(state.history);

  function focusGoal() {
    if (typeof document === 'undefined') return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('kantong')?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <HeroBalance
        total={state.balance}
        wallet={state.walletBalance}
        gold={state.goldBalance}
        mutualFund={state.mutualFundBalance}
      />
      <QuickActions onDeposit={onDeposit} onNavigate={onNavigate} onFocusGoal={focusGoal} />
      <MascotSummary totalXp={state.totalXp} onViewEvolution={() => onNavigate('evolve')} />
      <PortfolioCard
        total={state.balance}
        gold={state.goldBalance}
        mutualFund={state.mutualFundBalance}
        growth={state.growth}
      />
      <LockedGoal
        goal={state.goal}
        saved={state.balance}
        onUpdateGoal={onUpdateGoal}
        onDeleteGoal={onDeleteGoal}
        onCreateGoal={onCreateGoal}
        onLiquidate={onLiquidate}
        pinEnabled={pinEnabled}
        verifyPin={verifyPin}
        backHandlerRef={backHandlerRef}
      />
      <RecentActivity
        items={activities}
        limit={4}
        onViewAll={() => onNavigate('history')}
        onSelect={onShowReceipt}
      />
    </div>
  );
}
