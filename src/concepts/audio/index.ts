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
  {
    id: 'ambience-beds',
    shortName: 'Ambience Beds',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'bedLevel',
        label: 'Bed Level',
        min: 10,
        max: 100,
        step: 5,
        defaultValue: 60,
        unit: '%',
        format: (v) => `${Math.round(v)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With the ambience bed on, the world feels alive and each footstep sits inside a place. Switch it off and the same footstep lands in dead, sterile silence — like the game froze.',
      whyItWorks:
        'Real spaces are never silent. A quiet looping bed (wind, room tone, insects) raises the noise floor so dry one-shot SFX are glued into a continuous acoustic scene instead of popping out of digital nothing, and it masks loop and sample seams.',
      tryThis:
        'Click Start Audio, then hit Trigger Footstep a few times with the bed ON. Toggle Ambience OFF and fire it again — hear the silence swallow the step. Raise Bed Level and watch the 3 beds (wind, sub drone, shimmer) on the X-Ray meters.',
      examples: ['Red Dead Redemption 2', 'The Witcher 3', 'Firewatch', 'Journey', 'Skyrim'],
      promptTip:
        'Layer 2–4 looping beds (filtered noise wind with a slow LFO on the cutoff, a low sub drone, sparse randomized one-shots like crickets or chimes) on a dedicated ambience bus at roughly -30 to -40 dBFS, and crossfade the bus gain per biome.',
    },
  },
  {
    id: 'audio-lod',
    shortName: 'Audio LOD',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'lodScale',
        label: 'LOD Distance Scale',
        min: 0.5,
        max: 2,
        step: 0.1,
        defaultValue: 1,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'Drag the emitter away and the sound quietly simplifies — rich and buzzy up close, plainer in the middle, a dull single tone far away — while the live voice count drops. With LOD off, the far sound keeps the full expensive stack that nobody can hear.',
      whyItWorks:
        'Distance-based audio LOD swaps a sound’s complexity by how audible its detail is. Near the listener you pay for layered oscillators, sub and crisp harmonics; far away a simple low-passed voice is perceptually identical but costs a fraction of the voice budget.',
      tryThis:
        'Start Audio and drag the orange emitter across the three rings. Watch the live oscillator count and listen to the timbre step down at 3 m and 6 m. Toggle Audio LOD OFF and drag it far away — same cost, no benefit. Enable X-Ray to see the LOD zones.',
      examples: ['Horizon Zero Dawn', 'Battlefield', 'Wwise Virtual Voices', 'Cyberpunk 2077'],
      promptTip:
        'Define 3 LOD tiers per emitter (full layers, simplified, single filtered voice) switched by listener distance with hysteresis, and cull or virtualize emitters beyond max audible range to protect the voice budget.',
    },
  },
  {
    id: 'sound-priority-voice-limiting',
    shortName: 'Voice Limiting',
    category: 'audio',
    color: '#F97316',
    stage: 'audio',
    params: [
      {
        id: 'maxVoices',
        label: 'Max Voices',
        min: 2,
        max: 10,
        step: 1,
        defaultValue: 4,
        unit: 'voices',
        format: (v) => `${Math.round(v)} voices`,
      },
    ],
    explainer: {
      whatYouFeel:
        'Under heavy spam with limiting ON, the boss explosion always punches through cleanly while trivial footsteps get dropped. With limiting OFF, every sound stacks up, the mix clips and everything turns to mud.',
      whyItWorks:
        'Hardware and mixers have finite voices and finite headroom. A priority-based voice allocator steals the quietest-importance (lowest priority, oldest) voice when the cap is hit, so critical sounds always play and the summed signal never exceeds full scale.',
      tryThis:
        'Start the Stress Test or spam the three pads. With Voice Limiting ON, lower Max Voices to 2 and fire the Boss Explosion — it steals a slot every time. Toggle OFF and watch the peak meter slam into the CLIP line.',
      examples: ['DOOM Eternal', 'Overwatch', 'Fmod / Wwise Voice Stealing', 'Diablo IV'],
      promptTip:
        'Give every sound a priority and keep a fixed voice pool; when full, steal the lowest-priority (then oldest) voice with a ~10ms fade, reject new sounds that rank below everything playing, and budget per-voice gain from the pool size.',
    },
  },
];

export const BUILT_AUDIO_MAP = new Map<string, AudioConceptModule>(
  BUILT_AUDIO_CONCEPTS.map((c) => [c.id, c])
);
