import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.aseta.app',
  appName: 'ASETA',
  webDir: 'out',
  server: {
    // Keep https so Web Crypto (crypto.subtle for PIN hashing) is available in Android WebView.
    androidScheme: 'https',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'DARK',
    },
    SplashScreen: {
      backgroundColor: '#0F5C46',
      // Always auto-hide natively so a JS crash or slow bridge cannot leave the
      // Android 12+ system splash on screen forever.
      launchAutoHide: true,
      launchShowDuration: 1500,
      launchFadeOutDuration: 200,
    },
  },
};

export default config;
