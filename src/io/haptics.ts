// Fire-and-forget @capacitor/haptics wrapper with global >= 50 ms priority gate.
// Priority: Notification (4) > Heavy/Medium (3) > Light (2) > Selection (1).

import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { HAPTIC_COOLDOWN_MS } from '../core/constants.ts';

export type HapticEventKind =
  | 'grabLatch'
  | 'pullDetent'
  | 'blockedBump'
  | 'switchActivated'
  | 'win'
  | 'rewindTick';

const PRIORITY: Record<HapticEventKind, number> = {
  win: 4,
  blockedBump: 4,
  switchActivated: 4,
  grabLatch: 3,
  pullDetent: 2,
  rewindTick: 1,
};

export class HapticsController {
  private lastFiredMs = 0;
  private lastBlockedMs = 0;
  private lastPriority = 0;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** Stops any queued rewind pulse cadence on pointerup. */
  cancelContinuous(): void {
    this.lastPriority = 0;
  }

  trigger(kind: HapticEventKind): void {
    if (!this.enabled || !Capacitor.isNativePlatform()) return;
    const now = performance.now();

    // Spec: throttle blocked-bump Warning notifications >= 250 ms
    if (kind === 'blockedBump' && now - this.lastBlockedMs < 250) return;

    const prio = PRIORITY[kind];
    if (now - this.lastFiredMs < HAPTIC_COOLDOWN_MS && prio <= this.lastPriority) {
      return;
    }

    this.lastFiredMs = now;
    this.lastPriority = prio;
    if (kind === 'blockedBump') this.lastBlockedMs = now;

    // Strictly fire-and-forget to prevent WebView<->Java IPC backpressure
    switch (kind) {
      case 'win':
        void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
        break;
      case 'blockedBump':
        void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
        break;
      case 'switchActivated':
        void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
        break;
      case 'grabLatch':
        void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
        break;
      case 'pullDetent':
        void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        break;
      case 'rewindTick':
        void Haptics.selectionChanged().catch(() => {});
        break;
    }
  }
}
