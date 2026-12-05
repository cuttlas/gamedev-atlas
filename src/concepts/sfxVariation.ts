import { definePlatformerConcept } from '../stages/platformer/api';

interface SfxVarState {
  lastPitch: number;
  lastVolume: number;
  flashTimer: number;
}

export const sfxVariationConcept = definePlatformerConcept<SfxVarState>({
  id: 'randomized-variation-pitch-volume',
  shortName: 'SFX Variation',
  category: 'audio',
  color: '#F97316',
  stage: 'platformer',
  params: [
    {
      id: 'pitchSpread',
      label: 'Pitch ±',
      min: 0,
      max: 0.35,
      step: 0.02,
      defaultValue: 0.14,
      unit: '%',
      detents: [0.08, 0.14, 0.24],
      format: (v) => `±${Math.round(v * 100)}%`,
    },
    {
      id: 'volSpread',
      label: 'Vol ±',
      min: 0,
      max: 0.3,
      step: 0.02,
      defaultValue: 0.12,
      unit: '%',
      detents: [0.1, 0.2],
      format: (v) => `±${Math.round(v * 100)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Repeated jumps, footsteps, and hits sound organic and alive instead of robotic and fatiguing.',
    whyItWorks:
      'Human ears immediately detect identical waveforms played back-to-back ("machine-gunning"). Jittering pitch by ±8–15% and volume by ±10% tricks the brain into hearing distinct physical impacts.',
    tryThis:
      'Jump or punch the dummy 5 times in a row with SFX Variation OFF — hear the robotic repetition. Now switch it ON and listen again!',
    examples: ['Minecraft', 'Hades', 'Nearly every modern AAA & indie game'],
    promptTip:
      'Add randomized pitch (±12%) and gain (±10%) variation whenever playing repeated SFX (footsteps, jumps, hits) to prevent audio machine-gunning.',
  },
  createState: () => ({
    lastPitch: 1,
    lastVolume: 1,
    flashTimer: 0,
  }),
  onTick(dt, { state }) {
    if (state.flashTimer > 0) {
      state.flashTimer = Math.max(0, state.flashTimer - dt);
    }
  },
  pipelines: {
    sfxMod(mod, _eventName, { params, state, rng }) {
      const pJitter = (rng() * 2 - 1) * params.pitchSpread;
      const vJitter = (rng() * 2 - 1) * params.volSpread;
      state.lastPitch = 1 + pJitter;
      state.lastVolume = 1 + vJitter;
      state.flashTimer = 0.6;
      return {
        pitch: mod.pitch * state.lastPitch,
        volume: mod.volume * state.lastVolume,
      };
    },
  },
  renderXray(g, { state, world }) {
    if (state.flashTimer > 0) {
      const p = world.player;
      g.globalAlpha = Math.min(1, state.flashTimer * 2);
      g.fillStyle = '#F97316';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(
        `♪ ${state.lastPitch.toFixed(2)}×`,
        p.x - 4,
        p.y - 26
      );
      g.globalAlpha = 1;
    }
  },
  getReadout({ state }) {
    return `PITCH ${state.lastPitch.toFixed(2)}×`;
  },
});
