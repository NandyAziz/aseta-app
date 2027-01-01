import type { ReactNode } from 'react';

type WebDashboardShellProps = {
  children: ReactNode;
};

/** Browser shell keeps the existing canvas and lets the centred 430px app frame handle layout. */
export default function WebDashboardShell({ children }: WebDashboardShellProps) {
  return (
    <div
      data-app-target="web"
      className="min-h-dvh w-full max-w-full overflow-x-clip bg-canvas text-ink antialiased"
    >
      {children}
    </div>
  );
}
