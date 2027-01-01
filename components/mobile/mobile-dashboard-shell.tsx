'use client';

import type { ReactNode } from 'react';

type MobileDashboardShellProps = {
  children: ReactNode;
};

/**
 * Native Android shell — full-bleed phone viewport without the web card frame.
 * Native listeners, SystemBars and haptics stay inside AsetaApp/NativeBootstrap.
 */
export default function MobileDashboardShell({ children }: MobileDashboardShellProps) {
  return (
    <div
      data-app-target="native"
      className="min-h-dvh w-full max-w-full overflow-x-clip bg-canvas text-ink antialiased"
    >
      {children}
    </div>
  );
}
