// Minimal emergency fallback stub behind IRenderer (if WebGL is ever unavailable).

import { PALETTE_CORE, SUB, WALL_COLOR } from '../../core/constants.ts';
import type { GameState, LevelData } from '../../core/types.ts';
import type { IRenderer, RenderFrameMeta } from '../renderer.ts';

export class Canvas2dFallbackRenderer implements IRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private width = 640;
  private height = 360;

  init(container: HTMLElement): void {
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  loadLevel(_level: LevelData, _state: GameState): void {
    // Stateless 2D draw
  }

  notifyPullComplete(_groupIndex: number): void {
    // No-op in fallback stub
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    if (this.canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  render(state: GameState, _meta: RenderFrameMeta): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.fillStyle = WALL_COLOR;
    ctx.fillRect(0, 0, this.width, this.height);

    const tile = Math.min(
      (this.width * 0.7) / Math.max(1, state.width),
      (this.height * 0.7) / Math.max(1, state.height + 1),
    );
    const ox = (this.width - state.width * tile) / 2;
    const oy = (this.height + state.height * tile) / 2;

    for (const g of state.groups) {
      const color = g.fixed ? '#556070' : PALETTE_CORE[g.colorIndex % PALETTE_CORE.length]!;
      ctx.fillStyle = color;
      for (const [cx, cy] of g.cells) {
        const px = ox + cx * tile - g.depth * 4;
        const py = oy - (cy + 1) * tile + g.depth * 4;
        ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      }
    }

    // Player marker
    const px = ox + (state.px / SUB) * tile;
    const py = oy - (state.py / SUB) * tile;
    ctx.fillStyle = '#FFF8EB';
    ctx.beginPath();
    ctx.arc(px, py - tile * 0.4, tile * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  dispose(): void {
    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
  }
}
