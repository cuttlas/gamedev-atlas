# GameDev Atlas

An interactive, playable field guide to **309 game design & engineering concepts** across **16 categories** and **5 shared stages** — inspired by [@ziwenxu_](https://x.com/ziwenxu_/status/2129076297951322265)'s game dev vocabulary list.

Every concept gets its own **focused playable scene**, **live parameter sliders**, **ON / OFF comparison** (plus `Hold Tab` raw bypass and **A/B Twin** lockstep split-screen), **X-Ray debug overlays**, and a **copyable AI prompting tip** — plus a separate **Full Sandbox Playground** to stack all levers together.

## Playable Now (World 01 · 2D Action-Platformer)

1. **Coyote Time** — Ledge forgiveness window with fading ghost platform & countdown bar
2. **Jump Buffering** — Early jump queuing on floating rhythm steps
3. **Squash & Stretch** — Spring-damped volume-preserving deformation anchored at the feet
4. **Hitstop** — Frame-freeze impact pause on crate & training-dummy strikes
5. **Screen Shake (Trauma)** — Squared trauma² camera shake with linear decay
6. **Camera Look-Ahead** — Damped directional camera lead on a hurdle sprint corridor
7. **SFX Pitch & Volume Variation** — Synthesized WebAudio foley with randomized pitch/gain variation

## Roadmap (5 Shared Worlds)

| World | Focus | Tech |
| :--- | :--- | :--- |
| **World 01** | 2D Action-Platformer (*Game Feel, Fun & Motivation*) | Deterministic 60Hz Canvas |
| **World 02** | UI & Network Lab (*Interface, Responsiveness, Multiplayer*) | Split Client/Server Sim |
| **World 03** | 3D Shader Diorama (*Light, Shadows, Materials, Reflections, Sky/Water, Camera, Geometry, Nature*) | Three.js / WebGL |
| **World 04** | Spatial Audio Studio (*Audio*) | Web Audio API |
| **World 05** | Profiler & Systems Lab (*Performance, Production & Quality*) | Live Telemetry Canvas |

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`.

### Controls
- **`A` / `D`** or **`←` / `→`** — Move
- **`Space` / `W` / `↑`** — Jump
- **`J` / `Z` / `Enter` / Click** — Strike
- **`Hold Tab`** — Temporarily bypass active concept (raw comparison)
- **`X`** — Toggle X-Ray debug overlay
- **`R`** — Reset current scene

## Adding a New Concept

1. Create a concept module in `src/concepts/<name>.ts` using `definePlatformerConcept(...)` (plugging into the stage's typed pipelines, events, and `renderXray` hook).
2. Add a dedicated micro-scene entry in `src/stages/platformer/level.ts` and register the module in `src/concepts/index.ts`.
3. Optionally add a thumbnail diagram in `src/ui/ConceptThumbnail.tsx`.
