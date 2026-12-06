import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

export const WAVE16_LIGHT_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'global-illumination-gi',
    shortName: 'Global Illum (GI)',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'bounce',
        label: 'Bounce Strength',
        min: 0,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.3,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the white cubes look pasted into the room: their shadowed sides are flat, cold grey. ON, the left faces glow warm crimson and the right faces glow cool cyan — the walls are visibly painting the objects with their own colour.',
      whyItWorks:
        'Direct light is only the first bounce. Light that strikes the red wall is reflected diffusely with the wall’s albedo (1, 0.1, 0.1) and re-illuminates everything the wall can see, weighted by cosθ and 1/d². Summing those indirect contributions is the diffuse term of the rendering equation, and it is what produces colour bleeding.',
      tryThis:
        'Toggle GI OFF/ON and watch the shadowed faces of the cubes. Drag Bounce Strength to 2.5 for an exaggerated bleed, then enable X-Ray to see the isolated indirect irradiance buffer and the bounce-ray arrows.',
      examples: ['Cornell Box (1984)', 'Unreal Engine Lumen', 'Unity Enlighten / APV', 'Metro Exodus RTGI'],
      promptTip:
        'Approximate one-bounce diffuse GI by adding, for each coloured wall, an indirect light whose colour = wallAlbedo × directIrradiance × bounceStrength, positioned in front of the wall and cast inward; or bake irradiance into probes / lightmaps.',
    },
  },
  {
    id: 'multi-bounce-gi',
    shortName: 'Multi-Bounce GI',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'bounces',
        label: 'Light Bounces',
        min: 1,
        max: 4,
        step: 1,
        defaultValue: 3,
        unit: '',
        format: (v) => String(Math.round(v)),
      },
      {
        id: 'albedo',
        label: 'Wall Albedo',
        min: 0.3,
        max: 0.9,
        step: 0.01,
        defaultValue: 0.72,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the inner room of the corridor is pitch black — sunlight never reaches it directly. ON, warm golden light wraps around the corner bounce by bounce, each one dimmer than the last, until the whole alcove glows softly.',
      whyItWorks:
        'Every diffuse bounce multiplies radiance by the wall albedo ρ. After n bounces the surviving energy is ρⁿ, so a corridor of albedo 0.72 still carries 37% of the light after three bounces — but only 8% when albedo is 0.3. A geometric series Σρⁿ gives the total indirect light.',
      tryThis:
        'Toggle OFF/ON, then slide Light Bounces from 1 to 4 and watch the glow creep deeper into the alcove. Drop Wall Albedo to 0.3 to see the light die out quickly. X-Ray colour-codes each surface by the bounce order that lights it.',
      examples: ['Lumen', 'Enlighten', 'Architectural viz (V-Ray, Corona)', 'Control (RTX GI)'],
      promptTip:
        'Model multi-bounce as a geometric series: indirect(n) = sunIrradiance × ρⁿ. Inject one fill light per bounce at successive wall patches along the light path, scaled by albedo to the n-th power.',
    },
  },
  {
    id: 'path-tracing',
    shortName: 'Path Tracing',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'spp',
        label: 'Samples / Frame',
        min: 1,
        max: 8,
        step: 1,
        defaultValue: 2,
        unit: '',
        format: (v) => String(Math.round(v)),
      },
      {
        id: 'depth',
        label: 'Max Bounces',
        min: 1,
        max: 5,
        step: 1,
        defaultValue: 3,
        unit: '',
        format: (v) => String(Math.round(v)),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every frame is a single noisy Monte Carlo sample — snowy speckle and fireflies. ON, the image visibly refines: 1 sample, then 64, then 256 samples per pixel, converging into soft shadows, colour bleeding and mirror reflections.',
      whyItWorks:
        'A path tracer estimates the rendering equation by averaging random light paths per pixel. The estimator is unbiased and its noise falls as 1/√N, so quadrupling samples halves the noise. Progressive accumulation keeps a running mean in a floating-point buffer and restarts when the camera moves.',
      tryThis:
        'Hold still and watch the sample counter climb. Drag to orbit — accumulation resets. Raise Max Bounces for brighter colour bleed; enable X-Ray to see the per-pixel variance heatmap shrink as samples accumulate.',
      examples: ['Blender Cycles', 'Quake II RTX', 'Cyberpunk 2077 Overdrive', 'Pixar RenderMan'],
      promptTip:
        'Per pixel: trace a ray, at each hit add emission × throughput, multiply throughput by albedo, sample a cosine-weighted hemisphere direction and continue. Average into a ping-pong float render target: new = (old × n + sample) / (n + 1).',
    },
  },
  {
    id: 'ray-tracing-hardware-ray-queries',
    shortName: 'Ray Queries',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'rays',
        label: 'Query Rays',
        min: 4,
        max: 32,
        step: 1,
        defaultValue: 16,
        unit: '',
        format: (v) => String(Math.round(v)),
      },
      {
        id: 'range',
        label: 'Ray Range',
        min: 2,
        max: 16,
        step: 0.5,
        defaultValue: 10,
        unit: ' m',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, light leaks straight through the pillars — the statue is lit as if nothing stood in the way. ON, every shading point shoots real rays at the light and stops dead on the first blocking pillar, giving exact hard shadows.',
      whyItWorks:
        'Hardware ray queries (DXR 1.1 RayQuery / VK_KHR_ray_query) let any shader fire an inline ray against the acceleration structure and ask “what did I hit, and how far?”. Shadows, reflections and AO are all just visibility queries: occluded if t_hit < distance to the target.',
      tryThis:
        'Toggle OFF/ON while the light orbits. Raise Query Rays for smoother penumbrae, shorten Ray Range so distant occluders stop counting, and enable X-Ray to see each ray — green when it escapes, red when it hits.',
      examples: ['Metro Exodus Enhanced', 'Control', 'Unreal Engine Lumen HWRT', 'Portal RTX'],
      promptTip:
        'For each shading point, build a ray toward the light, call an inline ray query with TMax = min(distanceToLight, rayRange), and treat any committed hit as shadow. Average over N jittered rays for soft penumbrae.',
    },
  },
  {
    id: 'bvh-blas-tlas',
    shortName: 'BVH / BLAS / TLAS',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'depth',
        label: 'BVH Depth',
        min: 1,
        max: 4,
        step: 1,
        defaultValue: 3,
        unit: '',
        format: (v) => String(Math.round(v)),
      },
      {
        id: 'speed',
        label: 'Ray Sweep Speed',
        min: 0.2,
        max: 2,
        step: 0.1,
        defaultValue: 1,
        unit: '×',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the ray tests every single object — all 16 boxes flash red every frame. ON, the ray descends a tree and only touches the handful of nodes it actually passes through; most of the scene is skipped untouched.',
      whyItWorks:
        'A Bounding Volume Hierarchy wraps groups of objects in nested boxes. If a ray misses a parent box it must miss everything inside, so whole subtrees are pruned: O(log N) tests instead of O(N). GPUs split it into a TLAS (instances in world space) pointing at per-mesh BLAS trees.',
      tryThis:
        'Toggle OFF/ON and compare Box Tests. Raise BVH Depth to 4 for finer pruning, change the sweep speed, and enable X-Ray to see gold root, cyan visited nodes, red leaf hits and dim pruned boxes.',
      examples: ['NVIDIA RTX / OptiX', 'DXR TLAS/BLAS', 'Embree', 'Vulkan KHR acceleration structures'],
      promptTip:
        'Build a binary tree by recursively splitting primitives along the longest axis. Traverse with a stack: test ray vs node AABB, skip on miss, descend on hit, and intersect primitives only at leaves.',
    },
  },
];
