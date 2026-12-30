'use client';

import { ErrorPanel } from '@/components/error-panel';
import './globals.css';

type GlobalErrorProps = {
  error: unknown;
  retry: () => void;
};

export default function GlobalError({ error, retry }: GlobalErrorProps) {
  return (
    <html lang="id" className="h-full">
      <body className="min-h-full bg-canvas text-ink antialiased">
        <title>ASETA — Terjadi Kesalahan</title>
        <ErrorPanel error={error} onRetry={retry} />
      </body>
    </html>
  );
}
