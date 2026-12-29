import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(process.cwd()),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
    // Full-app jsdom renders with Recharts + AnimatePresence are slow on 8 GB Windows machines.
    testTimeout: 15_000,
    env: { TZ: 'Asia/Jakarta' },
    coverage: {
      provider: 'v8',
      include: ['utils/aseta.ts'],
      reporter: ['text', 'json-summary'],
      reportsDirectory: './coverage',
      reportOnFailure: true,
    },
  },
});
