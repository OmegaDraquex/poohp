import type { BiomeId, GameState, LevelData, SimEvent } from '../core/types.ts';

export interface SafeCorridorInsets {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface RenderFrameMeta {
  readonly alpha: number;
  readonly cameraYawDeg: number;
  readonly cameraElDeg: number;
  readonly elapsedSec: number;
  readonly insets: SafeCorridorInsets;
}

export interface IRenderer {
  init(container: HTMLElement): void;
  loadLevel(level: LevelData, state: GameState): void;
  render(state: GameState, meta: RenderFrameMeta): void;
  resize(width: number, height: number): void;
  notifyPullComplete(groupIndex: number): void;
  notifySimEvent?(ev: SimEvent, state: GameState): void;
  setThemeOverride?(theme: BiomeId | null): void;
  dispose(): void;
}
