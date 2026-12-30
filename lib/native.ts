import { Capacitor } from '@capacitor/core';

export type HapticType = 'light' | 'success' | 'warning' | 'error';

// Native bridge calls can hang on some WebView/plugin combinations. Bound every
// call so startup and user actions never wait indefinitely.
const PLUGIN_TIMEOUT_MS = 1500;
const SPLASH_HIDE_TIMEOUT_MS = 1200;

type TimeoutResult<T> = { ok: true; value: T } | { ok: false };

/**
 * Runs a promise with a timeout. Resolves to `{ ok: false }` on timeout or
 * rejection and never throws, so callers can keep UI state consistent.
 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<TimeoutResult<T>> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ ok: false });
    }, ms);
    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: true, value });
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: false });
      },
    );
  });
}

/**
 * True only inside a Capacitor native shell. Guarded for SSR, static export,
 * jsdom, and normal browsers.
 */
export function isNativePlatform(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Registers the Android hardware back button. The handler returns `true` when
 * it consumed the event; otherwise the app exits. Returns a cleanup function
 * that is always safe to call, including on the web where it is a no-op.
 */
export async function registerAndroidBackButton(
  handler: () => boolean | void,
): Promise<() => void> {
  if (!isNativePlatform()) return () => {};

  try {
    const result = await withTimeout(
      (async () => {
        const { App } = await import('@capacitor/app');
        return App.addListener('backButton', () => {
          let handled = false;
          try {
            handled = handler() === true;
          } catch {
            handled = false;
          }
          if (!handled) {
            try {
              void App.exitApp().catch(() => {});
            } catch {
              // Ignore exit failures (e.g. unsupported platform).
            }
          }
        });
      })(),
      PLUGIN_TIMEOUT_MS,
    );
    if (!result.ok) return () => {};
    const listener = result.value;
    return () => {
      try {
        void withTimeout(
          Promise.resolve().then(() => listener.remove()),
          PLUGIN_TIMEOUT_MS,
        );
      } catch {
        // Ignore listener cleanup failures.
      }
    };
  } catch {
    return () => {};
  }
}

/**
 * Subscribes to Capacitor app foreground/background changes. Returns a safe
 * cleanup function and is a no-op on web/SSR/jsdom. Every bridge call is
 * bounded by the shared plugin timeout so a hanging listener never blocks UI.
 */
export async function registerAppStateListener(
  handler: (isActive: boolean) => void,
): Promise<() => void> {
  if (!isNativePlatform()) return () => {};

  try {
    const result = await withTimeout(
      (async () => {
        const { App } = await import('@capacitor/app');
        return App.addListener('appStateChange', event => {
          try {
            handler(event.isActive === true);
          } catch {
            // Listener failures must never break native lifecycle handling.
          }
        });
      })(),
      PLUGIN_TIMEOUT_MS,
    );
    if (!result.ok) return () => {};
    const listener = result.value;
    return () => {
      try {
        void withTimeout(
          Promise.resolve().then(() => listener.remove()),
          PLUGIN_TIMEOUT_MS,
        );
      } catch {
        // Ignore listener cleanup failures.
      }
    };
  } catch {
    return () => {};
  }
}

/** Thin, best-effort haptic wrapper; never throws on web or native errors. */
export async function triggerHaptic(type: HapticType): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    await withTimeout(
      (async () => {
        const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
        if (type === 'light') {
          await Haptics.impact({ style: ImpactStyle.Light });
        } else if (type === 'success') {
          await Haptics.notification({ type: NotificationType.Success });
        } else if (type === 'warning') {
          await Haptics.notification({ type: NotificationType.Warning });
        } else {
          await Haptics.notification({ type: NotificationType.Error });
        }
      })(),
      PLUGIN_TIMEOUT_MS,
    );
  } catch {
    // Haptics are optional niceties; never interrupt the UI on failure.
  }
}

let nativeShellStarted = false;

/**
 * Switches the native system-bar foreground to match the active screen tone:
 * `dark` for the dark Scan QRIS viewfinder (light icons), `light` for the
 * light ASETA surfaces (dark icons). No-op on web/SSR/jsdom.
 */
export async function setNativeSystemBarsStyle(tone: 'light' | 'dark'): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    await withTimeout(
      (async () => {
        const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
        await SystemBars.setStyle({
          style: tone === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
        });
      })(),
      PLUGIN_TIMEOUT_MS,
    );
  } catch {
    // Ignore plugin import or system bar styling failures.
  }
}

/**
 * Applies the light ASETA system-bar style and hides the native splash screen.
 * The splash hide runs independently of system-bar styling, is bounded by a
 * timeout, and retries once via a short safety timer so the app can never
 * remain stuck behind the native splash.
 */
export async function initNativeShell(): Promise<void> {
  if (!isNativePlatform() || nativeShellStarted) return;
  nativeShellStarted = true;

  // Fire-and-forget: a slow or hanging SystemBars bridge must not delay hide().
  void setNativeSystemBarsStyle('light');

  try {
    const moduleResult = await withTimeout(
      import('@capacitor/splash-screen'),
      PLUGIN_TIMEOUT_MS,
    );
    if (!moduleResult.ok) return;
    const { SplashScreen } = moduleResult.value;

    let hidden = false;
    const hide = async () => {
      if (hidden) return true;
      const result = await withTimeout(
        Promise.resolve().then(() => SplashScreen.hide()),
        SPLASH_HIDE_TIMEOUT_MS,
      );
      if (result.ok) hidden = true;
      return result.ok;
    };

    const safetyTimer = setTimeout(() => {
      void hide();
    }, 800);
    const firstAttempt = await hide();
    if (firstAttempt) clearTimeout(safetyTimer);
  } catch {
    // Splash screen is optional; continue booting the web app.
  }
}

const STATE_PREFERENCES_KEY = 'aseta-savings-state';

/**
 * Best-effort asynchronous mirror of the serialized state after a successful
 * localStorage write. localStorage stays the synchronous source of truth.
 */
export async function mirrorStateToPreferences(serialized: string): Promise<void> {
  if (!isNativePlatform()) return;

  try {
    await withTimeout(
      (async () => {
        const { Preferences } = await import('@capacitor/preferences');
        await Preferences.set({ key: STATE_PREFERENCES_KEY, value: serialized });
      })(),
      PLUGIN_TIMEOUT_MS,
    );
  } catch {
    // Backup mirroring is best-effort only.
  }
}

export type PreferencesRestoreResult =
  | { ok: true; value: string | null }
  | { ok: false };

/**
 * Detailed Preferences read used during startup so a timeout/plugin failure is
 * distinguishable from an empty backup (callers must not overwrite the backup
 * with INITIAL_STATE when the read itself failed).
 */
export async function restoreStateFromPreferencesDetailed(): Promise<PreferencesRestoreResult> {
  if (!isNativePlatform()) return { ok: true, value: null };

  try {
    const result = await withTimeout(
      (async () => {
        const { Preferences } = await import('@capacitor/preferences');
        const { value } = await Preferences.get({ key: STATE_PREFERENCES_KEY });
        return value;
      })(),
      PLUGIN_TIMEOUT_MS,
    );
    if (!result.ok) return { ok: false };
    return { ok: true, value: typeof result.value === 'string' ? result.value : null };
  } catch {
    return { ok: false };
  }
}

/**
 * Reads the native Preferences backup. Callers must only restore when
 * localStorage is empty so localStorage remains authoritative.
 */
export async function restoreStateFromPreferences(): Promise<string | null> {
  const result = await restoreStateFromPreferencesDetailed();
  return result.ok ? result.value : null;
}
