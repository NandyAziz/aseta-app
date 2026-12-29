import { Capacitor } from '@capacitor/core';

export type HapticType = 'light' | 'success' | 'warning' | 'error';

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
    const { App } = await import('@capacitor/app');
    const listener = await App.addListener('backButton', () => {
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
    return () => {
      try {
        void listener.remove().catch(() => {});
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
    const { SystemBars, SystemBarsStyle } = await import('@capacitor/core');
    try {
      await SystemBars.setStyle({
        style: tone === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      });
    } catch {
      // Ignore unsupported system bar styling.
    }
  } catch {
    // Ignore plugin import failures.
  }
}

/**
 * Applies the light ASETA system-bar style and hides the native splash screen.
 * The splash is still hidden by a short safety timer if the first call fails so
 * the app can never remain stuck behind it.
 */
export async function initNativeShell(): Promise<void> {
  if (!isNativePlatform() || nativeShellStarted) return;
  nativeShellStarted = true;

  await setNativeSystemBarsStyle('light');

  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    let done = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const hide = async () => {
      if (done) return;
      try {
        await SplashScreen.hide();
        done = true;
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      } catch {
        // The safety timer will retry once.
      }
    };
    timer = setTimeout(() => {
      void hide();
    }, 800);
    await hide();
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
    const { Preferences } = await import('@capacitor/preferences');
    await Preferences.set({ key: STATE_PREFERENCES_KEY, value: serialized });
  } catch {
    // Backup mirroring is best-effort only.
  }
}

/**
 * Reads the native Preferences backup. Callers must only restore when
 * localStorage is empty so localStorage remains authoritative.
 */
export async function restoreStateFromPreferences(): Promise<string | null> {
  if (!isNativePlatform()) return null;

  try {
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key: STATE_PREFERENCES_KEY });
    return typeof value === 'string' ? value : null;
  } catch {
    return null;
  }
}
