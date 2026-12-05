import type { ProfilerConceptModule } from '../../stages/profiler/types';

export const BUILT_PROFILER_CONCEPTS: ProfilerConceptModule[] = [
  {
    id: 'culling-frustum-occlusion-distance-small-object',
    shortName: 'Frustum Culling',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'fov',
        label: 'Camera FOV',
        min: 35,
        max: 110,
        step: 5,
        defaultValue: 65,
        unit: '°',
      },
      {
        id: 'range',
        label: 'Draw Distance',
        min: 140,
        max: 420,
        step: 20,
        defaultValue: 280,
        unit: 'm',
      },
    ],
    explainer: {
      whatYouFeel:
        'Huge open worlds run at a locked 60–120fps because the engine never wastes GPU time drawing what you cannot see.',
      whyItWorks:
        'Before submitting draw calls, the CPU/GPU tests each object’s bounding volume against the camera’s frustum planes, max draw distance, and solid occluder walls — skipping 70–90% of the world every frame.',
      tryThis:
        'Move your mouse or drag to aim the camera cone across the field of 140 objects. Watch green (drawn) vs. dimmed (culled) objects, and toggle Culling OFF to see draw time spike past the 16.6ms budget!',
      examples: ['Horizon Zero Dawn', 'Unreal Engine Nanite/HZB', 'Minecraft chunk culling'],
      promptTip:
        'Implement frustum, distance, and occlusion culling before submitting draw calls: test bounding spheres against the 6 camera frustum planes and skip objects hidden behind major occluders.',
    },
  },
  {
    id: 'lod-level-of-detail',
    shortName: 'Level of Detail (LOD)',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'cameraDist',
        label: 'Camera Distance',
        min: 10,
        max: 100,
        step: 2,
        defaultValue: 54,
        unit: 'm',
      },
    ],
    explainer: {
      whatYouFeel:
        'Scenes stay detailed up close without choking the GPU when hundreds of props sit far away on the horizon.',
      whyItWorks:
        'A 10,000-triangle tree occupying 6 pixels on screen wastes vertex shading and causes sub-pixel shimmering. Swapping to simpler meshes (LOD0 → LOD1 → LOD2) by screen-space size cuts triangle counts by 80%+ invisibly.',
      tryThis:
        'Sweep Camera Distance from 10m (close-up) to 100m (far) and watch the mesh cleanly step down from LOD0 (high poly) to LOD2 (low poly). Toggle LOD OFF to see full triangle cost wasted at long range.',
      examples: ['Red Dead Redemption 2', 'The Witcher 3', 'Flight Simulator'],
      promptTip:
        'Create 3–4 LOD tiers per 3D asset (LOD0 100%, LOD1 40%, LOD2 15%, Impostor) and switch based on projected screen-space height with hysteresis to prevent popping.',
    },
  },
  {
    id: 'frame-budget',
    shortName: 'Frame Budget (16.6ms)',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'load',
        label: 'Scene Complexity',
        min: 20,
        max: 100,
        step: 5,
        defaultValue: 60,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'Smooth, consistent motion with zero micro-stutters — even when big explosions or AI waves happen.',
      whyItWorks:
        'At 60 FPS you have exactly 16.67 milliseconds per frame for Physics, AI, Shadows, and Rendering combined. Exceeding that budget by even 1ms drops you to 30 FPS (or causes a visible hitch).',
      tryThis:
        'Watch the moving smoothness puck on the right while sweeping Scene Complexity. Toggle Frame Budget Optimization OFF to inject unbudgeted spikes and watch the graph smash through the 16.6ms red line!',
      examples: ['DOOM Eternal (id Tech 7)', 'Factorio', 'Nintendo 60fps titles'],
      promptTip:
        'Profile every subsystem against a strict 16.6ms (60fps) frame budget, track p99 / 1% low frame times, and time-slice or amortize heavy AI/streaming work across multiple frames.',
    },
  },
  {
    id: 'overdraw',
    shortName: 'Overdraw Heatmap',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'layers',
        label: 'Particle Layers',
        min: 6,
        max: 48,
        step: 3,
        defaultValue: 24,
        unit: '×',
      },
    ],
    explainer: {
      whatYouFeel:
        'Walking into thick smoke, fog, or magic particle bursts stays buttery smooth instead of tanking your framerate.',
      whyItWorks:
        'Translucent pixels cannot use early-Z rejection — the GPU must shade every overlapping layer. Stacking 24 large smoke quads forces the GPU to shade the same pixel 24 times (fill-rate bottleneck).',
      tryThis:
        'Crank Particle Layers to 48× with X-Ray (Thermal Heatmap) ON to see white-hot fill-rate danger zones. Toggle Overdraw Optimization ON to tighten particle cutouts & cap stack depth!',
      examples: ['Overwatch VFX budgets', 'Apex Legends', 'Mobile GPU optimization'],
      promptTip:
        'Minimize translucent overdraw by trimming empty transparent borders on particle sprites (tight cutout meshes), sorting front-to-back for opaques, and capping max overlapping VFX layers.',
    },
  },
  {
    id: 'telemetry-heatmaps',
    shortName: 'Telemetry & Heatmaps',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      {
        id: 'samples',
        label: 'Playtest Runs',
        min: 20,
        max: 300,
        step: 20,
        defaultValue: 160,
        unit: 'runs',
      },
    ],
    explainer: {
      whatYouFeel:
        'Levels feel mysteriously well-paced — traps feel fair, sightlines guide you naturally, and dead ends rarely waste your time.',
      whyItWorks:
        'Recording anonymous player positions and death coordinates across hundreds of playtests reveals invisible design flaws instantly: an unfair spike pit glows bright red, while an ignored secret room stays ice cold.',
      tryThis:
        'Toggle Telemetry Heatmap ON to expose the unfair death choke-point and the forgotten north corridor! Click anywhere on the map to log extra playtest death events live.',
      examples: ['Halo 3 Bungie Heatmaps', 'Valve (Half-Life 2 / Portal)', 'Celeste'],
      promptTip:
        'Log lightweight playtest telemetry (timestamped player XZ positions, death locations, and quit points) and render a 2D spatial heatmap overlay in the level editor to spot difficulty spikes.',
    },
  },
];

export const BUILT_PROFILER_MAP = new Map<string, ProfilerConceptModule>(
  BUILT_PROFILER_CONCEPTS.map((c) => [c.id, c])
);
