import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

/** Wave 17 — World 03 · 3D Camera & Temporal, final five (all `camera` / #6366F1). */
export const WAVE17_CAMERA_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'image-stability',
    shortName: 'Image Stability',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'stabilityBlend',
        label: 'Stability Blend',
        min: 0.5,
        max: 0.95,
        step: 0.01,
        defaultValue: 0.85,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'panSpeed',
        label: 'Pan Speed',
        min: 0.2,
        max: 2.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every fine detail in the courtyard — the window blinds, the distant fence posts, the thin chrome trims — buzzes, crawls and strobes as the camera pans, even though the camera moves slowly. ON, the very same details glide past calm and rock-steady, as if they were painted on.',
      whyItWorks:
        'Thin geometry is far below the pixel grid, so each frame point-samples a different random slice of it and the result flips between pixels (moiré, crawl). The stable pipeline attacks it three ways at once: a pre-filter band-limits each frame, a sub-pixel Halton jitter makes every frame sample a different position, and a reprojected history is clamped to the current neighbourhood and blended so the samples average instead of fighting.',
      tryThis:
        'Slow the pan to 0.2× — raw sampling still crawls because it is a sampling problem, not a speed problem. Then push Pan Speed to 2× and Stability Blend to 95% for maximum calm. Toggle X-Ray to see the frame-to-frame flicker |curr − prev| × 6 glow red/yellow on the blinds in OFF and fade to black in ON.',
      examples: ['Unreal Engine 5 TSR', 'DLSS / FSR 2 temporal stability', 'Horizon Forbidden West', 'Alan Wake 2'],
      promptTip:
        'Build a temporal stability stack: tent pre-filter the current frame, jitter the projection with Halton(2,3) via setViewOffset, reproject the previous output with depth + previous view-projection, clamp it to the 3×3 min/max, then blend mix(current, history, 0.85); visualise |current − previous| × 6 as a red/yellow flicker map.',
    },
  },
  {
    id: 'taau-temporal-upscaling',
    shortName: 'TAAU Upscaling',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'renderScale',
        label: 'Internal Render Scale',
        min: 35,
        max: 85,
        step: 1,
        defaultValue: 55,
        unit: '',
        format: (v) => `${Math.round(v)}%`,
      },
      {
        id: 'sharpening',
        label: 'Sharpening',
        min: 0,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.45,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the monument looks like a low-resolution screenshot stretched to fit: blurry engravings, blocky edges, antennas that break into dashes. ON, the same low-resolution renders reassemble into a crisp, near-native image — fine floor tiles and hair-thin antennas come back — while shading only ~30% of the pixels.',
      whyItWorks:
        'Each frame is rendered at a fraction of the output resolution with a different sub-pixel Halton jitter, so every frame sees the scene through a slightly shifted pixel grid. The reconstruction pass reprojects the full-resolution history, weights the current low-res samples by their distance to each output pixel, clamps history to the local neighbourhood and accumulates — after a few frames the history has collected enough distinct samples to resolve detail the low-res buffer alone never contained.',
      tryThis:
        'Drop the scale to 35% to see how far reconstruction can be pushed, or raise it to 85% to see diminishing returns. Compare OFF with ON at the same scale, then slide Sharpening to taste. X-Ray splits the screen 50/50 — RAW LOW-RES on the left, TAAU RECONSTRUCTED on the right — and prints the exact internal vs output pixel counts.',
      examples: ['Unreal Engine 5 TSR', 'AMD FSR 2', 'Intel XeSS', 'Gears 5 / Halo Infinite TAAU'],
      promptTip:
        'Implement TAAU: render the scene at 55% resolution into a low-res WebGLRenderTarget with Halton(2,3) camera.setViewOffset jitter; in a full-res resolve pass reproject the history with depth, gather the 3×3 low-res samples with a distance-based kernel (accounting for the jitter), clamp history to their min/max, accumulate with a history-length-based blend, then finish with a contrast-adaptive sharpen.',
    },
  },
  {
    id: 'disocclusion',
    shortName: 'Disocclusion',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'depthThreshold',
        label: 'Depth Reject Threshold',
        min: 0.01,
        max: 0.2,
        step: 0.01,
        defaultValue: 0.04,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'pillarSpeed',
        label: 'Pillar Speed',
        min: 0.4,
        max: 2.2,
        step: 0.1,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the dark pillar leaves a dirty shadow-halo dragging behind it as it sweeps across the bright wall — the wall literally remembers where the pillar was. ON, the trailing edge is razor-sharp: the wall behind the pillar pops back to its true colour the instant it is uncovered.',
      whyItWorks:
        'When an object moves, the pixels it just uncovered were hidden last frame, so the history buffer contains the pillar there — not the wall. That history is invalid, yet a blind temporal blend trusts it. Comparing the current linear depth against the previous frame\'s depth (|zCurr − zPrev| > threshold) detects the mismatch, and resetting the temporal weight to 0 on those pixels throws the stale colour away.',
      tryThis:
        'Toggle OFF to see the halo, then ON to see it vanish. Raise Pillar Speed to 2.2× so the disoccluded strip gets wider. Enable X-Ray to paint the newly uncovered pixels in glowing cyan along the pillar\'s trailing edge — and watch the strip flip sides every time the pillar reverses direction.',
      examples: ['Unreal Engine TAA / TSR', 'DLSS & FSR 2 disocclusion masks', 'Spatiotemporal denoisers (SVGF)', 'Frame generation & reprojection'],
      promptTip:
        'In the temporal resolve, linearize the current depth and fetch the previous frame\'s linear depth at the reprojected UV; if |zCurr − zPrev| > threshold treat the pixel as disoccluded and set the history weight to 0 (use only the current sample), else blend mix(current, history, 0.9); visualise zCurr − zPrev > threshold as cyan.',
    },
  },
  {
    id: 'denoising-svgf-a-trous',
    shortName: 'SVGF Denoiser',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'edgeSigma',
        label: 'Edge Stopping σ',
        min: 0.2,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: '',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'passes',
        label: 'Wavelet Passes',
        min: 1,
        max: 3,
        step: 1,
        defaultValue: 3,
        unit: '',
        format: (v) => `${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the studio is a storm of 1-sample-per-pixel Monte Carlo speckle — soft shadows and ambient light are just salt-and-pepper noise. ON, the very same single sample per pixel becomes silky clean soft shading, yet the silhouettes of the spheres and boxes stay razor sharp.',
      whyItWorks:
        'The à-trous (with holes) wavelet filter blurs with a small 5×5 kernel whose taps are spread by a stride of 1, then 2, then 4 — each pass widens the footprint exponentially (5×5 → 9×9 → 17×17) at constant cost. Every tap is multiplied by edge-stopping weights built from depth, normal and luminance differences, so neighbours across a silhouette or crease contribute almost nothing while neighbours on the same flat surface average the noise away.',
      tryThis:
        'Cycle Wavelet Passes 1 → 3 and watch the kernel grow and the speckle melt. Then push Edge Stopping σ up for smoother (but eventually leaky) results and down for crisper (but noisier) ones. X-Ray shows the edge-stopping weight mask on the left (dark = edge, filter stopped) and the remaining noise variance on the right.',
      examples: ['NVIDIA SVGF / ReBLUR', 'Quake II RTX', 'Cyberpunk 2077 RT Overdrive (ray reconstruction)', 'Blender Cycles OptiX denoise'],
      promptTip:
        'Implement an SVGF-style à-trous denoiser: render a noisy 1-spp image plus normals and depth, then run 3 ping-pong passes of a 5×5 B3-spline kernel with tap offsets multiplied by stride 1, 2, 4, weighting each tap by w = h · exp(−|Δz|/σz) · max(0, n·n′)^128 · exp(−|Δluma|/(σ·√var)).',
    },
  },
  {
    id: 'temporal-stability-flicker',
    shortName: 'Temporal Flicker',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'smoothing',
        label: 'Temporal Smoothing',
        min: 0.4,
        max: 0.95,
        step: 0.01,
        defaultValue: 0.86,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'karis',
        label: 'Karis Luma Weight',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '',
        format: (v) => `${Math.round(v)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the wall of neon louvers and studded metal grates strobes painfully: bright specular pinpricks pop on and off every frame as they hop between pixel centres. ON, the highlights stay vivid but stop popping — the same scene suddenly looks calm and expensive.',
      whyItWorks:
        'A sub-pixel specular is HDR-bright (luma ≫ 1) in one frame and invisible the next, so a plain temporal average gets dominated by the brightest frame and still flickers. Brian Karis\' tone-weighted average weights every sample by 1/(1 + luma) before blending, so fireflies contribute little to the running average, while a variance clamp keeps the history inside the neighbourhood\'s mean ± σ range.',
      tryThis:
        'Slide Karis Luma Weight from 100% down to 0% and watch the strobing return, then push Temporal Smoothing to 95% for maximum calm (with a hint of lag on the rotating louvers). Toggle X-Ray to paint the per-pixel Flicker Energy heatmap — bright red wherever luminance oscillates frame to frame.',
      examples: ['Unreal Engine 5 TSR', 'Call of Duty (Karis average bloom)', 'Frostbite / Dice TAA', 'Cyberpunk 2077 neon signage'],
      promptTip:
        'In the temporal resolve compute luma for the current and history samples, weight each by w = 1 / (1 + luma), clamp the history to the 3×3 mean ± 1.25σ, then output (cur·wc·(1−a) + hist·wh·a) / (wc·(1−a) + wh·a); visualise |lumaOut − lumaPrev| as a red heatmap.',
    },
  },
];
