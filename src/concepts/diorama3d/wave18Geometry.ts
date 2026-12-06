import type { Diorama3DConceptModule } from '../../stages/diorama3d/types';

type ConceptDefinition = Diorama3DConceptModule;

/** Wave 18C — World 03 (3D Diorama) final Geometry batch. Scenes live in src/stages/diorama3d/wave18Geometry.ts. */
export const WAVE18_GEOMETRY_CONCEPTS: ConceptDefinition[] = [
  {
    id: 'mesh-shaders',
    shortName: 'Mesh Shaders',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'coneCull', label: 'Normal-Cone Cull Strictness', min: 0, max: 1, step: 0.01, defaultValue: 0.85, unit: '', format: (v) => v.toFixed(2) },
      { id: 'ampDetail', label: 'Amplification Density', min: 1, max: 3, step: 1, defaultValue: 2, unit: '×', format: (v) => `${v.toFixed(0)}` },
    ],
    explainer: {
      whatYouFeel:
        'A sculpted, ribbed torus-knot floats over a rocky mountain, both cut into 128 little 64-triangle meshlets. OFF is the classic vertex pipeline: every triangle of every meshlet is submitted — even the far side of the mountain and the back of the knot — and the knot silhouette stays faceted. ON runs a task (amplification) shader first: whole meshlets whose normal cone faces away or that sit outside the frustum vanish before rasterisation, and the survivors on the hero silhouette are re-emitted with 2–3× the triangles so the outline turns smooth.',
      whyItWorks:
        'A mesh shader replaces the fixed vertex/index fetch with compute-style workgroups. An amplification (task) shader tests each meshlet once: a bounding sphere against the frustum and a normal cone — if dot(coneAxis, normalize(center − eye)) > sin(coneAngle) + r/d, every triangle inside is back-facing — and only surviving meshlets spawn a mesh-shader group. That group can emit any number of vertices and primitives (up to ~256), so it can amplify detail where it is seen and skip where it is not, with no index buffer round-trip through memory.',
      tryThis:
        'Toggle OFF/ON and watch the telemetry: survivors/128 and the percentage of triangles skipped. Drag the camera so the mountain edge leaves the frame, then raise Cull Strictness toward 1.0 — over-aggressive cones start popping silhouette meshlets. Raise Amplification Density to 3 and compare the knot outline. Enable X-Ray for pastel meshlets, red wireframes on culled ones and the normal-cone arrows.',
      examples: ['DirectX 12 Ultimate mesh & amplification shaders', 'Vulkan VK_EXT_mesh_shader', 'NVIDIA Turing/Ampere mesh pipeline', 'Unreal Engine 5 Nanite (software meshlets)'],
      promptTip:
        'Split the mesh into ≤64-vertex / ≤126-triangle meshlets with a bounding sphere and a normal cone each. In the task shader cull by frustum and by dot(axis, view) > cosCutoff, compact survivors, then dispatch one mesh-shader group per survivor that may amplify detail for silhouette meshlets.',
    },
  },
  {
    id: 'alpha-to-coverage',
    shortName: 'Alpha-to-Coverage',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'msaa', label: 'Coverage Samples', min: 2, max: 8, step: 2, defaultValue: 4, unit: '×', format: (v) => `${v.toFixed(0)}` },
      { id: 'sharpness', label: 'Edge Sharpness', min: 0.5, max: 2, step: 0.05, defaultValue: 1.2, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'A double layer of chain-link fence and a thicket of fern fronds sit in front of a blazing sunset backdrop. OFF uses the classic hard alpha test: every leaf edge is a jagged staircase, the thin far wires shatter into dashed fragments and the finest frond tips vanish. ON converts each pixel\'s alpha into a multisample coverage mask, so edges become silky, the wires stay continuous and nothing needs sorting.',
      whyItWorks:
        'Alpha-to-coverage turns a fragment\'s alpha into a bit-mask: alpha 0.5 lights roughly half the MSAA samples. The mask is dithered per pixel so neighbouring pixels pick different sample subsets, and the resolve averages the samples into a smooth partial coverage. Because the result is depth-tested, opaque-style (no blending) geometry, order does not matter. Mip-compensating alpha (alpha × (1 + mip × 0.25)) and sharpening its edge stops thin features from fading as they minify.',
      tryThis:
        'Flip OFF/ON and watch the far fence wires and the frond tips. Change Coverage Samples between 2× and 8× — more samples give more alpha levels per pixel (3, 5, 7, 9). Raise Edge Sharpness for crisper leaves (very high values start eating thin wires). Enable X-Ray for the magnified loupe showing the actual subpixel coverage bits of each edge pixel.',
      examples: ['Unity (Alpha To Coverage in shaders)', 'Unreal Engine (Masked + MSAA)', 'Valve Source 2 foliage & fences', 'Vulkan / D3D11 alphaToCoverageEnable'],
      promptTip:
        'Render foliage as opaque-with-alpha-to-coverage: enable ALPHA_TO_COVERAGE on an MSAA target, output a sharpened, mip-compensated alpha (alpha = (alpha − 0.5) / max(fwidth(alpha), 1e-4) + 0.5), and skip sorting and blending entirely.',
    },
  },
  {
    id: 'order-independent-transparency',
    shortName: 'Order-Independent Transparency',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'opacity', label: 'Glass Opacity', min: 0.15, max: 0.75, step: 0.01, defaultValue: 0.42, unit: '', format: (v) => v.toFixed(2) },
      { id: 'weightPower', label: 'Depth Weight Power', min: 1, max: 5, step: 0.1, defaultValue: 3, unit: '', format: (v) => v.toFixed(1) },
    ],
    explainer: {
      whatYouFeel:
        'A gyroscope of stained-glass rings wraps nested crystal cubes while translucent ribbons loop through both. OFF is the painter\'s algorithm: whole objects are sorted by their centre, so as the camera orbits the colours swap order, interlocked rings show the wrong link in front and the picture pops. ON uses weighted blended OIT — the same glass looks stable and correct from every angle, with no sorting at all.',
      whyItWorks:
        'Weighted Blended OIT (McGuire & Bavoil 2013) renders every transparent surface twice with order-independent maths: pass 1 additively accumulates premultiplied colour and a depth weight into an RGBA16F target, Σ(C·α·w) and Σ(α·w); pass 2 multiplies together (1 − α) into a revealage target. A fullscreen composite then blends avgColour = ΣCαw / Σαw over the opaque scene with coverage 1 − Π(1 − α). Sums and products commute, so submission order is irrelevant; the weight w(z, α) = α·clamp(0.03 / (ε + (z/zs)^p)) keeps nearer surfaces dominant.',
      tryThis:
        'Orbit and toggle OFF/ON, watching the sort-pop counter in OFF. Raise Glass Opacity to make ordering mistakes louder. Push Depth Weight Power to 5 so the nearest glass dominates, or drop it to 1 for a flat average. Enable X-Ray for the split view: accumulation buffer on the left, revealage (transmittance) buffer on the right.',
      examples: ['Weighted Blended OIT (Unreal, Godot, Filament)', 'Phenomenon / glTF KHR_materials_transmission renderers', 'Depth peeling & per-pixel linked lists (alternatives)', 'WebGL particle & hologram rendering'],
      promptTip:
        'Draw transparent geometry with depth-test on / depth-write off into two targets: RGBA16F accum with blend ONE,ONE storing vec4(C·α, α)·w(z) and a revealage target blended as ONE, ONE_MINUS_SRC_ALPHA; composite avg = accum.rgb / max(accum.a, ε) with alpha 1 − revealage.',
    },
  },
  {
    id: 'hair-and-fur-strands',
    shortName: 'Hair & Fur Strands',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'density', label: 'Strand Density', min: 0.25, max: 1, step: 0.01, defaultValue: 0.85, unit: '', format: (v) => v.toFixed(2) },
      { id: 'wind', label: 'Breeze Sway', min: 0, max: 2, step: 0.05, defaultValue: 0.8, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'A stylised creature bust draped in over a thousand curved ribbon strands that sway in a breeze. OFF is a matte plastic helmet: one round highlight, rigid, lifeless. ON the fur has depth, root-to-tip shadow, a sharp white highlight line sliding across the strands with a second, coloured glint shifted along the hair, and a warm glow where the light shines through the tips at the edge.',
      whyItWorks:
        'A strand is a thin cylinder, so its normal is undefined — hair shading uses the tangent T instead. Kajiya-Kay specular is pow(sqrt(1 − (T·H)²), shininess): the highlight is a ring around the strand axis, stretched across the hair. Marschner-style dual lobes shift the tangent along the surface normal (T′ = normalize(T + shift·N)) to place a white primary highlight and a tinted secondary glint at different heights. Ambient occlusion fades from the dark root to the bright tip and a transmission term adds backlit glow.',
      tryThis:
        'Toggle OFF/ON and watch the highlight move as the camera orbits. Raise Breeze Sway to 2 for a stormy ripple, and drop Strand Density to 0.25 to see individual ribbons and the skin underneath. Enable X-Ray to colour each ribbon by its tangent direction (RGB = XYZ) fading from root to tip.',
      examples: ['AMD TressFX / NVIDIA HairWorks', 'Frostbite & Unreal Engine strand hair', 'Pixar/Disney fur (Marschner & d\'Eon models)', 'Genshin / Guilty Gear hair cards'],
      promptTip:
        'Instance a tapered ribbon per strand, bend it in the vertex shader (gravity + wind), orient it around its tangent toward the camera, then shade with Kajiya-Kay: two lobes with tangent shifts along the normal, root-to-tip AO and a back-light transmission term.',
    },
  },
  {
    id: 'skinning-blend-shapes',
    shortName: 'Skinning & Blend Shapes',
    category: 'geometry',
    color: '#A855F7',
    stage: '3d-diorama',
    params: [
      { id: 'bend', label: 'Joint Bend Angle', min: 0, max: 135, step: 1, defaultValue: 75, unit: '°', format: (v) => v.toFixed(0) },
      { id: 'expression', label: 'Blend Shape Morph', min: 0, max: 1, step: 0.01, defaultValue: 0.65, unit: '', format: (v) => v.toFixed(2) },
    ],
    explainer: {
      whatYouFeel:
        'A stylised character with a bendable arm and an expressive head. OFF is a rigid robot: every body segment is a separate block, the elbow cracks open into a wedge-shaped gap on the outer side and the face never changes. ON the arm is one continuous skin that bends smoothly through the shoulder and elbow without collapsing, the forearm rolls without a candy-wrapper pinch, and the face continuously morphs between smile, surprise, brow furrow and twist.',
      whyItWorks:
        'Skinning blends each vertex across several bones with weights. Linear blend skinning (LBS) averages the bone matrices, which shrinks volume at bent joints. Dual-quaternion skinning blends rotation and translation as unit dual quaternions, normalised after blending, so rotations stay rigid and volume is preserved. Blend shapes (morph targets) are authored per-vertex deltas that add on top: p = skin(restPos + Σ wᵢ·deltaᵢ), which is how facial expressions are layered over body motion.',
      tryThis:
        'Slide Joint Bend from 0° to 135° and compare OFF with ON. Drag Blend Shape Morph to 0 to freeze a neutral face, then raise it to 1 for a full cycle of smile, surprise, furrowed brow and head twist. Enable X-Ray to see the bone hierarchy, the red/green/blue bone-weight heatmap, a white ghost of plain LBS (watch it pinch) and the morph delta vectors.',
      examples: ['glTF skins + morph targets', 'Unity SkinnedMeshRenderer (Skin Weights / Blend Shapes)', 'Unreal Engine Skeletal Mesh & Morph Targets', 'Apple ARKit face blend shapes'],
      promptTip:
        'Store up to four bone indices and weights per vertex, build skin matrices as boneWorld × inverseBind, blend them as dual quaternions in the vertex shader to preserve volume, and add morph target deltas to the rest position before skinning.',
    },
  },
];
