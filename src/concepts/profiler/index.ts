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
  {
    id: 'draw-calls',
    shortName: 'Draw Calls',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'objects',
        label: 'Scene Objects',
        min: 50,
        max: 1500,
        step: 50,
        defaultValue: 450,
        unit: '×',
      },
    ],
    explainer: {
      whatYouFeel:
        'A busy courtyard of tiles, crates, characters and sparkles either glides at 60fps or chops along like a slideshow — even though the GPU has barely anything to do.',
      whyItWorks:
        'Every draw call makes the CPU/driver validate state, bind a material and encode a command (~0.05ms each). 450 separate objects = 450 calls = ~26ms of pure submission cost, blowing the 16.6ms budget before the GPU even starts. Batching merges meshes that share a material or texture atlas (static batching for the world, dynamic batching for small movers), so the same picture costs ~4–6 calls and ~1.3ms of CPU.',
      tryThis:
        'Drag Scene Objects to 1500 with Batching OFF and watch the CPU command-buffer bar shoot far past the 16.6ms line while the courtyard chops. Flip Batching ON: a few thick segments, rock-steady 60 FPS. Turn on X-Ray to colour every object by its draw-call ID — rainbow chaos versus four clean material groups.',
      examples: ['Unity Static & Dynamic Batching / SRP Batcher', 'Unreal Engine HLOD & Instanced Static Meshes', 'Mobile sprite atlases (Cocos2d, Phaser)', 'Minecraft chunk meshes'],
      promptTip:
        'Reduce draw calls before reducing triangles: give meshes a shared material and texture atlas, mark non-moving geometry static so it merges at build time, batch small dynamic sprites into one vertex buffer per frame, and track draw-call count per frame as a budgeted metric.',
    },
  },
  {
    id: 'time-slicing-amortization',
    shortName: 'Time Slicing',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'budget',
        label: 'Slice Budget',
        min: 1,
        max: 8,
        step: 0.5,
        defaultValue: 3,
        unit: 'ms',
      },
      {
        id: 'units',
        label: 'Workload Size',
        min: 40,
        max: 300,
        step: 10,
        defaultValue: 160,
        unit: ' units',
      },
    ],
    explainer: {
      whatYouFeel:
        'When the whole army re-plans its path at once, the game freezes for a heartbeat. Spread the same work over a few frames and nothing ever stutters — the answers just arrive a moment later.',
      whyItWorks:
        'Pathfinding, visibility and navmesh rebuilds are big batches of independent small jobs. Run them all in one frame and a ~40ms burst lands on top of normal frame work (a hitch). Time slicing drains a queue each frame only until a millisecond budget is spent, then yields — total work is identical, but every frame stays under 16.6ms and the result is simply amortized over a dozen frames.',
      tryThis:
        'With Slicing OFF press Trigger Pathfind / Rebuild: the world freezes and the frame-time graph spikes past 40ms. Flip Slicing ON and trigger again: a cyan wave sweeps the grid frame by frame while the graph stays flat. Raise Workload Size or shrink Slice Budget to see the latency trade-off. X-Ray shows the exact cells computed this frame and the queue depth.',
      examples: ['Unity Jobs / coroutine-sliced pathfinding', 'Unreal Mass AI & Time-Sliced Tick', 'Recast/Detour tile cache rebuilds', 'The Sims & RTS group path requests'],
      promptTip:
        'Put heavy repeatable work in a queue and process it with a per-frame time budget: loop, check a high-resolution timer after each item, stop when the slice (e.g. 2–4ms) is spent and resume next frame. Always process at least one item so the queue cannot starve.',
    },
  },
  {
    id: 'memory-pools-allocation-free-frames',
    shortName: 'Memory Pools',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'rate',
        label: 'Spawn Rate',
        min: 20,
        max: 300,
        step: 10,
        defaultValue: 140,
        unit: '/s',
      },
    ],
    explainer: {
      whatYouFeel:
        'A bullet-hell stage that runs perfectly for a few seconds, then freezes for a beat every so often — until recycling makes the freezes disappear completely.',
      whyItWorks:
        'Allocating a fresh object per projectile (plus per-frame temporary vectors) fills the heap with garbage. When it crosses the collector threshold the runtime halts everything for a 25–45ms stop-the-world GC — a guaranteed hitch every few seconds. An object pool preallocates a fixed set of slots and recycles dead ones through a free list in O(1): zero bytes allocated per frame, flat heap, no collection, no hitches.',
      tryThis:
        'Leave Pooling OFF and watch the Heap meter climb until the red GC pause freezes every bullet. Press Burst Volley to accelerate it, or raise Spawn Rate. Flip Pooling ON: heap flat, GC count frozen, frame times locked. X-Ray shows slot cells lighting up and dimming instead of a fragmenting heap.',
      examples: ['Unity ObjectPool<T> for bullets & VFX', 'Unreal Niagara particle pools', 'Vampire Survivors-style projectile pools', 'Java/C# game loops avoiding per-frame `new`'],
      promptTip:
        'Never allocate in the hot loop: preallocate N projectile objects at load, keep a free-list stack or ring buffer of indices, acquire/release slots in O(1), reuse temporary vectors, and assert zero allocations per frame in a profiler.',
    },
  },
  {
    id: 'state-changes',
    shortName: 'State Changes',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'objects',
        label: 'Scene Objects',
        min: 40,
        max: 400,
        step: 10,
        defaultValue: 180,
        unit: ' obj',
      },
    ],
    explainer: {
      whatYouFeel:
        'A courtyard packed with metal, foliage, glass and glowing props that holds a steady 60fps instead of choking on invisible driver overhead — the same pixels, a fraction of the cost.',
      whyItWorks:
        'Every time two consecutive draw calls use a different shader program, texture set or blend state, the driver must validate and flush that part of the GPU pipeline. In scene-graph order, four materials are interleaved so ~75% of draws trigger a flush (~135 switches for 180 objects, 20+ ms). Sorting the draw queue by a packed key (Shader → Texture → Blend) before submission groups each material into one pass: 4 clean switches, same image, a few ms.',
      tryThis:
        'With Sorting OFF, watch the red flush ticks carpet the pipeline timeline and the frame graph blow past 16.6ms. Flip Sorting ON: the timeline collapses into 4 solid colour blocks. Raise Scene Objects to 400, then turn X-Ray on to see the numbered submission path jump across the courtyard versus clean per-material passes with switch badges.',
      examples: ['Unreal Engine mesh draw command sorting', 'Unity SRP Batcher & render queues', 'Source engine material sort keys', 'Mobile GPU tilers (Mali / Adreno) draw ordering'],
      promptTip:
        'Build a 64-bit sort key per draw (pass | shader/program id | texture/material id | blend | depth) and radix-sort the queue before submission; sort opaques front-to-back within a material and transparents back-to-front, and count state changes per frame in your profiler.',
    },
  },
  {
    id: 'data-oriented-design-cache-locality',
    shortName: 'Cache Locality',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      {
        id: 'entities',
        label: 'Active Entities',
        min: 500,
        max: 8000,
        step: 500,
        defaultValue: 3000,
        unit: ' ents',
      },
    ],
    explainer: {
      whatYouFeel:
        'Thousands of simulated entities updating every frame without the CPU stalling — the loop simply finishes 4–5× sooner, leaving room for AI, physics and rendering.',
      whyItWorks:
        'A CPU fetches memory in 64-byte cache lines. An Array-of-Structs update chases a pointer to a scattered ~200-byte heap object whose hot x/y/vx/vy floats sit between cold metadata, so each entity drags in 2–3 mostly-useless lines (~65% miss rate, long memory stalls). Structure-of-Arrays packs each hot field into its own contiguous buffer: one fill serves 16 entities, the prefetcher streams the rest, and the hit rate climbs to ~94%+.',
      tryThis:
        'With Data-Oriented layout OFF, watch the L1 hit meter sag and the red memory-stall slice dominate the update cost. Flip it ON: hit rate jumps, update cost drops ~4×. Push Active Entities to 8000, then turn X-Ray on to compare fragmented hot/cold bytes with red miss flashes against fully-blue 64-byte lines.',
      examples: ['Unity DOTS / ECS', 'Unreal Mass Entity', 'Overwatch ECS', 'Mike Acton’s data-oriented design talks'],
      promptTip:
        'Store per-frame hot data as Structure-of-Arrays (separate contiguous x[], y[], vx[], vy[] buffers), keep cold fields (names, inventories, AI blackboards) in separate tables, iterate linearly by index, and avoid per-entity pointers in hot loops.',
    },
  },
  {
    id: 'kill-switches-feature-flags',
    shortName: 'Kill Switches',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      {
        id: 'canary',
        label: 'Canary Rollout',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'When a new feature turns out to be broken in the wild, you switch it off in a heartbeat and players barely notice — instead of watching crash reports climb while a hotfix crawls through build and store review.',
      whyItWorks:
        'Compiled-in features can only be removed by shipping a new build: build, sign, certify, store review, staged rollout — hours to days while the crash rate stays red. Remote feature flags move that decision to a config service: each subsystem sits behind a runtime gate evaluated from a cached CDN config, so flipping the flag (or lowering the canary percentage) bypasses the broken code on live clients within ~100ms, with no redeploy and no downtime.',
      tryThis:
        'Let the auto-incident hit (or press Simulate Live Incident). With Flags OFF, watch crash rate and frame time spike while the hotfix countdown crawls. Switch Flags ON, trigger again, and flip Volumetric Fog off: recovery in ~100ms. Then drop Canary Rollout to 20% before the incident to shrink the blast radius. X-Ray shows the Config CDN → Flag Gate → Subsystem graph and the affected cohort.',
      examples: ['LaunchDarkly / Unleash style flags', 'Fortnite & Call of Duty live-ops hotfix configs', 'Supercell remote config', 'Staged canary rollouts on Steam / console'],
      promptTip:
        'Wrap every risky subsystem in a runtime feature flag read from cached remote config (with a safe local default), roll new builds out to a canary cohort first, and add a one-click kill switch that bypasses the code path without redeploying.',
    },
  },
  {
    id: 'hlod',
    shortName: 'HLOD',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'camDist', label: 'Camera Distance', min: 20, max: 300, step: 5, defaultValue: 175, unit: 'm' },
      { id: 'mergeDist', label: 'HLOD Merge Distance', min: 60, max: 220, step: 5, defaultValue: 110, unit: 'm' },
    ],
    explainer: {
      whatYouFeel:
        'A whole district of 300+ roofs, walls, windows, fences and lamps shrinks to a handful of draws on the horizon — the frame time collapses, yet walking up to a block brings every window and fence post back with no visible pop.',
      whyItWorks:
        'LOD helps one mesh at a time, but 50 tiny props per block still cost 50 draw calls and CPU submission each, even when the whole block covers a few pixels. Hierarchical LOD pre-merges each cluster of props into one baked proxy mesh + atlas material (~15% of the triangles) and swaps it in once the cluster passes a distance threshold: 300 calls become 6, and the triangle load drops ~85%, with hysteresis so blocks never flicker at the boundary.',
      tryThis:
        'With HLOD OFF, drag Camera Distance out to 300m: the town shrinks to a postage stamp but still burns 300 draw calls. Flip HLOD ON — each block swaps to a single proxy as it crosses the Merge Distance. Slide Merge Distance down to 60m to merge earlier, then turn X-Ray on to see per-block hulls and INDIVIDUAL (50 calls) vs HLOD PROXY (1 call) badges.',
      examples: ['Unreal Engine HLOD / World Partition', 'Unity Scene Merge / Simplygon', 'Cities: Skylines distant districts', 'Flight Simulator photogrammetry tiles'],
      promptTip:
        'Group static props into spatial clusters, bake each cluster into one merged proxy mesh with a shared atlas material (~15% triangles), swap to the proxy beyond a per-cluster distance with a few metres of hysteresis, and keep full-detail meshes for close range.',
    },
  },
  {
    id: 'shader-precompilation-pipeline-cache',
    shortName: 'PSO Cache',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'warmth', label: 'Cache Warmth', min: 0, max: 100, step: 5, defaultValue: 100, unit: '%' },
      { id: 'compileMs', label: 'Compile Cost', min: 60, max: 200, step: 10, defaultValue: 120, unit: 'ms' },
    ],
    explainer: {
      whatYouFeel:
        'The first time a fire, lightning or portal effect appears the whole game freezes for a split second — then never again. With a warm shader cache that hitch simply does not exist, even on the very first encounter.',
      whyItWorks:
        'Modern APIs (DX12, Vulkan, Metal) bake shaders + render state into immutable Pipeline State Objects. If a draw needs a PSO the driver has never built, it compiles synchronously on the render thread — tens to hundreds of ms in the middle of a frame. Gathering PSOs offline and precompiling them during load / behind a loading screen (or shipping a driver pipeline cache) turns each first-use into a cache hit at a flat 16.6ms.',
      tryThis:
        'With Precompile OFF, press Spawn Next Effect six times (or wait for the auto-encounters) and watch a red hitch spike freeze the scene for every new VFX. Turn it ON at 100% Cache Warmth: the same effects run flat at 16.6ms. Drop Warmth to 50% to see half the shaders stall, push Compile Cost to 200ms, and use X-Ray for the live PSO table.',
      examples: ['Unreal Engine PSO Precaching / bundled PSO cache', 'Steam Shader Pre-Caching (Vulkan/Proton)', 'Metal Binary Archives', 'Elden Ring & Jedi Survivor shader stutter fixes'],
      promptTip:
        'Record every PSO permutation a play-through touches, ship the list, and precompile it on a worker thread during loading (or persist a driver pipeline cache) so no draw ever triggers a synchronous compile in the render loop; log any runtime compile as a stall.',
    },
  },
  {
    id: 'bandwidth-bound-fill-rate-bound',
    shortName: 'Fill & Bandwidth',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'res', label: 'Resolution Scale', min: 50, max: 200, step: 10, defaultValue: 150, unit: '%' },
      { id: 'layers', label: 'Alpha Layers', min: 1, max: 8, step: 1, defaultValue: 6, unit: '' },
    ],
    explainer: {
      whatYouFeel:
        'The frame crawls at ~30fps even though the shader math is trivial — the GPU is idle on ALU but drowning in pixel writes and texture traffic. Trim the quads and compress the textures and it snaps back to 60fps.',
      whyItWorks:
        'A GPU frame is limited by its slowest stage. Full-screen translucent quads force the ROPs to blend every fragment (read + write the framebuffer) and stream uncompressed textures from VRAM: fragments = pixels × layers × coverage, bytes = fragments × bytes/fragment. At 150% resolution with 6 layers that is ~28M fragments and ~500MB per frame — far past the fill-rate and bandwidth budgets — while the ALUs sit at ~28%. Tight cutout meshes cut coverage, block-compressed textures with a mip bias cut bytes, and resolution scaling cuts pixels.',
      tryThis:
        'With Optimize OFF, watch the ROPs and VRAM gauges slam past 100% while Shader ALU stays low. Drag Alpha Layers to 1 and Resolution Scale to 50% to see them fall back. Flip Optimize ON to restore 60fps, then turn X-Ray on for the per-pixel overdraw heat map and exact GB/s and GPix/s readouts.',
      examples: ['Mobile GPUs (Mali / Adreno) with particle smoke', 'Unreal Quad Overdraw & GPU Visualizer', 'Console 4K particle budgets', 'Alpha-tested foliage with tight cutout cards'],
      promptTip:
        'Profile per GPU stage before optimizing: if ROPs/VRAM are saturated while ALU idles, shrink fragment count (tight cutout geometry, fewer layers, lower res for particles) and bytes per fragment (BC7/ASTC textures, mip bias, 16-bit targets) instead of simplifying shaders.',
    },
  },
  {
    id: 'a-b-captures',
    shortName: 'A/B Captures',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'drift', label: 'Candidate Drift', min: 0, max: 100, step: 5, defaultValue: 45, unit: '%' },
      { id: 'split', label: 'Split Position', min: 10, max: 90, step: 5, defaultValue: 50, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'Subtle lighting, shadow-bias and performance regressions that you would never spot flipping between two screenshots leap out instantly in an aligned swipe, a PSNR number and a glowing diff heat map.',
      whyItWorks:
        'Human eyes are poor at comparing frames across time, and any camera or seed difference hides real changes. A deterministic capture (fixed camera, fixed seed, fixed time step) renders Build A and Build B identically except for the change under test, so a per-pixel diff |A − B| is meaningful: MSE → PSNR = 10·log10(255²/MSE) quantifies drift, amplifying the diff ×8 reveals 2% regressions, and pairing frame-time captures flags perf regressions at the same time.',
      tryThis:
        'With Locked Capture OFF, watch the unaligned frames flip and try to spot what changed. Turn it ON and drag the split handle across the canvas (or the Split Position slider) to wipe between Build A and Build B, then raise Candidate Drift and watch PSNR fall and the frame-time bars show REGRESSION. X-Ray shows the amplified |A − B| × 8 heat map.',
      examples: ['Unreal Automation Screenshot Comparison', 'Unity Test Framework graphics tests', 'Perforce / Jenkins nightly golden-image diffs', 'RenderDoc & PIX frame capture diffing'],
      promptTip:
        'Render both builds from a fixed camera, seed and fixed timestep, save lossless captures, then diff them in CI: compute MSE / PSNR plus a ×8 amplified |A − B| heat map, and fail the build when pixel diff or frame-time delta exceeds a budget.',
    },
  },
  {
    id: 'hierarchical-z-buffer-hzb',
    shortName: 'Hi-Z (HZB)',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'coverage', label: 'Occluder Coverage', min: 15, max: 85, step: 5, defaultValue: 60, unit: '%' },
      { id: 'mip', label: 'Inspect Mip Level', min: 0, max: 4, step: 1, defaultValue: 2, unit: '' },
    ],
    explainer: {
      whatYouFeel:
        'Dense cities and canyons stay smooth because hundreds of props hidden behind the buildings in front of you cost almost nothing — the GPU never even starts shading them.',
      whyItWorks:
        'After the foreground occluders are rendered, their depth buffer is downsampled into a mip chain where every texel stores the MAX (farthest) depth of the 2×2 texels below it. To test a prop you project its bounding box, pick the one mip level where the box covers at most 2×2 texels, and compare its nearest depth against those ≤4 texels: if the prop is farther than the farthest occluder depth in the region, it is provably hidden — an O(1) conservative test instead of testing every pixel. Occluded draws are dropped before vertex and fragment shading ever run.',
      tryThis:
        'With Hi-Z OFF, all 120 props are submitted and shading time stacks up behind the walls. Turn it ON and watch most props cull instantly. Drag Occluder Coverage from 15% to 85% to see the culled share climb, then enable X-Ray and sweep Inspect Mip Level 0 → 4 to watch the max-depth pyramid coarsen and the overlay tint blocks of the screen.',
      examples: ['Unreal Engine HZB occlusion culling', 'Frostbite GPU-driven occlusion culling', 'Assassin’s Creed Unity (GPU depth-pyramid culling)', 'Unity GPU Occlusion Culling (Hi-Z)'],
      promptTip:
        'Render the big occluders into a depth buffer, build a max-depth mip pyramid with a compute pass (each texel = max of its 2×2 children), then test each object’s projected AABB against the single mip where it spans ≤2×2 texels and discard it when its nearest depth is farther than that max.',
    },
  },
  {
    id: 'gpu-driven-rendering',
    shortName: 'GPU-Driven',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'instances', label: 'Scene Instances', min: 200, max: 4000, step: 100, defaultValue: 1800, unit: '' },
    ],
    explainer: {
      whatYouFeel:
        'Scenes with thousands of objects stop being limited by the CPU: the main thread idles at a fraction of a millisecond while the GPU decides for itself what to draw, and the frame rate stays pinned at 60fps.',
      whyItWorks:
        'A CPU-driven renderer loops over every instance for frustum culling, LOD selection and one draw call each — cost scales with N and starves the GPU. In a GPU-driven pipeline the instance data lives in a GPU buffer; the CPU records one DispatchCompute and one DrawIndexedIndirect. A compute shader culls every instance in parallel, atomically compacts the survivors into an indirect-args buffer, and the single indirect multi-draw consumes it without any CPU round trip.',
      tryThis:
        'With GPU-Driven OFF, push Scene Instances toward 4000 and watch the CPU bar blow past 16.6ms while the GPU bar is mostly idle. Flip it ON: CPU submit collapses to ~0.4ms and the GPU compute pass takes over. Enable X-Ray to see counts flow through Scene Buffer → Compute Cull → Indirect Args → Single Multi-Draw.',
      examples: ['Assassin’s Creed Unity', 'Unreal Engine Nanite', 'Ubisoft RedLynx / Trials', 'Unity GPU Resident Drawer'],
      promptTip:
        'Keep all instance transforms in a structured GPU buffer, run a compute shader that frustum-culls and LOD-selects each one, atomically append survivors into a compacted instance buffer plus an indirect-args struct, then issue a single DrawIndexedIndirect / ExecuteIndirect so the CPU never touches per-object work.',
    },
  },
  {
    id: 'streaming',
    shortName: 'World Streaming',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'radius', label: 'Stream Radius', min: 1, max: 4, step: 1, defaultValue: 2, unit: ' sectors' },
      { id: 'bandwidth', label: 'I/O Bandwidth', min: 50, max: 400, step: 10, defaultValue: 180, unit: ' MB/s' },
    ],
    explainer: {
      whatYouFeel:
        'You can cross a huge open world with no loading screens and no stutter — the ground ahead is already there when you arrive, and the memory you left behind quietly disappears.',
      whyItWorks:
        'A whole world will never fit in VRAM (100 sectors ≈ 1,200 MB vs a 512 MB budget). A streaming system keeps only sectors within a load radius of the player, loads them asynchronously nearest-first at the disk’s bandwidth, and evicts them only after they pass a larger hysteresis radius so walking back and forth across a boundary never thrashes load/unload. The result is a bounded memory footprint and a steady frame time.',
      tryThis:
        'Turn Streaming OFF and watch every sector load until VRAM blows past 512 MB and the frame time thrashes. Turn it ON, then roam with WASD / arrows, click-drag the marker, or enable Auto-Roam. Drop I/O Bandwidth to 50 MB/s and outrun the loader, or raise Stream Radius to 4 and hit the memory budget. X-Ray shows the color-coded tiles and both radius rings.',
      examples: ['Breath of the Wild / Tears of the Kingdom', 'Grand Theft Auto V', 'Unreal Engine World Partition', 'Minecraft chunk loading'],
      promptTip:
        'Divide the world into sectors, async-load those within a load radius nearest-first under an I/O bandwidth and VRAM budget, and evict only sectors beyond load radius + 1 (hysteresis) so crossing a boundary never causes load/unload ping-pong.',
    },
  },
  {
    id: 'bisecting-regressions',
    shortName: 'Git Bisect',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'cost', label: 'Build Test Cost', min: 1, max: 10, step: 1, defaultValue: 4, unit: ' min' },
    ],
    explainer: {
      whatYouFeel:
        'A mystery 7ms slowdown hiding somewhere in 64 commits is cornered in six builds instead of dozens — a morning of CI time becomes a coffee break.',
      whyItWorks:
        'Performance is monotonic across history: every commit before the culprit is GOOD and every commit after it is BAD. Testing the middle commit mid = floor((lo + hi) / 2) tells you which half contains the culprit, eliminating half the remaining history with each build. That is O(log N): 64 commits need at most 6 builds, while a linear scan from the newest commit needs O(N). A deterministic performance test (fixed seed, fixed camera) makes the verdict trustworthy.',
      tryThis:
        'With Bisect OFF, press Step Next Build (or Auto-Run) and watch the linear scan crawl backward one commit at a time. Switch Bisect ON, hit New Random Culprit, and step: the interval [lo, mid, hi] halves every build. Raise Build Test Cost to see the CI minutes saved grow, and use X-Ray for the eliminated ranges and complexity comparison.',
      examples: ['git bisect run with a perf-test script', 'Chromium & Firefox regression range finders', 'Unreal / Unity nightly perf-capture bisecting', 'Perforce + Jenkins automated bisect'],
      promptTip:
        'Write a deterministic performance test that exits non-zero when frame time exceeds a threshold, then drive `git bisect start <bad> <good>` and `git bisect run ./perf_check.sh` so CI finds the first bad commit in ⌈log₂ N⌉ builds.',
    },
  },
  {
    id: 'job-system-multithreading',
    shortName: 'Job System',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'cores', label: 'Worker Cores', min: 1, max: 8, step: 1, defaultValue: 6, unit: ' cores' },
      { id: 'scale', label: 'Workload Scale', min: 60, max: 200, step: 5, defaultValue: 125, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'The same busy frame — AI, physics, animation, culling, particles, audio — drops from a ~28ms slideshow to a ~7ms buttery 60fps simply because the other CPU cores finally have something to do.',
      whyItWorks:
        'A frame is a dependency graph of small jobs, not one long function. A job system splits each phase into independent jobs, only releases a phase once everything it depends on has finished (Physics → Animation → Culling → Render), and lets idle worker threads steal queued jobs from busy cores. Total work is unchanged — the frame shrinks toward its critical path instead of the sum of every job.',
      tryThis:
        'With Job System OFF, watch every job queue up on Core 0 past the 16.6ms line while Worker 1–7 sit empty. Flip it ON and the frame collapses to ~7ms. Drag Worker Cores from 8 down to 1 to see the speedup vanish, raise Workload Scale to 200%, and enable X-Ray for the dependency arrows, stolen jobs and per-core utilization.',
      examples: ['Naughty Dog (Last of Us fiber job system)', 'Unity C# Job System + Burst', 'Unreal Task Graph', 'Destiny / Bungie engine jobs'],
      promptTip:
        'Break per-frame work into small independent jobs with explicit dependencies, schedule them on a worker-thread pool with per-thread deques and work stealing, keep render submission on the main thread, and join on the critical path (physics → animation → culling → render) instead of using locks.',
    },
  },
  {
    id: 'dynamic-resolution-upscaling',
    shortName: 'Dynamic Res',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'minScale', label: 'Min Render Scale', min: 50, max: 100, step: 5, defaultValue: 65, unit: '%' },
      { id: 'vfx', label: 'VFX Intensity', min: 50, max: 200, step: 10, defaultValue: 130, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'Explosions and particle storms no longer tank your frame rate — the picture softens for a heartbeat during the heaviest bursts, then snaps back to full sharpness while the game stays locked at 60fps.',
      whyItWorks:
        'Pixel-shader cost scales with the number of shaded pixels, i.e. renderScale². Dynamic resolution scaling measures GPU frame time every frame and solves for the scale that lands on the budget — s′ = s·√((target − fixed) / (frame − fixed)) — dropping fast under pressure, recovering slowly with a headroom check to avoid oscillation, then upscaling the internal image to the display resolution.',
      tryThis:
        'With Dynamic Res OFF (locked 100%), watch each VFX wave blow GPU time to ~30ms. Turn it ON: the internal resolution dips (e.g. 100% → 65%) and frame time stays under 16.6ms. Press Trigger VFX Spike, raise VFX Intensity to 200%, or lift Min Render Scale to 100% to remove its safety net. X-Ray plots frame time against render scale.',
      examples: ['Halo Infinite', 'Call of Duty (Dynamic Res)', 'God of War (2018)', 'Unreal Engine screen percentage / FSR / DLSS'],
      promptTip:
        'Measure last frame’s GPU time, compute scale′ = scale·√((target − fixed)/(frame − fixed)), clamp to [minScale, 1], drop quickly but recover slowly with a deadband, and upscale the internal render target to the display resolution (bilinear, FSR or DLSS) before UI composition.',
    },
  },
  {
    id: 'variable-rate-shading-vrs',
    shortName: 'Variable Rate',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'aggr', label: 'Periphery Coarseness', min: 0, max: 100, step: 5, defaultValue: 75, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'GPU frame time falls by almost half while the hero, the crosshair and the HUD stay perfectly crisp — you only notice the savings when you turn on the heatmap.',
      whyItWorks:
        'Fragment shading is the expensive part of a frame, and smooth fog, sky and screen edges don’t need a unique color per pixel. VRS lets the GPU shade once per 2×2 or 4×4 block of pixels. A shading-rate image assigns each tile a rate from its measured contrast and focal importance: high-contrast and focal tiles stay 1×1, mid-gradient tiles go 2×2, smooth peripheral tiles go 4×4 — cutting fragment invocations by roughly half or more.',
      tryThis:
        'Toggle VRS OFF and ON — the image barely changes but GPU time drops from ~21ms to ~11ms. Drag Periphery Coarseness from 0% (everything 1×1) up to 100% until the periphery visibly blocks up. Enable X-Ray for the red/amber/cyan rate heatmap and per-tile 1×1 / 2×2 / 4×4 labels.',
      examples: ['Gears Tactics (DX12 VRS)', 'Wolfenstein: Youngblood', 'Meta Quest foveated rendering', 'PS5 / Xbox Series VRS'],
      promptTip:
        'Build a shading-rate image from per-tile luminance gradient and a focal/gaze falloff, assign 1×1 for high-contrast and focal tiles, 2×2 for medium and 4×4 for smooth peripheral tiles, and bind it with D3D12 VRS Tier 2 (or Vulkan fragment shading rate) before the main color pass.',
    },
  },
  {
    id: 'visual-regression-testing',
    shortName: 'Visual QA',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'tol', label: 'Diff Tolerance', min: 0.1, max: 4, step: 0.1, defaultValue: 0.5, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'A shifted shadow, a broken font or a wrong bloom tint is caught and blocks the merge before any player ever sees it — instead of silently shipping while CI shows a green checkmark.',
      whyItWorks:
        'A deterministic scene is rendered with a fixed seed and camera, and each candidate screenshot is compared pixel by pixel to a stored golden master. A pixel counts as changed when any channel moves beyond a small threshold; a shot fails when the percentage of changed pixels exceeds the diff tolerance. Too tight and harmless driver noise causes flaky failures; too loose and real regressions slip through.',
      tryThis:
        'With Visual QA ON, press Inject Regression and watch the suite flip to 5 PASS · 1 FAIL — click the failing shot to zoom Golden vs Candidate vs Diff. Turn it OFF and the same regression ships undetected. Drag Diff Tolerance down to 0.1% to see noisy shots go flaky, up to 4% to let the font bug slip through, and enable X-Ray for amplified magenta diff masks.',
      examples: ['Unreal Engine Automation Screenshot Comparison', 'Unity Test Framework Graphics Tests', 'Chromium / Skia Gold', 'Playwright toHaveScreenshot'],
      promptTip:
        'Render deterministic test scenes (fixed seed, camera, time) in CI, store golden-master PNGs, diff each candidate pixel by pixel counting channels beyond a threshold, fail when the changed percentage exceeds a tuned tolerance, and upload the amplified diff mask as a build artifact.',
    },
  },
  {
    id: 'indirect-draws',
    shortName: 'Indirect Draws',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'buckets', label: 'Mesh Buckets', min: 10, max: 200, step: 5, defaultValue: 90, unit: ' buckets' },
    ],
    explainer: {
      whatYouFeel:
        'A scene of 90 mesh buckets goes from a CPU-choked ~19ms of draw submission (about 50fps) to under a millisecond — the frame rate is suddenly limited by the GPU, not by how many draw calls you issue.',
      whyItWorks:
        'Every direct DrawIndexed call makes the CPU validate state and encode a packet, so CPU cost grows linearly with the number of buckets. With indirect drawing the five draw arguments (indexCount, instanceCount, firstIndex, baseVertex, firstInstance — 20 bytes) live in one contiguous GPU buffer, often written by a culling compute shader, and the CPU records a single MultiDrawIndexedIndirect(count = N). Culled buckets just carry instanceCount = 0, so the GPU skips them for free.',
      tryThis:
        'Toggle Indirect OFF to watch the CPU cursor crawl through every bucket and the CPU Time bar blow past the 16.6ms line, then ON to see 1 API call and ~0.8ms. Drag Mesh Buckets from 10 up to 200 to see direct cost scale linearly while indirect barely moves. Enable X-Ray for the live hex dump of the DrawIndexedIndirectCommand buffer — culled slots show instanceCount 0000.',
      examples: ['Assassin’s Creed Unity (GPU-driven culling)', 'Unreal Engine Nanite', 'Frostbite / DICE terrain & foliage', 'Vulkan vkCmdDrawIndexedIndirect / D3D12 ExecuteIndirect'],
      promptTip:
        'Pack per-bucket draw arguments into one GPU buffer of DrawIndexedIndirectCommand structs, let a compute shader zero instanceCount for culled buckets, and issue one MultiDrawIndexedIndirect (or ExecuteIndirect) per pass instead of looping DrawIndexed on the CPU.',
    },
  },
  {
    id: 'async-compute',
    shortName: 'Async Compute',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'compute', label: 'Compute Workload', min: 50, max: 180, step: 5, defaultValue: 110, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'The same eight render passes finish in ~13.9ms instead of ~19.8ms — a free ~6ms of GPU time that turns a missed 60fps frame into a comfortable one without removing any visual feature.',
      whyItWorks:
        'Shadow and depth-only passes are bound by fixed-function hardware and leave most shader ALUs idle. A second hardware queue lets independent compute work (Particle Sim, SSAO, Volumetric Fog) run concurrently on those idle compute units. Fences (SIGNAL / WAIT) enforce the real dependencies: Fog waits for the Shadow Map, SSAO waits for the Depth Prepass, and Lighting waits for all compute to finish. Overlap only helps while there are bubbles to fill — push compute too high and the compute queue itself becomes the critical path.',
      tryThis:
        'With Async Compute OFF, watch every pass queue on the graphics lane (~19.8ms) with low ALU utilization under Shadow Map and Depth. Turn it ON and the three compute passes slide into the second lane, the frame drops to ~13.9ms and the utilization chart fills. Raise Compute Workload to 180% to see the compute chain stretch past G-Buffer and eat the savings. Enable X-Ray for the SIGNAL / WAIT fences and the ALU bubbles.',
      examples: ['DOOM Eternal (async compute)', 'Horizon Zero Dawn (PS4 async particles & culling)', 'Unreal Engine RDG async compute passes', 'Vulkan / D3D12 dedicated compute queues'],
      promptTip:
        'Create a dedicated compute queue, move independent GPU work (particle sim, SSAO, volumetric fog) onto it, and synchronise with explicit fences/semaphores only where data truly depends on another queue — placing compute next to depth-only or shadow passes that leave the ALUs idle.',
    },
  },
  {
    id: 'profiling-gpu-timers',
    shortName: 'GPU Timers',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'depth', label: 'Pipeline Depth', min: 1, max: 3, step: 1, defaultValue: 2, unit: ' frames' },
    ],
    explainer: {
      whatYouFeel:
        'Instead of guessing which pass is slow, you read exact per-pass GPU times and the 10ms Volumetrics hog is flagged the moment it appears — no more optimizing the wrong thing.',
      whyItWorks:
        'The GPU executes frame N−depth while the CPU is already recording frame N, so a CPU timer around submit() measures only encoding cost — until the queue fills and the CPU blocks at present(), which makes the last pass look like the culprit. Timestamp queries are written by the GPU itself between passes; their results become available a few frames later and give true GPU durations for each pass.',
      tryThis:
        'With GPU Timers OFF, click Volumetrics (or RANDOM SPIKE) to inject +8ms and watch the CPU wall-clock blame UI instead. Switch ON to see the exact per-pass GPU times and the ⚠ land on the real culprit. Raise Pipeline Depth to 3 to widen the CPU–GPU skew, and enable X-Ray for the staggered CPU Frame N vs GPU Frame N−depth timeline.',
      examples: ['D3D12 / Vulkan timestamp queries', 'Unity Frame Debugger + GPU profiler', 'RenderDoc / PIX / Nsight GPU timings', 'Unreal Engine stat GPU'],
      promptTip:
        'Wrap every render pass in BeginTimestamp/EndTimestamp queries, resolve them into a readback buffer, and read each result N frames later (ring buffer sized to the pipeline depth) instead of timing GPU work with CPU wall-clock timers.',
    },
  },
  {
    id: 'thermal-throttling',
    shortName: 'Thermal Throttle',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'ambient', label: 'Ambient Temp', min: 20, max: 38, step: 1, defaultValue: 26, unit: '°C' },
      { id: 'power', label: 'Power Target', min: 50, max: 100, step: 5, defaultValue: 100, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'A handheld that ran at a gorgeous 90fps for the first minutes suddenly drops to a choppy ~24fps mid-session — versus a steady, cool 60fps that never falls off a cliff.',
      whyItWorks:
        'A phone or handheld SoC heats up whenever power draw exceeds what the chassis can shed: C·dT/dt = P − (T − T_ambient)/R. Dynamic power scales roughly with work × clock^2.3, so running flat out overshoots the sustainable envelope. At 80°C the hardware governor slashes GPU clocks by ~50% and holds them until the die cools, and frame rate falls even faster than the clock. Pacing the game at 60fps and trimming render scale keeps power below dissipation, so temperature settles instead of runaway.',
      tryThis:
        'With Thermal-Aware Pacing OFF, watch the die temperature climb through 80°C, the clock halve and FPS collapse, then press RESET COOL to run it again. Switch ON and the die settles near 66°C at a rock-solid 60fps. Raise Ambient Temp to 38°C or lower Power Target to see how the envelope shrinks, and enable X-Ray for the 80°C line, the power vs heat-dissipation bar and the thermal-state badge.',
      examples: ['Genshin Impact (mobile thermal modes)', 'Nintendo Switch handheld clocks', 'Android Thermal API / ADPF', 'Steam Deck TDP & frame limiter'],
      promptTip:
        'Query the platform thermal status (Android ADPF thermal headroom / iOS ProcessInfo.thermalState), cap the frame rate at a sustainable 30/60fps, and scale render resolution or effects before the hardware throttles — treat sustained temperature, not peak fps, as the budget.',
    },
  },
  {
    id: 'asset-compression-texture-mesh',
    shortName: 'Asset Compress',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'assets', label: 'Scene Assets', min: 10, max: 160, step: 5, defaultValue: 80, unit: ' assets' },
      {
        id: 'level',
        label: 'Compression Aggression',
        min: 1,
        max: 3,
        step: 1,
        defaultValue: 2,
        unit: '',
        format: (v) => ['Balanced', 'High', 'Ultra'][Math.round(v) - 1] ?? 'High',
      },
    ],
    explainer: {
      whatYouFeel:
        'The same 80-asset scene stops being a 2.1 GB VRAM disaster that blows past a 1 GB budget and takes ~14 seconds to stream in — it fits in ~530 MB and loads in ~3.4 seconds, and the textured mesh looks identical.',
      whyItWorks:
        'Raw RGBA8 textures cost 32 bits per texel and Float32 vertex buffers cost 48 bytes per vertex. Block compression (BC7 on desktop, ASTC on mobile) stores every 4×4 block of 16 texels in a fixed 16 bytes — 8 bits per texel, 4× smaller — by keeping two quantized endpoint colors plus a per-texel index into the gradient between them. Mesh quantization snaps positions to a 10–16-bit grid over the bounding box and packs normals, shrinking vertices ~3×. Because the GPU samples compressed blocks directly, VRAM, memory bandwidth, disk size and load time all shrink together, for a measured PSNR in the mid-30s dB or better.',
      tryThis:
        'With Compression OFF, watch the VRAM bar slam through the red 1 GB budget line and the load strip crawl. Switch ON for the 4× drop. Push Compression Aggression to Ultra (ASTC 6×6, 3.6 bpp) and watch PSNR fall as VRAM falls further. Enable X-Ray to see the live 4×4 block grid on the texture, the two endpoints each block stores, and the exaggerated vertex quantization error vectors.',
      examples: ['Unreal Engine BC7 / ASTC cooking', 'Unity Crunch & ASTC texture import', 'Basis Universal / KTX2 supercompression', 'Draco and meshopt mesh compression'],
      promptTip:
        'Cook textures to BC7 (desktop) or ASTC 6×6 (mobile) with full mip chains, quantize mesh positions to 16-bit and pack normals/tangents (octahedral), and pack the result with a fast entropy codec (Oodle/zstd) so that both VRAM and install size shrink.',
    },
  },
  {
    id: 'shader-permutations',
    shortName: 'Shader Variants',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'features', label: 'Active Material Features', min: 2, max: 8, step: 1, defaultValue: 6, unit: ' features' },
    ],
    explainer: {
      whatYouFeel:
        'A six-feature uber-shader that compiles 256 variants, burns ~20 minutes of build time and bloats the shader cache by ~70 MB collapses to 8 shaders and well under a minute — and every material still renders.',
      whyItWorks:
        'Every #ifdef feature doubles the permutation count: N independent features give 2^N variants, multiplied again by light-count and pass variants. Most combinations are never used by any material. Pruning strips combinations no material references, and the cheap toggles (fog, shadows, IBL, clearcoat) become runtime uniforms or specialization constants evaluated by a uniform branch, which is nearly free because every thread of a draw takes the same path. Only features that change the vertex layout or pipeline state (skinning, tangents, alpha clip) stay as real compile-time variants.',
      tryThis:
        'Compare the OFF counter (2^N × 4 lights) with ON as you drag Active Material Features from 2 to 8. Click the feature chips to mark features as unused by your content and watch the pruned set shrink. Enable X-Ray for the 2^N variant matrix: bright blue cells are compiled, dim crossed cells are pruned or folded into runtime branches.',
      examples: ['Unity shader_feature vs multi_compile', 'Unreal Engine static switches & permutation budget', 'Godot ubershaders with specialization constants', 'Vulkan specialization constants'],
      promptTip:
        'Audit which feature combinations your materials actually use, strip the rest (shader_feature-style), convert cheap toggles into uniforms or specialization constants, and keep only layout- or state-changing features as compile-time variants.',
    },
  },
  {
    id: 'register-pressure-occupancy',
    shortName: 'GPU Occupancy',
    category: 'performance',
    color: '#3B82F6',
    stage: 'profiler',
    params: [
      { id: 'regs', label: 'Registers / Thread', min: 16, max: 128, step: 4, defaultValue: 96, unit: ' VGPRs' },
    ],
    explainer: {
      whatYouFeel:
        'The same pixel shader finishes in about half the GPU time: with 96 registers per thread only 2 of 8 wave slots can fit and the SIMD sits idle waiting on texture fetches; at ~36 registers seven waves are resident and the stalls vanish.',
      whyItWorks:
        'A GPU hides memory latency by switching to another resident wave whenever one waits on a texture fetch — but all resident waves must keep their registers on-chip in one shared register file (64 KB here). Registers per thread × 64 lanes × 4 bytes is the footprint of one wave, so a fatter shader means fewer waves fit and fewer candidates exist to hide a ~340-cycle fetch. Packing temporaries into fp16 and shortening live ranges drops the VGPR count, raising occupancy until the fetch latency is fully covered. Occupancy has diminishing returns once stalls disappear.',
      tryThis:
        'With Low Pressure OFF, watch the red idle gaps appear between ALU bursts on the SIMD issue timeline. Switch ON and the gaps close as extra waves fill the slots. Drag Registers / Thread from 16 to 128 to see occupancy step down as each wave claims more of the register file. Enable X-Ray for the 16×16 register-file allocation map (including stranded leftover registers) and per-wave latency-hiding lanes.',
      examples: ['AMD VGPR occupancy in RGP / Radeon GPU Analyzer', 'NVIDIA Nsight Compute achieved occupancy', 'Unreal Engine fp16 half-precision shaders', 'Mobile GPU mediump / fp16 packing'],
      promptTip:
        'Inspect VGPR counts with your vendor profiler, use fp16 / mediump for color and normal math, shorten live ranges by reordering loads next to their uses, and split mega-shaders until enough waves fit to cover texture latency.',
    },
  },
  {
    id: 'crash-reporting',
    shortName: 'Crash Reporting',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      {
        id: 'fleet',
        label: 'Fleet Size',
        min: 1000,
        max: 100000,
        step: 1000,
        defaultValue: 25000,
        unit: ' players',
        format: (v) => `${Math.round(v / 1000)}k players`,
      },
    ],
    explainer: {
      whatYouFeel:
        'A crash stops being a cryptic hex dump nobody can read and becomes a one-line answer — sim.ts:412 in resolveCollision, with the last player actions leading to it — and thousands of identical fleet crashes collapse into three actionable issues.',
      whyItWorks:
        'A native crash only records raw instruction addresses, which change on every run because of ASLR. A crash pipeline uploads a minidump with the build ID, then resolves every address against the matching DWARF/PDB symbol files to recover function, file and line. Frames are hashed into a stable signature so identical crashes group into one bucket, and the client attaches breadcrumbs (recent player events) plus GPU/OS metadata. Session tracking gives the crash-free session rate to prioritize by.',
      tryThis:
        'With Symbolication OFF, press TRIGGER CRASH and read the raw dump — then watch the fleet feed fill with unique, ungroupable hex lines. Turn it ON and trigger again to see the resolved source line, breadcrumbs and a three-bucket fleet view. Cycle through all three crash types, drag Fleet Size, and enable X-Ray to put raw addresses side by side with their resolved symbols.',
      examples: ['Sentry', 'Unreal Engine Crash Reporter', 'Firebase Crashlytics', 'Backtrace / BugSplat'],
      promptTip:
        'Upload debug symbols (PDB/dSYM/DWARF) for every build in CI, capture minidumps with a build ID, attach the last 20 breadcrumbs and GPU/OS metadata, and group crashes by a hash of the symbolicated top frames.',
    },
  },
  {
    id: 'blind-review',
    shortName: 'Blind Review',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'delta', label: 'Quality Delta', min: 10, max: 100, step: 5, defaultValue: 55, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'When the rewrite is labeled “NEW REWRITE (YOUR PR)” you want it to win — and you keep voting for it even though the old build has cleaner edges and smoother shading. Behind neutral BUILD A / BUILD B labels with the sides reshuffled, your votes suddenly track the pixels.',
      whyItWorks:
        'Expectation bias adds a fixed offset to every judgment: a visible label that says “newer” shifts a reviewer’s decision rule toward that build regardless of the evidence. Double-blind review removes the cue — the labels are neutral, left/right placement is randomized per round from a seed, and the true assignment is revealed only after voting. Five binary votes are also a tiny sample (a perfect 5/5 still has p = 0.031 under pure guessing), so the scorecard reports a binomial p-value instead of pretending to certainty.',
      tryThis:
        'With Blind Review OFF, vote through five rounds with the labels visible and see how the simulated 200-reviewer panel picks the objectively better OLD build far less often than a blind panel. Turn it ON for a fresh session: judge BUILD A vs BUILD B on edges, banding and floor detail. Lower Quality Delta to 10% to feel the limits of human perception, and enable X-Ray to see the hidden ground truth, the shuffle seed and the bias comparison.',
      examples: ['Blind A/B texture-compression shootouts', 'Double-blind audio codec ABX tests', 'ITU-R BT.500 subjective video-quality panels', 'Image-quality bake-offs between engine versions'],
      promptTip:
        'Build a review harness that hides build names behind neutral labels, randomizes left/right placement from a logged seed every round, collects votes before revealing the assignment, and reports a binomial p-value so tiny panels are not over-read.',
    },
  },
  {
    id: 'reference-matching-photo-targets',
    shortName: 'Photo Reference',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'ev', label: 'CG Exposure', min: -2, max: 2, step: 0.05, defaultValue: -0.8, unit: ' EV', format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)} EV` },
      { id: 'temp', label: 'Key Light Color Temp', min: 3200, max: 8500, step: 100, defaultValue: 4400, unit: 'K' },
    ],
    explainer: {
      whatYouFeel:
        'The CG render on its own looks plausible — but beside the real photo it is visibly too dark and too orange. With the grey ball and chrome ball readouts you stop guessing and dial both until every number turns green, and the CG suddenly sits in the photo’s world.',
      whyItWorks:
        'A photographed 18% grey ball is a known linear reflectance of 0.18, which sRGB-encodes to ~118; a chrome ball reveals the light’s direction and specular peak; a color chart pins down white balance. Matching CG radiance (albedo × light × 2^EV × light color) to those measured targets turns subjective “looks right” into numbers: 0.05 EV is ~1.5% in sRGB, and a color temperature mismatch shows up immediately as unequal R·G·B on the grey ball.',
      tryThis:
        'With Calibrated Reference Match OFF, try to match the CG to the photo by eye — then switch ON and read the grey ball (target sRGB 118) and chrome peak (target 249). Raise CG Exposure toward 0 EV and move Key Light Color Temp toward 5600K until the status turns green MATCHED ±2%. Enable X-Ray for the synchronized false-color zebra view that proves the luminance match.',
      examples: ['VFX on-set grey ball / chrome ball HDRI capture', 'Unreal Engine Lighting Reference grey & chrome balls', 'Quixel Megascans color-checker scans'],
      promptTip:
        'Shoot an 18% grey ball, chrome ball and a 24-patch color chart on set; in look-dev, sample the CG render at the same locations, report mid-grey luminance, chrome peak and R·G·B balance, and block approval until all three are within ±2%.',
    },
  },
  {
    id: 'look-development',
    shortName: 'Look Dev',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'albedo', label: 'Base Albedo Brightness', min: 10, max: 255, step: 5, defaultValue: 235, unit: ' sRGB' },
    ],
    explainer: {
      whatYouFeel:
        'The crate looks great in the flattering studio rig — then HARSH NOON blows its bright paint out to featureless white and MOONLIGHT makes it glow like a lamp against a dark world. The same material goes wrong the instant the lighting changes.',
      whyItWorks:
        'Physically based shading multiplies albedo by incoming light, so an albedo above ~240 sRGB (more reflective than fresh snow) or below ~30 sRGB (darker than charcoal) breaks energy conservation and clips or crushes under extreme lighting. A look-dev turntable cycles standardized lighting rigs and validates every material against that measured albedo range before it enters a level, catching problems in minutes instead of in the nighttime level six weeks later.',
      tryThis:
        'With Multi-Rig PBR Look-Dev OFF you only see the studio light, so Base Albedo errors stay hidden. Switch ON and click STUDIO, HARSH NOON, MOONLIGHT and NEON ALLEY. Push Base Albedo past 240 to trip OUT OF RANGE · TOO BRIGHT, or down under 30 for TOO DARK, then enable X-Ray to see out-of-range texels in blue and red plus the active rig’s luma histogram with its clipping spike.',
      examples: ['Substance Painter PBR albedo validation', 'Unreal Engine Base Color view mode', 'Marmoset Toolbag lighting presets', 'Unity Scene View Validate Albedo'],
      promptTip:
        'Add a material validator that rejects base color outside 30–240 sRGB for non-metals, and a turntable viewer with a fixed set of rigs (neutral studio, harsh noon, moonlight, colored neon) that artists must cycle through before signing off an asset.',
    },
  },
  {
    id: 'playtesting',
    shortName: 'Playtesting',
    category: 'production',
    color: '#F43F5E',
    stage: 'profiler',
    params: [
      { id: 'clarity', label: 'Onboarding / Signpost Clarity', min: 0, max: 100, step: 5, defaultValue: 85, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'As the developer you clear the level in about 80 seconds and call it easy. Watching a cohort of 24 players, a dozen of them wander Room 2 for a minute without finding the hidden switch — and quit.',
      whyItWorks:
        'The developer suffers the curse of knowledge: they know where the switch is, so the signpost feels obvious. Observed playtests replace opinion with a funnel — how many players enter each room — plus path traces and dwell time, which reveal the exact room where people stall. Fixing the signpost and replaying the same cohort shows the funnel recover; novices (low insight, low patience) are the canary because they quit first.',
      tryThis:
        'With Observed Playtest Cohort OFF, press RUN COHORT and watch only the developer run the level in seconds with “DEV VERDICT: EASY.” Switch ON to stream 24 live player traces, dwell-time frustration and the completion funnel. Drag Onboarding Clarity from 100% down to 0% and watch Room 2 become the choke point, then enable X-Ray for dwell heat clusters, drop-off skulls and per-room completion bars.',
      examples: ['Valve’s observed playtests', 'Bungie’s Halo 3 playtest heatmaps', 'Steam Next Fest demo funnels'],
      promptTip:
        'Instrument every room with enter/exit/death events, record per-player path traces and dwell time, schedule observed playtests with novices every sprint, and read a room-by-room completion funnel before debating a single design opinion.',
    },
  },
];

export const BUILT_PROFILER_MAP = new Map<string, ProfilerConceptModule>(
  BUILT_PROFILER_CONCEPTS.map((c) => [c.id, c])
);
