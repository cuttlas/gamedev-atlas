import {
  ballisticArc,
  definePlatformerConcept,
  PLATFORMER_PHYSICS,
  type Vec2,
} from '../stages/platformer/api';

interface FastFallState {
  falling: boolean;
  fallMs: number;
  startFeetY: number;
  trail: { x: number; y: number; speed: number }[];
  ghost: Vec2[];
  lastFallMs: number;
  lastBaselineMs: number;
  lastImpactVy: number;
}

const MAX_TRAIL = 140;

export const fastFallConcept = definePlatformerConcept<FastFallState>({
  id: 'fast-fall',
  shortName: 'Fast Fall',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'mult',
      label: 'Fall Gravity',
      min: 1,
      max: 4,
      step: 0.1,
      defaultValue: 2.2,
      unit: '×',
      detents: [1.5, 2.2, 3],
      format: (v) => `${v.toFixed(1)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Jumps rise normally but come down hard and fast — landings feel weighty and snappy instead of floaty, and you can chain the next hop almost immediately.',
    whyItWorks:
      'Equal rise and fall gravity reads as floaty because we expect things to drop faster than they climb. Multiplying gravity whenever vy > 0 shortens fall time and arc length without touching jump height, so you reach your landing sooner and recover faster.',
    tryThis:
      'Walk off the tower and land on the narrow pad, then chain-hop the pillars. Flip the switch OFF (or hold Tab): the same fall takes far longer, you drift past the pad and slip into the pit.',
    examples: ['Super Mario Bros.', 'Super Meat Boy', 'Celeste', 'Hollow Knight'],
    promptTip:
      'Use asymmetric gravity: apply 1× gravity while rising and ~2× while falling (vy > 0), capped by a terminal velocity, so landings are snappy but still controllable.',
  },
  createState: () => ({
    falling: false,
    fallMs: 0,
    startFeetY: 0,
    trail: [],
    ghost: [],
    lastFallMs: 0,
    lastBaselineMs: 0,
    lastImpactVy: 0,
  }),
  onTick(dt, { state, world }) {
    const p = world.player;
    if (!p.grounded && p.vy > 0) {
      if (!state.falling) {
        state.falling = true;
        state.fallMs = 0;
        state.startFeetY = p.y + p.h;
        state.trail = [];
        // Baseline fall with plain 1× gravity from the same release point
        state.ghost = ballisticArc(
          p.x + p.w / 2,
          p.y + p.h,
          p.vx,
          0,
          PLATFORMER_PHYSICS.gravity,
          p.y + p.h + 320,
          160
        );
      }
      state.fallMs += dt * 1000;
      state.trail.push({ x: p.x + p.w / 2, y: p.y + p.h, speed: p.vy });
      if (state.trail.length > MAX_TRAIL) state.trail.shift();
    }
  },
  onEvent(event, payload, { state }) {
    if (event === 'landed') {
      const p = payload as { impactVy: number; y: number };
      if (state.falling) {
        const dist = Math.max(1, p.y - state.startFeetY);
        const baselineTicks = ballisticArc(0, 0, 0, 0, PLATFORMER_PHYSICS.gravity, dist, 400).length;
        state.lastFallMs = state.fallMs;
        state.lastBaselineMs = (baselineTicks / 60) * 1000;
        state.lastImpactVy = p.impactVy;
      }
      state.falling = false;
    } else if (event === 'jumped') {
      state.falling = false;
    }
  },
  pipelines: {
    gravityMult(mult, { params, world }) {
      return world.player.vy > 0 ? mult * params.mult : mult;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;

    // Baseline 1× gravity fall (dotted white)
    if (state.falling || state.lastFallMs > 0) {
      g.fillStyle = 'rgba(218, 228, 255, 0.55)';
      for (let i = 0; i < state.ghost.length; i += 2) {
        g.fillRect(state.ghost[i].x - 1.5, state.ghost[i].y - 1.5, 3, 3);
      }
    }

    // Real trail, hotter as fall speed approaches terminal velocity
    for (const t of state.trail) {
      const heat = Math.min(1, t.speed / PLATFORMER_PHYSICS.maxFallSpeed);
      g.fillStyle = `rgba(${Math.round(56 + heat * 176)}, ${Math.round(217 - heat * 124)}, ${Math.round(232 - heat * 169)}, 1)`;
      g.fillRect(t.x - 2.5, t.y - 2.5, 5, 5);
    }

    if (state.falling) {
      g.fillStyle = '#E85D3F';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(`g×${params.mult.toFixed(1)}`, p.x - 2, p.y - 12);

      // Fall-speed gauge
      const gh = 56;
      const gx = p.x + p.w + 12;
      const gy = p.y + p.h / 2 - gh / 2;
      const frac = Math.min(1, p.vy / PLATFORMER_PHYSICS.maxFallSpeed);
      g.fillStyle = 'rgba(22, 19, 15, 0.8)';
      g.fillRect(gx, gy, 6, gh);
      g.fillStyle = '#E85D3F';
      g.fillRect(gx, gy + gh * (1 - frac), 6, gh * frac);
    }
  },
  getReadout({ state, world, params }) {
    const p = world.player;
    if (state.falling) {
      return `FALL ${Math.round(p.vy)}px/s · ${Math.round(state.fallMs)}ms · g×${params.mult.toFixed(1)}`;
    }
    if (state.lastFallMs > 0) {
      return `LAST ${Math.round(state.lastFallMs)}ms (1× = ${Math.round(state.lastBaselineMs)}ms) · ${Math.round(state.lastImpactVy)}px/s`;
    }
    return 'DROP OFF THE TOWER';
  },
});
