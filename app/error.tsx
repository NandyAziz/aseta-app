'use client';

import { ErrorPanel } from '@/components/error-panel';

type ErrorBoundaryProps = {
  error: unknown;
  retry: () => void;
};

export default function Error({ error, retry }: ErrorBoundaryProps) {
  return <ErrorPanel error={error} onRetry={retry} />;
}
