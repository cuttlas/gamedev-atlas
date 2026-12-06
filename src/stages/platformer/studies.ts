import { soundEngine } from '../../engine/audio';
import {
  AGENCY_FIT_GAP,
  AGENCY_LOWER_MAX_GAP,
  AGENCY_LOW_Y0,
  AGENCY_UPPER_MAX_GAP,
  AGENCY_VAULT,
  AGENCY_WALL_TOP,
  AGENCY_WALL_W,
  AGENCY_WALL_X,
  COL_COUNT,
  COL_RELICS,
  IM_PADS,
  IM_LEDGES,
  IM_RINGS,
  IM_MARKERS,
  IM_TASK_JUMPS,
  IM_TASK_MARKERS,
  FT_LEDGE,
  FT_PIT,
  FT_CRYSTALS,
  FT_GOAL_X,
  FT_FLOOR_Y,
  SP_LEDGES,
  SP_CAIRNS,
  SP_GHOST_MAX,
  SP_CAIRN_MAX,
  RP_BASE,
  RP_FLOOR_Y,
  RP_LEDGE_N,
  RP_PAD_N,
  RP_PORTAL_X,
  RP_SEED0,
  RP_SHARD_N,
  RP_MUTATORS,
  type MotiveState,
  type FtueState,
  type SocialState,
  type PhotoState,
  type ReplayState,
  type RpLayout,
  type RpMutator,
  EXPR_BUFFER,
  EXPR_MOVE_COLOR,
  EXPR_RANKS,
  EXPR_RANK_AT,
  EXPR_RINGS,
  EXPR_TARGETS,
  POI_DESIGN_SPEED,
  POI_GOAL_X,
  POI_KINDS,
  POI_MAX,
  POI_START_X,
  POI_WORLD_W,
  RHY_LEDGES,
  RHY_WINDOWS,
  type AgencyRoute,
  type AgencyState,
  type CollectState,
  type ExprMove,
  type ExprRank,
  type ExpressionState,
  type PoiItem,
  type PoiPacing,
  type PoiState,
  type RhyPhase,
  type RhythmState,
} from './api';
import {
  CRUMB_JUMPS,
  CRUMB_PLATS,
  CRUMB_POINTS,
  DIEG_CORNER,
  DIEG_MAX_PIPS,
  GOLD_ALCOVE_A,
  GOLD_EXIT,
  GOLD_PATH,
  LM_CITADEL_X,
  LM_DOOR_H,
  LM_HORIZON_Y,
  LM_PX_PER_M,
  LM_SPIRE_REAL_H,
  LM_WALLS,
  TEACH_HAZ_GAP,
  TEACH_PIT,
  TEACH_CRYSTAL3,
  crumbArcY,
  lmFloorAt,
  type CrumbState,
  type DiegeticState,
  type GoldBranch,
  type GoldenState,
  type LandmarkState,
  type TeachState,
  AMB_LANTERN_L,
  AMB_MAX_BIRDS,
  AMB_MAX_FAR,
  AMB_MAX_FLIES,
  AMB_STARTLE_R,
  AMB_WORLD_W,
  STORY_BEATS,
  SYS_CRATE_MAX_X,
  SYS_CRATE_SIZE,
  SYS_CRATE_START_X,
  SYS_FLOOR_Y,
  SYS_FRICTION,
  SYS_GATE_HOME,
  SYS_GOAL,
  SYS_NODES,
  SYS_PUDDLE,
  SYS_COIL,
  SYS_RECEIVER,
  TOY_BUMPER,
  TOY_CHIME,
  TOY_CRATE,
  TOY_FLOOR_Y,
  TOY_TRAMP,
  TOY_WORLD_W,
  type AmbientBird,
  type AmbientFly,
  type AmbientLantern,
  type AmbientState,
  type PlayerState,
  type StoryState,
  type SystemicEdge,
  type SystemicState,
  type SysNode,
  type ToyBody,
  type ToyboxState,
  MM_INERT_TAU,
  MM_LAG,
  MM_TAUS,
  PACE_FLOOR_Y,
  PACE_FINISH_X,
  PACE_STAGES,
  PLATFORMER_PHYSICS,
  TRIG_BREAK,
  TRIG_FINGER_MAX,
  TRIG_FINGER_RATE,
  TRIG_FINGER_START,
  TRIG_FLOOR_Y,
  TURN_PIVOT,
  TURN_MOUSE_SPAN,
  TURN_ZONE,
  buildMmDatabase,
  mmTraj,
  paceIntensity,
  paceStageIndex,
  trigForce,
  turnRate,
  type MmClip,
  type MotionMatchState,
  type PaceHazard,
  type PacingState,
  type TriggerState,
  type TurnState,
  type TurnTarget,
} from './api';
import {
  EMG_BRAZIER,
  EMG_FAN,
  EMG_FLOOR_Y,
  EMG_WIND0,
  EMG_WIND_FALLOFF,
  HAP_HIGH_HZ,
  HAP_LOW_HZ,
  HAP_ZONES,
  HEFT_ANVIL,
  HEFT_FLOOR_Y,
  LOOT_BASE_ODDS,
  MC_FINISH_X,
  MC_START_X,
  MC_BOOST_TAU,
  META_FLOOR_Y,
  META_RUN_SECONDS,
  META_VAULT,
  RACE_START_X,
  RM_A0,
  RM_A_MAX,
  RM_A_STOP,
  RM_LUNGE_AMP,
  RM_LUNGE_RATE,
  RM_RATE0,
  mcMedals,
  type AnvilState,
  type HapSurface,
  type HapticPulse,
  type HapticsState,
  type MasteryMedal,
  type MasteryState,
  type MetaShard,
  type MetaState,
  type RootMotionState,
  type ChoiceState,
  type DojoState,
  type EmergeEmber,
  type EmergeProp,
  type EmergeState,
  type HeftState,
  type MomentumState,
  type RaceState,
  type SentinelState,
  type VaultState,
  LOOT_NOMINAL_VARIANCE,
  RAG_BONES,
  RAG_BRACE,
  RAG_POSE,
  RAG_RADIUS,
  RAG_REST_LEN,
  flowStaticChallenge,
  type FlowState,
  type LootState,
  type Platform,
  type RagdollMode,
  type RagdollState,
  type StickState,
  type Vec2,
} from './api';

/**
 * Pure simulation helpers for the Wave 7 World 01 study scenes (Ragdoll, Dead Zones, Variable Reward, Flow).
 * `sim.ts` owns the orchestration (input, audio, events); everything here is deterministic math.
 */

// ───────────────────────── Ragdoll: 2D Verlet point-masses + distance constraints ─────────────────────────

const RAG_SUBSTEPS = 3;
const RAG_ITERS = 7;
const RAG_GRAVITY = 1780;
/** Per-substep velocity retention (air drag). */
const RAG_DAMP = 0.9992;
/** Per-substep tangential velocity loss while touching ground (sliding friction). */
const RAG_FRICTION = 0.045;
/** Per-substep bounce loss on the normal. */
const RAG_RESTITUTION = 0.08;
/** Muscle spring (1/s²) and damper (1/s) at 100% stiffness. */
const MUSCLE_K = 330;
const MUSCLE_C = 22;
/** Max pull distance (px) a muscle spring can act over — keeps "stand back up" a push, not a teleport. */
const MUSCLE_REACH = 18;
/** Seconds muscles stay stunned after a hit, ramping back in linearly. */
export const RAG_STUN = 0.9;

const ALL_PAIRS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let i = 0; i < RAG_POSE.length; i++) for (let j = i + 1; j < RAG_POSE.length; j++) out.push([i, j]);
  return out;
})();
const REST_BONES = RAG_BONES.map(([a, b]) => RAG_REST_LEN(a, b));
const REST_BRACE = RAG_REST_LEN(RAG_BRACE[0], RAG_BRACE[1]);
const REST_PAIRS = ALL_PAIRS.map(([a, b]) => RAG_REST_LEN(a, b));

export function standRagdoll(rd: RagdollState, footX: number, groundY: number) {
  rd.pts = RAG_POSE.map((o, i) => ({
    x: footX + o.x,
    y: groundY + o.y,
    px: footX + o.x,
    py: groundY + o.y,
    r: RAG_RADIUS[i],
  }));
  rd.targets = RAG_POSE.map((o) => ({ x: footX + o.x, y: groundY + o.y }));
  rd.stun = 0;
  rd.restTimer = 0;
  rd.disturbed = false;
}

export function createRagdoll(home: Vec2): RagdollState {
  const rd: RagdollState = {
    pts: [],
    targets: [],
    articulated: false,
    muscle: 0,
    stun: 0,
    hitFlash: 0,
    hits: 0,
    contacts: 0,
    constraints: ALL_PAIRS.length,
    energy: 0,
    restTimer: 0,
    mode: 'RIGID',
    home,
    disturbed: false,
  };
  standRagdoll(rd, home.x, home.y);
  return rd;
}

/** Highest solid surface at x whose top is at or below `fromY`, or null. */
export function groundBelow(platforms: Platform[], x: number, fromY: number): number | null {
  let best = Infinity;
  for (const pl of platforms) {
    if (pl.kind !== 'solid' || pl.x < -1000) continue;
    if (x < pl.x || x > pl.x + pl.w) continue;
    if (pl.y >= fromY && pl.y < best) best = pl.y;
  }
  return Number.isFinite(best) ? best : null;
}

function solveDistance(a: RagdollState['pts'][number], b: RagdollState['pts'][number], rest: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  const diff = (d - rest) / d / 2;
  a.x += dx * diff;
  a.y += dy * diff;
  b.x -= dx * diff;
  b.y -= dy * diff;
}

/** Circle-vs-AABB push-out with friction. Returns true when the point touched a surface. */
function collidePoint(pt: RagdollState['pts'][number], platforms: Platform[]): boolean {
  let touched = false;
  for (const pl of platforms) {
    if (pl.kind !== 'solid' || pl.x < -1000) continue;
    if (pt.x + pt.r < pl.x || pt.x - pt.r > pl.x + pl.w || pt.y + pt.r < pl.y || pt.y - pt.r > pl.y + pl.h) continue;
    const cx = Math.max(pl.x, Math.min(pt.x, pl.x + pl.w));
    const cy = Math.max(pl.y, Math.min(pt.y, pl.y + pl.h));
    let nx = pt.x - cx;
    let ny = pt.y - cy;
    let pen: number;
    if (nx === 0 && ny === 0) {
      // Centre inside the box — exit along the shallowest axis
      const l = pt.x - pl.x;
      const r = pl.x + pl.w - pt.x;
      const t = pt.y - pl.y;
      const b = pl.y + pl.h - pt.y;
      const m = Math.min(l, r, t, b);
      nx = m === l ? -1 : m === r ? 1 : 0;
      ny = m === t ? -1 : m === b ? 1 : 0;
      if (nx !== 0 && ny !== 0) ny = 0;
      pen = m + pt.r;
    } else {
      const d = Math.hypot(nx, ny);
      if (d >= pt.r) continue;
      pen = pt.r - d;
      nx /= d;
      ny /= d;
    }
    pt.x += nx * pen;
    pt.y += ny * pen;
    let vx = pt.x - pt.px;
    let vy = pt.y - pt.py;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      vx -= (1 + RAG_RESTITUTION) * vn * nx;
      vy -= (1 + RAG_RESTITUTION) * vn * ny;
    }
    // Sliding friction on the tangent
    const tx = -ny;
    const ty = nx;
    const vt = vx * tx + vy * ty;
    vx -= vt * tx * RAG_FRICTION;
    vy -= vt * ty * RAG_FRICTION;
    pt.px = pt.x - vx;
    pt.py = pt.y - vy;
    touched = true;
  }
  return touched;
}

export function ragdollTorsoUpright(rd: RagdollState): boolean {
  const head = rd.pts[0];
  const pelvis = rd.pts[2];
  return Math.abs(head.x - pelvis.x) < 18 && head.y < pelvis.y - 22;
}

/**
 * Advances the dummy by one fixed tick (3 Verlet substeps × 7 constraint iterations).
 * `stiffness` ∈ [0,1] is the Active-Ragdoll muscle strength; `articulated` false = rigid plank (all-pairs constraints, no muscles).
 */
export function stepRagdoll(rd: RagdollState, platforms: Platform[], articulated: boolean, stiffness: number, dt: number) {
  rd.articulated = articulated;
  rd.hitFlash = Math.max(0, rd.hitFlash - dt);
  rd.stun = Math.max(0, rd.stun - dt);

  // Muscle targets: the standing pose planted on the surface under the pelvis
  const pelvis = rd.pts[2];
  const ground = groundBelow(platforms, pelvis.x, pelvis.y - 36);
  const strength = articulated && ground !== null ? stiffness * (1 - Math.min(1, rd.stun / RAG_STUN)) : 0;
  rd.muscle = strength;
  for (let i = 0; i < rd.pts.length; i++) {
    const g = ground ?? pelvis.y + 30;
    rd.targets[i] = { x: pelvis.x + RAG_POSE[i].x, y: g + RAG_POSE[i].y };
  }

  const h = dt / RAG_SUBSTEPS;
  let contacts = 0;
  for (let s = 0; s < RAG_SUBSTEPS; s++) {
    for (let i = 0; i < rd.pts.length; i++) {
      const p = rd.pts[i];
      const vx = (p.x - p.px) * RAG_DAMP;
      const vy = (p.y - p.py) * RAG_DAMP;
      let ax = 0;
      let ay = RAG_GRAVITY;
      if (strength > 0.001) {
        const t = rd.targets[i];
        let ex = t.x - p.x;
        let ey = t.y - p.y;
        const el = Math.hypot(ex, ey);
        if (el > MUSCLE_REACH) {
          ex *= MUSCLE_REACH / el;
          ey *= MUSCLE_REACH / el;
        }
        ax += (MUSCLE_K * ex - MUSCLE_C * (vx / h)) * strength;
        ay += (MUSCLE_K * ey - MUSCLE_C * (vy / h)) * strength;
      }
      p.px = p.x;
      p.py = p.y;
      p.x += vx + ax * h * h;
      p.y += vy + ay * h * h;
    }
    for (let it = 0; it < RAG_ITERS; it++) {
      if (articulated) {
        for (let k = 0; k < RAG_BONES.length; k++) solveDistance(rd.pts[RAG_BONES[k][0]], rd.pts[RAG_BONES[k][1]], REST_BONES[k]);
        solveDistance(rd.pts[RAG_BRACE[0]], rd.pts[RAG_BRACE[1]], REST_BRACE);
      } else {
        for (let k = 0; k < ALL_PAIRS.length; k++) solveDistance(rd.pts[ALL_PAIRS[k][0]], rd.pts[ALL_PAIRS[k][1]], REST_PAIRS[k]);
      }
      if (it % 2 === 0 || it === RAG_ITERS - 1) {
        contacts = 0;
        for (const p of rd.pts) if (collidePoint(p, platforms)) contacts += 1;
      }
    }
  }
  rd.contacts = contacts;
  rd.constraints = articulated ? RAG_BONES.length + 1 + contacts : ALL_PAIRS.length;

  let e = 0;
  for (const p of rd.pts) {
    const vx = (p.x - p.px) / h;
    const vy = (p.y - p.py) / h;
    e += 0.5 * (vx * vx + vy * vy);
  }
  rd.energy = e;
  rd.restTimer = e < 2500 ? rd.restTimer + dt : 0;
  const mode: RagdollMode = !articulated ? 'RIGID' : strength < 0.04 ? 'LIMP' : 'ACTIVE';
  rd.mode = mode;
}

/** Applies a velocity impulse (px/s) to a particle in Verlet form. */
export function ragdollKick(rd: RagdollState, i: number, ivx: number, ivy: number, dt: number) {
  const h = dt / RAG_SUBSTEPS;
  rd.pts[i].px -= ivx * h;
  rd.pts[i].py -= ivy * h;
}

// ───────────────────────── Analog stick: drift, dead zone, response curve ─────────────────────────

export function createStick(): StickState {
  return {
    tiltX: 0,
    tiltY: 0,
    driftX: 0,
    driftY: 0,
    rawX: 0,
    rawY: 0,
    outX: 0,
    outY: 0,
    dragging: false,
    prevDown: false,
    trail: [],
  };
}

/** Peak hardware drift (fraction of full deflection). */
export const STICK_DRIFT = 0.12;

/**
 * Deterministic low-frequency "worn pot" drift at world time `t`, bounded by ±12% on each axis
 * (two slow sines + a faint thumb-jitter), so A/B twins stay in lockstep.
 */
export function stickDrift(t: number): Vec2 {
  const x = 0.62 * Math.sin(t * 0.71 + 1.3) + 0.3 * Math.sin(t * 1.93 + 0.4) + 0.08 * Math.sin(t * 17.3);
  const y = 0.55 * Math.sin(t * 0.59 + 4.1) + 0.37 * Math.sin(t * 2.31 + 2.2) + 0.08 * Math.sin(t * 13.1 + 1);
  return { x: x * STICK_DRIFT, y: y * STICK_DRIFT };
}

/**
 * Radial dead zone with rescale + power response curve.
 * `mag' = clamp((mag − dz) / (1 − dz)) ^ exponent` — zero jump at the dead-zone edge, full output at the rim.
 */
export function stickResponse(mag: number, deadzone: number, exponent: number): number {
  if (mag <= deadzone) return 0;
  const scaled = Math.min(1, (mag - deadzone) / Math.max(1e-6, 1 - deadzone));
  return Math.pow(scaled, exponent);
}

export function filterStick(rx: number, ry: number, deadzone: number, exponent: number): Vec2 {
  const mag = Math.hypot(rx, ry);
  if (mag <= deadzone || mag < 1e-6) return { x: 0, y: 0 };
  const out = stickResponse(mag, deadzone, exponent);
  return { x: (rx / mag) * out, y: (ry / mag) * out };
}

// ───────────────────────── Variable-ratio loot table ─────────────────────────

/**
 * Probabilities of [Common, Rare, Epic, Jackpot]. The slider scales the non-common tiers relative to the
 * published odds (nominal 85% = 58 / 26 / 12 / 4); Common absorbs the remainder, so 0% = every crate is Common.
 */
export function lootOdds(variancePct: number): [number, number, number, number] {
  const k = Math.max(0, variancePct) / LOOT_NOMINAL_VARIANCE;
  const rare = Math.min(0.5, LOOT_BASE_ODDS[1] * k);
  const epic = Math.min(0.3, LOOT_BASE_ODDS[2] * k);
  const jackpot = Math.min(0.15, LOOT_BASE_ODDS[3] * k);
  return [Math.max(0, 1 - rare - epic - jackpot), rare, epic, jackpot];
}

export function rollLoot(u: number, variancePct: number): number {
  const odds = lootOdds(variancePct);
  let acc = 0;
  for (let i = 0; i < odds.length; i++) {
    acc += odds[i];
    if (u < acc) return i;
  }
  return 0;
}

export function createLoot(): LootState {
  return { counts: [0, 0, 0, 0], opened: 0, jackpots: 0, shards: 0, last: -1, lastValue: 0, reveals: [], flash: 0 };
}

// ───────────────────────── Flow Director ─────────────────────────

export function createFlow(tempoPct = 100): FlowState {
  return {
    skill: 0.45,
    challenge: flowStaticChallenge(tempoPct),
    streak: 0,
    bestStreak: 0,
    pickups: 0,
    dodges: 0,
    hits: 0,
    orbs: [],
    spawnTimer: 1.4,
    spawnIndex: 0,
    invuln: 0,
    hitFlash: 0,
    lastCoins: 0,
    zone: 'FLOW',
    trail: [],
    trailTimer: 0,
  };
}

/** Rhythm of the gauntlet: L = ground orb (jump it), H = head-height orb (don't jump into it), D = ground + high pair. */
export const FLOW_PATTERN = ['L', 'L', 'H', 'L', 'D', 'L', 'H', 'L'] as const;

/**
 * Elo-style skill model: probability the player clears an event at `challenge` given skill estimate `skill`.
 * The +0.25 offset means a player whose skill equals the challenge succeeds ~92% of the time.
 */
export function flowExpected(skill: number, challenge: number): number {
  return 1 / (1 + Math.exp(-10 * (skill - challenge + 0.25)));
}
/** Skill-estimate learning rate per scored event (coin / clean dodge = success, orb hit = failure). */
export const FLOW_ELO_K = 0.12;


// ───────────────────────── Wave 8 ─────────────────────────

/**
 * Tiny WebAudio helpers that reuse the shared SoundEngine context (so the page never opens a second one).
 * Every helper no-ops when the engine is muted or the browser has no audio.
 */
function audioCtx(): AudioContext | null {
  return (soundEngine as unknown as { ensureContext(): AudioContext | null }).ensureContext();
}

/** Telegraph charge: a tone whose pitch rises exponentially across the whole window, then a crisp tick as the flash frame lands. */
export function playChargeTone(windowSec: number) {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(1100, now + windowSec);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.07, now + windowSec * 0.85);
  gain.gain.linearRampToValueAtTime(0.0001, now + windowSec + 0.02);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, now);
  lp.frequency.exponentialRampToValueAtTime(3600, now + windowSec);
  osc.connect(lp);
  lp.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + windowSec + 0.04);
  // Crisp lock tick right before firing
  const tick = ctx.createOscillator();
  const tg = ctx.createGain();
  tick.type = 'square';
  tick.frequency.setValueAtTime(2400, now + Math.max(0, windowSec - 0.06));
  tg.gain.setValueAtTime(0.0001, now);
  tg.gain.setValueAtTime(0.09, now + Math.max(0, windowSec - 0.06));
  tg.gain.exponentialRampToValueAtTime(0.0001, now + windowSec - 0.02);
  tick.connect(tg);
  tg.connect(ctx.destination);
  tick.start(now);
  tick.stop(now + windowSec);
}

/** Low-frequency body thump: a sine dropping from `hz` toward ~28 Hz plus a short noise-free sub tail. */
export function playThump(hz: number, volume: number, lengthSec = 0.32) {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hz, now);
  osc.frequency.exponentialRampToValueAtTime(28, now + lengthSec * 0.8);
  gain.gain.setValueAtTime(Math.min(0.9, volume), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + lengthSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + lengthSec + 0.02);
}

/** Fanfare arpeggio (semitone-free major pentatonic) — risky pickups. */
export function playFanfare(steps: number) {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
  for (let i = 0; i < Math.min(notes.length, steps); i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(notes[i], now + i * 0.07);
    gain.gain.setValueAtTime(0.0001, now + i * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.07 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.07);
    osc.stop(now + i * 0.07 + 0.22);
  }
}

export function createSentinel(): SentinelState {
  return {
    phase: 'IDLE',
    kind: 'LASER_LOW',
    t: 0,
    dur: 1.7,
    window: 0,
    tele: 0,
    index: 0,
    dodged: 0,
    hits: 0,
    hitThis: false,
    invuln: 0,
    hitFlash: 0,
    fire: 0,
    waves: [],
  };
}

export function createAnvil(): AnvilState {
  const y = HEFT_FLOOR_Y - HEFT_ANVIL.h;
  return { x: HEFT_ANVIL.x, y, w: HEFT_ANVIL.w, h: HEFT_ANVIL.h, vx: 0, vy: 0, rot: 0, spin: 0, hitFlash: 0, wobble: 0, homeX: HEFT_ANVIL.x, homeY: y, rest: 0, hits: 0 };
}

export function createHeft(): HeftState {
  return {
    anvil: createAnvil(),
    craters: [],
    mass: 1,
    lastImpulse: 0,
    lastStrike: 0,
    px: 0,
    py: 0,
    inertia: 0,
    crouch: 0,
    thud: 0,
    landings: 0,
    strikes: 0,
    prevVy: 0,
  };
}

/** Free-flight + bounce of the anvil target (gravity 1780 px/s², floor and side walls). Returns the impact speed of a floor bounce (0 if none). */
export function stepAnvil(a: AnvilState, dt: number, floorY: number, worldW: number): number {
  a.hitFlash = Math.max(0, a.hitFlash - dt);
  a.wobble *= Math.exp(-7 * dt);
  const grounded = a.y + a.h >= floorY - 0.5 && Math.abs(a.vy) < 1;
  let impact = 0;
  if (!grounded) {
    a.vy += 1780 * dt;
    a.y += a.vy * dt;
    a.x += a.vx * dt;
    if (a.y + a.h >= floorY) {
      a.y = floorY - a.h;
      if (a.vy > 220) {
        impact = a.vy;
        a.vy = -a.vy * 0.26;
        a.vx *= 0.72;
      } else {
        a.vy = 0;
      }
    }
  } else {
    a.x += a.vx * dt;
    a.vx *= Math.exp(-4.2 * dt);
    if (Math.abs(a.vx) < 6) a.vx = 0;
  }
  if (a.x < 26) {
    a.x = 26;
    a.vx = Math.abs(a.vx) * 0.45;
  } else if (a.x + a.w > worldW - 26) {
    a.x = worldW - 26 - a.w;
    a.vx = -Math.abs(a.vx) * 0.45;
  }
  a.spin += (a.vx * 0.012 - a.spin) * (1 - Math.exp(-6 * dt));
  a.rot += a.spin * dt * 6;
  if (grounded || a.y + a.h >= floorY - 0.5) a.rot *= Math.exp(-3 * dt);
  return impact;
}

export function createVault(): VaultState {
  return { score: 0, safePts: 0, riskPts: 0, safe: 0, risky: 0, falls: 0, popups: [], flash: 0, prevSpikes: 0 };
}

export function createRace(): RaceState {
  return {
    rival: { x: RACE_START_X, mult: 1, hop: 0, phase: 0, stride: 0 },
    gap: 0,
    laps: 0,
    wins: 0,
    losses: 0,
    trips: 0,
    trip: 0,
    grace: 0,
    lastResult: '',
    lastMargin: 0,
    resultTimer: 0,
    fade: 0,
    loop: 0,
    started: false,
    shortBy: 0,
    maxGap: 0,
  };
}

/** Rival hop height (px above the track) for a rival at x — a half-cosine arch centred on every hurdle. */
export function rivalHop(x: number, hurdleXs: number[]): number {
  let h = 0;
  for (const hx of hurdleXs) {
    const d = x - (hx + 8);
    if (Math.abs(d) < 58) h = Math.max(h, 64 * Math.cos((d / 58) * (Math.PI / 2)));
  }
  return h;
}


// ───────────────────────── Wave 9 ─────────────────────────

/** Metallic gong crack: a noise burst through a high-pass plus three inharmonic partials (1 : 2.76 : 5.40, the ratios of a struck plate). */
export function playMetalCrack(volume: number) {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const v = Math.min(0.9, volume);
  const len = Math.floor(ctx.sampleRate * 0.18);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2400;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.45 * v, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  noise.connect(hp);
  hp.connect(ng);
  ng.connect(ctx.destination);
  noise.start(now);
  for (const [ratio, amp, decay] of [
    [1, 0.22, 0.42],
    [2.76, 0.14, 0.3],
    [5.4, 0.08, 0.2],
  ] as const) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(330 * ratio, now);
    g.gain.setValueAtTime(amp * v, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + decay);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + decay + 0.02);
  }
}

/** Low rumbling explosion: a filtered noise burst with a falling lowpass, plus a sub thump. */
export function playBlast(volume: number) {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * 0.7);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2200, now);
  lp.frequency.exponentialRampToValueAtTime(140, now + 0.6);
  const g = ctx.createGain();
  g.gain.setValueAtTime(Math.min(0.9, volume), now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
  noise.connect(lp);
  lp.connect(g);
  g.connect(ctx.destination);
  noise.start(now);
  playThump(70, volume * 0.8, 0.5);
}

/** Short fire-crackle tick for an ignition. */
export function playIgnite() {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(900, now + 0.12);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

export function createMomentum(): MomentumState {
  return {
    peak: 0,
    peakX: 0,
    peakY: 0,
    ghosts: [],
    ghostTimer: 0,
    sinceLand: 0,
    onPad: false,
    clampLost: 0,
    clampFlash: 0,
    gaps: 0,
    falls: 0,
    inGap: -1,
    clears: 0,
  };
}

export function createDojo(): DojoState {
  return {
    on: false,
    intensity: 0,
    hits: 0,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    swing: 0,
    swingVel: 0,
    flash: 0,
    rumble: 0,
    tint: 0,
    impacts: [],
    padBuzz: 0,
  };
}

export function createChoice(): ChoiceState {
  return {
    build: null,
    speed: 1,
    jump: 1,
    smash: 1,
    contrast: 0,
    on: false,
    dwell: 0,
    dwellIdx: -1,
    flash: 0,
    equips: 0,
    visited: { GROUND: false, MID: false, SKY: false },
    clears: { GROUND: 0, MID: 0, SKY: 0 },
    toast: '',
    toastTimer: 0,
    resetTimer: 0,
    smashes: 0,
    clanks: 0,
  };
}

// ── Emergence: three simple rules, no scripted triggers ──

export function createEmerge(): EmergeState {
  const prop = (id: number, kind: EmergeProp['kind'], x: number, y: number, w: number, h: number): EmergeProp => ({
    id,
    kind,
    x,
    y,
    w,
    h,
    status: 'dry',
    heat: 0,
    burnT: 0,
    fuse: 0,
    flash: 0,
  });
  return {
    on: false,
    spread: 1.1,
    fanOn: false,
    fanPower: 0,
    fanAngle: 0,
    switchFlash: 0,
    switchCool: 0,
    props: [
      prop(1, 'crate', 600, EMG_FLOOR_Y - 38, 38, 38),
      prop(2, 'crate', 640, EMG_FLOOR_Y - 38, 38, 38),
      prop(3, 'crate', 680, EMG_FLOOR_Y - 38, 38, 38),
      prop(4, 'crate', 620, EMG_FLOOR_Y - 76, 38, 38),
      prop(5, 'barrel', 736, EMG_FLOOR_Y - 46, 34, 46),
    ],
    embers: [],
    emberTimer: 0,
    brazierFlash: 0,
    gateOpen: false,
    gateY: 0,
    chain: 0,
    ignitions: 0,
    blasts: 0,
    ruleWind: 0,
    ruleIgnite: 0,
    ruleBlast: 0,
    blastT: 0,
    blastX: 0,
    blastY: 0,
  };
}

/** Wind speed (px/s, + = rightward) of the fan's airstream at a point. Rule 1 input. */
export function emergeWind(e: EmergeState, x: number, y: number): number {
  if (!e.on || !e.fanOn || e.fanPower < 0.02) return 0;
  const dx = x - (EMG_FAN.x + EMG_FAN.w);
  if (dx < -8) return 0;
  const band = Math.max(0.2, Math.min(1, 1 - Math.max(0, EMG_FLOOR_Y - 120 - y) / 220));
  return EMG_WIND0 * e.fanPower * e.spread * Math.exp(-Math.max(0, dx) / EMG_WIND_FALLOFF) * band;
}

/** Minimum gap (px) between two axis-aligned rects (0 when they touch / overlap). */
function rectGap(a: EmergeProp, b: EmergeProp): number {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h)));
  return Math.hypot(dx, dy);
}

export const EMG_CRATE_BURN = 4.8;
export const EMG_BARREL_THRESHOLD = 1.6;
export const EMG_FUSE = 0.55;
export const EMG_HEAT_RANGE = 70;
export const EMG_HEAT_RATE = 1.5;
export const EMG_EMBER_HEAT = 0.55;

export interface EmergeStepEvents {
  ignited: EmergeProp[];
  blasted: EmergeProp[];
}

export function launchEmber(e: EmergeState, x: number, y: number, rng: () => number, kick = 0) {
  const ember: EmergeEmber = {
    x,
    y,
    vx: (rng() - 0.5) * 80 + kick,
    vy: -(35 + rng() * 70),
    age: 0,
    life: e.on ? 1.9 : 0.8,
    wind: false,
  };
  e.embers.push(ember);
  if (e.embers.length > 140) e.embers.shift();
}

/**
 * Advances the emergent fire system one fixed tick. ON: Rule 1 (WIND × FIRE → EMBER) carries embers on the airstream,
 * Rule 2 (EMBER × WOOD → IGNITE) heats whatever an ember touches and flames heat their neighbours, Rule 3 (FIRE × BARREL
 * → BLAST) fuses an oily barrel. OFF: embers are decorative — no wind carry, no heat transfer, no ignition.
 */
export function stepEmerge(e: EmergeState, dt: number, rng: () => number): EmergeStepEvents {
  const ev: EmergeStepEvents = { ignited: [], blasted: [] };
  e.fanPower += ((e.fanOn ? 1 : 0) - e.fanPower) * (1 - Math.exp(-3.2 * dt));
  e.fanAngle += e.fanPower * 22 * dt;
  e.switchFlash = Math.max(0, e.switchFlash - dt * 2.2);
  e.switchCool = Math.max(0, e.switchCool - dt);
  e.brazierFlash = Math.max(0, e.brazierFlash - dt * 3);
  e.ruleWind = Math.max(0, e.ruleWind - dt);
  e.ruleIgnite = Math.max(0, e.ruleIgnite - dt);
  e.ruleBlast = Math.max(0, e.ruleBlast - dt);
  e.blastT = Math.max(0, e.blastT - dt * 1.6);

  // The brazier is always lit: a steady feed of embers rising off the coals
  e.emberTimer -= dt;
  while (e.emberTimer <= 0) {
    e.emberTimer += 1 / 8;
    launchEmber(e, EMG_BRAZIER.x + EMG_BRAZIER.w / 2 + (rng() - 0.5) * 14, EMG_BRAZIER.y + 2, rng);
  }

  for (let i = e.embers.length - 1; i >= 0; i--) {
    const m = e.embers[i];
    m.age += dt;
    if (m.age >= m.life || m.y > EMG_FLOOR_Y + 40) {
      e.embers.splice(i, 1);
      continue;
    }
    const w = emergeWind(e, m.x, m.y);
    if (w > 0) {
      m.vx += (w - m.vx) * (1 - Math.exp(-3 * dt));
      if (w > 70) {
        m.wind = true;
        e.ruleWind = 0.6;
      }
    } else {
      m.vx *= Math.exp(-1.2 * dt);
    }
    m.vy += (e.on ? 170 : 260) * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (!e.on) continue;
    // Rule 2 contact: an ember touching dry wood / oil dumps heat into it and burns out
    for (const q of e.props) {
      if (q.status !== 'dry') continue;
      if (m.x > q.x - 4 && m.x < q.x + q.w + 4 && m.y > q.y - 8 && m.y < q.y + q.h) {
        q.heat += EMG_EMBER_HEAT * e.spread;
        q.flash = 0.2;
        m.life = 0;
        break;
      }
    }
  }

  if (e.on) {
    // Flames heat their neighbours (distance-weighted); burning crates also shed fresh embers into the airstream
    for (const q of e.props) {
      if (q.status !== 'burning') continue;
      for (const o of e.props) {
        if (o === q || o.status !== 'dry') continue;
        const gap = rectGap(q, o);
        if (gap < EMG_HEAT_RANGE) o.heat += EMG_HEAT_RATE * e.spread * (1 - gap / EMG_HEAT_RANGE) * dt;
      }
      if (rng() < dt * 3.5) launchEmber(e, q.x + q.w / 2 + (rng() - 0.5) * q.w, q.y, rng);
    }
  }

  for (const q of e.props) {
    q.flash = Math.max(0, q.flash - dt);
    if (!e.on) continue;
    if (q.status === 'dry') {
      const th = q.kind === 'barrel' ? EMG_BARREL_THRESHOLD : 1;
      if (q.heat >= th) {
        q.status = q.kind === 'barrel' ? 'fuse' : 'burning';
        q.fuse = EMG_FUSE;
        q.burnT = 0;
        e.ignitions += 1;
        e.chain += 1;
        e.ruleIgnite = 1.5;
        ev.ignited.push(q);
      }
    } else if (q.status === 'burning') {
      q.burnT += dt;
      if (q.burnT >= EMG_CRATE_BURN) q.status = 'ash';
    } else if (q.status === 'fuse') {
      q.fuse -= dt;
      q.burnT += dt;
      if (q.fuse <= 0) {
        q.status = 'blasted';
        e.blasts += 1;
        e.chain += 1;
        e.ruleBlast = 2;
        e.blastT = 1;
        e.blastX = q.x + q.w / 2;
        e.blastY = q.y + q.h / 2;
        ev.blasted.push(q);
      }
    }
  }
  return ev;
}


// ───────────────────────── Wave 10 ─────────────────────────

// ── Root motion: a two-bone gait whose stance foot defines the root's velocity ──

const RM_LIFT = 9;
const frac = (x: number) => x - Math.floor(x);
/** Stance foot offset curve (+1 at touchdown → −1 at lift-off). Slightly faster mid-stance, never zero speed. */
const stanceShape = (u: number) => 0.7 * Math.cos(Math.PI * u) + 0.3 * (1 - 2 * u);
const swingShape = (s: number) => s * s * (3 - 2 * s);

export function rmBaseAmp(scale: number): number {
  return Math.min(RM_A_MAX, RM_A0 * Math.max(0.3, scale));
}

export function createRootMotion(): RootMotionState {
  return {
    phase: 0,
    seg: 0,
    ampPrev: RM_A_STOP,
    ampCur: RM_A_STOP,
    ampNext: RM_A_STOP,
    frozen: true,
    segLunge: false,
    lungeQueued: false,
    prevAtk: 0,
    off: [RM_A_STOP, -RM_A_STOP],
    lift: [0, 0],
    stance: 0,
    grounded: false,
    on: false,
    scale: 1,
    prevFootX: 0,
    prevFootSeg: -1,
    prevFacing: 1,
    slip: 0,
    slipRaw: 0,
    rootSpeed: 0,
    pins: [],
    hist: [],
    lunges: 0,
    lungeFlash: 0,
    stridePhase: 0,
  };
}

/** Pose of one leg at `phase`: foot offset along the facing direction (px, + ahead of the root) and swing lift (px). */
export function rmLegPose(rm: RootMotionState, leg: 0 | 1, phase: number): { off: number; lift: number; stance: boolean } {
  const psi = frac(phase + (leg === 0 ? 0 : 0.5));
  if (psi < 0.5) return { off: rm.ampCur * stanceShape(psi * 2), lift: 0, stance: true };
  const s = (psi - 0.5) * 2;
  return { off: -rm.ampPrev + (rm.ampNext + rm.ampPrev) * swingShape(s), lift: RM_LIFT * Math.sin(Math.PI * s), stance: false };
}

/**
 * Advances the gait by `dphi` cycles and returns the root displacement (px, + forward along the facing direction)
 * that keeps the stance foot exactly where it touched down: Δroot = −Δ(foot offset). Splits at half-cycle boundaries so
 * every piece uses the amplitudes it was authored with.
 */
function rmAdvance(rm: RootMotionState, dphi: number, moving: boolean): number {
  let rem = dphi;
  let root = 0;
  for (let guard = 0; rem > 1e-9 && !rm.frozen && guard < 6; guard++) {
    const segEnd = (rm.seg + 1) / 2;
    const room = segEnd - rm.phase;
    const step = Math.min(rem, room);
    const crossing = step >= room - 1e-12;
    const leg = (rm.seg % 2 === 0 ? 0 : 1) as 0 | 1;
    const o0 = rmLegPose(rm, leg, rm.phase).off;
    const o1 = crossing ? -rm.ampCur : rmLegPose(rm, leg, rm.phase + step).off;
    root += -(o1 - o0);
    rem -= step;
    if (!crossing) {
      rm.phase += step;
      continue;
    }
    rm.phase = segEnd;
    rm.seg += 1;
    rm.ampPrev = rm.ampCur;
    if (rm.lungeQueued) {
      rm.ampCur = Math.min(RM_A_MAX, RM_LUNGE_AMP * rmBaseAmp(rm.scale));
      rm.segLunge = true;
      rm.lungeQueued = false;
      rm.lunges += 1;
      rm.lungeFlash = 1;
    } else {
      rm.ampCur = rm.ampNext;
      rm.segLunge = false;
    }
    if (!moving && rm.ampCur <= RM_A_STOP + 2 && rm.ampPrev <= RM_A_STOP + 2) rm.frozen = true;
  }
  return root;
}

/**
 * Pre-move step. Advances the gait (when grounded) and returns the horizontal velocity for this tick:
 * ON = the animation's own root displacement ÷ dt, OFF = the capsule's uniform `baseVx`.
 */
export function rmPre(
  rm: RootMotionState,
  o: { dt: number; grounded: boolean; facing: 1 | -1; moveDir: number; attack: number; on: boolean; scale: number; baseVx: number }
): number {
  const { dt } = o;
  rm.on = o.on;
  rm.scale = o.scale;
  rm.grounded = o.grounded;
  rm.lungeFlash = Math.max(0, rm.lungeFlash - dt * 3);
  if (o.attack > 0 && rm.prevAtk <= 0) rm.lungeQueued = true;
  rm.prevAtk = o.attack;
  const baseA = rmBaseAmp(o.scale);
  const moving = o.moveDir !== 0 || rm.lungeQueued || rm.segLunge;
  const target = rm.lungeQueued ? Math.min(RM_A_MAX, RM_LUNGE_AMP * baseA) : o.moveDir !== 0 ? baseA : RM_A_STOP;
  rm.ampNext += (target - rm.ampNext) * (1 - Math.exp(-28 * dt));
  if (!o.grounded) {
    rm.rootSpeed = 0;
    return o.baseVx;
  }
  if (rm.frozen && moving) rm.frozen = false;
  let rootRel = 0;
  if (!rm.frozen) rootRel = rmAdvance(rm, RM_RATE0 * (rm.segLunge ? RM_LUNGE_RATE : 1) * dt, moving);
  rm.rootSpeed = (o.facing * rootRel) / dt;
  rm.stridePhase = frac(rm.phase);
  return o.on ? rm.rootSpeed : o.baseVx;
}

/** Post-move step: refreshes the foot poses, drops ground-anchor pins on touchdown and measures foot slip. */
export function rmPost(rm: RootMotionState, o: { dt: number; cx: number; facing: 1 | -1; grounded: boolean; vx: number }) {
  const { dt } = o;
  const a = rmLegPose(rm, 0, rm.phase);
  const b = rmLegPose(rm, 1, rm.phase);
  rm.off = [a.off, b.off];
  rm.lift = [a.lift, b.lift];
  rm.stance = (rm.seg % 2 === 0 ? 0 : 1) as 0 | 1;
  rm.stridePhase = frac(rm.phase);
  for (const p of rm.pins) p.age += dt;
  while (rm.pins.length > 14) rm.pins.shift();
  if (!o.grounded) {
    rm.prevFootSeg = -1;
    rm.slipRaw = 0;
    rm.slip += (0 - rm.slip) * (1 - Math.exp(-10 * dt));
    for (const p of rm.pins) p.live = false;
  } else {
    const fx = o.cx + o.facing * rm.off[rm.stance];
    const fresh = rm.prevFootSeg !== rm.seg || rm.prevFacing !== o.facing;
    if (fresh) {
      for (const p of rm.pins) p.live = false;
      rm.pins.push({ x: fx, leg: rm.stance, drift: 0, live: true, age: 0 });
      rm.slipRaw = 0;
    } else {
      rm.slipRaw = (fx - rm.prevFootX) / dt;
      const live = rm.pins[rm.pins.length - 1];
      if (live && live.live) live.drift = Math.max(live.drift, Math.abs(fx - live.x));
    }
    rm.prevFootX = fx;
    rm.prevFootSeg = rm.seg;
    rm.slip += (Math.abs(rm.slipRaw) - rm.slip) * (1 - Math.exp(-12 * dt));
    if (rm.slip < 0.05) rm.slip = 0;
  }
  rm.prevFacing = o.facing;
  rm.hist.push({ root: o.vx, foot: rm.slipRaw });
  while (rm.hist.length > 160) rm.hist.shift();
}

// ── Haptics: dual-motor envelopes ──

export function createHaptics(): HapticsState {
  return {
    on: false,
    gain: 1,
    surface: 'STONE',
    low: 0,
    high: 0,
    pulses: [],
    hist: [],
    stepDist: 0,
    stepFoot: 0,
    prevVy: 0,
    prevAtk: 0,
    events: 0,
    lastEvent: '—',
    eventFlash: 0,
    lastVibrate: -1,
  };
}

export function hapSurfaceAt(x: number, airborne: boolean): HapSurface {
  if (airborne) return 'AIR';
  for (const z of HAP_ZONES) if (x >= z.x0 && x < z.x1) return z.id;
  return 'STONE';
}

export type HapticKind = 'step' | 'land' | 'strike' | 'whiff' | 'spring';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Queues the haptic response for one gameplay event. ON: surface/impact-specific dual-motor envelopes
 * (low motor = exponential thud, high motor = ticks / metallic beating decay), scaled by `h.gain`.
 * OFF: the same flat rectangular buzz for every event, whatever happened.
 */
export function hapFire(h: HapticsState, kind: HapticKind, surface: HapSurface, strength: number, now: number, rng: () => number): { low: number; high: number } {
  h.events += 1;
  h.eventFlash = 1;
  const pulses = h.pulses;
  const mk = (p: Partial<HapticPulse> & { label: string }) => {
    const g = h.on ? h.gain : 1;
    const full: HapticPulse = {
      t0: now,
      delay: 0,
      lowAmp: 0,
      highAmp: 0,
      lowTau: 0.05,
      highTau: 0.05,
      ring: 0,
      flat: 0,
      ...p,
    };
    full.lowAmp *= g;
    full.highAmp *= g;
    pulses.push(full);
    h.lastEvent = p.label;
  };
  if (!h.on) {
    mk({ label: 'FLAT BUZZ', lowAmp: 0.3, highAmp: 0.3, flat: 0.12 });
    return { low: 0.3, high: 0.3 };
  }
  const s = clamp01(strength);
  let low = 0;
  let high = 0;
  if (kind === 'step') {
    if (surface === 'GRAVEL') {
      for (const d of [0, 0.024, 0.052]) mk({ label: 'GRAVEL CRUNCH', delay: d + rng() * 0.008, highAmp: 0.5 + rng() * 0.3, highTau: 0.011, lowAmp: d === 0 ? 0.08 : 0, lowTau: 0.03 });
      high = 0.65;
      low = 0.08;
    } else if (surface === 'METAL') {
      mk({ label: 'METAL CLANK', lowAmp: 0.4, lowTau: 0.09, highAmp: 0.55, highTau: 0.17, ring: 26 });
      low = 0.4;
      high = 0.55;
    } else {
      mk({ label: 'STONE STEP', lowAmp: 0.22, lowTau: 0.045, highAmp: 0.06, highTau: 0.02 });
      low = 0.22;
      high = 0.06;
    }
  } else if (kind === 'land') {
    const amp = 0.25 + 0.75 * s;
    mk({ label: 'HARD LAND', lowAmp: amp, lowTau: 0.13 + 0.12 * s, highAmp: 0.12 + 0.2 * s, highTau: 0.05 });
    if (surface === 'METAL') mk({ label: 'HARD LAND', highAmp: 0.4 + 0.4 * s, highTau: 0.2, ring: 26 });
    if (surface === 'GRAVEL') for (const d of [0.02, 0.05, 0.085]) mk({ label: 'HARD LAND', delay: d, highAmp: 0.35 + 0.35 * s, highTau: 0.012 });
    low = amp;
    high = 0.3;
  } else if (kind === 'strike') {
    mk({ label: 'METAL STRIKE', lowAmp: 0.85, lowTau: 0.12, highAmp: 0.95, highTau: 0.26, ring: 31 });
    low = 0.85;
    high = 0.95;
  } else if (kind === 'whiff') {
    mk({ label: 'SWOOSH', highAmp: 0.18, highTau: 0.03, lowAmp: 0.04, lowTau: 0.03 });
    high = 0.18;
    low = 0.04;
  } else {
    mk({ label: 'SPRING LAUNCH', lowAmp: 0.7, lowTau: 0.14, highAmp: 0.45, highTau: 0.06 });
    low = 0.7;
    high = 0.45;
  }
  return { low: low * h.gain, high: high * h.gain };
}

/** Evaluates every pulse at `now`, writes the motor levels (0..1) and the oscilloscope history. */
export function hapStep(h: HapticsState, now: number, dt: number) {
  let low = 0;
  let high = 0;
  for (let i = h.pulses.length - 1; i >= 0; i--) {
    const p = h.pulses[i];
    const tt = now - p.t0 - p.delay;
    if (tt < 0) continue;
    if (p.flat > 0) {
      if (tt < p.flat) {
        low += p.lowAmp;
        high += p.highAmp;
      } else h.pulses.splice(i, 1);
      continue;
    }
    if (tt > 7 * Math.max(p.lowTau, p.highTau)) {
      h.pulses.splice(i, 1);
      continue;
    }
    low += p.lowAmp * Math.exp(-tt / p.lowTau);
    high += p.highAmp * Math.exp(-tt / p.highTau) * (p.ring > 0 ? 0.62 + 0.38 * Math.cos(2 * Math.PI * p.ring * tt) : 1);
  }
  h.low = clamp01(low);
  h.high = clamp01(high);
  h.eventFlash = Math.max(0, h.eventFlash - dt * 3);
  h.hist.push({ low: h.low, high: h.high });
  while (h.hist.length > 240) h.hist.shift();
}

/** Tactile audio resonance for the two motors: a 40 Hz triangle (low rumble) and a 220 Hz sine (high actuator). */
export function playHapticBuzz(low: number, high: number, dur: number) {
  const ctx = audioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const mkOsc = (type: OscillatorType, hz: number, amp: number, len: number) => {
    if (amp < 0.01) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    g.gain.setValueAtTime(Math.min(0.22, amp), now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + len);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + len + 0.02);
  };
  mkOsc('triangle', HAP_LOW_HZ, 0.16 * low, dur * 1.2);
  mkOsc('sine', HAP_HIGH_HZ, 0.05 * high, dur * 0.8);
}

/** Phone / gamepad vibration where the platform allows it (silently ignored elsewhere). */
export function vibrateDevice(ms: number) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(Math.max(8, Math.min(120, Math.round(ms))));
  } catch {
    /* unsupported or blocked: haptics are best-effort */
  }
}

// ── Mastery curve ──

export function createMastery(): MasteryState {
  return {
    on: false,
    reward: 1,
    phase: 'ready',
    t: 0,
    best: null,
    last: null,
    bestPath: null,
    path: [],
    pace: null,
    paceVsBest: false,
    medal: 'NONE',
    bestMedal: 'NONE',
    boost: 1,
    onPad: false,
    inMud: false,
    resetTimer: 0,
    runs: 0,
    flash: 0,
    deckTouches: 0,
    usedDeck: false,
  };
}

export function masteryMedalFor(t: number, reward: number): MasteryMedal {
  const m = mcMedals(reward);
  return t <= m.gold ? 'GOLD' : t <= m.silver ? 'SILVER' : t <= m.bronze ? 'BRONZE' : 'NONE';
}

/** Linear gold-pace reference time (s) at world x — the fallback pace target before any best split exists. */
export function masteryParTime(x: number, reward: number): number {
  const f = Math.max(0, Math.min(1, (x - MC_START_X) / (MC_FINISH_X - MC_START_X)));
  return mcMedals(reward).gold * f;
}

/** Boost decay rate (1/s) of the lingering pad speed. */
export const MC_BOOST_DECAY = 1 / MC_BOOST_TAU;

// ── Meta loop ──

export function metaShardLayout(): MetaShard[] {
  const out: MetaShard[] = [];
  let id = 1;
  const add = (x: number, y: number, kind: MetaShard['kind']) => out.push({ id: id++, x, y, kind, taken: false });
  for (const x of [300, 370, 440, 510, 580]) add(x, META_FLOOR_Y - 30, 'base');
  add(690, 340, 'base');
  add(730, 318, 'base');
  add(770, 340, 'base');
  for (const x of [940, 985, 1030]) add(x, 292, 'base');
  for (const x of [1150, 1210, 1270]) add(x, 235, 'jump');
  for (let i = 0; i < 6; i++) add(META_VAULT.x + 26 + i * 28, META_VAULT.y - 30, 'vault');
  for (const x of [1710, 1750, 1790]) add(x, META_FLOOR_Y - 30, 'base');
  return out;
}

export function createMeta(): MetaState {
  return {
    on: false,
    gain: 1,
    phase: 'ready',
    run: 1,
    timer: META_RUN_SECONDS,
    shards: metaShardLayout(),
    runShards: 0,
    meta: 0,
    tier: 0,
    activeTier: 0,
    lastBank: 0,
    lastExtracted: false,
    newTier: 0,
    bankTimer: 0,
    flash: 0,
    ledger: [],
  };
}


// ───────────────────────── Wave 11 study scenes ─────────────────────────

const w11clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const w11wrap = (a: number) => {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
};

// ── Motion matching ──

export const MM_DB = buildMmDatabase();
type Pose6 = MotionMatchState['pose'];

export function createMotionMatch(): MotionMatchState {
  return {
    on: false,
    weight: 1,
    facing: 1,
    clip: 'IDLE',
    phase: 0,
    pose: [6, -6, 0, 0, 0, 0],
    resid: [0, 0, 0, 0, 0, 0],
    sm: 'IDLE',
    smT: 0,
    pend: null,
    pendT: 0,
    cost: 0,
    costTraj: 0,
    costFoot: 0,
    costYaw: 0,
    costPhase: 0,
    best: 0,
    dbSize: MM_DB.length,
    costs: new Array(MM_DB.length).fill(1),
    traj: [0, 0, 0],
    latencyMs: 0,
    awaitSince: null,
    lastDir: 0,
    pops: 0,
    cuts: 0,
    popFlash: 0,
    clipKey: 'IDLE1',
  };
}

/** Facing-local target pose of a clip: foot offsets (+ = ahead), lifts, lean (rad, + = forward) and hip drop (px). */
export function mmClipPose(clip: MmClip, phase: number, sp: number): Pose6 {
  switch (clip) {
    case 'IDLE':
      return [6, -6, 0, 0, 0, 0];
    case 'STOP':
      return [25, -3, 0, 0, -0.16, 2];
    case 'PIVOT':
      return [-13, 15, 0, 5, 0.24, 5];
    case 'AIR':
      return [10, -6, 11, 8, 0.1, 0];
    default: {
      const A = 21 * w11clamp(sp, 0.45, 1.1);
      const feet: number[] = [0, 0];
      const lifts: number[] = [0, 0];
      for (let i = 0; i < 2; i++) {
        const ph = (phase + 0.5 * i) % 1;
        if (ph < 0.5) {
          feet[i] = A * (1 - 4 * ph);
        } else {
          const u = (ph - 0.5) / 0.5;
          feet[i] = -A + 2 * A * u;
          lifts[i] = 10 * Math.sin(Math.PI * u);
        }
      }
      return [feet[0], feet[1], lifts[0], lifts[1], clip === 'START' ? 0.22 : 0.07, clip === 'START' ? 2 : 0];
    }
  }
}

const SM_CLIP: Record<string, MmClip> = { IDLE: 'IDLE', RUN: 'RUN', STOP: 'STOP', TURN: 'PIVOT' };

/**
 * Motion Matching step. Runs the continuous pose search every tick (for ON, and for the X-Ray readouts in both modes);
 * ON plays the lowest-cost entry with inertialization, OFF plays the canned Idle/Run/Stop/Turn state machine with
 * a stiff transition lag and hard pose pops.
 */
export function stepMotionMatch(
  mm: MotionMatchState,
  a: { dt: number; time: number; vx: number; dir: -1 | 0 | 1; grounded: boolean; on: boolean; weight: number }
) {
  const { dt, time, vx, dir, grounded, on } = a;
  const MOVE = PLATFORMER_PHYSICS.moveSpeed;
  mm.on = on;
  mm.weight = a.weight;
  mm.popFlash = Math.max(0, mm.popFlash - dt * 3);
  const vN = w11clamp(vx / MOVE, -1.2, 1.2);
  if (grounded) mm.phase = (mm.phase + (Math.abs(vx) * dt) / 84) % 1;
  if (dir !== mm.lastDir) {
    if (dir !== 0 && mm.lastDir !== 0) mm.cuts += 1;
    mm.lastDir = dir;
  }
  if (dir !== 0 && mm.facing !== dir && mm.awaitSince === null) mm.awaitSince = time;
  if (dir === 0) mm.awaitSince = null;

  // Trajectory query: where the root will be at +0.2 / +0.4 / +0.6 s given the current velocity and the held input
  const q = mmTraj(vN, dir);
  mm.traj = [q[0] * MOVE * MM_TAUS[0], q[1] * MOVE * MM_TAUS[1], q[2] * MOVE * MM_TAUS[2]];
  const qFoot = -vN;

  // Pose database search (always computed; ON plays it, OFF reads it as the "what a matcher would pick" reference)
  const wT = mm.weight;
  const wF = 1.4;
  let best = -1;
  let bestCost = Infinity;
  let bT = 0;
  let bF = 0;
  let bY = 0;
  let bP = 0;
  let sBest = -1;
  let sCost = Infinity;
  let sT = 0;
  let sF = 0;
  let sY = 0;
  let sP = 0;
  const smClip = SM_CLIP[mm.sm];
  const curYaw = mm.facing;
  for (let i = 0; i < MM_DB.length; i++) {
    const e = MM_DB[i];
    const dt0 = q[0] - e.traj[0];
    const dt1 = q[1] - e.traj[1];
    const dt2 = q[2] - e.traj[2];
    const cT = (wT * (dt0 * dt0 + dt1 * dt1 + dt2 * dt2)) / 3;
    const df = qFoot - e.footVel;
    const cF = wF * df * df;
    const cY = e.yaw !== curYaw ? 0.06 : 0;
    let cP = 0;
    if (e.clip === 'RUN' || e.clip === 'START') {
      const dphi = Math.abs(((e.phase - mm.phase + 1.5) % 1) - 0.5) * 2;
      cP = 0.08 * dphi * dphi;
    }
    const c = cT + cF + cY + cP;
    mm.costs[i] = Math.min(1, c);
    if (c < bestCost) {
      bestCost = c;
      best = i;
      bT = cT;
      bF = cF;
      bY = cY;
      bP = cP;
    }
    const sameClip = e.clip === smClip || (smClip === 'RUN' && e.clip === 'START');
    if (sameClip && e.yaw === curYaw && c < sCost) {
      sCost = c;
      sBest = i;
      sT = cT;
      sF = cF;
      sY = cY;
      sP = cP;
    }
  }

  let target: Pose6;
  let clip: MmClip;
  let facing: 1 | -1 = mm.facing;
  if (on) {
    const e = MM_DB[best];
    clip = grounded ? e.clip : 'AIR';
    facing = e.yaw;
    mm.best = best;
    mm.cost = bestCost;
    mm.costTraj = bT;
    mm.costFoot = bF;
    mm.costYaw = bY;
    mm.costPhase = bP;
    target = mmClipPose(clip, mm.phase, Math.abs(vN));
  } else {
    // Canned state machine: transitions wait 0.25 s before committing and the pose never blends
    if (grounded) {
      if (mm.sm === 'TURN' && mm.smT > 0) {
        mm.smT -= dt;
        if (mm.smT <= 0) {
          mm.sm = dir !== 0 ? 'RUN' : 'STOP';
          if (dir !== 0) mm.facing = dir;
          mm.pend = null;
        }
      } else {
        const moving = Math.abs(vx) > 30;
        const desired = dir !== 0 ? (dir !== mm.facing ? 'TURN' : 'RUN') : moving ? 'STOP' : 'IDLE';
        if (desired !== mm.sm) {
          if (mm.pend !== desired) {
            mm.pend = desired;
            mm.pendT = MM_LAG;
          } else {
            mm.pendT -= dt;
            if (mm.pendT <= 0) {
              mm.sm = desired;
              mm.pend = null;
              if (desired === 'TURN') mm.smT = 0.12;
              if ((desired === 'TURN' || desired === 'RUN') && dir !== 0) mm.facing = dir;
            }
          }
        } else {
          mm.pend = null;
        }
      }
    }
    facing = mm.facing;
    clip = grounded ? SM_CLIP[mm.sm] : 'AIR';
    if (sBest >= 0) {
      mm.best = sBest;
      mm.cost = sCost;
      mm.costTraj = sT;
      mm.costFoot = sF;
      mm.costYaw = sY;
      mm.costPhase = sP;
    } else {
      mm.best = best;
      mm.cost = 3;
      mm.costTraj = 3;
      mm.costFoot = 0;
      mm.costYaw = 0;
      mm.costPhase = 0;
    }
    target = mmClipPose(clip, mm.phase, 1);
  }
  if (on) mm.facing = facing;
  else mm.facing = facing;

  // Latency: how long the rig took to face the way the player is actually going
  if (dir !== 0 && mm.facing === dir && mm.awaitSince !== null) {
    mm.latencyMs = Math.round((time - mm.awaitSince) * 1000);
    mm.awaitSince = null;
  }

  // Compose the displayed pose
  const key = `${clip}${facing}`;
  const prev = mm.pose;
  const prevFacing = mm.clipKey.endsWith('-1') ? -1 : 1;
  if (key !== mm.clipKey) {
    const flip = prevFacing / facing;
    const old: Pose6 = [prev[0] * flip, prev[1] * flip, prev[2], prev[3], prev[4] * flip, prev[5]];
    if (on) {
      for (let k = 0; k < 6; k++) mm.resid[k] = old[k] - target[k];
    } else {
      let jump = 0;
      for (let k = 0; k < 4; k++) jump = Math.max(jump, Math.abs(old[k] - target[k]));
      if (jump > 8 && mm.clipKey !== 'IDLE1') {
        mm.pops += 1;
        mm.popFlash = 1;
      }
      mm.resid = [0, 0, 0, 0, 0, 0];
    }
    mm.clipKey = key;
  }
  const decay = Math.exp(-dt / MM_INERT_TAU);
  for (let k = 0; k < 6; k++) {
    mm.resid[k] = on ? mm.resid[k] * decay : 0;
    mm.pose[k] = target[k] + mm.resid[k];
  }
  mm.clip = clip;
}

// ── Adaptive triggers ──

export function createTrigger(): TriggerState {
  const mk = (x: number, y: number, r: number) => ({ x, y, r, alive: true, respawn: 0, flash: 0 });
  return {
    on: false,
    wall: 0.75,
    weapon: 'BOW',
    travel: 0,
    force: trigForce('BOW', 0, 0.75, false),
    fingerF: 0,
    hold: 0,
    held: false,
    state: 'FREE',
    armed: true,
    breakFlash: 0,
    shots: 0,
    hits: 0,
    dry: 0,
    targets: [mk(560, TRIG_FLOOR_Y - 40, 22), mk(900, TRIG_FLOOR_Y - 92, 22), mk(1250, TRIG_FLOOR_Y - 130, 22)],
    bolts: [],
    kick: 0,
    muzzle: 0,
    trace: [],
    lastPull: 0,
    pullTimer: 0,
  };
}

/**
 * Trigger step: a finger whose force ramps while held pushes the trigger against the weapon's resistance curve
 * (travel velocity ∝ finger − resistance). ON breaks at 65 % with a snap-through; OFF is a featureless linear spring.
 */
export function stepTrigger(
  tr: TriggerState,
  a: { dt: number; held: boolean; on: boolean; wall: number; mx: number; my: number; facing: 1 | -1 }
): { fired: boolean; dry: boolean; hits: { x: number; y: number }[] } {
  const { dt, held, on } = a;
  tr.on = on;
  tr.wall = a.wall;
  tr.held = held;
  tr.hold = held ? tr.hold + dt : 0;
  tr.fingerF = held ? Math.min(TRIG_FINGER_MAX, TRIG_FINGER_START + TRIG_FINGER_RATE * tr.hold) : 0;
  tr.breakFlash = Math.max(0, tr.breakFlash - dt * 3);
  tr.kick = Math.max(0, tr.kick - dt * 4.5);
  tr.muzzle = Math.max(0, tr.muzzle - dt * 7);
  let fired = false;
  let dry = false;
  const SUB = 4;
  const h = dt / SUB;
  for (let s = 0; s < SUB; s++) {
    const F = trigForce(tr.weapon, tr.travel, a.wall, on);
    const v = w11clamp(1.4 * (tr.fingerF - F), -9, 22);
    tr.travel = w11clamp(tr.travel + v * h, 0, 1);
    if (!tr.armed) continue;
    const breaks = on ? tr.weapon !== 'JAMMED' && tr.travel >= TRIG_BREAK : tr.travel >= 0.985;
    if (breaks) {
      tr.armed = false;
      fired = true;
      tr.breakFlash = 1;
      tr.shots += 1;
      tr.lastPull = tr.pullTimer;
      if (tr.weapon === 'JAMMED' && !on) {
        dry = true;
        tr.dry += 1;
      } else {
        const heavy = tr.weapon === 'RIFLE';
        tr.bolts.push({ x: a.mx, y: a.my, vx: a.facing * (heavy ? 2600 : 1100), heavy, life: 1.6 });
        tr.muzzle = 1;
        if (on) tr.kick = heavy ? 1 : 0.55;
      }
    }
  }
  tr.force = trigForce(tr.weapon, tr.travel, a.wall, on);
  if (tr.travel < 0.15) tr.armed = true;
  if (tr.travel > 0.02) tr.pullTimer += dt;
  else tr.pullTimer = 0;
  tr.state = tr.breakFlash > 0.05 ? 'BREAK' : on && held && tr.travel >= 0.2 && (tr.weapon === 'JAMMED' || tr.travel < TRIG_BREAK) ? 'WALL' : 'FREE';
  if (tr.travel > 0.004 || held) {
    tr.trace.push({ t: tr.travel, f: tr.force });
    if (tr.trace.length > 110) tr.trace.shift();
  } else if (tr.trace.length > 0) {
    tr.trace.shift();
  }

  // Bolts & targets
  const hits: { x: number; y: number }[] = [];
  for (const t of tr.targets) {
    t.flash = Math.max(0, t.flash - dt * 3);
    if (!t.alive) {
      t.respawn -= dt;
      if (t.respawn <= 0) t.alive = true;
    }
  }
  for (let i = tr.bolts.length - 1; i >= 0; i--) {
    const b = tr.bolts[i];
    const x0 = b.x;
    b.x += b.vx * dt;
    b.life -= dt;
    let dead = b.life <= 0 || b.x < -60 || b.x > 1600;
    const lo = Math.min(x0, b.x) - 3;
    const hi = Math.max(x0, b.x) + 3;
    for (const t of tr.targets) {
      if (!t.alive) continue;
      if (t.x + t.r < lo || t.x - t.r > hi) continue;
      if (Math.abs(b.y - t.y) > t.r + 3) continue;
      t.alive = false;
      t.respawn = 1.8;
      t.flash = 1;
      tr.hits += 1;
      hits.push({ x: t.x, y: t.y });
      if (!b.heavy) dead = true;
    }
    if (dead) tr.bolts.splice(i, 1);
  }
  return { fired, dry, hits };
}

// ── Turn rate / sensitivity curves ──

export function createTurn(): TurnState {
  const mk = (id: number, kind: TurnTarget['kind'], ang: number, R: number, r: number): TurnTarget => ({
    id,
    kind,
    ang,
    R,
    r,
    alive: true,
    timer: 0,
    flash: 0,
    ttl: 2.6,
    base: ang,
  });
  return {
    on: false,
    base: 1,
    exp: 2.3,
    aim: -Math.PI / 2,
    delta: 0,
    omega: 0,
    zone: 'PRECISION',
    src: 'idle',
    keyDelta: 0,
    targets: [
      mk(1, 'slow', -0.9, 190, 7),
      mk(2, 'fast', 0.6, 165, 8),
      mk(3, 'wide', -2.4, 200, 12),
      mk(4, 'flank', Math.PI / 2, 175, 13),
    ],
    hits: 0,
    shots: 0,
    beam: 0,
    beamAng: 0,
    beamHit: false,
    peak: 0,
    trace: [],
    flankSince: 0,
  };
}

/** Turret step: stick deflection → angular velocity through the curve, then target motion, flank relocation and hit tests. */
export function stepTurn(
  tn: TurnState,
  a: {
    dt: number;
    time: number;
    on: boolean;
    base: number;
    exp: number;
    keyL: boolean;
    keyR: boolean;
    fast: boolean;
    slow: boolean;
    pointerActive: boolean;
    pointerX: number;
    fire: boolean;
    rng: () => number;
  }
): { fired: boolean; hit: boolean } {
  const { dt, time } = a;
  tn.on = a.on;
  tn.base = a.base;
  tn.exp = a.exp;
  const kd = (a.keyR ? 1 : 0) - (a.keyL ? 1 : 0);
  if (kd !== 0) {
    const rate = 1.6 * (a.fast ? 2 : a.slow ? 0.5 : 1);
    tn.keyDelta = w11clamp(tn.keyDelta + kd * rate * dt * (tn.keyDelta * kd < 0 ? 2.5 : 1), -1, 1);
  } else {
    tn.keyDelta *= Math.exp(-dt * 9);
    if (Math.abs(tn.keyDelta) < 0.01) tn.keyDelta = 0;
  }
  let delta = 0;
  if (kd !== 0 || Math.abs(tn.keyDelta) > 0.01) {
    delta = tn.keyDelta;
    tn.src = 'keys';
  } else if (a.pointerActive) {
    const s = w11clamp((a.pointerX - TURN_PIVOT.x) / TURN_MOUSE_SPAN, -1, 1);
    delta = Math.abs(s) < 0.04 ? 0 : Math.sign(s) * ((Math.abs(s) - 0.04) / 0.96);
    tn.src = 'mouse';
  } else {
    tn.src = 'idle';
  }
  tn.delta = delta;
  tn.omega = turnRate(delta, a.on, a.base, a.exp);
  tn.zone = Math.abs(delta) > TURN_ZONE ? 'BOOST' : 'PRECISION';
  tn.aim = w11wrap(tn.aim + (tn.omega * Math.PI * dt) / 180);
  tn.peak = Math.max(tn.peak * Math.exp(-dt * 0.9), Math.abs(tn.omega));
  tn.beam = Math.max(0, tn.beam - dt * 5);
  tn.trace.push({ d: Math.abs(delta), w: Math.abs(tn.omega) });
  if (tn.trace.length > 20) tn.trace.shift();

  for (const t of tn.targets) {
    t.flash = Math.max(0, t.flash - dt * 3.5);
    if (!t.alive) {
      t.timer -= dt;
      if (t.timer <= 0) {
        t.alive = true;
        if (t.kind === 'flank') {
          t.ang = w11wrap(tn.aim + Math.PI + (a.rng() - 0.5) * 0.9);
          t.ttl = 2.6;
        } else {
          t.ang = a.rng() * Math.PI * 2 - Math.PI;
          t.base = t.ang;
        }
      }
      continue;
    }
    if (t.kind === 'slow') t.ang = w11wrap(t.ang + 0.3 * dt);
    else if (t.kind === 'fast') t.ang = w11wrap(t.ang - 0.95 * dt);
    else if (t.kind === 'wide') t.ang = w11wrap(t.base + 1.1 * Math.sin(0.8 * time + t.id));
    else {
      t.ttl -= dt;
      if (t.ttl <= 0) {
        t.ang = w11wrap(tn.aim + Math.PI + (a.rng() - 0.5) * 0.9);
        t.ttl = 2.6;
      }
    }
  }

  let fired = false;
  let hit = false;
  if (a.fire) {
    fired = true;
    tn.shots += 1;
    tn.beam = 1;
    tn.beamAng = tn.aim;
    tn.beamHit = false;
    for (const t of tn.targets) {
      if (!t.alive) continue;
      const rad = Math.atan2(t.r, t.R) + 0.012;
      if (Math.abs(w11wrap(tn.aim - t.ang)) <= rad) {
        t.alive = false;
        t.timer = t.kind === 'flank' ? 0.9 : 0.7;
        t.flash = 1;
        tn.hits += 1;
        hit = true;
        tn.beamHit = true;
      }
    }
  }
  return { fired, hit };
}

// ── Difficulty curve / pacing ──

/** Deterministic hazard slots: thinned by intensity so density follows the pacing curve. */
export function paceHazardList(): PaceHazard[] {
  const out: PaceHazard[] = [];
  let seed = 90210;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const frac = (v: number) => v - Math.floor(v);
  let x = 400;
  let id = 0;
  while (x < PACE_FINISH_X - 120) {
    const si = paceStageIndex(x);
    const s = PACE_STAGES[si];
    if (si > 0 && x < s.x0 + 130) {
      x = s.x0 + 130;
      continue;
    }
    id += 1;
    const heavyStage = si === 1 || si === 3;
    const drone = heavyStage ? id % 3 === 0 : id % 7 === 3;
    out.push({
      id,
      kind: drone ? 'drone' : 'spike',
      x,
      w: drone ? 22 : 32 + (id % 3) * 9,
      thr: drone && !heavyStage ? 0.999 : frac(id * 0.6180339 + 0.17) * 0.94,
      phase: frac(id * 0.37) * Math.PI * 2,
      active: true,
      alpha: 1,
    });
    x += 150 + rnd() * 50;
  }
  return out;
}

export function createPacing(): PacingState {
  return {
    on: false,
    contrast: 1,
    hazards: paceHazardList(),
    stage: 0,
    intensity: 1,
    clears: 0,
    deaths: 0,
    stageDeaths: 0,
    checkpoint: 140,
    phase: 'run',
    resetTimer: 0,
    flash: 0,
    deathFlash: 0,
    streak: 0,
    best: 0,
  };
}

export const PACE_DRONE_R = 10;
export function paceDroneY(h: PaceHazard, time: number): number {
  return PACE_FLOOR_Y - 75 - 55 * Math.sin(2.2 * time + h.phase);
}

/** Latches which hazards exist (never popping one in or out next to the hero) and eases their fade. */
export function stepPaceHazards(pc: PacingState, a: { dt: number; time: number; cx: number; on: boolean; contrast: number }) {
  pc.on = a.on;
  pc.contrast = a.contrast;
  pc.stage = paceStageIndex(a.cx);
  pc.intensity = paceIntensity(a.cx, a.on, a.contrast);
  const k = 1 - Math.exp(-6 * a.dt);
  for (const h of pc.hazards) {
    const want = h.thr <= paceIntensity(h.x, a.on, a.contrast) + 1e-9;
    if (want !== h.active && Math.abs(h.x - a.cx) > 170) h.active = want;
    h.alpha += ((h.active ? 1 : 0) - h.alpha) * k;
  }
}

// ───────────────────────── Wave 12 study scenes ─────────────────────────

const W12_G = PLATFORMER_PHYSICS.gravity;
const w12Clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface W12Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const w12Overlap = (a: W12Box, b: W12Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const w12Box = (p: PlayerState): W12Box => ({ x: p.x, y: p.y, w: p.w, h: p.h });
/** Same melee hitbox the sim uses for crates, so the new scenes feel identical to every other strike. */
const w12Hitbox = (p: PlayerState): W12Box => ({ x: p.facing === 1 ? p.x + p.w - 2 : p.x - 44, y: p.y - 2, w: 46, h: p.h + 4 });
/** Euclidean gap (px) between two boxes — 0 when they touch or overlap. */
export function boxGap(a: W12Box, b: W12Box): number {
  return Math.hypot(Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)), Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h)));
}

// ── Systemic design ──

export function createSystemic(): SystemicState {
  return {
    on: false,
    range: 85,
    crateX: SYS_CRATE_START_X,
    crateVx: 0,
    crateFlash: 0,
    powered: { coil: true, crate: false, puddle: false, receiver: false },
    edges: [],
    gateAmt: 0,
    gateOpen: false,
    zapCooldown: 0,
    zapFlash: 0,
    goals: 0,
    inGoal: false,
    pushes: 0,
  };
}

export const sysCrateY = () => SYS_FLOOR_Y - SYS_CRATE_SIZE;

export function sysBoxes(st: SystemicState): Record<SysNode, W12Box> {
  return {
    coil: SYS_COIL,
    crate: { x: st.crateX, y: sysCrateY(), w: SYS_CRATE_SIZE, h: SYS_CRATE_SIZE },
    puddle: SYS_PUDDLE,
    receiver: SYS_RECEIVER,
  };
}

/** The real propagation rule: every conductive pair closer than `range` is linked, and charge floods outward from the coil. */
export function sysPropagate(boxes: Record<SysNode, W12Box>, range: number): { edges: SystemicEdge[]; powered: Record<SysNode, boolean> } {
  const edges: SystemicEdge[] = [];
  for (let i = 0; i < SYS_NODES.length; i++) {
    for (let j = i + 1; j < SYS_NODES.length; j++) {
      const a = SYS_NODES[i];
      const b = SYS_NODES[j];
      if (boxGap(boxes[a], boxes[b]) <= range) edges.push({ a, b });
    }
  }
  const powered: Record<SysNode, boolean> = { coil: true, crate: false, puddle: false, receiver: false };
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of edges) {
      if (powered[e.a] !== powered[e.b]) {
        powered[e.a] = true;
        powered[e.b] = true;
        grew = true;
      }
    }
  }
  return { edges, powered };
}

export interface SystemicEvents {
  struck: boolean;
  zapped: boolean;
  opened: boolean;
  closed: boolean;
  goal: boolean;
  newlyCharged: boolean;
}

export function stepSystemic(st: SystemicState, a: { dt: number; on: boolean; range: number; p: PlayerState; gate: Platform | undefined }): SystemicEvents {
  const { dt, p, gate } = a;
  const ev: SystemicEvents = { struck: false, zapped: false, opened: false, closed: false, goal: false, newlyCharged: false };
  st.on = a.on;
  st.range = a.range;
  st.crateFlash = Math.max(0, st.crateFlash - dt * 3);
  st.zapCooldown = Math.max(0, st.zapCooldown - dt);
  st.zapFlash = Math.max(0, st.zapFlash - dt * 2.4);
  const S = SYS_CRATE_SIZE;
  const cy = sysCrateY();

  // Crate slide (strike impulse decays under floor friction)
  if (st.crateVx !== 0) {
    st.crateX += st.crateVx * dt;
    const dec = SYS_FRICTION * dt;
    st.crateVx = Math.abs(st.crateVx) <= dec ? 0 : st.crateVx - Math.sign(st.crateVx) * dec;
  }
  // Strike
  if (p.attackTimer > 0 && !p.attackHitIds.has(7001) && w12Overlap(w12Hitbox(p), { x: st.crateX, y: cy, w: S, h: S })) {
    p.attackHitIds.add(7001);
    st.crateVx = p.facing * 560;
    st.crateFlash = 1;
    ev.struck = true;
  }
  // Stand on top / push from the side
  const cb: W12Box = { x: st.crateX, y: cy, w: S, h: S };
  if (w12Overlap(w12Box(p), cb)) {
    const pen = p.y + p.h - cy;
    if (p.vy >= 0 && pen <= Math.max(14, p.vy * dt + 4)) {
      p.y = cy - p.h;
      p.vy = 0;
      p.grounded = true;
    } else if (p.x + p.w / 2 < st.crateX + S / 2) {
      st.crateX += p.x + p.w - st.crateX;
      st.crateVx = 0;
      if (st.crateX > SYS_CRATE_MAX_X) {
        st.crateX = SYS_CRATE_MAX_X;
        p.x = st.crateX - p.w;
      }
      if (p.vx > 20) st.pushes += dt;
    } else {
      st.crateX -= st.crateX + S - p.x;
      st.crateVx = 0;
      if (st.crateX < 14) {
        st.crateX = 14;
        p.x = st.crateX + S;
      }
      if (p.vx < -20) st.pushes += dt;
    }
  }
  if (st.crateX > SYS_CRATE_MAX_X) {
    st.crateX = SYS_CRATE_MAX_X;
    st.crateVx = 0;
  }
  if (st.crateX < 14) {
    st.crateX = 14;
    st.crateVx = 0;
  }

  // Propagation (ON) vs isolated props (OFF)
  const prevCrate = st.powered.crate;
  if (a.on) {
    const r = sysPropagate(sysBoxes(st), a.range);
    st.edges = r.edges;
    st.powered = r.powered;
  } else {
    st.edges = [];
    st.powered = { coil: true, crate: false, puddle: false, receiver: false };
  }
  ev.newlyCharged = st.powered.crate && !prevCrate;

  // Zap: stepping in a live puddle
  const feetInPuddle = p.y + p.h >= SYS_PUDDLE.y - 2 && p.x + p.w > SYS_PUDDLE.x && p.x < SYS_PUDDLE.x + SYS_PUDDLE.w;
  if (a.on && st.powered.puddle && feetInPuddle && st.zapCooldown <= 0) {
    p.vy = -470;
    p.grounded = false;
    st.zapCooldown = 0.8;
    st.zapFlash = 1;
    ev.zapped = true;
  }

  // Gate follows the receiver (re-locks only once the doorway is clear)
  const want = a.on && st.powered.receiver;
  st.gateAmt = w12Clamp(st.gateAmt + (want ? 1 : -1) * dt * 2.2, 0, 1);
  if (gate) {
    if (!st.gateOpen && st.gateAmt >= 0.5 && want) {
      st.gateOpen = true;
      gate.homeX = SYS_GATE_HOME.x;
      gate.x = -5000;
      ev.opened = true;
    } else if (st.gateOpen && !want && st.gateAmt < 0.5) {
      if (!w12Overlap(w12Box(p), { x: SYS_GATE_HOME.x, y: SYS_GATE_HOME.y, w: SYS_GATE_HOME.w, h: SYS_GATE_HOME.h })) {
        st.gateOpen = false;
        gate.x = SYS_GATE_HOME.x;
        ev.closed = true;
      } else {
        st.gateAmt = 0.5;
      }
    }
  }

  const inGoal = w12Overlap(w12Box(p), SYS_GOAL) && p.grounded;
  if (inGoal && !st.inGoal) {
    st.goals += 1;
    ev.goal = true;
  }
  st.inGoal = inGoal;
  return ev;
}

// ── Sandbox toybox ──

export function toySpawn(): ToyBody[] {
  const S = TOY_CRATE;
  const out: ToyBody[] = [];
  let id = 0;
  const add = (x: number, y: number) => out.push({ id: ++id, x, y, w: S, h: S, vx: 0, vy: 0, squash: 0, flash: 0 });
  const x0 = 640;
  const gap = 1;
  for (let i = 0; i < 3; i++) add(x0 + i * (S + gap), TOY_FLOOR_Y - S);
  for (let i = 0; i < 2; i++) add(x0 + S / 2 + i * (S + gap), TOY_FLOOR_Y - 2 * S - 1);
  add(x0 + S + gap / 2 + 0.5, TOY_FLOOR_Y - 3 * S - 2);
  add(470, TOY_FLOOR_Y - S);
  add(890, TOY_FLOOR_Y - S);
  return out;
}

export function createToybox(): ToyboxState {
  return {
    on: false,
    k: 1.1,
    bodies: [],
    trampSquash: 0,
    bumperSquash: 0,
    chimeSwing: 0,
    chimeRing: 0,
    triggered: 0,
    trampHits: 0,
    bumperHits: 0,
    chimeHits: 0,
    crateHits: 0,
    trampCd: 0,
    bumperCd: 0,
    chimeCd: 0,
    lastEvent: '',
    eventFlash: 0,
  };
}

export const TOY_TRAMP_V = 760;
export const TOY_BUMP_VX = 360;
export const TOY_BUMP_VY = 900;
export const TOY_STRIKE_VX = 430;
export const TOY_STRIKE_VY = 300;
export const toyFloorE = (k: number) => w12Clamp(0.12 + 0.22 * k, 0.1, 0.62);
export const toyBodyE = (k: number) => w12Clamp(0.1 + 0.2 * k, 0.1, 0.55);
/** Resting stacks carry ~30 px/s of gravity jitter per tick, so only real motion counts as "active". */
export const toyMoving = (b: ToyBody) => Math.hypot(b.vx, b.vy) > 45;

export interface ToyEvent {
  kind: 'tramp' | 'bumper' | 'chime' | 'strike' | 'stomp' | 'clack';
  x: number;
  y: number;
  power: number;
}

export function stepToybox(st: ToyboxState, a: { dt: number; on: boolean; k: number; p: PlayerState; time: number }): { events: ToyEvent[]; carryVx: number | null } {
  const { dt, p } = a;
  const events: ToyEvent[] = [];
  const emit = (e: ToyEvent) => {
    events.push(e);
    st.triggered += 1;
    st.lastEvent = e.kind.toUpperCase();
    st.eventFlash = 1;
    if (e.kind === 'tramp') st.trampHits += 1;
    else if (e.kind === 'bumper') st.bumperHits += 1;
    else if (e.kind === 'chime') st.chimeHits += 1;
    else st.crateHits += 1;
  };
  st.on = a.on;
  st.k = a.k;
  st.eventFlash = Math.max(0, st.eventFlash - dt * 2);
  st.trampSquash = Math.max(0, st.trampSquash - dt * 4);
  st.bumperSquash = Math.max(0, st.bumperSquash - dt * 4);
  st.chimeRing = Math.max(0, st.chimeRing - dt * 1.4);
  st.trampCd = Math.max(0, st.trampCd - dt);
  st.bumperCd = Math.max(0, st.bumperCd - dt);
  st.chimeCd = Math.max(0, st.chimeCd - dt);
  st.chimeSwing *= Math.exp(-1.1 * dt);
  if (!a.on) {
    st.bodies = [];
    return { events, carryVx: null };
  }
  if (st.bodies.length === 0) st.bodies = toySpawn();
  const k = a.k;
  const S = TOY_CRATE;
  const eF = toyFloorE(k);
  const eB = toyBodyE(k);

  // Integrate + floor / walls + trampoline / bumper pads
  for (const b of st.bodies) {
    b.squash = Math.max(0, b.squash - dt * 5);
    b.flash = Math.max(0, b.flash - dt * 5);
    b.vy += W12_G * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 14) {
      b.x = 14;
      b.vx = Math.abs(b.vx) * eB;
    } else if (b.x + b.w > TOY_WORLD_W - 14) {
      b.x = TOY_WORLD_W - 14 - b.w;
      b.vx = -Math.abs(b.vx) * eB;
    }
    if (b.y + b.h >= TOY_FLOOR_Y) {
      b.y = TOY_FLOOR_Y - b.h;
      const cx = b.x + b.w / 2;
      const overTramp = cx > TOY_TRAMP.x && cx < TOY_TRAMP.x + TOY_TRAMP.w;
      const overBumper = cx > TOY_BUMPER.x && cx < TOY_BUMPER.x + TOY_BUMPER.w;
      if (overTramp && b.vy > -5) {
        b.vy = -TOY_TRAMP_V * k * 0.92;
        st.trampSquash = 1;
        b.squash = 0.6;
        emit({ kind: 'tramp', x: cx, y: TOY_TRAMP.y, power: 1 });
      } else if (overBumper && b.vy > -5) {
        b.vy = -TOY_BUMP_VY * k * 0.8;
        b.vx = TOY_BUMP_VX * k * 0.8;
        st.bumperSquash = 1;
        b.squash = 0.6;
        emit({ kind: 'bumper', x: cx, y: TOY_BUMPER.y, power: 1 });
      } else if (b.vy > 90) {
        if (b.vy > 220) b.squash = Math.min(1, b.vy / 900);
        b.vy = -b.vy * eF;
      } else {
        b.vy = 0;
      }
      // floor friction
      const dec = 520 * dt;
      b.vx = Math.abs(b.vx) <= dec ? 0 : b.vx - Math.sign(b.vx) * dec;
    }
  }

  // Strike → impulse
  if (p.attackTimer > 0) {
    const hb = w12Hitbox(p);
    for (const b of st.bodies) {
      const hid = 8000 + b.id;
      if (p.attackHitIds.has(hid) || !w12Overlap(hb, b)) continue;
      p.attackHitIds.add(hid);
      b.vx = p.facing * TOY_STRIKE_VX * k;
      b.vy = -TOY_STRIKE_VY * k;
      b.flash = 1;
      b.squash = 0.5;
      emit({ kind: 'strike', x: b.x + b.w / 2, y: b.y + b.h / 2, power: k });
    }
  }

  // Player ↔ crate: stomp-bounce, stand, or shove
  for (const b of st.bodies) {
    if (!w12Overlap(w12Box(p), b)) continue;
    const pen = p.y + p.h - b.y;
    if (p.vy >= 0 && pen <= Math.max(16, p.vy * dt + 4)) {
      if (p.vy > 220) {
        p.y = b.y - p.h;
        p.vy = -430 * k;
        p.grounded = false;
        b.vy += 180;
        b.squash = 0.8;
        emit({ kind: 'stomp', x: b.x + b.w / 2, y: b.y, power: k });
      } else {
        p.y = b.y - p.h;
        p.vy = 0;
        p.grounded = true;
      }
    } else if (p.x + p.w / 2 < b.x + b.w / 2) {
      b.x += p.x + p.w - b.x;
      if (p.vx > 0) b.vx = Math.max(b.vx, p.vx * 0.9);
    } else {
      b.x -= b.x + b.w - p.x;
      if (p.vx < 0) b.vx = Math.min(b.vx, p.vx * 0.9);
    }
    if (b.x < 14) {
      b.x = 14;
      p.x = b.x + b.w;
    } else if (b.x + b.w > TOY_WORLD_W - 14) {
      b.x = TOY_WORLD_W - 14 - b.w;
      p.x = b.x - p.w;
    }
  }

  // Crate ↔ crate (equal masses, restitution scales with Elasticity)
  const order = [...st.bodies].sort((m, n) => n.y - m.y);
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const A = order[i];
        const B = order[j];
        const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
        const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
        if (ox <= 0.4 || oy <= 0.4) continue;
        let nx = 0;
        let ny = 0;
        if (ox < oy) {
          nx = A.x + A.w / 2 < B.x + B.w / 2 ? 1 : -1;
          A.x -= (nx * ox) / 2;
          B.x += (nx * ox) / 2;
        } else {
          ny = A.y + A.h / 2 < B.y + B.h / 2 ? 1 : -1;
          // A is lower in the sorted order → keep it planted, lift the upper one
          if (ny > 0) B.y += oy;
          else B.y -= oy;
        }
        const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (vn < 0 && ny < 0 && -vn < 90) {
          // Resting on the crate below: inherit its velocity instead of jittering under gravity
          if (B.vy > A.vy) B.vy = A.vy;
        } else if (vn < 0) {
          const e = -vn < 90 ? 0 : eB;
          const J = (-(1 + e) * vn) / 2;
          A.vx -= J * nx;
          A.vy -= J * ny;
          B.vx += J * nx;
          B.vy += J * ny;
          if (-vn > 170 && iter === 0) {
            A.flash = B.flash = Math.max(A.flash, 0.6);
            emit({ kind: 'clack', x: (A.x + B.x + S) / 2, y: (A.y + B.y + S) / 2, power: Math.min(1.5, -vn / 400) });
          }
        }
        if (ny !== 0) {
          // tangential friction on stacked faces
          const tv = (A.vx + B.vx) / 2;
          A.vx += (tv - A.vx) * 0.25;
          B.vx += (tv - B.vx) * 0.25;
        }
      }
    }
  }
  for (const b of st.bodies) {
    if (b.y + b.h > TOY_FLOOR_Y) b.y = TOY_FLOOR_Y - b.h;
    if (b.x < 14) b.x = 14;
    if (b.x + b.w > TOY_WORLD_W - 14) b.x = TOY_WORLD_W - 14 - b.w;
  }

  // Player on the trampoline and the spring bumper
  let carryVx: number | null = null;
  const standing = p.y + p.h >= TOY_FLOOR_Y - 5 && p.vy >= 0;
  if (standing && st.trampCd <= 0 && p.x + p.w > TOY_TRAMP.x && p.x < TOY_TRAMP.x + TOY_TRAMP.w) {
    p.vy = -TOY_TRAMP_V * k;
    p.grounded = false;
    st.trampCd = 0.2;
    st.trampSquash = 1;
    emit({ kind: 'tramp', x: p.x + p.w / 2, y: TOY_TRAMP.y, power: k });
  }
  if (standing && st.bumperCd <= 0 && p.x + p.w > TOY_BUMPER.x && p.x < TOY_BUMPER.x + TOY_BUMPER.w) {
    p.vy = -TOY_BUMP_VY * k;
    p.grounded = false;
    st.bumperCd = 0.35;
    st.bumperSquash = 1;
    emit({ kind: 'bumper', x: p.x + p.w / 2, y: TOY_BUMPER.y, power: k });
    carryVx = TOY_BUMP_VX * k;
  }
  // Chime bell — rung by the hero or any crate that reaches it
  const bell = { x: TOY_CHIME.x - TOY_CHIME.r, y: TOY_CHIME.y - TOY_CHIME.r, w: TOY_CHIME.r * 2, h: TOY_CHIME.r * 2 };
  if (st.chimeCd <= 0) {
    let ringer: { x: number; y: number; vx: number } | null = null;
    if (w12Overlap(w12Box(p), bell)) ringer = { x: p.x + p.w / 2, y: p.y + p.h / 2, vx: p.vx };
    else {
      for (const b of st.bodies) {
        if (w12Overlap(b, bell)) {
          ringer = { x: b.x + b.w / 2, y: b.y + b.h / 2, vx: b.vx };
          b.vy = Math.abs(b.vy) * 0.5 + 80;
          break;
        }
      }
    }
    if (ringer) {
      st.chimeCd = 0.55;
      st.chimeRing = 1;
      st.chimeSwing += w12Clamp(ringer.vx / 260, -1.2, 1.2) || 0.6;
      emit({ kind: 'chime', x: TOY_CHIME.x, y: TOY_CHIME.y, power: k });
    }
  }
  return { events, carryVx };
}

// ── Environmental storytelling ──

export function createStory(): StoryState {
  return { on: false, detail: 1, seen: STORY_BEATS.map(() => false), pulse: STORY_BEATS.map(() => 0), seenCount: 0 };
}

/** Visibility (0..1) of vignette i — the first beats of the story survive the longest as Detail drops. */
export const storyAlpha = (detail: number, i: number) => w12Clamp(detail * STORY_BEATS.length - i, 0, 1);

export function stepStory(st: StoryState, a: { dt: number; on: boolean; detail: number; cx: number }): number[] {
  const found: number[] = [];
  st.on = a.on;
  st.detail = a.detail;
  for (let i = 0; i < STORY_BEATS.length; i++) {
    st.pulse[i] = Math.max(0, st.pulse[i] - a.dt * 1.1);
    if (!a.on) {
      st.seen[i] = false;
      continue;
    }
    const b = STORY_BEATS[i];
    if (!st.seen[i] && storyAlpha(a.detail, i) >= 0.5 && Math.abs(a.cx - b.x) <= b.reach) {
      st.seen[i] = true;
      st.pulse[i] = 1;
      found.push(b.id);
    }
  }
  st.seenCount = st.seen.filter(Boolean).length;
  return found;
}

// ── Ambient life ──

export const AMB_PERCHES: { x: number; y: number }[] = [
  { x: 330, y: 420 }, { x: 440, y: 420 }, { x: 580, y: 366 }, { x: 690, y: 366 },
  { x: 830, y: 312 }, { x: 940, y: 312 }, { x: 1100, y: 258 }, { x: 1230, y: 258 },
  { x: 1370, y: 258 }, { x: 1480, y: 258 }, { x: 1620, y: 312 }, { x: 1730, y: 312 },
  { x: 1860, y: 366 }, { x: 1960, y: 366 }, { x: 2150, y: 420 }, { x: 2220, y: 420 },
];
/** Lantern gallows: x of the bob, y of the rope anchor (the surface below sits at ay + 28 + L). */
export const AMB_LANTERN_SPOTS: { x: number; ay: number }[] = [
  { x: 300, ay: 320 }, { x: 660, ay: 266 }, { x: 900, ay: 212 }, { x: 1180, ay: 158 },
  { x: 1440, ay: 158 }, { x: 1690, ay: 212 }, { x: 1930, ay: 266 },
];
export const AMB_LANTERN_R = 14;
export const lanternBob = (l: AmbientLantern) => ({ x: l.ax + AMB_LANTERN_L * Math.sin(l.theta), y: l.ay + AMB_LANTERN_L * Math.cos(l.theta) });

export function createAmbient(): AmbientState {
  const birds: AmbientBird[] = AMB_PERCHES.slice(0, AMB_MAX_BIRDS).map((s, i) => ({
    id: i, px: s.x, py: s.y, x: s.x, y: s.y, vx: 0, vy: 0, mode: 'perched', timer: 0, dir: 1, flap: 0,
  }));
  const flies: AmbientFly[] = [];
  for (let i = 0; i < AMB_MAX_FLIES; i++) {
    const hx = 80 + ((i * 137.508) % (AMB_WORLD_W - 160));
    const hy = 130 + ((i * 61.803) % 230);
    flies.push({ id: i, hx, hy, x: hx, y: hy, vx: 0, vy: 0, phase: i * 2.399 });
  }
  const lanterns: AmbientLantern[] = AMB_LANTERN_SPOTS.map((s, i) => ({ id: i, ax: s.x, ay: s.ay, theta: 0, omega: 0 }));
  return { on: false, density: 1, birds, flies, lanterns, nBirds: 0, nFlies: 0, nFar: 0, startled: 0, swaying: 0, totalStartles: 0 };
}

export function ambCounts(density: number) {
  const d = w12Clamp(density, 0, 2) / 2;
  return { nBirds: Math.round(AMB_MAX_BIRDS * d), nFlies: Math.round(AMB_MAX_FLIES * d), nFar: Math.round(AMB_MAX_FAR * d) };
}

/** Parallax distant bird (stateless, time-driven) — position in screen-space fractions of a looping sky lane. */
export function ambFarBird(i: number, time: number) {
  const speed = 16 + (i % 4) * 5;
  const lane = ((i * 0.381966 + time * speed * 0.00035) % 1 + 1) % 1;
  return { lane, y: 70 + ((i * 37) % 90) + Math.sin(time * 0.9 + i) * 6, flap: Math.sin(time * (7 + (i % 3)) + i * 1.3) };
}

export function stepAmbient(st: AmbientState, a: { dt: number; time: number; on: boolean; density: number; p: PlayerState }): { startles: { x: number; y: number }[] } {
  const { dt, time, p } = a;
  const startles: { x: number; y: number }[] = [];
  st.on = a.on;
  st.density = a.density;
  const pcx = p.x + p.w / 2;
  const pcy = p.y + p.h / 2;
  const counts = a.on ? ambCounts(a.density) : { nBirds: 0, nFlies: 0, nFar: 0 };
  st.nBirds = counts.nBirds;
  st.nFlies = counts.nFlies;
  st.nFar = counts.nFar;

  // Birds
  let startled = 0;
  for (const b of st.birds) {
    if (b.id >= counts.nBirds) {
      b.mode = 'perched';
      b.x = b.px;
      b.y = b.py;
      b.vx = b.vy = 0;
      continue;
    }
    b.flap += dt * (b.mode === 'perched' ? 0 : 22);
    const dPerch = Math.hypot(pcx - b.px, pcy - (b.py - 8));
    if (b.mode === 'perched') {
      if (dPerch < AMB_STARTLE_R) {
        b.mode = 'flee';
        b.timer = 0;
        b.dir = pcx < b.px ? 1 : -1;
        b.vx = b.dir * (150 + (b.id % 4) * 26);
        b.vy = -(230 + (b.id % 3) * 40);
        st.totalStartles += 1;
        startles.push({ x: b.x, y: b.y });
      }
    } else if (b.mode === 'flee') {
      b.timer += dt;
      const targetY = b.py - 150 - (b.id % 5) * 16;
      b.vy += ((targetY - b.y) * 3.2 - b.vy * 1.6) * dt;
      b.vx += (b.dir * 130 - b.vx) * 0.8 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.timer > 2.2 + (b.id % 3) * 0.4 && dPerch > AMB_STARTLE_R * 1.7) b.mode = 'return';
    } else {
      // return: glide back to the perch, scatter again if the hero is still there
      if (dPerch < AMB_STARTLE_R * 0.9) {
        b.mode = 'flee';
        b.timer = 0;
        b.dir = pcx < b.px ? 1 : -1;
        b.vx = b.dir * 150;
        b.vy = -200;
      } else {
        const dx = b.px - b.x;
        const dy = b.py - b.y;
        const dist = Math.hypot(dx, dy);
        const sp = Math.min(190, 40 + dist * 1.4);
        b.vx += ((dx / (dist || 1)) * sp - b.vx) * 3 * dt;
        b.vy += ((dy / (dist || 1)) * sp - b.vy) * 3 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (dist < 5) {
          b.mode = 'perched';
          b.x = b.px;
          b.y = b.py;
          b.vx = b.vy = 0;
        }
      }
    }
    b.x = w12Clamp(b.x, 8, AMB_WORLD_W - 8);
    if (b.mode !== 'perched') startled += 1;
  }
  st.startled = startled;

  // Fireflies / pollen motes
  for (const f of st.flies) {
    if (f.id >= counts.nFlies) continue;
    const A = 26 + (f.id % 5) * 6;
    const tx = f.hx + A * Math.sin(0.55 * time + f.phase);
    const ty = f.hy + A * 0.6 * Math.cos(0.41 * time + f.phase * 1.7);
    f.vx += (tx - f.x) * 2.6 * dt;
    f.vy += (ty - f.y) * 2.6 * dt;
    const dx = f.x - pcx;
    const dy = f.y - pcy;
    const dist = Math.hypot(dx, dy);
    if (dist < 80) {
      const push = (1 - dist / 80) * 520 * dt;
      f.vx += (dx / (dist || 1)) * push;
      f.vy += (dy / (dist || 1)) * push;
    }
    const damp = Math.exp(-1.7 * dt);
    f.vx *= damp;
    f.vy *= damp;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
  }

  // Lanterns: damped pendulum θ'' = −ω0² sinθ − cθ' + breeze, brushed by the hero
  let swaying = 0;
  const gain = a.on ? w12Clamp(a.density, 0, 2) : 0;
  for (const l of st.lanterns) {
    if (gain <= 0) {
      l.theta = 0;
      l.omega = 0;
      continue;
    }
    const breeze = 0.9 * gain * Math.sin(0.8 * time + l.id * 1.7);
    l.omega += (-11 * Math.sin(l.theta) - 0.8 * l.omega + breeze) * dt;
    const bob = lanternBob(l);
    const hit = bob.x + AMB_LANTERN_R > p.x && bob.x - AMB_LANTERN_R < p.x + p.w && bob.y + AMB_LANTERN_R > p.y && bob.y - AMB_LANTERN_R < p.y + p.h;
    if (hit) {
      const vTan = AMB_LANTERN_L * l.omega;
      const vRel = p.vx * Math.cos(l.theta) - vTan;
      l.omega += (vRel / AMB_LANTERN_L) * Math.min(1, 7 * dt) * Math.min(1.5, gain);
    }
    l.theta += l.omega * dt;
    l.theta = w12Clamp(l.theta, -1.25, 1.25);
    if (Math.abs(l.theta) > 0.02 || Math.abs(l.omega) > 0.1) swaying += 1;
  }
  st.swaying = swaying;
  return { startles };
}


// ───────────────────────── Wave 13 ─────────────────────────

// ── Golden Path ──

export function createGolden(): GoldenState {
  return { on: false, contrast: 1, alignment: 0, pathDist: 0, nearX: 0, nearY: 0, onPathT: 0, totalT: 0, branch: 'MAIN', goals: 0, goalFlash: 0, resetTimer: 0, reached: false };
}

/** Nearest point on the golden polyline to (x, y). */
export function goldNearest(x: number, y: number): { d: number; x: number; y: number } {
  let best = { d: Infinity, x: 0, y: 0 };
  for (let i = 0; i < GOLD_PATH.length - 1; i++) {
    const a = GOLD_PATH[i];
    const b = GOLD_PATH[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const t = w12Clamp(((x - a.x) * abx + (y - a.y) * aby) / (abx * abx + aby * aby), 0, 1);
    const qx = a.x + abx * t;
    const qy = a.y + aby * t;
    const d = Math.hypot(x - qx, y - qy);
    if (d < best.d) best = { d, x: qx, y: qy };
  }
  return best;
}

export function stepGolden(st: GoldenState, a: { dt: number; on: boolean; contrast: number; p: PlayerState }): { goal: boolean } {
  const { p, dt } = a;
  st.on = a.on;
  st.contrast = a.contrast;
  st.goalFlash = Math.max(0, st.goalFlash - dt * 1.4);
  const fx = p.x + p.w / 2;
  const fy = p.y + p.h;
  const n = goldNearest(fx, fy - 4);
  st.pathDist = n.d;
  st.nearX = n.x;
  st.nearY = n.y;
  st.alignment = w12Clamp(1 - n.d / 130, 0, 1);
  const inA = fx > GOLD_ALCOVE_A.x && fx < GOLD_ALCOVE_A.x + GOLD_ALCOVE_A.w && fy >= 400;
  const inB = fx > 1330 && fx < 1800 && fy < 390;
  let branch: GoldBranch = 'OFF-PATH';
  if (inA) branch = 'ALCOVE A';
  else if (inB) branch = 'ALCOVE B';
  else if (n.d < 80) branch = 'MAIN';
  st.branch = branch;
  if (!st.reached) {
    st.totalT += dt;
    if (branch === 'MAIN') st.onPathT += dt;
  }
  let goal = false;
  const g = GOLD_EXIT;
  if (!st.reached && fx > g.x + 20 && fx < g.x + g.w && fy > g.y) {
    st.reached = true;
    st.goals += 1;
    st.goalFlash = 1;
    st.resetTimer = 2.6;
    goal = true;
  }
  return { goal };
}

// ── Breadcrumbing ──

export function createCrumbs(): CrumbState {
  const n = CRUMB_POINTS.length;
  return {
    on: false,
    density: 1,
    active: new Array(n).fill(false),
    got: new Array(n).fill(false),
    pop: new Array(n).fill(0),
    total: 0,
    collected: 0,
    falls: 0,
    confidence: -1,
    jump: -1,
    devSum: 0,
    devN: 0,
    plat: 0,
    prevGrounded: true,
    combo: 0,
    lastGrab: -9,
    summit: false,
  };
}

/** Which breadcrumbs of a jump's `count` exist at a density (evenly thinned). */
export function crumbKept(k: number, density: number): boolean {
  return Math.floor((k + 1) * density + 1e-9) > Math.floor(k * density + 1e-9);
}

export function stepCrumbs(st: CrumbState, a: { dt: number; time: number; on: boolean; density: number; p: PlayerState }): { grabbed: { x: number; y: number; combo: number }[]; summit: boolean } {
  const { p, dt } = a;
  st.on = a.on;
  st.density = a.density;
  let total = 0;
  let collected = 0;
  for (let i = 0; i < CRUMB_POINTS.length; i++) {
    const act = a.on && crumbKept(CRUMB_POINTS[i].k, a.density);
    st.active[i] = act;
    if (act) {
      total += 1;
      if (st.got[i]) collected += 1;
    }
    st.pop[i] = Math.max(0, st.pop[i] - dt * 3.2);
  }
  st.total = total;
  st.collected = collected;
  const cx = p.x + p.w / 2;
  const feet = p.y + p.h;
  // Platform tracking + arc-match scoring
  if (p.grounded) {
    let k = -1;
    for (let i = 0; i < CRUMB_PLATS.length; i++) {
      const pl = CRUMB_PLATS[i];
      if (Math.abs(feet - pl.y) < 3 && cx > pl.x - 6 && cx < pl.x + pl.w + 6) k = i;
    }
    if (k >= 0 && k !== st.plat) {
      st.plat = k;
      for (let i = 0; i < CRUMB_POINTS.length; i++) if (CRUMB_POINTS[i].jump >= k) st.got[i] = false;
    }
    if (!st.prevGrounded && st.devN > 6) {
      st.confidence = w12Clamp(1 - st.devSum / st.devN / 34, 0, 1);
    }
    st.devSum = 0;
    st.devN = 0;
    st.jump = -1;
  } else {
    if (st.prevGrounded && st.plat < CRUMB_JUMPS.length) st.jump = st.plat;
    if (st.jump >= 0) {
      const j = CRUMB_JUMPS[st.jump];
      const yi = crumbArcY(j, cx);
      if (yi !== null) {
        st.devSum += Math.min(80, Math.abs(feet - yi));
        st.devN += 1;
      }
    }
  }
  st.prevGrounded = p.grounded;
  const grabbed: { x: number; y: number; combo: number }[] = [];
  if (a.on) {
    const py = p.y + p.h / 2;
    for (let i = 0; i < CRUMB_POINTS.length; i++) {
      if (!st.active[i] || st.got[i]) continue;
      const c = CRUMB_POINTS[i];
      if (Math.hypot(c.x - cx, c.y - py) < 24) {
        st.got[i] = true;
        st.pop[i] = 1;
        st.combo = a.time - st.lastGrab < 0.4 ? st.combo + 1 : 1;
        st.lastGrab = a.time;
        grabbed.push({ x: c.x, y: c.y, combo: st.combo });
      }
    }
  }
  let summit = false;
  if (!st.summit && st.plat === CRUMB_PLATS.length - 1) {
    st.summit = true;
    summit = true;
  }
  return { grabbed, summit };
}

// ── Landmarks ──

export function createLandmark(): LandmarkState {
  return { on: false, scale: 1.1, distM: 0, clear: true, angDeg: 0, spireX: 0, spireTopY: 0, spireH: 0, blocker: -1 };
}

/** Citadel angular prominence (deg) from the player's true distance — also drives the drawn size. */
export function lmAngle(distPx: number, scale: number): number {
  return (Math.atan2(LM_SPIRE_REAL_H * scale, distPx + 300) * 180) / Math.PI;
}
export const lmDrawH = (angDeg: number) => Math.min(430, 8.2 * angDeg);

/** Where the spire is drawn in world space for a camera at camX (screen-locked, very slow parallax). */
export function lmSpireAnchor(camX: number, viewW: number) {
  return camX + viewW * 0.86 - camX * 0.03;
}

/** Segment-vs-wall test: ray from (ex, ey) to (tx, ty). Returns the blocking wall index or -1. */
export function lmRayBlocker(ex: number, ey: number, tx: number, ty: number): number {
  for (let i = 0; i < LM_WALLS.length; i++) {
    const w = LM_WALLS[i];
    if (w.x + w.w < ex || w.x > tx) continue;
    const xa = Math.max(w.x, ex);
    const xb = w.x + w.w;
    const slope = (ty - ey) / (tx - ex || 1);
    const ya = ey + slope * (xa - ex);
    const yb = ey + slope * (xb - ex);
    const floor = lmFloorAt(w.x);
    const inWin = (y: number) => y > w.winY0 && y < w.winY1;
    const inDoor = (y: number) => y > floor - LM_DOOR_H && y < floor;
    const open = (inWin(ya) && inWin(yb)) || (inDoor(ya) && inDoor(yb));
    // the wall is solid from the sky down to the terrace floor, apart from the window and the doorway
    if (!open) return i;
  }
  return -1;
}

export function stepLandmark(st: LandmarkState, a: { on: boolean; scale: number; p: PlayerState; camX: number; viewW: number }) {
  const { p } = a;
  st.on = a.on;
  st.scale = a.scale;
  const cx = p.x + p.w / 2;
  const distPx = Math.max(0, LM_CITADEL_X - cx);
  st.distM = distPx / LM_PX_PER_M;
  st.angDeg = lmAngle(distPx, a.scale);
  st.spireH = lmDrawH(st.angDeg);
  st.spireX = lmSpireAnchor(a.camX, a.viewW);
  st.spireTopY = LM_HORIZON_Y - st.spireH + 12;
  if (!a.on) {
    st.clear = true;
    st.blocker = -1;
    return;
  }
  const ex = cx;
  const ey = p.y + 8;
  st.blocker = st.spireX > ex ? lmRayBlocker(ex, ey, st.spireX, st.spireTopY) : -1;
  st.clear = st.blocker < 0;
}

// ── Teach by Doing ──

export function createTeach(): TeachState {
  return { on: false, scaffold: 1, modalDismissed: false, modalOpen: true, mastered: [false, false, false], checkpoint: 70, hazX0: 0, hazW: 44, deaths: 0, flash: 0, masterFlash: [0, 0, 0] };
}

export const teachHazW = (s: number) => 44 + (1 - s) * 90;
export const teachHazX0 = (s: number) => TEACH_CRYSTAL3.x - TEACH_HAZ_GAP - teachHazW(s);

export function stepTeach(st: TeachState, a: { dt: number; on: boolean; scaffoldParam: number; cx: number; feet: number; grounded: boolean; crystal2Broken: boolean; crystal3Broken: boolean }): { mastered: number } {
  st.on = a.on;
  st.scaffold = a.on ? a.scaffoldParam : 0;
  st.modalOpen = !a.on && !st.modalDismissed;
  st.hazW = teachHazW(st.scaffold);
  st.hazX0 = teachHazX0(st.scaffold);
  st.flash = Math.max(0, st.flash - a.dt * 2);
  for (let i = 0; i < 3; i++) st.masterFlash[i] = Math.max(0, st.masterFlash[i] - a.dt * 1.2);
  if (a.cx > 740 && st.checkpoint < 740) st.checkpoint = 740;
  if (a.cx > 1160 && st.checkpoint < 1160) st.checkpoint = 1160;
  let newly = 0;
  const m = (i: 0 | 1 | 2, ok: boolean) => {
    if (ok && !st.mastered[i]) {
      st.mastered[i] = true;
      st.masterFlash[i] = 1;
      newly = i + 1;
    }
  };
  m(0, a.grounded && a.cx > TEACH_PIT.x + TEACH_PIT.w + 24 && a.feet <= 421);
  m(1, a.crystal2Broken);
  m(2, a.crystal3Broken && a.cx > TEACH_CRYSTAL3.x + 60 && a.grounded);
  return { mastered: newly };
}

// ── Diegetic UI ──

export function createDiegetic(): DiegeticState {
  return { on: false, glow: 1, pips: DIEG_MAX_PIPS, overcharge: 0, dashT: 0, dashVx: 0, dashCd: 0, prevAtk: 0, strikes: 0, dashes: 0, shocks: 0, shockT: 0, dry: 0, eyeTravel: 0, regenFlash: 0, dummyHits: 0 };
}

export const DIEG_REGEN_S = 1.15;

/** Straight-line eye shift (view px) from the hero to the corner HUD. */
export function dieEyeShift(p: PlayerState, camX: number, camY: number): number {
  const hx = p.x + p.w / 2 - camX;
  const hy = p.y + p.h / 2 - camY;
  return Math.hypot(hx - DIEG_CORNER.x, hy - DIEG_CORNER.y);
}


// ───────────────────────── Wave 14 ─────────────────────────

const w14Clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const w14Smooth = (e0: number, e1: number, x: number) => {
  const t = w14Clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const w14Overlap = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
  ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

// ── Player Agency ──

export function createAgency(): AgencyState {
  return {
    on: false,
    openness: 0,
    upperGap: 0,
    lowerGap: 0,
    routes: 1,
    chosen: 'NONE',
    live: 'NONE',
    taken: { HIGH: 0, MID: 0, LOW: 0 },
    cleared: false,
    clears: 0,
    flash: 0,
    resetTimer: 0,
    prevCx: 0,
  };
}

export function agencyLive(cx: number, feet: number): AgencyRoute {
  if (cx >= 440 && cx < AGENCY_WALL_X + AGENCY_WALL_W && feet < 260) return 'HIGH';
  if (cx >= 760 && cx < 1160 && feet >= 470) return 'LOW';
  if (cx >= 760 && cx < 1160 && feet >= 300 && feet < 400) return 'MID';
  return 'NONE';
}

export function stepAgency(st: AgencyState, a: { dt: number; on: boolean; openness: number; p: PlayerState; plats: Platform[] }): { cleared: boolean } {
  const { p, dt, plats } = a;
  st.on = a.on;
  // OFF = Railroaded: both side approaches stay sealed; ON scales the seals open with Route Openness
  const o = a.on ? w14Clamp(a.openness, 0, 1) : 0;
  st.openness = o;
  st.upperGap = AGENCY_UPPER_MAX_GAP * o;
  st.lowerGap = AGENCY_LOWER_MAX_GAP * o;
  st.routes = 1 + (st.upperGap >= AGENCY_FIT_GAP ? 1 : 0) + (st.lowerGap >= AGENCY_FIT_GAP ? 1 : 0);
  st.flash = Math.max(0, st.flash - dt * 1.4);

  const up = plats.find((pl) => pl.tag === 'ag-upper');
  if (up) {
    const h = AGENCY_WALL_TOP + 400 - st.upperGap;
    if (h <= up.h || !w14Overlap(p.x, p.y, p.w, p.h, up.x, up.y, up.w, h)) up.h = h;
  }
  const lo = plats.find((pl) => pl.tag === 'ag-lower');
  if (lo) {
    const h = AGENCY_LOWER_MAX_GAP - st.lowerGap;
    if (h < 1) {
      lo.x = -5000;
      lo.h = 0;
    } else if (h <= lo.h || !w14Overlap(p.x, p.y, p.w, p.h, AGENCY_WALL_X, AGENCY_LOW_Y0, AGENCY_WALL_W, h)) {
      lo.x = AGENCY_WALL_X;
      lo.y = AGENCY_LOW_Y0;
      lo.h = h;
    }
  }

  const cx = p.x + p.w / 2;
  const feet = p.y + p.h;
  st.live = agencyLive(cx, feet);
  const mid = AGENCY_WALL_X + AGENCY_WALL_W / 2;
  if (st.prevCx > 0 && st.prevCx < mid && cx >= mid && !st.cleared && st.chosen === 'NONE') {
    const r: AgencyRoute = feet < 200 ? 'HIGH' : feet < 420 ? 'MID' : 'LOW';
    st.chosen = r;
    st.taken[r] += 1;
  }
  if (st.prevCx >= mid && cx < mid && !st.cleared) st.chosen = 'NONE';
  st.prevCx = cx;

  let cleared = false;
  const v = AGENCY_VAULT;
  if (!st.cleared && cx > v.x && cx < v.x + v.w && feet >= v.y) {
    st.cleared = true;
    st.clears += 1;
    st.flash = 1;
    st.resetTimer = 3;
    cleared = true;
  }
  return { cleared };
}

// ── Player Expression ──

export function createExpression(): ExpressionState {
  return {
    on: false,
    bonus: 1,
    buffer: [],
    lastMove: null,
    repeat: 0,
    meter: 0,
    rank: 'D',
    unique: 0,
    mult: 1,
    score: 0,
    moves: 0,
    idle: 0,
    prevAtk: 0,
    prevSpring: 0,
    dashT: 0,
    dashVx: 0,
    dashCd: 0,
    spinT: 0,
    popup: null,
    targetCd: new Array(EXPR_TARGETS.length).fill(0),
    ringCd: new Array(EXPR_RINGS.length).fill(0),
    trail: [],
    maxRank: 0,
  };
}

export function exprRankOf(meter: number): ExprRank {
  let r = 0;
  for (let i = 0; i < EXPR_RANK_AT.length; i++) if (meter >= EXPR_RANK_AT[i]) r = i;
  return EXPR_RANKS[r];
}

/** Style multiplier from the live ring buffer: distinct moves raise it, an immediate repeat taxes it. */
export function exprMultOf(buffer: ExprMove[], repeat: number, bonus: number): number {
  const unique = new Set(buffer).size;
  const base = 1 + bonus * 0.5 * Math.max(0, unique - 1);
  const stale = repeat >= 1 ? Math.max(0.25, 1 - 0.3 * Math.min(3, repeat)) : 1;
  return Math.max(0.25, base * stale);
}

/** Registers one performed move; returns the points awarded. */
export function exprRegister(st: ExpressionState, move: ExprMove, connected: boolean): number {
  const prev = st.lastMove;
  const inLast2 = st.buffer.slice(-2).includes(move);
  st.buffer.push(move);
  if (st.buffer.length > EXPR_BUFFER) st.buffer.shift();
  st.repeat = prev === move ? st.repeat + 1 : 0;
  st.lastMove = move;
  st.moves += 1;
  st.idle = 0;
  st.unique = new Set(st.buffer).size;
  const hitMul = connected ? 1.5 : 1;
  let pts: number;
  if (!st.on) {
    // Spam Optimal: every move is worth exactly the same
    st.mult = 1;
    st.meter = 0;
    st.rank = 'D';
    pts = Math.round(100 * hitMul);
  } else {
    const b = st.bonus;
    const stale = st.repeat >= 1;
    if (stale) st.meter -= 14 * Math.min(1, b * 2);
    else if (inLast2) st.meter += 6 * b;
    else st.meter += 18 * b;
    st.meter = w14Clamp(st.meter, 0, 100);
    st.rank = exprRankOf(st.meter);
    st.maxRank = Math.max(st.maxRank, EXPR_RANKS.indexOf(st.rank));
    st.mult = exprMultOf(st.buffer, st.repeat, b);
    pts = Math.round(100 * st.mult * hitMul);
  }
  st.score += pts;
  st.popup = { text: `${move} +${pts}${st.on ? ` ×${st.mult.toFixed(1)}` : ''}`, color: st.on ? EXPR_MOVE_COLOR[move] : 'rgba(255,255,255,0.7)', age: 0 };
  return pts;
}

export function exprBonusPoints(st: ExpressionState, base: number): number {
  const pts = Math.round(base * (st.on ? st.mult : 1));
  st.score += pts;
  if (st.on) {
    st.meter = w14Clamp(st.meter + 3 * st.bonus, 0, 100);
    st.rank = exprRankOf(st.meter);
    st.maxRank = Math.max(st.maxRank, EXPR_RANKS.indexOf(st.rank));
  }
  return pts;
}

export function exprTick(st: ExpressionState, dt: number, on: boolean, bonus: number) {
  st.on = on;
  st.bonus = bonus;
  st.idle += dt;
  if (st.popup) {
    st.popup.age += dt;
    if (st.popup.age > 1.1) st.popup = null;
  }
  if (!on) {
    st.meter = 0;
    st.rank = 'D';
    st.mult = 1;
  } else {
    if (st.idle > 1.6) st.meter = Math.max(0, st.meter - 7 * dt);
    st.rank = exprRankOf(st.meter);
    st.mult = exprMultOf(st.buffer, st.idle < 1.6 ? st.repeat : 0, bonus);
  }
  if (st.idle > 3 && st.buffer.length > 0) {
    st.buffer.length = 0;
    st.repeat = 0;
    st.lastMove = null;
  }
  st.unique = new Set(st.buffer).size;
  st.dashCd = Math.max(0, st.dashCd - dt);
  st.spinT = Math.max(0, st.spinT - dt);
  for (let i = 0; i < st.targetCd.length; i++) st.targetCd[i] = Math.max(0, st.targetCd[i] - dt);
  for (let i = 0; i < st.ringCd.length; i++) st.ringCd[i] = Math.max(0, st.ringCd[i] - dt);
  for (const t of st.trail) t.age += dt;
  while (st.trail.length > 0 && st.trail[0].age > 0.7) st.trail.shift();
}

// ── POI Density ──

export function createPoi(): PoiState {
  return {
    on: false,
    spacing: 420,
    pois: [],
    discovered: 0,
    gaps: [],
    runT: 0,
    lastFoundT: 0,
    speed: POI_DESIGN_SPEED,
    nextDx: -1,
    nextVisible: false,
    nextKind: null,
    pacing: 'SPARSE',
    secPerPoi: 0,
    finished: false,
    prevAtk: 0,
    started: false,
    foundXs: [],
    layoutSpacing: 0,
  };
}

export function poiPacingOf(spacing: number): { pacing: PoiPacing; sec: number } {
  const sec = spacing / POI_DESIGN_SPEED;
  return { pacing: sec < 1.6 ? 'CROWDED' : sec > 3.6 ? 'SPARSE' : 'IDEAL', sec };
}

export function poiLayout(spacing: number): number[] {
  const xs: number[] = [];
  for (let x = POI_START_X; x <= POI_WORLD_W - 140 && xs.length < POI_MAX; x += spacing) xs.push(Math.round(x));
  return xs;
}

export function stepPoi(
  st: PoiState,
  a: { dt: number; on: boolean; spacing: number; p: PlayerState; camX: number; viewW: number; atkStart: boolean; plats: Platform[] }
): { found: PoiItem[]; broke: PoiItem[]; goal: boolean } {
  const { p, dt } = a;
  st.on = a.on;
  st.spacing = a.spacing;
  const cx = p.x + p.w / 2;
  const found: PoiItem[] = [];
  const broke: PoiItem[] = [];
  if (!a.on) {
    st.pois = [];
    st.layoutSpacing = 0;
  } else if (st.layoutSpacing !== a.spacing) {
    st.layoutSpacing = a.spacing;
    st.pois = poiLayout(a.spacing).map((x, i) => ({
      x,
      kind: POI_KINDS[i % POI_KINDS.length],
      found: st.foundXs.some((fx) => Math.abs(fx - x) < 80),
      pulse: 0,
      broken: false,
    }));
  }
  const pacing = poiPacingOf(a.spacing);
  st.pacing = a.on ? pacing.pacing : 'SPARSE';
  st.secPerPoi = a.on ? pacing.sec : 0;

  if (Math.abs(p.vx) > 5) st.started = true;
  if (st.started && !st.finished) st.runT += dt;
  if (Math.abs(p.vx) > 20) st.speed += (Math.abs(p.vx) - st.speed) * (1 - Math.exp(-3 * dt));

  for (const poi of st.pois) {
    poi.pulse = Math.max(0, poi.pulse - dt * 1.3);
    if (poi.kind === 'RELIC' && !poi.broken) {
      const hitX = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      if (a.atkStart && w14Overlap(hitX, p.y - 2, 46, p.h + 4, poi.x - 22, 372, 44, 48)) {
        poi.broken = true;
        broke.push(poi);
      }
    }
    if (!poi.found && Math.abs(cx - poi.x) <= 105) {
      poi.found = true;
      poi.pulse = 1;
      st.discovered += 1;
      st.foundXs.push(poi.x);
      st.gaps.push(Math.max(0.1, st.runT - st.lastFoundT));
      st.lastFoundT = st.runT;
      found.push(poi);
    }
  }

  // next undiscovered POI ahead of the hero
  let next: PoiItem | null = null;
  for (const poi of st.pois) if (!poi.found && poi.x >= cx - 105 && (!next || poi.x < next.x)) next = poi;
  st.nextDx = next ? Math.max(0, next.x - cx) : -1;
  st.nextVisible = !!next && next.x > a.camX && next.x < a.camX + a.viewW;
  st.nextKind = next ? next.kind : null;

  // Spring Vista pads + lookout ledges follow the layout
  const pads = a.plats.filter((pl) => pl.tag === 'poi-spring');
  const ledges = a.plats.filter((pl) => pl.tag === 'poi-vista');
  const vistas = st.pois.filter((q) => q.kind === 'VISTA');
  for (let i = 0; i < pads.length; i++) {
    const v = vistas[i];
    if (v) {
      pads[i].x = v.x - 50;
      ledges[i].x = v.x + 40;
    } else {
      pads[i].x = -5000;
      ledges[i].x = -5000;
    }
  }

  let goal = false;
  if (!st.finished && cx > POI_GOAL_X) {
    st.finished = true;
    goal = true;
  }
  return { found, broke, goal };
}

// ── Collections / Completionism ──

export function createCollect(): CollectState {
  return {
    on: false,
    hint: 0.75,
    got: new Array(COL_COUNT).fill(false),
    pop: new Array(COL_COUNT).fill(0),
    collected: 0,
    lastSlot: -1,
    slotFlash: 0,
    completeT: 0,
    completed: false,
    nearest: 0,
    glintT: 0,
  };
}

export function stepCollect(st: CollectState, a: { dt: number; on: boolean; hint: number; p: PlayerState }): { grabbed: number[]; complete: boolean } {
  const { p, dt } = a;
  st.on = a.on;
  st.hint = a.hint;
  st.glintT += dt;
  st.slotFlash = Math.max(0, st.slotFlash - dt * 1.8);
  st.completeT = Math.max(0, st.completeT - dt);
  for (let i = 0; i < st.pop.length; i++) st.pop[i] = Math.max(0, st.pop[i] - dt * 1.6);
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const grabbed: number[] = [];
  for (let i = 0; i < COL_COUNT; i++) {
    if (st.got[i]) continue;
    const r = COL_RELICS[i];
    if (Math.abs(cx - r.x) < 26 && Math.abs(cy - r.y) < 34) {
      st.got[i] = true;
      st.collected += 1;
      st.pop[i] = 1;
      st.lastSlot = i;
      st.slotFlash = 1;
      grabbed.push(i);
    }
  }
  let best = -1;
  let bd = Infinity;
  for (let i = 0; i < COL_COUNT; i++) {
    if (st.got[i]) continue;
    const d = Math.hypot(COL_RELICS[i].x - cx, COL_RELICS[i].y - cy);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  st.nearest = best;
  let complete = false;
  if (st.collected >= COL_COUNT && !st.completed) {
    st.completed = true;
    st.completeT = 3.4;
    complete = true;
  }
  return { grabbed, complete };
}

// ── Day / Night Rhythm ──

export function createRhythm(): RhythmState {
  return {
    on: false,
    hour: 12,
    clock: 5,
    speed: 1,
    w: { DAWN: 0, DAY: 1, DUSK: 0, NIGHT: 0 },
    phase: 'DAY',
    night: 0,
    lantern: 0,
    market: 0,
    birds: 0,
    crystalGot: new Array(RHY_LEDGES.length).fill(false),
    crystals: 0,
    crystalPop: new Array(RHY_LEDGES.length).fill(0),
    prevNight: false,
  };
}

/** Phase weights for an hour of the day: full inside a window, cross-fading over the hour either side of its edges. */
export function rhyWeights(hour: number): { DAWN: number; DAY: number; DUSK: number; NIGHT: number } {
  const out = { DAWN: 0, DAY: 0, DUSK: 0, NIGHT: 0 };
  let sum = 0;
  for (const win of RHY_WINDOWS) {
    let d = Infinity;
    for (const h of [hour, hour + 24]) {
      const dd = h < win.from ? win.from - h : h > win.to ? h - win.to : 0;
      d = Math.min(d, dd);
    }
    const w = Math.max(0, 1 - d / 1);
    out[win.phase] = w;
    sum += w;
  }
  if (sum > 0) for (const k of Object.keys(out) as RhyPhase[]) out[k] /= sum;
  return out;
}

export function rhyPhaseOf(hour: number): RhyPhase {
  if (hour >= 5 && hour < 8) return 'DAWN';
  if (hour >= 8 && hour < 17) return 'DAY';
  if (hour >= 17 && hour < 20) return 'DUSK';
  return 'NIGHT';
}

export function rhyClock(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function rhyCrystalPos(i: number): { x: number; y: number } {
  const l = RHY_LEDGES[i];
  return { x: l.x + l.w / 2, y: l.y - 28 };
}

export function stepRhythm(st: RhythmState, a: { dt: number; on: boolean; speed: number; p: PlayerState; plats: Platform[] }): { grabbed: number[] } {
  const { p, dt } = a;
  st.on = a.on;
  st.speed = a.speed;
  if (a.on) st.clock = (st.clock + (dt * 24 * a.speed) / 18) % 24;
  st.hour = a.on ? st.clock : 12;
  st.w = a.on ? rhyWeights(st.hour) : { DAWN: 0, DAY: 1, DUSK: 0, NIGHT: 0 };
  st.phase = a.on ? rhyPhaseOf(st.hour) : 'DAY';
  st.night = a.on ? st.w.NIGHT : 0;
  st.lantern = a.on ? w14Clamp(st.w.DUSK * 0.9 + st.w.NIGHT + st.w.DAWN * 0.3, 0, 1) : 0;
  st.market = a.on ? st.w.DAY : 0;
  st.birds = a.on ? st.w.DAWN : 0;
  const isNight = st.night > 0.5;
  for (const pl of a.plats) {
    if (pl.tag !== 'rh-moon' || pl.homeX === undefined) continue;
    if (isNight) pl.x = pl.homeX;
    else if (pl.x >= 0) pl.x = -5000;
  }
  for (let i = 0; i < st.crystalPop.length; i++) st.crystalPop[i] = Math.max(0, st.crystalPop[i] - dt * 1.6);
  if (st.night < 0.05) for (let i = 0; i < st.crystalGot.length; i++) st.crystalGot[i] = false;
  const grabbed: number[] = [];
  if (st.night > 0.45) {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    for (let i = 0; i < st.crystalGot.length; i++) {
      if (st.crystalGot[i]) continue;
      const c = rhyCrystalPos(i);
      if (Math.abs(cx - c.x) < 28 && Math.abs(cy - c.y) < 34) {
        st.crystalGot[i] = true;
        st.crystals += 1;
        st.crystalPop[i] = 1;
        grabbed.push(i);
      }
    }
  }
  st.prevNight = isNight;
  return { grabbed };
}


// ───────────────────────── Wave 15 · World 01 finale ─────────────────────────

// ── Intrinsic vs Extrinsic Motivation ──

export function createMotive(): MotiveState {
  return {
    on: false,
    richness: 1,
    padsOn: 0,
    ledgesOn: 0,
    ringsOn: 0,
    ringGot: new Array(IM_RINGS.length).fill(false),
    ringPop: new Array(IM_RINGS.length).fill(0),
    tricks: 0,
    chain: 0,
    chainT: 0,
    airTrick: false,
    intrinsic: 0,
    extrinsic: 0,
    engagement: 0,
    playT: 0,
    taskT: 0,
    jumps: 0,
    markerGot: new Array(IM_MARKERS.length).fill(false),
    markers: 0,
    xp: 0,
    taskFlash: 0,
    prevSpring: 0,
  };
}

/** A ring is alive when it is within the richness budget and its supporting pad / ledge is active. */
export function imRingAlive(st: MotiveState, i: number): boolean {
  if (!st.on || i >= st.ringsOn) return false;
  if (i < 6) return i % 2 === 0 ? Math.floor(i / 2) < st.padsOn : Math.floor(i / 2) < st.ledgesOn;
  return true;
}

export function stepMotive(
  st: MotiveState,
  a: { dt: number; on: boolean; richness: number; p: PlayerState; plats: Platform[]; spring: number; jumped: boolean; struck: boolean }
): { bounced: boolean; landed: boolean; rings: number[]; task: boolean } {
  const { p, dt } = a;
  st.on = a.on;
  st.richness = a.richness;
  const r = a.on ? a.richness : 0;
  st.padsOn = Math.ceil(r * IM_PADS.length - 1e-6);
  st.ledgesOn = Math.ceil(r * IM_LEDGES.length - 1e-6);
  st.ringsOn = Math.ceil(r * IM_RINGS.length - 1e-6);
  for (const pl of a.plats) {
    if (!pl.tag || pl.homeX === undefined) continue;
    const isPad = pl.tag.startsWith('im-pad-');
    if (!isPad && !pl.tag.startsWith('im-ledge-')) continue;
    const idx = Number(pl.tag.split('-')[2]);
    const live = idx < (isPad ? st.padsOn : st.ledgesOn);
    pl.x = live ? pl.homeX : -5000;
  }
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const bounced = a.spring > st.prevSpring;
  st.prevSpring = a.spring;
  let landed = false;
  const rings: number[] = [];
  st.taskFlash = Math.max(0, st.taskFlash - dt * 1.8);
  for (let i = 0; i < st.ringPop.length; i++) st.ringPop[i] = Math.max(0, st.ringPop[i] - dt * 1.6);
  st.chainT = Math.max(0, st.chainT - dt);
  if (st.chainT <= 0) st.chain = 0;
  let task = false;
  if (a.on) {
    if (bounced) {
      st.airTrick = true;
      st.intrinsic += 0.2;
      st.chain += 1;
      st.chainT = 3;
    } else if (st.airTrick && p.grounded) {
      st.airTrick = false;
      st.tricks += 1;
      st.chain += 1;
      st.chainT = 3;
      st.intrinsic += 0.14;
      landed = true;
    }
    if (a.struck && !p.grounded && st.airTrick) st.intrinsic += 0.06;
    if (!p.grounded) st.intrinsic += dt * 0.12 * a.richness;
    for (let i = 0; i < IM_RINGS.length; i++) {
      if (st.ringGot[i] && Math.abs(cx - IM_RINGS[i].x) > 520) st.ringGot[i] = false;
      if (st.ringGot[i] || !imRingAlive(st, i)) continue;
      if (Math.abs(cx - IM_RINGS[i].x) < 30 && Math.abs(cy - IM_RINGS[i].y) < 34) {
        st.ringGot[i] = true;
        st.ringPop[i] = 1;
        st.tricks += 1;
        st.chain += 1;
        st.chainT = 3;
        st.intrinsic += 0.24;
        rings.push(i);
      }
    }
    if (!p.grounded || Math.abs(p.vx) > 40) st.playT += dt;
    st.jumps = 0;
    st.markers = 0;
    st.markerGot.fill(false);
  } else {
    st.airTrick = false;
    st.chain = 0;
    st.taskT += dt;
    if (a.jumped) {
      st.jumps += 1;
      st.extrinsic += 0.05;
    }
    for (let i = 0; i < IM_MARKERS.length; i++) {
      if (st.markerGot[i]) continue;
      if (p.grounded && Math.abs(cx - IM_MARKERS[i]) < 26) {
        st.markerGot[i] = true;
        st.markers += 1;
        st.extrinsic += 0.05;
      }
    }
    if (st.jumps >= IM_TASK_JUMPS) {
      st.jumps = 0;
      st.xp += 5;
      st.extrinsic += 0.3;
      st.taskFlash = 1;
      task = true;
    }
    if (st.markers >= IM_TASK_MARKERS) {
      st.markers = 0;
      st.markerGot.fill(false);
      st.xp += 5;
      st.extrinsic += 0.3;
      st.taskFlash = 1;
      task = true;
    }
  }
  st.intrinsic = w14Clamp(st.intrinsic - dt * 0.1, 0, 1);
  st.extrinsic = w14Clamp(st.extrinsic - dt * 0.28, 0, 1);
  st.engagement = Math.round(100 * w14Clamp(st.intrinsic * 0.92 + st.extrinsic * 0.4, 0, 1));
  return { bounced, landed, rings, task };
}

// ── Onboarding / FTUE ──

export function createFtue(): FtueState {
  return {
    on: false,
    polish: 1,
    popup: 0,
    introLeft: -1,
    startX: 70,
    moved: false,
    jumped: false,
    struck: false,
    goal: false,
    funAt: -1,
    friction: 0,
    deaths: 0,
    crystalGot: new Array(FT_CRYSTALS.length).fill(false),
    crystalPop: new Array(FT_CRYSTALS.length).fill(0),
    pMove: 0,
    pJump: 0,
    pStrike: 0,
    flash: 0,
  };
}

export function ftStep(st: FtueState): number {
  return st.goal ? 4 : Math.min(4, 1 + (st.moved ? 1 : 0) + (st.jumped ? 1 : 0) + (st.struck ? 1 : 0));
}

export function ftFunSeconds(st: FtueState, time: number): number {
  return st.funAt >= 0 ? st.funAt : time;
}

export function stepFtue(
  st: FtueState,
  a: { dt: number; time: number; on: boolean; polish: number; p: PlayerState }
): { shattered: number[]; died: boolean; goal: boolean } {
  const { p, dt } = a;
  st.on = a.on;
  st.polish = a.polish;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  st.flash = Math.max(0, st.flash - dt * 2);
  for (let i = 0; i < st.crystalPop.length; i++) st.crystalPop[i] = Math.max(0, st.crystalPop[i] - dt * 1.6);
  if (Math.abs(p.x - st.startX) > 60) st.moved = true;
  if (p.grounded && Math.abs(p.y + p.h - FT_LEDGE.y) < 3 && cx > FT_LEDGE.x && cx < FT_LEDGE.x + FT_LEDGE.w) st.jumped = true;
  const shattered: number[] = [];
  if (p.attackTimer > 0) {
    const hx0 = p.facing === 1 ? p.x + p.w - 4 : p.x - 64;
    const hx1 = hx0 + 68;
    for (let i = 0; i < FT_CRYSTALS.length; i++) {
      if (st.crystalGot[i]) continue;
      const c = FT_CRYSTALS[i];
      if (c.x > hx0 && c.x < hx1 && Math.abs(cy - c.y) < 56) {
        st.crystalGot[i] = true;
        st.crystalPop[i] = 1;
        st.struck = true;
        shattered.push(i);
      }
    }
  }
  let goal = false;
  if (!st.goal && cx >= FT_GOAL_X - 24) {
    st.goal = true;
    st.flash = 1;
    goal = true;
  }
  if (st.funAt < 0 && (st.jumped || st.struck)) st.funAt = a.time;
  // Diegetic micro-prompts: appear exactly where the verb is needed, fade the moment it is learned
  const vis = a.on && a.polish > 0.02 ? 0.25 + 0.75 * a.polish : 0;
  const tMove = vis * (!st.moved ? 1 : 0);
  const tJump = vis * (st.moved && !st.jumped && cx > FT_LEDGE.x - 240 ? 1 : 0);
  const tStrike = vis * (!st.struck && cx > FT_CRYSTALS[0].x - 280 ? 1 : 0);
  const k = Math.min(1, dt * 6);
  st.pMove += (tMove - st.pMove) * k;
  st.pJump += (tJump - st.pJump) * k;
  st.pStrike += (tStrike - st.pStrike) * k;
  // OFF baseline: the punishing spike strip right after the popups
  let died = false;
  if (!a.on && cx > FT_PIT.x && cx < FT_PIT.x + FT_PIT.w && p.y + p.h >= FT_FLOOR_Y - 6) {
    died = true;
    st.deaths += 1;
    st.friction += 1;
  }
  return { shattered, died, goal };
}

// ── Social Presence ──

const SP_WP: Vec2[] = [
  { x: 70, y: 400 },
  ...SP_LEDGES.map((l) => ({ x: l.x + l.w / 2, y: l.y - 20 })),
  { x: 1600, y: 400 },
];

/** Deterministic asynchronous "recorded traveller": hops waypoint to waypoint, resting on each, ping-ponging the climb. */
export function spGhostPos(i: number, t: number): Vec2 {
  const n = SP_WP.length;
  const cyc = 2 * (n - 1);
  const rate = 0.32 + 0.045 * (i % 3);
  const u = (((t * rate + (i * cyc) / SP_GHOST_MAX) % cyc) + cyc) % cyc;
  const k = Math.floor(u);
  const f = u - k;
  const a = k < n - 1 ? SP_WP[k] : SP_WP[cyc - k];
  const b = k < n - 1 ? SP_WP[k + 1] : SP_WP[cyc - k - 1];
  const s = f < 0.35 ? 0 : (f - 0.35) / 0.65;
  const e = s * s * (3 - 2 * s);
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.sin(s * Math.PI) * 54 };
}

export function createSocial(): SocialState {
  return {
    on: false,
    presence: 1,
    ghostsOn: 0,
    cairnsOn: 0,
    ghosts: Array.from({ length: SP_GHOST_MAX }, () => ({ x: -999, y: -999, vis: false, ping: 0, cool: 0 })),
    ripples: [],
    cairnGot: new Array(SP_CAIRN_MAX).fill(false),
    cairnPop: new Array(SP_CAIRN_MAX).fill(0),
    resonances: 0,
    found: 0,
    chimeCool: 0,
    nearest: -1,
    nearestD: Infinity,
  };
}

export function stepSocial(
  st: SocialState,
  a: { dt: number; time: number; on: boolean; presence: number; p: PlayerState; jumped: boolean; chime: boolean }
): { pings: number; cairns: number[] } {
  const { p, dt } = a;
  st.on = a.on;
  st.presence = a.presence;
  const r = a.on ? a.presence : 0;
  st.ghostsOn = Math.ceil(r * SP_GHOST_MAX - 1e-6);
  st.cairnsOn = Math.ceil(r * SP_CAIRN_MAX - 1e-6);
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  st.chimeCool = Math.max(0, st.chimeCool - dt);
  for (let i = 0; i < SP_CAIRN_MAX; i++) st.cairnPop[i] = Math.max(0, st.cairnPop[i] - dt * 1.4);
  for (const rp of st.ripples) rp.t += dt * 1.3;
  st.ripples = st.ripples.filter((rp) => rp.t < 1);
  let pings = 0;
  st.nearest = -1;
  st.nearestD = Infinity;
  const burst = a.jumped || a.chime;
  for (let i = 0; i < st.ghosts.length; i++) {
    const g = st.ghosts[i];
    g.vis = i < st.ghostsOn;
    g.ping = Math.max(0, g.ping - dt * 1.5);
    g.cool = Math.max(0, g.cool - dt);
    if (!g.vis) continue;
    const pos = spGhostPos(i, a.time);
    g.x = pos.x;
    g.y = pos.y;
    const d = Math.hypot(cx - g.x, cy - g.y);
    if (d < st.nearestD) {
      st.nearestD = d;
      st.nearest = i;
    }
    if (g.cool <= 0 && (d < 90 || (burst && d < 300))) {
      g.cool = d < 90 && !burst ? 2.4 : 0.9;
      g.ping = 1;
      st.resonances += 1;
      st.ripples.push({ x: g.x, y: g.y, t: 0 });
      pings += 1;
    }
  }
  const cairns: number[] = [];
  for (let i = 0; i < st.cairnsOn; i++) {
    if (st.cairnGot[i]) continue;
    const c = SP_CAIRNS[i];
    if (Math.abs(cx - c.x) < 38 && Math.abs(cy - (c.y - 16)) < 40) {
      st.cairnGot[i] = true;
      st.cairnPop[i] = 1;
      st.found += 1;
      st.ripples.push({ x: c.x, y: c.y - 10, t: 0 });
      cairns.push(i);
    }
  }
  return { pings, cairns };
}

// ── Photo Mode ──

export function createPhoto(): PhotoState {
  return { on: false, frozen: false, zoom: 1.4, frame: 0.5, panX: 0, panY: 0, shots: 0, flash: 0, prevP: false, prevDown: false, modeT: 9 };
}

// ── Replayability ──

function rpRng(seed: number) {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rpSeedOf(run: number): number {
  return run <= 1 ? RP_SEED0 : (((RP_SEED0 ^ (run * 0x9e37)) + run * 0x1f3d) & 0xffff) || 0x1;
}

export function rpSeedLabel(seed: number): string {
  return `#${seed.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function rpGenerate(seed: number): RpLayout {
  const rnd = rpRng(seed);
  const ledges: Vec2[] = [];
  let prevY = 330;
  for (let i = 0; i < RP_LEDGE_N; i++) {
    const y = w14Clamp(250 + rnd() * 100, prevY - 70, prevY + 70);
    prevY = w14Clamp(y, 250, 350);
    ledges.push({ x: Math.round(170 + i * 250 + (rnd() - 0.5) * 130), y: Math.round(prevY) });
  }
  const spikes: number[] = [];
  for (let i = 0; i < 3; i++) spikes.push(Math.round(430 + i * 400 + (rnd() - 0.5) * 220));
  const pads: number[] = [];
  for (let i = 0; i < RP_PAD_N; i++) {
    let x = 240 + i * 760 + (rnd() - 0.5) * 240;
    for (const sx of spikes) if (Math.abs(x - sx) < 90) x += 130;
    pads.push(Math.round(x));
  }
  return { ledges, pads, spikes };
}

export function rpLerpLayout(a: RpLayout, b: RpLayout, t: number): RpLayout {
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return {
    ledges: a.ledges.map((l, i) => ({ x: m(l.x, b.ledges[i].x), y: m(l.y, b.ledges[i].y) })),
    pads: a.pads.map((x, i) => m(x, b.pads[i])),
    spikes: a.spikes.map((x, i) => m(x, b.spikes[i])),
  };
}

/** Structural difference vs the Run 1 layout, 0–100%. */
export function rpDiff(l: RpLayout): number {
  let sum = 0;
  let n = 0;
  l.ledges.forEach((v, i) => {
    sum += Math.min(1, Math.abs(v.x - RP_BASE.ledges[i].x) / 160) + Math.min(1, Math.abs(v.y - RP_BASE.ledges[i].y) / 70);
    n += 2;
  });
  l.pads.forEach((x, i) => {
    sum += Math.min(1, Math.abs(x - RP_BASE.pads[i]) / 220);
    n += 1;
  });
  l.spikes.forEach((x, i) => {
    sum += Math.min(1, Math.abs(x - RP_BASE.spikes[i]) / 220);
    n += 1;
  });
  return Math.round((sum / n) * 100);
}

export function rpMutatorOf(seed: number): RpMutator {
  return RP_MUTATORS[Math.floor(rpRng(seed ^ 0x55aa)() * RP_MUTATORS.length)];
}

export function rpShardPos(l: RpLayout): Vec2[] {
  return [...l.ledges.map((v) => ({ x: v.x + 60, y: v.y - 34 })), { x: l.spikes[1], y: RP_FLOOR_Y - 84 }].slice(0, RP_SHARD_N);
}

export function createReplay(): ReplayState {
  return {
    on: false,
    variety: 1,
    run: 1,
    seed: RP_SEED0,
    mutator: 'NONE',
    layout: RP_BASE,
    layoutKey: '',
    diff: 0,
    shardGot: new Array(RP_SHARD_N).fill(false),
    shardPop: new Array(RP_SHARD_N).fill(0),
    shards: 0,
    score: 0,
    deaths: 0,
    runT: 0,
    flash: 0,
    prevSpring: 0,
    prevDown: false,
  };
}

export function rpNewRun(st: ReplayState) {
  st.run += 1;
  st.seed = rpSeedOf(st.run);
  st.shardGot.fill(false);
  st.shards = 0;
  st.runT = 0;
  st.flash = 1;
  st.layoutKey = '';
}

export function stepReplay(
  st: ReplayState,
  a: { dt: number; on: boolean; variety: number; p: PlayerState; plats: Platform[] }
): { died: boolean; portal: boolean; shards: number[] } {
  const { p, dt } = a;
  st.on = a.on;
  st.variety = a.variety;
  const v = a.on ? a.variety : 0;
  const key = `${st.run}|${Math.round(v * 20)}|${a.on ? 1 : 0}`;
  if (key !== st.layoutKey) {
    st.layoutKey = key;
    st.layout = st.run <= 1 ? RP_BASE : rpLerpLayout(RP_BASE, rpGenerate(st.seed), v);
    st.mutator = a.on && v >= 0.2 && st.run > 1 ? rpMutatorOf(st.seed) : 'NONE';
    st.diff = rpDiff(st.layout);
    let li = 0;
    let pi = 0;
    for (const pl of a.plats) {
      if (pl.tag === 'rp-ledge' && li < st.layout.ledges.length) {
        pl.x = st.layout.ledges[li].x;
        pl.y = st.layout.ledges[li].y;
        li += 1;
      } else if (pl.tag === 'rp-pad' && pi < st.layout.pads.length) {
        pl.x = st.layout.pads[pi];
        pi += 1;
      }
    }
  }
  st.runT += dt;
  st.flash = Math.max(0, st.flash - dt * 1.8);
  for (let i = 0; i < st.shardPop.length; i++) st.shardPop[i] = Math.max(0, st.shardPop[i] - dt * 1.6);
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const shards: number[] = [];
  const pos = rpShardPos(st.layout);
  for (let i = 0; i < pos.length; i++) {
    if (st.shardGot[i]) continue;
    if (Math.abs(cx - pos[i].x) < 30 && Math.abs(cy - pos[i].y) < 36) {
      st.shardGot[i] = true;
      st.shardPop[i] = 1;
      st.shards += 1;
      st.score += st.mutator === 'DOUBLE SHARDS' ? 2 : 1;
      shards.push(i);
    }
  }
  let died = false;
  if (p.y + p.h >= RP_FLOOR_Y - 16) {
    for (const sx of st.layout.spikes) {
      if (Math.abs(cx - sx) < 20) died = true;
    }
  }
  if (died) st.deaths += 1;
  const portal = cx >= RP_PORTAL_X - 20;
  return { died, portal, shards };
}
