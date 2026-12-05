import {
  ballisticArc,
  definePlatformerConcept,
  PLATFORMER_PHYSICS,
  type Vec2,
} from '../stages/platformer/api';

interface ApexState {
  trail: { x: number; y: number; hang: boolean }[];
  ghost: Vec2[];
  hangMs: number;
  lastHangMs: number;
  inWindow: boolean;
}

/** Air-speed boost applied only while inside the apex window (+20%). */
const APEX_AIR_BOOST = 1.2;
const MAX_TRAIL = 120;

export const apexHangConcept = definePlatformerConcept<ApexState>({
  id: 'apex-hang-gravity-modulation',
  shortName: 'Apex Hang',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'gravityScale',
      label: 'Apex Gravity',
      min: 0.15,
      max: 1,
      step: 0.05,
      defaultValue: 0.4,
      unit: '×',
      detents: [0.25, 0.4, 0.6],
      format: (v) => `${v.toFixed(2)}×`,
    },
    {
      id: 'window',
      label: 'Apex Window',
      min: 40,
      max: 320,
      step: 10,
      defaultValue: 180,
      unit: 'px/s',
      detents: [100, 180, 260],
    },
  ],
  explainer: {
    whatYouFeel:
      'At the top of a jump you hang for a beat and drift a little faster, so long precision jumps feel controllable instead of ballistic.',
    whyItWorks:
      'Players judge their landing near the apex, where vertical speed is almost zero. Cutting gravity while |vy| < threshold stretches that decision moment and a small air-speed boost adds reach — the arc stays readable and forgiving without turning into a moon jump.',
    tryThis:
      'Run off the left edge, jump, and float onto the target island. With X-Ray ON watch the amber trail dots bunch up at the apex. Flip the switch OFF (or hold Tab): the same jump drops short into the pit.',
    examples: ['Celeste', 'Hollow Knight', 'Super Mario World'],
    promptTip:
      'Add apex modifiers: while |vy| is below ~180 px/s, scale gravity by ~0.4 and boost horizontal air speed ~20%, so the top of the jump hangs and wide gaps feel controllable.',
  },
  createState: () => ({ trail: [], ghost: [], hangMs: 0, lastHangMs: 0, inWindow: false }),
  onTick(dt, { state, params, world }) {
    const p = world.player;
    state.inWindow = !p.grounded && Math.abs(p.vy) < params.window;
    if (p.grounded) {
      if (state.hangMs > 0) {
        state.lastHangMs = state.hangMs;
        state.hangMs = 0;
      }
      return;
    }
    if (state.inWindow) state.hangMs += dt * 1000;
    state.trail.push({ x: p.x + p.w / 2, y: p.y + p.h, hang: state.inWindow });
    if (state.trail.length > MAX_TRAIL) state.trail.shift();
  },
  onEvent(event, payload, { state, world }) {
    if (event === 'jumped') {
      const p = payload as { x: number; y: number };
      state.trail = [];
      state.hangMs = 0;
      // Baseline arc: the same launch with plain, unmodified gravity
      state.ghost = ballisticArc(
        p.x,
        p.y,
        world.player.vx,
        PLATFORMER_PHYSICS.jumpVelocity,
        PLATFORMER_PHYSICS.gravity,
        p.y + 260,
        90
      );
    } else if (event === 'leftGround') {
      state.trail = [];
      state.ghost = [];
    }
  },
  pipelines: {
    gravityMult(mult, { params, world }) {
      return Math.abs(world.player.vy) < params.window ? mult * params.gravityScale : mult;
    },
    airSpeedMult(mult, { params, world }) {
      return Math.abs(world.player.vy) < params.window ? mult * APEX_AIR_BOOST : mult;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;

    // Baseline arc with normal gravity (dotted)
    g.fillStyle = 'rgba(218, 228, 255, 0.55)';
    for (let i = 0; i < state.ghost.length; i += 2) {
      g.fillRect(state.ghost[i].x - 1.5, state.ghost[i].y - 1.5, 3, 3);
    }

    // Real trail: amber inside the apex window, cyan elsewhere
    for (const t of state.trail) {
      g.fillStyle = t.hang ? '#F59E0B' : '#38D9E8';
      g.fillRect(t.x - 2, t.y - 2, 4, 4);
    }

    if (state.inWindow) {
      g.fillStyle = 'rgba(245, 158, 11, 0.12)';
      g.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      g.lineWidth = 1.5;
      g.fillRect(p.x - 12, p.y - 12, p.w + 24, p.h + 24);
      g.strokeRect(p.x - 12, p.y - 12, p.w + 24, p.h + 24);
      g.fillStyle = '#F59E0B';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(`APEX g×${params.gravityScale.toFixed(2)}`, p.x - 14, p.y - 18);
    }

    // |vy| gauge vs window threshold
    const gx = p.x + p.w + 14;
    const gh = 56;
    const gy = p.y + p.h / 2 - gh / 2;
    g.fillStyle = 'rgba(22, 19, 15, 0.8)';
    g.fillRect(gx, gy, 6, gh);
    const frac = Math.min(1, Math.abs(p.vy) / (PLATFORMER_PHYSICS.jumpVelocity * -1));
    g.fillStyle = state.inWindow ? '#F59E0B' : '#38D9E8';
    g.fillRect(gx, gy + gh * (1 - frac), 6, gh * frac);
    const thrY = gy + gh * (1 - Math.min(1, params.window / -PLATFORMER_PHYSICS.jumpVelocity));
    g.fillStyle = '#FFFFFF';
    g.fillRect(gx - 3, thrY - 1, 12, 2);
  },
  getReadout({ state, params, world }) {
    const p = world.player;
    if (!p.grounded && state.inWindow) {
      return `HANG ${Math.round(state.hangMs)}ms · g×${params.gravityScale.toFixed(2)} · +20% SPEED`;
    }
    if (!p.grounded) return `AIR |vy| ${Math.round(Math.abs(p.vy))}px/s · g×1.00`;
    if (state.lastHangMs > 0) return `LAST HANG ${Math.round(state.lastHangMs)}ms`;
    return 'JUMP TO HANG';
  },
});
