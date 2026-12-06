import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

/**
 * Wave 17 · World 03 — Global Illumination (batch A):
 *   radiance-cache-irradiance-cache · ddgi-dynamic-diffuse-gi-probes · surfels ·
 *   voxel-gi · screen-space-gi-ssgi
 */
const GRID_LABELS = ['3×2×3', '4×3×4'];
const VOXEL_LABELS = ['16³', '32³', '64³'];

export const WAVE17_LIGHT_A_CONCEPTS: Diorama3DConceptModule[] = [
  {
    id: 'radiance-cache-irradiance-cache',
    shortName: 'Radiance Cache',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'cell',
        label: 'Cache Cell Size',
        min: 0.3,
        max: 2.0,
        step: 0.1,
        defaultValue: 0.8,
        unit: 'm',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'blend',
        label: 'Cache Blend',
        min: 0,
        max: 1.5,
        step: 0.05,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the amber and teal bounce light on the walls and stone sculptures crawls with blotchy, flickering grain — every pixel only gets one lucky sample. ON, the very same light resolves into a smooth, noise-free wash that glides gently as the sun swings across the gallery.',
      whyItWorks:
        'Indirect diffuse light changes slowly in space, so it does not need to be recomputed per pixel. A radiance / irradiance cache stores the expensive gather at sparse world-space cells (a spatial hash) and every nearby pixel trilinearly interpolates those entries. One expensive result is reused by a dozen pixels, so noise is averaged away for free.',
      tryThis:
        'Toggle OFF/ON and watch the grain vanish. Drag Cache Cell Size up to 2.0 m for a blurrier, cheaper cache, down to 0.3 m for sharper detail with many more entries, then enable X-Ray to see the cache nodes coloured by their stored irradiance and their interpolation rings.',
      examples: ['Unreal Engine Lumen Screen/World Radiance Cache', 'Irradiance Caching (Ward 1988)', 'RTXGI / Radiance Cascades', 'Pixar RenderMan'],
      promptTip:
        'Quantise world position to a grid cell (hash it), store irradiance per cell with a refresh stagger, and at shading time trilinearly blend the 8 surrounding cache entries weighted by normal similarity; fall back to a fresh gather only where entries are missing.',
    },
  },
  {
    id: 'ddgi-dynamic-diffuse-gi-probes',
    shortName: 'DDGI Probes',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'density',
        label: 'Probe Grid Density',
        min: 0,
        max: 1,
        step: 1,
        defaultValue: 1,
        unit: '',
        detents: [0, 1],
        format: (v) => GRID_LABELS[Math.round(v) === 0 ? 0 : 1],
      },
      {
        id: 'bounce',
        label: 'Bounce Intensity',
        min: 0,
        max: 2,
        step: 0.05,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the studio has one flat ambient level — slide the divider or move the glowing floor strip and the walls never react. ON, colour pours out of the strip, wraps around the sliding wall through the doorway, and the room behind the wall stays dark with no light leaking through it.',
      whyItWorks:
        'DDGI places a grid of probes that each store spherical irradiance and a Chebyshev depth-moment (mean distance and mean distance²) every frame. A surface blends its 8 surrounding probes, but a Chebyshev visibility test down-weights any probe that cannot actually see the shaded point, so probes on the far side of a wall contribute nothing.',
      tryThis:
        'Toggle OFF/ON and watch the walls respond as the divider slides. Switch the probe grid between 3×2×3 and 4×3×4, raise Bounce Intensity to 2.0, then enable X-Ray to see every probe sphere shaded by its live irradiance and the visibility rays turning red where the divider blocks them.',
      examples: ['NVIDIA RTXGI (DDGI)', 'Unreal Engine 5 Lumen probes', 'Call of Duty: Modern Warfare', 'Unity APV (Adaptive Probe Volumes)'],
      promptTip:
        'Keep a 3D grid of probes; each frame trace a few rays per probe, update irradiance and depth-moment textures with hysteresis (lerp ~0.97), then at shading time blend the 8 probes with trilinear × backface × Chebyshev-visibility weights.',
    },
  },
  {
    id: 'surfels',
    shortName: 'GI Surfels',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'radius',
        label: 'Surfel Radius',
        min: 0.15,
        max: 0.8,
        step: 0.05,
        defaultValue: 0.35,
        unit: 'm',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'gain',
        label: 'Bounce Gain',
        min: 0,
        max: 2,
        step: 0.05,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the courtyard is lit by flat uniform ambient — columns and floor are the same dull stone no matter what stands beside them. ON, warm terracotta and cyan light drifts off the walls and tints the nearby floor and columns, strongest right next to each coloured wall.',
      whyItWorks:
        'A surfel is a small oriented disc stuck onto the geometry that caches the irradiance arriving at that spot. Shading simply gathers the nearby surfels, so the expensive light transport is amortised across the surface and stays stable under camera motion. The surfel radius trades detail for coverage and memory.',
      tryThis:
        'Toggle OFF/ON, then drag Surfel Radius from 0.15 m to 0.8 m and watch Active Surfels and Coverage trade off. Raise Bounce Gain for stronger colour bleed and enable X-Ray to see every surfel disc oriented to its surface normal and coloured by its cached light.',
      examples: ['EA SEED Surfel GI', 'Call of Duty: Vanguard', 'Unreal Engine Lumen surface cache cards', 'Frostbite GIBS'],
      promptTip:
        'Spawn surfels on screen-visible surfaces wherever coverage is thin, store position, normal, radius and an irradiance value per surfel, update them with a few rays each frame, and at shading time sum nearby surfels with a smooth radial × normal-alignment weight.',
    },
  },
  {
    id: 'voxel-gi',
    shortName: 'Voxel GI',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'aperture',
        label: 'Cone Aperture',
        min: 15,
        max: 65,
        step: 1,
        defaultValue: 40,
        unit: '°',
        format: (v) => v.toFixed(0),
      },
      {
        id: 'res',
        label: 'Voxel Resolution',
        min: 0,
        max: 2,
        step: 1,
        defaultValue: 1,
        unit: '',
        detents: [0, 1, 2],
        format: (v) => VOXEL_LABELS[Math.min(2, Math.max(0, Math.round(v)))],
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the neon room only gets its direct light — the glowing blocks look pasted on and the arches stay stark white. ON, magenta and cyan glow wraps softly around every arch and pools on the glossy floor, which also picks up mirror-like glints of the emissive blocks.',
      whyItWorks:
        'Voxel Cone Tracing voxelizes the scene into a 3D radiance grid with a mip chain. Instead of many thin rays, a few wide cones march through the mips: as the cone widens it samples ever coarser mips, which integrates large solid angles cheaply. Wide cones give diffuse bounce, a narrow cone gives glossy reflection.',
      tryThis:
        'Toggle OFF/ON, then widen Cone Aperture to blur the glow into a soft wash or narrow it for sharper, patchier light. Step Voxel Resolution from 16³ to 64³ and watch the blockiness vanish, then enable X-Ray to see the translucent voxelized radiance cubes.',
      examples: ['NVIDIA VXGI', 'Crassin et al. — SVOGI (2011)', 'The Tomorrow Children', 'CryEngine SVOTI'],
      promptTip:
        'Voxelize geometry into a 3D texture storing albedo × direct light + emission, build mips, and from each surface point march ~5 cones (normal + 4 tilted) with lod = log2(coneDiameter / voxelSize), accumulating front-to-back until opacity saturates.',
    },
  },
  {
    id: 'screen-space-gi-ssgi',
    shortName: 'Screen-Space GI',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'strength',
        label: 'SSGI Strength',
        min: 0,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.4,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'radius',
        label: 'Sample Radius',
        min: 0.04,
        max: 0.25,
        step: 0.01,
        defaultValue: 0.12,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the white pillars stay dead cold grey right next to the blazing neon. ON, they soak up lush green from the emerald wall and orange from the floor strip — but as the camera pans until the glowing wall leaves the screen, the bounce honestly fades away.',
      whyItWorks:
        'SSGI is a post-process: for every pixel it reconstructs view-space position from the depth buffer, takes a handful of nearby on-screen samples in the normal-oriented hemisphere, and gathers their colour as incoming light weighted by cosθ and distance. It can only see what is on screen — the price of costing just one extra pass.',
      tryThis:
        'Toggle OFF/ON beside the pillars, raise SSGI Strength to 2.5, then widen Sample Radius so green reaches farther. Wait for the camera to pan away from the emerald panel and watch the bounce vanish, and enable X-Ray to see the isolated indirect-bounce buffer.',
      examples: ['SSGI (Ritschel et al. 2009)', 'Unreal Engine Lumen Screen Probes', 'Unity HDRP SSGI', 'GTAO + Bent normals'],
      promptTip:
        'Render colour + depth, reconstruct view position and normal per pixel, take ~12 spiral samples in a screen radius, weight each by max(dot(N, dirToSample), 0) and distance falloff, then blur depth-aware and add the result × albedo to the scene.',
    },
  },
];
