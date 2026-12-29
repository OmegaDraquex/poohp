// Persistent save layer: localStorage + @capacitor/preferences mirror + navigator.storage.persist() on PWA.

import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const STORAGE_KEY = 'poohp_save_v1';

export interface LevelProgress {
  solved: boolean;
  bestMoves: number | null;
  parCleared: boolean;
}

export interface SaveData {
  lastLevelId: string;
  muted: boolean;
  hapticsEnabled: boolean;
  progress: Record<string, LevelProgress>;
}

const DEFAULT_SAVE: SaveData = {
  lastLevelId: 'lvl_001',
  muted: false,
  hapticsEnabled: true,
  progress: {},
};

export async function requestPersistentStorage(): Promise<void> {
  if (!Capacitor.isNativePlatform() && typeof navigator !== 'undefined' && navigator.storage?.persist) {
    try {
      await navigator.storage.persist();
    } catch {
      // Best effort
    }
  }
}

export async function loadSaveData(): Promise<SaveData> {
  let raw: string | null = null;

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await Preferences.get({ key: STORAGE_KEY });
      raw = res.value;
    } catch {
      raw = null;
    }
  }

  if (!raw && typeof localStorage !== 'undefined') {
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  }

  if (!raw) return { ...DEFAULT_SAVE, progress: {} };

  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      lastLevelId: parsed.lastLevelId ?? DEFAULT_SAVE.lastLevelId,
      muted: parsed.muted ?? false,
      hapticsEnabled: parsed.hapticsEnabled ?? true,
      progress: parsed.progress ?? {},
    };
  } catch {
    return { ...DEFAULT_SAVE, progress: {} };
  }
}

export async function persistSaveData(data: SaveData): Promise<void> {
  const json = JSON.stringify(data);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, json);
    } catch {
      // Ignore private-browsing quota errors
    }
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await Preferences.set({ key: STORAGE_KEY, value: json });
    } catch {
      // Ignore
    }
  }
}
