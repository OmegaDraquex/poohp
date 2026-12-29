import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH || './';

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // Explicitly registered in src/io/swRegister.ts ONLY when !Capacitor.isNativePlatform()
      includeAssets: ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', '.nojekyll'],
      manifest: false, // Served from public/manifest.json with relative ./ paths
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,json}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
