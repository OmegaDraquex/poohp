import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.BASE_PATH || './';

export default defineConfig({
  base,
  define: {
    __SW_VERSION__: JSON.stringify(Date.now().toString(36)),
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // Explicitly registered in src/io/swRegister.ts ONLY when !Capacitor.isNativePlatform()
      includeAssets: ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', '.nojekyll'],
      manifest: false, // Served from public/manifest.json with relative ./ paths
      workbox: {
        // Precache immutable hashed JS/CSS & icons; handle HTML navigation Network-First so deploys show immediately!
        globPatterns: ['**/*.{js,css,ico,png,svg,json}'],
        navigateFallback: null,
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'poohp-html-nav',
              networkTimeoutSeconds: 4,
              expiration: {
                maxEntries: 4,
              },
            },
          },
        ],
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
