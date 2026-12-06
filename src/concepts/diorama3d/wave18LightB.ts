import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

/**
 * Wave 18A · World 03 — Light & Monte Carlo sampling (batch B):
 *   restir-di-gi · importance-sampling · next-event-estimation · russian-roulette
 */
export const WAVE18_LIGHT_B_CONCEPTS: Diorama3DConceptModule[] = [
  {
    id: 'restir-di-gi',
    shortName: 'ReSTIR DI / GI',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'candidates',
        label: 'Candidate Lights (M)',
        min: 1,
        max: 32,
        step: 1,
        defaultValue: 16,
        unit: '',
        format: (v) => v.toFixed(0),
      },
      {
        id: 'reuse',
        label: 'Spatiotemporal Reuse',
        min: 0,
        max: 1,
        step: 0.05,
        defaultValue: 0.85,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, 64 coloured lanterns light the gallery but every pixel may only afford ONE random light, so 63 times out of 64 it picks the wrong one: the floor and sculptures boil with violent multicoloured fireflies. ON, the very same 64 lights and the very same single shadow ray per pixel resolve into smooth, crisp, correctly coloured illumination with sharp shadows, even while the camera orbits.',
      whyItWorks:
        'ReSTIR runs Resampled Importance Sampling: each pixel draws M cheap candidate lights, weights each by its unshadowed contribution (the target pdf), and keeps just one in a reservoir — so the survivor is almost always a light that actually matters. Only that survivor costs a shadow ray. Then the reservoirs are merged with the reprojected previous frame (temporal) and nearby pixels (spatial): w = p̂(y) · W · M. Every pixel silently inherits the candidates of hundreds of neighbours, so the effective sample count M_eff explodes while the cost stays at 1 shadow ray per pixel.',
      tryThis:
        'Toggle OFF/ON and watch the fireflies collapse into clean light pools. Drag Candidate Lights down to 1 to see ReSTIR starve, then drag Spatiotemporal Reuse to 0 to lose the history while keeping the candidates. Enable X-Ray: the heat colour is the reservoir’s effective sample count M_eff (hot = thousands of inherited samples) and the stripe colour is the ID of the light each pixel chose.',
      examples: ['NVIDIA RTXDI (Cyberpunk 2077 RT Overdrive)', 'ReSTIR GI (Bitterli et al. 2020 / Ouyang et al. 2021)', 'Portal with RTX', 'Unreal Engine MegaLights'],
      promptTip:
        'Per pixel: loop M times — pick a random light with pdf 1/N, compute target = luminance of its unshadowed contribution, reservoir-update with w = target / pdf. Trace ONE shadow ray to the winner (W = 0 if occluded). Merge the reprojected previous reservoir (clamp its M to ~20× the candidate count) and a few spatial neighbours using w = target_current(y) · W · M, then shade with contribution · W.',
    },
  },
  {
    id: 'importance-sampling',
    shortName: 'Importance Sampling',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'samples',
        label: 'Samples / Frame (N)',
        min: 2,
        max: 32,
        step: 1,
        defaultValue: 8,
        unit: '',
        format: (v) => v.toFixed(0),
      },
      {
        id: 'roughness',
        label: 'Surface Roughness',
        min: 0.06,
        max: 0.8,
        step: 0.01,
        defaultValue: 0.16,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the gold sculpture and chrome plinth are covered in salt-and-pepper static: almost every random ray flies off in a useless direction and only the occasional lucky one lands in the sun or the coloured softboxes. ON, with exactly the same number of samples per frame, the highlights snap into razor-clean reflections of the sun disc and the two area lights.',
      whyItWorks:
        'A Monte Carlo estimator averages f(x)/p(x). Uniform hemisphere sampling uses p = 1/2π, so a narrow GGX specular lobe (whose peak is ~1/(π·α²)) is hit by only a tiny fraction of rays — huge f divided by a small p on the rare hit, near zero otherwise: enormous variance. Importance sampling draws directions from a pdf shaped like the integrand (GGX visible-normal distribution), so f/p collapses to roughly Fresnel·G1 — a nearly constant weight. Same N, orders of magnitude less variance.',
      tryThis:
        'Toggle OFF/ON, then drag Roughness down toward 0.06: uniform sampling gets worse and worse as the lobe narrows, importance sampling stays clean. Drop Samples to 2 to see the gap widen. Enable X-Ray to open the sampling-lobe inset: OFF scatters dots over the whole dome, ON concentrates them inside the glowing GGX cone around the mirror direction.',
      examples: ['GGX VNDF sampling (Heitz 2018)', 'Disney Principled BSDF in Hyperion', 'Filament / Unreal prefiltered-environment IBL', 'Cycles & Arnold glossy shaders'],
      promptTip:
        'Sample the visible-normal distribution: transform V to the hemisphere configuration, pick a point on the projected disk (warped by (1+Vz)/2), reproject onto the hemisphere to get H, then L = reflect(-V, H). The estimator weight collapses to F·G2/G1 — never divide by a tiny pdf by hand.',
    },
  },
  {
    id: 'next-event-estimation',
    shortName: 'Next-Event Estimation',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'lightSize',
        label: 'Light Source Size',
        min: 0.1,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.25,
        unit: 'm',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'spp',
        label: 'Samples / Frame (spp)',
        min: 1,
        max: 16,
        step: 1,
        defaultValue: 4,
        unit: '',
        format: (v) => v.toFixed(0),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the stone chamber is mostly black with sparse white speckles: the only light is a tiny skylight that random bounce rays almost never find. ON, the room instantly fills with clean direct light and crisp, hard-edged shadows from the pillars and sphere, at the same samples per frame.',
      whyItWorks:
        'A pure path tracer finds a light only by accident: a random cosine-weighted ray must land on the small emitter, with probability ≈ solid angle / π. Next-event estimation stops waiting for luck — at every hit it explicitly samples a point on the light, traces a shadow ray to it and adds Le·f·cosθ·cosθ′ / (r² · p_A). Because a ray can now reach the light two ways, the two strategies are combined with multiple-importance-sampling weights (power heuristic) so nothing is counted twice.',
      tryThis:
        'Toggle OFF/ON and watch the speckles turn into shadows. Shrink the Light Source Size to 0.1 — OFF gets sparser and noisier, ON stays clean (total power stays constant, so the light only gets harder). Raise it to 1.2 for soft penumbrae. Enable X-Ray: ON paints each surface cyan where the shadow ray reaches the light and red where it is blocked, brightness = MIS weight; OFF shows the few BSDF rays that happen to hit the light as yellow dots.',
      examples: ['Pixar RenderMan / Arnold direct lighting', 'Blender Cycles light sampling', 'NVIDIA RTXDI direct illumination', 'Veach & Guibas MIS (SIGGRAPH 1995)'],
      promptTip:
        'At every path vertex: pick a point on each emitter (area → solid-angle pdf = r²/(A·cosθ′)), trace a shadow ray, add throughput · f · Le · cosθ / pdf_light · w_light. When a BSDF-sampled bounce later hits an emitter, add its emission weighted by w_bsdf = pdf_bsdf² / (pdf_bsdf² + pdf_light²).',
    },
  },
  {
    id: 'russian-roulette',
    shortName: 'Russian Roulette',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'survival',
        label: 'Max Survival Prob',
        min: 0.2,
        max: 0.95,
        step: 0.01,
        defaultValue: 0.75,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'maxDepth',
        label: 'Max Depth',
        min: 2,
        max: 10,
        step: 1,
        defaultValue: 8,
        unit: '',
        format: (v) => v.toFixed(0),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the white-and-coral bounce chamber is visibly dim: the corners, the ceiling and the colour bleeding between walls are starved because every path is chopped after two bounces. ON, the room is full of soft indirect light and glowing coral bleed — yet the average path is only ~3 bounces long, a large saving in rays.',
      whyItWorks:
        'Hard truncation throws away every bounce past the cut-off, so the image is biased dark — a systematic energy loss. Russian roulette ends paths probabilistically instead: after a minimum depth, survive with probability q (here min(q_max, throughput)) and, if the path lives, divide its throughput by q. E[contribution] = q · (x/q) + (1−q) · 0 = x, so the estimator stays unbiased: full energy preserved, the expected path length shrinks, and the cost is only a little extra noise.',
      tryThis:
        'Toggle OFF/ON and compare the corner brightness. Raise Max Survival Prob toward 0.95 for fewer terminations (longer paths, less noise); lower it toward 0.2 for aggressive culling (cheaper, noisier). Raise Max Depth to let deep bounces matter. Enable X-Ray to see each pixel’s path termination depth: blue = 1–2 bounces, green = 3–4, yellow / red = 5+.',
      examples: ['Every production path tracer (Arnold, RenderMan, Cycles, PBRT)', 'NVIDIA OptiX / RTX path tracing SDKs', 'Unreal Path Tracer', 'Arnold “depth + RR” controls'],
      promptTip:
        'After the minimum bounce count: q = clamp(max(throughput.rgb), 0.05, q_max); if rand() > q → terminate; else throughput /= q. Never terminate without the division — that is just the biased cut-off in disguise.',
    },
  },
];
