import { definePlatformerConcept, PLATFORMER_PHYSICS } from '../stages/platformer/api';
import { ACCEL_GATE_XS, getScene } from '../stages/platformer/level';

const MAX_SPEED = PLATFORMER_PHYSICS.moveSpeed;
/** Skid-turn rate when you reverse direction (so the new ramp starts from rest). */
const TURN_DECEL = PLATFORMER_PHYSICS.groundAccel * 3;
const HIST = 96; // ≈1.6 s of velocity history at 60 Hz
const SCENE_ID = 'acceleration-curves';

interface GateStamp {
  speed: number;
  ms: number;
}

interface AccelState {
  hist: number[];
  runStart: number | null;
  reached95: boolean;
  last95Ms: number;
  gates: (GateStamp | null)[];
  prevCx: number;
}

/**
 * Normalized speed(progress) curve: blend of ease-out (1-(1-u)²) and smoothstep (3u²-2u³).
 * `shape` 0 = pure ease-out (instant kick, soft arrival), 1 = full S-curve (weighty start, soft arrival).
 */
function ease(u: number, shape: number): number {
  const c = Math.min(1, Math.max(0, u));
  const out = 1 - (1 - c) * (1 - c);
  const s = c * c * (3 - 2 * c);
  return out * (1 - shape) + s * shape;
}

/** Inverse of ease() (monotone) by bisection — lets the ramp resume from any current speed. */
function invEase(y: number, shape: number): number {
  if (y <= 0) return 0;
  if (y >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (ease(mid, shape) < y) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const accelerationCurvesConcept = definePlatformerConcept<AccelState>({
  id: 'acceleration-curves',
  shortName: 'Acceleration Curves',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'rampMs',
      label: 'Time to Max Speed',
      min: 40,
      max: 450,
      step: 10,
      defaultValue: 190,
      unit: 'ms',
      detents: [80, 190, 320],
      format: (v) => `${Math.round(v)}ms`,
    },
    {
      id: 'sCurve',
      label: 'S-Curve',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 55,
      unit: '%',
      detents: [0, 55, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Starting a sprint has weight: you lean into the run, build speed through a smooth curve, and ease into top speed. OFF, the character snaps to full speed the very frame you press — like a cursor, not a body.',
    whyItWorks:
      'Real bodies have inertia, so speed should be a function of time since you pressed — not a switch. An ease-out / S-curve (v = vmax · f(t / T)) gives a readable start, a soft arrival at top speed, and a tunable "time to max speed" that sets the whole personality of the character: 40ms is twitchy, 450ms is a heavy mech.',
    tryThis:
      'Stand still on the runway and hold → down the whole strip with X-Ray ON: the live plot shows speed rising along the curve and each gate stamps your speed. Then flip OFF (or hold Tab) and re-run: speed is a square wave and every gate reads the same.',
    examples: ['Super Mario Bros. 3', 'Sonic the Hedgehog', 'Celeste', 'Hollow Knight'],
    promptTip:
      'Replace instant horizontal speed with a time-based ramp: track progress u += dt / rampTime while a direction is held, set vx = maxSpeed · ease(u) with an ease-out/smoothstep blend, resume from the current speed when the ramp restarts, and brake quickly when the player reverses.',
  },
  createState: () => ({
    hist: [],
    runStart: null,
    reached95: false,
    last95Ms: 0,
    gates: ACCEL_GATE_XS.map(() => null),
    prevCx: 0,
  }),
  onTick(_dt, { state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;
    const inScene = world.platforms === getScene(SCENE_ID).platforms;
    const speed = Math.abs(p.vx);
    const moving = world.moveDir !== 0;

    // Run timer: starts the moment you leave a standstill, stops at 95% of top speed
    if (moving && state.runStart === null && speed < 6 && p.grounded) {
      state.runStart = world.time;
      state.reached95 = false;
      state.gates = ACCEL_GATE_XS.map(() => null);
    } else if (!moving && speed < 6) {
      state.runStart = null;
    }
    if (state.runStart !== null && !state.reached95 && speed >= 0.95 * MAX_SPEED) {
      state.reached95 = true;
      state.last95Ms = (world.time - state.runStart) * 1000;
    }

    if (inScene && state.runStart !== null) {
      ACCEL_GATE_XS.forEach((gx, i) => {
        if (!state.gates[i] && state.prevCx < gx && cx >= gx) {
          state.gates[i] = { speed, ms: (world.time - state.runStart!) * 1000 };
        }
      });
    }
    state.prevCx = cx;

    state.hist.push(p.vx);
    if (state.hist.length > HIST) state.hist.shift();
  },
  pipelines: {
    horizontalVelocity(base, { params }, move) {
      if (!move.grounded || move.dir === 0) return base;
      const shape = params.sCurve / 100;
      const T = Math.max(0.02, params.rampMs / 1000);
      const target = Math.abs(move.targetVx);
      const speed = Math.abs(move.prevVx);

      // Turning around: skid to rest first, then the ramp restarts from zero (a reversal costs momentum)
      if (move.prevVx * move.dir < 0) {
        const braked = Math.max(0, speed - TURN_DECEL * move.dt);
        return -Math.sign(move.prevVx) * braked;
      }
      // Already at / above the target speed: nothing to ramp
      if (speed >= target) return base;

      const u0 = invEase(speed / target, shape);
      const u1 = Math.min(1, u0 + move.dt / T);
      return move.dir * target * ease(u1, shape);
    },
  },
  renderXray(g, { params, state, world }) {
    const shape = params.sCurve / 100;
    const T = params.rampMs / 1000;
    const inScene = world.platforms === getScene(SCENE_ID).platforms;

    // Speed gates: stamp speed + elapsed run time where you crossed each beam
    if (inScene) {
      g.font = '700 10px "JetBrains Mono", monospace';
      ACCEL_GATE_XS.forEach((gx, i) => {
        g.strokeStyle = 'rgba(232, 93, 63, 0.55)';
        g.lineWidth = 1.5;
        g.setLineDash([3, 5]);
        g.beginPath();
        g.moveTo(gx, 254);
        g.lineTo(gx, 420);
        g.stroke();
        g.setLineDash([]);
        const stamp = state.gates[i];
        g.fillStyle = stamp ? '#E85D3F' : 'rgba(232, 93, 63, 0.45)';
        g.fillText(`G${i + 1}`, gx - 8, 238);
        if (stamp) {
          g.fillStyle = '#FFD7CC';
          g.fillText(`${Math.round(stamp.speed)}px/s`, gx - 24, 224);
          g.fillText(`${Math.round(stamp.ms)}ms`, gx - 16, 212);
        }
      });
    }

    // Live velocity-vs-time plot pinned near the top-left of the viewport (world-space, follows camera)
    const w = 236;
    const h = 92;
    const x0 = world.camera.x + 18;
    const y0 = world.camera.y + 128;
    g.fillStyle = 'rgba(9, 9, 12, 0.82)';
    g.fillRect(x0, y0, w, h);
    g.strokeStyle = 'rgba(232, 93, 63, 0.7)';
    g.lineWidth = 1.5;
    g.strokeRect(x0, y0, w, h);

    const plotX = x0 + 8;
    const plotY = y0 + 16;
    const plotW = w - 16;
    const plotH = h - 26;
    const yOf = (v: number) => plotY + plotH * (1 - Math.min(1, Math.abs(v) / MAX_SPEED));

    // Max-speed line (what OFF does: jumps straight to it)
    g.strokeStyle = 'rgba(218, 228, 255, 0.35)';
    g.lineWidth = 1;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(plotX, yOf(MAX_SPEED));
    g.lineTo(plotX + plotW, yOf(MAX_SPEED));
    g.stroke();
    g.setLineDash([]);

    // Ideal curve for the current slider settings, drawn from t = 0 at the left
    const span = HIST / 60;
    g.strokeStyle = 'rgba(255, 215, 204, 0.45)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * span;
      const v = MAX_SPEED * ease(t / T, shape);
      const px = plotX + (t / span) * plotW;
      if (i === 0) g.moveTo(px, yOf(v));
      else g.lineTo(px, yOf(v));
    }
    g.stroke();

    // Live |vx| history
    g.strokeStyle = '#E85D3F';
    g.lineWidth = 2;
    g.beginPath();
    state.hist.forEach((v, i) => {
      const px = plotX + (i / (HIST - 1)) * plotW;
      if (i === 0) g.moveTo(px, yOf(v));
      else g.lineTo(px, yOf(v));
    });
    g.stroke();

    g.fillStyle = '#E85D3F';
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillText(`SPEED vs TIME · ${Math.round(params.rampMs)}ms`, x0 + 8, y0 + 11);
  },
  getReadout({ state, world, params }) {
    const speed = Math.abs(world.player.vx);
    const t95 = state.last95Ms > 0 ? `${Math.round(state.last95Ms)}ms` : '—';
    const lastGate = [...state.gates].reverse().find((gate) => gate !== null);
    return `${Math.round(speed)}px/s · 0→95% ${t95} (T=${Math.round(params.rampMs)}ms)${
      lastGate ? ` · GATE ${Math.round(lastGate.ms)}ms` : ''
    }`;
  },
});
