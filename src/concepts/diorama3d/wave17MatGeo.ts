import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

/** Wave 17 — World 03 (3D Diorama) Materials & Geometry batch. Scenes live in src/stages/diorama3d/wave17MatGeo.ts. */
export const WAVE17_MAT_GEO_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'texel-density',
    shortName: 'Texel Density',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'density', label: 'Target Density', min: 2.5, max: 10, step: 0.01, defaultValue: 5.12, unit: ' px/cm', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'A 4 m wall, a 1.5 m crate and a 0.5 m console stand side by side, all wearing the same numbered calibration checker. With Uniform Texel Density OFF the console is razor sharp while the wall next to it is a blurry wall of giant pixels — the same texture stretched 8× further. ON, every square metre carries the same crisp squares, so the numbers read at the same size on all three props.',
      whyItWorks:
        'Texel density is texture pixels per world centimetre: texels = map resolution × UV span ÷ physical size. Unwrapping every asset to the full 0..1 square ignores that last divisor, so small props waste VRAM (over-res) and big ones look soft (under-res). Scaling each mesh\'s UV repeat in proportion to its real dimensions gives one constant px/cm target (e.g. 512 px per metre = 5.12 px/cm) across the whole scene.',
      tryThis:
        'Toggle OFF/ON and compare the wall with the console. Drag Target Density from 2.5 up to 10 to see the checker shrink and eventually alias. Then enable X-Ray: GREEN is on target, RED is under-res (blurry), BLUE is over-res (wasted VRAM).',
      examples: ['Unreal Engine 5 (Texel Density view)', 'Unity (UV Overlap / Texel checker)', 'Substance Painter', 'RizomUV / Maya (TD set)'],
      promptTip:
        'Pick one texel density target (px/cm) for the project, then scale each UV island so uvArea × mapRes² ÷ worldArea equals it. Verify with a numbered checker texture before baking.',
    },
  },
  {
    id: 'virtual-texturing',
    shortName: 'Virtual Texture',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'cache', label: 'Physical Page Cache', min: 16, max: 128, step: 1, defaultValue: 48, unit: ' tiles' },
      { id: 'zoom', label: 'Camera Zoom / Pan', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'A sprawling canyon and tiled plaza where every pebble, strata line and mosaic tile is unique — painted across one 16K×16K atlas. OFF, the whole giant texture has to live in VRAM, so it either bloats past 1 GB or gets crushed to a blurry 1K map. ON, a few megabytes of streamed pages keep full detail right where the camera looks, and pages pop in sharper as you zoom or pan.',
      whyItWorks:
        'Virtual texturing splits the huge texture into 128×128 pages and keeps a page table plus a small physical page cache. Each frame the visible surfaces report the page IDs and mip levels they need; missing pages stream in (coarse first), least-recently-used ones are evicted, and the shader falls back to a coarser resident mip until the right page arrives. VRAM cost follows screen resolution, not texture size.',
      tryThis:
        'Shrink Physical Page Cache toward 16 tiles and watch the mip bias push everything softer; raise it to 128 for pristine detail. Slide Camera Zoom / Pan to stream new pages. Enable X-Ray to see the live page grid colour-coded by mip and the cache slots filling up.',
      examples: ['id Tech 5 / 6 (MegaTexture)', 'Unreal Engine 5 Runtime Virtual Texturing', 'Sparse virtual textures (GL_ARB_sparse_texture)', 'Landscape terrain layers'],
      promptTip:
        'Divide the virtual texture into fixed-size pages, write needed (page, mip) IDs from a feedback pass, read them back, stream into a physical cache with LRU eviction, and sample through an indirection (page table) texture with a coarser-mip fallback.',
    },
  },
  {
    id: 'scanned-photogrammetry-materials',
    shortName: 'Photogrammetry',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'delight', label: 'Delighting / Cavity Depth', min: 0, max: 100, step: 1, defaultValue: 85, unit: '%' },
      { id: 'microRough', label: 'Micro-Roughness Var', min: 0, max: 100, step: 1, defaultValue: 80, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'A cliff boulder and a mossy bark stump under an orbiting sun. OFF, they look like smooth maths: a repetitive soft noise, one flat roughness and a shadow baked into the colour that stays put as the sun swings round. ON, fractured micro-detail, wet-dark cavities and rough/shiny variation relight correctly from every sun angle.',
      whyItWorks:
        'A raw photo scan has the capture-day lighting and shadows baked into its colour. Delighting removes that direction-dependent shading to leave pure albedo; a cavity/AO map recovers contact darkening; and a normal map plus a measured roughness map carry the real surface response. With four consistent channels (albedo, normal, roughness, AO) the engine can relight the asset under any light.',
      tryThis:
        'Watch the sun orbit with the toggle OFF: the old baked shadow side never moves. Switch ON and drop Delighting to 0% to see baked light contaminate the albedo; push Micro-Roughness Var to 100% for a more varied specular. Enable X-Ray to see the four channels split across the screen.',
      examples: ['Megascans / Quixel', 'Unreal Engine 5 (Nanite assets)', 'RealityCapture + Substance', 'Unity Delighting Tool'],
      promptTip:
        'Build scanned PBR as four aligned maps — de-lit albedo, tangent normal, roughness, cavity AO — and never leave directional shadow in the albedo. Add multi-scale micro detail and roughness variance so materials stay believable up close.',
    },
  },
  {
    id: 'material-layering-blending',
    shortName: 'Material Blending',
    category: 'materials',
    color: '#EC4899',
    stage: '3d-diorama',
    params: [
      { id: 'contrast', label: 'Blend Contrast', min: 1, max: 20, step: 0.5, defaultValue: 12, unit: '', format: (v) => v.toFixed(1) },
      { id: 'coverage', label: 'Moss / Plaster Coverage', min: 10, max: 90, step: 1, defaultValue: 52, unit: '%' },
    ],
    explainer: {
      whatYouFeel:
        'An ancient brick wall with cracked plaster, a mossy cobble floor and mortar joints. With naive linear alpha OFF, plaster and moss ghost over the bricks like a muddy double exposure. ON, moss and plaster settle into the deep mortar cracks first and only creep over brick faces as coverage grows — crisp, physical-looking seams.',
      whyItWorks:
        'A linear mix(matA, matB, alpha) only looks at a smooth mask. Height blending adds each layer\'s height map to its mask before comparing: heightBlend = clamp(((hA + maskA) − (hB + maskB)) × contrast, 0, 1). Low areas (mortar, cracks) lose to the covering layer sooner than high brick faces, so the transition follows the geometry; contrast sets how sharp the seam is.',
      tryThis:
        'Flip OFF/ON and watch the mortar joints. Drag Blend Contrast from 1 (soft, nearly linear) to 20 (razor crisp), and Moss / Plaster Coverage up to see moss climb out of the joints. Enable X-Ray to see the R=Brick, G=Moss, B=Plaster weight mask with white height-seam contours.',
      examples: ['Unreal Engine Landscape layer blend', 'Unity HDRP Layered Lit', 'Substance Designer height blend', 'Quixel Mixer'],
      promptTip:
        'Blend PBR layers with height-aware weights: w_i = saturate(1 − (max(h_j + mask_j) − (h_i + mask_i)) × contrast), then normalise. Blend albedo, roughness and normals with the same weights so seams stay physical.',
    },
  },
  {
    id: 'virtualized-geometry-meshlets',
    shortName: 'Meshlets (Nanite)',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'pixelError', label: 'Pixel Error Target', min: 0.5, max: 8, step: 0.1, defaultValue: 1.5, unit: ' px', format: (v) => v.toFixed(1) },
      { id: 'dist', label: 'Camera Distance', min: 5, max: 16, step: 0.1, defaultValue: 9.5, unit: ' m', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'A sculpted statue and a rock arch built from thousands of tiny 64-triangle meshlets. OFF, the whole mesh swaps LOD at once — a visible pop — and every hidden back-facing triangle is still submitted. ON, only the foreground clusters refine while distant ones coarsen and hidden clusters vanish, with no pop at all.',
      whyItWorks:
        'The model is cut into fixed-size clusters of 64 triangles arranged in a DAG: each coarser cluster approximates four finer ones with a known geometric error. Every frame each cluster is tested on its own — projected error ≤ pixel target, frustum, and normal-cone backface culling — so detail tracks screen pixels, not whole-object distance. Locked boundaries (here, skirts) keep neighbouring LODs crack-free.',
      tryThis:
        'Slide Pixel Error Target from 0.5 to 8 px and watch Active Meshlets drop; pull the camera closer or further and compare ON against OFF for popping. Enable X-Ray for the pastel meshlet colouring and red wireframes on culled clusters.',
      examples: ['Unreal Engine 5 Nanite', 'meshoptimizer (clusterlod)', 'Mesh shaders (DX12 / Vulkan)', 'Frostbite GPU-driven pipeline'],
      promptTip:
        'Split meshes into ~64-triangle meshlets, build a cluster LOD hierarchy with per-cluster error and bounding spheres, then cull on the GPU with frustum + normal-cone tests and pick the coarsest cluster whose projected error stays under a pixel threshold.',
    },
  },
];
