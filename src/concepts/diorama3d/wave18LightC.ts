import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

/**
 * Wave 18 · World 03 — Light (batch C, completes the Light category):
 *   light-probes-reflection-probes · photometric-lights-ies-profiles ·
 *   light-clustering-tiled-lighting · physically-based-sun-and-sky-intensity
 */
const IES_NAMES = ['SCONCE', 'TWIN-LOBE', 'LOUVER', 'STAR-BEAM'];

export const WAVE18_LIGHT_C_CONCEPTS: Diorama3DConceptModule[] = [
  {
    id: 'light-probes-reflection-probes',
    shortName: 'Light & Reflection Probes',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'parallax',
        label: 'Box Parallax Blend',
        min: 0,
        max: 1,
        step: 0.05,
        defaultValue: 1,
        unit: '',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'speed',
        label: 'Rover Travel Speed',
        min: 0,
        max: 2,
        step: 0.05,
        defaultValue: 0.8,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the chrome-and-ceramic rover looks pasted onto the gallery: one global fallback environment paints it the same cold grey-blue in the amber studio, in the cyan lab and in the doorway between them. ON, the rover wears each room — warm amber reflections and bounce light in the studio, cool cyan in the lab — and the colour melts smoothly from one to the other as it rolls through the door.',
      whyItWorks:
        'A dynamic object has no baked lighting of its own, so the engine samples pre-captured probes. Reflection probes store a cubemap of the room from one point; box projection (parallax correction) intersects the reflection ray with the probe’s box volume so reflections stay glued to the real walls instead of sliding like an infinitely distant sky. Light probes store low-order spherical harmonics (L0 + L1) of irradiance at sparse nodes and the engine interpolates between the nearest ones, so diffuse bounce changes continuously with position.',
      tryThis:
        'Toggle OFF/ON and watch the ceramic body change colour. Drop Box Parallax Blend to 0 and the chrome sphere’s reflections slide and swim as it travels (a plain cubemap treats the walls as infinitely far); at 1.0 they lock to the walls. Switch X-Ray on to see the two probe volumes, the mirror-ball reflection probes and the SH irradiance nodes that light up as the rover passes them.',
      examples: ['Unity Reflection Probes + Light Probe Groups', 'Unreal Engine Sphere / Box Reflection Captures', 'Source Engine env_cubemap + ambient cubes', 'Frostbite / Destiny local IBL probes'],
      promptTip:
        'Capture one cubemap per room at its centre and store each room’s AABB. At shading time, intersect the reflection ray with the probe box, use (hitPoint − probeCenter) as the cubemap lookup direction, blend the two nearest probes by distance, and add an L1 spherical-harmonics diffuse term interpolated between the closest light-probe nodes.',
    },
  },
  {
    id: 'photometric-lights-ies-profiles',
    shortName: 'IES Photometric Lights',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'profile',
        label: 'IES Fixture Profile',
        min: 0,
        max: 3,
        step: 1,
        defaultValue: 1,
        unit: '',
        detents: [0, 1, 2, 3],
        format: (v) => IES_NAMES[Math.max(0, Math.min(3, Math.round(v)))],
      },
      {
        id: 'intensity',
        label: 'Candela Scale',
        min: 0.4,
        max: 2.5,
        step: 0.05,
        defaultValue: 1.3,
        unit: '×',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the four ceiling fixtures throw plain, identical soft circles on the ribbed plaster wall — a generic spot cone with no optics at all. ON, each fixture carries the personality of a real luminaire: crisp architectural scallops, twin wings of light stretching along the wall, louvered fans or a sharp star that slowly turns.',
      whyItWorks:
        'Real fixtures are described by photometric data (IES / LM-63 files): a table of luminous intensity in candela for every polar angle θ from the aim axis and every azimuth φ around it. The shader computes the vector from the fixture to each surface point, converts it to (θ, φ), looks up I(θ, φ) in that table (bilinearly filtered) and shades with I · cosθᵢ / d². The shape of the glow on the wall is the fixture’s own optics intersected with the wall geometry.',
      tryThis:
        'Step the IES Fixture Profile through Sconce, Twin-Lobe, Louver and Star-Beam and compare with OFF. Raise Candela Scale to push the peak intensity. Turn on X-Ray to see each fixture’s 3D polar candela solid — the exact emission lobes the table encodes — and notice how the scallop on the wall is just that solid cut by the wall plane.',
      examples: ['IES LM-63 photometric web profiles', 'Unreal Engine IES Light Profiles', 'Unity HDRP photometric units + IES cookies', 'DIALux / Relux architectural lighting design'],
      promptTip:
        'Bake the candela table into a 2D texture indexed by (θ/π, φ/2π), pass each fixture’s position and aim basis, compute θ = acos(dot(dir, aim)) and φ = atan(dot(dir, right), dot(dir, up)) in the fragment shader, sample the table with wrap-around in φ, and multiply by cosθᵢ / d² for the irradiance.',
    },
  },
  {
    id: 'light-clustering-tiled-lighting',
    shortName: 'Clustered / Tiled Lighting',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'lightCount',
        label: 'Active Point Lights',
        min: 8,
        max: 64,
        step: 4,
        defaultValue: 48,
        unit: '',
        format: (v) => String(Math.round(v)),
      },
      {
        id: 'radius',
        label: 'Light Falloff Radius',
        min: 1.2,
        max: 4.5,
        step: 0.1,
        defaultValue: 2.4,
        unit: 'm',
        format: (v) => v.toFixed(1),
      },
    ],
    explainer: {
      whatYouFeel:
        'Both modes paint exactly the same neon-soaked wet plaza — you cannot tell them apart by eye. The difference is invisible cost: OFF evaluates every one of the dozens of orbiting lights for every pixel, ON only evaluates the handful that can actually reach that pixel. Switch on X-Ray and the cost becomes a heatmap: a sea of red-white OFF, a calm blue-green-yellow ON.',
      whyItWorks:
        'Naive forward shading costs O(pixels × lights). Tiled / clustered shading divides the view frustum into a grid (here 16×9 screen tiles × 8 exponential depth slices), tests each light’s bounding volume against the cells once per frame on the CPU or in a compute pass, and stores a compact light list per cell. A pixel finds its cell from gl_FragCoord and view depth and loops over only that short list, so the lighting result is identical while the work collapses.',
      tryThis:
        'Toggle OFF/ON with X-Ray enabled and compare the heatmap (deep blue = 0 lights, green = 2–4, yellow = 6–10, red/white = 12+). Raise Active Point Lights to 64 and widen the Light Falloff Radius: naive cost explodes while clustered cost grows far slower. Shrink the radius and the clustered tiles become almost empty.',
      examples: ['Forward+ (AMD Leo demo, Harada 2012)', 'Clustered Shading (Olsson et al. 2012)', 'Unity HDRP / URP Forward+ tile & cluster lists', 'DOOM (2016) clustered forward renderer'],
      promptTip:
        'Each frame, transform every light to view space, compute a conservative screen AABB plus a depth-slice range, append the light index to every overlapped cell in a flat buffer (count + indices per cluster, uploaded as a texture), and in the fragment shader derive the cluster from gl_FragCoord.xy and log-depth, then loop only over that cluster’s indices.',
    },
  },
  {
    id: 'physically-based-sun-and-sky-intensity',
    shortName: 'Physical Sun & Sky (Lux)',
    category: 'light',
    color: '#FACC15',
    stage: '3d-diorama',
    params: [
      {
        id: 'ev100',
        label: 'Camera Exposure EV100',
        min: 4,
        max: 15,
        step: 0.1,
        defaultValue: 12.5,
        unit: 'EV',
        format: (v) => v.toFixed(1),
      },
      {
        id: 'sunElev',
        label: 'Sun Elevation',
        min: 5,
        max: 75,
        step: 1,
        defaultValue: 38,
        unit: '°',
        format: (v) => String(Math.round(v)),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the sun is “2.0” and the lamp is “1.5”: the 60 W tungsten bulb inside the archway is as bright as the midday sun and no exposure setting can ever make both look right. ON, the sun is ~100 000 lux, the sky ~15 000 and the lamp a few hundred: at outdoor exposure the courtyard blazes and the bulb is a small warm dot in a black arch; wind the exposure down and the interior swells into view while the courtyard whites out.',
      whyItWorks:
        'Real light spans about 250:1 between a sunlit courtyard and a lit interior surface in illuminance, and thousands-to-one in luminance — far more than a display or an eye can show at once. Physically based pipelines therefore render in real units (lux for sun/sky, candela for bulbs, luminance = albedo × E / π) and let a camera model, EV100 → exposure = 1 / (1.2 · 2^EV), compress that range. Arbitrary “1–2” intensities hide the ratios, so artists must cheat every scene by hand.',
      tryThis:
        'At EV 14 the sun is nicely exposed and the lamp is a subtle dot; drag EV to 6 and watch the arch interior glow while the courtyard clips. Toggle OFF and notice you can never recover a believable balance. Move Sun Elevation to 5° for golden-hour lux (≈16 k) and long pergola shadows. Turn on X-Ray for the false-colour lux meter.',
      examples: ['Unity HDRP Physical Light Units + Exposure (EV100)', 'Unreal Engine Auto Exposure & lux-based Directional Lights', 'Frostbite “Moving Frostbite to PBR” photometric units', 'Filament physically based camera & lights'],
      promptTip:
        'Store light intensities in photometric units (sun in lux at normal incidence, bulbs in candela), shade with luminance = albedo/π · E · cosθ, then multiply by exposure = 1/(1.2·2^EV100) before tone mapping. Drive EV100 from a slider or an auto-exposure histogram, and derive sky and sun illuminance from the elevation angle with an air-mass attenuation model.',
    },
  },
];
