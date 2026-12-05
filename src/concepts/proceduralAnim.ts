import { PLATFORMER_PHYSICS, definePlatformerConcept, type Vec2, type WorldSnapshot } from '../stages/platformer/api';
import { PROC_ORBS, procOrbAt } from '../stages/platformer/level';
import { RIG_DIM, drawProcRig, type ProcRigPose, type RigLimb } from '../stages/platformer/render';

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface ProcState {
  /** Stride phase φ (rad), integrated from ground speed so footfalls match distance covered. */
  phase: number;
  /** Forward torso lean (rad) — critically-damped follower of a velocity + acceleration target. */
  lean: number;
  prevVx: number;
  /** Smoothed horizontal acceleration (px/s²). */
  ax: number;
  /** 0 = grounded gait … 1 = airborne pose (smoothed). */
  air: number;
  headTilt: number;
  lookX: number;
  lookY: number;
  scarf: Node[];
  antenna: Node[];
  ready: boolean;
  anchorX: number;
  /** Gaze telemetry for X-Ray. */
  gaze: { x: number; y: number; kind: 'ORB' | 'VELOCITY'; orb: number } | null;
  /** Mean spring-node speed (px/s). */
  nodeSpeed: number;
  /** sin(φ) history for the X-Ray scope. */
  hist: number[];
  weight: number;
}

const SCARF_N = 7;
const SCARF_SEG = 4.6;
const ANT_N = 3;
const ANT_SEG = 4.2;
const ORB_RANGE = 380;
/** Gait cycle length (px of ground covered per full stride at φ = 2π). */
const STRIDE_LEN = 92;
const MOVE = PLATFORMER_PHYSICS.moveSpeed;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate-independent follower factor. */
const follow = (k: number, dt: number) => 1 - Math.exp(-k * dt);

function mkNodes(n: number, x: number, y: number): Node[] {
  return Array.from({ length: n }, () => ({ x, y, vx: 0, vy: 0 }));
}

/** Rig anchor points (world) for the current hero position — shared by the solver and the renderer. */
function anchors(world: WorldSnapshot, lift: number, lean: number) {
  const p = world.player;
  const f = p.facing;
  const feetY = p.y + p.h + p.stepVisualY;
  const hipY = feetY - (RIG_DIM.thigh + RIG_DIM.shin) - lift;
  const cx = p.x + p.w / 2;
  // Torso/head rotate about the hip by `lean` (forward-positive in facing space)
  const rot = (lx: number, ly: number) => {
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    return { x: cx + f * (lx * c - ly * s), y: hipY + (lx * s + ly * c) };
  };
  return {
    cx,
    feetY,
    hipY,
    neck: rot(-3, -RIG_DIM.torso + 2),
    head: rot(0, -RIG_DIM.torso - RIG_DIM.headR + 2),
    headTop: rot(0, -RIG_DIM.torso - RIG_DIM.headR * 2 + 1),
  };
}

/** Spring-damper chain: each node chases `parent + rest`, damped, with a distance clamp. */
function stepChain(
  nodes: Node[],
  anchor: Vec2,
  rest: (i: number) => Vec2,
  seg: number,
  K: number,
  zeta: number,
  dt: number
) {
  const C = 2 * zeta * Math.sqrt(K);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const parent = i === 0 ? anchor : nodes[i - 1];
    const r = rest(i);
    n.vx += ((parent.x + r.x - n.x) * K - n.vx * C) * dt;
    n.vy += ((parent.y + r.y - n.y) * K - n.vy * C) * dt;
    n.x += n.vx * dt;
    n.y += n.vy * dt;
    // Keep the chain from over-stretching
    const dx = n.x - parent.x;
    const dy = n.y - parent.y;
    const d = Math.hypot(dx, dy);
    const max = seg * 1.35;
    if (d > max) {
      n.x = parent.x + (dx / d) * max;
      n.y = parent.y + (dy / d) * max;
    }
  }
}

function limb(a: number, bend: number): RigLimb {
  return { a, bend: Math.max(0, bend) };
}

/** Builds the full procedural pose for the current tick state (also used by X-Ray). */
function buildPose(state: ProcState, world: WorldSnapshot): ProcRigPose {
  const p = world.player;
  const W = state.weight;
  const speedN = clamp(Math.abs(p.vx) / MOVE, 0, 1.6);
  const amp = (0.18 + 0.62 * Math.min(1, speedN) + 0.12 * Math.max(0, speedN - 1)) * W;
  const sinF = Math.sin(state.phase);
  const sinB = Math.sin(state.phase + Math.PI);
  const bendOf = (phi: number) => (0.08 + 0.95 * speedN * Math.max(0, Math.cos(phi))) * W;

  // Ground gait
  const g = {
    legF: limb(sinF * amp, bendOf(state.phase)),
    legB: limb(sinB * amp, bendOf(state.phase + Math.PI)),
    armF: limb(sinB * amp * 0.95, (0.45 + 0.5 * speedN) * W),
    armB: limb(sinF * amp * 0.95, (0.45 + 0.5 * speedN) * W),
  };
  // Airborne pose: tucked while rising, extended while falling (blended by vertical speed)
  const u = (clamp(p.vy / 520, -1, 1) + 1) / 2;
  const aw = W;
  const air = {
    legF: limb(lerp(0.75, 0.3, u) * aw, lerp(1.35, 0.35, u) * aw),
    legB: limb(lerp(-0.35, -0.35, u) * aw, lerp(1.0, 0.25, u) * aw),
    armF: limb(lerp(1.2, 0.5, u) * aw, 0.5 * aw),
    armB: limb(lerp(-0.9, -0.5, u) * aw, 0.5 * aw),
  };
  const mix = (a: RigLimb, b: RigLimb): RigLimb => limb(lerp(a.a, b.a, state.air), lerp(a.bend, b.bend, state.air));

  const stridePulse = Math.abs(sinF) * (1.4 + 2.2 * Math.min(1, speedN)) * W * (1 - state.air);
  const breathe = Math.sin(world.time * 2.2) * 0.6 * W * (1 - Math.min(1, speedN * 4)) * (1 - state.air);
  const lift = stridePulse + breathe;
  const f = p.facing;
  const an = anchors(world, lift, state.lean);

  // Spring nodes blend between the rigid stub (W=0) and the simulated position
  const wMix = clamp(W, 0, 1.5);
  const stubS = (i: number): Vec2 => ({ x: an.neck.x - f * (SCARF_SEG * (i + 1)), y: an.neck.y + 1 });
  const scarf = state.scarf.map((n, i) => {
    const s = stubS(i);
    return { x: lerp(s.x, n.x, wMix), y: lerp(s.y, n.y, wMix) };
  });
  const stubA = (i: number): Vec2 => ({ x: an.headTop.x, y: an.headTop.y - ANT_SEG * (i + 1) });
  const antenna = [
    { x: an.headTop.x, y: an.headTop.y + 1 },
    ...state.antenna.map((n, i) => {
      const s = stubA(i);
      return { x: lerp(s.x, n.x, wMix), y: lerp(s.y, n.y, wMix) };
    }),
  ];

  return {
    x: an.cx,
    y: an.feetY,
    facing: f,
    lean: state.lean,
    lift,
    legFront: mix(g.legF, air.legF),
    legBack: mix(g.legB, air.legB),
    armFront: mix(g.armF, air.armF),
    armBack: mix(g.armB, air.armB),
    headTilt: state.headTilt,
    look: { x: state.lookX, y: state.lookY },
    scarf,
    antenna,
  };
}

export const proceduralAnimConcept = definePlatformerConcept<ProcState>({
  id: 'procedural-animation',
  shortName: 'Procedural Anim',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'weight',
      label: 'Motion Weight',
      min: 0,
      max: 200,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The little hero comes alive without a single hand-drawn frame. Run and the torso leans into the sprint, the legs and arms swing in step with exactly how far you have travelled, the head glances at the floating orbs as you pass, and the scarf and antenna lag and whip behind you on springs. Jump and the whole rig tucks on the way up and stretches on the way down. OFF, the same multi-part hero is a rigid mannequin — it slides across the ground bolt upright, legs frozen, head staring ahead, scarf nailed in place.',
    whyItWorks:
      'Procedural animation derives pose from live gameplay state instead of playing back clips. Each channel is a tiny formula on data the sim already has: torso lean is a smoothed function of velocity and acceleration (so braking leans you back); the stride phase φ is integrated from ground speed, dφ = 2π·|vx|/stride-length·dt, so feet never skate; leg and arm angles are sin(φ) with opposite phase and a knee bend on the forward swing; airborne pose is blended from vertical velocity; the head solves a look-at toward the nearest orb (or the velocity vector); and the scarf and antenna are mass-spring-damper chains that chase their parent node. Because everything is continuous in velocity, it blends seamlessly, reacts to any speed (sprint pads!) and costs no art.',
    tryThis:
      'Run along the track OFF, then switch ON and compare. Hit the sprint pads and watch the lean and stride frequency climb; brake hard and watch the lean flip back. Jump and look at the leg tuck, walk under each floating orb and watch the head track it. Drag Motion Weight to 0% (identical to OFF) and up to 200% for a cartoonishly exaggerated rig. Turn on X-Ray to see the lean angle, the sin(φ) stride scope, the head-look ray and the live spring-node velocities.',
    examples: ['Rain World', 'Overgrowth', 'Spore', 'Sly Cooper (cape physics)', 'Celeste (hair)'],
    promptTip:
      'Replace canned run/jump clips on a 2D rig with procedural channels driven by velocity: torso lean = smoothed(vx/maxSpeed·0.3 + ax/maxAccel·0.2) (forward-positive); integrate stride phase φ += 2π·|vx|/strideLength·dt while grounded and drive legs with sin(φ) / sin(φ+π), arms opposite, knee bend on the forward swing; blend a tucked→extended air pose by vy; aim the head at the nearest interesting target within a range (else the velocity vector) with a clamped smoothed angle; and drive scarf/antenna as spring-damper chains chasing their parent node. Expose one Motion Weight multiplier that scales every channel amplitude (0 = rigid).',
  },
  createState: () => ({
    phase: 0,
    lean: 0,
    prevVx: 0,
    ax: 0,
    air: 0,
    headTilt: 0,
    lookX: 0,
    lookY: 0,
    scarf: [],
    antenna: [],
    ready: false,
    anchorX: 0,
    gaze: null,
    nodeSpeed: 0,
    hist: [],
    weight: 1,
  }),
  onTick(dt, { state, params, world }) {
    const p = world.player;
    const W = clamp(params.weight / 100, 0, 2);
    state.weight = W;
    const f = p.facing;

    // Acceleration (smoothed) and the lean target: forward-positive, so braking leans you back
    const rawAx = (p.vx - state.prevVx) / dt;
    state.prevVx = p.vx;
    state.ax += (rawAx - state.ax) * follow(12, dt);
    const leanTarget = clamp((p.vx * f) / MOVE * 0.3 + (state.ax * f) / PLATFORMER_PHYSICS.groundAccel * 0.2, -0.5, 0.5) * W;
    state.lean += (leanTarget - state.lean) * follow(14, dt);

    // Airborne blend
    state.air += ((p.grounded ? 0 : 1) - state.air) * follow(16, dt);

    // Stride phase from distance covered (only while grounded and moving)
    if (p.grounded && Math.abs(p.vx) > 6) state.phase += ((Math.PI * 2) * Math.abs(p.vx)) / STRIDE_LEN * dt;
    state.phase %= Math.PI * 2;
    state.hist.push(Math.sin(state.phase));
    if (state.hist.length > 90) state.hist.shift();

    // Head look-at: nearest orb in range, else the velocity vector
    const an = anchors(world, 0, state.lean);
    let best = -1;
    let bd = ORB_RANGE;
    for (let i = 0; i < PROC_ORBS.length; i++) {
      const o = procOrbAt(i, world.time);
      const d = Math.hypot(o.x - an.head.x, o.y - an.head.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    let tx: number;
    let ty: number;
    if (best >= 0) {
      const o = procOrbAt(best, world.time);
      tx = (o.x - an.head.x) * f;
      ty = o.y - an.head.y;
      state.gaze = { x: o.x, y: o.y, kind: 'ORB', orb: best };
    } else {
      tx = p.vx * f + 40;
      ty = p.vy * 0.5;
      state.gaze = { x: an.head.x + (p.vx || f * 40) * 0.25, y: an.head.y + p.vy * 0.12, kind: 'VELOCITY', orb: -1 };
    }
    // Looking behind you is clamped: the head only turns so far
    const ang = clamp(Math.atan2(ty, Math.max(tx, 18)), -0.62, 0.62);
    const tiltTarget = (ang - state.lean * 0.55) * W;
    state.headTilt += (tiltTarget - state.headTilt) * follow(10, dt);
    state.lookX += (clamp(tx / 180, -1, 1) * W - state.lookX) * follow(10, dt);
    state.lookY += (clamp(ty / 110, -1, 1) * W - state.lookY) * follow(10, dt);

    // Spring chains (scarf + antenna); re-seed after teleports (reset / respawn)
    if (!state.ready || Math.abs(p.x - state.anchorX) > 90) {
      state.scarf = mkNodes(SCARF_N, an.neck.x, an.neck.y);
      state.antenna = mkNodes(ANT_N, an.headTop.x, an.headTop.y);
      state.ready = true;
    }
    state.anchorX = p.x;
    const wind = clamp(-p.vx * 0.012 * W, -6, 6);
    stepChain(
      state.scarf,
      { x: an.neck.x - f * 3, y: an.neck.y + 1 },
      () => ({ x: -f * SCARF_SEG * 0.95 + wind * 0.2, y: 0.8 + (1 - state.air) * 0.4 }),
      SCARF_SEG,
      380,
      0.32,
      dt
    );
    stepChain(state.antenna, { x: an.headTop.x, y: an.headTop.y + 1 }, () => ({ x: 0, y: -ANT_SEG * 0.95 }), ANT_SEG, 300, 0.28, dt);
    let sum = 0;
    for (const n of [...state.scarf, ...state.antenna]) sum += Math.hypot(n.vx, n.vy);
    state.nodeSpeed = sum / (SCARF_N + ANT_N);
  },
  renderHero(g, { state, world }) {
    if (!state.ready) return false;
    drawProcRig(g, buildPose(state, world));
    return true;
  },
  renderXray(g, { state, params, world }) {
    if (!state.ready) return;
    const pose = buildPose(state, world);
    const p = world.player;
    const f = p.facing;
    const an = anchors(world, pose.lift, state.lean);
    g.font = '700 10px "JetBrains Mono", monospace';

    // 1) Torso axis vs the vertical + lean angle
    const len = 46;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1.5;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(an.cx, an.hipY);
    g.lineTo(an.cx, an.hipY - len);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#E85D3F';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(an.cx, an.hipY);
    g.lineTo(an.cx + f * Math.sin(state.lean) * len, an.hipY - Math.cos(state.lean) * len);
    g.stroke();
    g.fillStyle = '#E85D3F';
    g.fillText(`LEAN ${((state.lean * 180) / Math.PI).toFixed(1)}°`, an.cx + 20 * f - (f < 0 ? 52 : 0), an.hipY - len - 22);

    // 2) Head-look ray toward the gaze target
    if (state.gaze) {
      g.strokeStyle = '#00E5FF';
      g.lineWidth = 1.5;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(an.head.x, an.head.y);
      g.lineTo(state.gaze.x, state.gaze.y);
      g.stroke();
      g.setLineDash([]);
      if (state.gaze.kind === 'ORB') {
        g.strokeRect(state.gaze.x - 18, state.gaze.y - 18, 36, 36);
      }
      g.fillStyle = '#00E5FF';
      g.fillText(state.gaze.kind === 'ORB' ? 'LOOK → ORB' : 'LOOK → VELOCITY', state.gaze.x + 10, state.gaze.y - 14);
    }

    // 3) Spring node velocity vectors (scarf + antenna)
    g.strokeStyle = '#FFD426';
    g.lineWidth = 1.5;
    g.fillStyle = '#FFD426';
    for (const n of [...state.scarf, ...state.antenna]) {
      g.beginPath();
      g.moveTo(n.x, n.y);
      g.lineTo(n.x + n.vx * 0.06, n.y + n.vy * 0.06);
      g.stroke();
      g.fillRect(n.x - 1.5, n.y - 1.5, 3, 3);
    }
    g.fillText(`SPRING |v| ${state.nodeSpeed.toFixed(0)} px/s`, an.cx - 44, an.hipY + 34);

    // 4) Stride-phase scope: sin(φ) history, above the hero
    const sw = 90;
    const sh = 26;
    const sx = an.cx - sw / 2;
    const sy = an.hipY - 112;
    g.fillStyle = 'rgba(5, 5, 8, 0.85)';
    g.fillRect(sx - 4, sy - 16, sw + 8, sh + 34);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = 1;
    g.strokeRect(sx - 4, sy - 16, sw + 8, sh + 34);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.moveTo(sx, sy + sh / 2);
    g.lineTo(sx + sw, sy + sh / 2);
    g.stroke();
    g.strokeStyle = '#34D399';
    g.lineWidth = 1.8;
    g.beginPath();
    state.hist.forEach((v, i) => {
      const x = sx + (i / 89) * sw;
      const y = sy + sh / 2 - v * (sh / 2 - 1);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.stroke();
    g.fillStyle = '#34D399';
    g.fillText(`sin(φ) ${Math.sin(state.phase).toFixed(2)}`, sx, sy - 5);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText(`WEIGHT ${Math.round(params.weight)}%`, sx, sy + sh + 14);
  },
  getReadout({ state, enabled, params }) {
    if (enabled === false) return 'TORSO TILT 0.0° · STRIDE PHASE sin(φ) 0.00 · ACTIVE CHANNELS 0/5 · RIGID RIG';
    const W = params.weight;
    const tilt = ((state.lean * 180) / Math.PI).toFixed(1);
    const stride = Math.sin(state.phase).toFixed(2);
    return `TORSO TILT ${tilt}° · STRIDE PHASE sin(φ) ${stride} · ACTIVE CHANNELS ${W > 0 ? '5/5' : '0/5'}`;
  },
});
