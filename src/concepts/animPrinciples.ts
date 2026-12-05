import { definePlatformerConcept, type PlayerState } from '../stages/platformer/api';

type Phase = 'IDLE' | 'RUN' | 'ANTICIPATION' | 'OVERSHOOT' | 'FOLLOW-THROUGH';

interface ScarfNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Windup {
  kind: 'jump' | 'strike';
  left: number;
  total: number;
}

interface AnimState {
  /** Body lean angle about the feet (rad, + = toward +x) driven by a spring-damper. */
  theta: number;
  thetaVel: number;
  /** Lean spring target this tick. */
  target: number;
  /** Vertical squash spring (+ = compressed, − = stretched) — landing follow-through & launch stretch. */
  vs: number;
  vsVel: number;
  /** Anticipation crouch depth 0..1. */
  crouch: number;
  windup: Windup | null;
  /** Sign of the last notable horizontal velocity (what "overshoot" is measured against). */
  lastDir: 1 | -1;
  scarf: ScarfNode[];
  scarfReady: boolean;
  anchorX: number;
  anchorY: number;
  anchorVx: number;
  anchorVy: number;
  /** Scarf tip speed relative to its anchor (px/s) — nonzero means overlapping action is happening. */
  followSpeed: number;
  phase: Phase;
  /** Displacement (px at head height) of the lean spring from its target. */
  disp: number;
  hist: { d: number; o: boolean; a: boolean }[];
}

const SCARF_N = 8;
const REST_X = 5;
const REST_Y = 3;
const LEAN_OMEGA = 22;
const FOLLOW_ACTIVE_SPEED = 90;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Under-damped on purpose: more exaggeration = bouncier (lower damping ratio). */
const zetaFor = (E: number) => clamp(0.55 - 0.2 * E, 0.2, 0.6);
const windupFrames = (E: number) => Math.round(clamp(5 * E, 0, 12));

/** The hero's pose scale (squash/stretch from crouch + spring) — shared by physics anchor & renderer. */
function pose(state: AnimState, E: number) {
  const crouch = state.crouch * Math.min(E, 2);
  const vs = clamp(state.vs, -0.5, 0.5);
  return {
    sx: clamp(1 + 0.2 * crouch + 0.4 * vs, 0.7, 1.4),
    sy: clamp(1 - 0.3 * crouch - 0.55 * vs, 0.55, 1.35),
  };
}

/** World position of the scarf anchor (back of the neck), following lean + squash. */
function anchorOf(p: PlayerState, state: AnimState, E: number) {
  const { sx, sy } = pose(state, E);
  const fx = p.x + p.w / 2;
  const fy = p.y + p.h + p.stepVisualY;
  const lx = -p.facing * 8 * sx;
  const ly = (-p.h + 26) * sy;
  const c = Math.cos(state.theta);
  const s = Math.sin(state.theta);
  return { x: fx + lx * c - ly * s, y: fy + lx * s + ly * c };
}

export const animPrinciplesConcept = definePlatformerConcept<AnimState>({
  id: 'animation-principles-anticipation-follow-through-overshoot',
  shortName: 'Anim Principles',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'exag',
      label: 'Exaggeration',
      min: 0,
      max: 200,
      step: 10,
      defaultValue: 120,
      unit: '%',
      detents: [0, 100, 200],
      format: (v) => `${Math.round(v)}% · ${windupFrames(v / 100)}f wind-up`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The hero has weight and intent. Before a jump they sink into a crouch, before a strike they pull back — then the action snaps out of it. Skid to a halt and the body leans past upright and rocks back, while the scarf keeps flying a beat after the body has stopped. OFF, every pose just snaps: the jump fires the instant you press, the strike appears from nowhere, and a sudden stop is a frozen cardboard cut-out.',
    whyItWorks:
      'These are three of Disney\'s twelve animation principles, built as real physics. Anticipation is a short wind-up in the opposite direction that tells the eye (and the player) what is about to happen — here it also holds your input for a few frames, which is why it costs responsiveness if you overdo it. Overshoot and settle come from a spring-damper (x″ = −k·(x−target) − c·x′): the lean spring is under-damped, so when the target jumps back to zero the body travels past it and oscillates down. Follow-through and overlapping action come from a chain of spring nodes in the scarf — each one chases the previous with delay, so it keeps moving after the body stops.',
    tryThis:
      'Run the runway with the switch OFF, stop dead, jump onto the plinth and strike the dummy — everything is instant and stiff. Toggle ON and repeat: feel the crouch before the leap and strike, the lean into the sprint, the rock-back when you release the key, and the scarf whipping on. Drag Exaggeration to 200% for a rubbery cartoon (and a visible input delay), and to 0% to switch the principles off while staying ON. X-Ray shows the live spring curve, phase badges and the scarf\'s spring nodes.',
    examples: ['Celeste', 'Hollow Knight', 'Rayman Legends', 'Cuphead', 'Super Smash Bros.'],
    promptTip:
      'Add procedural animation principles to the hero: (1) anticipation — on a ground jump or attack press, hold the action for N frames while easing a crouch/pull-back pose, then release it; (2) overshoot — drive a body-lean angle with an under-damped spring (ω≈22, ζ≈0.35) toward velocity-based lean so abrupt stops overshoot and settle; (3) follow-through/overlapping action — simulate a scarf as a chain of spring-damper nodes anchored at the neck, each chasing the previous with lag and a little gravity. Expose one exaggeration multiplier that scales wind-up length, lean, and spring bounciness.',
  },
  createState: () => ({
    theta: 0,
    thetaVel: 0,
    target: 0,
    vs: 0,
    vsVel: 0,
    crouch: 0,
    windup: null,
    lastDir: 1,
    scarf: [],
    scarfReady: false,
    anchorX: 0,
    anchorY: 0,
    anchorVx: 0,
    anchorVy: 0,
    followSpeed: 0,
    phase: 'IDLE',
    disp: 0,
    hist: [],
  }),
  onTick(dt, { state, params, world }) {
    const E = params.exag / 100;
    const p = world.player;

    // ── Wind-up bookkeeping ──
    const w = state.windup;
    if (w) {
      if (w.kind === 'jump' && !p.grounded) state.windup = null;
      else w.left = Math.max(0, w.left - 1);
    }
    const wt = state.windup ? 1 - state.windup.left / Math.max(1, state.windup.total) : 0;
    const crouchTarget = state.windup ? wt : 0;
    const crouchRate = crouchTarget > state.crouch ? 26 : 42;
    state.crouch += (crouchTarget - state.crouch) * (1 - Math.exp(-crouchRate * dt));

    // ── Lean spring: forward lean with speed, pull-back during a strike wind-up ──
    if (Math.abs(p.vx) > 60) state.lastDir = p.vx > 0 ? 1 : -1;
    let target = clamp(p.vx / 295, -1, 1) * 0.3 * E * (p.grounded ? 1 : 0.6);
    if (state.windup?.kind === 'strike') target -= p.facing * 0.22 * wt * E;
    if (state.windup?.kind === 'jump') target -= p.facing * 0.08 * wt * E;
    state.target = target;
    const zeta = zetaFor(E);
    state.thetaVel += (-LEAN_OMEGA * LEAN_OMEGA * (state.theta - target) - 2 * zeta * LEAN_OMEGA * state.thetaVel) * dt;
    state.theta += state.thetaVel * dt;
    // Vertical squash spring (ω≈20, ζ≈0.3)
    state.vsVel += (-400 * state.vs - 12 * state.vsVel) * dt;
    state.vs += state.vsVel * dt;
    state.disp = (state.theta - target) * p.h;

    // ── Scarf: chain of spring-damper nodes (overlapping action) ──
    const a = anchorOf(p, state, E);
    const jumpedFar = Math.hypot(a.x - state.anchorX, a.y - state.anchorY) > 120;
    if (!state.scarfReady || jumpedFar) {
      state.scarf = [];
      for (let i = 0; i < SCARF_N; i++) {
        state.scarf.push({ x: a.x - p.facing * REST_X * i, y: a.y + REST_Y * i, vx: 0, vy: 0 });
      }
      state.scarfReady = true;
      state.anchorVx = 0;
      state.anchorVy = 0;
    } else {
      state.anchorVx = (a.x - state.anchorX) / dt;
      state.anchorVy = (a.y - state.anchorY) / dt;
    }
    state.anchorX = a.x;
    state.anchorY = a.y;
    const k = 2000 / (1 + 2.5 * E);
    const c = 0.64 * Math.sqrt(k);
    const n0 = state.scarf[0];
    n0.x = a.x;
    n0.y = a.y;
    n0.vx = state.anchorVx;
    n0.vy = state.anchorVy;
    const maxLen = Math.hypot(REST_X, REST_Y) * 1.5;
    for (let i = 1; i < SCARF_N; i++) {
      const prev = state.scarf[i - 1];
      const n = state.scarf[i];
      const dx = prev.x - p.facing * REST_X;
      const dy = prev.y + REST_Y;
      n.vx += ((dx - n.x) * k - n.vx * c) * dt;
      n.vy += ((dy - n.y) * k - n.vy * c + 260 * (i / SCARF_N)) * dt;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      const ex = n.x - prev.x;
      const ey = n.y - prev.y;
      const d = Math.hypot(ex, ey);
      if (d > maxLen) {
        n.x = prev.x + (ex / d) * maxLen;
        n.y = prev.y + (ey / d) * maxLen;
      }
    }
    const tip = state.scarf[SCARF_N - 1];
    state.followSpeed = Math.hypot(tip.vx - state.anchorVx, tip.vy - state.anchorVy);

    // ── Phase classification ──
    const q = state.theta * state.lastDir;
    let phase: Phase = Math.abs(p.vx) > 40 ? 'RUN' : 'IDLE';
    if (E > 0.05) {
      if (state.followSpeed > FOLLOW_ACTIVE_SPEED) phase = 'FOLLOW-THROUGH';
      if (q < -0.025 && Math.abs(state.thetaVel) > 0.15) phase = 'OVERSHOOT';
      if (state.windup) phase = 'ANTICIPATION';
    }
    state.phase = phase;
    state.hist.push({ d: state.disp, o: phase === 'OVERSHOOT', a: phase === 'ANTICIPATION' });
    if (state.hist.length > 150) state.hist.shift();
  },
  onEvent(event, payload, { state, params, world }) {
    const E = params.exag / 100;
    if (E <= 0.001) return;
    const p = world.player;
    if (event === 'swing') {
      state.thetaVel += p.facing * 7 * E;
      state.vsVel -= 4 * E;
      state.lastDir = p.facing;
    } else if (event === 'jumped') {
      state.vsVel -= 10 * E;
    } else if (event === 'landed') {
      const e = payload as { impactVy: number };
      state.vsVel += clamp(e.impactVy / 900, 0.2, 1.2) * 18 * E;
    }
  },
  pipelines: {
    wantJump(want, { state, params, world }) {
      const frames = windupFrames(params.exag / 100);
      if (frames <= 0) return want;
      const w = state.windup;
      if (w && w.kind === 'jump') {
        if (w.left <= 0) {
          state.windup = null;
          return true;
        }
        return false;
      }
      if (want && world.player.grounded && !state.windup) {
        state.windup = { kind: 'jump', left: frames, total: frames };
        return false;
      }
      return want;
    },
    wantAttack(want, { state, params, world }) {
      const frames = windupFrames(params.exag / 100);
      if (frames <= 0) return want;
      const p = world.player;
      const w = state.windup;
      if (w && w.kind === 'strike') {
        if (w.left <= 0) {
          state.windup = null;
          return true;
        }
        return false;
      }
      const ready = p.attackAge >= p.attackStartupF + p.attackActiveF + p.attackRecoveryF;
      if (want && ready && !state.windup) {
        state.windup = { kind: 'strike', left: frames, total: frames };
        return false;
      }
      return want && ready && !state.windup;
    },
  },
  renderHero(g, { state, params, world }) {
    const E = params.exag / 100;
    const p = world.player;
    const { sx, sy } = pose(state, E);
    const fx = p.x + p.w / 2;
    const fy = p.y + p.h + p.stepVisualY;

    if (p.grounded) {
      g.fillStyle = 'rgba(7, 9, 20, 0.55)';
      g.beginPath();
      g.ellipse(fx, fy + 1, p.w * 0.65 * sx, 4.5, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Scarf ribbon (behind the body): tapered quad strip along the spring nodes
    const nodes = state.scarf;
    if (nodes.length > 1) {
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[Math.max(0, i - 1)];
        const b = nodes[Math.min(nodes.length - 1, i + 1)];
        let tx = b.x - a.x;
        let ty = b.y - a.y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const wdt = 5.2 * (1 - (i / nodes.length) * 0.72);
        left.push([nodes[i].x - ty * wdt, nodes[i].y + tx * wdt]);
        right.push([nodes[i].x + ty * wdt, nodes[i].y - tx * wdt]);
      }
      g.beginPath();
      g.moveTo(left[0][0], left[0][1]);
      for (const [x, y] of left) g.lineTo(x, y);
      for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
      g.closePath();
      g.fillStyle = '#FF3366';
      g.strokeStyle = '#070914';
      g.lineWidth = 2;
      g.lineJoin = 'round';
      g.fill();
      g.stroke();
    }

    // Body, rotated about the feet by the lean spring and squashed by crouch/landing springs
    g.save();
    g.translate(fx, fy);
    g.rotate(state.theta);
    g.scale(sx, sy);
    g.fillStyle = '#FAF6E8';
    g.strokeStyle = '#070914';
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(-p.w / 2, -p.h, p.w, p.h, 5);
    g.fill();
    g.stroke();
    const eyeX = p.facing === 1 ? 1 : -13;
    g.fillStyle = '#0D1026';
    g.fillRect(eyeX, -p.h + 8, 12, 9);
    g.fillStyle = '#00E5FF';
    g.fillRect(eyeX + (p.facing === 1 ? 6 : 2), -p.h + 11, 4, 4);
    g.fillStyle = '#FF3366';
    g.fillRect(-p.w / 2 + 1, -p.h + 21, p.w - 2, 6);
    g.restore();

    // Strike wind-up: the energy blade gathers behind the hero
    if (state.windup?.kind === 'strike') {
      const t = 1 - state.windup.left / Math.max(1, state.windup.total);
      g.strokeStyle = `rgba(0, 229, 255, ${0.25 + 0.6 * t})`;
      g.lineWidth = 3 + 3 * t;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(fx - p.facing * 10, fy - p.h * 0.5);
      g.lineTo(fx - p.facing * (16 + 16 * t * E), fy - p.h * 0.5 - 10 * t);
      g.stroke();
    }
    return true;
  },
  renderXray(g, { state, params, world }) {
    const E = params.exag / 100;
    const p = world.player;
    g.font = '700 10px "JetBrains Mono", monospace';

    // Scarf spring nodes: dashed spring from each node's rest pose to where it actually is
    const nodes = state.scarf;
    for (let i = 1; i < nodes.length; i++) {
      const prev = nodes[i - 1];
      const rx = prev.x - p.facing * REST_X;
      const ry = prev.y + REST_Y;
      g.strokeStyle = 'rgba(245, 197, 24, 0.8)';
      g.lineWidth = 1;
      g.setLineDash([2, 2]);
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(nodes[i].x, nodes[i].y);
      g.stroke();
      g.setLineDash([]);
    }
    g.strokeStyle = '#38D9E8';
    g.lineWidth = 1.5;
    g.beginPath();
    nodes.forEach((n, i) => (i === 0 ? g.moveTo(n.x, n.y) : g.lineTo(n.x, n.y)));
    g.stroke();
    nodes.forEach((n, i) => {
      g.fillStyle = i === 0 ? '#FFFFFF' : '#38D9E8';
      g.fillRect(n.x - 2, n.y - 2, 4, 4);
    });

    // Lean spring target vs actual: the two lines from the feet
    const fx = p.x + p.w / 2;
    const fy = p.y + p.h + p.stepVisualY;
    const len = 56;
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(52, 211, 153, 0.9)';
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + Math.sin(state.target) * len, fy - Math.cos(state.target) * len);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#FF3366';
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + Math.sin(state.theta) * len, fy - Math.cos(state.theta) * len);
    g.stroke();
    g.fillStyle = '#34D399';
    g.fillText('TARGET', fx + Math.sin(state.target) * len + 6, fy - Math.cos(state.target) * len);
    g.fillStyle = '#FF3366';
    g.fillText('SPRING', fx + Math.sin(state.theta) * len + 6, fy - Math.cos(state.theta) * len + 12);

    if (state.windup) {
      g.fillStyle = '#F5C518';
      g.fillText(
        `WIND-UP ${state.windup.total - state.windup.left}/${state.windup.total}f · ${state.windup.kind.toUpperCase()}`,
        fx - 40,
        p.y - 12
      );
    }

    // Panel: phase badges + live spring-damper displacement curve
    const x = world.camera.x + 18;
    const y = world.camera.y + 124;
    const w = 214;
    const h = 122;
    g.fillStyle = 'rgba(5, 5, 8, 0.88)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#E85D3F';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    const badges: [Phase, string, string][] = [
      ['ANTICIPATION', 'ANTIC.', '#F5C518'],
      ['OVERSHOOT', 'OVERSHOOT', '#FF3366'],
      ['FOLLOW-THROUGH', 'FOLLOW', '#38D9E8'],
    ];
    let bx = x + 8;
    for (const [ph, label, col] of badges) {
      const bw = label.length * 6.4 + 10;
      const on = state.phase === ph;
      g.fillStyle = on ? col : 'rgba(255,255,255,0.08)';
      g.fillRect(bx, y + 8, bw, 16);
      g.strokeStyle = col;
      g.lineWidth = 1;
      g.strokeRect(bx, y + 8, bw, 16);
      g.fillStyle = on ? '#050507' : col;
      g.fillText(label, bx + 5, y + 20);
      bx += bw + 5;
    }
    const gx = x + 8;
    const gy = y + 34;
    const gw = w - 16;
    const gh = 70;
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(gx, gy, gw, gh);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(gx, gy + gh / 2);
    g.lineTo(gx + gw, gy + gh / 2);
    g.stroke();
    g.setLineDash([]);
    const scaleY = gh / 2 / 18;
    for (let i = 1; i < state.hist.length; i++) {
      const a = state.hist[i - 1];
      const b = state.hist[i];
      const x0 = gx + ((i - 1) / 149) * gw;
      const x1 = gx + (i / 149) * gw;
      g.strokeStyle = b.a ? '#F5C518' : b.o ? '#FF3366' : '#34D399';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x0, gy + gh / 2 - clamp(a.d, -18, 18) * scaleY);
      g.lineTo(x1, gy + gh / 2 - clamp(b.d, -18, 18) * scaleY);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText(`SPRING Δ ${state.disp.toFixed(1)}px · ζ ${zetaFor(E).toFixed(2)}`, gx + 2, gy + gh + 10);
  },
  getReadout({ state, params, enabled }) {
    if (enabled === false) return 'PHASE RIGID · SPRING Δ 0.0px · EXAGGERATION OFF';
    return `PHASE ${state.phase} · SPRING Δ ${state.disp.toFixed(1)}px · EXAGGERATION ${Math.round(params.exag)}%`;
  },
});
