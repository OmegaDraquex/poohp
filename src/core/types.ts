// Pure headless types — ZERO DOM, Three.js, or Capacitor imports.

export type DepthLayer = 0 | 1 | 2 | 3;

export type BiomeId = 'default' | 'beach' | 'cherry' | 'winter' | 'halloween';

export type CardinalDir =
  | readonly [-1, 0]
  | readonly [1, 0]
  | readonly [0, -1]
  | readonly [0, 1];

export type PlayerFsmState =
  | 'Idle'
  | 'Walk'
  | 'JumpAscend'
  | 'JumpDescend'
  | 'GrabIdle'
  | 'PullStep'
  | 'PushStep'
  | 'SideStep'
  | 'LedgeHop'
  | 'Rewind'
  | 'Win';

export interface Vec3i {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface BlockGroup {
  readonly id: number; // 0..11 movable, 15 fixed
  readonly colorIndex: number; // 0..5
  readonly fixed: boolean;
  readonly cells: ReadonlyArray<readonly [number, number]>;
  depth: DepthLayer;
  readonly minDepth: DepthLayer;
  readonly maxDepth: DepthLayer;
}

export interface SwitchSpec {
  readonly id: string;
  readonly cell: readonly [number, number]; // [x, y] of the block whose top face holds the Counterweight Lever
  readonly targetGroupId: number;
  readonly targetDepth: DepthLayer; // v1.0: 3 only
}

export interface WarpSpec {
  readonly id: string;
  readonly pairIndex: 0 | 1; // 0 = Amber Gold, 1 = Mystic Violet
  readonly cellA: readonly [number, number]; // [x, y] of block hosting Conduit Arch A
  readonly cellB: readonly [number, number]; // [x, y] of block hosting Conduit Arch B
}

export interface LevelData {
  readonly id: string;
  readonly title: string;
  readonly theme?: BiomeId;
  readonly width: number;
  readonly height: number;
  readonly parMoves: number;
  readonly spawn: readonly [number, number, number]; // [gx, gy, gz]
  readonly goal: readonly [number, number]; // [gx, gy] cell where the grounded Goal Pedestal rests
  readonly groups: ReadonlyArray<{
    readonly id: number;
    readonly colorIndex: number;
    readonly fixed: boolean;
    readonly cells: ReadonlyArray<readonly [number, number]>;
    readonly initialDepth: DepthLayer;
    readonly minDepth: DepthLayer;
    readonly maxDepth: DepthLayer;
  }>;
  readonly switches: ReadonlyArray<SwitchSpec>;
  readonly warps?: ReadonlyArray<WarpSpec>;
}

export interface ActiveStepAnim {
  readonly kind: 'PullStep' | 'PushStep' | 'SideStep' | 'LedgeHop';
  readonly groupIndex: number;
  readonly deltaDepth: -1 | 0 | 1;
  readonly startPx: number;
  readonly startPy: number;
  readonly startPz: number;
  readonly endPx: number;
  readonly endPy: number;
  readonly endPz: number;
  ticksRemaining: number;
  readonly totalTicks: number;
}

export interface StateSnapshot {
  readonly tick: number;
  readonly x: number; // fixed-point SUB
  readonly y: number; // fixed-point SUB
  readonly z: number; // fixed-point SUB
  readonly fsm: PlayerFsmState;
  readonly grabbedGroupId: number | null;
  readonly groupDepths: Readonly<Uint8Array>;
  readonly virtualSupports: ReadonlyArray<Vec3i>;
  readonly moveCount: number;
  readonly activatedSwitches: ReadonlyArray<string>;
}

export interface InputFrame {
  readonly tick: number;
  readonly moveX: -1 | 0 | 1;
  readonly moveZ: -1 | 0 | 1;
  readonly jumpPressed: boolean;
  readonly grabHeld: boolean;
  readonly undoPressed: boolean;
  readonly rewindHeld: boolean;
}

export type SimEvent =
  | { readonly type: 'Footstep' }
  | { readonly type: 'Jump' }
  | { readonly type: 'Land' }
  | { readonly type: 'GrabLatch'; readonly groupId: number }
  | { readonly type: 'GrabRelease' }
  | { readonly type: 'PullComplete'; readonly groupId: number; readonly newDepth: DepthLayer }
  | { readonly type: 'PushComplete'; readonly groupId: number; readonly newDepth: DepthLayer }
  | { readonly type: 'BlockedBump' }
  | { readonly type: 'SwitchActivated'; readonly switchId: string; readonly targetGroupId: number }
  | { readonly type: 'WarpUsed'; readonly pairIndex: 0 | 1; readonly toCell: readonly [number, number, number] }
  | { readonly type: 'Win'; readonly moveCount: number; readonly parMoves: number };

export interface GameState {
  readonly levelId: string;
  readonly title: string;
  readonly theme: BiomeId;
  readonly width: number;
  readonly height: number;
  readonly parMoves: number;
  readonly goal: readonly [number, number];
  /** Flat width*height lookup mapping (x, y) -> index in groups[] (or -1). Enables flush z=0 wall grabbing. */
  readonly wallGroups: Int8Array;
  readonly groups: BlockGroup[];
  readonly switches: ReadonlyArray<SwitchSpec>;
  readonly warps: ReadonlyArray<WarpSpec>;
  activatedSwitches: Set<string>;
  virtualSupports: Vec3i[];
  warpCooldownTicks: number;

  tick: number;
  moveCount: number;

  /** Player position in fixed-point SUB units (1 block = 3600). */
  px: number;
  py: number;
  pz: number;
  /** Vertical velocity in SUB units/tick. */
  vy: number;
  /** Facing direction on XZ plane: [fx, fz]. Default [0, -1] (facing wall). */
  facingX: -1 | 0 | 1;
  facingZ: -1 | 0 | 1;
  grounded: boolean;

  fsm: PlayerFsmState;
  coyoteTicks: number;
  jumpBufferTicks: number;
  grabDebounceTicks: number;
  grabReleaseRequired: boolean;
  footstepCooldown: number;

  grabbedGroupIndex: number | null;
  grabPullAxis: CardinalDir | null;
  activeStep: ActiveStepAnim | null;

  /** True if block geometry changed during the latest tick (triggers atomic snapshot commit). */
  geometryChangedThisTick: boolean;
}
