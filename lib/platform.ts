export type AppTarget = 'web' | 'native';

/**
 * Resolves the app target exclusively from the public build-time env flag.
 * This stays deterministic between static export rendering and the browser,
 * avoiding render-time Capacitor checks that would break hydration.
 */
export function getAppTarget(): AppTarget {
  return process.env.NEXT_PUBLIC_APP_TARGET === 'native' ? 'native' : 'web';
}

/** True when this build targets the Capacitor Android shell. */
export function isNativeTarget(): boolean {
  return getAppTarget() === 'native';
}
