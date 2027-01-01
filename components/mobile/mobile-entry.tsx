'use client';

import { useState, useSyncExternalStore } from 'react';
import AsetaApp from '@/components/aseta/aseta-app';
import MobileOnboarding from '@/components/mobile/mobile-onboarding';

export const ONBOARDING_STORAGE_KEY = 'aseta_onboarding_done';
const ONBOARDING_EVENT = 'aseta:onboarding-done';

function subscribeOnboarding(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(ONBOARDING_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(ONBOARDING_EVENT, callback);
  };
}

function readOnboardingDone(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getServerOnboardingDone(): null {
  return null;
}

/**
 * Native entry for the Capacitor build: neutral splash while storage is read,
 * then onboarding on first launch or the inline dashboard once completed.
 */
export default function MobileEntry() {
  const storedDone = useSyncExternalStore(
    subscribeOnboarding,
    readOnboardingDone,
    getServerOnboardingDone,
  );
  const [sessionDone, setSessionDone] = useState(false);

  const done = sessionDone || storedDone === true;
  const checked = sessionDone || storedDone !== null;

  function handleComplete() {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '1');
    } catch {
      // Storage may be unavailable; still continue into the dashboard for this session.
    }
    setSessionDone(true);
    try {
      window.dispatchEvent(new Event(ONBOARDING_EVENT));
    } catch {
      // Custom event dispatch is best-effort only.
    }
  }

  if (!checked) {
    return (
      <div
        data-testid="mobile-entry-splash"
        aria-hidden="true"
        className="min-h-dvh w-full max-w-full overflow-x-clip bg-[#0F5C46]"
      />
    );
  }

  if (!done) {
    return <MobileOnboarding onComplete={handleComplete} />;
  }

  return <AsetaApp />;
}
