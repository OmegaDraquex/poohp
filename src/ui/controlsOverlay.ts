import { UNDO_HOLD_REWIND_MS } from '../core/constants.ts';
import type { GameState, LevelData } from '../core/types.ts';
import type { StickState } from '../input/virtualStick.ts';
import type { SaveData } from '../io/storage.ts';
import type { SafeCorridorInsets } from '../render/renderer.ts';
import { buildLevelCardSvg } from './levelCardQr.ts';

export interface HudCallbacks {
  readonly onJump: () => void;
  readonly onGrabToggle: () => void;
  readonly onUndo: () => void;
  readonly onRewindHeldChange: (held: boolean) => void;
  readonly onPeekDelta: (delta: -1 | 1) => void;
  readonly onRestart: () => void;
  readonly onToggleMute: () => boolean;
  readonly onSelectLevel: (levelId: string) => void;
  readonly onNextLevel: () => void;
  readonly onExportBlueprint: () => Promise<{ url: string; code: string }>;
  readonly onImportBlueprint: (code: string) => Promise<void>;
  readonly onFirstGesture: () => void;
}

export class ControlsOverlay {
  readonly root: HTMLDivElement;
  readonly stickZone: HTMLDivElement;
  private readonly stickRing: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly titleEl: HTMLSpanElement;
  private readonly statsEl: HTMLSpanElement;
  private readonly grabBtn: HTMLButtonElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly peekLabel: HTMLButtonElement;

  private readonly levelModal: HTMLDivElement;
  private readonly levelGrid: HTMLDivElement;
  private readonly shareModal: HTMLDivElement;
  private readonly shareUrlInput: HTMLInputElement;
  private readonly importInput: HTMLInputElement;
  private readonly qrPreview: HTMLDivElement;
  private readonly winBanner: HTMLDivElement;
  private readonly winStatsEl: HTMLParagraphElement;
  private readonly toastEl: HTMLDivElement;

  private rewindTimer: number | null = null;
  private toastTimer: number | null = null;
  private currentCardSvg = '';
  private currentLevelTitle = '';

  constructor(parent: HTMLElement, private readonly cb: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-title-card" data-action="levels" title="Select Level">
          <span class="hud-level-name">Poohp</span>
          <span class="hud-stats">Moves 0 / Par 3</span>
        </div>
        <div class="hud-pill-group">
          <button class="hud-btn" data-action="peek-left" title="Peek Left (Q)">&#9664;</button>
          <button class="hud-btn" data-action="peek-reset" title="Camera Yaw">0°</button>
          <button class="hud-btn" data-action="peek-right" title="Peek Right (E)">&#9654;</button>
          <button class="hud-btn" data-action="undo" title="Undo / Hold to Rewind (U)">&#8630;</button>
          <button class="hud-btn" data-action="restart" title="Restart (R)">&#8635;</button>
          <button class="hud-btn" data-action="share" title="Blueprint Code & Level Card">QR</button>
          <button class="hud-btn" data-action="mute" title="Toggle Audio">&#128266;</button>
        </div>
      </div>

      <div class="stick-zone"></div>
      <div class="stick-ring"></div>
      <div class="stick-knob"></div>

      <div class="action-cluster">
        <button class="action-btn btn-grab" data-action="grab">GRAB</button>
        <button class="action-btn btn-jump" data-action="jump">JUMP</button>
      </div>

      <div class="win-banner">
        <h3 style="margin:0 0 6px;color:#F0B429;">Lantern Reached!</h3>
        <p class="win-stats" style="margin:0 0 14px;font-size:13px;color:#CBD5E1;"></p>
        <div class="modal-row" style="justify-content:center;">
          <button class="hud-btn" data-action="win-replay">Replay</button>
          <button class="hud-btn active" data-action="win-next">Next Level &rarr;</button>
        </div>
      </div>

      <div class="modal-backdrop" data-modal="levels">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">Campaign Levels</h3>
            <button class="hud-btn" data-close="levels">&times;</button>
          </div>
          <div class="level-grid"></div>
        </div>
      </div>

      <div class="modal-backdrop" data-modal="share">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">Blueprint Code &amp; Level Card</h3>
            <button class="hud-btn" data-close="share">&times;</button>
          </div>
          <div style="font-size:12px;color:#CBD5E1;">Share current level link (<code>#L=</code>):</div>
          <input class="blueprint-input" data-role="share-url" readonly />
          <div class="modal-row">
            <button class="hud-btn active" data-action="copy-url">Copy Link</button>
            <button class="hud-btn" data-action="download-qr">Download Level Card SVG</button>
          </div>
          <div class="qr-preview"></div>
          <div style="font-size:12px;color:#CBD5E1;margin-top:14px;">Load a Blueprint Code (<code>#L=...</code>):</div>
          <input class="blueprint-input" data-role="import-code" placeholder="Paste #L=... or full URL" />
          <div class="modal-row">
            <button class="hud-btn active" data-action="load-code">Load Blueprint</button>
          </div>
        </div>
      </div>

      <div class="toast"></div>
    `;

    parent.appendChild(this.root);

    this.stickZone = this.root.querySelector('.stick-zone')!;
    this.stickRing = this.root.querySelector('.stick-ring')!;
    this.stickKnob = this.root.querySelector('.stick-knob')!;
    this.titleEl = this.root.querySelector('.hud-level-name')!;
    this.statsEl = this.root.querySelector('.hud-stats')!;
    this.grabBtn = this.root.querySelector('[data-action="grab"]')!;
    this.muteBtn = this.root.querySelector('[data-action="mute"]')!;
    this.peekLabel = this.root.querySelector('[data-action="peek-reset"]')!;

    this.levelModal = this.root.querySelector('[data-modal="levels"]')!;
    this.levelGrid = this.root.querySelector('.level-grid')!;
    this.shareModal = this.root.querySelector('[data-modal="share"]')!;
    this.shareUrlInput = this.root.querySelector('[data-role="share-url"]')!;
    this.importInput = this.root.querySelector('[data-role="import-code"]')!;
    this.qrPreview = this.root.querySelector('.qr-preview')!;
    this.winBanner = this.root.querySelector('.win-banner')!;
    this.winStatsEl = this.root.querySelector('.win-stats')!;
    this.toastEl = this.root.querySelector('.toast')!;

    this.bindEvents();
  }

  private bindEvents(): void {
    const unlock = () => this.cb.onFirstGesture();

    // Pointer-down instant triggers for tactile Jump & Grab
    const jumpBtn = this.root.querySelector('[data-action="jump"]') as HTMLButtonElement;
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      this.cb.onJump();
    });

    this.grabBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      this.cb.onGrabToggle();
    });

    // Undo tap / Hold >= 350 ms continuous Rewind
    const undoBtn = this.root.querySelector('[data-action="undo"]') as HTMLButtonElement;
    const endRewind = () => {
      if (this.rewindTimer !== null) {
        window.clearTimeout(this.rewindTimer);
        this.rewindTimer = null;
      }
      this.cb.onRewindHeldChange(false);
    };
    undoBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      this.cb.onUndo();
      this.rewindTimer = window.setTimeout(() => {
        this.cb.onRewindHeldChange(true);
      }, UNDO_HOLD_REWIND_MS);
    });
    undoBtn.addEventListener('pointerup', endRewind);
    undoBtn.addEventListener('pointercancel', endRewind);
    undoBtn.addEventListener('pointerleave', endRewind);

    this.root.addEventListener('click', (e) => {
      unlock();
      const target = (e.target as HTMLElement).closest('[data-action], [data-close]') as HTMLElement | null;
      if (!target) {
        if (e.target === this.levelModal) this.levelModal.classList.remove('open');
        if (e.target === this.shareModal) this.shareModal.classList.remove('open');
        return;
      }

      const close = target.getAttribute('data-close');
      if (close === 'levels') { this.levelModal.classList.remove('open'); return; }
      if (close === 'share') { this.shareModal.classList.remove('open'); return; }

      const action = target.getAttribute('data-action');
      switch (action) {
        case 'levels':
          this.levelModal.classList.add('open');
          break;
        case 'peek-left':
          this.cb.onPeekDelta(-1);
          break;
        case 'peek-right':
          this.cb.onPeekDelta(1);
          break;
        case 'restart':
        case 'win-replay':
          this.winBanner.classList.remove('open');
          this.cb.onRestart();
          break;
        case 'win-next':
          this.winBanner.classList.remove('open');
          this.cb.onNextLevel();
          break;
        case 'mute': {
          const muted = this.cb.onToggleMute();
          this.setMutedVisual(muted);
          break;
        }
        case 'share':
          void this.openShareModal();
          break;
        case 'copy-url':
          if (navigator.clipboard) {
            void navigator.clipboard.writeText(this.shareUrlInput.value).then(() => {
              this.showToast('Blueprint link copied!');
            });
          }
          break;
        case 'download-qr':
          this.downloadLevelCard();
          break;
        case 'load-code': {
          const val = this.importInput.value.trim();
          if (!val) return;
          void this.cb.onImportBlueprint(val).then(() => {
            this.shareModal.classList.remove('open');
            this.importInput.value = '';
          });
          break;
        }
      }
    });
  }

  private async openShareModal(): Promise<void> {
    this.shareModal.classList.add('open');
    try {
      const { url } = await this.cb.onExportBlueprint();
      this.shareUrlInput.value = url;
      const parMatch = this.statsEl.textContent?.match(/Par\s+(\d+)/);
      const par = parMatch ? Number(parMatch[1]) : 3;
      this.currentCardSvg = buildLevelCardSvg(url, this.currentLevelTitle || 'Custom Level', par);
      this.qrPreview.innerHTML = this.currentCardSvg;
    } catch (err) {
      this.showToast(err instanceof Error ? err.message : 'Failed to encode Blueprint Code.');
    }
  }

  private downloadLevelCard(): void {
    if (!this.currentCardSvg) return;
    const blob = new Blob([this.currentCardSvg], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `poohp-${(this.currentLevelTitle || 'level').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  setMutedVisual(muted: boolean): void {
    this.muteBtn.innerHTML = muted ? '&#128263;' : '&#128266;';
  }

  updateStickVisual(s: StickState): void {
    if (!s.active) {
      this.stickRing.style.display = 'none';
      this.stickKnob.style.display = 'none';
      return;
    }
    this.stickRing.style.display = 'block';
    this.stickKnob.style.display = 'block';
    this.stickRing.style.left = `${s.originX}px`;
    this.stickRing.style.top = `${s.originY}px`;
    this.stickKnob.style.left = `${s.knobX}px`;
    this.stickKnob.style.top = `${s.knobY}px`;
  }

  updateHud(state: GameState, peekIndex: -1 | 0 | 1): void {
    this.currentLevelTitle = state.title;
    this.titleEl.textContent = state.title;
    this.statsEl.textContent = `Moves ${state.moveCount} / Par ${state.parMoves}`;
    this.peekLabel.textContent = peekIndex === 0 ? '0°' : peekIndex < 0 ? '-18°' : '+18°';
    const isLatched = state.grabbedGroupIndex !== null;
    this.grabBtn.classList.toggle('latched', isLatched);
  }

  renderLevelDrawer(levels: ReadonlyArray<LevelData>, currentId: string, save: SaveData): void {
    this.levelGrid.innerHTML = '';
    levels.forEach((lvl, idx) => {
      const prog = save.progress[lvl.id];
      const btn = document.createElement('button');
      btn.className = `level-tile${lvl.id === currentId ? ' current' : ''}`;
      const badge = prog?.parCleared
        ? '<span class="badge-par">&#9733; Par</span>'
        : prog?.solved
          ? '<span class="badge-done">&#10003;</span>'
          : '';
      btn.innerHTML = `
        <div class="level-tile-num"><span>#${idx + 1}</span>${badge}</div>
        <div class="level-tile-name">${lvl.title}</div>
      `;
      btn.addEventListener('click', () => {
        this.levelModal.classList.remove('open');
        this.cb.onSelectLevel(lvl.id);
      });
      this.levelGrid.appendChild(btn);
    });
  }

  showWin(moveCount: number, parMoves: number): void {
    const parHit = moveCount <= parMoves;
    this.winStatsEl.textContent = parHit
      ? `Solved in ${moveCount} moves (Par ${parMoves} ★)!`
      : `Solved in ${moveCount} moves (Par ${parMoves})`;
    this.winBanner.classList.add('open');
  }

  hideWin(): void {
    this.winBanner.classList.remove('open');
  }

  showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 2600);
  }

  dismissAnyOverlay(): boolean {
    if (this.shareModal.classList.contains('open')) {
      this.shareModal.classList.remove('open');
      return true;
    }
    if (this.levelModal.classList.contains('open')) {
      this.levelModal.classList.remove('open');
      return true;
    }
    if (this.winBanner.classList.contains('open')) {
      this.winBanner.classList.remove('open');
      return true;
    }
    return false;
  }

  /**
   * Computes exact dynamic safe-corridor insets for camera framing in both Landscape and Portrait.
   */
  getSafeCorridorInsets(): SafeCorridorInsets {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w >= h) {
      // Landscape blueprint corridor: left 136 dp, right 124 dp, top 64 dp, bottom 12 dp
      return { left: 136, right: 124, top: 64, bottom: 12 };
    }
    // Portrait adaptive corridor: controls docked cleanly at bottom (184 dp)
    return { left: 16, right: 16, top: 64, bottom: 184 };
  }
}
