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
  role?: 'barrier' | 'spring' | 'gate' | 'stone' | 'plank' | 'shortcut';
  /** Study-scene tag so a scene's sim step can find (and move / park) its own platforms. */
  tag?: string;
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
  /** High-risk relic on the upper route (Risk vs Reward scene). */
  relic?: boolean;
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

// ───────────────────────── Aim Assist scene (target range) ─────────────────────────

export const AIM_DRONE_COUNT = 3;
export const AIM = {
  boltSpeed: 780,
  boltLife: 1.1,
  droneR: 15,
  boltR: 4,
  fireCooldown: 0.2,
  /** Muzzle height above the hero's centre. */
  muzzleDy: -8,
  /** Magnetism acquisition range (px) from the bolt. */
  range: 640,
} as const;

/** Deterministic drone position at world time `t` (pure, so X-Ray can predict where each drone will be). */
export function droneAt(i: number, t: number): Vec2 {
  if (i === 0) return { x: 600 + 140 * Math.sin(t * 1.5), y: 262 + 16 * Math.sin(t * 2.3) };
  if (i === 1) return { x: 800 + 14 * Math.sin(t * 1.1), y: 250 + 88 * Math.sin(t * 1.9) };
  // Patrolling drone: constant-speed triangle wave between x 880 and 1040
  const span = 160;
  const u = (((t * 175) / span) % 2 + 2) % 2;
  return { x: 880 + span * (u < 1 ? u : 2 - u), y: 336 };
}

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Magnetism steering for one bolt tick. Returns the new heading and the (possibly updated) lock index.
 * A bolt acquires the nearest drone whose bearing is within `cone` (rad) of its CURRENT heading, keeps the
 * lock with hysteresis (2.4× cone), and bends its heading toward the target with an exponential pull:
 * `heading += diff · (1 − e^(−k·dt))`, `k = 14·pull`.
 */
export function steerBolt(
  heading: number,
  bx: number,
  by: number,
  lock: number,
  targets: Vec2[],
  cone: number,
  pull: number,
  dt: number
): { heading: number; lock: number } {
  if (lock >= 0) {
    const t = targets[lock];
    if (!t || Math.abs(wrapAngle(Math.atan2(t.y - by, t.x - bx) - heading)) > cone * 2.4) lock = -1;
  }
  if (lock < 0) {
    let best = Infinity;
    for (let i = 0; i < targets.length; i++) {
      const dx = targets[i].x - bx;
      const dy = targets[i].y - by;
      const d = Math.hypot(dx, dy);
      if (d > AIM.range || d < 1) continue;
      if (Math.abs(wrapAngle(Math.atan2(dy, dx) - heading)) <= cone && d < best) {
        best = d;
        lock = i;
      }
    }
  }
  if (lock < 0) return { heading, lock };
  const diff = wrapAngle(Math.atan2(targets[lock].y - by, targets[lock].x - bx) - heading);
  return { heading: heading + diff * (1 - Math.exp(-14 * pull * dt)), lock };
}

export interface AimPrediction {
  /** Trajectory samples (muzzle → impact / expiry). */
  path: Vec2[];
  /** Drone index the trajectory locked onto, or -1. */
  lock: number;
  /** Drone index the trajectory hits, or -1. */
  hit: number;
}

/** Simulates a bolt fired right now (same integrator + steering as the sim) for the X-Ray overlay. */
export function predictBolt(
  mx: number,
  my: number,
  heading: number,
  t0: number,
  assist: { cone: number; pull: number } | null,
  floorY: number,
  dt = 1 / 60
): AimPrediction {
  const path: Vec2[] = [{ x: mx, y: my }];
  let x = mx;
  let y = my;
  let h = heading;
  let lock = -1;
  let firstLock = -1;
  const steps = Math.ceil(AIM.boltLife / dt);
  for (let n = 1; n <= steps; n++) {
    const t = t0 + n * dt;
    const targets = [0, 1, 2].map((i) => droneAt(i, t));
    if (assist) {
      const r = steerBolt(h, x, y, lock, targets, assist.cone, assist.pull, dt);
      h = r.heading;
      lock = r.lock;
      if (lock >= 0 && firstLock < 0) firstLock = lock;
    }
    const nx = x + Math.cos(h) * AIM.boltSpeed * dt;
    const ny = y + Math.sin(h) * AIM.boltSpeed * dt;
    for (let i = 0; i < targets.length; i++) {
      if (segmentHitsCircle(x, y, nx, ny, targets[i].x, targets[i].y, AIM.droneR + AIM.boltR)) {
        path.push({ x: nx, y: ny });
        return { path, lock: firstLock, hit: i };
      }
    }
    x = nx;
    y = ny;
    path.push({ x, y });
    if (y >= floorY || y < -40 || x < -40 || x > 1160) break;
  }
  return { path, lock: firstLock, hit: -1 };
}

export function segmentHitsCircle(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / l2));
  return Math.hypot(x0 + dx * t - cx, y0 + dy * t - cy) <= r;
}

export interface AimBolt {
  x: number;
  y: number;
  heading: number;
  age: number;
  /** Drone index the bolt is magnetized to, or -1. */
  lock: number;
  trail: Vec2[];
}

export interface AimDrone {
  x: number;
  y: number;
  hitFlash: number;
}

export interface AimState {
  bolts: AimBolt[];
  drones: AimDrone[];
  shots: number;
  hits: number;
  cooldown: number;
  muzzleFlash: number;
  /** Current aim heading (rad) and whether it came from the mouse or the keyboard. */
  aimAngle: number;
  aimSource: 'mouse' | 'keys';
  /** Muzzle position this tick. */
  mx: number;
  my: number;
}

/** Mouse position in world space (written each frame by the renderer from the canvas pointer). */
export interface PointerState {
  x: number;
  y: number;
  active: boolean;
  /** Primary button currently held over the stage (Dead Zones stick drag). */
  down: boolean;
}

// ───────────────────────── Core Loop scene ─────────────────────────

export const CORE_SHARDS_PER_TIER = 3;
export const CORE_MAX_TIER = 3;
export const CORE_BOOST_PER_TIER = 0.15;

export type CorePhase = 'ACT' | 'REWARD' | 'UPGRADE' | 'ESCALATE' | 'DEAD END';

export interface CoreShard {
  x: number;
  y: number;
  /** Shards of value granted when collected (high crystals are worth a full tier). */
  value: number;
  high: boolean;
  /** Minimum tier whose boosted jump reaches this pickup (high crystals only; informational label). */
  tierReq: number;
  collected: boolean;
  respawn: number;
  age: number;
}

export interface CoreLoopState {
  shards: CoreShard[];
  carried: number;
  tier: number;
  loops: number;
  collectedTotal: number;
  banked: number;
  upgradeFlash: number;
  deadEndFlash: number;
  /** True after an upgrade until the next high-value crystal is collected (the ESCALATE beat). */
  escalatePending: boolean;
  atAltar: boolean;
  phase: CorePhase;
}

export interface CoreLoopDef {
  altar: Rect;
  shards: Omit<CoreShard, 'collected' | 'respawn' | 'age'>[];
}

// ───────────────────────── Discoverability / secrets scene ─────────────────────────

export interface SecretDef {
  /** Visible rock mass (drawn as one continuous stone block). */
  mass: Rect;
  /** Traversable false wall / hidden alcove volume (inside `mass`). */
  wall: Rect;
  chest: Rect;
}

export interface SecretState {
  /** Player has walked into the false wall at least once. */
  found: boolean;
  chestOpen: boolean;
  inside: boolean;
  /** 0 = stone opaque … 1 = fully see-through (eased). */
  reveal: number;
  chestFlash: number;
}


// ───────────────────────── Wave 7 study scenes ─────────────────────────

// ── Ragdoll / active ragdoll ──

/** Particle indices of the 11-point test dummy. */
export const RAG = { head: 0, neck: 1, pelvis: 2, lElbow: 3, lHand: 4, rElbow: 5, rHand: 6, lKnee: 7, lFoot: 8, rKnee: 9, rFoot: 10 } as const;
/** Standing pose (px) relative to the feet-centre on the ground (y is negative = up). */
export const RAG_POSE: Vec2[] = [
  { x: 0, y: -66 }, // head
  { x: 0, y: -54 }, // neck / shoulders
  { x: 0, y: -30 }, // pelvis
  { x: -10, y: -42 }, // L elbow
  { x: -11, y: -27 }, // L hand
  { x: 10, y: -42 }, // R elbow
  { x: 11, y: -27 }, // R hand
  { x: -5, y: -17 }, // L knee
  { x: -6, y: -4 }, // L foot
  { x: 5, y: -17 }, // R knee
  { x: 6, y: -4 }, // R foot
];
export const RAG_RADIUS = [8, 4.5, 4.5, 3.5, 3.5, 3.5, 3.5, 3.8, 4, 3.8, 4];
/** The 10 bones (distance constraints) of the articulated skeleton. */
export const RAG_BONES: [number, number][] = [
  [0, 1], [1, 2], [1, 3], [3, 4], [1, 5], [5, 6], [2, 7], [7, 8], [2, 9], [9, 10],
];
/** Extra spine brace (head ↔ pelvis) so the trunk stays a straight, rigid column. */
export const RAG_BRACE: [number, number] = [0, 2];
export const RAG_REST_LEN = (a: number, b: number) => Math.hypot(RAG_POSE[a].x - RAG_POSE[b].x, RAG_POSE[a].y - RAG_POSE[b].y);

export interface RagdollPoint {
  x: number;
  y: number;
  /** Previous position (Verlet — velocity is implicit in x − px). */
  px: number;
  py: number;
  r: number;
}

export type RagdollMode = 'LIMP' | 'ACTIVE' | 'RIGID';

export interface RagdollState {
  pts: RagdollPoint[];
  /** Muscle target pose (world px) this tick — the "ghost" the active ragdoll tries to hold. */
  targets: Vec2[];
  /** True while the articulated skeleton is live (concept ON); false = one rigid plank. */
  articulated: boolean;
  /** Effective muscle strength 0..1 after the post-hit stun. */
  muscle: number;
  stun: number;
  hitFlash: number;
  hits: number;
  /** Particles touching ground this tick. */
  contacts: number;
  constraints: number;
  /** Σ ½ m v² (px²/s²). */
  energy: number;
  restTimer: number;
  mode: RagdollMode;
  home: Vec2;
  /** True once struck since the last reset — only a disturbed dummy is auto-reset after coming to rest. */
  disturbed: boolean;
}

// ── Input dead zones & response curves ──

/** Virtual analog stick overlay: offsets from the camera's top-left (world px) and radius. */
export const STICK = { cx: 84, cy: 448, r: 48 } as const;

export interface StickState {
  /** Player intent: keys ramp it, mouse drag sets it (−1..1). */
  tiltX: number;
  tiltY: number;
  /** Simulated hardware drift noise at the stick's rest position (±12%). */
  driftX: number;
  driftY: number;
  /** Physical stick position the "hardware" reports = clamp(tilt + drift). */
  rawX: number;
  rawY: number;
  /** Value the game consumes (== raw, clamped, when the concept is OFF). */
  outX: number;
  outY: number;
  dragging: boolean;
  prevDown: boolean;
  trail: Vec2[];
}

// ── Variable reward ──

export const LOOT_TIER_NAMES = ['COMMON', 'RARE', 'EPIC', 'JACKPOT'] as const;
export const LOOT_VALUE = [10, 25, 60, 250] as const;
export const LOOT_BASE_ODDS = [0.58, 0.26, 0.12, 0.04] as const;
export const LOOT_COLORS = ['#9CA3AF', '#38BDF8', '#C084FC', '#FDE047'] as const;
/** Slider value at which the loot table equals the published odds exactly. */
export const LOOT_NOMINAL_VARIANCE = 85;

export interface LootReveal {
  x: number;
  y: number;
  tier: number;
  value: number;
  /** Seconds since the crate cracked. */
  age: number;
  /** Anticipation beat (s) before the reward is revealed (0 for Common / Rare, and always 0 when OFF). */
  delay: number;
  revealed: boolean;
  /** Seconds since reveal (drives the popup). */
  shown: number;
  /** True when produced by the variable-ratio table (false = flat OFF reward). */
  fancy: boolean;
}

export interface LootState {
  counts: [number, number, number, number];
  opened: number;
  jackpots: number;
  shards: number;
  /** Tier of the most recent revealed reward, −1 before the first. */
  last: number;
  lastValue: number;
  reveals: LootReveal[];
  flash: number;
}

// ── Flow channel ──

export type FlowZone = 'FLOW' | 'ANXIETY' | 'BOREDOM';
/** Half-width of the diagonal flow band on the Skill/Challenge plane (0..1 units). */
export const FLOW_BAND = 0.2;

export function flowZone(skill: number, challenge: number): FlowZone {
  const d = challenge - skill;
  if (d > FLOW_BAND) return 'ANXIETY';
  if (d < -FLOW_BAND) return 'BOREDOM';
  return 'FLOW';
}

export interface FlowOrb {
  x: number;
  y: number;
  vx: number;
  r: number;
  high: boolean;
  /** Orb struck the hero. */
  hit: boolean;
  /** Orb already scored (dodged or consumed during i-frames). */
  done: boolean;
}

export interface FlowState {
  /** Estimated player skill 0..1 (EMA of recent pickups / dodges vs. hits). */
  skill: number;
  /** Current challenge rating 0..1 (hazard tempo & spacing). */
  challenge: number;
  streak: number;
  bestStreak: number;
  pickups: number;
  dodges: number;
  hits: number;
  orbs: FlowOrb[];
  spawnTimer: number;
  spawnIndex: number;
  invuln: number;
  hitFlash: number;
  lastCoins: number;
  zone: FlowZone;
  /** Recent (skill, challenge) samples for the X-Ray graph trail. */
  trail: Vec2[];
  trailTimer: number;
}

/** Hazard pacing derived from a challenge rating: orb speed (px/s) and seconds between spawns. */
export function flowPace(challenge: number): { speed: number; interval: number } {
  const c = Math.max(0, Math.min(1, challenge));
  return { speed: 120 + 280 * c, interval: 3.4 - 2.9 * c };
}
/** Static (OFF) challenge for a Base Tempo %: 50 → painfully slow, 100 → overwhelming (~0.9), 150 → maxed. */
export function flowStaticChallenge(tempoPct: number): number {
  return Math.max(0.04, Math.min(1, 0.04 + (tempoPct / 100 - 0.5) * 1.7));
}

// ───────────────────────── Wave 8 study scenes ─────────────────────────

// ── Readability / telegraphing: the sentinel boss arena ──

export type SentinelPhase = 'IDLE' | 'TELEGRAPH' | 'ACTIVE' | 'RECOVERY';
export type SentinelAttack = 'LASER_LOW' | 'LASER_HIGH' | 'SLAM';

export const SENT_FLOOR_Y = 420;
export const SENT_WORLD_W = 1000;
/** Sentinel centre x and the eye height of its gantry turret. */
export const SENT_CX = 500;
export const SENT_EYE_Y = 104;
/** Typical human visual reaction time (ms) — the telegraph must comfortably exceed it to be fair. */
export const SENT_REACTION_MS = 220;
export const SENT_ACTIVE_LASER = 0.4;
export const SENT_RECOVERY = 0.55;
export const SENT_WAVE_SPEED = 520;
export const SENT_PATTERN: SentinelAttack[] = ['LASER_LOW', 'SLAM', 'LASER_HIGH', 'LASER_LOW', 'LASER_HIGH', 'SLAM', 'LASER_LOW', 'LASER_LOW'];

/** World-space rectangle of each laser beam (full arena width). Low beams must be jumped, high beams must be ducked under (stay grounded). */
export function sentinelBeam(kind: SentinelAttack): Rect | null {
  if (kind === 'LASER_LOW') return { x: 0, y: SENT_FLOOR_Y - 34, w: SENT_WORLD_W, h: 22 };
  if (kind === 'LASER_HIGH') return { x: 0, y: SENT_FLOOR_Y - 92, w: SENT_WORLD_W, h: 26 };
  return null;
}

export interface SentinelWave {
  x: number;
  dir: -1 | 1;
}

export interface SentinelState {
  phase: SentinelPhase;
  kind: SentinelAttack;
  /** Seconds elapsed in the current phase / its duration. */
  t: number;
  dur: number;
  /** Telegraph window (s) the current attack was launched with (0 = no warning). */
  window: number;
  /** 0..1 progress through the telegraph. */
  tele: number;
  index: number;
  dodged: number;
  hits: number;
  hitThis: boolean;
  invuln: number;
  hitFlash: number;
  /** 0..1 muzzle flash when the attack fires. */
  fire: number;
  waves: SentinelWave[];
}

// ── Weight & heft: the smash arena ──

export const HEFT_FLOOR_Y = 420;
/** Mass of a 1.0× hero in kg, and px per metre — only used to put honest units on the X-Ray readouts (p = m·v, J = Δp). */
export const HEFT_KG = 80;
export const HEFT_PX_PER_M = 50;
export const HEFT_ANVIL = { x: 640, w: 58, h: 44 } as const;

export interface HeftCrater {
  x: number;
  age: number;
  size: number;
}

export interface AnvilState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  hitFlash: number;
  wobble: number;
  homeX: number;
  homeY: number;
  rest: number;
  hits: number;
}

export interface HeftState {
  anvil: AnvilState;
  craters: HeftCrater[];
  /** Effective mass multiplier this tick (1 = baseline hero; OFF reports 1 but the physics are floaty). */
  mass: number;
  /** Landing impulse of the last touchdown (N·s) and strike impulse of the last hit (N·s). */
  lastImpulse: number;
  lastStrike: number;
  /** Live momentum components (N·s). */
  px: number;
  py: number;
  /** 0..1: how much of full run speed the inertia has built up. */
  inertia: number;
  /** Landing crouch 0..1 (decays) and camera thud 0..1 (decays). */
  crouch: number;
  thud: number;
  landings: number;
  strikes: number;
  /** Last tick's vy — the speed the hero carried into a touchdown. */
  prevVy: number;
}

// ── Risk vs reward: the dual-route vault ──

export const VAULT_FLOOR_Y = 430;
export const VAULT_SAFE_VALUE = 10;
export const VAULT_SAFE_COUNT = 13;
export const VAULT_RELIC_COUNT = 6;

export interface VaultPopup {
  x: number;
  y: number;
  value: number;
  risky: boolean;
  age: number;
}

export interface VaultState {
  score: number;
  safePts: number;
  riskPts: number;
  safe: number;
  risky: number;
  falls: number;
  popups: VaultPopup[];
  flash: number;
  prevSpikes: number;
}

// ── Rubber-banding difficulty: the sprint-and-hurdle race ──

export const RACE_FLOOR_Y = 420;
export const RACE_START_X = 164;
export const RACE_FINISH_X = 2300;
export const RACE_WORLD_W = 2440;
/** Distance (px) at which the catch-up effect reaches full strength. */
export const RACE_BAND_FULL = 300;
/** Rival cruising speed relative to the hero's top speed (constant when Catch-Up is OFF). */
export const RACE_RIVAL_BASE = 0.97;
export const RACE_MULT_MIN = 0.75;
export const RACE_MULT_MAX = 1.35;
export const RACE_HURDLES: Rect[] = [440, 730, 1010, 1290, 1560, 1850, 2090].map((x) => ({ x, y: RACE_FLOOR_Y - 34, w: 16, h: 34 }));
export const RACE_PADS: Rect[] = [
  { x: 600, y: RACE_FLOOR_Y - 6, w: 110, h: 6 },
  { x: 1150, y: RACE_FLOOR_Y - 6, w: 110, h: 6 },
  { x: 1700, y: RACE_FLOOR_Y - 6, w: 110, h: 6 },
];

/** Rival catch-up speed multiplier for a lead (px, + = hero ahead) and strength 0..1 (before smoothing). */
export function rubberBandMult(lead: number, strength: number): number {
  const u = Math.max(0, Math.min(1, Math.abs(lead) / RACE_BAND_FULL));
  const f = u * u * (3 - 2 * u);
  return lead > 0 ? 1 + (RACE_MULT_MAX - 1) * strength * f : 1 - (1 - RACE_MULT_MIN) * strength * f;
}

export interface RivalState {
  /** Foot-centre x (px). */
  x: number;
  mult: number;
  hop: number;
  phase: number;
  stride: number;
}

export interface RaceState {
  rival: RivalState;
  /** Rival x minus hero centre x: positive = rival ahead. */
  gap: number;
  laps: number;
  wins: number;
  losses: number;
  trips: number;
  /** Seconds the hero is stumbling (movement locked) and the post-trip grace. */
  trip: number;
  grace: number;
  lastResult: '' | 'WIN' | 'LOSS';
  lastMargin: number;
  resultTimer: number;
  /** 0..1 fade used for the smooth lap loop; `loop` > 0 counts down the 0.35s run-out before the lap restarts. */
  fade: number;
  loop: number;
  /** Rival holds the start line until the hero first moves. */
  started: boolean;
  /** How far (px) the hero was short of the line when the rival crossed it (0 until then). */
  shortBy: number;
  /** Peak |gap| this lap. */
  maxGap: number;
}


// ───────────────────────── Wave 9 study scenes ─────────────────────────

// ── Momentum preservation: the boost-pad chasm runway ──

export const MOM_FLOOR_Y = 420;
export const MOM_WORLD_W = 2300;
/** Turbo pad the runway funnels you across (px rect on the floor). */
export const MOM_PAD: Rect = { x: 560, y: MOM_FLOOR_Y - 6, w: 200, h: 6 };
/** Chasm spans [x0, x1) — the floor is missing there. */
export const MOM_CHASMS: { x0: number; x1: number }[] = [
  { x: 760, w: 310 },
  { x: 1330, w: 310 },
].map((c) => ({ x0: c.x, x1: c.x + c.w }));
export const MOM_GOAL_X = 2120;
/** Seconds after touching down during which excess momentum bleeds at the (gentle) air rate, not ground friction. */
export const MOM_LAND_GRACE = 0.25;
/** Ground-friction multiplier on the excess-speed decay once the landing grace has expired. */
export const MOM_GROUND_DRAG = 6;

export interface MomentumGhost {
  x: number;
  y: number;
  age: number;
  facing: 1 | -1;
  speed: number;
}

export interface MomentumState {
  /** Fastest |vx| (px/s) seen since the last reset. */
  peak: number;
  peakX: number;
  peakY: number;
  /** Fading afterimages spawned while the hero is above normal run speed. */
  ghosts: MomentumGhost[];
  ghostTimer: number;
  /** Seconds grounded since the last touchdown (0 while airborne). */
  sinceLand: number;
  onPad: boolean;
  /** OFF-baseline clamp feedback: px/s thrown away on the last clamp, and a decaying flash. */
  clampLost: number;
  clampFlash: number;
  gaps: number;
  falls: number;
  /** Which chasms the hero has been airborne over this life (for counting a cleared gap). */
  inGap: number;
  clears: number;
}

// ── Feedback layering: the combo dojo ──

export const DOJO_FLOOR_Y = 420;
export const DOJO_WORLD_W = 1000;
export const DOJO_GONG = { x: 640, cy: 366, r: 42 } as const;

export interface DojoImpact {
  /** Simulation time of the strike (all three channels fire on this exact tick when ON). */
  t: number;
  amp: number;
  visual: boolean;
  audio: boolean;
  haptic: boolean;
}

export interface DojoState {
  on: boolean;
  /** Layer Intensity 0..2 (0 when OFF). */
  intensity: number;
  hits: number;
  combo: number;
  comboTimer: number;
  bestCombo: number;
  /** Gong pendulum swing (rad) + angular velocity. */
  swing: number;
  swingVel: number;
  /** Decaying channel envelopes (0..1+) used by the renderer + camera jolt. */
  flash: number;
  rumble: number;
  tint: number;
  /** Recent impacts (newest last) — the X-Ray oscilloscope synthesises its tracks from these. */
  impacts: DojoImpact[];
  /** Seconds the on-screen controller pad has been "buzzing". */
  padBuzz: number;
}

// ── Emergence: the systemic fire / wind / barrel chamber ──

export const EMG_FLOOR_Y = 420;
export const EMG_WORLD_W = 1260;
export const EMG_FAN = { x: 58, y: 352, w: 46, h: 68 } as const;
export const EMG_SWITCH: Rect = { x: 142, y: 392, w: 34, h: 28 };
export const EMG_BRAZIER = { x: 246, y: 372, w: 48, h: 48 } as const;
export const EMG_PIT = { x0: 350, x1: 530 } as const;
export const EMG_GATE_HOME = { x: 880, y: 262, w: 30, h: 158 } as const;
export const EMG_CHEST = { x: 980, y: 380, w: 44, h: 40 } as const;
/** Wind speed (px/s) at the fan face at 100% push; decays with distance along +x. */
export const EMG_WIND0 = 640;
export const EMG_WIND_FALLOFF = 900;

export type EmergeKind = 'crate' | 'barrel';
export type EmergeStatus = 'dry' | 'burning' | 'fuse' | 'ash' | 'blasted';

export interface EmergeProp {
  id: number;
  kind: EmergeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  status: EmergeStatus;
  /** 0..threshold: accumulates from embers + neighbouring flames. */
  heat: number;
  burnT: number;
  fuse: number;
  flash: number;
}

export interface EmergeEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  /** Carried by wind (counts toward rule 1). */
  wind: boolean;
}

export interface EmergeState {
  on: boolean;
  /** Slider: wind push + spread scale (0.5..2). */
  spread: number;
  fanOn: boolean;
  /** 0..1 spun-up fraction. */
  fanPower: number;
  fanAngle: number;
  switchFlash: number;
  switchCool: number;
  props: EmergeProp[];
  embers: EmergeEmber[];
  emberTimer: number;
  brazierFlash: number;
  gateOpen: boolean;
  gateY: number;
  chain: number;
  ignitions: number;
  blasts: number;
  /** Decaying rule-lit timers (s) for the three X-Ray interaction arrows. */
  ruleWind: number;
  ruleIgnite: number;
  ruleBlast: number;
  blastT: number;
  blastX: number;
  blastY: number;
}

// ── Meaningful choice: the loadout shrines and the three routes ──

export const CHOICE_FLOOR_Y = 420;
export const CHOICE_WORLD_W = 2260;
export const CHOICE_EXIT_X = 1940;
export const CHOICE_SHRINES = [
  { id: 'TITAN', key: 1, x: 130, color: '#E85D3F' },
  { id: 'ZEPHYR', key: 2, x: 235, color: '#38D9E8' },
  { id: 'SENTINEL', key: 3, x: 340, color: '#F5B82E' },
] as const;
export type ChoiceBuild = (typeof CHOICE_SHRINES)[number]['id'];
export type ChoiceRoute = 'GROUND' | 'MID' | 'SKY';

/** Raw per-build multipliers at 100% Trade-Off Contrast (1 = neutral). Smash is wall damage per strike. */
export const CHOICE_BUILDS: Record<ChoiceBuild, { speed: number; jump: number; smash: number; route: ChoiceRoute; blurb: string }> = {
  TITAN: { speed: 0.78, jump: 0.74, smash: 3, route: 'GROUND', blurb: 'heavy smasher' },
  ZEPHYR: { speed: 1.45, jump: 1.32, smash: 0, route: 'SKY', blurb: 'high-jump speedster' },
  SENTINEL: { speed: 1, jump: 1, smash: 1, route: 'MID', blurb: 'balanced' },
};

/** Effective stat after Trade-Off Contrast: `1 + (raw − 1) × contrast`. */
export function choiceStat(raw: number, contrast: number): number {
  return 1 + (raw - 1) * Math.max(0, Math.min(1, contrast));
}

export interface ChoiceState {
  build: ChoiceBuild | null;
  /** Effective stats this tick (neutral 1/1/1 when no shrine is equipped, or OFF). */
  speed: number;
  jump: number;
  smash: number;
  /** Trade-off contrast 0..1 (0 when OFF = a false choice). */
  contrast: number;
  on: boolean;
  /** Seconds dwelling on a shrine (slow walk-over equip), and its index. */
  dwell: number;
  dwellIdx: number;
  flash: number;
  equips: number;
  /** Highest route surface stood on this attempt. */
  visited: Record<ChoiceRoute, boolean>;
  clears: Record<ChoiceRoute, number>;
  toast: string;
  toastTimer: number;
  resetTimer: number;
  smashes: number;
  clanks: number;
}

// ───────────────────────── Wave 10 study scenes ─────────────────────────

// ── Root motion: the stride-and-lunge runway ──

export const RM_FLOOR_Y = 420;
export const RM_WORLD_W = 2600;
/** Lower-leg / upper-leg bone length of the runway hero (px). */
export const RM_BONE = 18;
/** Half-stride (px) at 1.0× Stride Scale: each stance moves the root 2·A, a full cycle 4·A. */
export const RM_A0 = 21;
/** Largest half-stride the 2-bone legs can physically plant (px). */
export const RM_A_MAX = 33.6;
/** Half-stride used for the short shuffle steps that bring the hero to a stop (px). */
export const RM_A_STOP = 7;
/** Hip height (px) of the standing hero. */
export const RM_REST_HIP = 31;
/** Gait cycles per second — chosen so a 1.0× stride averages exactly the capsule's run speed. */
export const RM_RATE0 = PLATFORMER_PHYSICS.moveSpeed / (RM_A0 * 4);
/** Playback-rate burst while a lunge step is in stance. */
export const RM_LUNGE_RATE = 1.5;
/** Lunge half-stride as a multiple of the current stride. */
export const RM_LUNGE_AMP = 1.5;

export interface RootMotionPin {
  /** World x where the foot touched down. */
  x: number;
  leg: 0 | 1;
  /** Furthest the foot has since slid from the pin while it was supposed to be planted (px). */
  drift: number;
  /** True while this is the stance foot of the current segment. */
  live: boolean;
  age: number;
}

export interface RootMotionSample {
  /** Root (body) world speed px/s. */
  root: number;
  /** Stance foot world speed px/s (0 = perfectly planted). */
  foot: number;
}

export interface RootMotionState {
  /** Continuous gait phase in cycles (leg 0 is in stance on [0, 0.5) of each cycle). */
  phase: number;
  /** Half-cycle segment index = floor(2·phase). */
  seg: number;
  /** Authored half-strides of the previous / current / upcoming stance segment (px). */
  ampPrev: number;
  ampCur: number;
  ampNext: number;
  /** True while the legs are stopped in double support (nothing to animate). */
  frozen: boolean;
  /** The current stance segment is a lunge (rate burst). */
  segLunge: boolean;
  lungeQueued: boolean;
  prevAtk: number;
  /** Foot offsets from the root along the facing direction (px, + = ahead) and swing lift (px). */
  off: [number, number];
  lift: [number, number];
  /** Which leg is in stance (0 | 1) and whether the hero is grounded this tick. */
  stance: 0 | 1;
  grounded: boolean;
  on: boolean;
  scale: number;
  /** World x of the stance foot at the previous tick (for slip), with the leg / segment it belonged to. */
  prevFootX: number;
  prevFootSeg: number;
  prevFacing: 1 | -1;
  /** Smoothed |stance-foot world speed| (px/s) and the raw last-tick value. */
  slip: number;
  slipRaw: number;
  rootSpeed: number;
  pins: RootMotionPin[];
  hist: RootMotionSample[];
  lunges: number;
  lungeFlash: number;
  /** Normalised stride phase 0..1 for telemetry (position within the current cycle). */
  stridePhase: number;
}

// ── Haptics & rumble: the multi-surface tactile arena ──

export const HAP_FLOOR_Y = 420;
export const HAP_WORLD_W = 2140;
export type HapSurface = 'STONE' | 'GRAVEL' | 'METAL' | 'SPRING' | 'AIR';
export const HAP_ZONES: { id: Exclude<HapSurface, 'AIR'>; x0: number; x1: number }[] = [
  { id: 'STONE', x0: 0, x1: 560 },
  { id: 'GRAVEL', x0: 560, x1: 980 },
  { id: 'METAL', x0: 980, x1: 1500 },
  { id: 'SPRING', x0: 1500, x1: 1620 },
  { id: 'STONE', x0: 1620, x1: HAP_WORLD_W },
];
export const HAP_LEDGE: Rect = { x: 250, y: 300, w: 170, h: 16 };
export const HAP_SPRING: Rect = { x: 1520, y: HAP_FLOOR_Y - 10, w: 80, h: 10 };
export const HAP_DUMMY_X = 1360;
/** Low-frequency rumble motor and high-frequency actuator carrier frequencies (Hz). */
export const HAP_LOW_HZ = 40;
export const HAP_HIGH_HZ = 220;

export interface HapticPulse {
  t0: number;
  /** Seconds after t0 before the pulse begins (gravel ticks fire as a short burst). */
  delay: number;
  lowAmp: number;
  highAmp: number;
  lowTau: number;
  highTau: number;
  /** Metallic beating frequency (Hz) on the high motor; 0 = plain decay. */
  ring: number;
  /** OFF baseline: a flat rectangular buzz of fixed length (no envelope shaping). */
  flat: number;
  label: string;
}

export interface HapticsState {
  on: boolean;
  gain: number;
  surface: HapSurface;
  low: number;
  high: number;
  pulses: HapticPulse[];
  hist: { low: number; high: number }[];
  stepDist: number;
  stepFoot: 0 | 1;
  prevVy: number;
  prevAtk: number;
  events: number;
  lastEvent: string;
  eventFlash: number;
  lastVibrate: number;
}

// ── Mastery curve: the low-floor / high-ceiling speedrun ──

export const MC_FLOOR_Y = 420;
export const MC_WORLD_W = 2300;
export const MC_START_X = 160;
export const MC_FINISH_X = 2160;
export const MC_MUD: { x0: number; x1: number }[] = [
  { x0: 560, x1: 860 },
  { x0: 1400, x1: 1700 },
];
/** Speed multiplier on sticky ground — fixed so the safe route costs the same ~8.5 s in OFF and ON. */
export const MC_MUD_MULT = 0.55;
/** Boost pads: `high` pads sit on upper decks (ON only); the ground pad pays everyone a little. */
export const MC_PADS: (Rect & { tier: 'ground' | 'deck' | 'sky' })[] = [
  { x: 1180, y: MC_FLOOR_Y - 8, w: 120, h: 8, tier: 'ground' },
  { x: 740, y: 330 - 8, w: 130, h: 8, tier: 'deck' },
  { x: 770, y: 240 - 8, w: 110, h: 8, tier: 'sky' },
];
/** Upper decks (one-way): two chains that bypass the two mud zones, plus a sky deck above the first. */
export const MC_DECKS: Rect[] = [
  { x: 490, y: 330, w: 120, h: 14 },
  { x: 690, y: 330, w: 200, h: 14 },
  { x: 770, y: 240, w: 120, h: 14 },
  { x: 1340, y: 330, w: 120, h: 14 },
  { x: 1540, y: 330, w: 190, h: 14 },
];
/** Seconds the pad boost lingers (exponential decay time constant) after leaving a pad. */
export const MC_BOOST_TAU = 0.35;
export const MC_CHECKPOINT_PX = 40;
/** Medal targets (s) at 100% Ceiling Depth — scaled by the slider via `mcMedals`. */
export function mcMedals(reward: number): { gold: number; silver: number; bronze: number } {
  return { gold: 6.6 - 0.7 * reward, silver: 7.4 - 0.2 * reward, bronze: 9.0 };
}
export type MasteryMedal = 'NONE' | 'BRONZE' | 'SILVER' | 'GOLD';

export interface MasteryState {
  on: boolean;
  /** Ceiling Depth 0.5..1.5. */
  reward: number;
  phase: 'ready' | 'running' | 'finished';
  t: number;
  best: number | null;
  last: number | null;
  bestPath: number[] | null;
  path: number[];
  /** Pace delta (s) vs the best split (or vs gold pace when no best exists); null before the run starts. */
  pace: number | null;
  paceVsBest: boolean;
  medal: MasteryMedal;
  bestMedal: MasteryMedal;
  /** Live pad-boost multiplier (≥ 1; decays after leaving a pad). */
  boost: number;
  onPad: boolean;
  inMud: boolean;
  resetTimer: number;
  runs: number;
  flash: number;
  deckTouches: number;
  usedDeck: boolean;
}

// ── Meta loop: the 10-second roguelite sprint & extraction ──

export const META_FLOOR_Y = 420;
export const META_WORLD_W = 2000;
export const META_RUN_SECONDS = 10;
export const META_GATE: Rect = { x: 1850, y: META_FLOOR_Y - 96, w: 56, h: 96 };
export const META_BLOCK: Rect = { x: 700, y: META_FLOOR_Y - 50, w: 60, h: 50 };
export const META_MID_LEDGE: Rect = { x: 900, y: 322, w: 170, h: 14 };
export const META_VAULT: Rect = { x: 1470, y: 230, w: 190, h: 14 };
/** Banked meta-shards needed for permanent tiers 1..3 (at 100% Meta Gain the banked amount = collected). */
export const META_THRESHOLDS = [8, 22, 44] as const;
export const META_EXTRACT_BONUS = 3;
export const META_UPGRADES = ['BASE', '+20% JUMP', '+25% SPEED & MAGNET', 'HIGH VAULT REACH'] as const;
export const META_MAGNET_R = 120;

export function metaTierFor(banked: number): number {
  let t = 0;
  for (let i = 0; i < META_THRESHOLDS.length; i++) if (banked >= META_THRESHOLDS[i]) t = i + 1;
  return t;
}

export interface MetaShard {
  id: number;
  x: number;
  y: number;
  kind: 'base' | 'jump' | 'vault';
  taken: boolean;
}

export interface MetaState {
  on: boolean;
  gain: number;
  phase: 'ready' | 'running' | 'banking';
  run: number;
  timer: number;
  shards: MetaShard[];
  runShards: number;
  /** Persistent banked meta-shards (0 while OFF) and the permanent tier they unlock (0..3). */
  meta: number;
  tier: number;
  /** Tier applied during this run (latched at run start, so unlocks arrive on the NEXT run). */
  activeTier: number;
  lastBank: number;
  lastExtracted: boolean;
  newTier: number;
  bankTimer: number;
  flash: number;
  /** Banked amounts per finished run, newest last (for the X-Ray ledger). */
  ledger: number[];
}

// ───────────────────────── Wave 11 study scenes ─────────────────────────

// ── Motion matching: the agility arena ──

export const MM_FLOOR_Y = 420;
export const MM_WORLD_W = 2400;
/** Look-ahead times (s) of the trajectory feature. */
export const MM_TAUS = [0.2, 0.4, 0.6] as const;
/** Velocity relaxation time constant (s) of the trajectory prediction model (matches the arena's snappy accel). */
export const MM_TAU_V = 0.12;
/** Stiff state-machine transition lag (s) of the OFF baseline. */
export const MM_LAG = 0.25;
/** Inertialization half-life-ish time constant (s) of the pose residual. */
export const MM_INERT_TAU = 0.07;
export const MM_PHASES = 16;
export type MmClip = 'IDLE' | 'START' | 'RUN' | 'STOP' | 'PIVOT' | 'AIR';
export type MmSmState = 'IDLE' | 'RUN' | 'STOP' | 'TURN';

/** One row of the pose / trajectory database. */
export interface MmEntry {
  clip: MmClip;
  /** Hip yaw feature: which way the pose faces. */
  yaw: 1 | -1;
  /** Normalised future displacement at MM_TAUS (world direction, 1 = full run speed the whole time). */
  traj: [number, number, number];
  /** Normalised stance-foot world velocity (−root velocity). */
  footVel: number;
  /** Gait phase (cycles) for gait clips. */
  phase: number;
  /** Authoring condition (normalised start speed → target speed) for the label. */
  v0: number;
  target: number;
}

/** Predicted displacement (normalised by full run speed × τ) of a velocity relaxing from v0 toward target. */
export function mmTraj(v0: number, target: number): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  MM_TAUS.forEach((tau, i) => {
    const dx = target * tau + (v0 - target) * MM_TAU_V * (1 - Math.exp(-tau / MM_TAU_V));
    out[i] = dx / tau;
  });
  return out;
}

/** Procedural pose database: every (start speed → target speed) cut × gait phase, like a tiny mocap library. */
export function buildMmDatabase(): MmEntry[] {
  const db: MmEntry[] = [];
  const v0s = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1];
  const targets = [-1, 0, 1];
  for (const v0 of v0s) {
    for (const target of targets) {
      const traj = mmTraj(v0, target);
      const same = target !== 0 && (v0 === 0 || Math.sign(v0) === target);
      if (same) {
        const yaw = target > 0 ? 1 : -1;
        const clip: MmClip = v0 === 0 || Math.abs(v0) < 0.3 ? 'START' : 'RUN';
        for (let k = 0; k < MM_PHASES; k++) db.push({ clip, yaw, traj, footVel: -v0, phase: k / MM_PHASES, v0, target });
      } else if (target === 0 && v0 !== 0) {
        db.push({ clip: 'STOP', yaw: v0 > 0 ? 1 : -1, traj, footVel: -v0, phase: 0, v0, target });
      } else if (target !== 0 && v0 !== 0) {
        db.push({ clip: 'PIVOT', yaw: target > 0 ? 1 : -1, traj, footVel: -v0, phase: 0, v0, target });
      } else {
        db.push({ clip: 'IDLE', yaw: 1, traj, footVel: 0, phase: 0, v0, target });
        db.push({ clip: 'IDLE', yaw: -1, traj, footVel: 0, phase: 0, v0, target });
      }
    }
  }
  return db;
}

export interface MotionMatchState {
  on: boolean;
  /** Trajectory weight 0..2. */
  weight: number;
  /** Which way the rig faces / the clip it is playing. */
  facing: 1 | -1;
  clip: MmClip;
  /** Gait phase in cycles (advances with distance covered). */
  phase: number;
  /** Displayed pose: foot offsets (+ = ahead), foot lifts, torso lean (rad), hip drop (px). */
  pose: [number, number, number, number, number, number];
  /** Inertialization residual added to the target pose, decaying exponentially. */
  resid: [number, number, number, number, number, number];
  /** OFF: the canned state machine. */
  sm: MmSmState;
  smT: number;
  pend: MmSmState | null;
  pendT: number;
  cost: number;
  costTraj: number;
  costFoot: number;
  costYaw: number;
  costPhase: number;
  best: number;
  dbSize: number;
  /** Per-entry cost of the latest search (for the X-Ray heat strip). */
  costs: number[];
  /** Predicted future x displacement (px) at MM_TAUS. */
  traj: [number, number, number];
  /** Rig-facing vs capsule-direction sync tracking (ms). */
  latencyMs: number;
  awaitSince: number | null;
  lastDir: -1 | 0 | 1;
  pops: number;
  cuts: number;
  popFlash: number;
  clipKey: string;
}

// ── Adaptive triggers: the charge-bow range ──

export const TRIG_FLOOR_Y = 420;
export const TRIG_WORLD_W = 1500;
export const TRIG_BREAK = 0.65;
export const TRIG_FINGER_START = 6;
export const TRIG_FINGER_RATE = 14;
export const TRIG_FINGER_MAX = 24;
export type TrigWeapon = 'BOW' | 'RIFLE' | 'JAMMED';
export const TRIG_WEAPONS: TrigWeapon[] = ['BOW', 'RIFLE', 'JAMMED'];
export type TrigState = 'FREE' | 'WALL' | 'BREAK';

/** Peak force (N) of the break wall at a Wall Resistance of `wall` (0.2..1). */
export function trigPeak(wall: number): number {
  return 3 + 17 * Math.max(0.2, Math.min(1, wall));
}

/**
 * Trigger resistance force (N) at `t` ∈ [0,1] travel. OFF is a plain linear spring; ON sculpts a per-weapon profile:
 * rising tension to the Break Wall, then a snap-through drop. A jammed gun hits an immovable wall at 35 %.
 */
export function trigForce(weapon: TrigWeapon, t: number, wall: number, on: boolean): number {
  if (!on) return 1.5 + 3.5 * t;
  const peak = trigPeak(wall);
  const B = TRIG_BREAK;
  if (weapon === 'JAMMED') {
    const jw = 0.35;
    if (t < jw) return 1.2 + (30 - 1.2) * Math.pow(t / jw, 2.2);
    return 30 + 60 * (t - jw);
  }
  if (t >= B) {
    const dropEnd = B + 0.08;
    const lo = 0.18 * peak;
    if (t < dropEnd) return peak + (lo - peak) * ((t - B) / 0.08);
    return lo * (1 - 0.5 * ((t - dropEnd) / (1 - dropEnd)));
  }
  if (weapon === 'BOW') return 1.2 + (peak - 1.2) * Math.pow(t / B, 1.6);
  const s1 = 0.45;
  const f1 = 2 + 0.3 * peak;
  if (t < s1) return 2 + 0.3 * peak * (t / s1);
  const u = (t - s1) / (B - s1);
  return f1 + (peak - f1) * Math.pow(u, 1.4);
}

export interface TrigTarget {
  x: number;
  y: number;
  r: number;
  alive: boolean;
  respawn: number;
  flash: number;
}

export interface TrigBolt {
  x: number;
  y: number;
  vx: number;
  heavy: boolean;
  life: number;
}

export interface TriggerState {
  on: boolean;
  wall: number;
  weapon: TrigWeapon;
  travel: number;
  force: number;
  fingerF: number;
  hold: number;
  held: boolean;
  state: TrigState;
  armed: boolean;
  breakFlash: number;
  shots: number;
  hits: number;
  dry: number;
  targets: TrigTarget[];
  bolts: TrigBolt[];
  kick: number;
  muzzle: number;
  /** Recent (travel, force) samples of the live pull trace. */
  trace: { t: number; f: number }[];
  /** Seconds the last pull took from first touch to firing. */
  lastPull: number;
  pullTimer: number;
}

// ── Turn rate / sensitivity curves: the turret gallery ──

export const TURN_WORLD_W = 900;
export const TURN_FLOOR_Y = 492;
export const TURN_PIVOT: Vec2 = { x: 450, y: 292 };
/** Inner fraction of stick travel that is the fine "precision" zone. */
export const TURN_ZONE = 0.7;
/** Flat sensitivity: full deflection gives this turn speed (°/s at 100 % Base Sensitivity). */
export const TURN_FLAT_MAX = 320;
/** Inner-zone slope: fraction of the flat gain at the edge of the precision zone. */
export const TURN_INNER_FRAC = 0.3;
/** Outer-zone peak turn speed (°/s at 100 % Base Sensitivity). */
export const TURN_BOOST_MAX = 780;
/** World px of cursor offset that equals full stick deflection. */
export const TURN_MOUSE_SPAN = 300;

/** Turn speed (°/s, signed) for stick deflection `delta` ∈ [−1,1]. */
export function turnRate(delta: number, on: boolean, base: number, exp: number): number {
  const d = Math.max(-1, Math.min(1, delta));
  const a = Math.abs(d);
  const sgn = d < 0 ? -1 : 1;
  if (!on) return sgn * a * TURN_FLAT_MAX * base;
  const inner = TURN_FLAT_MAX * TURN_INNER_FRAC;
  if (a <= TURN_ZONE) return sgn * inner * (a / TURN_ZONE) * base;
  const u = (a - TURN_ZONE) / (1 - TURN_ZONE);
  return sgn * (inner + (TURN_BOOST_MAX - inner) * Math.pow(u, Math.max(1, exp))) * base;
}

export type TurnKind = 'slow' | 'fast' | 'wide' | 'flank';
export interface TurnTarget {
  id: number;
  kind: TurnKind;
  /** Angle (rad, 0 = +x, clockwise on screen) from the pivot. */
  ang: number;
  R: number;
  r: number;
  alive: boolean;
  timer: number;
  flash: number;
  /** Seconds a flanker stays before it relocates. */
  ttl: number;
  /** Base angle the wide drifter oscillates around. */
  base: number;
}

export interface TurnState {
  on: boolean;
  base: number;
  exp: number;
  aim: number;
  delta: number;
  omega: number;
  zone: 'PRECISION' | 'BOOST';
  src: 'mouse' | 'keys' | 'idle';
  keyDelta: number;
  targets: TurnTarget[];
  hits: number;
  shots: number;
  beam: number;
  beamAng: number;
  beamHit: boolean;
  /** Fastest flick (°/s) seen in the last second, for the readout. */
  peak: number;
  /** Last quarter-second of (|δ|, |ω|) for the trace. */
  trace: { d: number; w: number }[];
  flankSince: number;
}

// ── Difficulty curve / pacing: the 4-stage gauntlet ──

export const PACE_FLOOR_Y = 420;
export const PACE_WORLD_W = 3100;
export const PACE_START_X = 140;
export const PACE_FINISH_X = 3000;
export interface PaceStage {
  id: string;
  name: string;
  beat: string;
  x0: number;
  x1: number;
  /** Authored sawtooth intensity at the start / end of the stage (before Pacing Contrast). */
  i0: number;
  i1: number;
  color: string;
}
export const PACE_STAGES: PaceStage[] = [
  { id: 'S1', name: 'INTRO', beat: 'INTRODUCE', x0: 140, x1: 900, i0: 0.18, i1: 0.5, color: '#38D9E8' },
  { id: 'S2', name: 'ESCALATE', beat: 'TWIST', x0: 900, x1: 1700, i0: 0.55, i1: 0.92, color: '#F59E0B' },
  { id: 'S3', name: 'BREATHER VALLEY', beat: 'BREATHER', x0: 1700, x1: 2300, i0: 0.12, i1: 0.3, color: '#34D399' },
  { id: 'S4', name: 'CLIMAX PEAK', beat: 'CLIMAX', x0: 2300, x1: 3000, i0: 0.42, i1: 1, color: '#FF3366' },
];

export function paceStageIndex(x: number): number {
  let idx = 0;
  for (let i = 0; i < PACE_STAGES.length; i++) if (x >= PACE_STAGES[i].x0) idx = i;
  return idx;
}

/** Authored sawtooth intensity (0..1) at world x: ramps within each stage and drops at the Breather Valley. */
export function paceSaw(x: number): number {
  const s = PACE_STAGES[paceStageIndex(x)];
  const f = Math.max(0, Math.min(1, (x - s.x0) / (s.x1 - s.x0)));
  return s.i0 + (s.i1 - s.i0) * f;
}

/** Live intensity: OFF is flat maximum; ON blends from flat toward the sawtooth by Pacing Contrast (0..1). */
export function paceIntensity(x: number, on: boolean, contrast: number): number {
  if (!on) return 1;
  const c = Math.max(0, Math.min(1, contrast));
  return 1 - c * (1 - paceSaw(x));
}

export interface PaceHazard {
  id: number;
  kind: 'spike' | 'drone';
  x: number;
  w: number;
  /** Appears when live intensity ≥ thr (thinning, so density tracks intensity). */
  thr: number;
  phase: number;
  active: boolean;
  alpha: number;
}

export interface PacingState {
  on: boolean;
  contrast: number;
  hazards: PaceHazard[];
  stage: number;
  intensity: number;
  clears: number;
  deaths: number;
  stageDeaths: number;
  checkpoint: number;
  phase: 'run' | 'cleared';
  resetTimer: number;
  flash: number;
  deathFlash: number;
  /** Seconds the hero has survived since the last death (for the stress readout). */
  streak: number;
  best: number;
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

// ───────────────────────── Wave 12 study scenes ─────────────────────────

// ── Systemic design: the elemental chemistry room ──

export const SYS_FLOOR_Y = 420;
export const SYS_WORLD_W = 1160;
export const SYS_COIL = { x: 230, y: 326, w: 40, h: 94 };
export const SYS_PUDDLE = { x: 420, y: 408, w: 120, h: 12 };
export const SYS_RECEIVER = { x: 566, y: 360, w: 22, h: 60 };
export const SYS_GATE_HOME = { x: 700, y: 0, w: 26, h: 420 };
export const SYS_GOAL = { x: 880, y: 340, w: 200, h: 80 };
export const SYS_CRATE_SIZE = 38;
export const SYS_CRATE_START_X = 120;
export const SYS_CRATE_MAX_X = SYS_GATE_HOME.x - SYS_CRATE_SIZE - 4;
export const SYS_FRICTION = 1100;

export type SysNode = 'coil' | 'crate' | 'puddle' | 'receiver';
export const SYS_NODES: SysNode[] = ['coil', 'crate', 'puddle', 'receiver'];

export interface SystemicEdge {
  a: SysNode;
  b: SysNode;
}

export interface SystemicState {
  on: boolean;
  /** Conductivity range (px of edge-to-edge gap a charge can jump). */
  range: number;
  crateX: number;
  crateVx: number;
  crateFlash: number;
  powered: Record<SysNode, boolean>;
  edges: SystemicEdge[];
  /** 0..1 visual lift of the gate (collision flips once ≥ 0.5). */
  gateAmt: number;
  gateOpen: boolean;
  zapCooldown: number;
  zapFlash: number;
  goals: number;
  inGoal: boolean;
  pushes: number;
}

// ── Sandbox toybox: the physics playpen ──

export const TOY_FLOOR_Y = 420;
export const TOY_WORLD_W = 1500;
export const TOY_TRAMP = { x: 250, y: 410, w: 120, h: 10 };
export const TOY_BUMPER = { x: 1000, y: 396, w: 74, h: 24 };
export const TOY_CHIME = { x: 1240, y: 150, r: 26 };
export const TOY_CRATE = 38;

export interface ToyBody {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  squash: number;
  flash: number;
}

export interface ToyboxState {
  on: boolean;
  /** Elasticity / chaos multiplier (0.5 .. 1.8). */
  k: number;
  bodies: ToyBody[];
  trampSquash: number;
  bumperSquash: number;
  chimeSwing: number;
  chimeRing: number;
  triggered: number;
  trampHits: number;
  bumperHits: number;
  chimeHits: number;
  crateHits: number;
  /** Per-toy cooldown (s) so one overlap fires once. */
  trampCd: number;
  bumperCd: number;
  chimeCd: number;
  lastEvent: string;
  eventFlash: number;
}

// ── Environmental storytelling: the ruined sanctuary ──

export const STORY_FLOOR_Y = 420;
export const STORY_WORLD_W = 2700;
export interface StoryBeat {
  id: number;
  name: string;
  x: number;
  y: number;
  /** Half-width (px) of the "walked past" discovery zone. */
  reach: number;
}
export const STORY_BEATS: StoryBeat[] = [
  { id: 1, name: 'CRACKED ARCHWAY', x: 270, y: 300, reach: 170 },
  { id: 2, name: 'SCORCH & SHIELD', x: 700, y: 392, reach: 170 },
  { id: 3, name: 'TOPPLED GUARDIAN', x: 1290, y: 360, reach: 210 },
  { id: 4, name: 'SHATTERED CORE', x: 1900, y: 370, reach: 170 },
  { id: 5, name: 'LONE BANNER', x: 2420, y: 290, reach: 190 },
];

export interface StoryState {
  on: boolean;
  /** 0..1 slider value. */
  detail: number;
  seen: boolean[];
  /** 0..1 pulse per beat when it is first discovered. */
  pulse: number[];
  seenCount: number;
}

// ── Ambient life: the terraced courtyard ──

export const AMB_FLOOR_Y = 420;
export const AMB_WORLD_W = 2300;
export const AMB_STARTLE_R = 118;
export const AMB_MAX_BIRDS = 16;
export const AMB_MAX_FLIES = 80;
export const AMB_MAX_FAR = 12;
export const AMB_LANTERN_L = 72;

export type BirdMode = 'perched' | 'flee' | 'return';
export interface AmbientBird {
  id: number;
  /** Perch slot (feet position). */
  px: number;
  py: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mode: BirdMode;
  timer: number;
  dir: 1 | -1;
  flap: number;
}
export interface AmbientFly {
  id: number;
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
}
export interface AmbientLantern {
  id: number;
  /** Rope anchor. */
  ax: number;
  ay: number;
  theta: number;
  omega: number;
}

export interface AmbientState {
  on: boolean;
  /** Life density multiplier (0 .. 2). */
  density: number;
  birds: AmbientBird[];
  flies: AmbientFly[];
  lanterns: AmbientLantern[];
  /** Active counts at the current density. */
  nBirds: number;
  nFlies: number;
  nFar: number;
  startled: number;
  swaying: number;
  totalStartles: number;
}

// ───────────────────────── Wave 13 study scenes ─────────────────────────

// ── Golden Path: the multi-layer cavern ──

export const GOLD_FLOOR_Y = 420;
export const GOLD_WORLD_W = 2800;
/** The ledges of the main route (lit warm when Golden Path is ON). */
export const GOLD_MAIN_LEDGES: Rect[] = [
  { x: 520, y: 350, w: 130, h: 16 },
  { x: 700, y: 290, w: 130, h: 16 },
  { x: 880, y: 230, w: 130, h: 16 },
  { x: 1090, y: 250, w: 200, h: 16 },
  { x: 1880, y: 345, w: 120, h: 16 },
  { x: 2010, y: 270, w: 150, h: 16 },
];
/** Side-branch ledges leading into the high dead-end nook (alcove B). */
export const GOLD_ALCOVE_LEDGES: Rect[] = [
  { x: 1340, y: 350, w: 100, h: 16 },
  { x: 1470, y: 285, w: 100, h: 16 },
];
export const GOLD_NOOK: Rect = { x: 1590, y: 225, w: 170, h: 20 };
export const GOLD_NOOK_WALL: Rect = { x: 1760, y: 125, w: 26, h: 120 };
export const GOLD_NOOK_CAP: Rect = { x: 1590, y: 128, w: 196, h: 16 };
export const GOLD_WALL_A: Rect = { x: 1050, y: 300, w: 50, h: 120 };
export const GOLD_WALL_B: Rect = { x: 2040, y: 300, w: 50, h: 120 };
export const GOLD_EXIT: Rect = { x: 2560, y: 330, w: 100, h: 90 };
/** Alcove A is the low floor tunnel that dead-ends at wall A. */
export const GOLD_ALCOVE_A: Rect = { x: 660, y: 340, w: 390, h: 80 };
/** Feet-level polyline of the intended route (start → ledges → exit). */
export const GOLD_PATH: { x: number; y: number }[] = [
  { x: 70, y: 418 },
  { x: 440, y: 418 },
  { x: 585, y: 346 },
  { x: 765, y: 286 },
  { x: 945, y: 226 },
  { x: 1190, y: 246 },
  { x: 1290, y: 246 },
  { x: 1345, y: 416 },
  { x: 1860, y: 416 },
  { x: 1940, y: 341 },
  { x: 2085, y: 266 },
  { x: 2200, y: 416 },
  { x: 2610, y: 416 },
];
export type GoldBranch = 'MAIN' | 'ALCOVE A' | 'ALCOVE B' | 'OFF-PATH';
export interface GoldenState {
  on: boolean;
  /** 0..1 Path Contrast. */
  contrast: number;
  alignment: number;
  pathDist: number;
  nearX: number;
  nearY: number;
  onPathT: number;
  totalT: number;
  branch: GoldBranch;
  goals: number;
  goalFlash: number;
  resetTimer: number;
  reached: boolean;
}

// ── Breadcrumbing: the leaping chasm & ascent ──

export const CRUMB_VX = PLATFORMER_PHYSICS.moveSpeed;
export const CRUMB_V0 = -PLATFORMER_PHYSICS.jumpVelocity;
export const CRUMB_G = PLATFORMER_PHYSICS.gravity;
/** Seconds until a jump taking off `rise` px below the landing top comes back down onto it (descending root of ½g·t² − v₀·t + rise = 0). */
export function crumbLandTime(rise: number): number {
  const disc = Math.max(0, CRUMB_V0 * CRUMB_V0 - 2 * CRUMB_G * rise);
  return (CRUMB_V0 + Math.sqrt(disc)) / CRUMB_G;
}
export interface CrumbJump {
  dir: 1 | -1;
  /** Takeoff feet-center x and the origin platform top (feet y). */
  x0: number;
  y0: number;
  rise: number;
  /** Time (s) from takeoff to touching the landing top. */
  T: number;
  /** Apex (x, feet y) of the ideal arc. */
  apexX: number;
  apexY: number;
}
export interface CrumbPoint {
  x: number;
  y: number;
  jump: number;
  k: number;
}
const CRUMB_DEFS: { dir: 1 | -1; rise: number; w: number }[] = [
  { dir: 1, rise: 0, w: 150 },
  { dir: 1, rise: 70, w: 130 },
  { dir: 1, rise: -60, w: 140 },
  { dir: 1, rise: 90, w: 120 },
  { dir: -1, rise: 80, w: 120 },
  { dir: 1, rise: 80, w: 120 },
  { dir: -1, rise: 80, w: 120 },
  { dir: 1, rise: 0, w: 220 },
];
function buildCrumbCourse() {
  const plats: Rect[] = [{ x: 0, y: 420, w: 330, h: 140 }];
  const jumps: CrumbJump[] = [];
  const points: CrumbPoint[] = [];
  CRUMB_DEFS.forEach((d, j) => {
    const from = plats[j];
    const x0 = d.dir === 1 ? from.x + from.w : from.x;
    const T = crumbLandTime(d.rise);
    const landX = x0 + d.dir * CRUMB_VX * T;
    const nx = d.dir === 1 ? landX - 0.4 * d.w : landX + 0.4 * d.w - d.w;
    plats.push({ x: nx, y: from.y - d.rise, w: d.w, h: 22 });
    const tApex = CRUMB_V0 / CRUMB_G;
    jumps.push({
      dir: d.dir,
      x0,
      y0: from.y,
      rise: d.rise,
      T,
      apexX: x0 + d.dir * CRUMB_VX * tApex,
      apexY: from.y - (CRUMB_V0 * tApex - 0.5 * CRUMB_G * tApex * tApex),
    });
    let k = 0;
    for (let t = 0.07; t < T - 0.05; t += 0.062) {
      points.push({ x: x0 + d.dir * CRUMB_VX * t, y: from.y - (CRUMB_V0 * t - 0.5 * CRUMB_G * t * t) - 22, jump: j, k: k++ });
    }
  });
  return { plats, jumps, points };
}
const CRUMB_COURSE = buildCrumbCourse();
export const CRUMB_PLATS: Rect[] = CRUMB_COURSE.plats;
export const CRUMB_JUMPS: CrumbJump[] = CRUMB_COURSE.jumps;
export const CRUMB_POINTS: CrumbPoint[] = CRUMB_COURSE.points;
export const CRUMB_WORLD_W = Math.ceil(Math.max(...CRUMB_PLATS.map((p) => p.x + p.w)) + 420);
/** Ideal feet-y of jump `j` at feet-center x (null when behind the takeoff). */
export function crumbArcY(j: CrumbJump, x: number): number | null {
  const u = ((x - j.x0) * j.dir) / CRUMB_VX;
  if (u < -0.02) return null;
  return j.y0 - (CRUMB_V0 * u - 0.5 * CRUMB_G * u * u);
}
export interface CrumbState {
  on: boolean;
  /** 0..1 breadcrumb density. */
  density: number;
  active: boolean[];
  got: boolean[];
  pop: number[];
  total: number;
  collected: number;
  falls: number;
  /** Last jump's arc match 0..1, or -1 before any jump. */
  confidence: number;
  jump: number;
  devSum: number;
  devN: number;
  plat: number;
  prevGrounded: boolean;
  combo: number;
  lastGrab: number;
  summit: boolean;
}

// ── Landmarks / Weenies: the terrace vista ──

export const LM_WORLD_W = 3400;
export const LM_CITADEL_X = 3350;
export const LM_HORIZON_Y = 372;
/** Real citadel height (px) used for its angular prominence. */
export const LM_SPIRE_REAL_H = 1400;
export const LM_PX_PER_M = 40;
export const LM_TERRACES: Rect[] = [
  { x: 0, y: 420, w: 700, h: 120 },
  { x: 700, y: 380, w: 600, h: 160 },
  { x: 1300, y: 340, w: 600, h: 200 },
  { x: 1900, y: 300, w: 600, h: 240 },
  { x: 2500, y: 260, w: 500, h: 280 },
  { x: 3000, y: 220, w: 400, h: 320 },
];
/** Background architecture walls: window hole + ground doorway let the sightline through. */
export interface LmWall {
  x: number;
  w: number;
  winY0: number;
  winY1: number;
}
export const LM_WALLS: LmWall[] = [
  { x: 880, w: 46, winY0: 70, winY1: 230 },
  { x: 1520, w: 46, winY0: 70, winY1: 200 },
  { x: 2160, w: 46, winY0: 70, winY1: 170 },
  { x: 2790, w: 46, winY0: 60, winY1: 130 },
];
export const LM_DOOR_H = 96;
export interface LandmarkState {
  on: boolean;
  /** Scale multiplier 0.4..1.6. */
  scale: number;
  distM: number;
  clear: boolean;
  angDeg: number;
  spireX: number;
  spireTopY: number;
  spireH: number;
  /** Index of the wall blocking the ray, or -1. */
  blocker: number;
}
/** Floor y of the terrace under world x. */
export function lmFloorAt(x: number): number {
  for (const t of LM_TERRACES) if (x >= t.x && x < t.x + t.w) return t.y;
  return LM_TERRACES[LM_TERRACES.length - 1].y;
}

// ── Teach by Doing: the three-beat tutorial room ──

export const TEACH_FLOOR_Y = 420;
export const TEACH_WORLD_W = 2000;
export const TEACH_PIT = { x: 560, w: 120 };
export const TEACH_CRYSTAL2 = { x: 940, y: 290, w: 40, h: 130, hp: 2 };
export const TEACH_CRYSTAL3 = { x: 1500, y: 290, w: 40, h: 130, hp: 1 };
export const TEACH_HAZ_GAP = 24;
export const TEACH_ZONES = [
  { id: 1, name: '1: SAFE INTRO', x0: 360, x1: 720 },
  { id: 2, name: '2: SKILL ISOLATE', x0: 720, x1: 1140 },
  { id: 3, name: '3: COMBINE TEST', x0: 1140, x1: 1640 },
];
export const TEACH_WALL_TEXT = [
  'WELCOME, HERO! Before you take a single step, please read every rule below carefully, because the temple tutorial will not repeat them.',
  'MOVEMENT: Use the LEFT and RIGHT arrow keys (or A and D) to walk. Your hero accelerates smoothly and stops with a short slide.',
  'JUMPING: Press SPACE or W or UP to jump. Hold the button for a higher jump and release early for a short hop. Gaps can be crossed this way.',
  'STRIKING: Press J or Z to swing your blade. Crystal blocks shatter after one or two clean hits. Strike from the ground or while in mid-air.',
  'HAZARDS: Spiked floors send you back to the last checkpoint. COMBINE jumping and striking to pass them. Press ENTER, SPACE or J to begin.',
];
export interface TeachState {
  on: boolean;
  /** 0..1 Scaffolding Pacing (ON slider; OFF forces 0). */
  scaffold: number;
  modalDismissed: boolean;
  modalOpen: boolean;
  mastered: [boolean, boolean, boolean];
  checkpoint: number;
  hazX0: number;
  hazW: number;
  deaths: number;
  flash: number;
  masterFlash: [number, number, number];
}

// ── Diegetic UI: the energy arena ──

export const DIEG_FLOOR_Y = 420;
export const DIEG_WORLD_W = 1800;
export const DIEG_MAX_PIPS = 4;
/** Corner-HUD anchor (view px from the top-left of the viewport). */
export const DIEG_CORNER = { x: 96, y: 118 };
export interface DiegeticState {
  on: boolean;
  /** Glow multiplier 0.2..1.5. */
  glow: number;
  pips: number;
  overcharge: number;
  dashT: number;
  dashVx: number;
  dashCd: number;
  prevAtk: number;
  strikes: number;
  dashes: number;
  shocks: number;
  shockT: number;
  dry: number;
  eyeTravel: number;
  regenFlash: number;
  dummyHits: number;
}

// ───────────────────────── Wave 14 study scenes ─────────────────────────

// ── Player Agency: the fortress vault ──

export const AGENCY_FLOOR_Y = 420;
export const AGENCY_WORLD_W = 1900;
export const AGENCY_WALL_X = 1000;
export const AGENCY_WALL_W = 60;
export const AGENCY_WALL_TOP = 120;
/** Trench floor under the fortress (lower route). */
export const AGENCY_TRENCH_Y = 500;
export const AGENCY_TRENCH_X = 780;
export const AGENCY_SHAFT_X1 = 1160;
/** Mid door (smashable barrier) y-range in the wall. */
export const AGENCY_DOOR_Y0 = 250;
export const AGENCY_DOOR_Y1 = 330;
/** Lower doorway y-range (above the trench floor). */
export const AGENCY_LOW_Y0 = 420;
export const AGENCY_LOW_Y1 = 500;
export const AGENCY_UPPER_MAX_GAP = 150;
export const AGENCY_LOWER_MAX_GAP = AGENCY_LOW_Y1 - AGENCY_LOW_Y0;
/** Gap (px) a route needs before the 40 px hero fits through. */
export const AGENCY_FIT_GAP = 46;
export const AGENCY_RAFTS: Rect[] = [
  { x: 470, y: 350, w: 80, h: 16 },
  { x: 590, y: 290, w: 80, h: 16 },
  { x: 710, y: 230, w: 80, h: 16 },
  { x: 830, y: 175, w: 80, h: 16 },
  { x: 940, y: 135, w: 60, h: 16 },
];
export const AGENCY_STEPS: Rect[] = [
  { x: 790, y: 375, w: 60, h: 16 },
  { x: 880, y: 330, w: 120, h: 16 },
];
export const AGENCY_SPRING: Rect = { x: 1085, y: 490, w: 66, h: 10 };
export const AGENCY_VAULT: Rect = { x: 1560, y: 372, w: 56, h: 48 };
export type AgencyRoute = 'NONE' | 'HIGH' | 'MID' | 'LOW';
export interface AgencyState {
  on: boolean;
  /** 0..1 effective openness (OFF forces 0). */
  openness: number;
  upperGap: number;
  lowerGap: number;
  routes: number;
  chosen: AgencyRoute;
  /** Live best guess at the route being attempted. */
  live: AgencyRoute;
  taken: { HIGH: number; MID: number; LOW: number };
  cleared: boolean;
  clears: number;
  flash: number;
  resetTimer: number;
  prevCx: number;
}

// ── Player Expression: the style arena ──

export const EXPR_FLOOR_Y = 420;
export const EXPR_WORLD_W = 2000;
export type ExprMove = 'JUMP-STRIKE' | 'AIR-BOUNCE' | 'SPIN-SLASH' | 'RAPID-DASH';
export const EXPR_MOVES: ExprMove[] = ['JUMP-STRIKE', 'AIR-BOUNCE', 'SPIN-SLASH', 'RAPID-DASH'];
export const EXPR_MOVE_COLOR: Record<ExprMove, string> = {
  'JUMP-STRIKE': '#FF6B4A',
  'AIR-BOUNCE': '#FBBF24',
  'SPIN-SLASH': '#38D9E8',
  'RAPID-DASH': '#F472B6',
};
export const EXPR_BUFFER = 6;
export const EXPR_RANKS = ['D', 'C', 'B', 'A', 'S', 'SSS'] as const;
export type ExprRank = (typeof EXPR_RANKS)[number];
/** Style-meter floor (0..100) of each rank. */
export const EXPR_RANK_AT = [0, 15, 35, 55, 75, 92];
export const EXPR_PADS: Rect[] = [
  { x: 520, y: 410, w: 70, h: 10 },
  { x: 1180, y: 410, w: 70, h: 10 },
  { x: 1660, y: 410, w: 70, h: 10 },
];
export const EXPR_LEDGES: Rect[] = [
  { x: 800, y: 330, w: 160, h: 16 },
  { x: 1400, y: 300, w: 180, h: 16 },
];
export const EXPR_TARGETS: { x: number; y: number }[] = [
  { x: 700, y: 270 },
  { x: 900, y: 285 },
  { x: 1090, y: 330 },
  { x: 1480, y: 250 },
  { x: 1800, y: 340 },
];
export const EXPR_RINGS: { x: number; y: number }[] = [
  { x: 555, y: 170 },
  { x: 1215, y: 165 },
  { x: 1695, y: 170 },
  { x: 880, y: 230 },
  { x: 1500, y: 200 },
];
export interface ExprTrail {
  x: number;
  y: number;
  age: number;
  color: string;
}
export interface ExpressionState {
  on: boolean;
  /** 0..2 Variety Bonus. */
  bonus: number;
  buffer: ExprMove[];
  lastMove: ExprMove | null;
  /** Consecutive repeats of the last move (0 = fresh). */
  repeat: number;
  meter: number;
  rank: ExprRank;
  unique: number;
  mult: number;
  score: number;
  moves: number;
  idle: number;
  prevAtk: number;
  prevSpring: number;
  dashT: number;
  dashVx: number;
  dashCd: number;
  spinT: number;
  popup: { text: string; color: string; age: number } | null;
  targetCd: number[];
  ringCd: number[];
  trail: ExprTrail[];
  maxRank: number;
}

// ── POI Density: the open stretch ──

export const POI_WORLD_W = 2400;
export const POI_FLOOR_Y = 420;
export const POI_START_X = 300;
export const POI_MAX = 9;
export const POI_GOAL_X = 2330;
export type PoiKind = 'SHRINE' | 'RELIC' | 'VISTA' | 'CHEST' | 'BELL';
export const POI_KINDS: PoiKind[] = ['SHRINE', 'RELIC', 'VISTA', 'CHEST', 'BELL'];
export const POI_KIND_COLOR: Record<PoiKind, string> = {
  SHRINE: '#38D9E8',
  RELIC: '#F472B6',
  VISTA: '#34D399',
  CHEST: '#FBBF24',
  BELL: '#FDE68A',
};
export const POI_NAMES: Record<PoiKind, string> = {
  SHRINE: 'SHRINE',
  RELIC: 'BREAKABLE RELIC',
  VISTA: 'SPRING VISTA',
  CHEST: 'HIDDEN CHEST',
  BELL: 'BELL TOWER',
};
export interface PoiItem {
  x: number;
  kind: PoiKind;
  found: boolean;
  /** Seconds-since-found pulse (1 → 0). */
  pulse: number;
  /** RELIC only: shattered by a strike. */
  broken: boolean;
}
export type PoiPacing = 'IDEAL' | 'SPARSE' | 'CROWDED';
export interface PoiState {
  on: boolean;
  spacing: number;
  pois: PoiItem[];
  discovered: number;
  /** Seconds between consecutive discoveries (first is from the start of the run). */
  gaps: number[];
  runT: number;
  lastFoundT: number;
  /** Smoothed travel speed (px/s) while moving. */
  speed: number;
  nextDx: number;
  nextVisible: boolean;
  nextKind: PoiKind | null;
  pacing: PoiPacing;
  secPerPoi: number;
  finished: boolean;
  prevAtk: number;
  started: boolean;
  /** x of every POI ever discovered this run (survives slider re-layouts). */
  foundXs: number[];
  layoutSpacing: number;
}
/** Exploring pace (px/s) the density band is measured against — players slow down to look around. */
export const POI_DESIGN_SPEED = 190;

// ── Collections / Completionism: the relic gallery ──

export const COL_FLOOR_Y = 420;
export const COL_WORLD_W = 1900;
export const COL_COUNT = 8;
export const COL_LEDGES: Rect[] = [
  { x: 300, y: 350, w: 110, h: 16 },
  { x: 480, y: 290, w: 110, h: 16 },
  { x: 680, y: 230, w: 120, h: 16 },
  { x: 1080, y: 330, w: 110, h: 16 },
  { x: 1230, y: 260, w: 110, h: 16 },
  { x: 1420, y: 190, w: 120, h: 16 },
  { x: 1560, y: 360, w: 80, h: 16 },
  { x: 1700, y: 300, w: 160, h: 16 },
];
export const COL_STEP: Rect = { x: 880, y: 370, w: 100, h: 50 };
/** Relic centres, numbered 01..08 in index order. */
export const COL_RELICS: { x: number; y: number }[] = [
  { x: 355, y: 322 },
  { x: 535, y: 262 },
  { x: 740, y: 202 },
  { x: 930, y: 342 },
  { x: 1135, y: 302 },
  { x: 1285, y: 232 },
  { x: 1480, y: 162 },
  { x: 1780, y: 272 },
];
export interface CollectState {
  on: boolean;
  /** 0..1 Hint Glint. */
  hint: number;
  got: boolean[];
  pop: number[];
  collected: number;
  /** Last slot filled (for the tray flash). */
  lastSlot: number;
  slotFlash: number;
  completeT: number;
  completed: boolean;
  /** Nearest missing relic index (-1 when complete). */
  nearest: number;
  glintT: number;
}

// ── Day / Night Rhythm: the village terrace ──

export const RHY_FLOOR_Y = 420;
export const RHY_WORLD_W = 1800;
export const RHY_CYCLE_S = 18;
export const RHY_START_HOUR = 5;
export type RhyPhase = 'DAWN' | 'DAY' | 'DUSK' | 'NIGHT';
export const RHY_WINDOWS: { phase: RhyPhase; from: number; to: number; color: string }[] = [
  { phase: 'DAWN', from: 5, to: 8, color: '#FB923C' },
  { phase: 'DAY', from: 8, to: 17, color: '#FBBF24' },
  { phase: 'DUSK', from: 17, to: 20, color: '#F472B6' },
  { phase: 'NIGHT', from: 20, to: 29, color: '#6366F1' },
];
export const RHY_ROUTINES: Record<RhyPhase, string> = {
  DAWN: 'BIRDS FORAGING',
  DAY: 'MARKET OPEN',
  DUSK: 'LANTERNS LIT',
  NIGHT: 'FIREFLIES + MOON-CRYSTALS',
};
export const RHY_LEDGES: Rect[] = [
  { x: 360, y: 330, w: 110, h: 16 },
  { x: 620, y: 260, w: 110, h: 16 },
  { x: 900, y: 300, w: 110, h: 16 },
  { x: 1180, y: 240, w: 110, h: 16 },
  { x: 1450, y: 320, w: 110, h: 16 },
];
export const RHY_HOUSES: { x: number; w: number; h: number }[] = [
  { x: 120, w: 170, h: 200 },
  { x: 520, w: 150, h: 170 },
  { x: 1000, w: 180, h: 210 },
  { x: 1560, w: 170, h: 190 },
];
export const RHY_STALLS: { x: number; w: number }[] = [
  { x: 760, w: 130 },
  { x: 1280, w: 130 },
];
export const RHY_BIRDS: number[] = [180, 430, 700, 980, 1240, 1500];
export interface RhythmState {
  on: boolean;
  /** Clock hours 0..24. */
  hour: number;
  /** Free-running clock (hours) that only advances while ON. */
  clock: number;
  speed: number;
  /** Phase weights (sum ~1). */
  w: { DAWN: number; DAY: number; DUSK: number; NIGHT: number };
  phase: RhyPhase;
  /** 0..1 smooth night / lantern / market-open amounts. */
  night: number;
  lantern: number;
  market: number;
  birds: number;
  crystalGot: boolean[];
  crystals: number;
  crystalPop: number[];
  prevNight: boolean;
}

// ───────────────────────── Wave 15 · World 01 finale ─────────────────────────

// ── Intrinsic vs Extrinsic Motivation: the trick park + checklist ──
export const IM_FLOOR_Y = 420;
export const IM_WORLD_W = 1900;
export const IM_PADS: Rect[] = [
  { x: 420, y: 410, w: 70, h: 10 },
  { x: 980, y: 410, w: 70, h: 10 },
  { x: 1480, y: 410, w: 70, h: 10 },
];
export const IM_LEDGES: Rect[] = [
  { x: 640, y: 318, w: 130, h: 16 },
  { x: 1180, y: 300, w: 130, h: 16 },
  { x: 1700, y: 316, w: 130, h: 16 },
];
export const IM_RINGS: Vec2[] = [
  { x: 455, y: 205 },
  { x: 705, y: 276 },
  { x: 1015, y: 200 },
  { x: 1245, y: 258 },
  { x: 1515, y: 200 },
  { x: 1765, y: 274 },
  { x: 830, y: 350 },
  { x: 1340, y: 350 },
];
export const IM_MARKERS: number[] = [260, 700, 1120, 1500, 1800];
export const IM_TASK_JUMPS = 10;
export const IM_TASK_MARKERS = 5;
export interface MotiveState {
  on: boolean;
  /** 0..1 Intrinsic Toy Richness. */
  richness: number;
  padsOn: number;
  ledgesOn: number;
  ringsOn: number;
  ringGot: boolean[];
  ringPop: number[];
  tricks: number;
  chain: number;
  chainT: number;
  airTrick: boolean;
  /** 0..1 gauges that drive the engagement score. */
  intrinsic: number;
  extrinsic: number;
  engagement: number;
  /** Seconds spent in voluntary toy play vs. ticking the checklist. */
  playT: number;
  taskT: number;
  jumps: number;
  markerGot: boolean[];
  markers: number;
  xp: number;
  taskFlash: number;
  prevSpring: number;
}

// ── Onboarding / FTUE: the opening vista ──
export const FT_FLOOR_Y = 420;
export const FT_WORLD_W = 1900;
export const FT_LEDGE: Rect = { x: 560, y: 340, w: 150, h: 16 };
export const FT_PIT = { x: 230, w: 120 };
export const FT_CRYSTALS: Vec2[] = [
  { x: 980, y: 398 },
  { x: 1090, y: 398 },
  { x: 1200, y: 398 },
];
export const FT_GOAL_X = 1760;
export const FT_POPUPS = ['TERMS OF SERVICE', 'CONTROL WALL', 'HUD TOUR'];
export interface FtueState {
  on: boolean;
  /** 0..1 FTUE Polish. */
  polish: number;
  /** Index of the open popup (OFF), 3 = all dismissed. */
  popup: number;
  /** Seconds of logo splash still blocking input (ON with low polish). */
  introLeft: number;
  startX: number;
  moved: boolean;
  jumped: boolean;
  struck: boolean;
  goal: boolean;
  /** world.time of the first moment of fun (−1 until it happens). */
  funAt: number;
  friction: number;
  deaths: number;
  crystalGot: boolean[];
  crystalPop: number[];
  /** 0..1 fade amounts of the three diegetic prompts. */
  pMove: number;
  pJump: number;
  pStrike: number;
  flash: number;
}

// ── Social Presence: the shared-world shrine ──
export const SP_FLOOR_Y = 420;
export const SP_WORLD_W = 1700;
export const SP_LEDGES: Rect[] = [
  { x: 130, y: 352, w: 120, h: 16 },
  { x: 330, y: 304, w: 120, h: 16 },
  { x: 540, y: 256, w: 120, h: 16 },
  { x: 760, y: 208, w: 130, h: 16 },
  { x: 990, y: 252, w: 120, h: 16 },
  { x: 1200, y: 204, w: 120, h: 16 },
  { x: 1410, y: 262, w: 120, h: 16 },
];
export const SP_GHOST_MAX = 6;
export const SP_CAIRN_MAX = 6;
/** Cairns sit on ledges 1..6. */
export const SP_CAIRNS: Vec2[] = SP_LEDGES.slice(1).map((l) => ({ x: l.x + l.w / 2, y: l.y }));
export interface SocialGhost {
  x: number;
  y: number;
  vis: boolean;
  /** Ripple clock 0..1 (1 = just pinged). */
  ping: number;
  cool: number;
}
export interface SocialRipple {
  x: number;
  y: number;
  t: number;
}
export interface SocialState {
  on: boolean;
  /** 0..1 Ghost Presence. */
  presence: number;
  ghostsOn: number;
  cairnsOn: number;
  ghosts: SocialGhost[];
  ripples: SocialRipple[];
  cairnGot: boolean[];
  cairnPop: number[];
  resonances: number;
  found: number;
  chimeCool: number;
  nearest: number;
  nearestD: number;
}

// ── Photo Mode: the action vista ──
export const PH_FLOOR_Y = 420;
export const PH_WORLD_W = 1700;
export const PH_PADS: Rect[] = [
  { x: 380, y: 410, w: 70, h: 10 },
  { x: 1000, y: 410, w: 70, h: 10 },
];
export const PH_LEDGES: Rect[] = [
  { x: 600, y: 292, w: 260, h: 16 },
  { x: 1210, y: 286, w: 280, h: 16 },
];
export interface PhotoState {
  on: boolean;
  frozen: boolean;
  /** Camera zoom 1..2.5. */
  zoom: number;
  /** 0..1 Frame Tilt / Letterbox. */
  frame: number;
  panX: number;
  panY: number;
  shots: number;
  flash: number;
  prevP: boolean;
  prevDown: boolean;
  /** Seconds since the last mode change (fade-in of the photo chrome). */
  modeT: number;
}
/** Camera-relative (world px) button rects for the on-canvas Photo Mode chrome. */
export function photoButtons(viewW: number): { enter: Rect; capture: Rect; exit: Rect } {
  return {
    enter: { x: viewW - 176, y: 490, w: 162, h: 30 },
    capture: { x: viewW / 2 - 100, y: 484, w: 200, h: 34 },
    exit: { x: viewW - 128, y: 490, w: 114, h: 30 },
  };
}

// ── Replayability: the roguelite micro-run chamber ──
export const RP_FLOOR_Y = 420;
export const RP_WORLD_W = 1600;
export const RP_PORTAL_X = 1510;
export const RP_LEDGE_N = 5;
export const RP_PAD_N = 2;
export const RP_SPIKE_N = 3;
export const RP_SHARD_N = 6;
export const RP_SEED0 = 0x4a9f;
export type RpMutator = 'NONE' | 'LOW GRAVITY' | 'TURBO SPEED' | 'HIGH BOUNCE' | 'DOUBLE SHARDS';
export const RP_MUTATORS: Exclude<RpMutator, 'NONE'>[] = ['LOW GRAVITY', 'TURBO SPEED', 'HIGH BOUNCE', 'DOUBLE SHARDS'];
export const RP_MUT_COLOR: Record<RpMutator, string> = {
  NONE: '#9CA3AF',
  'LOW GRAVITY': '#38D9E8',
  'TURBO SPEED': '#FF3366',
  'HIGH BOUNCE': '#34D399',
  'DOUBLE SHARDS': '#F59E0B',
};
export interface RpLayout {
  ledges: Vec2[];
  pads: number[];
  spikes: number[];
}
export const RP_BASE: RpLayout = {
  ledges: [
    { x: 230, y: 338 },
    { x: 470, y: 300 },
    { x: 720, y: 262 },
    { x: 980, y: 300 },
    { x: 1230, y: 338 },
  ],
  pads: [340, 1100],
  spikes: [560, 880, 1330],
};
export const RP_LEDGE_W = 120;
export interface ReplayState {
  on: boolean;
  /** 0..1 Seed Variety. */
  variety: number;
  run: number;
  seed: number;
  mutator: RpMutator;
  layout: RpLayout;
  /** Cache key of the layout currently applied to the platforms. */
  layoutKey: string;
  diff: number;
  shardGot: boolean[];
  shardPop: number[];
  shards: number;
  score: number;
  deaths: number;
  runT: number;
  flash: number;
  prevSpring: number;
  prevDown: boolean;
}
export const RP_BTN_NEW: Rect = { x: 14, y: 488, w: 132, h: 30 };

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
  /** Mouse position in world space (inactive when the cursor is outside the canvas). */
  pointer: PointerState;
  /** Aim Assist target-range state, else null. */
  aim: AimState | null;
  /** Core Loop altar / shard / tier state, else null. */
  core: CoreLoopState | null;
  /** Discoverability secret-room state, else null. */
  secret: SecretState | null;
  /** Verlet ragdoll test dummy (Ragdoll scene), else null. */
  ragdoll: RagdollState | null;
  /** Virtual analog stick (Dead Zones scene), else null. */
  stick: StickState | null;
  /** Loot-crate arena state (Variable Reward scene), else null. */
  loot: LootState | null;
  /** Flow Director state (Flow scene), else null. */
  flow: FlowState | null;
  /** Visible world width (px) this frame — lets concepts pin HUD panels to the right edge. */
  viewW: number;
  /** Sentinel boss-arena state (Telegraphing scene), else null. */
  sentinel: SentinelState | null;
  /** Smash-arena state (Weight & Heft scene), else null. */
  heft: HeftState | null;
  /** Dual-route vault score state (Risk vs Reward scene), else null. */
  vault: VaultState | null;
  /** Race-track state (Rubber-Banding scene), else null. */
  race: RaceState | null;
  /** Boost-pad chasm runway state (Momentum Preservation scene), else null. */
  momentum: MomentumState | null;
  /** Combo-dojo state (Feedback Layering scene), else null. */
  dojo: DojoState | null;
  /** Fire / wind / barrel chamber state (Emergence scene), else null. */
  emerge: EmergeState | null;
  /** Loadout-shrine state (Meaningful Choice scene), else null. */
  choice: ChoiceState | null;
  /** Stride-and-lunge runway state (Root Motion scene), else null. */
  rootMotion: RootMotionState | null;
  /** Dual-motor haptics arena state (Haptics & Rumble scene), else null. */
  haptics: HapticsState | null;
  /** Speedrun course state (Mastery Curve scene), else null. */
  mastery: MasteryState | null;
  /** 10-second roguelite chamber state (Meta Loop scene), else null. */
  meta: MetaState | null;
  /** Agility-arena rig state (Motion Matching scene), else null. */
  motion: MotionMatchState | null;
  /** Charge-bow range state (Adaptive Triggers scene), else null. */
  trigger: TriggerState | null;
  /** Aim-turret gallery state (Turn Rate / Sensitivity Curves scene), else null. */
  turn: TurnState | null;
  /** Four-stage gauntlet state (Difficulty Pacing scene), else null. */
  pacing: PacingState | null;
  /** Elemental chemistry room state (Systemic Design scene), else null. */
  systemic: SystemicState | null;
  /** Physics playpen state (Sandbox Toybox scene), else null. */
  toybox: ToyboxState | null;
  /** Ruined sanctuary state (Environmental Storytelling scene), else null. */
  story: StoryState | null;
  /** Terraced courtyard state (Ambient Life scene), else null. */
  ambient: AmbientState | null;
  /** Golden Path cavern state, else null. */
  golden: GoldenState | null;
  /** Breadcrumbing chasm state, else null. */
  crumbs: CrumbState | null;
  /** Landmark vista state, else null. */
  landmark: LandmarkState | null;
  /** Teach-by-Doing tutorial room state, else null. */
  teach: TeachState | null;
  /** Diegetic UI energy arena state, else null. */
  diegetic: DiegeticState | null;
  /** Player Agency fortress vault state, else null. */
  agency: AgencyState | null;
  /** Player Expression style arena state, else null. */
  expression: ExpressionState | null;
  /** POI Density open-stretch state, else null. */
  poi: PoiState | null;
  /** Collections relic gallery state, else null. */
  collect: CollectState | null;
  /** Day/Night Rhythm village terrace state, else null. */
  rhythm: RhythmState | null;
  /** Intrinsic vs Extrinsic Motivation trick-park state, else null. */
  motive: MotiveState | null;
  /** FTUE opening-vista state, else null. */
  ftue: FtueState | null;
  /** Social Presence shrine state, else null. */
  social: SocialState | null;
  /** Photo Mode vista state, else null. */
  photo: PhotoState | null;
  /** Replayability run-chamber state, else null. */
  replay: ReplayState | null;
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
