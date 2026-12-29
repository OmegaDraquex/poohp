// Android backButton & visibilitychange lifecycle controller.

import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export interface LifecycleHandlers {
  readonly onPause: () => void;
  readonly onResume: () => void;
  /** Returns true if an overlay/modal/drawer was open and dismissed. */
  readonly onDismissOverlay: () => boolean;
}

export function attachLifecycle(handlers: LifecycleHandlers): () => void {
  const onVis = (): void => {
    if (document.hidden) handlers.onPause();
    else handlers.onResume();
  };
  document.addEventListener('visibilitychange', onVis);

  const cleanups: Array<() => void> = [
    () => document.removeEventListener('visibilitychange', onVis),
  ];

  if (Capacitor.isNativePlatform()) {
    const backHandle = App.addListener('backButton', () => {
      if (!handlers.onDismissOverlay()) {
        void App.minimizeApp().catch(() => {});
      }
    });
    const stateHandle = App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) handlers.onResume();
      else handlers.onPause();
    });
    cleanups.push(() => {
      void backHandle.then((h) => h.remove());
      void stateHandle.then((h) => h.remove());
    });
  }

  return () => {
    for (const c of cleanups) c();
  };
}
