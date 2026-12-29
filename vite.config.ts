import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // Also reachable from other devices on the local network.
  server: { host: true },
  preview: { host: true },
  test: { include: ['src/**/*.test.ts'], testTimeout: 120_000 },
});
