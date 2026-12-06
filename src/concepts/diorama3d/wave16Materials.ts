import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

/** Wave 16 — World 03 (3D Diorama) Materials batch. Scenes live in src/stages/diorama3d/wave16Materials.ts. */
export const WAVE16_MATERIALS_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'ggx-microfacet-model',
    shortName: 'GGX Microfacet',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'roughness', label: 'Roughness', min: 0.06, max: 0.85, step: 0.01, defaultValue: 0.32, unit: '', format: (v) => v.toFixed(2) },
      { id: 'lightIntensity', label: 'Light Intensity', min: 1.0, max: 4.0, step: 0.1, defaultValue: 2.4, unit: '', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'Two identical chrome sculptures under one crisp key light. On the left the highlight is a hard-edged disc that dies instantly. On the right (GGX) the same hot core is wrapped in a long, soft skirt that bleeds out toward the silhouette — exactly how polished metal looks in real photographs.',
      whyItWorks:
        'A microfacet BRDF models a surface as countless tiny mirrors; the Normal Distribution Function D(h) says how many face the half-vector. Beckmann / Blinn-Phong use a Gaussian-like falloff that is effectively zero past a few degrees. Trowbridge-Reitz GGX, D = α² / (π((N·H)²(α²−1)+1)²), has a heavy tail that decays polynomially, matching measured materials.',
      tryThis:
        'Slide Roughness from 0.06 up to 0.85 and watch the right-hand skirt widen while the left highlight just blurs. Toggle GGX OFF to force both spheres to Beckmann, then enable X-Ray to see the log-scale NDF curves and per-pixel slope heatmap.',
      examples: ['Unreal Engine 4/5', 'Frostbite (Battlefield)', 'Disney Principled BSDF', 'Unity HDRP'],
      promptTip:
        'Use GGX (Trowbridge-Reitz) for the NDF with α = roughness², pair it with a height-correlated Smith-GGX visibility term and Schlick Fresnel. Avoid Blinn-Phong/Beckmann unless you want a short specular tail.',
    },
  },
  {
    id: 'multi-scatter-energy-compensation',
    shortName: 'Multi-Scatter PBR',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'compensation', label: 'Compensation Strength', min: 0, max: 100, step: 1, defaultValue: 100, unit: '%' },
      { id: 'roughBias', label: 'Base Roughness Bias', min: 0, max: 0.4, step: 0.01, defaultValue: 0.0, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'With compensation OFF, the rough gold balls on the right sink into a dull, muddy brown while the silver ones turn dishwater grey. ON, the entire roughness ramp stays lush, bright and saturated — rough metal looks like metal, not charcoal.',
      whyItWorks:
        'Single-scattering microfacet BRDFs only count the first bounce. On rough surfaces light bounces between micro-valleys before leaving, but that energy is simply discarded — up to ~50% at roughness 1. Kulla-Conty / Fdez-Aguera add it back analytically: f_ms = F_avg² · E_s · E_ms / (1 − F_avg·E_ms), using the split-sum albedo E_s so the result stays energy conserving.',
      tryThis:
        'Toggle OFF/ON and compare the right-most gold sphere. Drag Compensation Strength to blend smoothly, push Base Roughness Bias to 0.4 to darken everything further, then enable X-Ray to see the recovered E_ms energy glow gold only where roughness is high.',
      examples: ['Unreal Engine 5 (Substrate)', 'Filament', 'Frostbite', 'Call of Duty: Black Ops 4'],
      promptTip:
        'Add a multi-scatter term after the single-scatter GGX lobe: Ess = DFG.x + DFG.y, Ems = 1 − Ess, Favg = F0 + (1 − F0)/21, Fms = Favg²·Ess / (1 − Favg·Ems), spec += Fms·Ems · radiance. Multiply direct light by (1 + F0·(1/Ess − 1)).',
    },
  },
  {
    id: 'roughness-metalness-workflow',
    shortName: 'Metal/Rough PBR',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'metalness', label: 'Hero Metalness', min: 0, max: 1.0, step: 0.01, defaultValue: 0.85, unit: '', format: (v) => v.toFixed(2) },
      { id: 'roughness', label: 'Hero Roughness', min: 0.05, max: 0.95, step: 0.01, defaultValue: 0.25, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'A 5×5 calibration wall maps every combination of roughness (left→right) and metalness (bottom→top). With the workflow ON, the bottom row reads as painted plastic with a faint white sheen and the top row as true coloured metal. OFF collapses everything into tinted, plastic-looking blobs.',
      whyItWorks:
        'Metallic/roughness stores two numbers per texel. Dielectrics get a fixed 4% white F0 and a coloured diffuse; conductors have no diffuse and use the albedo as their coloured F0. One mix(0.04, albedo, metalness) keeps the whole thing energy conserving, with roughness controlling highlight width.',
      tryThis:
        'Drag Hero Metalness through 0 → 1 and watch the diffuse tint disappear. Toggle OFF to see legacy spec/diffuse shading, then switch X-Ray on: red = roughness, blue = metalness — real authored maps are almost always black or white in the blue channel.',
      examples: ['glTF 2.0 PBR', 'Substance Painter', 'Unreal Engine', 'Marmoset Toolbag'],
      promptTip:
        'Author metallic/roughness maps: F0 = mix(vec3(0.04), albedo, metalness); diffuseColor = albedo · (1 − metalness). Keep metalness near-binary and use roughness for variation.',
    },
  },
  {
    id: 'detail-maps',
    shortName: 'Detail Maps',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'strength', label: 'Detail Strength', min: 0, max: 2.0, step: 0.05, defaultValue: 1.2, unit: '', format: (v) => v.toFixed(2) },
      { id: 'tiling', label: 'Detail Tiling', min: 4, max: 24, step: 1, defaultValue: 14, unit: '×' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the stone monolith looks soft and low-resolution as the camera glides close — you can almost count the blurry texels. ON, pores, fine grain and micro-scratches snap into razor focus, and the brushed metal panel gains directional scratches, with no bigger base texture at all.',
      whyItWorks:
        'A second, tiny, high-frequency texture is tiled many times over the surface and blended onto the low-frequency base. Normals are combined with Reoriented Normal Mapping (RNM) which keeps the micro-bumps oriented on top of the macro shape, while a distance fade removes the detail where it would shimmer or alias.',
      tryThis:
        'Orbit close to the stone, then toggle OFF/ON. Slide Detail Tiling to 24× for finer grain, Detail Strength to 2.0 for gritty stone, then enable X-Ray: left half is the macro normal, right half is the detail channel alone.',
      examples: ['Halo Infinite terrain', 'Skyrim / Fallout 4', 'Gears of War', 'Unreal Engine detail normals'],
      promptTip:
        'Sample base normal at 1× and a detail normal at N× UVs, blend with RNM (t = vec3(base.xy, base.z + 1); u = vec3(−detail.xy, detail.z); n = t·dot(t,u)/t.z − u) and fade strength by camera distance.',
    },
  },
  {
    id: 'weathering-wear-masks',
    shortName: 'Weathering Masks',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'age', label: 'Age / Weathering', min: 0, max: 100, step: 1, defaultValue: 78, unit: '%' },
      { id: 'rust', label: 'Rust & Grime Intensity', min: 0, max: 1.5, step: 0.05, defaultValue: 1.0, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, a steel pillar, crate and plinth look factory-fresh: spotless uniform paint, sterile as a toy. ON, the same props carry a believable history — mud splashed up from the damp ground, rust streaking from seams and recesses, paint chipped off exposed edges and sun-bleached on the top.',
      whyItWorks:
        'Procedural weathering drives several wear layers from cheap masks: world-height for ground splash, curvature / seam proximity for crevice grime and edge chipping, normal.y for sun exposure — all perturbed by noise. Packing them as RGB lets one texture or shader blend base paint, bare metal, rust and mud.',
      tryThis:
        'Toggle OFF/ON, then drag Age from 0 to 100%: mud climbs from the floor, rust grows from the seams, paint chips off edges. Raise Rust & Grime above 1.0 for neglected industrial decay and flip X-Ray to see the RGB packed mask channels.',
      examples: ['The Last of Us Part II', 'Fallout 4', 'Half-Life: Alyx', 'Substance Painter smart masks'],
      promptTip:
        'Compute masks: edge = curvature·noise, ground = 1 − smoothstep(0, h·age, worldY + noise), crevice = cavity·noise, sun = saturate(normal.y). Pack into RGB, then lerp paint → bare metal (edge), → rust (crevice), → mud (ground).',
    },
  },
];
