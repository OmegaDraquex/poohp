# Poohp

<p align="center">
  <img src="docs/demo.webp" alt="Poohp 3D stepped-block climbing puzzle demo" width="320" />
</p>

A 3D stepped-block climbing puzzle game set on a matte-ceramic sky island diorama, built with Three.js, TypeScript, Vite PWA, and Capacitor for Android.

**Play live:** [https://ajbianchi.com/poohp/](https://ajbianchi.com/poohp/)

## Highlights

- **250 BFS-Verified Campaign Levels:** Five themed biomes with 50 puzzles each (Meadow, Beach, Sakura, Winter, and Spooky), packed into a compact level bank and validated with a deterministic solver.
- **Headless 60 Hz Simulation:** Fixed-timestep movement, jumping, block pulling and pushing, floor switches, and full undo/rewind snapshots decoupled from the renderer.
- **Three.js Matte-Ceramic Diorama:** Floating sky island renderer with ceramic block shaders, animated frog mascot, particles, and board-drag camera orbit, plus a Canvas 2D fallback.
- **Cross-Platform Controls & Audio:** Touch virtual stick with Hold/Jump/Rewind HUD, keyboard (`WASD` / Arrow keys, `Space` to jump, `Shift` / `J` / `Z` to grab, `Q` / `E` to peek camera, `U` / `Backspace` to undo, `R` to restart), gamepad support, procedural Web Audio, and Capacitor haptics.
- **Shareable Blueprint Codes:** Export and import custom levels via compact `#L=` URL hash codes.

## Local Development

```bash
npm install
npm run dev
```

### Additional Scripts

- `npm run build` - Type-check with TypeScript and build the production bundle with Vite.
- `npm run preview` - Preview the production build locally.
- `npm test` - Run the Vitest test suite.
- `npm run validate-levels` - Validate campaign level solvability.
- `npm run ci` - Run IP checks, unit tests, level validation, and production build.
