# GameDev Atlas

An interactive, playable field guide to **309 game design & engineering concepts** across **16 categories** and **5 shared worlds** — inspired by [@ziwenxu_](https://x.com/ziwenxu_/status/2129076297951322265)'s game dev vocabulary list.

Every concept has its own **focused playable scene**, **live parameter sliders**, **ON / OFF comparison** (plus `Hold Tab` raw bypass and **A/B Twin** split-screen in World 01), **X-Ray debug overlays**, and a **copyable AI prompting tip** — plus a separate **Full Sandbox Playground** to stack World 01 levers together.

## Playable Now (27 / 309 Concepts Across All 5 Worlds)

### World 01 · 2D Action-Platformer (7 concepts)
- **Coyote Time** — Ledge forgiveness window with fading ghost platform & countdown bar
- **Jump Buffering** — Early jump queuing on floating rhythm steps
- **Squash & Stretch** — Spring-damped volume-preserving deformation anchored at the feet
- **Hitstop** — Frame-freeze impact pause on crate & training-dummy strikes
- **Screen Shake (Trauma)** — Squared trauma² camera shake with linear decay
- **Camera Look-Ahead** — Damped directional camera lead on a hurdle sprint corridor
- **SFX Pitch & Volume Variation** — Synthesized WebAudio foley with randomized pitch/gain

### World 02 · UI & Network Lab (5 concepts)
- **Client-Side Prediction** — Live ping/RTT arena comparing 0ms local prediction vs. round-trip lag
- **Entity Interpolation** — Smooth 60fps interpolation bridging sparse `2–20Hz` server snapshots
- **Optimistic UI** — Interactive RPG loot shop with configurable server delay & automatic rollback
- **Fitts’s Law** — Target-acquisition speed test measuring live hit time (`ms`) vs. target size
- **Hick’s Law** — Combat ability callout test comparing 4 focused slots vs. `8–24` cluttered options

### World 03 · 3D Shader Diorama (5 concepts, Three.js / WebGL)
- **PBR Lighting** — Orbitable 3D turntable with procedural PMREM studio reflections, Roughness & Metalness
- **Shadow Maps** — Sunlit monolith courtyard with live Sun Angle sweep & shadow-camera frustum X-Ray
- **Fresnel Rim** — Custom GLSL grazing-angle rim shader (`pow(1 - dot(N, V), power)`)
- **Atmospheric Fog** — Receding pillar canyon with live exponential depth fog (`THREE.FogExp2`)
- **Wind Animation** — Floating pine grove & 72 grass blades driven by travelling phase-shifted wind gusts

### World 04 · Spatial Audio Studio (5 concepts, Web Audio API)
- **Spatial Audio (HRTF)** — Draggable 3D sound beacon around a listener head (`PannerNode`)
- **Audio Occlusion** — Real-time wall raycast driving low-pass muffling (`BiquadFilterNode`)
- **Reverb Zones** — 3 acoustic rooms powered by procedural stereo Impulse Responses (`ConvolverNode`)
- **Doppler Effect** — High-speed flyby track with radial-velocity pitch compression/drop
- **Adaptive Music** — 4-stem vertical-remix sequencer crossfading layers with Combat Threat

### World 05 · Profiler & Systems Lab (5 concepts)
- **Frustum & Occlusion Culling** — Sweepable camera FOV cone & occluder wall over 140 world objects
- **Level of Detail (LOD)** — Side-by-side zoomed mesh density vs. on-screen size across `LOD0–LOD2`
- **Frame Budget (16.6ms)** — Live 60Hz stacked subsystem profiler with hitch-spike smoothness puck
- **Overdraw Heatmap** — Translucent particle stack with GPU thermal overdraw X-Ray view
- **Telemetry & Heatmaps** — Interactive playtest death heatmap over a dungeon level blueprint

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`.
