import { networkInterfaces } from 'node:os';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/** This computer's address on the local network, so that links shared from localhost work on other devices too. */
const lanHost = (): string => {
  const found = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((x) => x.family === 'IPv4' && !x.internal).map((x) => ({ name, address: x.address })));
  // Wi-Fi and cable before VPNs and virtual machines.
  return (found.find(({ name }) => /^(en|eth|wl)/i.test(name)) ?? found[0])?.address ?? '';
};

export default defineConfig(({ command }) => ({
  // Relative, because GitHub Pages serves the app from a subfolder.
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
  define: { __LAN_HOST__: JSON.stringify(command === 'serve' ? lanHost() : '') },
  // Also reachable from other devices on the local network.
  server: { host: true },
  preview: { host: true },
  test: { include: ['src/**/*.test.ts'], testTimeout: 120_000 },
}));
