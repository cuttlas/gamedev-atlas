import {
  ballisticArc,
  definePlatformerConcept,
  PLATFORMER_PHYSICS,
  type Vec2,
} from '../stages/platformer/api';

interface AirState {
  airborne: boolean;
  airTicks: number;
  ghost: Vec2[];
  trail: { x: number; y: number; vx: number }[];
  uTurns: number;
  lastSign: number;
  lastDriftPx: number;
  maxDriftPx: number;
}

const MAX_TRAIL = 150;

export const airControlConcept = definePlatformerConcept<AirState>({
  id: 'air-control',
  shortName: 'Air Control',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'airPct',
      label: 'Air Accel',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 80,
      unit: '%',
      detents: [0, 30, 80, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Mid-air you can still steer: drift around a pillar, brake an overshoot, even reverse direction at the apex. OFF, you are a cannonball — your takeoff speed is locked in and every jump is a commitment you cannot fix.',
    whyItWorks:
      'Air control is horizontal acceleration while airborne, as a fraction of ground acceleration (Air Accel %). 0% is the classic locked arc (Mario 1, Castlevania): honest and punishing. 100% is full ground-like steering. Most modern platformers sit at 60–100% because players blame themselves for misjudgements they can still correct.',
    tryThis:
      'Climb the zig-zag tower: hop off a ledge, rise past the hanging pillar, then steer back over the next ledge. With X-Ray ON the white ghost is the locked arc you would have flown. Flip OFF (or hold Tab) — you cannot get past the first pillar without a perfectly pre-planned jump.',
    examples: ['Super Mario World', 'Celeste', 'Hollow Knight', 'Castlevania'],
    promptTip:
      'Apply horizontal acceleration while airborne: move vx toward the input target at airAccelPct × groundAccel each tick (0% = locked ballistic arc). Preserve momentum when no input is held, and allow reversal mid-air.',
  },
  createState: () => ({
    airborne: false,
    airTicks: 0,
    ghost: [],
    trail: [],
    uTurns: 0,
    lastSign: 0,
    lastDriftPx: 0,
    maxDriftPx: 0,
  }),
  onTick(_dt, { state, world }) {
    const p = world.player;
    if (!p.grounded) {
      if (!state.airborne) {
        // Walked off a ledge (jumps are captured in onEvent) — start a baseline "locked" arc from here
        state.airborne = true;
        state.airTicks = 0;
        state.trail = [];
        state.maxDriftPx = 0;
        state.uTurns = 0;
        state.lastSign = Math.sign(p.vx);
        state.ghost = ballisticArc(
          p.x + p.w / 2,
          p.y + p.h / 2,
          p.vx,
          p.vy,
          PLATFORMER_PHYSICS.gravity,
          p.y + 420,
          140
        );
      }
      state.airTicks += 1;
      const sign = Math.sign(p.vx);
      if (sign !== 0 && state.lastSign !== 0 && sign !== state.lastSign) state.uTurns += 1;
      if (sign !== 0) state.lastSign = sign;

      const g = state.ghost[Math.min(state.ghost.length - 1, state.airTicks - 1)];
      if (g) {
        state.lastDriftPx = p.x + p.w / 2 - g.x;
        state.maxDriftPx = Math.max(state.maxDriftPx, Math.abs(state.lastDriftPx));
      }
      state.trail.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, vx: p.vx });
      if (state.trail.length > MAX_TRAIL) state.trail.shift();
    } else {
      state.airborne = false;
    }
  },
  onEvent(event, _payload, { state, world }) {
    if (event === 'jumped') {
      const p = world.player;
      state.airborne = true;
      state.airTicks = 0;
      state.trail = [];
      state.maxDriftPx = 0;
      state.uTurns = 0;
      state.lastSign = Math.sign(p.vx);
      state.ghost = ballisticArc(
        p.x + p.w / 2,
        p.y + p.h / 2,
        p.vx,
        p.vy,
        PLATFORMER_PHYSICS.gravity,
        p.y + 420,
        140
      );
    }
  },
  pipelines: {
    horizontalVelocity(base, { params }, move) {
      if (move.grounded) return base;
      const rate = (params.airPct / 100) * PLATFORMER_PHYSICS.groundAccel;
      const step = rate * move.dt;
      if (move.prevVx < move.targetVx) return Math.min(move.targetVx, move.prevVx + step);
      if (move.prevVx > move.targetVx) return Math.max(move.targetVx, move.prevVx - step);
      return move.prevVx;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    if (!state.airborne && state.ghost.length === 0) return;

    // Baseline: the locked ballistic arc you'd be flying with 0% air control
    g.fillStyle = 'rgba(218, 228, 255, 0.6)';
    for (let i = 0; i < state.ghost.length; i += 2) {
      g.fillRect(state.ghost[i].x - 1.5, state.ghost[i].y - 1.5, 3, 3);
    }

    // Real trail: orange when steering right, cyan when steering left, brighter at higher |vx|
    for (const t of state.trail) {
      const heat = Math.min(1, Math.abs(t.vx) / PLATFORMER_PHYSICS.moveSpeed);
      g.fillStyle =
        t.vx >= 0
          ? `rgba(232, 93, 63, ${0.35 + heat * 0.65})`
          : `rgba(56, 217, 232, ${0.35 + heat * 0.65})`;
      g.fillRect(t.x - 2.5, t.y - 2.5, 5, 5);
    }

    if (state.airborne) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      // Air-accel vector: arrow toward the held direction, length ∝ steering authority
      const dir = world.moveDir;
      if (dir !== 0) {
        const len = dir * (params.airPct / 100) * 46;
        g.strokeStyle = '#E85D3F';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx, cy - 30);
        g.lineTo(cx + len, cy - 30);
        g.stroke();
        g.fillStyle = '#E85D3F';
        g.beginPath();
        g.moveTo(cx + len, cy - 30);
        g.lineTo(cx + len - dir * 7, cy - 34);
        g.lineTo(cx + len - dir * 7, cy - 26);
        g.closePath();
        g.fill();
      } else {
        g.fillStyle = 'rgba(232, 93, 63, 0.6)';
        g.fillRect(cx - 5, cy - 32, 10, 3);
      }
      g.fillStyle = '#E85D3F';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(`AIR ${Math.round(params.airPct)}%`, cx - 22, cy - 40);
    }
  },
  getReadout({ state, world, params }) {
    const p = world.player;
    if (state.airborne) {
      const drift = Math.round(state.lastDriftPx);
      return `AIR ${Math.round(params.airPct)}% · vx ${Math.round(p.vx)}px/s · ${drift >= 0 ? '+' : ''}${drift}px vs locked · U-turns ${state.uTurns}`;
    }
    if (state.maxDriftPx > 0) {
      return `LAST JUMP steered ${Math.round(state.maxDriftPx)}px off the locked arc · ${state.uTurns} U-turn${state.uTurns === 1 ? '' : 's'}`;
    }
    return `JUMP AND STEER · air accel ${Math.round(params.airPct)}% of ground`;
  },
});
