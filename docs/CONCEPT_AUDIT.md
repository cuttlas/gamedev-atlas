# Concept Audit Ledger

Tracks technical, physical, and showcase quality reviews for all playable cards against [`docs/CONCEPT_WORKFLOW.md`](./CONCEPT_WORKFLOW.md).

Status legend:
- `Pending` — Implemented, awaiting full 6-point technical & showcase audit
- `Needs Fix` — Audit found physics/accuracy/showcase issues to address
- `Verified` — Passed all 6 rubric points + automated checks

---

## World 01 · 2D Action-Platformer (7 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 1 | `coyote-time` | Coyote Time | `Verified` | Anchored X-Ray ghost ledge at true cliff `ledgeY`; verified 165px gap vs 207px jump kinematics |
| 2 | `jump-buffering` | Jump Buffering | `Verified` | Verified frame-1 landing launch, X-Ray queue ring, and rhythm-step spacing |
| 3 | `squash-and-stretch` | Squash & Stretch | `Verified` | Upgraded to exact 1D constant-area volume preservation (`scaleX = 1 / scaleY`) |
| 4 | `hitstop` | Hitstop | `Verified` | Fixed off-by-1 freeze frame countdown so `N` frames freezes for exactly `N` frames |
| 5 | `screen-shake-trauma` | Screen Shake | `Verified` | Replaced harsh white noise with smooth layered-frequency sine noise × `trauma²` |
| 6 | `camera-lead-look-ahead` | Look-Ahead | `Verified` | Holds lead steady on stop (no snap-back); clamps cleanly after look-ahead offset |
| 7 | `randomized-variation-pitch-volume` | SFX Variation | `Verified` | Verified WebAudio pitch/gain jitter and updated Study View copy |
| 40 | `variable-jump-height` | Variable Jump | `Pending` | Added in Wave 1 (headless kinematic harness verified) |
| 41 | `apex-hang-gravity-modulation` | Apex Hang | `Pending` | Added in Wave 1 (headless kinematic harness verified) |
| 42 | `fast-fall` | Fast Fall | `Pending` | Added in Wave 1 (headless kinematic harness verified) |
| 43 | `corner-correction` | Corner Correction | `Pending` | Added in Wave 1 (headless kinematic harness verified) |
| 50 | `acceleration-curves` | Acceleration Curves | `Pending` | Added in Wave 2 (headless kinematic harness verified) |
| 51 | `deceleration-friction-curves` | Friction Curves | `Pending` | Added in Wave 2 (headless kinematic harness verified) |
| 52 | `air-control` | Air Control | `Pending` | Added in Wave 2 (headless kinematic harness verified) |
| 53 | `camera-damping-smoothing` | Camera Damping | `Pending` | Added in Wave 2 (headless kinematic harness verified) |
| 57 | `impact-frame` | Impact Frame | `Pending` | Added in Wave 3 |
| 58 | `ledge-forgiveness` | Ledge Forgiveness | `Pending` | Added in Wave 3 |
| 59 | `step-up-step-offset` | Step-Up / Step Offset | `Pending` | Added in Wave 3 |
| 60 | `easing-curves` | Easing Curves | `Pending` | Added in Wave 3 |
| 71 | `input-buffering` | Input Buffering | `Pending` | Added in Wave 4 |
| 72 | `animation-cancelling` | Animation Cancelling | `Pending` | Added in Wave 4 |
| 73 | `slope-handling` | Slope Handling | `Pending` | Added in Wave 4 |
| 74 | `affordance` | Affordance | `Pending` | Added in Wave 4 |
| 85 | `juice` | Juice | `Pending` | Added in Wave 5 |
| 86 | `animation-principles-anticipation-follow-through-overshoot` | Animation Principles | `Pending` | Added in Wave 5 |
| 87 | `inverse-kinematics-ik-foot-planting` | Foot IK | `Pending` | Added in Wave 5 |
| 88 | `signifiers` | Signifiers | `Pending` | Added in Wave 5 |
| 101 | `aim-assist-magnetism` | Aim Assist & Magnetism | `Pending` | Added in Wave 6 |
| 102 | `procedural-animation` | Procedural Animation | `Pending` | Added in Wave 6 |
| 103 | `core-loop` | Core Loop | `Pending` | Added in Wave 6 |
| 104 | `discoverability-secrets` | Discoverability & Secrets | `Pending` | Added in Wave 6 |
| 117 | `ragdoll-active-ragdoll` | Ragdoll & Active Ragdoll | `Pending` | Added in Wave 7 |
| 118 | `input-dead-zones-response-curves` | Input Dead Zones & Curves | `Pending` | Added in Wave 7 |
| 119 | `variable-reward` | Variable Reward | `Pending` | Added in Wave 7 |
| 120 | `flow` | Flow Channel | `Pending` | Added in Wave 7 |
| 133 | `readability-telegraphing` | Readability & Telegraphing | `Pending` | Added in Wave 8 |
| 134 | `weight-heft` | Weight & Heft | `Pending` | Added in Wave 8 |
| 135 | `risk-vs-reward` | Risk vs Reward | `Pending` | Added in Wave 8 |
| 136 | `rubber-banding-difficulty` | Rubber-Banding Difficulty | `Pending` | Added in Wave 8 |
| 149 | `momentum-preservation` | Momentum Preservation | `Pending` | Added in Wave 9 |
| 150 | `feedback-layering-sound-visual-haptic` | Feedback Layering | `Pending` | Added in Wave 9 |
| 151 | `emergence` | Emergence | `Pending` | Added in Wave 9 |
| 152 | `meaningful-choice` | Meaningful Choice | `Pending` | Added in Wave 9 |
| 165 | `root-motion` | Root Motion | `Pending` | Added in Wave 10 |
| 166 | `haptics-rumble` | Haptics & Rumble | `Pending` | Added in Wave 10 |
| 167 | `mastery-curve` | Mastery Curve | `Pending` | Added in Wave 10 |
| 168 | `meta-loop` | Meta Loop | `Pending` | Added in Wave 10 |
| 181 | `motion-matching` | Motion Matching | `Pending` | Added in Wave 11 (completes Game Feel 100%!) |
| 182 | `adaptive-triggers` | Adaptive Triggers | `Pending` | Added in Wave 11 (completes Game Feel 100%!) |
| 183 | `turn-rate-sensitivity-curves` | Turn Rate & Sensitivity Curves | `Pending` | Added in Wave 11 (completes Game Feel 100%!) |
| 184 | `difficulty-curve-pacing` | Difficulty Curve & Pacing | `Pending` | Added in Wave 11 |
| 194 | `systemic-design` | Systemic Design | `Pending` | Added in Wave 12 |
| 195 | `sandbox-toybox` | Sandbox Toybox | `Pending` | Added in Wave 12 |
| 196 | `environmental-storytelling` | Environmental Storytelling | `Pending` | Added in Wave 12 |
| 197 | `ambient-life` | Ambient Life | `Pending` | Added in Wave 12 |
| 208 | `golden-path` | Golden Path | `Pending` | Added in Wave 13 |
| 209 | `breadcrumbing` | Breadcrumbing | `Pending` | Added in Wave 13 |
| 210 | `weenies-landmarks-navigation-magnets` | Landmarks & Weenies | `Pending` | Added in Wave 13 |
| 211 | `teach-by-doing` | Teach by Doing | `Pending` | Added in Wave 13 |
| 212 | `diegetic-ui` | Diegetic UI | `Pending` | Added in Wave 13 |
| 223 | `player-agency` | Player Agency | `Pending` | Added in Wave 14 |
| 224 | `player-expression` | Player Expression | `Pending` | Added in Wave 14 |
| 225 | `points-of-interest-density` | POI Density | `Pending` | Added in Wave 14 |
| 226 | `collections-completionism` | Collections & Completionism | `Pending` | Added in Wave 14 |
| 227 | `daily-rhythm-day-night-routines` | Day/Night Rhythm | `Pending` | Added in Wave 14 |
| 240 | `intrinsic-vs-extrinsic-motivation` | Intrinsic vs Extrinsic Motivation | `Pending` | Added in Wave 15 (completes World 01!) |
| 241 | `onboarding-first-time-user-experience-ftue` | FTUE Onboarding | `Pending` | Added in Wave 15 (completes World 01!) |
| 242 | `social-presence` | Social Presence | `Pending` | Added in Wave 15 (completes World 01!) |
| 243 | `photo-mode` | Photo Mode | `Pending` | Added in Wave 15 (completes World 01!) |
| 244 | `replayability` | Replayability | `Pending` | Added in Wave 15 (completes World 01!) |

## World 02 · UI & Network Lab (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 8 | `client-side-prediction` | Client Prediction | `Verified` | Fixed resize-teleport & synced localPos to confirmed pos when toggled OFF |
| 9 | `entity-interpolation` | Entity Interpolation | `Verified` | Upgraded to 1.5-tick interpolation buffer so `[a, b]` bracket never hitches + X-Ray latest-snap label |
| 10 | `optimistic-ui` | Optimistic UI | `Verified` | Cleared in-flight `setTimeout`s cleanly on reset/unmount to prevent stale state corruption |
| 11 | `fitts-s-law` | Fitts’s Law | `Verified` | First click starts timer cleanly (no idle skew) + live `ID = log₂(2D/W)` bits readout |
| 12 | `hick-s-law` | Hick’s Law | `Verified` | First click starts timer cleanly + X-Ray displays `log₂(N+1)` entropy bits |
| 34 | `debounce-throttle` | Debounce & Throttle | `Pending` | Added in Wave 1 |
| 35 | `progressive-disclosure` | Progressive Disclosure | `Pending` | Added in Wave 1 |
| 36 | `skeleton-screens-placeholders` | Skeleton Screens | `Pending` | Added in Wave 1 |
| 47 | `lag-compensation-rewind` | Lag Compensation | `Pending` | Added in Wave 2 |
| 48 | `rollback-netcode` | Rollback Netcode | `Pending` | Added in Wave 2 |
| 49 | `rubber-banding-network` | Network Rubber-Banding | `Pending` | Added in Wave 2 |
| 61 | `perceived-latency` | Perceived Latency | `Pending` | Added in Wave 3 |
| 62 | `prefetching` | Prefetching | `Pending` | Added in Wave 3 |
| 63 | `visual-hierarchy` | Visual Hierarchy | `Pending` | Added in Wave 3 |
| 64 | `focus-states-controller-navigation` | Focus & Controller Nav | `Pending` | Added in Wave 3 |
| 75 | `tick-rate` | Tick Rate | `Pending` | Added in Wave 4 |
| 76 | `extrapolation-dead-reckoning` | Dead Reckoning | `Pending` | Added in Wave 4 |
| 77 | `instant-feedback` | Instant Feedback | `Pending` | Added in Wave 4 |
| 78 | `loading-masking-corridors-elevators-fades` | Loading Masking | `Pending` | Added in Wave 4 |
| 89 | `graceful-degradation` | Graceful Degradation | `Pending` | Added in Wave 5 |
| 90 | `progressive-enhancement` | Progressive Enhancement | `Pending` | Added in Wave 5 |
| 91 | `gestalt-principles` | Gestalt Principles | `Pending` | Added in Wave 5 |
| 92 | `jitter-buffer` | Jitter Buffer | `Pending` | Added in Wave 5 |
| 105 | `server-reconciliation` | Server Reconciliation | `Pending` | Added in Wave 6 |
| 106 | `snapshot-compression-delta-encoding` | Snapshot Delta Encoding | `Pending` | Added in Wave 6 |
| 107 | `interest-management-relevancy` | Interest Management | `Pending` | Added in Wave 6 |
| 108 | `minimap-compass` | Minimap & Compass | `Pending` | Added in Wave 6 |
| 121 | `authoritative-server` | Authoritative Server | `Pending` | Added in Wave 7 |
| 122 | `clock-synchronization` | Clock Synchronization | `Pending` | Added in Wave 7 |
| 123 | `input-to-photon-latency` | Input-to-Photon Latency | `Pending` | Added in Wave 7 |
| 124 | `contextual-prompts` | Contextual Prompts | `Pending` | Added in Wave 7 |
| 137 | `waypoints-markers` | Waypoints & Markers | `Pending` | Added in Wave 8 |
| 138 | `safe-area-overscan` | Safe Area & Overscan | `Pending` | Added in Wave 8 |
| 139 | `deadlock-freedom` | Deadlock Freedom | `Pending` | Added in Wave 8 |
| 140 | `race-conditions` | Race Conditions | `Pending` | Added in Wave 8 |
| 153 | `accessibility-remapping-subtitles-colour-blind-modes-motion-comfort` | Accessibility | `Pending` | Added in Wave 9 |
| 154 | `readable-text-at-distance-legibility` | 10-Foot UI Legibility | `Pending` | Added in Wave 9 |
| 155 | `bandwidth-budget` | Bandwidth Budget | `Pending` | Added in Wave 9 |
| 156 | `starvation` | Starvation | `Pending` | Added in Wave 9 |
| 169 | `information-scent` | Information Scent | `Pending` | Added in Wave 10 |
| 170 | `recognition-over-recall` | Recognition over Recall | `Pending` | Added in Wave 10 |
| 171 | `wayfinding` | Wayfinding | `Pending` | Added in Wave 10 |
| 172 | `idempotency` | Idempotency | `Pending` | Added in Wave 10 |
| 185 | `consistency-standards` | Consistency & Standards | `Pending` | Added in Wave 11 (completes Interface 100%!) |
| 186 | `mental-model` | Mental Model | `Pending` | Added in Wave 11 (completes Interface 100%!) |
| 187 | `localization` | Localization | `Pending` | Added in Wave 11 (completes Interface 100%!) |
| 188 | `cheat-resistance` | Cheat Resistance | `Pending` | Added in Wave 11 |
| 198 | `fixed-timestep` | Fixed Timestep | `Pending` | Added in Wave 12 |
| 199 | `determinism` | Determinism | `Pending` | Added in Wave 12 |
| 200 | `eventual-consistency` | Eventual Consistency | `Pending` | Added in Wave 12 |
| 201 | `livelock` | Livelock | `Pending` | Added in Wave 12 |
| 202 | `atomicity` | Atomicity | `Pending` | Added in Wave 12 |
| 213 | `floating-point-determinism` | Floating-Point Determinism | `Pending` | Added in Wave 13 |
| 214 | `large-world-coordinates-origin-rebasing` | Origin Rebasing | `Pending` | Added in Wave 13 |
| 215 | `linearizability` | Linearizability | `Pending` | Added in Wave 13 |
| 216 | `fuzzing` | Fuzzing | `Pending` | Added in Wave 13 |
| 217 | `property-based-testing` | Property-Based Testing | `Pending` | Added in Wave 13 |
| 228 | `systems-correctness` | Systems Correctness | `Pending` | Added in Wave 14 (completes World 02!) |
| 229 | `liveness` | Liveness | `Pending` | Added in Wave 14 (completes World 02!) |
| 230 | `serializability` | Serializability | `Pending` | Added in Wave 14 (completes World 02!) |
| 231 | `invariants` | Invariants | `Pending` | Added in Wave 14 (completes World 02!) |
| 232 | `vacuously-true` | Vacuously True | `Pending` | Added in Wave 14 (completes World 02!) |
| 233 | `golden-snapshot-tests` | Golden Snapshot Tests | `Pending` | Added in Wave 14 (completes World 02!) |
| 234 | `regression-gates` | Regression Gates | `Pending` | Added in Wave 14 (completes World 02!) |

## World 03 · 3D Shader Diorama (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 13 | `pbr-physically-based-rendering` | PBR Lighting | `Verified` | Verified PMREM studio env, energy-conserving Roughness/Metalness, and GPU disposal on unmount |
| 14 | `shadow-maps` | Shadow Maps | `Verified` | Fixed runtime shadow toggle (`keyLight.castShadow` without stalling `renderer.shadowMap`) + frustum X-Ray |
| 15 | `fresnel` | Fresnel Rim | `Verified` | Verified GLSL world-normal `pow(1 - max(dot(N, V), 0), uPower)` & raw monochrome X-Ray mask |
| 16 | `height-fog` | Atmospheric Fog | `Verified` | Added low-lying height-mist strata + eliminated per-frame `THREE.Color` allocations |
| 17 | `wind-animation-trunk-branch-leaf` | Wind Animation | `Verified` | Verified hierarchical phase-shifted travelling wind waves on trunks, tops, and 72 grass blades |
| 31 | `linear-colour-space` | Linear Color Space | `Pending` | Added in Wave 1 |
| 32 | `tone-mapping-aces-agx` | Tone Mapping (ACES) | `Pending` | Added in Wave 1 |
| 33 | `vignetting` | Vignetting | `Pending` | Added in Wave 1 |
| 54 | `bloom-glare` | Bloom / Glare | `Pending` | Added in Wave 2 (SwiftShader visually verified) |
| 55 | `chromatic-aberration` | Chromatic Aberration | `Pending` | Added in Wave 2 (SwiftShader visually verified) |
| 56 | `depth-of-field-bokeh` | Depth of Field (Bokeh) | `Pending` | Added in Wave 2 (SwiftShader visually verified) |
| 65 | `hdr-rendering` | HDR Rendering | `Pending` | Added in Wave 3 |
| 66 | `image-based-lighting-ibl` | Image-Based Lighting (IBL) | `Pending` | Added in Wave 3 |
| 67 | `area-lights` | Area Lights | `Pending` | Added in Wave 3 |
| 79 | `shadow-bias-acne-peter-panning` | Shadow Bias (Acne & Peter Panning) | `Pending` | Added in Wave 4 |
| 80 | `clear-coat` | Clear Coat | `Pending` | Added in Wave 4 |
| 81 | `pcf-pcss-soft-shadows` | Soft Shadows (PCF/PCSS) | `Pending` | Added in Wave 4 |
| 93 | `ambient-occlusion-ssao-gtao-rtao` | Ambient Occlusion (SSAO) | `Pending` | Added in Wave 5 |
| 94 | `planar-reflections` | Planar Reflections | `Pending` | Added in Wave 5 |
| 95 | `film-grain-sensor-noise` | Film Grain & Sensor Noise | `Pending` | Added in Wave 5 |
| 96 | `thin-film-interference` | Thin-Film Interference | `Pending` | Added in Wave 5 |
| 109 | `god-rays-light-shafts` | God Rays & Light Shafts | `Pending` | Added in Wave 6 |
| 110 | `exposure-eye-adaptation` | Exposure & Eye Adaptation | `Pending` | Added in Wave 6 |
| 111 | `colour-grading-lut` | Color Grading & LUTs | `Pending` | Added in Wave 6 |
| 112 | `subsurface-scattering-sss` | Subsurface Scattering (SSS) | `Pending` | Added in Wave 6 |
| 125 | `physically-based-sky-atmospheric-scattering` | Sky & Atmospheric Scattering | `Pending` | Added in Wave 7 |
| 126 | `motion-blur` | Motion Blur | `Pending` | Added in Wave 7 |
| 127 | `anisotropy` | Anisotropy | `Pending` | Added in Wave 7 |
| 128 | `normal-mapping` | Normal Mapping | `Pending` | Added in Wave 7 |
| 141 | `cascaded-shadow-maps` | Cascaded Shadow Maps | `Pending` | Added in Wave 8 |
| 142 | `screen-space-reflections-ssr` | Screen-Space Reflections (SSR) | `Pending` | Added in Wave 8 |
| 143 | `lens-flare` | Lens Flare | `Pending` | Added in Wave 8 |
| 144 | `cloth-simulation` | Cloth Simulation | `Pending` | Added in Wave 8 |
| 157 | `parallax-occlusion-mapping-pom` | Parallax Occlusion Mapping (POM) | `Pending` | Added in Wave 9 |
| 158 | `fft-ocean` | Spectral Ocean (FFT) | `Pending` | Added in Wave 9 |
| 159 | `white-balance` | White Balance | `Pending` | Added in Wave 9 |
| 160 | `grass-blades` | Instanced Grass Blades | `Pending` | Added in Wave 9 |
| 173 | `brdf` | BRDF Model | `Pending` | Added in Wave 10 |
| 174 | `reflection-probes-box-projection` | Reflection Probes (Box Projection) | `Pending` | Added in Wave 10 |
| 175 | `lens-distortion` | Lens Distortion | `Pending` | Added in Wave 10 |
| 176 | `alpha-testing-vs-alpha-blending` | Alpha Testing vs Blending | `Pending` | Added in Wave 10 |
| 189 | `sheen` | Sheen (Velvet) | `Pending` | Added in Wave 11 |
| 190 | `triplanar-mapping` | Triplanar Mapping | `Pending` | Added in Wave 11 |
| 191 | `rain-rain-streaks-splashes` | Rain, Streaks & Splashes | `Pending` | Added in Wave 11 |
| 192 | `halation` | Film Halation | `Pending` | Added in Wave 11 |
| 193 | `silhouette-detail` | Silhouette Detail | `Pending` | Added in Wave 11 |
| 203 | `translucency-transmission` | Translucency & Transmission | `Pending` | Added in Wave 12 |
| 204 | `texture-bombing-anti-tiling` | Texture Bombing & Anti-Tiling | `Pending` | Added in Wave 12 |
| 205 | `wetness-puddles` | Wetness & Puddles | `Pending` | Added in Wave 12 |
| 206 | `contact-shadows` | Contact Shadows | `Pending` | Added in Wave 12 |
| 207 | `bevelled-edges-edge-wear` | Bevelled Edges & Edge Wear | `Pending` | Added in Wave 12 |
| 218 | `mip-mapping` | Mipmapping | `Pending` | Added in Wave 13 |
| 219 | `anisotropic-filtering` | Anisotropic Filtering | `Pending` | Added in Wave 13 |
| 220 | `aerial-perspective` | Aerial Perspective | `Pending` | Added in Wave 13 |
| 221 | `volumetric-clouds` | Volumetric Clouds | `Pending` | Added in Wave 13 |
| 222 | `snow-dust-accumulation` | Snow & Dust Accumulation | `Pending` | Added in Wave 13 |
| 235 | `blue-noise-dithering` | Blue Noise Dithering | `Pending` | Added in Wave 14 |
| 236 | `msaa-fxaa-smaa` | Anti-Aliasing (MSAA/FXAA/SMAA) | `Pending` | Added in Wave 14 |
| 237 | `displacement-tessellation` | Displacement & Tessellation | `Pending` | Added in Wave 14 |
| 238 | `decals` | Projected Decals | `Pending` | Added in Wave 14 |
| 239 | `foliage-translucency` | Foliage Translucency | `Pending` | Added in Wave 14 |
| 245 | `emissive-surfaces` | Emissive Surfaces | `Pending` | Added in Wave 15 |
| 246 | `caustics` | Water Caustics | `Pending` | Added in Wave 15 |
| 247 | `refraction` | Refraction | `Pending` | Added in Wave 15 |
| 248 | `foam-whitecaps` | Foam & Whitecaps | `Pending` | Added in Wave 15 |
| 249 | `underwater-scattering-absorption` | Underwater Scattering & Absorption | `Pending` | Added in Wave 15 |
| 250 | `shoreline-wetness` | Shoreline Wetness | `Pending` | Added in Wave 15 |
| 251 | `global-illumination-gi` | Global Illumination (GI) | `Pending` | Added in Wave 16 |
| 252 | `multi-bounce-gi` | Multi-Bounce GI | `Pending` | Added in Wave 16 |
| 253 | `path-tracing` | Path Tracing | `Pending` | Added in Wave 16 |
| 254 | `ray-tracing-hardware-ray-queries` | Hardware Ray Queries | `Pending` | Added in Wave 16 |
| 255 | `bvh-blas-tlas` | BVH / BLAS / TLAS | `Pending` | Added in Wave 16 |
| 256 | `virtual-shadow-maps` | Virtual Shadow Maps | `Pending` | Added in Wave 16 (completes Shadows!) |
| 257 | `ray-traced-shadows` | Ray-Traced Shadows | `Pending` | Added in Wave 16 (completes Shadows!) |
| 258 | `specular-occlusion` | Specular Occlusion | `Pending` | Added in Wave 16 (completes Shadows!) |
| 259 | `bent-normals` | Bent Normals | `Pending` | Added in Wave 16 (completes Shadows!) |
| 260 | `capsule-shadows-characters` | Capsule Shadows | `Pending` | Added in Wave 16 (completes Shadows!) |
| 261 | `ggx-microfacet-model` | GGX Microfacet Model | `Pending` | Added in Wave 16 |
| 262 | `multi-scatter-energy-compensation` | Multi-Scatter Energy Comp | `Pending` | Added in Wave 16 |
| 263 | `roughness-metalness-workflow` | Roughness/Metalness PBR | `Pending` | Added in Wave 16 |
| 264 | `detail-maps` | Detail Maps | `Pending` | Added in Wave 16 |
| 265 | `weathering-wear-masks` | Weathering & Wear Masks | `Pending` | Added in Wave 16 |
| 266 | `physical-camera-aperture-shutter-iso` | Physical Camera (EV100) | `Pending` | Added in Wave 16 |
| 267 | `taa-temporal-anti-aliasing` | Temporal Anti-Aliasing (TAA) | `Pending` | Added in Wave 16 |
| 268 | `motion-vectors` | Motion Vectors | `Pending` | Added in Wave 16 |
| 269 | `specular-aliasing` | Specular Aliasing | `Pending` | Added in Wave 16 |
| 270 | `ghosting` | Temporal Ghosting | `Pending` | Added in Wave 16 |
| 271 | `radiance-cache-irradiance-cache` | Radiance & Irradiance Cache | `Pending` | Added in Wave 17 |
| 272 | `ddgi-dynamic-diffuse-gi-probes` | DDGI Dynamic Probes | `Pending` | Added in Wave 17 |
| 273 | `surfels` | Surfels (Surface Elements) | `Pending` | Added in Wave 17 |
| 274 | `voxel-gi` | Voxel GI (VXGI) | `Pending` | Added in Wave 17 |
| 275 | `screen-space-gi-ssgi` | Screen-Space GI (SSGI) | `Pending` | Added in Wave 17 |
| 276 | `ray-traced-reflections` | Ray-Traced Reflections | `Pending` | Added in Wave 17 (completes Reflections!) |
| 277 | `glossy-reflections` | Glossy Reflections | `Pending` | Added in Wave 17 (completes Reflections!) |
| 278 | `hybrid-reflections-screen-space-ray-traced-probe-fallback` | Hybrid Reflections | `Pending` | Added in Wave 17 (completes Reflections!) |
| 279 | `volumetric-fog-froxels` | Volumetric Fog (Froxels) | `Pending` | Added in Wave 17 (completes Sky & Water!) |
| 280 | `participating-media` | Participating Media | `Pending` | Added in Wave 17 (completes Sky & Water!) |
| 281 | `image-stability` | Image Stability | `Pending` | Added in Wave 17 (completes Camera!) |
| 282 | `taau-temporal-upscaling` | Temporal Upscaling (TAAU) | `Pending` | Added in Wave 17 (completes Camera!) |
| 283 | `disocclusion` | Disocclusion Artifacts | `Pending` | Added in Wave 17 (completes Camera!) |
| 284 | `denoising-svgf-a-trous` | SVGF & À-Trous Denoising | `Pending` | Added in Wave 17 (completes Camera!) |
| 285 | `temporal-stability-flicker` | Temporal Flicker & Shimmer | `Pending` | Added in Wave 17 (completes Camera!) |
| 286 | `texel-density` | Texel Density | `Pending` | Added in Wave 17 (completes Materials!) |
| 287 | `virtual-texturing` | Virtual Texturing | `Pending` | Added in Wave 17 (completes Materials!) |
| 288 | `scanned-photogrammetry-materials` | Photogrammetry Materials | `Pending` | Added in Wave 17 (completes Materials!) |
| 289 | `material-layering-blending` | Material Layering & Blending | `Pending` | Added in Wave 17 (completes Materials!) |
| 290 | `virtualized-geometry-meshlets` | Meshlets & Virtualized Geo | `Pending` | Added in Wave 17 |
| 291 | `restir-di-gi` | ReSTIR DI / GI | `Pending` | Added in Wave 18 |
| 292 | `importance-sampling` | Importance Sampling | `Pending` | Added in Wave 18 |
| 293 | `next-event-estimation` | Next-Event Estimation | `Pending` | Added in Wave 18 |
| 294 | `russian-roulette` | Russian Roulette | `Pending` | Added in Wave 18 |
| 295 | `light-probes-reflection-probes` | Light & Reflection Probes | `Pending` | Added in Wave 18 (completes Light!) |
| 296 | `photometric-lights-ies-profiles` | IES Photometric Lights | `Pending` | Added in Wave 18 (completes Light!) |
| 297 | `light-clustering-tiled-lighting` | Clustered / Tiled Lighting | `Pending` | Added in Wave 18 (completes Light!) |
| 298 | `physically-based-sun-and-sky-intensity` | Physical Sun & Sky (Lux) | `Pending` | Added in Wave 18 (completes Light!) |
| 299 | `mesh-shaders` | Mesh Shaders | `Pending` | Added in Wave 18 (completes Geometry!) |
| 300 | `alpha-to-coverage` | Alpha-to-Coverage | `Pending` | Added in Wave 18 (completes Geometry!) |
| 301 | `order-independent-transparency` | Order-Independent Transparency | `Pending` | Added in Wave 18 (completes Geometry!) |
| 302 | `hair-and-fur-strands` | Hair & Fur Strands | `Pending` | Added in Wave 18 (completes Geometry!) |
| 303 | `skinning-blend-shapes` | Skinning & Blend Shapes | `Pending` | Added in Wave 18 (completes Geometry!) |
| 304 | `procedural-scattering` | Procedural Scattering | `Pending` | Added in Wave 18 (completes Nature & 309/309!) |
| 305 | `biome-ecotope-rules` | Biome & Ecotope Rules | `Pending` | Added in Wave 18 (completes Nature & 309/309!) |
| 306 | `tree-growth-models-space-colonization-l-systems` | Tree Growth (L-Systems) | `Pending` | Added in Wave 18 (completes Nature & 309/309!) |
| 307 | `leaf-litter` | Leaf Litter & Detritus | `Pending` | Added in Wave 18 (completes Nature & 309/309!) |
| 308 | `terrain-blending-objects-into-ground` | Terrain Blending | `Pending` | Added in Wave 18 (completes Nature & 309/309!) |
| 309 | `erosion-hydrology` | Erosion & Hydrology | `Pending` | Added in Wave 18 (completes Nature & 309/309!) |

## World 04 · Spatial Audio Studio (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 18 | `spatial-audio-hrtf` | Spatial Audio (HRTF) | `Verified` | Upgraded `PannerNode` position/gain updates to `setTargetAtTime` to prevent drag zipper noise |
| 19 | `occlusion-obstruction` | Audio Occlusion | `Verified` | Verified wall raycast driving smooth low-pass `BiquadFilterNode` + gain attenuation |
| 20 | `reverb-zones-convolution-reverb` | Reverb Zones | `Verified` | Cached persistent `ConvolverNode` per room to eliminate audio-graph node leaks on rapid pings |
| 21 | `doppler-effect` | Doppler Effect | `Verified` | Verified radial-velocity Doppler pitch shift `c / (c + v_radial * intensity)` & wavefront rings |
| 22 | `adaptive-dynamic-music` | Adaptive Music | `Verified` | Verified 4-stem beat-synced vertical remixing & clean `AudioContext` teardown on unmount |
| 37 | `ambience-beds` | Ambience Beds | `Pending` | Added in Wave 1 (completes World 04!) |
| 38 | `audio-lod` | Audio LOD | `Pending` | Added in Wave 1 (completes World 04!) |
| 39 | `sound-priority-voice-limiting` | Voice Limiting | `Pending` | Added in Wave 1 (completes World 04!) |

## World 05 · Profiler & Systems Lab (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 23 | `culling-frustum-occlusion-distance-small-object` | Frustum Culling | `Verified` | Upgraded occluder test from 16-step sampling to exact analytical Slab ray-vs-AABB intersection |
| 24 | `lod-level-of-detail` | Level of Detail (LOD) | `Verified` | Verified `LOD0–LOD2` mesh transitions, projected screen size, and triangle reduction readout |
| 25 | `frame-budget` | Frame Budget (16.6ms) | `Verified` | Verified 16.6ms/33.3ms budget lines, p99 calculation, and hitch smoothness puck |
| 26 | `overdraw` | Overdraw Heatmap | `Verified` | Telemetry now computes actual center-pixel overlapping quad depth (`PEAK N×`) |
| 27 | `telemetry-heatmaps` | Telemetry & Heatmaps | `Verified` | Choke-corridor death spike % now dynamically recomputes as user logs custom deaths |
| 28 | `instancing-batching` | Instancing & Batching | `Pending` | Added in Wave 1 |
| 29 | `frame-pacing` | Frame Pacing | `Pending` | Added in Wave 1 |
| 30 | `cpu-bound-vs-gpu-bound` | CPU vs GPU Bound | `Pending` | Added in Wave 1 |
| 44 | `percentile-frame-times-p99-1-lows` | p99 & 1% Lows | `Pending` | Added in Wave 2 |
| 45 | `hitches-stutter` | Hitches & Stutter | `Pending` | Added in Wave 2 |
| 46 | `impostors` | Impostors (Billboards) | `Pending` | Added in Wave 2 |
| 68 | `draw-calls` | Draw Calls | `Pending` | Added in Wave 3 |
| 69 | `time-slicing-amortization` | Time Slicing | `Pending` | Added in Wave 3 |
| 70 | `memory-pools-allocation-free-frames` | Memory Pools | `Pending` | Added in Wave 3 |
| 82 | `state-changes` | State Changes | `Pending` | Added in Wave 4 |
| 83 | `data-oriented-design-cache-locality` | Cache Locality (DOD) | `Pending` | Added in Wave 4 |
| 84 | `kill-switches-feature-flags` | Kill Switches & Feature Flags | `Pending` | Added in Wave 4 |
| 97 | `hlod` | HLOD | `Pending` | Added in Wave 5 |
| 98 | `shader-precompilation-pipeline-cache` | PSO Cache & Precompilation | `Pending` | Added in Wave 5 |
| 99 | `bandwidth-bound-fill-rate-bound` | Bandwidth & Fill-Rate Bound | `Pending` | Added in Wave 5 |
| 100 | `a-b-captures` | A/B Captures | `Pending` | Added in Wave 5 |
| 113 | `hierarchical-z-buffer-hzb` | Hierarchical Z-Buffer (HZB) | `Pending` | Added in Wave 6 |
| 114 | `gpu-driven-rendering` | GPU-Driven Rendering | `Pending` | Added in Wave 6 |
| 115 | `streaming` | World Streaming | `Pending` | Added in Wave 6 |
| 116 | `bisecting-regressions` | Bisecting Regressions | `Pending` | Added in Wave 6 |
| 129 | `job-system-multithreading` | Job System & Multithreading | `Pending` | Added in Wave 7 |
| 130 | `dynamic-resolution-upscaling` | Dynamic Resolution Scaling | `Pending` | Added in Wave 7 |
| 131 | `variable-rate-shading-vrs` | Variable Rate Shading (VRS) | `Pending` | Added in Wave 7 |
| 132 | `visual-regression-testing` | Visual Regression Testing | `Pending` | Added in Wave 7 |
| 145 | `indirect-draws` | Indirect Draws | `Pending` | Added in Wave 8 |
| 146 | `async-compute` | Async Compute | `Pending` | Added in Wave 8 |
| 147 | `profiling-gpu-timers` | Profiling & GPU Timers | `Pending` | Added in Wave 8 |
| 148 | `thermal-throttling` | Thermal Throttling | `Pending` | Added in Wave 8 |
| 161 | `asset-compression-texture-mesh` | Asset Compression | `Pending` | Added in Wave 9 |
| 162 | `shader-permutations` | Shader Permutations | `Pending` | Added in Wave 9 |
| 163 | `register-pressure-occupancy` | Register Pressure & Occupancy | `Pending` | Added in Wave 9 |
| 164 | `crash-reporting` | Crash Reporting | `Pending` | Added in Wave 9 |
| 177 | `blind-review` | Blind Review | `Pending` | Added in Wave 10 (completes World 05!) |
| 178 | `reference-matching-photo-targets` | Reference Matching & Photo Targets | `Pending` | Added in Wave 10 (completes World 05!) |
| 179 | `look-development` | Look Development | `Pending` | Added in Wave 10 (completes World 05!) |
| 180 | `playtesting` | Playtesting | `Pending` | Added in Wave 10 (completes World 05!) |
