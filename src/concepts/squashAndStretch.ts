import { definePlatformerConcept } from '../stages/platformer/api';

interface SquashState {
  stretch: number; // 0 = rest, >0 = tall & thin, <0 = short & wide
  vel: number;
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
      max: 0.55,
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
      'Exact volume preservation (scaleX = 1 / scaleY, so area always equals 1.0) communicates mass, velocity, and elasticity instantaneously — even on a simple rectangle.',
    tryThis:
      'Jump repeatedly or drop from the high ledge and crank Intensity up to 50%. Notice how area stays 100% constant and feet stay planted at the bottom-center anchor.',
    examples: ['Celeste', 'Super Mario Bros. Wonder', 'Hollow Knight'],
    promptTip:
      'Apply spring-damped, volume-preserving squash-and-stretch anchored at bottom-center: drive a 1D spring stretch value with scaleY = 1 + stretch and scaleX = 1 / scaleY on jump launch and landing.',
  },
  createState: () => ({
    stretch: 0,
    vel: 0,
  }),
  onTick(dt, { params, state }) {
    const k = params.stiffness;
    const damping = Math.sqrt(k) * 1.15;
    const acc = -k * state.stretch - damping * state.vel;
    state.vel += acc * dt;
    state.stretch += state.vel * dt;
  },
  onEvent(event, payload, { params, state }) {
    const a = params.amount;
    if (event === 'jumped') {
      state.stretch = a * 1.1;
      state.vel = 0;
    } else if (event === 'landed') {
      const p = payload as { impactVy: number };
      const impact = Math.min(1.25, p.impactVy / 580);
      state.stretch = -a * 0.85 * impact;
      state.vel = 0;
    } else if (event === 'swing') {
      state.stretch = -a * 0.4;
    }
  },
  pipelines: {
    spriteScale(scale, { state }) {
      // Exact constant-area volume preservation: scaleX * scaleY === 1
      const sy = Math.max(0.55, Math.min(1.65, 1 + state.stretch));
      const sx = 1 / sy;
      return {
        x: scale.x * sx,
        y: scale.y * sy,
      };
    },
  },
  renderXray(g, { state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h;
    const sy = Math.max(0.55, Math.min(1.65, 1 + state.stretch));
    const sx = 1 / sy;

    g.strokeStyle = 'rgba(242, 234, 219, 0.35)';
    g.setLineDash([3, 3]);
    g.strokeRect(p.x, p.y, p.w, p.h);
    g.setLineDash([]);

    g.strokeStyle = '#E85D3F';
    g.lineWidth = 2;
    const w = p.w * sx;
    const h = p.h * sy;
    g.strokeRect(cx - w / 2, cy - h, w, h);
  },
  getReadout({ state }) {
    const sy = Math.max(0.55, Math.min(1.65, 1 + state.stretch));
    const sx = 1 / sy;
    return `${sx.toFixed(2)}× / ${sy.toFixed(2)}×`;
  },
});
