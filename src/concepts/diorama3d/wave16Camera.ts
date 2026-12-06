import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

/** Wave 16 — World 03 · 3D Camera & Temporal (all `camera` / #6366F1). */
export const WAVE16_CAMERA_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'physical-camera-aperture-shutter-iso',
    shortName: 'Physical Camera',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'aperture',
        label: 'Aperture',
        min: 1.4,
        max: 16,
        step: 0.1,
        defaultValue: 2.8,
        unit: '',
        format: (v) => `f/${v.toFixed(1)}`,
      },
      {
        id: 'shutter',
        label: 'Shutter Speed',
        min: 30,
        max: 1000,
        step: 5,
        defaultValue: 125,
        unit: '',
        format: (v) => `1/${Math.round(v)}s`,
      },
      {
        id: 'iso',
        label: 'ISO',
        min: 100,
        max: 3200,
        step: 50,
        defaultValue: 400,
        unit: '',
        format: (v) => `ISO ${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'Three real camera dials fight over one budget of light. Opening the aperture brightens the frame AND melts the lantern and neon pillars into soft bokeh; slowing the shutter brightens it AND smears the spinning rotor; raising ISO brightens it AND sprinkles sensor grain. OFF, a single arbitrary Brightness knob does none of this.',
      whyItWorks:
        'Exposure is governed by EV100 = log2(N² / t) − log2(ISO / 100): every stop of aperture, shutter or ISO is a doubling of light, so the three are interchangeable for brightness but each pays a different side-effect — depth of field from the thin-lens circle of confusion (CoC ∝ 1/N), motion blur from exposure time t, and noise from amplified sensor gain.',
      tryThis:
        'Keep brightness constant while changing look: open to f/1.4 then raise the shutter to 1/1000s — same exposure, shallow focus, frozen rotor. Then push ISO to 3200 and watch grain appear. Toggle X-Ray for the live EV100 readout, exposure-triangle gauges and the CoC focus map.',
      examples: ['Cyberpunk 2077 photo mode', 'Unreal Engine CineCamera', 'Gran Turismo 7 Scapes', 'Horizon Forbidden West photo mode'],
      promptTip:
        'Drive a physical camera with aperture N, shutter t and ISO S: EV100 = log2(N²/t) − log2(S/100), exposure gain = 2^(EV_ref − EV100); derive the thin-lens CoC = f²/(N·(S1−f)) · |d−S1|/d for depth of field, rotate-blur moving objects over angle ω·t, and add grain ∝ √(S/100).',
    },
  },
  {
    id: 'taa-temporal-anti-aliasing',
    shortName: 'Temporal AA (TAA)',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'feedback',
        label: 'History Blend',
        min: 0.5,
        max: 0.96,
        step: 0.01,
        defaultValue: 0.88,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'jitter',
        label: 'Jitter Scale',
        min: 0,
        max: 1.5,
        step: 0.05,
        defaultValue: 1.0,
        unit: ' px',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the hair-thin fence rails and diagonal wires crawl and stair-step as the camera gently sways. ON, the same wires resolve into smooth, continuous lines — as if the renderer secretly drew the frame many times per pixel.',
      whyItWorks:
        'Each frame the camera projection is nudged by a sub-pixel Halton(2,3) offset, so every frame samples a slightly different spot inside each pixel. The resolve pass reprojects last frame\'s result using depth + the previous view-projection matrix, clamps it to the current 3×3 colour neighbourhood, and blends mix(current, history, feedback) — an exponential average of many jittered samples.',
      tryThis:
        'Toggle OFF/ON while the camera sways. Drop Jitter Scale to 0 px (history without jitter = no extra detail) and raise it to 1.5 px (softer). Slide History Blend toward 96% for maximum smoothness, then enable X-Ray to see the Halton sample pattern and magenta history-rejection mask.',
      examples: ['Unreal Engine 5 TSR', 'Horizon Zero Dawn', 'Red Dead Redemption 2', 'God of War (2018)'],
      promptTip:
        'Implement TAA: jitter the projection with Halton(2,3) × 8 sub-pixel offsets (camera.setViewOffset), reproject history with the unjittered previous VP matrix from depth, clamp history to the 3×3 min/max of the current frame, then output mix(current, clampedHistory, 0.9) into a ping-pong render target.',
    },
  },
  {
    id: 'motion-vectors',
    shortName: 'Motion Vectors',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'speed',
        label: 'Motion Speed',
        min: 0.2,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'gain',
        label: 'Vector Gain',
        min: 1,
        max: 12,
        step: 1,
        defaultValue: 6,
        unit: '×',
        format: (v) => v.toFixed(0),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, you just see a lit machine room. ON, every moving pixel lights up with a colour that encodes its exact direction and speed — spinning gears, the swinging pendulum and the orbiting drone glow, while the stationary grid wall stays pure black (0,0).',
      whyItWorks:
        'Every mesh is rendered a second time into a velocity buffer. The vertex shader transforms each vertex with both this frame\'s MVP and last frame\'s MVP (uPrevMVP); the fragment shader outputs (currNDC − prevNDC) · ½, the screen-space motion in UV units per frame. TAA, motion blur and frame generation all consume this buffer.',
      tryThis:
        'Toggle ON and watch hues rotate around the gear teeth. Raise Vector Gain to exaggerate trails, push Motion Speed to 2.5× to see peak px/frame climb, then enable X-Ray for the pure RG velocity buffer with its arrow field. Drag to orbit: now the whole background moves too (camera motion).',
      examples: ['Unreal Engine 5 TSR / TAA', 'DLSS 3 Frame Generation', 'Doom Eternal motion blur', 'Spider-Man: Miles Morales'],
      promptTip:
        'Add a velocity pass: keep each object\'s previous modelMatrix and the previous view-projection, upload uPrevMVP = prevVP · prevModel, and in the vertex shader output clip = P·MV·pos and prevClip = uPrevMVP·pos; the fragment writes (clip.xy/clip.w − prevClip.xy/prevClip.w) · 0.5 into an RG16F target.',
    },
  },
  {
    id: 'specular-aliasing',
    shortName: 'Specular Aliasing',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'aaStrength',
        label: 'AA Variance Strength',
        min: 0,
        max: 2,
        step: 0.05,
        defaultValue: 1.2,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'roughness',
        label: 'Base Roughness',
        min: 0.04,
        max: 0.35,
        step: 0.01,
        defaultValue: 0.08,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the corrugated pipes, chrome rings and bumpy panels shatter into harsh white firefly pixels that swim and flicker as the camera orbits. ON, the same mirror-bright metal settles into calm, stable satin-chrome highlights.',
      whyItWorks:
        'When normals vary faster than one pixel, a single sample of a very sharp GGX lobe either hits the highlight or misses it — pure noise. Screen-space derivatives dFdx(N)/dFdy(N) measure that variance; widening roughness to sqrt(r² + clamp(variance, 0, maxVar)) turns the unresolvable micro-detail into the blurry lobe it would average to.',
      tryThis:
        'Let the camera orbit and toggle OFF/ON to watch the sparkle vanish. Lower Base Roughness to 0.04 to make it worse, then sweep AA Variance Strength from 0 to 2.0. Enable X-Ray for the |dFdx(N)| + |dFdy(N)| heatmap showing exactly where roughness gets boosted.',
      examples: ['Call of Duty: Modern Warfare', 'Unreal Engine 5 Normal-Variance AA', 'Forza Horizon 5', 'Doom Eternal'],
      promptTip:
        'In the PBR fragment shader compute variance = 0.25·(dot(dFdx(N),dFdx(N)) + dot(dFdy(N),dFdy(N))), then roughness_aa = sqrt(roughness² + clamp(strength·2·variance, 0, maxVar)) before evaluating GGX (Toksvig / Kaplanyan geometric specular AA).',
    },
  },
  {
    id: 'ghosting',
    shortName: 'Temporal Ghosting',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'historyWeight',
        label: 'History Weight',
        min: 0.6,
        max: 0.96,
        step: 0.01,
        defaultValue: 0.92,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'objectSpeed',
        label: 'Object Speed',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.4,
        unit: '×',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the neon cube and dark sphere drag long, smeary ghost trails across the wall like a bad LCD. ON, the trails snap away instantly while the wall stays rock-steady.',
      whyItWorks:
        'Blending 92% of last frame into this one is great for static pixels but wrong wherever something moved: the history still remembers the object. Clamping the history colour to the min/max box of the current 3×3 neighbourhood says "history may only contain colours that exist nearby right now" — stale object colours fall outside the box and are rejected.',
      tryThis:
        'Toggle OFF/ON with the default speed. Push History Weight to 96% and Object Speed to 2.5× to make the OFF smear enormous, then enable X-Ray to see every rejected stale-history pixel in bright magenta.',
      examples: ['Unreal Engine TAA', 'Cyberpunk 2077', 'Death Stranding', 'Control'],
      promptTip:
        'In the temporal resolve, gather the 3×3 neighbourhood of the current frame, compute minCol/maxCol, then use clamp(history, minCol, maxCol) before mix(current, history, 0.9) — this AABB colour clamp is the standard fix for TAA ghosting.',
    },
  },
];
