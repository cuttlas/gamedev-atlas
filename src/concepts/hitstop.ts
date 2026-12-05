import { definePlatformerConcept } from '../stages/platformer/api';

interface HitstopState {
  freezeFrames: number;
  maxFrames: number;
  justTriggered: boolean;
  lastHitX: number;
  lastHitY: number;
}

export const hitstopConcept = definePlatformerConcept<HitstopState>({
  id: 'hitstop',
  shortName: 'Hitstop',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'frames',
      label: 'Freeze Frames',
      min: 0,
      max: 14,
      step: 1,
      defaultValue: 5,
      unit: 'f',
      detents: [3, 5, 8],
    },
  ],
  explainer: {
    whatYouFeel:
      'Every strike briefly freezes time on contact, making hits feel heavy, crunchy, and unmistakably connected.',
    whyItWorks:
      'Pausing the simulation for 3–8 frames (50–130ms) while letting screen shake vibrate gives the player’s eye a beat to register the impact — simulating physical resistance.',
    tryThis:
      'Walk up to the crates or training dummy and strike with J / Z / Click. Compare 0 frames (OFF) vs. 5 frames vs. 10 frames — notice how the brief freeze adds instant weight.',
    examples: ['Street Fighter', 'Hades', 'Hollow Knight', 'Zelda: Wind Waker'],
    promptTip:
      'Add hitstop (hit freeze): on melee impact, pause physics/movement updates for 4–6 frames (at 60Hz) while still allowing camera shake and flash shaders to tick.',
  },
  createState: () => ({
    freezeFrames: 0,
    maxFrames: 5,
    justTriggered: false,
    lastHitX: 0,
    lastHitY: 0,
  }),
  onTick(_dt, { state }) {
    if (state.justTriggered) {
      // Preserve exact requested frame count on the first tick after impact
      state.justTriggered = false;
      return;
    }
    if (state.freezeFrames > 0) {
      state.freezeFrames = Math.max(0, state.freezeFrames - 1);
    }
  },
  onEvent(event, payload, { params, state }) {
    if (event === 'hit') {
      const p = payload as { heavy: boolean; x: number; y: number };
      const bonus = p.heavy ? 2 : 0;
      state.freezeFrames = params.frames > 0 ? params.frames + bonus : 0;
      state.maxFrames = Math.max(1, state.freezeFrames);
      state.justTriggered = state.freezeFrames > 0;
      state.lastHitX = p.x;
      state.lastHitY = p.y;
    }
  },
  pipelines: {
    isFrozen(frozen, { state }) {
      return frozen || state.freezeFrames > 0;
    },
  },
  renderXray(g, { state }) {
    if (state.freezeFrames > 0) {
      const ratio = state.freezeFrames / state.maxFrames;
      g.strokeStyle = '#FFF4D6';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(state.lastHitX, state.lastHitY, 18 + (1 - ratio) * 28, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = '#FFF4D6';
      g.font = '700 11px "JetBrains Mono", monospace';
      g.fillText(`FREEZE ${state.freezeFrames}f`, state.lastHitX - 34, state.lastHitY - 32);
    }
  },
  getReadout({ state }) {
    return state.freezeFrames > 0 ? `FROZEN (${state.freezeFrames}f)` : 'RUNNING 60Hz';
  },
});
