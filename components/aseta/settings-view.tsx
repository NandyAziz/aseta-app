'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  KeyRound,
  Landmark,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  clampDailyCap,
  formatRupiah,
  maskAccountNumber,
  sanitizeAccountNumber,
  sanitizeBankName,
} from '@/utils/aseta';
import { sanitizeAmountDraft } from '@/utils/amount';
import { hashPin, PIN_DISCLAIMER } from '@/utils/pin';
import { buildHistoryCsv, exportStateJson } from '@/utils/backup';
import { copyText } from '@/utils/clipboard';
import {
  clearDiagnostics,
  formatDiagnostics,
  getDiagnosticsServerSnapshot,
  getDiagnosticsSnapshot,
  subscribeDiagnostics,
} from '@/lib/diagnostics';
import { MAX_IMPORT_BYTES } from '@/lib/state';
import type { SavingsState } from '@/types';
import { BottomSheet } from './bottom-sheet';
import { PinPad } from './pin-pad';

type AddDestinationResult = { ok: true; id: string } | { ok: false; error: string };
type ImportResult = { ok: true } | { ok: false; error: string };

type Props = {
  state: SavingsState;
  onSaveDailyCap: (value: number) => void;
  onSetPin: (hash: string, algo: string) => void;
  onDisablePin: () => void;
  verifyPin: (pin: string) => Promise<boolean>;
  onAddDestination: (bankOrWallet: string, accountNumber: string) => AddDestinationResult;
  onDeleteDestination: (id: string) => void;
  onExportJson: () => boolean;
  onImportJson: (text: string, byteLength: number) => ImportResult;
  onExportCsv: () => boolean;
  onReset: () => void;
  backHandlerRef?: { current: (() => boolean) | null };
};

type PinMode = 'create' | 'change' | 'disable';

function PinManagerSheet({
  mode,
  verifyPin,
  onSetPin,
  onDisablePin,
  onClose,
}: {
  mode: PinMode;
  verifyPin: (pin: string) => Promise<boolean>;
  onSetPin: (hash: string, algo: string) => void;
  onDisablePin: () => void;
  onClose: () => void;
}) {
  const [stage, setStage] = useState(0);
  const [pendingPin, setPendingPin] = useState('');
  const [attemptKey, setAttemptKey] = useState(0);
  const [notice, setNotice] = useState('');

  const newPinStage = mode === 'change' ? 1 : 0;

  async function handleSubmit(pin: string): Promise<boolean> {
    setNotice('');
    if (mode === 'disable') {
      const ok = await verifyPin(pin);
      if (!ok) return false;
      onDisablePin();
      return true;
    }
    if (stage < newPinStage) {
      const ok = await verifyPin(pin);
      if (!ok) return false;
      setStage(1);
      setAttemptKey(value => value + 1);
      return true;
    }
    if (stage === newPinStage) {
      setPendingPin(pin);
      setStage(newPinStage + 1);
      setAttemptKey(value => value + 1);
      return true;
    }
    if (pin !== pendingPin) {
      setNotice('PIN tidak sama. Mulai ulang dari PIN baru.');
      setPendingPin('');
      setStage(newPinStage);
      setAttemptKey(value => value + 1);
      return true;
    }
    const hashed = await hashPin(pin);
    onSetPin(hashed.hash, hashed.algo);
    return true;
  }

  const title =
    mode === 'create' ? 'Buat PIN Transaksi' : mode === 'change' ? 'Ubah PIN Transaksi' : 'Nonaktifkan PIN';
  const hint =
    mode === 'disable'
      ? `Masukkan PIN saat ini untuk menonaktifkan. ${PIN_DISCLAIMER}.`
      : stage < newPinStage
        ? 'Masukkan PIN saat ini.'
        : stage === newPinStage
          ? `Masukkan PIN 6 digit baru. ${PIN_DISCLAIMER}.`
          : 'Ulangi PIN 6 digit baru untuk konfirmasi.';

  return (
    <BottomSheet onClose={onClose} label={title} disableInitialInputFocus>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{hint}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <KeyRound className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>

      {notice && (
        <p role="alert" className="mt-2 text-center text-xs font-medium text-danger">
          {notice}
        </p>
      )}

      <PinPad
        key={`${mode}-${stage}-${attemptKey}`}
        onSubmit={handleSubmit}
        wrongMessage={
          mode === 'disable' ? 'PIN salah. Coba lagi.' : 'PIN saat ini salah. Coba lagi.'
        }
      />

      <button
        type="button"
        onClick={onClose}
        className="mt-3 h-12 w-full rounded-xl border border-hairline bg-surface px-4 text-sm font-semibold text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        Batal
      </button>
    </BottomSheet>
  );
}

/** Focused Pengaturan sub-screen: all local preferences and backup tools. */
export function SettingsView({
  state,
  onSaveDailyCap,
  onSetPin,
  onDisablePin,
  verifyPin,
  onAddDestination,
  onDeleteDestination,
  onExportJson,
  onImportJson,
  onExportCsv,
  onReset,
  backHandlerRef,
}: Props) {
  // Null override follows the live state (e.g. after JSON import); typing stores a draft.
  const [capDraftOverride, setCapDraftOverride] = useState<string | null>(null);
  const capDraft = capDraftOverride ?? String(state.dailyCap);
  const [pinMode, setPinMode] = useState<PinMode | null>(null);
  const [bankDraft, setBankDraft] = useState('');
  const [accountDraft, setAccountDraft] = useState('');
  const [destError, setDestError] = useState('');
  const [destNotice, setDestNotice] = useState('');
  const [backupFeedback, setBackupFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [backupCopyKind, setBackupCopyKind] = useState<'json' | 'csv' | null>(null);
  const [diagnosticsFeedback, setDiagnosticsFeedback] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const diagnostics = useSyncExternalStore(
    subscribeDiagnostics,
    getDiagnosticsSnapshot,
    getDiagnosticsServerSnapshot,
  );

  useEffect(() => {
    const ref = backHandlerRef;
    if (!ref) return;
    ref.current = () => {
      if (pinMode) {
        setPinMode(null);
        return true;
      }
      return false;
    };
    return () => {
      ref.current = null;
    };
  }, [pinMode, backHandlerRef]);

  const pinEnabled = state.pinConfig?.enabled === true;
  const destinations = state.payoutDestinations ?? [];
  const remainingCap = Math.max(0, state.dailyCap - state.todaySavings);
  const capPreview = clampDailyCap(Number.parseInt(capDraft.replace(/\D/g, ''), 10) || 0);
  const capRemainingAfter = Math.max(0, capPreview - state.todaySavings);

  function saveCap() {
    if (capDraft.trim() === '') return;
    onSaveDailyCap(capPreview);
    setCapDraftOverride(String(capPreview));
  }

  function addDestination() {
    setDestError('');
    setDestNotice('');
    const bank = sanitizeBankName(bankDraft);
    const account = sanitizeAccountNumber(accountDraft);
    if (!bank) {
      setDestError('Nama bank atau e-wallet wajib diisi.');
      return;
    }
    if (account.length < 4) {
      setDestError('Nomor rekening/HP minimal 4 digit.');
      return;
    }
    const result = onAddDestination(bank, account);
    if (!result.ok) {
      setDestError(result.error);
      return;
    }
    setBankDraft('');
    setAccountDraft('');
    setDestNotice('Tujuan tersimpan.');
  }

  function exportJson() {
    const ok = onExportJson();
    if (ok) {
      setBackupCopyKind(null);
      setBackupFeedback({ tone: 'ok', text: 'File cadangan JSON berhasil diunduh.' });
    } else {
      setBackupCopyKind('json');
      setBackupFeedback({
        tone: 'error',
        text: 'Unduhan file diblokir WebView Android. Salin isi cadangan JSON lewat tombol di bawah.',
      });
    }
  }

  function exportCsv() {
    const ok = onExportCsv();
    if (ok) {
      setBackupCopyKind(null);
      setBackupFeedback({ tone: 'ok', text: 'Riwayat CSV berhasil diunduh.' });
    } else {
      setBackupCopyKind('csv');
      setBackupFeedback({
        tone: 'error',
        text: 'Unduhan file diblokir WebView Android. Salin riwayat CSV lewat tombol di bawah.',
      });
    }
  }

  async function copyBackupContent() {
    if (!backupCopyKind) return;
    const content =
      backupCopyKind === 'json' ? exportStateJson(state) : buildHistoryCsv(state.history);
    const ok = await copyText(content);
    if (ok) {
      setBackupCopyKind(null);
      setBackupFeedback({
        tone: 'ok',
        text:
          backupCopyKind === 'json'
            ? 'Isi cadangan JSON tersalin ke clipboard.'
            : 'Riwayat CSV tersalin ke clipboard.',
      });
    } else {
      setBackupFeedback({
        tone: 'error',
        text: 'Gagal menyalin. Buka ASETA di browser untuk mengunduh file cadangan.',
      });
    }
  }

  async function copyDiagnosticsLog() {
    const ok = await copyText(formatDiagnostics(diagnostics));
    setDiagnosticsFeedback(ok ? 'Log diagnostik tersalin.' : 'Gagal menyalin log diagnostik.');
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        setBackupFeedback({ tone: 'error', text: 'Ukuran file melebihi 2 MB.' });
        return;
      }
      let text = '';
      try {
        text = await file.text();
      } catch {
        setBackupFeedback({ tone: 'error', text: 'File tidak bisa dibaca.' });
        return;
      }
      const result = onImportJson(text, file.size);
      if (result.ok) setCapDraftOverride(null);
      setBackupFeedback(
        result.ok
          ? { tone: 'ok', text: 'Data berhasil diimpor.' }
          : { tone: 'error', text: result.error },
      );
    } finally {
      // Reset so the same file can be picked again right away.
      input.value = '';
    }
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className="divide-y divide-hairline rounded-2xl border border-hairline bg-surface">
        {/* Daily cap */}
        <section aria-labelledby="settings-cap-title" className="p-4">
          <h2 id="settings-cap-title" className="text-sm font-semibold text-ink">
            Batas Harian Tabungan
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft tabular-nums">
            Saat ini Rp{formatRupiah(state.dailyCap)} · Sisa limit hari ini Rp
            {formatRupiah(remainingCap)}
          </p>
          <label htmlFor="settings-daily-cap-input" className="mt-3 block text-xs font-medium text-ink-soft">
            Ubah batas harian (Rp)
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="settings-daily-cap-input"
              type="text"
              inputMode="numeric"
              enterKeyHint="done"
              placeholder="Contoh: 20000"
              value={capDraft.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
              onChange={event => setCapDraftOverride(sanitizeAmountDraft(event.target.value, 10))}
              className="input-focus min-h-11 w-full min-w-0 rounded-lg border border-hairline bg-surface px-3 text-base text-ink tabular-nums placeholder:text-ink-muted"
            />
            <button
              type="button"
              onClick={saveCap}
              disabled={capDraft.trim() === ''}
              className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted"
            >
              <Check className="size-3.5" strokeWidth={1.75} aria-hidden />
              Simpan
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-muted tabular-nums">
            Sisa setelah disimpan: Rp{formatRupiah(capRemainingAfter)} · maksimal Rp10.000.000
          </p>
        </section>

        {/* PIN */}
        <section aria-labelledby="settings-pin-title" className="p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="settings-pin-title" className="text-sm font-semibold text-ink">
              PIN Transaksi (Simulasi)
            </h2>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                pinEnabled ? 'bg-brand-soft text-brand' : 'bg-subtle text-ink-soft'
              }`}
            >
              {pinEnabled ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            PIN 6 digit untuk pencairan dan membuka kunci kantong. {PIN_DISCLAIMER}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPinMode(pinEnabled ? 'change' : 'create')}
              className="min-h-11 flex-1 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              {pinEnabled ? 'Ubah PIN' : 'Buat PIN'}
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={() => setPinMode('disable')}
                className="min-h-11 flex-1 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Nonaktifkan PIN
              </button>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-snug text-ink-muted">
            Lupa PIN? Nonaktifkan lewat Reset Data di bagian bawah halaman ini.
          </p>
        </section>

        {/* Saved destinations */}
        <section aria-labelledby="settings-dest-title" className="p-4">
          <h2 id="settings-dest-title" className="text-sm font-semibold text-ink">
            Rekening / E-Wallet Tersimpan
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            Tujuan pencairan yang bisa dipilih saat menarik dana.
          </p>

          {destinations.length === 0 ? (
            <p className="mt-3 rounded-xl bg-canvas px-3.5 py-3 text-xs leading-relaxed text-ink-muted">
              Belum ada rekening tersimpan. Tambahkan di bawah untuk mempercepat pencairan.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
              {destinations.map(dest => (
                <li key={dest.id} className="flex items-center gap-3 py-2">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Landmark className="size-4" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {dest.bankOrWallet}
                    </p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {maskAccountNumber(dest.accountNumber)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteDestination(dest.id)}
                    aria-label={`Hapus ${dest.bankOrWallet} ${maskAccountNumber(dest.accountNumber)}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-col gap-2">
            <div>
              <label htmlFor="settings-bank" className="block text-xs font-medium text-ink-soft">
                Nama Bank / E-Wallet
              </label>
              <input
                id="settings-bank"
                type="text"
                enterKeyHint="next"
                maxLength={32}
                placeholder="Contoh: BCA / Dana"
                value={bankDraft}
                onChange={event => {
                  setBankDraft(event.target.value);
                  setDestError('');
                  setDestNotice('');
                }}
                className="input-focus mt-1.5 min-h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-base text-ink placeholder:text-ink-muted"
              />
            </div>
            <div>
              <label htmlFor="settings-account" className="block text-xs font-medium text-ink-soft">
                Nomor Rekening / HP
              </label>
              <input
                id="settings-account"
                type="text"
                inputMode="numeric"
                enterKeyHint="done"
                maxLength={20}
                placeholder="Contoh: 1234567890"
                value={accountDraft}
                onChange={event => {
                  setAccountDraft(sanitizeAccountNumber(event.target.value));
                  setDestError('');
                  setDestNotice('');
                }}
                className="input-focus mt-1.5 min-h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-base text-ink tabular-nums placeholder:text-ink-muted"
              />
              {accountDraft.length > 0 && (
                <p className="mt-1 text-[11px] text-ink-muted tabular-nums">
                  Akan disimpan sebagai {maskAccountNumber(accountDraft)}
                </p>
              )}
            </div>
            {destError && (
              <p role="alert" className="text-xs font-medium text-danger">
                {destError}
              </p>
            )}
            {destNotice && (
              <p role="status" aria-live="polite" className="text-xs font-medium text-brand">
                {destNotice}
              </p>
            )}
            <button
              type="button"
              onClick={addDestination}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
              Tambah Rekening
            </button>
          </div>
        </section>

        {/* Backup */}
        <section aria-labelledby="settings-backup-title" className="p-4">
          <h2 id="settings-backup-title" className="text-sm font-semibold text-ink">
            Cadangan Data Lokal
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            Data hanya tersimpan di browser ini. Ekspor cadangan untuk pindah perangkat.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={exportJson}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <FileJson className="size-3.5" strokeWidth={1.75} aria-hidden />
              Ekspor JSON
            </button>
            <input
              ref={fileInputRef}
              id="settings-import-file"
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="sr-only"
            />
            <label htmlFor="settings-import-file">
              <span className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
                <Upload className="size-3.5" strokeWidth={1.75} aria-hidden />
                Impor JSON
              </span>
            </label>
            <button
              type="button"
              onClick={exportCsv}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Download className="size-3.5" strokeWidth={1.75} aria-hidden />
              Unduh Riwayat CSV
            </button>
            {backupCopyKind && (
              <button
                type="button"
                onClick={() => void copyBackupContent()}
                className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <Copy className="size-3.5" strokeWidth={1.75} aria-hidden />
                Salin Isi {backupCopyKind === 'json' ? 'JSON' : 'CSV'}
              </button>
            )}
          </div>
          <p
            role="status"
            aria-live="polite"
            className={`mt-2 min-h-4 text-xs font-medium ${
              backupFeedback?.tone === 'error' ? 'text-danger' : 'text-brand'
            }`}
          >
            {backupFeedback?.text ?? ''}
          </p>
        </section>

        {/* Diagnostics */}
        <section aria-labelledby="settings-diagnostics-title" className="p-4">
          <h2 id="settings-diagnostics-title" className="text-sm font-semibold text-ink">
            Diagnostik
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            {diagnostics.length === 0
              ? 'Belum ada kesalahan runtime yang tercatat di sesi ini.'
              : `${diagnostics.length} kesalahan runtime tercatat di sesi ini.`}
          </p>
          {diagnostics[0] && (
            <p className="mt-2 line-clamp-2 break-words rounded-lg bg-canvas px-3 py-2 font-mono text-[11px] text-danger">
              {diagnostics[0].message}
            </p>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void copyDiagnosticsLog()}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-brand transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              <Copy className="size-3.5" strokeWidth={1.75} aria-hidden />
              Salin Log
            </button>
            {diagnostics.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearDiagnostics();
                  setDiagnosticsFeedback('Log diagnostik dibersihkan.');
                }}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden />
                Bersihkan
              </button>
            )}
          </div>
          {diagnosticsFeedback && (
            <p role="status" aria-live="polite" className="mt-2 text-xs font-medium text-brand">
              {diagnosticsFeedback}
            </p>
          )}
        </section>

        {/* About */}
        <section aria-labelledby="settings-about-title" className="p-4">
          <h2 id="settings-about-title" className="text-sm font-semibold text-ink">
            Tentang &amp; Mode Simulasi
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            ASETA adalah prototipe edukasi. Pembayaran QRIS, saldo, imbal hasil, rekening tujuan,
            dan PIN hanyalah simulasi lokal di browser ini — tidak terhubung ke bank, OJK, atau
            lembaga keuangan mana pun.
          </p>
          <p className="mt-2 text-[11px] leading-snug text-ink-muted">{PIN_DISCLAIMER}.</p>
        </section>

        {/* Danger zone */}
        <section aria-labelledby="settings-reset-title" className="p-4">
          <h2 id="settings-reset-title" className="text-sm font-semibold text-danger">
            Reset Data
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            Menghapus tabungan, XP, riwayat, rekening tersimpan, dan PIN di perangkat ini.
          </p>
          <button
            type="button"
            onClick={onReset}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-danger-line bg-danger-soft px-3 text-xs font-semibold text-danger transition-colors hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden />
            Reset Data
          </button>
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-ink-muted">
            <ShieldCheck className="mt-px size-3.5 shrink-0 text-brand" aria-hidden />
            Semua data disimpan lokal dan tidak dikirim ke server.
          </p>
        </section>
      </div>

      {pinMode && (
        <PinManagerSheet
          key={pinMode}
          mode={pinMode}
          verifyPin={verifyPin}
          onSetPin={(hash, algo) => {
            onSetPin(hash, algo);
            setPinMode(null);
          }}
          onDisablePin={() => {
            onDisablePin();
            setPinMode(null);
          }}
          onClose={() => setPinMode(null)}
        />
      )}
    </div>
  );
}
