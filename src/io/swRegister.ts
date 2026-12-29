// CRITICAL: Register Workbox Service Worker ONLY on web/PWA (!Capacitor.isNativePlatform()).
// Inside native Android WebView, an active SW would intercept index.html and block Capacitor bridge injection.

import { Capacitor } from '@capacitor/core';

declare const __SW_VERSION__: string;

export function registerPwaServiceWorker(): void {
  if (Capacitor.isNativePlatform()) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    const swUrl = `./sw.js?v=${typeof __SW_VERSION__ !== 'undefined' ? __SW_VERSION__ : '1'}`;
    navigator.serviceWorker
      .register(swUrl, { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        void reg.update().catch(() => {});
      })
      .catch(() => {
        // Ignore in dev mode where sw.js is not built
      });
  });
}
