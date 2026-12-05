// Auto-generated from @ziwenxu_ game dev vocabulary list (16 categories, 309 concepts)

export type StageId = "platformer" | "ui-net" | "3d-diorama" | "audio" | "profiler";

export interface CategoryDef {
  id: string;
  name: string;
  color: string;
  stage: StageId;
  description: string;
}

export interface CatalogConcept {
  id: string;
  title: string;
  category: string;
  stage: StageId;
}

export const CATEGORIES: CategoryDef[] = [
  {
    "id": "game-feel",
    "name": "Game feel",
    "color": "#E85D3F",
    "stage": "platformer",
    "description": "How controls, physics, animation, and impact feel under your fingers."
  },
  {
    "id": "fun-motivation",
    "name": "Fun and motivation",
    "color": "#F59E0B",
    "stage": "platformer",
    "description": "Loops, pacing, agency, secrets, and why players keep coming back."
  },
  {
    "id": "responsiveness",
    "name": "Responsiveness",
    "color": "#84CC16",
    "stage": "ui-net",
    "description": "Making every interaction feel instantaneous even when work takes time."
  },
  {
    "id": "interface",
    "name": "Interface",
    "color": "#14B8A6",
    "stage": "ui-net",
    "description": "Information hierarchy, spatial cues, legibility, and ergonomic controls."
  },
  {
    "id": "multiplayer",
    "name": "Responsiveness and multiplayer",
    "color": "#06B6D4",
    "stage": "ui-net",
    "description": "Netcode, determinism, concurrency, and keeping shared worlds coherent."
  },
  {
    "id": "performance",
    "name": "Performance",
    "color": "#3B82F6",
    "stage": "profiler",
    "description": "Frame budgets, culling, batching, memory, and keeping 60\u2013120fps rock solid."
  },
  {
    "id": "light",
    "name": "Light",
    "color": "#FACC15",
    "stage": "3d-diorama",
    "description": "PBR, global illumination, ray tracing, and how light transports through a scene."
  },
  {
    "id": "shadows",
    "name": "Shadows and darkness",
    "color": "#8B5CF6",
    "stage": "3d-diorama",
    "description": "Contact shadows, cascades, AO, and grounding objects in space."
  },
  {
    "id": "materials",
    "name": "Materials and surfaces",
    "color": "#EC4899",
    "stage": "3d-diorama",
    "description": "Roughness, subsurface scattering, wear, and tactile surface detail."
  },
  {
    "id": "reflections",
    "name": "Reflections",
    "color": "#38BDF8",
    "stage": "3d-diorama",
    "description": "SSR, probes, planar mirrors, and believable specular response."
  },
  {
    "id": "sky-water",
    "name": "Sky, air and water",
    "color": "#0EA5E9",
    "stage": "3d-diorama",
    "description": "Atmospherics, volumetrics, clouds, oceans, and refraction."
  },
  {
    "id": "camera",
    "name": "Camera",
    "color": "#6366F1",
    "stage": "3d-diorama",
    "description": "Tone mapping, lens optics, anti-aliasing, and temporal image stability."
  },
  {
    "id": "geometry",
    "name": "Geometry and detail",
    "color": "#A855F7",
    "stage": "3d-diorama",
    "description": "Meshlets, transparency, cloth, hair, and readable silhouettes."
  },
  {
    "id": "nature",
    "name": "Nature",
    "color": "#22C55E",
    "stage": "3d-diorama",
    "description": "Foliage, wind, procedural scattering, biomes, and erosion."
  },
  {
    "id": "audio",
    "name": "Audio",
    "color": "#F97316",
    "stage": "audio",
    "description": "Spatialization, occlusion, reverb, variation, and adaptive soundscapes."
  },
  {
    "id": "production",
    "name": "Production and quality",
    "color": "#F43F5E",
    "stage": "profiler",
    "description": "Telemetry, playtesting, feature flags, and shipping without regressions."
  }
];

export const CATALOG_CONCEPTS: CatalogConcept[] = [
  {
    "id": "coyote-time",
    "title": "Coyote time",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "jump-buffering",
    "title": "Jump buffering",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "input-buffering",
    "title": "Input buffering",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "hitstop",
    "title": "Hitstop",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "impact-frame",
    "title": "Impact frame",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "screen-shake-trauma",
    "title": "Screen shake / trauma",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "camera-lead-look-ahead",
    "title": "Camera lead / look-ahead",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "camera-damping-smoothing",
    "title": "Camera damping / smoothing",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "acceleration-curves",
    "title": "Acceleration curves",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "deceleration-friction-curves",
    "title": "Deceleration / friction curves",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "air-control",
    "title": "Air control",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "variable-jump-height",
    "title": "Variable jump height",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "apex-hang-gravity-modulation",
    "title": "Apex hang / gravity modulation",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "fast-fall",
    "title": "Fast fall",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "corner-correction",
    "title": "Corner correction",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "ledge-forgiveness",
    "title": "Ledge forgiveness",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "step-up-step-offset",
    "title": "Step-up / step offset",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "slope-handling",
    "title": "Slope handling",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "animation-cancelling",
    "title": "Animation cancelling",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "animation-principles-anticipation-follow-through-overshoot",
    "title": "Animation principles (anticipation, follow-through, overshoot)",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "squash-and-stretch",
    "title": "Squash and stretch",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "easing-curves",
    "title": "Easing curves",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "root-motion",
    "title": "Root motion",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "motion-matching",
    "title": "Motion matching",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "inverse-kinematics-ik-foot-planting",
    "title": "Inverse kinematics (IK) / foot planting",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "procedural-animation",
    "title": "Procedural animation",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "ragdoll-active-ragdoll",
    "title": "Ragdoll / active ragdoll",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "juice",
    "title": "Juice",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "feedback-layering-sound-visual-haptic",
    "title": "Feedback layering (sound + visual + haptic)",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "haptics-rumble",
    "title": "Haptics / rumble",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "adaptive-triggers",
    "title": "Adaptive triggers",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "aim-assist-magnetism",
    "title": "Aim assist / magnetism",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "input-dead-zones-response-curves",
    "title": "Input dead zones / response curves",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "turn-rate-sensitivity-curves",
    "title": "Turn rate / sensitivity curves",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "readability-telegraphing",
    "title": "Readability / telegraphing",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "weight-heft",
    "title": "Weight / heft",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "momentum-preservation",
    "title": "Momentum preservation",
    "category": "game-feel",
    "stage": "platformer"
  },
  {
    "id": "core-loop",
    "title": "Core loop",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "meta-loop",
    "title": "Meta loop",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "flow",
    "title": "Flow",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "emergence",
    "title": "Emergence",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "systemic-design",
    "title": "Systemic design",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "affordance",
    "title": "Affordance",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "signifiers",
    "title": "Signifiers",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "discoverability-secrets",
    "title": "Discoverability / secrets",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "variable-reward",
    "title": "Variable reward",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "intrinsic-vs-extrinsic-motivation",
    "title": "Intrinsic vs extrinsic motivation",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "mastery-curve",
    "title": "Mastery curve",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "difficulty-curve-pacing",
    "title": "Difficulty curve / pacing",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "rubber-banding-difficulty",
    "title": "Rubber-banding (difficulty)",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "risk-vs-reward",
    "title": "Risk vs reward",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "meaningful-choice",
    "title": "Meaningful choice",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "player-agency",
    "title": "Player agency",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "player-expression",
    "title": "Player expression",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "sandbox-toybox",
    "title": "Sandbox / toybox",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "environmental-storytelling",
    "title": "Environmental storytelling",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "ambient-life",
    "title": "Ambient life",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "points-of-interest-density",
    "title": "Points of interest density",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "weenies-landmarks-navigation-magnets",
    "title": "Weenies / landmarks (navigation magnets)",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "golden-path",
    "title": "Golden path",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "breadcrumbing",
    "title": "Breadcrumbing",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "onboarding-first-time-user-experience-ftue",
    "title": "Onboarding / first-time user experience (FTUE)",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "teach-by-doing",
    "title": "Teach by doing",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "diegetic-ui",
    "title": "Diegetic UI",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "social-presence",
    "title": "Social presence",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "collections-completionism",
    "title": "Collections / completionism",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "daily-rhythm-day-night-routines",
    "title": "Daily rhythm / day-night routines",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "photo-mode",
    "title": "Photo mode",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "replayability",
    "title": "Replayability",
    "category": "fun-motivation",
    "stage": "platformer"
  },
  {
    "id": "perceived-latency",
    "title": "Perceived latency",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "optimistic-ui",
    "title": "Optimistic UI",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "graceful-degradation",
    "title": "Graceful degradation",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "progressive-enhancement",
    "title": "Progressive enhancement",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "skeleton-screens-placeholders",
    "title": "Skeleton screens / placeholders",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "instant-feedback",
    "title": "Instant feedback",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "debounce-throttle",
    "title": "Debounce / throttle",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "prefetching",
    "title": "Prefetching",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "loading-masking-corridors-elevators-fades",
    "title": "Loading masking (corridors, elevators, fades)",
    "category": "responsiveness",
    "stage": "ui-net"
  },
  {
    "id": "progressive-disclosure",
    "title": "Progressive disclosure",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "information-scent",
    "title": "Information scent",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "visual-hierarchy",
    "title": "Visual hierarchy",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "gestalt-principles",
    "title": "Gestalt principles",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "fitts-s-law",
    "title": "Fitts's law",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "hick-s-law",
    "title": "Hick's law",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "recognition-over-recall",
    "title": "Recognition over recall",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "consistency-standards",
    "title": "Consistency / standards",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "mental-model",
    "title": "Mental model",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "wayfinding",
    "title": "Wayfinding",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "minimap-compass",
    "title": "Minimap / compass",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "waypoints-markers",
    "title": "Waypoints / markers",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "contextual-prompts",
    "title": "Contextual prompts",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "focus-states-controller-navigation",
    "title": "Focus states / controller navigation",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "readable-text-at-distance-legibility",
    "title": "Readable text at distance (legibility)",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "safe-area-overscan",
    "title": "Safe area / overscan",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "accessibility-remapping-subtitles-colour-blind-modes-motion-comfort",
    "title": "Accessibility (remapping, subtitles, colour-blind modes, motion comfort)",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "localization",
    "title": "Localization",
    "category": "interface",
    "stage": "ui-net"
  },
  {
    "id": "client-side-prediction",
    "title": "Client-side prediction",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "server-reconciliation",
    "title": "Server reconciliation",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "rubber-banding-network",
    "title": "Rubber-banding (network)",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "entity-interpolation",
    "title": "Entity interpolation",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "extrapolation-dead-reckoning",
    "title": "Extrapolation / dead reckoning",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "lag-compensation-rewind",
    "title": "Lag compensation / rewind",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "rollback-netcode",
    "title": "Rollback netcode",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "authoritative-server",
    "title": "Authoritative server",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "tick-rate",
    "title": "Tick rate",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "snapshot-compression-delta-encoding",
    "title": "Snapshot compression / delta encoding",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "interest-management-relevancy",
    "title": "Interest management / relevancy",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "jitter-buffer",
    "title": "Jitter buffer",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "clock-synchronization",
    "title": "Clock synchronization",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "input-to-photon-latency",
    "title": "Input-to-photon latency",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "bandwidth-budget",
    "title": "Bandwidth budget",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "cheat-resistance",
    "title": "Cheat resistance",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "systems-correctness",
    "title": "Systems correctness",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "liveness",
    "title": "Liveness",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "deadlock-freedom",
    "title": "Deadlock freedom",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "livelock",
    "title": "Livelock",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "starvation",
    "title": "Starvation",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "race-conditions",
    "title": "Race conditions",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "linearizability",
    "title": "Linearizability",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "serializability",
    "title": "Serializability",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "eventual-consistency",
    "title": "Eventual consistency",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "idempotency",
    "title": "Idempotency",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "atomicity",
    "title": "Atomicity",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "determinism",
    "title": "Determinism",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "fixed-timestep",
    "title": "Fixed timestep",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "floating-point-determinism",
    "title": "Floating-point determinism",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "large-world-coordinates-origin-rebasing",
    "title": "Large-world coordinates / origin rebasing",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "invariants",
    "title": "Invariants",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "vacuously-true",
    "title": "Vacuously true",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "fuzzing",
    "title": "Fuzzing",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "property-based-testing",
    "title": "Property-based testing",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "golden-snapshot-tests",
    "title": "Golden / snapshot tests",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "regression-gates",
    "title": "Regression gates",
    "category": "multiplayer",
    "stage": "ui-net"
  },
  {
    "id": "frame-budget",
    "title": "Frame budget",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "frame-pacing",
    "title": "Frame pacing",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "percentile-frame-times-p99-1-lows",
    "title": "Percentile frame times (p99 / 1 % lows)",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "hitches-stutter",
    "title": "Hitches / stutter",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "cpu-bound-vs-gpu-bound",
    "title": "CPU-bound vs GPU-bound",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "bandwidth-bound-fill-rate-bound",
    "title": "Bandwidth-bound / fill-rate-bound",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "draw-calls",
    "title": "Draw calls",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "state-changes",
    "title": "State changes",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "instancing-batching",
    "title": "Instancing / batching",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "gpu-driven-rendering",
    "title": "GPU-driven rendering",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "indirect-draws",
    "title": "Indirect draws",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "lod-level-of-detail",
    "title": "LOD (level of detail)",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "hlod",
    "title": "HLOD",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "impostors",
    "title": "Impostors",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "culling-frustum-occlusion-distance-small-object",
    "title": "Culling (frustum, occlusion, distance, small-object)",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "hierarchical-z-buffer-hzb",
    "title": "Hierarchical Z-buffer (HZB)",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "streaming",
    "title": "Streaming",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "asset-compression-texture-mesh",
    "title": "Asset compression (texture, mesh)",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "shader-precompilation-pipeline-cache",
    "title": "Shader precompilation / pipeline cache",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "shader-permutations",
    "title": "Shader permutations",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "register-pressure-occupancy",
    "title": "Register pressure / occupancy",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "async-compute",
    "title": "Async compute",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "time-slicing-amortization",
    "title": "Time slicing / amortization",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "job-system-multithreading",
    "title": "Job system / multithreading",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "data-oriented-design-cache-locality",
    "title": "Data-oriented design / cache locality",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "memory-pools-allocation-free-frames",
    "title": "Memory pools / allocation-free frames",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "dynamic-resolution-upscaling",
    "title": "Dynamic resolution / upscaling",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "variable-rate-shading-vrs",
    "title": "Variable rate shading (VRS)",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "profiling-gpu-timers",
    "title": "Profiling / GPU timers",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "overdraw",
    "title": "Overdraw",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "thermal-throttling",
    "title": "Thermal throttling",
    "category": "performance",
    "stage": "profiler"
  },
  {
    "id": "pbr-physically-based-rendering",
    "title": "PBR (physically based rendering)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "linear-colour-space",
    "title": "Linear colour space",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "hdr-rendering",
    "title": "HDR rendering",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "global-illumination-gi",
    "title": "Global illumination (GI)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "multi-bounce-gi",
    "title": "Multi-bounce GI",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "path-tracing",
    "title": "Path tracing",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "ray-tracing-hardware-ray-queries",
    "title": "Ray tracing (hardware ray queries)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "bvh-blas-tlas",
    "title": "BVH / BLAS / TLAS",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "radiance-cache-irradiance-cache",
    "title": "Radiance cache / irradiance cache",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "ddgi-dynamic-diffuse-gi-probes",
    "title": "DDGI (dynamic diffuse GI probes)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "surfels",
    "title": "Surfels",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "voxel-gi",
    "title": "Voxel GI",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "screen-space-gi-ssgi",
    "title": "Screen-space GI (SSGI)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "restir-di-gi",
    "title": "ReSTIR (DI / GI)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "importance-sampling",
    "title": "Importance sampling",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "next-event-estimation",
    "title": "Next-event estimation",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "russian-roulette",
    "title": "Russian roulette",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "light-probes-reflection-probes",
    "title": "Light probes / reflection probes",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "image-based-lighting-ibl",
    "title": "Image-based lighting (IBL)",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "area-lights",
    "title": "Area lights",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "photometric-lights-ies-profiles",
    "title": "Photometric lights / IES profiles",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "light-clustering-tiled-lighting",
    "title": "Light clustering / tiled lighting",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "emissive-surfaces",
    "title": "Emissive surfaces",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "caustics",
    "title": "Caustics",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "physically-based-sun-and-sky-intensity",
    "title": "Physically based sun and sky intensity",
    "category": "light",
    "stage": "3d-diorama"
  },
  {
    "id": "shadow-maps",
    "title": "Shadow maps",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "cascaded-shadow-maps",
    "title": "Cascaded shadow maps",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "virtual-shadow-maps",
    "title": "Virtual shadow maps",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "ray-traced-shadows",
    "title": "Ray-traced shadows",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "pcf-pcss-soft-shadows",
    "title": "PCF / PCSS soft shadows",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "contact-shadows",
    "title": "Contact shadows",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "shadow-bias-acne-peter-panning",
    "title": "Shadow bias / acne / peter-panning",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "ambient-occlusion-ssao-gtao-rtao",
    "title": "Ambient occlusion (SSAO / GTAO / RTAO)",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "specular-occlusion",
    "title": "Specular occlusion",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "bent-normals",
    "title": "Bent normals",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "capsule-shadows-characters",
    "title": "Capsule shadows (characters)",
    "category": "shadows",
    "stage": "3d-diorama"
  },
  {
    "id": "brdf",
    "title": "BRDF",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "ggx-microfacet-model",
    "title": "GGX / microfacet model",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "multi-scatter-energy-compensation",
    "title": "Multi-scatter / energy compensation",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "clear-coat",
    "title": "Clear coat",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "sheen",
    "title": "Sheen",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "anisotropy",
    "title": "Anisotropy",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "subsurface-scattering-sss",
    "title": "Subsurface scattering (SSS)",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "translucency-transmission",
    "title": "Translucency / transmission",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "thin-film-interference",
    "title": "Thin-film interference",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "fresnel",
    "title": "Fresnel",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "roughness-metalness-workflow",
    "title": "Roughness / metalness workflow",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "normal-mapping",
    "title": "Normal mapping",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "parallax-occlusion-mapping-pom",
    "title": "Parallax occlusion mapping (POM)",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "displacement-tessellation",
    "title": "Displacement / tessellation",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "detail-maps",
    "title": "Detail maps",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "triplanar-mapping",
    "title": "Triplanar mapping",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "texture-bombing-anti-tiling",
    "title": "Texture bombing / anti-tiling",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "decals",
    "title": "Decals",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "weathering-wear-masks",
    "title": "Weathering / wear masks",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "wetness-puddles",
    "title": "Wetness / puddles",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "snow-dust-accumulation",
    "title": "Snow / dust accumulation",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "texel-density",
    "title": "Texel density",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "virtual-texturing",
    "title": "Virtual texturing",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "scanned-photogrammetry-materials",
    "title": "Scanned / photogrammetry materials",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "material-layering-blending",
    "title": "Material layering / blending",
    "category": "materials",
    "stage": "3d-diorama"
  },
  {
    "id": "screen-space-reflections-ssr",
    "title": "Screen-space reflections (SSR)",
    "category": "reflections",
    "stage": "3d-diorama"
  },
  {
    "id": "ray-traced-reflections",
    "title": "Ray-traced reflections",
    "category": "reflections",
    "stage": "3d-diorama"
  },
  {
    "id": "planar-reflections",
    "title": "Planar reflections",
    "category": "reflections",
    "stage": "3d-diorama"
  },
  {
    "id": "reflection-probes-box-projection",
    "title": "Reflection probes / box projection",
    "category": "reflections",
    "stage": "3d-diorama"
  },
  {
    "id": "glossy-reflections",
    "title": "Glossy reflections",
    "category": "reflections",
    "stage": "3d-diorama"
  },
  {
    "id": "hybrid-reflections-screen-space-ray-traced-probe-fallback",
    "title": "Hybrid reflections (screen-space + ray traced + probe fallback)",
    "category": "reflections",
    "stage": "3d-diorama"
  },
  {
    "id": "physically-based-sky-atmospheric-scattering",
    "title": "Physically based sky / atmospheric scattering",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "aerial-perspective",
    "title": "Aerial perspective",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "volumetric-fog-froxels",
    "title": "Volumetric fog / froxels",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "god-rays-light-shafts",
    "title": "God rays / light shafts",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "volumetric-clouds",
    "title": "Volumetric clouds",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "participating-media",
    "title": "Participating media",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "height-fog",
    "title": "Height fog",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "rain-rain-streaks-splashes",
    "title": "Rain / rain streaks / splashes",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "fft-ocean",
    "title": "FFT ocean",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "foam-whitecaps",
    "title": "Foam / whitecaps",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "shoreline-wetness",
    "title": "Shoreline wetness",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "underwater-scattering-absorption",
    "title": "Underwater scattering / absorption",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "refraction",
    "title": "Refraction",
    "category": "sky-water",
    "stage": "3d-diorama"
  },
  {
    "id": "tone-mapping-aces-agx",
    "title": "Tone mapping (ACES / AgX)",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "exposure-eye-adaptation",
    "title": "Exposure / eye adaptation",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "colour-grading-lut",
    "title": "Colour grading / LUT",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "white-balance",
    "title": "White balance",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "physical-camera-aperture-shutter-iso",
    "title": "Physical camera (aperture, shutter, ISO)",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "depth-of-field-bokeh",
    "title": "Depth of field / bokeh",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "motion-blur",
    "title": "Motion blur",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "bloom-glare",
    "title": "Bloom / glare",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "lens-flare",
    "title": "Lens flare",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "chromatic-aberration",
    "title": "Chromatic aberration",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "vignetting",
    "title": "Vignetting",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "film-grain-sensor-noise",
    "title": "Film grain / sensor noise",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "lens-distortion",
    "title": "Lens distortion",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "halation",
    "title": "Halation",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "image-stability",
    "title": "Image stability",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "taa-temporal-anti-aliasing",
    "title": "TAA (temporal anti-aliasing)",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "taau-temporal-upscaling",
    "title": "TAAU / temporal upscaling",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "msaa-fxaa-smaa",
    "title": "MSAA / FXAA / SMAA",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "ghosting",
    "title": "Ghosting",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "disocclusion",
    "title": "Disocclusion",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "motion-vectors",
    "title": "Motion vectors",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "denoising-svgf-a-trous",
    "title": "Denoising (SVGF / a-trous)",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "specular-aliasing",
    "title": "Specular aliasing",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "mip-mapping",
    "title": "Mip mapping",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "anisotropic-filtering",
    "title": "Anisotropic filtering",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "temporal-stability-flicker",
    "title": "Temporal stability / flicker",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "blue-noise-dithering",
    "title": "Blue noise / dithering",
    "category": "camera",
    "stage": "3d-diorama"
  },
  {
    "id": "virtualized-geometry-meshlets",
    "title": "Virtualized geometry / meshlets",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "mesh-shaders",
    "title": "Mesh shaders",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "alpha-to-coverage",
    "title": "Alpha to coverage",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "alpha-testing-vs-alpha-blending",
    "title": "Alpha testing vs alpha blending",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "order-independent-transparency",
    "title": "Order-independent transparency",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "hair-and-fur-strands",
    "title": "Hair and fur strands",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "cloth-simulation",
    "title": "Cloth simulation",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "skinning-blend-shapes",
    "title": "Skinning / blend shapes",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "silhouette-detail",
    "title": "Silhouette detail",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "bevelled-edges-edge-wear",
    "title": "Bevelled edges / edge wear",
    "category": "geometry",
    "stage": "3d-diorama"
  },
  {
    "id": "foliage-translucency",
    "title": "Foliage translucency",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "wind-animation-trunk-branch-leaf",
    "title": "Wind animation (trunk, branch, leaf)",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "grass-blades",
    "title": "Grass blades",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "procedural-scattering",
    "title": "Procedural scattering",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "biome-ecotope-rules",
    "title": "Biome / ecotope rules",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "tree-growth-models-space-colonization-l-systems",
    "title": "Tree growth models (space colonization, L-systems)",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "leaf-litter",
    "title": "Leaf litter",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "terrain-blending-objects-into-ground",
    "title": "Terrain blending (objects into ground)",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "erosion-hydrology",
    "title": "Erosion / hydrology",
    "category": "nature",
    "stage": "3d-diorama"
  },
  {
    "id": "spatial-audio-hrtf",
    "title": "Spatial audio / HRTF",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "occlusion-obstruction",
    "title": "Occlusion / obstruction",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "reverb-zones-convolution-reverb",
    "title": "Reverb zones / convolution reverb",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "doppler-effect",
    "title": "Doppler effect",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "ambience-beds",
    "title": "Ambience beds",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "randomized-variation-pitch-volume",
    "title": "Randomized variation (pitch, volume)",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "audio-lod",
    "title": "Audio LOD",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "adaptive-dynamic-music",
    "title": "Adaptive / dynamic music",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "sound-priority-voice-limiting",
    "title": "Sound priority / voice limiting",
    "category": "audio",
    "stage": "audio"
  },
  {
    "id": "kill-switches-feature-flags",
    "title": "Kill switches / feature flags",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "a-b-captures",
    "title": "A/B captures",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "blind-review",
    "title": "Blind review",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "reference-matching-photo-targets",
    "title": "Reference matching (photo targets)",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "look-development",
    "title": "Look development",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "telemetry-heatmaps",
    "title": "Telemetry / heatmaps",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "playtesting",
    "title": "Playtesting",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "crash-reporting",
    "title": "Crash reporting",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "bisecting-regressions",
    "title": "Bisecting regressions",
    "category": "production",
    "stage": "profiler"
  },
  {
    "id": "visual-regression-testing",
    "title": "Visual regression testing",
    "category": "production",
    "stage": "profiler"
  }
];
