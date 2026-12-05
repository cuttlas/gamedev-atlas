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
  {
    id: 'linear-colour-space',
    shortName: 'Linear Color Space',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'intensity',
        label: 'Light Intensity',
        min: 0.3,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With linear lighting ON, spheres roll smoothly from warm highlight to cool shadow with a soft, natural terminator. With it OFF, the same lights give muddy dark midtones, a hard-looking edge, and blown-out hot spots.',
      whyItWorks:
        'Light adds up linearly in the real world, but monitors encode brightness with a ~2.2 gamma curve. Correct pipelines decode sRGB colours to linear (pow(c, 2.2)), do all lighting math there, then re-encode (pow(c, 1/2.2)) for display. Doing the math directly on gamma-encoded values makes mid-grey (18% light) display at ~46/255 instead of ~118/255 and distorts every blend.',
      tryThis:
        'Toggle Linear Color Space OFF and watch the midtones collapse into mud. Raise Light Intensity to 3× to see the gamma-space version clip hard. Turn X-Ray ON to see iso-brightness contours of the raw lighting value and the half-power falloff rings on the floor.',
      examples: ['Unreal Engine (linear workflow)', 'Unity Linear colour space', 'Pixar RenderMan', 'Blender Cycles'],
      promptTip:
        'Author colour textures as sRGB, decode to linear before lighting, accumulate lights in linear HDR, and apply the sRGB OETF (or a tone mapper) once at the end. In Three.js set renderer.outputColorSpace = THREE.SRGBColorSpace and texture.colorSpace = THREE.SRGBColorSpace.',
    },
  },
  {
    id: 'tone-mapping-aces-agx',
    shortName: 'Tone Mapping (ACES)',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'exposure',
        label: 'Exposure',
        min: 0.4,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With ACES ON, glowing crystals keep their saturated colour and brighten gracefully into white. With tone mapping OFF, every bright channel slams into 1.0, so orange crystals turn flat yellow and the brightness ladder loses its steps.',
      whyItWorks:
        'Lighting produces HDR values far above 1.0, but a display can only show 0–1. Hard clamping cuts each RGB channel independently, which shifts hue and destroys detail. A filmic tone-mapping curve (ACES) compresses the whole range with a smooth shoulder so highlights roll off instead of clipping.',
      tryThis:
        'Orbit the chamber and compare the ring of 8 brightness cubes with tone mapping ON vs OFF. Push Exposure up to 3× — the OFF version turns to blown-out white while ACES still separates the steps. X-Ray plots the real transfer curves.',
      examples: ['Unreal Engine (ACES filmic)', 'Blender Filmic / AgX', 'Unity HDRP', 'Cyberpunk 2077'],
      promptTip:
        'Render in linear HDR and set renderer.toneMapping = THREE.ACESFilmicToneMapping (or AgXToneMapping) with a tunable renderer.toneMappingExposure so bright emissives and lights roll off smoothly instead of clipping to flat colours.',
    },
  },
  {
    id: 'vignetting',
    shortName: 'Vignetting',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'strength',
        label: 'Strength',
        min: 0.0,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.75,
        unit: '%',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'radius',
        label: 'Radius',
        min: 0.2,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.55,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'With the vignette ON, the golden centerpiece glows while the edges sink into shadow and your eye is pulled straight to the middle. With it OFF, brightness is flat edge to edge and the frame feels like a snapshot.',
      whyItWorks:
        'A vignette multiplies the final image by a radial falloff: mask = smoothstep(radius, radius + softness, distance from centre), output = colour × (1 − strength × mask). Real lenses darken corners naturally; games add it deliberately to guide attention.',
      tryThis:
        'Drag Strength to 100% and Radius down to 0.20 for a tunnel-vision look, then toggle Vignetting OFF. Turn X-Ray ON to see the concentric 25 / 50 / 75% falloff rings.',
      examples: ['Resident Evil 7', 'Red Dead Redemption 2', 'Instagram-style filters', 'Low-health damage screens'],
      promptTip:
        'Add a full-screen post-process pass: float d = length((uv - 0.5) * 2.0); float v = smoothstep(radius, radius + 0.8, d); color.rgb *= 1.0 - strength * v; keep strength subtle for gameplay and animate it for damage or focus effects.',
    },
  },
  {
    id: 'bloom-glare',
    shortName: 'Bloom / Glare',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'threshold',
        label: 'Threshold',
        min: 0.1,
        max: 3.0,
        step: 0.05,
        defaultValue: 1.0,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'strength',
        label: 'Bloom Strength',
        min: 0.0,
        max: 3.0,
        step: 0.05,
        defaultValue: 1.2,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With Bloom ON, the neon strips and energy rings spill a lush luminous halo into the surrounding darkness, so they feel genuinely hot. With Bloom OFF, the very same pixels are hard-edged coloured shapes with zero glow and the scene reads as flat paint.',
      whyItWorks:
        'Real lenses and eyes scatter a little light from very bright sources into neighbouring pixels. Bloom fakes this in HDR: (1) a bright-pass keeps only pixels whose luminance exceeds a threshold, (2) that mask is downsampled into a mip chain and Gaussian-blurred at each level so the halo has both tight and wide lobes, (3) the blurred levels are added back onto the sharp frame: out = scene + strength × Σ blur(brightPass(scene)). Because the scene is rendered into a half-float HDR target, a value of 6.0 still carries 5.0 of energy into the halo even though the display clips it.',
      tryThis:
        'Toggle Bloom OFF and ON to feel the halo appear. Raise the Threshold to 2.5 and watch only the hottest emitters keep glowing; drop it to 0.1 and the whole scene starts to bleed. Turn X-Ray ON to see the isolated bright-pass mask that feeds the blur.',
      examples: ['Halo / Destiny neon lighting', 'Cyberpunk 2077 signage', 'Tron-style sci-fi UIs', 'Unreal Engine post-process bloom'],
      promptTip:
        'Render the scene into a HalfFloat WebGLRenderTarget, run a soft-knee bright-pass, downsample into 4–5 mips with separable Gaussian blurs, then add the weighted mips back onto the scene before tone mapping. Keep the threshold above 1.0 so only true HDR emitters glow instead of every lit surface.',
    },
  },
  {
    id: 'chromatic-aberration',
    shortName: 'Chromatic Aberration',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'dispersion',
        label: 'Dispersion Strength',
        min: 0.0,
        max: 0.08,
        step: 0.002,
        defaultValue: 0.03,
        unit: '%',
        format: (v) => `${(v * 100).toFixed(1)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With the effect ON, every razor-sharp white edge sprouts a red fringe on one side and a blue fringe on the other, and the fringes grow toward the corners of the frame like a cheap or damaged lens. With it OFF the edges are perfectly clean and neutral.',
      whyItWorks:
        'A real lens bends different wavelengths by slightly different amounts, so red, green and blue focus at slightly different image scales. The shader reproduces this by sampling each channel at a radially shifted UV: uv_channel = uv + (uv − 0.5) × k_channel × strength. Because the shift is proportional to distance from the optical centre, the centre stays clean and the corners get the most colour fringing.',
      tryThis:
        'Slide Dispersion Strength up to 8% for a glitchy damaged-lens look, then to 0% and compare. Notice the fringes are mirrored on opposite sides of the frame. Turn X-Ray ON to see the red, green and blue sampling rings drift apart as they move away from the centre.',
      examples: ['Cyberpunk 2077', 'Control', 'Alien: Isolation', 'Damage / glitch screen effects'],
      promptTip:
        'Add a full-screen post-process pass that samples the scene texture three (or more) times: vec2 c = vUv - 0.5; r = texture(tex, vUv + c * s).r; g = texture(tex, vUv).g; b = texture(tex, vUv - c * s).b. Keep strength under ~1% for subtle realism and pulse it for hits and glitches.',
    },
  },
  {
    id: 'depth-of-field-bokeh',
    shortName: 'Depth of Field (Bokeh)',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'focus',
        label: 'Focus Distance',
        min: 2,
        max: 20,
        step: 0.5,
        defaultValue: 8,
        unit: 'm',
        format: (v) => `${v.toFixed(1)} m`,
      },
      {
        id: 'aperture',
        label: 'Aperture',
        min: 1.4,
        max: 16,
        step: 0.2,
        defaultValue: 1.8,
        unit: 'f/',
        format: (v) => `f/${v.toFixed(1)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With Depth of Field ON, only the lanterns and statues at the focus distance stay razor sharp while everything nearer and farther melts into soft glowing bokeh discs. With it OFF, every layer is pin-sharp, like a pinhole camera.',
      whyItWorks:
        'A real lens only focuses one plane; anything off that plane projects a blur disc, the Circle of Confusion: CoC = f² / N × |d − S| / (d × S), where f is focal length, N the f-number, S the focus distance and d the object distance. The shader reads the real depth texture, converts it to metres, computes each pixel\'s CoC radius, and gathers colour from a disc of taps of that radius. Bright HDR points dominate the gather and become the characteristic bokeh discs.',
      tryThis:
        'Drag Focus Distance between 4 m, 8 m and 14 m and watch each lantern row snap sharp in turn. Open the aperture to f/1.4 for extreme blur, then close it to f/16 and everything sharpens. Turn X-Ray ON to see the raw CoC map: green = in focus, magenta = near blur, cyan = far blur.',
      examples: ['The Last of Us Part II photo mode', 'Red Dead Redemption 2 cutscenes', 'Unreal Engine Cine Camera', 'Forza photo mode'],
      promptTip:
        'Render colour and a DepthTexture into a WebGLRenderTarget, linearise depth with perspectiveDepthToViewZ, compute CoC = (f² / N) × |d − S| / (d × S), then gather 32–64 Vogel-disc taps scaled by the CoC. Weight each tap by its own CoC so sharp foreground objects do not bleed into blurred backgrounds, and boost bright pixels so highlights form bokeh discs.',
    },
  },
  {
    id: 'hdr-rendering',
    shortName: 'HDR Rendering',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'exposure',
        label: 'Exposure',
        min: 0.2,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
      {
        id: 'power',
        label: 'Emitter Power',
        min: 1.0,
        max: 8.0,
        step: 0.25,
        defaultValue: 4.5,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With HDR OFF the neon bars are flat blown-out white stripes, and turning Exposure down just dims them to dull grey — the colour is gone for good. With HDR ON the same bars keep rich tinted cores, and lowering Exposure recovers crisp detail inside the highlights.',
      whyItWorks:
        'Real light spans a huge range: these emitters carry radiance 4–8 while a lit wall is well under 1. An 8-bit LDR buffer clamps every channel to [0, 1] at write time, so everything brighter than 1.0 is stored as identical white and the information is destroyed before exposure or tone mapping ever runs. A half-float (RGBA16F) buffer stores the true values, so exposure and the ACES filmic curve can be applied afterwards: display = ACES(radiance × exposure).',
      tryThis:
        'Drop Exposure to 0.3 with HDR ON, then toggle OFF and compare: grey slabs vs saturated cores. Raise Emitter Power to 8× to push more of the scene into clipping. Turn X-Ray ON for the luminance heatmap: blue < 0.2, green 0.2–1.0, amber 1.0–3.0, magenta > 3.0 — in LDR mode nothing above 1.0 survives.',
      examples: ['Unreal Engine / Unity HDR pipelines', 'Cyberpunk 2077 neon', 'Dolby Vision & HDR10 displays', 'Eye adaptation / auto-exposure systems'],
      promptTip:
        'Render the scene into a HalfFloatType WebGLRenderTarget (RGBA16F) instead of the 8-bit canvas, keep lighting and emissive values in linear unclamped radiance, then apply exposure and a tone-mapping curve (ACES / AgX) in a final full-screen pass that also does the sRGB encode. Never clamp to 1.0 before tone mapping.',
    },
  },
  {
    id: 'image-based-lighting-ibl',
    shortName: 'IBL',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'intensity',
        label: 'IBL Intensity',
        min: 0.2,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.3,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
      {
        id: 'roughness',
        label: 'Hero Roughness',
        min: 0.02,
        max: 0.9,
        step: 0.02,
        defaultValue: 0.15,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'With IBL ON, the chrome sphere mirrors a warm softbox, a cyan rim strip and a sunset sky, the red clearcoat gleams, and every pedestal in the roughness row blurs its reflection by exactly the right amount. With IBL OFF, flat ambient light turns the chrome dead black and the paint muddy — nothing feels real.',
      whyItWorks:
        'Instead of a handful of lights, the whole surrounding environment is the light source. The environment is pre-filtered by PMREM into a CubeUV map: each mip level holds the environment convolved for a higher roughness, so a shiny surface samples a sharp mip along its reflection vector R = reflect(−V, N) and a rough one samples a blurry mip. A low-frequency version gives diffuse irradiance. Metals have no diffuse term at all, which is why flat ambient cannot light chrome.',
      tryThis:
        'Toggle IBL OFF and watch the chrome sphere go black. Back ON, drag Hero Roughness from 0.02 to 0.9 and watch the reflection melt into a soft glow, then compare it with the graded sphere row. Turn X-Ray ON to see the environment panels and dome, and each surface tinted by its reflection vector.',
      examples: ['Unreal Engine reflection captures & skylight', 'Unity HDRI skyboxes', 'Sketchfab / glTF viewers', 'Forza Horizon car showrooms'],
      promptTip:
        'Build an environment (HDRI or a procedural studio scene) and prefilter it with THREE.PMREMGenerator.fromScene / fromEquirectangular, assign the result to scene.environment, and tune scene.environmentIntensity. Use MeshStandardMaterial / MeshPhysicalMaterial so roughness picks the right pre-filtered mip, and dispose the PMREM render target when you are done.',
    },
  },
  {
    id: 'area-lights',
    shortName: 'Area Lights',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'width',
        label: 'Panel Width',
        min: 0.5,
        max: 6.0,
        step: 0.1,
        defaultValue: 3.6,
        unit: 'm',
        format: (v) => `${v.toFixed(1)} m`,
      },
      {
        id: 'intensity',
        label: 'Light Intensity',
        min: 1.0,
        max: 12.0,
        step: 0.5,
        defaultValue: 6.0,
        unit: '',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'With the real RectAreaLight ON, the glossy floor shows a lush stretched rectangular highlight the exact shape of the panel and the sculptures are wrapped in soft, gradual light. With it OFF, the same energy comes from a pinpoint bulb: a tiny hot specular dot, razor-sharp falloff and hard-edged shadows.',
      whyItWorks:
        'A point light is a single direction; an area light integrates radiance over a whole polygon. Three.js evaluates it with Linearly Transformed Cosines (LTC): the shading BRDF is warped into a cosine lobe, the polygon is clipped against the horizon, and its form factor is integrated analytically — so the specular highlight takes the emitter\'s shape and softens with distance. Illuminance still follows E ≈ L · A · cosθs · cosθl / d², so a bigger panel is both softer and brighter.',
      tryThis:
        'Slide Panel Width from 0.5 m to 6 m and watch the floor highlight stretch with it. Toggle the light OFF to swap in a pinpoint PointLight. Turn X-Ray ON to see the exact quad bounds, the normal arrow, and rings of equal floor illuminance.',
      examples: ['Photography softboxes & studio rigs', 'Unreal Engine Rect Lights', 'Unity HDRP Rectangle lights', 'Product-visualisation and car showrooms'],
      promptTip:
        'Call RectAreaLightUniformsLib.init() once (three/examples/jsm/lights/RectAreaLightUniformsLib.js), create THREE.RectAreaLight(color, intensity, width, height), orient it with lookAt(), and use MeshStandardMaterial / MeshPhysicalMaterial. Match the visible emissive quad to the light size. RectAreaLight casts no shadows, so add fill light or baked contact shadows if you need them.',
    },
  },
];

export const BUILT_3D_MAP = new Map<string, Diorama3DConceptModule>(
  BUILT_3D_CONCEPTS.map((c) => [c.id, c])
);
