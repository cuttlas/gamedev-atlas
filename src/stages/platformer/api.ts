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
  /** `ledge` = one-way deck, `bounce` = one-way spring pad that launches the player upward on landing. */
  kind: 'solid' | 'ledge' | 'bounce';
  motion?: PlatformMotion;
  /** Special interactive role (Affordance scene). `barrier` = solid wall that breaks after `maxHp` strikes. */
  role?: 'barrier' | 'spring' | 'gate';
  hp?: number;
  maxHp?: number;
  /** Original x of a broken barrier (it is parked off-world while broken, then restored). */
  homeX?: number;
  respawn?: number;
  hitFlash?: number;
  /** Visual spring compression (0..1) after a launch. */
  squash?: number;
}

/** Piecewise-linear ground surface (slope scenes). Points are sorted by x. */
export interface TerrainSample {
  /** Surface y at the sampled x. */
  y: number;
  /** Unit tangent pointing toward +x. `ty > 0` means the surface falls to the right (downhill → right). */
  tx: number;
  ty: number;
  /** Unit surface normal (points up out of the ground). */
  nx: number;
  ny: number;
  /** Signed surface angle in radians (`atan2(ty, tx)`); 0 = flat. */
  angle: number;
}

export function terrainSample(terrain: Vec2[], x: number): TerrainSample {
  let a = terrain[0];
  let b = terrain[terrain.length - 1];
  if (x <= terrain[0].x) {
    b = terrain[1];
  } else if (x >= terrain[terrain.length - 1].x) {
    a = terrain[terrain.length - 2];
  } else {
    for (let i = 0; i < terrain.length - 1; i++) {
      if (x >= terrain[i].x && x <= terrain[i + 1].x) {
        a = terrain[i];
        b = terrain[i + 1];
        break;
      }
    }
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx / len;
  const ty = dy / len;
  const t = dx === 0 ? 0 : Math.max(0, Math.min(1, (x - a.x) / dx));
  return { y: a.y + dy * t, tx, ty, nx: ty, ny: -tx, angle: Math.atan2(ty, tx) };
}

/** Scene-defined attack timeline (frames @60Hz): startup → active (hitbox live) → recovery. */
export interface AttackAnim {
  startup: number;
  active: number;
  recovery: number;
  /** While an attack is in progress the player cannot walk or jump (commitment). */
  lockMovement: boolean;
}

export type AttackPhase = 'idle' | 'startup' | 'active' | 'recovery';

/** Attack age (ticks) meaning "no attack in progress". */
export const ATTACK_IDLE_AGE = 9999;

export function attackPhaseOf(p: Pick<PlayerState, 'attackAge' | 'attackStartupF' | 'attackActiveF' | 'attackRecoveryF'>): AttackPhase {
  const a = p.attackAge;
  if (a < p.attackStartupF) return 'startup';
  if (a < p.attackStartupF + p.attackActiveF) return 'active';
  if (a < p.attackStartupF + p.attackActiveF + p.attackRecoveryF) return 'recovery';
  return 'idle';
}

/** Counter-wave / ground-burst hazard armed when the target is struck (Animation Cancelling scene). */
export interface CounterPulseDef {
  /** Frames between the hit and the burst going live. */
  delayFrames: number;
  /** Frames the burst stays lethal. */
  activeFrames: number;
  halfWidth: number;
  height: number;
  floorY: number;
}

export interface PulseState {
  age: number;
  /** World x the burst is centred on. */
  x: number;
  hit: boolean;
}

/** Slope-solver parameters handed to the sim by an enabled Slope Handling concept. */
export interface SlopeSolver {
  /** 0..1 — ground-stick probe strength. */
  snap: number;
  /** Multiplier on ground speed measured along the slope surface. */
  speedMult: number;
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

/** Collectable arcade coin (Juice scene). Respawns `respawn` seconds after being collected. */
export interface Coin {
  id: number;
  x: number;
  y: number;
  r: number;
  homeX: number;
  homeY: number;
  collected: boolean;
  respawn: number;
  /** Seconds since (re)spawn — drives the spin animation. */
  age: number;
}

/** Downward ground probes under each foot (Foot IK scene). Absolute world y of the surface hit. */
export interface FootProbe {
  leftX: number;
  rightX: number;
  leftY: number;
  rightY: number;
  leftHit: boolean;
  rightHit: boolean;
}

/** Locked-gate puzzle state (Signifiers scene). */
export interface PuzzleState {
  plateDown: boolean;
  /** True while the gate is actually open (parked off-world). */
  open: boolean;
  /** Seconds the gate stays open after the plate was last pressed. */
  openTimer: number;
  presses: number;
  goals: number;
  inGoal: boolean;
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
  /** Ticks since the current attack started (only advanced in scenes with an `attackAnim`). */
  attackAge: number;
  attackStartupF: number;
  attackActiveF: number;
  attackRecoveryF: number;
  /** Slope scenes: speed along the surface tangent (px/s, + = toward +x). */
  tanSpeed: number;
  /** Slope scenes: true when the feet are in contact with the terrain surface this tick. */
  onTerrain: boolean;
  /** Surface sampled under the feet (unit tangent / normal, signed angle in radians). */
  slopeTx: number;
  slopeTy: number;
  groundNx: number;
  groundNy: number;
  slopeAngle: number;
  /** Distance (px) from the feet down to the terrain surface (≥ 0 airborne, < 0 never persists). */
  groundGap: number;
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
  /** Live reference to the scene's piecewise-linear ground (slope scenes), else null. */
  terrain: Vec2[] | null;
  /** Live reference to the scene's lethal zones (spikes / pits). */
  dangerZones: (Rect & { role?: 'spikes' })[];
  /** Active counter-wave hazard (Animation Cancelling scene), else null. */
  pulse: PulseState | null;
  /** Lifetime counts of interactive-element uses (Affordance scene). */
  interactions: { spring: number; barrier: number; spikes: number };
  /** Collectable coins (Juice scene), else empty. */
  coins: Coin[];
  coinsCollected: number;
  /** Ground probes under each foot (Foot IK scene), else null. */
  footProbe: FootProbe | null;
  /** Locked-gate puzzle state (Signifiers scene), else null. */
  puzzle: PuzzleState | null;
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
  /** Attack pressed this tick; `ready` is false when the press landed during an unfinished swing. */
  attackPressed: { ready: boolean };
  /** A cancel pipeline broke out of attack recovery early (`framesSaved` = recovery frames skipped). */
  attackCancelled: { framesSaved: number; x: number; y: number };
  /** The counter-wave burst hit the player. */
  pulseHit: { x: number; y: number };
  /** The player landed on a spring pad and was launched. */
  springBounced: { x: number; y: number };
  /** A breakable barrier took a hit (`broke` = it shattered). */
  barrierHit: { broke: boolean; x: number; y: number };
  /** The player touched a coin. */
  coinCollected: { x: number; y: number };
  /** The player stepped onto the pressure plate. */
  plateStepped: { x: number; y: number };
  /** The energy gate just opened. */
  gateOpened: { x: number; y: number };
  /** The player reached the goal platform. */
  goalReached: { x: number; y: number };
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
  /** Attack recovery length in frames for scenes with an `attackAnim`. */
  attackRecovery: (base: number, world: WorldSnapshot) => number;
  /** Whether an attack should fire this tick (lets a concept inject buffered presses). */
  wantAttack: (base: boolean, world: WorldSnapshot) => boolean;
  /** Whether the current recovery may be cancelled right now. */
  attackCancel: (base: boolean, world: WorldSnapshot) => boolean;
  /** Enables the slope solver (null = naive axis-aligned stepping). */
  slopeSolver: (base: SlopeSolver | null, world: WorldSnapshot) => SlopeSolver | null;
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
  /** Whether this concept is currently switched ON (readouts can use it to describe the OFF baseline). */
  enabled?: boolean;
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
    attackRecovery: (frames: number, ctx: ConceptRuntimeContext<S>) => number;
    wantAttack: (want: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    attackCancel: (can: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    slopeSolver: (base: SlopeSolver | null, ctx: ConceptRuntimeContext<S>) => SlopeSolver | null;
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
  /**
   * Replaces the default hero sprite while the concept is ON (world space, origin = world). Return true
   * when the hero was drawn.
   */
  renderHero?: (g: CanvasRenderingContext2D, ctx: ConceptRuntimeContext<S>) => boolean;
  /** Always-on world-space layer drawn after the hero (before X-Ray): popups, signifiers, beams. */
  renderWorld?: (g: CanvasRenderingContext2D, ctx: ConceptRuntimeContext<S>) => void;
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

// ───────────────────────── Two-bone analytic IK (Foot IK scene) ─────────────────────────

export interface LegSolution {
  hip: Vec2;
  knee: Vec2;
  /** Solved ankle position (equals `target` unless the leg is out of reach). */
  foot: Vec2;
  target: Vec2;
  /** Angle of the thigh (hip → knee) in radians. */
  hipAngle: number;
  /** Interior knee angle in radians (π = straight leg). */
  kneeAngle: number;
  reached: boolean;
}

/**
 * Analytic 2-bone IK via the Law of Cosines. Given the hip, a foot target and the two bone lengths,
 * returns the knee position that bends toward `bendDir` (+1 = knee forward in +x).
 */
export function solveLeg(hip: Vec2, target: Vec2, l1: number, l2: number, bendDir: 1 | -1): LegSolution {
  const dx = target.x - hip.x;
  const dy = target.y - hip.y;
  const raw = Math.hypot(dx, dy) || 1e-6;
  const maxD = l1 + l2 - 0.01;
  const minD = Math.abs(l1 - l2) + 0.5;
  const d = Math.min(maxD, Math.max(minD, raw));
  const reached = raw <= maxD + 0.001;
  const base = Math.atan2(dy, dx);
  const foot = { x: hip.x + Math.cos(base) * d, y: hip.y + Math.sin(base) * d };
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const a = Math.acos(cosA);
  const k1 = { x: hip.x + Math.cos(base + a) * l1, y: hip.y + Math.sin(base + a) * l1 };
  const k2 = { x: hip.x + Math.cos(base - a) * l1, y: hip.y + Math.sin(base - a) * l1 };
  const knee = (k1.x - hip.x) * bendDir >= (k2.x - hip.x) * bendDir ? k1 : k2;
  const cosK = Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)));
  return {
    hip,
    knee,
    foot,
    target,
    hipAngle: Math.atan2(knee.y - hip.y, knee.x - hip.x),
    kneeAngle: Math.acos(cosK),
    reached,
  };
}

/** Horizontal offset (px) of each foot / hip from the hero's centre line. */
export const FOOT_DX = 9;
export const HIP_DX = 5;
/** Default leg reach (px) used by the OFF baseline. */
export const DEFAULT_LEG_REACH = 20;

export interface FootRig {
  pelvisY: number;
  torsoH: number;
  segLen: number;
  restHeight: number;
  left: LegSolution;
  right: LegSolution;
}

/**
 * Builds the hero's two-leg rig. `blend` ∈ [0,1] cross-fades each foot from "locked to the flat bounding-box
 * bottom" (0) to "planted on the probed ground height" (1); `pelvisDrop` lowers the hip line (px, + = down);
 * `dyL` / `dyR` are the ground offsets below the bbox bottom under each foot (px, + = ground is lower).
 */
export function solveFootRig(
  p: PlayerState,
  reach: number,
  blend: number,
  pelvisDrop: number,
  dyL: number,
  dyR: number
): FootRig {
  const bottom = p.y + p.h;
  const flatY = bottom + p.stepVisualY;
  const segLen = reach * 0.55;
  const restHeight = reach * 0.9;
  const pelvisY = flatY - restHeight + pelvisDrop;
  const cx = p.x + p.w / 2;
  const footY = (dy: number) => flatY + blend * (bottom + dy - flatY);
  const bend = p.facing;
  return {
    pelvisY,
    torsoH: p.h - restHeight,
    segLen,
    restHeight,
    left: solveLeg({ x: cx - HIP_DX, y: pelvisY }, { x: cx - FOOT_DX, y: footY(dyL) }, segLen, segLen, bend),
    right: solveLeg({ x: cx + HIP_DX, y: pelvisY }, { x: cx + FOOT_DX, y: footY(dyR) }, segLen, segLen, bend),
  };
}
