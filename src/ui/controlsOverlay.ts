import { UNDO_HOLD_REWIND_MS } from '../core/constants.ts';
import type { BiomeId, GameState, LevelData } from '../core/types.ts';
import type { StickState } from '../input/virtualStick.ts';
import type { SaveData } from '../io/storage.ts';
import { CAMPAIGN_CHAPTERS } from '../levels/campaign.ts';
import type { SafeCorridorInsets } from '../render/renderer.ts';
import { buildLevelCardSvg } from './levelCardQr.ts';

export interface HudCallbacks {
  readonly onJump: () => void;
  readonly onGrabHeldChange: (held: boolean) => void;
  readonly onUndo: () => void;
  readonly onRewindHeldChange: (held: boolean) => void;
  readonly onRestart: () => void;
  readonly onToggleMute: () => boolean;
  readonly onSelectLevel: (levelId: string) => void;
  readonly onNextLevel: () => void;
  readonly onThemeOverride: (theme: BiomeId | null) => void;
  readonly onExportBlueprint: () => Promise<{ url: string; code: string }>;
  readonly onImportBlueprint: (code: string) => Promise<void>;
  readonly onFirstGesture: () => void;
}

export class ControlsOverlay {
  readonly root: HTMLDivElement;
  readonly stickZone: HTMLDivElement;
  private readonly stickHint: HTMLDivElement;
  private readonly stickRing: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly levelNumEl: HTMLSpanElement;
  private readonly titleEl: HTMLSpanElement;
  private readonly grabBtn: HTMLButtonElement;
  private readonly muteMenuBtn: HTMLButtonElement;
  private readonly menuPopover: HTMLDivElement;

  private readonly levelModal: HTMLDivElement;
  private readonly chapterTabsEl: HTMLDivElement;
  private readonly chapterSubEl: HTMLDivElement;
  private readonly levelGrid: HTMLDivElement;
  private readonly shareModal: HTMLDivElement;
  private readonly shareUrlInput: HTMLInputElement;
  private readonly importInput: HTMLInputElement;
  private readonly qrPreview: HTMLDivElement;
  private readonly winBanner: HTMLDivElement;
  private readonly winTitleEl: HTMLParagraphElement;
  private readonly toastEl: HTMLDivElement;

  private grabPointerId: number | null = null;
  private rewindTimer: number | null = null;
  private toastTimer: number | null = null;
  private currentCardSvg = '';
  private currentLevelTitle = '';
  private currentParMoves = 5;
  private activeChapterIdx = 0;
  private activeThemeOverride: BiomeId | null = null;
  private cachedLevels: ReadonlyArray<LevelData> = [];
  private cachedCurrentId = '';
  private cachedSave: SaveData | null = null;

  constructor(parent: HTMLElement, private readonly cb: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-title-card" data-action="levels" title="Select Level (250 Levels)">
          <span class="hud-level-badge">#1</span>
          <span class="hud-level-name">Poohp</span>
          <span style="font-size:10px;opacity:0.65;">&#9662;</span>
        </div>
        <div class="hud-pill-group">
          <button class="hud-btn icon-only" data-action="undo" title="Undo / Hold to Rewind (U)" aria-label="Undo">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
          </button>
          <button class="hud-btn icon-only" data-action="restart" title="Restart (R)" aria-label="Restart">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          </button>
          <button class="hud-btn icon-only" data-action="menu" title="Menu & Themes" aria-label="Menu">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>
          </button>
        </div>
      </div>

      <div class="menu-popover">
        <button class="hud-btn" data-action="levels">
          <span>&#9733;</span><span>250 Levels (5 Worlds)</span>
        </button>
        <button class="hud-btn" data-action="share">
          <span>&#9635;</span><span>Blueprint &amp; QR Card</span>
        </button>
        <button class="hud-btn" data-action="mute">
          <span>&#128266;</span><span>Sound: On</span>
        </button>
        <div style="font-size:10px;font-weight:800;color:#696373;margin-top:2px;">WORLD THEME</div>
        <div class="biome-picker">
          <button class="biome-chip active" data-theme="auto">Auto</button>
          <button class="biome-chip" data-theme="default">Meadow</button>
          <button class="biome-chip" data-theme="beach">Beach</button>
          <button class="biome-chip" data-theme="cherry">Sakura</button>
          <button class="biome-chip" data-theme="winter">Winter</button>
          <button class="biome-chip" data-theme="halloween">Spooky</button>
        </div>
      </div>

      <div class="stick-zone">
        <div class="stick-hint">
          <svg width="52" height="52" viewBox="0 0 52 52" fill="none" stroke="#2B2533" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.48">
            <path d="M26 7l-4 5h8l-4-5zM26 45l-4-5h8l-4 5zM7 26l5-4v8l-5-4zM45 26l-5-4v8l5-4z"/>
            <circle cx="26" cy="26" r="5"/>
          </svg>
        </div>
      </div>
      <div class="stick-ring"></div>
      <div class="stick-knob"></div>

      <div class="action-cluster">
        <button class="action-btn btn-grab" data-action="grab" title="Hold to Grab & Pull (Shift / J / Z)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>
          <span>HOLD</span>
        </button>
        <button class="action-btn btn-jump" data-action="jump" title="Jump (Space)">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>
          <span>JUMP</span>
        </button>
      </div>

      <div class="win-banner">
        <div style="font-size:28px;margin-bottom:4px;">&#127775;</div>
        <h3 style="margin:0 0 6px;color:#E85D38;font-size:20px;font-weight:900;">Island Cleared!</h3>
        <p class="win-title" style="margin:0 0 14px;font-size:13px;font-weight:700;color:#696373;"></p>
        <div class="modal-row" style="justify-content:center;">
          <button class="hud-btn" data-action="win-replay">Replay</button>
          <button class="hud-btn primary" data-action="win-next">Next Island &rarr;</button>
        </div>
      </div>

      <div class="modal-backdrop" data-modal="levels">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">250 Sky-Island Puzzles</h3>
            <button class="hud-btn icon-only" data-close="levels">&times;</button>
          </div>
          <div class="chapter-tabs"></div>
          <div class="chapter-sub"></div>
          <div class="level-grid"></div>
        </div>
      </div>

      <div class="modal-backdrop" data-modal="share">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title">Blueprint Code &amp; Level Card</h3>
            <button class="hud-btn icon-only" data-close="share">&times;</button>
          </div>
          <div style="font-size:12px;font-weight:700;color:#696373;">Share current level link (<code>#L=</code>):</div>
          <input class="blueprint-input" data-role="share-url" readonly />
          <div class="modal-row">
            <button class="hud-btn primary" data-action="copy-url">Copy Link</button>
            <button class="hud-btn" data-action="download-qr">Download Level Card SVG</button>
          </div>
          <div class="qr-preview"></div>
          <div style="font-size:12px;font-weight:700;color:#696373;margin-top:14px;">Load a Blueprint Code (<code>#L=...</code>):</div>
          <input class="blueprint-input" data-role="import-code" placeholder="Paste #L=... or full URL" />
          <div class="modal-row">
            <button class="hud-btn primary" data-action="load-code">Load Blueprint</button>
          </div>
        </div>
      </div>

      <div class="toast"></div>
    `;

    parent.appendChild(this.root);

    this.stickZone = this.root.querySelector('.stick-zone')!;
    this.stickHint = this.root.querySelector('.stick-hint')!;
    this.stickRing = this.root.querySelector('.stick-ring')!;
    this.stickKnob = this.root.querySelector('.stick-knob')!;
    this.levelNumEl = this.root.querySelector('.hud-level-badge')!;
    this.titleEl = this.root.querySelector('.hud-level-name')!;
    this.grabBtn = this.root.querySelector('[data-action="grab"]')!;
    this.muteMenuBtn = this.root.querySelector('[data-action="mute"]')!;
    this.menuPopover = this.root.querySelector('.menu-popover')!;

    this.levelModal = this.root.querySelector('[data-modal="levels"]')!;
    this.chapterTabsEl = this.root.querySelector('.chapter-tabs')!;
    this.chapterSubEl = this.root.querySelector('.chapter-sub')!;
    this.levelGrid = this.root.querySelector('.level-grid')!;
    this.shareModal = this.root.querySelector('[data-modal="share"]')!;
    this.shareUrlInput = this.root.querySelector('[data-role="share-url"]')!;
    this.importInput = this.root.querySelector('[data-role="import-code"]')!;
    this.qrPreview = this.root.querySelector('.qr-preview')!;
    this.winBanner = this.root.querySelector('.win-banner')!;
    this.winTitleEl = this.root.querySelector('.win-title')!;
    this.toastEl = this.root.querySelector('.toast')!;

    this.bindEvents();
  }

  private bindEvents(): void {
    const unlock = () => this.cb.onFirstGesture();

    // Jump instant pointerdown
    const jumpBtn = this.root.querySelector('[data-action="jump"]') as HTMLButtonElement;
    jumpBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      this.menuPopover.classList.remove('open');
      this.cb.onJump();
    });

    // Hold-to-Grab with independent pointer capture (simultaneous multitouch with virtual stick!)
    const releaseGrab = (e: PointerEvent) => {
      if (this.grabPointerId !== e.pointerId) return;
      this.grabPointerId = null;
      this.grabBtn.classList.remove('holding');
      this.cb.onGrabHeldChange(false);
    };
    this.grabBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      unlock();
      this.menuPopover.classList.remove('open');
      this.grabPointerId = e.pointerId;
      this.grabBtn.setPointerCapture(e.pointerId);
      this.grabBtn.classList.add('holding');
      this.cb.onGrabHeldChange(true);
    });
    this.grabBtn.addEventListener('pointerup', releaseGrab);
    this.grabBtn.addEventListener('pointercancel', releaseGrab);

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
      this.menuPopover.classList.remove('open');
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
      const target = (e.target as HTMLElement).closest('[data-action], [data-close], [data-theme]') as HTMLElement | null;
      if (!target) {
        if (e.target === this.levelModal) this.levelModal.classList.remove('open');
        if (e.target === this.shareModal) this.shareModal.classList.remove('open');
        this.menuPopover.classList.remove('open');
        return;
      }

      const themeAttr = target.getAttribute('data-theme');
      if (themeAttr) {
        this.activeThemeOverride = themeAttr === 'auto' ? null : (themeAttr as BiomeId);
        this.root.querySelectorAll('.biome-chip').forEach((chip) => {
          chip.classList.toggle('active', chip.getAttribute('data-theme') === themeAttr);
        });
        this.cb.onThemeOverride(this.activeThemeOverride);
        this.menuPopover.classList.remove('open');
        return;
      }

      const close = target.getAttribute('data-close');
      if (close === 'levels') { this.levelModal.classList.remove('open'); return; }
      if (close === 'share') { this.shareModal.classList.remove('open'); return; }

      const action = target.getAttribute('data-action');
      if (action !== 'menu') {
        this.menuPopover.classList.remove('open');
      }

      switch (action) {
        case 'menu':
          this.menuPopover.classList.toggle('open');
          break;
        case 'levels':
          this.openLevelDrawerToCurrentChapter();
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

  private openLevelDrawerToCurrentChapter(): void {
    const idx = this.cachedLevels.findIndex((l) => l.id === this.cachedCurrentId);
    if (idx >= 0) {
      this.activeChapterIdx = Math.min(CAMPAIGN_CHAPTERS.length - 1, Math.floor(idx / 50));
    }
    this.paintLevelDrawer();
    this.levelModal.classList.add('open');
  }

  private async openShareModal(): Promise<void> {
    this.shareModal.classList.add('open');
    try {
      const { url } = await this.cb.onExportBlueprint();
      this.shareUrlInput.value = url;
      this.currentCardSvg = buildLevelCardSvg(
        url,
        this.currentLevelTitle || 'Custom Level',
        this.currentParMoves,
      );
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
    this.muteMenuBtn.innerHTML = muted
      ? '<span>&#128263;</span><span>Sound: Off</span>'
      : '<span>&#128266;</span><span>Sound: On</span>';
  }

  updateStickVisual(s: StickState): void {
    this.stickHint.classList.toggle('hidden', s.active);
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

  updateHud(state: GameState, levelIndex: number): void {
    this.currentLevelTitle = state.title;
    this.currentParMoves = state.parMoves;
    this.levelNumEl.textContent = levelIndex >= 0 ? `#${levelIndex + 1}` : 'QR';
    this.titleEl.textContent = state.title;
    const isLatched = state.grabbedGroupIndex !== null;
    this.grabBtn.classList.toggle('latched', isLatched);
  }

  renderLevelDrawer(levels: ReadonlyArray<LevelData>, currentId: string, save: SaveData): void {
    this.cachedLevels = levels;
    this.cachedCurrentId = currentId;
    this.cachedSave = save;
    if (this.levelModal.classList.contains('open')) {
      this.paintLevelDrawer();
    }
  }

  private paintLevelDrawer(): void {
    if (!this.cachedSave) return;
    const save = this.cachedSave;

    this.chapterTabsEl.innerHTML = '';
    CAMPAIGN_CHAPTERS.forEach((ch, ci) => {
      const btn = document.createElement('button');
      btn.className = `chapter-tab${ci === this.activeChapterIdx ? ' active' : ''}`;
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        this.activeChapterIdx = ci;
        this.paintLevelDrawer();
      });
      this.chapterTabsEl.appendChild(btn);
    });

    const chapter = CAMPAIGN_CHAPTERS[this.activeChapterIdx]!;
    const slice = this.cachedLevels.slice(chapter.startIndex, chapter.startIndex + chapter.count);
    const solvedCount = slice.filter((l) => save.progress[l.id]?.solved).length;
    this.chapterSubEl.innerHTML = `
      <span>Levels ${chapter.startIndex + 1}–${chapter.startIndex + slice.length}</span>
      <span>&#9733; ${solvedCount} / ${slice.length} Cleared</span>
    `;

    this.levelGrid.innerHTML = '';
    slice.forEach((lvl, offset) => {
      const num = chapter.startIndex + offset + 1;
      const solved = Boolean(save.progress[lvl.id]?.solved);
      const btn = document.createElement('button');
      btn.className = `level-tile${lvl.id === this.cachedCurrentId ? ' current' : ''}${solved ? ' solved' : ''}`;
      btn.title = lvl.title;
      btn.innerHTML = `
        <span class="level-tile-num">${num}</span>
        <span class="badge-done">${solved ? '&#9733;' : '&nbsp;'}</span>
      `;
      btn.addEventListener('click', () => {
        this.levelModal.classList.remove('open');
        this.cb.onSelectLevel(lvl.id);
      });
      this.levelGrid.appendChild(btn);
    });
  }

  showWin(levelTitle: string): void {
    this.winTitleEl.textContent = `${levelTitle} complete!`;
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
    if (this.menuPopover.classList.contains('open')) {
      this.menuPopover.classList.remove('open');
      return true;
    }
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

  getSafeCorridorInsets(): SafeCorridorInsets {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w >= h) {
      return { left: 140, right: 132, top: 60, bottom: 14 };
    }
    return { left: 16, right: 16, top: 62, bottom: 172 };
  }
}
