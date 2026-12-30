import './ui/hud.css';
import { FIXED_DT, MAX_ACCUMULATOR } from './core/constants.ts';
import { RewindBuffer, captureSnapshot, restoreSnapshot } from './core/rewind.ts';
import { createInitialState, stepSimulation } from './core/sim.ts';
import type { GameState, LevelData } from './core/types.ts';
import { CameraDragController } from './input/cameraDrag.ts';
import { InputManager } from './input/inputManager.ts';
import { ProceduralAudioEngine } from './io/audio.ts';
import { decodeBlueprintToLevel, encodeLevelToBlueprint } from './io/codec.ts';
import { HapticsController } from './io/haptics.ts';
import { attachLifecycle } from './io/lifecycle.ts';
import { loadSaveData, persistSaveData, requestPersistentStorage, type SaveData } from './io/storage.ts';
import { registerPwaServiceWorker } from './io/swRegister.ts';
import { CAMPAIGN_LEVELS } from './levels/campaign.ts';
import { Canvas2dFallbackRenderer } from './render/canvas2d/stubRenderer.ts';
import type { IRenderer } from './render/renderer.ts';
import { ThreeDioramaRenderer } from './render/webgl/threeRenderer.ts';
import { ControlsOverlay } from './ui/controlsOverlay.ts';

async function bootstrap(): Promise<void> {
  registerPwaServiceWorker();
  void requestPersistentStorage();

  const appRoot = document.getElementById('app')!;
  const viewport = document.getElementById('viewport')!;

  const audio = new ProceduralAudioEngine();
  const haptics = new HapticsController();
  const input = new InputManager();
  const cameraDrag = new CameraDragController();
  const rewind = new RewindBuffer();

  let renderer: IRenderer;
  try {
    renderer = new ThreeDioramaRenderer();
    renderer.init(viewport);
  } catch {
    renderer = new Canvas2dFallbackRenderer();
    renderer.init(viewport);
  }

  let save: SaveData = await loadSaveData();
  audio.setMuted(save.muted);
  haptics.setEnabled(save.hapticsEnabled);

  let currentLevel: LevelData = CAMPAIGN_LEVELS[0]!;
  let currentLevelIdx = 0;
  let state: GameState = createInitialState(currentLevel);
  let paused = false;
  let rewindHoldTicks = 0;

  const hud = new ControlsOverlay(appRoot, {
    onJump: () => input.triggerJump(),
    onGrabHeldChange: (held) => input.setGrabHeld(held),
    onUndo: () => {
      performUndo();
    },
    onRewindHeldChange: (held) => {
      input.setRewindHeld(held);
      if (!held) haptics.cancelContinuous();
    },
    onRestart: () => {
      loadLevel(currentLevel);
    },
    onToggleMute: () => {
      const muted = !audio.isMuted();
      audio.setMuted(muted);
      save.muted = muted;
      void persistSaveData(save);
      return muted;
    },
    onSelectLevel: (levelId) => {
      const found = CAMPAIGN_LEVELS.find((l) => l.id === levelId);
      if (found) loadLevel(found);
    },
    onNextLevel: () => {
      const idx = CAMPAIGN_LEVELS.findIndex((l) => l.id === currentLevel.id);
      const next = CAMPAIGN_LEVELS[(idx + 1) % CAMPAIGN_LEVELS.length]!;
      loadLevel(next);
    },
    onThemeOverride: (theme) => {
      renderer.setThemeOverride?.(theme);
    },
    onExportBlueprint: async () => {
      const code = await encodeLevelToBlueprint(currentLevel);
      const base = `${window.location.origin}${window.location.pathname}`;
      return { code, url: `${base}#L=${code}` };
    },
    onImportBlueprint: async (raw) => {
      try {
        const match = raw.match(/#L=([A-Za-z0-9_-]+)/);
        const code = match ? match[1]! : raw;
        const decoded = await decodeBlueprintToLevel(code, 'custom', 'Custom Blueprint');
        loadLevel(decoded);
        hud.showToast('Loaded Blueprint Level!');
      } catch (err) {
        hud.showToast(err instanceof Error ? err.message : 'Invalid Blueprint Code');
      }
    },
    onFirstGesture: () => {
      audio.unlock();
    },
  });

  hud.setMutedVisual(save.muted);
  input.attach(hud.stickZone);
  input.stick.setVisualListener((s) => hud.updateStickVisual(s));
  cameraDrag.attach(viewport);

  function loadLevel(level: LevelData): void {
    currentLevel = level;
    currentLevelIdx = CAMPAIGN_LEVELS.findIndex((l) => l.id === level.id);
    state = createInitialState(level);
    cameraDrag.reset();
    rewind.clear();
    rewind.commitIfChanged(captureSnapshot(state));
    renderer.loadLevel(level, state);
    hud.hideWin();
    hud.updateHud(state, currentLevelIdx);
    if (currentLevelIdx >= 0) {
      save.lastLevelId = level.id;
      void persistSaveData(save);
    }
    hud.renderLevelDrawer(CAMPAIGN_LEVELS, currentLevel.id, save);
  }

  function performUndo(): void {
    if (rewind.size <= 1) return;
    const prev = rewind.undo();
    if (prev) {
      restoreSnapshot(state, prev);
      audio.play('rewind', 0.7);
      haptics.trigger('rewindTick');
      hud.hideWin();
    }
  }

  async function loadInitialFromHashOrSave(): Promise<void> {
    const hash = window.location.hash;
    if (hash && hash.startsWith('#L=')) {
      try {
        const decoded = await decodeBlueprintToLevel(hash, 'custom', 'Shared Blueprint');
        loadLevel(decoded);
        hud.showToast('Loaded shared Blueprint Code!');
        return;
      } catch (err) {
        hud.showToast(err instanceof Error ? err.message : 'Could not load Blueprint link');
      }
    }
    const savedLvl = CAMPAIGN_LEVELS.find((l) => l.id === save.lastLevelId) ?? CAMPAIGN_LEVELS[0]!;
    loadLevel(savedLvl);
  }

  await loadInitialFromHashOrSave();

  window.addEventListener('hashchange', () => {
    if (window.location.hash.startsWith('#L=')) {
      void loadInitialFromHashOrSave();
    }
  });

  const handleResize = (): void => {
    renderer.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', handleResize);
  handleResize();

  attachLifecycle({
    onPause: () => {
      paused = true;
      audio.pause();
    },
    onResume: () => {
      paused = false;
      lastTime = performance.now();
    },
    onDismissOverlay: () => hud.dismissAnyOverlay(),
  });

  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  let accumulator = 0;
  let lastTime = performance.now();
  const startTime = lastTime;

  function tickLoop(now: number): void {
    requestAnimationFrame(tickLoop);
    if (paused) return;

    const dt = Math.min(MAX_ACCUMULATOR, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    accumulator += dt;

    while (accumulator >= FIXED_DT) {
      accumulator -= FIXED_DT;
      const unified = input.poll(state.tick);

      if (unified.peekDelta !== 0) {
        cameraDrag.nudgeYaw(unified.peekDelta);
      }
      if (unified.restartPressed) {
        loadLevel(currentLevel);
        continue;
      }
      if (unified.frame.undoPressed) {
        performUndo();
        continue;
      }
      if (unified.frame.rewindHeld) {
        rewindHoldTicks++;
        if (rewindHoldTicks > 20 && rewindHoldTicks % 6 === 0) {
          performUndo();
        }
        continue;
      } else {
        rewindHoldTicks = 0;
      }

      const events = stepSimulation(state, unified.frame);

      if (state.geometryChangedThisTick) {
        rewind.commitIfChanged(captureSnapshot(state));
      }

      for (const ev of events) {
        renderer.notifySimEvent?.(ev, state);
        switch (ev.type) {
          case 'Footstep':
            audio.play('footstep', 0.45);
            break;
          case 'Jump':
            audio.play('jump', 0.7);
            break;
          case 'Land':
            audio.play('land', 0.6);
            break;
          case 'GrabLatch':
            audio.play('grab', 0.75);
            haptics.trigger('grabLatch');
            break;
          case 'GrabRelease':
            audio.play('release', 0.55);
            break;
          case 'PullComplete': {
            audio.play('pull', 0.85);
            haptics.trigger('pullDetent');
            const gi = state.groups.findIndex((g) => g.id === ev.groupId);
            if (gi >= 0) renderer.notifyPullComplete(gi);
            break;
          }
          case 'PushComplete': {
            audio.play('push', 0.8);
            haptics.trigger('pullDetent');
            const gi = state.groups.findIndex((g) => g.id === ev.groupId);
            if (gi >= 0) renderer.notifyPullComplete(gi);
            break;
          }
          case 'BlockedBump':
            audio.play('blocked', 0.85);
            haptics.trigger('blockedBump');
            break;
          case 'SwitchActivated':
            audio.play('switch', 0.9);
            haptics.trigger('switchActivated');
            break;
          case 'WarpUsed':
            audio.play('warp', 0.88);
            haptics.trigger('switchActivated');
            break;
          case 'Win': {
            audio.play('win', 0.95);
            haptics.trigger('win');
            const prev = save.progress[currentLevel.id];
            save.progress[currentLevel.id] = {
              solved: true,
              bestMoves: prev?.bestMoves ?? ev.moveCount,
              parCleared: Boolean(prev?.parCleared || ev.moveCount <= ev.parMoves),
            };
            void persistSaveData(save);
            hud.renderLevelDrawer(CAMPAIGN_LEVELS, currentLevel.id, save);
            hud.showWin(currentLevel.title);
            break;
          }
        }
      }
    }

    hud.updateHud(state, currentLevelIdx);
    renderer.render(state, {
      alpha: accumulator / FIXED_DT,
      cameraYawDeg: cameraDrag.targetYawDeg,
      cameraElDeg: cameraDrag.targetElDeg,
      elapsedSec: (now - startTime) / 1000,
      insets: hud.getSafeCorridorInsets(),
    });
  }

  requestAnimationFrame(tickLoop);
}

void bootstrap();
