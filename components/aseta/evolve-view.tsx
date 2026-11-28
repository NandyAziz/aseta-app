'use client';

import { useState } from 'react';
import { Coins, Lock, Repeat, Sparkles, Trophy } from 'lucide-react';
import {
  cumulativeXpForLevel,
  formatRupiah,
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

type Props = {
  state: SavingsState;
  onClaimMission: (kind: QuestKind) => void;
  onMascotTap: () => void;
};

/** Evolution guide + daily quests — the Evolusi view. */
export function EvolveView({ state, onClaimMission, onMascotTap }: Props) {
  const currentLevel = getMascotLevel(state.balance).level;
  // 0 means "follow the user's level" — no effect needed to sync the slider.
  const [previewLevel, setPreviewLevel] = useState(0);
  const level = previewLevel || currentLevel;
  const info = mascotInfoForLevel(level);
  const xp = getXpProgress(state.balance);
  const missions = missionsFromState(state);

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
      <section
        aria-labelledby="evolve-title"
        className="rounded-3xl border border-line bg-white p-5 md:p-6 lg:col-span-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="evolve-title" className="text-sm font-semibold text-muted">Panggung Evolusi</h2>
          <span className="rounded-full bg-gold-50 px-2.5 py-1 text-xs font-bold text-gold-700 ring-1 ring-gold-200">
            Lv {level} / {MAX_LEVEL}
          </span>
        </div>

        <div className="relative mt-4 flex h-52 items-center justify-center rounded-2xl bg-linear-to-b from-emerald-50 to-white">
          <div aria-hidden className="absolute inset-8 rounded-full bg-sage/20 blur-2xl" />
          <button
            type="button"
            onClick={onMascotTap}
            aria-label={`Sapa ${info.name} untuk progres misi harian`}
            className="relative flex h-40 w-40 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- animated GIF mascot */}
            <img
              src={info.gif}
              alt={`Maskot ${info.name} level ${level}`}
              width={176}
              height={176}
              className="h-40 w-40 rounded-full object-contain"
            />
          </button>
        </div>

        <div className="mt-4 text-center">
          <p className="text-lg font-black text-forest">{info.name}</p>
          <p className="text-sm text-muted">{info.title}</p>
        </div>

        <label htmlFor="level-slider" className="mt-5 block text-xs font-semibold text-forest">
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
          className="mt-2 h-11 w-full sm:h-5"
          aria-valuetext={`Level ${level}, ${info.name}`}
        />
        <div className="mt-1 flex justify-between text-[10px] text-muted tabular-nums">
          <span>Lv 1</span>
          <span>Lv {MAX_LEVEL}</span>
        </div>

        <div className="mt-4 rounded-2xl bg-ivory p-4">
          <p className="text-xs font-semibold text-muted">Target XP level ini</p>
          <p className="mt-1 text-lg font-black tabular-nums text-forest">
            {LEVEL_TARGETS[level - 1].toLocaleString('id-ID')} XP
          </p>
          <p className="mt-0.5 text-[11px] text-muted tabular-nums">
            Kumulatif {cumulativeXpForLevel(level).toLocaleString('id-ID')} XP · kamu sekarang{' '}
            {xp.current.toLocaleString('id-ID')} XP di Lv {getMascotLevel(state.balance).level}
          </p>
          <div className="xp-track mt-2 h-1.5 overflow-hidden rounded-full">
            <div className="xp-fill h-full rounded-full" style={{ width: `${xp.percent}%` }} />
          </div>
        </div>
      </section>

      <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
        <section aria-labelledby="missions-title" className="rounded-3xl border border-line bg-white p-5 md:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="missions-title" className="text-sm font-semibold text-muted">Misi Harian</h2>
            <span className="flex items-center gap-1 text-xs font-bold text-gold-700">
              <Sparkles className="size-3.5" aria-hidden /> Klaim XP-nya
            </span>
          </div>
          <div className="mt-3">
            <MissionList missions={missions} onClaim={onClaimMission} />
          </div>
        </section>

        <section aria-labelledby="cara-kerja-title" className="rounded-3xl border border-line bg-white p-5 md:p-6">
          <h2 id="cara-kerja-title" className="text-sm font-semibold text-muted">Cara Kerja Aseta</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {CARA_KERJA.map(({ Icon, title, body }) => (
              <div key={title} className="rounded-2xl border border-line bg-ivory p-4">
                <span className="flex size-8 items-center justify-center rounded-full bg-emerald-50 text-brand">
                  <Icon className="size-4" aria-hidden />
                </span>
                <h3 className="mt-2 text-sm font-bold text-forest">{title}</h3>
                <p className="mt-1 text-xs leading-snug text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="px-1 text-[11px] text-muted">
          Simulasi edukasi — tidak ada uang sungguhan yang diinvestasikan. Total portofolio saat ini{' '}
          {formatRupiah(state.balance)}.
        </p>
      </div>
    </div>
  );
}
