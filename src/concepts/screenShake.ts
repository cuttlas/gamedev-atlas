import { definePlatformerConcept } from '../stages/platformer/api';

interface ShakeState {
  trauma: number;
  offsetX: number;
  offsetY: number;
  angle: number;
}

export const screenShakeConcept = definePlatformerConcept<ShakeState>({
  id: 'screen-shake-trauma',
  shortName: 'Screen Shake',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'maxOffset',
      label: 'Amplitude',
      min: 0,
      max: 24,
      step: 1,
      defaultValue: 11,
      unit: 'px',
      detents: [6, 11, 18],
    },
    {
      id: 'decay',
      label: 'Decay',
      min: 1.0,
      max: 6.0,
      step: 0.5,
      defaultValue: 3.0,
      unit: '/s',
      detents: [2.0, 3.0, 4.5],
    },
  ],
  explainer: {
    whatYouFeel:
      'Impacts and heavy landings jolt the camera with a sharp punch that settles smoothly instead of vibrating linearly.',
    whyItWorks:
      'Using a "trauma" value (0–1) and squaring it (`shake = trauma²`) creates a punchy initial kick with a fast, non-nauseating tail — Squirrel Eiserloh’s classic GDC formula.',
    tryThis:
      'Smash the crates (J / Click) or drop from the top ledge to land hard. Turn X-Ray ON to see the Trauma² meter spike and decay cleanly.',
    examples: ['Nuclear Throne', 'Celeste', 'Vlambeer games', 'Doom Eternal'],
    promptTip:
      'Implement trauma-based camera shake: add trauma on impacts (clamped 0..1), decay linearly over time, and compute offset/rotation using shake = trauma * trauma.',
  },
  createState: () => ({
    trauma: 0,
    offsetX: 0,
    offsetY: 0,
    angle: 0,
  }),
  onTick(dt, { params, state, rng }) {
    if (state.trauma > 0) {
      state.trauma = Math.max(0, state.trauma - params.decay * dt);
      const shake = state.trauma * state.trauma;
      state.offsetX = (rng() * 2 - 1) * params.maxOffset * shake;
      state.offsetY = (rng() * 2 - 1) * params.maxOffset * shake;
      state.angle = (rng() * 2 - 1) * 0.025 * shake;
    } else {
      state.offsetX = 0;
      state.offsetY = 0;
      state.angle = 0;
    }
  },
  onEvent(event, payload, { state }) {
    if (event === 'hit') {
      const p = payload as { heavy: boolean };
      state.trauma = Math.min(1, state.trauma + (p.heavy ? 0.65 : 0.42));
    } else if (event === 'crateBroken') {
      state.trauma = Math.min(1, state.trauma + 0.35);
    } else if (event === 'landed') {
      const p = payload as { impactVy: number };
      if (p.impactVy > 480) {
        state.trauma = Math.min(1, state.trauma + 0.28);
      }
    }
  },
  pipelines: {
    cameraOffset(offset, { state }) {
      return {
        x: offset.x + state.offsetX,
        y: offset.y + state.offsetY,
        angle: offset.angle + state.angle,
      };
    },
  },
  renderXray(g, { state, world }) {
    const p = world.player;
    const x = p.x + p.w + 14;
    const y = p.y;
    const h = 40;
    const shake = state.trauma * state.trauma;
    if (state.trauma > 0.01) {
      g.fillStyle = 'rgba(22, 19, 15, 0.8)';
      g.fillRect(x, y, 8, h);
      g.fillStyle = '#E85D3F';
      g.fillRect(x, y + h * (1 - shake), 8, h * shake);
      g.strokeStyle = 'rgba(232, 93, 63, 0.7)';
      g.strokeRect(x, y, 8, h);
    }
  },
  getReadout({ state }) {
    return `TRAUMA ${(state.trauma * 100).toFixed(0)}%`;
  },
});
