// CRITICAL: Register Workbox Service Worker ONLY on web/PWA (!Capacitor.isNativePlatform()).
// Inside native Android WebView, an active SW would intercept index.html and block Capacitor bridge injection.

import { Capacitor } from '@capacitor/core';

declare const __SW_VERSION__: string;

export function registerPwaServiceWorker(): void {
  if (Capacitor.isNativePlatform()) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  // Only reload when an EXISTING Service Worker is replaced by a newer build,
  // and guard with a 10s cooldown so a browser can never enter a reload loop.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    try {
      const last = Number(sessionStorage.getItem('poohp_sw_reload') || '0');
      if (Date.now() - last < 10_000) return;
      sessionStorage.setItem('poohp_sw_reload', String(Date.now()));
    } catch {
      // Ignore storage errors in private browsing
    }
    reloaded = true;
    window.location.reload();
  });

  const doRegister = () => {
    const swUrl = `./sw.js?v=${typeof __SW_VERSION__ !== 'undefined' ? __SW_VERSION__ : '1'}`;
    navigator.serviceWorker
      .register(swUrl, { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        void reg.update().catch(() => {});
      })
      .catch(() => {
        // Ignore in dev mode where sw.js is not built
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}
