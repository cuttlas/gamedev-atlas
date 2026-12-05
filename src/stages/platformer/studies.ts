import { soundEngine } from '../../engine/audio';
import {
  HEFT_ANVIL,
  HEFT_FLOOR_Y,
  LOOT_BASE_ODDS,
  RACE_START_X,
  type AnvilState,
  type HeftState,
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
