import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';
import { WAVE16_LIGHT_CONCEPTS } from './wave16Light';
import { WAVE16_SHADOWS_CONCEPTS } from './wave16Shadows';
import { WAVE16_MATERIALS_CONCEPTS } from './wave16Materials';
import { WAVE16_CAMERA_CONCEPTS } from './wave16Camera';
import { WAVE17_LIGHT_A_CONCEPTS } from './wave17LightA';
import { WAVE17_REFL_SKY_CONCEPTS } from './wave17ReflSky';
import { WAVE17_CAMERA_CONCEPTS } from './wave17Camera';
import { WAVE17_MAT_GEO_CONCEPTS } from './wave17MatGeo';
import { WAVE18_LIGHT_B_CONCEPTS } from './wave18LightB';
import { WAVE18_LIGHT_C_CONCEPTS } from './wave18LightC';
import { WAVE18_GEOMETRY_CONCEPTS } from './wave18Geometry';
import { WAVE18_NATURE_CONCEPTS } from './wave18Nature';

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
  {
    id: 'shadow-bias-acne-peter-panning',
    shortName: 'Shadow Bias',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'depthBias',
        label: 'Depth Bias',
        min: -0.005,
        max: 0.005,
        step: 0.0001,
        defaultValue: -0.0006,
        unit: '',
        format: (v) => v.toFixed(4),
      },
      {
        id: 'normalBias',
        label: 'Normal Bias',
        min: 0,
        max: 0.12,
        step: 0.005,
        defaultValue: 0.025,
        unit: 'm',
        format: (v) => `${v.toFixed(3)} m`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With bias OFF (both forced to 0) the curved sphere, the cube faces and the floor crawl with dark zebra stripes — shadow acne, the surface shadowing itself. With calibrated bias ON the stripes vanish and the contact is clean. Crank either slider too far and the shadow slides away from the base of the plinth, so the object looks like it is floating: Peter Panning.',
      whyItWorks:
        'A shadow map stores the depth of the nearest surface per texel, but each texel covers a patch of surface that is sloped relative to the light. The fragment being shaded can be a hair farther from the light than the stored depth, so it fails the depth comparison and shadows itself — acne. Depth Bias shifts the compared depth toward the light; Normal Bias pushes the sample position out along the surface normal (scaling with slope). Both push the test away from the surface, so overdoing it lets light leak in at the contact line: the shadow starts late and detaches from the caster. Calibrate to the smallest value that clears the acne at your shadow-map resolution and light angle.',
      tryThis:
        'Toggle OFF and watch the zebra stripes crawl as the light drifts. Back ON, drag Depth Bias to 0 and then positive to bring acne back, then push it toward −0.005 and Normal Bias to 0.12 until a bright gap opens under the plinth. Turn X-Ray ON to see the contact-seam ring, the light-space texel grid and the live ACNE / CALIBRATED / PETER PANNING state.',
      examples: ['Unity & Unreal directional-light shadow bias settings', 'three.js shadow.bias / shadow.normalBias', 'Cascaded shadow maps in open-world games', 'Slope-scaled depth bias in D3D / OpenGL'],
      promptTip:
        'Set light.shadow.bias (small negative, e.g. -0.0005) and light.shadow.normalBias (0.02–0.05 world units) together, keep the shadow camera frustum as tight as possible so each texel covers less surface, and raise light.shadow.mapSize before raising bias. Watch for acne on grazing surfaces and for detached contact shadows under props.',
    },
  },
  {
    id: 'clear-coat',
    shortName: 'Clear Coat',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'coat',
        label: 'Clearcoat Strength',
        min: 0,
        max: 1,
        step: 0.05,
        defaultValue: 1,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'coatRoughness',
        label: 'Clearcoat Roughness',
        min: 0.02,
        max: 0.5,
        step: 0.01,
        defaultValue: 0.05,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'With the clear coat OFF the metallic-flake paint shows a single broad satin lobe — soft, slightly dull highlights. Switch it ON and razor-sharp studio reflections float on top of the soft metallic base, exactly like freshly lacquered car paint, with a brighter mirror-like sheen toward grazing angles.',
      whyItWorks:
        'Car paint is two layers: a metallic base coat (flakes under a rough-ish surface) and a thin transparent dielectric lacquer on top. MeshPhysicalMaterial models this as a second specular lobe: the coat adds a GGX lobe with its own roughness, weighted by a Schlick Fresnel term with F0 ≈ 0.04 (IOR 1.5), F = F0 + (1 − F0)(1 − N·V)⁵, so the coat reflects only ~4% head-on but much more at grazing angles. The base lobe is attenuated by whatever the coat reflects, preserving energy.',
      tryThis:
        'Toggle OFF/ON and compare the softbox reflections on the hood. Raise Clearcoat Roughness from 0.02 to 0.5 and watch the coat lobe melt back toward the base lobe. Turn X-Ray ON to see the base lobe (broad, blue), the coat lobe (sharp, white) and the grazing-angle Fresnel boost (magenta).',
      examples: ['Forza Horizon & Gran Turismo car paint', 'Unreal Engine Clear Coat shading model', 'glTF KHR_materials_clearcoat', 'Lacquered wood, carbon fibre and varnished props'],
      promptTip:
        'Use THREE.MeshPhysicalMaterial with a metallic base (metalness ~0.75, roughness ~0.45) and set clearcoat (0–1) plus clearcoatRoughness (0.02–0.1 for gloss). Light it with a PMREM studio environment so the coat reflects crisp softboxes. Add a flake normalMap for the base only; leave clearcoatNormalMap unset so the lacquer stays smooth.',
    },
  },
  {
    id: 'pcf-pcss-soft-shadows',
    shortName: 'Soft Shadows',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'softness',
        label: 'Shadow Softness',
        min: 1,
        max: 12,
        step: 0.5,
        defaultValue: 6,
        unit: 'px',
        format: (v) => `${v.toFixed(1)} px`,
      },
      {
        id: 'elevation',
        label: 'Light Elevation',
        min: 20,
        max: 75,
        step: 1,
        defaultValue: 42,
        unit: '°',
        format: (v) => `${v.toFixed(0)}°`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With filtering OFF every shadow edge is stark, razor-sharp and blocky from the base of the obelisk all the way to its tip. With soft shadows ON the shadow is crisp where the obelisk touches the floor and fans out into a wide, smooth penumbra far away — and the floating rings, which are far from the floor, cast the softest shadows of all.',
      whyItWorks:
        'A hard shadow map does one depth comparison per pixel, so each shadow-map texel becomes a visible square. Percentage-Closer Filtering takes many comparisons around the pixel and averages them. PCSS goes further: it first searches for blockers to estimate how far the occluder is from the receiver, then scales the filter radius by that distance (penumbra ≈ distance × light size). That is contact hardening — sharp at the contact point, soft far away — just like a real area light. Receiver-plane depth bias keeps wide kernels from shadowing the floor itself.',
      tryThis:
        'Toggle OFF for the hard 1-tap shadow, then ON and raise Shadow Softness from 1 to 12. Lower Light Elevation to 20° to stretch the shadows and widen the far penumbra. Turn X-Ray ON to see the sample kernel rings and the contact-to-penumbra gradient along the shadow.',
      examples: ['Unreal Engine PCSS / contact shadows', 'Unity HDRP soft shadow filtering quality', 'NVIDIA PCSS in AAA titles', 'three.js PCFShadowMap with shadow.radius'],
      promptTip:
        'Use THREE.PCFShadowMap with a multi-tap Vogel-disk kernel (and light.shadow.radius) for soft edges. For contact hardening, add a blocker search that estimates occluder–receiver distance and scale the kernel by it (PCSS), combined with receiver-plane depth bias. Keep shadow.mapSize as high as the budget allows.',
    },
  },
  {
    id: 'ambient-occlusion-ssao-gtao-rtao',
    shortName: 'Ambient Occlusion',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'aoStrength',
        label: 'AO Strength',
        min: 0.2,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.4,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
      {
        id: 'aoRadius',
        label: 'Sample Radius',
        min: 0.1,
        max: 1.2,
        step: 0.05,
        defaultValue: 0.5,
        unit: 'm',
        format: (v) => `${v.toFixed(2)} m`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With AO OFF the courtyard looks flat and washed-out: blocks seem pasted onto the floor and corners have no depth. Switch AO ON and every crevice, niche and contact seam darkens softly, so each block feels firmly seated in the space.',
      whyItWorks:
        'Ambient light reaches a surface from the whole hemisphere above it, but a point in a crease sees much of that hemisphere blocked by nearby geometry. Screen-space AO reconstructs view-space positions from the depth buffer, scatters a hemisphere kernel of sample points around each pixel (oriented along the normal), and counts how many land behind the visible surface within a range check. More blocked samples means a darker pixel. GTAO does the same with horizon angles; RTAO uses real rays.',
      tryThis:
        'Orbit into the tight corner alcoves and toggle AO OFF/ON. Raise Sample Radius to widen the dark halos and AO Strength to exaggerate them. Turn X-Ray ON to inspect the raw occlusion buffer (white = open sky, black = deep crease).',
      examples: ['Crysis (original SSAO)', 'Battlefield 3 HBAO', 'Unreal Engine GTAO', 'Metro Exodus RTAO'],
      promptTip:
        'Render the scene into a WebGLRenderTarget with a DepthTexture, then in a full-screen pass reconstruct view-space position from depth, sample a normal-oriented hemisphere kernel, compare each sample’s linear depth to the scene depth with a range check, and multiply the ambient term by 1 - occlusion. Blur lightly to hide kernel noise.',
    },
  },
  {
    id: 'planar-reflections',
    shortName: 'Planar Reflect',
    category: 'reflections',
    color: '#38BDF8',
    stage: '3d-diorama',
    params: [
      {
        id: 'reflectivity',
        label: 'Reflectivity',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.85,
        unit: '%',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'blur',
        label: 'Reflection Blur / Tint',
        min: 0,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.15,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'With the mirror pass OFF the obsidian floor is a dull matte slab and the glowing monoliths seem to hover without a surface under them. ON, every moving ring, strip and sculpture reappears upside-down in the floor in perfect sync.',
      whyItWorks:
        'A flat mirror is exactly equivalent to a second camera placed on the opposite side of the mirror plane. The scene is re-rendered from that reflected camera (with the floor hidden) into a render target, and the floor shader samples that texture using its own screen-space UV, mixed by a Fresnel term so grazing angles reflect more. Cost: one extra scene render, but physically exact for planar surfaces — unlike screen-space reflections it never misses off-screen objects.',
      tryThis:
        'Orbit low over the floor and watch the monoliths mirror in sync. Drop Reflectivity to 0.1 and raise Blur / Tint to frost the mirror. Turn X-Ray ON to see the virtual mirrored camera frustum, the y = 0 reflection plane grid and inverted ghost markers below the floor.',
      examples: ['Mirror floors in Hitman & Alan Wake', 'Bathroom mirrors in Doom 3', 'Water planes in Wave Race 64 / Wind Waker', 'Reflective showroom floors in car configurators'],
      promptTip:
        'Mirror the camera across the plane (reflect position & up vector, flip winding or use an oblique near plane), render the scene without the mirror mesh into a WebGLRenderTarget, then sample it in the mirror material with uv = gl_FragCoord.xy / resolution and mix it by Fresnel × reflectivity.',
    },
  },
  {
    id: 'film-grain-sensor-noise',
    shortName: 'Film Grain',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'grain',
        label: 'Grain Intensity',
        min: 0,
        max: 0.25,
        step: 0.01,
        defaultValue: 0.09,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'grainSize',
        label: 'Grain Size',
        min: 1,
        max: 3,
        step: 0.1,
        defaultValue: 1.5,
        unit: 'px',
        format: (v) => `${v.toFixed(1)} px`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With grain OFF the dark spotlight falloff breaks into visible stair-step bands of flat colour — the digital, plastic look. With grain ON the bands dissolve into organic, shimmering texture that feels like real film or a camera sensor in low light.',
      whyItWorks:
        'Smooth dark gradients are quantised to a limited number of code values, so neighbouring pixels jump a whole step and the eye sees contour bands. Adding a little noise before quantisation (dithering) randomises which side of each step a pixel lands on, trading hard bands for fine noise. Real film grain and sensor shot noise are strongest in shadows and midtones and fade in clipped highlights, so the grain is weighted by luminance.',
      tryThis:
        'Look at the dark radial falloff on the backdrop with grain OFF, then ON. Raise Grain Size for coarse 16 mm texture and Grain Intensity for a gritty look. Turn X-Ray ON to see the amplified noise field and the luminance weighting curve.',
      examples: ['Film-look post in Alan Wake 2', 'Cyberpunk 2077 film grain', 'Resident Evil 7 VHS grade', 'Dithered gradients in Return of the Obra Dinn'],
      promptTip:
        'In the final post pass, generate animated hash noise per pixel (quantised to a grain-size cell), weight it by 1 - smoothstep(0.5, 1.0, luma) so highlights stay clean, and add it before 8-bit output so it dithers banding in dark gradients.',
    },
  },
  {
    id: 'thin-film-interference',
    shortName: 'Thin-Film',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'thickness',
        label: 'Film Thickness',
        min: 200,
        max: 900,
        step: 10,
        defaultValue: 480,
        unit: 'nm',
        format: (v) => `${v.toFixed(0)} nm`,
      },
      {
        id: 'filmIor',
        label: 'Film IOR',
        min: 1.2,
        max: 2.2,
        step: 0.05,
        defaultValue: 1.45,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'Soap bubbles, oil slicks and beetle shells shimmer through rainbow hues that sweep and change as you orbit. Toggle the film OFF and the same meshes become plain, dull plastic and metal with no colour travel at all.',
      whyItWorks:
        'Light reflecting off the top and bottom of a micro-thin transparent film travels different distances. The optical path difference OPD = 2·n·d·cosθt decides, per wavelength, whether the two reflections reinforce or cancel: intensity ∝ 1 + cos(2π·OPD/λ + π). Red (650 nm), green (510 nm) and blue (475 nm) have different λ, so they peak at different angles and thicknesses, which paints the rainbow. θt comes from Snell’s law, sinθt = sinθi / n.',
      tryThis:
        'Orbit around the bubbles and torus knot and watch the colours slide. Sweep Film Thickness from 200 to 900 nm and change Film IOR. Turn X-Ray ON for false-colour contour bands of cosθ and optical path difference in nanometres.',
      examples: ['Soap-bubble shaders in Journey / Abzû', 'Beetle & car-paint pearlescence', 'Oil-slick puddles in Cyberpunk 2077', 'glTF KHR_materials_iridescence'],
      promptTip:
        'Compute cosθt from Snell’s law with the film IOR, OPD = 2·n·d·cosθt, then for each of R/G/B wavelengths evaluate 0.5 + 0.5·cos(2π·OPD/λ + π) and use that as a Fresnel-weighted reflection tint over the base shading. Or use MeshPhysicalMaterial.iridescence with iridescenceThicknessRange.',
    },
  },
  {
    id: 'god-rays-light-shafts',
    shortName: 'God Rays',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'density',
        label: 'Ray Density',
        min: 0.3,
        max: 1.8,
        step: 0.05,
        defaultValue: 1.0,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'exposure',
        label: 'Ray Exposure',
        min: 0.2,
        max: 1.6,
        step: 0.05,
        defaultValue: 0.9,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'With the scattering pass OFF the colonnade is a stark, dry silhouette — a hard-edged sun disc and black pillars with nothing in the air. ON, lush golden shafts pour through every gap between the pillars and sweep across the scene as you orbit.',
      whyItWorks:
        'Screen-space light scattering needs no volume at all. Pass 1 renders an occlusion mask: occluders pure black, the sun disc bright. Pass 2 marches 40 taps from every pixel toward the sun’s projected screen UV, summing the mask with a per-tap decay: L = Σ mask(uv − i·Δ) · decay^i, where Δ = (uv − sunUV) · density / 40. Any pixel whose ray toward the sun passes through open sky collects light, any pixel behind a pillar collects none — which carves the shafts.',
      tryThis:
        'Orbit and watch the shafts rotate with the sun. Raise Ray Density to stretch the march further toward the sun and Ray Exposure to brighten it. Toggle OFF for the dry silhouette. Turn X-Ray ON for the raw occlusion mask (inset) and the radial scatter buffer on its own, with a ring on the projected sun UV.',
      examples: ['Crepuscular rays in Crysis & Far Cry', 'Sun shafts in Skyrim & Dark Souls', 'Cathedral light in Dishonored', 'Sun glare through trees in Horizon Zero Dawn'],
      promptTip:
        'Render an occlusion buffer (occluders black, sun bright) to a render target, project the sun to screen UV, then in a full-screen pass march N taps from each pixel toward that UV with delta = (uv − sunUV) · density / N, accumulating texture(mask, uv) · illum and multiplying illum by decay each tap; add the result × exposure to the lit scene before tone mapping.',
    },
  },
  {
    id: 'exposure-eye-adaptation',
    shortName: 'Eye Adaptation',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'speed',
        label: 'Adaptation Speed',
        min: 0.4,
        max: 5.0,
        step: 0.1,
        defaultValue: 1.6,
        unit: '/s',
        format: (v) => `${v.toFixed(1)} /s`,
      },
      {
        id: 'brightness',
        label: 'Target Brightness',
        min: 0.5,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With adaptation OFF exposure is locked: the sunlit courtyard blows out to pure white and the alcove crushes into blackness. With it ON, walking from the dark into the sun first flashes bright, then settles within a second or two as exposure ramps down — and the reverse in the alcove.',
      whyItWorks:
        'The HDR scene is rendered to a half-float target and its average log-luminance is measured (a 16×16 centre-weighted downsample). The exposure that would map that average to middle grey is targetEV = log2(key · brightness / L). The eye then eases toward it frame-rate independently: currentEV += (targetEV − currentEV) · (1 − exp(−speed · dt)), and exposure = 2^currentEV feeds the tone mapper.',
      tryThis:
        'Watch the view swing between DARK INTERIOR and BRIGHT EXTERIOR (or drag to look around yourself). Toggle OFF to see white-out and crush. Lower Adaptation Speed for a sluggish eye, raise Target Brightness for a high-key look. Turn X-Ray ON for the live luminance meter: Scene Luminance, Current EV and Target EV bars.',
      examples: ['Auto exposure in Horizon Zero Dawn', 'Cave exits in The Last of Us', 'Tunnel flashes in Gran Turismo & Forza', 'Eye adaptation in Destiny 2'],
      promptTip:
        'Render the scene to a HalfFloat target, downsample to a tiny buffer and average log2 luminance, derive targetEV = log2(key / avgLum), smooth with currentEV += (targetEV − currentEV) · (1 − exp(−speed · dt)), then set tone-mapping exposure = 2^currentEV in the final pass.',
    },
  },
  {
    id: 'colour-grading-lut',
    shortName: 'Color Grading',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'preset',
        label: 'Grade Preset',
        min: 0,
        max: 2,
        step: 1,
        defaultValue: 0,
        unit: '',
        format: (v) => ['Teal & Orange', 'Emerald Noir', 'Golden Film'][Math.round(v)] ?? 'Teal & Orange',
      },
      {
        id: 'blend',
        label: 'LUT Blend Strength',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
        format: (v) => `${Math.round(v)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With the LUT OFF the colonnade looks flat and neutral — the raw render. ON, the same pixels instantly take on a mood: cold teal shadows with warm orange highlights, a green-black noir, or a golden faded film stock.',
      whyItWorks:
        'A 3D LUT is a colour cube: the input RGB is used as a 3D texture coordinate and the stored RGB is the graded output, so any colour transform (S-curve contrast, channel mixing, split-toning, saturation) becomes one trilinear texture lookup. Here a 32³ cube is baked from shadow/midtone/highlight split-toning, a film S-curve and a hue matrix, then applied after tone mapping and blended with the original by LUT Blend Strength.',
      tryThis:
        'Flip the Grade Preset between 0, 1 and 2 and drag LUT Blend from 0 to 100%. Toggle OFF for the raw colours. Turn X-Ray ON to split the screen 50/50 RAW vs GRADED and read the per-channel RGB tone curves of the active LUT.',
      examples: ['Teal & orange blockbusters in Mass Effect & Gears 5', 'Noir grade in Control & Alan Wake 2', 'Film-stock looks in Red Dead Redemption 2', 'Per-area LUTs in Hades & Hollow Knight'],
      promptTip:
        'Bake a 32³ RGBA Data3DTexture from your grading function (contrast curve, channel matrix, shadow/mid/highlight tint, saturation), tone-map to display space, then sample it with texture(tLut, rgb · (N−1)/N + 0.5/N) and mix() with the original by a blend uniform.',
    },
  },
  {
    id: 'subsurface-scattering-sss',
    shortName: 'Subsurface (SSS)',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'depth',
        label: 'Scatter Depth',
        min: 0,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.2,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'backlight',
        label: 'Backlight Power',
        min: 0.5,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.6,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With SSS OFF the jade knot and the leaves are opaque stone: the side facing away from the light is cold and dead dark. ON, warm emerald and amber light glows through thin edges and backlit contours — leaves light up like stained glass when the orbiting rim light slips behind them.',
      whyItWorks:
        'Light enters translucent materials, scatters inside and leaves elsewhere. Two cheap terms capture it: wrap diffuse (N·L + w)/(1 + w) lets light creep past the terminator and tints it with the scatter colour, and view-dependent back-scattering adds pow(clamp(V·−(L + N·distortion), 0, 1), power) · thickness — strongest when the viewer looks toward the light through a thin region, which a thickness mask provides.',
      tryThis:
        'Orbit while the warm rim light circles the scene and look for the glow through the thin leaves and the knot’s edges. Sweep Scatter Depth from 0 (hard stone-like terminator) to 2 and push Backlight Power. Toggle OFF for opaque stone. Turn X-Ray ON to see only the scattering contribution in false colour.',
      examples: ['Skin and ears in The Last of Us Part II', 'Foliage backlighting in Horizon Forbidden West', 'Jade and wax in Genshin Impact & Black Myth: Wukong', 'Candles and ice in Unreal Engine 5 subsurface profiles'],
      promptTip:
        'In the fragment shader combine wrapDiffuse = max((dot(N,L)+w)/(1+w), 0) with translucency = pow(clamp(dot(V, -(L + N*distortion)), 0., 1.), power) * thickness, multiply the translucency by a scatter colour and the light radiance, and add both to the base lighting.',
    },
  },
  {
    id: 'physically-based-sky-atmospheric-scattering',
    shortName: 'Sky Scattering',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'sunElevation',
        label: 'Sun Elevation',
        min: -4,
        max: 75,
        step: 1,
        defaultValue: 10,
        unit: '°',
        format: (v) => `${v.toFixed(0)}°`,
      },
      {
        id: 'mieHaze',
        label: 'Mie Haze',
        min: 0.1,
        max: 2.0,
        step: 0.1,
        defaultValue: 0.7,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With scattering OFF the sky is a flat two-colour gradient that never changes. ON, the same horizon bleeds from crisp azure at noon to blazing orange and crimson as the sun sinks, with a glowing aureole around the sun that fattens with haze.',
      whyItWorks:
        'Air molecules scatter short wavelengths far more than long ones (Rayleigh, ∝ 1/λ⁴), so the sky is blue — but near the horizon sunlight crosses many more air masses, the blue is scattered away and red survives. Larger haze particles scatter forward (Mie, Henyey–Greenstein with g ≈ 0.76) and paint the bright halo around the sun. The shader numerically integrates single scattering along each view ray with Beer–Lambert transmittance toward the sun, and the directional light colour uses the same transmittance.',
      tryThis:
        'Drag the Sun Elevation slider from 75° down through 10° to −4° and watch noon azure turn to crimson twilight. Raise Mie Haze for a thick glowing halo. Toggle OFF for the static gradient, and turn X-Ray ON to split Rayleigh-only (left) from Mie-only (right) with a live air-mass gauge.',
      examples: ['Red Dead Redemption 2 sky model', 'Microsoft Flight Simulator', 'Unreal Engine Sky Atmosphere', 'Horizon Zero Dawn'],
      promptTip:
        'Raymarch the atmosphere per pixel: accumulate Rayleigh (β = 5.5, 13.0, 22.4 ×10⁻³ /km, scale height 8 km) and Mie (β = 21×10⁻³ /km, scale height 1.2 km, Henyey–Greenstein g ≈ 0.76) with a short light-march toward the sun for transmittance, then tone map and tint the sun light with the same transmittance.',
    },
  },
  {
    id: 'motion-blur',
    shortName: 'Motion Blur',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'shutter',
        label: 'Shutter Angle',
        min: 0,
        max: 360,
        step: 15,
        defaultValue: 180,
        unit: '°',
        format: (v) => `${Math.round(v)}°`,
      },
      {
        id: 'rotorSpeed',
        label: 'Rotor Speed',
        min: 0.5,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.6,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With the blur OFF (a 0° strobe shutter) the spinning blades and orbiting drones jump in discrete steps and look choppy, even stepping backwards at some speeds. ON, the same motion smears into smooth cinematic streaks along each object’s path.',
      whyItWorks:
        'A real camera integrates light while the shutter is open for shutterAngle/360 of the frame time. Here each frame is rendered at 12 sub-frame instants spread across that interval and accumulated in an HDR target, so every pixel is averaged along its own motion trajectory — rotation blurs in arcs, orbits blur along their curves. The velocity buffer (NDC position now minus previous frame, per object) is the same quantity a post-process blur would gather along.',
      tryThis:
        'Compare 0° with the default 180° cinema shutter, then push the shutter to 360° and the Rotor Speed to 3× for long streaks. Toggle OFF for the strobe. Turn X-Ray ON to inspect the velocity buffer: red/green encode horizontal and vertical motion, grey is still.',
      examples: ['Gran Turismo & Forza camera shutters', 'Uncharted 4', 'Doom Eternal', 'God of War Ragnarök'],
      promptTip:
        'Render a screen-space velocity buffer (currentNDC − previousNDC from the previous model/view-projection matrices), then blur the HDR colour along that vector over a shutter-angle/360 fraction of the frame with 8–16 jittered taps — or accumulate sub-frames across the shutter interval.',
    },
  },
  {
    id: 'anisotropy',
    shortName: 'Anisotropy',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'strength',
        label: 'Anisotropy Strength',
        min: 0,
        max: 1.0,
        step: 0.02,
        defaultValue: 0.92,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'rotation',
        label: 'Brush Rotation',
        min: 0,
        max: 180,
        step: 5,
        defaultValue: 0,
        unit: '°',
        format: (v) => `${Math.round(v)}°`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With anisotropy OFF every metal shows round, plasticky highlight blobs. ON, brushed and turned metal gets razor-stretched highlights — a bowtie on the steel turntable, a vertical streak down the lathe-turned cylinder, a ribbon across the sphere — that sweep as you orbit or rotate the brush.',
      whyItWorks:
        'Micro-grooves make the surface rougher across the groove than along it, so the specular lobe is elongated perpendicular to the brush direction (anisotropic GGX with separate roughness along tangent and bitangent). The brush direction comes from a tangent field — here an analytic circumferential field baked into an anisotropy map for the disc, and the UV tangent for the lathe part and sphere.',
      tryThis:
        'Orbit the camera and watch the highlights stretch, then drag Brush Rotation from 0° to 90° to turn circular grooves into radial ones. Toggle OFF for isotropic blobs, and turn X-Ray ON to see the tangent brush-direction field in RGB flow colours.',
      examples: ['Brushed aluminium in Gran Turismo 7', 'Hair & satin in Final Fantasy VII Rebirth', 'Vinyl & CD discs', 'Product viewers in Unreal Engine 5'],
      promptTip:
        'Use MeshPhysicalMaterial with anisotropy (0–1) and anisotropyRotation, drive per-texel direction with an anisotropyMap (RG = direction, B = strength) and add a roughness map for the micro-scratch grain; light it with a PMREM studio environment plus crisp spotlights.',
    },
  },
  {
    id: 'normal-mapping',
    shortName: 'Normal Mapping',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'strength',
        label: 'Normal Strength',
        min: 0,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.5,
        unit: '',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'lightSpeed',
        label: 'Light Orbit Speed',
        min: 0,
        max: 2.0,
        step: 0.1,
        defaultValue: 1.0,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With the normal map OFF the pedestal, wall and shield are a handful of bare flat triangles. ON, the very same ~180 triangles turn into deeply chiselled stone bricks, recessed mortar and metal rivets whose edges catch the orbiting light.',
      whyItWorks:
        'The geometry never changes. A tangent-space normal map stores a perturbed surface normal per texel (RGB = XYZ remapped to 0–1, flat = #8080FF); the shader rebuilds the tangent frame, rotates the stored normal into view space and uses it for lighting. The map here is baked from a heightfield: n = normalize(−dH/dx, −dH/dy, 1).',
      tryThis:
        'Slide Normal Strength from 0 to 2.5 and slow the light with Light Orbit Speed to freeze a grazing highlight on a brick edge. Toggle OFF for the flat low-poly mesh. Turn X-Ray ON to see the raw lilac-blue normal map overlaid with the wireframe that proves the triangles are flat.',
      examples: ['Every modern PBR asset pipeline', 'Doom (2016) hero weapons', 'Skyrim texture packs', 'Hades & Diablo IV props'],
      promptTip:
        'Bake a high-poly detail heightfield into a tangent-space normal map (OpenGL +Y), keep it in linear (non-sRGB) colour space, and assign it as MeshStandardMaterial.normalMap with a normalScale you can tune; the low-poly mesh needs clean UVs for the tangent frame.',
    },
  },
  {
    id: 'cascaded-shadow-maps',
    shortName: 'Shadow Cascades',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      {
        id: 'splitBias',
        label: 'Split Bias',
        min: 0.2,
        max: 0.9,
        step: 0.05,
        defaultValue: 0.65,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'sunAngle',
        label: 'Sun Angle',
        min: 15,
        max: 70,
        step: 1,
        defaultValue: 38,
        unit: '°',
        format: (v) => `${Math.round(v)}°`,
      },
    ],
    explainer: {
      whatYouFeel:
        'With cascades OFF, one low-res shadow map is stretched over the entire 55 m bridge: the shadows of the crates and hairline bollards right in front of you break into blocky, crawling texels. ON, the same scene gets razor-sharp foreground shadows while the distant colonnade is still fully shadowed.',
      whyItWorks:
        'A single shadow map spends the same texel budget on a pebble at 3 m and a pillar at 50 m. Cascaded shadow maps slice the camera frustum by view depth (here 0–10 m, 10–25 m, 25–60 m), fit a tight orthographic light frustum around each slice and render one map per slice. The fragment shader picks the cascade from its view-space depth, so texel density follows the camera. Split Bias blends uniform and logarithmic split distances (practical split scheme).',
      tryThis:
        'Stand at the start of the bridge and compare the shadows beneath the nearest crates with CASCADES OFF and ON. Lower Sun Angle to stretch the shadows across the deck, drag Split Bias toward 0.9 to pull the first cascade tight against the camera, and turn X-Ray on to tint each depth zone red, green and blue.',
      examples: ['Unreal Engine 5 (directional light CSM)', 'Unity HDRP / URP', 'Call of Duty', 'Forza Horizon', 'Red Dead Redemption 2'],
      promptTip:
        'Use three/addons CSM (or your own) with 3–4 cascades: set maxFar to the distance where shadows stop mattering, use a practical split scheme (lerp between uniform and logarithmic), give each cascade its own 1024² PCFShadowMap with a bias scaled by its texel size, and snap each light frustum to texel increments to prevent shimmering.',
    },
  },
  {
    id: 'screen-space-reflections-ssr',
    shortName: 'SSR Reflections',
    category: 'reflections',
    color: '#38BDF8',
    stage: '3d-diorama',
    params: [
      {
        id: 'rayMarchSteps',
        label: 'Ray Steps',
        min: 8,
        max: 48,
        step: 1,
        defaultValue: 28,
        unit: '',
        format: (v) => `${Math.round(v)}`,
      },
      {
        id: 'floorGloss',
        label: 'Floor Gloss',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.85,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the corridor floor is dull dry asphalt and the neon signs seem to hover in the dark. ON, the wet ground comes alive: every sign, gantry and strip light smears into a glowing reflection that shifts as you look around.',
      whyItWorks:
        'The scene is rendered into a colour + depth buffer. For each floor pixel the shader rebuilds its view-space position from depth, reflects the view ray about the floor normal, then marches that ray across the screen, comparing the ray depth against the depth buffer each step. When the ray passes behind a surface it is refined by binary search and the colour at that pixel becomes the reflection, faded by Fresnel, roughness and distance to the screen edge. Anything not on screen cannot be reflected — the classic SSR limitation.',
      tryThis:
        'Drop Ray Steps to 8 to watch reflections break into gaps, then raise it to 48 for crisp results. Lower Floor Gloss to roughen the puddles. Turn X-Ray on for the hit heatmap: cyan = early hit, amber = deep march, dark = miss or edge fallback. Orbit low to see reflections vanish at the screen edges.',
      examples: ['Cyberpunk 2077', 'Control', 'Watch Dogs: Legion', 'Alan Wake 2', 'Spider-Man'],
      promptTip:
        'Render the scene to a WebGLRenderTarget with a DepthTexture, then ray-march in screen space (perspective-correct depth interpolation, jittered start, binary refinement, thickness test) inside a full-screen ShaderMaterial; fade the result by Fresnel, roughness and screen-edge distance and fall back to a cube map or probe on a miss.',
    },
  },
  {
    id: 'lens-flare',
    shortName: 'Lens Flare',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'flareIntensity',
        label: 'Flare Intensity',
        min: 0.2,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.1,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'anamorphicStreak',
        label: 'Anamorphic Streak',
        min: 0,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.1,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the sun is just a white disc and the spire a flat silhouette. ON, the sun drags a cinematic cyan-gold streak across the frame with hexagonal ghosts floating on the opposite side — and the whole effect fades smoothly the moment the spire swallows the sun.',
      whyItWorks:
        'Real lenses bounce a bright light between glass elements, producing ghost images of the aperture mirrored through the optical centre of the frame, a halo ring, diffraction starbursts and, with anamorphic lenses, a horizontal streak. The effect is rebuilt in screen space: the sun is projected to screen UV, ghosts are placed at centre + (centre − sunUV) × k, and the whole flare is scaled by a visibility factor from raycasts against the scene so it dies when the sun is blocked or leaves the frame.',
      tryThis:
        'Watch the sun orbit behind the spire: the flare gutters out as occlusion climbs towards 100%. Push Anamorphic Streak to 2.0 for a widescreen-film look, or 0 to keep only ghosts and halo. Toggle X-Ray to see the optical axis from sun through screen centre to the ghost positions.',
      examples: ['Star Trek (2009) / J.J. Abrams flares', 'Halo', 'Battlefield', 'Horizon Zero Dawn', 'Gran Turismo 7'],
      promptTip:
        'Project the sun to screen UV, estimate visibility with several occlusion raycasts (or a depth-buffer query), and in a post-process shader draw ghosts at centre + (centre − sunUV) × k with hexagonal aperture shapes and per-channel chromatic offsets, plus a horizontal anamorphic streak and a starburst halo, all multiplied by the smoothed visibility.',
    },
  },
  {
    id: 'cloth-simulation',
    shortName: 'Cloth Sim',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      {
        id: 'windForce',
        label: 'Wind Force',
        min: 0,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.3,
        unit: '',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'solverIters',
        label: 'Solver Iterations',
        min: 1,
        max: 8,
        step: 1,
        defaultValue: 4,
        unit: '',
        format: (v) => `${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the banner is a stiff flat plank and the metal sphere ghosts straight through it. ON, the fabric sways, ripples in gusts and wraps convincingly around the sphere as it pushes in.',
      whyItWorks:
        'The banner is a 18×14 grid of 252 point masses integrated with Verlet (x′ = x + (x − xprev)·damping + a·dt²) on a fixed 60 Hz step. Distance constraints between neighbours (structural), diagonals (shear) and two-apart vertices (bend) are relaxed several times per step; more iterations means stiffer cloth. Wind is an aerodynamic force along each vertex normal, and the sphere is an analytic push-out collision. Vertex normals are recomputed every frame so lighting follows the folds.',
      tryThis:
        'Drop Solver Iterations to 1 and watch the cloth stretch like rubber, then raise it to 8 for taut, crisp folds. Push Wind Force to 2.5 for violent flapping or 0 for a calm drape. Toggle X-Ray for the wireframe, the red pinned top row and live wind arrows.',
      examples: ['Assassin’s Creed capes & banners', 'NVIDIA NvCloth', 'Unreal Chaos Cloth', 'Unity Cloth', 'Hitman flags & tarps'],
      promptTip:
        'Store positions in typed arrays, integrate with Verlet at a fixed timestep, relax structural + shear + bend distance constraints N times per step, pin the top row, apply wind along vertex normals, resolve sphere collisions after each relaxation pass, then update the BufferGeometry and recompute vertex normals each frame.',
    },
  },
  {
    id: 'parallax-occlusion-mapping-pom',
    shortName: 'Parallax (POM)',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'heightDepth',
        label: 'Height Depth',
        min: 0.01,
        max: 0.14,
        step: 0.01,
        defaultValue: 0.08,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'marchSteps',
        label: 'March Steps',
        min: 4,
        max: 32,
        step: 1,
        defaultValue: 20,
        unit: '',
        format: (v) => `${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the cobbles and bricks look painted onto a flat board: shading wiggles but the stones never move against each other. ON, the same flat quad grows real depth — stones occlude the mortar behind them, grooves swallow light and shadows crawl across the recessed joints as you orbit.',
      whyItWorks:
        'The plaza and wall are just 2 triangles each. For every pixel the shader turns the view ray into tangent space and ray-marches it down through a heightfield (linear steps, then binary refinement) until it dips below the stone surface; the texture coordinates at that hit point replace the original UVs. A second short march toward the light checks whether neighbouring stones block it, giving soft parallax self-shadowing. Normal mapping alone only changes lighting — POM changes which texel you actually see.',
      tryThis:
        'Orbit low over the plaza so the view is oblique, then toggle POM OFF and ON. Raise Height Depth to 0.14 for canyon-deep mortar, and drop March Steps to 4 to see layered banding appear. Turn X-Ray on for the raw heightfield (bright = stone top, dark = groove) and the wireframe proving each surface is only 2 triangles.',
      examples: ['Uncharted 4 cobblestone streets', 'Unreal Engine POM material node', 'Crysis 2 / 3', 'Unity HDRP Layered Lit'],
      promptTip:
        'In the fragment shader build a TBN basis, transform the view vector to tangent space, then ray-march it through a heightfield texture: P = V.xy / V.z * depthScale, step layer by layer with textureGrad until the layer depth exceeds the sampled depth, refine with a few binary-search iterations, and use the resulting UV for albedo, normal and a soft self-shadow march toward the light.',
    },
  },
  {
    id: 'fft-ocean',
    shortName: 'Spectral Ocean',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'swell',
        label: 'Swell Intensity',
        min: 0.2,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.15,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'choppiness',
        label: 'Choppiness',
        min: 0,
        max: 1.5,
        step: 0.05,
        defaultValue: 0.85,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the sea is a dead-flat blue plane and the buoy sits frozen on it. ON, long swells roll under the buoy while shorter wind chop rides on top, crests pinch into sharp ridges, white foam streaks form on the tips and the twilight sun glitters across the slopes.',
      whyItWorks:
        'Real oceans are a sum of many sinusoidal wave trains with different directions, wavelengths and speeds (the spectral model that FFT oceans evaluate). Here 8 Gerstner harmonics are summed per vertex: each moves points in a circle (horizontal pinching toward crests) with ω = √(g·k) dispersion, and the exact analytic normal is derived from the same sum. Where the horizontal-displacement Jacobian drops toward zero the surface folds over itself — that is where whitecap foam is painted. Fresnel mixes sky reflection with a teal subsurface glow through thin crests.',
      tryThis:
        'Slide Swell Intensity from 0.2 (glassy) to 2.0 (storm) and watch the buoy rise and fall with the real wave height. Push Choppiness to 1.5 for sharp crests and heavy foam, or 0 for smooth round sine swells. Toggle X-Ray for the wireframe mesh and the height / foam false-colour map.',
      examples: ['Sea of Thieves', 'Assassin’s Creed Black Flag', 'Crest / Tessendorf ocean (Unity)', 'Unreal Engine Water System'],
      promptTip:
        'Sum 8 Gerstner waves in the vertex shader (P += (Q·A·D.x·cos θ, A·sin θ, Q·A·D.y·cos θ), θ = k·D·p − ω·t, ω = √(9.8·k)), derive the analytic normal and the Jacobian of the horizontal displacement for foam, then shade with a Schlick Fresnel sky reflection, a sun specular lobe and a teal crest subsurface term.',
    },
  },
  {
    id: 'white-balance',
    shortName: 'White Balance',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'colorTemp',
        label: 'Color Temp',
        min: 2500,
        max: 9500,
        step: 50,
        defaultValue: 3200,
        unit: 'K',
        format: (v) => `${Math.round(v)} K`,
      },
      {
        id: 'tint',
        label: 'Tint',
        min: -50,
        max: 50,
        step: 1,
        defaultValue: 0,
        unit: '',
        format: (v) => `${v > 0 ? '+' : ''}${Math.round(v)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, a tungsten lamp paints the whole table orange — even the white reference card looks yellow-brown. ON, the white card snaps to clean neutral white while the colour patches and vase keep their natural hues, exactly like clicking the eyedropper on a grey card.',
      whyItWorks:
        'Light has a colour temperature: a 3200 K tungsten bulb emits far more red than blue. Our eyes adapt automatically; sensors do not. White balance estimates the illuminant (Kelvin plus a green–magenta tint), converts it to cone-response (LMS) space with a Bradford matrix and scales each cone channel so that illuminant maps to the D65 white point — a von Kries chromatic adaptation. The scene is rendered to a linear HDR target and the correction is applied as a 3×3 matrix before tone mapping.',
      tryThis:
        'Leave Color Temp at 3200 K and toggle OFF/ON to see the white card go from orange to neutral. Then slide Color Temp toward 6500 K to watch the orange cast creep back (the assumed light is no longer tungsten), or down to 2500 K to over-correct into blue, and nudge Tint to push everything green or magenta. Turn X-Ray on to read the live R / G / B meters sampled on the white card — equal bars mean a perfect balance.',
      examples: ['Camera RAW / Lightroom WB eyedropper', 'DaVinci Resolve Temp & Tint', 'Unreal Engine post-process White Balance', 'Unity Post-Processing White Balance'],
      promptTip:
        'Render the scene into a linear float WebGLRenderTarget, then in a full-screen pass convert the chosen Kelvin (+ tint shift in CIE uv) to an XYZ white point, build a Bradford von Kries matrix to D65, multiply the colour by that mat3 before tone mapping, and verify with a neutral card whose R, G and B come out equal.',
    },
  },
  {
    id: 'grass-blades',
    shortName: 'Instanced Grass',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'bladeCount',
        label: 'Blade Count',
        min: 500,
        max: 4000,
        step: 100,
        defaultValue: 3500,
        unit: '',
        format: (v) => `${Math.round(v).toLocaleString('en-US')}`,
      },
      {
        id: 'windGust',
        label: 'Wind Gust',
        min: 0,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.0,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the hill is a bare, lifeless green mound. ON, thousands of curved blades sway in travelling gusts, ripple like water when a gust front crosses the meadow and bend away from the glowing wind-orb that circles overhead.',
      whyItWorks:
        'Every blade is the same 9-triangle tapered mesh drawn through one THREE.InstancedMesh: the GPU reads a per-instance matrix (position, yaw, height) and a few random floats (lean, tint, phase), so 4,000 blades cost a single draw call. The vertex shader bends each vertex by t² along its blade (root pinned, tip free) using a travelling 2D sine gust field plus a push-away term from the orb. The fragment shader fakes root-to-tip ambient occlusion and a translucent tip highlight.',
      tryThis:
        'Slide Wind Gust to 0 for a still meadow, then 2.0 for a storm front sweeping across. Lower Blade Count to 500 to see how few blades the instancing needs, and watch grass flatten as the orb passes. Toggle X-Ray for the height / displacement false colour and the single-draw-call badge.',
      examples: ['Ghost of Tsushima', 'The Legend of Zelda: Breath of the Wild', 'Genshin Impact', 'Unity / Unreal foliage instancing'],
      promptTip:
        'Build one tapered multi-segment blade BufferGeometry, create a single InstancedMesh with per-instance matrices and an InstancedBufferAttribute of random lean / tint / phase, and bend vertices in the vertex shader by pow(height, 2) with a travelling sine gust field and an orb-distance push; shade with root-to-tip AO and a translucent tip.',
    },
  },
  {
    id: 'brdf',
    shortName: 'BRDF Model',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'roughness',
        label: 'Roughness',
        min: 0.05,
        max: 0.95,
        step: 0.05,
        defaultValue: 0.35,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'metalness',
        label: 'Metalness',
        min: 0.0,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.2,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, raising Roughness smears a white halo across the sphere that stays just as bright — the surface seems to emit extra light. ON, the highlight spreads and dims in step, so a rough gold ball looks like soft satin and never glows beyond the light it receives.',
      whyItWorks:
        'A BRDF says how much light leaving in direction ω comes from light arriving from direction L. Cook-Torrance GGX evaluates D·F·G / (4·N·L·N·V): D (the GGX normal distribution) is normalised so a wider lobe has a proportionally lower peak, F is Schlick Fresnel and G is Smith shadowing. Together they keep ∫ f·cosθ dω ≤ 1 (energy conservation). Raw Blinn-Phong keeps a fixed peak while the lobe widens, so its total reflected energy grows past 1.',
      tryThis:
        'Drag Roughness from 0.05 to 0.95 with the model ON and watch the pink 3D lobe beside the sphere widen while its height collapses. Toggle OFF and push Roughness above 0.65: the lobe keeps its height, the energy readout flips to EXCEEDS and the sphere turns hazy. Turn X-Ray on for the L / N / R rays and the live ∫ f·cosθ number.',
      examples: ['Unreal Engine 4/5 default shading', 'Disney Principled BSDF', 'Frostbite', 'Filament / glTF PBR'],
      promptTip:
        'Replace Phong with a Cook-Torrance microfacet BRDF: D_GGX(N·H, α=roughness²) · F_Schlick(V·H) · G_SmithSchlickGGX(N·L, N·V) / max(4·N·L·N·V, ε), multiply by N·L and the light radiance, and use kd = (1−F)(1−metalness) for diffuse so energy never exceeds the incoming light.',
    },
  },
  {
    id: 'reflection-probes-box-projection',
    shortName: 'Box-Proj Probe',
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
        defaultValue: 0.85,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'probeOffset',
        label: 'Probe Offset X',
        min: -2.5,
        max: 2.5,
        step: 0.1,
        defaultValue: 0,
        unit: 'm',
        format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} m`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the cyan and amber light strips float in the floor as if they were infinitely far away — orbit and they slide off their walls. ON, every reflection stays glued to the real wall it came from, like a true mirror.',
      whyItWorks:
        'A cubemap probe is captured from one point and normally sampled by direction only, which assumes the environment is infinitely distant. Box projection intersects the reflected ray with the room’s AABB, then looks the cubemap up toward that hit point as seen from the probe centre: dir = (P + R·t) − probePos. That parallax correction makes the finite room line up with its own reflection.',
      tryThis:
        'Orbit with the projection OFF and watch the strip reflections swim across the floor, then toggle ON. Drag Probe Offset X to move the capture point off-centre: OFF the error grows, ON it stays at 0.00 m. X-Ray shows the room AABB, the probe sphere and the green ray/box hits (red = wrong wall point sampled).',
      examples: ['Unity Reflection Probes (Box Projection)', 'Unreal Box Reflection Capture', 'Source Engine cubemaps', 'Quake-style baked room probes'],
      promptTip:
        'In the reflective shader, compute R = reflect(−V, N), intersect P + R·t with the probe’s AABB via the slab test (t = min(max(t1, t2))), then sample the cubemap with (P + R·t − probeCentre) instead of R. Bake the probe at runtime with CubeCamera and keep uBoxMin / uBoxMax / uProbePos as uniforms.',
    },
  },
  {
    id: 'lens-distortion',
    shortName: 'Lens Distortion',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'k1',
        label: 'Distortion k1',
        min: -0.55,
        max: 0.55,
        step: 0.05,
        defaultValue: -0.35,
        unit: '',
        format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`,
      },
      {
        id: 'zoom',
        label: 'Overscan Zoom',
        min: 0.85,
        max: 1.25,
        step: 0.05,
        defaultValue: 1.05,
        unit: '×',
        format: (v) => `${v.toFixed(2)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every pillar and floor line runs perfectly straight to the corners. ON, a negative k1 bows them outward like a fisheye-ish wide-angle lens, while a positive k1 pinches them inward like a long telephoto.',
      whyItWorks:
        'Real lenses move image points radially. The Brown-Conrady model maps an ideal radius r to r′ = r·(1 + k1·r² + k2·r⁴): k1 < 0 shrinks the edges more than the centre (barrel), k1 > 0 stretches them (pincushion). The scene is rendered to a texture slightly wider than the screen, and a full-screen pass inverts the polynomial per pixel to find which source texel lands there; overscan zoom crops away the black corners barrel distortion would expose.',
      tryThis:
        'Slide k1 from −0.55 to +0.55 and watch the straight pillars bend both ways. With strong barrel, raise Overscan Zoom until the black corners disappear. Turn X-Ray on to lay a perfectly straight cyan grid over the render — the gap between the grid and the bent pillars is the corner bow.',
      examples: ['GoPro / action-cam lens correction', 'Racing-game bonnet cams', 'Lightroom / Adobe lens profiles', 'VR headset pre-distortion'],
      promptTip:
        'Render the scene into a WebGLRenderTarget slightly larger than the viewport, then in a full-screen ShaderMaterial apply r′ = r(1 + k1·r² + k2·r⁴) (invert it by bisection on its monotonic range for the inverse lookup), expose k1 and an overscan zoom as uniforms, and clamp samples outside the target to black.',
    },
  },
  {
    id: 'alpha-testing-vs-alpha-blending',
    shortName: 'Alpha Test vs Blend',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      {
        id: 'cutoff',
        label: 'Alpha Cutoff',
        min: 0.1,
        max: 0.9,
        step: 0.05,
        defaultValue: 0.5,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'opacity',
        label: 'Opacity / Feather',
        min: 0.2,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.75,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, soft translucent panels look lovely until you orbit — then overlapping layers jump in front of and behind each other. ON, the same panels become razor-sharp cut-outs that stay rock solid from every angle and cast crisp lattice shadows.',
      whyItWorks:
        'Alpha blending (transparent: true, depthWrite: false) composites colour back-to-front, so the result depends on draw order; three.js only sorts whole objects, and intersecting panels have no correct order, so layers pop. Alpha testing discards fragments below a cutoff (alphaTest) and writes the rest as opaque pixels with depthWrite on, so the depth buffer resolves visibility for free — no sorting, and the shadow pass cuts the same holes.',
      tryThis:
        'Orbit around the star with Alpha Blend and watch the colours flip where panels cross, then toggle ON and orbit again. Drag Alpha Cutoff to eat into the leaf and lattice silhouette. X-Ray shows depth-buffer writes in green (ON) or additive overdraw from amber to red (OFF).',
      examples: ['Foliage & grass cards (The Witcher 3)', 'Chain-link fences', 'Hair cards (alpha-to-coverage)', 'Particle sprites vs cut-out billboards'],
      promptTip:
        'For foliage, fences and lattice use cut-out materials: MeshStandardMaterial({ map, alphaTest: 0.5, transparent: false, depthWrite: true, side: DoubleSide }) so they depth-test and cast correct shadows; reserve transparent: true, depthWrite: false for genuinely translucent surfaces and sort or use OIT for them.',
    },
  },
  {
    id: 'sheen',
    shortName: 'Sheen (Velvet)',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'sheen',
        label: 'Sheen Strength',
        min: 0,
        max: 1.0,
        step: 0.05,
        defaultValue: 1.0,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'sheenRoughness',
        label: 'Sheen Roughness',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.35,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the pillow, knot and bust read as flat chalky clay — the lit side is fine but the silhouette edges go dead. ON, a soft peachy-gold glow blooms exactly where the cloth turns away from you, instantly reading as velvet and peach-fuzz fabric.',
      whyItWorks:
        'Cloth is covered in upright microfibres that scatter light back toward the viewer at grazing angles, the opposite of a normal specular lobe. Sheen models this with the Charlie (inverted-Gaussian) distribution, D = (2 + 1/α)·sin(θh)^(1/α) / 2π, which peaks where N·H is small. Sheen Roughness α widens the glow from a tight velvet rim to a broad, dusty satin halo.',
      tryThis:
        'Compare the right-hand sphere (velvet) with the left-hand matte clay sphere, then drag Sheen Roughness from 0.10 to 1.0. Toggle OFF to zero the sheen, and turn X-Ray on to isolate the Charlie grazing-angle backscatter on its own.',
      examples: ['Velvet & suede upholstery', 'Character clothing in Last of Us 2', 'Peach-fuzz skin shaders', 'GlTF KHR_materials_sheen'],
      promptTip:
        'Use MeshPhysicalMaterial({ sheen: 1, sheenRoughness: 0.35, sheenColor }) on cloth: keep base roughness high (~0.9) so the diffuse stays matte, pick a sheenColor lighter than the base, and add a weave bump map for fibre detail. Light it with a cool grazing rim light so the Charlie lobe is actually visible.',
    },
  },
  {
    id: 'triplanar-mapping',
    shortName: 'Triplanar Map',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      {
        id: 'sharpness',
        label: 'Blend Sharpness',
        min: 1.0,
        max: 12.0,
        step: 0.5,
        defaultValue: 5.0,
        unit: '',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'tiling',
        label: 'Texture Tiling',
        min: 0.5,
        max: 3.0,
        step: 0.1,
        defaultValue: 1.4,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every steep cliff face is smeared into vertical barcode streaks because the texture is only projected from above. ON, crisp stratified rock wraps the monolith, arch and ledges with no stretching and no UV seams.',
      whyItWorks:
        'A top-down XZ projection has no information about height, so on a vertical wall the texture coordinate never changes as you go up and the pixels stretch into lines. Triplanar mapping samples the texture three times in world space (YZ, XZ and XY planes) and blends the samples by w = |N|^k, normalised. Faces pick the projection that faces them, and a higher sharpness k makes the blend zone narrower.',
      tryThis:
        'Orbit around the cliff with Triplanar OFF and look at the smeared walls, then toggle ON. Push Blend Sharpness to 12 for hard transitions or down to 1 for a muddy blend, and switch X-Ray on to see the R/G/B axis weights per pixel.',
      examples: ['Terrain & cliff shaders (Unity, Unreal)', 'Voxel & marching-cubes worlds', 'Procedural rock generators', 'No Man’s Sky planets'],
      promptTip:
        'In the fragment shader take the world position and world normal, compute w = pow(abs(n), vec3(k)); w /= w.x + w.y + w.z, then blend texture(p.zy), texture(p.xz) and texture(p.xy). Use world-space coordinates so tiling stays constant across meshes, and flip or mirror the coordinates on negative faces if the texture is directional.',
    },
  },
  {
    id: 'rain-rain-streaks-splashes',
    shortName: 'Rain & Splashes',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      {
        id: 'intensity',
        label: 'Rain Intensity',
        min: 10,
        max: 100,
        step: 5,
        defaultValue: 80,
        unit: '%',
      },
      {
        id: 'slant',
        label: 'Wind Slant',
        min: -0.6,
        max: 0.6,
        step: 0.05,
        defaultValue: 0.25,
        unit: '',
        format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the courtyard is a dry, dead slab of matte stone. ON, slanted glowing streaks fall through the lamp light, concentric ripples bloom across the puddles and tiny droplets pop on every impact — the shelter keeps one patch dry.',
      whyItWorks:
        'Convincing rain is three synchronised layers: motion-stretched streaks (drops move far during one exposure), ripple rings that expand from each impact and perturb the water normal (so the reflections wobble), and short ballistic splash droplets. Wet ground drops albedo and roughness, which turns the lamp and neon into long mirror-like highlights.',
      tryThis:
        'Drag Wind Slant from −0.6 to +0.6 and watch every streak lean, then raise Rain Intensity to 100% for a downpour. Walk the orbit under the shelter overhang to find the dry patch, and turn X-Ray on to see the ripple wavefield and streak velocity vectors.',
      examples: ['Blade Runner 2049-style neon streets', 'Cyberpunk 2077 wet roads', 'Metal Gear Solid V rain', 'Red Dead Redemption 2 storms'],
      promptTip:
        'Spawn drops in a box above the camera, render them as velocity-aligned thin quads (length = speed × shutter), and on ground impact write position + time into a ripple pool. In the ground shader loop the pool to add expanding ring height, perturb the normal with its gradient, and darken + smooth the surface by a wetness mask.',
    },
  },
  {
    id: 'halation',
    shortName: 'Film Halation',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      {
        id: 'strength',
        label: 'Halation Strength',
        min: 0,
        max: 2.0,
        step: 0.05,
        defaultValue: 1.1,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'threshold',
        label: 'Threshold',
        min: 0.6,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.1,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every light has a razor-clean digital edge. ON, the brightest bulbs and neon tubes glow with a warm scarlet-amber halo that wraps their edges — the unmistakable look of 35mm Cinestill and Kodak stock.',
      whyItWorks:
        'On film, very bright light passes through the emulsion, bounces off the film base or pressure plate, and exposes the emulsion again from behind. Most of that returned light lands in the red-sensitive layer, so the bleed is red-orange and much wider than a neutral bloom. The shader renders the scene in HDR, extracts everything above a threshold, blurs it wide at multiple scales, tints it by (1.0, 0.3, 0.07) and adds it back.',
      tryThis:
        'Drag Halation Strength up and watch the scarlet halos swell around the marquee bulbs and the cyan neon. Lower the Threshold to drag the dimmer windows into the effect, then switch X-Ray on to see the isolated red-orange scatter buffer.',
      examples: ['Cinestill 800T photography', 'Blade Runner 2049 & Euphoria grades', 'Film-emulation LUT/post stacks', 'Red Dead Redemption 2 night scenes'],
      promptTip:
        'Render to a HalfFloatType render target, extract max(lum − threshold, 0), blur it with a wide multi-pass Gaussian, multiply by a red-orange tint (≈1.0, 0.3, 0.07) and add it to the scene before tone mapping. Keep it separate from white bloom — halation is red, broad and soft.',
    },
  },
  {
    id: 'silhouette-detail',
    shortName: 'Silhouette',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      {
        id: 'rim',
        label: 'Rim Contrast',
        min: 0.2,
        max: 2.5,
        step: 0.1,
        defaultValue: 1.4,
        unit: '',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'complexity',
        label: 'Profile Complexity',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the hero collapses into a blobby ambiguous box — you cannot tell the head from the shoulders. ON, a crest, an asymmetric pauldron, an antenna and carved negative-space gaps make the character readable at a glance, even in pure black.',
      whyItWorks:
        'The human eye identifies characters by their outer contour long before it reads colour or lighting. Strong silhouettes use varied, asymmetric shapes at different scales and deliberate negative space — gaps between limbs, notches at the waist, a neck — so the outline carries the design. The Silhouette Test fills the whole shape in solid black to judge this with no shading to lean on.',
      tryThis:
        'Switch X-Ray on to enter the black-on-white Silhouette Test, then drag Profile Complexity from 0 to 100% and watch the shape resolve. Compare with the plain massing reference on the left, and raise Rim Contrast in the lit view to see how backlight carves the outline.',
      examples: ['Overwatch hero design', 'Team Fortress 2 classes', 'Titanfall mech design', 'Hollow Knight character art'],
      promptTip:
        'Block out characters with primitives, then add silhouette-defining secondary forms: an asymmetric shoulder, a head crest or antenna, and open negative space between limbs. Verify by rendering the model as solid black on a light background — if you cannot name the character, add or exaggerate shapes at the outline.',
    },
  },
  {
    id: 'translucency-transmission',
    shortName: 'Glass & Transmit',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'ior', label: 'Index of Refraction (IOR)', min: 1.0, max: 2.4, step: 0.02, defaultValue: 1.52, unit: '', format: (v) => v.toFixed(2) },
      { id: 'roughness', label: 'Glass Roughness', min: 0, max: 0.5, step: 0.01, defaultValue: 0.06, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the sphere, prism and ring read as cheap plastic wrap — the checkered wall and neon pillars pass straight through, unbent. ON, the world behind the glass flips, stretches and tints, with crisp Fresnel reflections hugging every edge.',
      whyItWorks:
        'Real glass bends light (Snell’s law, n₁ sin θ₁ = n₂ sin θ₂), reflects more at grazing angles (Fresnel), and absorbs light as it travels through the volume (Beer–Lambert attenuation). MeshPhysicalMaterial transmission renders the opaque scene to a buffer, then samples it along the refracted ray — offset by IOR and thickness — and tints it by attenuationColor over attenuationDistance. Alpha opacity just blends 35% of a flat colour over the background.',
      tryThis:
        'Drag IOR from 1.0 (air — nothing bends) to 2.4 (diamond — extreme warping) and watch the neon pillars shear. Raise Roughness to frost the sphere, then toggle OFF to compare with naive alpha, and switch X-Ray on for Fresnel reflectance and refraction-bend contour rings.',
      examples: ['Cyberpunk 2077 windows & bottles', 'Half-Life: Alyx glassware', 'Forza Horizon headlight lenses', 'Unreal Engine 5 Substrate glass'],
      promptTip:
        'Use MeshPhysicalMaterial with transmission: 1, ior (1.45–1.55 glass, 2.4 diamond), thickness in world units, attenuationColor + attenuationDistance for tinted depth, and a PMREM environment so Fresnel reflections have something to mirror. Never fake glass with alpha opacity alone.',
    },
  },
  {
    id: 'texture-bombing-anti-tiling',
    shortName: 'Anti-Tiling',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'blend', label: 'Anti-Tiling Blend', min: 0, max: 100, step: 5, defaultValue: 100, unit: '%' },
      { id: 'density', label: 'Tile Density', min: 2, max: 14, step: 1, defaultValue: 7, unit: '×' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the courtyard stretches away as a glaring checkerboard of identical stones — the same white and rust pebbles repeat in perfect rows to the horizon. ON, the repetition vanishes: every patch of floor looks unique.',
      whyItWorks:
        'A tiled texture repeats every N metres, so the eye locks onto distinctive landmarks. Stochastic texture bombing divides the surface into jittered Voronoi cells, gives each cell a random rotation and UV offset into the same texture, and smoothly blends neighbouring cells by distance-based weights (variance-preserving, so contrast does not wash out). One small texture now looks like an endless, non-repeating field.',
      tryThis:
        'Look toward the horizon and toggle OFF/ON — the grid stripes vanish. Raise Tile Density to see how repetition worsens with small tiles, drag Anti-Tiling Blend down to watch ghost grids return, and use X-Ray to see the Voronoi cell borders and per-cell rotation angles.',
      examples: ['Unreal Engine “Texture Bombing” node', 'Terrain splatting in Horizon Zero Dawn', 'Unity HDRP stochastic sampling', 'Procedural floors in Elden Ring'],
      promptTip:
        'In the fragment shader, find the nearest jittered Voronoi cells (3×3 neighbourhood), hash each cell to a random rotation + offset, sample the texture with textureGrad using the original UV derivatives (so mip-mapping stays seam-free), and blend with exp(−k·d²) weights, then restore contrast with a variance-preserving normalisation.',
    },
  },
  {
    id: 'wetness-puddles',
    shortName: 'Wetness & Puddles',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'waterLevel', label: 'Water Level', min: 0, max: 100, step: 2, defaultValue: 62, unit: '%' },
      { id: 'porosity', label: 'Porosity Darkening', min: 0, max: 100, step: 5, defaultValue: 80, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, a dry matte cobblestone plaza that swallows the lamplight. ON, water pools in the low spots as mirror-smooth puddles that reflect the warm and cyan lamps, while damp, darker stone rings every puddle.',
      whyItWorks:
        'Water collects where a heightfield dips below the water surface. Where it pools, the normal flattens to up and roughness drops to ≈0.04, so a Fresnel-weighted mirror reflection of the lamps appears (water F0 ≈ 0.02). Around the puddle, porous stone soaks up water: albedo darkens (more light is absorbed in the wet pores), and roughness drops partway — the classic wet-look halo.',
      tryThis:
        'Raise Water Level and watch puddles creep outward from the lowest basins, then drop Porosity Darkening to 0 to see why the damp halo matters. Toggle OFF for dry matte stone and switch X-Ray on to see the water-depth mask (cyan), damp halo (amber) and dry stone (dark).',
      examples: ['Cyberpunk 2077 rainy streets', 'Blade Runner-style night scenes', 'The Last of Us Part II wet environments', 'Control & Alan Wake 2 rain passes'],
      promptTip:
        'Drive wetness from a heightfield: puddle = smoothstep(0, ε, waterLevel − height). In puddles set normal=up and roughness≈0.04; in the damp band darken albedo by porosity and lower roughness toward 0.5. Use SSR, planar reflections or probes for the mirror itself.',
    },
  },
  {
    id: 'contact-shadows',
    shortName: 'Contact Shadows',
    category: 'shadows',
    color: '#8B5CF6',
    stage: '3d-diorama',
    params: [
      { id: 'strength', label: 'Contact Shadow Strength', min: 0, max: 1.5, step: 0.05, defaultValue: 1.0, unit: '', format: (v) => v.toFixed(2) },
      { id: 'rayLength', label: 'Ray Length', min: 0.02, max: 0.25, step: 0.01, defaultValue: 0.1, unit: ' m', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, coins, bolts and tripod pins look like they hover a hair above the table — their shadows start a few pixels away from their feet. ON, every foot and coin edge is pinned solidly to the surface by a razor-sharp seam of darkness.',
      whyItWorks:
        'Shadow maps have limited resolution and need a depth bias to avoid acne, which detaches shadows from tiny contact points (peter-panning). A contact-shadow pass fixes this in screen space: for each pixel it marches 12 short steps from its view-space position toward the light, comparing each step against the depth buffer; if the buffer is in front, something blocks the light millimetres away.',
      tryThis:
        'Orbit close to the coins and tripod feet and toggle OFF/ON. Increase Ray Length to see longer soft contact shadows, push Strength up for a deeper seam, and switch X-Ray on to see the isolated contact-shadow mask.',
      examples: ['Unreal Engine Contact Shadows', 'Gears of War 4', 'Horizon Forbidden West', 'Unity HDRP Contact Shadows'],
      promptTip:
        'Render scene + depth to a render target, then in a post pass reconstruct view position, step 8–16 times along the light direction in view space (jittered with interleaved gradient noise), compare against the depth buffer with a small thickness test, and multiply the lit colour by (1 − occlusion·strength). Keep the ray short (2–25 cm) — it complements, not replaces, the shadow map.',
    },
  },
  {
    id: 'bevelled-edges-edge-wear',
    shortName: 'Bevels & Wear',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'wear', label: 'Edge Wear', min: 0, max: 100, step: 5, defaultValue: 75, unit: '%' },
      { id: 'rim', label: 'Specular Rim Boost', min: 0.5, max: 2.0, step: 0.1, defaultValue: 1.2, unit: '×', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, razor-sharp 90° boxes with flat paint — no edge ever catches a highlight and the props look unmistakably CG. ON, every edge is chamfered and worn through to gleaming bare metal that flashes under the orbiting rim lights, while the flat faces stay matte armour paint.',
      whyItWorks:
        'Nothing in the real world has a perfect 90° edge — a tiny bevel catches light and reads as “made of something”. A bevel also stores a curvature signal: a per-vertex edge mask that is high along convex bevels and zero on flat faces. Paint chips and wears first on those convex edges, so the shader thresholds the mask (plus noise) to expose bare metal (metalness 0.95, roughness 0.2) exactly where real objects wear.',
      tryThis:
        'Toggle OFF/ON and watch the container’s silhouette glint come alive. Drag Edge Wear from 0 to 100% to chip the paint further onto the faces, raise Specular Rim Boost to make the exposed metal flash, and use X-Ray to see the raw convex edge-wear mask.',
      examples: ['Gears of War armour & crates', 'Halo prop edge-wear masks', 'Substance Painter “edge wear” generators', 'Hard-surface kitbashing for Destiny 2'],
      promptTip:
        'Model a small chamfer (or normal-bevel) on every hard edge, bake or store a curvature/edge-mask in a vertex attribute or texture, then in the material mix paint → bare metal with mask + noise (metalness 0.9+, roughness 0.2–0.3 for the exposed metal) so edges catch specular highlights.',
    },
  },
  {
    id: 'mip-mapping',
    shortName: 'Mipmapping',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      { id: 'bias', label: 'Mip Bias', min: -1.0, max: 2.0, step: 0.1, defaultValue: 0.0, unit: '', format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}` },
      { id: 'freq', label: 'Pattern Frequency', min: 4, max: 24, step: 1, defaultValue: 14, unit: '×' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the far end of the runway and brick corridor boils with violent moiré rings and sparkling shimmer as the camera drifts — every texel crawls. ON, the same distance melts into a calm, even grey with no flicker at all.',
      whyItWorks:
        'A distant pixel covers many texels, but a texture sample only reads one (or four, bilinear), so the pattern is undersampled and aliases. Mipmaps pre-filter the texture into half-size copies; the GPU picks level λ = log₂(texel footprint per pixel) + bias and blends the two nearest levels (trilinear). Each pixel then reads an already-averaged value, trading a little sharpness for stability. Negative bias sharpens but re-introduces aliasing; positive bias blurs.',
      tryThis:
        'Watch the horizon while toggling OFF/ON. Raise Pattern Frequency to make the shimmer worse, push Mip Bias to −1 to see aliasing creep back in, and switch X-Ray on to see each mip level false-coloured red → orange → yellow → green → cyan → blue.',
      examples: ['Every GPU texture sampler', 'Racing-game road surfaces', 'Minecraft mipmap-levels setting', 'Unreal / Unity texture streaming'],
      promptTip:
        'Always generate mipmaps for minified textures (generateMipmaps = true, minFilter = LinearMipmapLinearFilter). Use a small negative LOD bias (≈ −0.5) only when upscaling with TAA, and generate mips in linear space for albedo.',
    },
  },
  {
    id: 'anisotropic-filtering',
    shortName: 'Aniso Filtering',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      { id: 'samples', label: 'Anisotropy Samples', min: 1, max: 16, step: 1, defaultValue: 16, unit: '×', detents: [1, 2, 4, 8, 16], format: (v) => `${Math.pow(2, Math.floor(Math.log2(Math.max(1, v)) + 1e-6))}×` },
      { id: 'height', label: 'Camera Grazing Height', min: 0.4, max: 2.5, step: 0.1, defaultValue: 0.8, unit: ' m', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the road is crisp for a couple of metres, then the AHEAD lettering, stripes and tile seams smear into muddy soup just a few steps away. ON, tiles and markings stay tack-sharp nearly to the horizon.',
      whyItWorks:
        'At a grazing angle a screen pixel covers a long thin sliver of floor — stretched by 1/sin θ along the view direction. Isotropic trilinear must choose one square mip big enough for the long axis, so the short axis is over-blurred. Anisotropic filtering instead picks the mip from the short axis and takes up to N samples along the long axis, so the footprint stays elongated and detail survives.',
      tryThis:
        'Toggle OFF/ON and read the lettering 5–15 m ahead. Lower the Camera Grazing Height to make the angle more extreme, step Anisotropy Samples from 1× to 16×, and enable X-Ray to see the square (red) vs elongated (green) footprint ellipses.',
      examples: ['Forza & Gran Turismo road surfaces', 'Every PC game’s "Anisotropic Filtering 16×" option', 'Open-world terrain textures', 'Floor tiles in Counter-Strike'],
      promptTip:
        'Set texture.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy()) on every ground, road and wall texture viewed at oblique angles. It costs bandwidth, not shader time, so enable it by default.',
    },
  },
  {
    id: 'aerial-perspective',
    shortName: 'Aerial Perspect',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      { id: 'density', label: 'Atmospheric Density', min: 0.2, max: 2.5, step: 0.05, defaultValue: 1.1, unit: '', format: (v) => v.toFixed(2) },
      { id: 'warmth', label: 'Horizon Tint Warmth', min: 0, max: 1.0, step: 0.05, defaultValue: 0.35, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, six ridges stand as identical black, hard-edged cardboard cut-outs and the vista collapses into flat layers. ON, each farther ridge fades into luminous blue haze and the valley suddenly has miles of depth.',
      whyItWorks:
        'Air scatters light. Light from a distant surface is attenuated by transmittance T = exp(−σ·d) and light scattered from the sun and sky into the view ray is added: colour = surface·T + haze·(1 − T). Distant objects therefore lose contrast, desaturate and drift toward the horizon sky colour — the cue painters call aerial (atmospheric) perspective.',
      tryThis:
        'Toggle OFF/ON to feel the depth appear. Raise Atmospheric Density to push the far ridge into the sky, move Horizon Tint Warmth to golden the haze toward the sun, and switch X-Ray on to see the transmittance buffer and ridge distance markers.',
      examples: ['Breath of the Wild vistas', 'Red Dead Redemption 2 landscapes', 'Ghost of Tsushima', 'Skyrim distant mountains'],
      promptTip:
        'Blend every opaque pixel with the horizon sky colour using exp(−density·distance) (exponential fog tinted blue, warmer toward the sun) and compress contrast with distance. Match the fog colour to the sky at the horizon so far geometry dissolves into it.',
    },
  },
  {
    id: 'volumetric-clouds',
    shortName: 'Volumetric Clouds',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      { id: 'coverage', label: 'Cloud Coverage', min: 20, max: 90, step: 1, defaultValue: 58, unit: '%' },
      { id: 'steps', label: 'Raymarch Steps', min: 12, max: 48, step: 1, defaultValue: 28, unit: '' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, a few flat grey discs sit pasted on the sky — no depth, no light, no movement. ON, billowy 3D clouds roll overhead with sunlit golden silver linings and soft dark bellies, parting and reforming as the wind drifts them.',
      whyItWorks:
        'The sky shader raymarches a slab of 3D noise density (FBM billows eroded by Worley). At each step it accumulates in-scattered light weighted by Beer–Lambert transmittance T = exp(−σ·∫ρ), samples density again toward the sun to find how much cloud shadows that point, and applies a Henyey–Greenstein phase function — strongly forward-scattering — which creates the glowing silver lining at thin cloud edges facing the sun.',
      tryThis:
        'Drag to look up toward the sun and toggle OFF/ON. Raise Cloud Coverage until the deck closes, lower Raymarch Steps to 12 to see banding appear, and switch X-Ray on for the optical-depth and step-cost heatmap.',
      examples: ['Horizon Zero Dawn (Guerrilla clouds)', 'Red Dead Redemption 2', 'Microsoft Flight Simulator', 'Unreal Engine Volumetric Clouds'],
      promptTip:
        'Raymarch a density slab between cloud-base and cloud-top heights with 3D FBM + Worley noise, jitter the ray start to hide banding, integrate Beer–Lambert transmittance, add a 4-tap light march toward the sun, and use a dual-lobe Henyey–Greenstein phase. Render at half resolution and reproject over time for production.',
    },
  },
  {
    id: 'snow-dust-accumulation',
    shortName: 'Snow & Dust',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'amount', label: 'Accumulation Amount', min: 0, max: 100, step: 1, defaultValue: 72, unit: '%' },
      { id: 'sharp', label: 'Up-Vector Sharpness', min: 1, max: 12, step: 0.5, defaultValue: 5, unit: '', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the ruins are bare dark stone that feels dead and timeless. ON, thick sparkling snow settles on every ledge, boulder crown and statue shoulder, while undersides and overhangs stay dark and sheltered — the scene instantly feels weathered by real winter.',
      whyItWorks:
        'Snow and dust fall from above, so they collect where the surface normal points up. The shader takes the world-space normal, computes dot(N, Up), raises it to a sharpness power, adds noise and smoothsteps against a threshold set by the amount slider. The mask is height-blended with noise for ragged edges, then mixes in a bright, rougher, glinting snow material.',
      tryThis:
        'Toggle OFF/ON and look under the arch. Drag Accumulation Amount from 0 to 100%, raise Up-Vector Sharpness to restrict snow to near-flat surfaces only, and enable X-Ray to see the raw dot(N, Up) mask in cyan/white versus dark purple.',
      examples: ['Assassin’s Creed Valhalla winter', 'The Last of Us Part II', 'Horizon Forbidden West', 'Substance Painter snow/dust generators'],
      promptTip:
        'In the material shader compute mask = smoothstep(threshold, 1.0, pow(max(dot(worldNormal, vec3(0,1,0)), 0.0), sharpness) + noise), blend albedo/roughness toward snow by that mask, and add sparse hash-based glints. Use the world normal (not the tangent-space one) so rotated props accumulate correctly.',
    },
  },
  {
    id: 'blue-noise-dithering',
    shortName: 'Blue Noise',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      { id: 'bits', label: 'Bit Depth', min: 3, max: 6, step: 1, defaultValue: 4, unit: ' bits', format: (v) => `${Math.round(v)}` },
      { id: 'strength', label: 'Dither Strength', min: 0, max: 1.5, step: 0.05, defaultValue: 1.0, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the spotlight gradient on the studio backdrop collapses into hard concentric contour bands — a visible staircase of flat colour. ON, the very same 4-bit palette melts into a silky smooth gradient with only a fine, even stipple you can barely see.',
      whyItWorks:
        'Quantising to few bits rounds every pixel to the nearest level, so the error is correlated across neighbours and forms low-frequency bands. Adding a threshold offset before rounding decorrelates it. White noise does this randomly but leaves clumps and voids (low-frequency blobs the eye notices). Blue noise — generated here at runtime by void-and-cluster — has almost no low-frequency energy, so the error is pushed into high spatial frequencies that the eye’s contrast sensitivity ignores and spatially averages away.',
      tryThis:
        'Toggle OFF/ON on the backdrop gradient. Drop Bit Depth to 3 bits to exaggerate the effect, push Dither Strength past 1.0 to see grain creep in, and enable X-Ray to compare the white-noise pattern (clumpy) with the blue-noise pattern (uniform stipple) side by side.',
      examples: ['Playdead’s LIMBO / INSIDE gradient dithering', 'Return of the Obra Dinn 1-bit rendering', 'Unreal & Unity tonemapper output dithering', 'Stochastic transparency & TAA noise masks'],
      promptTip:
        'Before the final 8-bit (or lower) write, add a tiled 64×64 blue-noise texture lookup (frag coord / 64, optionally offset per frame by the golden ratio) scaled to ±0.5 LSB and then round: out = floor(v · levels + noise) / levels. Never dither in linear space — do it after tonemapping and sRGB encode.',
    },
  },
  {
    id: 'msaa-fxaa-smaa',
    shortName: 'Anti-Aliasing',
    category: 'camera',
    color: '#6366F1',
    stage: '3d-diorama',
    params: [
      { id: 'threshold', label: 'Edge Threshold', min: 0.03, max: 0.25, step: 0.01, defaultValue: 0.08, unit: '', format: (v) => v.toFixed(2) },
      { id: 'subpixel', label: 'Subpixel Blend', min: 0, max: 1.0, step: 0.05, defaultValue: 0.85, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every diagonal cable and blind slat is a crawling staircase — jagged steps that shimmer as the camera sways. ON, the same edges become clean, smooth lines with no visible stair-stepping, yet the picture stays sharp.',
      whyItWorks:
        'A pixel is a single point sample, so a thin or diagonal edge is either "in" or "out" of each pixel and produces stair-steps. FXAA is a post-process: it measures local luma contrast around each pixel, detects edge pixels, determines whether the edge is horizontal or vertical, walks along the edge to find its ends, and then blends the pixel toward the neighbour across the edge by the sub-pixel coverage it implies — recovering the missing partial coverage without extra geometry samples.',
      tryThis:
        'Toggle OFF/ON and watch the loupe inset (8× magnification of one cable crossing). Raise Edge Threshold to skip faint edges, set Subpixel Blend to 0 for edges only, and enable X-Ray to see the cyan edge mask that FXAA actually blends along.',
      examples: ['Console and mobile games where MSAA is too costly', 'Deferred renderers (Unreal, Unity) which cannot use hardware MSAA', 'SMAA / TAA in modern AAA titles', 'Browser WebGL post-processing stacks'],
      promptTip:
        'Render the scene to an offscreen target, convert to display-referred (tonemapped, sRGB) colour, then run a full-screen FXAA pass: compute luma of N/S/E/W, skip pixels with range < max(0.0312, rangeMax·threshold), find the edge orientation, march along it up to ~12 steps, and offset the final bilinear fetch by the sub-pixel amount.',
    },
  },
  {
    id: 'displacement-tessellation',
    shortName: 'Displacement',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'height', label: 'Displacement Height', min: 0, max: 0.45, step: 0.01, defaultValue: 0.25, unit: ' m', format: (v) => v.toFixed(2) },
      { id: 'subdiv', label: 'Mesh Subdivision', min: 0, max: 2, step: 1, defaultValue: 2, unit: '', detents: [0, 1, 2], format: (v) => (['Low', 'Med', 'High'][Math.round(v)] ?? 'High') },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the rock sphere and carved slab look bumpy under the light yet their silhouettes stay perfectly smooth — the illusion breaks at every edge. ON, jagged ridges physically erupt from the outline and cast real shadows across their own valleys.',
      whyItWorks:
        'Normal and bump maps only change the shading normal, so geometry and silhouette are untouched. Displacement mapping moves each vertex along its normal by height(uv) × scale, so the surface genuinely changes shape: the outline, occlusion and self-shadowing are all correct. The catch is that you can only displace vertices you have — a coarse mesh can’t represent fine detail, which is why hardware tessellation subdivides patches first.',
      tryThis:
        'Orbit until the grazing light rakes across the slab edge and toggle OFF/ON. Drop Mesh Subdivision to Low to see the heightfield alias into chunky facets, raise Displacement Height to 0.45 for deep crags, then enable X-Ray to see the displaced wireframe.',
      examples: ['Unreal Engine 5 Nanite displacement', 'DirectX 11 hardware tessellation (Crysis 2)', 'Offline film terrain & rock sculpts', 'Landscape / heightfield terrain meshes'],
      promptTip:
        'Subdivide the mesh enough to resolve the heightmap (≈ one vertex per 1–2 texels on screen), set material.displacementMap, displacementScale and a displacementBias of −scale/2 to keep volume centred, and keep a matching normal map so lighting stays consistent. Fade subdivision with distance.',
    },
  },
  {
    id: 'decals',
    shortName: 'Projected Decals',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'opacity', label: 'Decal Opacity', min: 0, max: 100, step: 1, defaultValue: 100, unit: '%' },
      { id: 'scale', label: 'Decal Scale', min: 0.5, max: 1.8, step: 0.05, defaultValue: 1.0, unit: '×', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the stone pillars, stairs and slabs are clean and sterile — a set with no history. ON, a scorched blast crater, a painted stencil and a cracked impact wrap tightly over curved pillar surfaces, step edges and a wall corner, instantly telling a story.',
      whyItWorks:
        'A decal is a texture projected through a box volume onto whatever geometry intersects that box. Each triangle is clipped against the box’s six planes and its vertices are given UVs by projecting onto the box’s local XY plane, so the stamp conforms to curves, stairs and corners without touching the base material or UV layout. A small polygon offset stops z-fighting with the surface underneath.',
      tryThis:
        'Toggle OFF/ON, then slide Decal Scale from 0.5× to 1.8× and watch the stamps re-wrap across the pillar curve and step edge. Fade Decal Opacity to blend them in, and enable X-Ray to draw each decal’s projection box volume.',
      examples: ['Battlefield / Call of Duty bullet holes and scorch marks', 'DOOM Eternal gore & blast decals', 'Deferred decals in Unreal & Unity HDRP', 'Racing-game tyre skid marks'],
      promptTip:
        'Use DecalGeometry (or deferred box decals): pick a hit point and normal, orient a projector box with lookAt(point + normal), size it to the stamp, clip the target mesh against it, and render with transparent, depthWrite false and polygonOffset so it floats just above the surface.',
    },
  },
  {
    id: 'foliage-translucency',
    shortName: 'Foliage Glow',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      { id: 'translucency', label: 'Translucency', min: 0, max: 2.0, step: 0.05, defaultValue: 1.3, unit: '', format: (v) => v.toFixed(2) },
      { id: 'angle', label: 'Sun Backlight Angle', min: 0, max: 180, step: 1, defaultValue: 145, unit: '°' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, backlit leaves are dead, muddy olive cards silhouetted against the sun. ON, sunlight pours through the thin blades and the whole canopy glows luminous chartreuse-emerald, with darker veins and thick midribs visibly blocking the light.',
      whyItWorks:
        'A leaf is a thin slab, so light hitting its back face scatters through and exits the front. Real-time foliage approximates this with a back-translucency term: pow(saturate(dot(V, −L)), p) × thickness mask × warm yellow-green tint — brightest when you look straight into the sun through the leaf. Veins and midribs are thicker, so the mask darkens them, making the leaf structure appear as if lit from behind.',
      tryThis:
        'Look toward the sun and toggle OFF/ON. Sweep Sun Backlight Angle from 0° (front-lit, no glow) to 180° (directly behind the canopy), push Translucency to 2.0 for stained-glass glow, and enable X-Ray to see the thickness mask and back-scatter transmittance.',
      examples: ['Uncharted & The Last of Us foliage', 'Horizon Zero Dawn jungle', 'Unreal Engine two-sided foliage shading model', 'Ghost of Tsushima bamboo and maple'],
      promptTip:
        'In the foliage fragment shader, render both faces, flip the normal for back faces, add front diffuse, then add trans = pow(saturate(dot(V, −L)), 3.0) × thicknessMask × vec3(0.6, 1.0, 0.2) × sunColour × translucency. Author a thickness map where veins and stems are dark.',
    },
  },
  {
    id: 'emissive-surfaces',
    shortName: 'Emissive Light',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      { id: 'power', label: 'Emissive Power', min: 0.5, max: 6.0, step: 0.1, defaultValue: 3.2, unit: '×', format: (v) => v.toFixed(1) },
      { id: 'radius', label: 'Bounce Radius', min: 1.0, max: 8.0, step: 0.5, defaultValue: 4.5, unit: ' m', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the neon strips and energy core are glowing stickers pasted into a pitch-black room — bright pixels, but the walls and glossy floor right next to them stay dead dark. ON, every strip bathes its neighbours in warm amber and cool cyan light and the polished floor pools with coloured reflections.',
      whyItWorks:
        'An emissive material only adds its own radiance to the pixels it covers — it is not a light source, so nothing else in a rasterised scene is lit by it. To make a surface genuinely illuminate its surroundings you pair it with a real light (area / point light, baked GI, or probe) of matching colour and intensity, and push the emissive value into HDR so bloom and tone-mapping can carry the glow.',
      tryThis:
        'Toggle OFF/ON and watch the wall beside the strips. Raise Emissive Power to 6× for blown-out HDR neon, stretch Bounce Radius to 8 m to flood the whole alcove, and enable X-Ray to see the isolated emissive mask and each bounce light’s influence sphere.',
      examples: ['Cyberpunk 2077 neon signage', 'Control & Alan Wake 2 light panels', 'Unreal Lumen emissive GI', 'Tron-style racing games'],
      promptTip:
        'Use emissive materials with emissiveIntensity > 1 (HDR) plus tone-mapped bloom, and place a matching PointLight/RectAreaLight (or baked light probe) at each glowing surface with range = bounce radius so neon actually lights nearby geometry.',
    },
  },
  {
    id: 'caustics',
    shortName: 'Water Caustics',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      { id: 'intensity', label: 'Caustic Intensity', min: 0, max: 2.5, step: 0.05, defaultValue: 1.4, unit: '', format: (v) => v.toFixed(2) },
      { id: 'speed', label: 'Wave Speed', min: 0.2, max: 2.5, step: 0.1, defaultValue: 1.0, unit: '×', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the submerged ruins sit under flat, even blue light — a dull, dry-looking pool. ON, a shimmering web of bright cyan-gold lines dances across the tiles and columns, instantly selling the water above.',
      whyItWorks:
        'A rippled water surface acts like thousands of tiny lenses. Sunlight refracts at each wavelet and the rays converge into thin bright filaments (and diverge into dark patches) on the floor below. Real-time games fake this by projecting an animated focus pattern — here two Voronoi layers warped by a wave gradient — along the sun direction, with a slightly different scale per colour channel to mimic dispersion.',
      tryThis:
        'Toggle OFF/ON, then slide Caustic Intensity from 0 to 2.5 and Wave Speed from calm to choppy. Enable X-Ray to see the raw focus field with its red/green/blue dispersion split.',
      examples: ['Uncharted 4 underwater ruins', 'Sea of Thieves shallows', 'Subnautica reef sunlight', 'Zelda: Wind Waker / BotW pools'],
      promptTip:
        'In the surface-lit material, project world position along the sun direction onto the water plane, evaluate a tiling animated Voronoi / wave-gradient caustic at that UV (sample R, G, B at slightly different scales for dispersion), and multiply the sun term by it, fading with depth.',
    },
  },
  {
    id: 'refraction',
    shortName: 'Refraction',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      { id: 'ior', label: 'Water IOR', min: 1.0, max: 1.8, step: 0.01, defaultValue: 1.33, unit: '', format: (v) => v.toFixed(2) },
      { id: 'ripple', label: 'Ripple Distortion', min: 0, max: 2.0, step: 0.05, defaultValue: 1.0, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF (IOR 1.0), the striped pole passes straight through the water as if it weren’t there. ON, the pole visibly snaps sideways at the waterline, the checkered floor swims and wobbles with the ripples, and the surface mirrors the sky at grazing angles.',
      whyItWorks:
        'Light slows in water, so a ray crossing the surface bends according to Snell’s law, n₁·sin θ₁ = n₂·sin θ₂. A ray from your eye refracts toward the normal on entering, so everything below appears displaced and shallower than it is. Games render the underwater scene to a texture first, then have the water surface sample it with a per-pixel UV offset from refract(V, N, 1/IOR), scaled by the depth behind the surface, plus a Schlick Fresnel sky reflection.',
      tryThis:
        'Toggle OFF/ON and watch the pole at the waterline. Sweep Water IOR from 1.0 to 1.8 (diamond-like bending), push Ripple Distortion to 2.0 for a rough surface, and enable X-Ray for the Snell diagram and the refraction UV-offset field.',
      examples: ['Uncharted 4 & Sea of Thieves water', 'Half-Life 2 water surface', 'Subnautica shallows', 'Glass and lens materials in any PBR engine'],
      promptTip:
        'Render everything below the water plane into a colour+depth render target, then in the water shader compute R = refract(V, N, 1.0 / ior), offset the screen UV by the projected difference between R and V scaled by the water depth behind the surface, and add Schlick-Fresnel sky reflection.',
    },
  },
  {
    id: 'foam-whitecaps',
    shortName: 'Foam & Whitecaps',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      { id: 'threshold', label: 'Foam Threshold', min: 0, max: 100, step: 1, defaultValue: 65, unit: '%' },
      { id: 'chop', label: 'Sea Chop', min: 0.3, max: 2.0, step: 0.05, defaultValue: 1.2, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, smooth blue water slices cleanly through the rock and pier pilings — a glossy sheet with no sense of surf. ON, bubbling lace foam hugs every shoreline contact and bright whitecaps burst along the steepest wave crests, so the sea reads as alive and energetic.',
      whyItWorks:
        'Foam appears where water is churned. At shorelines that is wherever the water surface intersects geometry — found by comparing the water fragment’s depth to the scene depth beneath it. On open water it appears where waves pinch together: the Jacobian determinant of the Gerstner horizontal displacement drops below 1 (and toward 0 at breaking) on steep crests. Thresholding both fields and breaking them up with animated noise gives the lacy foam texture.',
      tryThis:
        'Toggle OFF/ON, raise Sea Chop to 2.0 for stormy whitecaps, and slide Foam Threshold to widen or shrink both foam types. Enable X-Ray to see the dual mask — cyan for shoreline contact, white for Jacobian crests.',
      examples: ['Sea of Thieves', 'Assassin’s Creed Black Flag / Odyssey', 'Uncharted 4 coastlines', 'Unreal Water plugin shoreline foam'],
      promptTip:
        'Render opaque geometry to a depth texture, compare linear scene depth to the water fragment depth for an intersection foam band, compute the Jacobian of the Gerstner displacement for crest foam, and break both up with scrolling noise before mixing white over the water colour.',
    },
  },
  {
    id: 'underwater-scattering-absorption',
    shortName: 'Underwater Light',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      { id: 'turbidity', label: 'Water Turbidity', min: 0.2, max: 2.5, step: 0.05, defaultValue: 1.1, unit: '×', format: (v) => v.toFixed(2) },
      { id: 'scatter', label: 'Scatter Glow', min: 0, max: 1.5, step: 0.05, defaultValue: 0.8, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the red depth-marker pillar 25 m away is still bright crimson — as if you were standing in air. ON, red drains to brown within a few metres, yellow and green follow, and distant arches dissolve into a luminous emerald-blue haze.',
      whyItWorks:
        'Water absorbs wavelengths unequally: red is extinguished fastest, green slower, blue penetrates deepest. Each channel follows Beer–Lambert, T = exp(−σ·d), with σ ≈ (0.45, 0.14, 0.06) per metre. Suspended particles also scatter ambient light into the line of sight, adding a blue-green veil that grows with distance.',
      tryThis:
        'Toggle OFF/ON and compare the nearest and farthest red bands. Raise Water Turbidity to 2.5 for murky coastal water, add Scatter Glow for a hazy veil, and enable X-Ray to see the R/G/B transmittance curves and the depth-fog gradient.',
      examples: ['Subnautica', 'Abzû', 'Finding Nemo-style reef rendering', 'Unreal / Unity underwater volume post-process'],
      promptTip:
        'For each fragment compute path length d to the camera, multiply albedo by exp(−d · vec3(0.45, 0.14, 0.06) · turbidity), and add a veiling colour (deep cyan × scatterGlow) weighted by 1 − average transmittance.',
    },
  },
  {
    id: 'shoreline-wetness',
    shortName: 'Shore Wetness',
    category: 'sky-water',
    color: '#0EA5E9',
    stage: '3d-diorama',
    params: [
      { id: 'swash', label: 'Swash Band Height', min: 0.1, max: 1.2, step: 0.05, defaultValue: 0.55, unit: ' m', format: (v) => v.toFixed(2) },
      { id: 'gloss', label: 'Wetness Gloss', min: 0, max: 100, step: 1, defaultValue: 90, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'OFF, bone-dry sand runs right up to the water’s edge — it looks pasted on. ON, a dark, glistening swash band follows the lapping waves, mirroring the low sun where each wave recedes and drying gradually back to matte sand up the slope.',
      whyItWorks:
        'Wet sand is darker (water fills pores, cutting diffuse albedo by roughly half) and far smoother (a thin water film drops roughness from ≈0.90 toward ≈0.08), so it picks up sharp Fresnel and sun reflections. The wet region is set by the recent high-water mark, not the instantaneous waterline, and fades with height above it.',
      tryThis:
        'Toggle OFF/ON and watch the shoreline as waves lap in and out. Raise Swash Band Height for a broader damp zone, drag Wetness Gloss to 0% for darkening only, and enable X-Ray for the DRY → DAMP → MIRROR WET → SUBMERGED gradient.',
      examples: ['Sea of Thieves beaches', 'Uncharted 4 Madagascar coast', 'Red Dead Redemption 2 riverbanks', 'Ghost of Tsushima shorelines'],
      promptTip:
        'Compute heightAboveWaterline = worldY − recentHighWater, wetness = 1 − smoothstep(0, swashHeight, heightAboveWaterline), then albedo *= mix(1, 0.5, wetness) and roughness = mix(0.9, 0.08, wetness · gloss).',
    },
  },
  ...WAVE16_LIGHT_CONCEPTS,
  ...WAVE16_SHADOWS_CONCEPTS,
  ...WAVE16_MATERIALS_CONCEPTS,
  ...WAVE16_CAMERA_CONCEPTS,
  ...WAVE17_LIGHT_A_CONCEPTS,
  ...WAVE17_REFL_SKY_CONCEPTS,
  ...WAVE17_CAMERA_CONCEPTS,
  ...WAVE17_MAT_GEO_CONCEPTS,
  ...WAVE18_LIGHT_B_CONCEPTS,
  ...WAVE18_LIGHT_C_CONCEPTS,
  ...WAVE18_GEOMETRY_CONCEPTS,
  ...WAVE18_NATURE_CONCEPTS,
];

export const BUILT_3D_MAP = new Map<string, Diorama3DConceptModule>(
  BUILT_3D_CONCEPTS.map((c) => [c.id, c])
);
