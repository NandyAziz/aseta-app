import { afterEach, describe, expect, it } from 'vitest';
import { getAppTarget, isNativeTarget } from '@/lib/platform';

const ORIGINAL_TARGET = process.env.NEXT_PUBLIC_APP_TARGET;

afterEach(() => {
  if (ORIGINAL_TARGET === undefined) {
    delete process.env.NEXT_PUBLIC_APP_TARGET;
  } else {
    process.env.NEXT_PUBLIC_APP_TARGET = ORIGINAL_TARGET;
  }
});

describe('platform target detection', () => {
  it('defaults to web when NEXT_PUBLIC_APP_TARGET is unset', () => {
    delete process.env.NEXT_PUBLIC_APP_TARGET;
    expect(getAppTarget()).toBe('web');
    expect(isNativeTarget()).toBe(false);
  });

  it('returns web for an explicit web target', () => {
    process.env.NEXT_PUBLIC_APP_TARGET = 'web';
    expect(getAppTarget()).toBe('web');
    expect(isNativeTarget()).toBe(false);
  });

  it('returns native only for the exact native flag', () => {
    process.env.NEXT_PUBLIC_APP_TARGET = 'native';
    expect(getAppTarget()).toBe('native');
    expect(isNativeTarget()).toBe(true);
  });

  it('treats other values as web', () => {
    for (const value of ['NATIVE', 'android', 'mobile', '']) {
      process.env.NEXT_PUBLIC_APP_TARGET = value;
      expect(getAppTarget()).toBe('web');
      expect(isNativeTarget()).toBe(false);
    }
  });
});
