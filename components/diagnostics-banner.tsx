'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { copyText } from '@/utils/clipboard';
import {
  formatDiagnostics,
  getDiagnosticsServerSnapshot,
  getDiagnosticsSnapshot,
  subscribeDiagnostics,
} from '@/lib/diagnostics';

/**
 * Lightweight diagnostic banner shown when an uncaught runtime error occurs.
 * Gives physical-device users a readable, copyable log without chrome://inspect.
 */
export function DiagnosticsBanner() {
  const entries = useSyncExternalStore(
    subscribeDiagnostics,
    getDiagnosticsSnapshot,
    getDiagnosticsServerSnapshot,
  );
  const latest = entries[0] ?? null;
  const [dismissedId, setDismissedId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!latest || dismissedId === latest.id) return null;

  const handleCopy = async () => {
    const ok = await copyText(formatDiagnostics(entries));
    if (ok) setCopied(true);
  };

  return (
    <div
      role="alert"
      data-testid="diagnostics-banner"
      className="safe-toast-top fixed inset-x-0 z-60 mx-auto w-full max-w-[430px] px-3"
    >
      <div className="rounded-xl border border-danger/40 bg-surface p-3 shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-wide text-danger">
          Kesalahan tak tertangani
        </p>
        <p className="mt-1 line-clamp-2 break-words text-xs text-ink-soft">
          {latest.message}
        </p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-11 flex-1 rounded-lg border border-hairline bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {copied ? 'Log Tersalin' : 'Salin Log'}
          </button>
          <button
            type="button"
            onClick={() => setDismissedId(latest.id)}
            aria-label="Tutup notifikasi kesalahan"
            className="min-h-11 rounded-lg border border-hairline bg-surface px-3 text-xs font-semibold text-ink-soft transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
