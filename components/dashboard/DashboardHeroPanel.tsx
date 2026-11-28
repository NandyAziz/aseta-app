'use client';

import { ArrowDownToLine, ArrowUpRight, LockKeyhole, ScanLine, Sparkles, Wallet } from 'lucide-react';

const actions = [
  { key: 'scan', label: 'Scan QRIS', detail: 'Bayar & menabung', Icon: ScanLine, tone: 'bg-emerald-50 text-emerald-800' },
  { key: 'deposit', label: 'Setor manual', detail: 'Tambah tabungan', Icon: ArrowDownToLine, tone: 'bg-ivory text-muted' },
  { key: 'goal', label: 'Kantong tujuan', detail: 'Cek progres', Icon: LockKeyhole, tone: 'bg-amber-50 text-amber-800' },
  { key: 'missions', label: 'Misi harian', detail: 'Kumpulkan XP', Icon: Sparkles, tone: 'bg-gold-50 text-gold-700' },
] as const;

type ActionKey = (typeof actions)[number]['key'];

export default function DashboardHeroPanel({
  totalAssets,
  wallet,
  onAction,
}: {
  totalAssets: number;
  wallet: number;
  onAction: (action: ActionKey) => void;
}) {
  return (
    <section aria-label="Ringkasan aset dan pintasan" className="mb-5 grid gap-3 lg:mb-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-emerald-900 to-brand p-5 text-white shadow-lg sm:p-6">
        <div aria-hidden className="absolute -right-12 -top-20 -z-10 h-64 w-64 rounded-full bg-emerald-300/10 blur-2xl" />
        <div aria-hidden className="absolute bottom-[-5rem] right-24 -z-10 h-40 w-40 rounded-full bg-amber-300/10 blur-xl" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/80">Total aset</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="text-3xl font-bold tracking-tight tabular-nums sm:text-[2.15rem]">
                Rp{totalAssets.toLocaleString('id-ID')}
              </p>
              <span className="rounded-full border border-amber-100/30 bg-amber-100/15 px-2.5 py-1 text-[10px] font-bold text-amber-50">+4,2% p.a</span>
            </div>
            <p className="mt-1 text-xs text-white/80">Tabungan &amp; investasi kamu</p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white">
            <ArrowUpRight className="h-5 w-5" aria-hidden />
          </span>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/15 pt-4">
          <div className="flex items-center gap-2 text-white/80">
            <Wallet className="h-4 w-4" aria-hidden />
            <span className="text-xs">Saldo dompet</span>
          </div>
          <span className="text-sm font-semibold tabular-nums text-white">Rp{wallet.toLocaleString('id-ID')}</span>
          <span className="ml-auto rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white">
            Emas + reksadana
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
        {actions.map(({ key, label, detail, Icon, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => onAction(key)}
            className="group flex min-h-[76px] items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 sm:min-h-0 sm:flex-col sm:items-start sm:justify-center sm:gap-2 sm:p-3 lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:p-3.5"
          >
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
              <Icon className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-bold text-slate-800">{label}</span>
              <span className="mt-0.5 block truncate text-[10px] text-slate-500">{detail}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
