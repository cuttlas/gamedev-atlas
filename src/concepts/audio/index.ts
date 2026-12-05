import type { AudioConceptModule } from '../../stages/audio/types';

export const BUILT_AUDIO_CONCEPTS: AudioConceptModule[] = [
  {
    id: 'spatial-audio-hrtf',
    shortName: 'Spatial Audio (HRTF)',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'rolloff',
        label: 'Distance Rolloff',
        min: 0.5,
        max: 3.5,
        step: 0.25,
        defaultValue: 1.5,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'You can pinpoint where a sound is coming from — left, right, close, or far — even with your eyes closed.',
      whyItWorks:
        'Head-Related Transfer Functions (HRTF) model subtle inter-aural time differences, volume differences, and ear-shape filtering so your brain localizes sounds in 3D space.',
      tryThis:
        'Click Start Audio (headphones recommended!) and drag the orange beacon around the central listener head. Toggle Spatial Audio OFF to hear how flat center-mono audio feels.',
      examples: ['Hellblade: Senua’s Sacrifice', 'Counter-Strike 2', 'Returnal', 'Alien: Isolation'],
      promptTip:
        'Use Web Audio PannerNode with panningModel="HRTF" and inverse distance attenuation, updating source and listener positions every frame to match world coordinates.',
    },
  },
  {
    id: 'occlusion-obstruction',
    shortName: 'Audio Occlusion',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'cutoff',
        label: 'Muffle Cutoff',
        min: 220,
        max: 1600,
        step: 60,
        defaultValue: 520,
        unit: 'Hz',
      },
    ],
    explainer: {
      whatYouFeel:
        'When a sound source moves behind a solid wall, high frequencies vanish and the sound turns warm and muffled — just like hearing footsteps in the next room.',
      whyItWorks:
        'High-frequency sound waves are absorbed by solid walls while low bass passes through. Raycasting from source to listener and driving a low-pass filter instantly grounds audio in architecture.',
      tryThis:
        'Start Audio and drag the sound source behind the concrete wall. Watch the X-Ray line turn red as the low-pass filter clamps down, then toggle Occlusion OFF to hear it blast unnaturally through solid stone.',
      examples: ['Rainbow Six Siege', 'The Last of Us Part II', 'Half-Life: Alyx'],
      promptTip:
        'Raycast between audio emitters and the listener each tick; when geometry blocks line-of-sight, smoothly ramp a low-pass BiquadFilterNode down to ~500Hz and attenuate gain by ~40%.',
    },
  },
  {
    id: 'reverb-zones-convolution-reverb',
    shortName: 'Reverb Zones',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'wetMix',
        label: 'Reverb Mix',
        min: 0.1,
        max: 0.9,
        step: 0.05,
        defaultValue: 0.55,
        unit: '%',
        format: (v) => `${Math.round(v * 100)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'Walking from a small padded room into a stone hallway or huge cavern immediately changes the size of the space you hear.',
      whyItWorks:
        'Convolution reverb convolves a dry sound with a room’s Impulse Response (early reflections + decaying tail). Blending wet/dry mixes by trigger volume makes spaces feel physically real.',
      tryThis:
        'Click Ping Sound inside each of the 3 rooms (Dry Booth, Stone Hall, Cathedral) or drag the emitter between them. Toggle Reverb Zones OFF to hear how lifeless bone-dry audio is.',
      examples: ['Control', 'Resident Evil 2 Remake', 'Battlefield', 'Journey'],
      promptTip:
        'Route world SFX through a wet/dry ConvolverNode send bus; crossfade impulse responses and wet gain smoothly as the player enters different acoustic reverb volumes.',
    },
  },
  {
    id: 'doppler-effect',
    shortName: 'Doppler Effect',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'speed',
        label: 'Flyby Speed',
        min: 0.5,
        max: 2.5,
        step: 0.25,
        defaultValue: 1.25,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
      {
        id: 'intensity',
        label: 'Pitch Shift',
        min: 0.3,
        max: 2.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'A fast ship or rocket sounds higher-pitched as it races toward you, then drops dramatically in pitch the exact instant it zooms past.',
      whyItWorks:
        'Moving sound sources compress wavefronts ahead of them (higher frequency) and stretch wavefronts behind them (lower frequency), proportional to radial velocity relative to the listener.',
      tryThis:
        'Click Start Audio and watch the racer streak past the central listener. Enable X-Ray to see the compressed/stretched wavefront rings, and toggle Doppler OFF to hear how flat constant-pitch flybys feel.',
      examples: ['Forza Horizon', 'Wipeout', 'Star Wars: Squadrons', 'Rocket League'],
      promptTip:
        'Compute radial velocity along the unit vector between emitter and listener each tick and modulate playbackRate/frequency by c / (c + v_radial * dopplerScale).',
    },
  },
  {
    id: 'adaptive-dynamic-music',
    shortName: 'Adaptive Music',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'threat',
        label: 'Combat Threat',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 45,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'The soundtrack reacts seamlessly to gameplay — calm ambient chords during exploration swell into driving drums and intense lead synths as combat heats up.',
      whyItWorks:
        'Vertical remixing runs synchronized musical stems in parallel and smoothly crossfades each layer’s gain based on live game state (threat, boss phase, low health) without ever breaking the beat.',
      tryThis:
        'Start Audio and sweep the Combat Threat slider from 0% (Exploration) to 100% (Boss Fight) — or click the quick-state buttons. Toggle Adaptive Music OFF to hear a static flat loop.',
      examples: ['DOOM Eternal', 'Hades', 'NieR: Automata', 'FTL', 'Portal 2'],
      promptTip:
        'Implement vertical remixing: keep 3–4 synchronized audio stems (ambient, pulse, percussion, lead) playing on a shared clock and smoothly ramp each stem’s GainNode based on combat intensity.',
    },
  },
];

export const BUILT_AUDIO_MAP = new Map<string, AudioConceptModule>(
  BUILT_AUDIO_CONCEPTS.map((c) => [c.id, c])
);
