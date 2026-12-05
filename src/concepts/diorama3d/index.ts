import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

export const BUILT_3D_CONCEPTS: Diorama3DConceptModule[] = [
  {
    id: 'pbr-physically-based-rendering',
    shortName: 'PBR Lighting',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'roughness',
        label: 'Roughness',
        min: 0.05,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.25,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'metalness',
        label: 'Metalness',
        min: 0.0,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.85,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'Surfaces react believably to light from every angle — polished metal reflects its environment while matte stone scatters light softly.',
      whyItWorks:
        'Physically Based Rendering enforces energy conservation: a surface cannot reflect more light than it receives. Two intuitive sliders (Roughness & Metalness) accurately model everything from chrome to clay.',
      tryThis:
        'Drag the 3D scene to orbit around the sculpture. Slide Roughness from 0.05 (mirror) to 0.90 (chalk), then toggle PBR OFF to see how flat legacy diffuse shading looks.',
      examples: ['Unreal Engine 5', 'God of War', 'The Last of Us', 'Forza Horizon'],
      promptTip:
        'Use PBR (MeshStandardMaterial / metallic-roughness workflow) with an HDRI/PMREM environment map so reflections and specular highlights obey energy conservation across all lighting angles.',
    },
  },
  {
    id: 'shadow-maps',
    shortName: 'Shadow Maps',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'sunAngle',
        label: 'Sun Angle',
        min: 20,
        max: 160,
        step: 5,
        defaultValue: 55,
        unit: '°',
      },
    ],
    explainer: {
      whatYouFeel:
        'Objects immediately feel anchored to the ground with clear spatial depth instead of floating awkwardly in space.',
      whyItWorks:
        'The GPU first renders the scene from the light’s point of view into a depth texture (the shadow map). During the main pass, any pixel farther from the light than the recorded depth is in shadow.',
      tryThis:
        'Sweep Sun Angle from 20° (long dramatic sunset shadows) to 90° (high noon). Toggle Shadow Maps OFF to see the monoliths instantly lose their sense of height, and toggle X-Ray ON to inspect the light frustum.',
      examples: ['Every modern 3D game', 'Zelda: Breath of the Wild', 'Elden Ring'],
      promptTip:
        'Enable PCFSoftShadowMap on the directional sun light, tighten the shadow camera frustum around the playable area, and tune shadow bias to eliminate shadow acne and peter-panning.',
    },
  },
  {
    id: 'fresnel',
    shortName: 'Fresnel Rim',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'power',
        label: 'Falloff Power',
        min: 1.0,
        max: 6.0,
        step: 0.25,
        defaultValue: 2.75,
        unit: 'p',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'intensity',
        label: 'Rim Glow',
        min: 0.2,
        max: 2.2,
        step: 0.1,
        defaultValue: 1.3,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'Edges facing away from the camera catch a crisp luminous sheen, separating characters, shields, and crystals from dark backgrounds.',
      whyItWorks:
        'In real optics (the Fresnel effect), surfaces become more reflective at grazing angles where the view vector is nearly perpendicular to the surface normal: pow(1 - dot(N, V), power).',
      tryThis:
        'Drag to orbit the crystal and watch the rim glow hug its silhouette from every angle. Turn X-Ray ON to view the raw black-and-white grazing-angle mask.',
      examples: ['Halo Energy Shields', 'Team Fortress 2', 'Zelda: Tears of the Kingdom'],
      promptTip:
        'Add a Fresnel rim term in the fragment shader: float fresnel = pow(1.0 - max(dot(N, V), 0.0), power); blend it with an accent rim color to make silhouettes pop.',
    },
  },
  {
    id: 'height-fog',
    shortName: 'Atmospheric Fog',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'density',
        label: 'Fog Density',
        min: 0.01,
        max: 0.14,
        step: 0.01,
        defaultValue: 0.06,
        unit: '',
        format: (v) => `${Math.round(v * 1000)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'Distant pillars fade softly into mist, creating instant scale, mystery, and crystal-clear foreground-vs-background separation.',
      whyItWorks:
        'Air scatters light over distance (aerial perspective). Blending distant geometry toward a horizon/mist color by exponential depth separates overlapping silhouettes and hides far draw-distance cutoffs.',
      tryThis:
        'Orbit around the pillar canyon and drag Fog Density up and down. Toggle Atmospheric Fog OFF to see how flat and noisy all the overlapping columns look without depth cues.',
      examples: ['Shadow of the Colossus', 'Firewatch', 'Silent Hill', 'Hollow Knight'],
      promptTip:
        'Add exponential atmospheric distance/height fog (THREE.FogExp2 or shader height-fog) matched to the horizon sky color to create depth separation and silhouette clarity.',
    },
  },
  {
    id: 'wind-animation-trunk-branch-leaf',
    shortName: 'Wind Animation',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'strength',
        label: 'Wind Force',
        min: 0.2,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
      {
        id: 'speed',
        label: 'Gust Speed',
        min: 0.5,
        max: 4.0,
        step: 0.25,
        defaultValue: 1.75,
        unit: 'hz',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'A static 3D diorama suddenly breathes — trees sway with weight while grass ripples in travelling gusts across the meadow.',
      whyItWorks:
        'Hierarchical wind offsets each element by its world position (phase shift) and height: heavy trunks sway slowly, while light grass tips flutter faster along a travelling sine wave.',
      tryThis:
        'Crank Wind Force up to 2.2× to simulate a storm, then toggle Wind Animation OFF to feel how dead and plastic a frozen 3D forest feels.',
      examples: ['Ghost of Tsushima', 'Zelda: Breath of the Wild', 'The Witcher 3'],
      promptTip:
        'Animate foliage hierarchically with travelling wind waves: phase-offset each tree/grass blade by world XZ coordinates so gusts ripple across the terrain instead of swaying in unison.',
    },
  },
];

export const BUILT_3D_MAP = new Map<string, Diorama3DConceptModule>(
  BUILT_3D_CONCEPTS.map((c) => [c.id, c])
);
