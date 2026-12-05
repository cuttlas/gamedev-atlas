# GameDev Atlas — Concept Card Workflow (Add & Audit)

This document defines the standard workflow for **adding new playable concept cards** and **auditing existing cards** so every card in GameDev Atlas is technically accurate, physically honest, visually sharp, and immediately understandable.

---

## 1. The 6-Point Quality Rubric

Every card (new or audited) must pass all 6 checks before being marked `Verified`:

1. **Technical & Physical Accuracy**
   - Uses the *real* underlying math, physics, signal processing, or algorithm (never a faked animation).
   - Examples: true fixed-timestep deterministic sim, true `1 - exp(-k * dt)` damping, real Schlick Fresnel `pow(1 - max(dot(N, V), 0), p)`, real radial-velocity Doppler, real Web Audio `PannerNode` / `ConvolverNode` / `BiquadFilterNode`.
   - Edge cases behave honestly (clamping, boundary collisions, zero-division guards, disposal on unmount).

2. **Unmistakable ON vs. OFF Contrast**
   - A first-time user can *feel, see, or hear* the difference within **5 seconds** of toggling the concept OFF vs. ON (or holding `Tab` / enabling A/B Twin).
   - If the contrast is subtle, the scene must be engineered to amplify it (e.g., tight ledge gap for Coyote Time, sparse 6Hz tick rate for Entity Interpolation, bright sawtooth chord for Audio Occlusion).

3. **Best-in-Class Showcase Scene**
   - Dedicated micro-scene tailored *only* to this concept (no distracting unrelated mechanics).
   - Player/camera spawns right at the point of action.
   - Scene title & 1-line instruction stay pinned in screen space so they never scroll out of view.

4. **Meaningful Parameter Sliders**
   - 1–2 sliders wired directly to the real formula parameters (real units: `ms`, `Hz`, `px`, `°`, `%`, `×`).
   - Sensible default value + useful min/max range that lets the user break or exaggerate the effect to understand its limits.
   - Sliders blur on release and never steal keyboard focus (arrow keys / `Space`) from the stage.

5. **X-Ray & Live Telemetry**
   - Toggling **X-Ray** reveals the invisible mechanics under the hood (timers, raycast lines, snapshot markers, frustum cones, depth rings, raw shader masks, thermal heatmaps).
   - Live telemetry readout in the control bench updates with real numbers from the running simulation.

6. **Visual Polish & Field Guide Copy**
   - Matches the OLED carbon-black + sharp square-corner (`border-radius: 0`) design system.
   - Has a bespoke illustrated SVG thumbnail in `src/ui/ConceptThumbnail.tsx` (calm at rest, subtle hover animation).
   - Study guide has crisp, accurate `tryThis`, `whatYouFeel`, `whyItWorks`, 2–4 real game `examples`, and an actionable `promptTip`.

---

## 2. Workflow A — Adding New Cards (Batch of 3–5)

### Step 1: Pick & Spec (Before Coding)
1. Pick 3–5 concepts from `src/catalog/catalogData.ts` (note their exact `id`, `category`, and target `stage`: `platformer`, `ui-net`, `3d-diorama`, `audio`, or `profiler`).
2. For each concept, write a 4-line mini-spec:
   - **Real Model**: What exact math/physics/API powers it?
   - **Scene Setup**: What is the single clearest interactive setup?
   - **ON vs. OFF**: What does the user feel when toggling?
   - **Sliders + X-Ray**: Which 1–2 parameters + what does X-Ray draw?

### Step 2: Implement
- **World 01 (`platformer`)**:
  - Add `src/concepts/<name>.ts` using `definePlatformerConcept(...)`
  - Register in `src/concepts/index.ts`
  - Add a dedicated micro-scene in `src/stages/platformer/level.ts`
- **World 02 (`ui-net`)**:
  - Add definition in `src/concepts/uinet/index.ts`
  - Add lab component & route in `src/stages/uinet/UiNetStage.tsx`
- **World 03 (`3d-diorama`)**:
  - Add definition in `src/concepts/diorama3d/index.ts`
  - Add Three.js scene branch in `src/stages/diorama3d/Diorama3DStage.tsx`
- **World 04 (`audio`)**:
  - Add definition in `src/concepts/audio/index.ts`
  - Add Web Audio lab & route in `src/stages/audio/AudioStudioStage.tsx`
- **World 05 (`profiler`)**:
  - Add definition in `src/concepts/profiler/index.ts`
  - Add telemetry canvas lab & route in `src/stages/profiler/ProfilerStage.tsx`
- **All Worlds**:
  - Add a bespoke SVG thumbnail case in `src/ui/ConceptThumbnail.tsx`
  - Add the new card to `docs/CONCEPT_AUDIT.md`

### Step 3: Automated Gate
Run:
```bash
npm run verify:concepts
npm run build
```
Both must exit `0` with zero warnings or missing thumbnails.

### Step 4: Playtest & Commit
1. Play each new card in the browser: test **ON vs. OFF**, drag every slider to its extremes, toggle **X-Ray**, press **Reset**, and verify keyboard/pointer controls.
2. Update `docs/CONCEPT_AUDIT.md` and commit with a clear message (e.g., `Add 4 World 01 cards: variable-jump-height, apex-hang, corner-correction, fast-fall`).

---

## 3. Workflow B — Auditing Existing Cards

To audit a World (e.g. World 01, 5–7 cards at a time):

1. **Code & Physics Review**: Inspect the card's implementation file against all 6 rubric points — specifically checking for:
   - Physics / math bugs (e.g., frame-rate dependence, camera clamping order, incorrect formulas, missing reset cleanup, audio context leaks).
   - Weak ON/OFF contrast or misleading visuals (e.g., fake overdraw vs. real pixel accumulation, static demos where interactive ones would teach far better).
2. **Optional Second-Opinion Review**: Ask a second model (e.g. Claude / Codex) to critique the math, physics, and UX of that World's cards and flag anything that feels faked or suboptimal.
3. **Fix & Upgrade**: Apply targeted fixes, verify with `npm run verify:concepts && npm run build`, and playtest.
4. **Stamp in `docs/CONCEPT_AUDIT.md`**: Record the audit date, any fixes made, and mark the card `Verified`.

---

## 4. Reusable Session Prompts

**To audit a World:**
> Audit all cards in World 0X against `docs/CONCEPT_WORKFLOW.md` (technical/physical accuracy, ON vs. OFF clarity, showcase quality, sliders, X-Ray, and visual polish). List any issues found, fix them, run `npm run verify:concepts && npm run build`, and update `docs/CONCEPT_AUDIT.md`.

**To add a new batch of cards:**
> Follow `docs/CONCEPT_WORKFLOW.md` to add these concepts to World 0X: [list concept names]. Propose the 4-line mini-spec for each first, then implement them with bespoke thumbnails, run `npm run verify:concepts && npm run build`, and update `docs/CONCEPT_AUDIT.md`.
