import type { ConceptExplainer, KnobParamDef } from '../../engine/types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Scripted platform motion (shuttles / elevators). Position is a pure function of the world's
 * `platformClock`: a linear ping-pong phase `t` ∈ [0,1] is passed through the active `platformEase`
 * pipeline (identity when no concept is enabled) and mapped onto [from, to].
 */
export interface PlatformMotion {
  axis: 'x' | 'y';
  /** Platform x (axis 'x') or y (axis 'y') at eased value 0 / 1. */
  from: number;
  to: number;
  /** Seconds for one full there-and-back cycle at rate 1. */
  period: number;
  /** Cycle offset (0..1) so several platforms can be staggered. */
  phase: number;
}

export interface Platform extends Rect {
  kind: 'solid' | 'ledge' | 'bounce';
  motion?: PlatformMotion;
}

/** Linear ping-pong phase t ∈ [0,1] of a moving platform at a given clock (what OFF feels like). */
export function platformPhase(motion: PlatformMotion, clock: number): number {
  const u = (((clock / motion.period + motion.phase) % 1) + 1) % 1;
  return u < 0.5 ? u * 2 : 2 - u * 2;
}

/** Shared platformer constants (px, px/s, px/s²) so concepts can reason about the real sim numbers. */
export const PLATFORMER_PHYSICS = {
  gravity: 1780,
  moveSpeed: 295,
  groundAccel: 2600,
  airAccel: 1900,
  jumpVelocity: -625,
  maxFallSpeed: 920,
} as const;

/**
 * Ballistic arc under constant gravity (semi-implicit Euler, same integrator as the sim).
 * Used by X-Ray overlays to draw "what would have happened" baseline trajectories.
 */
export function ballisticArc(
  x0: number,
  y0: number,
  vx: number,
  vy0: number,
  gravity: number,
  stopY: number,
  maxSteps = 120,
  dt = 1 / 60
): Vec2[] {
  const pts: Vec2[] = [];
  let x = x0;
  let y = y0;
  let vy = vy0;
  for (let i = 0; i < maxSteps; i++) {
    vy = Math.min(PLATFORMER_PHYSICS.maxFallSpeed, vy + gravity * dt);
    x += vx * dt;
    y += vy * dt;
    pts.push({ x, y: Math.min(y, stopY) });
    if (y >= stopY) break;
  }
  return pts;
}

export interface Crate {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  respawnTimer: number;
  hitFlash: number;
  wobble: number;
}

export interface Dummy {
  x: number;
  y: number;
  w: number;
  h: number;
  hitFlash: number;
  tilt: number;
  tiltVel: number;
  hitCount: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wasGrounded: boolean;
  attackTimer: number;
  attackCooldown: number;
  attackHitIds: Set<number>;
  lastLedgeX: number;
  lastLedgeY: number;
  /** True from the moment a jump fires until the variable-height cut is evaluated (or the apex passes). */
  jumpCutArmed: boolean;
  /** Visual-only downward offset (px) that decays to 0 — lets step-ups / ledge mantles glide instead of teleporting. */
  stepVisualY: number;
}

export interface WorldSnapshot {
  tick: number;
  time: number;
  player: PlayerState;
  camera: {
    x: number;
    y: number;
    baseX: number;
    baseY: number;
    shakeX: number;
    shakeY: number;
    shakeAngle: number;
  };
  crates: Crate[];
  dummy: Dummy | null;
  particles: Particle[];
  frozen: boolean;
  seed: number;
  /** Raw Jump key state for this tick (held, not just pressed). */
  jumpHeld: boolean;
  /** Horizontal input direction this tick: -1 (left), 0 (none), +1 (right). */
  moveDir: -1 | 0 | 1;
  /** Live reference to the active scene's collision geometry (read-only for concepts / X-Ray). */
  platforms: Platform[];
  /** Seconds of moving-platform time elapsed (advances only while unfrozen, scaled by `platformRate`). */
  platformClock: number;
}

/** Everything a concept needs to re-integrate horizontal velocity for one fixed tick. */
export interface HorizontalMove {
  /** Input direction this tick. */
  dir: -1 | 0 | 1;
  /** Horizontal velocity at the start of this tick (px/s). */
  prevVx: number;
  /** Target velocity for the held direction (px/s, 0 when no input). */
  targetVx: number;
  grounded: boolean;
  /** Fixed timestep (s). */
  dt: number;
}

export type PlatformerEventMap = {
  leftGround: { x: number; y: number; vx: number };
  jumpPressed: { grounded: boolean };
  jumped: { fromCoyote: boolean; fromBuffer: boolean; x: number; y: number };
  landed: { impactVy: number; x: number; y: number };
  swing: { x: number; y: number; facing: 1 | -1 };
  hit: { target: 'crate' | 'dummy'; heavy: boolean; x: number; y: number };
  crateBroken: { x: number; y: number };
  jumpReleased: { vyBefore: number; vyAfter: number; x: number; y: number };
  cornerNudged: { dx: number; x: number; y: number };
  bonked: { x: number; y: number; vy: number };
  /** Ledge forgiveness lifted the player onto a platform top (dy = px climbed, dx = momentum kept in px/s). */
  ledgeSaved: { dy: number; vx: number; x: number; y: number };
  /** Step-up lifted a grounded player over a low obstacle (rise = px climbed). */
  steppedUp: { rise: number; vx: number; x: number; y: number };
};

export interface SfxMod {
  pitch: number;
  volume: number;
}

export interface PlatformerPipelines {
  canJump: (base: boolean, world: WorldSnapshot) => boolean;
  wantJump: (base: boolean, world: WorldSnapshot) => boolean;
  isFrozen: (base: boolean, world: WorldSnapshot) => boolean;
  spriteScale: (base: Vec2, world: WorldSnapshot) => Vec2;
  cameraOffset: (base: { x: number; y: number; angle: number }, world: WorldSnapshot) => { x: number; y: number; angle: number };
  sfxMod: (base: SfxMod, eventName: string, rng: () => number) => SfxMod;
  /** Velocity multiplier applied once when Jump is released while rising (1 = no cut). */
  jumpCutMult: (base: number, world: WorldSnapshot) => number;
  /** Multiplier on gravity this tick (1 = normal). */
  gravityMult: (base: number, world: WorldSnapshot) => number;
  /** Multiplier on horizontal target speed while airborne (1 = normal). */
  airSpeedMult: (base: number, world: WorldSnapshot) => number;
  /** Head-clip forgiveness in px at overhead platform corners (0 = off). */
  cornerMargin: (base: number, world: WorldSnapshot) => number;
  /** Re-integrates horizontal velocity for this tick (acceleration curves, friction, air control). */
  horizontalVelocity: (base: number, move: HorizontalMove, world: WorldSnapshot) => number;
  /** Ledge-forgiveness window in px: feet this close under a platform top get mantled up (0 = off). */
  ledgeMargin: (base: number, world: WorldSnapshot) => number;
  /** Max auto step-up height in px for grounded movement (0 = off). */
  stepHeight: (base: number, world: WorldSnapshot) => number;
  /** Time-scale on moving platforms (1 = normal). */
  platformRate: (base: number, world: WorldSnapshot) => number;
  /** Remaps a moving platform's linear ping-pong phase t ∈ [0,1] to its eased position (identity = linear). */
  platformEase: (t: number, world: WorldSnapshot) => number;
}

/** Screen-space frame info handed to `renderOverlay` (always-on, independent of X-Ray). */
export interface OverlayFrame {
  /** Canvas size in device-independent canvas px. */
  width: number;
  height: number;
  /** World→canvas scale (canvas px per world px). */
  scale: number;
  camX: number;
  camY: number;
}

export interface ConceptRuntimeContext<S extends object = Record<string, unknown>> {
  params: Record<string, number>;
  state: S;
  world: WorldSnapshot;
  rng: () => number;
}

export interface PlatformerConceptModule<S extends object = Record<string, unknown>> {
  id: string;
  shortName: string;
  category: string;
  color: string;
  stage: 'platformer';
  params: KnobParamDef[];
  explainer: ConceptExplainer;
  createState: () => S;
  onTick?: (dt: number, ctx: ConceptRuntimeContext<S>) => void;
  onEvent?: <K extends keyof PlatformerEventMap>(
    event: K,
    payload: PlatformerEventMap[K],
    ctx: ConceptRuntimeContext<S>
  ) => void;
  pipelines?: Partial<{
    canJump: (ok: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    wantJump: (want: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    isFrozen: (frozen: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    spriteScale: (scale: Vec2, ctx: ConceptRuntimeContext<S>) => Vec2;
    cameraOffset: (
      offset: { x: number; y: number; angle: number },
      ctx: ConceptRuntimeContext<S>
    ) => { x: number; y: number; angle: number };
    sfxMod: (mod: SfxMod, eventName: string, ctx: ConceptRuntimeContext<S>) => SfxMod;
    jumpCutMult: (mult: number, ctx: ConceptRuntimeContext<S>) => number;
    gravityMult: (mult: number, ctx: ConceptRuntimeContext<S>) => number;
    airSpeedMult: (mult: number, ctx: ConceptRuntimeContext<S>) => number;
    cornerMargin: (px: number, ctx: ConceptRuntimeContext<S>) => number;
    /**
     * Receives the baseline-integrated vx and may replace it. Runs after the sim's own
     * accel/decel step, so returning `base` leaves movement untouched.
     */
    horizontalVelocity: (base: number, ctx: ConceptRuntimeContext<S>, move: HorizontalMove) => number;
    ledgeMargin: (px: number, ctx: ConceptRuntimeContext<S>) => number;
    stepHeight: (px: number, ctx: ConceptRuntimeContext<S>) => number;
    platformRate: (mult: number, ctx: ConceptRuntimeContext<S>) => number;
    platformEase: (t: number, ctx: ConceptRuntimeContext<S>) => number;
  }>;
  /**
   * Always-on screen-space overlay drawn on top of the finished world (before the HUD labels),
   * for effects that must be visible with X-Ray OFF — e.g. an impact-frame flash.
   */
  renderOverlay?: (
    g: CanvasRenderingContext2D,
    ctx: ConceptRuntimeContext<S>,
    frame: OverlayFrame
  ) => void;
  renderXray?: (
    g: CanvasRenderingContext2D,
    ctx: ConceptRuntimeContext<S>
  ) => void;
  getReadout?: (ctx: ConceptRuntimeContext<S>) => string;
}

export function definePlatformerConcept<S extends object>(
  mod: PlatformerConceptModule<S>
): PlatformerConceptModule<S> {
  return mod;
}
