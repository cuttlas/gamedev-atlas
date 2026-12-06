import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

export const WAVE17_REFL_SKY_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'ray-traced-reflections',
    shortName: 'RT Reflections',
    category: 'reflections',
    color: '#38BDF8',
    stage: '3d-diorama',
    params: [
      {
        id: 'reflectivity',
        label: 'Reflectivity',
        min: 0.2,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.9,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'roughness',
        label: 'Reflection Roughness',
        min: 0,
        max: 0.4,
        step: 0.01,
        defaultValue: 0.04,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the mirror floor only shows what the camera can already see: pillars behind you are simply missing, and black holes open wherever the reflected object is off-screen or hidden behind the chrome sphere. ON, every neon pillar, ceiling light and wall appears in the floor and on the sphere — including the ones standing behind the viewer.',
      whyItWorks:
        'Screen-space reflections can only sample pixels that were already rendered, so a reflection ray that leaves the frustum (or passes behind a nearer surface) has nothing to read. A ray tracer fires the exact mirror direction r = d − 2(d·n)n against the real scene geometry, so it finds the pillar regardless of where the camera looks, and can continue for a second bounce (floor → sphere → pillar).',
      tryThis:
        'Orbit the camera and watch the floor with RT OFF: reflections vanish at the screen edges and behind the sphere. Switch ON to fill the holes. Enable X-Ray: white pixels are reflections of on-screen geometry, cyan pixels are reflections of things SSR could never see. Raise Reflection Roughness to blur the mirror into brushed metal.',
      examples: ['RTX Reflections (Battlefield V)', 'Cyberpunk 2077 RT Reflections', 'Unreal Engine Lumen Reflections', 'Control (Remedy)'],
      promptTip:
        'Use hardware ray queries (or an analytic/BVH ray tracer) for reflections: reflect the view ray about the surface normal, trace it against the scene, shade the hit, and repeat for up to two bounces. Fall back to SSR/probes only when rays are too expensive.',
    },
  },
  {
    id: 'glossy-reflections',
    shortName: 'Glossy Reflect',
    category: 'reflections',
    color: '#38BDF8',
    stage: '3d-diorama',
    params: [
      {
        id: 'roughness',
        label: 'Floor Roughness',
        min: 0.02,
        max: 0.5,
        step: 0.01,
        defaultValue: 0.18,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'stretch',
        label: 'Grazing Stretch',
        min: 0.5,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the floor is either a laser-sharp mirror at every distance (like glass) or dead flat. ON, the totem’s reflection is crisp exactly where it touches the stone and melts into a long soft smear as it recedes — the way a real polished floor behaves.',
      whyItWorks:
        'A rough surface reflects through a GGX lobe whose angular width grows with roughness. The footprint of that lobe on the reflected object grows linearly with the ray’s travel distance: blurRadius ≈ roughness · rayDist. At the contact point the distance is zero so the reflection is sharp; higher up the totem the ray has travelled further, so it blurs. Grazing views also stretch the lobe along the reflection direction.',
      tryThis:
        'Toggle OFF/ON and compare the base of the totem with its tip. Drag Floor Roughness up and watch the far reflection spread wide while the contact point stays hard. Raise Grazing Stretch, then enable X-Ray to see the cone-width gradient from SHARP CONTACT to WIDE LOBE.',
      examples: ['Contact-hardening reflections (UE5 Lumen)', 'Wet asphalt in Cyberpunk 2077', 'Polished marble lobbies', 'Gran Turismo showroom floors'],
      promptTip:
        'Blur reflections with a radius proportional to roughness × hit distance, and stretch the kernel along the reflected direction at grazing angles. Keep the tap near the contact point sharp by clamping the radius to zero as distance → 0.',
    },
  },
  {
    id: 'hybrid-reflections-screen-space-ray-traced-probe-fallback',
    shortName: 'Hybrid Reflect',
    category: 'reflections',
    color: '#38BDF8',
    stage: '3d-diorama',
    params: [
      {
        id: 'cutout',
        label: 'Roughness Cutout',
        min: 0.1,
        max: 0.8,
        step: 0.05,
        defaultValue: 0.45,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'confidence',
        label: 'SSR Confidence',
        min: 0.2,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.8,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, a single baked probe answers every reflection: pillars appear in the wrong place and everything is blurry. ON, nearby pillars are razor-accurate, edge misses are repaired cleanly, and the distant sky still shows up — all at a fraction of the cost of tracing everything.',
      whyItWorks:
        'Each tier is cheap where it is good: SSR reuses on-screen pixels (very cheap, but blind off-screen), ray tracing fills the pixels SSR rejected because of low confidence or occlusion, and a parallax-free cubemap probe covers far sky where precision does not matter. A per-pixel cascade picks the cheapest tier whose confidence passes, so cost tracks how hard each pixel really is.',
      tryThis:
        'Toggle OFF/ON and compare pillar reflections. Turn on X-Ray to colour every floor pixel by the tier that answered it (cyan = SSR, magenta = ray traced, amber = probe). Lower SSR Confidence to push work onto the ray-traced tier, raise Roughness Cutout to let rougher floors fall back to the probe.',
      examples: ['Unreal Engine 5 Lumen reflections', 'Unity HDRP hybrid reflections', 'Frostbite SSR + probes', 'Battlefield V hybrid RT'],
      promptTip:
        'Implement reflections as a cascade: try SSR first and keep the result when its confidence is high, trace rays for rejected pixels, and finally sample a reflection probe for rays that escape to the sky. Gate by roughness so very rough surfaces skip straight to the probe.',
    },
  },
  {
    id: 'volumetric-fog-froxels',
    shortName: 'Volumetric Fog',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'density',
        label: 'Fog Density',
        min: 0.2,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.2,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'anisotropy',
        label: 'Phase Anisotropy g',
        min: 0,
        max: 0.85,
        step: 0.05,
        defaultValue: 0.6,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the spotlights only paint pools on the floor and the air between them is empty. ON, three glowing shafts of gold, cyan and crimson cut through drifting mist and brighten when you look toward the lamp.',
      whyItWorks:
        'Light only becomes visible in air when particles scatter it toward the eye. The renderer marches the view ray through a camera-aligned grid of froxels (160×90×64), and for every slice evaluates in-scattering = lightColour × spotlightCone × shadow × phase(θ) × density × step. The Henyey–Greenstein phase function p(θ) = (1−g²)/(4π(1+g²−2g·cosθ)^1.5) makes forward scattering (g → 1) bright when you stare into the light.',
      tryThis:
        'Toggle OFF/ON, then drag Fog Density to thicken the mist. Sweep Phase Anisotropy from 0 (even glow) to 0.85 (hot forward-scatter near the lamp). Enable X-Ray to see the froxel slice grid and the scattered-density heatmap.',
      examples: ['Assassin’s Creed Unity (froxel fog)', 'Red Dead Redemption 2 volumetrics', 'Unreal Engine Volumetric Fog', 'Frostbite volumetric lighting'],
      promptTip:
        'Build a 3D froxel grid aligned to the camera frustum, inject density and light per cell, integrate front-to-back along depth with Beer–Lambert transmittance, and apply the result to the scene. Use Henyey–Greenstein for the phase function.',
    },
  },
  {
    id: 'participating-media',
    shortName: 'Particip. Media',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'albedo',
        label: 'Scattering Albedo',
        min: 0.05,
        max: 0.98,
        step: 0.01,
        defaultValue: 0.85,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'extinction',
        label: 'Extinction σt',
        min: 0.2,
        max: 3.0,
        step: 0.05,
        defaultValue: 1.3,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the chamber is a vacuum and the laser crosses it invisibly. ON, the beam becomes a glowing streak: with high albedo it fills the chamber with bright milky steam, with low albedo it turns into dark smoke that swallows the beam.',
      whyItWorks:
        'A medium removes light at rate σt = σa + σs (absorption plus out-scattering) so transmittance falls as T = exp(−σt·d) (Beer–Lambert). Only the scattered part σs = σt·albedo is redirected toward the eye as in-scattered glow; the absorbed part σa becomes heat. Albedo = σs/σt therefore decides whether the medium looks like bright cloud or dark soot.',
      tryThis:
        'Toggle OFF/ON, then slide Scattering Albedo from 0.05 (soot) to 0.98 (cloud) and watch the same extinction look completely different. Raise Extinction σt to see the beam attenuate faster. X-Ray splits the chamber into absorption (σa) and in-scattering (σs) views.',
      examples: ['Cloud and smoke rendering (Disney Moana)', 'Pixar volumetric fog', 'Medical scattering tissue models', 'God-rays in Unreal / Unity HDRP'],
      promptTip:
        'Ray-march through the medium accumulating radiance L += T · σs · phase · lightIn · dt and updating T *= exp(−σt · dt), where σs = σt · albedo and σa = σt − σs.',
    },
  },
];
