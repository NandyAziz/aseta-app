'use client';

import { activitiesFromHistory, type AsetaTab, type Activity } from '@/lib/aseta';
import type { SavingsGoal, SavingsState } from '@/types';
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
  onLiquidate: () => void;
};

/** Executive overview — the Beranda view of the connected dashboard. */
export function HomeView({ state, onNavigate, onDeposit, onUpdateGoal, onLiquidate }: Props) {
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
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-6">
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
        <HeroBalance total={state.balance} wallet={state.walletBalance} />
        <QuickActions onDeposit={onDeposit} onNavigate={onNavigate} onFocusGoal={focusGoal} />
        <PortfolioCard total={state.balance} growth={state.growth} />
      </div>
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
        <LockedGoal
          goal={state.goal}
          saved={state.balance}
          onUpdateGoal={onUpdateGoal}
          onLiquidate={onLiquidate}
        />
        <MascotSummary balance={state.balance} onViewEvolution={() => onNavigate('evolve')} />
        <RecentActivity items={activities} limit={4} onViewAll={() => onNavigate('history')} />
      </div>
    </div>
  );
}
