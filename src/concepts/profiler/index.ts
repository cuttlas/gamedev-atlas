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
  {
    id: 'instancing-batching',
    shortName: 'Instancing & Batching',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'count',
        label: 'Animated Props',
        min: 100,
        max: 1000,
        step: 50,
        defaultValue: 400,
        unit: '×',
      },
    ],
    explainer: {
      whatYouFeel:
        'Forests, crowds, grass, and debris fill the screen with hundreds of moving props while the game stays locked at 60fps instead of stuttering.',
      whyItWorks:
        'Every individual draw call forces the CPU/driver to validate state and talk to the GPU (~0.06ms each). 400 props = 400 calls = 25ms of pure CPU overhead — blowing the 16.6ms budget. GPU instancing uploads one mesh plus a buffer of per-instance transforms and draws everything in ONE call, so CPU cost stays near-flat no matter how many props you add.',
      tryThis:
        'Slide Animated Props up to 1000 with Instancing OFF and watch the CPU timeline smash far past the 16.6ms line while the field chops along at ~16 FPS. Flip Instancing ON: one tiny batch bar, buttery motion. Turn on X-Ray to color-code every individual draw call.',
      examples: ['Unity GPU Instancing / SRP Batcher', 'Unreal Instanced Static Meshes', 'Assassin’s Creed crowds', 'Minecraft chunk meshes'],
      promptTip:
        'Batch repeated meshes into a single instanced draw call: share one mesh + material, upload per-instance transforms in a GPU buffer (InstancedMesh / drawElementsInstanced) and update instance matrices in bulk instead of issuing one draw per object.',
    },
  },
  {
    id: 'frame-pacing',
    shortName: 'Frame Pacing',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'jitter',
        label: 'Frame Jitter',
        min: 0,
        max: 14,
        step: 1,
        defaultValue: 8,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'Motion looks liquid and effortless when frames arrive at an even rhythm — and visibly shudders when they do not, even though the FPS counter says 60.',
      whyItWorks:
        'Average FPS hides timing. Frames delivered at 8ms, 25ms, 9ms, 24ms still average exactly 16.67ms (60 FPS), but the eye sees objects advance by uneven amounts of time between presents. Steady 16.67ms presentation (vsync + a frame limiter) keeps every step identical.',
      tryThis:
        'Watch the scrolling stripes with Pacing OFF: it reads “60 FPS” yet visibly judders. Drag Frame Jitter from 14ms down to 0ms and watch the interval graph flatten. Toggle Pacing ON for rock-steady 16.67ms. X-Ray shows the ideal-vs-displayed position error.',
      examples: ['Digital Foundry frame-time graphs', 'NVIDIA Reflex / Frame Pacing APIs', 'Console vsync limiters', 'Android Swappy'],
      promptTip:
        'Never judge smoothness by average FPS. Record per-frame present intervals, present on vsync with a frame limiter, and measure interval variance (σ) and worst-case frame times to detect micro-stutter.',
    },
  },
  {
    id: 'percentile-frame-times-p99-1-lows',
    shortName: 'p99 & 1% Lows',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'spike',
        label: 'Spike Frequency',
        min: 0,
        max: 8,
        step: 0.5,
        defaultValue: 2,
        unit: '% frames',
      },
    ],
    explainer: {
      whatYouFeel:
        'A game that reports “58 FPS” can still feel awful: every few seconds the picture freezes for a beat. Percentile metrics put a number on that feeling.',
      whyItWorks:
        'Average FPS divides total frames by total time, so one 45ms stutter hiding among 60 smooth 16.7ms frames barely moves it. Sorting the frame times and reading the 50th / 95th / 99th percentile (and the “1% low” — the average of the worst 1% of frames) exposes the tail where the pain actually lives.',
      tryThis:
        'Leave Spike Frequency at 2% and watch the puck hitch while the average still says ~58 FPS. Toggle Percentiles ON: p99 jumps to ~45ms and 1% Low collapses to ~22 FPS. Drag spikes to 0% and watch every percentile converge. X-Ray marks the worst 1% frames and the average line sitting far from the tail.',
      examples: ['Digital Foundry 1% / 0.1% lows', 'CapFrameX / PresentMon benchmarks', 'Unreal Insights frame-time percentiles', 'Steam Deck performance overlays'],
      promptTip:
        'Record every frame time in a ring buffer and report p50 / p95 / p99 plus the 1% low (mean of the worst 1% of frames) instead of just average FPS; alert on p99 regressions in CI performance tests.',
    },
  },
  {
    id: 'hitches-stutter',
    shortName: 'Hitches & Stutter',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'compile',
        label: 'Shader Compile Cost',
        min: 80,
        max: 250,
        step: 10,
        defaultValue: 160,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'The first time a new spell, explosion, or enemy appears the whole game freezes for a heartbeat — then everything runs smoothly again. That freeze is a hitch.',
      whyItWorks:
        'A never-seen-before material needs its GPU pipeline state compiled. Done synchronously on the render thread, the frame cannot finish until the driver is done — 80–250ms of nothing. Prewarming a pipeline-state cache during the loading screen (or compiling/streaming assets on a worker thread) moves that cost off the frame path, so the effect simply appears.',
      tryThis:
        'Press Spawn New Effect (or wait for the auto-trigger) with Prewarm OFF: the whole world freezes, the frame-time strip spikes, then the scene leaps forward. Flip Prewarm ON and spawn again — zero hitches. X-Ray shows the main-thread vs worker-thread timeline.',
      examples: ['Unreal PSO precaching', 'Unity shader variant warmup', 'Elden Ring shader-compile stutter', 'Vulkan pipeline caches'],
      promptTip:
        'Never compile shaders or load assets synchronously on the frame path: collect pipeline-state objects, prewarm them behind the loading screen from a PSO cache, and stream everything else on worker threads with a per-frame time budget.',
    },
  },
  {
    id: 'impostors',
    shortName: 'Impostors (Billboards)',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'trees',
        label: 'Tree Count',
        min: 50,
        max: 600,
        step: 10,
        defaultValue: 300,
        unit: '×',
      },
      {
        id: 'viewDist',
        label: 'View Distance',
        min: 150,
        max: 450,
        step: 10,
        defaultValue: 300,
        unit: 'm',
      },
    ],
    explainer: {
      whatYouFeel:
        'Vast forests stretch to the horizon at a steady frame rate — and you never notice the distant trees are flat pictures.',
      whyItWorks:
        'Beyond a certain distance a 1,200-triangle pine covers only a few dozen pixels, so its 3D shape is invisible. An impostor bakes the tree into a sprite once and draws it as a camera-facing quad (2 triangles) — ~99.8% fewer vertices per tree with a near-identical silhouette.',
      tryThis:
        'Raise Tree Count to 600 and View Distance to 450m with Impostors OFF: the triangle budget explodes past the 16.6ms line. Flip Impostors ON — the picture barely changes but triangles collapse ~95%. Turn on X-Ray to see amber billboard quads and the swap-radius minimap.',
      examples: ['SpeedTree billboard LODs', 'Unreal Engine impostor baker', 'Horizon Zero Dawn distant foliage', 'Skyrim LOD trees'],
      promptTip:
        'Bake each far-LOD mesh into an atlas of camera-angle sprites and draw it as a camera-facing 2-triangle quad beyond a distance threshold (with a short cross-fade to hide the swap).',
    },
  },
  {
    id: 'cpu-bound-vs-gpu-bound',
    shortName: 'CPU vs GPU Bound',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'res',
        label: 'Resolution Scale',
        min: 50,
        max: 200,
        step: 10,
        defaultValue: 140,
        unit: '%',
      },
      {
        id: 'units',
        label: 'AI / Physics Units',
        min: 50,
        max: 500,
        step: 25,
        defaultValue: 150,
        unit: '×',
      },
    ],
    explainer: {
      whatYouFeel:
        'Dropping resolution makes some games instantly faster and does absolutely nothing in others — the difference is which processor is the bottleneck.',
      whyItWorks:
        'CPU and GPU form a pipeline: the frame rate is set by whichever is slower. Pixel shading cost scales with resolution² (GPU), while AI, physics and draw submission scale with unit count (CPU). Cutting resolution only helps when the GPU bar is the tall one.',
      tryThis:
        'At the default 140% / 150 units the GPU bar is the tall one — drop Resolution Scale and FPS climbs. Then crank AI / Physics Units to 500: CPU becomes the bottleneck and lowering resolution barely moves FPS. Toggle Overlap OFF to serialize the pipeline and watch idle bubbles appear.',
      examples: ['Digital Foundry CPU/GPU benchmarks', 'Cyberpunk 2077 crowd density vs DLSS', 'Total War battles (CPU-bound)', 'Dynamic resolution on consoles'],
      promptTip:
        'Profile before optimizing: compare CPU frame time vs GPU frame time. If GPU-bound, reduce resolution, shader cost and overdraw; if CPU-bound, reduce draw calls, AI/physics ticks and per-frame allocations. Overlap CPU and GPU work by pipelining frames.',
    },
  },
];

export const BUILT_PROFILER_MAP = new Map<string, ProfilerConceptModule>(
  BUILT_PROFILER_CONCEPTS.map((c) => [c.id, c])
);
