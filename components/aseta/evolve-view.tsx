'use client';

import { useState } from 'react';
import { Coins, Lock, Repeat, Sparkles, Trophy } from 'lucide-react';
import {
  cumulativeXpForLevel,
  getMascotLevel,
  getXpProgress,
  LEVEL_TARGETS,
  mascotInfoForLevel,
  MAX_LEVEL,
} from '@/utils/aseta';
import { missionsFromState, type QuestKind } from '@/lib/aseta';
import type { SavingsState } from '@/types';
import { MissionList } from './mission-list';

const CARA_KERJA = [
  {
    Icon: Repeat,
    title: 'Round-Up QRIS',
    body: 'Pembayaran dibulatkan ke kelipatan Rp5.000 terdekat.',
  },
  {
    Icon: Coins,
    title: 'Auto-Invest 60/40',
    body: 'Receh dibagi ke Emas Digital dan Reksadana Pasar Uang.',
  },
  {
    Icon: Trophy,
    title: 'XP & Leveling',
    body: 'Setiap tabungan jadi XP. Aseta punya 10 level evolusi.',
  },
  {
    Icon: Lock,
    title: 'Kantong Terkunci',
    body: 'Satu target tabungan dijaga dari belanja impulsif.',
  },
] as const;

const TAP_LINES = [
  'Halo! Terus nabung receh, ya.',
  'Aku senang kamu sapa.',
  'Receh kecil, progres besar.',
  'Misi harian makin dekat.',
] as const;

type Props = {
  state: SavingsState;
  onClaimMission: (kind: QuestKind) => void;
  onMascotTap: () => void;
};

/** Evolution guide + daily quests — the Evolusi view. */
export function EvolveView({ state, onClaimMission, onMascotTap }: Props) {
  const currentLevel = getMascotLevel(state.totalXp).level;
  // 0 means "follow the user's level" — no effect needed to sync the slider.
  const [previewLevel, setPreviewLevel] = useState(0);
  const [tapTick, setTapTick] = useState(0);
  const level = previewLevel || currentLevel;
  const info = mascotInfoForLevel(level);
  const xp = getXpProgress(state.totalXp);
  const missions = missionsFromState(state);
  // LEVEL_TITLES is domain data; keep the badge copy free of UI emoji.
  const displayTitle = info.title.replace(' 🏆', '');

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <section
        aria-labelledby="evolve-title"
        className="rounded-2xl border border-hairline bg-surface p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="evolve-title" className="text-sm font-semibold text-ink-soft">
            Panggung Evolusi
          </h2>
          <span className="rounded-full bg-gold-50 px-2.5 py-1 text-[11px] font-semibold text-gold-700 tabular-nums">
            Lv {level} / {MAX_LEVEL}
          </span>
        </div>

        <div className="relative mt-3 flex h-56 flex-col items-center justify-center gap-1 rounded-xl bg-gold-50 px-3">
          <div className="flex h-7 w-full items-center justify-center">
            {tapTick > 0 && (
              <p
                key={`bubble-${tapTick}`}
                className="animate-bubble-pop max-w-full truncate rounded-full border border-hairline bg-surface px-3 py-1 text-[11px] font-medium text-ink-soft"
              >
                {TAP_LINES[(tapTick - 1) % TAP_LINES.length]}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onMascotTap();
              setTapTick((value) => value + 1);
            }}
            aria-label={`Sapa ${info.name} untuk progres misi harian`}
            className="relative flex size-36 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {tapTick > 0 && (
              <span
                key={`xp-${tapTick}`}
                aria-hidden
                className="animate-xp-rise pointer-events-none absolute -top-1 right-1 z-10 text-xs font-semibold text-gold-700 tabular-nums"
              >
                +50 XP
              </span>
            )}
            <span
              key={`mascot-${tapTick}`}
              className={
                tapTick > 0
                  ? 'animate-mascot-tap flex size-36 items-center justify-center'
                  : 'flex size-36 items-center justify-center'
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF mascot */}
              <img
                src={info.gif}
                alt={`Maskot ${info.name} level ${level}`}
                width={144}
                height={144}
                className="size-36 object-contain"
              />
            </span>
          </button>
        </div>

        <div className="mt-3 text-center">
          <p className="text-[15px] font-semibold text-ink">{info.name}</p>
          <p className="text-xs text-ink-soft">{displayTitle}</p>
        </div>

        <label htmlFor="level-slider" className="mt-4 block text-xs font-medium text-ink-soft">
          Pratinjau level Aseta
        </label>
        <input
          id="level-slider"
          type="range"
          min={1}
          max={MAX_LEVEL}
          step={1}
          value={level}
          onChange={e => setPreviewLevel(Number(e.target.value))}
          className="mt-1 h-11 w-full accent-brand"
          aria-valuetext={`Level ${level}, ${info.name}`}
        />
        <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
          <span>Lv 1</span>
          <span>Lv {MAX_LEVEL}</span>
        </div>

        <div className="mt-3 border-t border-hairline pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs text-ink-soft">Target XP level ini</p>
            <p className="text-sm font-semibold text-ink tabular-nums">
              {LEVEL_TARGETS[level - 1].toLocaleString('id-ID')} XP
            </p>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-ink-muted tabular-nums">
            Kumulatif {cumulativeXpForLevel(level).toLocaleString('id-ID')} XP · sekarang{' '}
            {xp.current.toLocaleString('id-ID')} XP di Lv {currentLevel}
          </p>
          <div className="xp-track mt-2 h-1.5 overflow-hidden rounded-full">
            <div className="xp-fill h-full rounded-full" style={{ width: `${xp.percent}%` }} />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="missions-title"
        className="rounded-2xl border border-hairline bg-surface p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="missions-title" className="text-sm font-semibold text-ink-soft">
            Misi Harian
          </h2>
          {missions.some(mission => mission.done && !mission.claimed) && (
            <span className="flex items-center gap-1 text-[11px] font-semibold text-gold-700">
              <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden /> Klaim XP-nya
            </span>
          )}
        </div>
        <div className="mt-1">
          <MissionList missions={missions} onClaim={onClaimMission} />
        </div>
      </section>

      <section
        aria-labelledby="cara-kerja-title"
        className="rounded-2xl border border-hairline bg-surface p-4"
      >
        <h2 id="cara-kerja-title" className="text-sm font-semibold text-ink-soft">
          Cara Kerja Aseta
        </h2>
        <div className="mt-2 divide-y divide-hairline">
          {CARA_KERJA.map(({ Icon, title, body }) => (
            <div key={title} className="flex items-center gap-3 py-3 last:pb-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Icon className="size-4" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
                <p className="mt-0.5 text-xs leading-snug text-ink-soft">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
