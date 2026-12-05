import { definePlatformerConcept } from '../stages/platformer/api';

interface SquashState {
  scaleX: number;
  scaleY: number;
  velX: number;
  velY: number;
}

export const squashAndStretchConcept = definePlatformerConcept<SquashState>({
  id: 'squash-and-stretch',
  shortName: 'Squash & Stretch',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'amount',
      label: 'Intensity',
      min: 0,
      max: 0.6,
      step: 0.05,
      defaultValue: 0.3,
      unit: '×',
      detents: [0.2, 0.3, 0.45],
      format: (v) => `${Math.round(v * 100)}%`,
    },
    {
      id: 'stiffness',
      label: 'Spring',
      min: 80,
      max: 360,
      step: 20,
      defaultValue: 200,
      unit: 'hz',
      detents: [140, 200, 280],
    },
  ],
  explainer: {
    whatYouFeel:
      'The character stretches upward when leaping, squashes flat on landing, and snaps back with elastic weight.',
    whyItWorks:
      'Preserving volume (when Y stretches, X narrows) communicates mass, velocity, and elasticity instantaneously — even on a simple rectangle.',
    tryThis:
      'Jump repeatedly and crank Intensity up to 50%+. Notice how the feet stay planted because scaling is anchored at the bottom-center.',
    examples: ['Celeste', 'Super Mario Bros. Wonder', 'Hollow Knight'],
    promptTip:
      'Apply spring-damped squash-and-stretch to the character sprite anchored at bottom-center: stretch vertically (0.75x, 1.3x) on jump launch and squash (1.35x, 0.7x) on landing scaled by impact velocity.',
  },
  createState: () => ({
    scaleX: 1,
    scaleY: 1,
    velX: 0,
    velY: 0,
  }),
  onTick(dt, { params, state }) {
    const k = params.stiffness;
    const damping = Math.sqrt(k) * 1.15;
    const ax = -k * (state.scaleX - 1) - damping * state.velX;
    const ay = -k * (state.scaleY - 1) - damping * state.velY;
    state.velX += ax * dt;
    state.velY += ay * dt;
    state.scaleX += state.velX * dt;
    state.scaleY += state.velY * dt;
  },
  onEvent(event, payload, { params, state }) {
    const a = params.amount;
    if (event === 'jumped') {
      state.scaleX = 1 - a * 0.75;
      state.scaleY = 1 + a * 1.15;
      state.velX = 0;
      state.velY = 0;
    } else if (event === 'landed') {
      const p = payload as { impactVy: number };
      const impact = Math.min(1.25, p.impactVy / 580);
      state.scaleX = 1 + a * 1.15 * impact;
      state.scaleY = 1 - a * 0.85 * impact;
      state.velX = 0;
      state.velY = 0;
    } else if (event === 'swing') {
      state.scaleX = 1 + a * 0.55;
      state.scaleY = 1 - a * 0.35;
    }
  },
  pipelines: {
    spriteScale(scale, { state }) {
      return {
        x: scale.x * Math.max(0.45, Math.min(1.8, state.scaleX)),
        y: scale.y * Math.max(0.45, Math.min(1.8, state.scaleY)),
      };
    },
  },
  renderXray(g, { state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h;
    // Draw un-deformed reference box vs deformed bounds
    g.strokeStyle = 'rgba(242, 234, 219, 0.35)';
    g.setLineDash([3, 3]);
    g.strokeRect(p.x, p.y, p.w, p.h);
    g.setLineDash([]);

    // Scale vector arrows
    g.strokeStyle = '#E85D3F';
    g.lineWidth = 2;
    const w = p.w * state.scaleX;
    const h = p.h * state.scaleY;
    g.strokeRect(cx - w / 2, cy - h, w, h);
  },
  getReadout({ state }) {
    return `${state.scaleX.toFixed(2)}× / ${state.scaleY.toFixed(2)}×`;
  },
});
