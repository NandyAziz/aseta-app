import { describe, expect, it } from 'vitest';
import {
  initNativeShell,
  isNativePlatform,
  mirrorStateToPreferences,
  registerAndroidBackButton,
  restoreStateFromPreferences,
  setNativeSystemBarsStyle,
  triggerHaptic,
} from '@/lib/native';

describe('lib/native web fallbacks', () => {
  it('reports non-native in jsdom/browser', () => {
    expect(isNativePlatform()).toBe(false);
  });

  it('registers a safe no-op back listener and returns a cleanup', async () => {
    const cleanup = await registerAndroidBackButton(() => false);
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });

  it('never throws for haptics on web', async () => {
    await expect(triggerHaptic('light')).resolves.toBeUndefined();
    await expect(triggerHaptic('success')).resolves.toBeUndefined();
    await expect(triggerHaptic('warning')).resolves.toBeUndefined();
    await expect(triggerHaptic('error')).resolves.toBeUndefined();
  });

  it('skips native shell, preferences mirror and restore on web', async () => {
    await expect(initNativeShell()).resolves.toBeUndefined();
    await expect(mirrorStateToPreferences('{"balance":0}')).resolves.toBeUndefined();
    await expect(restoreStateFromPreferences()).resolves.toBeNull();
  });

  it('never throws when switching system-bar tone on web', async () => {
    await expect(setNativeSystemBarsStyle('dark')).resolves.toBeUndefined();
    await expect(setNativeSystemBarsStyle('light')).resolves.toBeUndefined();
  });
});
