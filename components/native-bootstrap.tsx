'use client';

import { useEffect } from 'react';
import { initNativeShell } from '@/lib/native';

/**
 * Boots the native shell from the root layout so it runs on the first route
 * Capacitor loads (`/`), instead of only when the dashboard mounts.
 */
export function NativeBootstrap() {
  useEffect(() => {
    void initNativeShell().catch(() => {});
  }, []);

  return null;
}
