import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

export const WAVE18_NATURE_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'procedural-scattering',
    shortName: 'Procedural Scattering',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'minDist',
        label: 'Poisson Min Spacing',
        min: 0.3,
        max: 1.4,
        step: 0.05,
        defaultValue: 0.75,
        unit: 'm',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'slopeLimit',
        label: 'Max Slope',
        min: 15,
        max: 65,
        step: 1,
        defaultValue: 32,
        unit: '°',
        format: (v) => v.toFixed(0),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the alpine meadow looks scattered by a drunk: pines pile into clumps, boulders swallow each other, and trees stand sideways on the vertical cliff face. ON, every pine has its own breathing room, flowers pool in the clearings around boulders, the dirt trail stays clear, and nothing grows on the cliff — the same number of props suddenly reads as nature instead of noise.',
      whyItWorks:
        'Uniform white noise has no memory: two random points can land arbitrarily close, so clumps and gaps are statistically guaranteed. Poisson-disk (blue-noise) sampling accepts a candidate only if its distance to every accepted point is at least r (here r_a + r_b per prop type), which keeps spacing even but irregular — the same statistics as real plant competition. Placement rules then veto candidates by terrain data: slope = acos(n·up) must stay under the limit, altitude must stay under the treeline, and an exclusion mask removes the trail. A spatial hash makes each distance test O(1).',
      tryThis:
        'Toggle OFF and read the telemetry: white noise reports clumps and cliff clips, Poisson reports 0 overlaps. Switch back ON and drag Poisson Min Spacing from 0.3 to 1.4 — the forest thins into a parkland. Lower Max Slope and watch the red rejected zone creep across the hills. Enable X-Ray to see the cyan exclusion ring around every prop; in OFF mode the rings that collide turn red.',
      examples: ['Unreal Engine PCG / Foliage Tool', 'Houdini scatter + relax', 'Horizon Zero Dawn vegetation system', 'Ghost of Tsushima grass & tree placement'],
      promptTip:
        'Generate props with Poisson-disk sampling (Bridson or dart-throwing with a spatial hash): accept a candidate only if it is ≥ r from all neighbours (r per prop type), then reject it by slope (acos(normal.y)), altitude and an exclusion mask. Render with InstancedMesh and re-run only when the seed or parameters change.',
    },
  },
  {
    id: 'biome-ecotope-rules',
    shortName: 'Biome & Ecotope Rules',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'moisture',
        label: 'Global Moisture',
        min: 0,
        max: 1,
        step: 0.01,
        defaultValue: 0.55,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'snowline',
        label: 'Alpine Snowline',
        min: 0.3,
        max: 0.9,
        step: 0.01,
        defaultValue: 0.68,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the island is one flat green blanket with identical trees on the beach, the cliffs and the summit — it reads as a plastic model. ON, the same terrain organises itself: pale sand and reeds at the waterline, lush broadleaf forest in the wet valleys, dark hardy pines on the mid-slopes, grey scree on the steep faces and snow-dusted tundra on the peak. Slide Moisture and the forests creep up or shrivel; slide the Snowline and the white cap rolls down the mountain.',
      whyItWorks:
        'An ecotope is a small rule table over terrain fields, in the spirit of Whittaker\'s climate diagram: biome = f(altitude, moisture, slope). Each vertex gets a normalised altitude a, a slope tan θ from the height gradient, and a moisture m = global + local noise − altitude lapse + coastal bonus. Rules fire in priority order — water, shore (a < 4.5%), snow (a > snowline), scree (steep), forest (wet and low), pine (everything else below the tree line), tundra. A tiny blur on the biome colours creates soft ecotones, and each biome selects its own prop kit (reeds, broadleaf, pines, rocks).',
      tryThis:
        'Toggle OFF/ON to see zoning appear. Drag Global Moisture to 0% (forests collapse into pine scrub) and to 100% (broadleaf climbs the slopes). Pull the Snowline down to 30% for an arctic island. Enable X-Ray for the categorical map — gold shore, emerald forest, teal pine, amber scree, white alpine — with elevation contour lines on top.',
      examples: ['Whittaker biome diagram', 'Far Cry 5 / 6 biome painting', 'Minecraft biome noise parameters', 'Unreal PCG biome graphs'],
      promptTip:
        'Compute per-vertex altitude (normalised), slope (tan of the normal tilt) and moisture (global + noise − altitude lapse + coastal bonus), then classify with an ordered rule table (water → shore → snow → scree → forest → pine → tundra). Blur the biome colours slightly for ecotones and give each biome its own instanced prop set.',
    },
  },
  {
    id: 'tree-growth-models-space-colonization-l-systems',
    shortName: 'Tree Growth (L-Systems)',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'depth',
        label: 'Branching Depth',
        min: 2,
        max: 6,
        step: 1,
        defaultValue: 5,
        unit: '',
        format: (v) => v.toFixed(0),
      },
      {
        id: 'tropism',
        label: 'Phototropism / Spread',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.55,
        unit: '',
        format: (v) => v.toFixed(2),
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the courtyard holds a lollipop: a smooth cylinder with a green ball on top — two primitives, zero life. ON, a real tree grows out of the planter: a thick tapering trunk splits into limbs, limbs into branches, branches into twigs, and the canopy leans toward the light with clustered leaf cards. Raise Depth and the skeleton gets denser; raise Phototropism and the crown spreads and reaches for the sun.',
      whyItWorks:
        'The generator is an L-system (recursive rewriting of "grow a segment, then spawn 2–3 rotated children") steered like space colonization: a cloud of canopy attractors acts as auxin sources, each new branch bends toward its nearest unclaimed attractor and the sun direction, and attractors are consumed when a branch tip reaches them so limbs fan out instead of colliding. Branch thickness follows da Vinci\'s rule — the cross-section area is conserved at every fork, r_parent² = Σ r_child² — computed bottom-up from the twigs, which gives the natural taper without any hand-tuned curve.',
      tryThis:
        'Toggle OFF/ON for the lollipop vs the grown tree. Drag Branching Depth from 2 to 6 and watch the branch count in the telemetry explode. Lower Phototropism to 0.1 for a tight upright tree, raise it to 1.0 for a wide umbrella. Enable X-Ray: foliage hides, the hierarchy lights up (orange trunk → yellow primary → green secondary → cyan twigs) and the cyan dots are the canopy attractors.',
      examples: ['SpeedTree', 'Houdini L-system / Space Colonization SOP', 'Unreal PCG tree generation', 'Procedural Tree by Runions et al. (2007)'],
      promptTip:
        'Grow trees recursively: each branch spawns 2–3 children rotated by a spread angle, bends toward the nearest unclaimed canopy attractor and the sun (phototropism), and consumes attractors it reaches. Assign radii bottom-up with r_parent² = Σ r_child² (da Vinci), build tapered tubes into one merged geometry and scatter leaf cards at the terminal twigs with InstancedMesh.',
    },
  },
  {
    id: 'leaf-litter',
    shortName: 'Leaf Litter & Detritus',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'density',
        label: 'Litter Density',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.8,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
      {
        id: 'windDrift',
        label: 'Wind Pooling',
        min: 0,
        max: 1,
        step: 0.05,
        defaultValue: 0.65,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the roots rise out of a clean, flat, plastic-looking soil — a model-railway forest floor. ON, hundreds of golden and russet leaves, twigs and pine needles carpet the ground: thick under the canopy, thinning out beyond the drip-line, drifting downwind into deep piles against the roots and boulders and collecting in the hollows. Sun dapples slide across the litter.',
      whyItWorks:
        'Litter placement is rejection sampling against a density field D(x, z): a canopy falloff (dense inside the drip-line, tapering outside) shifted downwind, plus pooling terms around every obstacle — a windward pile where the wind is blocked and a lee eddy behind it — plus extra accumulation in terrain hollows. Candidates are accepted with probability min(1, D), so the same field drives leaves, twigs and needles; deep drifts stack in layers. Everything renders through three InstancedMesh draws, so more than 1,500 leaves cost almost nothing.',
      tryThis:
        'Toggle OFF/ON to compare sterile soil with detritus. Drag Litter Density to thin or thicken the carpet; drag Wind Pooling to 0 for an even fall and to 100% for tall drifts behind every root and rock. Enable X-Ray to hide the leaves and see the canopy drip-line ring, the wind arrows and the accumulation heatmap (gold = deep drift, blue = sparse).',
      examples: ['Megascans / Quixel scatter surfaces', 'Red Dead Redemption 2 forest floors', 'Unreal PCG ground-cover graphs', 'The Last of Us Part II foliage clutter'],
      promptTip:
        'Build a density field = canopy falloff shifted downwind + pooling around obstacles (windward pile and lee eddy) + hollow bonus, then rejection-sample positions with probability min(1, D) and render leaves, twigs and needles with InstancedMesh. Stack layers in deep drifts and keep a debug view of the field.',
    },
  },
  {
    id: 'terrain-blending-objects-into-ground',
    shortName: 'Terrain Blending',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'blendHeight',
        label: 'Seam Blend Height',
        min: 0.05,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.45,
        unit: 'm',
        format: (v) => v.toFixed(2),
      },
      {
        id: 'mossUp',
        label: 'Upward Moss Creep',
        min: 0,
        max: 1,
        step: 0.05,
        defaultValue: 0.7,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, every pillar, boulder and arch stone stabs into the grass along a razor-sharp polygon seam with clean grey rock right down to the dirt — the unmistakable "CG asset pasted on a terrain" look. ON, soil and grass colour climb the stones, moss creeps up their north-facing bases, and the surface normals bend toward the ground so the intersection simply disappears — the ruins feel like they have been standing there for centuries.',
      whyItWorks:
        'The stone shader reads the terrain height from a baked half-float texture at its own world XZ position. The height above ground h = worldY − terrainH(xz), perturbed by noise so the edge is irregular, drives a blend factor t = 1 − smoothstep(0, blendHeight, h). That t mixes albedo (rock → exactly the same groundAlbedo function the terrain uses), roughness (0.74 → 0.97) and the shading normal (toward the terrain normal rebuilt from four height taps). Moss adds an upward-facing mask that fades with height. Because the terrain and rock sample the same world-space function, the colours match at the seam by construction.',
      tryThis:
        'Toggle OFF/ON and orbit down to the base of a pillar. Drag Seam Blend Height from 0.05 (thin dirt line) to 1.0 (a full metre of earth swallowing the stone). Raise Upward Moss Creep for green cushions on every upward-facing ledge. Enable X-Ray: the glowing collar around each object shows t from magenta (t = 1, pure terrain) to cyan (t = 0, pure rock); in OFF mode it collapses to a hairline.',
      examples: ['Unreal Engine Runtime Virtual Texture blending', 'Horizon Forbidden West terrain blend shader', 'Unity HDRP Terrain Blend / Mesh-Terrain Blending', 'Megascans rock + terrain tile workflow'],
      promptTip:
        'In the object shader, sample the terrain heightmap at the fragment\'s world XZ, compute h = worldY − terrainH, then t = 1 − smoothstep(0, blendHeight, h + noise). Mix albedo with the terrain\'s own ground function, mix roughness, and lerp the normal toward the terrain normal by t; add an upward-facing moss mask that fades with h.',
    },
  },
  {
    id: 'erosion-hydrology',
    shortName: 'Erosion & Hydrology',
    category: 'nature',
    color: '#22C55E',
    stage: '3d-diorama',
    params: [
      {
        id: 'iterations',
        label: 'Erosion Strength',
        min: 0.1,
        max: 1.0,
        step: 0.05,
        defaultValue: 0.75,
        unit: '',
        format: (v) => `${Math.round(v * 32)}k`,
      },
      {
        id: 'rain',
        label: 'Flow Visibility',
        min: 0,
        max: 1,
        step: 0.05,
        defaultValue: 0.7,
        unit: '',
        format: (v) => `${Math.round(v * 100)}%`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF, the massif is raw fBm noise: puffy, rounded hills with no valleys, no ridgelines and nowhere for water to go. ON, you watch thousands of raindrops carve the mountain in real time — sharp knife-edge ridges appear, branching gullies cut down every flank, sediment fans spread across the lowlands and glistening streams follow the drainage network.',
      whyItWorks:
        'This is a real CPU hydraulic erosion simulation. Each droplet is steered by the height gradient with inertia, picks up sediment up to a capacity C = max(−Δh, minSlope) · speed · water · k, erodes with a soft circular brush when it is under capacity, and deposits sediment when it is over capacity or climbing. Droplets repeat tens of thousands of times, so tiny differences self-reinforce into dendritic valley networks. A flow-accumulation map records where water passed, and per-cell carved and deposited volumes drive the analysis colours.',
      tryThis:
        'Toggle OFF/ON to compare fBm noise with the eroded massif. Drag Erosion Strength (droplet count) down to restart the simulation and up to keep carving — the telemetry shows the live droplet count. Drag Flow Visibility to fade the rivers. Enable X-Ray: cyan = flow accumulation, red = carved ridges and gullies, amber = deposited sediment fans.',
      examples: ['World Machine / Gaea erosion nodes', 'Houdini HeightField Erode', 'Sebastian Lague hydraulic erosion', 'Far Cry / Horizon terrain authoring pipelines'],
      promptTip:
        'Simulate droplets on a heightfield: steer by the bilinear gradient with inertia, compute sediment capacity from slope, speed and water, erode with a radius-3 brush when under capacity and deposit when over; accumulate a flow map and carved/deposited maps, and drive terrain shading and an analysis view from those maps.',
    },
  },
];
