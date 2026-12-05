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

## World 02 · UI & Network Lab (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 8 | `client-side-prediction` | Client Prediction | `Verified` | Fixed resize-teleport & synced localPos to confirmed pos when toggled OFF |
| 9 | `entity-interpolation` | Entity Interpolation | `Verified` | Upgraded to 1.5-tick interpolation buffer so `[a, b]` bracket never hitches + X-Ray latest-snap label |
| 10 | `optimistic-ui` | Optimistic UI | `Verified` | Cleared in-flight `setTimeout`s cleanly on reset/unmount to prevent stale state corruption |
| 11 | `fitts-s-law` | Fitts’s Law | `Verified` | First click starts timer cleanly (no idle skew) + live `ID = log₂(2D/W)` bits readout |
| 12 | `hick-s-law` | Hick’s Law | `Verified` | First click starts timer cleanly + X-Ray displays `log₂(N+1)` entropy bits |

## World 03 · 3D Shader Diorama (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 13 | `pbr-physically-based-rendering` | PBR Lighting | `Pending` | |
| 14 | `shadow-maps` | Shadow Maps | `Pending` | |
| 15 | `fresnel` | Fresnel Rim | `Pending` | |
| 16 | `height-fog` | Atmospheric Fog | `Pending` | |
| 17 | `wind-animation-trunk-branch-leaf` | Wind Animation | `Pending` | |

## World 04 · Spatial Audio Studio (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 18 | `spatial-audio-hrtf` | Spatial Audio (HRTF) | `Pending` | |
| 19 | `occlusion-obstruction` | Audio Occlusion | `Pending` | |
| 20 | `reverb-zones-convolution-reverb` | Reverb Zones | `Pending` | |
| 21 | `doppler-effect` | Doppler Effect | `Pending` | |
| 22 | `adaptive-dynamic-music` | Adaptive Music | `Pending` | |

## World 05 · Profiler & Systems Lab (5 cards)

| # | Concept ID | Title | Status | Notes |
| :- | :--- | :--- | :--- | :--- |
| 23 | `culling-frustum-occlusion-distance-small-object` | Frustum Culling | `Pending` | |
| 24 | `lod-level-of-detail` | Level of Detail (LOD) | `Pending` | |
| 25 | `frame-budget` | Frame Budget (16.6ms) | `Pending` | |
| 26 | `overdraw` | Overdraw Heatmap | `Pending` | |
| 27 | `telemetry-heatmaps` | Telemetry & Heatmaps | `Pending` | |
