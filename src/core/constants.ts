// Pure headless constants — ZERO DOM, Three.js, or Capacitor imports.

/** Fixed-point sub-units per 1.0 block. All 60 Hz physics constants divide cleanly into 3600. */
export const SUB = 3600;
export const HALF_SUB = 1800;

/** Fixed 60 Hz simulation timestep. */
export const FIXED_DT = 1 / 60;
export const MAX_ACCUMULATOR = 0.1;

/** Grid & mechanic caps. */
export const MAX_PULL_DEPTH = 3;
export const FLOOR_MAX_Z = MAX_PULL_DEPTH + 1; // z = 1..4 walkable apron in front of z = 0 wall
export const MAX_MOVABLE_GROUPS = 12;
export const FIXED_GROUP_ID = 15;

/**
 * Exact 60 Hz Euler-compensated integer kinematics (in SUB units/tick and SUB units/tick²).
 * With v -= g_up; y += v:
 *   sum_{k=1..15} (620 - 40*k) = 15*620 - 40*120 = 9300 - 4800 = 4500 SUB = EXACTLY 1.2500 blocks at tick 15.
 */
export const H_JUMP_TARGET_SUB = 4500; // 1.2500 blk
export const T_APEX_TICKS = 15; // 250.0 ms
export const V0_JUMP_SUB = 620; // 10.3333 blk/s
export const G_UP_SUB = 40; // 40.0 blk/s²
export const G_DOWN_SUB = 54; // 54.0 blk/s² (1.35x)
export const V_MAX_FALL_SUB = 840; // 14.0 blk/s
export const V_WALK_SUB = 216; // 3.60 blk/s
export const V_AIR_SUB = 192; // 3.20 blk/s (prevents 2-block flat gap cheese)

/** Player AABB dimensions in SUB units. */
export const PLAYER_HALF_WIDTH_SUB = 1080; // 0.30 blk
export const PLAYER_HEIGHT_SUB = 3060; // 0.85 blk

/** Locked integer tick durations (60 Hz). */
export const COYOTE_TICKS = 8; // 133.3 ms
export const JUMP_BUFFER_TICKS = 9; // 150.0 ms
export const PULL_STEP_TICKS = 10; // 166.7 ms
export const PUSH_STEP_TICKS = 10; // 166.7 ms
export const SIDE_STEP_TICKS = 8; // 133.3 ms
export const LEDGE_HOP_TICKS = 12; // 200.0 ms
export const GRAB_REENTRY_DEBOUNCE_TICKS = 5; // ~83.3 ms (~80 ms spec)

/** Rewind snapshot ring buffer capacity. */
export const REWIND_RING_CAPACITY = 2000;

/** Clean-room Matte Ceramic / Terracotta Diorama palette (Core 6 CVD-safe). */
export const WALL_COLOR = '#2B3340';
export const PALETTE_CORE = [
  '#D94F2A', // 0: Terracotta
  '#2C7EC9', // 1: Cerulean
  '#F0B429', // 2: Ochre
  '#1FA393', // 3: Celadon
  '#9A4EB8', // 4: Plum Glaze
  '#E3C8A8', // 5: Bisque Clay
] as const;

export const FIXED_BLOCK_COLOR = '#556070';
export const MASCOT_BODY_COLOR = '#FFF8EB';
export const MASCOT_SCARF_COLOR = '#2C7EC9'; // Strictly zero red on mascot
export const MASCOT_INK_COLOR = '#1E242E';
export const GRAB_OUTLINE_COLOR = '#FAF6EE';
export const LANTERN_GLOW_COLOR = '#FFD36E';

/** Camera & Touch UX constants (shared reference). */
export const CAMERA_FOV_DEG = 22;
export const CAMERA_EL_DEG = 22;
export const PEEK_YAW_DEG = 18; // -18 / 0 / +18
export const PEEK_EASE_MS = 180;
export const TOUCH_R_DEAD_DP = 15;
export const TOUCH_R_OUTER_DP = 56;
export const TOUCH_HYSTERESIS_DEG = 12;
export const TOUCH_LEFT_SAFE_BORDER_DP = 24;
export const UNDO_HOLD_REWIND_MS = 350;
export const HAPTIC_COOLDOWN_MS = 50;
