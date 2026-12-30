'use client';

import { useEffect, useRef, useState } from 'react';
import { copyText } from '@/utils/clipboard';
import { formatDiagnostics, recordDiagnostic } from '@/lib/diagnostics';

type ErrorLike = {
  name?: unknown;
  message?: unknown;
  digest?: unknown;
};

function describeError(error: unknown): { message: string; digest: string | null } {
  try {
    if (error instanceof Error) {
      const digest = (error as Error & { digest?: unknown }).digest;
      return {
        message: error.message || error.name || 'Kesalahan tidak diketahui',
        digest: typeof digest === 'string' && digest.length > 0 ? digest : null,
      };
    }
    if (typeof error === 'string' && error.trim().length > 0) {
      return { message: error, digest: null };
    }
    if (error && typeof error === 'object') {
      const candidate = error as ErrorLike;
      if (typeof candidate.message === 'string' && candidate.message.trim().length > 0) {
        return {
          message: candidate.message,
          digest: typeof candidate.digest === 'string' && candidate.digest.length > 0 ? candidate.digest : null,
        };
      }
      try {
        const serialized = JSON.stringify(error);
        if (serialized && serialized !== '{}') {
          return { message: serialized, digest: null };
        }
      } catch {
        // Fall through to the generic message.
      }
    }
  } catch {
    // Fall through to the generic message.
  }
  return { message: 'Kesalahan tidak diketahui', digest: null };
}

type ErrorPanelProps = {
  error: unknown;
  onRetry: () => void;
};

/**
 * Shared lightweight fallback screen for route and global error boundaries.
 * Displays the actual client error message so WebView failures are diagnosable
 * instead of leaving the user on an endless loading screen.
 */
export function ErrorPanel({ error, onRetry }: ErrorPanelProps) {
  const { message, digest } = describeError(error);
  const recordedRef = useRef<unknown>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (recordedRef.current === error) return;
    recordedRef.current = error;
    recordDiagnostic('boundary', error);
  }, [error]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    const ok = await copyText(formatDiagnostics());
    if (ok) setCopied(true);
  };

  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center bg-canvas px-4 py-10 text-ink">
      <section
        role="alert"
        className="w-full max-w-sm rounded-2xl border border-hairline bg-surface p-5"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-danger">
          Terjadi Kesalahan
        </p>
        <h1 className="mt-2 text-lg font-bold tracking-tight">
          Aplikasi berhenti di layar ini
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Silakan coba lagi. Jika masalah berlanjut, muat ulang aplikasi.
        </p>
        <pre
          data-testid="error-message"
          className="mt-4 max-h-48 select-text overflow-auto whitespace-pre-wrap break-words rounded-xl bg-subtle p-3 font-mono text-xs text-ink"
        >
          {message}
          {digest ? `\nKode: ${digest}` : ''}
        </pre>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Coba Lagi
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-11 rounded-xl border border-hairline bg-surface px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            {copied ? 'Detail Tersalin' : 'Salin Detail Error'}
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-11 rounded-xl border border-hairline bg-surface px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Muat Ulang Aplikasi
          </button>
        </div>
      </section>
    </main>
  );
}
