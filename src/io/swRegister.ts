// CRITICAL: Register Workbox Service Worker ONLY on web/PWA (!Capacitor.isNativePlatform()).
// Inside native Android WebView, an active SW would intercept index.html and block Capacitor bridge injection.

import { Capacitor } from '@capacitor/core';

export function registerPwaServiceWorker(): void {
  if (Capacitor.isNativePlatform()) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Ignore in dev mode where sw.js is not built
    });
  });
}
