import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn<() => boolean>(() => true),
  setSystemBarStyle: vi.fn<(options: { style: string }) => Promise<void>>(async () => {}),
  splashHide: vi.fn<() => Promise<void>>(async () => {}),
  preferencesGet: vi.fn<
    (options: { key: string }) => Promise<{ value: string | null }>
  >(async () => ({ value: null })),
  preferencesSet: vi.fn<(options: { key: string; value: string }) => Promise<void>>(
    async () => {},
  ),
  appAddListener: vi.fn<
    (event: string, handler: () => void) => Promise<{ remove: () => Promise<void> }>
  >(async () => ({ remove: async () => {} })),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: mocks.isNativePlatform },
  SystemBars: { setStyle: mocks.setSystemBarStyle },
  SystemBarsStyle: { Dark: 'DARK', Light: 'LIGHT' },
}));

vi.mock('@capacitor/splash-screen', () => ({
  SplashScreen: { hide: mocks.splashHide },
}));

vi.mock('@capacitor/preferences', () => ({
  Preferences: { get: mocks.preferencesGet, set: mocks.preferencesSet },
}));

vi.mock('@capacitor/app', () => ({
  App: { addListener: mocks.appAddListener, exitApp: vi.fn(async () => {}) },
}));

describe('lib/native native startup resilience', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.resetAllMocks();
    mocks.isNativePlatform.mockReturnValue(true);
    mocks.setSystemBarStyle.mockImplementation(async () => {});
    mocks.splashHide.mockImplementation(async () => {});
    mocks.preferencesGet.mockImplementation(async () => ({ value: null }));
    mocks.preferencesSet.mockImplementation(async () => {});
    mocks.appAddListener.mockImplementation(async () => ({ remove: async () => {} }));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('hides the splash without waiting for a hanging SystemBars bridge', async () => {
    mocks.setSystemBarStyle.mockImplementation(() => new Promise<void>(() => {}));
    const { initNativeShell } = await import('@/lib/native');

    await initNativeShell();

    expect(mocks.setSystemBarStyle).toHaveBeenCalledWith({ style: 'LIGHT' });
    expect(mocks.splashHide).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
  });

  it('settles initNativeShell via timeout when SplashScreen.hide hangs', async () => {
    mocks.splashHide.mockImplementation(() => new Promise<void>(() => {}));
    const { initNativeShell } = await import('@/lib/native');

    const startup = initNativeShell();
    await vi.advanceTimersByTimeAsync(2500);

    await expect(startup).resolves.toBeUndefined();
    expect(mocks.splashHide).toHaveBeenCalled();
  });

  it('returns null from Preferences restore when the bridge hangs', async () => {
    mocks.preferencesGet.mockImplementation(() => new Promise(() => {}));
    const { restoreStateFromPreferences } = await import('@/lib/native');

    const restore = restoreStateFromPreferences();
    await vi.advanceTimersByTimeAsync(2000);

    await expect(restore).resolves.toBeNull();
  });

  it('returns a safe cleanup when the back-button bridge hangs', async () => {
    mocks.appAddListener.mockImplementation(() => new Promise(() => {}));
    const { registerAndroidBackButton } = await import('@/lib/native');

    const pending = registerAndroidBackButton(() => false);
    await vi.advanceTimersByTimeAsync(2000);
    const cleanup = await pending;

    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });
});
