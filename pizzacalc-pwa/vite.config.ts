import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/pizzacalc/',
  server: { port: 3000 },
  build: { outDir: 'build' },
  plugins: [
    react(),
    VitePWA({
      // Ask before updating, so a recipe never reloads mid-bake.
      registerType: 'prompt',
      manifest: false, // public/manifest.json
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,json}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { environment: 'happy-dom' },
});
