'use client';

import { useEffect } from 'react';
import { initNativeShell } from '@/lib/native';
import { recordDiagnostic } from '@/lib/diagnostics';
import { DiagnosticsBanner } from '@/components/diagnostics-banner';

/**
 * Boots the native shell from the root layout so it runs on the first route
 * Capacitor loads (`/`), instead of only when the dashboard mounts. Also keeps
 * CSS viewport variables in sync with the virtual keyboard and captures
 * uncaught runtime errors for the diagnostic banner.
 */
export function NativeBootstrap() {
  useEffect(() => {
    void initNativeShell().catch(() => {});
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let frame = 0;

    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = Math.round(viewport.height);
        if (height > 0) {
          root.style.setProperty('--app-visual-height', `${height}px`);
        }
        const offsetTop = Math.max(0, Math.round(viewport.offsetTop));
        root.style.setProperty('--app-visual-offset-top', `${offsetTop}px`);
      });
    };

    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
      root.style.removeProperty('--app-visual-height');
      root.style.removeProperty('--app-visual-offset-top');
    };
  }, []);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      const message =
        event.message || (event.error instanceof Error ? event.error.message : '');
      if (!message || /ResizeObserver loop/i.test(message)) return;
      recordDiagnostic('error', event.error ?? new Error(message));
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      recordDiagnostic('rejection', event.reason);
    };
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  return <DiagnosticsBanner />;
}
