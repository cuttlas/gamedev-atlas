import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

export const WAVE16_SHADOWS_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'virtual-shadow-maps',
    shortName: 'Virtual Shadows',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'pageBudget',
        label: 'Virtual Page Budget',
        min: 16,
        max: 128,
        step: 8,
        defaultValue: 64,
        unit: ' pages',
        format: (v) => `${Math.round(v)}`,
      },
      {
        id: 'texelCm',
        label: 'Texel Target',
        min: 0.5,
        max: 4.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: ' cm',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the thin foreground railings throw ugly stair-stepped blocks across the paving — one tiny shadow map is stretched over the whole plaza. ON, every baluster casts a razor-sharp shadow while statues and distant towers stay clean too.',
      whyItWorks:
        'A virtual shadow map is a huge (16K×16K) logical depth image split into 128×128-texel pages. Only the pages that visible pixels actually sample are allocated and rendered, and each pixel picks a mip so its shadow texel is about one screen pixel wide. Resolution follows the camera instead of being spread evenly over the world.',
      tryThis:
        'Toggle OFF/ON while looking at the railing shadows. Enable X-Ray to see the 128×128 page grid light up cyan/green where pages are resident, then shrink the Page Budget until crisp detail starts to coarsen.',
      examples: ['Unreal Engine 5 (Virtual Shadow Maps)', 'Fortnite', 'The Matrix Awakens', 'Lyra Starter Game'],
      promptTip:
        'Use sparse virtual pages for sun shadows: project visible depth samples into light space, pick a clipmap level from pixel footprint, allocate only the touched 128×128 pages (cap with a page budget) and snap the light-space origin to whole texels to stop shimmering.',
    },
  },
  {
    id: 'ray-traced-shadows',
    shortName: 'Ray-Traced Shadow',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'sunRadius',
        label: 'Sun Angular Radius',
        min: 0.02,
        max: 0.35,
        step: 0.01,
        defaultValue: 0.14,
        unit: ' rad',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'rays',
        label: 'Shadow Rays',
        min: 1,
        max: 16,
        step: 1,
        defaultValue: 8,
        unit: ' rays',
        format: (v) => `${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the ring, rod and sphere drop blocky, slightly detached shadows from a coarse shadow map. ON, shadows lock to the floor with razor-sharp contact points and widen into creamy penumbrae with distance — exactly like a real area light.',
      whyItWorks:
        'Each pixel fires rays toward random points on the finite sun disc and intersects them analytically against the sphere, cylinder and ring. The fraction of unblocked rays is the visibility, so penumbra width emerges from geometry — no depth texture, no texel aliasing, no bias, no acne.',
      tryThis:
        'Slide Sun Angular Radius from 0.02 (hard) to 0.35 (huge softbox) and watch the penumbra widen away from contact points while the contact itself stays sharp. Drop Shadow Rays to 1–2 to see the noise that denoisers clean up in real engines.',
      examples: ['Unreal Engine Ray-Traced Shadows', 'Cyberpunk 2077 RT', 'Control', 'Metro Exodus Enhanced'],
      promptTip:
        'For physically exact soft shadows, shoot N jittered rays from the surface point toward random positions on the light’s disc, test them against the occluders, and average the visibility; accumulate or denoise over frames to cut noise.',
    },
  },
  {
    id: 'specular-occlusion',
    shortName: 'Specular Occl',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'occlusionPower',
        label: 'Occlusion Power',
        min: 0,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.4,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'roughness',
        label: 'Surface Roughness',
        min: 0.05,
        max: 0.6,
        step: 0.01,
        defaultValue: 0.2,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the vault’s deep slots go dark in diffuse, yet bright studio reflections still glow inside them like shiny plastic. ON, the false glints vanish from the crevices while exposed edges keep their crisp highlights.',
      whyItWorks:
        'Ambient occlusion only knows how much sky a point sees, so it darkens diffuse light but leaves image-based specular untouched. Lagarde’s specular occlusion, clamp(pow(NdotV + AO, exp2(−16·r − 1)) − 1 + AO, 0, 1), approximates how much of the specular lobe is blocked as a function of view angle, AO and roughness.',
      tryThis:
        'Toggle OFF/ON and stare into the narrow wall slots. Raise Occlusion Power to deepen crevices, lower Roughness to make the leak brighter, and open X-Ray to see the raw 0→1 specular-occlusion mask.',
      examples: ['Frostbite (Lagarde & de Rousiers)', 'Unreal Engine 5', 'Filament', 'Unity HDRP'],
      promptTip:
        'Multiply IBL specular by computeSpecularOcclusion(NdotV, ao, roughness) = saturate(pow(NdotV + ao, exp2(-16*roughness - 1)) - 1 + ao) in addition to multiplying diffuse IBL by ao.',
    },
  },
  {
    id: 'bent-normals',
    shortName: 'Bent Normals',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'bentStrength',
        label: 'Bent Normal Strength',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
        format: (v) => `${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the deep niches glow with warm gold and cool cyan light that could never actually reach them — it leaks straight through the walls. ON, each recess is lit from its open side only, painting a believable warm-to-cool gradient.',
      whyItWorks:
        'The bent normal is the average direction of the unoccluded hemisphere, baked per vertex. Looking up irradiance along that tilted vector (instead of the geometric normal) steers the lookup toward directions that can really see the environment, removing light leaks at almost no cost.',
      tryThis:
        'Toggle OFF/ON, then sweep Bent Normal Strength from 0 to 100%. Open X-Ray to compare the white geometric normals against the cyan bent normals leaning away from the blocking walls.',
      examples: ['Far Cry 4', 'Unreal Engine (DFAO bent normal)', 'Call of Duty: Black Ops III', 'Unity HDRP'],
      promptTip:
        'Bake AO together with the average unoccluded direction (bent normal) per vertex or texel, then sample irradiance, probes or sky with normalize(mix(N, bentN, strength)) multiplied by AO.',
    },
  },
  {
    id: 'capsule-shadows-characters',
    shortName: 'Capsule Shadows',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'softness',
        label: 'Capsule Softness',
        min: 0.1,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.5,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'intensity',
        label: 'Shadow Intensity',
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
        'OFF, the walker seems to hover above a flat, evenly lit floor. ON, buttery-soft shadows hug each foot, leg and arm and follow every step — the character is suddenly standing on the ground.',
      whyItWorks:
        'A skeleton is approximated by six capsules. For every floor pixel, the closest point on each capsule axis becomes a sphere whose solid angle is integrated analytically against the surface normal. Combining the cones gives soft indirect occlusion for the cost of a few dozen ALU ops — no shadow map at all.',
      tryThis:
        'Toggle OFF/ON while the figure walks. Raise Capsule Softness to widen and fade the penumbra, push Shadow Intensity to 1.5, and enable X-Ray to see the 6-capsule proxy rig and the floor’s occlusion contours.',
      examples: ['Unreal Engine Capsule Shadows', 'Fortnite', 'The Last of Us Part II', 'Gears of War 4'],
      promptTip:
        'Approximate each character with ~6 capsules (head, torso, 2 arms, 2 legs), pass their endpoints and radii as uniforms, and in the floor shader accumulate analytic sphere-cone occlusion at the closest point on each capsule axis, scaled by a softness term.',
    },
  },
];
