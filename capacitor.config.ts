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
      launchAutoHide: false,
    },
  },
};

export default config;
