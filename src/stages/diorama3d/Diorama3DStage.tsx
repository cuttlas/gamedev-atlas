import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { getRegisteredDiorama3DScene } from './registry';
import './wave16Light';
import './wave16Shadows';
import './wave16Materials';
import './wave16Camera';
import './wave17LightA';
import './wave17ReflSky';
import './wave17Camera';
import './wave17MatGeo';
import './wave18LightB';
import './wave18LightC';
import './wave18Geometry';
import './wave18Nature';

export interface Diorama3DStageProps {
  conceptId: string;
  enabled: boolean;
  params: Record<string, number>;
  xray: boolean;
  resetSignal: number;
  onReadout: (text: string) => void;
}

const SCENE_META: Record<string, { code: string; title: string; hint: string; accent: string }> = {
  'pbr-physically-based-rendering': {
    code: 'SCENE · PBR LIGHTING',
    title: 'MATERIAL TURNTABLE',
    hint: 'Drag to orbit — slide Roughness & Metalness, then toggle PBR OFF for legacy diffuse',
    accent: '#FACC15',
  },
  'shadow-maps': {
    code: 'SCENE · SHADOW MAPS',
    title: 'SUNLIT MONOLITHS',
    hint: 'Drag to orbit & sweep Sun Angle — toggle OFF to see objects lose spatial grounding',
    accent: '#8B5CF6',
  },
  fresnel: {
    code: 'SCENE · FRESNEL RIM',
    title: 'GRAZING-ANGLE SHADER',
    hint: 'Drag to orbit — watch the rim glow wrap around the silhouette (X-Ray shows raw 1 - N·V)',
    accent: '#EC4899',
  },
  'height-fog': {
    code: 'SCENE · ATMOSPHERIC FOG',
    title: 'MISTY PILLAR CANYON',
    hint: 'Drag to orbit & tune Fog Density — toggle OFF to feel distant pillars flatten together',
    accent: '#0EA5E9',
  },
  'wind-animation-trunk-branch-leaf': {
    code: 'SCENE · WIND ANIMATION',
    title: 'PINE GROVE ISLAND',
    hint: 'Drag to orbit — watch travelling gusts ripple across trunks, branches, and grass blades',
    accent: '#22C55E',
  },
  'linear-colour-space': {
    code: 'SCENE · LINEAR COLOR SPACE',
    title: 'WARM / COOL LIGHT FALLOFF',
    hint: 'Toggle OFF to light in gamma space — midtones turn muddy and falloff clips (X-Ray shows raw light contours)',
    accent: '#FACC15',
  },
  'tone-mapping-aces-agx': {
    code: 'SCENE · TONE MAPPING',
    title: 'HDR CRYSTAL CHAMBER',
    hint: 'Compare ACES vs no tone mapping — raise Exposure and watch OFF clip to flat colour (X-Ray plots the curves)',
    accent: '#6366F1',
  },
  vignetting: {
    code: 'SCENE · VIGNETTING',
    title: 'SUNLIT GOLD ARTIFACT',
    hint: 'Toggle OFF for flat edge-to-edge brightness — tune Strength & Radius (X-Ray draws the falloff rings)',
    accent: '#6366F1',
  },
  'bloom-glare': {
    code: 'SCENE · BLOOM / GLARE',
    title: 'NEON MONOLITH VAULT',
    hint: 'Toggle OFF for hard-edged pixels with zero glow — tune Threshold & Strength (X-Ray shows the bright-pass mask)',
    accent: '#6366F1',
  },
  'chromatic-aberration': {
    code: 'SCENE · CHROMATIC ABERRATION',
    title: 'PRISM WIREFRAME HALL',
    hint: 'Look at the white edges near the frame corners — slide Dispersion (X-Ray draws the R / G / B sampling rings)',
    accent: '#6366F1',
  },
  'depth-of-field-bokeh': {
    code: 'SCENE · DEPTH OF FIELD',
    title: 'LANTERN CORRIDOR (4 / 8 / 14 m)',
    hint: 'Drag to look around — slide Focus Distance & Aperture (X-Ray shows the CoC map: green sharp, magenta near, cyan far)',
    accent: '#6366F1',
  },
  'hdr-rendering': {
    code: 'SCENE · HDR RENDERING',
    title: 'NEON OBSIDIAN STUDIO',
    hint: 'Toggle OFF to clamp radiance to [0,1] — then lower Exposure: OFF goes dull grey, ON recovers colour (X-Ray = luminance heatmap)',
    accent: '#FACC15',
  },
  'image-based-lighting-ibl': {
    code: 'SCENE · IMAGE-BASED LIGHTING',
    title: 'CHROME HERO SHOWCASE',
    hint: 'Toggle OFF for flat ambient — chrome dies. Slide IBL Intensity & Hero Roughness (X-Ray shows the env panels + reflection vectors)',
    accent: '#FACC15',
  },
  'area-lights': {
    code: 'SCENE · AREA LIGHTS',
    title: 'SOFTBOX SCULPTURE STUDIO',
    hint: 'Toggle OFF for a pinpoint bulb — resize the Panel Width and watch the floor highlight stretch (X-Ray draws the quad, normal & falloff rings)',
    accent: '#FACC15',
  },
  'shadow-bias-acne-peter-panning': {
    code: 'SCENE · SHADOW BIAS',
    title: 'ACNE vs PETER PANNING',
    hint: 'Toggle OFF for zebra-stripe shadow acne — then push Depth / Normal Bias too high and watch the shadow detach from the plinth (X-Ray: seam ring + texel grid)',
    accent: '#8B5CF6',
  },
  'clear-coat': {
    code: 'SCENE · CLEAR COAT',
    title: 'LACQUERED SHOWROOM PAINT',
    hint: 'Toggle OFF for one satin lobe — ON adds a razor-sharp lacquer lobe (X-Ray: base lobe, coat lobe & Fresnel boost)',
    accent: '#EC4899',
  },
  'pcf-pcss-soft-shadows': {
    code: 'SCENE · SOFT SHADOWS',
    title: 'OBELISK CONTACT HARDENING',
    hint: 'Toggle OFF for a 1-tap hard shadow — ON adds PCF/PCSS filtering: crisp at the base, soft far away (X-Ray: kernel rings + penumbra gradient)',
    accent: '#8B5CF6',
  },
  'ambient-occlusion-ssao-gtao-rtao': {
    code: 'SCENE · AMBIENT OCCLUSION',
    title: 'STONE COURTYARD CREVICES',
    hint: 'Toggle OFF for flat washed-out corners — ON darkens every crease (X-Ray shows the raw AO buffer: white open, black crease)',
    accent: '#8B5CF6',
  },
  'planar-reflections': {
    code: 'SCENE · PLANAR REFLECTIONS',
    title: 'OBSIDIAN MIRROR FLOOR',
    hint: 'Orbit low — toggle OFF for a matte floor, ON for a true mirror pass (X-Ray draws the virtual camera frustum & mirror plane)',
    accent: '#38BDF8',
  },
  'film-grain-sensor-noise': {
    code: 'SCENE · FILM GRAIN',
    title: 'NOIR SPOTLIGHT CYCLORAMA',
    hint: 'Watch the dark falloff — OFF shows stair-step banding, ON grain dissolves it (X-Ray: noise field + luminance weighting curve)',
    accent: '#6366F1',
  },
  'thin-film-interference': {
    code: 'SCENE · THIN-FILM IRIDESCENCE',
    title: 'BUBBLES, OIL & BEETLE SHELL',
    hint: 'Orbit to sweep the rainbow — tune Thickness & IOR (X-Ray: cosθ and optical-path-difference contour bands)',
    accent: '#EC4899',
  },
  'god-rays-light-shafts': {
    code: 'SCENE · GOD RAYS',
    title: 'SUN BEHIND THE COLONNADE',
    hint: 'Orbit to sweep golden shafts through the pillar gaps — OFF is a stark dry silhouette (X-Ray: occlusion mask + radial scatter buffer)',
    accent: '#0EA5E9',
  },
  'exposure-eye-adaptation': {
    code: 'SCENE · EYE ADAPTATION',
    title: 'DARK ALCOVE / SUNLIT COURTYARD',
    hint: 'The eye swings between both — OFF locks exposure (white-out / crush), ON adapts (X-Ray: luminance meter, drag to look around)',
    accent: '#6366F1',
  },
  'colour-grading-lut': {
    code: 'SCENE · COLOUR GRADING',
    title: 'TERRACOTTA COLONNADE',
    hint: 'Pick a Grade Preset and LUT Blend — OFF is raw ungraded colour (X-Ray: 50/50 RAW vs GRADED + RGB tone curve)',
    accent: '#6366F1',
  },
  'subsurface-scattering-sss': {
    code: 'SCENE · SUBSURFACE SCATTERING',
    title: 'BACKLIT JADE & WAX',
    hint: 'Watch light bleed through thin edges as the rim light orbits — OFF is opaque stone (X-Ray: isolated scattering buffer)',
    accent: '#EC4899',
  },
  'physically-based-sky-atmospheric-scattering': {
    code: 'SCENE · SKY SCATTERING',
    title: 'OBSIDIAN HORIZON VISTA',
    hint: 'Drag to look around — sweep Sun Elevation from azure noon to crimson twilight (X-Ray splits Rayleigh | Mie + air-mass gauge)',
    accent: '#0EA5E9',
  },
  'motion-blur': {
    code: 'SCENE · MOTION BLUR',
    title: 'TURBINE & RACING DRONES',
    hint: 'Toggle OFF for a 0° strobe shutter — ON smears blades & drones along their paths (X-Ray: velocity buffer, R = Δx, G = Δy)',
    accent: '#6366F1',
  },
  anisotropy: {
    code: 'SCENE · ANISOTROPY',
    title: 'MACHINED METAL SHOWCASE',
    hint: 'Orbit & turn Brush Rotation — highlights stretch perpendicular to the grooves (X-Ray: brush-direction flow field)',
    accent: '#EC4899',
  },
  'normal-mapping': {
    code: 'SCENE · NORMAL MAPPING',
    title: 'LOW-POLY MASONRY (~180 TRIS)',
    hint: 'Toggle OFF to expose the bare flat triangles — ON chisels bricks & rivets with light only (X-Ray: raw #8080FF normal map + wireframe)',
    accent: '#EC4899',
  },
  'cascaded-shadow-maps': {
    code: 'SCENE · CASCADED SHADOW MAPS',
    title: '55 m COLONNADE BRIDGE',
    hint: 'Drag to look around & sweep Sun Angle — OFF is one 512² map over the whole bridge (chunky texels up front), ON is 3 × 1024² cascades (X-Ray: red / green / blue zones + split lines)',
    accent: '#8B5CF6',
  },
  'screen-space-reflections-ssr': {
    code: 'SCENE · SCREEN-SPACE REFLECTIONS',
    title: 'RAIN-SLICKED NEON CORRIDOR',
    hint: 'Toggle OFF for dry matte asphalt — ON ray-marches the depth buffer for wet neon reflections (X-Ray: hit heatmap, cyan early · amber deep · dark miss)',
    accent: '#38BDF8',
  },
  'lens-flare': {
    code: 'SCENE · LENS FLARE',
    title: 'SUN BEHIND THE SPIRE',
    hint: 'Watch the sun peek out and vanish behind the spire — ON adds anamorphic streak, hex ghosts & starburst that die with the occlusion (X-Ray: optical axis)',
    accent: '#6366F1',
  },
  'cloth-simulation': {
    code: 'SCENE · CLOTH SIMULATION',
    title: 'WIND-SWEPT STUDIO BANNER',
    hint: 'Drag to orbit — ON runs Verlet mass-spring cloth with gusting wind and a sphere pushing in; OFF is a rigid flat sheet (X-Ray: mesh, pins, wind arrows)',
    accent: '#A855F7',
  },
  'parallax-occlusion-mapping-pom': {
    code: 'SCENE · PARALLAX OCCLUSION MAPPING',
    title: 'FLAT COBBLE PLAZA (4 TRIANGLES)',
    hint: 'Orbit low over the stones — OFF is flat normal mapping (painted look), ON ray-marches a heightfield for real depth & self-shadow (X-Ray: heightfield + 2-triangle wireframes)',
    accent: '#EC4899',
  },
  'fft-ocean': {
    code: 'SCENE · SPECTRAL OCEAN',
    title: 'TWILIGHT OPEN SEA',
    hint: 'Drag to orbit — ON sums 8 Gerstner wave harmonics with Fresnel sky, foam & sun glints, OFF is a dead-flat plane (X-Ray: wave mesh + height / foam false-colour)',
    accent: '#0EA5E9',
  },
  'white-balance': {
    code: 'SCENE · WHITE BALANCE',
    title: 'TUNGSTEN CALIBRATION TABLE',
    hint: 'OFF leaves the 3200 K orange cast — ON applies Kelvin + tint chromatic adaptation so the white card goes neutral (X-Ray: live R / G / B meters on the card)',
    accent: '#6366F1',
  },
  brdf: {
    code: 'SCENE · BRDF MODEL',
    title: 'ENERGY-CONSERVING SPECULAR LOBE',
    hint: 'Drag to orbit — ON uses Cook-Torrance GGX (peak falls as the lobe widens), OFF uses raw Phong that over-brightens at high roughness (X-Ray: live 3D BRDF lobe + L / N / R rays)',
    accent: '#EC4899',
  },
  'reflection-probes-box-projection': {
    code: 'SCENE · BOX-PROJECTED PROBE',
    title: 'CHROME GALLERY',
    hint: 'Orbit inside the room — OFF samples the cubemap at infinity so light strips slide off the walls, ON box-projects them back (X-Ray: probe AABB + ray/box hits)',
    accent: '#38BDF8',
  },
  'lens-distortion': {
    code: 'SCENE · LENS DISTORTION',
    title: 'CALIBRATION HALL',
    hint: 'Drag to look around — OFF is a perfect pinhole, ON bends straight pillars and floor grid with Brown-Conrady k1 (X-Ray: rectilinear cyan reference grid)',
    accent: '#6366F1',
  },
  'alpha-testing-vs-alpha-blending': {
    code: 'SCENE · ALPHA TEST VS BLEND',
    title: 'CUTOUT LATTICE STAR',
    hint: 'Orbit the overlapping panels — OFF blends unsorted and pops, ON alpha-tests crisp cutouts with zero sorting glitches (X-Ray: depth-write vs overdraw mask)',
    accent: '#A855F7',
  },
  sheen: {
    code: 'SCENE · SHEEN (VELVET)',
    title: 'VELVET MICROFIBER SHOWROOM',
    hint: 'Orbit the velvet knot, cushion & bust — OFF zeroes sheen into chalky clay, ON adds Charlie microfibre glow at grazing edges (X-Ray: isolated sheen lobe)',
    accent: '#EC4899',
  },
  'triplanar-mapping': {
    code: 'SCENE · TRIPLANAR MAPPING',
    title: 'CRAGGY CLIFF & ROCK ARCH',
    hint: 'Orbit the steep cliff walls — OFF projects top-down only and smears every wall, ON blends 3 world-space projections with zero seams (X-Ray: R/G/B axis weights)',
    accent: '#EC4899',
  },
  'rain-rain-streaks-splashes': {
    code: 'SCENE · RAIN & SPLASHES',
    title: 'NEON COURTYARD DOWNPOUR',
    hint: 'Orbit the wet courtyard — ON layers slanted streaks, puddle ripples and splash droplets, OFF is dry stone (X-Ray: ripple wavefield + streak velocity)',
    accent: '#0EA5E9',
  },
  halation: {
    code: 'SCENE · FILM HALATION',
    title: 'MIDNIGHT MARQUEE',
    hint: 'Drag to look around — OFF is a clean digital render, ON bleeds warm red-orange halos around bright bulbs and neon like 35mm stock (X-Ray: isolated scatter buffer)',
    accent: '#6366F1',
  },
  'silhouette-detail': {
    code: 'SCENE · SILHOUETTE DETAIL',
    title: 'HERO MECH SILHOUETTE TEST',
    hint: 'Drag to look around — OFF is a blobby box, ON adds crest, pauldron, antenna & negative-space gaps (X-Ray: pure black-on-white silhouette test)',
    accent: '#A855F7',
  },
  'translucency-transmission': {
    code: 'SCENE · GLASS TRANSMISSION',
    title: 'CRYSTAL & NEON STUDIO',
    hint: 'Drag to orbit — ON refracts the checkered wall & neon pillars through real physical glass, OFF is naive alpha wrap that never bends (X-Ray: Fresnel + bend-angle rings)',
    accent: '#EC4899',
  },
  'texture-bombing-anti-tiling': {
    code: 'SCENE · ANTI-TILING',
    title: 'ENDLESS STONE COURTYARD',
    hint: 'Look toward the horizon — OFF repeats the same pebbles in a glaring grid, ON stochastic Voronoi bombing eliminates all repetition (X-Ray: cell borders + rotations)',
    accent: '#EC4899',
  },
  'wetness-puddles': {
    code: 'SCENE · WET COBBLESTONES',
    title: 'LAMPLIT RAIN PLAZA',
    hint: 'Drag to orbit — ON pools water in the low spots as mirror puddles reflecting the lamps, with damp porous stone around them (X-Ray: water / damp / dry masks)',
    accent: '#EC4899',
  },
  'contact-shadows': {
    code: 'SCENE · CONTACT SHADOWS',
    title: 'STUDIO TABLETOP DETAIL',
    hint: 'Orbit in close — OFF leaves coins, bolts and tripod feet floating on shadow-map bias, ON screen-space raymarching pins them down (X-Ray: contact-shadow mask)',
    accent: '#8B5CF6',
  },
  'bevelled-edges-edge-wear': {
    code: 'SCENE · BEVELS & EDGE WEAR',
    title: 'ARMOURED CONTAINER & ANVIL',
    hint: 'Drag to orbit — OFF is razor-sharp 90° boxes with flat paint, ON chamfers every edge and wears it to bare metal that catches the rim lights (X-Ray: edge-wear mask)',
    accent: '#A855F7',
  },
  'grass-blades': {
    code: 'SCENE · INSTANCED GRASS',
    title: 'WIND-ORB MEADOW',
    hint: 'Drag to orbit — ON draws thousands of wind-swept blades in ONE instanced draw call, OFF exposes the bare hill (X-Ray: height / displacement false-colour)',
    accent: '#22C55E',
  },
  'mip-mapping': {
    code: 'SCENE · MIPMAPPING',
    title: 'RECEDING CHECKER RUNWAY',
    hint: 'Watch the far end of the runway — OFF samples the full-res texture (violent moiré & sparkle), ON trilinear mips glide smooth (X-Ray: false-colour mip bands)',
    accent: '#6366F1',
  },
  'anisotropic-filtering': {
    code: 'SCENE · ANISOTROPIC FILTERING',
    title: 'GRAZING-ANGLE ROAD',
    hint: 'Camera hugs the ground — OFF (1×) trilinear turns the floor to mud a few metres out, ON keeps tiles & markings sharp (X-Ray: mip footprint ellipses)',
    accent: '#6366F1',
  },
  'aerial-perspective': {
    code: 'SCENE · AERIAL PERSPECTIVE',
    title: 'SIX RECEDING RIDGES',
    hint: 'OFF leaves six black cardboard cut-outs, ON washes distant ridges into blue haze (X-Ray: transmittance exp(−density·dist) & ridge distances)',
    accent: '#0EA5E9',
  },
  'volumetric-clouds': {
    code: 'SCENE · VOLUMETRIC CLOUDS',
    title: 'SKY-ISLAND CLOUD DECK',
    hint: 'Drag to look around — ON raymarches billowy 3D clouds with silver linings, OFF swaps in flat grey 2D discs (X-Ray: optical depth & step-cost heatmap)',
    accent: '#0EA5E9',
  },
  'snow-dust-accumulation': {
    code: 'SCENE · SNOW & DUST',
    title: 'FROZEN RUINS',
    hint: 'Drag to orbit — ON deposits snow on every up-facing ledge via dot(N, Up), leaving overhangs bare (X-Ray: raw accumulation mask)',
    accent: '#EC4899',
  },
  'blue-noise-dithering': {
    code: 'SCENE · BLUE NOISE DITHERING',
    title: 'LOW-LIGHT SPOTLIGHT CYCLORAMA',
    hint: 'Look at the smooth spotlight gradient quantised to a few bits — OFF shows hard bands, ON dithers with runtime void-and-cluster blue noise (X-Ray: white vs blue noise patterns)',
    accent: '#6366F1',
  },
  'msaa-fxaa-smaa': {
    code: 'SCENE · ANTI-ALIASING',
    title: 'CABLES & BLINDS STRESS TEST',
    hint: 'Watch the diagonal cables & slats (and the 8× loupe) — OFF is a raw 1-sample staircase, ON runs edge-aware FXAA (X-Ray: live luminance edge mask)',
    accent: '#6366F1',
  },
  'displacement-tessellation': {
    code: 'SCENE · DISPLACEMENT',
    title: 'CRAG SPHERE & CARVED SLAB',
    hint: 'Orbit so the grazing light skims the silhouette — OFF fakes bumps with a normal map, ON truly displaces vertices (X-Ray: displaced wireframe)',
    accent: '#EC4899',
  },
  decals: {
    code: 'SCENE · PROJECTED DECALS',
    title: 'BATTLE-WORN STONE CORNER',
    hint: 'Drag to orbit — ON wraps a crater, stencil and impact crack across pillars, steps and a corner (X-Ray: decal projection box volumes)',
    accent: '#EC4899',
  },
  'foliage-translucency': {
    code: 'SCENE · FOLIAGE TRANSLUCENCY',
    title: 'BACKLIT GOLDEN CANOPY',
    hint: 'Look toward the low sun — OFF turns leaves into dead olive cards, ON lets light pour through them (X-Ray: thickness & back-scatter mask)',
    accent: '#22C55E',
  },
  'emissive-surfaces': {
    code: 'SCENE · EMISSIVE SURFACES',
    title: 'NEON CYBER-ALCOVE',
    hint: 'Toggle OFF for glowing stickers in a dark room — ON lets every neon strip genuinely light its walls and glossy floor (X-Ray: emissive mask + bounce spheres)',
    accent: '#FACC15',
  },
  caustics: {
    code: 'SCENE · WATER CAUSTICS',
    title: 'SUNLIT SUBMERGED RUINS',
    hint: 'Orbit the pool — OFF is flat dull lighting, ON focuses sunlight into dancing caustic webs (X-Ray: raw Voronoi focus field + RGB dispersion)',
    accent: '#FACC15',
  },
  refraction: {
    code: 'SCENE · REFRACTION',
    title: 'SNELL LAGOON',
    hint: 'Watch the striped pole at the waterline — OFF is IOR 1.0 (no bending), ON bends & ripples it (X-Ray: Snell diagram + UV-offset field)',
    accent: '#0EA5E9',
  },
  'foam-whitecaps': {
    code: 'SCENE · FOAM & WHITECAPS',
    title: 'SEA STACK & PIER',
    hint: 'Orbit the coast — ON adds shoreline contact foam and Jacobian crest whitecaps (X-Ray: cyan = shoreline, white = crests)',
    accent: '#0EA5E9',
  },
  'underwater-scattering-absorption': {
    code: 'SCENE · UNDERWATER LIGHT',
    title: 'DEPTH-MARKER ARCHWAY',
    hint: 'Compare near and far red bands — OFF is air, ON absorbs red within metres and fogs the distance cyan (X-Ray: spectral transmittance curves)',
    accent: '#0EA5E9',
  },
  'shoreline-wetness': {
    code: 'SCENE · SHORELINE WETNESS',
    title: 'LAPPING SWASH ZONE',
    hint: 'Watch the waterline as waves lap — OFF is dry pasted-on sand, ON darkens and glosses the swash band (X-Ray: DRY → DAMP → MIRROR WET → SUBMERGED)',
    accent: '#0EA5E9',
  },
};

const SCENE_ORBIT: Record<string, { radius: number; targetY: number }> = {
  'parallax-occlusion-mapping-pom': { radius: 11, targetY: 1.0 },
  'fft-ocean': { radius: 19, targetY: 0.5 },
  'white-balance': { radius: 9.5, targetY: 0.9 },
  'grass-blades': { radius: 14, targetY: 0.9 },
  brdf: { radius: 9.5, targetY: 1.9 },
  'reflection-probes-box-projection': { radius: 3.4, targetY: 1.4 },
  'lens-distortion': { radius: 6.5, targetY: 1.7 },
  'alpha-testing-vs-alpha-blending': { radius: 8.6, targetY: 1.9 },
  'hdr-rendering': { radius: 11.5, targetY: 1.9 },
  'image-based-lighting-ibl': { radius: 9.2, targetY: 1.3 },
  'area-lights': { radius: 9.6, targetY: 1.2 },
  'height-fog': { radius: 14, targetY: 1.5 },
  'linear-colour-space': { radius: 8.5, targetY: 1.0 },
  'tone-mapping-aces-agx': { radius: 8.2, targetY: 1.6 },
  vignetting: { radius: 8.8, targetY: 1.6 },
  'bloom-glare': { radius: 10.5, targetY: 2.0 },
  'chromatic-aberration': { radius: 9.5, targetY: 1.8 },
  'shadow-bias-acne-peter-panning': { radius: 9.2, targetY: 0.9 },
  'clear-coat': { radius: 9.8, targetY: 1.1 },
  'pcf-pcss-soft-shadows': { radius: 13.5, targetY: 1.8 },
  'ambient-occlusion-ssao-gtao-rtao': { radius: 9.5, targetY: 1.4 },
  'planar-reflections': { radius: 11, targetY: 1.8 },
  'film-grain-sensor-noise': { radius: 9, targetY: 1.7 },
  'thin-film-interference': { radius: 8.6, targetY: 1.8 },
  'god-rays-light-shafts': { radius: 15.5, targetY: 3.4 },
  'exposure-eye-adaptation': { radius: 8, targetY: 1.7 },
  'colour-grading-lut': { radius: 13, targetY: 2.0 },
  'subsurface-scattering-sss': { radius: 11.5, targetY: 1.8 },
  'physically-based-sky-atmospheric-scattering': { radius: 12, targetY: 3 },
  'motion-blur': { radius: 12.5, targetY: 3.2 },
  anisotropy: { radius: 10.5, targetY: 1.2 },
  'normal-mapping': { radius: 11.5, targetY: 2.4 },
  'cascaded-shadow-maps': { radius: 10, targetY: 2 },
  'screen-space-reflections-ssr': { radius: 10, targetY: 2 },
  'lens-flare': { radius: 12, targetY: 9 },
  'cloth-simulation': { radius: 10.5, targetY: 2.9 },
  sheen: { radius: 9.5, targetY: 1.3 },
  'triplanar-mapping': { radius: 12.5, targetY: 2.4 },
  'rain-rain-streaks-splashes': { radius: 7.5, targetY: 1.8 },
  halation: { radius: 11.5, targetY: 4.3 },
  'silhouette-detail': { radius: 14, targetY: 3.1 },
  'translucency-transmission': { radius: 9.5, targetY: 2.0 },
  'texture-bombing-anti-tiling': { radius: 8, targetY: 0.8 },
  'wetness-puddles': { radius: 11, targetY: 0.9 },
  'contact-shadows': { radius: 5.4, targetY: 0.3 },
  'bevelled-edges-edge-wear': { radius: 11, targetY: 1.6 },
  'mip-mapping': { radius: 8, targetY: 1.0 },
  'anisotropic-filtering': { radius: 8, targetY: 1.0 },
  'aerial-perspective': { radius: 12, targetY: 3.0 },
  'volumetric-clouds': { radius: 8, targetY: 2.0 },
  'snow-dust-accumulation': { radius: 11.5, targetY: 2.4 },
  'blue-noise-dithering': { radius: 9, targetY: 2.2 },
  'msaa-fxaa-smaa': { radius: 8.5, targetY: 2.0 },
  'displacement-tessellation': { radius: 9.5, targetY: 1.6 },
  decals: { radius: 9, targetY: 1.6 },
  'foliage-translucency': { radius: 7.5, targetY: 2.4 },
  'emissive-surfaces': { radius: 10.5, targetY: 1.9 },
  caustics: { radius: 12, targetY: -1.2 },
  refraction: { radius: 11, targetY: -0.5 },
  'foam-whitecaps': { radius: 20, targetY: 1.5 },
  'underwater-scattering-absorption': { radius: 12, targetY: 2.2 },
  'shoreline-wetness': { radius: 9, targetY: 0.3 },
};

const FSQ_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Full-screen quad runner for post-processing passes (swap the material, pick a target, draw). */
function createFullscreenPass(renderer: THREE.WebGLRenderer) {
  const passScene = new THREE.Scene();
  const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  passScene.add(quad);
  return {
    run(material: THREE.Material, target: THREE.WebGLRenderTarget | null) {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(passScene, passCam);
      renderer.setRenderTarget(null);
    },
    dispose() {
      quad.geometry.dispose();
    },
  };
}

function makePostRT(
  w: number,
  h: number,
  opts: { samples?: number; depth?: boolean; depthTexture?: THREE.DepthTexture } = {}
) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: opts.depth ?? false,
    samples: opts.samples ?? 0,
    ...(opts.depthTexture ? { depthTexture: opts.depthTexture } : {}),
  });
}

function makePostMaterial(
  uniforms: Record<string, THREE.IUniform>,
  fragmentShader: string,
  toneMapped = false
) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FSQ_VERT,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped,
  });
}

/** Thin cylindrical beam between two points (used for crisp wireframe edges). */
function addBeam(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  geo: THREE.CylinderGeometry
) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const beam = new THREE.Mesh(geo, mat);
  beam.position.copy(a).addScaledVector(dir, 0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  beam.scale.set(radius, len, radius);
  parent.add(beam);
}

/** Raw sRGB (0–1) components of a hex colour, bypassing Three's colour management. */
function srgbVec(hex: number): THREE.Vector3 {
  return new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

/** sRGB OETF: linear light -> encoded display value. */
function srgbEncode(c: number): number {
  const x = Math.max(0, Math.min(1, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

/** Same grey-axis transfer as THREE.ACESFilmicToneMapping (exposure/0.6 pre-scale + RRT/ODT fit). */
function acesGray(v: number, exposure: number): number {
  const c = (v * exposure) / 0.6;
  const a = c * (c + 0.0245786) - 0.000090537;
  const b = c * (0.983729 * c + 0.432951) + 0.238081;
  return Math.max(0, Math.min(1, a / b));
}

function disposeMaterial(m: THREE.Material) {
  // Free every texture the material owns (maps, normal maps, ShaderMaterial uniform textures)
  for (const v of Object.values(m)) {
    if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
  }
  const uniforms = (m as THREE.ShaderMaterial).uniforms;
  if (uniforms) {
    for (const k of Object.keys(uniforms)) {
      const val = uniforms[k]?.value as THREE.Texture | undefined;
      if (val && val.isTexture) val.dispose();
    }
  }
  m.dispose();
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const o = obj as THREE.Mesh;
    o.geometry?.dispose();
    if (Array.isArray(o.material)) o.material.forEach(disposeMaterial);
    else if (o.material) disposeMaterial(o.material);
    // Release shadow-map render targets owned by lights
    (obj as THREE.DirectionalLight).shadow?.dispose();
  });
}

/** Canvas-backed HUD label drawn in the screen-space overlay pass (texture freed by disposeObject). */
function createLabelSprite(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = Math.round((720 * height) / width);
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false })
  );
  let last = '';
  const setText = (lines: string[], color: string) => {
    const key = color + '|' + lines.join('|');
    if (!ctx || key === last) return;
    last = key;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(5,5,8,0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    const rowH = H / lines.length;
    lines.forEach((ln, i) => {
      ctx.font = `${i === 0 ? 'bold 44px' : '30px'} ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillStyle = i === 0 ? color : '#c9c9d6';
      ctx.fillText(ln, 24, rowH * (i + 0.5));
    });
    tex.needsUpdate = true;
  };
  return { mesh, setText };
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c0c12);

  // Studio softboxes (warm key, cool fill, bright overhead strip)
  const panels: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: number }> = [
    { pos: [6, 5, 4], scale: [4, 4, 0.2], color: 0xffd7a8 },
    { pos: [-6, 3, -2], scale: [5, 3, 0.2], color: 0x5cc8ff },
    { pos: [0, 8, 0], scale: [8, 0.2, 8], color: 0xffffff },
    { pos: [0, 2, -7], scale: [6, 3, 0.2], color: 0xff6b4a },
  ];
  for (const p of panels) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: p.color })
    );
    mesh.position.set(...p.pos);
    mesh.scale.set(...p.scale);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/** Light panels baked into the procedural IBL environment (also drawn as X-Ray markers). */
const IBL_PANELS: Array<{ pos: [number, number, number]; size: [number, number]; rgb: [number, number, number] }> = [
  { pos: [6, 4.5, 4], size: [5, 3.5], rgb: [9, 6.6, 4.2] }, // warm key softbox
  { pos: [-6.5, 2.5, -3.5], size: [1.6, 6], rgb: [1.4, 6.5, 8] }, // cool cyan rim strip
  { pos: [0, 9, 0], size: [9, 2.2], rgb: [5, 5, 5.5] }, // overhead strip
];

/** Procedural sunset-studio HDR environment → PMREM CubeUV render target (zero external images). */
function createIblEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const disposables: Array<{ dispose(): void }> = [];

  // Sky dome: HDR sunset gradient (warm horizon → violet → deep blue zenith, dark ground)
  const domeGeo = new THREE.SphereGeometry(40, 48, 24);
  const pos = domeGeo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const stops: Array<[number, [number, number, number]]> = [
    [-1, [0.01, 0.01, 0.015]],
    [-0.08, [0.03, 0.025, 0.03]],
    [0.0, [2.6, 1.05, 0.45]],
    [0.25, [0.55, 0.38, 0.75]],
    [1, [0.05, 0.1, 0.38]],
  ];
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 40;
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k];
    const [t1, c1] = stops[k + 1];
    const f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
    for (let c = 0; c < 3; c++) colors[i * 3 + c] = c0[c] + (c1[c] - c0[c]) * f;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const domeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposables.push(domeGeo, domeMat);

  // Dark floor disc
  const floorGeo = new THREE.CircleGeometry(60, 32);
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x050507, side: THREE.DoubleSide });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -4;
  envScene.add(floorMesh);
  disposables.push(floorGeo, floorMat);

  // HDR softboxes (colour channels well above 1.0 so reflections carry real radiance)
  for (const p of IBL_PANELS) {
    const geo = new THREE.PlaneGeometry(p.size[0], p.size[1]);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(p.rgb[0], p.rgb[1], p.rgb[2]), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...p.pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    disposables.push(geo, mat);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return rt;
}

/** Hermite smoothstep (CPU mirror of GLSL smoothstep). */
function sstepJS(a: number, b: number, x: number): number {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

/** Deterministic 2D integer hash -> [0,1]. */
function hash21(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Periodic (tileable) value noise. */
function tileNoise(x: number, y: number, period: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const w = (n: number) => ((n % period) + period) % period;
  const a = hash21(w(x0), w(y0));
  const b = hash21(w(x0 + 1), w(y0));
  const c = hash21(w(x0), w(y0 + 1));
  const d = hash21(w(x0 + 1), w(y0 + 1));
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * Bake a tangent-space normal map from a heightfield: n = normalize(-dH/dx·k, -dH/dy·k, 1).
 * Flat areas encode exactly (128,128,255) = #8080FF. Gradients are central differences (wrapping).
 */
function makeNormalTexture(
  size: number,
  heightAt: (u: number, v: number) => number,
  bump: number,
  wrap: THREE.Wrapping
): THREE.DataTexture {
  const H = new Float32Array(size * size);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) H[j * size + i] = heightAt((i + 0.5) / size, (j + 0.5) / size);
  }
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const xm = H[j * size + ((i - 1 + size) % size)];
      const xp = H[j * size + ((i + 1) % size)];
      const ym = H[((j - 1 + size) % size) * size + i];
      const yp = H[((j + 1) % size) * size + i];
      const nx = -(xp - xm) * 0.5 * bump;
      const ny = -(yp - ym) * 0.5 * bump;
      const il = 1 / Math.hypot(nx, ny, 1);
      const o = (j * size + i) * 4;
      data[o] = Math.round((nx * il * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((ny * il * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round((il * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = wrap;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Plain RGBA data texture (non-colour data: roughness grain, direction fields). */
function makeDataTexture(
  w: number,
  h: number,
  fill: (i: number, j: number, out: number[]) => void,
  wrap: THREE.Wrapping
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  const px = [0, 0, 0, 255];
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      px[3] = 255;
      fill(i, j, px);
      const o = (j * w + i) * 4;
      data[o] = Math.max(0, Math.min(255, Math.round(px[0])));
      data[o + 1] = Math.max(0, Math.min(255, Math.round(px[1])));
      data[o + 2] = Math.max(0, Math.min(255, Math.round(px[2])));
      data[o + 3] = Math.max(0, Math.min(255, Math.round(px[3])));
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = wrap;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Convert to a flat-shaded (non-indexed) geometry and project world-scale UVs per face so a tiling
 * texture keeps a constant texel size. Tangent/bitangent are right-handed (T x B = N) so the
 * derivative-based tangent frame in the shader never mirrors the bump direction.
 */
function flatWorldUV(src: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src;
  if (geo !== src) src.dispose();
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const t = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    const horizontal = Math.abs(n.y) < 0.7;
    if (horizontal) t.crossVectors(up, n).normalize();
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? a : k === 1 ? b : c;
      let u: number;
      let v: number;
      if (horizontal) {
        u = p.dot(t) / tile;
        v = p.y / tile;
      } else if (n.y > 0) {
        u = p.x / tile;
        v = -p.z / tile;
      } else {
        u = p.x / tile;
        v = p.z / tile;
      }
      uv[(i + k) * 2] = u;
      uv[(i + k) * 2 + 1] = v;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Beveled slab built from a CCW polygon in the XY plane (back at z=0, inset front face at z=depth). */
function makeBeveledSlab(poly: Array<[number, number]>, insetX: number, insetY: number, depth: number): THREE.BufferGeometry {
  const n = poly.length;
  const pos: number[] = [];
  const push = (p: THREE.Vector3) => pos.push(p.x, p.y, p.z);
  const outer = poly.map(([x, y]) => new THREE.Vector3(x, y, 0));
  const inner = poly.map(([x, y]) => new THREE.Vector3(x * insetX, y * insetY, depth));
  const cFront = new THREE.Vector3(0, 0, depth);
  const cBack = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    push(cFront); push(inner[i]); push(inner[j]); // front fan (+z)
    push(cBack); push(outer[j]); push(outer[i]); // back fan (-z)
    push(outer[i]); push(outer[j]); push(inner[j]); // bevel quad (2 tris)
    push(outer[i]); push(inner[j]); push(inner[i]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}

function triangleCount(geo: THREE.BufferGeometry): number {
  return (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3;
}

/**
 * Seamless heightfield + normal + albedo set for Parallax Occlusion Mapping.
 * 'cobble' = periodic Voronoi stones with beveled domes and deep mortar; 'brick' = running-bond bricks.
 * Height: 1 = top of stone, 0 = bottom of the mortar groove.
 */
function makePomSet(kind: 'cobble' | 'brick', size = 512) {
  const hArr = new Float32Array(size * size);
  const rgb = new Float32Array(size * size * 3);
  const G = 7;
  const jx = new Float32Array(G * G);
  const jy = new Float32Array(G * G);
  const cellTop = new Float32Array(G * G);
  const cellTone = new Float32Array(G * G);
  const cellHue = new Float32Array(G * G);
  for (let k = 0; k < G * G; k++) {
    jx[k] = 0.5 + (hash21(k, 11) - 0.5) * 0.62;
    jy[k] = 0.5 + (hash21(k, 29) - 0.5) * 0.62;
    cellTop[k] = 0.8 + 0.2 * hash21(k, 47);
    cellTone[k] = hash21(k, 71);
    cellHue[k] = hash21(k, 97);
  }
  const ROWS = 8;
  const COLS = 4;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const uT = (i + 0.5) / size;
      const vT = (j + 0.5) / size;
      let h = 0;
      let top = 1;
      let tone = 0.5;
      let hue = 0.5;
      if (kind === 'cobble') {
        const u = uT * G;
        const v = vT * G;
        const cx = Math.floor(u);
        const cy = Math.floor(v);
        let d1 = 9;
        let d2 = 9;
        let id = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const gx = cx + ox;
            const gy = cy + oy;
            const wx = ((gx % G) + G) % G;
            const wy = ((gy % G) + G) % G;
            const px = gx + jx[wy * G + wx];
            const py = gy + jy[wy * G + wx];
            const d = Math.hypot(u - px, v - py);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              id = wy * G + wx;
            } else if (d < d2) {
              d2 = d;
            }
          }
        }
        const e = (d2 - d1) * 0.5;
        h = sstepJS(0.05, 0.3, e);
        top = cellTop[id];
        tone = cellTone[id];
        hue = cellHue[id];
      } else {
        const row = Math.floor(vT * ROWS);
        const fy = vT * ROWS - row;
        const uu = uT * COLS + (row % 2) * 0.5;
        const col = Math.floor(uu);
        const fx = uu - col;
        const ex = Math.min(fx, 1 - fx) / COLS;
        const ey = Math.min(fy, 1 - fy) / ROWS;
        h = sstepJS(0.008, 0.026, Math.min(ex, ey));
        const bid = row * COLS + (col % COLS);
        top = 0.84 + 0.16 * hash21(bid, 5);
        tone = hash21(bid, 13);
        hue = hash21(bid, 31);
      }
      const n = tileNoise(uT * 32, vT * 32, 32) * 0.6 + tileNoise(uT * 96, vT * 96, 96) * 0.4;
      const hf = Math.min(1, Math.max(0, h * top * (0.96 + 0.08 * n) + (1 - h) * 0.04 * n));
      hArr[j * size + i] = hf;

      const shade = 0.5 + 0.5 * Math.sqrt(h);
      let sr: number;
      let sg: number;
      let sb: number;
      let mr: number;
      let mg: number;
      let mb: number;
      if (kind === 'cobble') {
        const g = 100 + tone * 78 + (n - 0.5) * 26;
        sr = g * (1.03 + 0.08 * (hue - 0.5));
        sg = g * 0.99;
        sb = g * (0.93 - 0.1 * (hue - 0.5));
        mr = 46 + n * 14;
        mg = 42 + n * 12;
        mb = 38 + n * 10;
      } else {
        sr = 138 + tone * 56 + (n - 0.5) * 22;
        sg = (58 + tone * 30) * (0.9 + 0.2 * hue) + (n - 0.5) * 10;
        sb = 40 + tone * 20;
        mr = 132 + n * 28;
        mg = 124 + n * 26;
        mb = 110 + n * 22;
      }
      const k = sstepJS(0.03, 0.22, h);
      const o = (j * size + i) * 3;
      rgb[o] = mr + (sr * shade - mr) * k;
      rgb[o + 1] = mg + (sg * shade - mg) * k;
      rgb[o + 2] = mb + (sb * shade - mb) * k;
    }
  }
  const idxAt = (u: number, v: number) =>
    Math.min(size - 1, Math.floor(v * size)) * size + Math.min(size - 1, Math.floor(u * size));
  const normal = makeNormalTexture(size, (u, v) => hArr[idxAt(u, v)], 9, THREE.RepeatWrapping);
  const height = makeDataTexture(
    size,
    size,
    (i, j, out) => {
      const v = hArr[j * size + i] * 255;
      out[0] = v;
      out[1] = v;
      out[2] = v;
    },
    THREE.RepeatWrapping
  );
  const albedo = makeDataTexture(
    size,
    size,
    (i, j, out) => {
      const o = (j * size + i) * 3;
      out[0] = rgb[o];
      out[1] = rgb[o + 1];
      out[2] = rgb[o + 2];
    },
    THREE.RepeatWrapping
  );
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;
  return { height, normal, albedo };
}

/** Kim et al. Planckian-locus approximation: correlated colour temperature (K) -> CIE xy. */
function kelvinToXY(T: number): [number, number] {
  const t = Math.min(25000, Math.max(1667, T));
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    t <= 4000
      ? -0.2661239e9 / t3 - 0.2343589e6 / t2 + 0.8776956e3 / t + 0.17991
      : -3.0258469e9 / t3 + 2.1070379e6 / t2 + 0.2226347e3 / t + 0.24039;
  let y: number;
  if (t <= 2222) y = -1.1063814 * x * x * x - 1.3481102 * x * x + 2.18555832 * x - 0.20219683;
  else if (t <= 4000) y = -0.9549476 * x * x * x - 1.37418593 * x * x + 2.09137015 * x - 0.16748867;
  else y = 3.081758 * x * x * x - 5.8733867 * x * x + 3.75112997 * x - 0.37001483;
  return [x, y];
}

/** XYZ (Y = 1) of an illuminant at `T` Kelvin, shifted along CIE 1960 v (green +, magenta -) by `tint`. */
function whitePointXYZ(T: number, tint: number): [number, number, number] {
  const [x, y] = kelvinToXY(T);
  const den = -2 * x + 12 * y + 3;
  const u = (4 * x) / den;
  const v = (6 * y) / den + tint * 0.0004;
  const d2 = 2 * u - 8 * v + 4;
  const x2 = (3 * u) / d2;
  const y2 = (2 * v) / d2;
  return [x2 / y2, 1, (1 - x2 - y2) / y2];
}

const M3_RGB2XYZ = [0.4124564, 0.3575761, 0.1804375, 0.2126729, 0.7151522, 0.072175, 0.0193339, 0.119192, 0.9503041];
const M3_XYZ2RGB = [3.2404542, -1.5371385, -0.4985314, -0.969266, 1.8760108, 0.041556, 0.0556434, -0.2040259, 1.0572252];
const M3_BRADFORD = [0.8951, 0.2664, -0.1614, -0.7502, 1.7135, 0.0367, 0.0389, -0.0685, 1.0296];
const M3_BRADFORD_INV = [0.9869929, -0.1470543, 0.1599627, 0.4323053, 0.5183603, 0.0492912, -0.0085287, 0.0400428, 0.9684867];
const D65_XYZ: [number, number, number] = [0.95047, 1, 1.08883];

function m3Mul(a: number[], b: number[]): number[] {
  const r = new Array<number>(9).fill(0);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < 3; k++) r[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
    }
  }
  return r;
}

function m3Vec(a: number[], v: number[]): [number, number, number] {
  return [
    a[0] * v[0] + a[1] * v[1] + a[2] * v[2],
    a[3] * v[0] + a[4] * v[1] + a[5] * v[2],
    a[6] * v[0] + a[7] * v[1] + a[8] * v[2],
  ];
}

/** Bradford von-Kries chromatic adaptation matrix in linear sRGB: maps `srcXYZ` white onto D65 white. */
function whiteBalanceMatrix(srcXYZ: number[]): number[] {
  const ls = m3Vec(M3_BRADFORD, srcXYZ);
  const ld = m3Vec(M3_BRADFORD, D65_XYZ);
  const diag = [ld[0] / ls[0], 0, 0, 0, ld[1] / ls[1], 0, 0, 0, ld[2] / ls[2]];
  return m3Mul(M3_XYZ2RGB, m3Mul(M3_BRADFORD_INV, m3Mul(diag, m3Mul(M3_BRADFORD, M3_RGB2XYZ))));
}

/** Twilight sky gradient with a low sun, shared by the sky dome and the ocean's reflection lookup. */
/**
 * Procedural, tileable pebble/stone/moss courtyard texture set (albedo + tangent-space normal).
 * Each tile holds exactly one bright quartz pebble and one rust-red pebble so repetition is obvious.
 */
function makeStoneTextures(size: number): { albedo: THREE.DataTexture; normal: THREE.DataTexture; avg: THREE.Color } {
  const CELLS = 7;
  const wrapC = (n: number) => ((n % CELLS) + CELLS) % CELLS;
  const H = new Float32Array(size * size);
  const rgb = new Float32Array(size * size * 3);
  let ar = 0;
  let ag = 0;
  let ab = 0;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = ((i + 0.5) / size) * CELLS;
      const v = ((j + 0.5) / size) * CELLS;
      const ix = Math.floor(u);
      const iy = Math.floor(v);
      let f1 = 9;
      let f2 = 9;
      let wx1 = 0;
      let wy1 = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = ix + dx;
          const cy = iy + dy;
          const wx = wrapC(cx);
          const wy = wrapC(cy);
          const px = cx + 0.15 + 0.7 * hash21(wx, wy);
          const py = cy + 0.15 + 0.7 * hash21(wx + 37, wy + 91);
          const dist = Math.hypot(u - px, v - py);
          if (dist < f1) {
            f2 = f1;
            f1 = dist;
            wx1 = wx;
            wy1 = wy;
          } else if (dist < f2) {
            f2 = dist;
          }
        }
      }
      const edge = f2 - f1;
      const r1 = hash21(wx1 + 11, wy1 + 23);
      const r2 = hash21(wx1 + 71, wy1 + 5);
      let col: [number, number, number];
      if (wx1 === 3 && wy1 === 2) col = [248, 247, 240]; // landmark: bright quartz pebble
      else if (wx1 === 5 && wy1 === 5) col = [176, 70, 38]; // landmark: rust-red pebble
      else if (r1 < 0.22) col = [52, 56, 64];
      else if (r1 < 0.5) col = [128, 126, 122];
      else if (r1 < 0.78) col = [178, 160, 130];
      else col = [214, 206, 186];
      const bright = 0.82 + 0.3 * r2;
      const speck = 1 + (tileNoise((i / size) * 32, (j / size) * 32, 32) - 0.5) * 0.3;
      const dome = sstepJS(0, 0.2, edge);
      let r = col[0] * bright * speck;
      let g = col[1] * bright * speck;
      let b = col[2] * bright * speck;
      // Dark mortar + moss in the crevices and moss patches on pebble tops
      const gap = 1 - sstepJS(0.02, 0.2, edge);
      const mossPatch = sstepJS(0.6, 0.78, tileNoise((i / size) * 6, (j / size) * 6, 6));
      const moss = Math.min(1, gap * (0.65 + 0.35 * tileNoise((i / size) * 12, (j / size) * 12, 12)) + mossPatch * 0.55 * dome);
      r = r * (1 - gap * 0.7) + (62 - r * (1 - gap * 0.7)) * moss;
      g = g * (1 - gap * 0.7) + (100 - g * (1 - gap * 0.7)) * moss;
      b = b * (1 - gap * 0.7) + (34 - b * (1 - gap * 0.7)) * moss;
      const o = j * size + i;
      H[o] = dome * (0.7 + 0.3 * r2);
      rgb[o * 3] = r;
      rgb[o * 3 + 1] = g;
      rgb[o * 3 + 2] = b;
      ar += Math.pow(Math.min(255, r) / 255, 2.2);
      ag += Math.pow(Math.min(255, g) / 255, 2.2);
      ab += Math.pow(Math.min(255, b) / 255, 2.2);
    }
  }
  const n = size * size;
  const albedo = makeDataTexture(
    size,
    size,
    (i, j, out) => {
      const o = (j * size + i) * 3;
      out[0] = rgb[o];
      out[1] = rgb[o + 1];
      out[2] = rgb[o + 2];
    },
    THREE.RepeatWrapping
  );
  albedo.colorSpace = THREE.SRGBColorSpace;
  const normal = makeNormalTexture(
    size,
    (uu, vv) => H[Math.min(size - 1, Math.floor(vv * size)) * size + Math.min(size - 1, Math.floor(uu * size))],
    5,
    THREE.RepeatWrapping
  );
  return { albedo, normal, avg: new THREE.Color(ar / n, ag / n, ab / n) };
}

/**
 * Chamfered box with a per-vertex curvature / edge-wear mask (`aEdge`): 0 on flat-face interiors,
 * ≈0.9 on the flat-face rim, 1.0 along the convex bevel crest and corner facets.
 * Non-indexed so each facet is flat-shaded. userData carries per-triangle area+mask for telemetry.
 */
function makeBevelBox(w: number, h: number, d: number, bevel: number, rim: number): THREE.BufferGeometry {
  const Hh = [w / 2, h / 2, d / 2];
  const b = Math.min(bevel, Math.min(w, h, d) * 0.3);
  const e = Math.min(rim, Math.min(w, h, d) / 2 - b - 0.01);
  const pos: number[] = [];
  const mask: number[] = [];
  const areas: number[] = [];
  const tmask: number[] = [];
  type V3 = [number, number, number];
  const tri = (a: V3, bb: V3, c: V3, ma: number, mb: number, mc: number) => {
    const ux = bb[0] - a[0];
    const uy = bb[1] - a[1];
    const uz = bb[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const cx = (a[0] + bb[0] + c[0]) / 3;
    const cy = (a[1] + bb[1] + c[1]) / 3;
    const cz = (a[2] + bb[2] + c[2]) / 3;
    if (nx * cx + ny * cy + nz * cz >= 0) {
      pos.push(...a, ...bb, ...c);
      mask.push(ma, mb, mc);
    } else {
      pos.push(...a, ...c, ...bb);
      mask.push(ma, mc, mb);
    }
    areas.push(0.5 * Math.hypot(nx, ny, nz));
    tmask.push((ma + mb + mc) / 3);
  };
  const mk = (k: number, kv: number, iAx: number, iv: number, jAx: number, jv: number): V3 => {
    const p: V3 = [0, 0, 0];
    p[k] = kv;
    p[iAx] = iv;
    p[jAx] = jv;
    return p;
  };
  const RIM = 0.9;
  // Flat faces: outer rim ring (mask RIM) fading to a flat interior (mask 0)
  for (let k = 0; k < 3; k++) {
    const iAx = (k + 1) % 3;
    const jAx = (k + 2) % 3;
    for (const s of [-1, 1]) {
      const kv = s * Hh[k];
      const oi = Hh[iAx] - b;
      const oj = Hh[jAx] - b;
      const ii = Math.max(oi - e, 0.001);
      const ij = Math.max(oj - e, 0.001);
      const O = (a: number, c: number) => mk(k, kv, iAx, a * oi, jAx, c * oj);
      const I = (a: number, c: number) => mk(k, kv, iAx, a * ii, jAx, c * ij);
      const sides: Array<[[number, number], [number, number]]> = [
        [[-1, -1], [1, -1]],
        [[1, -1], [1, 1]],
        [[1, 1], [-1, 1]],
        [[-1, 1], [-1, -1]],
      ];
      for (const [p0, p1] of sides) {
        tri(O(p0[0], p0[1]), O(p1[0], p1[1]), I(p1[0], p1[1]), RIM, RIM, 0);
        tri(O(p0[0], p0[1]), I(p1[0], p1[1]), I(p0[0], p0[1]), RIM, 0, 0);
      }
      tri(I(-1, -1), I(1, -1), I(1, 1), 0, 0, 0);
      tri(I(-1, -1), I(1, 1), I(-1, 1), 0, 0, 0);
    }
  }
  // 12 bevel strips (two facets each, crest mask 1.0 along the middle)
  for (let k = 0; k < 3; k++) {
    const iAx = (k + 1) % 3;
    const jAx = (k + 2) % 3;
    for (const si of [-1, 1]) {
      for (const sj of [-1, 1]) {
        const A = (t: number) => mk(k, t * (Hh[k] - b), iAx, si * Hh[iAx], jAx, sj * (Hh[jAx] - b));
        const B = (t: number) => mk(k, t * (Hh[k] - b), iAx, si * (Hh[iAx] - b), jAx, sj * Hh[jAx]);
        const M = (t: number): V3 => {
          const a = A(t);
          const c = B(t);
          return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
        };
        tri(A(-1), A(1), M(1), RIM, RIM, 1);
        tri(A(-1), M(1), M(-1), RIM, 1, 1);
        tri(M(-1), M(1), B(1), 1, 1, RIM);
        tri(M(-1), B(1), B(-1), 1, RIM, RIM);
      }
    }
  }
  // 8 corner facets
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        tri(
          [sx * Hh[0], sy * (Hh[1] - b), sz * (Hh[2] - b)],
          [sx * (Hh[0] - b), sy * Hh[1], sz * (Hh[2] - b)],
          [sx * (Hh[0] - b), sy * (Hh[1] - b), sz * Hh[2]],
          1,
          1,
          1
        );
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(mask, 1));
  geo.computeVertexNormals();
  geo.userData.triArea = new Float32Array(areas);
  geo.userData.triMask = new Float32Array(tmask);
  return geo;
}

/**
 * Baked cobblestone + basin heightfield (RGBA half-float): R = height, G = per-stone random,
 * B = stone dome (0 mortar → 1 stone interior). Also returns a cumulative height histogram so the
 * HUD can report real puddle coverage for any water level.
 */
function makeCobbleField(res: number, worldSize: number) {
  const CS = 1.35;
  const range = Math.ceil((worldSize / 2) * CS) + 2;
  const N = range * 2 + 1;
  const jx = new Float32Array(N * N);
  const jy = new Float32Array(N * N);
  const rr1 = new Float32Array(N * N);
  const rr2 = new Float32Array(N * N);
  for (let cy = -range; cy <= range; cy++) {
    for (let cx = -range; cx <= range; cx++) {
      const o = (cy + range) * N + (cx + range);
      jx[o] = 0.12 + 0.76 * hash21(cx, cy);
      jy[o] = 0.12 + 0.76 * hash21(cx + 101, cy - 57);
      rr1[o] = hash21(cx - 13, cy + 29);
      rr2[o] = hash21(cx + 55, cy + 7);
    }
  }
  const dishes: Array<[number, number, number, number]> = [
    [-2.4, 1.0, 2.3, 0.62],
    [2.9, -1.7, 2.7, 0.7],
    [0.4, 3.5, 1.9, 0.55],
    [-5.0, -3.4, 2.1, 0.6],
    [5.2, 3.1, 1.7, 0.5],
    [-0.8, -4.4, 2.0, 0.55],
  ];
  const data = new Uint16Array(res * res * 4);
  const BINS = 512;
  const hist = new Float32Array(BINS + 1);
  const toH = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < res; j++) {
    for (let i = 0; i < res; i++) {
      const wx = ((i + 0.5) / res - 0.5) * worldSize;
      const wz = ((j + 0.5) / res - 0.5) * worldSize;
      const px = wx * CS;
      const pz = wz * CS;
      const ix = Math.floor(px);
      const iy = Math.floor(pz);
      let f1 = 9;
      let f2 = 9;
      let b1 = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = ix + dx;
          const cy = iy + dy;
          const o = (cy + range) * N + (cx + range);
          const dist = Math.hypot(px - (cx + jx[o]), pz - (cy + jy[o]));
          if (dist < f1) {
            f2 = f1;
            f1 = dist;
            b1 = o;
          } else if (dist < f2) {
            f2 = dist;
          }
        }
      }
      const dome = sstepJS(0, 0.2, f2 - f1);
      const r1 = rr1[b1];
      const r2 = rr2[b1];
      const fbm =
        tileNoise(wx * 0.17 + 64, wz * 0.17 + 64, 4096) * 0.6 +
        tileNoise(wx * 0.43 + 17, wz * 0.43 + 91, 4096) * 0.3 +
        tileNoise(wx * 1.1 + 5, wz * 1.1 + 33, 4096) * 0.1;
      let dish = 0;
      for (const [cx, cz, rad, depth] of dishes) {
        const dd = (wx - cx) * (wx - cx) + (wz - cz) * (wz - cz);
        dish += depth * Math.exp(-dd / (rad * rad));
      }
      const basin = Math.min(1, Math.max(0, (fbm - 0.25) * 1.9 - dish));
      const hgt = 0.3 * dome * (0.85 + 0.15 * r2) + 0.7 * basin;
      const o = (j * res + i) * 4;
      data[o] = toH(hgt);
      data[o + 1] = toH(r1);
      data[o + 2] = toH(dome);
      data[o + 3] = toH(1);
      hist[Math.min(BINS, Math.floor(hgt * BINS))] += 1;
    }
  }
  // cumulative fraction of texels with height below bin edge
  let acc = 0;
  const cum = new Float32Array(BINS + 1);
  for (let k = 0; k <= BINS; k++) {
    cum[k] = acc / (res * res);
    acc += hist[k];
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  const below = (level: number) => cum[Math.max(0, Math.min(BINS, Math.round(level * BINS)))];
  return { tex, below };
}

// ───────────────────────── Wave 13 helpers (mip-mapping / aniso / aerial / clouds / snow) ─────────────────────────

const NOISE3_GLSL = `
  float nHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float nNoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(nHash(i), nHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(nHash(i + vec3(0.0, 1.0, 0.0)), nHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
               mix(mix(nHash(i + vec3(0.0, 0.0, 1.0)), nHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(nHash(i + vec3(0.0, 1.0, 1.0)), nHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
  }
  float nFbm(vec3 p) {
    float a = 0.5; float s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * nNoise(p); p = p * 2.03 + vec3(7.1, 3.7, 1.3); a *= 0.5; }
    return s / 0.9375;
  }
`;

const AERIAL_SKY_GLSL = `
  uniform vec3 uSunDir;
  uniform float uWarm;
  vec3 aerialSky(vec3 d) {
    float h = clamp(d.y, 0.0, 1.0);
    vec3 sunH = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
    float az = pow(max(dot(normalize(vec3(d.x, 0.0001, d.z)), sunH), 0.0), 2.0);
    float warm = uWarm * (0.35 + 0.65 * az);
    vec3 hor = mix(vec3(0.70, 0.84, 0.97), vec3(1.0, 0.80, 0.55), warm * 0.95);
    vec3 zen = vec3(0.16, 0.42, 0.85);
    vec3 c = mix(hor, zen, pow(h, 0.5));
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    c += vec3(1.0, 0.82, 0.55) * pow(sd, 10.0) * (0.25 + 0.5 * uWarm);
    c += vec3(1.0, 0.95, 0.8) * smoothstep(0.9994, 0.9999, sd) * 3.0;
    return c;
  }
`;

type PatternKind = 'check' | 'brick';
type MipLevel = { data: Uint8Array; width: number; height: number };

const MIP_FALSE_COLORS: Array<[number, number, number]> = [
  [239, 68, 68], // Mip 0 red
  [249, 115, 22], // Mip 1 orange
  [250, 204, 21], // Mip 2 yellow
  [34, 197, 94], // Mip 3 green
  [34, 211, 238], // Mip 4 cyan
  [59, 130, 246], // Mip 5+ blue
];

/** High-frequency procedural pattern (checker + fine diagonal stripes, or brick + mortar) as RGBA8. */
function genPatternPixels(kind: PatternKind, size: number): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const hash = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const cs = size / 8;
  const bh = size / 16;
  const bw = size / 4;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r: number;
      let g: number;
      let b: number;
      if (kind === 'check') {
        const cell = (Math.floor(i / cs) + Math.floor(j / cs)) & 1;
        const stripe = (i + j) % 8 < 3;
        const v = cell ? (stripe ? 150 : 242) : stripe ? 104 : 14;
        r = v * 0.96;
        g = v;
        b = v * 1.05;
      } else {
        const row = Math.floor(j / bh);
        const xs = (i + (row & 1 ? bw / 2 : 0)) % size;
        const bi = Math.floor(xs / bw);
        const lx = xs % bw;
        const ly = j % bh;
        const n = (hash(i, j) - 0.5) * 36;
        if (lx < 3 || ly < 3) {
          r = g = b = 178 + n * 0.5;
        } else {
          const sh = 0.72 + hash(bi, row) * 0.42;
          r = 170 * sh + n;
          g = 76 * sh + n * 0.6;
          b = 58 * sh + n * 0.5;
        }
      }
      const o = (j * size + i) * 4;
      data[o] = Math.max(0, Math.min(255, r));
      data[o + 1] = Math.max(0, Math.min(255, g));
      data[o + 2] = Math.max(0, Math.min(255, b));
      data[o + 3] = 255;
    }
  }
  return data;
}

/** CPU box-filtered mip chain (level 0 → 1×1). */
function buildMipChain(base: Uint8Array, size: number): MipLevel[] {
  const out: MipLevel[] = [{ data: base, width: size, height: size }];
  let w = size;
  let src = base;
  while (w > 1) {
    const nw = w >> 1;
    const dst = new Uint8Array(nw * nw * 4);
    for (let y = 0; y < nw; y++) {
      for (let x = 0; x < nw; x++) {
        for (let c = 0; c < 4; c++) {
          const a = src[((2 * y) * w + 2 * x) * 4 + c];
          const b = src[((2 * y) * w + 2 * x + 1) * 4 + c];
          const d = src[((2 * y + 1) * w + 2 * x) * 4 + c];
          const e = src[((2 * y + 1) * w + 2 * x + 1) * 4 + c];
          dst[(y * nw + x) * 4 + c] = (a + b + d + e + 2) >> 2;
        }
      }
    }
    out.push({ data: dst, width: nw, height: nw });
    src = dst;
    w = nw;
  }
  return out;
}

/** Replace each mip level with its own false colour (modulated by the level's luminance so the pattern stays legible). */
function tintMips(levels: MipLevel[]): MipLevel[] {
  return levels.map((lv, k) => {
    const col = MIP_FALSE_COLORS[Math.min(k, MIP_FALSE_COLORS.length - 1)];
    const out = new Uint8Array(lv.data.length);
    for (let o = 0; o < lv.data.length; o += 4) {
      const l = lv.data[o + 1] / 255;
      const m = 0.32 + 0.68 * l;
      out[o] = col[0] * m;
      out[o + 1] = col[1] * m;
      out[o + 2] = col[2] * m;
      out[o + 3] = 255;
    }
    return { data: out, width: lv.width, height: lv.height };
  });
}

/** 'hw' = GPU generateMipmaps + trilinear, 'none' = Nearest / no mips, 'manual' = supplied (false-colour) chain. */
function makeFilterTexture(levels: MipLevel[], mode: 'hw' | 'none' | 'manual'): THREE.DataTexture {
  const base = levels[0];
  const tex = new THREE.DataTexture(base.data, base.width, base.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 1;
  if (mode === 'none') {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.NearestFilter;
  } else if (mode === 'hw') {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  } else {
    tex.mipmaps = levels.map((l) => ({ data: l.data, width: l.width, height: l.height }));
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Layered mountain ridge: crest elevation is defined in *angular* terms so far ridges peek over near ones. */
function makeRidgeGeometry(dist: number, seed: number, baseDeg: number, ampDeg: number, camY: number): THREE.BufferGeometry {
  const NX = 150;
  const NR = 10;
  const span = dist * 1.55;
  const S = dist * 0.28 + 5;
  const pos = new Float32Array((NX + 1) * (NR + 1) * 3);
  const crestF = (u: number) => {
    const f =
      0.5 +
      0.5 * (0.55 * Math.sin(u * 5.1 + seed * 1.7) + 0.3 * Math.sin(u * 11.3 + seed * 4.1) + 0.15 * Math.sin(u * 23.7 + seed * 2.3));
    return Math.pow(Math.max(0, Math.min(1, f)), 1.25);
  };
  const baseY = -4;
  for (let r = 0; r <= NR; r++) {
    const t = (r / NR) * 2 - 1;
    const dz = t > 0 ? t * S : t * S * 0.7;
    const fall = t > 0 ? Math.pow(t, 1.15) : 0.9 * Math.pow(-t, 1.4);
    for (let c = 0; c <= NX; c++) {
      const x = (c / NX - 0.5) * 2 * span;
      const u = x / dist;
      const crestY = camY + dist * Math.tan(((baseDeg + ampDeg * crestF(u)) * Math.PI) / 180);
      const rock = Math.sin(u * 41 + t * 7 + seed) * 0.018 * (crestY - baseY) * (1 - Math.abs(t) * 0.4);
      const y = baseY + (crestY - baseY) * (1 - fall) + rock;
      const o = (r * (NX + 1) + c) * 3;
      pos[o] = x;
      pos[o + 1] = y;
      pos[o + 2] = -dist + dz;
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < NR; r++) {
    for (let c = 0; c < NX; c++) {
      const a = r * (NX + 1) + c;
      const b = a + NX + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Small HUD-style text tag drawn as a camera-facing sprite (texture + material freed by disposeObject). */
function makeTagSprite(text: string, accent: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = 'rgba(8,10,16,0.84)';
    g.fillRect(0, 0, 256, 72);
    g.strokeStyle = accent;
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, 253, 69);
    g.fillStyle = '#e8f6ff';
    g.font = 'bold 40px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 38);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
  sp.renderOrder = 10;
  return sp;
}

const SKY_GLSL = `
  uniform vec3 uSunDir;
  vec3 skyColor(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 horizon = vec3(1.0, 0.46, 0.26);
    vec3 mid = vec3(0.46, 0.2, 0.42);
    vec3 zenith = vec3(0.02, 0.05, 0.2);
    vec3 c = mix(horizon, mid, smoothstep(0.0, 0.2, h));
    c = mix(c, zenith, smoothstep(0.1, 0.85, h));
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    c += vec3(1.0, 0.5, 0.22) * pow(sd, 5.0) * 0.55;
    c += vec3(1.0, 0.78, 0.5) * smoothstep(0.9993, 0.9999, sd) * 6.0;
    return c;
  }
`;

// ───────────────────────── Wave 14 helpers (blue noise / AA / displacement / decals / foliage) ─────────────────────────

/** Display transform used by manual post passes: exposure → ACES (Narkowicz fit) → sRGB encode. */
const DISPLAY_GLSL = `
  vec3 toDisplay(vec3 c, float ex) {
    c = max(c * ex, 0.0);
    vec3 t = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
    return mix(t * 12.92, 1.055 * pow(t, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, t));
  }
`;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Real Void-and-Cluster blue noise (Ulichney 1993): returns per-pixel dither ranks in [0,1) for a
 * tileable size×size texture. Energy field = wrapped Gaussian; ranks come from repeatedly removing the
 * tightest cluster / filling the largest void.
 */
function makeBlueNoise(size = 64, sigma = 1.9): Float32Array {
  const N = size * size;
  const R = Math.ceil(sigma * 3);
  const KW = 2 * R + 1;
  const kernel = new Float32Array(KW * KW);
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) kernel[(dy + R) * KW + dx + R] = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
  }
  const energy = new Float32Array(N);
  const bits = new Uint8Array(N);
  const apply = (idx: number, sign: number) => {
    const x = idx % size;
    const y = (idx / size) | 0;
    for (let dy = -R; dy <= R; dy++) {
      const yy = (y + dy + size) % size;
      for (let dx = -R; dx <= R; dx++) energy[yy * size + ((x + dx + size) % size)] += sign * kernel[(dy + R) * KW + dx + R];
    }
  };
  const tightest = () => {
    let best = -1;
    let bv = -Infinity;
    for (let i = 0; i < N; i++) if (bits[i] === 1 && energy[i] > bv) { bv = energy[i]; best = i; }
    return best;
  };
  const largestVoid = () => {
    let best = -1;
    let bv = Infinity;
    for (let i = 0; i < N; i++) if (bits[i] === 0 && energy[i] < bv) { bv = energy[i]; best = i; }
    return best;
  };

  // Initial binary pattern (~10% ones), relaxed until the tightest cluster IS the largest void
  const rnd = mulberry32(0xb10e);
  const ones = Math.round(N * 0.1);
  for (let placed = 0; placed < ones; ) {
    const i = Math.floor(rnd() * N);
    if (bits[i] === 0) { bits[i] = 1; apply(i, 1); placed++; }
  }
  for (let guard = 0; guard < N; guard++) {
    const c = tightest();
    bits[c] = 0;
    apply(c, -1);
    const v = largestVoid();
    bits[v] = 1;
    apply(v, 1);
    if (v === c) break;
  }
  const initBits = bits.slice();
  const initEnergy = energy.slice();
  const rank = new Float32Array(N);

  // Phase 1: strip ones from the tightest cluster, ranks ones-1 … 0
  for (let r = ones - 1; r >= 0; r--) {
    const c = tightest();
    bits[c] = 0;
    apply(c, -1);
    rank[c] = r;
  }
  // Phase 2/3: restore, then fill the largest voids, ranks ones … N-1
  bits.set(initBits);
  energy.set(initEnergy);
  for (let r = ones; r < N; r++) {
    const v = largestVoid();
    bits[v] = 1;
    apply(v, 1);
    rank[v] = r;
  }
  for (let i = 0; i < N; i++) rank[i] /= N;
  return rank;
}

function makeScalarTexture(values: Float32Array, size: number): THREE.DataTexture {
  const tex = new THREE.DataTexture(values, size, size, THREE.RedFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Simulates quantising a smooth ramp and returns the RMS *low-frequency* (4×4 box-blurred) error as % of full range. */
function measureBandingError(bits: number, strength: number, noise: Float32Array | null, nSize: number): number {
  const W = 192;
  const H = 32;
  const levels = Math.pow(2, bits) - 1;
  const err = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ideal = (x / (W - 1)) * levels;
      const n = noise ? (noise[(y % nSize) * nSize + (x % nSize)] - 0.5) * strength + 0.5 : 0.5;
      err[y * W + x] = Math.floor(ideal + n) - ideal;
    }
  }
  let sum = 0;
  let cnt = 0;
  for (let y = 0; y + 4 <= H; y += 4) {
    for (let x = 0; x + 4 <= W; x += 1) {
      let a = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) a += err[(y + j) * W + Math.min(W - 1, x + i)];
      a /= 16;
      sum += a * a;
      cnt++;
    }
  }
  return (Math.sqrt(sum / Math.max(1, cnt)) / levels) * 100;
}

// ── Displacement heightfields ──
function pHash(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
/** Value noise that wraps with integer period px/py (so the heightfield tiles around a sphere's seam). */
function pNoise(x: number, y: number, px: number, py: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const w = (i: number, j: number) => pHash(((i % px) + px) % px, ((j % py) + py) % py, seed);
  const a = w(x0, y0) + (w(x0 + 1, y0) - w(x0, y0)) * sx;
  const b = w(x0, y0 + 1) + (w(x0 + 1, y0 + 1) - w(x0, y0 + 1)) * sx;
  return a + (b - a) * sy;
}

function makeCragHeight(size: number, kind: 'rock' | 'slab'): Float32Array {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let amp = 0.55;
      let sum = 0;
      let norm = 0;
      for (let o = 0; o < 5; o++) {
        const f = 3 * Math.pow(2, o);
        const n = pNoise(u * f, v * f, f, f, 11 + o * 7 + (kind === 'slab' ? 50 : 0));
        const ridge = Math.pow(1 - Math.abs(2 * n - 1), 1.6);
        sum += ridge * amp;
        norm += amp;
        amp *= 0.5;
      }
      let val = sum / norm;
      if (kind === 'rock') {
        // Poles collapse to a point — keep their height constant so the mesh doesn't tear
        const pole = Math.min(1, v / 0.1) * Math.min(1, (1 - v) / 0.1);
        val = 0.45 + (val - 0.45) * pole;
      } else {
        // Carved relief: recessed square panel + ring grooves + cross
        const dx = Math.abs(u - 0.5);
        const dy = Math.abs(v - 0.5);
        const panel = 1 - Math.min(1, Math.max(0, (Math.max(dx, dy) - 0.33) / 0.025));
        const r = Math.hypot(u - 0.5, v - 0.5);
        const ring = Math.max(1 - Math.abs(r - 0.2) / 0.018, 1 - Math.abs(r - 0.1) / 0.018, 0);
        const cross = Math.max(1 - Math.min(dx, dy) / 0.015, 0) * (Math.max(dx, dy) < 0.3 ? 1 : 0);
        val = val * 0.55 + 0.35 - panel * 0.28 * (1 - 0.3 * val) - Math.max(ring, cross) * 0.32;
      }
      h[y * size + x] = Math.max(0, Math.min(1, val));
    }
  }
  return h;
}

function heightToTextures(h: Float32Array, size: number, normalStrength: number) {
  const hd = new Uint8Array(size * size * 4);
  const nd = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => h[Math.max(0, Math.min(size - 1, y)) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const v = Math.round(h[y * size + x] * 255);
      hd[i] = hd[i + 1] = hd[i + 2] = v;
      hd[i + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * normalStrength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * normalStrength;
      const l = Math.hypot(dx, dy, 1);
      nd[i] = Math.round((-dx / l * 0.5 + 0.5) * 255);
      nd[i + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255);
      nd[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255);
      nd[i + 3] = 255;
    }
  }
  const mk = (data: Uint8Array) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  };
  return { height: mk(hd), normal: mk(nd) };
}

// ── Decal textures (procedural canvases) ──
function makeDecalTexture(kind: 'crater' | 'stencil' | 'crack'): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const rnd = mulberry32(kind === 'crater' ? 7 : kind === 'stencil' ? 21 : 33);
  g.clearRect(0, 0, S, S);
  if (kind === 'crater') {
    // Soot halo
    const halo = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
    halo.addColorStop(0, 'rgba(8,6,5,0.97)');
    halo.addColorStop(0.45, 'rgba(14,10,8,0.88)');
    halo.addColorStop(0.75, 'rgba(30,22,16,0.4)');
    halo.addColorStop(1, 'rgba(30,22,16,0)');
    g.fillStyle = halo;
    g.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2;
      const r = S * 0.46 * (0.82 + rnd() * 0.18);
      g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    // Radial blast streaks
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2;
      const r0 = 40 + rnd() * 50;
      const r1 = r0 + 60 + rnd() * 130;
      g.strokeStyle = `rgba(5,4,3,${0.25 + rnd() * 0.35})`;
      g.lineWidth = 1 + rnd() * 4;
      g.beginPath();
      g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
      g.lineTo(S / 2 + Math.cos(a) * r1, S / 2 + Math.sin(a) * r1);
      g.stroke();
    }
    // Glowing ember rim
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(255,110,30,0.65)';
    g.beginPath();
    for (let i = 0; i <= 80; i++) {
      const a = (i / 80) * Math.PI * 2;
      const r = 62 + rnd() * 14;
      g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    }
    g.closePath();
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.95)';
    g.beginPath();
    g.arc(S / 2, S / 2, 52, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'stencil') {
    g.fillStyle = 'rgba(250,204,21,0.96)';
    g.fillRect(52, 52, S - 104, 18);
    g.fillRect(52, S - 70, S - 104, 18);
    g.fillRect(52, 52, 18, S - 104);
    g.fillRect(S - 70, 52, 18, S - 104);
    // Chevrons
    g.lineWidth = 26;
    g.strokeStyle = 'rgba(250,204,21,0.96)';
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(150, 250 - i * 56);
      g.lineTo(S / 2, 190 - i * 56);
      g.lineTo(S - 150, 250 - i * 56);
      g.stroke();
    }
    g.fillStyle = 'rgba(250,204,21,0.96)';
    g.font = 'bold 120px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('A-07', S / 2, 372);
    // Distress: erase random flecks so the paint looks chipped
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${0.4 + rnd() * 0.6})`;
      g.beginPath();
      g.arc(rnd() * S, rnd() * S, 1 + rnd() * 4, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  } else {
    const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      if (depth > 5 || len < 8) return;
      const segs = 5;
      let px = x;
      let py = y;
      for (let s = 0; s < segs; s++) {
        a += (rnd() - 0.5) * 0.7;
        const nx = px + Math.cos(a) * (len / segs);
        const ny = py + Math.sin(a) * (len / segs);
        g.strokeStyle = 'rgba(235,235,240,0.35)';
        g.lineWidth = w + 3;
        g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        g.strokeStyle = 'rgba(8,8,12,0.95)';
        g.lineWidth = w;
        g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        px = nx; py = ny;
        if (rnd() < 0.35) branch(px, py, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), len * 0.55, w * 0.65, depth + 1);
      }
      branch(px, py, a, len * 0.5, w * 0.6, depth + 1);
    };
    const n = 11;
    for (let i = 0; i < n; i++) branch(S / 2, S / 2, (i / n) * Math.PI * 2 + rnd() * 0.3, 120 + rnd() * 90, 9, 0);
    g.fillStyle = 'rgba(10,10,14,0.92)';
    g.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 22 + rnd() * 18;
      g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ── Foliage geometry ──
interface LeafSpec {
  base: THREE.Vector3;
  dir: THREE.Vector3;
  up: THREE.Vector3;
  len: number;
  width: number;
  curl: number;
  seed: number;
  occ: number;
}

function buildLeafGeometry(specs: LeafSpec[], segU: number, segV: number): THREE.BufferGeometry {
  const vertsPer = (segU + 1) * (segV + 1);
  const pos = new Float32Array(specs.length * vertsPer * 3);
  const uv = new Float32Array(specs.length * vertsPer * 2);
  const vr = new Float32Array(specs.length * vertsPer * 2);
  const idx: number[] = [];
  const f = new THREE.Vector3();
  const s = new THREE.Vector3();
  const n = new THREE.Vector3();
  specs.forEach((sp, li) => {
    f.copy(sp.dir).normalize();
    s.crossVectors(f, sp.up);
    if (s.lengthSq() < 1e-6) s.set(1, 0, 0);
    s.normalize();
    n.crossVectors(s, f).normalize();
    const o = li * vertsPer;
    for (let j = 0; j <= segV; j++) {
      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const v = j / segV;
        const side = (u - 0.5) * sp.width;
        const arch = -sp.curl * sp.len * v * v;
        const cup = side * side * 0.9;
        const k = o + j * (segU + 1) + i;
        pos[k * 3] = sp.base.x + f.x * v * sp.len + s.x * side + n.x * (arch + cup);
        pos[k * 3 + 1] = sp.base.y + f.y * v * sp.len + s.y * side + n.y * (arch + cup);
        pos[k * 3 + 2] = sp.base.z + f.z * v * sp.len + s.z * side + n.z * (arch + cup);
        uv[k * 2] = u;
        uv[k * 2 + 1] = v;
        vr[k * 2] = sp.seed;
        vr[k * 2 + 1] = sp.occ;
      }
    }
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = o + j * (segU + 1) + i;
        const b = a + 1;
        const c = a + segU + 1;
        const d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aVar', new THREE.BufferAttribute(vr, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Orbit camera placement that clamps yaw around +Z (and optionally pitch) and looks at a custom centre. */
function makeClampedPlacer(
  camera: THREE.PerspectiveCamera,
  orbit: { theta: number; phi: number; radius: number; targetY: number },
  center: THREE.Vector3,
  thetaRange: number,
  maxPhi = 1.48
) {
  return () => {
    orbit.theta = Math.max(Math.PI / 2 - thetaRange, Math.min(Math.PI / 2 + thetaRange, orbit.theta));
    orbit.phi = Math.min(orbit.phi, maxPhi);
    camera.position.set(
      center.x + Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
      center.y + Math.cos(orbit.phi) * orbit.radius,
      center.z + Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
    );
    camera.lookAt(center);
  };
}

/** Free-form canvas panel for the screen-space overlay pass (texture freed by disposeObject). */
function createCanvasPanel(width: number, height: number, pxW: number, pxH: number) {
  const canvas = document.createElement('canvas');
  canvas.width = pxW;
  canvas.height = pxH;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false })
  );
  return { mesh, ctx, canvas, tex };
}

/** Camera-following inverted sky sphere drawn behind everything (depth-free). */
function createSkyDome(uniforms: Record<string, THREE.IUniform>, fragmentShader: string): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
      }
    `,
    fragmentShader,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), mat);
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  return dome;
}

export const Diorama3DStage: React.FC<Diorama3DStageProps> = ({
  conceptId,
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ enabled, params, xray, onReadout });
  propsRef.current = { enabled, params, xray, onReadout };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090d);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);

    const registered = getRegisteredDiorama3DScene(conceptId);

    // Drag-to-orbit camera state
    const orbit = {
      theta: registered?.orbit?.theta ?? 0.65,
      phi: registered?.orbit?.phi ?? 1.08,
      radius: registered?.orbit?.radius ?? SCENE_ORBIT[conceptId]?.radius ?? 7.8,
      targetY: registered?.orbit?.targetY ?? SCENE_ORBIT[conceptId]?.targetY ?? 1.0,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    const onPointerDown = (e: PointerEvent) => {
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbit.dragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.theta -= dx * 0.008;
      orbit.phi = Math.max(0.32, Math.min(1.48, orbit.phi - dy * 0.007));
    };
    const onPointerUp = (e: PointerEvent) => {
      orbit.dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Base lighting + studio environment
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(0xdce6ff, 0x1b1a22, 0.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const d = 7;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    // Subtle ground grid helper for spatial reference
    const floorGrid = new THREE.GridHelper(24, 24, 0x2c2c38, 0x181820);
    floorGrid.position.y = 0.01;
    scene.add(floorGrid);

    // Per-concept scene setup & tick hook
    let updateScene: (time: number, dt: number) => string = () => '3D READY';

    // Optional screen-space overlay pass (post effects / X-Ray plots) drawn after the 3D scene
    let overlayScene: THREE.Scene | null = null;
    let layoutOverlay: (aspect: number) => void = () => {};
    const overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);

    // Optional full post-processing pipeline (replaces the direct scene render) + camera override
    let renderFrame: (() => void) | null = null;
    let resizePost: (pw: number, ph: number) => void = () => {};
    let disposePost: () => void = () => {};
    let disposeExtra: () => void = () => {};
    let autoOrbit = true;
    let placeCamera: (() => void) | null = null;
    const postSize = new THREE.Vector2(0, 0);

    if (registered) {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      const hooks = registered.setup({
        scene,
        camera,
        renderer,
        hemi,
        keyLight,
        floorGrid,
        envTex,
        orbit,
        overlayCam,
        getState: () => ({
          enabled: propsRef.current.enabled,
          params: propsRef.current.params,
          xray: propsRef.current.xray,
        }),
      });
      updateScene = hooks.update;
      if (hooks.renderFrame) renderFrame = hooks.renderFrame;
      if (hooks.resizePost) resizePost = hooks.resizePost;
      if (hooks.dispose) disposeExtra = hooks.dispose;
      if (hooks.overlayScene !== undefined) overlayScene = hooks.overlayScene;
      if (hooks.layoutOverlay) layoutOverlay = hooks.layoutOverlay;
      if (hooks.autoOrbit !== undefined) autoOrbit = hooks.autoOrbit;
      if (hooks.placeCamera) placeCamera = hooks.placeCamera;
    } else if (conceptId === 'pbr-physically-based-rendering') {
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.9, 0.4, 32),
        new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.75, metalness: 0.1 })
      );
      plinth.position.y = 0.2;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const pbrMat = new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        roughness: 0.25,
        metalness: 0.85,
        envMapIntensity: 1.4,
      });
      const legacyMat = new THREE.MeshLambertMaterial({ color: 0xf5b82e });

      const knot: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
        new THREE.TorusKnotGeometry(1.05, 0.34, 128, 28),
        pbrMat
      );
      knot.position.set(-0.3, 1.9, 0);
      knot.castShadow = true;
      scene.add(knot);

      const orb: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 48, 32),
        pbrMat
      );
      orb.position.set(1.75, 1.15, 0.6);
      orb.castShadow = true;
      scene.add(orb);

      const wireMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.25 });
      const knotWire = new THREE.Mesh(knot.geometry, wireMat);
      knot.add(knotWire);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const r = p.roughness ?? 0.25;
        const m = p.metalness ?? 0.85;
        pbrMat.roughness = r;
        pbrMat.metalness = m;
        knot.material = on ? pbrMat : legacyMat;
        orb.material = on ? pbrMat : legacyMat;
        scene.environment = on ? envTex : null;
        knotWire.visible = xOn;
        knot.rotation.y = t * 0.45;
        knot.rotation.x = Math.sin(t * 0.35) * 0.25;
        return on ? `R ${r.toFixed(2)} · M ${m.toFixed(2)}` : 'LEGACY LAMBERT';
      };
    } else if (conceptId === 'shadow-maps') {
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(11, 0.3, 11),
        new THREE.MeshStandardMaterial({ color: 0x20202a, roughness: 0.85, metalness: 0.05 })
      );
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      scene.add(floor);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3dc, roughness: 0.7, metalness: 0.08 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.35, metalness: 0.3 });

      const pillarPositions: Array<[number, number, number, number]> = [
        [-2.2, 2.8, -1.6, 0.75],
        [-2.2, 2.8, 1.4, 0.75],
        [1.8, 3.6, -1.2, 0.9],
        [0.4, 1.6, 2.0, 0.85],
      ];
      for (const [x, h, z, w] of pillarPositions) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), stoneMat);
        col.position.set(x, h / 2, z);
        col.castShadow = true;
        col.receiveShadow = true;
        scene.add(col);
      }

      // Floating bridge arch
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 1.0), accentMat);
      bridge.position.set(-0.2, 2.9, -1.4);
      bridge.castShadow = true;
      bridge.receiveShadow = true;
      scene.add(bridge);

      const floater = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), accentMat);
      floater.position.set(0.2, 1.8, 0.4);
      floater.castShadow = true;
      scene.add(floater);

      const sunHelper = new THREE.CameraHelper(keyLight.shadow.camera);
      scene.add(sunHelper);

      const sunSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xf5b82e })
      );
      scene.add(sunSphere);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const deg = p.sunAngle ?? 55;
        const rad = (deg * Math.PI) / 180;
        const dist = 9;
        keyLight.position.set(Math.cos(rad) * dist, Math.max(1.8, Math.sin(rad) * dist), 3.5);
        sunSphere.position.copy(keyLight.position).multiplyScalar(0.68);
        keyLight.castShadow = on;
        sunHelper.visible = xOn;
        sunHelper.update();
        floater.position.y = 1.8 + Math.sin(t * 1.8) * 0.35;
        floater.rotation.y = t * 0.9;
        return on ? `SUN ${deg}° · PCF SOFT` : 'SHADOWS OFF';
      };
    } else if (conceptId === 'fresnel') {
      const uniforms = {
        uPower: { value: 2.75 },
        uIntensity: { value: 1.3 },
        uEnabled: { value: 1.0 },
        uXray: { value: 0.0 },
        uBaseColor: { value: new THREE.Color(0x1b1726) },
        uRimColor: { value: new THREE.Color(0xec4899) },
      };

      const fresnelMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 vNormalW;
          varying vec3 vPosW;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vPosW = worldPos.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform float uPower;
          uniform float uIntensity;
          uniform float uEnabled;
          uniform float uXray;
          uniform vec3 uBaseColor;
          uniform vec3 uRimColor;
          varying vec3 vNormalW;
          varying vec3 vPosW;
          void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(cameraPosition - vPosW);
            float ndotv = max(dot(N, V), 0.0);
            float fres = pow(1.0 - ndotv, uPower);

            if (uXray > 0.5 && uEnabled > 0.5) {
              gl_FragColor = vec4(vec3(fres), 1.0);
              return;
            }

            vec3 L = normalize(vec3(0.5, 0.8, 0.4));
            float diff = max(dot(N, L), 0.0) * 0.45 + 0.25;
            vec3 col = uBaseColor * diff;
            if (uEnabled > 0.5) {
              col += uRimColor * fres * uIntensity;
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });

      const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 2), fresnelMat);
      crystal.position.y = 1.9;
      scene.add(crystal);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 24, 64), fresnelMat);
      ring.position.y = 1.9;
      scene.add(ring);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const pow = p.power ?? 2.75;
        const inten = p.intensity ?? 1.3;
        uniforms.uPower.value = pow;
        uniforms.uIntensity.value = inten;
        uniforms.uEnabled.value = on ? 1.0 : 0.0;
        uniforms.uXray.value = xOn ? 1.0 : 0.0;
        crystal.rotation.y = t * 0.4;
        ring.rotation.x = Math.PI * 0.35 + Math.sin(t * 0.7) * 0.25;
        ring.rotation.y = -t * 0.55;
        return on ? `POW ${pow.toFixed(2)} · ${inten.toFixed(1)}×` : 'FLAT DIFFUSE';
      };
    } else if (conceptId === 'height-fog') {
      const fogColor = new THREE.Color(0x101826);
      scene.background = fogColor;
      const fog = new THREE.FogExp2(fogColor.getHex(), 0.06);

      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2a3242, roughness: 0.85, metalness: 0.1 });
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      // Generate a dramatic receding canyon of monolith pillars
      for (let i = 0; i < 28; i++) {
        const ringIdx = Math.floor(i / 4);
        const angle = (i % 4) * (Math.PI / 2) + ringIdx * 0.52;
        const dist = 3.2 + ringIdx * 2.9;
        const h = 2.4 + ((i * 19) % 7) * 0.9;
        const w = 0.85 + (i % 3) * 0.35;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), pillarMat);
        mesh.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist);
        scene.add(mesh);

        if (i % 3 === 0) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.15, w * 0.9), beaconMat);
          cap.position.set(mesh.position.x, h + 0.1, mesh.position.z);
          scene.add(cap);
        }
      }

      // Low-lying height-fog mist strata hovering near the canyon floor
      const darkBg = new THREE.Color(0x09090d);
      const mistPlanes: THREE.Mesh[] = [];
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      for (const y of [0.35, 0.9, 1.55]) {
        const plane = new THREE.Mesh(new THREE.CircleGeometry(22, 32), mistMat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = y;
        scene.add(plane);
        mistPlanes.push(plane);
      }

      // X-Ray depth rings on floor
      const depthRings = new THREE.Group();
      for (const r of [4, 8, 12, 16]) {
        const ringGeo = new THREE.RingGeometry(r - 0.05, r + 0.05, 48);
        const ringMesh = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
        );
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.y = 0.04;
        depthRings.add(ringMesh);
      }
      scene.add(depthRings);

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const density = p.density ?? 0.06;
        fog.density = density;
        scene.fog = on ? fog : null;
        scene.background = on ? fogColor : darkBg;
        mistMat.opacity = on ? Math.min(0.16, density * 1.4) : 0;
        for (const mp of mistPlanes) mp.visible = on;
        depthRings.visible = xOn;
        return on ? `FOG ${Math.round(density * 1000)}%` : 'NO FOG (FLAT)';
      };
    } else if (conceptId === 'wind-animation-trunk-branch-leaf') {
      // Floating turf island
      const island = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 3.2, 0.5, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e2620, roughness: 0.9 })
      );
      island.position.y = -0.25;
      island.receiveShadow = true;
      scene.add(island);

      const turfTop = new THREE.Mesh(
        new THREE.CylinderGeometry(3.85, 3.85, 0.12, 24),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 })
      );
      turfTop.position.y = 0.04;
      turfTop.receiveShadow = true;
      scene.add(turfTop);

      // 5 multi-tiered low-poly pines
      interface TreeRig {
        root: THREE.Group;
        top: THREE.Group;
        x: number;
        z: number;
      }
      const trees: TreeRig[] = [];
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
      const leafHiMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.7 });

      const treeCoords: Array<[number, number, number]> = [
        [-1.6, -0.9, 1.15],
        [1.5, -1.2, 1.0],
        [0.0, -0.2, 1.3],
        [-1.2, 1.4, 0.9],
        [1.7, 1.1, 1.05],
      ];

      for (const [x, z, scale] of treeCoords) {
        const root = new THREE.Group();
        root.position.set(x, 0.08, z);
        root.scale.setScalar(scale);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.0, 6), trunkMat);
        trunk.position.y = 0.5;
        trunk.castShadow = true;
        root.add(trunk);

        const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 7), leafMat);
        tier1.position.y = 1.25;
        tier1.castShadow = true;
        root.add(tier1);

        const top = new THREE.Group();
        top.position.y = 1.6;
        const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.95, 7), leafHiMat);
        tier2.position.y = 0.35;
        tier2.castShadow = true;
        top.add(tier2);
        root.add(top);

        scene.add(root);
        trees.push({ root, top, x, z });
      }

      // 72 individual grass blades across the island
      const blades: Array<{ mesh: THREE.Mesh; x: number; z: number }> = [];
      const bladeGeo = new THREE.ConeGeometry(0.045, 0.42, 3);
      bladeGeo.translate(0, 0.21, 0);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.8 });

      for (let i = 0; i < 72; i++) {
        const a = i * 2.39996;
        const r = 0.4 + Math.sqrt(i / 72) * 3.1;
        const bx = Math.cos(a) * r;
        const bz = Math.sin(a) * r;
        const mesh = new THREE.Mesh(bladeGeo, bladeMat);
        mesh.position.set(bx, 0.08, bz);
        mesh.rotation.y = a;
        scene.add(mesh);
        blades.push({ mesh, x: bx, z: bz });
      }

      // X-Ray wind ribbons
      const windLines = new THREE.Group();
      for (let i = -2; i <= 2; i++) {
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.03, 0.03),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
        );
        line.position.set(0, 1.3 + (i % 2) * 0.6, i * 1.1);
        windLines.add(line);
      }
      scene.add(windLines);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const str = on ? (p.strength ?? 1.2) : 0;
        const spd = p.speed ?? 1.75;

        for (const tr of trees) {
          const phase = tr.x * 0.7 + tr.z * 0.4;
          const gust = Math.sin(t * spd * 1.3 - phase) * 0.09 * str;
          const secondary = Math.sin(t * spd * 2.6 - phase + 0.8) * 0.11 * str;
          tr.root.rotation.z = -gust;
          tr.top.rotation.z = -secondary;
        }

        for (const b of blades) {
          const wave = Math.sin(t * spd * 2.8 - b.x * 1.1 - b.z * 0.5);
          b.mesh.rotation.z = -(0.12 + wave * 0.28) * str;
        }

        windLines.visible = xOn && on;
        if (windLines.visible) {
          windLines.children.forEach((child, idx) => {
            child.position.x = ((t * spd * 2.5 + idx * 1.7) % 8) - 4;
          });
        }

        return on ? `FORCE ${str.toFixed(1)}× · ${spd.toFixed(1)}Hz` : 'STATIC (FROZEN)';
      };
    } else if (conceptId === 'linear-colour-space') {
      renderer.toneMapping = THREE.NoToneMapping;
      scene.environment = null;
      scene.background = new THREE.Color(0x0b0b10);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;

      // Shared uniforms: both modes use identical lights, albedo and attenuation — only the colour-space handling differs
      const shared = {
        uPosA: { value: new THREE.Vector3() },
        uPosB: { value: new THREE.Vector3() },
        uColA: { value: srgbVec(0xffa347) },
        uColB: { value: srgbVec(0x5a9dff) },
        uIntensity: { value: 1.0 },
        uLinear: { value: 1.0 },
        uXray: { value: 0.0 },
      };
      const lightVert = `
        varying vec3 vN;
        varying vec3 vP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;
      const lightFrag = `
        uniform vec3 uPosA, uPosB, uColA, uColB, uAlbedo;
        uniform float uIntensity, uLinear, uXray;
        varying vec3 vN;
        varying vec3 vP;

        vec3 toLinear(vec3 c) {
          return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
        }
        vec3 toSrgb(vec3 c) {
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
        }
        // Lambert * inverse-square-style attenuation, returned as a scalar irradiance
        float irradiance(vec3 pos, vec3 N) {
          vec3 d = pos - vP;
          float r2 = dot(d, d);
          float ndl = max(dot(N, d * inversesqrt(r2)), 0.0);
          return uIntensity * 9.0 / (r2 + 2.0) * ndl;
        }
        void main() {
          vec3 N = normalize(vN);
          float eA = irradiance(uPosA, N);
          float eB = irradiance(uPosB, N);
          vec3 rad;
          vec3 outCol;
          if (uLinear > 0.5) {
            // Correct: decode sRGB -> linear, light in linear, encode once at the end
            vec3 alb = toLinear(uAlbedo);
            rad = alb * (toLinear(uColA) * eA + toLinear(uColB) * eB) + alb * 0.02;
            outCol = toSrgb(clamp(rad, 0.0, 1.0));
          } else {
            // Naive: do lighting math directly on gamma-encoded values and display them as-is
            rad = uAlbedo * (uColA * eA + uColB * eB) + uAlbedo * 0.02;
            outCol = clamp(rad, 0.0, 1.0);
          }
          if (uXray > 0.5) {
            float lum = dot(rad, vec3(0.2126, 0.7152, 0.0722));
            float v = clamp(lum, 0.0, 1.0);
            float f = fract(v * 10.0);
            float line = 1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f));
            vec3 xr = mix(vec3(v) * 0.55, vec3(0.98, 0.8, 0.08), line);
            if (max(rad.r, max(rad.g, rad.b)) > 1.0) xr = mix(xr, vec3(1.0, 0.0, 0.4), 0.6);
            outCol = xr;
          }
          gl_FragColor = vec4(outCol, 1.0);
        }
      `;
      const makeLitMat = (albedoHex: number) =>
        new THREE.ShaderMaterial({
          uniforms: { ...shared, uAlbedo: { value: srgbVec(albedoHex) } },
          vertexShader: lightVert,
          fragmentShader: lightFrag,
        });

      const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), makeLitMat(0x8a8a94));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const sphereGeo = new THREE.SphereGeometry(1, 64, 48);
      [
        { x: -2.5, hex: 0xd9695a },
        { x: 0, hex: 0xc8c8c8 },
        { x: 2.5, hex: 0x4fb0a8 },
      ].forEach(({ x, hex }) => {
        const m = new THREE.Mesh(sphereGeo, makeLitMat(hex));
        m.position.set(x, 1, 0);
        scene.add(m);
      });

      const markerA = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffa347 }));
      const markerB = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5a9dff }));
      scene.add(markerA, markerB);

      // X-Ray: half-power falloff rings projected on the floor under each light
      const ringGeo = new THREE.RingGeometry(0.97, 1, 96);
      const ringA = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffa347, side: THREE.DoubleSide }));
      const ringB = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x5a9dff, side: THREE.DoubleSide }));
      for (const r of [ringA, ringB]) {
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.02;
        scene.add(r);
      }

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const inten = p.intensity ?? 1.0;
        const a = t * 0.3;
        shared.uPosA.value.set(Math.cos(a) * 4.2, 2.6, Math.sin(a) * 3.2 + 1.2);
        shared.uPosB.value.set(Math.cos(a + Math.PI) * 4.2, 1.8, Math.sin(a + Math.PI) * 3.2 + 1.2);
        shared.uIntensity.value = inten;
        shared.uLinear.value = on ? 1.0 : 0.0;
        shared.uXray.value = xOn ? 1.0 : 0.0;
        markerA.position.copy(shared.uPosA.value);
        markerB.position.copy(shared.uPosB.value);

        // Radius on the floor where attenuation 9·I/(r²+2) drops to 0.5 (r² = 18·I − 2)
        const r2 = 18 * inten - 2;
        const place = (ring: THREE.Mesh, pos: THREE.Vector3) => {
          const rr = Math.sqrt(Math.max(0.01, r2 - pos.y * pos.y));
          ring.scale.set(rr, rr, 1);
          ring.position.x = pos.x;
          ring.position.z = pos.z;
          ring.visible = xOn;
        };
        place(ringA, shared.uPosA.value);
        place(ringB, shared.uPosB.value);

        // 18% light reflected: what the monitor should show vs what each pipeline shows
        const shown = on ? Math.round(srgbEncode(0.18) * 255) : Math.round(0.18 * 255);
        return on
          ? `LINEAR ✓ · 18% → ${shown}/255 · ${inten.toFixed(1)}×`
          : `GAMMA MATH ✗ · 18% → ${shown}/255 (−${Math.round((1 - shown / Math.round(srgbEncode(0.18) * 255)) * 100)}%) · ${inten.toFixed(1)}×`;
      };
    } else if (conceptId === 'tone-mapping-aces-agx') {
      scene.environment = null;
      scene.background = new THREE.Color(0x020204);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;

      // Dark chamber (room box viewed from inside)
      const chamber = new THREE.Mesh(
        new THREE.BoxGeometry(22, 12, 22),
        new THREE.MeshStandardMaterial({ color: 0x16161f, roughness: 0.85, metalness: 0.0, side: THREE.BackSide })
      );
      chamber.position.y = 6;
      scene.add(chamber);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(2.7, 3.0, 0.35, 48),
        new THREE.MeshStandardMaterial({ color: 0x15151d, roughness: 0.25, metalness: 0.2 })
      );
      plinth.position.y = 0.175;
      scene.add(plinth);

      // HDR emissive crystals: emissive colour × emissiveIntensity routinely exceeds 1.0
      const crystalDefs = [
        { hex: 0x00e5ff, inten: 3.5, x: -2.1, z: 0.9, h: 1.7 },
        { hex: 0xff2bd6, inten: 4.0, x: 2.0, z: 0.9, h: 1.5 },
        { hex: 0xff7a18, inten: 6.0, x: 0.0, z: -0.2, h: 2.4 },
        { hex: 0x7dff3a, inten: 3.0, x: -1.2, z: -1.6, h: 1.3 },
        { hex: 0x7a5cff, inten: 5.0, x: 1.4, z: -1.7, h: 1.6 },
      ];
      const crystalGeo = new THREE.OctahedronGeometry(0.62, 0);
      const crystals = crystalDefs.map((d) => {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x222230,
          roughness: 0.2,
          metalness: 0.1,
          emissive: new THREE.Color(d.hex),
          emissiveIntensity: d.inten,
        });
        const m = new THREE.Mesh(crystalGeo, mat);
        m.scale.set(1, d.h / 1.1, 1);
        m.position.set(d.x, 0.35 + d.h * 0.62 * 0.9, d.z);
        scene.add(m);
        return { mesh: m, mat, base: d.inten, baseY: m.position.y };
      });

      // Coloured splash lights so the glow actually lights the room
      const splash = [
        { hex: 0x00e5ff, pos: [-2.4, 1.6, 1.6] as const, base: 14 },
        { hex: 0xff2bd6, pos: [2.4, 1.5, 1.6] as const, base: 14 },
        { hex: 0xff7a18, pos: [0, 3.4, 0.4] as const, base: 22 },
      ].map((d) => {
        const l = new THREE.PointLight(d.hex, d.base, 0, 2);
        l.position.set(d.pos[0], d.pos[1], d.pos[2]);
        scene.add(l);
        return { light: l, base: d.base };
      });

      // Bright warm key light + visible HDR lamp orb
      const keyBase = 130;
      const keyPoint = new THREE.PointLight(0xfff0d8, keyBase, 0, 2);
      keyPoint.position.set(2.6, 6.2, 3.4);
      scene.add(keyPoint);
      const orbBase = new THREE.Color().setRGB(6, 5.2, 3.6);
      const orbMat = new THREE.MeshBasicMaterial({ color: orbBase.clone() });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), orbMat);
      orb.position.copy(keyPoint.position);
      scene.add(orb);

      // Brightness ladder: 8 cubes of the same orange, each one stop (2×) brighter than the last
      const ladder: Array<{ mat: THREE.MeshBasicMaterial; value: number }> = [];
      const ladderBase = new THREE.Color(0xff8a3a);
      const cubeGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
      for (let i = 0; i < 8; i++) {
        const value = 0.25 * Math.pow(2, i);
        const mat = new THREE.MeshBasicMaterial({ color: ladderBase.clone().multiplyScalar(value) });
        const cube = new THREE.Mesh(cubeGeo, mat);
        const ang = (i / 8) * Math.PI * 2;
        cube.position.set(Math.cos(ang) * 4.6, 0.3, Math.sin(ang) * 4.6);
        scene.add(cube);
        ladder.push({ mat, value });
      }

      // X-Ray overlay: transfer-curve plot (scene radiance -> display value)
      const PLOT_MAX = 8;
      const N = 64;
      overlayScene = new THREE.Scene();
      const plot = new THREE.Group();
      overlayScene.add(plot);
      const mk = <T extends THREE.Material>(m: T) => {
        m.toneMapped = false;
        return m;
      };
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, 0.84),
        mk(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.72, depthTest: false }))
      );
      panel.position.set(0.5, 0.35, -0.01);
      plot.add(panel);
      const mkLine = (pts: number[], hex: number) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
        const l = new THREE.Line(g, mk(new THREE.LineBasicMaterial({ color: hex, depthTest: false })));
        plot.add(l);
        return l;
      };
      // axes + clip level (display = 1.0) + HDR "1.0" scene-value marker
      mkLine([0, 0, 0, 1, 0, 0], 0x71717a);
      mkLine([0, 0, 0, 0, 0.7, 0], 0x71717a);
      mkLine([0, 0.7, 0, 1, 0.7, 0], 0x3f3f46);
      mkLine([1 / PLOT_MAX, 0, 0, 1 / PLOT_MAX, 0.7, 0], 0x3f3f46);
      const clipLine = mkLine(new Array((N + 1) * 3).fill(0), 0xff5a5a);
      const acesLine = mkLine(new Array((N + 1) * 3).fill(0), 0x818cf8);
      const dotClip = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), mk(new THREE.MeshBasicMaterial({ color: 0xff5a5a, depthTest: false })));
      const dotAces = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), mk(new THREE.MeshBasicMaterial({ color: 0x818cf8, depthTest: false })));
      plot.add(dotClip, dotAces);

      layoutOverlay = (aspect) => {
        const s = Math.min(1, aspect / 1.5) * 0.62;
        plot.scale.setScalar(s);
        plot.position.set(aspect - 1.06 * s - 0.04, 0.9 - 0.8 * s, 0);
      };

      const ORANGE_R = 6; // brightest crystal channel (HDR scene value)
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const exposure = p.exposure ?? 1.0;
        // ON: real ACES filmic curve + renderer exposure. OFF: no curve — exposure still scales linear light, then the display clamps.
        renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
        renderer.toneMappingExposure = on ? exposure : 1;
        const k = on ? 1 : exposure;

        crystals.forEach((c, i) => {
          c.mat.emissiveIntensity = c.base * k;
          c.mesh.rotation.y = t * (0.35 + i * 0.07);
          c.mesh.position.y = c.baseY + Math.sin(t * 1.2 + i * 1.3) * 0.08;
        });
        splash.forEach((s) => (s.light.intensity = s.base * k));
        keyPoint.intensity = keyBase * k;
        orbMat.color.copy(orbBase).multiplyScalar(k);
        ladder.forEach((l) => l.mat.color.copy(ladderBase).multiplyScalar(l.value * k));

        plot.visible = xOn;
        if (xOn) {
          const cp = clipLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          const ap = acesLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i <= N; i++) {
            const x = (i / N) * PLOT_MAX;
            cp.setXYZ(i, i / N, Math.min(x * exposure, 1) * 0.7, 0);
            ap.setXYZ(i, i / N, acesGray(x, exposure) * 0.7, 0);
          }
          cp.needsUpdate = true;
          ap.needsUpdate = true;
          dotClip.position.set(ORANGE_R / PLOT_MAX, Math.min(ORANGE_R * exposure, 1) * 0.7, 0.01);
          dotAces.position.set(ORANGE_R / PLOT_MAX, acesGray(ORANGE_R, exposure) * 0.7, 0.01);
          dotClip.visible = !on;
          dotAces.visible = on;
        }

        const peak = ORANGE_R * exposure;
        return on
          ? `ACES · EXP ${exposure.toFixed(1)}× · ${peak.toFixed(1)} → ${acesGray(ORANGE_R, exposure).toFixed(2)}`
          : `NO TONEMAP · EXP ${exposure.toFixed(1)}× · ${peak.toFixed(1)} → CLIP 1.00`;
      };
    } else if (conceptId === 'vignetting') {
      scene.background = new THREE.Color(0x8db8e8);
      floorGrid.visible = false;
      hemi.intensity = 0.95;
      keyLight.intensity = 3.4;

      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(16, 64),
        new THREE.MeshStandardMaterial({ color: 0xdccfae, roughness: 0.92, metalness: 0.0 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe4dac0, roughness: 0.8, metalness: 0.02 });
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 0.9, 40), stoneMat);
      plinth.position.y = 0.45;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.2, metalness: 0.92, envMapIntensity: 1.3 });
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.28, 160, 24), goldMat);
      knot.position.y = 2.2;
      knot.castShadow = true;
      scene.add(knot);

      // Ring of sandstone pillars out toward the frame edges
      const pillarGeo = new THREE.CylinderGeometry(0.42, 0.5, 3.0, 20);
      const capGeo = new THREE.BoxGeometry(1.2, 0.25, 1.2);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2;
        const px = Math.cos(ang) * 5.2;
        const pz = Math.sin(ang) * 5.2;
        const col = new THREE.Mesh(pillarGeo, stoneMat);
        col.position.set(px, 1.5, pz);
        col.castShadow = true;
        col.receiveShadow = true;
        scene.add(col);
        const cap = new THREE.Mesh(capGeo, stoneMat);
        cap.position.set(px, 3.12, pz);
        cap.castShadow = true;
        scene.add(cap);
      }

      // Screen-space vignette: colour × (1 − strength · smoothstep(radius, radius + 0.8, |uv·2−1|))
      const vigUniforms = {
        uStrength: { value: 0.75 },
        uRadius: { value: 0.55 },
        uOn: { value: 1.0 },
        uXray: { value: 0.0 },
      };
      const vigMat = new THREE.ShaderMaterial({
        uniforms: vigUniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uStrength;
          uniform float uRadius;
          uniform float uOn;
          uniform float uXray;
          varying vec2 vUv;
          void main() {
            float d = length((vUv - 0.5) * 2.0);
            float m = smoothstep(uRadius, uRadius + 0.8, d);
            float a = uOn * uStrength * m;
            float ring = 0.0;
            if (uXray > 0.5 && uOn > 0.5) {
              float w = max(fwidth(m) * 1.5, 0.002);
              ring += 1.0 - smoothstep(0.0, w, abs(m - 0.25));
              ring += 1.0 - smoothstep(0.0, w, abs(m - 0.50));
              ring += 1.0 - smoothstep(0.0, w, abs(m - 0.75));
              ring += 1.0 - smoothstep(0.0, max(fwidth(d) * 1.5, 0.002), abs(d - uRadius));
              ring = clamp(ring, 0.0, 1.0);
            }
            float alpha = clamp(a + ring * 0.9, 0.0, 1.0);
            vec3 col = mix(vec3(0.0), vec3(0.51, 0.55, 0.97), ring * 0.9 / max(alpha, 0.001));
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      overlayScene = new THREE.Scene();
      const vigQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), vigMat);
      vigQuad.frustumCulled = false;
      overlayScene.add(vigQuad);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const strength = p.strength ?? 0.75;
        const radius = p.radius ?? 0.55;
        vigUniforms.uStrength.value = strength;
        vigUniforms.uRadius.value = radius;
        vigUniforms.uOn.value = on ? 1.0 : 0.0;
        vigUniforms.uXray.value = xOn ? 1.0 : 0.0;
        knot.rotation.y = t * 0.5;
        knot.rotation.x = Math.sin(t * 0.4) * 0.2;

        const falloff = (d: number) => {
          const x = Math.max(0, Math.min(1, (d - radius) / 0.8));
          return strength * x * x * (3 - 2 * x);
        };
        const edge = Math.round(falloff(1) * 100);
        const corner = Math.round(falloff(Math.SQRT2) * 100);
        return on
          ? `STR ${Math.round(strength * 100)}% · R ${radius.toFixed(2)} · EDGE −${edge}% · CORNER −${corner}%`
          : 'FLAT · EDGE 100% · CORNER 100%';
      };
    } else if (conceptId === 'bloom-glare') {
      scene.environment = null;
      scene.background = new THREE.Color(0x020207);
      floorGrid.visible = false;
      hemi.intensity = 0.2;
      keyLight.intensity = 0.3;

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(16, 64),
        new THREE.MeshStandardMaterial({ color: 0x0b0b14, roughness: 0.45, metalness: 0.35 })
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(3.3, 3.6, 0.3, 48),
        new THREE.MeshStandardMaterial({ color: 0x0d0d16, roughness: 0.3, metalness: 0.6 })
      );
      platform.position.y = 0.15;
      scene.add(platform);

      // HDR emitters: colour × intensity routinely exceeds 1.0 (stored in a half-float target)
      const emitters: Array<{ peak: number }> = [];
      const addEmissive = (geo: THREE.BufferGeometry, hex: number, inten: number, parent: THREE.Object3D) => {
        const col = new THREE.Color(hex);
        const peak = Math.max(col.r, col.g, col.b) * inten;
        col.multiplyScalar(inten);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col }));
        parent.add(mesh);
        emitters.push({ peak });
        return mesh;
      };

      const strips = [
        { hex: 0x22d3ee, i: 5.0 },
        { hex: 0xf43f5e, i: 1.6 },
        { hex: 0xa3e635, i: 3.2 },
        { hex: 0xa855f7, i: 0.9 },
        { hex: 0xfbbf24, i: 6.5 },
        { hex: 0x38bdf8, i: 2.2 },
        { hex: 0xec4899, i: 4.0 },
        { hex: 0x4ade80, i: 1.2 },
      ];
      const heights = [4.4, 3.2, 5.2, 3.6, 4.8, 3.0, 4.0, 4.6];
      const slabMat = new THREE.MeshStandardMaterial({ color: 0x11111c, roughness: 0.35, metalness: 0.55 });
      strips.forEach((st, i) => {
        const h = heights[i];
        const ang = (i / strips.length) * Math.PI * 2 + 0.2;
        const g = new THREE.Group();
        g.position.set(Math.cos(ang) * 5.6, 0, Math.sin(ang) * 5.6);
        g.lookAt(0, 0, 0);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, h, 0.5), slabMat);
        slab.position.y = h / 2;
        g.add(slab);
        addEmissive(new THREE.BoxGeometry(0.14, h * 0.82, 0.05), st.hex, st.i, g).position.set(0, h / 2, 0.26);
        addEmissive(new THREE.BoxGeometry(1.0, 0.1, 0.55), st.hex, st.i * 0.6, g).position.set(0, h + 0.05, 0);
        scene.add(g);
      });

      // Energy rings + white-hot core
      const ringGroup = new THREE.Group();
      ringGroup.position.y = 2.5;
      scene.add(ringGroup);
      const ringDefs = [
        { R: 1.5, tube: 0.07, hex: 0x22d3ee, i: 5.5 },
        { R: 2.1, tube: 0.08, hex: 0xe879f9, i: 3.0 },
        { R: 2.7, tube: 0.1, hex: 0xfbbf24, i: 1.5 },
      ];
      const ringPivots = ringDefs.map((d) => {
        const pivot = new THREE.Group();
        addEmissive(new THREE.TorusGeometry(d.R, d.tube, 20, 96), d.hex, d.i, pivot);
        ringGroup.add(pivot);
        return pivot;
      });
      addEmissive(new THREE.SphereGeometry(0.42, 32, 24), 0xbfe9ff, 9, ringGroup);

      // Orbiting sparks of graded intensity
      const sparkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
      const sparkPalette = [0x22d3ee, 0xf43f5e, 0xfbbf24, 0xa3e635, 0xa855f7];
      const sparks = Array.from({ length: 18 }, (_, i) => {
        const mesh = addEmissive(sparkGeo, sparkPalette[i % 5], 0.7 + ((i * 37) % 10) * 0.45, scene);
        return { mesh, r: 3.7 + (i % 4) * 0.3, y: 0.6 + ((i * 53) % 9) * 0.38, s: 0.25 + (i % 5) * 0.09, p: i * 0.9 };
      });

      // Coloured splash lights: they tint nearby surfaces but stay BELOW the bloom threshold
      for (const [hex, x, y, z, inten] of [
        [0x22d3ee, -3, 2.5, 2, 30],
        [0xf43f5e, 3, 2.5, -2, 30],
        [0xfbbf24, 0, 4.5, 0, 36],
      ] as const) {
        const l = new THREE.PointLight(hex, inten, 0, 2);
        l.position.set(x, y, z);
        scene.add(l);
      }

      // HDR render target + threshold → mip-chain Gaussian blur → composite
      const fsq = createFullscreenPass(renderer);
      const LEVELS = 4;
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const brightRT = makePostRT(2, 2);
      const levelA = Array.from({ length: LEVELS }, () => makePostRT(2, 2));
      const levelB = Array.from({ length: LEVELS }, () => makePostRT(2, 2));

      const brightMat = makePostMaterial(
        { tSrc: { value: sceneRT.texture }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1 } },
        `
          uniform sampler2D tSrc;
          uniform vec2 uTexel;
          uniform float uThreshold;
          varying vec2 vUv;
          // Soft-knee bright pass: keeps the part of each pixel's peak channel above the threshold
          vec3 brightPass(vec3 c) {
            float peak = max(c.r, max(c.g, c.b));
            float knee = 0.25 * uThreshold + 0.0001;
            float soft = clamp(peak - uThreshold + knee, 0.0, 2.0 * knee);
            soft = soft * soft / (4.0 * knee);
            float contrib = max(soft, peak - uThreshold) / max(peak, 0.0001);
            return c * contrib;
          }
          void main() {
            vec3 sum = vec3(0.0);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2( 0.5, -0.5)).rgb);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2(-0.5,  0.5)).rgb);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2( 0.5,  0.5)).rgb);
            gl_FragColor = vec4(sum * 0.25, 1.0);
          }
        `
      );
      const downMat = makePostMaterial(
        { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
        `
          uniform sampler2D tSrc;
          uniform vec2 uTexel;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb
                   + texture2D(tSrc, vUv + uTexel * vec2( 0.5, -0.5)).rgb
                   + texture2D(tSrc, vUv + uTexel * vec2(-0.5,  0.5)).rgb
                   + texture2D(tSrc, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
            gl_FragColor = vec4(c * 0.25, 1.0);
          }
        `
      );
      const blurMat = makePostMaterial(
        { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) } },
        `
          uniform sampler2D tSrc;
          uniform vec2 uTexel;
          uniform vec2 uDir;
          varying vec2 vUv;
          void main() {
            vec2 st = uTexel * uDir * 1.25;
            vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
            c += (texture2D(tSrc, vUv + st).rgb + texture2D(tSrc, vUv - st).rgb) * 0.1945946;
            c += (texture2D(tSrc, vUv + st * 2.0).rgb + texture2D(tSrc, vUv - st * 2.0).rgb) * 0.1216216;
            c += (texture2D(tSrc, vUv + st * 3.0).rgb + texture2D(tSrc, vUv - st * 3.0).rgb) * 0.054054;
            c += (texture2D(tSrc, vUv + st * 4.0).rgb + texture2D(tSrc, vUv - st * 4.0).rgb) * 0.016216;
            gl_FragColor = vec4(c, 1.0);
          }
        `
      );
      const compositeMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          tBright: { value: brightRT.texture },
          tL0: { value: levelA[0].texture },
          tL1: { value: levelA[1].texture },
          tL2: { value: levelA[2].texture },
          tL3: { value: levelA[3].texture },
          uStrength: { value: 1.2 },
          uOn: { value: 1 },
          uXray: { value: 0 },
        },
        `
          uniform sampler2D tScene, tBright, tL0, tL1, tL2, tL3;
          uniform float uStrength, uOn, uXray;
          varying vec2 vUv;
          void main() {
            vec3 scn = texture2D(tScene, vUv).rgb;
            vec3 halo = texture2D(tL0, vUv).rgb + texture2D(tL1, vUv).rgb
                      + texture2D(tL2, vUv).rgb + texture2D(tL3, vUv).rgb;
            vec3 hdr = scn + halo * 0.5 * uStrength * uOn;
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              vec3 b = texture2D(tBright, vUv).rgb;
              float peak = max(b.r, max(b.g, b.b));
              float dimScene = clamp(dot(scn, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
              vec3 m = vec3(0.02, 0.02, 0.05) + vec3(dimScene) * 0.10;
              float k = smoothstep(0.0, 0.3, peak);
              vec3 hot = mix(vec3(0.39, 0.40, 0.95), vec3(1.0), clamp(peak / 3.0, 0.0, 1.0));
              gl_FragColor = vec4(mix(m, hot, k), 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        brightRT.setSize(Math.max(1, pw >> 1), Math.max(1, ph >> 1));
        for (let i = 0; i < LEVELS; i++) {
          const lw = Math.max(1, pw >> (i + 1));
          const lh = Math.max(1, ph >> (i + 1));
          levelA[i].setSize(lw, lh);
          levelB[i].setSize(lw, lh);
        }
      };
      disposePost = () => {
        [sceneRT, brightRT, ...levelA, ...levelB].forEach((rt) => rt.dispose());
        [brightMat, downMat, blurMat, compositeMat].forEach((m) => m.dispose());
        fsq.dispose();
      };

      const blurPass = (src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, dx: number, dy: number) => {
        blurMat.uniforms.tSrc.value = src.texture;
        blurMat.uniforms.uTexel.value.set(1 / dst.width, 1 / dst.height);
        blurMat.uniforms.uDir.value.set(dx, dy);
        fsq.run(blurMat, dst);
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const threshold = p.threshold ?? 1.0;
        const strength = p.strength ?? 1.2;

        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        if (on || xOn) {
          brightMat.uniforms.uThreshold.value = threshold;
          brightMat.uniforms.uTexel.value.set(1 / sceneRT.width, 1 / sceneRT.height);
          fsq.run(brightMat, brightRT);
        }
        if (on) {
          blurPass(brightRT, levelB[0], 1, 0);
          blurPass(levelB[0], levelA[0], 0, 1);
          for (let i = 1; i < LEVELS; i++) {
            downMat.uniforms.tSrc.value = levelA[i - 1].texture;
            downMat.uniforms.uTexel.value.set(1 / levelA[i - 1].width, 1 / levelA[i - 1].height);
            fsq.run(downMat, levelA[i]);
            blurPass(levelA[i], levelB[i], 1, 0);
            blurPass(levelB[i], levelA[i], 0, 1);
          }
        }

        compositeMat.uniforms.uStrength.value = strength;
        compositeMat.uniforms.uOn.value = on ? 1 : 0;
        compositeMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(compositeMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const threshold = p.threshold ?? 1.0;
        const strength = p.strength ?? 1.2;
        ringPivots.forEach((pv, i) => {
          pv.rotation.x = Math.PI * (0.5 + 0.18 * i) + Math.sin(t * (0.5 + i * 0.2)) * 0.5;
          pv.rotation.y = t * (0.6 - i * 0.22);
        });
        for (const s of sparks) {
          const a = t * s.s + s.p;
          s.mesh.position.set(Math.cos(a) * s.r, s.y + Math.sin(t * 1.3 + s.p) * 0.15, Math.sin(a) * s.r);
          s.mesh.rotation.set(t * 1.2, t * 0.8, 0);
        }
        const hot = emitters.filter((e) => e.peak >= threshold).length;
        return on
          ? `BLOOM ✓ · THR ${threshold.toFixed(2)} · STR ${strength.toFixed(2)}× · ${hot}/${emitters.length} EMITTERS GLOWING`
          : `NO BLOOM · ${hot}/${emitters.length} PIXELS ABOVE ${threshold.toFixed(2)} · HARD EDGES`;
      };
    } else if (conceptId === 'chromatic-aberration') {
      scene.environment = null;
      scene.background = new THREE.Color(0x010103);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;

      // High-contrast wireframe world: thin white beams on black make every edge a CA test pattern
      const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(2.2) });
      const darkMat = new THREE.MeshBasicMaterial({ color: 0x0b0b12 });
      const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8);

      const grid = new THREE.GridHelper(44, 44, 0xe5e7eb, 0x8b8fa3);
      grid.position.y = 0.01;
      scene.add(grid);

      const boxFrame = (parent: THREE.Object3D, w: number, h: number, d: number, r: number) => {
        const x = w / 2, y = h / 2, z = d / 2;
        const c: THREE.Vector3[] = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) c.push(new THREE.Vector3(sx * x, sy * y, sz * z));
        for (let i = 0; i < 8; i++) {
          for (let j = i + 1; j < 8; j++) {
            const diff = (i ^ j);
            if (diff === 1 || diff === 2 || diff === 4) addBeam(parent, c[i], c[j], r, whiteMat, beamGeo);
          }
        }
      };

      const monoDefs: Array<[number, number, number, number, number]> = [
        // x, z, w, h, d
        [-5.2, -1.5, 1.2, 4.6, 1.0],
        [5.0, 1.0, 1.4, 5.4, 1.0],
        [-3.2, 4.2, 1.0, 3.2, 1.0],
        [3.6, -4.4, 1.2, 4.0, 1.0],
        [-0.8, -6.2, 1.6, 5.0, 1.0],
        [0.6, 6.0, 1.0, 2.6, 1.0],
        [-6.4, 3.6, 0.9, 3.8, 0.9],
        [6.6, -2.8, 0.9, 2.8, 0.9],
      ];
      for (const [x, z, w, h, d] of monoDefs) {
        const g = new THREE.Group();
        g.position.set(x, h / 2, z);
        g.rotation.y = Math.atan2(x, z) * 0.6;
        g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), darkMat));
        boxFrame(g, w, h, d, 0.03);
        // horizontal slit lines
        for (let k = 1; k <= 3; k++) {
          const yy = -h / 2 + (h * k) / 4;
          addBeam(g, new THREE.Vector3(-w / 2, yy, d / 2 + 0.005), new THREE.Vector3(w / 2, yy, d / 2 + 0.005), 0.018, whiteMat, beamGeo);
        }
        scene.add(g);
      }

      // Rotating sci-fi prism (nested triangular prisms)
      const prismGroup = new THREE.Group();
      prismGroup.position.y = 2.0;
      scene.add(prismGroup);
      const makePrism = (R: number, H: number, r: number) => {
        const g = new THREE.Group();
        const tri = [90, 210, 330].map((deg) => {
          const a = (deg * Math.PI) / 180;
          return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R);
        });
        for (let i = 0; i < 3; i++) {
          const a = tri[i];
          const b = tri[(i + 1) % 3];
          addBeam(g, a.clone().setY(H / 2), b.clone().setY(H / 2), r, whiteMat, beamGeo);
          addBeam(g, a.clone().setY(-H / 2), b.clone().setY(-H / 2), r, whiteMat, beamGeo);
          addBeam(g, a.clone().setY(-H / 2), a.clone().setY(H / 2), r, whiteMat, beamGeo);
        }
        return g;
      };
      const prismOuter = makePrism(1.6, 3.6, 0.045);
      const prismInner = makePrism(0.8, 1.8, 0.035);
      prismGroup.add(prismOuter, prismInner);

      // Ring of white pylons
      const pylonGeo = new THREE.BoxGeometry(0.06, 1.1, 0.06);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const m = new THREE.Mesh(pylonGeo, whiteMat);
        m.position.set(Math.cos(a) * 3.1, 0.55, Math.sin(a) * 3.1);
        scene.add(m);
      }

      // Scene → HDR target → radial RGB dispersion (sampled across a 9-tap spectrum) → screen
      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const caMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          uStrength: { value: 0.03 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uRes: { value: new THREE.Vector2(1, 1) },
        },
        `
          uniform sampler2D tScene;
          uniform float uStrength, uOn, uXray;
          uniform vec2 uRes;
          varying vec2 vUv;
          void main() {
            vec2 c = vUv - 0.5;
            float s = uStrength * uOn;
            vec3 acc = vec3(0.0);
            vec3 wsum = vec3(0.0);
            for (int i = 0; i < 9; i++) {
              float t = float(i) / 8.0;
              float k = t * 2.0 - 1.0;                       // -1 (blue end) .. +1 (red end)
              vec3 w = vec3(max(k, 0.0), 1.0 - abs(k), max(-k, 0.0));
              vec3 col = texture2D(tScene, vUv + c * s * k * 1.4).rgb;
              acc += col * w;
              wsum += w;
            }
            vec3 hdr = acc / wsum;
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              float aspect = uRes.x / uRes.y;
              vec2 p = vec2(c.x * aspect, c.y);
              float rr = length(p);
              float lw = 1.6 / uRes.y;
              // radial displacement magnitude |c|·s as a faint heat wash
              float mag = clamp(length(c) * uStrength * uOn / 0.056, 0.0, 1.0);
              vec3 col = gl_FragColor.rgb * 0.35 + vec3(0.39, 0.40, 0.95) * mag * 0.35;
              float ringR = 0.0, ringG = 0.0, ringB = 0.0;
              for (int i = 1; i <= 4; i++) {
                float R = 0.14 * float(i);
                ringG += 1.0 - smoothstep(0.0, lw, abs(rr - R));
                ringR += 1.0 - smoothstep(0.0, lw, abs(rr - R / (1.0 + s * 1.0)));
                ringB += 1.0 - smoothstep(0.0, lw, abs(rr - R / (1.0 - s * 1.0)));
              }
              // spokes = displacement direction (R moves outward→inward along these)
              float ang = atan(p.y, p.x);
              float sp = abs(fract(ang / 0.39269908 + 0.5) - 0.5) * 0.39269908 * rr;
              float spoke = (1.0 - smoothstep(0.0, lw, sp)) * 0.18;
              col += vec3(spoke);
              col = mix(col, vec3(0.2, 1.0, 0.35), clamp(ringG, 0.0, 1.0));
              col = mix(col, vec3(1.0, 0.2, 0.25), clamp(ringR, 0.0, 1.0) * 0.9);
              col = mix(col, vec3(0.3, 0.5, 1.0), clamp(ringB, 0.0, 1.0) * 0.9);
              gl_FragColor = vec4(col, 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        caMat.uniforms.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        caMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        caMat.uniforms.uStrength.value = p.dispersion ?? 0.03;
        caMat.uniforms.uOn.value = on ? 1 : 0;
        caMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(caMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const s = p.dispersion ?? 0.03;
        prismOuter.rotation.y = t * 0.35;
        prismInner.rotation.y = -t * 0.6;
        prismGroup.rotation.z = Math.sin(t * 0.4) * 0.12;
        const cssW = postSize.x / renderer.getPixelRatio();
        const edge = Math.round(0.5 * s * cssW);
        return on
          ? `DISPERSION ${(s * 100).toFixed(1)}% · R/B SHIFT ±${edge}px AT EDGE · CENTRE 0px`
          : 'LENS PERFECT · R=G=B · 0px FRINGE';
      };
    } else if (conceptId === 'depth-of-field-bokeh') {
      scene.environment = null;
      scene.background = new THREE.Color(0x05060c);
      floorGrid.visible = false;
      hemi.intensity = 0.45;
      keyLight.intensity = 0.9;
      keyLight.castShadow = false;

      // First-person camera down the corridor: drag looks around within a narrow cone
      camera.near = 0.2;
      camera.far = 60;
      camera.updateProjectionMatrix();
      autoOrbit = false;
      orbit.theta = 0;
      orbit.phi = 1.08;
      let simT = 0;
      placeCamera = () => {
        const yaw = Math.max(-0.55, Math.min(0.55, orbit.theta));
        orbit.theta = yaw;
        const pitch = (orbit.phi - 1.08) * 0.45;
        camera.position.set(Math.sin(simT * 0.35) * 0.3, 1.7, 0);
        camera.lookAt(
          camera.position.x + Math.sin(yaw) * Math.cos(pitch) * 10,
          camera.position.y + Math.sin(pitch) * 10,
          -Math.cos(yaw) * Math.cos(pitch) * 10
        );
      };

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(70, 70),
        new THREE.MeshStandardMaterial({ color: 0x0c0d15, roughness: 0.5, metalness: 0.3 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.z = -25;
      scene.add(floor);
      const grid = new THREE.GridHelper(70, 70, 0x2c3350, 0x171b2c);
      grid.position.set(0, 0.01, -25);
      scene.add(grid);
      const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(60, 16),
        new THREE.MeshStandardMaterial({ color: 0x0b0c15, roughness: 0.9 })
      );
      wall.position.set(0, 8, -24);
      scene.add(wall);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc4c8d6, roughness: 0.6, metalness: 0.05 });
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1c26, roughness: 0.5, metalness: 0.6 });
      const poleGeo = new THREE.CylinderGeometry(0.035, 0.05, 1, 8);
      const lanternGeo = new THREE.SphereGeometry(0.26, 24, 16);
      const capGeo = new THREE.ConeGeometry(0.22, 0.2, 8);
      const baseGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
      const bodyGeo = new THREE.CylinderGeometry(0.17, 0.24, 1.0, 12);
      const headGeo = new THREE.SphereGeometry(0.17, 20, 14);
      const shoulderGeo = new THREE.BoxGeometry(0.62, 0.14, 0.26);

      const makeLantern = (hex: number, scale: number, y: number) => {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.scale.y = y;
        pole.position.y = y / 2;
        g.add(pole);
        const col = new THREE.Color(hex).multiplyScalar(4.5);
        const bulb = new THREE.Mesh(lanternGeo, new THREE.MeshBasicMaterial({ color: col }));
        bulb.position.y = y + 0.2;
        g.add(bulb);
        const cap = new THREE.Mesh(capGeo, poleMat);
        cap.position.y = y + 0.2 + 0.26 + 0.08;
        g.add(cap);
        g.scale.setScalar(scale);
        return g;
      };
      const makeStatue = (scale: number) => {
        const g = new THREE.Group();
        const base = new THREE.Mesh(baseGeo, stoneMat);
        base.position.y = 0.25;
        const body = new THREE.Mesh(bodyGeo, stoneMat);
        body.position.y = 1.0;
        const shoulders = new THREE.Mesh(shoulderGeo, stoneMat);
        shoulders.position.y = 1.45;
        const head = new THREE.Mesh(headGeo, stoneMat);
        head.position.y = 1.72;
        g.add(base, body, shoulders, head);
        g.scale.setScalar(scale);
        return g;
      };

      const LAYERS = [
        { d: 4, hex: 0xffa347, items: [[-0.3, 'L'], [0.22, 'S']] },
        { d: 8, hex: 0xf472b6, items: [[-0.42, 'S'], [-0.07, 'L'], [0.33, 'S']] },
        { d: 14, hex: 0x22d3ee, items: [[-0.42, 'L'], [-0.2, 'S'], [0.02, 'L'], [0.2, 'S'], [0.4, 'L']] },
      ] as const;
      for (const layer of LAYERS) {
        const scale = 0.8 + layer.d * 0.07;
        for (const [ang, kind] of layer.items) {
          const obj = kind === 'L' ? makeLantern(layer.hex, scale, 1.3) : makeStatue(scale);
          obj.position.set(Math.tan(ang) * layer.d, 0, -layer.d);
          scene.add(obj);
        }
        const l = new THREE.PointLight(layer.hex, 22 + layer.d * 2, 0, 2);
        l.position.set(0, 2.6, -layer.d + 0.5);
        scene.add(l);
      }

      // Fairy lights at every depth — tiny HDR points that become bokeh discs when defocused
      const fairyGeo = new THREE.SphereGeometry(0.06, 10, 8);
      const fairyMats = [0xffe2a8, 0xff9ac8, 0x8ff0ff, 0xb8ffb0].map(
        (hex) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(6) })
      );
      let seed = 7;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < 42; i++) {
        const z = -(2.5 + rnd() * 19);
        const f = new THREE.Mesh(fairyGeo, fairyMats[i % 4]);
        f.position.set((rnd() - 0.5) * 2 * (0.5 * -z), 0.35 + rnd() * 3.1, z);
        f.scale.setScalar(0.6 + -z * 0.05);
        scene.add(f);
      }

      // Colour + real DepthTexture render target → Circle-of-Confusion gather
      const fsq = createFullscreenPass(renderer);
      const FOCAL = 0.12; // 120 mm tele lens
      const SENSOR = 0.024; // 24 mm sensor width
      const MAX_R = 0.035; // max CoC radius as a fraction of screen height
      const TAPS = 56;
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let sceneRT = buildRT(2, 2);

      const dofMat = makePostMaterial(
        {
          tColor: { value: sceneRT.texture },
          tDepth: { value: sceneRT.depthTexture },
          uRes: { value: new THREE.Vector2(1, 1) },
          uNear: { value: camera.near },
          uFar: { value: camera.far },
          uFocus: { value: 8 },
          uAperture: { value: 1.8 },
          uOn: { value: 1 },
          uXray: { value: 0 },
        },
        `
          #include <packing>
          uniform sampler2D tColor;
          uniform sampler2D tDepth;
          uniform vec2 uRes;
          uniform float uNear, uFar, uFocus, uAperture, uOn, uXray;
          varying vec2 vUv;
          const int TAPS = ${TAPS};
          const float FOCAL = ${FOCAL.toFixed(3)};
          const float SENSOR = ${SENSOR.toFixed(3)};
          const float MAX_R = ${MAX_R.toFixed(3)};

          float linearDist(vec2 uv) {
            return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
          }
          // Thin-lens Circle of Confusion radius, as a fraction of screen height
          float cocRadius(float d) {
            float cocW = (FOCAL * FOCAL / uAperture) * abs(d - uFocus) / (d * uFocus) / SENSOR; // diameter / sensor width
            return min(0.5 * cocW * (uRes.x / uRes.y), MAX_R);
          }
          void main() {
            float aspect = uRes.x / uRes.y;
            vec3 base = texture2D(tColor, vUv).rgb;
            float d0 = linearDist(vUv);
            float r0 = cocRadius(d0);

            vec3 hdr = base;
            if (uOn > 0.5) {
              float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              float rot = noise * 6.2831853;
              vec3 acc = base;
              float wsum = 1.0;
              for (int i = 0; i < TAPS; i++) {
                float fi = (float(i) + 0.5) / float(TAPS);
                float rr = sqrt(fi) * r0;
                float a = float(i) * 2.39996323 + rot;
                vec2 uv = vUv + vec2(cos(a) / aspect, sin(a)) * rr;
                vec3 c = texture2D(tColor, uv).rgb;
                float ds = linearDist(uv);
                // Samples behind the centre always spread over it; nearer samples only if their own blur reaches it
                float w = ds > d0 ? 1.0 : clamp((cocRadius(ds) - rr) * uRes.y + 1.0, 0.0, 1.0);
                float peak = max(c.r, max(c.g, c.b));
                w *= 1.0 + peak * peak * 0.2; // bright HDR points dominate → bokeh discs
                acc += c * w;
                wsum += w;
              }
              hdr = acc / wsum;
            }
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              float px = r0 * uRes.y;
              float s = smoothstep(0.5, 8.0, px);
              vec3 tint = d0 < uFocus ? vec3(1.0, 0.1, 0.8) : vec3(0.0, 0.9, 1.0);
              vec3 map = mix(vec3(0.1, 1.0, 0.3), tint, s);
              float shade = 0.3 + 0.7 * clamp(dot(base, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
              gl_FragColor = vec4(map * shade, 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        sceneRT = buildRT(pw, ph);
        dofMat.uniforms.tColor.value = sceneRT.texture;
        dofMat.uniforms.tDepth.value = sceneRT.depthTexture;
        dofMat.uniforms.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        dofMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        dofMat.uniforms.uFocus.value = p.focus ?? 8;
        dofMat.uniforms.uAperture.value = p.aperture ?? 1.8;
        dofMat.uniforms.uOn.value = on ? 1 : 0;
        dofMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(dofMat, null);
      };

      updateScene = (t) => {
        simT = t;
        const { enabled: on, params: p } = propsRef.current;
        const focus = p.focus ?? 8;
        const N = p.aperture ?? 1.8;
        if (!on) return 'PINHOLE · ALL LAYERS 0px CoC';
        const cssW = postSize.x / renderer.getPixelRatio();
        const cssH = postSize.y / renderer.getPixelRatio();
        const coc = (d: number) => {
          const cocW = ((FOCAL * FOCAL) / N) * (Math.abs(d - focus) / (d * focus)) / SENSOR;
          return Math.round(Math.min(cocW * cssW, 2 * MAX_R * cssH));
        };
        return `FOCUS ${focus.toFixed(1)}m · f/${N.toFixed(1)} · CoC NEAR(4m) ${coc(4)}px · MID(8m) ${coc(8)}px · FAR(14m) ${coc(14)}px`;
      };
    } else if (conceptId === 'hdr-rendering') {
      scene.environment = null;
      scene.background = new THREE.Color(0x030308);
      floorGrid.visible = false;
      hemi.intensity = 0.05;
      keyLight.intensity = 0.9;
      keyLight.color.set(0x9db4ff);

      // Everything that sits on the floor lives in `rig`, so one clone gives a cheap planar reflection.
      const rig = new THREE.Group();
      scene.add(rig);

      const emitters: Array<{ mat: THREE.MeshBasicMaterial; tint: THREE.Color; factor: number }> = [];
      const addEmitter = (
        geo: THREE.BufferGeometry,
        tint: [number, number, number],
        factor: number,
        parent: THREE.Object3D
      ) => {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        emitters.push({ mat, tint: new THREE.Color().setRGB(tint[0], tint[1], tint[2]), factor });
        const mesh = new THREE.Mesh(geo, mat);
        parent.add(mesh);
        return mesh;
      };

      // Pale-tinted neon: every channel is > 1.0 at default power, so an LDR buffer clips them to pure white.
      const barDefs: Array<{ tint: [number, number, number]; factor: number }> = [
        { tint: [1, 0.32, 0.85], factor: 0.9 },
        { tint: [0.3, 0.9, 1], factor: 1.2 },
        { tint: [1, 0.62, 0.28], factor: 1.78 },
        { tint: [0.45, 1, 0.55], factor: 1.0 },
        { tint: [0.55, 0.45, 1], factor: 1.4 },
        { tint: [1, 0.35, 0.4], factor: 1.55 },
      ];
      const barGeo = new THREE.BoxGeometry(0.22, 4.2, 0.22);
      const pillarGeo = new THREE.BoxGeometry(0.9, 5.6, 0.9);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.6, metalness: 0.2 });
      const barLights: THREE.PointLight[] = [];
      barDefs.forEach((b, i) => {
        const ang = (i / barDefs.length) * Math.PI * 2;
        const bar = addEmitter(barGeo, b.tint, b.factor, rig);
        bar.position.set(Math.cos(ang) * 4.4, 2.3, Math.sin(ang) * 4.4);
        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        const pa = ang + Math.PI / barDefs.length;
        pillar.position.set(Math.cos(pa) * 5.8, 2.8, Math.sin(pa) * 5.8);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        rig.add(pillar);
        const l = new THREE.PointLight(new THREE.Color().setRGB(b.tint[0], b.tint[1], b.tint[2]), 1, 0, 2);
        l.position.set(Math.cos(ang) * 3.9, 2.3, Math.sin(ang) * 3.9);
        scene.add(l);
        barLights.push(l);
      });
      const ring = addEmitter(new THREE.TorusGeometry(3.1, 0.09, 16, 96), [1, 0.62, 0.28], 1.2, rig);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 5.0;

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.25, 0.9, 40),
        new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.3, metalness: 0.5 })
      );
      plinth.position.y = 0.45;
      plinth.castShadow = true;
      rig.add(plinth);
      const core = addEmitter(new THREE.SphereGeometry(0.55, 40, 28), [1, 0.7, 0.35], 1.4, rig);
      core.position.y = 1.85;
      const coreLight = new THREE.PointLight(0xffb15c, 1, 0, 2);
      coreLight.position.set(0, 1.85, 0);
      scene.add(coreLight);

      const mirror = new THREE.Group();
      mirror.scale.y = -1;
      const rigClone = rig.clone();
      rigClone.traverse((o) => {
        o.castShadow = false;
        o.receiveShadow = false;
      });
      mirror.add(rigClone);
      scene.add(mirror);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(14, 64),
        new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.12, metalness: 0.6, transparent: true, opacity: 0.82 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      // Two scene buffers: true float HDR (RGBA16F) vs a classic 8-bit sRGB LDR target (RGBA8)
      const fsq = createFullscreenPass(renderer);
      const rtHalf = makePostRT(2, 2, { samples: 4, depth: true });
      const rtByte = new THREE.WebGLRenderTarget(2, 2, {
        type: THREE.UnsignedByteType,
        format: THREE.RGBAFormat,
        colorSpace: THREE.SRGBColorSpace,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        samples: 4,
      });
      const CLIP_W = 64;
      const CLIP_H = 36;
      const clipRT = new THREE.WebGLRenderTarget(CLIP_W, CLIP_H, {
        type: THREE.UnsignedByteType,
        format: THREE.RGBAFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
      });
      const clipBuf = new Uint8Array(CLIP_W * CLIP_H * 4);

      const compositeMat = makePostMaterial(
        { tSrc: { value: rtHalf.texture }, uOn: { value: 1 }, uExposure: { value: 1 }, uXray: { value: 0 } },
        `
          uniform sampler2D tSrc;
          uniform float uOn, uExposure, uXray;
          varying vec2 vUv;
          void main() {
            vec3 buf = texture2D(tSrc, vUv).rgb;
            // ON: renderer exposure + ACES (via tonemapping_fragment). OFF: plain exposure multiply, no curve.
            vec3 hdr = uOn > 0.5 ? buf : buf * uExposure;
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              float L = dot(buf, vec3(0.2126, 0.7152, 0.0722));
              vec3 col = vec3(0.10, 0.25, 0.95);                                   // shadows  < 0.2
              col = mix(col, vec3(0.10, 0.85, 0.35), smoothstep(0.15, 0.25, L));   // midtones 0.2 - 1.0
              col = mix(col, vec3(1.00, 0.70, 0.05), smoothstep(0.90, 1.10, L));   // HDR      1.0 - 3.0
              col = mix(col, vec3(1.00, 0.10, 0.85), smoothstep(2.80, 3.20, L));   // super-bright > 3.0
              col *= mix(0.35, 1.0, smoothstep(0.0, 0.2, L));
              gl_FragColor = vec4(col, 1.0);
            }
          }
        `,
        true
      );
      const clipMat = makePostMaterial(
        {
          tSrc: { value: rtHalf.texture },
          uOn: { value: 1 },
          uExposure: { value: 1 },
          uCell: { value: new THREE.Vector2(1 / CLIP_W, 1 / CLIP_H) },
        },
        `
          uniform sampler2D tSrc;
          uniform float uOn, uExposure;
          uniform vec2 uCell;
          varying vec2 vUv;
          float aces(float v) {
            float c = v * uExposure / 0.6;
            float a = c * (c + 0.0245786) - 0.000090537;
            float b = c * (0.983729 * c + 0.432951) + 0.238081;
            return clamp(a / b, 0.0, 1.0);
          }
          void main() {
            float hit = 0.0;
            for (int j = 0; j < 4; j++) {
              for (int i = 0; i < 4; i++) {
                vec2 uv = vUv - 0.5 * uCell + (vec2(float(i), float(j)) + 0.5) / 4.0 * uCell;
                vec3 c = texture2D(tSrc, uv).rgb;
                bool clipped = uOn > 0.5
                  ? (aces(c.r) > 0.985 && aces(c.g) > 0.985 && aces(c.b) > 0.985)  // display saturated (white-out)
                  : (min(c.r, min(c.g, c.b)) > 0.999);                               // stored at the 8-bit ceiling
                hit += clipped ? 1.0 : 0.0;
              }
            }
            gl_FragColor = vec4(hit / 16.0, 0.0, 0.0, 1.0);
          }
        `
      );

      // X-Ray legend: the four heatmap bands
      overlayScene = new THREE.Scene();
      const legend = new THREE.Group();
      overlayScene.add(legend);
      [0x1a40f2, 0x1ad959, 0xffb30d, 0xff1ad9].forEach((hex, i) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(0.2, 0.05),
          new THREE.MeshBasicMaterial({ color: hex, depthTest: false, toneMapped: false })
        );
        m.position.set(0.11 + i * 0.21, 0, 0);
        legend.add(m);
      });
      layoutOverlay = (aspect) => legend.position.set(-aspect + 0.04, -0.92, 0);

      resizePost = (pw, ph) => {
        rtHalf.setSize(pw, ph);
        rtByte.setSize(pw, ph);
      };
      disposePost = () => {
        [rtHalf, rtByte, clipRT].forEach((rt) => rt.dispose());
        [compositeMat, clipMat].forEach((m) => m.dispose());
        fsq.dispose();
      };

      let clipPct = 0;
      let frameNo = 0;
      let peakRad = 0;
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const exposure = p.exposure ?? 1;
        const rt = on ? rtHalf : rtByte;

        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
        renderer.toneMappingExposure = on ? exposure : 1;
        compositeMat.uniforms.tSrc.value = rt.texture;
        compositeMat.uniforms.uOn.value = on ? 1 : 0;
        compositeMat.uniforms.uExposure.value = exposure;
        compositeMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(compositeMat, null);

        // Real clipped-pixel measurement: 4×4 supersampled coverage mask read back every few frames
        if (frameNo++ % 8 === 0) {
          clipMat.uniforms.tSrc.value = rt.texture;
          clipMat.uniforms.uOn.value = on ? 1 : 0;
          clipMat.uniforms.uExposure.value = exposure;
          fsq.run(clipMat, clipRT);
          renderer.readRenderTargetPixels(clipRT, 0, 0, CLIP_W, CLIP_H, clipBuf);
          let sum = 0;
          for (let i = 0; i < clipBuf.length; i += 4) sum += clipBuf[i];
          clipPct = (sum / 255 / (CLIP_W * CLIP_H)) * 100;
        }
      };

      updateScene = () => {
        const { enabled: on, params: p } = propsRef.current;
        const power = p.power ?? 4.5;
        peakRad = 0;
        for (const e of emitters) {
          const radiance = power * e.factor;
          e.mat.color.copy(e.tint).multiplyScalar(radiance);
          peakRad = Math.max(peakRad, radiance);
        }
        barLights.forEach((l, i) => (l.intensity = power * barDefs[i].factor * 2.2));
        coreLight.intensity = power * 9;
        const stored = on ? peakRad : Math.min(1, peakRad);
        const nits = Math.round(stored * 100);
        const stops = Math.log2(Math.max(stored, 1e-3));
        return on
          ? `RGBA16F · PEAK ${stored.toFixed(1)} (${nits} nits, ${stops >= 0 ? '+' : ''}${stops.toFixed(1)} stops) · CLIPPED ${clipPct.toFixed(1)}%`
          : `RGBA8 · PEAK 1.0 (100 nits, +0.0 stops — clamped from ${peakRad.toFixed(1)}) · CLIPPED ${clipPct.toFixed(1)}%`;
      };
    } else if (conceptId === 'image-based-lighting-ibl') {
      scene.background = new THREE.Color(0x0a0a10);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      scene.environment = null;

      const iblRT = createIblEnvironment(renderer);
      const AMBIENT_FLAT = 2.6;
      const ambient = new THREE.AmbientLight(0xb8bcc8, 0);
      scene.add(ambient);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(12, 64),
        new THREE.MeshStandardMaterial({ color: 0x16161d, roughness: 0.35, metalness: 0.1 })
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const pedMat = new THREE.MeshStandardMaterial({ color: 0x1c1c25, roughness: 0.6, metalness: 0.2 });
      const pedGeo = new THREE.CylinderGeometry(1.1, 1.2, 0.5, 40);
      const addPed = (x: number, z: number, geo: THREE.CylinderGeometry = pedGeo, h = 0.5) => {
        const m = new THREE.Mesh(geo, pedMat);
        m.position.set(x, h / 2, z);
        scene.add(m);
      };

      // Hero: brushed chrome sphere (roughness slider)
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.15 });
      const chrome = new THREE.Mesh(new THREE.SphereGeometry(0.9, 64, 48), chromeMat);
      chrome.position.set(-1.9, 1.4, -0.6);
      scene.add(chrome);
      addPed(-1.9, -0.6);

      // Hero: clearcoat painted torus-knot "helmet"
      const paintMat = new THREE.MeshPhysicalMaterial({
        color: 0xb3122e,
        metalness: 0.25,
        roughness: 0.38,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
      });
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.75, 0.27, 160, 24), paintMat);
      knot.position.set(1.9, 1.75, -0.6);
      scene.add(knot);
      addPed(1.9, -0.6);

      // Roughness-graded pedestal row: 0.05 → 0.85
      const rowGeo = new THREE.SphereGeometry(0.38, 40, 28);
      const rowPedGeo = new THREE.CylinderGeometry(0.5, 0.56, 0.4, 32);
      const rowMats: THREE.MeshStandardMaterial[] = [];
      const rowMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xf0e6d2, metalness: 1, roughness: 0.05 + (i / 5) * 0.8 });
        rowMats.push(mat);
        const s = new THREE.Mesh(rowGeo, mat);
        const x = -3.0 + i * 1.2;
        s.position.set(x, 0.78, 3.0);
        scene.add(s);
        rowMeshes.push(s);
        addPed(x, 3.0, rowPedGeo, 0.4);
      }

      // X-Ray A: reflection-vector tint (reflect(-V, N) as colour)
      const dbgMat = new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vW = w.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * w;
          }
        `,
        fragmentShader: `
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            vec3 R = reflect(-V, N);
            gl_FragColor = vec4(mix(N * 0.5 + 0.5, R * 0.5 + 0.5, 0.65), 1.0);
          }
        `,
      });
      const shaded: Array<{ mesh: THREE.Mesh; mat: THREE.Material }> = [
        { mesh: chrome, mat: chromeMat },
        { mesh: knot, mat: paintMat },
        ...rowMeshes.map((mesh, i) => ({ mesh, mat: rowMats[i] as THREE.Material })),
      ];

      // X-Ray B: environment panel / dome markers
      const envViz = new THREE.Group();
      envViz.visible = false;
      scene.add(envViz);
      const domeViz = new THREE.Mesh(
        new THREE.SphereGeometry(13, 28, 14),
        new THREE.MeshBasicMaterial({ color: 0x4b5563, wireframe: true, transparent: true, opacity: 0.35, toneMapped: false })
      );
      envViz.add(domeViz);
      for (const pnl of IBL_PANELS) {
        const dir = new THREE.Vector3(...pnl.pos).normalize().multiplyScalar(9);
        const peak = Math.max(...pnl.rgb);
        const col = new THREE.Color().setRGB(pnl.rgb[0] / peak, pnl.rgb[1] / peak, pnl.rgb[2] / peak);
        const g = new THREE.Group();
        g.position.copy(dir);
        g.lookAt(0, 0, 0);
        const w = pnl.size[0] * 0.8;
        const h = pnl.size[1] * 0.8;
        g.add(
          new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, toneMapped: false })
          )
        );
        const edge = new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-w / 2, -h / 2, 0),
            new THREE.Vector3(w / 2, -h / 2, 0),
            new THREE.Vector3(w / 2, h / 2, 0),
            new THREE.Vector3(-w / 2, h / 2, 0),
          ]),
          new THREE.LineBasicMaterial({ color: col, toneMapped: false })
        );
        g.add(edge);
        envViz.add(g);
      }

      disposePost = () => {
        iblRT.dispose();
        dbgMat.dispose();
        shaded.forEach((s) => s.mat.dispose());
      };

      let lastX = false;
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const intensity = p.intensity ?? 1.3;
        const rough = p.roughness ?? 0.15;
        chromeMat.roughness = rough;
        scene.environment = on ? iblRT.texture : null;
        scene.environmentIntensity = intensity;
        ambient.intensity = on ? 0 : AMBIENT_FLAT;
        if (xOn !== lastX) {
          lastX = xOn;
          shaded.forEach((s) => (s.mesh.material = xOn ? dbgMat : s.mat));
        }
        envViz.visible = xOn;
        knot.rotation.y = t * 0.35;
        knot.rotation.x = Math.sin(t * 0.3) * 0.3;
        return on
          ? `IBL ${intensity.toFixed(2)}× · ROUGHNESS ${rough.toFixed(2)} · ENV PMREM CubeUV`
          : `IBL OFF · ROUGHNESS ${rough.toFixed(2)} · ENV Flat Ambient (${AMBIENT_FLAT.toFixed(1)})`;
      };
    } else if (conceptId === 'area-lights') {
      RectAreaLightUniformsLib.init();
      scene.environment = null;
      scene.background = new THREE.Color(0x050509);
      floorGrid.visible = false;
      hemi.intensity = 0.07;
      keyLight.visible = false;

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 40),
        new THREE.MeshStandardMaterial({ color: 0x2b2d36, roughness: 0.2, metalness: 0.05 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const sculpt: Array<{ mesh: THREE.Mesh; spin: number }> = [];
      const addSculpt = (geo: THREE.BufferGeometry, color: number, rough: number, x: number, y: number, z: number, spin = 0, flat = false) => {
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.1, flatShading: flat }));
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        sculpt.push({ mesh: m, spin });
        return m;
      };
      addSculpt(new THREE.IcosahedronGeometry(0.9, 1), 0xd9d9e3, 0.4, -2.2, 0.92, 0.2, 0.3, true);
      addSculpt(new THREE.BoxGeometry(1.2, 1.2, 1.2), 0xe8c07a, 0.5, 0, 0.6, 0.8, 0.2).rotation.y = 0.5;
      addSculpt(new THREE.CylinderGeometry(0.45, 0.45, 2.4, 40), 0x7aa7e8, 0.35, 2.3, 1.2, -0.4);
      addSculpt(new THREE.TorusGeometry(0.7, 0.22, 24, 64), 0xe87a9a, 0.3, -0.5, 0.95, 2.4, 0.4);

      const PANEL_H = 1.4;
      const PANEL_POS = new THREE.Vector3(0, 3.6, -2.6);
      const AIM = new THREE.Vector3(0, 0.4, 1.0);

      const rect = new THREE.RectAreaLight(0xfff2e0, 6, 3.6, PANEL_H);
      rect.position.copy(PANEL_POS);
      rect.lookAt(AIM);
      scene.add(rect);
      const emitN = new THREE.Vector3(0, 0, -1).applyQuaternion(rect.quaternion); // emission direction

      // Visible emitter quad + dark housing behind it
      const panelMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
      const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), panelMat);
      panelMesh.position.copy(PANEL_POS);
      panelMesh.quaternion.copy(rect.quaternion);
      scene.add(panelMesh);
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.7 })
      );
      housing.quaternion.copy(rect.quaternion);
      housing.position.copy(PANEL_POS).addScaledVector(emitN, -0.07);
      scene.add(housing);

      // OFF: tiny harsh point light at the panel centre (with a hard shadow)
      const pointLight = new THREE.PointLight(0xfff0dc, 0, 0, 2);
      pointLight.position.copy(PANEL_POS).addScaledVector(emitN, 0.06);
      pointLight.castShadow = true;
      pointLight.shadow.mapSize.set(1024, 1024);
      pointLight.shadow.bias = -0.002;
      pointLight.shadow.camera.near = 0.3;
      pointLight.shadow.camera.far = 30;
      scene.add(pointLight);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 16, 12),
        new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(6, 5.6, 4.8) })
      );
      bulb.position.copy(pointLight.position);
      scene.add(bulb);

      // X-Ray: quad bounds, normal arrow, illuminance rings on the floor
      const xr = new THREE.Group();
      xr.visible = false;
      scene.add(xr);
      const quadOutline = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-0.5, -0.5, 0),
          new THREE.Vector3(0.5, -0.5, 0),
          new THREE.Vector3(0.5, 0.5, 0),
          new THREE.Vector3(-0.5, 0.5, 0),
        ]),
        new THREE.LineBasicMaterial({ color: 0x22d3ee, toneMapped: false })
      );
      quadOutline.position.copy(PANEL_POS);
      quadOutline.quaternion.copy(rect.quaternion);
      xr.add(quadOutline);
      xr.add(new THREE.ArrowHelper(emitN, PANEL_POS, 2.0, 0xfacc15, 0.35, 0.2));

      const hitT = PANEL_POS.y / -emitN.y;
      const hit = PANEL_POS.clone().addScaledVector(emitN, hitT); // where the normal meets the floor
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
      }
      const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
      const RING_E = [0.5, 0.25, 0.12];
      const RING_COL = [0xfacc15, 0xfb923c, 0xf43f5e];
      const rings = RING_E.map((_, i) => {
        const r = new THREE.LineLoop(ringGeo, new THREE.LineBasicMaterial({ color: RING_COL[i], toneMapped: false }));
        r.rotation.x = -Math.PI / 2;
        r.position.set(hit.x, 0.02, hit.z);
        xr.add(r);
        return r;
      });
      const centerDist = PANEL_POS.distanceTo(hit);

      // Floor illuminance from the emitter (area: L·A·cosS·cosL/d², point: I·cosS/d²)
      const floorE = (px: number, on: boolean, intensity: number, area: number) => {
        const dx = px - PANEL_POS.x;
        const dy = -PANEL_POS.y;
        const dz = hit.z - PANEL_POS.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        const d = Math.sqrt(d2);
        const cosS = Math.max(0, -dy / d);
        if (on) {
          const cosL = Math.max(0, (dx * emitN.x + dy * emitN.y + dz * emitN.z) / d);
          return (intensity * area * cosL * cosS) / d2;
        }
        return (intensity * 7 * cosS) / d2;
      };

      disposePost = () => {
        pointLight.shadow.dispose();
        ringGeo.dispose();
        housing.geometry.dispose();
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const w = p.width ?? 3.6;
        const inten = p.intensity ?? 6;
        const area = w * PANEL_H;

        rect.width = w;
        rect.height = PANEL_H;
        rect.intensity = on ? inten : 0;
        pointLight.intensity = on ? 0 : inten * 7;
        pointLight.shadow.autoUpdate = !on;
        bulb.visible = !on;
        panelMat.color.setRGB(on ? 3.2 : 0.05, on ? 3.0 : 0.05, on ? 2.6 : 0.05);
        panelMesh.scale.set(w, PANEL_H, 1);
        housing.scale.set(w + 0.12, PANEL_H + 0.12, 0.12);
        sculpt.forEach((s, i) => {
          if (s.spin) s.mesh.rotation.y = t * s.spin + i;
        });

        xr.visible = xOn;
        if (xOn) {
          quadOutline.scale.set(w, PANEL_H, 1);
          quadOutline.visible = on;
          rings.forEach((ring, i) => {
            let r = -1;
            for (let s = 0; s <= 240; s++) {
              if (floorE(hit.x + s * 0.05, on, inten, area) < RING_E[i]) break;
              r = s * 0.05;
            }
            ring.visible = r > 0.05;
            ring.scale.setScalar(Math.max(r, 0.001));
          });
        }

        if (on) {
          const hAng = (2 * Math.atan(w / 2 / centerDist) * 180) / Math.PI;
          const vAng = (2 * Math.atan(PANEL_H / 2 / centerDist) * 180) / Math.PI;
          return `RectAreaLight · ${w.toFixed(1)}×${PANEL_H.toFixed(1)} m = ${area.toFixed(2)} m² · I ${inten.toFixed(1)} · SPREAD ${hAng.toFixed(0)}°×${vAng.toFixed(0)}°`;
        }
        return `PointLight · AREA ≈ 0 m² · I ${(inten * 7).toFixed(0)} cd · SPREAD ~0° (pinpoint)`;
      };
    } else if (conceptId === 'shadow-bias-acne-peter-panning') {
      scene.environment = null;
      scene.background = new THREE.Color(0x07070b);
      floorGrid.visible = false;
      hemi.intensity = 0.3;
      // Nearest-compare map: each texel is a crisp step, so acne reads as hard zebra stripes
      renderer.shadowMap.type = THREE.BasicShadowMap;

      const SM = 1024;
      const EXT = 5.5;
      const NEAR = 2;
      const FAR = 31;
      const RANGE = FAR - NEAR; // metres spanned by the 0..1 shadow depth
      const TEXEL = (2 * EXT) / SM; // metres per shadow texel in the light plane
      const ELEV = (32 * Math.PI) / 180; // slightly grazing light
      const DIST = 14;
      const FLOOR_R = 4.8;

      keyLight.color.set(0xfff4e6);
      keyLight.intensity = 2.8;
      keyLight.shadow.mapSize.set(SM, SM);
      const sc = keyLight.shadow.camera;
      sc.left = -EXT;
      sc.right = EXT;
      sc.top = EXT;
      sc.bottom = -EXT;
      sc.near = NEAR;
      sc.far = FAR;
      sc.updateProjectionMatrix();

      // FrontSide shadow pass stores the lit surface itself (classic acne setup) — back-face
      // rendering would hide most of the artifact on closed meshes.
      const mk = (color: number, rough: number) => {
        const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
        m.shadowSide = THREE.FrontSide;
        return m;
      };

      const floor = new THREE.Mesh(new THREE.CircleGeometry(FLOOR_R, 96), mk(0xd7d8e0, 0.65));
      floor.rotation.x = -Math.PI / 2;
      floor.castShadow = true;
      floor.receiveShadow = true;
      scene.add(floor);

      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.15, 96, 64), mk(0xe6e2ea, 0.45));
      sphere.position.set(-1.9, 1.15, 0.5);
      sphere.castShadow = true;
      sphere.receiveShadow = true;
      scene.add(sphere);

      const PLINTH = 1.7;
      const plinth = new THREE.Mesh(new RoundedBoxGeometry(PLINTH, 1.3, PLINTH, 5, 0.1), mk(0x8b5cf6, 0.5));
      plinth.position.set(1.8, 0.65, -0.4);
      plinth.rotation.y = 0.35;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.7, 24), mk(0xf5b82e, 0.4));
      post.position.set(0.0, 0.85, 2.1);
      post.castShadow = true;
      post.receiveShadow = true;
      scene.add(post);

      // X-Ray: contact-seam rings at the base of every caster
      const seamMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, depthTest: false, transparent: true });
      const seams = new THREE.Group();
      const half = PLINTH / 2 + 0.04;
      const seamSquare = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-half, 0, -half),
          new THREE.Vector3(half, 0, -half),
          new THREE.Vector3(half, 0, half),
          new THREE.Vector3(-half, 0, half),
        ]),
        seamMat
      );
      seamSquare.position.set(plinth.position.x, 0.03, plinth.position.z);
      seamSquare.rotation.y = plinth.rotation.y;
      seams.add(seamSquare);
      const circlePts = (r: number) =>
        Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * Math.PI * 2) * r, 0, Math.sin((i / 48) * Math.PI * 2) * r));
      const seamPost = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePts(0.2)), seamMat);
      seamPost.position.set(post.position.x, 0.03, post.position.z);
      seams.add(seamPost);
      const seamSphere = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePts(0.32)), seamMat);
      seamSphere.position.set(sphere.position.x, 0.03, sphere.position.z);
      seams.add(seamSphere);
      seams.renderOrder = 5;
      scene.add(seams);

      // X-Ray: light-space shadow-texel grid (every 16 texels) projected onto the floor
      const gridU = {
        uShadowMatrix: { value: new THREE.Matrix4() },
        uSize: { value: SM },
        uCell: { value: 16 },
      };
      const texelGrid = new THREE.Mesh(
        new THREE.CircleGeometry(FLOOR_R, 96),
        new THREE.ShaderMaterial({
          uniforms: gridU,
          transparent: true,
          depthWrite: false,
          vertexShader: `
            varying vec3 vW;
            void main() {
              vec4 w = modelMatrix * vec4(position, 1.0);
              vW = w.xyz;
              gl_Position = projectionMatrix * viewMatrix * w;
            }
          `,
          fragmentShader: `
            uniform mat4 uShadowMatrix;
            uniform float uSize;
            uniform float uCell;
            varying vec3 vW;
            void main() {
              vec4 sc = uShadowMatrix * vec4(vW, 1.0);
              vec2 uv = sc.xy / sc.w * uSize / uCell;
              vec2 fw = max(fwidth(uv), vec2(1e-5));
              vec2 g = abs(fract(uv - 0.5) - 0.5) / fw;
              float line = 1.0 - min(min(g.x, g.y), 1.0);
              float fade = 1.0 - smoothstep(0.3, 0.6, max(fw.x, fw.y));
              float a = line * fade * 0.6;
              if (a < 0.01) discard;
              gl_FragColor = vec4(0.13, 0.83, 0.93, a);
            }
          `,
        })
      );
      texelGrid.rotation.x = -Math.PI / 2;
      texelGrid.position.y = 0.02;
      texelGrid.renderOrder = 4;
      scene.add(texelGrid);

      // X-Ray: live diagnostic label (screen-space overlay)
      overlayScene = new THREE.Scene();
      const diag = createLabelSprite(1.05, 0.3);
      overlayScene.add(diag.mesh);
      layoutOverlay = (aspect) => diag.mesh.position.set(aspect - 0.6, 0.78, 0);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const db = on ? (p.depthBias ?? -0.0006) : 0;
        const nb = on ? (p.normalBias ?? 0.025) : 0;
        keyLight.shadow.bias = db;
        keyLight.shadow.normalBias = nb;

        // Drifting light so the stripes visibly crawl
        const az = 0.75 + Math.sin(t * 0.45) * 0.28;
        keyLight.position.set(
          Math.cos(ELEV) * Math.cos(az) * DIST,
          Math.sin(ELEV) * DIST,
          Math.cos(ELEV) * Math.sin(az) * DIST
        );
        keyLight.updateMatrixWorld();
        keyLight.target.updateMatrixWorld();
        keyLight.shadow.updateMatrices(keyLight);
        gridU.uShadowMatrix.value.copy(keyLight.shadow.matrix);

        // Shift of the compared depth along the light ray (m) vs what the texel slope demands
        const cosN = Math.sin(ELEV); // floor normal · light direction
        const cover = -db * RANGE + nb * cosN;
        const required = TEXEL / Math.tan(ELEV); // texel × tan(angle between normal and light)
        const gap = Math.max(0, cover) * Math.cos(ELEV); // contact detachment on the floor (m)
        let status: 'ACNE' | 'CALIBRATED' | 'PETER PANNING' = 'CALIBRATED';
        if (!on || cover < required) status = 'ACNE';
        else if (gap > 0.05) status = 'PETER PANNING';
        const artifact = status === 'ACNE' ? 'Acne' : status === 'PETER PANNING' ? 'Detached' : 'Clean';

        seams.visible = xOn;
        texelGrid.visible = xOn;
        diag.mesh.visible = xOn;
        if (xOn) {
          const color = status === 'ACNE' ? '#f87171' : status === 'CALIBRATED' ? '#4ade80' : '#fbbf24';
          diag.setText(
            [status, `shift ${(cover * 100).toFixed(1)} cm · need ${(required * 100).toFixed(1)} cm`, `contact gap ${(gap * 100).toFixed(1)} cm`],
            color
          );
        }
        return `Depth Bias ${db.toFixed(4)} · Normal Bias ${nb.toFixed(3)} · Artifact ${artifact}${gap > 0.005 ? ` (gap ${(gap * 100).toFixed(1)} cm)` : ''}`;
      };
    } else if (conceptId === 'clear-coat') {
      scene.background = new THREE.Color(0x07070b);
      floorGrid.visible = false;
      hemi.visible = false;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const iblRT = createIblEnvironment(renderer);
      scene.environment = iblRT.texture;
      disposeExtra = () => iblRT.dispose();

      // Warm key (casts the contact shadows) + cool cyan rim
      keyLight.color.set(0xffc98a);
      keyLight.intensity = 1.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      const rim = new THREE.DirectionalLight(0x22d3ee, 2.4);
      rim.position.set(-6, 3.5, -5);
      scene.add(rim);

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(9, 64),
        new THREE.MeshStandardMaterial({ color: 0x14141c, roughness: 0.4, metalness: 0.2 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      // Procedural metallic-flake normal map: random micro-facets under the lacquer
      const FLAKE = 256;
      const flakeData = new Uint8Array(FLAKE * FLAKE * 4);
      let seed = 1337;
      const rnd = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < FLAKE * FLAKE; i++) {
        const nx = (rnd() - 0.5) * 1.1;
        const ny = (rnd() - 0.5) * 1.1;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        flakeData[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
        flakeData[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        flakeData[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        flakeData[i * 4 + 3] = 255;
      }
      const flakeTex = new THREE.DataTexture(flakeData, FLAKE, FLAKE, THREE.RGBAFormat);
      flakeTex.wrapS = THREE.RepeatWrapping;
      flakeTex.wrapT = THREE.RepeatWrapping;
      flakeTex.repeat.set(6, 6);
      flakeTex.magFilter = THREE.LinearFilter;
      flakeTex.minFilter = THREE.LinearMipmapLinearFilter;
      flakeTex.generateMipmaps = true;
      flakeTex.needsUpdate = true;

      // X-Ray: analytic two-lobe visualisation (GGX base lobe, GGX coat lobe, Schlick Fresnel boost)
      const keyDir = new THREE.Vector3();
      const rimDir = new THREE.Vector3();
      const makeXray = (hex: number) =>
        new THREE.ShaderMaterial({
          uniforms: {
            uBase: { value: new THREE.Color(hex) },
            uCoat: { value: 1 },
            uBaseRough: { value: 0.45 },
            uCoatRough: { value: 0.05 },
            uKeyDir: { value: keyDir },
            uRimDir: { value: rimDir },
          },
          side: THREE.DoubleSide,
          vertexShader: `
            varying vec3 vN;
            varying vec3 vP;
            void main() {
              vec4 w = modelMatrix * vec4(position, 1.0);
              vP = w.xyz;
              vN = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * w;
            }
          `,
          fragmentShader: `
            uniform vec3 uBase;
            uniform float uCoat;
            uniform float uBaseRough;
            uniform float uCoatRough;
            uniform vec3 uKeyDir;
            uniform vec3 uRimDir;
            varying vec3 vN;
            varying vec3 vP;
            // GGX D normalised to its peak so the lobe WIDTH is what you see
            float lobe(vec3 N, vec3 V, vec3 L, float rough) {
              vec3 H = normalize(L + V);
              float a2 = pow(max(rough * rough, 0.0008), 2.0);
              float nh = max(dot(N, H), 0.0);
              float d = nh * nh * (a2 - 1.0) + 1.0;
              float dn = (a2 / d) * (a2 / d);
              return dn * step(0.0, dot(N, L));
            }
            void main() {
              vec3 N = normalize(vN);
              vec3 V = normalize(cameraPosition - vP);
              if (dot(N, V) < 0.0) N = -N;
              float nv = max(dot(N, V), 0.0);
              float F = 0.04 + 0.96 * pow(1.0 - nv, 5.0); // Schlick, clearcoat IOR 1.5
              float coatF = F * uCoat;
              float baseL = max(lobe(N, V, uKeyDir, uBaseRough), lobe(N, V, uRimDir, uBaseRough) * 0.8);
              float coatL = max(lobe(N, V, uKeyDir, uCoatRough), lobe(N, V, uRimDir, uCoatRough));
              vec3 col = uBase * (0.1 + 0.2 * max(dot(N, uKeyDir), 0.0));
              col += vec3(0.2, 0.45, 1.0) * pow(baseL, 0.7) * (1.0 - coatF);        // broad base lobe (blue)
              col += vec3(1.0, 0.18, 0.62) * coatF * 1.6;                           // grazing Fresnel boost (magenta)
              col += vec3(1.0) * pow(coatL, 0.2) * step(0.001, uCoat) * (0.35 + 0.65 * uCoat); // sharp coat lobe (white)
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        });

      const crimson = new THREE.MeshPhysicalMaterial({
        color: 0x9b1230,
        metalness: 0.75,
        roughness: 0.45,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        normalMap: flakeTex,
        normalScale: new THREE.Vector2(0.55, 0.55),
        side: THREE.DoubleSide,
      });
      const cobalt = crimson.clone();
      cobalt.color.set(0x1c3fae);

      const items: Array<{ mesh: THREE.Mesh; paint: THREE.MeshPhysicalMaterial; xray: THREE.ShaderMaterial }> = [];
      const addItem = (geo: THREE.BufferGeometry, paint: THREE.MeshPhysicalMaterial, hex: number) => {
        const xray = makeXray(hex);
        const mesh = new THREE.Mesh(geo, paint);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        items.push({ mesh, paint, xray });
        return mesh;
      };

      // Sculpted bonnet: curved hood with a raised centre power-bulge
      const hoodGeo = new THREE.PlaneGeometry(4.6, 2.8, 120, 64);
      const hp = hoodGeo.getAttribute('position');
      for (let i = 0; i < hp.count; i++) {
        const u = hp.getX(i) / 2.3;
        const v = hp.getY(i) / 1.4;
        const dome = Math.pow(Math.max(0, 1 - u * u), 0.75);
        const h = 0.85 * dome * (1 - 0.38 * v * v) + 0.16 * Math.exp(-(u * u) / 0.045) * (1 - 0.4 * v * v);
        hp.setZ(i, h);
      }
      hoodGeo.rotateX(-Math.PI / 2);
      hoodGeo.computeVertexNormals();
      const hood = addItem(hoodGeo, crimson, 0x9b1230);
      hood.position.set(0, 1.0, -0.8);

      const flakeSpheres: Array<[number, number, number, number, boolean]> = [
        [-2.6, 0.6, 1.9, 0.6, false],
        [-0.9, 0.42, 2.6, 0.42, true],
        [1.2, 0.72, 2.0, 0.72, false],
      ];
      for (const [x, y, z, r, blue] of flakeSpheres) {
        const m = addItem(new THREE.SphereGeometry(r, 72, 48), blue ? cobalt : crimson, blue ? 0x1c3fae : 0x9b1230);
        m.position.set(x, y, z);
      }
      const knot = addItem(new THREE.TorusKnotGeometry(0.5, 0.17, 160, 24), cobalt, 0x1c3fae);
      knot.position.set(3.1, 0.95, 0.4);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const coat = on ? (p.coat ?? 1) : 0;
        const coatR = p.coatRoughness ?? 0.05;
        keyDir.copy(keyLight.position).normalize();
        rimDir.copy(rim.position).normalize();
        for (const it of items) {
          it.paint.clearcoat = coat;
          it.paint.clearcoatRoughness = coatR;
          it.xray.uniforms.uCoat.value = coat;
          it.xray.uniforms.uCoatRough.value = coatR;
          it.xray.uniforms.uBaseRough.value = it.paint.roughness;
          it.mesh.material = xOn ? it.xray : it.paint;
        }
        hood.rotation.y = Math.sin(t * 0.3) * 0.22;
        knot.rotation.y = t * 0.5;
        knot.rotation.x = t * 0.31;
        const dual = coat > 0.01;
        return `Clearcoat ${coat.toFixed(2)} · Coat Roughness ${coatR.toFixed(2)} · Lobes ${dual ? 'Dual (Base + Coat)' : 'Single Base'}`;
      };
    } else if (conceptId === 'pcf-pcss-soft-shadows') {
      scene.environment = null;
      scene.background = new THREE.Color(0x0b0b10);
      floorGrid.visible = false;
      hemi.intensity = 0.55;

      const SM_SOFT = 2048;
      const SM_HARD = 512;
      const EXT = 8;
      const NEAR = 2;
      const FAR = 46;
      const RANGE = FAR - NEAR;
      const DIST = 24;
      const AZ = 0.9;
      const OBELISK_H = 4.68;
      const TAN_PER_PX = 0.01; // light angular size per px of Shadow Softness

      keyLight.color.set(0xfff3e0);
      keyLight.intensity = 2.2;
      keyLight.shadow.bias = -0.0003;
      keyLight.shadow.normalBias = 0.01;
      const sc = keyLight.shadow.camera;
      sc.left = -EXT;
      sc.right = EXT;
      sc.top = EXT;
      sc.bottom = -EXT;
      sc.near = NEAR;
      sc.far = FAR;
      sc.updateProjectionMatrix();

      // Floor: stock three.js PCF, with its getShadow() swapped for a real PCSS kernel
      // (blocker search by bisection on the comparison sampler → penumbra ∝ occluder distance).
      const pcssU = {
        uTanPerPx: { value: TAN_PER_PX },
        uTexelWorld: { value: (2 * EXT) / SM_SOFT },
        uDepthRange: { value: RANGE },
      };
      const PCSS_GLSL = `
        uniform float uTanPerPx;
        uniform float uTexelWorld;
        uniform float uDepthRange;

        float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {

          float shadow = 1.0;
          shadowCoord.xyz /= shadowCoord.w;
          shadowCoord.z += shadowBias;

          bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
          bool frustumTest = inFrustum && shadowCoord.z <= 1.0;

          if ( frustumTest ) {

            vec2 texel = 1.0 / shadowMapSize;
            float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;

            // 1) Blocker search: bisection on the depth-compare sampler recovers the occluder depth per tap
            float maxR = shadowRadius * 4.0;
            float span = 14.0 / uDepthRange;
            float sumDz = 0.0;
            float cnt = 0.0;
            for ( int i = 0; i < 12; i ++ ) {
              vec2 uv = shadowCoord.xy + vogelDiskSample( i, 12, phi ) * maxR * texel;
              if ( texture( shadowMap, vec3( uv, shadowCoord.z ) ) < 0.5 ) {
                float lo = shadowCoord.z - span;
                float hi = shadowCoord.z;
                for ( int j = 0; j < 8; j ++ ) {
                  float mid = 0.5 * ( lo + hi );
                  if ( texture( shadowMap, vec3( uv, mid ) ) > 0.5 ) lo = mid; else hi = mid;
                }
                sumDz += shadowCoord.z - lo;
                cnt += 1.0;
              }
            }

            if ( cnt > 0.5 ) {
              // 2) Penumbra width = occluder distance × light angular size → kernel radius in texels
              float dz = ( sumDz / cnt ) * uDepthRange;
              float rTex = clamp( 0.5 * dz * uTanPerPx * shadowRadius / uTexelWorld, 1.0, maxR );

              // 3) Filter: 16 Vogel taps, each a hardware 2×2 PCF comparison
              float acc = 0.0;
              for ( int k = 0; k < 16; k ++ ) {
                acc += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( k, 16, phi ) * rTex * texel, shadowCoord.z ) );
              }
              shadow = acc / 16.0;
            }

          }

          return mix( 1.0, shadow, shadowIntensity );

        }
      `;
      const stockChunk = THREE.ShaderChunk.shadowmap_pars_fragment;
      const iStart = stockChunk.indexOf('float getShadow( sampler2DShadow shadowMap');
      const iRet = iStart >= 0 ? stockChunk.indexOf('return mix( 1.0, shadow, shadowIntensity );', iStart) : -1;
      const iEnd = iRet >= 0 ? stockChunk.indexOf('}', iRet) + 1 : -1;
      const patchedChunk = iStart >= 0 && iEnd > 0 ? stockChunk.slice(0, iStart) + PCSS_GLSL + stockChunk.slice(iEnd) : null;

      const floorMat = new THREE.MeshStandardMaterial({ color: 0xe6e5ec, roughness: 0.95, metalness: 0 });
      floorMat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, pcssU);
        if (patchedChunk) {
          shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', patchedChunk);
        }
      };
      floorMat.customProgramCacheKey = () => 'soft-shadow-pcss-floor';
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      // Obelisk: stone base, square tapered shaft, pyramidion
      const stone = new THREE.MeshStandardMaterial({ color: 0xf2f0f6, roughness: 0.5, metalness: 0.05 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 1.0), stone);
      base.position.y = 0.09;
      const shaftGeo = new THREE.CylinderGeometry(0.16, 0.3, 4.0, 4, 1);
      shaftGeo.rotateY(Math.PI / 4);
      const shaft = new THREE.Mesh(shaftGeo, stone);
      shaft.position.y = 2.18;
      const tipGeo = new THREE.ConeGeometry(0.16, 0.5, 4);
      tipGeo.rotateY(Math.PI / 4);
      const tip = new THREE.Mesh(tipGeo, stone);
      tip.position.y = 4.43;
      for (const m of [base, shaft, tip]) {
        m.castShadow = true;
        scene.add(m);
      }

      // Elevated floating rings → long, very soft shadows
      const ringMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.35, metalness: 0.3 });
      const rings: Array<{ mesh: THREE.Mesh; y: number; phase: number }> = [];
      [
        [0.95, 2.1],
        [0.75, 3.1],
        [0.55, 4.0],
      ].forEach(([r, y], i) => {
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 16, 80), ringMat);
        mesh.position.y = y;
        mesh.castShadow = true;
        scene.add(mesh);
        rings.push({ mesh, y, phase: i * 1.7 });
      });

      // X-Ray: distance gradient ribbon along the shadow axis (cyan = contact, magenta = far penumbra)
      const N_SEG = 24;
      const ribbonGeo = new THREE.BufferGeometry();
      ribbonGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N_SEG + 1) * 2 * 3), 3));
      const ribbonCol = new Float32Array((N_SEG + 1) * 2 * 3);
      for (let k = 0; k <= N_SEG; k++) {
        const f = k / N_SEG;
        for (let side = 0; side < 2; side++) {
          const o = (k * 2 + side) * 3;
          ribbonCol[o] = f;
          ribbonCol[o + 1] = 0.9 - 0.7 * f;
          ribbonCol[o + 2] = 1.0 - 0.2 * f;
        }
      }
      ribbonGeo.setAttribute('color', new THREE.BufferAttribute(ribbonCol, 3));
      const ribbonIdx: number[] = [];
      for (let k = 0; k < N_SEG; k++) {
        const a = k * 2;
        ribbonIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      ribbonGeo.setIndex(ribbonIdx);
      const ribbon = new THREE.Mesh(
        ribbonGeo,
        new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthTest: false, side: THREE.DoubleSide, toneMapped: false })
      );
      ribbon.renderOrder = 4;
      scene.add(ribbon);

      // X-Ray: sample-kernel rings (+ the 16 Vogel taps) at base / mid / tip of the shadow
      const STATIONS = [0.12, 0.5, 0.95];
      const kernelGroup = new THREE.Group();
      kernelGroup.renderOrder = 5;
      const kernels = STATIONS.map((_, i) => {
        const f = i / (STATIONS.length - 1);
        const col = new THREE.Color(f, 0.9 - 0.7 * f, 1.0 - 0.2 * f);
        const g = new THREE.Group();
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.94, 1, 64),
          new THREE.MeshBasicMaterial({ color: col, depthTest: false, side: THREE.DoubleSide, transparent: true, opacity: 0.95, toneMapped: false })
        );
        ring.rotation.x = -Math.PI / 2;
        g.add(ring);
        const ptsGeo = new THREE.BufferGeometry();
        ptsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
        const pts = new THREE.Points(ptsGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, depthTest: false, toneMapped: false }));
        pts.frustumCulled = false;
        g.add(pts);
        kernelGroup.add(g);
        return { g, ring, pts };
      });
      scene.add(kernelGroup);

      overlayScene = new THREE.Scene();
      const info = createLabelSprite(1.15, 0.3);
      overlayScene.add(info.mesh);
      layoutOverlay = (aspect) => info.mesh.position.set(aspect - 0.66, 0.78, 0);

      const axisX = -Math.cos(AZ);
      const axisZ = -Math.sin(AZ);
      const axisYaw = Math.atan2(axisX, axisZ);
      const GOLDEN = 2.399963229728653;

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const soft = p.softness ?? 6;
        const elevDeg = p.elevation ?? 42;
        const e = (elevDeg * Math.PI) / 180;

        // Real filter-mode switch: nearest 1-tap compare on a coarse map vs PCF/PCSS on a fine map
        const wantType = on ? THREE.PCFShadowMap : THREE.BasicShadowMap;
        if (renderer.shadowMap.type !== wantType) renderer.shadowMap.type = wantType;
        const size = on ? SM_SOFT : SM_HARD;
        if (keyLight.shadow.mapSize.x !== size) keyLight.shadow.mapSize.set(size, size);
        keyLight.shadow.radius = soft;
        const texelWorld = (2 * EXT) / size;
        pcssU.uTexelWorld.value = texelWorld;

        keyLight.position.set(Math.cos(e) * Math.cos(AZ) * DIST, Math.sin(e) * DIST, Math.cos(e) * Math.sin(AZ) * DIST);

        rings.forEach((r, i) => {
          r.mesh.position.y = r.y + Math.sin(t * 0.8 + r.phase) * 0.12;
          r.mesh.rotation.x = Math.PI / 2 + Math.sin(t * 0.6 + r.phase) * 0.3;
          r.mesh.rotation.y = Math.cos(t * 0.5 + r.phase) * 0.25;
          r.mesh.rotation.z = t * (0.3 + i * 0.12);
        });

        // Kernel radius (texels) at floor distance s along the shadow axis: occluder distance dz = s / cos(e)
        const maxR = soft * 4;
        const kernelPx = (s: number) => Math.min(maxR, Math.max(1, (0.5 * (s / Math.cos(e)) * TAN_PER_PX * soft) / texelWorld));
        const tipLen = OBELISK_H / Math.tan(e);
        const rBase = kernelPx(0.35);
        const rTip = kernelPx(tipLen);
        const widthCm = (r: number) => 2 * r * texelWorld * 100;

        ribbon.visible = xOn;
        kernelGroup.visible = xOn && on;
        info.mesh.visible = xOn;
        if (xOn) {
          const rp = ribbonGeo.getAttribute('position') as THREE.BufferAttribute;
          const s0 = 0.35;
          for (let k = 0; k <= N_SEG; k++) {
            const s = s0 + ((tipLen - s0) * k) / N_SEG;
            const cx = axisX * s;
            const cz = axisZ * s;
            const w = 0.07;
            rp.setXYZ(k * 2, cx - axisZ * w, 0.03, cz + axisX * w);
            rp.setXYZ(k * 2 + 1, cx + axisZ * w, 0.03, cz - axisX * w);
          }
          rp.needsUpdate = true;
          ribbonGeo.computeBoundingSphere();

          kernels.forEach((kn, i) => {
            const s = Math.max(0.35, tipLen * STATIONS[i]);
            kn.g.position.set(axisX * s, 0.035, axisZ * s);
            kn.g.rotation.y = axisYaw;
            const across = kernelPx(s) * texelWorld;
            const along = across / Math.sin(e);
            kn.ring.scale.set(across, along, 1);
            const pp = kn.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
            for (let k = 0; k < 16; k++) {
              const rr = Math.sqrt((k + 0.5) / 16);
              const th = k * GOLDEN;
              pp.setXYZ(k, Math.cos(th) * rr * across, 0, Math.sin(th) * rr * along);
            }
            pp.needsUpdate = true;
          });

          if (on) {
            info.setText(
              ['PCF + PCSS KERNEL', `contact ${widthCm(rBase).toFixed(1)} cm → far ${widthCm(rTip).toFixed(1)} cm`, `penumbra = occluder dist × light size`],
              '#a78bfa'
            );
          } else {
            info.setText(['1-TAP HARD', `edge = 1 texel = ${(texelWorld * 100).toFixed(1)} cm`, `no filtering · no penumbra`], '#f87171');
          }
        }

        return on
          ? `Filter PCF Soft (PCSS) · Blur Radius ${soft.toFixed(1)} px (max ${maxR.toFixed(0)}) · Penumbra Spread ${widthCm(rBase).toFixed(1)} → ${widthCm(rTip).toFixed(0)} cm`
          : `Filter 1-Tap Hard · Blur Radius 0 px · Penumbra Spread 0 cm (texel ${(texelWorld * 100).toFixed(1)} cm)`;
      };
    } else if (conceptId === 'ambient-occlusion-ssao-gtao-rtao') {
      scene.environment = null;
      scene.background = new THREE.Color(0x15151b);
      floorGrid.visible = false;
      hemi.color.set(0xf4efe6);
      hemi.groundColor.set(0x8d8678);
      hemi.intensity = 3.2;
      keyLight.intensity = 1.1;
      keyLight.castShadow = false;
      keyLight.position.set(4, 9, 3);
      camera.near = 0.3;
      camera.far = 60;
      camera.updateProjectionMatrix();

      // Architectural stone courtyard — soft diffuse light, so contact crevices are the star
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9d1c0, roughness: 0.95, metalness: 0 });
      const paveMat = new THREE.MeshStandardMaterial({ color: 0xc2baa8, roughness: 0.95, metalness: 0 });
      const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
      const block = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = stoneMat) => {
        const m = new THREE.Mesh(cubeGeo, mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        scene.add(m);
        return m;
      };

      block(16, 0.4, 16, 0, -0.2, 0, paveMat); // ground slab
      // Back wall: recessed panel + pilasters + lintel = three deep niches
      block(14.4, 4.6, 0.5, 0, 2.3, -6.4);
      for (const px of [-5.9, -1.8, 1.8, 5.9]) block(px === -5.9 || px === 5.9 ? 2.2 : 1.2, 4.6, 0.8, px, 2.3, -5.75);
      block(14.4, 0.9, 0.8, 0, 4.15, -5.75);
      for (const nx of [-3.6, 0, 3.6]) {
        block(0.95, 0.95, 0.95, nx, 0.475, -6.0); // block tucked into each niche
        block(2.4, 0.18, 0.6, nx, 0.09, -5.9, paveMat); // niche sill
      }
      // Tight corner alcove on the left (wall meets pilaster) and a stepped corner on the right
      block(0.8, 3.4, 9.5, -6.6, 1.7, -1.2);
      block(1.4, 0.6, 1.4, -5.7, 0.3, -4.4);
      block(0.9, 0.9, 0.9, -5.55, 1.05, -4.5);
      block(0.8, 3.4, 9.5, 6.6, 1.7, -1.2);
      block(2.0, 0.45, 2.0, 5.5, 0.225, -4.2);
      block(1.2, 0.45, 1.2, 5.9, 0.675, -4.6);

      // Stacked pyramids with hairline gaps
      for (let row = 0; row < 3; row++) {
        const n = 3 - row;
        for (let i = 0; i < n; i++) {
          const b = block(1, 1, 1, -2.6 + (i - (n - 1) / 2) * 1.04, 0.5 + row * 1.02, 1.2);
          if (row === 2) b.rotation.y = 0.12;
        }
      }
      for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) block(0.9, 0.9, 0.9, 2.5 + ix * 0.93, 0.45 + iy * 0.92, 1.6);
      block(2.1, 0.25, 1.1, 2.95, 1.92, 1.6);
      // Sliding block (contact shadow moves with it) + a sphere with a single contact point
      const slider = block(0.8, 0.8, 0.8, 0, 0.4, 3.4);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.55, 40, 28), stoneMat);
      ball.position.set(0.5, 0.55, -1.8);
      scene.add(ball);
      // Columns on square bases
      const colGeo = new THREE.CylinderGeometry(0.36, 0.4, 3.2, 28);
      for (const [cx, cz] of [[-4.6, -1.8], [4.6, -1.8], [-4.6, 2.6], [4.6, 2.6]] as Array<[number, number]>) {
        block(1.2, 0.3, 1.2, cx, 0.15, cz);
        const col = new THREE.Mesh(colGeo, stoneMat);
        col.position.set(cx, 1.9, cz);
        scene.add(col);
        block(1.05, 0.3, 1.05, cx, 3.65, cz);
      }

      // Hemisphere kernel (tangent space, accelerated towards the centre)
      const AO_SAMPLES = 16;
      const kernel: THREE.Vector3[] = [];
      let ks = 1337;
      const krnd = () => {
        ks = (ks * 16807) % 2147483647;
        return ks / 2147483647;
      };
      for (let i = 0; i < AO_SAMPLES; i++) {
        const v = new THREE.Vector3(krnd() * 2 - 1, krnd() * 2 - 1, krnd() + 0.05).normalize();
        const s = i / AO_SAMPLES;
        v.multiplyScalar((0.1 + 0.9 * s * s) * (0.5 + 0.5 * krnd()));
        kernel.push(v);
      }
      const creaseOcc = kernel.filter((k) => k.x < 0).length / AO_SAMPLES; // ideal 90° crease blocks half the hemisphere

      const fsq = createFullscreenPass(renderer);
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let sceneRT = buildRT(2, 2);
      const aoRT = makePostRT(2, 2);

      const aoMat = makePostMaterial(
        {
          tDepth: { value: sceneRT.depthTexture },
          uProj: { value: camera.projectionMatrix },
          uProjInv: { value: camera.projectionMatrixInverse },
          uKernel: { value: kernel },
          uRadius: { value: 0.5 },
          uTexel: { value: new THREE.Vector2(1, 1) },
        },
        `
          uniform sampler2D tDepth;
          uniform mat4 uProj, uProjInv;
          uniform vec3 uKernel[${AO_SAMPLES}];
          uniform float uRadius;
          uniform vec2 uTexel;
          varying vec2 vUv;
          vec3 viewPos(vec2 uv) {
            float d = texture2D(tDepth, uv).x;
            vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
            return v.xyz / v.w;
          }
          float ign(vec2 p) {
            return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
          }
          void main() {
            if (texture2D(tDepth, vUv).x >= 0.99999) { gl_FragColor = vec4(1.0); return; }
            vec3 P = viewPos(vUv);
            vec3 Pr = viewPos(vUv + vec2(uTexel.x, 0.0));
            vec3 Pl = viewPos(vUv - vec2(uTexel.x, 0.0));
            vec3 Pu = viewPos(vUv + vec2(0.0, uTexel.y));
            vec3 Pd = viewPos(vUv - vec2(0.0, uTexel.y));
            vec3 dx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? Pr - P : P - Pl;
            vec3 dy = abs(Pu.z - P.z) < abs(P.z - Pd.z) ? Pu - P : P - Pd;
            vec3 N = normalize(cross(dx, dy));
            float ang = ign(gl_FragCoord.xy) * 6.2831853;
            vec3 rv = vec3(cos(ang), sin(ang), 0.0);
            vec3 T = normalize(rv - N * dot(rv, N));
            vec3 B = cross(N, T);
            mat3 TBN = mat3(T, B, N);
            float occ = 0.0;
            for (int i = 0; i < ${AO_SAMPLES}; i++) {
              vec3 sp = P + TBN * uKernel[i] * uRadius;
              vec4 clip = uProj * vec4(sp, 1.0);
              vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
              float sz = viewPos(uv).z;
              float range = smoothstep(0.0, 1.0, uRadius / max(abs(P.z - sz), 1e-4));
              occ += (sz >= sp.z + 0.03 ? 1.0 : 0.0) * range;
            }
            gl_FragColor = vec4(vec3(1.0 - occ / ${AO_SAMPLES}.0), 1.0);
          }
        `
      );

      const compMat = makePostMaterial(
        {
          tColor: { value: sceneRT.texture },
          tAO: { value: aoRT.texture },
          tDepth: { value: sceneRT.depthTexture },
          uTexel: { value: new THREE.Vector2(1, 1) },
          uStrength: { value: 1.4 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uNear: { value: camera.near },
          uFar: { value: camera.far },
        },
        `
          #include <packing>
          uniform sampler2D tColor, tAO, tDepth;
          uniform vec2 uTexel;
          uniform float uStrength, uOn, uXray, uNear, uFar;
          varying vec2 vUv;
          float lin(vec2 uv) {
            return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
          }
          void main() {
            vec3 hdr = texture2D(tColor, vUv).rgb;
            float vis = 1.0;
            if (uOn > 0.5 || uXray > 0.5) {
              float z0 = lin(vUv);
              float sum = 0.0;
              float wsum = 0.0;
              for (int x = -2; x <= 2; x++) {
                for (int y = -2; y <= 2; y++) {
                  vec2 uv = vUv + vec2(float(x), float(y)) * uTexel;
                  float w = exp(-abs(lin(uv) - z0) * 10.0);
                  sum += texture2D(tAO, uv).r * w;
                  wsum += w;
                }
              }
              vis = pow(clamp(sum / wsum, 0.0, 1.0), uStrength * 1.6);
            }
            gl_FragColor = vec4(hdr * (uOn > 0.5 ? vis : 1.0), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) gl_FragColor = vec4(vec3(vis), 1.0);
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        sceneRT = buildRT(pw, ph);
        aoRT.setSize(pw, ph);
        aoMat.uniforms.tDepth.value = sceneRT.depthTexture;
        aoMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        compMat.uniforms.tColor.value = sceneRT.texture;
        compMat.uniforms.tDepth.value = sceneRT.depthTexture;
        compMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        aoRT.dispose();
        aoMat.dispose();
        compMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        if (on || xOn) {
          aoMat.uniforms.uRadius.value = p.aoRadius ?? 0.5;
          fsq.run(aoMat, aoRT);
        }
        compMat.uniforms.uStrength.value = p.aoStrength ?? 1.4;
        compMat.uniforms.uOn.value = on ? 1 : 0;
        compMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(compMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const strength = p.aoStrength ?? 1.4;
        const radius = p.aoRadius ?? 0.5;
        slider.position.x = Math.sin(t * 0.5) * 3.2;
        if (!on) return 'AO Samples 0 (bypassed) · Radius — · Crevice Contrast 0% (flat ambient)';
        const contrast = (1 - Math.pow(1 - creaseOcc, strength * 1.6)) * 100;
        return `AO Samples ${AO_SAMPLES} · Radius ${radius.toFixed(2)} m · Crevice Contrast −${contrast.toFixed(0)}% (ideal 90° crease vs open floor)`;
      };
    } else if (conceptId === 'planar-reflections') {
      scene.environment = null;
      scene.background = new THREE.Color(0x04050a);
      floorGrid.visible = false;
      hemi.intensity = 0.3;
      keyLight.visible = false;
      camera.near = 0.2;
      camera.far = 80;
      camera.updateProjectionMatrix();

      const cyanLight = new THREE.PointLight(0x38bdf8, 38, 0, 2);
      cyanLight.position.set(-2.5, 3.2, 0.5);
      const magentaLight = new THREE.PointLight(0xec4899, 30, 0, 2);
      magentaLight.position.set(3, 3.0, -1.5);
      scene.add(cyanLight, magentaLight);

      // Obsidian floor: custom shader samples the mirrored-camera render with screen-space UV
      const mirrorUniforms = {
        tMirror: { value: null as THREE.Texture | null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uReflectivity: { value: 0.85 },
        uBlur: { value: 0.15 },
        uTint: { value: new THREE.Color(0x38bdf8) },
      };
      const mirrorFloorMat = new THREE.ShaderMaterial({
        uniforms: mirrorUniforms,
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D tMirror;
          uniform vec2 uRes;
          uniform float uReflectivity, uBlur;
          uniform vec3 uTint;
          varying vec3 vWorld;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main() {
            vec3 V = normalize(cameraPosition - vWorld);
            float ndv = clamp(V.y, 0.0, 1.0);
            float fres = 0.3 + 0.7 * pow(1.0 - ndv, 5.0);            // polished-obsidian Fresnel (F0 ~ 0.3)
            // Mirror camera is a proper rotation with up = -Y, so its image is the main view flipped in X
            vec2 uv = vec2(1.0 - gl_FragCoord.x / uRes.x, gl_FragCoord.y / uRes.y);
            float px = uBlur * 22.0;
            float rot = hash(gl_FragCoord.xy) * 6.2831853;
            vec3 refl = vec3(0.0);
            for (int i = 0; i < 12; i++) {
              float r = sqrt((float(i) + 0.5) / 12.0) * px;
              float a = float(i) * 2.39996323 + rot;
              refl += texture2D(tMirror, uv + vec2(cos(a), sin(a)) * r / uRes).rgb;
            }
            refl /= 12.0;
            refl = mix(refl, refl * uTint * 2.0 + uTint * 0.015, uBlur * 0.5);
            float rr = length(vWorld.xz);
            float fade = 1.0 - smoothstep(9.0, 18.0, rr);
            vec2 g = abs(fract(vWorld.xz / 2.0 - 0.5) - 0.5) / fwidth(vWorld.xz / 2.0);
            float line = 1.0 - min(min(g.x, g.y), 1.0);
            vec3 base = vec3(0.006, 0.008, 0.014) + vec3(0.02, 0.07, 0.11) * line * fade * 0.6;
            gl_FragColor = vec4(base + refl * uReflectivity * fres * fade, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const matteFloorMat = new THREE.MeshStandardMaterial({ color: 0x07080d, roughness: 0.6, metalness: 0.1 });
      const floor: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), mirrorFloorMat);
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      // Glowing animated geometry above the mirror
      const movers: THREE.Object3D[] = [];
      const monoDefs: Array<[number, number, number, number, number]> = [
        [-4.4, -1.2, 0.9, 3.2, 0x22d3ee],
        [-2.2, -4.2, 0.8, 4.4, 0xec4899],
        [2.4, -4.0, 1.0, 3.6, 0xfacc15],
        [4.6, -0.8, 0.8, 2.8, 0x38bdf8],
        [3.6, 3.4, 0.9, 3.0, 0xa78bfa],
        [-3.2, 3.6, 0.8, 2.4, 0x34d399],
      ];
      const monoGeo = new THREE.BoxGeometry(1, 1, 1);
      const monos: Array<{ mesh: THREE.Mesh; h: number; i: number }> = [];
      monoDefs.forEach(([x, z, w, h, hex], i) => {
        const mesh = new THREE.Mesh(
          monoGeo,
          new THREE.MeshStandardMaterial({ color: 0x0b0d14, emissive: hex, emissiveIntensity: 1.7, roughness: 0.3, metalness: 0.6 })
        );
        mesh.scale.set(w, h, w);
        mesh.position.set(x, h / 2 + 0.4, z);
        scene.add(mesh);
        movers.push(mesh);
        monos.push({ mesh, h, i });
      });

      const ringGeo = new THREE.TorusGeometry(1, 0.05, 12, 96);
      const rings: THREE.Mesh[] = [];
      [
        [1.7, 1.1, 0x22d3ee],
        [2.4, 2.2, 0xec4899],
        [3.1, 3.3, 0xfacc15],
      ].forEach(([r, y, hex]) => {
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(2.6) }));
        ring.scale.setScalar(r);
        ring.position.y = y;
        scene.add(ring);
        rings.push(ring);
        movers.push(ring);
      });

      const hero = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.62, 0.2, 160, 20),
        new THREE.MeshStandardMaterial({ color: 0xdbe7ff, roughness: 0.18, metalness: 0.95, emissive: 0x1d3a66, emissiveIntensity: 0.6 })
      );
      scene.add(hero);
      movers.push(hero);

      const stripGroup = new THREE.Group();
      const stripGeo = new THREE.BoxGeometry(0.07, 0.07, 1.9);
      const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38bdf8).multiplyScalar(3) });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const s = new THREE.Mesh(stripGeo, stripMat);
        s.position.set(Math.cos(a) * 7, 0.45, Math.sin(a) * 7);
        s.rotation.y = -a;
        stripGroup.add(s);
      }
      scene.add(stripGroup);
      movers.push(stripGroup);

      // X-Ray: mirrored virtual camera frustum, reflection-plane grid, inverted ghosts + connector lines
      const xrayGroup = new THREE.Group();
      xrayGroup.visible = false;
      scene.add(xrayGroup);
      const ghostMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
        depthTest: false,
        depthWrite: false,
      });
      const R = new THREE.Matrix4().makeScale(1, -1, 1);
      const ghosts = movers.map((src) => {
        const g = src.clone(true);
        g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.material = ghostMat;
            m.renderOrder = 10;
          }
        });
        g.matrixAutoUpdate = false;
        xrayGroup.add(g);
        return g;
      });
      const planeGrid = new THREE.GridHelper(24, 24, 0x38bdf8, 0x1d5b7a);
      planeGrid.position.y = 0.02;
      const planeGridMat = planeGrid.material as THREE.LineBasicMaterial;
      planeGridMat.transparent = true;
      planeGridMat.opacity = 0.7;
      planeGridMat.depthTest = false;
      planeGrid.renderOrder = 9;
      xrayGroup.add(planeGrid);

      const mirrorCam = new THREE.PerspectiveCamera();
      const helperCam = new THREE.PerspectiveCamera(45, 1, 0.3, 9);
      const frustumHelper = new THREE.CameraHelper(helperCam);
      const fhMat = frustumHelper.material as THREE.LineBasicMaterial;
      fhMat.depthTest = false;
      frustumHelper.renderOrder = 11;
      xrayGroup.add(frustumHelper);
      const camMarker = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, depthTest: false, transparent: true })
      );
      camMarker.renderOrder = 12;
      xrayGroup.add(camMarker);

      const linkPos = new Float32Array(movers.length * 6);
      const linkGeo = new THREE.BufferGeometry();
      linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
      const links = new THREE.LineSegments(
        linkGeo,
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45, depthTest: false })
      );
      links.frustumCulled = false;
      links.renderOrder = 9;
      xrayGroup.add(links);

      const mirrorRT = makePostRT(2, 2, { samples: 4, depth: true });
      mirrorUniforms.tMirror.value = mirrorRT.texture;
      resizePost = (pw, ph) => {
        mirrorRT.setSize(pw, ph);
        mirrorUniforms.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        mirrorRT.dispose();
      };

      const tmp = new THREE.Vector3();
      renderFrame = () => {
        const { enabled: on, xray: xOn } = propsRef.current;
        if (on) {
          // Reflect the camera through y = 0: position mirrored, up flipped, target mirrored
          mirrorCam.fov = camera.fov;
          mirrorCam.aspect = camera.aspect;
          mirrorCam.near = camera.near;
          mirrorCam.far = camera.far;
          mirrorCam.updateProjectionMatrix();
          mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
          mirrorCam.up.set(0, -1, 0);
          mirrorCam.lookAt(0, -orbit.targetY, 0);
          mirrorCam.updateMatrixWorld();

          floor.visible = false;
          xrayGroup.visible = false;
          renderer.setRenderTarget(mirrorRT);
          renderer.clear();
          renderer.render(scene, mirrorCam);
          renderer.setRenderTarget(null);
          floor.visible = true;
        }
        xrayGroup.visible = xOn;
        if (xOn) {
          helperCam.fov = camera.fov;
          helperCam.aspect = camera.aspect;
          helperCam.updateProjectionMatrix();
          helperCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
          helperCam.up.set(0, -1, 0);
          helperCam.lookAt(0, -orbit.targetY, 0);
          helperCam.updateMatrixWorld();
          frustumHelper.update();
          camMarker.position.copy(helperCam.position);
        }
        renderer.clear();
        renderer.render(scene, camera);
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const refl = p.reflectivity ?? 0.85;
        const blur = p.blur ?? 0.15;
        mirrorUniforms.uReflectivity.value = refl;
        mirrorUniforms.uBlur.value = blur;
        floor.material = on ? mirrorFloorMat : matteFloorMat;

        for (const { mesh, h, i } of monos) {
          mesh.position.y = h / 2 + 0.45 + Math.sin(t * 0.8 + i * 1.3) * 0.28;
          mesh.rotation.y = t * (0.25 + i * 0.05) + i;
          (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4 + 0.5 * Math.sin(t * 1.6 + i);
        }
        rings.forEach((r, i) => {
          r.rotation.x = Math.PI / 2 + Math.sin(t * 0.6 + i) * 0.35;
          r.rotation.y = t * (0.4 + i * 0.15) * (i % 2 ? -1 : 1);
          r.position.y = 1.1 + i * 1.1 + Math.sin(t * 0.9 + i * 2) * 0.25;
        });
        hero.position.set(Math.cos(t * 0.55) * 3.4, 2.5 + Math.sin(t * 1.1) * 0.5, Math.sin(t * 0.55) * 3.4);
        hero.rotation.set(t * 0.7, t * 0.9, 0);
        stripGroup.rotation.y = t * 0.12;
        stripMat.color.setRGB(0.22, 0.74, 0.97).multiplyScalar(2.4 + 1.2 * Math.sin(t * 2.4));

        if (xOn) {
          movers.forEach((m, i) => {
            m.updateMatrixWorld(true);
            const g = ghosts[i];
            g.matrix.copy(R).multiply(m.matrixWorld);
            g.matrixWorldNeedsUpdate = true;
            tmp.setFromMatrixPosition(m.matrixWorld);
            linkPos.set([tmp.x, tmp.y, tmp.z, tmp.x, -tmp.y, tmp.z], i * 6);
          });
          linkGeo.getAttribute('position').needsUpdate = true;
        }

        const rtW = Math.round(postSize.x);
        const rtH = Math.round(postSize.y);
        return on
          ? `Render Passes 2 (Main + Mirror) · Reflectivity ${(refl * 100).toFixed(0)}% · Mirror RT ${rtW}×${rtH}`
          : 'Render Passes 1 · Reflectivity 0% (matte floor) · Mirror RT —';
      };
    } else if (conceptId === 'film-grain-sensor-noise') {
      scene.environment = null;
      scene.background = new THREE.Color(0x020203);
      floorGrid.visible = false;
      hemi.intensity = 0.012;
      keyLight.visible = false;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      camera.near = 0.3;
      camera.far = 80;
      camera.updateProjectionMatrix();

      // Curved cyclorama: flat floor → quarter-circle cove → vertical wall (one continuous matte surface)
      const profile: Array<[number, number]> = []; // [z, y]
      const FLOOR_Z0 = 10;
      const COVE_Z = -3;
      const COVE_R = 6;
      for (let i = 0; i <= 12; i++) profile.push([FLOOR_Z0 + ((COVE_Z - FLOOR_Z0) * i) / 12, 0]);
      for (let i = 1; i <= 32; i++) {
        const phi = (i / 32) * (Math.PI / 2);
        profile.push([COVE_Z - COVE_R * Math.sin(phi), COVE_R - COVE_R * Math.cos(phi)]);
      }
      for (let i = 1; i <= 6; i++) profile.push([COVE_Z - COVE_R, COVE_R + (i * 8) / 6]);
      const HALF_W = 20;
      const cycPos = new Float32Array(profile.length * 2 * 3);
      profile.forEach(([z, y], j) => {
        cycPos.set([-HALF_W, y, z, HALF_W, y, z], j * 6);
      });
      const cycIdx: number[] = [];
      for (let j = 0; j < profile.length - 1; j++) {
        const a = j * 2;
        cycIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const cycGeo = new THREE.BufferGeometry();
      cycGeo.setAttribute('position', new THREE.BufferAttribute(cycPos, 3));
      cycGeo.setIndex(cycIdx);
      cycGeo.computeVertexNormals();
      const cyc = new THREE.Mesh(
        cycGeo,
        new THREE.MeshStandardMaterial({ color: 0xa4a4ac, roughness: 1, metalness: 0, side: THREE.DoubleSide })
      );
      cyc.receiveShadow = true;
      scene.add(cyc);

      // Silhouette bust on a plinth + pillars (near-black so shadows & rims read as pure shape)
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.75, metalness: 0.05 });
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.5), darkMat);
      plinth.position.set(0, 0.55, -1.2);
      const shoulders = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), darkMat);
      shoulders.scale.set(1.15, 0.5, 0.55);
      shoulders.position.set(0, 1.55, -1.2);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.55, 20), darkMat);
      neck.position.set(0, 2.05, -1.2);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 24), darkMat);
      head.scale.set(0.88, 1.1, 0.95);
      head.position.set(0, 2.65, -1.2);
      const pillarGeo = new THREE.CylinderGeometry(0.5, 0.55, 1, 28);
      const pillars: THREE.Mesh[] = [];
      for (const [px, pz, ph] of [
        [-4.2, -2.4, 5.6],
        [4.2, -2.4, 5.6],
        [-7, -4.4, 4.0],
        [7, -4.4, 4.0],
      ] as Array<[number, number, number]>) {
        const pil = new THREE.Mesh(pillarGeo, darkMat);
        pil.scale.set(1, ph, 1);
        pil.position.set(px, ph / 2, pz);
        pillars.push(pil);
      }
      for (const m of [plinth, shoulders, neck, head, ...pillars]) {
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      }

      // Single soft spotlight: smooth dark radial falloff (the banding-prone ramps)
      const spot = new THREE.SpotLight(0xfff0dc, 760, 0, 0.5, 1.0, 2);
      spot.position.set(0.5, 8, 5.5);
      spot.target.position.set(0, 2.5, -7);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.camera.near = 2;
      spot.shadow.camera.far = 40;
      spot.shadow.bias = -0.0004;
      spot.shadow.radius = 4;
      scene.add(spot, spot.target);

      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const grainMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          uOn: { value: 1 },
          uGrain: { value: 0.09 },
          uSize: { value: 1.5 },
          uPR: { value: renderer.getPixelRatio() },
          uXray: { value: 0 },
          uTime: { value: 0 },
        },
        `
          uniform sampler2D tScene;
          uniform float uOn, uGrain, uSize, uPR, uXray, uTime;
          varying vec2 vUv;
          float hash12(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }
          // Irwin–Hall (3 uniforms) ≈ gaussian, unit variance
          float grainNoise(vec2 cell, float seed) {
            float n = hash12(cell + seed * vec2(37.0, 17.0))
                    + hash12(cell * 1.37 + seed * vec2(11.0, 53.0) + 5.0)
                    + hash12(cell * 0.71 + seed * vec2(7.0, 29.0) + 19.0);
            return (n - 1.5) * 2.0;
          }
          // Luminance weighting: full strength in shadows & midtones, tapering to ~0 in highlights
          float lumaWeight(float l) { return 1.0 - smoothstep(0.45, 0.95, l); }
          void main() {
            vec3 hdr = texture2D(tScene, vUv).rgb;
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            vec3 c = gl_FragColor.rgb;
            float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
            float w = lumaWeight(luma);
            vec2 cell = floor(gl_FragCoord.xy / (uSize * uPR));
            float n = grainNoise(cell, floor(uTime * 24.0));
            float amp = uGrain * 0.6 * n * w * uOn;
            c += vec3(amp);
            // Low-precision display path: 6-bit steps expose shadow banding unless noise dithers them
            c = floor(clamp(c, 0.0, 1.0) * 63.0 + 0.5) / 63.0;
            gl_FragColor = vec4(c, 1.0);

            if (uXray > 0.5) {
              float field = 0.5 + amp * 4.0;
              vec3 col = vec3(field);
              vec2 b = (vUv - vec2(0.66, 0.05)) / vec2(0.31, 0.3);
              if (b.x >= -0.01 && b.x <= 1.01 && b.y >= -0.01 && b.y <= 1.01) {
                float curve = lumaWeight(b.x);
                vec3 p = vec3(0.02, 0.02, 0.05);
                if (b.y > 0.14 && b.y < curve * 0.86 + 0.14) p = vec3(0.16, 0.18, 0.5);
                if (b.y <= 0.1) p = vec3(b.x);                                   // luminance ramp axis
                float line = 1.0 - smoothstep(0.0, 0.02, abs(b.y - (curve * 0.86 + 0.14)));
                p = mix(p, vec3(0.7, 0.75, 1.0), line);
                float border = 1.0 - smoothstep(0.0, 0.012, min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)));
                p = mix(p, vec3(0.9), border);
                col = p;
              }
              gl_FragColor = vec4(col, 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        grainMat.dispose();
        fsq.dispose();
      };
      let grainT = 0;
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        grainMat.uniforms.uOn.value = on ? 1 : 0;
        grainMat.uniforms.uGrain.value = p.grain ?? 0.09;
        grainMat.uniforms.uSize.value = p.grainSize ?? 1.5;
        grainMat.uniforms.uPR.value = renderer.getPixelRatio();
        grainMat.uniforms.uXray.value = xOn ? 1 : 0;
        grainMat.uniforms.uTime.value = grainT;
        fsq.run(grainMat, null);
      };

      updateScene = (t) => {
        grainT = t;
        const { enabled: on, params: p } = propsRef.current;
        const g = p.grain ?? 0.09;
        const sz = p.grainSize ?? 1.5;
        spot.target.position.x = Math.sin(t * 0.22) * 1.2;
        head.rotation.y = Math.sin(t * 0.3) * 0.3;
        if (!on) return 'Grain Intensity 0.00 (off) · Grain Size — · Banding Dither NONE (6-bit steps visible)';
        return `Grain Intensity ${g.toFixed(2)} · Grain Size ${sz.toFixed(1)} px · Banding Dither ${g > 0 ? 'ACTIVE' : 'NONE (intensity 0)'}`;
      };
    } else if (conceptId === 'thin-film-interference') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x07070b);
      floorGrid.visible = false;
      hemi.intensity = 0.35;

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(6, 6.3, 0.3, 64),
        new THREE.MeshStandardMaterial({ color: 0x13131a, roughness: 0.4, metalness: 0.25 })
      );
      plinth.position.y = -0.15;
      plinth.receiveShadow = true;
      scene.add(plinth);

      // Shared thin-film state (physically-motivated two-beam interference per R/G/B wavelength)
      const shared = {
        uThick: { value: 480 },
        uIor: { value: 1.45 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uTime: { value: 0 },
      };
      const filmVert = `
        varying vec3 vN;
        varying vec3 vP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;
      const filmFrag = `
        uniform float uThick, uIor, uOn, uXray, uTime, uVar, uMode;
        uniform vec3 uBase;
        varying vec3 vN;
        varying vec3 vP;
        vec3 studioEnv(vec3 d) {
          vec3 col = mix(vec3(0.02, 0.02, 0.03), vec3(0.2, 0.22, 0.3), smoothstep(-0.3, 0.9, d.y));
          col += vec3(5.0, 4.4, 3.6) * smoothstep(0.86, 0.96, dot(d, normalize(vec3(0.6, 0.7, 0.5))));
          col += vec3(1.2, 2.5, 3.6) * smoothstep(0.82, 0.95, dot(d, normalize(vec3(-0.8, 0.3, -0.3))));
          col += vec3(3.4, 1.3, 1.0) * smoothstep(0.88, 0.97, dot(d, normalize(vec3(0.1, 0.3, -1.0))));
          col += vec3(3.2, 3.2, 3.6) * smoothstep(0.9, 0.99, d.y);
          return col;
        }
        vec3 palette(float t) { return 0.5 + 0.5 * cos(6.2831853 * (t + vec3(0.0, 0.33, 0.67))); }
        void main() {
          vec3 N = normalize(vN);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(cameraPosition - vP);
          float cosI = clamp(dot(N, V), 0.001, 1.0);
          // Snell: sin(thetaT) = sin(thetaI) / nFilm
          float cosT = sqrt(1.0 - (1.0 - cosI * cosI) / (uIor * uIor));
          // Slowly swirling film thickness (gravity / flow variation)
          float swirl = 0.5 * sin(vP.y * 3.1 + sin(vP.x * 2.3 + uTime * 0.5) * 1.6 + uTime * 0.4)
                      + 0.5 * sin(vP.z * 2.7 + vP.x * 1.9 - uTime * 0.3);
          float d = uThick * (1.0 + uVar * swirl);
          float opd = 2.0 * uIor * d * cosT;                         // optical path difference in nm
          vec3 lambda = vec3(650.0, 510.0, 475.0);                    // R, G, B wavelengths (nm)
          vec3 I = 0.5 - 0.5 * cos(6.2831853 * opd / lambda);        // top-surface pi phase flip => dark at d -> 0
          I = mix(vec3(0.5), I, uOn);
          float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
          float F = f0 + (1.0 - f0) * pow(1.0 - cosI, 5.0);
          vec3 env = studioEnv(reflect(-V, N));
          float diff = 0.2 + 0.8 * max(dot(N, normalize(vec3(0.5, 0.8, 0.6))), 0.0);
          vec3 col;
          if (uMode < 0.5) {
            col = env * I * (0.5 + 2.2 * F) + env * F * 0.25;                       // soap bubble: pure reflection
          } else if (uMode < 1.5) {
            col = uBase * diff + env * (0.12 + I * 1.9 * (0.35 + F));               // oil slick over a dark body
          } else {
            vec3 irid = mix(uBase * 1.2, I * 2.2, uOn * 0.85);                      // beetle carapace over metallic base
            col = uBase * diff * 0.6 + env * irid * (0.3 + F);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          if (uXray > 0.5) {
            float band = floor(opd / 100.0);
            vec3 xc = palette(band * 100.0 / 3000.0) * (0.5 + 0.5 * cosI);
            float opdLine = 1.0 - smoothstep(0.0, 0.06, min(fract(opd / 100.0), 1.0 - fract(opd / 100.0)));
            float cosLine = 1.0 - smoothstep(0.0, 0.05, min(fract(cosI * 10.0), 1.0 - fract(cosI * 10.0)));
            xc = mix(xc, vec3(0.03), opdLine * 0.8);
            xc = mix(xc, vec3(1.0), cosLine * 0.85);
            gl_FragColor = vec4(xc, 1.0);
          }
        }
      `;
      const makeFilm = (base: number, mode: number, filmVar: number, transparent = false) =>
        new THREE.ShaderMaterial({
          uniforms: {
            ...shared,
            uBase: { value: new THREE.Color(base) },
            uMode: { value: mode },
            uVar: { value: filmVar },
          },
          vertexShader: filmVert,
          fragmentShader: filmFrag,
          transparent,
          depthWrite: !transparent,
          side: transparent ? THREE.DoubleSide : THREE.FrontSide,
          blending: transparent ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
      const bubbleMat = makeFilm(0x000000, 0, 0.35, true);
      const oilMat = makeFilm(0x040406, 1, 0.3);
      const beetleMat = makeFilm(0x0b3b30, 2, 0.25);

      const oil = new THREE.Mesh(new THREE.SphereGeometry(1.05, 96, 64), oilMat);
      oil.position.set(-2.3, 1.2, 0.2);
      oil.castShadow = true;
      scene.add(oil);

      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.3, 200, 32), beetleMat);
      knot.position.set(2.4, 1.7, -0.3);
      knot.castShadow = true;
      scene.add(knot);

      const bubbleGeo = new THREE.SphereGeometry(1, 64, 48);
      const bubbleDefs: Array<[number, number, number, number]> = [
        [0.0, 2.7, 1.5, 0.75],
        [-1.1, 1.8, 2.2, 0.45],
        [1.0, 3.5, 1.2, 0.5],
        [0.2, 1.3, 2.6, 0.32],
        [-0.8, 3.3, 0.6, 0.38],
        [1.5, 2.1, 2.3, 0.28],
        [-0.2, 4.2, 1.0, 0.24],
      ];
      const bubbles = bubbleDefs.map(([x, y, z, r], i) => {
        const b = new THREE.Mesh(bubbleGeo, bubbleMat);
        b.scale.setScalar(r);
        b.position.set(x, y, z);
        b.userData = { x, y, z, i };
        scene.add(b);
        return b;
      });

      // Dominant constructive wavelength: 2·n·d·cosθt = (m + ½)·λ, pick the order nearest green-yellow
      const dominant = (cosI: number, n: number, d: number) => {
        const cosT = Math.sqrt(1 - (1 - cosI * cosI) / (n * n));
        const opd = 2 * n * d * cosT;
        let best = NaN;
        let bestDist = 1e9;
        for (let m = 0; m < 40; m++) {
          const lam = opd / (m + 0.5);
          if (lam < 380 || lam > 750) continue;
          const dist = Math.abs(lam - 555);
          if (dist < bestDist) {
            bestDist = dist;
            best = lam;
          }
        }
        return best;
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const thick = p.thickness ?? 480;
        const ior = p.filmIor ?? 1.45;
        shared.uThick.value = thick;
        shared.uIor.value = ior;
        shared.uOn.value = on ? 1 : 0;
        shared.uXray.value = xOn ? 1 : 0;
        shared.uTime.value = t;
        bubbleMat.blending = xOn ? THREE.NormalBlending : THREE.AdditiveBlending;

        oil.rotation.y = t * 0.3;
        knot.rotation.set(t * 0.35, t * 0.5, 0);
        for (const b of bubbles) {
          const { x, y, z, i } = b.userData as { x: number; y: number; z: number; i: number };
          b.position.set(x + Math.sin(t * 0.5 + i) * 0.18, y + Math.sin(t * 0.7 + i * 1.7) * 0.22, z + Math.cos(t * 0.45 + i) * 0.18);
        }

        if (!on) return 'Film OFF · plain dielectric / metal shading · Thickness — · Film IOR — · Dominant Shift 0 nm';
        const l0 = dominant(1, ior, thick);
        const l45 = dominant(Math.cos(Math.PI / 4), ior, thick);
        const shift =
          Number.isNaN(l0) || Number.isNaN(l45)
            ? 'none in visible band (IR / UV)'
            : `${l0.toFixed(0)} → ${l45.toFixed(0)} nm (${(l45 - l0).toFixed(0)} nm @ 45°)`;
        return `Thickness ${thick.toFixed(0)} nm · Film IOR ${ior.toFixed(2)} · Dominant Shift ${shift}`;
      };
    } else if (conceptId === 'god-rays-light-shafts') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x05050a);
      floorGrid.visible = false;
      hemi.intensity = 0.14;
      autoOrbit = false;
      camera.near = 0.5;
      camera.far = 90;
      camera.fov = 48;
      camera.updateProjectionMatrix();
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.4;

      // Dark monolithic colonnade: two staggered rows of pillars + lintels (the occluders)
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x17171e, roughness: 0.92, metalness: 0.02 });
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x24222a, roughness: 0.7, metalness: 0.05 });
      const occluders: THREE.Mesh[] = [];
      const pillarGeo = new THREE.CylinderGeometry(0.5, 0.56, 7.2, 24);
      for (let i = 0; i < 7; i++) {
        const m = new THREE.Mesh(pillarGeo, stoneMat);
        m.position.set((i - 3) * 2.25, 3.6, 0);
        occluders.push(m);
      }
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(pillarGeo, stoneMat);
        m.position.set((i - 2.5) * 2.25, 3.6, -2.8);
        occluders.push(m);
      }
      const lintelFront = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.8, 1.5), stoneMat);
      lintelFront.position.set(0, 7.6, 0);
      const lintelBack = new THREE.Mesh(new THREE.BoxGeometry(15, 0.8, 1.5), stoneMat);
      lintelBack.position.set(0, 7.6, -2.8);
      const floor = new THREE.Mesh(new THREE.BoxGeometry(44, 0.3, 44), floorMat);
      floor.position.y = -0.15;
      occluders.push(lintelFront, lintelBack, floor);
      for (const m of occluders) {
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      }

      // Warm sun key light shares the sun disc position, so floor shadows and shafts agree
      keyLight.color.set(0xffd9a0);
      keyLight.intensity = 3.4;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -16;
      keyLight.shadow.camera.right = 16;
      keyLight.shadow.camera.top = 16;
      keyLight.shadow.camera.bottom = -16;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 60;
      keyLight.shadow.camera.updateProjectionMatrix();
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.03;

      // Blazing sun disc: HDR core + soft halo billboard, hovering behind the colonnade
      const sunPos = new THREE.Vector3(0, 6, -14);
      const sunMat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Vector3(7.5, 5.4, 2.6) } },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            float r = length(vUv - 0.5) * 2.0;
            float core = 1.0 - smoothstep(0.1, 0.3, r);
            float halo = exp(-r * r * 12.0) * 0.45 * (1.0 - smoothstep(0.7, 1.0, r));
            gl_FragColor = vec4(uColor * (core + halo), 1.0);
          }
        `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), sunMat);
      sunDisc.frustumCulled = false;
      scene.add(sunDisc);

      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const occRT = makePostRT(2, 2, { depth: true });
      const blackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      const blackBg = new THREE.Color(0x000000);
      const compU = {
        tScene: { value: sceneRT.texture },
        tOcc: { value: occRT.texture },
        uSun: { value: new THREE.Vector2(0.5, 0.7) },
        uOn: { value: 1 },
        uDensity: { value: 1.0 },
        uExposure: { value: 0.9 },
        uXray: { value: 0 },
        uSunVis: { value: 1 },
      };
      const compMat = makePostMaterial(
        compU,
        `
          uniform sampler2D tScene, tOcc;
          uniform vec2 uSun;
          uniform float uOn, uDensity, uExposure, uXray, uSunVis;
          varying vec2 vUv;
          float hash12(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }
          // GPU Gems 3 ch.13: march 40 taps from this pixel toward the sun, accumulating the occlusion mask with decay
          vec3 scatter(vec2 uv) {
            vec2 delta = (uv - uSun) * (uDensity / 40.0);
            vec2 p = uv - delta * (0.5 * hash12(gl_FragCoord.xy));
            float illum = 1.0;
            vec3 acc = vec3(0.0);
            for (int i = 0; i < 40; i++) {
              p -= delta;
              acc += texture2D(tOcc, p).rgb * illum;
              illum *= 0.965;
            }
            return acc / 40.0 * uExposure * 1.5 * uSunVis;
          }
          void main() {
            vec3 hdr = texture2D(tScene, vUv).rgb;
            vec3 rays = uOn > 0.5 ? scatter(vUv) : vec3(0.0);
            if (uXray > 0.5) {
              vec3 col = 1.0 - exp(-rays * 1.8);
              col = pow(col, vec3(1.0 / 2.2));
              vec2 b = (vUv - vec2(0.68, 0.04)) / 0.3;
              if (b.x >= 0.0 && b.x <= 1.0 && b.y >= 0.0 && b.y <= 1.0) {
                vec3 m = texture2D(tOcc, b).rgb;
                m = pow(1.0 - exp(-m * 0.8), vec3(1.0 / 2.2));
                float border = 1.0 - smoothstep(0.0, 0.012, min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)));
                col = mix(m, vec3(0.05, 0.65, 0.92), border);
              }
              float rr = length((vUv - uSun) * vec2(1.6, 1.0));
              float ring = 1.0 - smoothstep(0.0, 0.004, abs(rr - 0.03));
              col = mix(col, vec3(0.05, 0.65, 0.92), ring * step(0.5, uSunVis));
              gl_FragColor = vec4(col, 1.0);
              return;
            }
            gl_FragColor = vec4(hdr + rays, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        occRT.setSize(Math.max(1, Math.floor(pw / 2)), Math.max(1, Math.floor(ph / 2)));
      };
      disposePost = () => {
        sceneRT.dispose();
        occRT.dispose();
        compMat.dispose();
        blackMat.dispose();
        fsq.dispose();
      };

      const sunNdc = new THREE.Vector3();
      const sunView = new THREE.Vector3();
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        camera.updateMatrixWorld();
        sunNdc.copy(sunPos).project(camera);
        sunView.copy(sunPos).applyMatrix4(camera.matrixWorldInverse);
        const front = sunView.z < -0.1;
        const offscreen = Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y));
        compU.uSun.value.set(sunNdc.x * 0.5 + 0.5, sunNdc.y * 0.5 + 0.5);
        compU.uSunVis.value = front ? 1 - THREE.MathUtils.clamp((offscreen - 1.0) / 1.2, 0, 1) : 0;
        compU.uOn.value = on ? 1 : 0;
        compU.uDensity.value = p.density ?? 1.0;
        compU.uExposure.value = p.exposure ?? 0.9;
        compU.uXray.value = xOn ? 1 : 0;

        // Pass 1a: lit scene
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);

        // Pass 1b: occlusion mask = black occluders + glowing sun disc (shadow maps not re-rendered)
        if (on || xOn) {
          const prevBg = scene.background;
          const prevAuto = renderer.shadowMap.autoUpdate;
          const orig = occluders.map((m) => m.material);
          for (const m of occluders) m.material = blackMat;
          scene.background = blackBg;
          renderer.shadowMap.autoUpdate = false;
          renderer.setRenderTarget(occRT);
          renderer.clear();
          renderer.render(scene, camera);
          renderer.shadowMap.autoUpdate = prevAuto;
          scene.background = prevBg;
          occluders.forEach((m, i) => {
            m.material = orig[i];
          });
        }
        renderer.setRenderTarget(null);

        // Pass 2: composite with 40-tap radial scattering toward the projected sun
        fsq.run(compMat, null);
      };

      let driftDir = 1;
      updateScene = (t, dt) => {
        const { enabled: on, params: p } = propsRef.current;
        sunPos.set(Math.sin(t * 0.21) * 4.8, 6.0 + Math.sin(t * 0.13) * 0.9, -14);
        sunDisc.position.copy(sunPos);
        sunDisc.quaternion.copy(camera.quaternion);
        keyLight.position.copy(sunPos);

        // Gentle azimuth drift so shafts keep shifting; drag overrides it
        orbit.theta = THREE.MathUtils.clamp(orbit.theta, Math.PI / 2 - 1.15, Math.PI / 2 + 1.15);
        if (!orbit.dragging) {
          orbit.theta += dt * 0.11 * driftDir;
          if (Math.abs(orbit.theta - Math.PI / 2) > 0.8) driftDir = orbit.theta > Math.PI / 2 ? -1 : 1;
        }

        const ex = p.exposure ?? 0.9;
        const uvTxt = `(${compU.uSun.value.x.toFixed(2)}, ${compU.uSun.value.y.toFixed(2)})`;
        return on
          ? `March Samples 40 taps · Sun Screen UV ${uvTxt} · Ray Exposure ${ex.toFixed(2)}`
          : `March Samples 0 taps (scatter pass OFF) · Sun Screen UV ${uvTxt} · Ray Exposure —`;
      };
      placeCamera = () => {
        orbit.theta = THREE.MathUtils.clamp(orbit.theta, Math.PI / 2 - 1.15, Math.PI / 2 + 1.15);
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      };
    } else if (conceptId === 'exposure-eye-adaptation') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color().setRGB(1.0, 1.5, 2.4);
      floorGrid.visible = false;
      hemi.intensity = 0.3;
      autoOrbit = false;
      camera.near = 0.1;
      camera.far = 100;
      camera.fov = 62;
      camera.updateProjectionMatrix();

      const mk = (hex: number, rough = 0.85, metal = 0.0) =>
        new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = shadow;
        m.receiveShadow = true;
        scene.add(m);
        return m;
      };

      // Sunlit courtyard (x > -4)
      const sandMat = mk(0xe7dcc0);
      const wallMat = mk(0xd9cfb8);
      add(new THREE.BoxGeometry(30, 0.3, 14), sandMat, 11, -0.15, 0);
      add(new THREE.BoxGeometry(30, 5, 0.4), wallMat, 11, 2.5, -7);
      add(new THREE.BoxGeometry(30, 5, 0.4), wallMat, 11, 2.5, 7);
      add(new THREE.BoxGeometry(0.4, 5, 14), mk(0xcfa27a), 26, 2.5, 0);
      add(new THREE.BoxGeometry(0.8, 3.2, 0.8), mk(0xf4f1ea), 9, 1.6, -1.8);
      add(new THREE.BoxGeometry(1.3, 1.3, 1.3), mk(0xc0392b, 0.6), 6, 0.65, 2.2);
      add(new THREE.SphereGeometry(0.75, 32, 20), mk(0x16a085, 0.35), 12.5, 0.75, -2.6);
      add(new THREE.TorusKnotGeometry(0.6, 0.2, 120, 16), mk(0xe67e22, 0.4, 0.2), 16, 1.5, 1.6);
      const colGeo = new THREE.CylinderGeometry(0.4, 0.45, 4.2, 20);
      for (const cx of [7, 11, 15, 19, 23]) {
        add(colGeo, mk(0xf1e9d6), cx, 2.1, 4.6);
        add(colGeo, mk(0xf1e9d6), cx, 2.1, -4.6);
      }

      // Dark shadowed alcove / tunnel (x < -4), roof + side walls shut out the sun
      const tunnelMat = mk(0x2a2c35, 0.9);
      add(new THREE.BoxGeometry(14, 0.3, 6.4), mk(0x2f3138, 0.8), -11, -0.15, 0);
      add(new THREE.BoxGeometry(14, 0.5, 6.8), tunnelMat, -11, 3.45, 0);
      add(new THREE.BoxGeometry(14, 3.4, 0.4), tunnelMat, -11, 1.7, -3.2);
      add(new THREE.BoxGeometry(14, 3.4, 0.4), tunnelMat, -11, 1.7, 3.2);
      add(new THREE.BoxGeometry(0.4, 3.4, 6.4), tunnelMat, -18, 1.7, 0);
      add(new THREE.BoxGeometry(0.5, 1.6, 6.8), wallMat, -4, 4.2, 0);
      add(new THREE.BoxGeometry(0.5, 5, 3.8), wallMat, -4, 2.5, 5.1);
      add(new THREE.BoxGeometry(0.5, 5, 3.8), wallMat, -4, 2.5, -5.1);
      add(new THREE.SphereGeometry(0.55, 28, 18), mk(0xb03a48, 0.5), -8, 0.55, -1.3);
      add(new THREE.TorusKnotGeometry(0.45, 0.16, 100, 14), mk(0x2bb3a0, 0.4), -11.5, 1.1, 1.3);
      add(new THREE.BoxGeometry(0.9, 0.9, 0.9), mk(0xe0a030, 0.6), -14.5, 0.45, -1.1);
      const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(10, 5.5, 1.5) });
      add(new THREE.SphereGeometry(0.18, 16, 12), lampMat, -16.4, 2.3, 0, false);
      const lampLight = new THREE.PointLight(0xffb870, 2.2, 0, 2);
      lampLight.position.set(-15.6, 2.2, 0);
      const doorLight = new THREE.PointLight(0xa8c0ff, 0.9, 0, 2);
      doorLight.position.set(-7, 2.7, 0);
      scene.add(lampLight, doorLight);

      // Blazing sun
      keyLight.color.set(0xfff2d8);
      keyLight.intensity = 7.5;
      keyLight.target.position.set(8, 0, 0);
      scene.add(keyLight.target);
      keyLight.position.set(17, 13, 5);
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -20;
      keyLight.shadow.camera.right = 20;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 60;
      keyLight.shadow.camera.updateProjectionMatrix();
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.03;

      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true }); // HalfFloat HDR scene buffer
      const METER = 16;
      const meterRT = new THREE.WebGLRenderTarget(METER, METER, {
        type: THREE.UnsignedByteType,
        format: THREE.RGBAFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
      });
      const meterBuf = new Uint8Array(METER * METER * 4);
      const meterMat = makePostMaterial(
        { tScene: { value: sceneRT.texture } },
        `
          uniform sampler2D tScene;
          varying vec2 vUv;
          void main() {
            vec2 cell = floor(vUv * 16.0) / 16.0;
            float acc = 0.0;
            for (int iy = 0; iy < 8; iy++) {
              for (int ix = 0; ix < 8; ix++) {
                vec2 uv = cell + (vec2(float(ix), float(iy)) + 0.5) / 128.0;
                vec3 c = texture2D(tScene, uv).rgb;
                float l = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.004, 4096.0);
                acc += log2(l);
              }
            }
            acc /= 64.0;
            gl_FragColor = vec4(clamp((acc + 14.0) / 20.0, 0.0, 1.0), 0.0, 0.0, 1.0);
          }
        `
      );
      const finU = {
        tScene: { value: sceneRT.texture },
        uXray: { value: 0 },
        uSceneN: { value: 0.5 },
        uCurN: { value: 0.5 },
        uTgtN: { value: 0.5 },
      };
      const finMat = makePostMaterial(
        finU,
        `
          uniform sampler2D tScene;
          uniform float uXray, uSceneN, uCurN, uTgtN;
          varying vec2 vUv;
          void main() {
            gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            vec3 col = gl_FragColor.rgb;
            if (uXray > 0.5) {
              vec2 b = (vUv - vec2(0.03, 0.04)) / vec2(0.40, 0.19);
              if (b.x >= 0.0 && b.x <= 1.0 && b.y >= 0.0 && b.y <= 1.0) {
                float row = floor(b.y * 3.0);
                float ry = fract(b.y * 3.0);
                float val = row > 1.5 ? uSceneN : (row > 0.5 ? uCurN : uTgtN);
                vec3 rc = row > 1.5 ? vec3(1.0, 0.75, 0.2) : (row > 0.5 ? vec3(0.2, 0.85, 1.0) : vec3(1.0, 0.3, 0.8));
                vec3 p = vec3(0.02, 0.02, 0.04);
                if (ry > 0.22 && ry < 0.78) p = mix(vec3(0.08), rc, step(b.x, val) * 0.92);
                if (row < 1.5) p = mix(p, vec3(1.0), (1.0 - smoothstep(0.0, 0.006, abs(b.x - 0.5))) * step(0.22, ry) * step(ry, 0.78));
                float border = 1.0 - smoothstep(0.0, 0.012, min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)));
                col = mix(p, vec3(0.75, 0.78, 1.0), border);
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        true
      );

      overlayScene = new THREE.Scene();
      const info = createLabelSprite(1.2, 0.34);
      overlayScene.add(info.mesh);
      layoutOverlay = (aspect) => info.mesh.position.set(-aspect + aspect * 0.06 + 0.6, -0.33, 0);

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        meterRT.dispose();
        meterMat.dispose();
        finMat.dispose();
        fsq.dispose();
      };

      // Eye state
      let yaw = 0;
      let prevTheta = orbit.theta;
      let goalYaw = 0;
      let idle = 10;
      let swingT = 0;
      let curEV = 0;
      let tgtEV = 0;
      let sceneL = 1;
      let frameN = 0;
      let lastDt = 1 / 60;
      const EYE = 1.7;
      const KEY = 0.12;

      placeCamera = () => {
        const pitch = THREE.MathUtils.clamp((1.12 - orbit.phi) * 0.9, -0.35, 0.5);
        camera.position.set(0, EYE, 0);
        camera.lookAt(Math.cos(yaw) * 10, EYE + Math.tan(pitch) * 10, Math.sin(yaw) * 10);
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);

        // Luminance meter: 16x16 log-average downsample of the HDR buffer, read back (every 2nd frame)
        frameN += 1;
        if (frameN % 2 === 0) {
          fsq.run(meterMat, meterRT);
          renderer.readRenderTargetPixels(meterRT, 0, 0, METER, METER, meterBuf);
          let sum = 0;
          let wsum = 0;
          for (let y = 0; y < METER; y++) {
            for (let x = 0; x < METER; x++) {
              const dx = (x + 0.5) / METER - 0.5;
              const dy = (y + 0.5) / METER - 0.5;
              const w = 1.4 - Math.min(1, Math.hypot(dx, dy) * 1.6); // centre-weighted metering
              const log2L = (meterBuf[(y * METER + x) * 4] / 255) * 20 - 14;
              sum += log2L * w;
              wsum += w;
            }
          }
          sceneL = Math.pow(2, sum / wsum);
        }
        renderer.setRenderTarget(null);

        const speed = p.speed ?? 1.6;
        const bright = p.brightness ?? 1.0;
        tgtEV = THREE.MathUtils.clamp(Math.log2((KEY * bright) / sceneL), -7, 7);
        if (on) {
          curEV += (tgtEV - curEV) * (1 - Math.exp(-speed * lastDt));
        } else {
          curEV = 0; // locked manual exposure
        }
        renderer.toneMappingExposure = Math.pow(2, curEV);
        finU.uXray.value = xOn ? 1 : 0;
        finU.uSceneN.value = THREE.MathUtils.clamp((Math.log2(sceneL) + 10) / 16, 0, 1);
        finU.uCurN.value = THREE.MathUtils.clamp((curEV + 7) / 14, 0, 1);
        finU.uTgtN.value = THREE.MathUtils.clamp((tgtEV + 7) / 14, 0, 1);
        fsq.run(finMat, null);
      };

      updateScene = (t, dt) => {
        lastDt = dt;
        const { enabled: on, xray: xOn } = propsRef.current;
        // Drag = look around; otherwise the eye slowly swings between the dark alcove and the sunlit courtyard
        yaw -= orbit.theta - prevTheta;
        prevTheta = orbit.theta;
        if (orbit.dragging) idle = 0;
        else idle += dt;
        if (idle > 3 && !orbit.dragging) {
          swingT += dt;
          if (swingT > 5.5) {
            swingT = 0;
            goalYaw = goalYaw === 0 ? Math.PI : 0;
          }
          const diff = Math.atan2(Math.sin(goalYaw - yaw), Math.cos(goalYaw - yaw));
          yaw += diff * (1 - Math.exp(-1.1 * dt));
        }

        lampLight.intensity = 2.2 * (0.94 + 0.06 * Math.sin(t * 9.0) * Math.sin(t * 3.7));
        info.mesh.visible = xOn;
        info.setText(
          ['LUMINANCE METER', `Scene L ${sceneL.toFixed(3)} · Target ${tgtEV >= 0 ? '+' : ''}${tgtEV.toFixed(2)} EV`, `Current EV ${curEV >= 0 ? '+' : ''}${curEV.toFixed(2)}`],
          '#818cf8'
        );

        const view = Math.cos(yaw) > 0 ? 'BRIGHT EXTERIOR' : 'DARK INTERIOR';
        const settled = Math.abs(tgtEV - curEV) < 0.05;
        const state = on ? (settled ? 'ADAPTING (settled)' : 'ADAPTING') : 'LOCKED';
        return `Current EV ${curEV >= 0 ? '+' : ''}${curEV.toFixed(2)} · Target EV ${tgtEV >= 0 ? '+' : ''}${tgtEV.toFixed(2)} · Adaptation State ${state} · View ${view}`;
      };
    } else if (conceptId === 'colour-grading-lut') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x232b3a);
      floorGrid.visible = false;
      hemi.intensity = 0.75;
      keyLight.intensity = 1.8;
      keyLight.color.set(0xfff4e6);
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -11;
      keyLight.shadow.camera.right = 11;
      keyLight.shadow.camera.top = 11;
      keyLight.shadow.camera.bottom = -11;
      keyLight.shadow.camera.updateProjectionMatrix();
      keyLight.shadow.bias = -0.0006;

      const mk = (hex: number, rough = 0.7, metal = 0.0) =>
        new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        return m;
      };

      add(new THREE.BoxGeometry(20, 0.3, 20), mk(0x3d4c60, 0.55, 0.1), 0, -0.15, 0);
      add(new THREE.CylinderGeometry(3.2, 3.4, 0.25, 48), mk(0x56667c, 0.6, 0.1), 0, 0.125, 0);

      // Terracotta colonnade with lintels
      const terraMat = mk(0xc4623f, 0.8);
      const capMat = mk(0xd9774f, 0.75);
      const pillarGeo = new THREE.CylinderGeometry(0.45, 0.5, 4, 24);
      const capGeo = new THREE.BoxGeometry(1.1, 0.25, 1.1);
      const lintelGeo = new THREE.BoxGeometry(5.5, 0.3, 0.5);
      const N_PIL = 6;
      const RP = 5.5;
      for (let i = 0; i < N_PIL; i++) {
        const a = (i / N_PIL) * Math.PI * 2;
        add(pillarGeo, terraMat, Math.cos(a) * RP, 2, Math.sin(a) * RP);
        add(capGeo, capMat, Math.cos(a) * RP, 4.12, Math.sin(a) * RP);
        const m = a + Math.PI / N_PIL;
        const lint = add(lintelGeo, capMat, Math.cos(m) * RP * Math.cos(Math.PI / N_PIL), 4.4, Math.sin(m) * RP * Math.cos(Math.PI / N_PIL));
        lint.rotation.y = -(m + Math.PI / 2);
      }

      // Foliage accents
      const leafA = mk(0x3a9a4c, 0.9);
      const leafB = mk(0x5cb85c, 0.9);
      const trunkMat = mk(0x6b4a2f, 0.9);
      const bushGeo = new THREE.SphereGeometry(0.65, 20, 14);
      for (let i = 0; i < N_PIL; i++) {
        const a = ((i + 0.5) / N_PIL) * Math.PI * 2;
        const bx = Math.cos(a) * 6.5;
        const bz = Math.sin(a) * 6.5;
        add(bushGeo, leafA, bx, 0.55, bz);
        add(bushGeo, leafB, bx + 0.7, 0.4, bz + 0.3).scale.setScalar(0.7);
        add(bushGeo, leafB, bx - 0.4, 0.4, bz - 0.7).scale.setScalar(0.6);
      }
      const coneGeo = new THREE.ConeGeometry(0.6, 1.7, 20);
      const trunkGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.7, 10);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        add(trunkGeo, trunkMat, Math.cos(a) * 3.0, 0.6, Math.sin(a) * 3.0);
        add(coneGeo, leafA, Math.cos(a) * 3.0, 1.7, Math.sin(a) * 3.0);
      }

      // Glowing cyan orb centrepiece + amber lantern posts
      add(new THREE.CylinderGeometry(0.3, 0.42, 1.2, 20), mk(0x8794a8, 0.4, 0.4), 0, 0.85, 0);
      const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.4, 2.4, 3.2) });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 20), orbMat);
      orb.position.set(0, 2.0, 0);
      scene.add(orb);
      const cyanLight = new THREE.PointLight(0x22d3ee, 22, 0, 2);
      cyanLight.position.set(0, 2.1, 0);
      scene.add(cyanLight);
      const lampPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.2, 10);
      const lampGlowGeo = new THREE.SphereGeometry(0.22, 16, 12);
      const lampGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.5, 2.0, 0.4) });
      const lampLights: THREE.PointLight[] = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const lx = Math.cos(a) * 4.3;
        const lz = Math.sin(a) * 4.3;
        add(lampPostGeo, mk(0x2a2f38, 0.5, 0.6), lx, 1.1, lz);
        const glow = new THREE.Mesh(lampGlowGeo, lampGlowMat);
        glow.position.set(lx, 2.35, lz);
        scene.add(glow);
        const pl = new THREE.PointLight(0xffa726, 12, 0, 2);
        pl.position.set(lx, 2.35, lz);
        scene.add(pl);
        lampLights.push(pl);
      }

      // Procedural 3D LUTs: a real 32^3 colour cube per look, baked from the grading function
      const LUT_N = 32;
      type Look = {
        name: string;
        contrast: number;
        sat: number;
        lift: number;
        gamma: number;
        mix: number[];
        shadow: number[];
        mid: number[];
        high: number[];
      };
      const LOOKS: Look[] = [
        {
          name: 'Teal & Orange',
          contrast: 0.55,
          sat: 1.15,
          lift: 0.0,
          gamma: 1.0,
          mix: [1.05, 0.02, -0.03, 0.0, 1.0, 0.0, -0.05, 0.04, 1.0],
          shadow: [-0.05, 0.07, 0.1],
          mid: [0.0, 0.0, 0.0],
          high: [0.12, 0.05, -0.08],
        },
        {
          name: 'Emerald Noir',
          contrast: 0.75,
          sat: 0.45,
          lift: 0.0,
          gamma: 1.18,
          mix: [0.8, 0.18, 0.02, 0.05, 1.0, 0.0, 0.0, 0.2, 0.85],
          shadow: [-0.03, 0.05, 0.03],
          mid: [-0.02, 0.04, 0.02],
          high: [0.02, 0.07, 0.01],
        },
        {
          name: 'Golden Film',
          contrast: 0.35,
          sat: 0.9,
          lift: 0.06,
          gamma: 0.95,
          mix: [1.05, 0.05, -0.02, 0.0, 1.0, 0.0, -0.05, 0.0, 0.85],
          shadow: [0.05, 0.02, -0.02],
          mid: [0.03, 0.02, -0.02],
          high: [0.12, 0.08, -0.06],
        },
      ];
      const sstep = (a: number, b: number, x: number) => {
        const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return k * k * (3 - 2 * k);
      };
      const gradeColor = (r: number, g: number, b: number, L: Look): [number, number, number] => {
        // S-curve film contrast
        const sc = (x: number) => x + (x * x * (3 - 2 * x) - x) * L.contrast;
        const c0 = [sc(r), sc(g), sc(b)];
        // Hue / channel-mixer matrix
        const m = L.mix;
        const c = [
          m[0] * c0[0] + m[1] * c0[1] + m[2] * c0[2],
          m[3] * c0[0] + m[4] * c0[1] + m[5] * c0[2],
          m[6] * c0[0] + m[7] * c0[1] + m[8] * c0[2],
        ];
        // Shadow / midtone / highlight split-toning by luma
        const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        const sw = 1 - sstep(0.05, 0.55, y);
        const hw = sstep(0.45, 0.95, y);
        const mw = Math.max(0, 1 - sw - hw);
        for (let i = 0; i < 3; i++) c[i] += L.shadow[i] * sw + L.mid[i] * mw + L.high[i] * hw;
        // Saturation about luma, lifted blacks, gamma
        const y2 = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        for (let i = 0; i < 3; i++) {
          let v = y2 + (c[i] - y2) * L.sat;
          v = L.lift + Math.max(0, v) * (1 - L.lift);
          c[i] = Math.min(1, Math.max(0, Math.pow(v, L.gamma)));
        }
        return [c[0], c[1], c[2]];
      };
      const luts: THREE.Data3DTexture[] = LOOKS.map((L) => {
        const data = new Uint8Array(LUT_N * LUT_N * LUT_N * 4);
        for (let bi = 0; bi < LUT_N; bi++) {
          for (let gi = 0; gi < LUT_N; gi++) {
            for (let ri = 0; ri < LUT_N; ri++) {
              const o = ((bi * LUT_N + gi) * LUT_N + ri) * 4;
              const out = gradeColor(ri / (LUT_N - 1), gi / (LUT_N - 1), bi / (LUT_N - 1), L);
              data[o] = Math.round(out[0] * 255);
              data[o + 1] = Math.round(out[1] * 255);
              data[o + 2] = Math.round(out[2] * 255);
              data[o + 3] = 255;
            }
          }
        }
        const tex = new THREE.Data3DTexture(data, LUT_N, LUT_N, LUT_N);
        tex.format = THREE.RGBAFormat;
        tex.type = THREE.UnsignedByteType;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = tex.wrapT = tex.wrapR = THREE.ClampToEdgeWrapping;
        tex.unpackAlignment = 1;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        return tex;
      });

      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const gradeU = {
        tScene: { value: sceneRT.texture },
        tLut: { value: luts[0] as THREE.Texture },
        uOn: { value: 1 },
        uBlend: { value: 1 },
        uXray: { value: 0 },
      };
      const gradeMat = makePostMaterial(
        gradeU,
        `
          uniform sampler2D tScene;
          uniform highp sampler3D tLut;
          uniform float uOn, uBlend, uXray;
          varying vec2 vUv;
          vec3 lutSample(vec3 c) {
            return texture(tLut, clamp(c, 0.0, 1.0) * (31.0 / 32.0) + 0.5 / 32.0).rgb;
          }
          void main() {
            gl_FragColor = vec4(texture2D(tScene, vUv).rgb, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            vec3 raw = gl_FragColor.rgb;
            vec3 graded = uOn > 0.5 ? mix(raw, lutSample(raw), uBlend) : raw;
            vec3 col = graded;
            if (uXray > 0.5) {
              col = vUv.x < 0.5 ? raw : graded;
              col = mix(col, vec3(1.0), 1.0 - smoothstep(0.0015, 0.0032, abs(vUv.x - 0.5)));
              vec2 b = (vUv - vec2(0.7, 0.62)) / vec2(0.27, 0.33);
              if (b.x >= 0.0 && b.x <= 1.0 && b.y >= 0.0 && b.y <= 1.0) {
                vec3 curve = uOn > 0.5 ? mix(vec3(b.x), lutSample(vec3(b.x)), uBlend) : vec3(b.x);
                vec3 p = vec3(0.02, 0.02, 0.04);
                p += vec3(0.07) * (1.0 - smoothstep(0.0, 0.012, abs(b.y - b.x)));
                p = mix(p, vec3(1.0, 0.25, 0.25), (1.0 - smoothstep(0.0, 0.013, abs(b.y - curve.r))) * 0.95);
                p = mix(p, vec3(0.25, 1.0, 0.3), (1.0 - smoothstep(0.0, 0.013, abs(b.y - curve.g))) * 0.95);
                p = mix(p, vec3(0.3, 0.5, 1.0), (1.0 - smoothstep(0.0, 0.013, abs(b.y - curve.b))) * 0.95);
                float border = 1.0 - smoothstep(0.0, 0.012, min(min(b.x, 1.0 - b.x), min(b.y, 1.0 - b.y)));
                col = mix(p, vec3(0.75, 0.78, 1.0), border);
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        true
      );

      overlayScene = new THREE.Scene();
      const rawLabel = createLabelSprite(0.62, 0.17);
      const gradedLabel = createLabelSprite(0.75, 0.17);
      const curveLabel = createLabelSprite(0.7, 0.15);
      overlayScene.add(rawLabel.mesh, gradedLabel.mesh, curveLabel.mesh);
      rawLabel.setText(['RAW'], '#e5e7eb');
      layoutOverlay = (aspect) => {
        rawLabel.mesh.position.set(-0.45, -0.78, 0);
        gradedLabel.mesh.position.set(aspect - 0.5, -0.78, 0);
        curveLabel.mesh.position.set(aspect * 0.67, 0.14, 0);
      };

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        gradeMat.dispose();
        for (const l of luts) l.dispose();
        fsq.dispose();
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const preset = Math.min(2, Math.max(0, Math.round(p.preset ?? 0)));
        gradeU.tLut.value = luts[preset];
        gradeU.uOn.value = on ? 1 : 0;
        gradeU.uBlend.value = (p.blend ?? 100) / 100;
        gradeU.uXray.value = xOn ? 1 : 0;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsq.run(gradeMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const preset = Math.min(2, Math.max(0, Math.round(p.preset ?? 0)));
        const blend = Math.round(p.blend ?? 100);
        orb.position.y = 2.0 + Math.sin(t * 1.3) * 0.12;
        cyanLight.position.y = orb.position.y + 0.1;
        cyanLight.intensity = 22 * (0.92 + 0.08 * Math.sin(t * 2.1));
        lampLights.forEach((l, i) => {
          l.intensity = 12 * (0.9 + 0.1 * Math.sin(t * 3.0 + i * 1.7));
        });
        rawLabel.mesh.visible = xOn;
        gradedLabel.mesh.visible = xOn;
        curveLabel.mesh.visible = xOn;
        gradedLabel.setText([on ? `GRADED · ${LOOKS[preset].name}` : 'GRADED (bypass)'], '#38bdf8');
        curveLabel.setText(['RGB TONE CURVE'], '#c7d2fe');
        return on
          ? `Active Look ${LOOKS[preset].name} · LUT Blend ${blend}% · Grading Mode 3D LUT`
          : `Active Look — · LUT Blend 0% · Grading Mode BYPASS`;
      };
    } else if (conceptId === 'subsurface-scattering-sss') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x06060a);
      floorGrid.visible = false;
      hemi.intensity = 0.04;
      keyLight.visible = false;
      keyLight.castShadow = false;

      const sssU = {
        uLightPos: { value: new THREE.Vector3(4.6, 2.4, 0) },
        uLightCol: { value: new THREE.Color(1.0, 0.72, 0.38) },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uDepth: { value: 1.2 },
        uBack: { value: 1.6 },
      };
      const sssVert = `
        varying vec3 vN;
        varying vec3 vP;
        varying vec3 vLocal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xyz;
          vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
          vLocal = position;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;
      const sssFrag = `
        uniform vec3 uLightPos, uLightCol, uAlbedo, uScatterCol;
        uniform float uOn, uXray, uDepth, uBack, uThin, uSpecPow;
        varying vec3 vN;
        varying vec3 vP;
        varying vec3 vLocal;
        vec3 heat(float t) {
          t = clamp(t, 0.0, 1.0);
          vec3 c = mix(vec3(0.0), vec3(0.28, 0.0, 0.5), smoothstep(0.0, 0.3, t));
          c = mix(c, vec3(1.0, 0.42, 0.0), smoothstep(0.3, 0.65, t));
          c = mix(c, vec3(1.0, 0.97, 0.6), smoothstep(0.65, 1.0, t));
          return c;
        }
        void main() {
          vec3 N = normalize(vN);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(cameraPosition - vP);
          vec3 Lv = uLightPos - vP;
          float d = length(Lv);
          vec3 L = Lv / d;
          vec3 radiance = uLightCol * (3.6 / (1.0 + 0.035 * d * d));
          float ndl = dot(N, L);
          float lam = max(ndl, 0.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), uSpecPow) * step(0.0, ndl);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          vec3 ambient = vec3(0.012, 0.017, 0.03) * uAlbedo;

          // Thickness mask (1 = thin / transmissive): inherent thinness + thin silhouette edges + vein variation
          float vein = 0.5 + 0.5 * sin(vLocal.x * 9.0 + sin(vLocal.y * 7.0 + vLocal.z * 5.0) * 2.0);
          float thick = clamp(uThin * (0.6 + 0.4 * vein) + (1.0 - uThin) * pow(1.0 - ndv, 1.6) * 1.5, 0.0, 1.0);

          float wrap = clamp(uDepth * 0.45, 0.0, 0.95);
          float wrapD = max((ndl + wrap) / (1.0 + wrap), 0.0);
          float distortion = 0.15 + 0.3 * uDepth;
          float tPow = max(1.2, 4.5 - 1.6 * uDepth);
          float trans = pow(clamp(dot(V, -(L + N * distortion)), 0.0, 1.0), tPow) * thick;
          float depthGain = clamp(uDepth * 0.8, 0.0, 1.6);

          vec3 col;
          vec3 sss = vec3(0.0);
          if (uOn > 0.5) {
            vec3 bleed = uScatterCol * max(wrapD - lam, 0.0) * radiance * 0.9;
            vec3 back = uScatterCol * trans * uBack * depthGain * radiance * 1.5;
            sss = bleed + back;
            col = uAlbedo * wrapD * radiance + sss + spec * 0.25 * radiance + ambient;
          } else {
            col = uAlbedo * lam * radiance + spec * 0.25 * radiance + ambient;
          }
          if (uXray > 0.5) {
            float lum = dot(sss, vec3(0.3333));
            col = uOn > 0.5 ? heat(1.0 - exp(-lum * 4.0)) : vec3(0.015, 0.015, 0.03);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `;
      const makeSss = (albedo: number, scatter: [number, number, number], thin: number, specPow: number) =>
        new THREE.ShaderMaterial({
          uniforms: {
            ...sssU,
            uAlbedo: { value: new THREE.Color(albedo) },
            uScatterCol: { value: new THREE.Vector3(...scatter) },
            uThin: { value: thin },
            uSpecPow: { value: specPow },
          },
          vertexShader: sssVert,
          fragmentShader: sssFrag,
          side: THREE.DoubleSide,
        });
      const jadeMat = makeSss(0x2f9a68, [0.25, 1.0, 0.5], 0.18, 60);
      const jadeLeafMat = makeSss(0x3aa56e, [0.3, 1.0, 0.45], 0.95, 40);
      const waxLeafMat = makeSss(0xd9a257, [1.0, 0.55, 0.12], 0.95, 24);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.7, 0.7, 48),
        new THREE.MeshStandardMaterial({ color: 0x1b1a22, roughness: 0.6, metalness: 0.15 })
      );
      plinth.position.y = 0.35;
      scene.add(plinth);
      const ground = new THREE.Mesh(
        new THREE.CylinderGeometry(7.5, 7.5, 0.2, 64),
        new THREE.MeshStandardMaterial({ color: 0x14141a, roughness: 0.55, metalness: 0.15 })
      );
      ground.position.y = -0.1;
      scene.add(ground);

      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.9, 0.32, 220, 36), jadeMat);
      knot.position.set(0, 2.15, 0);
      scene.add(knot);

      const leafGeo = new THREE.SphereGeometry(1, 36, 20);
      const leaves: THREE.Mesh[] = [];
      const LEAVES = 8;
      for (let i = 0; i < LEAVES; i++) {
        const a = (i / LEAVES) * Math.PI * 2;
        const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? jadeLeafMat : waxLeafMat);
        leaf.scale.set(0.75, 1.15, 0.045);
        leaf.position.set(Math.cos(a) * 2.9, 1.55, Math.sin(a) * 2.9);
        leaf.rotation.set(0.1, Math.PI / 2 - a, 0, 'YXZ');
        leaf.userData = { a, i };
        scene.add(leaf);
        leaves.push(leaf);
      }

      // Orbiting warm rim light (marker + a standard light for the plinth / ground)
      const markerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(5, 3.2, 1.4) });
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), markerMat);
      scene.add(marker);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xffa040,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), glowMat);
      marker.add(glow);
      const rimLight = new THREE.PointLight(0xffb866, 45, 0, 2);
      scene.add(rimLight);

      const toV = new THREE.Vector3();
      const toL = new THREE.Vector3();
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const depth = p.depth ?? 1.2;
        const back = p.backlight ?? 1.6;
        sssU.uOn.value = on ? 1 : 0;
        sssU.uXray.value = xOn ? 1 : 0;
        sssU.uDepth.value = depth;
        sssU.uBack.value = back;

        const a = t * 0.7;
        sssU.uLightPos.value.set(Math.cos(a) * 4.9, 2.3 + Math.sin(a * 1.3) * 0.55, Math.sin(a) * 4.9);
        marker.position.copy(sssU.uLightPos.value);
        rimLight.position.copy(sssU.uLightPos.value);
        knot.rotation.set(Math.sin(t * 0.3) * 0.25, t * 0.35, 0);
        for (const lf of leaves) {
          const { a: la, i } = lf.userData as { a: number; i: number };
          lf.position.y = 1.55 + Math.sin(t * 0.8 + i * 0.9) * 0.12;
          lf.rotation.x = 0.1 + Math.sin(t * 0.6 + la) * 0.05;
        }

        // Backlight factor at the knot centre: pow(clamp(V . -(L + N*distortion)), power) * Backlight
        toV.subVectors(camera.position, knot.position).normalize();
        toL.subVectors(sssU.uLightPos.value, knot.position).normalize();
        const tPow = Math.max(1.2, 4.5 - 1.6 * depth);
        const align = Math.max(0, Math.min(1, -toV.dot(toL)));
        const factor = Math.pow(align, tPow) * back * Math.min(1.6, depth * 0.8);
        return on
          ? `Scatter Depth ${depth.toFixed(2)} · Backlight Factor ${factor.toFixed(2)}× · Material SSS Jade/Wax`
          : `Scatter Depth — · Backlight Factor 0.00× · Material Opaque`;
      };
    } else if (conceptId === 'physically-based-sky-atmospheric-scattering') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x000000);
      floorGrid.visible = false;
      keyLight.castShadow = false;
      camera.near = 0.5;
      camera.far = 420;
      camera.updateProjectionMatrix();
      autoOrbit = false;

      const SUN_AZ = 0.9;
      const EYE_Y = 2.4;
      const RIDGE_R = 70;
      const SLABS: Array<[number, number, number]> = [
        [2.3, 0.05, 12],
        [3.9, 0.04, 9],
        [5.4, 0.05, 14],
      ];
      orbit.theta = SUN_AZ;
      orbit.phi = 1.15;

      // Ridge silhouette height as a function of azimuth (mirrored 1:1 in GLSL for the water reflection)
      const wrapAng = (a: number) => {
        const t = (a + Math.PI) % (Math.PI * 2);
        return (t < 0 ? t + Math.PI * 2 : t) - Math.PI;
      };
      const ridgeHeight = (az: number) => {
        let h = 15 + 5 * Math.sin(2 * az + 0.7) + 3.2 * Math.sin(5 * az + 2.1) + 1.8 * Math.sin(11 * az + 0.3) + 1.0 * Math.sin(23 * az + 1.7);
        for (const [c, hw, ht] of SLABS) h += ht * (1 - sstepJS(hw * 0.7, hw, Math.abs(wrapAng(az - c))));
        h *= 0.12 + 0.88 * sstepJS(0.15, 0.9, Math.abs(wrapAng(az - SUN_AZ)));
        return h;
      };
      const f4 = (n: number) => n.toFixed(4);
      const ridgeGlsl = `
        float wrapAng(float a) { return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
        float ridgeH(float az) {
          float h = 15.0 + 5.0 * sin(2.0 * az + 0.7) + 3.2 * sin(5.0 * az + 2.1) + 1.8 * sin(11.0 * az + 0.3) + 1.0 * sin(23.0 * az + 1.7);
          ${SLABS.map(([c, hw, ht]) => `h += ${f4(ht)} * (1.0 - smoothstep(${f4(hw * 0.7)}, ${f4(hw)}, abs(wrapAng(az - ${f4(c)}))));`).join('\n          ')}
          h *= 0.12 + 0.88 * smoothstep(0.15, 0.9, abs(wrapAng(az - ${f4(SUN_AZ)})));
          return h;
        }
      `;

      // Single-scattering Rayleigh + Mie sky (Nishita-style numerical integration, units: km)
      const skyGlsl = `
        uniform vec3 uSunDir;
        uniform float uMie, uMode, uXray, uExposure;
        uniform vec2 uRes;
        const float PI = 3.14159265;
        const float Re = 6360.0;
        const float Ha = 60.0;
        const float Ra = 6420.0;
        const float Hr = 7.994;
        const float Hm = 1.2;
        const vec3 betaR = vec3(5.5e-3, 13.0e-3, 22.4e-3);
        const float betaM0 = 21.0e-3;
        const float MIE_G = 0.76;
        const float SUN_I = 40.0;
        const int NS = 16;
        const int NL = 6;

        void scatterSky(vec3 rd, out vec3 sumR, out vec3 sumM, out vec3 trans) {
          vec3 ro = vec3(0.0, Re + 0.002, 0.0);
          float b0 = dot(ro, rd);
          float c0 = (0.002 - Ha) * (length(ro) + Ra);
          float tMax = -b0 + sqrt(max(b0 * b0 - c0, 0.0));
          float ds = tMax / float(NS);
          float betaM = betaM0 * uMie;
          float odR = 0.0;
          float odM = 0.0;
          sumR = vec3(0.0);
          sumM = vec3(0.0);
          for (int i = 0; i < NS; i++) {
            vec3 p = ro + rd * (ds * (float(i) + 0.5));
            float r = length(p);
            float h = max(r - Re, 0.0);
            float hr = exp(-h / Hr) * ds;
            float hm = exp(-h / Hm) * ds;
            odR += hr;
            odM += hm;
            float bL = dot(p, uSunDir);
            float cE = h * (r + Re);
            bool shadowed = (bL < 0.0) && (bL * bL - cE > 0.0);
            if (!shadowed) {
              float cA = (h - Ha) * (r + Ra);
              float lMax = -bL + sqrt(max(bL * bL - cA, 0.0));
              float dl = lMax / float(NL);
              float lR = 0.0;
              float lM = 0.0;
              for (int j = 0; j < NL; j++) {
                vec3 q = p + uSunDir * (dl * (float(j) + 0.5));
                float hq = max(length(q) - Re, 0.0);
                lR += exp(-hq / Hr) * dl;
                lM += exp(-hq / Hm) * dl;
              }
              vec3 att = exp(-(betaR * (odR + lR) + betaM * 1.1 * (odM + lM)));
              sumR += att * hr;
              sumM += att * hm;
            }
          }
          trans = exp(-(betaR * odR + betaM * 1.1 * odM));
        }

        // Display-linear sky colour for a view direction (flat gradient when scattering is OFF)
        vec3 skyRadiance(vec3 rdIn) {
          vec3 rd = normalize(vec3(rdIn.x, max(rdIn.y, 0.0015), rdIn.z));
          if (uMode < 0.5) {
            float t = pow(clamp(rd.y, 0.0, 1.0), 0.55);
            return mix(vec3(0.42, 0.60, 0.78), vec3(0.05, 0.17, 0.42), t);
          }
          vec3 sumR; vec3 sumM; vec3 T;
          scatterSky(rd, sumR, sumM, T);
          float mu = dot(rd, uSunDir);
          float phaseR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
          float g2 = MIE_G * MIE_G;
          float phaseM = (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * MIE_G * mu, 1.5));
          vec3 rayl = sumR * betaR * phaseR * SUN_I;
          vec3 mie = sumM * (betaM0 * uMie) * phaseM * SUN_I;
          if (uXray > 0.5) {
            if (gl_FragCoord.x < uRes.x * 0.5) {
              return 1.0 - exp(-rayl * uExposure * 1.2);
            }
            float l = dot(mie, vec3(0.3333)) * uExposure;
            vec3 c = mix(vec3(0.03, 0.0, 0.06), vec3(1.0, 0.45, 0.1), 1.0 - exp(-l * 5.0));
            return mix(c, vec3(1.0, 0.95, 0.8), smoothstep(0.6, 3.0, l));
          }
          float disc = smoothstep(0.99982, 0.99993, mu);
          vec3 col = (rayl + mie + disc * T * 30.0) * uExposure;
          return 1.0 - exp(-col);
        }
      `;

      const skyU = {
        uSunDir: { value: new THREE.Vector3(0, 0.17, 1) },
        uMie: { value: 0.7 },
        uMode: { value: 1 },
        uXray: { value: 0 },
        uExposure: { value: 1.5 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
      };

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(200, 48, 32),
        new THREE.ShaderMaterial({
          uniforms: skyU,
          side: THREE.BackSide,
          depthWrite: false,
          toneMapped: false,
          vertexShader: `
            varying vec3 vDir;
            void main() {
              vDir = position;
              gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            varying vec3 vDir;
            ${skyGlsl}
            void main() {
              gl_FragColor = vec4(skyRadiance(normalize(vDir)), 1.0);
              #include <colorspace_fragment>
            }
          `,
        })
      );
      dome.frustumCulled = false;
      dome.renderOrder = 5;
      scene.add(dome);

      // Obsidian mirror: analytic reflection of the same sky function (+ the ridge silhouette)
      const waterMat = new THREE.ShaderMaterial({
        uniforms: skyU,
        toneMapped: false,
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vWorld;
          ${skyGlsl}
          ${ridgeGlsl}
          void main() {
            vec3 V = normalize(cameraPosition - vWorld);
            vec2 p = vWorld.xz;
            float a1 = p.x * 0.9 + uTime * 0.7;
            float a2 = p.y * 1.3 - uTime * 0.55;
            float a3 = (p.x + p.y) * 0.55 + uTime * 0.4;
            float fall = 1.0 / (1.0 + length(p) * 0.03);
            vec2 slope = vec2(0.9 * cos(a1) + 0.55 * cos(a3), 1.3 * cos(a2) + 0.55 * cos(a3)) * 0.0035 * fall;
            vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
            vec3 R = reflect(-V, N);
            R.y = abs(R.y);
            float rock = 0.0;
            float RW = ${f4(RIDGE_R)};
            if (dot(p, p) < RW * RW) {
              vec2 d = R.xz;
              float a = dot(d, d);
              if (a > 1e-8) {
                float b = dot(p, d);
                float c = dot(p, p) - RW * RW;
                float t = (-b + sqrt(max(b * b - a * c, 0.0))) / a;
                float yh = t * R.y;
                vec2 hp = p + d * t;
                rock = smoothstep(-0.35, 0.35, ridgeH(atan(hp.y, hp.x)) - yh);
              }
            }
            vec3 sky = skyRadiance(R);
            float F = 0.45 + 0.55 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
            vec3 refl = mix(sky, vec3(0.006, 0.007, 0.011), rock);
            gl_FragColor = vec4(refl * F + vec3(0.002, 0.003, 0.005), 1.0);
            #include <colorspace_fragment>
          }
        `,
      });
      const water = new THREE.Mesh(new THREE.CircleGeometry(195, 64), waterMat);
      water.rotation.x = -Math.PI / 2;
      scene.add(water);

      // Silhouette ridge wall (same height function as the reflection)
      const RIDGE_N = 720;
      const ridgePos = new Float32Array((RIDGE_N + 1) * 2 * 3);
      for (let i = 0; i <= RIDGE_N; i++) {
        const az = -Math.PI + (i / RIDGE_N) * Math.PI * 2;
        const x = Math.cos(az) * RIDGE_R;
        const z = Math.sin(az) * RIDGE_R;
        ridgePos.set([x, ridgeHeight(az), z, x, -1, z], i * 6);
      }
      const ridgeIdx: number[] = [];
      for (let i = 0; i < RIDGE_N; i++) {
        const a = i * 2;
        ridgeIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const ridgeGeo = new THREE.BufferGeometry();
      ridgeGeo.setAttribute('position', new THREE.BufferAttribute(ridgePos, 3));
      ridgeGeo.setIndex(ridgeIdx);
      ridgeGeo.computeVertexNormals();
      const ridge = new THREE.Mesh(
        ridgeGeo,
        new THREE.MeshStandardMaterial({ color: 0x0f1118, roughness: 0.95, metalness: 0, side: THREE.DoubleSide })
      );
      scene.add(ridge);

      // X-Ray HUD: Rayleigh | Mie split labels + zenith air-mass gauge
      overlayScene = new THREE.Scene();
      const rayLabel = createLabelSprite(0.78, 0.2);
      const mieLabel = createLabelSprite(0.78, 0.2);
      const amLabel = createLabelSprite(0.7, 0.2);
      rayLabel.setText(['RAYLEIGH ONLY', 'λ⁻⁴ · blue ↔ red'], '#7dd3fc');
      mieLabel.setText(['MIE ONLY', 'g = 0.76 forward lobe'], '#fdba74');
      const hudMat = (color: number, opacity: number) =>
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, toneMapped: false });
      const divider = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 2), hudMat(0xffffff, 0.75));
      const gaugeBg = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 1.0), hudMat(0x0b0b12, 0.88));
      const fillGeo = new THREE.PlaneGeometry(0.056, 1.0);
      fillGeo.translate(0, 0.5, 0);
      const fillMat = hudMat(0x38bdf8, 1);
      const gaugeFill = new THREE.Mesh(fillGeo, fillMat);
      const zenithTick = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.006), hudMat(0xffffff, 1));
      divider.renderOrder = 1;
      gaugeBg.renderOrder = 1;
      gaugeFill.renderOrder = 2;
      zenithTick.renderOrder = 3;
      rayLabel.mesh.renderOrder = 4;
      mieLabel.mesh.renderOrder = 4;
      amLabel.mesh.renderOrder = 4;
      overlayScene.add(divider, gaugeBg, gaugeFill, zenithTick, rayLabel.mesh, mieLabel.mesh, amLabel.mesh);
      const AM_MAX = 40;
      layoutOverlay = (aspect) => {
        const gx = aspect - 0.16;
        rayLabel.mesh.position.set(-aspect * 0.5, 0.88, 0);
        mieLabel.mesh.position.set(aspect * 0.5 - 0.1, 0.88, 0);
        gaugeBg.position.set(gx, -0.25, 0);
        gaugeFill.position.set(gx, -0.75, 0);
        zenithTick.position.set(gx, -0.75 + 1 / AM_MAX, 0);
        amLabel.mesh.position.set(gx - 0.3, 0.42, 0);
      };

      const sunDir = new THREE.Vector3();
      const BETA_R = [5.5e-3, 13.0e-3, 22.4e-3];
      const res = new THREE.Vector2();
      const skyColor = new THREE.Color();
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const elDeg = p.sunElevation ?? 10;
        const mie = p.mieHaze ?? 0.7;
        const el = THREE.MathUtils.degToRad(elDeg);
        const s = Math.sin(el);
        sunDir.set(Math.cos(el) * Math.cos(SUN_AZ), s, Math.cos(el) * Math.sin(SUN_AZ));
        // Kasten–Young relative optical air mass along the sun path
        const am = 1 / (s + 0.50572 * Math.pow(elDeg + 6.07995, -1.6364));

        skyU.uSunDir.value.copy(sunDir);
        skyU.uMie.value = mie;
        skyU.uMode.value = on ? 1 : 0;
        skyU.uXray.value = xOn ? 1 : 0;
        skyU.uTime.value = t;
        // "Eye adaptation": brighter exposure as the sun sinks so twilight stays readable
        skyU.uExposure.value = THREE.MathUtils.lerp(7.0, 1.15, sstepJS(Math.sin(-0.0873), Math.sin(0.2443), s));
        renderer.getDrawingBufferSize(res);
        skyU.uRes.value.copy(res);

        // Sun light follows the same Beer–Lambert transmittance as the sky integral
        keyLight.position.copy(sunDir).multiplyScalar(40);
        if (on) {
          const betaM = 21e-3 * mie;
          const tr = BETA_R.map((b) => Math.exp(-(b * 7.994 + betaM * 1.1 * 1.2) * am));
          skyColor.setRGB(tr[0], tr[1], tr[2]);
          keyLight.color.copy(skyColor);
          keyLight.intensity = 3.4 * sstepJS(-0.07, 0.12, s);
          hemi.color.setRGB(0.45, 0.62, 1.0);
          hemi.intensity = 0.06 + 0.5 * Math.min(1, Math.max(0, s * 2.5));
        } else {
          keyLight.color.setRGB(1.0, 0.97, 0.92);
          keyLight.intensity = elDeg > 0 ? 2.4 : 0.3;
          hemi.color.setRGB(0.6, 0.7, 0.9);
          hemi.intensity = 0.45;
        }

        divider.visible = xOn;
        gaugeBg.visible = xOn;
        gaugeFill.visible = xOn;
        zenithTick.visible = xOn;
        rayLabel.mesh.visible = xOn;
        mieLabel.mesh.visible = xOn;
        amLabel.mesh.visible = xOn;
        if (xOn) {
          gaugeFill.scale.y = Math.min(1, am / AM_MAX);
          fillMat.color.setRGB(0.22 + 0.78 * Math.min(1, am / 20), 0.74 - 0.5 * Math.min(1, am / 20), 0.97 - 0.85 * Math.min(1, am / 20));
          amLabel.setText([`SUN AIR MASS ${am.toFixed(1)}×`, 'zenith (tick) = 1.0×'], '#e5e7eb');
        }

        return on
          ? `Sun Elevation ${elDeg.toFixed(1)}° · Air Mass ${am.toFixed(2)} · Scattering Rayleigh + Mie`
          : `Sun Elevation ${elDeg.toFixed(1)}° · Air Mass — · Scattering Flat`;
      };

      placeCamera = () => {
        const pitch = THREE.MathUtils.clamp(1.3 - orbit.phi, -0.2, 1.0);
        const yaw = orbit.theta;
        camera.position.set(0, EYE_Y, 0);
        camera.lookAt(
          Math.cos(yaw) * Math.cos(pitch) * 10,
          EYE_Y + Math.sin(pitch) * 10,
          Math.sin(yaw) * Math.cos(pitch) * 10
        );
        dome.position.copy(camera.position);
      };

    } else if (conceptId === 'motion-blur') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x040407);
      scene.environmentIntensity = 0.45;
      floorGrid.visible = false;
      hemi.intensity = 0.18;
      keyLight.position.set(3.5, 11, 7);
      keyLight.intensity = 1.5;
      autoOrbit = false;
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.3;

      const ROT_Y = 3.8;
      const SAMPLES = 12;
      const ROTOR_W = 20; // rad/s at 1.0×
      const DRONE_W = [5.2, -4.4, 6.4];

      const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, metalness: 0.9, roughness: 0.3 });
      const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1a1c24, metalness: 0.7, roughness: 0.45 });
      const emissive = (hex: number, k: number) =>
        new THREE.MeshStandardMaterial({ color: 0x000000, emissive: hex, emissiveIntensity: k, toneMapped: true });

      // Studio ring: dark glossy floor, light rings & pillars (static references)
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(14, 64),
        new THREE.MeshStandardMaterial({ color: 0x0b0b12, metalness: 0.5, roughness: 0.4 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(5.5, 0.04, 8, 96), emissive(0x22d3ee, 3));
      ringA.rotation.x = Math.PI / 2;
      ringA.position.y = 0.03;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(9, 0.03, 8, 96), emissive(0xa855f7, 2));
      ringB.rotation.x = Math.PI / 2;
      ringB.position.y = 0.03;
      scene.add(ringA, ringB);
      const pillarGeo = new THREE.BoxGeometry(0.14, 4.5, 0.14);
      const pillarMat = emissive(0x6d28d9, 1.4);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const pil = new THREE.Mesh(pillarGeo, pillarMat);
        pil.position.set(Math.cos(a) * 9.5, 2.25, Math.sin(a) * 9.5);
        scene.add(pil);
      }

      // Turbine: static housing + pylon, spinning 4-blade rotor
      const housing = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.14, 12, 64), darkMetal);
      housing.position.set(0, ROT_Y, 0);
      housing.castShadow = true;
      const housingGlow = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.025, 8, 96), emissive(0x22d3ee, 3.5));
      housingGlow.position.set(0, ROT_Y, 0.15);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.5, ROT_Y, 0.5), darkMetal);
      pylon.position.set(0, ROT_Y / 2, -0.8);
      pylon.castShadow = true;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.2, 32), darkMetal);
      base.position.set(0, 0.1, -0.8);
      scene.add(housing, housingGlow, pylon, base);

      const rotor = new THREE.Group();
      rotor.position.set(0, ROT_Y, 0);
      scene.add(rotor);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 24), metal);
      hub.rotation.x = Math.PI / 2;
      hub.castShadow = true;
      const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.04, 8, 32), emissive(0xfb923c, 4));
      rotor.add(hub, hubRing);
      const bladeGeo = new THREE.BoxGeometry(0.62, 1.9, 0.07);
      const tipGeo = new THREE.BoxGeometry(0.62, 0.22, 0.09);
      const stripeGeo = new THREE.BoxGeometry(0.05, 1.7, 0.1);
      const tipMat = emissive(0xfb923c, 5);
      const stripeMat = emissive(0x22d3ee, 4);
      for (let k = 0; k < 4; k++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (k * Math.PI) / 2;
        const blade = new THREE.Mesh(bladeGeo, metal);
        blade.position.set(0, 1.55, 0);
        blade.rotation.y = 0.35;
        blade.castShadow = true;
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(0, 2.45, 0);
        tip.rotation.y = 0.35;
        const stripe = new THREE.Mesh(stripeGeo, stripeMat);
        stripe.position.set(0.26, 1.55, 0.02);
        stripe.rotation.y = 0.35;
        pivot.add(blade, tip, stripe);
        rotor.add(pivot);
      }

      // Racing drones on tilted orbits around the rotor
      type Drone = { group: THREE.Group; radius: number; phase: number; w: number; ux: THREE.Vector3; uz: THREE.Vector3 };
      const drones: Drone[] = [];
      const droneDefs: Array<{ color: number; radius: number; tilt: THREE.Euler; phase: number }> = [
        { color: 0x22d3ee, radius: 4.3, tilt: new THREE.Euler(0, 0, 0), phase: 0 },
        { color: 0xf472b6, radius: 4.0, tilt: new THREE.Euler(0, 0, 0.7), phase: 2.1 },
        { color: 0xfbbf24, radius: 3.4, tilt: new THREE.Euler(-0.95, 0, 0), phase: 4.2 },
      ];
      const octGeo = new THREE.OctahedronGeometry(0.3, 0);
      const coreGeo = new THREE.SphereGeometry(0.16, 16, 12);
      const ringGeo = new THREE.TorusGeometry(0.42, 0.03, 8, 24);
      droneDefs.forEach((def, i) => {
        const group = new THREE.Group();
        const body = new THREE.Mesh(octGeo, darkMetal);
        body.castShadow = true;
        const core = new THREE.Mesh(coreGeo, emissive(def.color, 7));
        const ring = new THREE.Mesh(ringGeo, emissive(def.color, 4));
        ring.rotation.x = Math.PI / 2;
        group.add(body, core, ring);
        scene.add(group);
        const q = new THREE.Quaternion().setFromEuler(def.tilt);
        drones.push({
          group,
          radius: def.radius,
          phase: def.phase,
          w: DRONE_W[i],
          ux: new THREE.Vector3(1, 0, 0).applyQuaternion(q),
          uz: new THREE.Vector3(0, 0, 1).applyQuaternion(q),
        });
      });

      // Animation state (angles at the current frame instant; sub-frames offset by a time delta tau)
      let rotorAngle = 0;
      const droneAngle = drones.map((d) => d.phase);
      let frameDt = 1 / 60;
      let spd = 1.6;
      let blurFrame = 0;
      const applyPose = (tau: number) => {
        rotor.rotation.z = rotorAngle + ROTOR_W * spd * tau;
        drones.forEach((d, i) => {
          const a = droneAngle[i] + d.w * spd * tau;
          d.group.position
            .set(0, ROT_Y, 0)
            .addScaledVector(d.ux, Math.cos(a) * d.radius)
            .addScaledVector(d.uz, Math.sin(a) * d.radius);
          d.group.rotation.set(0, -a, 0);
        });
      };
      applyPose(0);
      scene.updateMatrixWorld(true);

      // Per-object velocity materials: screen-space velocity = NDC(now) - NDC(previous frame)
      const velPrevVP = new THREE.Matrix4();
      const velEntries: Array<{ mesh: THREE.Mesh; prev: THREE.Matrix4; mat: THREE.ShaderMaterial; orig: THREE.Material | THREE.Material[] }> = [];
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const prev = new THREE.Matrix4().copy(m.matrixWorld);
        const mat = new THREE.ShaderMaterial({
          uniforms: { uPrevModel: { value: prev }, uPrevVP: { value: velPrevVP } },
          vertexShader: `
            uniform mat4 uPrevModel;
            uniform mat4 uPrevVP;
            varying vec4 vCurr;
            varying vec4 vPrev;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vCurr = projectionMatrix * viewMatrix * wp;
              vPrev = uPrevVP * uPrevModel * vec4(position, 1.0);
              gl_Position = vCurr;
            }
          `,
          fragmentShader: `
            varying vec4 vCurr;
            varying vec4 vPrev;
            void main() {
              vec2 v = (vCurr.xy / vCurr.w - vPrev.xy / vPrev.w) * 0.5;
              gl_FragColor = vec4(v, 0.0, 1.0);
            }
          `,
        });
        velEntries.push({ mesh: m, prev, mat, orig: m.material });
      });

      // Render targets: MSAA HDR scene, HDR accumulation, velocity buffer
      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const accumRT = makePostRT(2, 2);
      const velRT = new THREE.WebGLRenderTarget(2, 2, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
      });

      const accU = { tSrc: { value: sceneRT.texture }, uW: { value: 1 / SAMPLES } };
      const accMat = makePostMaterial(
        accU,
        `
          uniform sampler2D tSrc;
          uniform float uW;
          varying vec2 vUv;
          void main() {
            gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, uW);
          }
        `
      );
      accMat.transparent = true;
      accMat.blending = THREE.AdditiveBlending;
      const accScene = new THREE.Scene();
      const accCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const accQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), accMat);
      accQuad.frustumCulled = false;
      accScene.add(accQuad);

      const dispU = {
        tAccum: { value: accumRT.texture },
        tVel: { value: velRT.texture },
        uXray: { value: 0 },
        uVelScale: { value: 10 },
      };
      const dispMat = makePostMaterial(
        dispU,
        `
          uniform sampler2D tAccum, tVel;
          uniform float uXray, uVelScale;
          varying vec2 vUv;
          void main() {
            if (uXray > 0.5) {
              vec2 v = texture2D(tVel, vUv).xy;
              vec2 e = clamp(v * uVelScale, -1.0, 1.0);
              gl_FragColor = vec4(0.5 + 0.5 * e.x, 0.5 + 0.5 * e.y, 0.5 - 0.3 * length(e), 1.0);
              return;
            }
            gl_FragColor = vec4(texture2D(tAccum, vUv).rgb, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        true
      );

      overlayScene = new THREE.Scene();
      const velLabel = createLabelSprite(1.15, 0.2);
      velLabel.setText(['VELOCITY BUFFER', 'R = Δx   G = Δy   grey = still'], '#a5b4fc');
      overlayScene.add(velLabel.mesh);
      layoutOverlay = (aspect) => {
        velLabel.mesh.position.set(-aspect + 0.65, 0.86, 0);
      };

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        accumRT.setSize(pw, ph);
        velRT.setSize(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        accumRT.dispose();
        velRT.dispose();
        accMat.dispose();
        dispMat.dispose();
        accQuad.geometry.dispose();
        for (const e of velEntries) e.mat.dispose();
        fsq.dispose();
      };

      const currentShutter = () => {
        const { enabled: on, params: p } = propsRef.current;
        return on ? (p.shutter ?? 180) : 0;
      };

      renderFrame = () => {
        const { xray: xOn } = propsRef.current;
        camera.updateMatrixWorld();
        dispU.uXray.value = xOn ? 1 : 0;

        if (xOn) {
          // Previous-frame pose -> capture each object's previous model matrix
          applyPose(-frameDt);
          scene.updateMatrixWorld(true);
          for (const e of velEntries) e.prev.copy(e.mesh.matrixWorld);
          applyPose(0);
          scene.updateMatrixWorld(true);
          velPrevVP.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse); // camera is static within a frame
          for (const e of velEntries) e.mesh.material = e.mat;
          const bg = scene.background;
          scene.background = null;
          renderer.shadowMap.autoUpdate = false;
          renderer.setClearColor(0x000000, 0);
          renderer.setRenderTarget(velRT);
          renderer.clear();
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          renderer.shadowMap.autoUpdate = true;
          renderer.setClearColor(0x000000, 1);
          scene.background = bg;
          for (const e of velEntries) e.mesh.material = e.orig;
        } else {
          const S = currentShutter() / 360;
          const N = S > 0.002 ? SAMPLES : 1;
          blurFrame += 1;
          const jitter = N > 1 ? (blurFrame * 0.6180339887) % 1 : 0;
          renderer.setRenderTarget(accumRT);
          renderer.clear();
          renderer.setRenderTarget(null);
          accU.uW.value = 1 / N;
          for (let i = 0; i < N; i++) {
            // Sub-frame instants spread across the open shutter interval [t - S·dt, t]
            const tau = N > 1 ? -S * frameDt * (1 - (i + jitter) / N) : 0;
            applyPose(tau);
            renderer.setRenderTarget(sceneRT);
            renderer.clear();
            renderer.render(scene, camera);
            renderer.setRenderTarget(accumRT);
            renderer.render(accScene, accCam);
            renderer.setRenderTarget(null);
          }
          applyPose(0);
        }
        fsq.run(dispMat, null);
      };

      updateScene = (_t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        spd = p.rotorSpeed ?? 1.6;
        rotorAngle += ROTOR_W * spd * dt;
        for (let i = 0; i < drones.length; i++) droneAngle[i] += drones[i].w * spd * dt;
        frameDt += (Math.min(1 / 24, Math.max(1 / 144, dt)) - frameDt) * 0.1;
        applyPose(0);
        velLabel.mesh.visible = xOn;
        const deg = on ? (p.shutter ?? 180) : 0;
        const active = deg / 360 > 0.002;
        return `Shutter Angle ${Math.round(deg)}° · Samples ${active ? `${SAMPLES} taps` : '1 tap'} · Blur Mode ${active ? 'Velocity' : '0° Strobe'}`;
      };

    } else if (conceptId === 'anisotropy') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x07070b);
      floorGrid.visible = false;
      hemi.intensity = 0.1;
      keyLight.visible = false;
      keyLight.castShadow = false;
      scene.environmentIntensity = 1.0;
      orbit.phi = 1.0;

      // ---- Procedural brushed-metal data textures (runtime, no images) ----
      const DISC_N = 512;
      // Direction field: circumferential brush lines (concentric turning marks) with per-ring jitter.
      // RG = tangent direction in UV space (encoded 0..1), B = strength.
      const discAnisoMap = makeDataTexture(
        DISC_N,
        DISC_N,
        (i, j, px) => {
          const dx = (i + 0.5) / DISC_N - 0.5;
          const dy = (j + 0.5) / DISC_N - 0.5;
          const r = Math.hypot(dx, dy);
          let tx = r > 1e-4 ? -dy / r : 1;
          let ty = r > 1e-4 ? dx / r : 0;
          const jit = (hash21(Math.floor(r * 420), 17) - 0.5) * 0.3;
          const c = Math.cos(jit);
          const s = Math.sin(jit);
          const rx = tx * c - ty * s;
          const ry = tx * s + ty * c;
          tx = rx;
          ty = ry;
          px[0] = (tx * 0.5 + 0.5) * 255;
          px[1] = (ty * 0.5 + 0.5) * 255;
          px[2] = (0.9 + 0.1 * hash21(Math.floor(r * 900), 29)) * 255;
        },
        THREE.ClampToEdgeWrapping
      );
      // Roughness grain: concentric micro-scratches for the disc, horizontal streaks for lathe/sphere.
      const discGrain = makeDataTexture(
        DISC_N,
        DISC_N,
        (i, j, px) => {
          const dx = (i + 0.5) / DISC_N - 0.5;
          const dy = (j + 0.5) / DISC_N - 0.5;
          const r = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const g =
            0.72 +
            0.28 * (0.6 * hash21(Math.floor(r * 900), 3) + 0.4 * hash21(Math.floor(r * 300), 5)) *
              (0.94 + 0.06 * hash21(Math.floor(ang * 400), Math.floor(r * 50)));
          px[0] = px[1] = px[2] = g * 255;
        },
        THREE.ClampToEdgeWrapping
      );
      const streakGrain = makeDataTexture(
        512,
        256,
        (i, j, px) => {
          const g =
            (0.7 + 0.3 * (0.65 * hash21(j, 11) + 0.35 * hash21(j >> 2, 13))) * (0.94 + 0.06 * hash21(i >> 3, j));
          px[0] = px[1] = px[2] = g * 255;
        },
        THREE.RepeatWrapping
      );

      const aniMats: THREE.MeshPhysicalMaterial[] = [];
      const mkSteel = (
        color: number,
        roughness: number,
        opts: { anisoMap?: THREE.Texture; grain?: THREE.Texture } = {}
      ) => {
        const m = new THREE.MeshPhysicalMaterial({
          color,
          metalness: 1,
          roughness,
          anisotropy: 0.92,
          anisotropyRotation: 0,
          roughnessMap: opts.grain ?? null,
          anisotropyMap: opts.anisoMap ?? null,
        });
        aniMats.push(m);
        return m;
      };
      const discTopMat = mkSteel(0xc9ced8, 0.34, { anisoMap: discAnisoMap, grain: discGrain });
      const discSideMat = mkSteel(0xb9bec8, 0.4);
      const latheMat = mkSteel(0xdde1e8, 0.3, { grain: streakGrain });
      const sphereMat = mkSteel(0xe6e9ef, 0.28, { grain: streakGrain });

      // ---- Geometry ----
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(14, 64),
        new THREE.MeshStandardMaterial({ color: 0x0c0c12, roughness: 0.7, metalness: 0.1 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);

      const turntable = new THREE.Group();
      scene.add(turntable);
      const DISC_H = 0.3;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, DISC_H, 128, 1), [discSideMat, discTopMat, discSideMat]);
      disc.position.y = DISC_H / 2;
      disc.castShadow = true;
      disc.receiveShadow = true;
      turntable.add(disc);

      // Rim index marks so the (rotationally symmetric) disc visibly spins
      const markGeo = new THREE.BoxGeometry(0.09, 0.02, 0.32);
      const markMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfb923c, emissiveIntensity: 2.2 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const mk = new THREE.Mesh(markGeo, markMat);
        mk.position.set(Math.cos(a) * 3.3, DISC_H + 0.011, Math.sin(a) * 3.3);
        mk.rotation.y = -a + Math.PI / 2;
        turntable.add(mk);
      }

      // Lathe-turned aluminium part: circumferential grooves (UV u runs around the axis)
      const profile: Array<[number, number]> = [
        [0.0, 0.0], [0.72, 0.0], [0.72, 0.06], [0.66, 0.1], [0.66, 0.5], [0.75, 0.55], [0.75, 1.3],
        [0.62, 1.36], [0.62, 1.5], [0.7, 1.56], [0.7, 2.0], [0.5, 2.1], [0.0, 2.1],
      ];
      const lathe = new THREE.Mesh(
        new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 96),
        latheMat
      );
      lathe.position.set(-1.7, DISC_H, 0.5);
      lathe.castShadow = true;
      lathe.receiveShadow = true;
      turntable.add(lathe);

      // Brushed hero sphere (UV u = longitude -> brush lines along latitude)
      const hero = new THREE.Mesh(new THREE.SphereGeometry(1.05, 96, 64), sphereMat);
      hero.position.set(1.75, DISC_H + 1.05, 0.2);
      hero.castShadow = true;
      hero.receiveShadow = true;
      turntable.add(hero);

      // ---- Studio spotlights ----
      const overhead = new THREE.SpotLight(0xffffff, 260, 0, 0.55, 0.5, 2);
      overhead.position.set(0.5, 9, 1.5);
      overhead.target.position.set(0, 0.5, 0);
      overhead.castShadow = true;
      overhead.shadow.mapSize.set(1024, 1024);
      overhead.shadow.camera.near = 4;
      overhead.shadow.camera.far = 16;
      overhead.shadow.bias = -0.0004;
      const rimWarm = new THREE.SpotLight(0xffa860, 190, 0, 0.7, 0.6, 2);
      rimWarm.position.set(-6.5, 3.2, -4.5);
      rimWarm.target.position.set(0, 1.0, 0);
      const rimCool = new THREE.SpotLight(0x78b4ff, 190, 0, 0.7, 0.6, 2);
      rimCool.position.set(6.5, 2.8, -4);
      rimCool.target.position.set(0, 1.0, 0);
      scene.add(overhead, overhead.target, rimWarm, rimWarm.target, rimCool, rimCool.target);

      // ---- X-Ray: surface tangent (brush direction) field in RGB flow colours ----
      const xrayU = {
        uRot: { value: 0 },
        uAniso: { value: 0.92 },
      };
      const xrayVert = `
        varying vec3 vN;
        varying vec3 vView;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = mv.xyz;
          vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `;
      const xrayFrag = `
        uniform sampler2D tAniso;
        uniform float uUseMap, uRot, uAniso;
        varying vec3 vN;
        varying vec3 vView;
        varying vec2 vUv;
        mat3 tangentFrame(vec3 eye_pos, vec3 surf_norm, vec2 uv) {
          vec3 q0 = dFdx(eye_pos);
          vec3 q1 = dFdy(eye_pos);
          vec2 st0 = dFdx(uv);
          vec2 st1 = dFdy(uv);
          vec3 N = surf_norm;
          vec3 q1perp = cross(q1, N);
          vec3 q0perp = cross(N, q0);
          vec3 T = q1perp * st0.x + q0perp * st1.x;
          vec3 B = q1perp * st0.y + q0perp * st1.y;
          float det = max(dot(T, T), dot(B, B));
          float scale = (det == 0.0) ? 0.0 : inversesqrt(det);
          return mat3(T * scale, B * scale, N);
        }
        void main() {
          vec3 N = normalize(vN);
          if (!gl_FrontFacing) N = -N;
          mat3 tbn = tangentFrame(vView, N, vUv);
          vec2 dir = vec2(cos(uRot), sin(uRot));
          if (uUseMap > 0.5) {
            vec2 d = normalize(2.0 * texture2D(tAniso, vUv).rg - 1.0);
            dir = vec2(dir.x * d.x - dir.y * d.y, dir.y * d.x + dir.x * d.y);
          }
          vec3 Tv = tbn[0] * dir.x + tbn[1] * dir.y;
          vec3 Tw = normalize(Tv * mat3(viewMatrix));
          vec3 flow = 0.5 + 0.5 * Tw;
          float lum = dot(flow, vec3(0.3333));
          flow = clamp(mix(vec3(lum), flow, 2.4), 0.0, 1.0);
          vec3 col = mix(vec3(0.1), flow, clamp(uAniso * 1.3, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `;
      const mkXray = (map: THREE.Texture | null) =>
        new THREE.ShaderMaterial({
          uniforms: { ...xrayU, uUseMap: { value: map ? 1 : 0 }, tAniso: { value: map } },
          vertexShader: xrayVert,
          fragmentShader: xrayFrag,
        });
      const xrayPlain = mkXray(null);
      const xrayDisc = mkXray(discAnisoMap);
      const xrayMats = [xrayPlain, xrayDisc];
      const swaps: Array<{ mesh: THREE.Mesh; normal: THREE.Material | THREE.Material[]; xray: THREE.Material | THREE.Material[] }> = [
        { mesh: disc, normal: disc.material, xray: [xrayPlain, xrayDisc, xrayPlain] },
        { mesh: lathe, normal: latheMat, xray: xrayPlain },
        { mesh: hero, normal: sphereMat, xray: xrayPlain },
      ];
      let lastXray = false;

      overlayScene = new THREE.Scene();
      const legend = createLabelSprite(1.45, 0.2);
      legend.setText(['BRUSH TANGENT FIELD', 'R·G·B = world X·Y·Z of the groove direction'], '#f9a8d4');
      overlayScene.add(legend.mesh);
      layoutOverlay = (aspect) => {
        legend.mesh.position.set(-aspect + 0.82, 0.86, 0);
      };

      disposeExtra = () => {
        for (const m of xrayMats) m.dispose();
        for (const m of aniMats) m.dispose();
        discAnisoMap.dispose();
        discGrain.dispose();
        streakGrain.dispose();
      };

      updateScene = (t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const strength = on ? (p.strength ?? 0.92) : 0;
        const rotDeg = p.rotation ?? 0;
        const rot = THREE.MathUtils.degToRad(rotDeg);
        for (const m of aniMats) {
          m.anisotropy = strength;
          m.anisotropyRotation = rot;
        }
        xrayU.uRot.value = rot;
        xrayU.uAniso.value = strength;
        if (xOn !== lastXray) {
          lastXray = xOn;
          for (const s of swaps) s.mesh.material = xOn ? s.xray : s.normal;
        }
        legend.mesh.visible = xOn;
        turntable.rotation.y += dt * 0.3;
        overhead.position.x = 0.5 + Math.sin(t * 0.4) * 0.6;
        return `Anisotropy ${strength.toFixed(2)} · Brush Angle ${on ? `${Math.round(rotDeg)}°` : '—'} · Specular Shape ${strength > 0.05 ? 'Stretched' : 'Isotropic'}`;
      };

    } else if (conceptId === 'normal-mapping') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x07070a);
      floorGrid.visible = false;
      hemi.intensity = 0.3;
      keyLight.visible = false;
      keyLight.castShadow = false;
      autoOrbit = false;
      orbit.theta = 1.35;
      orbit.phi = 1.12;

      // ---- Heightfield -> tangent-space normal maps (generated at runtime) ----
      const BRICK_N = 1024;
      const ROWS = 6;
      const COLS = 3;
      const brickHeight = (u: number, v: number): number => {
        const row = Math.floor(v * ROWS);
        const fu = u * COLS + (row & 1) * 0.5;
        const bxI = Math.floor(fu);
        const bx = fu - bxI;
        const by = v * ROWS - row;
        const dEdge = Math.min(Math.min(bx, 1 - bx) / COLS, Math.min(by, 1 - by) / ROWS);
        let h = sstepJS(0.0055, 0.0215, dEdge); // recessed mortar seam -> beveled brick face
        const brickId = (((bxI % COLS) + COLS) % COLS) + row * COLS;
        h *= 0.88 + 0.12 * hash21(brickId, 7);
        // stone grain (two tileable octaves)
        h += (tileNoise(u * 48, v * 48, 48) - 0.5) * 0.1 * h + (tileNoise(u * 160, v * 160, 160) - 0.5) * 0.05 * h;
        // metal rivets near each brick corner (small domes)
        for (const cx of [0.12, 0.88]) {
          for (const cy of [0.2, 0.8]) {
            const d = Math.hypot((bx - cx) / COLS, (by - cy) / ROWS);
            const R = 0.0085;
            if (d < R) h += 0.55 * (1 - (d / R) * (d / R));
          }
        }
        return h;
      };
      const brickNormal = makeNormalTexture(BRICK_N, brickHeight, 9, THREE.RepeatWrapping);

      const shieldHeight = (u: number, v: number): number => {
        const x = u - 0.5;
        const y = v - 0.5;
        const ax = Math.abs(x);
        const ay = Math.abs(y);
        let h = 0.3;
        // raised heraldic cross
        const barV = 1 - sstepJS(0.045, 0.065, ax);
        const barH = 1 - sstepJS(0.045, 0.065, ay);
        h += 0.7 * Math.max(barV, barH);
        // diamond inlays in each quadrant
        const dd = Math.abs(ax - 0.24) + Math.abs(ay - 0.24);
        h += 0.5 * (1 - sstepJS(0.1, 0.125, dd)) * (ax > 0.07 && ay > 0.07 ? 1 : 0);
        // outer frame ridge
        h += 0.8 * (1 - sstepJS(0.006, 0.022, Math.abs(Math.max(ax, ay) - 0.42)));
        // central boss
        const r = Math.hypot(x, y);
        if (r < 0.1) h += 1.1 * (1 - (r / 0.1) * (r / 0.1));
        // 8 rivets on a ring between the cross arms
        for (let k = 0; k < 8; k++) {
          const a = Math.PI / 8 + (k * Math.PI) / 4;
          const d = Math.hypot(x - Math.cos(a) * 0.31, y - Math.sin(a) * 0.31);
          if (d < 0.022) h += 0.9 * (1 - (d / 0.022) * (d / 0.022));
        }
        h += (tileNoise(u * 64, v * 64, 64) - 0.5) * 0.04;
        return h;
      };
      const shieldNormal = makeNormalTexture(512, shieldHeight, 8, THREE.ClampToEdgeWrapping);

      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x9d9788,
        roughness: 0.46,
        metalness: 0.05,
        normalMap: brickNormal,
        normalScale: new THREE.Vector2(1.5, 1.5),
      });
      const shieldMat = new THREE.MeshStandardMaterial({
        color: 0x9aa3b4,
        roughness: 0.34,
        metalness: 0.65,
        normalMap: shieldNormal,
        normalScale: new THREE.Vector2(1.5, 1.5),
      });

      // ---- Deliberately low-poly flat-shaded geometry (~180 triangles in total) ----
      type Part = { mesh: THREE.Mesh; shield: boolean };
      const parts: Part[] = [];
      const addPart = (geo: THREE.BufferGeometry, shield: boolean, x: number, y: number, z: number) => {
        const mesh = new THREE.Mesh(geo, shield ? shieldMat : stoneMat);
        mesh.position.set(x, y, z);
        scene.add(mesh);
        parts.push({ mesh, shield });
        return mesh;
      };
      const TILE = 2.0;

      // floor (2 tris)
      const floorGeo = new THREE.PlaneGeometry(16, 16);
      floorGeo.rotateX(-Math.PI / 2);
      addPart(flatWorldUV(floorGeo, 3), false, 0, 0, 0.5);

      // beveled masonry wall panel (16 tris)
      const wallPoly: Array<[number, number]> = [[-3.5, -2.2], [3.5, -2.2], [3.5, 2.2], [-3.5, 2.2]];
      addPart(flatWorldUV(makeBeveledSlab(wallPoly, 0.93, 0.9, 0.35), TILE), false, 0, 2.2, -2.7);

      // stepped pedestal: base, collar, shaft (12 tris each) + beveled cap slab (16 tris)
      addPart(flatWorldUV(new THREE.BoxGeometry(2.8, 0.4, 2.8), TILE), false, 0, 0.2, 0.2);
      addPart(flatWorldUV(new THREE.BoxGeometry(2.3, 0.14, 2.3), TILE), false, 0, 0.47, 0.2);
      addPart(flatWorldUV(new THREE.BoxGeometry(2.0, 1.0, 2.0), TILE), false, 0, 1.04, 0.2);
      const capPoly: Array<[number, number]> = [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]];
      const capGeo = makeBeveledSlab(capPoly, 0.9, 0.9, 0.22);
      capGeo.rotateX(-Math.PI / 2);
      addPart(flatWorldUV(capGeo, TILE), false, 0, 1.54, 0.2);

      // two entry steps (12 tris each)
      addPart(flatWorldUV(new THREE.BoxGeometry(3.2, 0.2, 0.6), TILE), false, 0, 0.1, 1.7);
      addPart(flatWorldUV(new THREE.BoxGeometry(3.6, 0.1, 0.6), TILE), false, 0, 0.05, 2.3);

      // flanking hexagonal pillars (24 tris each) with octahedral finials (8 tris each)
      for (const sx of [-1, 1]) {
        addPart(flatWorldUV(new THREE.CylinderGeometry(0.5, 0.55, 3.8, 6), TILE), false, sx * 3.1, 1.9, -1.2);
        addPart(flatWorldUV(new THREE.OctahedronGeometry(0.4, 0), TILE), false, sx * 3.1, 4.2, -1.2);
      }

      // geometric heater shield (28 tris): standing on the pedestal cap
      const shieldPoly: Array<[number, number]> = [
        [-0.8, 0.95], [-0.8, 0.15], [-0.55, -0.5], [0, -0.95], [0.55, -0.5], [0.8, 0.15], [0.8, 0.95],
      ];
      const shieldGeo = makeBeveledSlab(shieldPoly, 0.86, 0.86, 0.14);
      {
        // Shield UVs span the full emblem texture (planar xy projection)
        const pos = shieldGeo.getAttribute('position');
        const uv = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) {
          uv[i * 2] = (pos.getX(i) / 1.6) * 0.92 + 0.5;
          uv[i * 2 + 1] = (pos.getY(i) / 1.9) * 0.92 + 0.5;
        }
        shieldGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        shieldGeo.computeVertexNormals();
      }
      const shieldMesh = addPart(shieldGeo, true, 0, 2.72, 0.35);
      shieldMesh.rotation.x = -0.1;

      const TRI_COUNT = Math.round(parts.reduce((n, p) => n + triangleCount(p.mesh.geometry), 0));

      // ---- X-Ray: raw tangent-space normal map + wireframe overlay ----
      const mkRaw = (map: THREE.Texture) =>
        new THREE.ShaderMaterial({
          uniforms: { tNormal: { value: map } },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D tNormal;
            varying vec2 vUv;
            void main() {
              gl_FragColor = vec4(texture2D(tNormal, vUv).rgb, 1.0);
            }
          `,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
      const rawStone = mkRaw(brickNormal);
      const rawShield = mkRaw(shieldNormal);
      const wireMat = new THREE.LineBasicMaterial({ color: 0xe0f2fe, toneMapped: false });
      const wires: THREE.LineSegments[] = [];
      for (const part of parts) {
        const wire = new THREE.LineSegments(new THREE.WireframeGeometry(part.mesh.geometry), wireMat);
        wire.visible = false;
        part.mesh.add(wire);
        wires.push(wire);
      }
      let lastXray = false;

      overlayScene = new THREE.Scene();
      const rawLabel = createLabelSprite(1.4, 0.2);
      rawLabel.setText(['RAW NORMAL MAP  #8080FF', 'wireframe = the actual (flat) triangles'], '#c4b5fd');
      overlayScene.add(rawLabel.mesh);
      layoutOverlay = (aspect) => {
        rawLabel.mesh.position.set(-aspect + 0.8, 0.86, 0);
      };

      // ---- Orbiting warm key light (grazing specular sweeps across the relief) ----
      const keyOrbit = new THREE.PointLight(0xffb36b, 95, 0, 2);
      scene.add(keyOrbit);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 8),
        new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(4, 3, 1.6) })
      );
      scene.add(bulb);
      const fill = new THREE.PointLight(0x6a8cff, 10, 0, 2);
      fill.position.set(-4, 3, 4);
      scene.add(fill);
      let lightAngle = 0.6;

      disposeExtra = () => {
        rawStone.dispose();
        rawShield.dispose();
        wireMat.dispose();
        stoneMat.dispose();
        shieldMat.dispose();
        brickNormal.dispose();
        shieldNormal.dispose();
      };

      updateScene = (_t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const ns = on ? (p.strength ?? 1.5) : 0;
        stoneMat.normalScale.set(ns, ns);
        shieldMat.normalScale.set(ns, ns);
        lightAngle += (p.lightSpeed ?? 1) * dt * 0.8;
        keyOrbit.position.set(
          Math.cos(lightAngle) * 4.2,
          2.4 + Math.sin(lightAngle * 0.7) * 0.9,
          0.4 + Math.sin(lightAngle) * 4.2
        );
        bulb.position.copy(keyOrbit.position);
        if (xOn !== lastXray) {
          lastXray = xOn;
          parts.forEach((part, i) => {
            part.mesh.material = xOn ? (part.shield ? rawShield : rawStone) : part.shield ? shieldMat : stoneMat;
            wires[i].visible = xOn;
          });
        }
        rawLabel.mesh.visible = xOn;
        return `Triangle Count ${TRI_COUNT} · Normal Scale ${ns.toFixed(2)} · Perturbed Normals ${on ? 'ON' : 'OFF'}`;
      };
    } else if (conceptId === 'cascaded-shadow-maps') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x0b0c12);
      floorGrid.visible = false;
      hemi.color.set(0xb8c4ff);
      hemi.groundColor.set(0x1a1a22);
      hemi.intensity = 0.5;
      autoOrbit = false;
      camera.near = 1;
      camera.far = 120;
      camera.updateProjectionMatrix();

      const CAM_Z = 6.5;
      const SHADOW_FAR = 60;
      const SINGLE_RES = 512;
      const CASCADE_RES = 1024;
      const SUN_AZ = 1.15;
      const bridgeCenter = new THREE.Vector3(0, 3, -25);
      const sunTo = new THREE.Vector3(); // unit vector pointing from the scene toward the sun
      let splitBias = 0.65;

      // OFF: one 512² directional shadow map stretched over the whole 55 m bridge (re-uses the base key light)
      keyLight.castShadow = true;
      keyLight.intensity = 3.0;
      keyLight.shadow.mapSize.set(SINGLE_RES, SINGLE_RES);
      keyLight.shadow.bias = -0.0004;
      scene.add(keyLight.target);
      keyLight.target.position.copy(bridgeCenter);

      // ON: three real cascades (three/addons CSM) — one 1024² directional light per view-depth slice
      const csm = new CSM({
        camera,
        parent: scene,
        cascades: 3,
        maxFar: SHADOW_FAR,
        mode: 'custom',
        customSplitsCallback: (n: number, near: number, far: number, target: number[]) => {
          // Practical split scheme: lerp(uniform, logarithmic, splitBias)
          for (let i = 1; i < n; i++) {
            const lg = near * Math.pow(far / near, i / n);
            const un = near + ((far - near) * i) / n;
            target.push((splitBias * lg + (1 - splitBias) * un) / far);
          }
          target.push(1);
        },
        shadowMapSize: CASCADE_RES,
        shadowBias: -0.0002,
        lightDirection: new THREE.Vector3(-1, -1, -1).normalize(),
        lightIntensity: 3.0,
        lightNear: 1,
        lightFar: 260,
        lightMargin: 90,
      });
      csm.lights.forEach((l) => l.color.set(0xfff1dc));

      // Shared X-Ray tint uniforms (cascade zone colouring in the fragment shader)
      const xu = {
        uXray: { value: 0 },
        uMode: { value: 1 },
        uBrk: { value: new THREE.Vector2(0.16, 0.4) },
        uDepthScale: { value: 1 / (SHADOW_FAR - 1) },
      };
      const patchTint = (m: THREE.MeshStandardMaterial) => {
        const prev = m.onBeforeCompile;
        m.onBeforeCompile = (shader, r) => {
          prev.call(m, shader, r);
          shader.uniforms.uXray = xu.uXray;
          shader.uniforms.uMode = xu.uMode;
          shader.uniforms.uBrk = xu.uBrk;
          shader.uniforms.uDepthScale = xu.uDepthScale;
          shader.fragmentShader =
            'uniform float uXray, uMode, uDepthScale;\nuniform vec2 uBrk;\n' +
            shader.fragmentShader.replace(
              '#include <dithering_fragment>',
              `#include <dithering_fragment>
              if (uXray > 0.5) {
                float ld = vViewPosition.z * uDepthScale;
                vec3 tc = vec3(1.0, 0.72, 0.15);
                if (uMode > 0.5) tc = ld < uBrk.x ? vec3(1.0, 0.16, 0.2) : (ld < uBrk.y ? vec3(0.15, 1.0, 0.3) : vec3(0.22, 0.42, 1.0));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, tc, 0.5);
              }`
            );
        };
      };

      type Pair = { on: THREE.MeshStandardMaterial; off: THREE.MeshStandardMaterial };
      const pairs: Pair[] = [];
      const entries: Array<{ mesh: THREE.Mesh; pair: Pair }> = [];
      const geos: THREE.BufferGeometry[] = [];
      const makePair = (color: number, rough: number, metal = 0.05): Pair => {
        const off = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
        const on = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
        csm.setupMaterial(on);
        patchTint(on);
        patchTint(off);
        const pair = { on, off };
        pairs.push(pair);
        return pair;
      };
      const addMesh = (geo: THREE.BufferGeometry, pair: Pair, x: number, y: number, z: number) => {
        const mesh = new THREE.Mesh(geo, pair.off);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        entries.push({ mesh, pair });
        return mesh;
      };
      const box = (w: number, h: number, d: number) => {
        const g = new THREE.BoxGeometry(w, h, d);
        geos.push(g);
        return g;
      };

      const deckPair = makePair(0x9b958a, 0.85);
      const stonePair = makePair(0xd2cabb, 0.7);
      const cratePair = makePair(0x9a6a3a, 0.8);
      const polePair = makePair(0xece6d6, 0.5);

      // 55 m deck (z = +2.5 … −52.5) with parapets
      addMesh(box(9, 0.6, 55), deckPair, 0, -0.3, -25);
      for (const sx of [-1, 1]) addMesh(box(0.4, 0.7, 55), stonePair, sx * 4.3, 0.35, -25);

      // Colonnade: 11 pillar pairs + capitals + semicircular arches
      const pillarGeo = new THREE.CylinderGeometry(0.5, 0.55, 5.5, 14);
      const capGeo = box(1.4, 0.35, 1.4);
      const archGeo = new THREE.TorusGeometry(3.9, 0.22, 10, 32, Math.PI);
      geos.push(pillarGeo, archGeo);
      for (let k = 0; k < 11; k++) {
        const z = -5 * k;
        for (const sx of [-1, 1]) {
          addMesh(pillarGeo, stonePair, sx * 4.0, 2.75, z);
          addMesh(capGeo, stonePair, sx * 4.0, 5.65, z);
        }
        addMesh(archGeo, stonePair, 0, 5.8, z);
      }

      // Hairline bollards: razor-thin shadows that expose texel size
      const poleGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.2, 8);
      geos.push(poleGeo);
      for (let k = 0; k < 36; k++) {
        const z = 1.8 - k * 1.5;
        for (const sx of [-1, 1]) addMesh(poleGeo, polePair, sx * 3.1, 0.6, z);
      }

      // Crates receding down the deck
      for (let k = 0; k < 22; k++) {
        const s = 0.7 + hash21(k, 3) * 0.7;
        const h = s * (0.8 + hash21(k, 5) * 0.6);
        const crate = addMesh(box(s, h, s), cratePair, (hash21(k, 7) - 0.5) * 5.2, h / 2, -2 - k * 2.35);
        crate.rotation.y = hash21(k, 11) * Math.PI;
      }
      scene.updateMatrixWorld(true);

      // X-Ray: cascade boundary strips lying across the deck + legend labels
      const lineGroup = new THREE.Group();
      lineGroup.visible = false;
      scene.add(lineGroup);
      const lineGeo = new THREE.PlaneGeometry(9.6, 0.3);
      lineGeo.rotateX(-Math.PI / 2);
      const lineCols = [0xff2a3a, 0x22ff55, 0x3a6bff];
      const lineGroups = lineCols.map((c) => {
        const g = new THREE.Group();
        const m = new THREE.Mesh(
          lineGeo,
          new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: 0.95, depthWrite: false })
        );
        m.position.y = 0.05;
        g.add(m);
        lineGroup.add(g);
        return g;
      });

      overlayScene = new THREE.Scene();
      const legends = [
        { label: createLabelSprite(1.28, 0.13), col: '#ff5a66' },
        { label: createLabelSprite(1.28, 0.13), col: '#4dff7a' },
        { label: createLabelSprite(1.28, 0.13), col: '#6f93ff' },
      ];
      legends.forEach((l) => overlayScene!.add(l.label.mesh));
      layoutOverlay = (aspect) => {
        legends.forEach((l, i) => l.label.mesh.position.set(-aspect + 0.7, 0.86 - i * 0.15, 0));
      };

      // Light-space fit of the single map around the whole bridge (CPU, 8 corners)
      const bMin = new THREE.Vector3(-4.7, -0.6, -52.7);
      const bMax = new THREE.Vector3(4.7, 9.9, 2.7);
      const tmpM = new THREE.Matrix4();
      const tmpInv = new THREE.Matrix4();
      const tmpV = new THREE.Vector3();
      const UP = new THREE.Vector3(0, 1, 0);
      let lastOn: boolean | null = null;

      disposeExtra = () => {
        csm.remove();
        csm.dispose();
        csm.lights.forEach((l) => l.shadow.dispose());
        pairs.forEach((p) => {
          p.on.dispose();
          p.off.dispose();
        });
        geos.forEach((g) => g.dispose());
        lineGeo.dispose();
        lineGroups.forEach((g) => (g.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.dispose());
      };

      placeCamera = () => {
        const yaw = THREE.MathUtils.clamp((orbit.theta - 0.65) * 0.6, -0.55, 0.55);
        const camX = Math.sin(yaw) * 3.5;
        camera.position.set(camX, 2.4, CAM_Z);
        camera.lookAt(camX + Math.sin(yaw) * 30, 1.2 + (1.08 - orbit.phi) * 10, CAM_Z - Math.cos(yaw) * 30);
      };

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const deg = p.sunAngle ?? 38;
        splitBias = p.splitBias ?? 0.65;
        const e = (deg * Math.PI) / 180;
        sunTo.set(Math.cos(e) * Math.sin(SUN_AZ), Math.sin(e), Math.cos(e) * Math.cos(SUN_AZ));

        if (on !== lastOn) {
          lastOn = on;
          for (const { mesh, pair } of entries) mesh.material = on ? pair.on : pair.off;
          keyLight.visible = !on;
          csm.lights.forEach((l) => (l.visible = on));
        }

        camera.updateMatrixWorld();
        let nearTexelCm: number;
        let m0 = 0;
        let m1 = 0;
        if (on) {
          csm.lightDirection.copy(sunTo).negate();
          csm.updateFrustums();
          csm.update();
          csm.lights.forEach((l) => {
            const sc = l.shadow.camera;
            l.shadow.normalBias = ((sc.right - sc.left) / CASCADE_RES) * 1.1;
          });
          const c0 = csm.lights[0].shadow.camera;
          nearTexelCm = ((c0.right - c0.left) / CASCADE_RES) * 100;
          const ds = SHADOW_FAR - camera.near;
          m0 = csm.breaks[0] * ds;
          m1 = csm.breaks[1] * ds;
          xu.uBrk.value.set(csm.breaks[0], csm.breaks[1]);
          xu.uDepthScale.value = 1 / ds;
        } else {
          keyLight.position.copy(bridgeCenter).addScaledVector(sunTo, 130);
          keyLight.target.updateMatrixWorld();
          tmpM.lookAt(keyLight.position, bridgeCenter, UP);
          tmpM.setPosition(keyLight.position);
          tmpInv.copy(tmpM).invert();
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
          for (let i = 0; i < 8; i++) {
            tmpV.set(i & 1 ? bMax.x : bMin.x, i & 2 ? bMax.y : bMin.y, i & 4 ? bMax.z : bMin.z).applyMatrix4(tmpInv);
            x0 = Math.min(x0, tmpV.x); x1 = Math.max(x1, tmpV.x);
            y0 = Math.min(y0, tmpV.y); y1 = Math.max(y1, tmpV.y);
            z0 = Math.min(z0, tmpV.z); z1 = Math.max(z1, tmpV.z);
          }
          const sc = keyLight.shadow.camera;
          sc.left = x0; sc.right = x1; sc.bottom = y0; sc.top = y1;
          sc.near = Math.max(0.5, -z1 - 1); sc.far = -z0 + 1;
          sc.updateProjectionMatrix();
          nearTexelCm = ((x1 - x0) / SINGLE_RES) * 100;
          keyLight.shadow.normalBias = (x1 - x0) / SINGLE_RES;
        }

        // X-Ray: zone tint + boundary strips (strips are perpendicular to the view axis, laid on the deck)
        xu.uXray.value = xOn ? 1 : 0;
        xu.uMode.value = on ? 1 : 0;
        lineGroup.visible = xOn && on;
        if (xOn && on) {
          const fwd = tmpV.set(0, 0, -1).applyQuaternion(camera.quaternion);
          const hl = Math.max(1e-3, Math.hypot(fwd.x, fwd.z));
          const hx = fwd.x / hl;
          const hz = fwd.z / hl;
          const dists = [m0, m1, SHADOW_FAR];
          lineGroups.forEach((g, i) => {
            const u = (dists[i] + fwd.y * camera.position.y) / hl;
            g.position.set(camera.position.x + hx * u, 0, camera.position.z + hz * u);
            g.rotation.y = Math.atan2(-hx, -hz);
          });
        }
        legends.forEach((l, i) => {
          l.label.mesh.visible = xOn;
          if (!xOn) return;
          if (on) {
            const lo = i === 0 ? 0 : i === 1 ? m0 : m1;
            const hi = i === 0 ? m0 : i === 1 ? m1 : SHADOW_FAR;
            l.label.setText([`CASCADE ${i}`, `${lo.toFixed(1)}–${hi.toFixed(1)} m · ${CASCADE_RES}² PCF`], l.col);
          } else {
            l.label.setText(i === 0 ? ['SINGLE MAP', `0–${SHADOW_FAR} m · ${SINGLE_RES}² PCF`] : ['CASCADES OFF', i === 1 ? 'amber = one map' : 'covers whole bridge'], i === 0 ? '#ffb829' : '#8a8aa0');
          }
        });

        return on
          ? `Active Cascades 3 · Near Texel Size ${nearTexelCm.toFixed(1)} cm · Shadow Map Res 3 × ${CASCADE_RES}² · splits ${m0.toFixed(1)} / ${m1.toFixed(1)} m`
          : `Active Cascades 1 · Near Texel Size ${nearTexelCm.toFixed(1)} cm · Shadow Map Res 1 × ${SINGLE_RES}² (spans the whole 55 m bridge)`;
      };
    } else if (conceptId === 'screen-space-reflections-ssr') {
      scene.environment = null;
      scene.background = new THREE.Color(0x03040a);
      floorGrid.visible = false;
      hemi.intensity = 0.28;
      keyLight.visible = false;
      keyLight.castShadow = false;
      autoOrbit = false;
      camera.near = 0.5;
      camera.far = 100;
      camera.updateProjectionMatrix();

      // ---- Rain-slicked neon corridor (floor at y = 0) ----
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x0b0c11, roughness: 0.92, metalness: 0 });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 100), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0, -40);
      scene.add(floor);

      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0d0f17, roughness: 0.75, metalness: 0.1 });
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1b1e2a, roughness: 0.45, metalness: 0.4 });
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(boxGeo, mat);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        scene.add(m);
        return m;
      };
      for (const sx of [-1, 1]) addBox(0.6, 12, 100, sx * 7.6, 6, -40, darkMat);

      // Emissive neon (HDR > 1 so the half-float scene buffer carries real radiance)
      const neonCols: Array<[number, number, number]> = [
        [0.3, 3.6, 4.6], // cyan
        [4.8, 0.35, 3.4], // magenta
        [5.0, 2.7, 0.35], // amber
      ];
      const neon: Array<{ mat: THREE.MeshBasicMaterial; base: [number, number, number]; phase: number }> = [];
      const neonMat = (ci: number) => {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...neonCols[ci]), toneMapped: false });
        neon.push({ mat, base: neonCols[ci], phase: Math.random() * 6 });
        return mat;
      };
      const neonMats = [neonMat(0), neonMat(1), neonMat(2)];

      // Vertical signs alternating sides, each backed by a dark plate
      for (let k = 0; k < 14; k++) {
        const side = k % 2 ? 1 : -1;
        const h = 3.4 + (k % 3) * 1.0;
        const z = -4 - k * 5.5;
        const x = side * 5.9;
        addBox(1.5, h + 0.5, 0.12, x, h / 2 + 0.55, z - 0.12, darkMat);
        addBox(0.62, h, 0.22, x, h / 2 + 0.6, z, neonMats[k % 3]);
        addBox(0.14, h * 0.6, 0.2, x + side * -0.5, h * 0.5 + 0.6, z, neonMats[(k + 1) % 3]);
      }
      // Wall light strips (long streaks in the floor)
      addBox(0.12, 0.14, 100, -7.2, 0.3, -40, neonMats[0]);
      addBox(0.12, 0.14, 100, 7.2, 0.3, -40, neonMats[1]);
      addBox(0.12, 0.1, 100, -7.2, 4.4, -40, neonMats[2]);
      addBox(0.12, 0.1, 100, 7.2, 4.4, -40, neonMats[2]);
      // Overhead gantries with neon underlines
      for (let k = 0; k < 3; k++) {
        const z = -14 - k * 16;
        for (const sx of [-1, 1]) addBox(0.4, 7, 0.4, sx * 6.6, 3.5, z, pillarMat);
        addBox(13.6, 0.4, 0.4, 0, 7.0, z, pillarMat);
        addBox(12.4, 0.2, 0.2, 0, 6.65, z + 0.05, neonMats[(k + 1) % 3]);
      }
      // Geometric pillars along the aisle
      const hexGeo = new THREE.CylinderGeometry(0.5, 0.56, 6.5, 6);
      for (let k = 0; k < 6; k++) {
        for (const sx of [-1, 1]) {
          if ((k + (sx > 0 ? 1 : 0)) % 2) continue;
          const m = new THREE.Mesh(hexGeo, pillarMat);
          m.position.set(sx * 3.4, 3.25, -9 - k * 11);
          scene.add(m);
        }
      }
      // Dashed lane markings
      const laneMat = new THREE.MeshBasicMaterial({ color: 0x20242e, toneMapped: false });
      for (let k = 0; k < 24; k++) addBox(0.16, 0.01, 1.6, 0, 0.006, 4 - k * 3.6, laneMat);

      const ptCols = [0x22d3ee, 0xec4899, 0xfbbf24, 0x22d3ee];
      ptCols.forEach((c, i) => {
        const pl = new THREE.PointLight(c, 40, 0, 2);
        pl.position.set(i % 2 ? 4 : -4, 3.4, -8 - i * 12);
        scene.add(pl);
      });

      // ---- Render targets + SSR post-process ----
      const fsq = createFullscreenPass(renderer);
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let sceneRT = buildRT(2, 2);
      const viewRot = new THREE.Matrix3();

      const ssrMat = makePostMaterial(
        {
          tColor: { value: sceneRT.texture },
          tDepth: { value: sceneRT.depthTexture },
          uProj: { value: camera.projectionMatrix },
          uProjInv: { value: camera.projectionMatrixInverse },
          uCamWorld: { value: camera.matrixWorld },
          uViewRot: { value: viewRot },
          uSteps: { value: 28 },
          uGloss: { value: 0.85 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uTime: { value: 0 },
        },
        `
          uniform sampler2D tColor, tDepth;
          uniform mat4 uProj, uProjInv, uCamWorld;
          uniform mat3 uViewRot;
          uniform float uSteps, uGloss, uOn, uXray, uTime;
          varying vec2 vUv;

          float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          // View-space position reconstructed from the depth texture
          vec3 viewPos(vec2 uv) {
            float d = texture2D(tDepth, uv).x;
            vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
            return v.xyz / v.w;
          }

          void main() {
            vec3 base = texture2D(tColor, vUv).rgb;
            float depth = texture2D(tDepth, vUv).x;
            vec3 outC = base;
            vec3 heat = base * 0.12;
            if (uOn > 0.5 && depth < 0.99999) {
              vec3 P = viewPos(vUv);
              vec3 Pw = (uCamWorld * vec4(P, 1.0)).xyz;
              if (Pw.y < 0.04 + 0.004 * length(P)) {
                // Wet asphalt: dark matte base, glossy puddles
                vec2 q = Pw.xz;
                float puddle = smoothstep(0.34, 0.62, vnoise(q * 0.32) * 0.65 + vnoise(q * 1.05 + 7.0) * 0.35);
                float wet = mix(0.5, 1.0, puddle) * uGloss;
                float rough = 1.0 - uGloss;
                float rip = sin(length(q - vec2(2.0, -12.0)) * 5.0 - uTime * 2.0) * 0.012 * puddle;
                vec3 Nw = normalize(vec3((vnoise(q * 3.0 + 3.0) - 0.5) * rough * 0.3 + rip,
                                         1.0,
                                         (vnoise(q * vec2(3.0, 0.9) + 11.0) - 0.5) * rough * 0.9));
                vec3 N = normalize(uViewRot * Nw);
                vec3 V = normalize(P);
                vec3 R = normalize(reflect(V, N));
                float ndv = clamp(dot(N, -V), 0.0, 1.0);

                vec2 hitUV = vec2(0.0);
                float hit = 0.0;
                float stepFrac = 1.0;
                if (R.z < -0.01) {
                  // Ray segment in view space, clipped to the near plane
                  vec3 P0 = P + N * 0.05;
                  float tmax = 45.0;
                  if (P0.z + R.z * tmax > -0.6) tmax = (-0.6 - P0.z) / R.z;
                  vec3 P1 = P0 + R * tmax;
                  vec4 c0 = uProj * vec4(P0, 1.0);
                  vec4 c1 = uProj * vec4(P1, 1.0);
                  float k0 = 1.0 / c0.w;
                  float k1 = 1.0 / c1.w;
                  vec2 s0 = c0.xy * k0 * 0.5 + 0.5;
                  vec2 s1 = c1.xy * k1 * 0.5 + 0.5;
                  float q0z = P0.z * k0;
                  float q1z = P1.z * k1;
                  // Clip the screen-space segment to the viewport so every step lands on-screen
                  vec2 dir = s1 - s0;
                  float tEnd = 1.0;
                  if (dir.x > 1e-5) tEnd = min(tEnd, (1.0 - s0.x) / dir.x); else if (dir.x < -1e-5) tEnd = min(tEnd, (0.0 - s0.x) / dir.x);
                  if (dir.y > 1e-5) tEnd = min(tEnd, (1.0 - s0.y) / dir.y); else if (dir.y < -1e-5) tEnd = min(tEnd, (0.0 - s0.y) / dir.y);
                  float jitter = hash(gl_FragCoord.xy + uTime);
                  float prevF = 0.0;
                  for (int i = 0; i < 48; i++) {
                    if (float(i) >= uSteps) break;
                    float f = (float(i) + 0.5 + jitter * 0.9) / uSteps * tEnd;
                    vec2 uv = s0 + dir * f;
                    float k = mix(k0, k1, f);
                    float rayZ = mix(q0z, q1z, f) / k;
                    float sd = texture2D(tDepth, uv).x;
                    if (sd < 0.99999) {
                      float sceneZ = viewPos(uv).z;
                      float diff = sceneZ - rayZ; // > 0: ray has gone behind the surface
                      float thick = 0.45 + (tEnd * 45.0 / uSteps) * 0.12;
                      if (diff > 0.0 && diff < thick + abs(rayZ) * 0.05) {
                        // Binary refinement between the last in-front sample and this one
                        float a = prevF;
                        float b = f;
                        for (int j = 0; j < 6; j++) {
                          float m = 0.5 * (a + b);
                          vec2 muv = s0 + dir * m;
                          float mz = mix(q0z, q1z, m) / mix(k0, k1, m);
                          if (viewPos(muv).z - mz > 0.0) b = m; else a = m;
                        }
                        hitUV = s0 + dir * b;
                        hit = 1.0;
                        stepFrac = (float(i) + 1.0) / uSteps;
                        break;
                      }
                    }
                    prevF = f;
                  }
                }

                float reflectivity = wet * (0.12 + 0.88 * pow(1.0 - ndv, 2.2));
                vec3 refl = vec3(0.0);
                float conf = 0.0;
                if (hit > 0.5) {
                  vec2 e = min(hitUV, 1.0 - hitUV);
                  float edge = smoothstep(0.0, 0.1, min(e.x, e.y));
                  conf = edge * (1.0 - 0.45 * stepFrac);
                  // Roughness smears the reflection mostly vertically (like real wet-road streaks)
                  float rad = rough * 0.03;
                  for (int j = -3; j <= 3; j++) {
                    float fj = float(j) / 3.0;
                    refl += texture2D(tColor, hitUV + vec2(fj * rad * 0.25, fj * rad)).rgb;
                  }
                  refl /= 7.0;
                }
                outC = base * (1.0 - 0.45 * wet) + refl * reflectivity * conf;
                heat = hit > 0.5 ? mix(vec3(0.1, 1.0, 1.0), vec3(1.0, 0.62, 0.05), stepFrac) * (0.3 + 0.7 * conf) : vec3(0.015, 0.015, 0.03);
              }
            }
            if (uXray > 0.5) {
              gl_FragColor = vec4(heat, 1.0);
            } else {
              gl_FragColor = vec4(outC, 1.0);
              #include <tonemapping_fragment>
            }
            #include <colorspace_fragment>
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        sceneRT = buildRT(pw, ph);
        ssrMat.uniforms.tColor.value = sceneRT.texture;
        ssrMat.uniforms.tDepth.value = sceneRT.depthTexture;
      };
      disposePost = () => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        ssrMat.dispose();
        fsq.dispose();
      };
      disposeExtra = () => {
        boxGeo.dispose();
        hexGeo.dispose();
        floorMat.dispose();
        darkMat.dispose();
        pillarMat.dispose();
        laneMat.dispose();
        neon.forEach((n) => n.mat.dispose());
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        viewRot.setFromMatrix4(camera.matrixWorldInverse);
        ssrMat.uniforms.uSteps.value = Math.round(p.rayMarchSteps ?? 28);
        ssrMat.uniforms.uGloss.value = p.floorGloss ?? 0.85;
        ssrMat.uniforms.uOn.value = on ? 1 : 0;
        ssrMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(ssrMat, null);
      };

      placeCamera = () => {
        const yaw = THREE.MathUtils.clamp((orbit.theta - 0.65) * 0.6, -0.6, 0.6);
        const camX = Math.sin(yaw) * 2.6;
        camera.position.set(camX, 1.7, 9);
        camera.lookAt(camX + Math.sin(yaw) * 30, 1.1 + (1.08 - orbit.phi) * 8, 9 - Math.cos(yaw) * 30);
      };

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const steps = Math.round(p.rayMarchSteps ?? 28);
        const gloss = p.floorGloss ?? 0.85;
        ssrMat.uniforms.uTime.value = t;
        neon.forEach((n, i) => {
          const f = 0.88 + 0.12 * Math.sin(t * (1.7 + (i % 3) * 0.6) + n.phase) + (Math.sin(t * 9 + n.phase * 3) > 0.985 ? -0.3 : 0);
          n.mat.color.setRGB(n.base[0] * f, n.base[1] * f, n.base[2] * f);
        });
        return on
          ? `Ray March Steps ${steps} · Floor Gloss ${(gloss * 100).toFixed(0)}% · Pass SSR Screen-Space`
          : `Ray March Steps 0 · Floor Gloss 0% (matte asphalt) · Pass OFF`;
      };
    } else if (conceptId === 'lens-flare') {
      scene.environment = null;
      scene.background = new THREE.Color(0x0a0814);
      floorGrid.visible = false;
      hemi.color.set(0x8a7aa8);
      hemi.groundColor.set(0x1a120e);
      hemi.intensity = 0.35;
      keyLight.visible = false;
      keyLight.castShadow = false;
      autoOrbit = false;
      camera.near = 0.5;
      camera.far = 300;
      camera.updateProjectionMatrix();

      const SUN_R = 2.3;
      const SUN_CENTER = new THREE.Vector3(0, 13, -55);
      const SUN_RX = 18;
      const SUN_RY = 7;
      const GHOST_COUNT = 5;
      const GHOST_SCALES = [1.0, 0.62, 1.55, 0.3, 2.05]; // positions along the optical axis, 1.0 = exactly (1 − sunUV)

      // ---- Dusk sky dome (vertex-coloured gradient) ----
      const skyGeo = new THREE.SphereGeometry(200, 32, 16);
      {
        const pos = skyGeo.getAttribute('position');
        const cols = new Float32Array(pos.count * 3);
        const stops: Array<[number, [number, number, number]]> = [
          [-1, [0.02, 0.015, 0.03]],
          [0.0, [0.9, 0.34, 0.12]],
          [0.18, [0.38, 0.12, 0.28]],
          [0.55, [0.06, 0.045, 0.16]],
          [1, [0.015, 0.015, 0.07]],
        ];
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i) / 200;
          let k = 0;
          while (k < stops.length - 2 && y > stops[k + 1][0]) k++;
          const [y0, c0] = stops[k];
          const [y1, c1] = stops[k + 1];
          const f = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
          for (let c = 0; c < 3; c++) cols[i * 3 + c] = c0[c] + (c1[c] - c0[c]) * f;
        }
        skyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      }
      const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
      scene.add(new THREE.Mesh(skyGeo, skyMat));

      // ---- Desert dunes ----
      const duneGeo = new THREE.PlaneGeometry(420, 420, 90, 90);
      duneGeo.rotateX(-Math.PI / 2);
      {
        const pos = duneGeo.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const h = Math.sin(x * 0.045 + z * 0.02) * 1.6 + Math.sin(x * 0.11 - z * 0.07) * 0.6 + Math.sin(z * 0.035) * 1.2;
          const flat = THREE.MathUtils.smoothstep(Math.hypot(x, z + 10), 14, 40);
          pos.setY(i, h * flat - 0.4);
        }
        duneGeo.computeVertexNormals();
      }
      const duneMat = new THREE.MeshStandardMaterial({ color: 0x3a2619, roughness: 1, metalness: 0 });
      scene.add(new THREE.Mesh(duneGeo, duneMat));

      // ---- Silhouetted spire / monolith (also the raycast occluder) ----
      const spireMat = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.65, metalness: 0.25 });
      const spireMeshes: THREE.Mesh[] = [];
      const addSpire = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0) => {
        const m = new THREE.Mesh(geo, spireMat);
        m.position.set(x, y, z);
        m.rotation.z = rz;
        scene.add(m);
        spireMeshes.push(m);
        return m;
      };
      addSpire(new THREE.CylinderGeometry(0.4, 3.4, 24, 6, 1), 0, 12, -28);
      addSpire(new THREE.BoxGeometry(0.5, 14, 2.6), 2.6, 7, -28.5, -0.16);
      addSpire(new THREE.BoxGeometry(0.5, 11, 2.2), -2.5, 5.5, -27.5, 0.2);
      addSpire(new THREE.CylinderGeometry(0.2, 0.9, 7, 5, 1), 0, 27, -28);
      // Distant mesas that can also swallow the sun at the extremes of its path
      addSpire(new THREE.ConeGeometry(6, 7, 5), -24, 3.5, -40);
      addSpire(new THREE.ConeGeometry(7, 8, 5), 25, 4, -42);
      scene.updateMatrixWorld(true);

      // ---- Blazing sun orb orbiting behind the spire ----
      const sunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(30, 22, 10), toneMapped: false });
      const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 32, 16), sunMat);
      scene.add(sunMesh);
      const sunLight = new THREE.DirectionalLight(0xffb066, 1.4);
      scene.add(sunLight);
      scene.add(sunLight.target);

      // ---- Lens-flare composite (screen-space optics) ----
      const fsq = createFullscreenPass(renderer);
      let sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const flareMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          uSun: { value: new THREE.Vector2(0.5, 0.5) },
          uVis: { value: 0 },
          uIntensity: { value: 1.1 },
          uStreak: { value: 1.1 },
          uAspect: { value: 1.7 },
          uOn: { value: 1 },
        },
        `
          uniform sampler2D tScene;
          uniform vec2 uSun;
          uniform float uVis, uIntensity, uStreak, uAspect, uOn;
          varying vec2 vUv;

          float hexD(vec2 p) { p = abs(p); return max(p.x * 0.8660254 + p.y * 0.5, p.y); }
          // Hexagonal aperture ghost with per-channel radius (lateral chromatic dispersion)
          vec3 ghost(vec2 p, vec2 c, float r, vec3 tint) {
            vec2 d = p - c;
            float h = hexD(d);
            vec3 g;
            for (int k = 0; k < 3; k++) {
              float rr = r * (1.0 + (float(k) - 1.0) * 0.14);
              float disk = 1.0 - smoothstep(rr * 0.86, rr, h);
              float rim = smoothstep(rr * 0.5, rr * 0.94, h);
              g[k] = disk * (0.22 + 0.78 * rim);
            }
            return g * tint;
          }

          void main() {
            vec3 col = texture2D(tScene, vUv).rgb;
            if (uOn > 0.5 && uVis > 0.002) {
              vec2 asp = vec2(uAspect, 1.0);
              vec2 p = vUv * asp;
              vec2 sun = uSun * asp;
              vec2 ctr = vec2(0.5) * asp;
              vec2 d = p - sun;
              float r = length(d);
              float ang = atan(d.y, d.x);
              vec3 fl = vec3(0.0);

              // Anamorphic streak: thin horizontal line, gold core fading to cyan tips
              float sx = exp(-abs(d.x) * 1.35);
              float sy = exp(-abs(d.y) * 230.0);
              vec3 streakCol = mix(vec3(0.1, 0.72, 1.0), vec3(1.0, 0.8, 0.38), exp(-abs(d.x) * 4.2));
              fl += streakCol * sx * (sy * 1.7 + exp(-abs(d.y) * 38.0) * 0.1) * uStreak;

              // Core glow, halo ring (with slight dispersion) and starburst
              float glow = exp(-r * 8.0) * 0.55 + exp(-r * 30.0) * 1.6;
              vec3 ring = vec3(exp(-pow((r - 0.205) / 0.012, 2.0)),
                               exp(-pow((r - 0.215) / 0.012, 2.0)),
                               exp(-pow((r - 0.225) / 0.012, 2.0)));
              float star = pow(0.5 + 0.5 * cos(ang * 12.0 + 0.4), 14.0) * exp(-r * 6.5) * 0.55
                         + pow(0.5 + 0.5 * cos(ang * 4.0 + 0.4), 48.0) * exp(-r * 4.0) * 0.3;
              fl += vec3(1.0, 0.84, 0.58) * (glow + star) + ring * vec3(0.55, 0.8, 1.0) * 0.45;

              // Ghosts: reflections across the optical axis, mirrored through the screen centre
              float farK = smoothstep(0.04, 0.55, length(uSun - 0.5));
              float gf = 0.3 + 0.7 * farK;
              vec2 axis = ctr - sun;
              fl += ghost(p, ctr + axis * 1.0, 0.115, vec3(0.45, 0.8, 1.0)) * 0.34 * gf;
              fl += ghost(p, ctr + axis * 0.62, 0.065, vec3(1.0, 0.7, 0.3)) * 0.4 * gf;
              fl += ghost(p, ctr + axis * 1.55, 0.17, vec3(0.7, 0.45, 1.0)) * 0.2 * gf;
              fl += ghost(p, ctr + axis * 0.3, 0.045, vec3(1.0, 0.95, 0.7)) * 0.5 * gf;
              fl += ghost(p, ctr + axis * 2.05, 0.125, vec3(0.3, 1.0, 0.8)) * 0.22 * gf;

              col += fl * uVis * uIntensity;
            }
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.dispose();
        sceneRT = makePostRT(pw, ph, { samples: 4, depth: true });
        flareMat.uniforms.tScene.value = sceneRT.texture;
        flareMat.uniforms.uAspect.value = pw / ph;
      };
      disposePost = () => {
        sceneRT.dispose();
        flareMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        flareMat.uniforms.uOn.value = on ? 1 : 0;
        fsq.run(flareMat, null);
      };

      // ---- X-Ray overlay: optical axis + ghost markers (drawn in screen space) ----
      overlayScene = new THREE.Scene();
      let aspectNow = 1.7;
      const axisGeo = new THREE.BufferGeometry();
      const axisPos = new Float32Array(6);
      axisGeo.setAttribute('position', new THREE.BufferAttribute(axisPos, 3));
      const axisMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, toneMapped: false, transparent: true, opacity: 0.9 });
      const axisLine = new THREE.Line(axisGeo, axisMat);
      axisLine.frustumCulled = false;
      overlayScene.add(axisLine);
      const ringGeo = new THREE.RingGeometry(0.9, 1, 28);
      const crossGeo = new THREE.RingGeometry(0.4, 1, 4);
      const markerMats: THREE.MeshBasicMaterial[] = [];
      const mkMarker = (geo: THREE.BufferGeometry, color: number, scale: number) => {
        const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false, depthTest: false, transparent: true, opacity: 0.95 });
        markerMats.push(mat);
        const m = new THREE.Mesh(geo, mat);
        m.scale.setScalar(scale);
        overlayScene!.add(m);
        return m;
      };
      const sunMarker = mkMarker(ringGeo, 0xfacc15, 0.06);
      const centerMarker = mkMarker(crossGeo, 0xffffff, 0.035);
      const ghostMarkers = GHOST_SCALES.map((_, i) => mkMarker(ringGeo, i % 2 ? 0xa78bfa : 0x38bdf8, 0.05));
      const label = createLabelSprite(1.3, 0.2);
      overlayScene.add(label.mesh);
      layoutOverlay = (aspect) => {
        aspectNow = aspect;
        label.mesh.position.set(-aspect + 0.75, 0.86, 0);
      };
      const toOverlay = (u: number, v: number, out: THREE.Vector3) => out.set((u * 2 - 1) * aspectNow, v * 2 - 1, 0);
      const tmpO = new THREE.Vector3();
      const xrayAll: THREE.Object3D[] = [axisLine, sunMarker, centerMarker, ...ghostMarkers, label.mesh];

      disposeExtra = () => {
        skyGeo.dispose();
        skyMat.dispose();
        duneGeo.dispose();
        duneMat.dispose();
        spireMeshes.forEach((m) => m.geometry.dispose());
        spireMat.dispose();
        sunMesh.geometry.dispose();
        sunMat.dispose();
        axisGeo.dispose();
        axisMat.dispose();
        ringGeo.dispose();
        crossGeo.dispose();
        markerMats.forEach((m) => m.dispose());
      };

      placeCamera = () => {
        const yaw = THREE.MathUtils.clamp((orbit.theta - 0.65) * 0.5, -0.45, 0.45);
        camera.position.set(Math.sin(yaw) * 3, 2.6, 12);
        camera.lookAt(Math.sin(yaw) * 3 + Math.sin(yaw) * 40, 9 + (1.08 - orbit.phi) * 12, 12 - Math.cos(yaw) * 52);
      };

      // ---- Per-frame: sun path, projection, raycast occlusion ----
      const raycaster = new THREE.Raycaster();
      const sunWorld = new THREE.Vector3();
      const sunNdc = new THREE.Vector3();
      const camRight = new THREE.Vector3();
      const camUp = new THREE.Vector3();
      const samplePt = new THREE.Vector3();
      const rayDir = new THREE.Vector3();
      const SAMPLES = 32;
      const sampleOffsets: Array<[number, number]> = [];
      for (let i = 0; i < SAMPLES; i++) {
        const rr = Math.sqrt((i + 0.5) / SAMPLES) * 0.95;
        const a = i * 2.39996323;
        sampleOffsets.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      let sunAngle = 0.4;
      let visSmooth = 0;

      updateScene = (_t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        sunAngle += dt * 0.42;
        sunWorld.set(
          SUN_CENTER.x + Math.sin(sunAngle) * SUN_RX,
          SUN_CENTER.y + Math.cos(sunAngle) * SUN_RY,
          SUN_CENTER.z
        );
        sunMesh.position.copy(sunWorld);
        sunLight.position.copy(sunWorld);
        sunLight.target.position.set(0, 4, -28);
        sunLight.target.updateMatrixWorld();

        camera.updateMatrixWorld();
        // Screen-space sun position
        sunNdc.copy(sunWorld).project(camera);
        const behind = sunNdc.z > 1;
        const sunU = sunNdc.x * 0.5 + 0.5;
        const sunV = sunNdc.y * 0.5 + 0.5;

        // Real raycast occlusion: fraction of sun-disc sample rays blocked by the silhouettes
        camRight.setFromMatrixColumn(camera.matrixWorld, 0);
        camUp.setFromMatrixColumn(camera.matrixWorld, 1);
        let blocked = 0;
        for (const [ox, oy] of sampleOffsets) {
          samplePt.copy(sunWorld).addScaledVector(camRight, ox * SUN_R).addScaledVector(camUp, oy * SUN_R);
          rayDir.subVectors(samplePt, camera.position);
          const dist = rayDir.length();
          rayDir.divideScalar(dist);
          raycaster.set(camera.position, rayDir);
          raycaster.far = dist - 0.01;
          if (raycaster.intersectObjects(spireMeshes, false).length > 0) blocked++;
        }
        const occ = blocked / SAMPLES;
        const ex = Math.min(sunU, 1 - sunU, sunV, 1 - sunV);
        const edge = behind ? 0 : THREE.MathUtils.smoothstep(ex, -0.25, 0.08);
        const visTarget = (1 - occ) * edge;
        visSmooth += (visTarget - visSmooth) * (1 - Math.exp(-18 * dt));

        const intensity = p.flareIntensity ?? 1.1;
        const streak = p.anamorphicStreak ?? 1.1;
        flareMat.uniforms.uSun.value.set(sunU, sunV);
        flareMat.uniforms.uVis.value = visSmooth;
        flareMat.uniforms.uIntensity.value = intensity;
        flareMat.uniforms.uStreak.value = streak;

        xrayAll.forEach((o) => (o.visible = xOn));
        if (xOn) {
          toOverlay(sunU, sunV, tmpO);
          const sx = tmpO.x;
          const sy = tmpO.y;
          sunMarker.position.set(sx, sy, 0);
          axisPos[0] = sx;
          axisPos[1] = sy;
          axisPos[2] = 0;
          centerMarker.position.set(0, 0, 0);
          const dxv = -sx;
          const dyv = -sy;
          GHOST_SCALES.forEach((s, i) => ghostMarkers[i].position.set(dxv * s, dyv * s, 0));
          const far = GHOST_SCALES[GHOST_SCALES.length - 1];
          axisPos[3] = dxv * far;
          axisPos[4] = dyv * far;
          axisPos[5] = 0;
          axisGeo.getAttribute('position').needsUpdate = true;
          label.setText(
            [`SUN OCCLUSION ${(occ * 100).toFixed(0)}%`, 'axis: SUN → CENTRE → GHOSTS (mirror 1 − sunUV)'],
            occ > 0.5 ? '#fb7185' : '#7dd3fc'
          );
        }

        return on
          ? `Sun Occlusion ${(occ * 100).toFixed(0)}% · Optical Ghosts ${GHOST_COUNT} · Streak Gain ${streak.toFixed(2)}× · Flare ${(intensity * visSmooth * 100).toFixed(0)}%`
          : `Sun Occlusion ${(occ * 100).toFixed(0)}% · Optical Ghosts 0 (flare pass OFF) · Streak Gain 0`;
      };
    } else if (conceptId === 'cloth-simulation') {
      autoOrbit = false;
      orbit.theta = 1.1;
      orbit.phi = 1.25;
      floorGrid.visible = false;
      keyLight.position.set(5, 8, 6);

      // ---- Studio stage: floor, crossbar + stand ----
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x15151d, roughness: 0.85, metalness: 0.05 });
      const stage = new THREE.Mesh(new THREE.CircleGeometry(9, 48), floorMat);
      stage.rotation.x = -Math.PI / 2;
      stage.receiveShadow = true;
      scene.add(stage);

      const COLS = 18;
      const ROWS = 14;
      const N = COLS * ROWS; // 252
      const DX = 0.22;
      const DY = 0.34;
      const BAR_Y = 5.4;
      const BAR_W = (COLS - 1) * DX + 0.9;

      const metalMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa8, roughness: 0.3, metalness: 0.9 });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, BAR_W, 16), metalMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, BAR_Y + 0.05, 0);
      bar.castShadow = true;
      scene.add(bar);
      const postGeo = new THREE.CylinderGeometry(0.05, 0.05, BAR_Y + 0.2, 12);
      const knobGeo = new THREE.SphereGeometry(0.12, 16, 12);
      const baseGeo = new THREE.CylinderGeometry(0.4, 0.46, 0.12, 24);
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, metalMat);
        post.position.set(sx * (BAR_W / 2 + 0.05), (BAR_Y + 0.2) / 2, 0);
        post.castShadow = true;
        scene.add(post);
        const knob = new THREE.Mesh(knobGeo, metalMat);
        knob.position.set(sx * (BAR_W / 2 + 0.05), BAR_Y + 0.2, 0);
        scene.add(knob);
        const base = new THREE.Mesh(baseGeo, metalMat);
        base.position.set(sx * (BAR_W / 2 + 0.05), 0.06, 0);
        base.receiveShadow = true;
        scene.add(base);
      }

      // ---- Banner texture ----
      const tcv = document.createElement('canvas');
      tcv.width = 256;
      tcv.height = 384;
      {
        const g = tcv.getContext('2d');
        if (g) {
          const grad = g.createLinearGradient(0, 0, 0, 384);
          grad.addColorStop(0, '#7e22ce');
          grad.addColorStop(1, '#3b0764');
          g.fillStyle = grad;
          g.fillRect(0, 0, 256, 384);
          g.fillStyle = 'rgba(255,255,255,0.1)';
          for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 4, 0, 12, 384);
          g.strokeStyle = '#facc15';
          g.lineWidth = 10;
          g.strokeRect(10, 10, 236, 364);
          g.fillStyle = '#facc15';
          g.beginPath();
          g.moveTo(128, 90);
          g.lineTo(190, 190);
          g.lineTo(128, 290);
          g.lineTo(66, 190);
          g.closePath();
          g.fill();
          g.fillStyle = '#3b0764';
          g.beginPath();
          g.arc(128, 190, 28, 0, Math.PI * 2);
          g.fill();
        }
      }
      const bannerTex = new THREE.CanvasTexture(tcv);
      bannerTex.colorSpace = THREE.SRGBColorSpace;
      bannerTex.anisotropy = 8;

      // ---- Cloth state (Verlet) ----
      const pos = new Float32Array(N * 3);
      const prev = new Float32Array(N * 3);
      const rest = new Float32Array(N * 3);
      const nrm = new Float32Array(N * 3);
      const pinned = new Uint8Array(N);
      const idx = (c: number, r: number) => r * COLS + c;
      const x0 = -((COLS - 1) * DX) / 2;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const i = idx(c, r) * 3;
          rest[i] = x0 + c * DX;
          rest[i + 1] = BAR_Y - 0.12 - r * DY;
          rest[i + 2] = 0;
          if (r === 0) pinned[idx(c, r)] = 1;
        }
      }
      pos.set(rest);
      prev.set(rest);

      // Constraints: structural + shear + bend
      const cA: number[] = [];
      const cB: number[] = [];
      const cK: number[] = [];
      const counts = { structural: 0, shear: 0, bend: 0 };
      const addC = (a: number, b: number, stiff: number, kind: 'structural' | 'shear' | 'bend') => {
        cA.push(a);
        cB.push(b);
        cK.push(stiff);
        counts[kind]++;
      };
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (c + 1 < COLS) addC(idx(c, r), idx(c + 1, r), 1.0, 'structural');
          if (r + 1 < ROWS) addC(idx(c, r), idx(c, r + 1), 1.0, 'structural');
          if (c + 1 < COLS && r + 1 < ROWS) {
            addC(idx(c, r), idx(c + 1, r + 1), 0.9, 'shear');
            addC(idx(c + 1, r), idx(c, r + 1), 0.9, 'shear');
          }
          if (c + 2 < COLS) addC(idx(c, r), idx(c + 2, r), 0.35, 'bend');
          if (r + 2 < ROWS) addC(idx(c, r), idx(c, r + 2), 0.35, 'bend');
        }
      }
      const NC = cA.length;
      const cRest = new Float32Array(NC);
      for (let k = 0; k < NC; k++) {
        const a = cA[k] * 3;
        const b = cB[k] * 3;
        cRest[k] = Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]);
      }
      const STRUCT_N = counts.structural;

      // Geometry
      const clothGeo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(pos, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      clothGeo.setAttribute('position', posAttr);
      const uvs = new Float32Array(N * 2);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          uvs[idx(c, r) * 2] = c / (COLS - 1);
          uvs[idx(c, r) * 2 + 1] = 1 - r / (ROWS - 1);
        }
      }
      clothGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      const triIdx: number[] = [];
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS - 1; c++) {
          const a = idx(c, r);
          const b = idx(c + 1, r);
          const d = idx(c, r + 1);
          const e = idx(c + 1, r + 1);
          triIdx.push(a, d, b, b, d, e);
        }
      }
      clothGeo.setIndex(triIdx);
      clothGeo.computeVertexNormals();
      const clothMat = new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.62,
        metalness: 0.05,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.castShadow = true;
      cloth.receiveShadow = true;
      cloth.frustumCulled = false;
      scene.add(cloth);

      // Metallic collision sphere
      const SPH_R = 0.85;
      const sphereMesh = new THREE.Mesh(
        new THREE.SphereGeometry(SPH_R, 48, 32),
        new THREE.MeshStandardMaterial({ color: 0xd8dbe6, roughness: 0.14, metalness: 1, envMapIntensity: 1.5 })
      );
      sphereMesh.castShadow = true;
      scene.add(sphereMesh);
      const sphereC = new THREE.Vector3(0, 2.6, 2);

      // ---- X-Ray: wireframe, pinned vertices, wind arrows, label ----
      const wireMat = new THREE.MeshBasicMaterial({ color: 0xe9d5ff, wireframe: true, transparent: true, opacity: 0.85, toneMapped: false });
      const wire = new THREE.Mesh(clothGeo, wireMat);
      wire.frustumCulled = false;
      wire.visible = false;
      scene.add(wire);
      const pinPos = new Float32Array(COLS * 3);
      for (let c = 0; c < COLS; c++) {
        pinPos[c * 3] = rest[idx(c, 0) * 3];
        pinPos[c * 3 + 1] = rest[idx(c, 0) * 3 + 1];
        pinPos[c * 3 + 2] = 0.02;
      }
      const pinGeo = new THREE.BufferGeometry();
      pinGeo.setAttribute('position', new THREE.BufferAttribute(pinPos, 3));
      const pinMat = new THREE.PointsMaterial({ color: 0xff2a3a, size: 11, sizeAttenuation: false, toneMapped: false, depthTest: false });
      const pins = new THREE.Points(pinGeo, pinMat);
      pins.visible = false;
      pins.renderOrder = 5;
      scene.add(pins);

      const arrows: THREE.ArrowHelper[] = [];
      const arrowOrigins: THREE.Vector3[] = [];
      for (let ar = 0; ar < 3; ar++) {
        for (let ac = 0; ac < 3; ac++) {
          const o = new THREE.Vector3(-1.5 + ac * 1.5, 4.4 - ar * 1.5, -1.6);
          arrowOrigins.push(o);
          const a = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), o, 1, 0x38bdf8, 0.28, 0.16);
          a.visible = false;
          scene.add(a);
          arrows.push(a);
        }
      }

      overlayScene = new THREE.Scene();
      const label = createLabelSprite(1.45, 0.2);
      overlayScene.add(label.mesh);
      layoutOverlay = (aspect) => {
        label.mesh.position.set(-aspect + 0.85, 0.86, 0);
      };

      // ---- Wind: directional gusts with travelling sine/Perlin-like turbulence ----
      const windDir = new THREE.Vector3(0.28, 0.04, 1).normalize();
      const windTmp = new THREE.Vector3();
      const windAt = (x: number, y: number, z: number, t: number, force: number, out: THREE.Vector3) => {
        const g =
          0.5 +
          0.28 * Math.sin(1.3 * t + 0.9 * x + 0.6 * y) +
          0.2 * Math.sin(2.7 * t - 1.7 * y + 0.4 * z) +
          0.22 * Math.sin(0.55 * t + 0.3 * x);
        const gust = Math.max(0, g);
        out.copy(windDir).multiplyScalar(force * 7 * gust);
        out.x += Math.sin(3.1 * t + 2.0 * y) * force * 0.9;
        out.y += Math.sin(2.3 * t + 1.4 * x) * force * 0.5;
        return out;
      };

      const computeNormals = () => {
        nrm.fill(0);
        for (let r = 0; r < ROWS - 1; r++) {
          for (let c = 0; c < COLS - 1; c++) {
            const a = idx(c, r) * 3;
            const b = idx(c + 1, r) * 3;
            const d = idx(c, r + 1) * 3;
            const e = idx(c + 1, r + 1) * 3;
            for (const tri of [[a, d, b], [b, d, e]]) {
              const [p0, p1, p2] = tri;
              const ux = pos[p1] - pos[p0];
              const uy = pos[p1 + 1] - pos[p0 + 1];
              const uz = pos[p1 + 2] - pos[p0 + 2];
              const vx = pos[p2] - pos[p0];
              const vy = pos[p2 + 1] - pos[p0 + 1];
              const vz = pos[p2 + 2] - pos[p0 + 2];
              const nx = uy * vz - uz * vy;
              const ny = uz * vx - ux * vz;
              const nz = ux * vy - uy * vx;
              for (const q of tri) {
                nrm[q] += nx;
                nrm[q + 1] += ny;
                nrm[q + 2] += nz;
              }
            }
          }
        }
        for (let i = 0; i < N; i++) {
          const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1;
          nrm[i * 3] /= l;
          nrm[i * 3 + 1] /= l;
          nrm[i * 3 + 2] /= l;
        }
      };

      const H = 1 / 60;
      const GRAVITY = -9.8;
      const DAMP = 0.992;
      let acc = 0;
      let simT = 0;
      let wasOn = true;
      let maxStretch = 0;

      const stepCloth = (force: number, iters: number) => {
        computeNormals();
        for (let i = 0; i < N; i++) {
          if (pinned[i]) continue;
          const o = i * 3;
          const vx = (pos[o] - prev[o]) / H;
          const vy = (pos[o + 1] - prev[o + 1]) / H;
          const vz = (pos[o + 2] - prev[o + 2]) / H;
          // Aerodynamic drag: force along the surface normal ∝ (wind − v)·n
          windAt(pos[o], pos[o + 1], pos[o + 2], simT, force, windTmp);
          const rx = windTmp.x - vx;
          const ry = windTmp.y - vy;
          const rz = windTmp.z - vz;
          const dn = (rx * nrm[o] + ry * nrm[o + 1] + rz * nrm[o + 2]) * 1.8;
          const ax = nrm[o] * dn;
          const ay = nrm[o + 1] * dn + GRAVITY;
          const az = nrm[o + 2] * dn;
          const px = pos[o];
          const py = pos[o + 1];
          const pz = pos[o + 2];
          pos[o] += (px - prev[o]) * DAMP + ax * H * H;
          pos[o + 1] += (py - prev[o + 1]) * DAMP + ay * H * H;
          pos[o + 2] += (pz - prev[o + 2]) * DAMP + az * H * H;
          prev[o] = px;
          prev[o + 1] = py;
          prev[o + 2] = pz;
        }
        for (let it = 0; it < iters; it++) {
          for (let k = 0; k < NC; k++) {
            const a = cA[k];
            const b = cB[k];
            const ia = pinned[a] ? 0 : 1;
            const ib = pinned[b] ? 0 : 1;
            const w = ia + ib;
            if (w === 0) continue;
            const ao = a * 3;
            const bo = b * 3;
            const dx = pos[bo] - pos[ao];
            const dy = pos[bo + 1] - pos[ao + 1];
            const dz = pos[bo + 2] - pos[ao + 2];
            const len = Math.hypot(dx, dy, dz) || 1e-6;
            const diff = ((len - cRest[k]) / len) * cK[k];
            const fa = (ia / w) * diff;
            const fb = (ib / w) * diff;
            pos[ao] += dx * fa;
            pos[ao + 1] += dy * fa;
            pos[ao + 2] += dz * fa;
            pos[bo] -= dx * fb;
            pos[bo + 1] -= dy * fb;
            pos[bo + 2] -= dz * fb;
          }
          // Analytic sphere collision (+ floor) after each relaxation pass
          const rr = SPH_R + 0.04;
          for (let i = 0; i < N; i++) {
            if (pinned[i]) continue;
            const o = i * 3;
            const dx = pos[o] - sphereC.x;
            const dy = pos[o + 1] - sphereC.y;
            const dz = pos[o + 2] - sphereC.z;
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < rr * rr) {
              const d = Math.sqrt(d2) || 1e-6;
              const s = rr / d;
              pos[o] = sphereC.x + dx * s;
              pos[o + 1] = sphereC.y + dy * s;
              pos[o + 2] = sphereC.z + dz * s;
            }
            if (pos[o + 1] < 0.03) pos[o + 1] = 0.03;
          }
        }
      };

      disposeExtra = () => {
        bannerTex.dispose();
        clothGeo.dispose();
        clothMat.dispose();
        wireMat.dispose();
        pinGeo.dispose();
        pinMat.dispose();
        metalMat.dispose();
        floorMat.dispose();
        postGeo.dispose();
        knobGeo.dispose();
        baseGeo.dispose();
        arrows.forEach((a) => a.dispose());
      };

      updateScene = (t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const force = p.windForce ?? 1.3;
        const iters = Math.max(1, Math.round(p.solverIters ?? 4));

        // Oscillating sphere pressing into the fabric from the front
        sphereC.set(Math.sin(t * 0.31) * 0.9, 2.5 + Math.sin(t * 0.47) * 0.6, 0.95 + 0.95 * Math.sin(t * 0.85 + Math.PI / 2));
        sphereMesh.position.copy(sphereC);

        if (on) {
          if (!wasOn) {
            pos.set(rest);
            prev.set(rest);
          }
          acc = Math.min(acc + dt, 4 * H);
          while (acc >= H) {
            simT += H;
            stepCloth(force, iters);
            acc -= H;
          }
        } else {
          // Frozen stiff flat sheet — no wind, no collision (sphere clips straight through)
          pos.set(rest);
          prev.set(rest);
          acc = 0;
        }
        wasOn = on;
        posAttr.needsUpdate = true;
        clothGeo.computeVertexNormals();

        maxStretch = 0;
        for (let k = 0; k < STRUCT_N; k++) {
          const a = cA[k] * 3;
          const b = cB[k] * 3;
          const len = Math.hypot(pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]);
          maxStretch = Math.max(maxStretch, len / cRest[k] - 1);
        }

        wire.visible = xOn;
        pins.visible = xOn;
        label.mesh.visible = xOn;
        arrows.forEach((a, i) => {
          a.visible = xOn && on;
          if (!(xOn && on)) return;
          const o = arrowOrigins[i];
          windAt(o.x, o.y, o.z, simT, force, windTmp);
          const mag = windTmp.length();
          if (mag < 1e-3) {
            a.visible = false;
            return;
          }
          a.setDirection(windTmp.clone().divideScalar(mag));
          a.setLength(Math.max(0.2, mag * 0.18), 0.28, 0.16);
        });
        if (xOn) {
          label.setText(
            ['CLOTH · 18×14 = 252 VERTS', `constraints ${NC}: ${counts.structural} struct · ${counts.shear} shear · ${counts.bend} bend`],
            '#d8b4fe'
          );
        }

        return on
          ? `Cloth Vertices ${N} · Constraints ${NC} · Solver Iters ${iters} · Wind Force ${force.toFixed(1)} · Max Stretch ${(maxStretch * 100).toFixed(1)}%`
          : `Cloth Vertices ${N} · Constraints ${NC} (frozen) · Solver Iters 0 · Wind Force 0 (stiff flat sheet)`;
      };
    } else if (conceptId === 'parallax-occlusion-mapping-pom') {
      // Two textured quads (4 triangles total) — all depth comes from a ray-marched heightfield.
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x0b0d16);
      scene.environment = null;
      floorGrid.visible = false;
      hemi.intensity = 0;
      keyLight.intensity = 0;
      keyLight.castShadow = false;
      orbit.phi = 1.3;

      const cobbleSet = makePomSet('cobble');
      const brickSet = makePomSet('brick');

      const pomShared = {
        uLightDir: { value: new THREE.Vector3(0.6, 0.5, 0.6).normalize() },
        uLightColor: { value: new THREE.Color(1.0, 0.86, 0.68) },
        uDepth: { value: 0.08 },
        uSteps: { value: 20 },
        uParallax: { value: 1 },
        uXray: { value: 0 },
      };
      const pomVert = `
        uniform vec2 uTile;
        varying vec2 vUv;
        varying vec3 vWPos;
        varying vec3 vT;
        varying vec3 vB;
        varying vec3 vN;
        void main() {
          vUv = uv * uTile;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWPos = wp.xyz;
          mat3 m = mat3(modelMatrix);
          vT = normalize(m * vec3(1.0, 0.0, 0.0));
          vB = normalize(m * vec3(0.0, 1.0, 0.0));
          vN = normalize(m * vec3(0.0, 0.0, 1.0));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;
      const pomFrag = `
        uniform sampler2D tHeight;
        uniform sampler2D tNormal;
        uniform sampler2D tAlbedo;
        uniform vec3 uLightDir;
        uniform vec3 uLightColor;
        uniform float uDepth;
        uniform float uSteps;
        uniform float uParallax;
        uniform float uXray;
        varying vec2 vUv;
        varying vec3 vWPos;
        varying vec3 vT;
        varying vec3 vB;
        varying vec3 vN;

        float hAt(vec2 uv, vec2 gx, vec2 gy) {
          return textureGrad(tHeight, uv, gx, gy).r;
        }

        void main() {
          vec3 N = normalize(vN);
          vec3 T = normalize(vT);
          vec3 B = normalize(vB);
          if (!gl_FrontFacing) { N = -N; T = -T; }
          vec3 Vw = normalize(cameraPosition - vWPos);
          vec3 V = vec3(dot(Vw, T), dot(Vw, B), dot(Vw, N));
          vec2 gx = dFdx(vUv);
          vec2 gy = dFdy(vUv);
          vec2 uv = vUv;
          float steps = floor(uSteps + 0.5);

          if (uParallax > 0.5) {
            // Linear march of the tangent-space view ray through the heightfield (depth = 1 - height)
            vec2 P = V.xy / max(V.z, 0.08) * uDepth;
            float pl = length(P);
            if (pl > 0.45) P *= 0.45 / pl;
            float layer = 1.0 / steps;
            vec2 duv = P * layer;
            float curD = 0.0;
            vec2 cuv = vUv;
            float hh = hAt(cuv, gx, gy);
            vec2 pUV = cuv;
            float pD = 0.0;
            for (int i = 0; i < 32; i++) {
              if (float(i) >= steps) break;
              if (curD >= 1.0 - hh) break;
              pUV = cuv;
              pD = curD;
              cuv -= duv;
              curD += layer;
              hh = hAt(cuv, gx, gy);
            }
            // Binary refinement between the last point above and the first point below the surface
            vec2 a = pUV;
            vec2 b = cuv;
            float da = pD;
            float db = curD;
            for (int k = 0; k < 6; k++) {
              vec2 m = 0.5 * (a + b);
              float dm = 0.5 * (da + db);
              float hm = hAt(m, gx, gy);
              if (dm < 1.0 - hm) { a = m; da = dm; } else { b = m; db = dm; }
            }
            uv = 0.5 * (a + b);
          }

          float h0 = hAt(uv, gx, gy);

          if (uXray > 0.5) {
            vec3 g = mix(vec3(0.05, 0.0, 0.14), vec3(0.95, 0.3, 0.65), h0);
            float cc = h0 * 8.0;
            float line = 1.0 - smoothstep(0.0, 0.07, abs(fract(cc + 0.5) - 0.5));
            g = mix(g, vec3(1.0), line * 0.55);
            gl_FragColor = vec4(g, 1.0);
            #include <colorspace_fragment>
            return;
          }

          vec3 Lw = normalize(uLightDir);
          vec3 L = vec3(dot(Lw, T), dot(Lw, B), dot(Lw, N));
          float shadow = 1.0;
          if (uParallax > 0.5 && L.z > 0.0) {
            // Soft self-shadow: march from the hit point toward the light, test against neighbouring stones
            vec2 Ld = L.xy / max(L.z, 0.12) * uDepth;
            float occ = 0.0;
            for (int s = 1; s <= 10; s++) {
              float t = float(s) / 10.0;
              float rayH = h0 + (1.0 - h0) * t;
              vec2 suv = uv + Ld * (1.0 - h0) * t;
              float hs = hAt(suv, gx, gy);
              occ = max(occ, (hs - rayH) * (1.0 - 0.55 * t));
            }
            shadow = 1.0 - smoothstep(0.0, 0.18, occ);
          }

          vec3 nT = textureGrad(tNormal, uv, gx, gy).xyz * 2.0 - 1.0;
          vec3 Nw = normalize(T * nT.x + B * nT.y + N * nT.z);
          vec3 alb = textureGrad(tAlbedo, uv, gx, gy).rgb;
          float ao = uParallax > 0.5 ? mix(0.22, 1.0, smoothstep(0.0, 0.75, h0)) : 1.0;
          float horizon = smoothstep(0.0, 0.15, dot(N, Lw));
          float ndl = max(dot(Nw, Lw), 0.0) * horizon;
          vec3 Hv = normalize(Lw + Vw);
          float spec = pow(max(dot(Nw, Hv), 0.0), 28.0) * 0.12 * horizon * smoothstep(0.35, 0.8, h0);
          vec3 amb = mix(vec3(0.06, 0.07, 0.11), vec3(0.2, 0.22, 0.3), Nw.y * 0.5 + 0.5);
          vec3 col = alb * (uLightColor * ndl * shadow * 2.6 + amb * ao) + uLightColor * spec * shadow;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `;
      const makePomMat = (set: ReturnType<typeof makePomSet>, tile: THREE.Vector2) =>
        new THREE.ShaderMaterial({
          uniforms: {
            ...pomShared,
            tHeight: { value: set.height },
            tNormal: { value: set.normal },
            tAlbedo: { value: set.albedo },
            uTile: { value: tile },
          },
          vertexShader: pomVert,
          fragmentShader: pomFrag,
          side: THREE.DoubleSide,
        });

      const plazaGeo = new THREE.PlaneGeometry(12, 12);
      const plaza = new THREE.Mesh(plazaGeo, makePomMat(cobbleSet, new THREE.Vector2(5, 5)));
      plaza.rotation.x = -Math.PI / 2;
      scene.add(plaza);

      const wallGeo = new THREE.PlaneGeometry(6, 3.6);
      const wall = new THREE.Mesh(wallGeo, makePomMat(brickSet, new THREE.Vector2(2.5, 1.5)));
      wall.position.set(-2.2, 1.8, -1.0);
      wall.rotation.y = 0.6;
      scene.add(wall);

      const TRIS = triangleCount(plazaGeo) + triangleCount(wallGeo);

      // X-Ray proof: wireframes + corner vertices of the only 2 triangles per surface
      const pomWireMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        toneMapped: false,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      });
      const pomPointMat = new THREE.PointsMaterial({
        color: 0xfbcfe8,
        size: 11,
        sizeAttenuation: false,
        toneMapped: false,
        depthTest: false,
      });
      const pomXrayGroups = [plaza, wall].map((m) => {
        const g = new THREE.Group();
        const w = new THREE.Mesh(m.geometry, pomWireMat);
        w.renderOrder = 4;
        const p = new THREE.Points(m.geometry, pomPointMat);
        p.renderOrder = 5;
        g.add(w, p);
        g.visible = false;
        m.add(g);
        return g;
      });

      // Orbiting key light (a Points sprite keeps the triangle count honest)
      const lightPosAttr = new THREE.BufferGeometry();
      lightPosAttr.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
      const lightMarkerMat = new THREE.PointsMaterial({
        color: 0xfff1c4,
        size: 22,
        sizeAttenuation: false,
        toneMapped: false,
        depthTest: false,
      });
      const lightMarker = new THREE.Points(lightPosAttr, lightMarkerMat);
      lightMarker.renderOrder = 6;
      scene.add(lightMarker);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const depth = p.heightDepth ?? 0.08;
        const steps = Math.max(4, Math.min(32, Math.round(p.marchSteps ?? 20)));
        const a = t * 0.45;
        const lp = new THREE.Vector3(Math.cos(a) * 7, 3.0 + Math.sin(t * 0.3) * 1.0, Math.sin(a) * 7);
        lightMarker.position.copy(lp);
        pomShared.uLightDir.value.copy(lp).normalize();
        pomShared.uDepth.value = depth;
        pomShared.uSteps.value = steps;
        pomShared.uParallax.value = on ? 1 : 0;
        pomShared.uXray.value = xOn ? 1 : 0;
        pomXrayGroups.forEach((g) => (g.visible = xOn));
        return on
          ? `Triangles ${TRIS} · March Steps ${steps} · Height Depth ${depth.toFixed(2)}`
          : `Triangles ${TRIS} · March Steps 0 (flat normal map) · Height Depth 0.00`;
      };
    } else if (conceptId === 'fft-ocean') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x050810);
      scene.environment = null;
      floorGrid.visible = false;
      hemi.color.set(0x8a7fb8);
      hemi.groundColor.set(0x1c2a48);
      hemi.intensity = 0.7;
      keyLight.color.set(0xffa66b);
      keyLight.intensity = 2.4;
      keyLight.castShadow = false;
      orbit.phi = 1.4;

      const sunDir = new THREE.Vector3(0.5, 0.11, -0.86).normalize();
      keyLight.position.copy(sunDir).multiplyScalar(20);

      // 8 wave harmonics: direction (dx, dz), wavenumber k, amplitude A (m), dispersion ω = sqrt(g·k)
      const WAVES = [
        { ang: 0.0, L: 15, A: 0.34 },
        { ang: 0.45, L: 10.5, A: 0.25 },
        { ang: -0.55, L: 7.5, A: 0.16 },
        { ang: 1.1, L: 5.6, A: 0.1 },
        { ang: -1.0, L: 4.5, A: 0.07 },
        { ang: 1.7, L: 3.8, A: 0.048 },
        { ang: -1.6, L: 3.3, A: 0.036 },
        { ang: 2.4, L: 3.0, A: 0.028 },
      ];
      const uWA = WAVES.map((w) => new THREE.Vector4(Math.cos(w.ang), Math.sin(w.ang), (Math.PI * 2) / w.L, w.A));
      const uWB = WAVES.map((w, i) => new THREE.Vector4(Math.sqrt(9.81 * uWA[i].z), i * 1.7 + 0.3, 0, 0));
      const sumAmp = WAVES.reduce((s, w) => s + w.A, 0);

      const oceanU = {
        uWA: { value: uWA },
        uWB: { value: uWB },
        uTime: { value: 0 },
        uSwell: { value: 1.15 },
        uChop: { value: 0.85 },
        uOn: { value: 1 },
        uHRange: { value: sumAmp },
        uXray: { value: 0 },
        uWire: { value: 0 },
        uSunDir: { value: sunDir },
        uBuoyPos: { value: new THREE.Vector3() },
        uBuoyGlow: { value: 1 },
      };

      const oceanVert = `
        uniform vec4 uWA[8];
        uniform vec4 uWB[8];
        uniform float uTime;
        uniform float uSwell;
        uniform float uChop;
        uniform float uOn;
        uniform float uHRange;
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vJac;
        varying float vHn;
        void main() {
          float amp = uSwell * uOn;
          float total = 0.0;
          for (int i = 0; i < 8; i++) total += uWA[i].z * uWA[i].w * amp;
          float q = min(uChop * uOn, 0.95 / max(total, 1e-4));
          vec3 disp = vec3(0.0);
          float nx = 0.0, nz = 0.0, ny = 0.0;
          float jxx = 0.0, jzz = 0.0, jxz = 0.0;
          vec2 p = position.xz;
          for (int i = 0; i < 8; i++) {
            vec2 D = uWA[i].xy;
            float k = uWA[i].z;
            float A = uWA[i].w * amp;
            float th = k * dot(D, p) - uWB[i].x * uTime + uWB[i].y;
            float s = sin(th);
            float c = cos(th);
            disp.x += q * A * D.x * c;
            disp.z += q * A * D.y * c;
            disp.y += A * s;
            nx -= D.x * k * A * c;
            nz -= D.y * k * A * c;
            ny -= q * k * A * s;
            jxx -= q * A * k * D.x * D.x * s;
            jzz -= q * A * k * D.y * D.y * s;
            jxz -= q * A * k * D.x * D.y * s;
          }
          vec3 pos = position + disp;
          vWorld = pos;
          vNormal = normalize(vec3(nx, 1.0 + ny, nz));
          vJac = (1.0 + jxx) * (1.0 + jzz) - jxz * jxz;
          vHn = disp.y / uHRange;
          gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
        }
      `;
      const oceanFrag = `
        ${SKY_GLSL}
        uniform float uOn;
        uniform float uXray;
        uniform float uWire;
        uniform float uTime;
        uniform vec3 uBuoyPos;
        uniform float uBuoyGlow;
        varying vec3 vWorld;
        varying vec3 vNormal;
        varying float vJac;
        varying float vHn;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        vec3 heat(float x) {
          vec3 c = mix(vec3(0.02, 0.05, 0.4), vec3(0.0, 0.75, 0.85), smoothstep(0.0, 0.4, x));
          c = mix(c, vec3(0.95, 0.85, 0.15), smoothstep(0.4, 0.75, x));
          return mix(c, vec3(0.95, 0.2, 0.1), smoothstep(0.75, 1.0, x));
        }

        void main() {
          if (uWire > 0.5) {
            gl_FragColor = vec4(0.45, 1.0, 1.0, 0.5);
            return;
          }
          vec3 N = normalize(vNormal);
          vec3 V = normalize(cameraPosition - vWorld);
          vec3 L = normalize(uSunDir);
          float dist = length(cameraPosition - vWorld);
          float fogF = smoothstep(12.0, 30.0, dist);
          vec3 fogCol = skyColor(normalize(vec3(-V.x, 0.03, -V.z)));
          float diff = max(dot(N, L), 0.0);
          float hn = clamp(vHn * 0.5 + 0.5, 0.0, 1.0);

          float fn = vnoise(vWorld.xz * 1.7 + vec2(uTime * 0.25, 0.0)) * 0.6 + vnoise(vWorld.xz * 5.0 - vec2(uTime * 0.4, 0.0)) * 0.4;
          float foam = clamp(smoothstep(0.9, 0.45, vJac) * (0.55 + 0.6 * fn), 0.0, 1.0);

          vec3 col;
          if (uOn < 0.5) {
            col = vec3(0.03, 0.16, 0.34) * (0.55 + 0.45 * diff + 0.2 * N.y);
          } else {
            float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
            vec3 R = reflect(-V, N);
            R.y = abs(R.y);
            vec3 refl = skyColor(R);
            float sss = pow(clamp(dot(V, -normalize(L + N * 0.45)), 0.0, 1.0), 3.0) * smoothstep(0.45, 1.0, hn);
            vec3 water = mix(vec3(0.004, 0.035, 0.075), vec3(0.01, 0.12, 0.2), hn) + vec3(0.02, 0.38, 0.4) * sss * 1.6;
            water += vec3(0.08, 0.05, 0.06) * diff;
            col = mix(water, refl, fres);
            float rl = max(dot(R, L), 0.0);
            float sp = pow(rl, 700.0) * 40.0 + pow(rl, 60.0) * 0.6;
            col += vec3(1.0, 0.62, 0.3) * sp * clamp(fres * 3.0 + 0.15, 0.0, 1.0);
            vec3 foamCol = vec3(0.85, 0.88, 0.95) * (0.35 + 0.65 * diff) + vec3(0.25, 0.15, 0.2);
            col = mix(col, foamCol * 0.9, foam * 0.85);
            float bd = length(vWorld.xz - uBuoyPos.xz);
            col += vec3(1.0, 0.2, 0.12) * 0.9 / (1.0 + bd * bd * 0.8) * uBuoyGlow;
          }
          col = mix(col, fogCol, fogF);
          if (uXray > 0.5) {
            col = mix(heat(hn) * (0.55 + 0.45 * diff), vec3(1.0, 0.95, 1.0), foam);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `;

      const skyMat = new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: sunDir } },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          ${SKY_GLSL}
          varying vec3 vDir;
          void main() {
            gl_FragColor = vec4(skyColor(normalize(vDir)), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
      });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat);
      sky.renderOrder = -10;
      sky.frustumCulled = false;
      scene.add(sky);

      const oceanGeo = new THREE.PlaneGeometry(56, 56, 80, 80);
      oceanGeo.rotateX(-Math.PI / 2);
      const oceanMat = new THREE.ShaderMaterial({
        uniforms: oceanU,
        vertexShader: oceanVert,
        fragmentShader: oceanFrag,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      const ocean = new THREE.Mesh(oceanGeo, oceanMat);
      ocean.frustumCulled = false;
      scene.add(ocean);
      const oceanWireMat = new THREE.ShaderMaterial({
        uniforms: { ...oceanU, uWire: { value: 1 } },
        vertexShader: oceanVert,
        fragmentShader: oceanFrag,
        wireframe: true,
        transparent: true,
        depthWrite: false,
      });
      const oceanWire = new THREE.Mesh(oceanGeo, oceanWireMat);
      oceanWire.frustumCulled = false;
      oceanWire.visible = false;
      scene.add(oceanWire);

      // ---- Beacon buoy ----
      const buoy = new THREE.Group();
      const redMat = new THREE.MeshStandardMaterial({ color: 0xd9341f, roughness: 0.5, metalness: 0.15 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8e8ee, roughness: 0.55, metalness: 0.1 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.5, metalness: 0.6 });
      const lampColor = new THREE.Color(1.0, 0.25, 0.12).multiplyScalar(3);
      const lampMat = new THREE.MeshBasicMaterial({ color: lampColor, toneMapped: false });
      const floatRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.2, 14, 40), whiteMat);
      floatRing.rotation.x = Math.PI / 2;
      floatRing.position.y = 0.1;
      const bodyLow = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.78, 0.7, 28), redMat);
      bodyLow.position.y = 0.45;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.6, 0.35, 28), whiteMat);
      band.position.y = 1.0;
      const bodyUp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.56, 0.5, 28), redMat);
      bodyUp.position.y = 1.4;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 10), darkMat);
      mast.position.y = 2.2;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), lampMat);
      lamp.position.y = 2.85;
      buoy.add(floatRing, bodyLow, band, bodyUp, mast, lamp);
      buoy.scale.setScalar(0.7);
      scene.add(buoy);

      // CPU mirror of the vertex shader so the buoy rides the exact same surface
      const waveOut = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
      const waveAt = (x0: number, z0: number, tt: number, swell: number, chop: number, on: number) => {
        const amp = swell * on;
        let total = 0;
        for (let i = 0; i < 8; i++) total += uWA[i].z * uWA[i].w * amp;
        const q = Math.min(chop * on, 0.95 / Math.max(total, 1e-4));
        let dx = 0;
        let dy = 0;
        let dz = 0;
        let nx = 0;
        let ny = 0;
        let nz = 0;
        for (let i = 0; i < 8; i++) {
          const dirx = uWA[i].x;
          const dirz = uWA[i].y;
          const k = uWA[i].z;
          const A = uWA[i].w * amp;
          const th = k * (dirx * x0 + dirz * z0) - uWB[i].x * tt + uWB[i].y;
          const s = Math.sin(th);
          const c = Math.cos(th);
          dx += q * A * dirx * c;
          dz += q * A * dirz * c;
          dy += A * s;
          nx -= dirx * k * A * c;
          nz -= dirz * k * A * c;
          ny -= q * k * A * s;
        }
        const nl = Math.hypot(nx, 1 + ny, nz) || 1;
        waveOut.x = x0 + dx;
        waveOut.y = dy;
        waveOut.z = z0 + dz;
        waveOut.nx = nx / nl;
        waveOut.ny = (1 + ny) / nl;
        waveOut.nz = nz / nl;
      };
      const buoyNormal = new THREE.Vector3(0, 1, 0);
      const buoyTarget = new THREE.Vector3();
      const buoyQuat = new THREE.Quaternion();
      const UP = new THREE.Vector3(0, 1, 0);

      updateScene = (t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const swell = p.swell ?? 1.15;
        const chop = p.choppiness ?? 0.85;
        const onF = on ? 1 : 0;
        oceanU.uTime.value = t;
        oceanU.uSwell.value = swell;
        oceanU.uChop.value = chop;
        oceanU.uOn.value = onF;
        oceanU.uHRange.value = Math.max(0.05, sumAmp * Math.max(swell, 0.2));
        oceanU.uXray.value = xOn ? 1 : 0;
        oceanWire.visible = xOn;
        sky.position.copy(camera.position);

        // Solve for the grid point whose displaced position sits under the buoy's (0,0) anchor
        let gx = 0;
        let gz = 0;
        for (let it = 0; it < 4; it++) {
          waveAt(gx, gz, t, swell, chop, onF);
          gx -= waveOut.x;
          gz -= waveOut.z;
        }
        waveAt(gx, gz, t, swell, chop, onF);
        buoyTarget.set(waveOut.nx, waveOut.ny, waveOut.nz);
        buoyNormal.lerp(buoyTarget, 1 - Math.exp(-6 * dt)).normalize();
        buoyQuat.setFromUnitVectors(UP, buoyNormal);
        buoy.quaternion.copy(buoyQuat);
        buoy.position.set(0, waveOut.y - 0.05, 0);
        const pulse = 0.55 + 0.45 * Math.max(0, Math.sin(t * 2.4));
        lampMat.color.setRGB(1.0 * 3 * pulse, 0.25 * 3 * pulse, 0.12 * 3 * pulse);
        oceanU.uBuoyPos.value.set(0, waveOut.y, 0);
        oceanU.uBuoyGlow.value = pulse;

        const amp2 = (swell * onF) ** 2;
        const hs = 4 * Math.sqrt(WAVES.reduce((s, w) => s + (w.A * w.A * amp2) / 2, 0));
        return on
          ? `Wave Harmonics 8 · Swell Height ${hs.toFixed(2)} m · Choppiness ${chop.toFixed(2)}`
          : 'Wave Harmonics 0 (flat) · Swell Height 0.00 m · Choppiness 0.00';
      };
    } else if (conceptId === 'white-balance') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x060606);
      scene.environment = null;
      floorGrid.visible = false;
      keyLight.intensity = 0;
      keyLight.castShadow = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.22;

      // Tungsten lamp: its colour IS the 3200 K white point (Y = 1) in linear sRGB
      const LAMP_K = 3200;
      const lampRGB = m3Vec(M3_XYZ2RGB, whitePointXYZ(LAMP_K, 0)).map((c) => Math.max(0.002, c));
      hemi.color.setRGB(lampRGB[0], lampRGB[1], lampRGB[2], THREE.LinearSRGBColorSpace);
      hemi.groundColor.setRGB(lampRGB[0] * 0.4, lampRGB[1] * 0.4, lampRGB[2] * 0.4, THREE.LinearSRGBColorSpace);
      hemi.intensity = 0.2;

      const table = new THREE.Mesh(
        new THREE.BoxGeometry(11, 0.3, 6.5),
        new THREE.MeshStandardMaterial({ color: 0x8a6d4a, roughness: 0.7, metalness: 0.02 })
      );
      table.position.set(0, -0.15, 0.5);
      table.receiveShadow = true;
      scene.add(table);

      const backdrop = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 9),
        new THREE.MeshStandardMaterial({ color: 0xd0d0d0, roughness: 1, metalness: 0 })
      );
      backdrop.position.set(0, 4.2, -2.7);
      backdrop.receiveShadow = true;
      scene.add(backdrop);

      // Neutral white reference card (+ black frame)
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.95, metalness: 0 });
      const whiteCard = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 0.05), whiteMat);
      whiteCard.position.set(1.2, 0.66, 0.8);
      whiteCard.rotation.x = -0.1;
      whiteCard.castShadow = true;
      whiteCard.receiveShadow = true;
      scene.add(whiteCard);
      const whiteFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.84, 1.44, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 })
      );
      whiteFrame.position.z = -0.04;
      whiteCard.add(whiteFrame);

      // 6-patch ColorChecker card
      const ccCanvas = document.createElement('canvas');
      ccCanvas.width = 512;
      ccCanvas.height = 340;
      const cg = ccCanvas.getContext('2d');
      if (cg) {
        cg.fillStyle = '#141414';
        cg.fillRect(0, 0, 512, 340);
        const patches = ['#af363c', '#46944a', '#383d96', '#e7c71f', '#bb5695', '#7a7a79'];
        patches.forEach((c, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          cg.fillStyle = c;
          cg.fillRect(22 + col * 160, 22 + row * 150, 148, 138);
        });
      }
      const ccTex = new THREE.CanvasTexture(ccCanvas);
      ccTex.colorSpace = THREE.SRGBColorSpace;
      ccTex.anisotropy = 8;
      const ccCard = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.46, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.8 })
      );
      ccCard.position.set(-1.3, 0.76, 0.8);
      ccCard.rotation.x = -0.1;
      ccCard.castShadow = true;
      ccCard.receiveShadow = true;
      const ccFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1.46),
        new THREE.MeshStandardMaterial({ map: ccTex, roughness: 0.85, metalness: 0 })
      );
      ccFace.position.z = 0.026;
      ccCard.add(ccFace);
      scene.add(ccCard);

      // 18 % grey sphere
      const greySphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 40, 28),
        new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.6, metalness: 0 })
      );
      greySphere.position.set(3.1, 0.5, 0.1);
      greySphere.castShadow = true;
      greySphere.receiveShadow = true;
      scene.add(greySphere);

      // Ceramic vase with flowers
      const vase = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.001, 0),
            new THREE.Vector2(0.45, 0),
            new THREE.Vector2(0.62, 0.25),
            new THREE.Vector2(0.78, 0.75),
            new THREE.Vector2(0.6, 1.2),
            new THREE.Vector2(0.34, 1.45),
            new THREE.Vector2(0.4, 1.65),
            new THREE.Vector2(0.46, 1.75),
          ],
          40
        ),
        new THREE.MeshPhysicalMaterial({
          color: 0x7fb2d4,
          roughness: 0.28,
          metalness: 0,
          clearcoat: 1,
          clearcoatRoughness: 0.15,
          side: THREE.DoubleSide,
        })
      );
      vase.position.set(-3.4, 0, -0.2);
      vase.castShadow = true;
      vase.receiveShadow = true;
      scene.add(vase);
      const stemGeo = new THREE.CylinderGeometry(0.025, 0.03, 1, 8);
      const bloomGeo = new THREE.SphereGeometry(0.2, 20, 14);
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f7a35, roughness: 0.8 });
      const blooms: Array<[number, number, number, number]> = [
        [-0.25, 2.6, 0.05, 0xe0527f],
        [0.2, 2.9, -0.05, 0xf2c230],
        [0.02, 2.45, 0.22, 0xf5f5f5],
      ];
      for (const [bx, by, bz, hex] of blooms) {
        const from = new THREE.Vector3(0, 1.5, 0);
        const to = new THREE.Vector3(bx, by, bz);
        const stem = new THREE.Mesh(stemGeo, stemMat);
        const dir = new THREE.Vector3().subVectors(to, from);
        stem.position.copy(from).addScaledVector(dir, 0.5);
        stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        stem.scale.set(1, dir.length(), 1);
        stem.castShadow = true;
        vase.add(stem);
        const bloom = new THREE.Mesh(bloomGeo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7 }));
        bloom.position.copy(to);
        bloom.castShadow = true;
        vase.add(bloom);
      }

      // Tungsten studio lamp (prop + SpotLight)
      const lampBase = new THREE.Vector3(4.6, 0, 3.2);
      const shadePos = new THREE.Vector3(3.6, 3.5, 3.35);
      const lampTarget = new THREE.Vector3(0.2, 0.6, 0.6);
      const metalDark = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.45, metalness: 0.7 });
      const lampBaseMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.12, 28), metalDark);
      lampBaseMesh.position.set(lampBase.x, 0.06, lampBase.z);
      scene.add(lampBaseMesh);
      const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
      addBeam(scene, new THREE.Vector3(lampBase.x, 0.1, lampBase.z), new THREE.Vector3(lampBase.x, 3.4, lampBase.z), 0.05, metalDark, beamGeo);
      addBeam(scene, new THREE.Vector3(lampBase.x, 3.4, lampBase.z), shadePos, 0.04, metalDark, beamGeo);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 0.75, 28, 1, true).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x3a3a3f, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide })
      );
      shade.position.copy(shadePos);
      shade.lookAt(lampTarget);
      scene.add(shade);
      const bulbColor = new THREE.Color().setRGB(lampRGB[0] * 2.5, lampRGB[1] * 2.5, lampRGB[2] * 2.5, THREE.LinearSRGBColorSpace);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14), new THREE.MeshBasicMaterial({ color: bulbColor }));
      bulb.position.copy(shadePos).addScaledVector(lampTarget.clone().sub(shadePos).normalize(), 0.1);
      scene.add(bulb);

      const spot = new THREE.SpotLight(0xffffff, 150, 0, 0.75, 0.6, 2);
      spot.color.setRGB(lampRGB[0], lampRGB[1], lampRGB[2], THREE.LinearSRGBColorSpace);
      spot.position.copy(shadePos);
      spot.target.position.copy(lampTarget);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.camera.near = 1;
      spot.shadow.camera.far = 14;
      spot.shadow.bias = -0.0008;
      spot.shadow.normalBias = 0.02;
      scene.add(spot);
      scene.add(spot.target);

      // ---- Post-process: Bradford von-Kries white balance on the linear HDR render target ----
      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const wbMatrix = new THREE.Matrix3();
      const wbMat = makePostMaterial(
        { tScene: { value: sceneRT.texture }, uWB: { value: wbMatrix }, uOn: { value: 1 } },
        `
          uniform sampler2D tScene;
          uniform mat3 uWB;
          uniform float uOn;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tScene, vUv).rgb;
            if (uOn > 0.5) c = max(uWB * c, vec3(0.0));
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        true
      );
      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        wbMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsq.run(wbMat, null);
      };

      // ---- X-Ray: live R / G / B meters for the neutral white card ----
      overlayScene = new THREE.Scene();
      const panel = new THREE.Group();
      overlayScene.add(panel);
      // All transparent so renderOrder alone decides the layering (bg < tracks < fills < ref lines < text)
      const flat = (hex: number, opacity = 1) =>
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, depthTest: false, toneMapped: false });
      const unit = new THREE.PlaneGeometry(1, 1);
      const panelBg = new THREE.Mesh(unit, flat(0x05050a, 0.82));
      panelBg.scale.set(1.4, 1.5, 1);
      const trackMat = flat(0x20202c);
      const fillMats = [flat(0xef4444), flat(0x22c55e), flat(0x3b82f6)];
      const tracks = [0, 1, 2].map(() => new THREE.Mesh(unit, trackMat));
      const fills = [0, 1, 2].map((i) => new THREE.Mesh(unit, fillMats[i]));
      const refLines = [0, 1, 2].map(() => new THREE.Mesh(unit, flat(0xffffff)));
      const BAR_H = 0.75;
      const meterLabel = createLabelSprite(1.3, 0.22);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.052, 28), flat(0xffffff));
      panelBg.renderOrder = 1;
      tracks.forEach((m) => (m.renderOrder = 2));
      fills.forEach((m) => (m.renderOrder = 3));
      refLines.forEach((m) => (m.renderOrder = 4));
      meterLabel.mesh.renderOrder = 5;
      ring.renderOrder = 6;
      panel.add(panelBg, meterLabel.mesh, ...tracks, ...fills, ...refLines);
      overlayScene.add(ring);
      let ovAspect = 1.6;
      const Y0 = -0.58; // meter baseline in panel-local space
      const placePanel = () => {
        panel.scale.set(0.55, 0.55, 1);
        panel.position.set(ovAspect - 0.47, 0.5, 0);
        panelBg.position.set(0, 0, 0);
        meterLabel.mesh.position.set(0, 0.55, 0.01);
        for (let i = 0; i < 3; i++) {
          const bx = (i - 1) * 0.42;
          tracks[i].scale.set(0.26, BAR_H, 1);
          tracks[i].position.set(bx, Y0 + BAR_H / 2, 0.01);
          fills[i].position.x = bx;
          fills[i].scale.x = 0.26;
          refLines[i].scale.set(0.34, 0.008, 1);
          refLines[i].position.set(bx, Y0 + BAR_H / 2, 0.03);
        }
      };
      layoutOverlay = (aspect) => {
        ovAspect = aspect;
        placePanel();
      };
      placePanel();

      placeCamera = () => {
        orbit.theta = Math.max(Math.PI / 2 - 0.75, Math.min(Math.PI / 2 + 0.75, orbit.theta));
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      };

      const cardWorld = new THREE.Vector3();
      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const temp = Math.round(p.colorTemp ?? LAMP_K);
        const tint = Math.round(p.tint ?? 0);
        const m = whiteBalanceMatrix(whitePointXYZ(temp, tint));
        wbMatrix.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]);
        wbMat.uniforms.uOn.value = on ? 1 : 0;

        // Linear colour of the neutral card = albedo × (tungsten light) → push through the same matrix
        const cardLin = on ? m3Vec(m, lampRGB) : [lampRGB[0], lampRGB[1], lampRGB[2]];
        const c = cardLin.map((v) => Math.max(0, v));
        const mean = (c[0] + c[1] + c[2]) / 3 || 1;
        const ratios = c.map((v) => v / mean);
        const dev = Math.max(...ratios.map((r) => Math.abs(r - 1)));
        const balanced = dev < 0.03;

        panel.visible = xOn;
        ring.visible = xOn;
        if (xOn) {
          for (let i = 0; i < 3; i++) {
            const hgt = Math.max(0.004, Math.min(BAR_H, ratios[i] * (BAR_H / 2)));
            fills[i].scale.y = hgt;
            fills[i].position.y = Y0 + hgt / 2;
            fills[i].position.z = 0.02;
          }
          meterLabel.setText(
            ['WHITE CARD · R / G / B', `R ${ratios[0].toFixed(2)}  G ${ratios[1].toFixed(2)}  B ${ratios[2].toFixed(2)}`],
            balanced ? '#86efac' : '#fb923c'
          );
          camera.updateMatrixWorld();
          whiteCard.getWorldPosition(cardWorld).project(camera);
          ring.position.set(cardWorld.x * ovAspect, cardWorld.y, 0.05);
        }
        return `Temp ${temp} K · Tint ${tint > 0 ? '+' : ''}${tint} · White Point ${on && balanced ? 'BALANCED' : 'UNCORRECTED'}`;
      };
    } else if (conceptId === 'grass-blades') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      const SKY_HEX = 0xaed2ee;
      scene.background = new THREE.Color(SKY_HEX);
      scene.fog = new THREE.Fog(SKY_HEX, 16, 38);
      scene.environment = null;
      floorGrid.visible = false;
      hemi.color.set(0xcfe6ff);
      hemi.groundColor.set(0x3a5a2a);
      hemi.intensity = 0.9;
      keyLight.color.set(0xfff0d0);
      keyLight.intensity = 3.0;
      keyLight.position.set(7, 9, 4);
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 40;
      const sd = 20;
      keyLight.shadow.camera.left = -sd;
      keyLight.shadow.camera.right = sd;
      keyLight.shadow.camera.top = sd;
      keyLight.shadow.camera.bottom = -sd;
      keyLight.shadow.bias = -0.0006;
      keyLight.shadow.normalBias = 0.05;
      orbit.phi = 1.2;

      const hillH = (x: number, z: number) =>
        0.85 * Math.sin(x * 0.23 + 0.8) * Math.cos(z * 0.19 + 0.3) +
        0.45 * Math.sin(x * 0.09 - z * 0.13 + 2.0) +
        0.9 * Math.exp(-(x * x + z * z) / 70);

      // ---- Rolling hill ----
      const terrainGeo = new THREE.PlaneGeometry(46, 46, 128, 128);
      terrainGeo.rotateX(-Math.PI / 2);
      {
        const pos = terrainGeo.getAttribute('position');
        const colors = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const hgt = hillH(x, z);
          pos.setY(i, hgt);
          const n = tileNoise(x * 0.7 + 50, z * 0.7 + 50, 4096);
          const k = Math.min(1, Math.max(0, 0.35 + hgt * 0.18 + (n - 0.5) * 0.5));
          colors[i * 3] = 0.045 + 0.11 * k;
          colors[i * 3 + 1] = 0.14 + 0.2 * k;
          colors[i * 3 + 2] = 0.025 + 0.04 * k;
        }
        terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        terrainGeo.computeVertexNormals();
      }
      const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
      const terrain = new THREE.Mesh(terrainGeo, terrainMat);
      terrain.castShadow = true;
      terrain.receiveShadow = true;
      scene.add(terrain);

      // ---- One tapered, multi-segment blade (5 levels + tip = 9 triangles) ----
      const SEG = 5;
      const BLADE_W = 0.18;
      const bPos: number[] = [];
      for (let i = 0; i < SEG; i++) {
        const tt = i / SEG;
        const w = (BLADE_W / 2) * Math.pow(1 - tt, 0.7);
        bPos.push(-w, tt, 0, w, tt, 0);
      }
      bPos.push(0, 1, 0);
      const bIdx: number[] = [];
      for (let i = 0; i < SEG - 1; i++) {
        const a = i * 2;
        bIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      bIdx.push((SEG - 1) * 2, (SEG - 1) * 2 + 1, SEG * 2);
      const bladeGeo = new THREE.BufferGeometry();
      bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
      bladeGeo.setIndex(bIdx);
      const BLADE_TRIS = bIdx.length / 3;

      const MAX_BLADES = 4000;
      const grassU = {
        uTime: { value: 0 },
        uGust: { value: 1 },
        uOrb: { value: new THREE.Vector3(0, 2, 0) },
        uOrbR: { value: 2.6 },
        uXray: { value: 0 },
        uSunDir: { value: keyLight.position.clone().normalize() },
        uSunColor: { value: new THREE.Color(1.0, 0.92, 0.75) },
        uFogColor: { value: srgbVec(SKY_HEX) },
      };
      const grassMat = new THREE.ShaderMaterial({
        uniforms: grassU,
        side: THREE.DoubleSide,
        vertexShader: `
          attribute vec4 aRand;
          uniform float uTime;
          uniform float uGust;
          uniform vec3 uOrb;
          uniform float uOrbR;
          varying float vT;
          varying float vTint;
          varying float vDisp;
          varying vec3 vWorld;
          varying vec3 vNormalW;
          void main() {
            mat4 M = modelMatrix * instanceMatrix;
            float t = position.y;
            vec3 rootW = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vec3 fwd = normalize((M * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
            float hS = length((M * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            vec3 wp = (M * vec4(position, 1.0)).xyz;
            float curve = t * t;
            // Natural per-blade lean / droop
            wp += vec3(fwd.x, 0.0, fwd.z) * aRand.y * curve * hS;
            wp.y -= aRand.y * aRand.y * curve * hS * 0.8;
            vec3 wp0 = wp;
            // Travelling 2D gust field (two crossing sine fronts) + per-blade flutter
            vec2 wd = normalize(vec2(1.0, 0.4));
            float g1 = sin(dot(rootW.xz, wd) * 0.45 - uTime * 1.7 + aRand.w * 0.35);
            float g2 = sin(dot(rootW.xz, vec2(-0.35, 1.0)) * 0.8 - uTime * 2.6);
            float gust = max(0.0, 0.55 * g1 + 0.25 * g2 + 0.35);
            float flutter = sin(uTime * 6.0 + aRand.w * 9.0 + rootW.x) * 0.05;
            vec2 wind = wd * (gust * 0.7 + 0.08) * uGust + vec2(-wd.y, wd.x) * flutter * uGust;
            wp.xz += wind * curve * hS * 0.75;
            wp.y -= length(wind) * curve * hS * 0.18;
            // Orb proximity: blades bend away and flatten
            vec2 dv = rootW.xz - uOrb.xz;
            float dd = length(dv);
            float infl = smoothstep(uOrbR, 0.0, dd);
            wp.xz += (dv / (dd + 0.001)) * infl * curve * hS * 1.1;
            wp.y -= infl * curve * hS * 0.4;
            vWorld = wp;
            vT = t;
            vTint = aRand.z;
            vDisp = length(wp - wp0);
            vNormalW = normalize(mat3(M) * vec3(0.0, 0.0, 1.0));
            gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform vec3 uOrb;
          uniform vec3 uFogColor;
          uniform float uXray;
          varying float vT;
          varying float vTint;
          varying float vDisp;
          varying vec3 vWorld;
          varying vec3 vNormalW;
          void main() {
            vec3 N = normalize(vNormalW);
            if (!gl_FrontFacing) N = -N;
            vec3 V = normalize(cameraPosition - vWorld);
            vec3 L = normalize(uSunDir);
            float t = vT;
            vec3 rootC = vec3(0.012, 0.075, 0.018);
            vec3 midC = vec3(0.10, 0.34, 0.05);
            vec3 tipC = vec3(0.5, 0.68, 0.14);
            vec3 base = mix(rootC, midC, smoothstep(0.0, 0.45, t));
            base = mix(base, tipC, smoothstep(0.4, 1.0, t));
            base = mix(base, base * vec3(1.25, 1.1, 0.55), vTint * 0.55);
            float ao = mix(0.18, 1.0, smoothstep(0.0, 0.65, t));
            float diff = max(dot(N, L) * 0.5 + 0.5, 0.0);
            diff *= diff;
            float trans = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * smoothstep(0.35, 1.0, t);
            vec3 col = base * (uSunColor * diff * 1.25 + vec3(0.22, 0.3, 0.42)) * ao;
            col += tipC * uSunColor * trans * 0.9;
            float od = distance(vWorld, uOrb);
            col += vec3(0.5, 1.0, 0.8) * 2.2 / (1.0 + od * od * 0.5) * base * ao;
            if (uXray > 0.5) {
              vec3 h = mix(vec3(0.05, 0.1, 0.55), vec3(0.0, 0.8, 0.5), smoothstep(0.0, 0.5, t));
              h = mix(h, vec3(0.95, 0.9, 0.2), smoothstep(0.5, 1.0, t));
              col = mix(h, vec3(1.0, 0.15, 0.35), clamp(vDisp * 1.6, 0.0, 1.0) * 0.8);
            }
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            float f = smoothstep(16.0, 38.0, distance(cameraPosition, vWorld));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, f);
          }
        `,
      });
      const grass = new THREE.InstancedMesh(bladeGeo, grassMat, MAX_BLADES);
      grass.frustumCulled = false;
      const randArr = new Float32Array(MAX_BLADES * 4);
      {
        let seed = 1337;
        const rnd = () => {
          seed = (seed + 0x6d2b79f5) | 0;
          let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
          return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
        };
        const dummy = new THREE.Object3D();
        for (let i = 0; i < MAX_BLADES; i++) {
          const ang = rnd() * Math.PI * 2;
          const rad = 6.4 * Math.sqrt(rnd());
          const x = Math.cos(ang) * rad;
          const z = Math.sin(ang) * rad;
          dummy.position.set(x, hillH(x, z), z);
          dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
          dummy.scale.set(0.8 + rnd() * 0.7, 0.8 + rnd() * 0.9, 1);
          dummy.updateMatrix();
          grass.setMatrixAt(i, dummy.matrix);
          randArr[i * 4] = rnd();
          randArr[i * 4 + 1] = 0.06 + rnd() * 0.4;
          randArr[i * 4 + 2] = rnd();
          randArr[i * 4 + 3] = rnd() * Math.PI * 2;
        }
        grass.instanceMatrix.needsUpdate = true;
      }
      bladeGeo.setAttribute('aRand', new THREE.InstancedBufferAttribute(randArr, 4));
      scene.add(grass);

      // ---- Wind orb ----
      const orb = new THREE.Group();
      const orbCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 24, 18),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.6, 1.3), toneMapped: false })
      );
      const orbHalo = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 24, 18),
        new THREE.MeshBasicMaterial({
          color: 0x7dffe0,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      const orbLight = new THREE.PointLight(0x7dffe0, 10, 0, 2);
      orb.add(orbCore, orbHalo, orbLight);
      scene.add(orb);

      // ---- X-Ray badge ----
      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.45, 0.2);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 0.85, 0.86, 0);
      };

      disposeExtra = () => {
        grass.dispose();
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const count = Math.max(500, Math.min(MAX_BLADES, Math.round(p.bladeCount ?? 3500)));
        const gust = p.windGust ?? 1;
        const oa = t * 0.55;
        const ox = Math.cos(oa) * 3.4;
        const oz = Math.sin(oa) * 3.4;
        const oy = hillH(ox, oz) + 1.7 + Math.sin(t * 1.3) * 0.2;
        orb.position.set(ox, oy, oz);
        grassU.uTime.value = t;
        grassU.uGust.value = gust;
        grassU.uOrb.value.set(ox, oy, oz);
        grassU.uXray.value = xOn ? 1 : 0;
        grass.count = count;
        grass.visible = on;
        terrainMat.color.setHex(xOn ? 0x4a5a66 : 0xffffff);
        badge.mesh.visible = xOn && on;
        if (xOn && on) {
          badge.setText(
            ['1 DRAW CALL', `InstancedMesh · ${count} blades × ${BLADE_TRIS} tris`],
            '#4ade80'
          );
        }
        return on
          ? `Grass Blades ${count} · Draw Calls 1 · Wind Gust ${gust.toFixed(2)}`
          : 'Grass Blades 0 (hidden) · Draw Calls 0 · bare terrain';
      };
    } else if (conceptId === 'brdf') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x07070c);
      floorGrid.visible = false;
      hemi.intensity = 0.28;
      keyLight.intensity = 1.1;

      const SPH = new THREE.Vector3(-1.15, 1.75, 0);
      const SPH_R = 1.15;
      const LOBE_O = new THREE.Vector3(2.2, 2.35, 0);
      const NT = 40;
      const NP = 72;
      const LOG_REF = Math.log(1 + 3e4);

      const stagePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.7, 0.3, 64),
        new THREE.MeshStandardMaterial({ color: 0x15151d, roughness: 0.8, metalness: 0.1 })
      );
      stagePlate.position.y = -0.15;
      stagePlate.receiveShadow = true;
      scene.add(stagePlate);

      // Hero sphere: hand-written BRDF — Cook-Torrance GGX (ON) vs un-normalised Blinn-Phong (OFF)
      const heroU = {
        uLightPos: { value: new THREE.Vector3(5, 5, 5) },
        uAlbedo: { value: new THREE.Vector3(0.95, 0.62, 0.2) },
        uRough: { value: 0.35 },
        uMetal: { value: 0.2 },
        uGGX: { value: 1 },
      };
      const heroMat = new THREE.ShaderMaterial({
        uniforms: heroU,
        vertexShader: `
          varying vec3 vN;
          varying vec3 vP;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vP = w.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * w;
          }
        `,
        fragmentShader: `
          uniform vec3 uLightPos;
          uniform vec3 uAlbedo;
          uniform float uRough, uMetal, uGGX;
          varying vec3 vN;
          varying vec3 vP;
          const float PI = 3.14159265;
          vec3 skyCol(vec3 d) {
            float t = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
            return mix(vec3(0.03, 0.03, 0.05), vec3(0.45, 0.55, 0.8), pow(t, 1.5));
          }
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vP);
            vec3 L = normalize(uLightPos - vP);
            vec3 H = normalize(L + V);
            float NL = max(dot(N, L), 0.0);
            float NV = max(dot(N, V), 1e-3);
            float NH = max(dot(N, H), 0.0);
            float VH = max(dot(V, H), 0.0);
            float a = max(uRough * uRough, 0.003);
            float a2 = a * a;
            vec3 F0 = mix(vec3(0.04), uAlbedo, uMetal);
            vec3 col;
            if (uGGX > 0.5) {
              // Cook-Torrance: D * F * G / (4 NL NV)
              float dd = NH * NH * (a2 - 1.0) + 1.0;
              float D = a2 / (PI * dd * dd);
              vec3 F = F0 + (1.0 - F0) * pow(1.0 - VH, 5.0);
              float k = a * 0.5;
              float G = (NL / (NL * (1.0 - k) + k)) * (NV / (NV * (1.0 - k) + k));
              vec3 spec = min(D * F * G / max(4.0 * NL * NV, 1e-3), vec3(60.0));
              vec3 kd = (1.0 - F) * (1.0 - uMetal);
              col = (kd * uAlbedo / PI + spec) * NL * 3.6;
            } else {
              // Legacy un-normalised Blinn-Phong: peak stays 1.6 no matter how wide the lobe gets
              float shin = 2.0 + pow(1.0 - uRough, 3.0) * 400.0;
              vec3 sc = mix(vec3(1.0), uAlbedo, uMetal);
              col = (uAlbedo * (1.0 - uMetal) * NL + 1.6 * sc * pow(NH, shin) * NL) * 1.15;
            }
            vec3 R = reflect(-V, N);
            col += uAlbedo * (1.0 - uMetal) * skyCol(N) * 0.3;
            col += F0 * skyCol(R) * (1.0 - 0.75 * uRough) * 0.6;
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const hero = new THREE.Mesh(new THREE.SphereGeometry(SPH_R, 96, 64), heroMat);
      hero.position.copy(SPH);
      hero.castShadow = true;
      scene.add(hero);
      const heroWire = new THREE.Mesh(
        hero.geometry,
        new THREE.MeshBasicMaterial({ color: 0xec4899, wireframe: true, transparent: true, opacity: 0.16 })
      );
      hero.add(heroWire);

      const lightMarker = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 20, 14),
        new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(4, 3.2, 2), toneMapped: false })
      );
      scene.add(lightMarker);

      // Live polar specular lobe — vertex positions rewritten every frame from the real BRDF
      const lobeGeo = new THREE.BufferGeometry();
      const lobePos = new Float32Array((NT + 1) * (NP + 1) * 3);
      lobeGeo.setAttribute('position', new THREE.BufferAttribute(lobePos, 3).setUsage(THREE.DynamicDrawUsage));
      {
        const idx: number[] = [];
        for (let i = 0; i < NT; i++) {
          for (let j = 0; j < NP; j++) {
            const a0 = i * (NP + 1) + j;
            const b0 = a0 + NP + 1;
            idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
          }
        }
        lobeGeo.setIndex(idx);
      }
      const lobe = new THREE.Mesh(
        lobeGeo,
        new THREE.MeshBasicMaterial({
          color: 0xec4899,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      lobe.position.copy(LOBE_O);
      lobe.frustumCulled = false;
      const lobeWire = new THREE.Mesh(
        lobeGeo,
        new THREE.MeshBasicMaterial({ color: 0xfbcfe8, wireframe: true, transparent: true, opacity: 0.6 })
      );
      lobe.add(lobeWire);
      scene.add(lobe);
      const lobeDisc = new THREE.Mesh(
        new THREE.RingGeometry(0.02, 1.7, 48),
        new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
      );
      lobeDisc.rotation.x = -Math.PI / 2;
      lobeDisc.position.copy(LOBE_O);
      scene.add(lobeDisc);

      const xrayGrp = new THREE.Group();
      const arrowN = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), LOBE_O, 2.0, 0xe5e7eb, 0.22, 0.12);
      const arrowL = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), LOBE_O, 2.0, 0xfbbf24, 0.22, 0.12);
      const arrowR = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), LOBE_O, 2.0, 0x4ade80, 0.22, 0.12);
      xrayGrp.add(arrowN, arrowL, arrowR);
      xrayGrp.visible = false;
      scene.add(xrayGrp);

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      // Directional albedo ∫ f·cosθi dωi (white-furnace, V at 35°) by half-vector quadrature
      const energyCache = new Map<string, number>();
      const directionalAlbedo = (ggx: boolean, r: number) => {
        const key = `${ggx ? 'g' : 'p'}${r.toFixed(2)}`;
        const hit = energyCache.get(key);
        if (hit !== undefined) return hit;
        const a = Math.max(r * r, 0.003);
        const a2 = a * a;
        const shin = 2 + Math.pow(1 - r, 3) * 400;
        const vx = Math.sin(0.61);
        const vy = Math.cos(0.61);
        const nt = 96;
        const np = 48;
        let sum = 0;
        for (let i = 0; i < nt; i++) {
          const u = (i + 0.5) / nt;
          const th = Math.pow(u, 3) * (Math.PI / 2);
          const dth = (3 * u * u * (Math.PI / 2)) / nt;
          const ch = Math.cos(th);
          const sh = Math.sin(th);
          for (let j = 0; j < np; j++) {
            const ph = ((j + 0.5) / np) * Math.PI * 2;
            const hx = sh * Math.cos(ph);
            const vh = vx * hx + vy * ch;
            if (vh <= 0) continue;
            const ly = 2 * vh * ch - vy;
            if (ly <= 0) continue;
            let f: number;
            if (ggx) {
              const dd = ch * ch * (a2 - 1) + 1;
              const D = a2 / (Math.PI * dd * dd);
              const k = a / 2;
              const G = (ly / (ly * (1 - k) + k)) * (vy / (vy * (1 - k) + k));
              f = (D * G) / (4 * vy);
            } else {
              f = 1.6 * Math.pow(ch, shin) * ly;
            }
            sum += f * 4 * vh * sh * dth * ((Math.PI * 2) / np);
          }
        }
        energyCache.set(key, sum);
        return sum;
      };

      const Ldir = new THREE.Vector3();
      const Rdir = new THREE.Vector3();
      const lightPos = new THREE.Vector3();
      const updateLobe = (rough: number, metal: number, ggx: boolean) => {
        const a = Math.max(rough * rough, 0.003);
        const a2 = a * a;
        const shin = 2 + Math.pow(1 - rough, 3) * 400;
        const F0 = 0.04 + (0.85 - 0.04) * metal;
        const NL = Math.max(Ldir.y, 0.05);
        let k = 0;
        for (let i = 0; i <= NT; i++) {
          const th = (i / NT) * (Math.PI / 2);
          const ct = Math.cos(th);
          const st = Math.sin(th);
          for (let j = 0; j <= NP; j++) {
            const ph = (j / NP) * Math.PI * 2;
            const ox = st * Math.cos(ph);
            const oz = st * Math.sin(ph);
            let hx = Ldir.x + ox;
            let hy = Ldir.y + ct;
            let hz = Ldir.z + oz;
            const hl = Math.hypot(hx, hy, hz) || 1;
            hx /= hl;
            hy /= hl;
            hz /= hl;
            let f: number;
            if (ggx) {
              const dd = hy * hy * (a2 - 1) + 1;
              const D = a2 / (Math.PI * dd * dd);
              const LH = Ldir.x * hx + Ldir.y * hy + Ldir.z * hz;
              const F = F0 + (1 - F0) * Math.pow(Math.max(1 - LH, 0), 5);
              const NO = Math.max(ct, 1e-3);
              const kk = a / 2;
              const G = (NL / (NL * (1 - kk) + kk)) * (NO / (NO * (1 - kk) + kk));
              f = (D * F * G) / (4 * NL * NO);
            } else {
              f = 1.6 * Math.pow(Math.max(hy, 0), shin);
            }
            const len = Math.max(0.02, 1.5 * Math.sqrt(Math.log(1 + f) / LOG_REF));
            lobePos[k++] = ox * len;
            lobePos[k++] = ct * len;
            lobePos[k++] = oz * len;
          }
        }
        (lobeGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      };

      disposeExtra = () => {
        lobeGeo.dispose();
        arrowN.dispose();
        arrowL.dispose();
        arrowR.dispose();
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const rough = p.roughness ?? 0.35;
        const metal = p.metalness ?? 0.2;
        const ang = t * 0.55;
        lightPos.set(
          SPH.x + Math.cos(ang) * 5.2,
          SPH.y + 3.4 + Math.sin(ang * 0.7) * 0.9,
          SPH.z + Math.sin(ang) * 5.2
        );
        keyLight.position.copy(lightPos);
        lightMarker.position.copy(lightPos);
        heroU.uLightPos.value.copy(lightPos);
        heroU.uRough.value = rough;
        heroU.uMetal.value = metal;
        heroU.uGGX.value = on ? 1 : 0;
        heroWire.visible = xOn;

        Ldir.copy(lightPos).sub(SPH).normalize();
        Ldir.y = Math.max(Ldir.y, 0.15);
        Ldir.normalize();
        Rdir.set(-Ldir.x, Ldir.y, -Ldir.z);
        updateLobe(rough, metal, on);
        lobeWire.visible = xOn;
        xrayGrp.visible = xOn;
        if (xOn) {
          arrowL.setDirection(Ldir);
          arrowL.position.copy(LOBE_O);
          arrowR.setDirection(Rdir);
          arrowR.position.copy(LOBE_O);
          arrowN.position.copy(LOBE_O);
        }

        const E = directionalAlbedo(on, rough);
        const ok = E <= 1.0001;
        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            [
              `${on ? 'GGX' : 'PHONG'}  ∫f·cosθ = ${E.toFixed(2)}  ${ok ? '≤ 1.00 CONSERVED' : '> 1.00 EXCEEDS'}`,
              'L amber · N white · R green · lobe = f(L,ω)',
            ],
            ok ? '#4ade80' : '#f87171'
          );
        }
        return `Model ${on ? 'GGX Cook-Torrance' : 'Raw Phong'} · Roughness ${rough.toFixed(2)} · Energy Conserved ${
          ok ? '≤ 1.00' : 'EXCEEDS'
        } (${E.toFixed(2)})`;
      };
    } else if (conceptId === 'reflection-probes-box-projection') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x050508);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      keyLight.castShadow = false;
      camera.fov = 62;

      const BOX_MIN = new THREE.Vector3(-6, 0, -4);
      const BOX_MAX = new THREE.Vector3(6, 4.5, 4);
      const PROBE_Y = 1.4;
      const boxSize = new THREE.Vector3().subVectors(BOX_MAX, BOX_MIN);
      const boxCenter = new THREE.Vector3().addVectors(BOX_MIN, BOX_MAX).multiplyScalar(0.5);

      // Runtime-baked cubemap probe (HDR, mip-chained so rough surfaces can blur it)
      const probeRT = new THREE.WebGLCubeRenderTarget(256, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
      });
      const cubeCam = new THREE.CubeCamera(0.1, 40, probeRT);

      const shared = {
        tProbe: { value: probeRT.texture as THREE.Texture },
        uBoxMin: { value: BOX_MIN },
        uBoxMax: { value: BOX_MAX },
        uProbePos: { value: new THREE.Vector3(0, PROBE_Y, 0) },
        uBox: { value: 1 },
        uReflect: { value: 0.85 },
        uBaked: { value: 0 },
      };
      const probeVert = `
        uniform float uNormalSign;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = uNormalSign * normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `;
      const probeFrag = `
        uniform samplerCube tProbe;
        uniform vec3 uBoxMin, uBoxMax, uProbePos;
        uniform float uBox, uReflect, uBaked, uKind;
        varying vec3 vW;
        varying vec3 vN;
        // Parallax-corrected box projection: intersect reflected ray with the room AABB,
        // then look the cubemap up toward that hit point as seen from the probe centre.
        vec3 boxProject(vec3 P, vec3 R) {
          vec3 t1 = (uBoxMax - P) / R;
          vec3 t2 = (uBoxMin - P) / R;
          vec3 tf = max(t1, t2);
          float t = min(min(tf.x, tf.y), tf.z);
          return (P + R * t) - uProbePos;
        }
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          float F = pow(1.0 - max(dot(N, V), 0.0), 5.0);
          vec3 R = reflect(-V, N);
          vec3 dir = uBox > 0.5 ? boxProject(vW, R) : R;
          vec3 col;
          if (uKind > 0.5) {
            vec3 env = textureLod(tProbe, dir, 0.0).rgb;
            col = env * uReflect * (0.8 + 0.2 * F) * vec3(0.95, 0.97, 1.0) * (1.0 - uBaked);
          } else {
            bool isFloor = N.y > 0.5;
            bool isCeil = N.y < -0.5;
            vec2 gp = abs(N.x) > 0.5 ? vW.zy : (abs(N.z) > 0.5 ? vW.xy : vW.xz);
            vec2 gd = abs(fract(gp - 0.5) - 0.5) / max(fwidth(gp), vec2(1e-4));
            float line = 1.0 - clamp(min(gd.x, gd.y), 0.0, 1.0);
            vec3 base = isFloor ? vec3(0.010, 0.012, 0.018) : (isCeil ? vec3(0.04) : vec3(0.07, 0.08, 0.105));
            float gs = isFloor ? 0.5 : 1.0;
            float k = isFloor ? uReflect * (0.3 + 0.7 * F) : (isCeil ? uReflect * 0.2 : uReflect * 0.28);
            float lod = isFloor ? 1.2 : 2.5;
            vec3 env = textureLod(tProbe, dir, lod).rgb;
            col = base + vec3(0.18, 0.26, 0.36) * line * gs + env * k * (1.0 - uBaked);
          }
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `;
      const roomMat = new THREE.ShaderMaterial({
        uniforms: { ...shared, uKind: { value: 0 }, uNormalSign: { value: -1 } },
        vertexShader: probeVert,
        fragmentShader: probeFrag,
        side: THREE.BackSide,
      });
      const chromeMat = new THREE.ShaderMaterial({
        uniforms: { ...shared, uKind: { value: 1 }, uNormalSign: { value: 1 } },
        vertexShader: probeVert,
        fragmentShader: probeFrag,
      });

      const room = new THREE.Mesh(new THREE.BoxGeometry(boxSize.x, boxSize.y, boxSize.z), roomMat);
      room.position.copy(boxCenter);
      scene.add(room);

      const chrome = new THREE.Mesh(new THREE.SphereGeometry(0.75, 64, 48), chromeMat);
      chrome.position.set(1.2, 1.45, -0.4);
      scene.add(chrome);

      // Glowing light strips (HDR emissive) — cyan on west/north, amber on east/south, white overhead
      const cyanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.25, 1.6, 2.2) });
      const amberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.4, 1.3, 0.25) });
      const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.8, 1.8, 2.0) });
      const addStrip = (mat: THREE.Material, w: number, h: number, dd: number, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat);
        m.position.set(x, y, z);
        scene.add(m);
      };
      addStrip(cyanMat, 0.08, 0.16, 7.2, -5.96, 2.4, 0);
      addStrip(cyanMat, 0.08, 0.16, 7.2, -5.96, 0.5, 0);
      addStrip(amberMat, 0.08, 0.16, 7.2, 5.96, 2.4, 0);
      addStrip(amberMat, 0.08, 0.16, 7.2, 5.96, 0.5, 0);
      addStrip(cyanMat, 0.16, 3.6, 0.08, -3.2, 2.25, -3.96);
      addStrip(cyanMat, 0.16, 3.6, 0.08, 3.2, 2.25, -3.96);
      addStrip(amberMat, 0.16, 3.6, 0.08, -3.2, 2.25, 3.96);
      addStrip(amberMat, 0.16, 3.6, 0.08, 3.2, 2.25, 3.96);
      addStrip(whiteMat, 8.0, 0.06, 0.18, 0, 4.46, -1.5);
      addStrip(whiteMat, 8.0, 0.06, 0.18, 0, 4.46, 1.5);

      // X-Ray gizmos: probe AABB, probe sphere, ray/box intersection lines
      const xrayGrp = new THREE.Group();
      const aabb = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(boxSize.x, boxSize.y, boxSize.z)),
        new THREE.LineBasicMaterial({ color: 0xfbbf24 })
      );
      aabb.position.copy(boxCenter);
      xrayGrp.add(aabb);
      const probeGizmo = new THREE.Group();
      probeGizmo.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 20, 14),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true, opacity: 0.9 })
        ),
        new THREE.Mesh(
          new THREE.SphereGeometry(0.34, 16, 12),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, depthTest: false })
        )
      );
      xrayGrp.add(probeGizmo);
      const SAMPLE_PTS = [new THREE.Vector3(-3.8, 0.01, 2.2), new THREE.Vector3(0.4, 0.01, -2.4), new THREE.Vector3(3.6, 0.01, 1.6)];
      const dotGeo = new THREE.SphereGeometry(0.1, 12, 8);
      const greenLineMat = new THREE.LineBasicMaterial({ color: 0x4ade80, depthTest: false });
      const redLineMat = new THREE.LineBasicMaterial({ color: 0xf87171, depthTest: false });
      const greenDotMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, depthTest: false });
      const redDotMat = new THREE.MeshBasicMaterial({ color: 0xf87171, depthTest: false });
      const mkSeg = (mat: THREE.LineBasicMaterial) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        xrayGrp.add(line);
        return {
          line,
          set(a: THREE.Vector3, b: THREE.Vector3) {
            const arr = geo.getAttribute('position') as THREE.BufferAttribute;
            arr.setXYZ(0, a.x, a.y, a.z);
            arr.setXYZ(1, b.x, b.y, b.z);
            arr.needsUpdate = true;
          },
        };
      };
      const rays = SAMPLE_PTS.map(() => {
        const hitDot = new THREE.Mesh(dotGeo, greenDotMat);
        const wrongDot = new THREE.Mesh(dotGeo, redDotMat);
        xrayGrp.add(hitDot, wrongDot);
        return { truth: mkSeg(greenLineMat), wrong: mkSeg(redLineMat), hitDot, wrongDot };
      });
      xrayGrp.visible = false;
      scene.add(xrayGrp);

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      // Bake the cubemap from the probe position (room shell only — no mirrors, no gizmos)
      let bakedX = Number.NaN;
      const bake = (px: number) => {
        shared.uProbePos.value.set(px, PROBE_Y, 0);
        cubeCam.position.copy(shared.uProbePos.value);
        chrome.visible = false;
        xrayGrp.visible = false;
        shared.uBaked.value = 1;
        const prevAuto = renderer.autoClear;
        renderer.autoClear = true;
        cubeCam.update(renderer, scene);
        renderer.autoClear = prevAuto;
        shared.uBaked.value = 0;
        chrome.visible = true;
        bakedX = px;
      };

      const boxHit = (P: THREE.Vector3, R: THREE.Vector3, out: THREE.Vector3) => {
        let tMin = Infinity;
        for (const ax of ['x', 'y', 'z'] as const) {
          if (Math.abs(R[ax]) < 1e-6) continue;
          const t = Math.max((BOX_MAX[ax] - P[ax]) / R[ax], (BOX_MIN[ax] - P[ax]) / R[ax]);
          if (t < tMin) tMin = t;
        }
        return out.copy(P).addScaledVector(R, tMin);
      };

      placeCamera = () => {
        const r = 3.4;
        const y = THREE.MathUtils.clamp(Math.cos(orbit.phi) * r + 1.5, 0.5, 4.1);
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * r,
          y,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * r
        );
        camera.lookAt(0, 1.4, 0);
      };

      disposeExtra = () => {
        probeRT.dispose();
        dotGeo.dispose();
        greenLineMat.dispose();
        redLineMat.dispose();
        greenDotMat.dispose();
        redDotMat.dispose();
      };

      const Pv = new THREE.Vector3();
      const Vv = new THREE.Vector3();
      const Rv = new THREE.Vector3();
      const Hv = new THREE.Vector3();
      const Qv = new THREE.Vector3();
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const px = p.probeOffset ?? 0;
        if (Math.abs(px - bakedX) > 1e-3 || Number.isNaN(bakedX)) bake(px);
        shared.uReflect.value = p.reflectivity ?? 0.85;
        shared.uBox.value = on ? 1 : 0;
        chrome.position.y = 1.45 + Math.sin(t * 1.1) * 0.12;
        probeGizmo.position.copy(shared.uProbePos.value);
        xrayGrp.visible = xOn;

        // Real alignment error: how far (m) the looked-up wall point is from the true reflected hit
        let errSum = 0;
        SAMPLE_PTS.forEach((P, i) => {
          Pv.copy(P);
          Vv.subVectors(camera.position, Pv).normalize();
          Rv.set(-Vv.x, Vv.y, -Vv.z).normalize();
          boxHit(Pv, Rv, Hv);
          boxHit(shared.uProbePos.value, Rv, Qv);
          errSum += Hv.distanceTo(Qv);
          const ray = rays[i];
          ray.truth.set(Pv, Hv);
          ray.hitDot.position.copy(Hv);
          ray.wrong.set(shared.uProbePos.value, Qv);
          ray.wrong.line.visible = !on;
          ray.wrongDot.visible = !on;
          ray.wrongDot.position.copy(Qv);
        });
        const err = on ? 0 : errSum / SAMPLE_PTS.length;

        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            [
              on ? 'BOX-CORRECTED' : 'INFINITE (NO PARALLAX FIX)',
              on ? 'green = ray→AABB hit looked up from probe' : 'red = wrong wall point sampled · err ' + err.toFixed(2) + ' m',
            ],
            on ? '#4ade80' : '#f87171'
          );
        }
        return `Projection ${on ? 'BOX-CORRECTED' : 'INFINITE'} · Alignment Error ${err.toFixed(2)} m · Probe Pos (${
          px >= 0 ? '+' : ''
        }${px.toFixed(1)}, ${PROBE_Y.toFixed(1)}, 0.0)`;
      };
    } else if (conceptId === 'lens-distortion') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x05060a);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      keyLight.castShadow = false;

      const BASE_FOV = 62;
      const RT_OVERSCAN = 1.3; // source render covers 1.3× the pinhole frame so barrel zoom never runs dry
      const RC = 0.55; // normalised radius of the frame corner in the Brown-Conrady model
      const K2_COUPLE = 0.12; // k2 = 0.12·k1 (same sign, small)

      // ---- Calibration hall (unlit so every straight edge is razor crisp) ----
      const HALL_W = 9;
      const HALL_H = 6;
      const checkerCanvas = document.createElement('canvas');
      checkerCanvas.width = 128;
      checkerCanvas.height = 128;
      {
        const cx = checkerCanvas.getContext('2d');
        if (cx) {
          cx.fillStyle = '#f1f2f6';
          cx.fillRect(0, 0, 128, 128);
          cx.fillStyle = '#0d0e14';
          cx.fillRect(0, 0, 64, 64);
          cx.fillRect(64, 64, 64, 64);
        }
      }
      const checkerTex = new THREE.CanvasTexture(checkerCanvas);
      checkerTex.colorSpace = THREE.SRGBColorSpace;
      checkerTex.wrapS = THREE.RepeatWrapping;
      checkerTex.wrapT = THREE.RepeatWrapping;
      checkerTex.repeat.set(HALL_W / 2, 26);
      checkerTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const hallFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(HALL_W, 52),
        new THREE.MeshBasicMaterial({ map: checkerTex })
      );
      hallFloor.rotation.x = -Math.PI / 2;
      hallFloor.position.set(0, 0, -18);
      scene.add(hallFloor);

      const darkWallMat = new THREE.MeshBasicMaterial({ color: 0x0a0b12, side: THREE.DoubleSide });
      for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(52, HALL_H), darkWallMat);
        w.rotation.y = -sx * Math.PI / 2;
        w.position.set(sx * (HALL_W / 2), HALL_H / 2, -18);
        scene.add(w);
      }
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, 52), darkWallMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(0, HALL_H, -18);
      scene.add(ceil);
      const endWall = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_H), darkWallMat);
      endWall.position.set(0, HALL_H / 2, -44);
      scene.add(endWall);

      const pillarMat = new THREE.MeshBasicMaterial({ color: 0xe6e8f0 });
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xa5b4fc });
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0x6366f1 });
      const stripeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
      const pillarGeo = new THREE.BoxGeometry(0.8, HALL_H, 0.8);
      const lintelGeo = new THREE.BoxGeometry(HALL_W - 0.6, 0.32, 0.5);
      for (let i = 0; i < 12; i++) {
        const z = 2 - i * 4;
        for (const sx of [-1, 1]) {
          const pm = new THREE.Mesh(pillarGeo, pillarMat);
          pm.position.set(sx * 3.7, HALL_H / 2, z);
          scene.add(pm);
        }
        const lm = new THREE.Mesh(lintelGeo, beamMat);
        lm.position.set(0, HALL_H - 0.55, z);
        scene.add(lm);
      }
      // Long horizontal beam stripes along both walls and the ceiling
      const longStripe = new THREE.BoxGeometry(0.08, 0.14, 52);
      for (const sx of [-1, 1]) {
        for (const [y, m] of [[0.7, stripeMat], [2.2, stripeWhiteMat], [3.7, stripeMat]] as Array<[number, THREE.Material]>) {
          const s = new THREE.Mesh(longStripe, m);
          s.position.set(sx * (HALL_W / 2 - 0.06), y, -18);
          scene.add(s);
        }
      }
      for (const x of [-2.2, 0, 2.2]) {
        const s = new THREE.Mesh(longStripe, stripeWhiteMat);
        s.position.set(x, HALL_H - 0.06, -18);
        scene.add(s);
      }
      // Concentric rectangle frames on the end wall
      const frameMat = new THREE.LineBasicMaterial({ color: 0xc7d2fe });
      for (let k = 1; k <= 6; k++) {
        const fw = (HALL_W - 0.5) * (k / 6);
        const fh = (HALL_H - 0.4) * (k / 6);
        const pts = [
          new THREE.Vector3(-fw / 2, -fh / 2, 0),
          new THREE.Vector3(fw / 2, -fh / 2, 0),
          new THREE.Vector3(fw / 2, fh / 2, 0),
          new THREE.Vector3(-fw / 2, fh / 2, 0),
        ];
        const fr = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), frameMat);
        fr.position.set(0, HALL_H / 2, -43.95);
        scene.add(fr);
      }

      // ---- Post: scene → RT (wider than the frame) → Brown-Conrady inverse lookup ----
      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const lensMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          uK1: { value: -0.35 },
          uK2: { value: -0.35 * K2_COUPLE },
          uZoom: { value: 1.05 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uAspect: { value: 1.6 },
          uS: { value: RT_OVERSCAN },
          uRmax: { value: 1.2 },
        },
        `
          uniform sampler2D tScene;
          uniform float uK1, uK2, uZoom, uOn, uXray, uAspect, uS, uRmax;
          varying vec2 vUv;
          const float RC = ${RC.toFixed(3)};
          // Brown-Conrady radial model: r' = r (1 + k1 r^2 + k2 r^4)
          float fwdR(float r) {
            float r2 = r * r;
            return r * (1.0 + uK1 * r2 + uK2 * r2 * r2);
          }
          void main() {
            vec2 q = (vUv - 0.5) * 2.0 * vec2(uAspect, 1.0);
            float D = length(vec2(uAspect, 1.0));
            float rd = length(q) / D * RC;
            float rt = rd / uZoom;
            float s = 1.0 / uZoom;
            bool miss = false;
            if (uOn > 0.5) {
              // The model maps ideal -> distorted; invert by bisection on its monotonic range
              float lo = 0.0;
              float hi = uRmax;
              if (rt > fwdR(hi)) miss = true;
              for (int i = 0; i < 20; i++) {
                float mid = 0.5 * (lo + hi);
                if (fwdR(mid) < rt) lo = mid; else hi = mid;
              }
              float ru = 0.5 * (lo + hi);
              s = rd > 1e-5 ? ru / rd : 1.0 / uZoom;
            }
            vec2 uvS = 0.5 + (vUv - 0.5) * s;
            vec2 uvT = 0.5 + (uvS - 0.5) / uS;
            vec3 col = vec3(0.0);
            if (!miss && all(greaterThanEqual(uvT, vec2(0.0))) && all(lessThanEqual(uvT, vec2(1.0)))) {
              col = texture2D(tScene, uvT).rgb;
            }
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              // Razor-straight rectilinear reference grid in screen space
              vec2 gq = q * 2.5;
              vec2 gd = abs(fract(gq + 0.5) - 0.5) / max(fwidth(gq), vec2(1e-4));
              float line = 1.0 - clamp(min(gd.x, gd.y) - 0.5, 0.0, 1.0);
              vec2 cd = abs(q) / max(fwidth(q), vec2(1e-4));
              float cross = 1.0 - clamp(min(cd.x, cd.y) - 1.0, 0.0, 1.0);
              vec2 ed = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-4));
              float frame = 1.0 - clamp(min(ed.x, ed.y) - 3.0, 0.0, 1.0);
              float a = clamp(line * 0.8 + cross * 0.6 + frame * 0.9, 0.0, 1.0);
              gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.1, 0.95, 1.0), a);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(Math.ceil(pw * 1.2), Math.ceil(ph * 1.2));
      };
      disposePost = () => {
        sceneRT.dispose();
        lensMat.dispose();
        fsq.dispose();
      };

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      autoOrbit = false;
      const camPos = new THREE.Vector3(0, 1.7, 6.5);
      placeCamera = () => {
        const yaw = THREE.MathUtils.clamp(-(orbit.theta - 0.65) * 0.35, -0.8, 0.8);
        const pitch = THREE.MathUtils.clamp((orbit.phi - 1.08) * 0.7, -0.35, 0.5);
        camera.position.copy(camPos);
        camera.lookAt(
          camPos.x + Math.sin(yaw) * Math.cos(pitch),
          camPos.y + Math.sin(pitch),
          camPos.z - Math.cos(yaw) * Math.cos(pitch)
        );
      };

      const model = (k1: number, r: number) => {
        const r2 = r * r;
        return 1 + k1 * r2 + K2_COUPLE * k1 * r2 * r2;
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const k1 = p.k1 ?? -0.35;
        const a = Math.abs(k1);
        let rmax = 1.2;
        if (k1 < -1e-4) {
          const x = (-3 * a + Math.sqrt(9 * a * a + 4 * 0.6 * a)) / (2 * 0.6 * a);
          rmax = Math.min(1.2, Math.sqrt(x));
        }
        lensMat.uniforms.uK1.value = k1;
        lensMat.uniforms.uK2.value = k1 * K2_COUPLE;
        lensMat.uniforms.uZoom.value = p.zoom ?? 1.05;
        lensMat.uniforms.uOn.value = on ? 1 : 0;
        lensMat.uniforms.uXray.value = xOn ? 1 : 0;
        lensMat.uniforms.uAspect.value = camera.aspect;
        lensMat.uniforms.uRmax.value = rmax;
        // Render the pinhole view slightly wider than the display frame
        camera.fov = (2 * Math.atan(Math.tan((BASE_FOV * Math.PI) / 360) * RT_OVERSCAN) * 180) / Math.PI;
        camera.updateProjectionMatrix();
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsq.run(lensMat, null);
      };

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const k1 = on ? (p.k1 ?? -0.35) : 0;
        const asp = camera.aspect > 0 ? camera.aspect : 1.6;
        const D = Math.hypot(asp, 1);
        const hr = RC / D;
        const bow = Math.abs(model(k1, hr) - model(k1, RC)) * 100;
        const profile = k1 < -0.005 ? 'BARREL' : k1 > 0.005 ? 'PINCUSHION' : 'RECTILINEAR';
        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            [`${profile} · k1 ${k1.toFixed(2)}`, `cyan = ideal straight grid · corner bow ${bow.toFixed(1)}%`],
            '#22d3ee'
          );
        }
        return `Radial k1 ${k1.toFixed(2)}${on ? '' : ' (lens off)'} · Lens Profile ${profile} · Corner Bow ${bow.toFixed(1)}%`;
      };
    } else if (conceptId === 'alpha-testing-vs-alpha-blending') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x08080d);
      floorGrid.visible = false;
      hemi.intensity = 0.9;
      keyLight.intensity = 2.4;
      keyLight.position.set(4, 9, 3);

      // ---- Procedural leaf / lattice alpha texture (soft gradients so the cutoff slider sweeps the silhouette) ----
      const TEX = 512;
      const alphaCanvas = document.createElement('canvas');
      alphaCanvas.width = TEX;
      alphaCanvas.height = TEX;
      {
        const cx = alphaCanvas.getContext('2d');
        if (cx) {
          const img = cx.createImageData(TEX, TEX);
          const ss = (a: number, b: number, x: number) => {
            const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
            return t * t * (3 - 2 * t);
          };
          for (let py = 0; py < TEX; py++) {
            for (let px = 0; px < TEX; px++) {
              const u = (px / (TEX - 1)) * 2 - 1;
              const v = 1 - (py / (TEX - 1)) * 2;
              // Arched window: signed distance to the outline (positive inside)
              const sd = v < 0.2 ? Math.min(0.92 - Math.abs(u), v + 0.96) : 0.92 - Math.hypot(u, (v - 0.2) / 0.76) * 1.0;
              let a = 0;
              if (sd > 0) {
                const frameA = ss(0.0, 0.035, sd) * (1 - ss(0.085, 0.13, sd));
                const lu = Math.abs((u + v) * 3.4 + 0.5 - Math.floor((u + v) * 3.4 + 0.5) - 0.5);
                const lv = Math.abs((u - v) * 3.4 + 0.5 - Math.floor((u - v) * 3.4 + 0.5) - 0.5);
                const lattice = (1 - ss(0.05, 0.16, Math.min(lu, lv))) * ss(0.1, 0.16, sd);
                const hw = Math.abs(v) < 0.68 ? 0.34 * Math.pow(1 - (v * v) / 0.4624, 0.8) : 0;
                const leaf = ss(0, 0.09, hw - Math.abs(u));
                const rib = 1 - ss(0.008, 0.03, Math.abs(u));
                const side = 1 - ss(0.01, 0.035, Math.abs(Math.abs(u) - Math.abs(v + 0.1) * 0.55));
                const leafA = leaf * (1 - 0.6 * Math.max(rib, side * 0.8));
                a = Math.max(frameA, lattice * 0.9, leafA);
              }
              const i = (py * TEX + px) * 4;
              const shade = 0.72 + 0.28 * ((v + 1) / 2);
              img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * shade);
              img.data[i + 3] = Math.round(255 * a);
            }
          }
          cx.putImageData(img, 0, 0);
        }
      }
      const alphaTex = new THREE.CanvasTexture(alphaCanvas);
      alphaTex.colorSpace = THREE.SRGBColorSpace;
      alphaTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 3.7, 0.3, 64),
        new THREE.MeshStandardMaterial({ color: 0x191923, roughness: 0.85, metalness: 0.05 })
      );
      plinth.position.y = -0.15;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const PANEL_COLORS = [0x34d399, 0x22d3ee, 0xa78bfa, 0xf472b6, 0xfbbf24, 0xfb7185];
      const panelGeo = new THREE.PlaneGeometry(3.0, 3.6);
      const blendMats = PANEL_COLORS.map(
        (c) =>
          new THREE.MeshStandardMaterial({
            map: alphaTex,
            color: c,
            roughness: 0.55,
            metalness: 0.05,
            emissive: c,
            emissiveIntensity: 0.12,
            side: THREE.DoubleSide,
            transparent: true,
            depthWrite: false,
          })
      );
      const testMats = PANEL_COLORS.map(
        (c) =>
          new THREE.MeshStandardMaterial({
            map: alphaTex,
            color: c,
            roughness: 0.55,
            metalness: 0.05,
            emissive: c,
            emissiveIntensity: 0.12,
            side: THREE.DoubleSide,
            transparent: false,
            depthWrite: true,
            alphaTest: 0.5,
          })
      );
      // X-Ray masks: green = fragments that survive the test and WRITE depth; additive amber→red = stacked overdraw
      const xrayWriteMat = new THREE.MeshBasicMaterial({
        map: alphaTex,
        color: new THREE.Color(0.1, 1.0, 0.35),
        side: THREE.DoubleSide,
        alphaTest: 0.5,
        depthWrite: true,
        toneMapped: false,
      });
      const xrayOverdrawMat = new THREE.MeshBasicMaterial({
        map: alphaTex,
        color: new THREE.Color(0.5, 0.17, 0.03),
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });

      const panels: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(panelGeo, blendMats[i]);
        const ry = (i * Math.PI) / 6;
        m.rotation.y = ry;
        // Offset each panel along its own normal so object centres differ → three's per-object sort flips mid-orbit
        const off = (i % 2 === 0 ? -1 : 1) * (0.25 + 0.1 * (i % 3));
        m.position.set(Math.cos(ry) * off, 1.95, -Math.sin(ry) * off);
        m.userData.baseRy = ry;
        m.receiveShadow = true;
        scene.add(m);
        panels.push(m);
      }

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      disposeExtra = () => {
        blendMats.forEach((m) => m.dispose());
        testMats.forEach((m) => m.dispose());
        xrayWriteMat.dispose();
        xrayOverdrawMat.dispose();
        alphaTex.dispose();
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const cutoff = p.cutoff ?? 0.5;
        const opacity = p.opacity ?? 0.75;
        xrayWriteMat.alphaTest = cutoff;
        xrayWriteMat.opacity = opacity;
        xrayOverdrawMat.opacity = opacity;
        for (let i = 0; i < 6; i++) {
          const tm = testMats[i];
          tm.alphaTest = cutoff;
          tm.opacity = opacity;
          blendMats[i].opacity = opacity;
          const m = panels[i];
          m.material = xOn ? (on ? xrayWriteMat : xrayOverdrawMat) : on ? tm : blendMats[i];
          m.castShadow = on;
          m.rotation.y = (m.userData.baseRy as number) + Math.sin(t * 0.45 + i * 1.3) * 0.12;
        }
        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            on
              ? ['DEPTH WRITES', 'green = z-buffer write · 1 layer / px · no sorting']
              : ['BLENDED OVERDRAW', 'amber → red = stacked fragments · depthWrite OFF'],
            on ? '#4ade80' : '#fb923c'
          );
        }
        return `Mode ${on ? 'ALPHA TEST CUTOUT' : 'ALPHA BLEND'} · Depth Write ${on ? 'ON' : 'OFF'} · Cutoff ${cutoff.toFixed(2)}${
          on ? '' : ' (unused)'
        } · Opacity ${opacity.toFixed(2)}`;
      };
    } else if (conceptId === 'sheen') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x07070b);
      floorGrid.visible = false;
      hemi.intensity = 0.2;
      keyLight.color.set(0xffd2a0);
      keyLight.intensity = 2.6;
      keyLight.position.set(4.5, 5.5, 4.0);
      // Cool grazing rim light from behind: this is what lets the Charlie lobe light up the silhouette edges
      const rimLight = new THREE.DirectionalLight(0x78a8ff, 6.0);
      rimLight.position.set(-4.5, 2.2, -6.0);
      scene.add(rimLight);

      // ---- Procedural micro-weave (warp/weft checker with fibre noise) used as bump + roughness map ----
      const WEAVE = 128;
      const THREADS = 8;
      const weaveTex = (rx: number, ry: number) => {
        const tx = makeDataTexture(
          WEAVE,
          WEAVE,
          (i, j, out) => {
            const u = i / WEAVE;
            const v = j / WEAVE;
            const cu = Math.floor(u * THREADS);
            const cv = Math.floor(v * THREADS);
            const warp = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * THREADS);
            const weft = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * THREADS);
            const h0 = (cu + cv) % 2 === 0 ? warp : weft;
            const n = tileNoise(u * 32, v * 32, 32);
            const h = 0.62 + 0.3 * h0 + 0.08 * n;
            out[0] = out[1] = out[2] = h * 255;
          },
          THREE.RepeatWrapping
        );
        tx.repeat.set(rx, ry);
        return tx;
      };

      const sheenCol = new THREE.Color(0xffc690);
      const mkVelvet = (color: number, rx: number, ry: number) => {
        const tex = weaveTex(rx, ry);
        return new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.92,
          metalness: 0,
          bumpMap: tex,
          bumpScale: 0.9,
          roughnessMap: tex,
          sheen: 1,
          sheenRoughness: 0.35,
          sheenColor: sheenCol,
          envMapIntensity: 0.35,
        });
      };
      const wineMat = mkVelvet(0x5c1030, 28, 4);
      const pillowMat = mkVelvet(0x5c1030, 5, 5);
      const bustMat = mkVelvet(0x0f4540, 12, 4);
      const sphereMat = mkVelvet(0x5c1030, 8, 5);
      const clayMat = new THREE.MeshPhysicalMaterial({
        color: 0x5c1030,
        roughness: 0.9,
        metalness: 0,
        sheen: 0,
        envMapIntensity: 0.35,
      });
      const velvetMats = [wineMat, pillowMat, bustMat, sphereMat];

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(6.2, 6.4, 0.3, 64),
        new THREE.MeshStandardMaterial({ color: 0x15151c, roughness: 0.85, metalness: 0.05 })
      );
      plinth.position.y = -0.15;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const velvetMeshes: THREE.Mesh[] = [];
      const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, velvet: boolean) => {
        const m = new THREE.Mesh(geo, mat);
        m.userData.base = mat;
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        if (velvet) velvetMeshes.push(m);
        return m;
      };

      const knot = addMesh(new THREE.TorusKnotGeometry(0.85, 0.32, 220, 40, 2, 3), wineMat, true);
      knot.position.set(-0.4, 1.95, -0.7);

      // Plump cushion: rounded box with a gentle central bulge
      const pillowGeo = new RoundedBoxGeometry(2.0, 0.62, 1.5, 8, 0.28);
      {
        const pa = pillowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pa.count; i++) {
          const x = pa.getX(i);
          const y = pa.getY(i);
          const z = pa.getZ(i);
          const rx = x / 1.0;
          const rz = z / 0.75;
          const bulge = 0.16 * Math.max(0, 1 - rx * rx) * Math.max(0, 1 - rz * rz) * Math.sign(y);
          pa.setY(i, y + bulge);
        }
        pa.needsUpdate = true;
      }
      const pillow = addMesh(pillowGeo, pillowMat, true);
      pillow.position.set(-3.0, 0.4, 1.0);
      pillow.rotation.y = 0.5;

      // Woven cloth mannequin bust (lathe torso + neck + head)
      const bust = new THREE.Group();
      scene.add(bust);
      const torsoPts = [
        [0.0, 0.0],
        [1.05, 0.0],
        [1.1, 0.12],
        [1.02, 0.65],
        [0.88, 1.2],
        [0.6, 1.5],
        [0.34, 1.68],
        [0.27, 2.05],
        [0.0, 2.08],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 48), bustMat);
      torso.scale.set(1, 1, 0.62);
      torso.castShadow = true;
      torso.receiveShadow = true;
      bust.add(torso);
      torso.userData.base = bustMat;
      velvetMeshes.push(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 40, 28), bustMat);
      head.scale.set(0.88, 1.12, 0.95);
      head.position.set(0, 2.5, 0.02);
      head.castShadow = true;
      head.receiveShadow = true;
      bust.add(head);
      head.userData.base = bustMat;
      velvetMeshes.push(head);
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.0, 0.18, 40),
        new THREE.MeshStandardMaterial({ color: 0x1c1c26, roughness: 0.5, metalness: 0.4 })
      );
      stand.position.y = 0.09;
      stand.receiveShadow = true;
      bust.add(stand);
      bust.position.set(3.1, 0.1, -0.2);
      bust.rotation.y = -0.7;

      // Matte clay reference (always sheen = 0) vs velvet sphere
      const clay = addMesh(new THREE.SphereGeometry(0.7, 64, 40), clayMat, false);
      clay.position.set(-0.95, 0.7, 2.8);
      const velvetBall = addMesh(new THREE.SphereGeometry(0.7, 64, 40), sphereMat, true);
      velvetBall.position.set(0.95, 0.7, 2.8);

      // ---- X-Ray: isolated Charlie grazing-angle sheen lobe (Neubelt visibility) ----
      const xrayUniforms = {
        uKeyDir: { value: new THREE.Vector3() },
        uRimDir: { value: new THREE.Vector3() },
        uStrength: { value: 1 },
        uRough: { value: 0.35 },
        uKeyI: { value: 0.8 },
        uRimI: { value: 2.0 },
      };
      const xrayMat = new THREE.ShaderMaterial({
        uniforms: xrayUniforms,
        toneMapped: false,
        vertexShader: `
          varying vec3 vN;
          varying vec3 vP;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vP = wp.xyz;
            vN = normalize(mat3(transpose(inverse(modelMatrix))) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uKeyDir;
          uniform vec3 uRimDir;
          uniform float uStrength;
          uniform float uRough;
          uniform float uKeyI;
          uniform float uRimI;
          varying vec3 vN;
          varying vec3 vP;
          const float PI_ = 3.14159265;
          // Charlie (inverted-Gaussian) microfibre distribution
          float dCharlie(float r, float NoH) {
            float a = r * r;
            float inv = 1.0 / a;
            float s2 = max(1.0 - NoH * NoH, 0.0078125);
            return (2.0 + inv) * pow(s2, inv * 0.5) / (2.0 * PI_);
          }
          float lobe(vec3 N, vec3 V, vec3 L, float r) {
            float NoL = max(dot(N, L), 0.0);
            float NoV = max(dot(N, V), 1e-3);
            vec3 H = normalize(L + V);
            float NoH = clamp(dot(N, H), 0.0, 1.0);
            float vis = 1.0 / (4.0 * (NoL + NoV - NoL * NoV));
            return dCharlie(r, NoH) * vis * NoL;
          }
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vP);
            float s = (lobe(N, V, uKeyDir, uRough) * uKeyI + lobe(N, V, uRimDir, uRough) * uRimI) * uStrength;
            float t = 1.0 - exp(-s * 0.9);
            vec3 lo = vec3(0.02, 0.0, 0.05);
            vec3 mid = vec3(0.9, 0.15, 0.5);
            vec3 hi = vec3(1.0, 0.86, 0.5);
            vec3 c = t < 0.5 ? mix(lo, mid, t * 2.0) : mix(mid, hi, (t - 0.5) * 2.0);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }
        `,
      });
      const xrayMatteMat = xrayMat.clone();
      xrayMatteMat.uniforms.uStrength.value = 0;

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      disposeExtra = () => {
        xrayMat.dispose();
        xrayMatteMat.dispose();
        // Base materials may be detached from the meshes while X-Ray is on
        velvetMats.forEach(disposeMaterial);
        disposeMaterial(clayMat);
      };

      const keyDir = new THREE.Vector3();
      const rimDir = new THREE.Vector3();
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const strength = on ? (p.sheen ?? 1) : 0;
        const rough = p.sheenRoughness ?? 0.35;
        for (const m of velvetMats) {
          m.sheen = strength;
          m.sheenRoughness = rough;
        }
        keyDir.copy(keyLight.position).normalize();
        rimDir.copy(rimLight.position).normalize();
        for (const u of [xrayMat.uniforms, xrayMatteMat.uniforms]) {
          u.uKeyDir.value.copy(keyDir);
          u.uRimDir.value.copy(rimDir);
          u.uRough.value = rough;
        }
        xrayMat.uniforms.uStrength.value = strength;
        for (const m of velvetMeshes) m.material = xOn ? xrayMat : (m.userData.base as THREE.Material);
        clay.material = xOn ? xrayMatteMat : clayMat;
        knot.rotation.y = t * 0.35;
        knot.rotation.x = Math.sin(t * 0.3) * 0.2;
        bust.rotation.y = -0.7 + Math.sin(t * 0.25) * 0.12;
        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            ['CHARLIE SHEEN LOBE', 'black = no backscatter · gold = grazing microfibre'],
            '#f9a8d4'
          );
        }
        return `Sheen ${strength.toFixed(2)}${on ? '' : ' (off)'} · Sheen Roughness ${rough.toFixed(2)}${on ? '' : ' (unused)'} · Surface ${
          on && strength > 0 ? 'Velvet Microfiber' : 'Matte Clay'
        }`;
      };
    }
 else if (conceptId === 'triplanar-mapping') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x0a0c12);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      keyLight.castShadow = false;

      // ---- Small 3D value-noise helpers (for sculpting the cliff geometry) ----
      const h3 = (x: number, y: number, z: number) => {
        let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
      };
      const vn3 = (x: number, y: number, z: number) => {
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        const z0 = Math.floor(z);
        const fx = x - x0;
        const fy = y - y0;
        const fz = z - z0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const sz = fz * fz * (3 - 2 * fz);
        const l = (a: number, b: number, t: number) => a + (b - a) * t;
        return l(
          l(l(h3(x0, y0, z0), h3(x0 + 1, y0, z0), sx), l(h3(x0, y0 + 1, z0), h3(x0 + 1, y0 + 1, z0), sx), sy),
          l(l(h3(x0, y0, z0 + 1), h3(x0 + 1, y0, z0 + 1), sx), l(h3(x0, y0 + 1, z0 + 1), h3(x0 + 1, y0 + 1, z0 + 1), sx), sy),
          sz
        );
      };
      const fbm3 = (x: number, y: number, z: number) => {
        let a = 0.5;
        let f = 1;
        let s = 0;
        let n = 0;
        for (let o = 0; o < 4; o++) {
          s += a * vn3(x * f, y * f, z * f);
          n += a;
          a *= 0.5;
          f *= 2.03;
        }
        return s / n;
      };

      /** Shared-vertex parametric surface (optionally wrapped in u) so computeVertexNormals has no seams. */
      const buildGrid = (
        nu: number,
        nv: number,
        wrapU: boolean,
        fn: (u: number, v: number, out: THREE.Vector3) => void
      ) => {
        const cols = wrapU ? nu : nu + 1;
        const rows = nv + 1;
        const pos = new Float32Array(cols * rows * 3);
        const tmp = new THREE.Vector3();
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            fn(i / nu, j / nv, tmp);
            const o = (j * cols + i) * 3;
            pos[o] = tmp.x;
            pos[o + 1] = tmp.y;
            pos[o + 2] = tmp.z;
          }
        }
        const idx: number[] = [];
        for (let j = 0; j < nv; j++) {
          for (let i = 0; i < nu; i++) {
            const a = j * cols + i;
            const b = j * cols + ((i + 1) % cols);
            const c = (j + 1) * cols + i;
            const d = (j + 1) * cols + ((i + 1) % cols);
            idx.push(a, c, b, b, c, d);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        g.computeBoundingSphere();
        return g;
      };
      const ss = (a: number, b: number, x: number) => sstepJS(a, b, x);

      // ---- Craggy monolith: steep walls, sawtooth ledges and a big overhanging lip ----
      const MONO_H = 6.4;
      const monolithGeo = buildGrid(160, 200, true, (u, v, out) => {
        const th = u * Math.PI * 2;
        const c = Math.cos(th);
        const s = Math.sin(th);
        const y = v * MONO_H - 0.7;
        const n = fbm3(c * 1.4 + 4, y * 0.5, s * 1.4);
        const k = y * 1.1;
        const f = k - Math.floor(k);
        let r = 1.75 + 0.9 * (n - 0.5);
        r += 0.22 * ss(0.0, 0.85, f) * (1 - ss(0.0, 5.5, y) * 0.3); // ledge lips
        r += 0.7 * ss(3.2, 4.4, y) * (1 - ss(4.9, 5.8, y)) * (0.5 + 0.5 * Math.cos(th - 0.9)); // overhang bulge
        const dome = v > 0.86 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.86) / 0.14, 2))) : 1;
        r *= dome;
        out.set(-1.7 + r * c, y, -0.8 + r * s);
      });

      // ---- Rock arch (swept tube along a half circle with lumpy cross-section) ----
      const ARCH_R = 2.3;
      const archRot = 0.55;
      const archGeo = buildGrid(72, 120, true, (u, v, out) => {
        const phi = u * Math.PI * 2;
        const a = v * Math.PI;
        const lump = 1 + 0.55 * (fbm3(Math.cos(phi) * 1.2 + v * 6, Math.sin(phi) * 1.2, v * 4 + 9) - 0.5);
        const rr = (ARCH_R + 0.85 * Math.cos(phi) * lump) ;
        const lx = rr * Math.cos(a);
        const ly = rr * Math.sin(a) - 0.3;
        const lz = 1.05 * Math.sin(phi) * lump;
        const ca = Math.cos(archRot);
        const sa = Math.sin(archRot);
        out.set(3.6 + lx * ca + lz * sa, ly, 1.2 - lx * sa + lz * ca);
      });

      // ---- Gentle rolling ground + boulders ----
      const groundGeo = buildGrid(110, 110, false, (u, v, out) => {
        const x = (u - 0.5) * 24;
        const z = (v - 0.5) * 24;
        out.set(x, (fbm3(x * 0.35, 0, z * 0.35) - 0.5) * 0.5, z);
      });
      const boulderGeo = (cx: number, cz: number, rad: number, seed: number) =>
        buildGrid(48, 36, true, (u, v, out) => {
          const th = u * Math.PI * 2;
          const ph = v * Math.PI;
          const dx = Math.sin(ph) * Math.cos(th);
          const dy = Math.cos(ph);
          const dz = Math.sin(ph) * Math.sin(th);
          const r = rad * (1 + 0.5 * (fbm3(dx * 1.8 + seed, dy * 1.8, dz * 1.8) - 0.5)) * (1 + 0.1 * Math.sin(dy * 9 + seed));
          out.set(cx + dx * r, Math.max(-0.2, dy * r * 0.8 + rad * 0.15), cz + dz * r);
        });

      // ---- Procedural stratified rock texture: R = strata tone, G = moss noise, B = crack ridge ----
      const TEXN = 256;
      const rockTex = makeDataTexture(
        TEXN,
        TEXN,
        (i, j, out) => {
          const u = i / TEXN;
          const v = j / TEXN;
          const warp = tileNoise(u * 4, v * 4, 4) * 1.6;
          const layer = Math.floor(v * 14 + warp);
          const lv = hash21(((layer % 14) + 14) % 14, 7);
          const band = 0.5 + 0.5 * Math.sin((v + warp * 0.07) * Math.PI * 2 * 7);
          const grain = tileNoise(u * 16, v * 16, 16) * 0.6 + tileNoise(u * 40, v * 40, 40) * 0.4;
          const tone = 0.5 * lv + 0.22 * band + 0.28 * grain;
          const ridgeN = tileNoise(u * 8, v * 3, 8) * 0.65 + tileNoise(u * 20, v * 8, 20) * 0.35;
          const crack = Math.pow(1 - Math.abs(2 * ridgeN - 1), 14);
          const moss = tileNoise(u * 10, v * 10, 10) * 0.6 + tileNoise(u * 24, v * 24, 24) * 0.4;
          out[0] = tone * 255;
          out[1] = moss * 255;
          out[2] = crack * 255;
        },
        THREE.RepeatWrapping
      );

      const triUniforms = {
        tRock: { value: rockTex },
        uSharp: { value: 5 },
        uTile: { value: 1.4 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uKeyDir: { value: new THREE.Vector3(0.55, 0.75, 0.45).normalize() },
      };
      const triMat = new THREE.ShaderMaterial({
        uniforms: triUniforms,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec3 vWP;
          varying vec3 vWN;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWP = wp.xyz;
            vWN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D tRock;
          uniform float uSharp;
          uniform float uTile;
          uniform float uOn;
          uniform float uXray;
          uniform vec3 uKeyDir;
          varying vec3 vWP;
          varying vec3 vWN;
          void main() {
            vec3 N = normalize(vWN);
            if (!gl_FrontFacing) N = -N;
            // Axis blend weights: w = |N|^k, normalised. OFF = naive single top-down XZ projection.
            vec3 w = vec3(0.0, 1.0, 0.0);
            if (uOn > 0.5) {
              w = pow(abs(N), vec3(uSharp));
              w /= (w.x + w.y + w.z);
            }
            float s = 0.34 * uTile;
            vec3 tx = texture2D(tRock, vWP.zy * s).rgb; // X axis -> YZ plane
            vec3 ty = texture2D(tRock, vWP.xz * s).rgb; // Y axis -> XZ plane
            vec3 tz = texture2D(tRock, vWP.xy * s).rgb; // Z axis -> XY plane
            vec3 t = tx * w.x + ty * w.y + tz * w.z;

            vec3 rockA = vec3(0.17, 0.15, 0.15);
            vec3 rockB = vec3(0.66, 0.59, 0.5);
            vec3 rock = mix(rockA, rockB, smoothstep(0.12, 0.85, t.r));
            rock *= mix(vec3(1.0, 0.9, 0.8), vec3(0.85, 0.93, 1.0), t.g);
            rock *= 1.0 - 0.6 * smoothstep(0.4, 0.9, t.b);
            float moss = smoothstep(0.5, 0.85, N.y * 0.8 + (t.g - 0.5) * 0.9);
            vec3 mossC = mix(vec3(0.05, 0.12, 0.04), vec3(0.17, 0.28, 0.09), t.g);
            vec3 alb = mix(rock, mossC, moss);

            float ndl = max(dot(N, uKeyDir), 0.0);
            vec3 sky = mix(vec3(0.07, 0.06, 0.06), vec3(0.26, 0.32, 0.44), N.y * 0.5 + 0.5);
            vec3 V = normalize(cameraPosition - vWP);
            float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.1;
            float ao = mix(0.5, 1.0, smoothstep(0.0, 1.4, vWP.y));
            vec3 col = alb * (vec3(1.0, 0.92, 0.8) * ndl * 1.1 + sky) * ao + rim * vec3(0.5, 0.6, 0.8);

            vec3 outc = col;
            if (uXray > 0.5) outc = w * (0.35 + 0.65 * ndl) * 1.15;
            gl_FragColor = vec4(outc, 1.0);
            if (uXray < 0.5) {
              #include <tonemapping_fragment>
            }
            #include <colorspace_fragment>
          }
        `,
      });

      const addRock = (g: THREE.BufferGeometry) => {
        const m = new THREE.Mesh(g, triMat);
        scene.add(m);
        return m;
      };
      addRock(groundGeo);
      addRock(monolithGeo);
      addRock(archGeo);
      addRock(boulderGeo(-4.6, 2.4, 0.9, 3));
      addRock(boulderGeo(0.4, 3.9, 0.7, 11));
      addRock(boulderGeo(5.8, -2.6, 1.1, 21));

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const k = p.sharpness ?? 5;
        const tile = p.tiling ?? 1.4;
        triUniforms.uSharp.value = k;
        triUniforms.uTile.value = tile;
        triUniforms.uOn.value = on ? 1 : 0;
        triUniforms.uXray.value = xOn ? 1 : 0;
        const la = 0.55 + Math.sin(t * 0.12) * 0.5;
        triUniforms.uKeyDir.value.set(Math.cos(la) * 0.75, 0.7, Math.sin(la) * 0.75).normalize();
        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            on
              ? ['AXIS BLEND WEIGHTS', 'R = X (YZ) · G = Y (XZ) · B = Z (XY)']
              : ['SINGLE-AXIS PROJECTION', 'pure green = every pixel samples top-down XZ'],
            on ? '#f9a8d4' : '#4ade80'
          );
        }
        return `Blend Sharpness ${k.toFixed(1)}${on ? '' : ' (unused)'} · Projections ${
          on ? '3-Axis Triplanar' : '1-Axis Stretched'
        } · UV Seams 0`;
      };
    }
 else if (conceptId === 'rain-rain-streaks-splashes') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x04060b);
      floorGrid.visible = false;
      hemi.color.set(0x5a78b8);
      hemi.groundColor.set(0x080a10);
      hemi.intensity = 0.35;
      keyLight.visible = false;
      keyLight.castShadow = false;

      const LAMP = new THREE.Vector3(3.4, 4.6, -1.2);
      const NEON_A = new THREE.Vector3(0, 3.2, -10.0);
      const NEON_B = new THREE.Vector3(7.5, 2.8, -10.0);
      const SHELTER = { minX: -7.5, minZ: -3.0, maxX: -2.5, maxZ: 3.0, roofY: 3.4 };
      const RIPN = 80;
      const MAXD = 900;
      const MAXS = 360;
      const RIP_LIFE = 1.4;
      const SPEED = 15;
      const BOUND = 10;

      // ---- Courtyard props ----
      const concrete = new THREE.MeshStandardMaterial({ color: 0x15171d, roughness: 0.9, metalness: 0.05 });
      const wallGeo = new THREE.BoxGeometry(21.2, 7, 0.4);
      const wallDefs: Array<[number, number, number, number]> = [
        [0, -10.4, 0, 0],
        [0, 10.4, 0, Math.PI],
        [-10.4, 0, 0, Math.PI / 2],
        [10.4, 0, 0, -Math.PI / 2],
      ];
      for (const [x, z, , ry] of wallDefs) {
        const w = new THREE.Mesh(wallGeo, concrete);
        w.position.set(x, 3.5, z);
        w.rotation.y = ry;
        scene.add(w);
      }

      // Streetlamp
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x20232b, roughness: 0.5, metalness: 0.6 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 4.6, 12), poleMat);
      pole.position.set(LAMP.x, 2.3, LAMP.z);
      scene.add(pole);
      const lampHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 20, 14),
        new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(5, 3.6, 1.9), toneMapped: false })
      );
      lampHead.position.copy(LAMP);
      scene.add(lampHead);
      const lampGlow = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 20, 14),
        new THREE.MeshBasicMaterial({
          color: 0xff9a40,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      );
      lampGlow.position.copy(LAMP);
      scene.add(lampGlow);
      const lampLight = new THREE.PointLight(0xffb870, 90, 30, 2);
      lampLight.position.copy(LAMP);
      scene.add(lampLight);

      // Shelter overhang with posts + warm under-roof strip
      const roofW = SHELTER.maxX - SHELTER.minX;
      const roofD = SHELTER.maxZ - SHELTER.minZ;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.2, roofD), concrete);
      roof.position.set((SHELTER.minX + SHELTER.maxX) / 2, SHELTER.roofY - 0.1, (SHELTER.minZ + SHELTER.maxZ) / 2);
      scene.add(roof);
      const postGeo = new THREE.CylinderGeometry(0.1, 0.1, SHELTER.roofY - 0.2, 10);
      for (const px of [SHELTER.maxX - 0.15, SHELTER.minX + 0.15]) {
        for (const pz of [SHELTER.minZ + 0.2, SHELTER.maxZ - 0.2]) {
          const post = new THREE.Mesh(postGeo, poleMat);
          post.position.set(px, (SHELTER.roofY - 0.2) / 2, pz);
          scene.add(post);
        }
      }
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(roofW - 0.6, 0.05, 0.12),
        new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3, 2.2, 1.2), toneMapped: false })
      );
      strip.position.set(roof.position.x, SHELTER.roofY - 0.22, 0);
      scene.add(strip);
      const shelterLight = new THREE.PointLight(0xffc27a, 7, 9, 2);
      shelterLight.position.set(roof.position.x, SHELTER.roofY - 0.5, 0);
      scene.add(shelterLight);

      // Neon signs on the back wall
      const neonCyan = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.3, 2.4, 3.0), toneMapped: false });
      const neonPink = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.0, 0.4, 1.6), toneMapped: false });
      const barGeo = new THREE.BoxGeometry(1, 1, 1);
      const frame = (cx: number, cy: number, w: number, h: number, mat: THREE.Material) => {
        const t = 0.09;
        const parts: Array<[number, number, number, number]> = [
          [cx, cy + h / 2, w, t],
          [cx, cy - h / 2, w, t],
          [cx - w / 2, cy, t, h],
          [cx + w / 2, cy, t, h],
        ];
        for (const [x, y, sx, sy] of parts) {
          const b = new THREE.Mesh(barGeo, mat);
          b.position.set(x, y, -10.1);
          b.scale.set(sx, sy, 0.09);
          scene.add(b);
        }
      };
      frame(NEON_A.x, NEON_A.y, 4.2, 1.6, neonCyan);
      const slash = new THREE.Mesh(barGeo, neonCyan);
      slash.position.set(NEON_A.x, NEON_A.y, -10.1);
      slash.scale.set(2.8, 0.07, 0.09);
      scene.add(slash);
      const neonBar = new THREE.Mesh(barGeo, neonPink);
      neonBar.position.set(NEON_B.x, NEON_B.y, -10.1);
      neonBar.scale.set(0.14, 3.6, 0.1);
      scene.add(neonBar);
      const neonLightA = new THREE.PointLight(0x30d0ff, 22, 16, 2);
      neonLightA.position.set(NEON_A.x, NEON_A.y, -8.8);
      scene.add(neonLightA);
      const neonLightB = new THREE.PointLight(0xff3c9a, 14, 14, 2);
      neonLightB.position.set(NEON_B.x, NEON_B.y, -8.8);
      scene.add(neonLightB);

      // ---- Wet stone ground: procedural slabs, puddle mask, ripple wavefield, analytic lamp/neon reflections ----
      const ripUniform = Array.from({ length: RIPN }, () => new THREE.Vector4(0, 0, 0, 0));
      const groundUniforms = {
        uWet: { value: 1 },
        uXray: { value: 0 },
        uRip: { value: ripUniform },
        uLamp: { value: LAMP.clone() },
        uNeonA: { value: NEON_A.clone() },
        uNeonB: { value: NEON_B.clone() },
        uShelter: { value: new THREE.Vector4(SHELTER.minX, SHELTER.minZ, SHELTER.maxX, SHELTER.maxZ) },
      };
      const groundMat = new THREE.ShaderMaterial({
        uniforms: groundUniforms,
        vertexShader: `
          varying vec3 vWP;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWP = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          #define RIPN ${RIPN}
          uniform float uWet;
          uniform float uXray;
          uniform vec4 uRip[RIPN];
          uniform vec3 uLamp;
          uniform vec3 uNeonA;
          uniform vec3 uNeonB;
          uniform vec4 uShelter;
          varying vec3 vWP;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          float fbm(vec2 p) {
            float a = 0.5;
            float s = 0.0;
            for (int i = 0; i < 4; i++) {
              s += a * vnoise(p);
              p *= 2.03;
              a *= 0.5;
            }
            return s / 0.9375;
          }
          vec3 pointLight(vec3 P, vec3 N, vec3 Lp, vec3 col, float k) {
            vec3 d = Lp - P;
            float d2 = dot(d, d);
            return col * max(dot(N, normalize(d)), 0.0) * k / (d2 + 1.0);
          }
          void main() {
            vec2 p = vWP.xz;
            // Stone slabs with grout
            vec2 sp = p / 2.0;
            vec2 cell = floor(sp);
            vec2 f = fract(sp);
            vec2 gd = min(f, 1.0 - f);
            float slab = smoothstep(0.0, 0.025, min(gd.x, gd.y));
            float tone = hash(cell);
            vec3 stone = mix(vec3(0.075, 0.075, 0.085), vec3(0.16, 0.155, 0.16), tone) * (0.75 + 0.5 * fbm(p * 3.0));
            stone *= mix(0.35, 1.0, slab);

            vec2 sh = step(uShelter.xy, p) * step(p, uShelter.zw);
            float inShelter = sh.x * sh.y;
            float wetMask = uWet * (1.0 - inShelter);
            float pn = fbm(p * 0.42 + 3.0);
            float puddle = smoothstep(0.46, 0.56, pn) * wetMask;

            // Ripple wavefield: expanding rings perturb the water normal
            vec2 grad = vec2(0.0);
            float ringAcc = 0.0;
            for (int i = 0; i < RIPN; i++) {
              vec4 r = uRip[i];
              if (r.w <= 0.0) continue;
              float a = r.z / r.w;
              if (a >= 1.0) continue;
              vec2 dv = p - r.xy;
              float d = length(dv);
              if (d > 2.4) continue;
              float rad = r.z * 1.15 + 0.03;
              float fade = (1.0 - a) * (1.0 - a);
              for (int k = 0; k < 2; k++) {
                float rr = k == 0 ? rad : rad * 0.62;
                float amp = k == 0 ? 1.0 : 0.55;
                float w = d - rr;
                float env = exp(-w * w * 70.0) * fade * amp;
                float kk = 30.0;
                grad += (dv / max(d, 1e-4)) * cos(kk * w) * kk * env * 0.0032;
                ringAcc += env * (0.5 + 0.5 * cos(kk * w));
              }
            }
            float rippleScale = wetMask * (0.4 + 0.6 * puddle);
            grad *= rippleScale;
            vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
            vec3 V = normalize(cameraPosition - vWP);
            vec3 R = reflect(-V, N);

            // Diffuse (wet stone is darker); roof shades the lamp
            vec3 alb = stone * (1.0 - 0.55 * wetMask);
            vec3 lampShade = vec3(1.0 - 0.75 * inShelter);
            vec3 diff = pointLight(vWP, N, uLamp, vec3(1.0, 0.72, 0.42), 95.0) * lampShade;
            diff += pointLight(vWP, N, uNeonA, vec3(0.2, 0.8, 1.0), 22.0);
            diff += pointLight(vWP, N, uNeonB, vec3(1.0, 0.25, 0.6), 14.0);
            diff += vec3(0.55, 0.38, 0.2) * inShelter * 0.06;
            diff += vec3(0.012, 0.016, 0.026);
            vec3 col = alb * diff;

            // Analytic reflections of the lamp + neons off the wet film / puddles
            float NoV = max(dot(N, V), 0.0);
            float fres = mix(0.05, 0.5, pow(1.0 - NoV, 5.0)) + 0.1 * puddle;
            float sharp = mix(90.0, 700.0, puddle);
            vec3 Ll = normalize(uLamp - vWP);
            vec3 La = normalize(uNeonA - vWP);
            vec3 Lb = normalize(uNeonB - vWP);
            vec3 refl = vec3(0.0);
            refl += vec3(1.0, 0.75, 0.45) * (pow(max(dot(R, Ll), 0.0), sharp) * 14.0 + pow(max(dot(R, Ll), 0.0), 14.0) * 0.6);
            refl += vec3(0.25, 0.85, 1.0) * (pow(max(dot(R, La), 0.0), sharp * 0.3) * 3.5 + pow(max(dot(R, La), 0.0), 6.0) * 0.4);
            refl += vec3(1.0, 0.3, 0.65) * (pow(max(dot(R, Lb), 0.0), sharp * 0.3) * 2.5 + pow(max(dot(R, Lb), 0.0), 6.0) * 0.3);
            refl += vec3(0.02, 0.03, 0.05) + vec3(0.03, 0.05, 0.09) * smoothstep(-0.2, 0.8, R.y);
            col += refl * fres * (puddle * 1.1 + wetMask * 0.45);
            col += vec3(0.55, 0.72, 0.95) * ringAcc * wetMask * 0.12;

            col *= 1.0 - smoothstep(8.5, 11.0, length(p));

            if (uXray > 0.5) {
              float grid = (1.0 - slab) * 0.05;
              vec3 xr = vec3(0.01, 0.02, 0.045) + vec3(grid);
              xr += vec3(0.0, 0.95, 1.0) * clamp(ringAcc, 0.0, 1.5) * 0.9;
              xr += vec3(0.8, 0.45, 0.1) * inShelter * 0.12;
              col = xr;
            }
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(21, 21), groundMat);
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);

      // ---- Rain streaks: velocity-aligned instanced slivers (one draw call) ----
      const dropMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dropMat, MAXD);
      drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      drops.frustumCulled = false;
      const dropCol = new THREE.Color();
      for (let i = 0; i < MAXD; i++) drops.setColorAt(i, dropCol.set(0xffffff));
      scene.add(drops);
      const dPos = new Float32Array(MAXD * 3);
      const dSpd = new Float32Array(MAXD);
      for (let i = 0; i < MAXD; i++) {
        dPos[i * 3] = (Math.random() * 2 - 1) * BOUND;
        dPos[i * 3 + 1] = Math.random() * 11;
        dPos[i * 3 + 2] = (Math.random() * 2 - 1) * BOUND;
        dSpd[i] = 0.85 + Math.random() * 0.3;
      }

      // ---- Splash droplets: short ballistic particles ----
      const sPos = new Float32Array(MAXS * 3);
      const sVel = new Float32Array(MAXS * 3);
      const sLife = new Float32Array(MAXS);
      const sCol = new Float32Array(MAXS * 3);
      const sMax = new Float32Array(MAXS);
      for (let i = 0; i < MAXS; i++) sPos[i * 3 + 1] = -5;
      const splashGeo = new THREE.BufferGeometry();
      splashGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      splashGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
      const splashMat = new THREE.PointsMaterial({
        size: 0.075,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const splashes = new THREE.Points(splashGeo, splashMat);
      splashes.frustumCulled = false;
      scene.add(splashes);
      let sCursor = 0;
      let ripCursor = 0;

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      const up = new THREE.Vector3(0, 1, 0);
      const vel = new THREE.Vector3();
      const dirN = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      const mtx = new THREE.Matrix4();
      const cA = new THREE.Color();
      const warm = new THREE.Color(1.0, 0.72, 0.42);
      const cool = new THREE.Color(0.55, 0.72, 1.0);
      const orange = new THREE.Color(1.0, 0.5, 0.12);
      let wetCur = 1;

      const spawnSplash = (x: number, z: number, withRipple: boolean) => {
        if (withRipple) {
          ripUniform[ripCursor].set(x, z, 0, RIP_LIFE * (0.8 + Math.random() * 0.4));
          ripCursor = (ripCursor + 1) % RIPN;
        }
        for (let k = 0; k < 3; k++) {
          const i = sCursor;
          sCursor = (sCursor + 1) % MAXS;
          const ang = Math.random() * Math.PI * 2;
          const out = 0.4 + Math.random() * 0.8;
          sPos[i * 3] = x;
          sPos[i * 3 + 1] = 0.02;
          sPos[i * 3 + 2] = z;
          sVel[i * 3] = Math.cos(ang) * out;
          sVel[i * 3 + 1] = 1.6 + Math.random() * 1.6;
          sVel[i * 3 + 2] = Math.sin(ang) * out;
          sMax[i] = 0.35 + Math.random() * 0.25;
          sLife[i] = sMax[i];
        }
      };

      disposeExtra = () => {
        // Mesh geometry/materials are freed by disposeObject; instance buffers need an explicit dispose
        drops.dispose();
      };

      updateScene = (t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const intensity = (p.intensity ?? 80) / 100;
        const slant = p.slant ?? 0.25;
        wetCur += ((on ? 1 : 0) - wetCur) * (1 - Math.exp(-5 * dt));
        groundUniforms.uWet.value = wetCur;
        groundUniforms.uXray.value = xOn ? 1 : 0;
        lampGlow.scale.setScalar(1 + Math.sin(t * 3.1) * 0.03);

        const nActive = on ? Math.round(MAXD * intensity) : 0;
        drops.visible = on;
        splashes.visible = on;

        vel.set(slant * 9, -SPEED, slant * 3);
        const speed = vel.length();
        dirN.copy(vel).divideScalar(speed);
        quat.setFromUnitVectors(up, dirN);
        const len = speed * 0.045 * (xOn ? 1.7 : 1);
        const thick = xOn ? 0.024 : 0.012;
        dropMat.opacity = xOn ? 0.9 : 0.6;

        let ripActive = 0;
        for (const r of ripUniform) {
          if (r.w <= 0) continue;
          r.z += dt;
          if (r.z >= r.w) r.set(0, 0, 0, 0);
          else ripActive += 1;
        }

        if (on) {
          drops.count = nActive;
          for (let i = 0; i < nActive; i++) {
            const b = i * 3;
            const k = dSpd[i];
            dPos[b] += vel.x * dt * k;
            dPos[b + 1] += vel.y * dt * k;
            dPos[b + 2] += vel.z * dt * k;
            let x = dPos[b];
            let y = dPos[b + 1];
            let z = dPos[b + 2];
            let respawn = false;
            if (y <= 0) {
              respawn = true;
              if (Math.abs(x) < BOUND && Math.abs(z) < BOUND) {
                if (i % 20 === 0) spawnSplash(x, z, true);
                else if (i % 6 === 0) spawnSplash(x, z, false);
              }
            } else if (
              y < SHELTER.roofY &&
              x > SHELTER.minX &&
              x < SHELTER.maxX &&
              z > SHELTER.minZ &&
              z < SHELTER.maxZ
            ) {
              respawn = true; // blocked by the overhang
            } else if (Math.abs(x) > BOUND + 1 || Math.abs(z) > BOUND + 1) {
              respawn = true;
            }
            if (respawn) {
              x = (Math.random() * 2 - 1) * (BOUND + 1) - slant * 6;
              y = 10.5 + Math.random() * 1.5;
              z = (Math.random() * 2 - 1) * (BOUND + 1);
              dPos[b] = x;
              dPos[b + 1] = y;
              dPos[b + 2] = z;
            }
            pos.set(x, y, z);
            scl.set(thick, len, thick);
            mtx.compose(pos, quat, scl);
            drops.setMatrixAt(i, mtx);
            // Streaks catch the lamp light: brightest near the lamp, cool blue-white elsewhere
            const dx = x - LAMP.x;
            const dy = y - LAMP.y;
            const dz = z - LAMP.z;
            const glow = 1 / (1 + 0.09 * (dx * dx + dy * dy + dz * dz));
            if (xOn) cA.copy(orange).multiplyScalar(0.7 + glow);
            else cA.copy(cool).lerp(warm, Math.min(1, glow * 1.6)).multiplyScalar(0.3 + 1.7 * glow);
            drops.setColorAt(i, cA);
          }
          drops.instanceMatrix.needsUpdate = true;
          if (drops.instanceColor) drops.instanceColor.needsUpdate = true;
        }

        // Splash droplets (ballistic, gravity 9.8, fade with life)
        for (let i = 0; i < MAXS; i++) {
          if (sLife[i] <= 0) {
            sCol[i * 3] = sCol[i * 3 + 1] = sCol[i * 3 + 2] = 0;
            continue;
          }
          sLife[i] -= dt;
          sVel[i * 3 + 1] -= 9.8 * dt;
          sPos[i * 3] += sVel[i * 3] * dt;
          sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
          sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
          if (sPos[i * 3 + 1] < 0 || sLife[i] <= 0) {
            sLife[i] = 0;
            sPos[i * 3 + 1] = -5;
            sCol[i * 3] = sCol[i * 3 + 1] = sCol[i * 3 + 2] = 0;
            continue;
          }
          const a = sLife[i] / sMax[i];
          if (xOn) {
            sCol[i * 3] = 1.0 * a;
            sCol[i * 3 + 1] = 0.6 * a;
            sCol[i * 3 + 2] = 0.15 * a;
          } else {
            sCol[i * 3] = 0.7 * a;
            sCol[i * 3 + 1] = 0.85 * a;
            sCol[i * 3 + 2] = 1.0 * a;
          }
        }
        (splashGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (splashGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            ['RIPPLE WAVEFIELD', 'cyan rings = ripple height · orange = streak velocity'],
            '#38bdf8'
          );
        }
        return `Active Streaks ${nActive} · Active Ripples ${on ? ripActive : 0} · Surface ${on ? 'Wet Puddles' : 'Dry'}`;
      };
    }
 else if (conceptId === 'halation') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x020204);
      floorGrid.visible = false;
      hemi.color.set(0x4a5478);
      hemi.groundColor.set(0x08080c);
      hemi.intensity = 0.7;
      keyLight.visible = false;
      keyLight.castShadow = false;

      const hdr = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);

      // ---- Dark architectural backdrop ----
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x2b2d3a, roughness: 0.85, metalness: 0.05 });
      const facade = new THREE.Mesh(new THREE.BoxGeometry(34, 15, 0.6), stoneMat);
      facade.position.set(0, 7.5, -3.3);
      scene.add(facade);
      const street = new THREE.Mesh(
        new THREE.PlaneGeometry(44, 30),
        new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.55, metalness: 0.0 })
      );
      street.rotation.x = -Math.PI / 2;
      street.position.set(0, 0, 4);
      scene.add(street);
      const colGeo = new THREE.BoxGeometry(0.9, 10, 0.9);
      for (let i = -3; i <= 3; i++) {
        if (Math.abs(i) < 2) continue; // keep the marquee & neon zone clear
        const c = new THREE.Mesh(colGeo, stoneMat);
        c.position.set(i * 4.4, 5, -2.3);
        scene.add(c);
      }
      const keyFill = new THREE.PointLight(0xffd7a0, 70, 30, 2);
      keyFill.position.set(0, 5, 4);
      scene.add(keyFill);

      // ---- Cinema marquee: dark box ringed with HDR gold bulbs + warm sign panel ----
      const MW = 9;
      const MH = 2.8;
      const MY = 6.6;
      const marquee = new THREE.Mesh(
        new THREE.BoxGeometry(MW, MH, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.6, metalness: 0.3 })
      );
      marquee.position.set(0, MY, -2.4);
      scene.add(marquee);
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(MW - 1.4, MH - 1.2),
        new THREE.MeshBasicMaterial({ color: hdr(1.9, 1.55, 1.05), toneMapped: false })
      );
      panel.position.set(0, MY, -2.08);
      scene.add(panel);
      const barMat = new THREE.MeshBasicMaterial({ color: 0x0a0807 });
      for (let i = 0; i < 7; i++) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(0.16, MH - 1.5), barMat);
        b.position.set(-2.6 + i * 0.87, MY, -2.07);
        scene.add(b);
      }
      const bulbPts: Array<[number, number]> = [];
      for (let x = -MW / 2 + 0.3; x <= MW / 2 - 0.29; x += 0.55) {
        bulbPts.push([x, MY + MH / 2 - 0.2], [x, MY - MH / 2 + 0.2]);
      }
      for (let y = MY - MH / 2 + 0.75; y < MY + MH / 2 - 0.5; y += 0.55) {
        bulbPts.push([-MW / 2 + 0.2, y], [MW / 2 - 0.2, y]);
      }
      const bulbs = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.13, 14, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
        bulbPts.length
      );
      const bm = new THREE.Matrix4();
      bulbPts.forEach(([x, y], i) => {
        bm.makeTranslation(x, y, -2.05);
        bulbs.setMatrixAt(i, bm);
        bulbs.setColorAt(i, hdr(7, 5.4, 3.0));
      });
      bulbs.instanceMatrix.needsUpdate = true;
      scene.add(bulbs);

      // ---- Neon signs ----
      const cyanMat = new THREE.MeshBasicMaterial({ color: hdr(0.4, 3.4, 4.0), toneMapped: false });
      const pinkMat = new THREE.MeshBasicMaterial({ color: hdr(4.2, 0.5, 2.2), toneMapped: false });
      const amberMat = new THREE.MeshBasicMaterial({ color: hdr(4.4, 1.9, 0.3), toneMapped: false });
      const iceMat = new THREE.MeshBasicMaterial({ color: hdr(2.4, 3.2, 4.2), toneMapped: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.065, 12, 72), cyanMat);
      ring.position.set(-9, 4.4, -2.7);
      scene.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 12, 56), pinkMat);
      ring2.position.set(-9, 4.4, -2.7);
      scene.add(ring2);
      const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
      const arrow = new THREE.Group();
      addBeam(arrow, new THREE.Vector3(-1.3, 0, 0), new THREE.Vector3(1.3, 0, 0), 0.055, pinkMat, beamGeo);
      addBeam(arrow, new THREE.Vector3(0.55, 0.75, 0), new THREE.Vector3(1.4, 0, 0), 0.055, pinkMat, beamGeo);
      addBeam(arrow, new THREE.Vector3(0.55, -0.75, 0), new THREE.Vector3(1.4, 0, 0), 0.055, pinkMat, beamGeo);
      arrow.position.set(9, 4.2, -2.7);
      scene.add(arrow);
      const tubeGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 8);
      const tube = (x: number, y: number, h: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(tubeGeo, mat);
        m.position.set(x, y, -2.7);
        m.scale.set(1, h, 1);
        scene.add(m);
      };
      tube(-4.9, 3.6, 3.6, amberMat);
      tube(4.9, 3.6, 3.6, iceMat);
      tube(-5.1, 3.6, 3.6, amberMat);

      // ---- Windows (dim HDR lamps straddling the threshold) ----
      const winGeo = new THREE.PlaneGeometry(0.55, 0.85);
      const winPts: Array<[number, number]> = [];
      for (let col = -7; col <= 7; col++) {
        for (let row = 0; row < 3; row++) {
          const x = col * 1.9;
          const y = 1.4 + row * 1.5;
          if (Math.abs(x) < 4.8 && y > 5) continue;
          winPts.push([x, y]);
        }
      }
      const windows = new THREE.InstancedMesh(winGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), winPts.length);
      winPts.forEach(([x, y], i) => {
        bm.makeTranslation(x, y, -2.98);
        windows.setMatrixAt(i, bm);
        const lvl = hash21(i * 7 + 3, 11);
        windows.setColorAt(i, lvl > 0.42 ? hdr(0.4 + lvl * 1.6, 0.3 + lvl * 1.1, 0.16 + lvl * 0.55) : hdr(0.02, 0.02, 0.03));
      });
      windows.instanceMatrix.needsUpdate = true;
      scene.add(windows);

      // Street lamps in the foreground
      const lampHeadMat = new THREE.MeshBasicMaterial({ color: hdr(9, 7, 4), toneMapped: false });
      const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1a1b22, roughness: 0.5, metalness: 0.6 });
      for (const lx of [-6.2, 6.2]) {
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5.2, 10), lampPoleMat);
        pl.position.set(lx, 2.6, 2.2);
        scene.add(pl);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), lampHeadMat);
        head.position.set(lx, 5.3, 2.2);
        scene.add(head);
      }

      // ---- HDR post chain: scene RT → threshold → blur pyramid → red-orange tint → composite ----
      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const LEVELS = 4;
      const lvA: THREE.WebGLRenderTarget[] = [];
      const lvB: THREE.WebGLRenderTarget[] = [];
      for (let l = 0; l < LEVELS; l++) {
        lvA.push(makePostRT(2, 2));
        lvB.push(makePostRT(2, 2));
      }
      const lvSize: Array<[number, number]> = Array.from({ length: LEVELS }, () => [2, 2]);

      const extractMat = makePostMaterial(
        { tScene: { value: sceneRT.texture }, uThreshold: { value: 1.1 }, uTexel: { value: new THREE.Vector2(1, 1) } },
        `
          uniform sampler2D tScene;
          uniform float uThreshold;
          uniform vec2 uTexel;
          varying vec2 vUv;
          vec3 hi(vec3 c) {
            c = min(c, vec3(14.0));
            float m = max(c.r, max(c.g, c.b));
            return c * max(m - uThreshold, 0.0) / max(m, 1e-4);
          }
          void main() {
            vec2 o = uTexel * 0.5;
            vec3 s = hi(texture2D(tScene, vUv + vec2(-o.x, -o.y)).rgb)
                   + hi(texture2D(tScene, vUv + vec2( o.x, -o.y)).rgb)
                   + hi(texture2D(tScene, vUv + vec2(-o.x,  o.y)).rgb)
                   + hi(texture2D(tScene, vUv + vec2( o.x,  o.y)).rgb);
            gl_FragColor = vec4(s * 0.25, 1.0);
          }
        `
      );
      const downMat = makePostMaterial(
        { tIn: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2(1, 1) } },
        `
          uniform sampler2D tIn;
          uniform vec2 uTexel;
          varying vec2 vUv;
          void main() {
            vec2 o = uTexel * 0.5;
            vec3 s = texture2D(tIn, vUv + vec2(-o.x, -o.y)).rgb
                   + texture2D(tIn, vUv + vec2( o.x, -o.y)).rgb
                   + texture2D(tIn, vUv + vec2(-o.x,  o.y)).rgb
                   + texture2D(tIn, vUv + vec2( o.x,  o.y)).rgb;
            gl_FragColor = vec4(s * 0.25, 1.0);
          }
        `
      );
      const blurMat = makePostMaterial(
        { tIn: { value: null as THREE.Texture | null }, uDir: { value: new THREE.Vector2(1, 0) } },
        `
          uniform sampler2D tIn;
          uniform vec2 uDir;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tIn, vUv).rgb * 0.2270270270;
            c += (texture2D(tIn, vUv + uDir * 1.3846153846).rgb + texture2D(tIn, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
            c += (texture2D(tIn, vUv + uDir * 3.2307692308).rgb + texture2D(tIn, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
            gl_FragColor = vec4(c, 1.0);
          }
        `
      );
      const compMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          tL0: { value: lvA[0].texture },
          tL1: { value: lvA[1].texture },
          tL2: { value: lvA[2].texture },
          tL3: { value: lvA[3].texture },
          uStrength: { value: 1.1 },
          uOn: { value: 1 },
          uXray: { value: 0 },
        },
        `
          uniform sampler2D tScene;
          uniform sampler2D tL0;
          uniform sampler2D tL1;
          uniform sampler2D tL2;
          uniform sampler2D tL3;
          uniform float uStrength;
          uniform float uOn;
          uniform float uXray;
          varying vec2 vUv;
          void main() {
            vec3 sc = texture2D(tScene, vUv).rgb;
            vec3 s = texture2D(tL0, vUv).rgb * 0.20 + texture2D(tL1, vUv).rgb * 0.35
                   + texture2D(tL2, vUv).rgb * 0.60 + texture2D(tL3, vUv).rgb * 0.90;
            // Light bounced off the film base re-exposes mostly the red layer: red-orange, wide, soft
            float lum = dot(s, vec3(0.3, 0.55, 0.15));
            vec3 halo = vec3(1.0, 0.22, 0.05) * lum * 2.0 * uStrength * uOn;
            vec3 col = uXray > 0.5 ? halo * 2.0 : sc + halo;
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(Math.max(1, Math.floor(pw)), Math.max(1, Math.floor(ph)));
        for (let l = 0; l < LEVELS; l++) {
          const w = Math.max(2, Math.ceil(pw / Math.pow(2, l + 1)));
          const h = Math.max(2, Math.ceil(ph / Math.pow(2, l + 1)));
          lvSize[l] = [w, h];
          lvA[l].setSize(w, h);
          lvB[l].setSize(w, h);
        }
      };
      disposePost = () => {
        sceneRT.dispose();
        lvA.forEach((r) => r.dispose());
        lvB.forEach((r) => r.dispose());
        extractMat.dispose();
        downMat.dispose();
        blurMat.dispose();
        compMat.dispose();
        fsq.dispose();
      };

      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(aspect - 1.05, 0.82, 0);
      };

      autoOrbit = false;
      const camTarget = new THREE.Vector3(0, 4.3, -2);
      placeCamera = () => {
        const yaw = THREE.MathUtils.clamp(orbit.theta - 0.65, -0.9, 0.9);
        const camY = THREE.MathUtils.clamp(2.6 + (1.08 - orbit.phi) * 4, 1.2, 6);
        camera.position.set(camTarget.x + Math.sin(yaw) * 14.5, camY, camTarget.z + Math.cos(yaw) * 14.5);
        camera.lookAt(camTarget);
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const strength = p.strength ?? 1.1;
        const thr = p.threshold ?? 1.1;
        const live = on && strength > 0;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        if (live) {
          extractMat.uniforms.uThreshold.value = thr;
          extractMat.uniforms.uTexel.value.set(1 / lvSize[0][0], 1 / lvSize[0][1]);
          fsq.run(extractMat, lvA[0]);
          for (let l = 0; l < LEVELS; l++) {
            if (l > 0) {
              downMat.uniforms.tIn.value = lvA[l - 1].texture;
              downMat.uniforms.uTexel.value.set(1 / lvSize[l - 1][0], 1 / lvSize[l - 1][1]);
              fsq.run(downMat, lvA[l]);
            }
            blurMat.uniforms.tIn.value = lvA[l].texture;
            blurMat.uniforms.uDir.value.set(1 / lvSize[l][0], 0);
            fsq.run(blurMat, lvB[l]);
            blurMat.uniforms.tIn.value = lvB[l].texture;
            blurMat.uniforms.uDir.value.set(0, 1 / lvSize[l][1]);
            fsq.run(blurMat, lvA[l]);
          }
        }
        compMat.uniforms.uStrength.value = strength;
        compMat.uniforms.uOn.value = live ? 1 : 0;
        compMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(compMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const strength = p.strength ?? 1.1;
        const thr = p.threshold ?? 1.1;
        // Marquee chase: bulbs twinkle slightly (still far above any threshold)
        for (let i = 0; i < bulbPts.length; i++) {
          const k = 0.88 + 0.12 * Math.sin(t * 2.4 - i * 0.55);
          bulbs.setColorAt(i, hdr(7 * k, 5.4 * k, 3.0 * k));
        }
        if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
        ring.rotation.z = t * 0.2;
        badge.mesh.visible = xOn;
        if (xOn) {
          badge.setText(
            ['HALATION SCATTER BUFFER', 'red-orange bleed only · scene hidden'],
            '#fb923c'
          );
        }
        return `Halation Gain ${strength.toFixed(2)}${on ? '' : ' (off)'} · Threshold ${thr.toFixed(2)}${on ? '' : ' (unused)'} · Stock ${
          on && strength > 0 ? '35mm Halation' : 'Digital Clean'
        }`;
      };

      disposeExtra = () => {
        bulbs.dispose();
        windows.dispose();
      };
    }
 else if (conceptId === 'silhouette-detail') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      const BG_LIT = new THREE.Color(0x0a0b11);
      const BG_SIL = new THREE.Color(0xf4f2ee);
      scene.background = BG_LIT;
      floorGrid.visible = false;
      hemi.color.set(0x606a88);
      hemi.groundColor.set(0x0a0a10);
      hemi.intensity = 0.14;
      keyLight.castShadow = false;
      keyLight.color.set(0xdfe6ff);
      keyLight.position.set(2.5, 5, 8);

      // Dramatic back/rim lights (strength follows the Rim Contrast slider)
      const rimA = new THREE.DirectionalLight(0xbfd8ff, 3);
      rimA.position.set(-6, 4, -6);
      scene.add(rimA);
      const rimB = new THREE.DirectionalLight(0xffb27a, 3);
      rimB.position.set(6, 3, -6);
      scene.add(rimB);

      // Radial backdrop glow that the rim light "separates" the hero from
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = 256;
      glowCanvas.height = 256;
      {
        const g = glowCanvas.getContext('2d');
        if (g) {
          const gr = g.createRadialGradient(128, 128, 6, 128, 128, 128);
          gr.addColorStop(0, '#59607e');
          gr.addColorStop(0.45, '#242838');
          gr.addColorStop(1, '#0a0b11');
          g.fillStyle = gr;
          g.fillRect(0, 0, 256, 256);
        }
      }
      const glowTex = new THREE.CanvasTexture(glowCanvas);
      glowTex.colorSpace = THREE.SRGBColorSpace;
      const backdropMat = new THREE.MeshBasicMaterial({ map: glowTex, toneMapped: false });
      const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), backdropMat);
      backdrop.position.set(-1.5, 4.5, -7);
      scene.add(backdrop);

      const plateMat = new THREE.MeshStandardMaterial({ color: 0x15161d, roughness: 0.6, metalness: 0.4 });
      const plateGeo = new THREE.CylinderGeometry(2.3, 2.5, 0.2, 48);
      const plates: THREE.Mesh[] = [];

      const steel = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.42, metalness: 0.6 });
      const accent = new THREE.MeshStandardMaterial({ color: 0xe0642b, roughness: 0.4, metalness: 0.3 });
      const boxGeos = new Map<string, THREE.BoxGeometry>();
      const box = (w: number, h: number, d: number) => {
        const key = `${w}|${h}|${d}`;
        let g = boxGeos.get(key);
        if (!g) {
          g = new THREE.BoxGeometry(w, h, d);
          boxGeos.set(key, g);
        }
        return g;
      };
      /** Chamfered armour plate: rectangle with cut corners, extruded. */
      const chamferPlate = (w: number, h: number, c: number, depth: number) => {
        const sh = new THREE.Shape();
        const x = w / 2;
        const y = h / 2;
        sh.moveTo(-x + c, -y);
        sh.lineTo(x - c, -y);
        sh.lineTo(x, -y + c);
        sh.lineTo(x, y - c * 0.4);
        sh.lineTo(x - c * 1.4, y);
        sh.lineTo(-x + c * 0.6, y);
        sh.lineTo(-x, y - c);
        sh.lineTo(-x, -y + c);
        sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
        g.translate(0, 0, -depth / 2);
        return g;
      };
      const fin = (() => {
        const sh = new THREE.Shape();
        sh.moveTo(-0.34, 0);
        sh.lineTo(0.34, 0);
        sh.lineTo(0.14, 1.2);
        sh.lineTo(-0.28, 1.65);
        sh.lineTo(-0.2, 0.7);
        sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false });
        g.translate(0, 0, -0.08);
        return g;
      })();
      const ownedGeos: THREE.BufferGeometry[] = [fin];

      type Piece = { mesh: THREE.Mesh; kind: 'base' | 'fill' | 'extra'; rank: number };
      const buildFigure = (hero: boolean) => {
        const root = new THREE.Group();
        const pieces: Piece[] = [];
        const add = (
          geo: THREE.BufferGeometry,
          mat: THREE.Material,
          kind: Piece['kind'],
          rank: number,
          px: number,
          py: number,
          pz: number,
          rx = 0,
          ry = 0,
          rz = 0
        ) => {
          if (!hero && kind === 'extra') return;
          const m = new THREE.Mesh(geo, mat);
          m.position.set(px, py, pz);
          m.rotation.set(rx, ry, rz);
          m.castShadow = false;
          root.add(m);
          pieces.push({ mesh: m, kind, rank });
        };
        // Primitive massing (always present)
        for (const sx of [-1, 1]) {
          add(box(0.75, 1.7, 0.9), steel, 'base', 0, sx * 0.75, 0.85, 0);
          add(box(0.62, 2.3, 0.7), steel, 'base', 0, sx * 1.78, 2.9, 0);
        }
        add(box(1.9, 0.65, 1.15), steel, 'base', 0, 0, 1.95, 0);
        add(box(2.1, 1.6, 1.3), steel, 'base', 0, 0, 3.3, 0);
        add(box(0.95, 0.85, 0.95), steel, 'base', 0, 0, 4.75, 0);
        // Filler blocks that merge the figure into one blob; negative space appears as they recede
        add(box(1.1, 0.5, 1.0), steel, 'fill', 0.05, 0, 4.2, 0);
        add(box(1.8, 0.6, 1.05), steel, 'fill', 0.2, 0, 2.37, 0);
        add(box(0.8, 1.55, 0.85), steel, 'fill', 0.3, 0, 0.9, 0);
        for (const sx of [-1, 1]) add(box(0.5, 1.9, 0.95), steel, 'fill', 0.15 + (sx > 0 ? 0.1 : 0), sx * 1.25, 3.0, 0);
        // Silhouette-defining secondary forms
        add(fin, accent, 'extra', 0.1, 0, 5.15, -0.1);
        add(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 14), steel, 'extra', 0.05, 0, 4.2, 0);
        const ant = new THREE.CylinderGeometry(0.03, 0.045, 1.9, 8);
        ownedGeos.push(ant);
        add(ant, steel, 'extra', 0.22, 0.4, 5.75, 0.1, 0, 0, -0.16);
        const tip = new THREE.SphereGeometry(0.1, 12, 8);
        ownedGeos.push(tip);
        add(tip, accent, 'extra', 0.22, 0.4 + 0.15, 6.7, 0.1);
        const paulL = chamferPlate(1.9, 1.1, 0.4, 1.25);
        const paulR = chamferPlate(1.15, 0.6, 0.25, 0.95);
        ownedGeos.push(paulL, paulR);
        add(paulL, accent, 'extra', 0.4, -1.85, 4.25, 0, 0, 0, 0.28);
        add(paulR, steel, 'extra', 0.5, 1.8, 4.0, 0, 0, 0, -0.12);
        const spike = new THREE.ConeGeometry(0.14, 0.75, 6);
        ownedGeos.push(spike);
        for (let i = 0; i < 3; i++) add(spike, accent, 'extra', 0.55, -2.3 + i * 0.45, 5.0 - i * 0.1, 0, 0, 0, 0.18 + i * 0.05);
        for (const sx of [-1, 1]) {
          add(new THREE.SphereGeometry(0.3, 14, 10), steel, 'extra', 0.15, sx * 1.4, 3.85, 0);
          add(box(0.7, 0.9, 0.12), steel, 'extra', 0.6, sx * 0.95, 1.6, 0.6, 0.5, 0, sx * -0.4);
          add(box(0.08, 0.9, 0.8), accent, 'extra', 0.7, sx * 1.2, 1.0, 0, 0, 0, sx * -0.12);
          add(box(1.0, 0.25, 1.15), steel, 'extra', 0.75, sx * 0.8, 0.13, 0.12);
        }
        add(box(0.5, 1.2, 0.12), steel, 'extra', 0.65, 0, 1.5, -0.7, -0.5, 0, 0);
        add(box(1.3, 1.0, 0.45), steel, 'extra', 0.35, 0, 3.5, -0.9);
        add(box(0.14, 1.2, 0.55), accent, 'extra', 0.8, -2.28, 1.8, 0, 0, 0, 0.16);
        const cannon = new THREE.CylinderGeometry(0.28, 0.28, 1.3, 14);
        ownedGeos.push(cannon);
        add(cannon, steel, 'extra', 0.78, 1.78, 2.0, 0.6, Math.PI / 2, 0, 0);
        add(box(0.9, 0.2, 0.1), accent, 'extra', 0.45, 0, 3.9, 0.7, 0, 0, 0);
        return { root, pieces };
      };

      const hero = buildFigure(true);
      hero.root.position.set(1.4, 0.2, 0);
      scene.add(hero.root);
      const refFig = buildFigure(false);
      refFig.root.position.set(-4.2, 0.2, 0);
      refFig.root.scale.setScalar(0.8);
      scene.add(refFig.root);
      for (const x of [1.4, -4.2]) {
        const pl = new THREE.Mesh(plateGeo, plateMat);
        pl.position.set(x, 0.1, 0);
        if (x < 0) pl.scale.setScalar(0.8);
        scene.add(pl);
        plates.push(pl);
      }

      const blackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      overlayScene = new THREE.Scene();
      const badge = createLabelSprite(1.9, 0.32);
      overlayScene.add(badge.mesh);
      layoutOverlay = (aspect) => {
        badge.mesh.position.set(-aspect + 1.05, 0.82, 0);
      };

      autoOrbit = false;
      const camTarget = new THREE.Vector3(-1.4, 3.5, 0);
      placeCamera = () => {
        const yaw = THREE.MathUtils.clamp(orbit.theta - 0.65, -1.1, 1.1);
        const camY = THREE.MathUtils.clamp(3.2 + (1.08 - orbit.phi) * 5, 1.2, 8);
        camera.position.set(camTarget.x + Math.sin(yaw) * 18, camY, camTarget.z + Math.cos(yaw) * 18);
        camera.lookAt(camTarget);
      };

      disposeExtra = () => {
        scene.overrideMaterial = null;
        blackMat.dispose();
        steel.dispose();
        accent.dispose();
        boxGeos.forEach((g) => g.dispose());
        ownedGeos.forEach((g) => g.dispose());
      };

      const ease = (x: number) => x * x * (3 - 2 * x);
      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const rim = p.rim ?? 1.4;
        const c = on ? (p.complexity ?? 100) / 100 : 0;
        rimA.intensity = 2.2 * rim;
        rimB.intensity = 2.0 * rim;
        keyLight.intensity = 0.55;
        backdropMat.color.setScalar(0.4 + 0.4 * rim);

        let revealed = 0;
        let nVar = 0;
        let gaps = 0;
        let gapTotal = 0;
        for (const pc of hero.pieces) {
          if (pc.kind === 'base') continue;
          const t = ease(THREE.MathUtils.clamp((c - pc.rank) / 0.2, 0, 1));
          const s = pc.kind === 'extra' ? t : 1 - t;
          pc.mesh.visible = s > 0.02;
          pc.mesh.scale.setScalar(Math.max(0.001, s));
          nVar += 1;
          revealed += pc.kind === 'extra' ? t : 1 - s;
          if (pc.kind === 'fill') {
            gapTotal += 1;
            if (s < 0.05) gaps += 1;
          }
        }
        for (const pc of refFig.pieces) pc.mesh.visible = true;

        scene.overrideMaterial = xOn ? blackMat : null;
        scene.background = xOn ? BG_SIL : BG_LIT;
        backdrop.visible = !xOn;
        for (const pl of plates) pl.visible = !xOn;

        badge.mesh.visible = xOn;
        if (xOn) badge.setText(['SILHOUETTE TEST', 'solid black on #F4F2EE · can you read it?'], '#c084fc');
        const readability = nVar > 0 ? Math.round((revealed / nVar) * 100) : 0;
        return `Profile Readability ${readability}% · Negative Space Gaps ${gaps}/${gapTotal} · Test Mode ${xOn ? 'SILHOUETTE' : 'LIT'}`;
      };
    } else if (conceptId === 'translucency-transmission') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.background = new THREE.Color(0x0b0b12);
      hemi.intensity = 0.5;
      keyLight.castShadow = false;
      keyLight.intensity = 1.8;
      keyLight.position.set(3, 7, 6);
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.3;
      autoOrbit = false;

      // High-contrast black & white checkered wall (1 m squares) — the perfect refraction probe
      const checkerTex = makeDataTexture(
        256,
        256,
        (i, j, out) => {
          const v = ((i >> 7) + (j >> 7)) & 1 ? 244 : 10;
          out[0] = out[1] = out[2] = v;
        },
        THREE.RepeatWrapping
      );
      checkerTex.colorSpace = THREE.SRGBColorSpace;
      checkerTex.repeat.set(13, 5);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), new THREE.MeshBasicMaterial({ map: checkerTex }));
      wall.position.set(0, 5, -5.2);
      scene.add(wall);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 16),
        new THREE.MeshStandardMaterial({ color: 0x181820, roughness: 0.35, metalness: 0.1 })
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      // Neon pillars directly behind each glass object (x = 0, ±3.4 line up with the glass)
      const neon = [0xff2d95, 0x00e5ff, 0xffc400, 0x7cff3a, 0xa855ff, 0xff5a1f, 0x00e5ff, 0xff2d95, 0xffc400];
      const pillarGeo = new THREE.CylinderGeometry(0.3, 0.3, 8, 20);
      for (let i = -4; i <= 4; i++) {
        const c = new THREE.Color(neon[i + 4]).multiplyScalar(1.7);
        const pillar = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({ color: c }));
        pillar.position.set(i * 1.7, 4, -4.4);
        scene.add(pillar);
      }

      const mkOn = (att: number, flat: boolean) =>
        new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          metalness: 0,
          roughness: 0.06,
          transmission: 1.0,
          ior: 1.52,
          thickness: 1.8,
          attenuationColor: new THREE.Color(att),
          attenuationDistance: 2.6,
          envMapIntensity: 1.6,
          flatShading: flat,
        });
      const mkOff = (flat: boolean) =>
        new THREE.MeshPhysicalMaterial({
          color: 0xdfe9f2,
          metalness: 0,
          roughness: 0.2,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
          envMapIntensity: 0.4,
          flatShading: flat,
        });
      const xrayUniforms = { uIor: { value: 1.52 }, uFlat: { value: 0 } };
      const makeXrayMat = (flat: number) =>
        new THREE.ShaderMaterial({
          uniforms: { uIor: xrayUniforms.uIor, uFlat: { value: flat } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
          vertexShader: `
            varying vec3 vN;
            varying vec3 vP;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vP = wp.xyz;
              vN = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform float uIor;
            uniform float uFlat;
            varying vec3 vN;
            varying vec3 vP;
            void main() {
              vec3 V = normalize(cameraPosition - vP);
              vec3 N = normalize(vN);
              if (uFlat > 0.5) N = normalize(cross(dFdx(vP), dFdy(vP)));
              if (dot(N, V) < 0.0) N = -N;
              float nv = clamp(dot(N, V), 0.0, 1.0);
              float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
              float F = f0 + (1.0 - f0) * pow(1.0 - nv, 5.0);
              vec3 I = -V;
              vec3 R = refract(I, N, 1.0 / uIor);
              float bend = acos(clamp(dot(I, R), -1.0, 1.0));
              float x = bend / 0.0873; // one contour ring per 5 degrees of bend
              float ring = 1.0 - smoothstep(0.0, 0.12, abs(fract(x + 0.5) - 0.5));
              if (uIor < 1.001) ring = 0.0;
              vec3 col = vec3(1.0, 0.3, 0.72) * F * 2.2 + vec3(0.15, 0.95, 1.0) * ring * 0.9;
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        });

      type GlassItem = { mesh: THREE.Mesh; on: THREE.MeshPhysicalMaterial; off: THREE.MeshPhysicalMaterial; extraRough: number; xray: THREE.Mesh };
      const items: GlassItem[] = [];
      const addGlass = (geo: THREE.BufferGeometry, x: number, y: number, att: number, flat: boolean, extraRough: number) => {
        const on = mkOn(att, flat);
        const off = mkOff(flat);
        const mesh = new THREE.Mesh(geo, on);
        mesh.position.set(x, y, 0.1);
        scene.add(mesh);
        const xray = new THREE.Mesh(geo, makeXrayMat(flat ? 1 : 0));
        xray.visible = false;
        mesh.add(xray);
        items.push({ mesh, on, off, extraRough, xray });
        return mesh;
      };
      const sphere = addGlass(new THREE.SphereGeometry(1.3, 64, 48), 0, 1.4, 0xbfe9ff, false, 0);
      const prismGeo = new THREE.CylinderGeometry(1.15, 1.15, 2.7, 3, 1);
      const prism = addGlass(prismGeo, -3.4, 1.45, 0xffd0ea, true, 0);
      const torus = addGlass(new THREE.TorusGeometry(1.0, 0.42, 48, 96), 3.4, 1.5, 0x7fe3b0, false, 0.12);

      disposeExtra = () => {
        for (const it of items) {
          it.on.dispose();
          it.off.dispose();
        }
      };

      let userDragged = false;
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const ior = p.ior ?? 1.52;
        const rough = p.roughness ?? 0.06;
        if (orbit.dragging) userDragged = true;
        if (!userDragged) orbit.theta = Math.PI / 2 + Math.sin(t * 0.3) * 0.38;
        for (const it of items) {
          it.mesh.material = on ? it.on : it.off;
          it.on.ior = ior;
          it.on.roughness = Math.min(0.6, rough + it.extraRough);
          it.off.roughness = Math.min(0.6, 0.2 + rough * 0.5);
          it.xray.visible = xOn;
        }
        xrayUniforms.uIor.value = on ? ior : 1.0;
        sphere.rotation.y = t * 0.2;
        prism.rotation.y = 0.5 + t * 0.5;
        torus.rotation.y = t * 0.45;
        torus.rotation.x = Math.sin(t * 0.5) * 0.25;
        return `IOR ${ior.toFixed(2)} · Roughness ${rough.toFixed(2)} · Shader ${on ? 'Physical Transmission' : 'Alpha Opacity'}`;
      };
    } else if (conceptId === 'texture-bombing-anti-tiling') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      const SKY_HEX = 0x8fa4b8;
      scene.background = new THREE.Color(SKY_HEX);
      hemi.intensity = 0.8;
      keyLight.castShadow = false;
      keyLight.position.set(8, 4.4, 3.5);
      keyLight.intensity = 2.4;
      camera.near = 0.2;
      camera.far = 400;
      camera.updateProjectionMatrix();
      orbit.phi = 1.4;

      const stone = makeStoneTextures(256);
      const sunDir = keyLight.position.clone().normalize();
      const uniforms = {
        tAlbedo: { value: stone.albedo },
        tNormal: { value: stone.normal },
        uBlend: { value: 1.0 },
        uDensity: { value: 7.0 },
        uOn: { value: 1.0 },
        uXray: { value: 0.0 },
        uAvg: { value: new THREE.Vector3(stone.avg.r, stone.avg.g, stone.avg.b) },
        uSun: { value: sunDir },
        uFogSrgb: { value: srgbVec(SKY_HEX) },
      };
      const floorMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 vW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D tAlbedo;
          uniform sampler2D tNormal;
          uniform float uBlend, uDensity, uOn, uXray;
          uniform vec3 uAvg, uSun, uFogSrgb;
          varying vec3 vW;
          const float CELL = 0.62; // Voronoi cells per texture tile

          vec2 hash22(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.xx + p3.yz) * p3.zy);
          }
          mat2 rot(float a) {
            float c = cos(a), s = sin(a);
            return mat2(c, s, -s, c);
          }

          void main() {
            vec2 uv = vW.xz * uDensity * 0.1;
            vec2 dx = dFdx(uv);
            vec2 dy = dFdy(uv);
            // Standard repeating tiling (what "OFF" renders)
            vec3 alb = texture2D(tAlbedo, uv).rgb;
            vec2 nxy = texture2D(tNormal, uv).xy * 2.0 - 1.0;

            float blend = uOn * uBlend;
            float f1 = 9.0, f2 = 9.0, ang1 = 0.0;
            if (blend > 0.001 || (uXray > 0.5 && uOn > 0.5)) {
              vec2 p = uv * CELL;
              vec2 ip = floor(p);
              vec3 sum = vec3(0.0);
              vec2 nsum = vec2(0.0);
              float wsum = 0.0, w2sum = 0.0;
              for (int j = -1; j <= 1; j++) {
                for (int i = -1; i <= 1; i++) {
                  vec2 g = ip + vec2(float(i), float(j));
                  vec2 pt = g + 0.15 + 0.7 * hash22(g);
                  float a = hash22(g + 17.31).x * 6.2831853;
                  vec2 off = hash22(g + 41.7) * 8.0;
                  mat2 R = rot(a);
                  vec2 d = p - pt;
                  float dist = length(d);
                  vec2 uvr = R * (d / CELL) + off;
                  vec3 c = textureGrad(tAlbedo, uvr, R * dx, R * dy).rgb;
                  vec2 n = textureGrad(tNormal, uvr, R * dx, R * dy).xy * 2.0 - 1.0;
                  n = n * R; // rotate the tangent-space gradient back into world orientation
                  float w = exp(-6.0 * dist * dist);
                  sum += w * c;
                  nsum += w * n;
                  wsum += w;
                  w2sum += w * w;
                  if (dist < f1) { f2 = f1; f1 = dist; ang1 = a; }
                  else if (dist < f2) { f2 = dist; }
                }
              }
              vec3 m = sum / wsum;
              float vp = sqrt(w2sum) / wsum; // variance-preserving normalisation
              vec3 bombed = max(uAvg + (m - uAvg) / vp, vec3(0.0));
              alb = mix(alb, bombed, blend);
              nxy = mix(nxy, nsum / wsum, blend);
            }

            vec3 V = normalize(cameraPosition - vW);
            nxy *= 1.5;
            float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.05));
            vec3 N = normalize(vec3(nxy.x, nz, nxy.y));
            float diff = max(dot(N, uSun), 0.0);
            vec3 Hv = normalize(uSun + V);
            float spec = pow(max(dot(N, Hv), 0.0), 40.0) * 0.1;
            vec3 col = alb * (vec3(0.34, 0.38, 0.46) * (0.55 + 0.45 * N.y) + vec3(1.0, 0.92, 0.78) * diff * 2.2) + spec;

            if (uXray > 0.5) {
              vec3 xr = alb * 0.4;
              if (uOn > 0.5 && blend > 0.001) {
                vec3 hue = 0.5 + 0.5 * cos(6.2831853 * (ang1 / 6.2831853 + vec3(0.0, 0.33, 0.67)));
                float line = 1.0 - smoothstep(0.0, 0.1, f2 - f1);
                xr = mix(xr, hue, 0.62);
                xr = mix(xr, vec3(1.0), line);
              } else {
                vec2 fu = fract(uv);
                float e = min(min(fu.x, 1.0 - fu.x), min(fu.y, 1.0 - fu.y));
                float line = 1.0 - smoothstep(0.0, 1.6 * max(fwidth(uv.x), fwidth(uv.y)) + 0.004, e);
                xr = mix(xr, vec3(1.0, 0.45, 0.05), line);
              }
              gl_FragColor = vec4(xr, 1.0);
            } else {
              gl_FragColor = vec4(col, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
            float fog = smoothstep(18.0, 130.0, length(vW - cameraPosition));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogSrgb, fog);
          }
        `,
      });
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), floorMat);
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);

      // Distant obelisks give the horizon scale
      const obeliskMat = new THREE.MeshStandardMaterial({ color: 0x6d6a66, roughness: 0.9, metalness: 0 });
      const obeliskGeo = new THREE.BoxGeometry(1, 1, 1);
      for (let i = 0; i < 8; i++) {
        const o = new THREE.Mesh(obeliskGeo, obeliskMat);
        const hgt = 3 + (i % 3) * 1.6;
        o.scale.set(1.2, hgt, 1.2);
        const ang = i * 0.8 + 0.3;
        const dist = 22 + (i % 4) * 9;
        o.position.set(Math.cos(ang) * dist, hgt / 2, Math.sin(ang) * dist);
        scene.add(o);
      }

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const blendPct = p.blend ?? 100;
        const density = p.density ?? 7;
        uniforms.uBlend.value = blendPct / 100;
        uniforms.uDensity.value = density;
        uniforms.uOn.value = on ? 1 : 0;
        uniforms.uXray.value = xOn ? 1 : 0;
        const eff = on ? blendPct : 0;
        const state = on && blendPct >= 90 ? 'ELIMINATED' : on && blendPct > 0 ? 'PARTIAL' : 'GRID TILING';
        return `Repetition ${state} · Blend ${eff.toFixed(0)}% · Tile Scale ${density.toFixed(0)}× (${(10 / density).toFixed(2)} m)`;
      };
    } else if (conceptId === 'wetness-puddles') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.environment = null;
      scene.background = new THREE.Color(0x05060b);
      hemi.intensity = 0.25;
      keyLight.castShadow = false;
      keyLight.intensity = 0;
      orbit.phi = 1.32;

      const WORLD = 24;
      const field = makeCobbleField(768, WORLD);
      const LAMP_R = 0.3;
      const lampDefs: Array<{ x: number; z: number; warm: boolean }> = [
        { x: -4.2, z: -2.6, warm: true },
        { x: 4.4, z: -2.2, warm: false },
        { x: -3.8, z: 3.8, warm: false },
        { x: 4.0, z: 3.6, warm: true },
      ];
      const LAMP_Y = 4.5;
      const WARM = new THREE.Vector3(1.0, 0.6, 0.26);
      const CYAN = new THREE.Vector3(0.2, 0.85, 1.0);
      const lampPos = lampDefs.map((l) => new THREE.Vector3(l.x, LAMP_Y, l.z));
      const lampCol = lampDefs.map((l) => (l.warm ? WARM : CYAN).clone().multiplyScalar(16));

      const uniforms = {
        tField: { value: field.tex },
        uWorld: { value: WORLD },
        uWater: { value: 0.48 },
        uPoro: { value: 0.8 },
        uOn: { value: 1.0 },
        uXray: { value: 0.0 },
        uTime: { value: 0 },
        uLampPos: { value: lampPos },
        uLampCol: { value: lampCol },
        uLampR: { value: LAMP_R },
      };
      const plazaMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 vW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D tField;
          uniform float uWorld, uWater, uPoro, uOn, uXray, uTime, uLampR;
          uniform vec3 uLampPos[4];
          uniform vec3 uLampCol[4];
          varying vec3 vW;
          const float HALO = 0.14;
          const float RELIEF = 0.45;

          vec4 fieldAt(vec2 xz) { return texture2D(tField, xz / uWorld + 0.5); }

          // Analytic mirror/glossy reflection of the spherical lamps (disc core + roughness-widened lobe)
          vec3 lampSpec(vec3 P, vec3 R, float rough) {
            vec3 s = vec3(0.0);
            float soft = rough * rough * 1.6 + 0.004;
            for (int i = 0; i < 4; i++) {
              vec3 C = uLampPos[i] - P;
              float t = dot(C, R);
              if (t > 0.0) {
                float dm = length(C - R * t);
                float ang = dm / t;
                float angR = uLampR / max(length(C), 0.01);
                float core = 1.0 - smoothstep(angR * 0.9, angR + soft, ang);
                float norm = (angR * angR) / (angR * angR + soft * soft);
                float halo = exp(-ang * ang / (angR * angR * 14.0 + soft * soft)) * 0.16;
                s += uLampCol[i] * (core * norm + halo * norm);
              }
            }
            return s;
          }

          void main() {
            vec2 xz = vW.xz;
            vec4 f = fieldAt(xz);
            float h = f.r;
            float e = uWorld / 768.0 * 1.5;
            float hx = fieldAt(xz + vec2(e, 0.0)).r - fieldAt(xz - vec2(e, 0.0)).r;
            float hz = fieldAt(xz + vec2(0.0, e)).r - fieldAt(xz - vec2(0.0, e)).r;
            vec3 Ns = normalize(vec3(-hx / (2.0 * e) * RELIEF, 1.0, -hz / (2.0 * e) * RELIEF));

            float depth = uWater - h;
            float puddle = smoothstep(0.0, 0.03, depth) * uOn;
            float wetMask = smoothstep(-HALO, 0.0, depth) * uOn;
            float damp = wetMask * (1.0 - puddle);

            if (uXray > 0.5) {
              vec3 x = vec3(0.045);
              x = mix(x, vec3(1.0, 0.62, 0.08) * 0.9, damp);
              float dd = clamp(depth / 0.25, 0.0, 1.0);
              x = mix(x, vec3(0.0, 0.85, 1.0) * (0.35 + 0.65 * dd), puddle);
              float fade = 1.0 - smoothstep(9.0, 12.0, length(xz));
              gl_FragColor = vec4(x * fade, 1.0);
              return;
            }

            // Albedo: flat bright dry stone, dark mortar, porosity darkening where wet
            float stoneAmt = smoothstep(0.02, 0.25, f.b);
            vec3 stoneCol = mix(vec3(0.34, 0.32, 0.30), vec3(0.6, 0.56, 0.5), f.g);
            vec3 albedo = mix(vec3(0.06, 0.058, 0.054), stoneCol, stoneAmt);
            float grain = fract(sin(dot(floor(xz * 60.0), vec2(12.9898, 78.233))) * 43758.5453);
            albedo *= 0.94 + 0.12 * grain;
            albedo *= 1.0 - uPoro * 0.7 * wetMask;

            float rough = mix(0.85, 0.42, wetMask);
            rough = mix(rough, 0.04, puddle);

            vec3 N = normalize(mix(Ns, vec3(0.0, 1.0, 0.0), puddle));
            N.xz += 0.012 * vec2(sin(xz.x * 9.0 + uTime * 1.3 + sin(xz.y * 7.0)), cos(xz.y * 8.0 - uTime * 1.1)) * puddle;
            N = normalize(N);

            vec3 V = normalize(cameraPosition - vW);
            vec3 diffuse = vec3(0.022, 0.026, 0.045);
            for (int i = 0; i < 4; i++) {
              vec3 Ld = uLampPos[i] - vW;
              float d2 = dot(Ld, Ld);
              vec3 L = Ld * inversesqrt(d2);
              diffuse += uLampCol[i] * 0.12 * max(dot(N, L), 0.0) / (d2 * 0.12 + 1.0);
            }
            float F0 = mix(0.04, 0.02, puddle);
            float F = F0 + (1.0 - F0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
            vec3 R = reflect(-V, N);
            vec3 sky = vec3(0.05, 0.065, 0.12) + vec3(0.12, 0.14, 0.22) * max(R.y, 0.0);
            vec3 col = albedo * diffuse * (1.0 - F) * (1.0 - puddle * 0.7);
            col += (lampSpec(vW, R, rough) + sky) * F;

            gl_FragColor = vec4(col * (1.0 - smoothstep(9.0, 12.0, length(xz))), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const plaza = new THREE.Mesh(new THREE.PlaneGeometry(WORLD + 6, WORLD + 6), plazaMat);
      plaza.rotation.x = -Math.PI / 2;
      scene.add(plaza);

      // Lamp posts with glowing warm / cyan globes
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1d26, roughness: 0.5, metalness: 0.6 });
      const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, LAMP_Y - 0.1, 12);
      const lampGeo = new THREE.SphereGeometry(LAMP_R, 24, 16);
      const lampLights: THREE.PointLight[] = [];
      lampDefs.forEach((l) => {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(l.x, (LAMP_Y - 0.1) / 2, l.z);
        scene.add(pole);
        const base = (l.warm ? WARM : CYAN).clone().multiplyScalar(3.2);
        const globe = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(base.x, base.y, base.z) }));
        globe.position.set(l.x, LAMP_Y, l.z);
        scene.add(globe);
        const pl = new THREE.PointLight(l.warm ? 0xff9a45 : 0x45d8ff, 14, 0, 2);
        pl.position.set(l.x, LAMP_Y - 0.4, l.z);
        scene.add(pl);
        lampLights.push(pl);
      });

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const wl = (p.waterLevel ?? 62) / 100;
        const por = (p.porosity ?? 80) / 100;
        const ls = wl * 0.78;
        uniforms.uWater.value = on ? ls : -1;
        uniforms.uPoro.value = por;
        uniforms.uOn.value = on ? 1 : 0;
        uniforms.uXray.value = propsRef.current.xray ? 1 : 0;
        uniforms.uTime.value = t;
        if (!on) return 'Water Level 0% (dry) · Puddle Coverage 0% · Surface Roughness 0.85';
        const cov = field.below(ls);
        const damp = Math.max(0, field.below(ls + 0.14) - cov);
        const dry = Math.max(0, 1 - cov - damp);
        const rough = cov * 0.04 + damp * 0.64 + dry * 0.85;
        return `Water Level ${(wl * 100).toFixed(0)}% · Puddle Coverage ${(cov * 100).toFixed(0)}% · Surface Roughness ${rough.toFixed(2)} avg`;
      };
    } else if (conceptId === 'contact-shadows') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.background = new THREE.Color(0x0d0d13);
      hemi.intensity = 0.7;
      keyLight.intensity = 3.4;
      keyLight.position.set(4.5, 6.2, 3.2);
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      // Deliberately realistic bias: enough to kill acne, enough to miss millimetre contact seams
      keyLight.shadow.bias = -0.0015;
      keyLight.shadow.normalBias = 0.05;
      camera.near = 0.3;
      camera.far = 40;
      camera.updateProjectionMatrix();
      orbit.phi = 1.05;

      const table = new THREE.Mesh(
        new THREE.BoxGeometry(14, 0.4, 9),
        new THREE.MeshStandardMaterial({ color: 0xe8dfd0, roughness: 0.62, metalness: 0 })
      );
      table.position.y = -0.2;
      table.receiveShadow = true;
      scene.add(table);

      let seed = 90210;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      const add = (m: THREE.Mesh) => {
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        return m;
      };
      const gold = new THREE.MeshStandardMaterial({ color: 0xe3b341, metalness: 0.9, roughness: 0.3 });
      const silver = new THREE.MeshStandardMaterial({ color: 0xc9ced6, metalness: 0.9, roughness: 0.28 });
      const steel = new THREE.MeshStandardMaterial({ color: 0x9aa1ac, metalness: 0.85, roughness: 0.35 });
      const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 1, roughness: 0.15 });

      // Scattered coins (lying exactly flat on the table) + two small stacks
      const coinGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.035, 40);
      for (let i = 0; i < 16; i++) {
        const c = add(new THREE.Mesh(coinGeo, i % 2 ? silver : gold));
        c.position.set((rnd() - 0.5) * 7.2, 0.0175, (rnd() - 0.5) * 4.2);
        c.rotation.y = rnd() * 6.28;
      }
      for (const [sx, sz, n] of [[-1.1, 1.2, 4], [1.6, -0.4, 3]] as Array<[number, number, number]>) {
        for (let k = 0; k < n; k++) {
          const c = add(new THREE.Mesh(coinGeo, k % 2 ? silver : gold));
          c.position.set(sx + (rnd() - 0.5) * 0.04, 0.0175 + k * 0.035, sz + (rnd() - 0.5) * 0.04);
          c.rotation.y = rnd() * 6.28;
        }
      }

      // Thin tripod pins: slim legs meeting at a tiny head, plus upright nails
      const legGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
      for (const [tx, tz] of [[-2.6, -0.8], [2.9, -1.2], [0.2, 1.9]] as Array<[number, number]>) {
        const apex = new THREE.Vector3(tx, 1.3, tz);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + tx;
          const foot = new THREE.Vector3(tx + Math.cos(a) * 0.6, 0, tz + Math.sin(a) * 0.6);
          const leg = new THREE.Mesh(legGeo, chrome);
          const dir = new THREE.Vector3().subVectors(apex, foot);
          leg.position.copy(foot).addScaledVector(dir, 0.5);
          leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
          leg.scale.set(0.016, dir.length(), 0.016);
          add(leg);
        }
        const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), steel));
        head.position.copy(apex);
      }
      const nailGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.55, 8);
      for (let i = 0; i < 9; i++) {
        const nail = add(new THREE.Mesh(nailGeo, chrome));
        nail.position.set((rnd() - 0.5) * 6.4, 0.275, (rnd() - 0.5) * 3.8);
      }

      // Miniature bolts (hex head + threaded shaft), some lying, some standing
      const headGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 6);
      const shaftGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.36, 12);
      for (let i = 0; i < 9; i++) {
        const g = new THREE.Group();
        const head = new THREE.Mesh(headGeo, steel);
        const shaft = new THREE.Mesh(shaftGeo, steel);
        head.castShadow = shaft.castShadow = true;
        head.receiveShadow = shaft.receiveShadow = true;
        shaft.position.y = 0.215;
        head.position.y = 0.035;
        g.add(head, shaft);
        if (i % 3 === 0) {
          g.position.set((rnd() - 0.5) * 6, 0, (rnd() - 0.5) * 3.6); // standing
        } else {
          g.rotation.z = Math.PI / 2;
          g.rotation.y = rnd() * 6.28;
          g.position.set((rnd() - 0.5) * 6, 0.11, (rnd() - 0.5) * 3.6);
        }
        scene.add(g);
      }

      // Tiny figurines on thin discs
      const figColors = [0xd9534f, 0x3b82c4, 0x4caf6a, 0xe7a23c, 0x9b6bd1];
      const figGeo = new THREE.CapsuleGeometry(0.07, 0.2, 4, 12);
      const figHead = new THREE.SphereGeometry(0.065, 16, 12);
      const figBase = new THREE.CylinderGeometry(0.1, 0.1, 0.02, 20);
      figColors.forEach((col, i) => {
        const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.05 });
        const g = new THREE.Group();
        const base = new THREE.Mesh(figBase, steel);
        base.position.y = 0.01;
        const body = new THREE.Mesh(figGeo, mat);
        body.position.y = 0.02 + 0.17;
        const hd = new THREE.Mesh(figHead, mat);
        hd.position.y = 0.02 + 0.17 + 0.2;
        for (const m of [base, body, hd]) {
          m.castShadow = true;
          m.receiveShadow = true;
          g.add(m);
        }
        g.position.set(-2.4 + i * 1.2 + (rnd() - 0.5) * 0.5, 0, -2.2 + (rnd() - 0.5) * 0.8);
        scene.add(g);
      });

      // Colour + real DepthTexture render target → short-range screen-space depth raymarch
      const STEPS = 12;
      const fsq = createFullscreenPass(renderer);
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let sceneRT = buildRT(2, 2);
      const lightWorld = keyLight.position.clone().normalize();
      const lightView = new THREE.Vector3();

      const compMat = makePostMaterial(
        {
          tColor: { value: sceneRT.texture },
          tDepth: { value: sceneRT.depthTexture },
          uProj: { value: camera.projectionMatrix },
          uProjInv: { value: camera.projectionMatrixInverse },
          uLightView: { value: lightView },
          uStrength: { value: 1.0 },
          uRay: { value: 0.1 },
          uOn: { value: 1 },
          uXray: { value: 0 },
        },
        `
          uniform sampler2D tColor, tDepth;
          uniform mat4 uProj, uProjInv;
          uniform vec3 uLightView;
          uniform float uStrength, uRay, uOn, uXray;
          varying vec2 vUv;
          vec3 viewPos(vec2 uv) {
            float d = texture2D(tDepth, uv).x;
            vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
            return v.xyz / v.w;
          }
          float ign(vec2 p) {
            return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
          }
          void main() {
            vec3 hdr = texture2D(tColor, vUv).rgb;
            float occ = 0.0;
            float d0 = texture2D(tDepth, vUv).x;
            if ((uOn > 0.5 || uXray > 0.5) && d0 < 0.99999) {
              vec3 P = viewPos(vUv);
              float jit = ign(gl_FragCoord.xy);
              float thick = 0.1 + uRay * 0.8;
              for (int i = 0; i < ${STEPS}; i++) {
                float t = (float(i) + 0.25 + jit * 0.75) / ${STEPS}.0;
                vec3 S = P + uLightView * (uRay * t);
                vec4 clip = uProj * vec4(S, 1.0);
                vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
                if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
                if (texture2D(tDepth, uv).x >= 0.99999) continue;
                float diff = viewPos(uv).z - S.z; // > 0: a surface sits in front of the ray sample
                if (diff > uRay * 0.012 + 0.002 && diff < thick) occ = max(occ, 1.0 - t * 0.45);
              }
            }
            float shade = 1.0 - clamp(occ * uStrength * 0.8, 0.0, 0.97);
            gl_FragColor = vec4(hdr * (uOn > 0.5 ? shade : 1.0), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) gl_FragColor = vec4(vec3(1.0 - clamp(occ * uStrength * 0.9, 0.0, 1.0)), 1.0);
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        sceneRT = buildRT(pw, ph);
        compMat.uniforms.tColor.value = sceneRT.texture;
        compMat.uniforms.tDepth.value = sceneRT.depthTexture;
      };
      disposePost = () => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        compMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        camera.updateMatrixWorld();
        lightView.copy(lightWorld).transformDirection(camera.matrixWorldInverse);
        compMat.uniforms.uStrength.value = p.strength ?? 1.0;
        compMat.uniforms.uRay.value = p.rayLength ?? 0.1;
        compMat.uniforms.uOn.value = on ? 1 : 0;
        compMat.uniforms.uXray.value = xOn ? 1 : 0;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsq.run(compMat, null);
      };

      updateScene = () => {
        const { enabled: on, params: p } = propsRef.current;
        const s = p.strength ?? 1.0;
        return on
          ? `March Steps ${STEPS} · Contact Strength ${s.toFixed(2)} · Grounding SSCS + MAP`
          : `March Steps 0 (bypassed) · Contact Strength — · Grounding MAP ONLY`;
      };
    } else if (conceptId === 'bevelled-edges-edge-wear') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.background = new THREE.Color(0x07070b);
      hemi.intensity = 0.3;
      keyLight.intensity = 0.9;
      keyLight.position.set(-5, 9, 6);

      const wearU = {
        uWear: { value: 0.75 },
        uRim: { value: 1.2 },
        uOn: { value: 1 },
        uXray: { value: 0 },
      };
      const applyWear = (mat: THREE.MeshStandardMaterial) => {
        mat.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, wearU);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nattribute float aEdge;\nvarying float vEdge;\nvarying vec3 vLocal;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = aEdge;\nvLocal = position;');
          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
              uniform float uWear, uRim, uOn, uXray;
              varying float vEdge;
              varying vec3 vLocal;
              float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
              float wNoise(vec3 x) {
                vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
                return mix(mix(mix(wHash(i), wHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(wHash(i + vec3(0.0, 1.0, 0.0)), wHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
                           mix(mix(wHash(i + vec3(0.0, 0.0, 1.0)), wHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(wHash(i + vec3(0.0, 1.0, 1.0)), wHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
              }`
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              float wn = wNoise(vLocal * 7.0) * 0.6 + wNoise(vLocal * 23.0) * 0.4;
              float wt = vEdge + (wn - 0.5) * 0.6;
              float wearX = uOn * smoothstep(0.0, 0.05, uWear) * smoothstep(1.0 - uWear * 0.95, 1.06 - uWear * 0.95, wt);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.77, 0.82), wearX);`
            )
            .replace(
              '#include <roughnessmap_fragment>',
              `#include <roughnessmap_fragment>
              roughnessFactor = mix(roughnessFactor, 0.2 + 0.08 * wNoise(vec3(vLocal.x * 60.0, vLocal.y * 2.0, vLocal.z * 2.0)), wearX);`
            )
            .replace(
              '#include <metalnessmap_fragment>',
              `#include <metalnessmap_fragment>
              metalnessFactor = mix(metalnessFactor, 0.95, wearX);`
            )
            .replace(
              '#include <aomap_fragment>',
              `reflectedLight.directSpecular *= mix(1.0, uRim * uRim, wearX);
              reflectedLight.indirectSpecular *= mix(1.0, uRim * uRim, wearX);
              #include <aomap_fragment>`
            )
            .replace(
              '#include <dithering_fragment>',
              `#include <dithering_fragment>
              if (uXray > 0.5) gl_FragColor = vec4(mix(vec3(0.045), vec3(1.0), wearX), 1.0);`
            );
        };
        return mat;
      };

      const paintDark = applyWear(new THREE.MeshStandardMaterial({ color: 0x25384f, roughness: 0.74, metalness: 0.12, envMapIntensity: 0.8 }));
      const paintOrange = applyWear(new THREE.MeshStandardMaterial({ color: 0xd9622b, roughness: 0.7, metalness: 0.1, envMapIntensity: 0.8 }));
      const anvilMat = applyWear(new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.62, metalness: 0.3, envMapIntensity: 0.8 }));

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(7.4, 7.6, 0.3, 64),
        new THREE.MeshStandardMaterial({ color: 0x121218, roughness: 0.82, metalness: 0.1 })
      );
      plinth.position.y = -0.15;
      plinth.receiveShadow = true;
      scene.add(plinth);

      type Part = { mesh: THREE.Mesh; raw: THREE.BufferGeometry; bev: THREE.BufferGeometry };
      const parts: Part[] = [];
      const part = (
        parent: THREE.Object3D,
        w: number,
        h: number,
        d: number,
        x: number,
        y: number,
        z: number,
        mat: THREE.Material,
        bevel = 0.07,
        rim = 0.15
      ) => {
        const raw = new THREE.BoxGeometry(w, h, d);
        raw.setAttribute('aEdge', new THREE.Float32BufferAttribute(new Float32Array(raw.attributes.position.count), 1));
        const bev = makeBevelBox(w, h, d, bevel, rim);
        const mesh = new THREE.Mesh(bev, mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        parts.push({ mesh, raw, bev });
      };

      // Hero sci-fi armoured container
      const container = new THREE.Group();
      container.position.set(-2.5, 0, 0);
      container.rotation.y = 0.35;
      scene.add(container);
      part(container, 4.4, 2.2, 2.0, 0, 1.3, 0, paintDark, 0.09, 0.2);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          part(container, 0.3, 2.45, 0.3, sx * 2.2, 1.3, sz * 1.0, paintDark, 0.06, 0.1);
          part(container, 0.4, 0.2, 0.4, sx * 2.1, 0.1, sz * 0.9, paintOrange, 0.05, 0.08);
        }
      }
      for (const sz of [-1, 1]) {
        part(container, 4.5, 0.18, 0.22, 0, 2.47, sz * 1.0, paintOrange, 0.05, 0.08);
        for (const px of [-1.4, 0, 1.4]) part(container, 1.15, 1.45, 0.12, px, 1.3, sz * 1.05, px === 0 ? paintOrange : paintDark, 0.05, 0.12);
      }
      part(container, 0.12, 0.16, 0.5, 0.0, 1.3, 1.16, paintDark, 0.025, 0.04);
      part(container, 0.9, 0.3, 0.9, 1.0, 2.62, 0, paintOrange, 0.05, 0.1);

      // Machined steel anvil
      const anvil = new THREE.Group();
      anvil.position.set(3.4, 0, 0.5);
      anvil.rotation.y = -0.55;
      scene.add(anvil);
      part(anvil, 2.2, 0.4, 1.3, 0, 0.2, 0, anvilMat, 0.06, 0.12);
      part(anvil, 1.1, 0.8, 0.8, 0, 0.8, 0, anvilMat, 0.05, 0.1);
      part(anvil, 2.8, 0.55, 1.0, 0, 1.475, 0, anvilMat, 0.06, 0.12);
      part(anvil, 1.2, 0.36, 0.7, 2.0, 1.52, 0, anvilMat, 0.05, 0.1);
      part(anvil, 0.8, 0.24, 0.45, 2.85, 1.5, 0, anvilMat, 0.04, 0.08);
      part(anvil, 0.45, 0.35, 0.9, -1.5, 1.45, 0, anvilMat, 0.04, 0.08);

      // Orbiting studio rim lights (warm + cool) with visible markers
      const rimWarm = new THREE.PointLight(0xffe0b0, 260, 0, 2);
      const rimCool = new THREE.PointLight(0x79c4ff, 200, 0, 2);
      scene.add(rimWarm, rimCool);
      const markGeo = new THREE.SphereGeometry(0.16, 16, 12);
      const markWarm = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe0b0).multiplyScalar(3) }));
      const markCool = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x79c4ff).multiplyScalar(3) }));
      scene.add(markWarm, markCool);

      disposeExtra = () => {
        for (const pt of parts) {
          pt.raw.dispose();
          pt.bev.dispose();
        }
        paintDark.dispose();
        paintOrange.dispose();
        anvilMat.dispose();
      };

      // Estimated exposed-metal fraction: area-weighted P(mask + noise > threshold) over bevelled facets
      let lastWear = -1;
      let exposedPct = 0;
      const estimateExposed = (wear: number) => {
        const thr = 1 - wear * 0.95;
        let a = 0;
        let ex = 0;
        for (const pt of parts) {
          const ar = pt.bev.userData.triArea as Float32Array;
          const mk = pt.bev.userData.triMask as Float32Array;
          for (let i = 0; i < ar.length; i++) {
            a += ar[i];
            ex += ar[i] * Math.min(1, Math.max(0, (mk[i] + 0.3 - thr) / 0.6));
          }
        }
        return a > 0 ? (ex / a) * 100 : 0;
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const wear = (p.wear ?? 75) / 100;
        const rim = p.rim ?? 1.2;
        wearU.uWear.value = wear;
        wearU.uRim.value = rim;
        wearU.uOn.value = on ? 1 : 0;
        wearU.uXray.value = xOn ? 1 : 0;
        for (const pt of parts) pt.mesh.geometry = on ? pt.bev : pt.raw;
        const a = t * 0.55;
        rimWarm.position.set(Math.cos(a) * 6.4, 2.6 + Math.sin(t * 0.8) * 0.8, Math.sin(a) * 6.4);
        rimCool.position.set(Math.cos(a + Math.PI) * 6.4, 2.9 + Math.cos(t * 0.7) * 0.8, Math.sin(a + Math.PI) * 6.4);
        markWarm.position.copy(rimWarm.position);
        markCool.position.copy(rimCool.position);
        if (on && wear !== lastWear) {
          exposedPct = estimateExposed(wear);
          lastWear = wear;
        }
        if (!on) return 'Edge Wear 0% (flat paint) · Specular Catch RAZOR 90° · Metal Exposed 0%';
        return `Edge Wear ${(wear * 100).toFixed(0)}% · Specular Catch CHAMFERED · Metal Exposed ~${exposedPct.toFixed(0)}%`;
      };
    } else if (conceptId === 'mip-mapping') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      keyLight.castShadow = false;
      scene.background = new THREE.Color(0xb7c6d6);
      camera.near = 0.1;
      camera.far = 160;
      camera.updateProjectionMatrix();
      autoOrbit = false;

      const SIZE = 512;
      const mkSet = (kind: PatternKind) => {
        const levels = buildMipChain(genPatternPixels(kind, SIZE), SIZE);
        const dbg = tintMips(levels);
        return {
          no: makeFilterTexture(levels, 'none'),
          mip: makeFilterTexture(levels, 'hw'),
          dbg: makeFilterTexture(dbg, 'manual'),
          dbgNo: makeFilterTexture([dbg[0]], 'none'),
        };
      };
      const checkSet = mkSet('check');
      const brickSet = mkSet('brick');

      const mkMat = (set: ReturnType<typeof mkSet>) =>
        new THREE.ShaderMaterial({
          uniforms: { tMap: { value: set.mip }, uRep: { value: new THREE.Vector2(14, 140) }, uBias: { value: 0 } },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D tMap;
            uniform vec2 uRep;
            uniform float uBias;
            varying vec2 vUv;
            void main() {
              // texture(sampler, uv, bias): hardware LOD = log2(footprint) + bias (no-op without mips)
              vec3 c = texture2D(tMap, vUv * uRep, uBias).rgb;
              gl_FragColor = vec4(c, 1.0);
            }
          `,
        });
      const runwayMat = mkMat(checkSet);
      const wallMat = mkMat(brickSet);

      const LEN = 80;
      const runway = new THREE.Mesh(new THREE.PlaneGeometry(8, LEN), runwayMat);
      runway.rotation.x = -Math.PI / 2;
      runway.position.set(0, 0, -20);
      scene.add(runway);
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 3.2), wallMat);
        wall.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        wall.position.set(side * 4, 1.6, -20);
        scene.add(wall);
      }
      // Dark far-end cap so the 60 m corridor visibly terminates
      const cap = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.2), new THREE.MeshBasicMaterial({ color: 0x1b2330, toneMapped: false }));
      cap.position.set(0, 1.6, -60);
      scene.add(cap);

      disposeExtra = () => {
        for (const s of [checkSet, brickSet]) {
          s.no.dispose();
          s.mip.dispose();
          s.dbg.dispose();
          s.dbgNo.dispose();
        }
      };

      let clock = 0;
      placeCamera = () => {
        const t = clock;
        const yaw = Math.max(-0.8, Math.min(0.8, (orbit.theta - 0.65) * 0.4));
        const px = Math.sin(t * 0.45) * 1.1;
        const pz = 7 + Math.sin(t * 0.31) * 3.2; // depth drift makes texels crawl → shimmer is obvious
        const py = 1.35 + Math.sin(t * 0.6) * 0.12;
        camera.position.set(px, py, pz);
        camera.lookAt(px * 0.3 + Math.sin(yaw) * 40, 0.4 + (1.08 - orbit.phi) * 10, -50);
      };

      updateScene = (t) => {
        clock = t;
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const freq = p.freq ?? 14;
        const bias = p.bias ?? 0;
        const set = (s: ReturnType<typeof mkSet>) => (on ? (xOn ? s.dbg : s.mip) : xOn ? s.dbgNo : s.no);
        runwayMat.uniforms.tMap.value = set(checkSet);
        wallMat.uniforms.tMap.value = set(brickSet);
        runwayMat.uniforms.uRep.value.set(freq, freq * (LEN / 8));
        const s = freq / 14;
        wallMat.uniforms.uRep.value.set((LEN / 1.6) * s, (3.2 / 1.6) * s);
        runwayMat.uniforms.uBias.value = bias;
        wallMat.uniforms.uBias.value = bias;
        const alias = !on ? 'SEVERE' : bias < -0.6 ? 'MILD' : 'NONE';
        return `Filter ${on ? 'TRILINEAR MIP' : 'NO MIPS'} · Mip Bias ${bias >= 0 ? '+' : ''}${bias.toFixed(1)} · Distance Aliasing ${alias}`;
      };
    } else if (conceptId === 'anisotropic-filtering') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      keyLight.castShadow = false;
      scene.background = new THREE.Color(0xaabdd0);
      camera.near = 0.1;
      camera.far = 240;
      camera.updateProjectionMatrix();
      autoOrbit = false;

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      // 16 m × 16 m road/tile texture (64 px per metre): stone tiles, edge lines, dashed centre, zebra bars, stripes, text, chevrons
      const cv = document.createElement('canvas');
      cv.width = cv.height = 1024;
      const g = cv.getContext('2d');
      if (g) {
        for (let ty = 0; ty < 16; ty++) {
          for (let tx = 0; tx < 16; tx++) {
            const s = 106 + Math.floor(((Math.sin(tx * 12.9 + ty * 78.2) * 43758.5) % 1 + 1) % 1 * 40);
            g.fillStyle = `rgb(${s},${s - 4},${s - 10})`;
            g.fillRect(tx * 64, ty * 64, 64, 64);
            g.strokeStyle = '#1a1a1f';
            g.lineWidth = 3;
            g.strokeRect(tx * 64 + 1.5, ty * 64 + 1.5, 61, 61);
          }
        }
        g.fillStyle = '#f2f2f2';
        g.fillRect(32, 0, 16, 1024);
        g.fillRect(976, 0, 16, 1024);
        g.fillStyle = '#f5c518';
        for (let k = 0; k < 4; k++) {
          g.fillRect(498, k * 256, 10, 128);
          g.fillRect(516, k * 256, 10, 128);
        }
        // zebra bars
        g.fillStyle = '#f2f2f2';
        for (let k = 0; k < 7; k++) g.fillRect(96 + k * 120, 0, 48, 176);
        // transverse stripes
        for (let k = 0; k < 10; k++) {
          g.fillStyle = k % 2 ? '#101014' : '#e9e9e9';
          g.fillRect(160, 250 + k * 16, 704, 16);
        }
        // text
        g.fillStyle = '#ffffff';
        g.font = 'bold 150px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('AHEAD', 512, 520);
        g.font = 'bold 90px sans-serif';
        g.fillStyle = '#f5c518';
        g.fillText('16×  SHARP', 512, 660);
        // chevrons
        g.strokeStyle = '#f5c518';
        g.lineWidth = 22;
        g.lineJoin = 'miter';
        for (let k = 0; k < 3; k++) {
          const y = 770 + k * 80;
          g.beginPath();
          g.moveTo(300, y + 60);
          g.lineTo(512, y);
          g.lineTo(724, y + 60);
          g.stroke();
        }
      }
      const roadTex = new THREE.CanvasTexture(cv);
      roadTex.colorSpace = THREE.SRGBColorSpace;
      roadTex.wrapS = THREE.ClampToEdgeWrapping;
      roadTex.wrapT = THREE.RepeatWrapping;
      roadTex.repeat.set(1, 10);
      roadTex.magFilter = THREE.LinearFilter;
      roadTex.minFilter = THREE.LinearMipmapLinearFilter;
      roadTex.generateMipmaps = true;
      roadTex.anisotropy = Math.min(16, maxAniso);

      const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 160), new THREE.MeshBasicMaterial({ map: roadTex, toneMapped: false }));
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0, -70);
      scene.add(road);
      const verge = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x66766b, toneMapped: false }));
      verge.rotation.x = -Math.PI / 2;
      verge.position.set(0, -0.01, -70);
      scene.add(verge);

      // Distance posts for depth reference
      const postGeo = new THREE.BoxGeometry(0.3, 1.2, 0.3);
      const postMatA = new THREE.MeshBasicMaterial({ color: 0xea580c, toneMapped: false });
      const postMatB = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, toneMapped: false });
      for (let k = 0; k < 12; k++) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(postGeo, k % 2 ? postMatA : postMatB);
          post.position.set(side * 8.4, 0.6, 2 - k * 8);
          scene.add(post);
        }
      }

      // X-Ray footprint rings: isotropic (square mip footprint → circle) vs anisotropic (elongated ellipse)
      const RING_D = [2, 3.5, 5.5, 8, 12, 17];
      const SEG = 40;
      const mkRings = (color: number) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RING_D.length * SEG * 2 * 3), 3));
        const mat = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false });
        const lines = new THREE.LineSegments(geo, mat);
        lines.renderOrder = 6;
        lines.frustumCulled = false;
        lines.visible = false;
        scene.add(lines);
        return lines;
      };
      const isoRings = mkRings(0xff4455);
      const anisoRings = mkRings(0x22ff88);
      const fillRings = (lines: THREE.LineSegments, cx: number, cz: number, h: number, widthOf: (minor: number, major: number) => number) => {
        const arr = (lines.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        let o = 0;
        const ANG = 0.016; // footprint of a ~16-pixel screen tile
        RING_D.forEach((d) => {
          const r = Math.sqrt(d * d + h * h);
          const minor = r * ANG;
          const major = (minor * r) / h; // 1 / sin(grazing angle) stretch along the ground
          const ax = widthOf(minor, major) / 2;
          const az = major / 2;
          for (let s = 0; s < SEG; s++) {
            const a0 = (s / SEG) * Math.PI * 2;
            const a1 = ((s + 1) / SEG) * Math.PI * 2;
            arr[o++] = cx + Math.cos(a0) * ax;
            arr[o++] = 0.03;
            arr[o++] = cz - d + Math.sin(a0) * az;
            arr[o++] = cx + Math.cos(a1) * ax;
            arr[o++] = 0.03;
            arr[o++] = cz - d + Math.sin(a1) * az;
          }
        });
        lines.geometry.attributes.position.needsUpdate = true;
      };

      disposeExtra = () => {
        roadTex.dispose();
      };

      let clock = 0;
      let camH = 0.8;
      placeCamera = () => {
        const t = clock;
        const yaw = Math.max(-0.8, Math.min(0.8, (orbit.theta - 0.65) * 0.4));
        const px = Math.sin(t * 0.25) * 0.8;
        camera.position.set(px, camH, 6);
        camera.lookAt(px * 0.5 + Math.sin(yaw) * 40, camH * 0.6 + (1.08 - orbit.phi) * 10, -60);
      };

      let appliedAniso = -1;
      updateScene = (t) => {
        clock = t;
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        camH = p.height ?? 0.8;
        const want = Math.max(1, Math.min(16, p.samples ?? 16));
        const snapped = Math.pow(2, Math.floor(Math.log2(want) + 1e-6));
        const eff = on ? Math.min(snapped, maxAniso) : 1;
        if (eff !== appliedAniso) {
          roadTex.anisotropy = eff;
          roadTex.needsUpdate = true; // re-specify sampler parameters with the new GL anisotropy
          appliedAniso = eff;
        }
        isoRings.visible = xOn;
        anisoRings.visible = xOn && on;
        if (xOn) {
          const cx = camera.position.x;
          const cz = camera.position.z;
          fillRings(isoRings, cx, cz, camH, (_mi, ma) => ma);
          fillRings(anisoRings, cx, cz, camH, (mi, ma) => Math.max(mi, ma / eff));
        }
        const r10 = Math.sqrt(100 + camH * camH);
        const stretch10 = r10 / camH;
        const sharp = Math.min(1, eff / stretch10) * 100;
        return `Anisotropy ${eff}× · Max GPU Aniso ${maxAniso}× · Grazing Sharpness @10 m ${sharp.toFixed(0)}%`;
      };
    } else if (conceptId === 'aerial-perspective') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      keyLight.castShadow = false;
      scene.background = new THREE.Color(0xb4d4f4);
      camera.near = 0.2;
      camera.far = 500;
      camera.updateProjectionMatrix();
      autoOrbit = false;

      const CAM_Y = 2.5;
      const RIDGES: Array<{ dist: number; base: number; amp: number }> = [
        { dist: 8, base: 8, amp: 5 },
        { dist: 17, base: 10.5, amp: 5 },
        { dist: 30, base: 13, amp: 5 },
        { dist: 48, base: 15, amp: 5 },
        { dist: 70, base: 16.5, amp: 5 },
        { dist: 95, base: 18, amp: 5 },
      ];
      const sunDir = new THREE.Vector3(-0.45, 0.42, 0.1).normalize();
      const aerialU = {
        uSunDir: { value: sunDir },
        uWarm: { value: 0.35 },
        uDensity: { value: 1.1 },
        uOn: { value: 1 },
        uXray: { value: 0 },
      };

      const ridgeMat = new THREE.ShaderMaterial({
        uniforms: aerialU,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec3 vN;
          varying vec3 vW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uDensity;
          uniform float uOn;
          uniform float uXray;
          varying vec3 vN;
          varying vec3 vW;
          ${AERIAL_SKY_GLSL}
          ${NOISE3_GLSL}
          void main() {
            vec3 N = normalize(vN);
            if (!gl_FrontFacing) N = -N;
            float lit = max(dot(N, normalize(uSunDir)), 0.0);
            float strata = 0.82 + 0.36 * nNoise(vec3(vW.x * 0.3, vW.y * 0.8, vW.z * 0.3));
            // un-hazed rock: jet-black shadows, warm lit faces (maximum contrast)
            vec3 rock = (vec3(0.012, 0.011, 0.014) + vec3(0.66, 0.47, 0.34) * pow(lit, 0.9)) * strata;
            vec3 V = vW - cameraPosition;
            float dist = length(V);
            vec3 vd = V / dist;
            float T = exp(-0.018 * uDensity * dist);
            vec3 haze = aerialSky(normalize(vec3(vd.x, 0.05, vd.z)));
            vec3 c = rock;
            if (uOn > 0.5) {
              float L = dot(c, vec3(0.3, 0.59, 0.11));
              c = mix(vec3(L), c, 0.5 + 0.5 * T);        // desaturate with distance
              c = c * T + haze * (1.0 - T);              // in-scattering + contrast compression
            }
            if (uXray > 0.5) {
              float Tx = uOn > 0.5 ? T : 1.0;
              c = mix(vec3(0.06, 0.0, 0.2), vec3(0.2, 0.95, 1.0), Tx);
              float ln = 0.5 - abs(fract(Tx * 10.0) - 0.5); // distance to the nearest 10% contour
              c *= 0.7 + 0.3 * smoothstep(0.0, 0.05, ln);
            }
            gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
          }
        `,
      });
      const ridges: THREE.Mesh[] = [];
      RIDGES.forEach((rg, i) => {
        const mesh = new THREE.Mesh(makeRidgeGeometry(rg.dist, i * 3.7 + 1, rg.base, rg.amp, CAM_Y), ridgeMat);
        mesh.frustumCulled = false;
        scene.add(mesh);
        ridges.push(mesh);
      });

      const domeMat = new THREE.ShaderMaterial({
        uniforms: aerialU,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uXray;
          varying vec3 vDir;
          ${AERIAL_SKY_GLSL}
          void main() {
            vec3 c = aerialSky(normalize(vDir));
            if (uXray > 0.5) c = mix(c, vec3(0.03, 0.05, 0.09), 0.8);
            gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
          }
        `,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), domeMat);
      dome.renderOrder = -10;
      dome.frustumCulled = false;
      scene.add(dome);

      // X-Ray distance markers
      const markers = new THREE.Group();
      RIDGES.forEach((rg, i) => {
        const sp = makeTagSprite(`${rg.dist} m`, '#0EA5E9');
        sp.scale.set(rg.dist * 0.14, rg.dist * 0.04, 1);
        sp.position.set(-rg.dist * (0.48 - i * 0.065), CAM_Y + rg.dist * Math.tan(((6 + i * 2.3) * Math.PI) / 180), -rg.dist);
        markers.add(sp);
      });
      markers.visible = false;
      scene.add(markers);

      let clock = 0;
      placeCamera = () => {
        const t = clock;
        const yaw = Math.max(-0.4, Math.min(0.4, (orbit.theta - 0.65) * 0.3));
        const px = Math.sin(t * 0.12) * 2;
        camera.position.set(px, CAM_Y + Math.sin(t * 0.2) * 0.15, 4);
        camera.lookAt(px + Math.sin(yaw) * 50, 4.2 + (1.08 - orbit.phi) * 12, -50);
        dome.position.copy(camera.position);
      };

      updateScene = (t) => {
        clock = t;
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const density = p.density ?? 1.1;
        aerialU.uDensity.value = density;
        aerialU.uWarm.value = p.warmth ?? 0.35;
        aerialU.uOn.value = on ? 1 : 0;
        aerialU.uXray.value = xOn ? 1 : 0;
        markers.visible = xOn;
        const farT = on ? Math.exp(-0.018 * density * 95) * 100 : 100;
        return `Ridge Depth 8m–95m · Far Transmittance ${farT.toFixed(0)}% · Depth Cue ${on ? 'ACTIVE' : 'FLAT'}`;
      };
    } else if (conceptId === 'volumetric-clouds') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.background = new THREE.Color(0x7aa6dc);
      hemi.intensity = 0.9;
      camera.near = 0.1;
      camera.far = 800;
      camera.updateProjectionMatrix();

      const sunDir = new THREE.Vector3(Math.cos(1.2) * Math.cos(0.55), Math.sin(0.55), Math.sin(1.2) * Math.cos(0.55));
      keyLight.position.copy(sunDir).multiplyScalar(12);
      keyLight.intensity = 3.0;
      keyLight.castShadow = true;
      const Y_MIN = 24;
      const Y_MAX = 56;
      const cloudU = {
        uSunDir: { value: sunDir },
        uTime: { value: 0 },
        uCov: { value: 0.58 },
        uYMin: { value: Y_MIN },
        uYMax: { value: Y_MAX },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uSteps: { value: 28 },
      };
      const cloudMat = new THREE.ShaderMaterial({
        uniforms: cloudU,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform float uTime, uCov, uYMin, uYMax, uOn, uXray;
          uniform int uSteps;
          varying vec3 vWorld;
          ${NOISE3_GLSL}
          float worleyF1(vec3 p) {
            vec3 ip = floor(p); vec3 fp = fract(p); float m = 1.0;
            for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec3 g = vec3(float(x), float(y), float(z));
              vec3 o = vec3(nHash(ip + g), nHash(ip + g + 31.7), nHash(ip + g + 57.3));
              vec3 r = g + o - fp;
              m = min(m, dot(r, r));
            }
            return sqrt(m);
          }
          vec3 skyLin(vec3 d) {
            float h = clamp(d.y, 0.0, 1.0);
            vec3 c = mix(vec3(0.62, 0.74, 0.95), vec3(0.06, 0.22, 0.65), pow(h, 0.45));
            float sd = max(dot(d, uSunDir), 0.0);
            c += vec3(1.0, 0.75, 0.45) * pow(sd, 18.0) * 0.9 + vec3(1.0, 0.9, 0.7) * pow(sd, 200.0) * 2.0;
            c += vec3(1.0, 0.95, 0.85) * smoothstep(0.9996, 0.9999, sd) * 12.0;
            return c;
          }
          vec3 heat(float x) {
            x = clamp(x, 0.0, 1.0);
            vec3 a = vec3(0.10, 0.02, 0.25); vec3 b = vec3(0.10, 0.35, 0.95); vec3 c = vec3(0.10, 0.95, 0.85);
            vec3 d = vec3(1.0, 0.90, 0.15); vec3 e = vec3(1.0, 0.20, 0.10);
            if (x < 0.25) return mix(a, b, x / 0.25);
            if (x < 0.5) return mix(b, c, (x - 0.25) / 0.25);
            if (x < 0.75) return mix(c, d, (x - 0.5) / 0.25);
            return mix(d, e, (x - 0.75) / 0.25);
          }
          float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.5663 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
          // 3D density slab between yMin..yMax: Perlin-style FBM billows eroded by Worley, drifting with the wind
          float cloudDensity(vec3 p, bool detail) {
            float h = clamp((p.y - uYMin) / (uYMax - uYMin), 0.0, 1.0);
            float prof = smoothstep(0.0, 0.18, h) * smoothstep(1.0, 0.5, h);
            if (prof <= 0.001) return 0.0;
            vec3 q = p * 0.014 + vec3(uTime * 0.05, 0.0, uTime * 0.018);
            float shape = nFbm(q);
            float thr = mix(0.78, 0.36, clamp((uCov - 0.2) / 0.7, 0.0, 1.0));
            if (detail && shape - thr > -0.14) {
              float w = 1.0 - worleyF1(q * 2.6);
              shape = shape * 0.72 + w * 0.28 + 0.06;
            }
            return clamp((shape - thr) * 4.0, 0.0, 1.0) * prof;
          }
          void main() {
            vec3 ro = cameraPosition;
            vec3 rd = normalize(vWorld - cameraPosition);
            vec3 sky = skyLin(rd);
            vec3 c = sky;
            float T = 1.0; vec3 col = vec3(0.0); float tau = 0.0; float used = 0.0;
            if (uOn > 0.5 && rd.y > 0.01) {
              float t0 = max((uYMin - ro.y) / rd.y, 0.0);
              float t1 = min((uYMax - ro.y) / rd.y, t0 + 520.0);
              float dt = (t1 - t0) / float(uSteps);
              float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
              float t = t0 + dt * jitter;
              float sigma = 0.1;
              float cosT = dot(rd, normalize(uSunDir));
              float phase = mix(hg(cosT, 0.62), hg(cosT, -0.18), 0.35) * 4.0; // Henyey-Greenstein: silver lining toward the sun
              vec3 sunRad = vec3(1.0, 0.88, 0.68) * 3.2;
              for (int i = 0; i < 48; i++) {
                if (i >= uSteps || T < 0.02) break;
                vec3 p = ro + rd * t;
                float d = cloudDensity(p, true);
                used += 1.0;
                if (d > 0.002) {
                  float od = d * sigma * dt;
                  float ld = 0.0; vec3 lp = p;
                  for (int j = 0; j < 4; j++) { float sl = 3.0 + float(j) * 3.0; lp += normalize(uSunDir) * sl; ld += cloudDensity(lp, false) * sl; }
                  float lightT = exp(-ld * sigma);
                  float hh = clamp((p.y - uYMin) / (uYMax - uYMin), 0.0, 1.0);
                  vec3 amb = mix(vec3(0.20, 0.24, 0.34), vec3(0.75, 0.85, 1.0), hh);
                  vec3 S = sunRad * lightT * phase + sunRad * 0.18 * exp(-ld * sigma * 0.35) + amb * 0.9;
                  col += T * (1.0 - exp(-od)) * S;
                  T *= exp(-od);
                  tau += od;
                }
                t += dt;
              }
              c = sky * T + col;
            }
            if (uXray > 0.5) {
              float cost = uOn > 0.5 ? used / float(uSteps) : 0.0;
              c = heat(tau / 2.5) * (0.4 + 0.6 * cost);
              c = pow(c, vec3(2.2));
            }
            vec3 mapped = vec3(1.0) - exp(-c * 1.1);
            gl_FragColor = vec4(pow(mapped, vec3(1.0 / 2.2)), 1.0);
          }
        `,
      });
      const cloudDome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), cloudMat);
      cloudDome.renderOrder = -10;
      cloudDome.frustumCulled = false;
      scene.add(cloudDome);

      // Sky island: rocky underside, grass cap, broken pillar ring, altar
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b6258, roughness: 0.95, flatShading: true });
      const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f7d3a, roughness: 0.9 });
      const ruinMat = new THREE.MeshStandardMaterial({ color: 0xd4cdbf, roughness: 0.8 });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.8, 0.5, 40), grassMat);
      cap.receiveShadow = true;
      cap.castShadow = true;
      scene.add(cap);
      const coneGeo = new THREE.ConeGeometry(4.8, 10, 28, 8);
      coneGeo.rotateX(Math.PI);
      {
        const pa = coneGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pa.count; i++) {
          const x = pa.getX(i);
          const y = pa.getY(i);
          const z = pa.getZ(i);
          const k = 1 + 0.14 * Math.sin(x * 1.7 + z * 1.1 + y * 0.9) + 0.08 * Math.sin(z * 3.1 - y * 1.7);
          pa.setXYZ(i, x * k, y + 0.25 * Math.sin(x * 2.3 + z * 1.9), z * k);
        }
        coneGeo.computeVertexNormals();
      }
      const under = new THREE.Mesh(coneGeo, rockMat);
      under.position.y = -5.25;
      under.castShadow = true;
      scene.add(under);
      const pillarH = [3.2, 2.6, 3.6, 1.4, 3.0, 0.9, 2.8];
      pillarH.forEach((h, k) => {
        const a = (k / pillarH.length) * Math.PI * 2 + 0.3;
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, h, 10), ruinMat);
        pil.position.set(Math.cos(a) * 3.7, 0.25 + h / 2, Math.sin(a) * 3.7);
        pil.castShadow = true;
        pil.receiveShadow = true;
        scene.add(pil);
      });
      const altar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.2), ruinMat);
      altar.position.set(1.7, 0.55, -0.9);
      altar.castShadow = true;
      altar.receiveShadow = true;
      scene.add(altar);
      const bobRocks: Array<{ m: THREE.Mesh; y0: number; ph: number }> = [];
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + 0.4;
        const r = 13 + (k % 3) * 4;
        const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (k % 3) * 0.5, 0), rockMat);
        rk.position.set(Math.cos(a) * r, -2 + (k % 4) * 2.4, Math.sin(a) * r);
        scene.add(rk);
        bobRocks.push({ m: rk, y0: rk.position.y, ph: k });
      }

      // OFF fallback: flat opaque grey 2D billboard discs (static, no depth, no translucency)
      const flatGeo = new THREE.CircleGeometry(1, 40);
      const flatMat = new THREE.MeshBasicMaterial({ color: 0x8e939c, toneMapped: false, side: THREE.DoubleSide });
      const flatGroup = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const az = i * 0.785 + 0.3;
        const el = 0.45 + (i % 3) * 0.18;
        const bx = Math.cos(az) * Math.cos(el) * 150;
        const by = Math.sin(el) * 150;
        const bz = Math.sin(az) * Math.cos(el) * 150;
        for (let j = 0; j < 4; j++) {
          const disc = new THREE.Mesh(flatGeo, flatMat);
          const s = 9 + (j % 2) * 4;
          disc.scale.set(s, s, 1);
          disc.position.set(bx - Math.sin(az) * (j - 1.5) * 9, by + (j % 2 ? 3 : -1), bz + Math.cos(az) * (j - 1.5) * 9);
          flatGroup.add(disc);
        }
      }
      flatGroup.visible = false;
      scene.add(flatGroup);

      placeCamera = () => {
        const pitch = Math.max(-0.15, Math.min(1.3, 0.42 + (1.08 - orbit.phi)));
        const yaw = orbit.theta;
        camera.position.set(0, 1.95, 0);
        camera.lookAt(Math.cos(pitch) * Math.cos(yaw) * 10, 1.95 + Math.sin(pitch) * 10, Math.cos(pitch) * Math.sin(yaw) * 10);
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const cov = Math.max(0.2, Math.min(0.9, (p.coverage ?? 58) / 100));
        const steps = Math.round(Math.max(12, Math.min(48, p.steps ?? 28)));
        cloudU.uTime.value = t;
        cloudU.uCov.value = cov;
        cloudU.uSteps.value = steps;
        cloudU.uOn.value = on ? 1 : 0;
        cloudU.uXray.value = xOn && on ? 1 : 0;
        flatGroup.visible = !on;
        if (!on) flatGroup.children.forEach((c) => c.lookAt(camera.position));
        bobRocks.forEach((b) => {
          b.m.position.y = b.y0 + Math.sin(t * 0.5 + b.ph) * 0.5;
          b.m.rotation.y = t * 0.1 + b.ph;
        });
        return on
          ? `March Steps ${steps} · Coverage ${(cov * 100).toFixed(0)}% · Scattering Beer-Lambert + HG`
          : 'March Steps 0 · Coverage static · Scattering Flat 2D';
      };
    } else if (conceptId === 'snow-dust-accumulation') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.background = new THREE.Color(0x9fc2e0);
      scene.fog = new THREE.Fog(0xb9d3e8, 20, 46);
      hemi.color.set(0xcfe2ff);
      hemi.groundColor.set(0x3a3f4a);
      hemi.intensity = 0.7;
      keyLight.color.set(0xfff4e0);
      keyLight.intensity = 2.6;
      keyLight.position.set(-6, 8, 5);
      keyLight.shadow.mapSize.set(2048, 2048);
      const sd = 10;
      keyLight.shadow.camera.left = -sd;
      keyLight.shadow.camera.right = sd;
      keyLight.shadow.camera.top = sd;
      keyLight.shadow.camera.bottom = -sd;
      keyLight.shadow.camera.far = 34;
      keyLight.shadow.camera.updateProjectionMatrix();

      const snowU = {
        uAmount: { value: 0.72 },
        uSharp: { value: 5 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uTime: { value: 0 },
      };
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.5 });
      stoneMat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, snowU);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWN;\nvarying vec3 vWP;')
          .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWN = normalize(mat3(modelMatrix) * objectNormal);')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uAmount, uSharp, uOn, uXray, uTime;
            varying vec3 vWN;
            varying vec3 vWP;
            ${NOISE3_GLSL}`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            // World-normal up-facing accumulation: smoothstep(threshold, 1, dot(N, Up)^sharpness + noise)
            float sUp = clamp(normalize(vWN).y, 0.0, 1.0);
            float sAcc = pow(sUp, uSharp);
            float sNoise = nFbm(vWP * 2.2) * 0.65 + nNoise(vWP * 9.0) * 0.35;
            float sThr = clamp(1.0 - uAmount, 0.0, 0.985);
            float sMask = smoothstep(sThr, 1.0, sAcc + (sNoise - 0.5) * 0.34);
            sMask = smoothstep(0.35, 0.65, sMask + (sNoise - 0.5) * 0.5) * smoothstep(0.0, 0.03, uAmount) * uOn;
            vec3 sStone = mix(vec3(0.13, 0.12, 0.13), vec3(0.30, 0.28, 0.27), nFbm(vWP * 4.0));
            diffuseColor.rgb = mix(sStone, vec3(0.92, 0.95, 1.0), sMask);`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            roughnessFactor = mix(roughnessFactor, 0.5, sMask);`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            {
              float sh = nHash(floor(vWP * 120.0));
              vec3 svd = normalize(cameraPosition - vWP);
              float tw = step(0.997, sh) * pow(0.5 + 0.5 * sin(uTime * 2.5 + sh * 500.0 + dot(svd, vec3(7.0, 11.0, 5.0)) * 6.0), 6.0);
              totalEmissiveRadiance += vec3(1.0) * tw * sMask * 3.0;
            }`
          )
          .replace(
            '#include <dithering_fragment>',
            `#include <dithering_fragment>
            if (uXray > 0.5) {
              vec3 xc = mix(vec3(0.20, 0.03, 0.35), vec3(0.10, 0.90, 1.0), sMask);
              xc = mix(xc, vec3(1.0), smoothstep(0.7, 1.0, sMask));
              gl_FragColor = vec4(xc, 1.0);
            }`
          );
      };

      const structMeshes: THREE.Mesh[] = [];
      const addStruct = (geo: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, stoneMat);
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        structMeshes.push(m);
        return m;
      };

      const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), stoneMat);
      ground.receiveShadow = true;
      scene.add(ground);

      // Archway: stepped pillars (ledges catch snow) + voussoir ring with one missing block
      const pillar = (x: number, blocks: number) => {
        for (let i = 0; i < blocks; i++) {
          const w = 1.3 - 0.04 * i;
          addStruct(new THREE.BoxGeometry(w, 0.9, 1.3), x + (((i * 7) % 5) - 2) * 0.035, 0.45 + i * 0.9, 0, 0, (((i * 3) % 5) - 2) * 0.03, 0);
        }
      };
      pillar(-2.9, 5);
      pillar(2.9, 3);
      const ARCH_Y = 4.5;
      for (let k = 0; k < 9; k++) {
        if (k === 6) continue;
        const th = ((k + 0.5) * Math.PI) / 9;
        addStruct(new THREE.BoxGeometry(0.98, 0.9, 1.3), Math.cos(th) * 2.9, ARCH_Y + Math.sin(th) * 2.9, 0, 0, 0, th - Math.PI / 2);
      }
      addStruct(new THREE.BoxGeometry(0.98, 0.9, 1.3), 3.9, 0.45, 1.8, 0, 0.5, 0.15); // fallen voussoir

      // Angled boulders (non-uniformly scaled + displaced, scale baked into geometry so world normals stay correct)
      const boulder = (r: number, sx: number, sy: number, sz: number, seed: number) => {
        const geo = new THREE.IcosahedronGeometry(r, 3);
        const pa = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pa.count; i++) {
          const x = pa.getX(i);
          const y = pa.getY(i);
          const z = pa.getZ(i);
          const k = 1 + 0.16 * Math.sin(x * 2.9 + y * 1.7 + seed) + 0.1 * Math.sin(y * 4.1 + z * 2.7 + seed * 2) + 0.06 * Math.sin(z * 6.3 + x * 3.3);
          pa.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
        }
        geo.computeVertexNormals();
        return geo;
      };
      addStruct(boulder(1.3, 1.2, 0.8, 1.0, 1), -4.8, 0.7, 2.6, 0.2, 0.6, 0.35);
      addStruct(boulder(1.0, 1.0, 1.1, 0.9, 2), -5.8, 0.8, -1.6, -0.3, 1.2, 0.2);
      addStruct(boulder(1.5, 1.1, 0.7, 1.2, 3), 3.0, 0.55, -3.8, 0.1, -0.5, -0.3);
      addStruct(boulder(0.7, 1.0, 0.8, 1.0, 4), 0.6, 0.35, 3.4, 0.4, 0.2, 0.5);
      addStruct(boulder(0.9, 1.2, 0.7, 0.9, 5), -1.4, 0.4, -3.2, 0.0, 0.9, 0.25);

      // Weathered statue on a stepped plinth
      const SX = 5.4;
      const SZ = 1.2;
      addStruct(new THREE.BoxGeometry(1.5, 0.45, 1.5), SX, 0.225, SZ, 0, 0.3, 0);
      addStruct(new THREE.BoxGeometry(1.1, 0.5, 1.1), SX, 0.7, SZ, 0, 0.34, 0);
      addStruct(new THREE.ConeGeometry(0.55, 1.5, 12), SX, 1.7, SZ);
      addStruct(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), SX, 2.5, SZ);
      addStruct(new THREE.BoxGeometry(1.0, 0.24, 0.42), SX, 2.78, SZ, 0, 0.3, 0.06);
      addStruct(new THREE.SphereGeometry(0.26, 14, 12), SX, 3.18, SZ);
      addStruct(new THREE.CapsuleGeometry(0.1, 0.8, 4, 8), SX + 0.55, 2.55, SZ - 0.15, 0, 0.3, -0.35);
      addStruct(new THREE.CapsuleGeometry(0.1, 0.8, 4, 8), SX - 0.55, 3.0, SZ + 0.1, 0, 0.3, 2.3);

      // Area-weighted triangle data for the "Covered Surface %" readout (structures only, ground excluded)
      scene.updateMatrixWorld(true);
      const triArea: number[] = [];
      const triNy: number[] = [];
      {
        const va = new THREE.Vector3();
        const vb = new THREE.Vector3();
        const vc = new THREE.Vector3();
        const e1 = new THREE.Vector3();
        const e2 = new THREE.Vector3();
        for (const m of structMeshes) {
          const pos = m.geometry.attributes.position as THREE.BufferAttribute;
          const index = m.geometry.index;
          const triCount = index ? index.count / 3 : pos.count / 3;
          for (let i = 0; i < triCount; i++) {
            const ia = index ? index.getX(i * 3) : i * 3;
            const ib = index ? index.getX(i * 3 + 1) : i * 3 + 1;
            const ic = index ? index.getX(i * 3 + 2) : i * 3 + 2;
            va.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld);
            vb.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld);
            vc.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
            e1.subVectors(vb, va);
            e2.subVectors(vc, va);
            e1.cross(e2);
            const len = e1.length();
            if (len < 1e-9) continue;
            triArea.push(len * 0.5);
            triNy.push(e1.y / len);
          }
        }
      }
      let lastKey = '';
      let coveredPct = 0;

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const amount = Math.max(0, Math.min(1, (p.amount ?? 72) / 100));
        const sharp = p.sharp ?? 5;
        snowU.uAmount.value = amount;
        snowU.uSharp.value = sharp;
        snowU.uOn.value = on ? 1 : 0;
        snowU.uXray.value = xOn ? 1 : 0;
        snowU.uTime.value = t;
        const thr = Math.min(0.985, Math.max(0, 1 - amount));
        const key = `${amount}|${sharp}`;
        if (key !== lastKey) {
          lastKey = key;
          let a = 0;
          let cov = 0;
          for (let i = 0; i < triArea.length; i++) {
            a += triArea[i];
            cov += triArea[i] * sstepJS(thr, 1, Math.pow(Math.max(0, triNy[i]), sharp));
          }
          coveredPct = a > 0 && amount > 0.03 ? (cov / a) * 100 : 0;
        }
        if (!on) return 'Accumulation 0% · Covered Surface 0% · Up-Dot Threshold — (bare stone)';
        const accUp = thr + (1 - thr) * 0.5;
        const upDot = Math.pow(accUp, 1 / sharp);
        return `Accumulation ${(amount * 100).toFixed(0)}% · Covered Surface ${coveredPct.toFixed(0)}% · Up-Dot Threshold N·Up ≥ ${upDot.toFixed(2)}`;
      };
    } else if (conceptId === 'blue-noise-dithering') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x020203);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.3;
      scene.add(new THREE.AmbientLight(0xffffff, 0.015));

      // Studio cyclorama: floor sweeping into a concave cove and wall (one smooth surface = ideal banding test)
      const cyc = (() => {
        const W = 34;
        const z0 = -1.5;
        const Rc = 5;
        const prof: Array<[number, number, number, number]> = []; // z, y, nz, ny
        prof.push([14, 0, 0, 1], [z0, 0, 0, 1]);
        for (let i = 1; i <= 28; i++) {
          const t = (i / 28) * (Math.PI / 2);
          prof.push([z0 - Rc * Math.sin(t), Rc - Rc * Math.cos(t), Math.sin(t), Math.cos(t)]);
        }
        prof.push([z0 - Rc, 18, 1, 0]);
        const pos: number[] = [];
        const nor: number[] = [];
        const idx: number[] = [];
        prof.forEach(([z, y, nz, ny]) => {
          pos.push(-W / 2, y, z, W / 2, y, z);
          nor.push(0, ny, nz, 0, ny, nz);
        });
        for (let k = 0; k < prof.length - 1; k++) {
          const a = k * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        geo.setIndex(idx);
        return geo;
      })();
      const cycMesh = new THREE.Mesh(cyc, new THREE.MeshStandardMaterial({ color: 0xb9b9c4, roughness: 1, metalness: 0 }));
      cycMesh.receiveShadow = true;
      scene.add(cycMesh);

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.5, 48), new THREE.MeshStandardMaterial({ color: 0x9a9aa6, roughness: 0.6 }));
      ped.position.set(0, 0.25, 0.5);
      ped.castShadow = true;
      ped.receiveShadow = true;
      scene.add(ped);
      const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 64, 48), new THREE.MeshStandardMaterial({ color: 0xd8d8e2, roughness: 0.45 }));
      orbMesh.position.set(0, 1.45, 0.5);
      orbMesh.castShadow = true;
      orbMesh.receiveShadow = true;
      scene.add(orbMesh);

      const spot = new THREE.SpotLight(0xfff0e0, 520, 0, 0.5, 1.0, 2);
      spot.position.set(3.2, 9.5, 7);
      spot.target.position.set(0, 2.4, -3.5);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.bias = -0.0004;
      spot.shadow.camera.near = 3;
      spot.shadow.camera.far = 30;
      scene.add(spot, spot.target);

      // Runtime-generated blue noise (void-and-cluster) vs white noise, as float threshold textures
      const NS = 64;
      const blueVals = makeBlueNoise(NS);
      const whiteRnd = mulberry32(0x5eed);
      const whiteVals = new Float32Array(NS * NS).map(() => whiteRnd());
      const blueTex = makeScalarTexture(blueVals, NS);
      const whiteTex = makeScalarTexture(whiteVals, NS);

      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const compMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          tBlue: { value: blueTex },
          tWhite: { value: whiteTex },
          uBits: { value: 4 },
          uStrength: { value: 1 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uExposure: { value: 1.15 },
        },
        `
          uniform sampler2D tScene, tBlue, tWhite;
          uniform float uBits, uStrength, uOn, uXray, uExposure;
          varying vec2 vUv;
          ${DISPLAY_GLSL}
          void main() {
            vec2 fc = gl_FragCoord.xy;
            vec3 col = toDisplay(texture2D(tScene, vUv).rgb, uExposure);
            float levels = exp2(uBits) - 1.0;
            float nb = texture2D(tBlue, fc / 64.0).r;
            float thr = (nb - 0.5) * uStrength + 0.5;
            vec3 v = col * levels;
            vec3 q = (uOn > 0.5) ? floor(v + thr) / levels : floor(v + 0.5) / levels;
            vec3 outc = clamp(q, 0.0, 1.0);
            if (uXray > 0.5) {
              // Left: white-noise threshold map (clumps + voids). Right: blue-noise threshold map. 3× magnified.
              vec2 mu = fc / (64.0 * 3.0);
              float w = texture2D(tWhite, mu).r;
              float b = texture2D(tBlue, mu).r;
              float nv = vUv.x < 0.5 ? w : b;
              outc = vec3(nv);
              float divider = 1.0 - smoothstep(0.0, 0.004, abs(vUv.x - 0.5));
              outc = mix(outc, vec3(0.13, 0.83, 0.93), divider);
            }
            gl_FragColor = vec4(outc, 1.0);
          }
        `
      );

      resizePost = (pw, ph) => sceneRT.setSize(pw, ph);
      placeCamera = () => {
        orbit.theta = Math.max(Math.PI / 2 - 0.7, Math.min(Math.PI / 2 + 0.7, orbit.theta));
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        compMat.uniforms.uBits.value = Math.round(p.bits ?? 4);
        compMat.uniforms.uStrength.value = p.strength ?? 1;
        compMat.uniforms.uOn.value = on ? 1 : 0;
        compMat.uniforms.uXray.value = xOn ? 1 : 0;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsq.run(compMat, null);
      };

      // X-Ray pattern labels
      overlayScene = new THREE.Scene();
      const tagW = makeTagSprite('WHITE NOISE', '#94a3b8');
      const tagB = makeTagSprite('BLUE NOISE', '#22d3ee');
      for (const t of [tagW, tagB]) {
        t.scale.set(0.8, 0.8 * (72 / 256), 1);
        t.visible = false;
        overlayScene.add(t);
      }
      layoutOverlay = (aspect) => {
        tagW.position.set(-aspect / 2, 0.82, 0);
        tagB.position.set(aspect / 2, 0.82, 0);
      };

      let lastKey = '';
      let bandErr = 0;
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const bits = Math.round(p.bits ?? 4);
        const strength = p.strength ?? 1;
        tagW.visible = xOn;
        tagB.visible = xOn;
        const dithering = on && strength > 0.001;
        const key = `${bits}|${strength}|${dithering}`;
        if (key !== lastKey) {
          lastKey = key;
          bandErr = measureBandingError(bits, strength, dithering ? blueVals : null, NS);
        }
        orbMesh.rotation.y = t * 0.2;
        const spectrum = dithering ? 'BLUE NOISE' : 'BANDED';
        return `Bit Depth ${bits} (${Math.pow(2, bits)} levels) · Noise Spectrum ${spectrum} · Banding Error ${bandErr.toFixed(2)}%`;
      };
      disposePost = () => {
        sceneRT.dispose();
        compMat.dispose();
        blueTex.dispose();
        whiteTex.dispose();
        fsq.dispose();
      };
    } else if (conceptId === 'msaa-fxaa-smaa') {
      scene.background = new THREE.Color(0x000000);
      floorGrid.visible = false;
      hemi.intensity = 0.25;
      keyLight.intensity = 2.4;
      autoOrbit = false;
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.35;

      const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(2.4) });
      const metalMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf5, metalness: 1, roughness: 0.22, envMapIntensity: 1.6 });

      const cable = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
        const dir = new THREE.Vector3().subVectors(b, a);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 6, 1), mat);
        m.position.copy(a).addScaledVector(dir, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        scene.add(m);
        return m;
      };

      // Fan of thin diagonal metallic cables (shallow slopes = worst staircases)
      const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      for (let i = 0; i < 11; i++) {
        const k = i / 10;
        cable(V3(-3.4 + k * 1.2, 4.6, -0.8 + (i % 3) * 0.4), V3(3.2 - k * 0.8, 0.05 + (i % 4) * 0.12, 0.6 - (i % 3) * 0.5), 0.011 + (i % 3) * 0.004, metalMat);
      }
      const loupeCable = cable(V3(-3.6, 3.7, -0.4), V3(3.6, 0.9, 0.6), 0.012, metalMat); // its midpoint is the loupe target
      const loupeWorld = loupeCable.position.clone();

      // Slatted blinds (left)
      const blinds = new THREE.Group();
      const slatGeo = new THREE.BoxGeometry(2.6, 0.03, 0.28);
      for (let i = 0; i < 20; i++) {
        const sl = new THREE.Mesh(slatGeo, whiteMat);
        sl.position.set(0, i * 0.2, 0);
        sl.rotation.x = -0.55;
        blinds.add(sl);
      }
      blinds.position.set(-3.9, 0.1, -1.2);
      blinds.rotation.y = 0.5;
      scene.add(blinds);

      // Geometric white-on-black wire shapes
      const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color().setScalar(2.4) });
      const ico = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.2, 1)), lineMat);
      ico.position.set(2.2, 2.3, -0.8);
      scene.add(ico);
      const frameMesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.2, 2.2, 2.2)), lineMat);
      frameMesh.position.set(-0.2, 1.1, 1.6);
      scene.add(frameMesh);
      const thinRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.014, 6, 120), whiteMat);
      thinRing.position.set(0.6, 2.6, -2.2);
      scene.add(thinRing);
      const thinRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.012, 6, 96), whiteMat);
      thinRing2.position.set(0.6, 2.6, -2.2);
      thinRing2.rotation.x = 1.1;
      scene.add(thinRing2);
      // Radiating hairlines on the back wall plane
      const hairGeo = new THREE.CylinderGeometry(0.01, 0.01, 6, 4);
      for (let i = 0; i < 16; i++) {
        const h = new THREE.Mesh(hairGeo, whiteMat);
        h.position.set(3.8, 2.4, -2.8);
        h.rotation.z = (i / 16) * Math.PI;
        scene.add(h);
      }

      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 0, depth: true }); // raw 1-sample render: no MSAA
      const ldrRT = makePostRT(2, 2);
      const STAT_W = 64;
      const STAT_H = 36;
      const statRT = new THREE.WebGLRenderTarget(STAT_W, STAT_H, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
      const statBuf = new Uint8Array(STAT_W * STAT_H * 4);

      const toLdrMat = makePostMaterial(
        { tScene: { value: sceneRT.texture }, uExposure: { value: 1.15 } },
        `
          uniform sampler2D tScene;
          uniform float uExposure;
          varying vec2 vUv;
          ${DISPLAY_GLSL}
          void main() { gl_FragColor = vec4(toDisplay(texture2D(tScene, vUv).rgb, uExposure), 1.0); }
        `
      );

      const EDGE_GLSL = `
        uniform sampler2D tLdr;
        uniform vec2 uTexel;
        uniform float uThreshold, uSubpix;
        float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        float lumaAt(vec2 uv) { return luma(texture2D(tLdr, uv).rgb); }
        // returns true when this pixel is a contrast edge FXAA will process
        bool isEdge(vec2 uv) {
          float lM = lumaAt(uv);
          float lN = lumaAt(uv + vec2(0.0, uTexel.y)), lS = lumaAt(uv - vec2(0.0, uTexel.y));
          float lE = lumaAt(uv + vec2(uTexel.x, 0.0)), lW = lumaAt(uv - vec2(uTexel.x, 0.0));
          float mx = max(lM, max(max(lN, lS), max(lE, lW)));
          float mn = min(lM, min(min(lN, lS), min(lE, lW)));
          return (mx - mn) >= max(0.0312, mx * uThreshold);
        }
        // Edge-aware FXAA: detect edge → classify horizontal/vertical → walk edge ends → sub-pixel offset blend
        vec4 fxaa(vec2 uv) {
          vec3 rgbM = texture2D(tLdr, uv).rgb;
          float lM = luma(rgbM);
          float lN = lumaAt(uv + vec2(0.0, uTexel.y)), lS = lumaAt(uv - vec2(0.0, uTexel.y));
          float lE = lumaAt(uv + vec2(uTexel.x, 0.0)), lW = lumaAt(uv - vec2(uTexel.x, 0.0));
          float mx = max(lM, max(max(lN, lS), max(lE, lW)));
          float mn = min(lM, min(min(lN, lS), min(lE, lW)));
          float range = mx - mn;
          if (range < max(0.0312, mx * uThreshold)) return vec4(rgbM, 0.0);
          float lNW = lumaAt(uv + vec2(-uTexel.x, uTexel.y)), lNE = lumaAt(uv + vec2(uTexel.x, uTexel.y));
          float lSW = lumaAt(uv + vec2(-uTexel.x, -uTexel.y)), lSE = lumaAt(uv + vec2(uTexel.x, -uTexel.y));
          float lL = (lN + lS + lE + lW) * 0.25;
          float blendL = max(0.0, abs(lL - lM) / range - 0.25) * (1.0 / 0.75);
          blendL = min(uSubpix, blendL);
          // Horizontal vs vertical edge (second-derivative magnitudes)
          float eH = abs(lNW + lSW - 2.0 * lW) + 2.0 * abs(lN + lS - 2.0 * lM) + abs(lNE + lSE - 2.0 * lE);
          float eV = abs(lNW + lNE - 2.0 * lN) + 2.0 * abs(lW + lE - 2.0 * lM) + abs(lSW + lSE - 2.0 * lS);
          bool horz = eH >= eV;
          float l1 = horz ? lS : lW;
          float l2 = horz ? lN : lE;
          float g1 = l1 - lM, g2 = l2 - lM;
          bool steep1 = abs(g1) >= abs(g2);
          float gradScaled = 0.25 * max(abs(g1), abs(g2));
          float lAvg = 0.5 * ((steep1 ? l1 : l2) + lM);
          float stepLen = horz ? uTexel.y : uTexel.x;
          float stepL = steep1 ? -stepLen : stepLen;
          vec2 uvE = uv;
          if (horz) uvE.y += stepL * 0.5; else uvE.x += stepL * 0.5;
          vec2 off = horz ? vec2(uTexel.x, 0.0) : vec2(0.0, uTexel.y);
          vec2 p1 = uvE - off;
          vec2 p2 = uvE + off;
          float e1 = lumaAt(p1) - lAvg;
          float e2 = lumaAt(p2) - lAvg;
          bool d1 = abs(e1) >= gradScaled;
          bool d2 = abs(e2) >= gradScaled;
          for (int i = 0; i < 14; i++) {
            if (d1 && d2) break;
            if (!d1) { p1 -= off; e1 = lumaAt(p1) - lAvg; d1 = abs(e1) >= gradScaled; }
            if (!d2) { p2 += off; e2 = lumaAt(p2) - lAvg; d2 = abs(e2) >= gradScaled; }
          }
          float dst1 = horz ? (uv.x - p1.x) : (uv.y - p1.y);
          float dst2 = horz ? (p2.x - uv.x) : (p2.y - uv.y);
          bool dir1 = dst1 < dst2;
          float dstMin = min(dst1, dst2);
          float spanLen = max(dst1 + dst2, 1e-6);
          float pixOff = 0.5 - dstMin / spanLen;
          bool mSmaller = lM < lAvg;
          bool good = dir1 ? ((e1 < 0.0) != mSmaller) : ((e2 < 0.0) != mSmaller);
          float pOff = max(good ? pixOff : 0.0, blendL);
          vec2 fuv = uv;
          if (horz) fuv.y += pOff * stepL; else fuv.x += pOff * stepL;
          return vec4(texture2D(tLdr, fuv).rgb, 1.0);
        }
      `;

      const statMat = makePostMaterial(
        { tLdr: { value: ldrRT.texture }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0.08 }, uSubpix: { value: 0.85 } },
        `
          ${EDGE_GLSL}
          varying vec2 vUv;
          void main() {
            vec2 cell = vec2(1.0 / ${STAT_W}.0, 1.0 / ${STAT_H}.0);
            vec2 o = (floor(vUv / cell)) * cell;
            float acc = 0.0;
            for (int j = 0; j < 12; j++) {
              for (int i = 0; i < 12; i++) {
                vec2 uv = o + cell * (vec2(float(i), float(j)) + 0.5) / 12.0;
                acc += isEdge(uv) ? 1.0 : 0.0;
              }
            }
            gl_FragColor = vec4(acc / 144.0, 0.0, 0.0, 1.0);
          }
        `
      );

      const compMat = makePostMaterial(
        {
          tLdr: { value: ldrRT.texture },
          uTexel: { value: new THREE.Vector2() },
          uRes: { value: new THREE.Vector2(2, 2) },
          uThreshold: { value: 0.08 },
          uSubpix: { value: 0.85 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uLoupe: { value: new THREE.Vector2(0.5, 0.5) },
        },
        `
          ${EDGE_GLSL}
          uniform vec2 uRes, uLoupe;
          uniform float uOn, uXray;
          varying vec2 vUv;
          vec3 shade(vec2 uv) {
            vec4 f = uOn > 0.5 ? fxaa(uv) : vec4(texture2D(tLdr, uv).rgb, isEdge(uv) ? 1.0 : 0.0);
            vec3 c = f.rgb;
            if (uXray > 0.5) {
              float l = luma(texture2D(tLdr, uv).rgb);
              c = mix(vec3(l * 0.22), vec3(0.13, 0.9, 1.0), f.a);
            }
            return c;
          }
          void main() {
            vec3 c = shade(vUv);
            // Zoom loupe inset: 12 source pixels magnified, nearest-neighbour, bottom-right
            float sz = 0.3 * uRes.y;
            float mg = 0.04 * uRes.y;
            vec2 lo = vec2(uRes.x - mg - sz, mg);
            vec2 lp = (gl_FragCoord.xy - lo) / sz;
            if (lp.x >= 0.0 && lp.x <= 1.0 && lp.y >= 0.0 && lp.y <= 1.0) {
              vec2 tx = floor(uLoupe * uRes + (lp - 0.5) * 12.0) + 0.5;
              c = shade(tx / uRes);
              float bw = 3.0 / sz;
              if (lp.x < bw || lp.x > 1.0 - bw || lp.y < bw || lp.y > 1.0 - bw) c = vec3(0.39, 0.40, 0.95);
            }
            gl_FragColor = vec4(c, 1.0);
          }
        `
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        ldrRT.setSize(pw, ph);
        compMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        statMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        compMat.uniforms.uRes.value.set(pw, ph);
      };

      let edgePct = 0;
      let statFrame = 0;
      const loupeNdc = new THREE.Vector3();
      let tNow = 0;
      placeCamera = () => {
        const th = orbit.theta + Math.sin(tNow * 0.35) * 0.32;
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(th) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(th) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const thr = p.threshold ?? 0.08;
        const sub = p.subpixel ?? 0.85;
        for (const m of [compMat, statMat]) {
          m.uniforms.uThreshold.value = thr;
          m.uniforms.uSubpix.value = sub;
        }
        compMat.uniforms.uOn.value = on ? 1 : 0;
        compMat.uniforms.uXray.value = xOn ? 1 : 0;
        camera.updateMatrixWorld();
        loupeNdc.copy(loupeWorld).project(camera);
        compMat.uniforms.uLoupe.value.set(loupeNdc.x * 0.5 + 0.5, loupeNdc.y * 0.5 + 0.5);

        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        fsq.run(toLdrMat, ldrRT);
        if (statFrame++ % 20 === 0) {
          fsq.run(statMat, statRT);
          renderer.readRenderTargetPixels(statRT, 0, 0, STAT_W, STAT_H, statBuf);
          let s = 0;
          for (let i = 0; i < STAT_W * STAT_H; i++) s += statBuf[i * 4];
          edgePct = (s / (STAT_W * STAT_H * 255)) * 100;
        }
        fsq.run(compMat, null);
      };
      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        tNow = t;
        ico.rotation.y = t * 0.25;
        ico.rotation.x = t * 0.12;
        frameMesh.rotation.y = -t * 0.18;
        thinRing.rotation.y = t * 0.2;
        const sub = p.subpixel ?? 0.85;
        return `Mode ${on ? 'FXAA / EDGE AA' : 'RAW ALIASED'} · Edge Pixels ${edgePct.toFixed(1)}% · Subpixel Blend ${on ? sub.toFixed(2) : '—'}`;
      };
      disposePost = () => {
        [sceneRT, ldrRT, statRT].forEach((rt) => rt.dispose());
        [toLdrMat, statMat, compMat].forEach((m) => m.dispose());
        fsq.dispose();
      };
    } else if (conceptId === 'displacement-tessellation') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x07080c);
      floorGrid.visible = false;
      hemi.intensity = 0.3;
      keyLight.visible = false;

      const HS = 256;
      const rockTex = heightToTextures(makeCragHeight(HS, 'rock'), HS, 14);
      const slabTex = heightToTextures(makeCragHeight(HS, 'slab'), HS, 14);

      const makeMat = (color: number, tex: { height: THREE.DataTexture; normal: THREE.DataTexture }, side: THREE.Side) =>
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.95,
          metalness: 0.02,
          envMapIntensity: 0.15,
          normalMap: tex.normal,
          normalScale: new THREE.Vector2(1.2, 1.2),
          displacementMap: tex.height,
          displacementScale: 0.25,
          displacementBias: -0.125,
          side,
        });
      const rockMat = makeMat(0x8d8579, rockTex, THREE.FrontSide);
      const slabMat = makeMat(0xa09c96, slabTex, THREE.DoubleSide);
      const wireOf = (tex: { height: THREE.DataTexture }) =>
        new THREE.MeshStandardMaterial({
          color: 0x000000,
          emissive: 0x22d3ee,
          emissiveIntensity: 1.6,
          wireframe: true,
          displacementMap: tex.height,
          displacementScale: 0.25,
          displacementBias: -0.125,
          side: THREE.DoubleSide,
        });
      const rockWireMat = wireOf(rockTex);
      const slabWireMat = wireOf(slabTex);

      const SPH = [[28, 18], [80, 56], [200, 128]];
      const PLN = [14, 56, 160];
      const rockMesh = new THREE.Mesh(new THREE.SphereGeometry(1.55, 8, 6), rockMat);
      rockMesh.position.set(-2.4, 1.75, 0);
      rockMesh.castShadow = true;
      rockMesh.receiveShadow = true;
      const slabMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4, 4, 4), slabMat);
      slabMesh.position.set(2.5, 1.85, 0.3);
      slabMesh.rotation.y = -0.4;
      slabMesh.castShadow = true;
      slabMesh.receiveShadow = true;
      const rockWire = new THREE.Mesh(rockMesh.geometry, rockWireMat);
      const slabWire = new THREE.Mesh(slabMesh.geometry, slabWireMat);
      rockWire.visible = false;
      slabWire.visible = false;
      rockMesh.add(rockWire);
      slabMesh.add(slabWire);
      scene.add(rockMesh, slabMesh);

      const slabBlock = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a2825, roughness: 1 }));
      slabBlock.position.set(0, 0, -0.56);
      slabBlock.castShadow = true;
      slabBlock.receiveShadow = true;
      slabMesh.add(slabBlock);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 0.3, 64), new THREE.MeshStandardMaterial({ color: 0x1b1a1c, roughness: 0.9 }));
      plate.position.y = -0.15;
      plate.receiveShadow = true;
      scene.add(plate);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a2825, roughness: 1 }));
      stand.position.set(2.5, 0.2, 0.0);
      stand.castShadow = true;
      scene.add(stand);

      // Low grazing key spotlight skims every ridge → silhouette + self-shadow unmistakable
      const spot = new THREE.SpotLight(0xffe3c0, 900, 0, 0.62, 0.35, 2);
      spot.position.set(-9.5, 2.4, 4.5);
      spot.target.position.set(0, 1.7, 0);
      spot.castShadow = true;
      spot.shadow.mapSize.set(2048, 2048);
      spot.shadow.bias = -0.0004;
      spot.shadow.normalBias = 0.02;
      spot.shadow.camera.near = 4;
      spot.shadow.camera.far = 30;
      scene.add(spot, spot.target);
      const rim = new THREE.DirectionalLight(0x6b8cff, 0.5);
      rim.position.set(6, 5, -8);
      scene.add(rim);

      let curLevel = -1;
      let sphVerts = 0;
      let plnVerts = 0;
      const setLevel = (lv: number) => {
        if (lv === curLevel) return;
        curLevel = lv;
        const oldS = rockMesh.geometry;
        const oldP = slabMesh.geometry;
        const sg = new THREE.SphereGeometry(1.55, SPH[lv][0], SPH[lv][1]);
        const pg = new THREE.PlaneGeometry(3.4, 3.4, PLN[lv], PLN[lv]);
        rockMesh.geometry = sg;
        rockWire.geometry = sg;
        slabMesh.geometry = pg;
        slabWire.geometry = pg;
        oldS.dispose();
        oldP.dispose();
        sphVerts = sg.attributes.position.count;
        plnVerts = pg.attributes.position.count;
      };

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const lv = Math.max(0, Math.min(2, Math.round(p.subdiv ?? 2)));
        setLevel(lv);
        const h = on ? p.height ?? 0.25 : 0;
        for (const m of [rockMat, slabMat, rockWireMat, slabWireMat]) {
          m.displacementScale = h;
          m.displacementBias = -h * 0.5;
        }
        rockWire.visible = xOn;
        slabWire.visible = xOn;
        const verts = on && h > 0.001 ? sphVerts + plnVerts : 0;
        return `Displaced Vertices ${verts.toLocaleString()} · Height Scale ${h.toFixed(2)} m · Silhouette ${on && h > 0.001 ? 'TRUE 3D' : 'FLAT'}`;
      };
    } else if (conceptId === 'decals') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color(0x0a0b10);
      floorGrid.visible = false;
      hemi.intensity = 0.55;
      keyLight.intensity = 2.6;
      keyLight.color.set(0xffe9cf);
      keyLight.position.set(6, 9, 6);
      keyLight.shadow.mapSize.set(2048, 2048);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8e8a84, roughness: 0.92, metalness: 0.02, envMapIntensity: 0.4 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x6f6d6b, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.3 });
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x474b53, roughness: 0.55, metalness: 0.45, envMapIntensity: 0.8 });
      const targets: THREE.Mesh[] = [];
      const addSolid = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, decalTarget = true) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        if (decalTarget) targets.push(m);
        return m;
      };

      // Armored floor slabs (3×3, tiny height jitter so seams are real geometry)
      const floorSlabs: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const jit = (((i * 5 + j * 3) % 4) - 1.5) * 0.008;
          floorSlabs.push(addSolid(new THREE.BoxGeometry(2.92, 0.3, 2.92), plateMat, (i - 1) * 3, -0.15 + jit, (j - 1) * 3));
        }
      }
      // Two perpendicular walls forming an inside corner at (-4.5, *, -4.5)
      const wallA = addSolid(new THREE.BoxGeometry(0.5, 5.5, 9.5), wallMat, -4.75, 2.75, 0);
      const wallB = addSolid(new THREE.BoxGeometry(9.5, 5.5, 0.5), wallMat, 0, 2.75, -4.75);
      // Curved stone pillars with plinth + capital
      const pillar1 = addSolid(new THREE.CylinderGeometry(0.8, 0.8, 4.6, 64, 8), stoneMat, -1.4, 2.3, -2.4);
      addSolid(new THREE.CylinderGeometry(1.05, 1.15, 0.4, 48), stoneMat, -1.4, 0.2, -2.4, false);
      addSolid(new THREE.CylinderGeometry(1.1, 0.95, 0.4, 48), stoneMat, -1.4, 4.8, -2.4, false);
      addSolid(new THREE.CylinderGeometry(0.65, 0.65, 4.2, 48, 4), stoneMat, 2.2, 2.1, -3.3, false);
      // Stairs rising toward -z on the right
      const stairs: THREE.Mesh[] = [];
      for (let k = 0; k < 4; k++) {
        stairs.push(addSolid(new THREE.BoxGeometry(3.2, 0.3 * (k + 1), 0.75), stoneMat, 2.6, 0.15 * (k + 1), 1.4 - k * 0.75));
      }
      scene.updateMatrixWorld(true);

      const helper = new THREE.Object3D();
      const eul = new THREE.Euler();
      const orient = (point: THREE.Vector3, normal: THREE.Vector3, roll: number) => {
        helper.position.copy(point);
        helper.up.set(0, 1, 0);
        if (Math.abs(normal.y) > 0.99) {
          eul.set(-Math.PI / 2 * Math.sign(normal.y), 0, roll);
        } else {
          helper.lookAt(point.clone().add(normal.clone().multiplyScalar(10)));
          helper.rotateZ(roll);
          eul.copy(helper.rotation);
        }
        return eul.clone();
      };

      interface DecalDef {
        tex: THREE.CanvasTexture;
        point: THREE.Vector3;
        normal: THREE.Vector3;
        roll: number;
        size: [number, number, number];
        targets: THREE.Mesh[];
        mat: THREE.MeshStandardMaterial;
        group: THREE.Group;
        meshes: THREE.Mesh[];
        box: THREE.LineSegments | null;
      }
      const mkMat = (tex: THREE.CanvasTexture, emissive = 0x000000) =>
        new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
          roughness: 0.85,
          metalness: 0.0,
          emissive,
          emissiveMap: emissive ? tex : null,
          emissiveIntensity: emissive ? 0.35 : 0,
        });
      const craterTex = makeDecalTexture('crater');
      const stencilTex = makeDecalTexture('stencil');
      const crackTex = makeDecalTexture('crack');
      const mkDef = (
        tex: THREE.CanvasTexture,
        point: THREE.Vector3,
        normal: THREE.Vector3,
        roll: number,
        size: [number, number, number],
        tg: THREE.Mesh[],
        emissive = 0
      ): DecalDef => ({ tex, point, normal: normal.normalize(), roll, size, targets: tg, mat: mkMat(tex, emissive), group: new THREE.Group(), meshes: [], box: null });
      const defs: DecalDef[] = [
        mkDef(craterTex, new THREE.Vector3(-1.4 + 0.6 * 0.8, 1.9, -2.4 + 0.8 * 0.8), new THREE.Vector3(0.6, 0, 0.8), 0, [1.9, 1.9, 1.3], [pillar1]),
        mkDef(stencilTex, new THREE.Vector3(2.6, 0.05, 2.3), new THREE.Vector3(0, 1, 0), 0.2, [2.6, 2.6, 1.0], [...floorSlabs, ...stairs]),
        mkDef(crackTex, new THREE.Vector3(-4.5, 1.9, -4.5), new THREE.Vector3(1, 0, 1), 0.3, [3.2, 3.2, 1.7], [wallA, wallB]),
      ];
      defs.forEach((d) => scene.add(d.group));

      const boxMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, depthTest: false });
      const rebuild = (scale: number) => {
        for (const d of defs) {
          d.meshes.forEach((m) => {
            d.group.remove(m);
            m.geometry.dispose();
          });
          d.meshes = [];
          if (d.box) {
            d.group.remove(d.box);
            d.box.geometry.dispose();
            d.box = null;
          }
          const size = new THREE.Vector3(d.size[0] * scale, d.size[1] * scale, d.size[2]);
          const rot = orient(d.point, d.normal, d.roll);
          for (const t of d.targets) {
            const g = new DecalGeometry(t, d.point, rot, size);
            if (g.attributes.position.count === 0) {
              g.dispose();
              continue;
            }
            const m = new THREE.Mesh(g, d.mat);
            m.renderOrder = 2;
            d.group.add(m);
            d.meshes.push(m);
          }
          d.box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), boxMat);
          d.box.position.copy(d.point);
          d.box.rotation.copy(rot);
          d.box.renderOrder = 20;
          d.group.add(d.box);
        }
      };
      let curScale = -1;
      disposeExtra = () => {
        for (const d of defs) {
          d.meshes.forEach((m) => m.geometry.dispose());
          d.mat.dispose();
          d.tex.dispose();
        }
        boxMat.dispose();
      };

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const scale = p.scale ?? 1;
        if (scale !== curScale) {
          curScale = scale;
          rebuild(scale);
        }
        const op = Math.max(0, Math.min(1, (p.opacity ?? 100) / 100));
        for (const d of defs) {
          d.mat.opacity = op;
          d.meshes.forEach((m) => (m.visible = on));
          if (d.box) d.box.visible = xOn;
        }
        return on
          ? `Active Decals ${defs.length} · Projection CONFORMAL · Opacity ${(op * 100).toFixed(0)}%`
          : 'Active Decals 0 · Projection NONE · Opacity —';
      };
    } else if (conceptId === 'foliage-translucency') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      floorGrid.visible = false;
      scene.environment = null;
      scene.background = new THREE.Color(0x120d08);
      hemi.visible = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.38;

      const sunDir = new THREE.Vector3();
      const setSun = (deg: number) => {
        const a = (deg * Math.PI) / 180;
        sunDir.set(Math.sin(a), 0.26, Math.cos(a)).normalize();
      };
      setSun(145);
      keyLight.color.set(0xffd9a0);
      keyLight.intensity = 2.4;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.far = 40;
      keyLight.shadow.camera.updateProjectionMatrix();

      const foliageU = {
        uTime: { value: 0 },
        uSunDir: { value: sunDir },
        uSunColor: { value: new THREE.Color(1.0, 0.82, 0.5) },
        uTrans: { value: 1.3 },
        uOn: { value: 1 },
        uXray: { value: 0 },
      };
      const foliageMat = new THREE.ShaderMaterial({
        uniforms: foliageU,
        side: THREE.DoubleSide,
        vertexShader: `
          uniform float uTime;
          attribute vec2 aVar;
          varying vec3 vN;
          varying vec3 vWP;
          varying vec2 vUv;
          varying vec2 vVar;
          void main() {
            vec3 p = position;
            float tip = uv.y * uv.y;
            float ph = aVar.x * 6.2831;
            float sway = sin(uTime * 1.25 + p.x * 0.8 + p.z * 0.6 + ph);
            float flut = sin(uTime * 4.3 + ph * 3.0 + p.y * 2.0);
            p += vec3(sway * 0.06, flut * 0.02, sway * 0.04) * tip;
            vWP = (modelMatrix * vec4(p, 1.0)).xyz;
            vN = normalize(mat3(modelMatrix) * normal);
            vUv = uv;
            vVar = aVar;
            gl_Position = projectionMatrix * viewMatrix * vec4(vWP, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir, uSunColor;
          uniform float uTrans, uOn, uXray;
          varying vec3 vN;
          varying vec3 vWP;
          varying vec2 vUv;
          varying vec2 vVar;
          void main() {
            vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y);
            float shape = pow(max(sin(3.14159265 * pow(clamp(q.y, 0.0, 1.0), 0.7)), 0.0), 0.75);
            shape *= 1.0 - 0.05 * abs(sin(q.y * 38.0));
            if (abs(q.x) > shape || q.y > 0.995) discard;
            float ax = abs(q.x) / max(shape, 0.001);
            // Thickness: midrib + side veins are thick (block light); lamina and margins are thin
            float w = mix(0.1, 0.018, q.y);
            float mid = 1.0 - smoothstep(w * 0.5, w, abs(q.x));
            float sv = abs(fract(q.y * 7.0 - abs(q.x) * 1.7) - 0.5) * 2.0;
            float side = (1.0 - smoothstep(0.0, 0.2, sv)) * smoothstep(1.0, 0.25, ax) * 0.65;
            float thick = clamp(mid + side, 0.0, 1.0);
            float mask = clamp(1.0 - thick * 0.8 + smoothstep(0.55, 1.0, ax) * 0.2, 0.0, 1.0);

            vec3 base = mix(vec3(0.06, 0.2, 0.03), vec3(0.2, 0.42, 0.05), vVar.x);
            base = mix(base, base * 1.5 + vec3(0.05, 0.05, 0.0), thick * 0.6);

            vec3 N = normalize(vN);
            if (!gl_FrontFacing) N = -N;
            vec3 V = normalize(cameraPosition - vWP);
            vec3 L = normalize(uSunDir);
            float ndl = dot(N, L);
            float occ = 0.35 + 0.65 * vVar.y;
            vec3 amb = mix(vec3(0.04, 0.035, 0.02), vec3(0.17, 0.2, 0.22), N.y * 0.5 + 0.5) * occ;
            vec3 col = base * (uSunColor * max(ndl, 0.0) * 1.35 * (0.5 + 0.5 * occ) + amb);

            // Two-sided back-translucency: pow(saturate(dot(V, -L)), 3) × thickness mask × warm yellow-green
            float back = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0);
            float through = 0.35 + 0.65 * clamp(-ndl, 0.0, 1.0);
            float tr = back * mask * through * occ;
            vec3 warm = vec3(0.5, 1.0, 0.12);
            col += uOn * uTrans * tr * warm * uSunColor * 1.35;

            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              float t = clamp(tr * uTrans * 1.6, 0.0, 1.0);
              vec3 x = mix(vec3(0.05, 0.02, 0.16), vec3(0.1, 0.9, 0.5), t);
              x = mix(x, vec3(1.0, 1.0, 0.6), smoothstep(0.75, 1.0, t));
              x = mix(x, vec3(0.85, 0.25, 0.85), thick * 0.5 * (1.0 - t));
              gl_FragColor = vec4(x, 1.0);
            }
          }
        `,
      });

      // Golden sky + sun disc (infinitely far: follows the camera)
      const skyMat = new THREE.ShaderMaterial({
        uniforms: { uSunDir: { value: sunDir }, uXray: foliageU.uXray },
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          uniform float uXray;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            float h = clamp(d.y, 0.0, 1.0);
            vec3 col = mix(vec3(1.0, 0.55, 0.2) * 0.75, vec3(0.2, 0.32, 0.5), pow(h, 0.45));
            col = mix(col, vec3(0.05, 0.06, 0.03), smoothstep(0.0, 0.25, -d.y));
            float s = max(dot(d, normalize(uSunDir)), 0.0);
            col += vec3(1.0, 0.85, 0.5) * (pow(s, 700.0) * 40.0 + pow(s, 28.0) * 0.9 + pow(s, 4.0) * 0.3);
            col *= mix(1.0, 0.12, uXray);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat);
      sky.renderOrder = -100;
      sky.frustumCulled = false;
      scene.add(sky);

      const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b2412, roughness: 1 }));
      ground.receiveShadow = true;
      scene.add(ground);

      // Branch framework + leaves + fern fronds
      const rnd = mulberry32(2024);
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x35261a, roughness: 0.95 });
      const leafSpecs: LeafSpec[] = [];
      const frondSpecs: LeafSpec[] = [];
      const addWood = (curve: THREE.Curve<THREE.Vector3>, r: number) => {
        const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, r, 7, false), woodMat);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      };
      const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      const randUp = () => V3(rnd() - 0.5, rnd() * 0.6 + 0.2, rnd() - 0.5).normalize();

      const trunk = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.1, 1.2, -0.05), V3(-0.05, 2.4, 0.1), V3(0.05, 3.3, 0)]);
      addWood(trunk, 0.1);
      const NB = 9;
      for (let b = 0; b < NB; b++) {
        const az = (b / NB) * Math.PI * 2 + rnd() * 0.5;
        const y0 = 1.5 + (b / NB) * 1.9;
        const len = 1.7 + rnd() * 1.1;
        const rise = 0.25 + rnd() * 0.45;
        const dirH = V3(Math.cos(az), 0, Math.sin(az));
        const p0 = trunk.getPoint(Math.min(1, y0 / 3.3));
        const pts = [0, 0.33, 0.66, 1].map((t) => p0.clone().addScaledVector(dirH, t * len).add(V3(0, t * rise * len - t * t * 0.35, 0)));
        const curve = new THREE.CatmullRomCurve3(pts);
        addWood(curve, 0.045);
        const nL = 11 + Math.floor(rnd() * 4);
        for (let k = 0; k < nL; k++) {
          const t = 0.25 + (k / nL) * 0.75;
          const base = curve.getPoint(t);
          const tan = curve.getTangent(t);
          const yaw = (rnd() - 0.5) * 2.4;
          const dir = tan.clone().applyAxisAngle(V3(0, 1, 0), yaw).add(V3(0, rnd() * 0.5 - 0.1, 0)).normalize();
          const occ = Math.min(1, 0.25 + t * 0.7 + (base.y - 1.2) * 0.12);
          leafSpecs.push({ base, dir, up: randUp(), len: 0.85 + rnd() * 0.55, width: 0.46 + rnd() * 0.3, curl: 0.18 + rnd() * 0.3, seed: rnd(), occ });
        }
        // Terminal leaf cluster
        for (let k = 0; k < 3; k++) {
          const base = curve.getPoint(1);
          const dir = curve.getTangent(1).applyAxisAngle(V3(0, 1, 0), (k - 1) * 0.7).add(V3(0, 0.1, 0)).normalize();
          leafSpecs.push({ base, dir, up: randUp(), len: 1.0 + rnd() * 0.4, width: 0.55 + rnd() * 0.25, curl: 0.25, seed: rnd(), occ: 1 });
        }
      }

      // Fern fronds arching out of the ground
      const NF = 7;
      for (let f = 0; f < NF; f++) {
        const az = (f / NF) * Math.PI * 2 + rnd() * 0.4;
        const outward = V3(Math.cos(az), 0, Math.sin(az));
        const base = outward.clone().multiplyScalar(0.3 + rnd() * 0.9);
        const L = 1.9 + rnd() * 0.8;
        const dir0 = outward.clone().multiplyScalar(0.8).add(V3(0, 0.75, 0)).normalize();
        const P = (t: number) => base.clone().addScaledVector(dir0, t * L).add(V3(0, -t * t * L * 0.55, 0));
        const rachis = new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(P));
        addWood(rachis, 0.014);
        const pairs = 17;
        for (let i = 0; i < pairs; i++) {
          const t = 0.1 + (i / (pairs - 1)) * 0.87;
          const pt = rachis.getPoint(t);
          const tg = rachis.getTangent(t);
          const lat = new THREE.Vector3().crossVectors(tg, V3(0, 1, 0)).normalize();
          const ll = 0.55 * (1 - 0.72 * t) + 0.08;
          for (const sgn of [-1, 1]) {
            const dir = lat.clone().multiplyScalar(sgn * 0.85).addScaledVector(tg, 0.5).add(V3(0, -0.12, 0)).normalize();
            frondSpecs.push({ base: pt, dir, up: V3(0, 1, 0).addScaledVector(tg, 0.2).normalize(), len: ll, width: 0.16, curl: 0.12, seed: rnd(), occ: 0.55 + rnd() * 0.3 });
          }
        }
      }
      const leafMesh = new THREE.Mesh(buildLeafGeometry(leafSpecs, 4, 8), foliageMat);
      const frondMesh = new THREE.Mesh(buildLeafGeometry(frondSpecs, 2, 4), foliageMat);
      leafMesh.frustumCulled = false;
      frondMesh.frustumCulled = false;
      scene.add(leafMesh, frondMesh);

      const camDir = new THREE.Vector3();
      let lastAngle = -1;
      placeCamera = () => {
        orbit.theta = Math.max(Math.PI / 2 - 1.1, Math.min(Math.PI / 2 + 1.1, orbit.theta));
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      };
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const tr = p.translucency ?? 1.3;
        const ang = p.angle ?? 145;
        if (ang !== lastAngle) {
          lastAngle = ang;
          setSun(ang);
          keyLight.position.copy(sunDir).multiplyScalar(14);
          keyLight.target.position.set(0, 1.5, 0);
          keyLight.target.updateMatrixWorld();
        }
        foliageU.uTime.value = t;
        foliageU.uTrans.value = tr;
        foliageU.uOn.value = on ? 1 : 0;
        foliageU.uXray.value = xOn ? 1 : 0;
        camDir.copy(camera.position).sub(V3(0, orbit.targetY, 0)).normalize();
        const glow = Math.pow(Math.max(0, Math.min(1, camDir.dot(sunDir.clone().negate()))), 3) * 100;
        return `Translucency ${on ? tr.toFixed(2) : '0.00'} · Backlit Glow ${glow.toFixed(0)}% · Shading ${on ? 'TWO-SIDED SSS' : 'OPAQUE'}`;
      };
    } else if (conceptId === 'emissive-surfaces') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x020308);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2;
      orbit.phi = 1.2;
      placeCamera = makeClampedPlacer(camera, orbit, new THREE.Vector3(0, 1.9, -1), 0.9);
      scene.add(new THREE.AmbientLight(0xffffff, 0.04));

      const CYAN = 0x22d3ee;
      const AMBER = 0xfbbf24;
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a1e2a, roughness: 0.14, metalness: 0.55 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x4a5162, roughness: 0.88, metalness: 0.0 });
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3c4356, roughness: 0.32, metalness: 0.45 });
      const xrayBlack = new THREE.MeshBasicMaterial({ color: 0x000000 });
      const solids: Array<[THREE.Mesh, THREE.Material]> = [];
      const addSolid = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
        solids.push([m, mat]);
        return m;
      };
      addSolid(new THREE.BoxGeometry(14, 0.3, 11.5), floorMat, 0, -0.15, 0.25);
      addSolid(new THREE.BoxGeometry(14, 6.5, 0.4), wallMat, 0, 3.25, -5.7);
      addSolid(new THREE.BoxGeometry(0.4, 6.5, 11.5), wallMat, -7, 3.25, 0.25);
      addSolid(new THREE.BoxGeometry(0.4, 6.5, 11.5), wallMat, 7, 3.25, 0.25);
      const pillarGeo = new THREE.CylinderGeometry(0.45, 0.5, 3.6, 20);
      for (const [px, pz] of [[-3.6, -3.0], [3.6, -3.0], [-3.6, 1.2], [3.6, 1.2]] as Array<[number, number]>) {
        addSolid(pillarGeo, pillarMat, px, 1.8, pz);
      }
      addSolid(new THREE.CylinderGeometry(1.0, 1.2, 0.4, 32), pillarMat, 0, 0.2, -1.5);

      // Neon strips: [x, y, z, w, h, d, colour]
      const stripDefs: Array<[number, number, number, number, number, number, number]> = [
        [0, 1.0, -5.45, 10, 0.12, 0.1, CYAN],
        [0, 4.6, -5.45, 10, 0.12, 0.1, CYAN],
        [-2.5, 2.8, -5.45, 0.12, 3.6, 0.1, AMBER],
        [2.5, 2.8, -5.45, 0.12, 3.6, 0.1, AMBER],
        [-6.75, 1.6, -0.5, 0.1, 0.12, 9, AMBER],
        [-6.75, 3.6, -0.5, 0.1, 0.12, 9, AMBER],
        [6.75, 1.6, -0.5, 0.1, 0.12, 9, CYAN],
        [6.75, 3.6, -0.5, 0.1, 0.12, 9, CYAN],
      ];
      const cyanMat = new THREE.MeshStandardMaterial({ color: 0x050608, emissive: CYAN, emissiveIntensity: 1 });
      const amberMat = new THREE.MeshStandardMaterial({ color: 0x050608, emissive: AMBER, emissiveIntensity: 1 });
      const coreMat = new THREE.MeshStandardMaterial({ color: 0x050608, emissive: 0xcffafe, emissiveIntensity: 1, roughness: 0.2 });
      const haloCyan = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const haloAmber = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const haloCore = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });

      const bounceLights: Array<{ light: THREE.PointLight; sphere: THREE.Mesh; gain: number }> = [];
      const sphereGeo = new THREE.SphereGeometry(1, 24, 14);
      const addBounce = (hex: number, x: number, y: number, z: number, gain: number, shadow: boolean) => {
        const light = new THREE.PointLight(hex, 0, 4.5, 2);
        light.position.set(x, y, z);
        if (shadow) {
          light.castShadow = true;
          light.shadow.mapSize.set(512, 512);
          light.shadow.bias = -0.003;
          light.shadow.camera.near = 0.2;
        }
        scene.add(light);
        const sphere = new THREE.Mesh(
          sphereGeo,
          new THREE.MeshBasicMaterial({ color: hex, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false })
        );
        sphere.position.copy(light.position);
        sphere.visible = false;
        scene.add(sphere);
        bounceLights.push({ light, sphere, gain });
      };
      for (const [x, y, z, w, h, d, hex] of stripDefs) {
        addSolid(new THREE.BoxGeometry(w, h, d), hex === CYAN ? cyanMat : amberMat, x, y, z);
        solids.pop(); // strips stay emissive in X-Ray
        const last = scene.children[scene.children.length - 1] as THREE.Mesh;
        last.castShadow = false;
        const halo = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h + 0.22, d + 0.22), hex === CYAN ? haloCyan : haloAmber);
        halo.position.set(x, y, z);
        scene.add(halo);
        // Synced bounce light: pulled off the wall towards the room centre
        const lx = x < -6 ? x + 0.8 : x > 6 ? x - 0.8 : x;
        const lz = Math.abs(z + 5.45) < 0.01 ? z + 0.8 : z;
        if (w > 5) {
          for (const f of [-0.28, 0.28]) addBounce(hex, lx + f * w, y, lz, 1, false);
        } else {
          addBounce(hex, lx, y, lz, d > 5 ? 1.7 : 0.9, false);
        }
      }
      // Hovering energy core + rings, with the only shadow-casting light
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 2), coreMat);
      core.castShadow = false;
      scene.add(core);
      const coreHalo = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), haloCore);
      scene.add(coreHalo);
      const ringGeo = new THREE.TorusGeometry(1.0, 0.04, 10, 64);
      const rings = [0, 1].map((i) => {
        const r = new THREE.Mesh(ringGeo, i === 0 ? amberMat : cyanMat);
        scene.add(r);
        return r;
      });
      addBounce(0xa5f3fc, 0, 2.4, -1.5, 1.6, true);
      const coreLight = bounceLights[bounceLights.length - 1].light;

      disposeExtra = () => {
        for (const [m, orig] of solids) m.material = orig;
        xrayBlack.dispose();
      };

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const power = p.power ?? 3.2;
        const radius = p.radius ?? 4.5;
        const eI = on ? power : 1.0;
        cyanMat.emissiveIntensity = eI;
        amberMat.emissiveIntensity = eI;
        coreMat.emissiveIntensity = eI * 1.1;
        const haloK = on ? 0.2 * Math.min(1.6, power / 3.2) : 0;
        haloCyan.opacity = haloK;
        haloAmber.opacity = haloK;
        haloCore.opacity = on ? 0.16 * Math.min(1.6, power / 3.2) : 0;
        const coreY = 2.4 + Math.sin(t * 1.3) * 0.18;
        core.position.set(0, coreY, -1.5);
        coreHalo.position.copy(core.position);
        core.rotation.y = t * 0.6;
        rings[0].position.copy(core.position);
        rings[1].position.copy(core.position);
        rings[0].rotation.set(t * 0.7, t * 0.4, 0);
        rings[1].rotation.set(Math.PI / 2 + Math.sin(t * 0.5) * 0.4, t * -0.6, 0);
        coreLight.position.copy(core.position);
        for (const b of bounceLights) {
          b.light.intensity = on && !xOn ? power * 8 * b.gain : 0;
          b.light.distance = b === bounceLights[bounceLights.length - 1] ? radius * 1.3 : radius;
          b.sphere.visible = xOn && on;
          b.sphere.scale.setScalar(b.light.distance);
          if (b.light === coreLight) b.sphere.position.copy(core.position);
        }
        for (const [m, orig] of solids) m.material = xOn ? xrayBlack : orig;
        return `Emissive Power ${eI.toFixed(1)}× · Bounce Lights ${on ? bounceLights.length : 0} · ${on ? 'SELF + BOUNCE' : 'UNLIT STICKER'}`;
      };
    }
 else if (conceptId === 'caustics') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x0a1620);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      orbit.phi = 0.95;

      const WATER_Y = 0;
      const sunDir = new THREE.Vector3(0.4, 1.0, 0.3).normalize();
      const causticU = {
        uTime: { value: 0 },
        uIntensity: { value: 1.4 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uWaterY: { value: WATER_Y },
        uSunDir: { value: sunDir },
      };
      const makeCausticMat = (base: number, tile: number) =>
        new THREE.ShaderMaterial({
          uniforms: { ...causticU, uBase: { value: new THREE.Color(base) }, uTile: { value: tile } },
          vertexShader: `
            varying vec3 vWP;
            varying vec3 vN;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWP = wp.xyz;
              vN = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform float uTime, uIntensity, uOn, uXray, uWaterY, uTile;
            uniform vec3 uSunDir, uBase;
            varying vec3 vWP;
            varying vec3 vN;
            vec2 hash2(vec2 p) {
              p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
              return fract(sin(p) * 43758.5453);
            }
            // F2 - F1 Voronoi edge distance with animated feature points
            float vor(vec2 x, float t) {
              vec2 n = floor(x);
              vec2 f = fract(x);
              float d1 = 8.0, d2 = 8.0;
              for (int j = -1; j <= 1; j++) {
                for (int i = -1; i <= 1; i++) {
                  vec2 g = vec2(float(i), float(j));
                  vec2 o = hash2(n + g);
                  o = 0.5 + 0.5 * sin(t + 6.2831853 * o);
                  vec2 r = g + o - f;
                  float d = dot(r, r);
                  if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
                }
              }
              return sqrt(d2) - sqrt(d1);
            }
            float webLayer(vec2 p, float t) {
              return 1.0 - smoothstep(0.0, 0.22, vor(p, t));
            }
            // Dual-layer Voronoi focus field warped by a wave gradient (one colour channel)
            float causChannel(vec2 uv, float t, float scale) {
              vec2 w = vec2(sin(uv.y * 1.7 + t * 0.9) + 0.5 * sin(uv.y * 3.1 - t * 1.3),
                            sin(uv.x * 1.9 - t * 1.1) + 0.5 * sin(uv.x * 2.7 + t * 0.7)) * 0.14;
              vec2 p = (uv + w) * scale;
              float a = webLayer(p * 0.8, t * 0.55);
              float b = webLayer(p * 1.35 + vec2(7.3, 2.1), -t * 0.45 + 2.0);
              float c = 0.65 * a + 0.65 * b;
              return c * c;
            }
            void main() {
              vec3 N = normalize(vN);
              vec3 L = normalize(uSunDir);
              float ndl = max(dot(N, L), 0.0);
              vec3 an = abs(N);
              vec2 tuv = an.y > 0.5 ? vWP.xz : (an.x > an.z ? vWP.zy : vWP.xy);
              tuv *= uTile;
              vec2 g = abs(fract(tuv) - 0.5);
              float grout = smoothstep(0.455, 0.485, max(g.x, g.y));
              float chk = mod(floor(tuv.x) + floor(tuv.y), 2.0);
              vec3 base = uBase * (0.82 + 0.18 * chk);
              base = mix(base, vec3(0.07, 0.09, 0.11), grout * 0.85);

              float depth = max(uWaterY - vWP.y, 0.0);
              float sub = step(vWP.y, uWaterY);
              vec3 sunC = vec3(1.0, 0.95, 0.8);
              vec3 col;

              float spread = mix(0.03, 0.09, uXray);
              vec2 puv = vWP.xz + L.xz / L.y * (uWaterY - vWP.y);
              vec3 caus = vec3(causChannel(puv, uTime, 1.0 - spread),
                               causChannel(puv, uTime, 1.0),
                               causChannel(puv, uTime, 1.0 + spread)) * sub;
              vec3 absorb = exp(-depth * vec3(0.30, 0.09, 0.05) * 0.6);
              vec3 amb = vec3(0.10, 0.22, 0.30);

              if (sub < 0.5) {
                col = base * (0.3 + 0.9 * ndl * sunC);
              } else if (uOn > 0.5) {
                vec3 focus = caus * uIntensity;
                col = base * (amb + sunC * ndl * absorb * (0.16 + 1.9 * focus));
                col += focus * ndl * absorb * vec3(0.20, 0.30, 0.26);
              } else {
                col = base * (amb + vec3(0.45, 0.62, 0.70) * (0.5 + 0.5 * ndl) * absorb * 0.8);
              }
              col = mix(col, vec3(0.02, 0.2, 0.3), (1.0 - exp(-depth * 0.12)) * sub);

              gl_FragColor = vec4(col, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              if (uXray > 0.5) {
                gl_FragColor = vec4(caus * max(uIntensity, 0.35) * 1.15, 1.0);
              }
            }
          `,
        });

      const stoneMat = makeCausticMat(0xcdbf9f, 1.6);
      const tileMat = makeCausticMat(0x8fb4c0, 1.7);
      const rimMat = makeCausticMat(0xb9b2a2, 1.2);

      // Basin: tiled floor + four low rim walls (top just above the waterline)
      const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        scene.add(m);
        return m;
      };
      addBox(10.8, 0.4, 10.8, 0, -3.2, 0, tileMat);
      addBox(10.8, 3.75, 0.5, 0, -1.525, 5.25, rimMat);
      addBox(10.8, 3.75, 0.5, 0, -1.525, -5.25, rimMat);
      addBox(0.5, 3.75, 10.8, 5.25, -1.525, 0, rimMat);
      addBox(0.5, 3.75, 10.8, -5.25, -1.525, 0, rimMat);

      // Submerged ruin: broken columns, a toppled drum, an altar and a lintel
      const colDefs: Array<[number, number, number, number]> = [
        [-2.5, -1.5, 2.7, 0.5],
        [2.2, -2.2, 2.1, 0.5],
        [-1.2, 1.8, 2.0, 0.45],
        [3.0, 2.4, 2.9, 0.5],
        [-3.4, 2.6, 1.4, 0.45],
      ];
      for (const [x, z, h, r] of colDefs) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h, 20), stoneMat);
        c.position.set(x, -3 + h / 2, z);
        scene.add(c);
      }
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.0, 20), stoneMat);
      drum.rotation.z = Math.PI / 2;
      drum.rotation.y = 0.5;
      drum.position.set(0.3, -2.5, 0.2);
      scene.add(drum);
      addBox(1.5, 0.8, 1.5, -0.2, -2.6, -3.2, stoneMat);
      addBox(3.4, 0.45, 0.9, 1.8, -1.0, 3.1, stoneMat);
      addBox(0.8, 1.5, 0.8, 0.7, -2.25, 3.1, stoneMat);
      addBox(0.8, 1.5, 0.8, 3.1, -2.25, 3.1, stoneMat);

      // Rippling translucent water surface
      const waterMat = new THREE.ShaderMaterial({
        uniforms: { uTime: causticU.uTime, uSunDir: causticU.uSunDir },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          uniform float uTime;
          varying vec3 vWP;
          varying vec3 vN;
          float h(vec2 p) {
            return 0.05 * sin(p.x * 1.6 + uTime * 1.1) + 0.04 * sin(p.y * 2.1 - uTime * 1.4 + p.x * 0.7)
                 + 0.025 * sin((p.x + p.y) * 3.3 + uTime * 2.0);
          }
          void main() {
            vec2 q = position.xz;
            float e = 0.05;
            vN = normalize(vec3(h(q - vec2(e, 0.0)) - h(q + vec2(e, 0.0)), 2.0 * e, h(q - vec2(0.0, e)) - h(q + vec2(0.0, e))));
            vec3 p = position;
            p.y += h(q);
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWP = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uSunDir;
          varying vec3 vWP;
          varying vec3 vN;
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vWP);
            float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
            vec3 R = reflect(-V, N);
            vec3 sky = mix(vec3(0.55, 0.75, 0.95), vec3(0.2, 0.45, 0.85), clamp(R.y, 0.0, 1.0));
            float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 300.0) * 3.0;
            vec3 col = mix(vec3(0.05, 0.35, 0.45), sky, fres) + spec;
            gl_FragColor = vec4(col, clamp(0.16 + fres * 0.8 + spec, 0.0, 1.0));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(10, 10, 96, 96).rotateX(-Math.PI / 2), waterMat);
      water.position.y = WATER_Y;
      water.renderOrder = 5;
      scene.add(water);

      let causticTime = 0;
      updateScene = (_t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const inten = p.intensity ?? 1.4;
        const speed = p.speed ?? 1.0;
        causticTime += dt * speed;
        causticU.uTime.value = causticTime;
        causticU.uIntensity.value = inten;
        causticU.uOn.value = on ? 1 : 0;
        causticU.uXray.value = xOn ? 1 : 0;
        water.visible = !xOn;
        return `Caustic Gain ${on ? inten.toFixed(2) : '0.00'} · Dispersion ${on ? 'RGB' : 'NONE'} · Projection ${on ? 'ACTIVE' : 'OFF'}`;
      };
    }
 else if (conceptId === 'refraction') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x6fa8cf);
      floorGrid.visible = false;
      hemi.visible = true;
      hemi.color.set(0xdbeeff);
      hemi.groundColor.set(0x6b7a80);
      hemi.intensity = 1.1;
      keyLight.color.set(0xfff4e0);
      keyLight.intensity = 2.4;
      keyLight.castShadow = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2 + 0.35;
      orbit.phi = 1.0;
      placeCamera = makeClampedPlacer(camera, orbit, new THREE.Vector3(0, -0.5, 0), 1.1, 1.15);
      camera.near = 0.5;
      camera.far = 60;
      camera.updateProjectionMatrix();

      const FLOOR_Y = -2.2;
      // Bold checker + pebble floor texture
      const fc = document.createElement('canvas');
      fc.width = 1024;
      fc.height = 1024;
      const fctx = fc.getContext('2d');
      if (fctx) {
        const n = 10;
        const s = 1024 / n;
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            fctx.fillStyle = (i + j) % 2 === 0 ? '#f5e6c8' : '#1d3557';
            fctx.fillRect(i * s, j * s, s, s);
          }
        }
        fctx.strokeStyle = 'rgba(0,0,0,0.35)';
        fctx.lineWidth = 3;
        for (let i = 0; i <= n; i++) {
          fctx.beginPath();
          fctx.moveTo(i * s, 0);
          fctx.lineTo(i * s, 1024);
          fctx.moveTo(0, i * s);
          fctx.lineTo(1024, i * s);
          fctx.stroke();
        }
      }
      const floorTex = new THREE.CanvasTexture(fc);
      floorTex.colorSpace = THREE.SRGBColorSpace;
      floorTex.anisotropy = 8;
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(10.4, 0.3, 10.4),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 })
      );
      floor.position.y = FLOOR_Y - 0.15;
      scene.add(floor);

      const wallMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a4, roughness: 0.9 });
      const wallH = 2.85;
      const wallY = FLOOR_Y + wallH / 2 - 0.3;
      for (const [w, d, x, z] of [[10.8, 0.4, 0, 5.2], [10.8, 0.4, 0, -5.2], [0.4, 10.4, 5.2, 0], [0.4, 10.4, -5.2, 0]] as Array<[number, number, number, number]>) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
        wall.position.set(x, wallY, z);
        scene.add(wall);
      }

      // Scattered pebbles
      const pebbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 70);
      {
        const rnd = mulberry32(77);
        const dummy = new THREE.Object3D();
        const col = new THREE.Color();
        for (let i = 0; i < 70; i++) {
          dummy.position.set((rnd() - 0.5) * 9.2, FLOOR_Y + 0.04, (rnd() - 0.5) * 9.2);
          dummy.rotation.set(rnd() * 3, rnd() * 3, 0);
          dummy.scale.set(0.8 + rnd() * 1.1, 0.4 + rnd() * 0.4, 0.8 + rnd() * 0.9);
          dummy.updateMatrix();
          pebbles.setMatrixAt(i, dummy.matrix);
          col.setHSL(0.05 + rnd() * 0.12, 0.35 + rnd() * 0.3, 0.3 + rnd() * 0.3);
          pebbles.setColorAt(i, col);
        }
      }
      scene.add(pebbles);

      // Striped pole plunging diagonally through the surface
      const stripeCanvas = (a: string, b: string) => {
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 64;
        const cx = c.getContext('2d');
        if (cx) {
          cx.fillStyle = a;
          cx.fillRect(0, 0, 32, 32);
          cx.fillStyle = b;
          cx.fillRect(0, 32, 32, 32);
        }
        const tx = new THREE.CanvasTexture(c);
        tx.colorSpace = THREE.SRGBColorSpace;
        tx.wrapT = THREE.RepeatWrapping;
        tx.repeat.set(1, 9);
        return tx;
      };
      const poleBottom = new THREE.Vector3(1.2, FLOOR_Y, -0.9);
      const poleTop = new THREE.Vector3(-1.5, 2.8, 1.2);
      const poleDir = new THREE.Vector3().subVectors(poleTop, poleBottom);
      const poleLen = poleDir.length();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, poleLen, 18, 1),
        new THREE.MeshStandardMaterial({ map: stripeCanvas('#ef233c', '#ffffff'), roughness: 0.5 })
      );
      pole.position.copy(poleBottom).addScaledVector(poleDir, 0.5);
      pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), poleDir.clone().normalize());
      scene.add(pole);
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 3.8, 14, 1),
        new THREE.MeshStandardMaterial({ map: stripeCanvas('#2563eb', '#ffffff'), roughness: 0.5 })
      );
      post.position.set(2.8, FLOOR_Y + 1.9, -2.0);
      scene.add(post);

      const sunDir = new THREE.Vector3(-0.35, 0.75, 0.55).normalize();
      const refrU = {
        tUnder: { value: null as THREE.Texture | null },
        tDepth: { value: null as THREE.Texture | null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uViewProj: { value: new THREE.Matrix4() },
        uIor: { value: 1.33 },
        uRipple: { value: 1.0 },
        uTime: { value: 0 },
        uXray: { value: 0 },
        uNear: { value: 0.5 },
        uFar: { value: 60 },
        uSunDir: { value: sunDir },
      };
      const waterMat = new THREE.ShaderMaterial({
        uniforms: refrU,
        vertexShader: `
          varying vec3 vWP;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWP = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          #include <packing>
          uniform sampler2D tUnder, tDepth;
          uniform vec2 uRes;
          uniform mat4 uViewProj;
          uniform float uIor, uRipple, uTime, uXray, uNear, uFar;
          uniform vec3 uSunDir;
          varying vec3 vWP;
          vec3 skyCol(vec3 d) {
            float h = clamp(d.y, 0.0, 1.0);
            vec3 c = mix(vec3(0.78, 0.88, 0.95), vec3(0.18, 0.42, 0.82), pow(h, 0.55));
            float s = max(dot(d, normalize(uSunDir)), 0.0);
            return c + vec3(1.0, 0.9, 0.7) * (pow(s, 600.0) * 12.0 + pow(s, 24.0) * 0.25);
          }
          vec3 rippleNormal(vec2 p, float t) {
            vec2 s = vec2(0.0);
            s += vec2(0.8, 0.6) * (0.05 * 2.3 * cos(2.3 * dot(vec2(0.8, 0.6), p) - 1.3 * t));
            s += vec2(-0.5, 0.85) * (0.03 * 3.7 * cos(3.7 * dot(vec2(-0.5, 0.85), p) - 1.9 * t));
            s += vec2(0.95, -0.3) * (0.016 * 5.9 * cos(5.9 * dot(vec2(0.95, -0.3), p) - 2.6 * t));
            s += vec2(-0.2, -0.98) * (0.01 * 8.1 * cos(8.1 * dot(vec2(-0.2, -0.98), p) - 3.1 * t));
            return normalize(vec3(-s.x * uRipple * 0.4, 1.0, -s.y * uRipple * 0.4));
          }
          void main() {
            vec3 V = normalize(vWP - cameraPosition);
            vec3 N = rippleNormal(vWP.xz, uTime);
            vec3 R = refract(V, N, 1.0 / uIor);
            vec2 suv = gl_FragCoord.xy / uRes;
            float sd = texture2D(tDepth, suv).x;
            float viewDepth = -perspectiveDepthToViewZ(sd, uNear, uFar);
            vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
            float tUnderRay = viewDepth / max(dot(V, fwd), 0.05);
            float D = clamp(tUnderRay - length(vWP - cameraPosition), 0.0, 8.0);
            vec4 clip = uViewProj * vec4(vWP + R * D, 1.0);
            vec2 uvR = clamp(clip.xy / clip.w * 0.5 + 0.5, vec2(0.002), vec2(0.998));
            vec2 off = uvR - suv;
            vec3 under = texture2D(tUnder, uvR).rgb;
            float k = clamp((uIor - 1.0) * 3.0, 0.0, 1.0);
            under = mix(under, under * vec3(0.5, 0.82, 0.92), (1.0 - exp(-D * 0.2)) * k * 0.85);
            float F0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
            float cosi = max(dot(N, -V), 0.0);
            float F = F0 + (1.0 - F0) * pow(1.0 - cosi, 5.0);
            vec3 col = mix(under, skyCol(reflect(V, N)), F);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              vec2 px = off * uRes;
              float mag = length(px);
              vec3 x = vec3(0.5 + 0.5 * clamp(px.x / 60.0, -1.0, 1.0), 0.5 + 0.5 * clamp(px.y / 60.0, -1.0, 1.0), 0.35);
              gl_FragColor = vec4(x * (0.3 + 0.7 * clamp(mag / 40.0, 0.0, 1.0)), 1.0);
            }
          }
        `,
      });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), waterMat);
      scene.add(water);

      // Underwater pass: colour + real depth texture, clipped at the water plane
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let underRT = buildRT(2, 2);
      refrU.tUnder.value = underRT.texture;
      refrU.tDepth.value = underRT.depthTexture;
      resizePost = (pw, ph) => {
        underRT.dispose();
        underRT.depthTexture?.dispose();
        underRT = buildRT(pw, ph);
        refrU.tUnder.value = underRT.texture;
        refrU.tDepth.value = underRT.depthTexture;
        refrU.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        underRT.dispose();
        underRT.depthTexture?.dispose();
      };
      disposeExtra = () => {
        pebbles.dispose();
      };
      const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
      renderFrame = () => {
        water.visible = false;
        renderer.clippingPlanes = [clipPlane];
        renderer.setRenderTarget(underRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.clippingPlanes = [];
        water.visible = true;
        refrU.uViewProj.value.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
        refrU.uNear.value = camera.near;
        refrU.uFar.value = camera.far;
        renderer.clear();
        renderer.render(scene, camera);
      };

      // X-Ray overlay: Snell's-law diagram
      overlayScene = new THREE.Scene();
      const diagram = createCanvasPanel(1.0, 1.0, 512, 512);
      diagram.mesh.visible = false;
      overlayScene.add(diagram.mesh);
      layoutOverlay = (aspect) => diagram.mesh.position.set(aspect - 0.58, -0.46, 0);
      let lastKey = '';
      const drawDiagram = (th1: number, th2: number, ior: number) => {
        const ctx = diagram.ctx;
        if (!ctx) return;
        const W = 512;
        ctx.clearRect(0, 0, W, W);
        ctx.fillStyle = 'rgba(5,5,8,0.88)';
        ctx.fillRect(0, 0, W, W);
        ctx.fillStyle = 'rgba(14,165,233,0.22)';
        ctx.fillRect(0, 250, W, 262);
        ctx.strokeStyle = '#0EA5E9';
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, W - 6, W - 6);
        ctx.fillStyle = '#0EA5E9';
        ctx.font = 'bold 26px ui-monospace, Menlo, monospace';
        ctx.fillText("SNELL'S LAW", 20, 40);
        // surface + normal
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(20, 250);
        ctx.lineTo(W - 20, 250);
        ctx.stroke();
        ctx.setLineDash([10, 8]);
        ctx.strokeStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(256, 70);
        ctx.lineTo(256, 490);
        ctx.stroke();
        const len = 170;
        // incident (above) — arrives from the upper left
        const ix = 256 - Math.sin(th1) * len;
        const iy = 250 - Math.cos(th1) * len;
        // straight-through continuation (what IOR 1.0 would do)
        ctx.strokeStyle = 'rgba(148,163,184,0.8)';
        ctx.beginPath();
        ctx.moveTo(256, 250);
        ctx.lineTo(256 + Math.sin(th1) * len, 250 + Math.cos(th1) * len);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(256, 250);
        ctx.stroke();
        ctx.strokeStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(256, 250);
        ctx.lineTo(256 + Math.sin(th2) * len, 250 + Math.cos(th2) * len);
        ctx.stroke();
        ctx.font = '22px ui-monospace, Menlo, monospace';
        ctx.fillStyle = '#FACC15';
        ctx.fillText(`θ1 ${((th1 * 180) / Math.PI).toFixed(1)}°`, 30, 100);
        ctx.fillStyle = '#22d3ee';
        ctx.fillText(`θ2 ${((th2 * 180) / Math.PI).toFixed(1)}°`, 330, 440);
        ctx.fillStyle = '#c9c9d6';
        ctx.fillText('n1·sinθ1 = n2·sinθ2', 20, 475);
        ctx.fillText(`1.00·sin ${((th1 * 180) / Math.PI).toFixed(0)}° = ${ior.toFixed(2)}·sin ${((th2 * 180) / Math.PI).toFixed(0)}°`, 20, 502);
        diagram.tex.needsUpdate = true;
      };

      const viewVec = new THREE.Vector3();
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const ior = on ? (p.ior ?? 1.33) : 1.0;
        const ripple = on ? (p.ripple ?? 1.0) : 0;
        refrU.uIor.value = ior;
        refrU.uRipple.value = ripple;
        refrU.uTime.value = t;
        refrU.uXray.value = xOn ? 1 : 0;
        // Incident angle of the central view ray, measured from the water normal
        viewVec.copy(camera.position).setY(0);
        const horiz = viewVec.length();
        const th1 = Math.atan2(horiz, Math.max(0.01, camera.position.y));
        const th2 = Math.asin(Math.min(1, Math.sin(th1) / ior));
        diagram.mesh.visible = xOn;
        if (xOn) {
          const key = `${th1.toFixed(2)}|${ior.toFixed(2)}`;
          if (key !== lastKey) {
            lastKey = key;
            drawDiagram(th1, th2, ior);
          }
        }
        const nm = ior <= 1.001 ? 'None' : Math.abs(ior - 1.33) < 0.015 ? 'Water' : ior < 1.45 ? 'Fluid' : ior < 1.6 ? 'Glass' : 'Dense';
        return `IOR ${ior.toFixed(2)} ${nm} · Snell ${((th1 * 180) / Math.PI).toFixed(0)}°→${((th2 * 180) / Math.PI).toFixed(0)}° · Distortion ${ripple.toFixed(2)}×`;
      };
    }
 else if (conceptId === 'foam-whitecaps') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x8fb4cf);
      floorGrid.visible = false;
      hemi.visible = true;
      hemi.color.set(0xcfe3f5);
      hemi.groundColor.set(0x3a4a58);
      hemi.intensity = 0.9;
      keyLight.color.set(0xfff0d8);
      keyLight.intensity = 2.6;
      keyLight.position.set(-6, 10, 8);
      keyLight.castShadow = false;
      orbit.phi = 1.25;
      camera.near = 0.5;
      camera.far = 200;
      camera.updateProjectionMatrix();

      const sunDir = new THREE.Vector3(-0.45, 0.55, 0.7).normalize();
      // Gerstner components: dir.x, dir.z, k, A | omega, steepness share
      const WAVES = [
        { ang: 0.0, L: 22, A: 0.45, share: 0.35 },
        { ang: 0.5, L: 14, A: 0.28, share: 0.25 },
        { ang: -0.6, L: 9, A: 0.16, share: 0.18 },
        { ang: 1.2, L: 6, A: 0.09, share: 0.12 },
        { ang: -1.1, L: 4.2, A: 0.05, share: 0.1 },
      ];
      const uWA = WAVES.map((w) => new THREE.Vector4(Math.cos(w.ang), Math.sin(w.ang), (Math.PI * 2) / w.L, w.A));
      const uWB = WAVES.map((w, i) => new THREE.Vector4(Math.sqrt(9.81 * uWA[i].z), w.share, 0, 0));

      const seaU = {
        tDepth: { value: null as THREE.Texture | null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uNear: { value: 0.5 },
        uFar: { value: 200 },
        uTime: { value: 0 },
        uChop: { value: 1.2 },
        uThr: { value: 0.65 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uWA: { value: uWA },
        uWB: { value: uWB },
        uSunDir: { value: sunDir },
      };
      const SEA_SKY = `
        vec3 skyCol(vec3 d, vec3 sunDir) {
          float h = clamp(d.y, 0.0, 1.0);
          vec3 c = mix(vec3(0.72, 0.82, 0.9), vec3(0.22, 0.42, 0.75), pow(h, 0.5));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          return c + vec3(1.0, 0.9, 0.7) * (pow(s, 500.0) * 10.0 + pow(s, 20.0) * 0.2);
        }
      `;
      const seaMat = new THREE.ShaderMaterial({
        uniforms: seaU,
        vertexShader: `
          uniform float uTime, uChop;
          uniform vec4 uWA[5];
          uniform vec4 uWB[5];
          varying vec3 vWP;
          varying vec3 vN;
          varying float vJ;
          varying float vH;
          varying float vViewDepth;
          void main() {
            vec3 p = position;
            vec2 x0 = p.xz;
            vec3 d = vec3(0.0);
            float dxx = 0.0, dzz = 0.0, dxz = 0.0;
            vec3 nrm = vec3(0.0, 1.0, 0.0);
            float steep = min(0.7 * uChop, 0.95);
            for (int i = 0; i < 5; i++) {
              vec2 dir = uWA[i].xy;
              float k = uWA[i].z;
              float A = uWA[i].w * uChop;
              float th = k * dot(dir, x0) - uWB[i].x * uTime;
              float c = cos(th);
              float s = sin(th);
              float QAk = steep * uWB[i].y;
              float QA = QAk / k;
              d.x += QA * dir.x * c;
              d.z += QA * dir.y * c;
              d.y += A * s;
              dxx -= QAk * dir.x * dir.x * s;
              dzz -= QAk * dir.y * dir.y * s;
              dxz -= QAk * dir.x * dir.y * s;
              nrm.x -= dir.x * k * A * c;
              nrm.z -= dir.y * k * A * c;
              nrm.y -= QAk * s;
            }
            vJ = (1.0 + dxx) * (1.0 + dzz) - dxz * dxz;
            vH = d.y;
            p += d;
            vec4 wp = modelMatrix * vec4(p, 1.0);
            vWP = wp.xyz;
            vN = normalize(nrm);
            vec4 mv = viewMatrix * wp;
            vViewDepth = -mv.z;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          #include <packing>
          uniform sampler2D tDepth;
          uniform vec2 uRes;
          uniform float uNear, uFar, uTime, uThr, uOn, uXray, uChop;
          uniform vec3 uSunDir;
          varying vec3 vWP;
          varying vec3 vN;
          varying float vJ;
          varying float vH;
          varying float vViewDepth;
          ${SEA_SKY}
          float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vWP);
            float ndv = max(dot(N, V), 0.0);

            // Intersection-depth foam: scene depth (rocks / pilings) vs this water fragment
            vec2 suv = gl_FragCoord.xy / uRes;
            float sceneD = -perspectiveDepthToViewZ(texture2D(tDepth, suv).x, uNear, uFar);
            float diff = max(sceneD - vViewDepth, 0.0);
            float width = mix(0.1, 1.2, uThr);
            float band = 1.0 - smoothstep(0.0, width, diff);
            float lace = vnoise(vWP.xz * 3.0 + vec2(uTime * 0.25, 0.0)) * 0.5
                       + vnoise(vWP.xz * 7.0 - vec2(0.0, uTime * 0.35)) * 0.32
                       + vnoise(vWP.xz * 16.0 + uTime * 0.2) * 0.18;
            float ring = 0.5 + 0.5 * sin(diff * 10.0 - uTime * 2.2 + lace * 5.0);
            float lacy = smoothstep(0.55 - 0.5 * band, 0.66 - 0.5 * band, lace) * smoothstep(0.02, 0.3, band);
            float foamS = clamp(max(lacy, ring * band * band * 0.7), 0.0, 1.0);

            // Jacobian crest whitecaps: J < threshold marks wave compression / breaking
            float jt = mix(0.2, 0.95, uThr);
            float crest = 1.0 - smoothstep(jt - 0.25, jt, vJ);
            float n2 = vnoise(vWP.xz * 2.2 + vec2(uTime * 0.15, uTime * 0.08)) * 0.6 + vnoise(vWP.xz * 6.0 - uTime * 0.2) * 0.4;
            float foamC = smoothstep(0.25, 0.7, crest * 1.25 + (n2 - 0.5) * 0.9) * smoothstep(0.02, 0.2, crest);

            vec3 deep = vec3(0.012, 0.12, 0.2);
            vec3 shallow = vec3(0.04, 0.36, 0.42);
            vec3 base = mix(deep, shallow, exp(-diff * 1.2) * 0.6 + clamp(vH * 0.8, 0.0, 1.0) * 0.25);
            float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
            vec3 R = reflect(-V, N);
            vec3 col = mix(base, skyCol(R, uSunDir), F) + pow(max(dot(R, normalize(uSunDir)), 0.0), 400.0) * 4.0;
            float foam = clamp(foamS + foamC, 0.0, 1.0) * uOn;
            vec3 foamCol = vec3(0.93, 0.97, 1.0) * (0.72 + 0.28 * max(dot(N, normalize(uSunDir)), 0.0));
            col = mix(col, foamCol, foam * 0.95);
            float dist = length(vWP - cameraPosition);
            col = mix(col, skyCol(vec3(normalize(vec3(V.x, 0.0, V.z)) * -1.0), uSunDir), smoothstep(55.0, 110.0, dist));
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              vec3 x = vec3(0.015, 0.03, 0.06) + vec3(0.0, 0.95, 1.0) * foamS + vec3(1.0) * foamC;
              gl_FragColor = vec4(x, 1.0);
            }
          }
        `,
      });
      const ocean = new THREE.Mesh(new THREE.PlaneGeometry(160, 160, 320, 320).rotateX(-Math.PI / 2), seaMat);
      ocean.frustumCulled = false;
      scene.add(ocean);

      const dome = createSkyDome(
        { uSunDir: seaU.uSunDir },
        `
          uniform vec3 uSunDir;
          varying vec3 vDir;
          ${SEA_SKY}
          void main() {
            gl_FragColor = vec4(skyCol(normalize(vDir), uSunDir), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      );
      scene.add(dome);

      // Rock sea-stack + pier pilings
      const rockU = (a: number, y: number, s: number) =>
        Math.sin(a * 3 + y * 1.7 + s) * 0.5 + Math.sin(a * 5 - y * 2.3 + s * 2) * 0.3 + Math.sin(a * 9 + y * 4 + s * 3) * 0.15;
      const makeRock = (rt: number, rb: number, h: number, seed: number) => {
        const g = new THREE.CylinderGeometry(rt, rb, h, 28, 16, false);
        const pos = g.attributes.position;
        const cols = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const a = Math.atan2(z, x);
          const k = 1 + 0.22 * rockU(a, y, seed) + 0.06 * Math.sin(y * 2.0 + seed);
          pos.setXYZ(i, x * k, y, z * k);
          const hy = y / h + 0.5;
          const shade = 0.5 + 0.35 * hy + 0.1 * rockU(a * 2, y * 2, seed + 4);
          cols[i * 3] = 0.42 * shade;
          cols[i * 3 + 1] = 0.39 * shade;
          cols[i * 3 + 2] = 0.34 * shade;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        g.computeVertexNormals();
        return g;
      };
      const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
      const rockDefs: Array<[number, number, number, number, number, number, number]> = [
        [1.5, 2.6, 7.5, -3, 1.2, -2, 3],
        [0.9, 1.6, 4.5, -0.6, 0.2, -3.6, 11],
        [0.7, 1.2, 3.0, -5.6, 0.0, -0.4, 21],
        [0.6, 1.0, 2.4, 1.0, -0.3, -0.2, 31],
      ];
      for (const [rt, rb, h, x, y, z, seed] of rockDefs) {
        const m = new THREE.Mesh(makeRock(rt, rb, h, seed), rockMat);
        m.position.set(x, y, z);
        scene.add(m);
      }
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.9 });
      const pileGeo = new THREE.CylinderGeometry(0.28, 0.32, 6.5, 12);
      for (const px of [3.6, 5.6, 7.6]) {
        for (const pz of [1.1, 2.9]) {
          const pile = new THREE.Mesh(pileGeo, woodMat);
          pile.position.set(px, 0.25, pz);
          scene.add(pile);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.25, 2.6), woodMat);
      deck.position.set(5.6, 3.1, 2.0);
      scene.add(deck);

      // Depth pass target (rocks + pilings only; ocean hidden)
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let depthRT = buildRT(2, 2);
      seaU.tDepth.value = depthRT.depthTexture;
      resizePost = (pw, ph) => {
        depthRT.dispose();
        depthRT.depthTexture?.dispose();
        depthRT = buildRT(pw, ph);
        seaU.tDepth.value = depthRT.depthTexture;
        seaU.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        depthRT.dispose();
        depthRT.depthTexture?.dispose();
      };
      renderFrame = () => {
        ocean.visible = false;
        renderer.setRenderTarget(depthRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        ocean.visible = true;
        seaU.uNear.value = camera.near;
        seaU.uFar.value = camera.far;
        renderer.clear();
        renderer.render(scene, camera);
      };

      // CPU mirror of the Jacobian to report real whitecap coverage
      const jacobianAt = (x: number, z: number, t: number, chop: number) => {
        let dxx = 0;
        let dzz = 0;
        let dxz = 0;
        const steep = Math.min(0.7 * chop, 0.95);
        for (let i = 0; i < WAVES.length; i++) {
          const k = uWA[i].z;
          const th = k * (uWA[i].x * x + uWA[i].y * z) - uWB[i].x * t;
          const s = Math.sin(th);
          const q = steep * uWB[i].y;
          dxx -= q * uWA[i].x * uWA[i].x * s;
          dzz -= q * uWA[i].y * uWA[i].y * s;
          dxz -= q * uWA[i].x * uWA[i].y * s;
        }
        return (1 + dxx) * (1 + dzz) - dxz * dxz;
      };
      const stateNames = ['', 'CALM', 'SMOOTH', 'SLIGHT', 'MODERATE', 'ROUGH', 'VERY ROUGH', 'HIGH'];
      let crestPct = 0;
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const thr = (p.threshold ?? 65) / 100;
        const chop = p.chop ?? 1.2;
        seaU.uTime.value = t;
        seaU.uChop.value = chop;
        seaU.uThr.value = thr;
        seaU.uOn.value = on ? 1 : 0;
        seaU.uXray.value = xOn ? 1 : 0;
        const jt = 0.2 + 0.75 * thr;
        let hit = 0;
        const N = 18;
        for (let j = 0; j < N; j++) {
          for (let i = 0; i < N; i++) {
            if (jacobianAt(-30 + (i / (N - 1)) * 60, -30 + (j / (N - 1)) * 60, t, chop) < jt) hit++;
          }
        }
        crestPct = (hit / (N * N)) * 100;
        const state = Math.max(1, Math.min(7, Math.round(1 + ((chop - 0.3) / 1.7) * 6)));
        const width = 0.1 + 1.1 * thr;
        return `Shoreline Foam ${on ? width.toFixed(1) + ' m' : 'OFF'} · Crest Whitecaps ${on ? crestPct.toFixed(0) + '%' : 'OFF'} · Sea State ${state} ${stateNames[state]}`;
      };
    }
 else if (conceptId === 'underwater-scattering-absorption') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x000000);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2 + 0.25;
      orbit.phi = 1.38;
      placeCamera = makeClampedPlacer(camera, orbit, new THREE.Vector3(0, 2.2, -3), 0.9, 1.45);
      camera.far = 150;
      camera.updateProjectionMatrix();

      const SURF_Y = 7;
      const SIG = new THREE.Vector3(0.45, 0.14, 0.06);
      const uwU = {
        uOn: { value: 1 },
        uTurb: { value: 1.1 },
        uScatter: { value: 0.8 },
        uXray: { value: 0 },
        uSurfY: { value: SURF_Y },
      };
      const UW_GLSL = `
        const vec3 SIG = vec3(0.45, 0.14, 0.06);
        vec3 veilColor(float yDir, float scatter) {
          return vec3(0.03, 0.42, 0.58) * scatter * (0.8 + 0.3 * yDir);
        }
      `;
      const makeUwMat = (base: number, grid: number) =>
        new THREE.ShaderMaterial({
          uniforms: { ...uwU, uBase: { value: new THREE.Color(base) }, uGrid: { value: grid } },
          vertexShader: `
            varying vec3 vWP;
            varying vec3 vN;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWP = wp.xyz;
              vN = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform float uOn, uTurb, uScatter, uXray, uSurfY, uGrid;
            uniform vec3 uBase;
            varying vec3 vWP;
            varying vec3 vN;
            ${UW_GLSL}
            void main() {
              vec3 N = normalize(vN);
              vec3 L = normalize(vec3(0.25, 1.0, 0.2));
              float ndl = max(dot(N, L), 0.0);
              vec3 base = uBase;
              if (uGrid > 0.5) {
                vec2 q = vWP.xz / 2.0;
                float chk = mod(floor(q.x) + floor(q.y), 2.0);
                vec2 g = abs(fract(q) - 0.5);
                float line = smoothstep(0.47, 0.5, max(g.x, g.y));
                base *= 0.88 + 0.12 * chk;
                base = mix(base, base * 0.55, line);
              }
              float depthBelow = max(uSurfY - vWP.y, 0.0);
              vec3 sunT = uOn > 0.5 ? exp(-depthBelow * SIG * uTurb * 0.25) : vec3(1.0);
              vec3 lit = base * (vec3(0.38, 0.42, 0.46) + vec3(1.0, 0.97, 0.9) * ndl * 0.95 * sunT);
              vec3 toCam = vWP - cameraPosition;
              float dist = length(toCam);
              vec3 T = exp(-dist * SIG * uTurb);
              vec3 col = lit;
              if (uOn > 0.5) {
                float avgT = dot(T, vec3(0.25, 0.35, 0.4));
                col = lit * T + veilColor(toCam.y / dist, uScatter) * (1.0 - avgT);
              }
              gl_FragColor = vec4(col, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              if (uXray > 0.5) {
                gl_FragColor = vec4(uOn > 0.5 ? T : vec3(1.0), 1.0);
              }
            }
          `,
        });

      const dome = createSkyDome(
        { ...uwU },
        `
          uniform float uOn, uTurb, uScatter, uXray;
          varying vec3 vDir;
          ${UW_GLSL}
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = uOn > 0.5 ? veilColor(d.y, uScatter) : mix(vec3(0.78, 0.88, 0.95), vec3(0.3, 0.55, 0.9), pow(clamp(d.y, 0.0, 1.0), 0.5));
            if (uXray > 0.5) col = vec3(0.02, 0.03, 0.05);
            gl_FragColor = vec4(col, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      );
      scene.add(dome);

      // Seabed with metre grid
      const seabed = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), makeUwMat(0xd2bd8f, 1));
      seabed.position.set(0, 0, -25);
      scene.add(seabed);

      // Painted depth-marker pillars (red / yellow / green / blue bands) receding from near to far
      const bandMats = [0xe11d2e, 0xfacc15, 0x22c55e, 0x2563eb].map((c) => makeUwMat(c, 0));
      const capMat = makeUwMat(0xf1f5f9, 0);
      const bandGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.9, 22);
      const capGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.18, 22);
      const pillarZs = [1, -3, -7, -9, -16, -21, -27];
      pillarZs.forEach((z, i) => {
        const x = i % 2 === 0 ? -3.2 : 3.2;
        bandMats.forEach((mat, b) => {
          const m = new THREE.Mesh(bandGeo, mat);
          m.position.set(x, 0.45 + b * 0.9, z);
          scene.add(m);
        });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(x, 3.69, z);
        scene.add(cap);
      });

      // Stone archway
      const stoneMat = makeUwMat(0xb4a487, 0);
      const archZ = -12;
      for (const sx of [-3.4, 3.4]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 3.0, 20), stoneMat);
        col.position.set(sx, 1.5, archZ);
        scene.add(col);
      }
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.7, 14, 36, Math.PI), stoneMat);
      arch.position.set(0, 3.0, archZ);
      scene.add(arch);

      // Coral clumps (reds / oranges / pinks)
      const coralColors = [0xdc2626, 0xf97316, 0xdb2777, 0xea580c, 0xbe185d];
      const coralMats = coralColors.map((c) => makeUwMat(c, 0));
      const rndC = mulberry32(512);
      const coralGeo = new THREE.IcosahedronGeometry(0.6, 1);
      for (let i = 0; i < 16; i++) {
        const m = new THREE.Mesh(coralGeo, coralMats[i % coralMats.length]);
        const z = 2 - rndC() * 24;
        m.position.set((rndC() - 0.5) * 11, 0.25, z);
        m.scale.set(0.7 + rndC() * 0.9, 0.5 + rndC() * 0.9, 0.7 + rndC() * 0.9);
        scene.add(m);
      }

      // Suspended particulate
      const pCount = 700;
      const pPos = new Float32Array(pCount * 3);
      const rndP = mulberry32(900);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (rndP() - 0.5) * 22;
        pPos[i * 3 + 1] = rndP() * 6.5;
        pPos[i * 3 + 2] = 6 - rndP() * 36;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({ color: 0xaee9f5, size: 0.07, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);

      // X-Ray overlay: spectral transmittance curves + depth-fog gradient
      overlayScene = new THREE.Scene();
      const panel = createCanvasPanel(1.3, 0.8, 650, 400);
      panel.mesh.visible = false;
      overlayScene.add(panel.mesh);
      layoutOverlay = (aspect) => panel.mesh.position.set(aspect - 0.76, -0.5, 0);
      let lastKey = '';
      const drawPanel = (turb: number, scatter: number, on: boolean) => {
        const ctx = panel.ctx;
        if (!ctx) return;
        const W = 650;
        const H = 400;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(5,5,8,0.9)';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#0EA5E9';
        ctx.lineWidth = 5;
        ctx.strokeRect(3, 3, W - 6, H - 6);
        ctx.fillStyle = '#0EA5E9';
        ctx.font = 'bold 24px ui-monospace, Menlo, monospace';
        ctx.fillText('T(d) = exp(-σ·d)  BEER–LAMBERT', 20, 36);
        const x0 = 60;
        const x1 = 620;
        const y0 = 70;
        const y1 = 290;
        const maxD = 30;
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1;
        ctx.font = '16px ui-monospace, Menlo, monospace';
        ctx.fillStyle = '#94a3b8';
        for (let g = 0; g <= 4; g++) {
          const gy = y1 - (g / 4) * (y1 - y0);
          ctx.beginPath();
          ctx.moveTo(x0, gy);
          ctx.lineTo(x1, gy);
          ctx.stroke();
          ctx.fillText((g / 4).toFixed(2), 8, gy + 5);
        }
        for (let g = 0; g <= 6; g++) {
          const gx = x0 + (g / 6) * (x1 - x0);
          ctx.fillText(`${g * 5}m`, gx - 12, y1 + 22);
        }
        const chans: Array<[string, string, number]> = [['R', '#ef4444', SIG.x], ['G', '#22c55e', SIG.y], ['B', '#3b82f6', SIG.z]];
        for (const [name, color, sg] of chans) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let i = 0; i <= 120; i++) {
            const d = (i / 120) * maxD;
            const T = on ? Math.exp(-d * sg * turb) : 1;
            const px = x0 + (i / 120) * (x1 - x0);
            const py = y1 - T * (y1 - y0);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.font = 'bold 20px ui-monospace, Menlo, monospace';
          ctx.fillText(name, x1 - 20, on ? y1 - Math.exp(-maxD * sg * turb) * (y1 - y0) - 8 : y0 - 6);
        }
        // Depth-fog gradient strip: colour a white target takes on at each distance
        const grad = ctx.createLinearGradient(x0, 0, x1, 0);
        for (let i = 0; i <= 12; i++) {
          const d = (i / 12) * maxD;
          const T = [Math.exp(-d * SIG.x * turb), Math.exp(-d * SIG.y * turb), Math.exp(-d * SIG.z * turb)];
          const a = on ? 1 - (T[0] * 0.25 + T[1] * 0.35 + T[2] * 0.4) : 0;
          const rgb = [0.03, 0.42, 0.58].map((v, c) => (on ? 0.9 * T[c] + v * scatter * a : 0.9));
          const sr = rgb.map((v) => Math.round(255 * Math.min(1, Math.pow(Math.max(v, 0), 1 / 2.2))));
          grad.addColorStop(i / 12, `rgb(${sr[0]},${sr[1]},${sr[2]})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x0, 322, x1 - x0, 34);
        ctx.fillStyle = '#c9c9d6';
        ctx.font = '16px ui-monospace, Menlo, monospace';
        ctx.fillText('DEPTH FOG: white target seen through 0 → 30 m of water', x0, 378);
        panel.tex.needsUpdate = true;
      };

      const rndWob = particles.position;
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const turb = p.turbidity ?? 1.1;
        const scatter = p.scatter ?? 0.8;
        uwU.uOn.value = on ? 1 : 0;
        uwU.uTurb.value = turb;
        uwU.uScatter.value = scatter;
        uwU.uXray.value = xOn ? 1 : 0;
        particles.visible = on && !xOn;
        pMat.opacity = Math.min(0.9, 0.1 + 0.4 * scatter);
        rndWob.set(Math.sin(t * 0.13) * 0.6, Math.sin(t * 0.21) * 0.3, Math.cos(t * 0.09) * 0.5);
        panel.mesh.visible = xOn;
        if (xOn) {
          const key = `${turb.toFixed(2)}|${scatter.toFixed(2)}|${on}`;
          if (key !== lastKey) {
            lastKey = key;
            drawPanel(turb, scatter, on);
          }
        }
        if (!on) return `Red Extinction ∞ m · Blue Penetration ∞ m · AIR (0.00×)`;
        const rExt = Math.log(10) / (SIG.x * turb);
        const bPen = Math.log(10) / (SIG.z * turb);
        return `Red Extinction ${rExt.toFixed(1)} m · Blue Penetration ${bPen.toFixed(0)} m · Turbidity ${turb.toFixed(2)}×`;
      };
    }
 else if (conceptId === 'shoreline-wetness') {
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.environment = null;
      scene.background = new THREE.Color(0x000000);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;
      autoOrbit = false;
      orbit.theta = Math.PI / 2 + 0.2;
      orbit.phi = 1.0;
      placeCamera = makeClampedPlacer(camera, orbit, new THREE.Vector3(0, 0.1, 0.4), 1.0, 1.3);
      camera.far = 200;
      camera.updateProjectionMatrix();

      // Beach profile — mirrored in GLSL below
      const terrainH = (x: number, z: number) =>
        0.16 * z + 0.03 * Math.sin(1.9 * x + 1.3 * Math.sin(1.3 * z)) + 0.018 * Math.sin(0.7 * z - 0.9 * x) + 0.012 * Math.pow(Math.max(z - 5, 0), 2);
      const TERRAIN_GLSL = `
        float terrainH(vec2 p) {
          return 0.16 * p.y + 0.03 * sin(1.9 * p.x + 1.3 * sin(1.3 * p.y)) + 0.018 * sin(0.7 * p.y - 0.9 * p.x)
               + 0.012 * pow(max(p.y - 5.0, 0.0), 2.0);
        }
      `;
      const SKY_SHORE = `
        vec3 skyCol(vec3 d, vec3 sunDir) {
          float h = clamp(d.y, 0.0, 1.0);
          vec3 c = mix(vec3(1.0, 0.62, 0.38), vec3(0.22, 0.4, 0.72), pow(h, 0.45));
          float s = max(dot(d, normalize(sunDir)), 0.0);
          return c + vec3(1.0, 0.8, 0.5) * (pow(s, 700.0) * 25.0 + pow(s, 24.0) * 0.7 + pow(s, 4.0) * 0.18);
        }
      `;
      const sunDir = new THREE.Vector3(0.15, 0.28, -0.95).normalize();
      const shoreU = {
        uWL: { value: 0 },
        uWetLevel: { value: 0 },
        uSwash: { value: 0.55 },
        uGloss: { value: 0.9 },
        uOn: { value: 1 },
        uXray: { value: 0 },
        uTime: { value: 0 },
        uSunDir: { value: sunDir },
      };
      const makeShoreMat = (albedo: number, grain: number) =>
        new THREE.ShaderMaterial({
          uniforms: { ...shoreU, uAlbedo: { value: new THREE.Color(albedo) }, uGrain: { value: grain } },
          vertexShader: `
            varying vec3 vWP;
            varying vec3 vN;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWP = wp.xyz;
              vN = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform float uWL, uWetLevel, uSwash, uGloss, uOn, uXray, uGrain;
            uniform vec3 uSunDir, uAlbedo;
            varying vec3 vWP;
            varying vec3 vN;
            ${SKY_SHORE}
            float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float vnoise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            float ggxD(float ndh, float a) {
              float a2 = a * a;
              float d = ndh * ndh * (a2 - 1.0) + 1.0;
              return a2 / (3.14159265 * d * d);
            }
            void main() {
              float y = vWP.y;
              float grainN = vnoise(vWP.xz * uGrain) * 0.5 + vnoise(vWP.xz * uGrain * 2.7) * 0.5;
              vec3 N = normalize(vN + 0.1 * vec3(grainN - 0.5, 0.0, vnoise(vWP.xz * uGrain + 9.0) - 0.5));
              vec3 V = normalize(cameraPosition - vWP);
              vec3 L = normalize(uSunDir);

              // Swash band: wet below the recent high-water mark, fading over the swash height above it
              float above = y - uWetLevel;
              float wet = (1.0 - smoothstep(0.3 * uSwash, uSwash, above)) * uOn;
              // Sheen is strongest right at the live waterline (thin water film) and eases off up the slope
              float sheen = wet * (0.3 + 0.7 * (1.0 - smoothstep(0.0, uSwash * 0.7, y - uWL)));
              float gl = smoothstep(0.0, 0.9, uGloss);
              float rough = mix(0.90, 0.08, sheen * gl);
              vec3 albedo = uAlbedo * (0.82 + 0.36 * grainN);
              albedo = mix(albedo, albedo * 0.45, wet);

              vec3 H = normalize(L + V);
              float ndl = max(dot(N, L), 0.0);
              float ndv = max(dot(N, V), 0.001);
              float ndh = max(dot(N, H), 0.0);
              float vdh = max(dot(V, H), 0.0);
              float a = rough * rough;
              float k = (rough + 1.0) * (rough + 1.0) / 8.0;
              float G = (ndl / (ndl * (1.0 - k) + k)) * (ndv / (ndv * (1.0 - k) + k));
              float F0 = mix(0.03, 0.045, wet);
              float Fs = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
              vec3 sunC = vec3(1.0, 0.82, 0.58) * 2.6;
              vec3 spec = sunC * min(ggxD(ndh, max(a, 0.004)) * G * Fs / (4.0 * ndl * ndv + 0.001), 40.0) * ndl;

              vec3 R = reflect(-V, N);
              vec3 skyAvg = vec3(0.62, 0.52, 0.52);
              vec3 refl = mix(skyCol(R, uSunDir), skyAvg, smoothstep(0.1, 0.8, rough));
              float Fr = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
              vec3 diff = albedo * (sunC * ndl * 0.55 + vec3(0.30, 0.32, 0.38) + vec3(0.2, 0.12, 0.06) * (N.y * 0.5 + 0.5));
              vec3 col = diff * mix(1.0, 0.8, wet) + refl * Fr * (1.0 - rough * 0.85) * 0.5 + spec * 0.6;

              gl_FragColor = vec4(col, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
              if (uXray > 0.5) {
                float hh = y - uWL;
                float u = clamp(hh / uSwash, 0.0, 1.0);
                vec3 c = mix(vec3(0.1, 0.95, 0.95), vec3(0.95, 0.62, 0.1), smoothstep(0.08, 0.5, u));
                c = mix(c, vec3(0.2, 0.19, 0.18), smoothstep(0.5, 1.0, u));
                c = mix(c, vec3(0.05, 0.25, 0.95), 1.0 - smoothstep(-0.06, 0.0, hh));
                gl_FragColor = vec4(c, 1.0);
              }
            }
          `,
        });

      const sandMat = makeShoreMat(0xe6cf9c, 38);
      const rockMat = makeShoreMat(0x6a6460, 22);

      // Sloping beach mesh
      const tGeo = new THREE.PlaneGeometry(26, 44, 130, 220).rotateX(-Math.PI / 2);
      {
        const pos = tGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setY(i, terrainH(pos.getX(i), pos.getZ(i)));
        tGeo.computeVertexNormals();
      }
      scene.add(new THREE.Mesh(tGeo, sandMat));

      // Boulders half-buried around the waterline
      const rndB = mulberry32(31);
      const boulderGeo = new THREE.IcosahedronGeometry(1, 3);
      {
        const pos = boulderGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          const k = 1 + 0.18 * Math.sin(x * 3.1 + z * 1.7) + 0.12 * Math.sin(y * 4.3 - x * 2.2) + 0.07 * Math.sin(z * 7.1 + y * 5.0);
          pos.setXYZ(i, x * k, y * k, z * k);
        }
        boulderGeo.computeVertexNormals();
      }
      const boulderDefs: Array<[number, number, number]> = [
        [-5.5, -0.8, 0.9],
        [-7.2, 0.6, 0.65],
        [5.2, -1.5, 1.0],
        [6.8, 0.2, 0.7],
        [-3.4, -2.6, 0.55],
        [8.4, -1.0, 0.5],
      ];
      for (const [bx, bz, br] of boulderDefs) {
        const m = new THREE.Mesh(boulderGeo, rockMat);
        m.position.set(bx, terrainH(bx, bz) + br * 0.1, bz);
        m.scale.set(br * (1.1 + rndB() * 0.3), br * 0.7, br * (0.9 + rndB() * 0.3));
        m.rotation.y = rndB() * 6;
        scene.add(m);
      }

      // Lapping water surface at y = waveHeight(t)
      const waterMat = new THREE.ShaderMaterial({
        uniforms: { uTime: shoreU.uTime, uSunDir: shoreU.uSunDir },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWP;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWP = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uSunDir;
          varying vec3 vWP;
          ${SKY_SHORE}
          ${TERRAIN_GLSL}
          void main() {
            vec2 p = vWP.xz;
            vec2 s = vec2(0.0);
            s += vec2(0.2, 0.98) * (0.035 * 1.9 * cos(1.9 * dot(vec2(0.2, 0.98), p) - 1.6 * uTime));
            s += vec2(-0.5, 0.86) * (0.02 * 3.4 * cos(3.4 * dot(vec2(-0.5, 0.86), p) - 2.3 * uTime));
            s += vec2(0.9, 0.4) * (0.012 * 6.0 * cos(6.0 * dot(vec2(0.9, 0.4), p) - 3.1 * uTime));
            vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
            vec3 V = normalize(cameraPosition - vWP);
            float depthW = vWP.y - terrainH(p);
            float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
            vec3 R = reflect(-V, N);
            vec3 shallow = vec3(0.1, 0.42, 0.42);
            vec3 deep = vec3(0.01, 0.1, 0.2);
            vec3 body = mix(shallow, deep, 1.0 - exp(-max(depthW, 0.0) * 0.7));
            vec3 col = mix(body, skyCol(R, uSunDir), F) + pow(max(dot(R, normalize(uSunDir)), 0.0), 350.0) * 4.0;
            float alpha = mix(clamp(0.2 + depthW * 4.0, 0.0, 0.93), 1.0, smoothstep(2.0, 3.0, depthW));
            gl_FragColor = vec4(col, alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 80).rotateX(-Math.PI / 2), waterMat);
      water.position.z = -30;
      water.renderOrder = 5;
      scene.add(water);

      const dome = createSkyDome(
        { uSunDir: shoreU.uSunDir },
        `
          uniform vec3 uSunDir;
          varying vec3 vDir;
          ${SKY_SHORE}
          void main() {
            gl_FragColor = vec4(skyCol(normalize(vDir), uSunDir), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      );
      scene.add(dome);

      // X-Ray legend
      overlayScene = new THREE.Scene();
      const legend = createCanvasPanel(1.25, 0.46, 625, 230);
      legend.mesh.visible = false;
      overlayScene.add(legend.mesh);
      layoutOverlay = (aspect) => legend.mesh.position.set(aspect - 0.72, -0.72, 0);
      {
        const ctx = legend.ctx;
        if (ctx) {
          ctx.fillStyle = 'rgba(5,5,8,0.9)';
          ctx.fillRect(0, 0, 625, 230);
          ctx.strokeStyle = '#0EA5E9';
          ctx.lineWidth = 5;
          ctx.strokeRect(3, 3, 619, 224);
          ctx.fillStyle = '#0EA5E9';
          ctx.font = 'bold 24px ui-monospace, Menlo, monospace';
          ctx.fillText('HEIGHT ABOVE WATERLINE', 20, 38);
          const grad = ctx.createLinearGradient(30, 0, 595, 0);
          grad.addColorStop(0, '#0d40f2');
          grad.addColorStop(0.25, '#0d40f2');
          grad.addColorStop(0.36, '#1af2f2');
          grad.addColorStop(0.58, '#f29e1a');
          grad.addColorStop(0.8, '#333130');
          grad.addColorStop(1, '#333130');
          ctx.fillStyle = grad;
          ctx.fillRect(30, 62, 565, 54);
          ctx.font = '18px ui-monospace, Menlo, monospace';
          ctx.fillStyle = '#93c5fd';
          ctx.fillText('SUBMERGED', 30, 148);
          ctx.fillStyle = '#67e8f9';
          ctx.fillText('MIRROR WET', 190, 148);
          ctx.fillStyle = '#fbbf24';
          ctx.fillText('DAMP', 380, 148);
          ctx.fillStyle = '#a8a29e';
          ctx.fillText('DRY', 520, 148);
          ctx.fillStyle = '#c9c9d6';
          ctx.fillText('y < 0   →   y = swash band height   →   dry slope', 30, 190);
          legend.tex.needsUpdate = true;
        }
      }

      let wetMark = -1;
      const waveHeight = (t: number) => 0.22 * Math.sin(0.55 * t) + 0.1 * Math.sin(1.13 * t + 1.3) + 0.05 * Math.sin(2.3 * t);
      updateScene = (t, dt) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const swash = p.swash ?? 0.55;
        const gloss = (p.gloss ?? 90) / 100;
        const wl = waveHeight(t);
        if (wetMark < -0.9) wetMark = wl;
        // Wet mark = recent run-up high-water level, drying slowly as the sand dries
        wetMark = Math.max(wl, wetMark - 0.06 * dt);
        water.position.y = wl;
        shoreU.uWL.value = wl;
        shoreU.uWetLevel.value = wetMark;
        shoreU.uSwash.value = swash;
        shoreU.uGloss.value = gloss;
        shoreU.uOn.value = on ? 1 : 0;
        shoreU.uXray.value = xOn ? 1 : 0;
        shoreU.uTime.value = t;
        water.visible = !xOn;
        legend.mesh.visible = xOn;
        const gl = Math.min(1, Math.max(0, gloss / 0.9));
        const sm = gl * gl * (3 - 2 * gl);
        const wetRough = 0.9 + (0.08 - 0.9) * sm;
        return `Swash Height ${swash.toFixed(2)} m · Wet Roughness ${on ? wetRough.toFixed(2) : '0.90'} · Albedo Darkening ${on ? '−50%' : '0%'}`;
      };
    }

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let frame = 0;
    const drawSize = new THREE.Vector2();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const rect = container.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
          renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const aspect = w / h;
        overlayCam.left = -aspect;
        overlayCam.right = aspect;
        overlayCam.updateProjectionMatrix();
        layoutOverlay(aspect);
      }

      renderer.getDrawingBufferSize(drawSize);
      if (drawSize.x !== postSize.x || drawSize.y !== postSize.y) {
        postSize.copy(drawSize);
        resizePost(drawSize.x, drawSize.y);
      }

      if (autoOrbit && !orbit.dragging) {
        orbit.theta += dt * 0.16;
      }

      if (placeCamera) {
        placeCamera();
      } else {
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      }

      const readout = updateScene(elapsed, dt);
      frame += 1;
      if (frame % 10 === 0) {
        propsRef.current.onReadout(readout);
      }

      if (renderFrame) {
        renderFrame();
      } else {
        renderer.clear();
        renderer.render(scene, camera);
      }
      if (overlayScene) {
        renderer.clearDepth();
        renderer.render(overlayScene, overlayCam);
      }
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      disposePost();
      disposeExtra();
      keyLight.shadow.dispose();
      disposeObject(scene);
      if (overlayScene) disposeObject(overlayScene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [conceptId, resetSignal]);

  const meta =
    getRegisteredDiorama3DScene(conceptId)?.meta ??
    SCENE_META[conceptId] ??
    SCENE_META['pbr-physically-based-rendering'];

  return (
    <div className="diorama3d-wrap">
      <div ref={mountRef} className="diorama3d-mount" />
      <div className="diorama3d-hud">
        <div className="uinet-lab-code" style={{ color: meta.accent }}>
          {meta.code}
        </div>
        <h2 className="uinet-lab-title">{meta.title}</h2>
        <p className="uinet-lab-hint">{meta.hint}</p>
      </div>
      <div className="stage-controls-hint">
        <span><kbd>Drag</kbd> Orbit 3D Camera</span>
        <span><kbd>X-Ray</kbd> Debug Overlay</span>
      </div>
    </div>
  );
};
