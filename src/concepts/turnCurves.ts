import { definePlatformerConcept } from '../stages/platformer/api';

interface TurnCurvesConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const turnCurvesConcept = definePlatformerConcept<TurnCurvesConceptState>({
  id: 'turn-rate-sensitivity-curves',
  shortName: 'Turn Curves',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'exp',
      label: 'Turn Boost Exponent',
      min: 1,
      max: 3.5,
      step: 0.1,
      defaultValue: 2.3,
      unit: '×',
      detents: [1, 2.3, 3.5],
      format: (v) => `${v.toFixed(1)}`,
    },
    {
      id: 'base',
      label: 'Base Sensitivity',
      min: 40,
      max: 160,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [40, 100, 160],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'You are the turret. Move the mouse left or right of the arena centre (or hold A / D) like pushing an analog stick, and fire with J / Z / Click. OFF, sensitivity is one flat gain: the stick maps straight to turn speed, so a tiny nudge already sweeps past a small distant target (twitchy), while a full push only manages 320 °/s, so whipping 180° to the red flanker that keeps appearing behind you takes over half a second (sluggish) — the same setting is wrong for both jobs. ON, the stick has two zones: the inner 70 % is a gentle precision slope, about 2–3× finer at the same deflection, and the outer 30 % ramps up steeply into a fast flick, so you can park the beam on a tiny target and still snap behind you in a quarter of a second.',
    whyItWorks:
      'A sensitivity curve maps input deflection to angular velocity, ω = f(δ). A straight line is a compromise: whatever gain suits 180° flicks is far too coarse to hold a 2° target, and whatever suits micro-aim makes big turns crawl. Splitting the travel into zones fixes it. Inside the precision zone (|δ| ≤ 0.7) the slope is low — ω = 0.3 × 320 °/s × δ/0.7 — so the same hand tremor produces a fraction of the angular error. In the boost zone ω rises from 96 °/s toward 780 °/s as ((|δ| − 0.7)/0.3)^k, where k is the Turn Boost Exponent: k = 1 is a straight ramp, higher values stay gentle for longer and then explode right at the stick’s edge. Base Sensitivity scales the whole curve (and the flat baseline), shifting the same trade-off up or down for different players.',
    tryThis:
      'OFF first: try to land a shot on the small slow target on the left ring, then on the tiny fast one — notice how a small stick offset overshoots. Then wait for the red flanker behind you and time how long the 180° turn takes. Toggle ON and repeat: feel the fine inner zone, then push to the edge for the flick. Drag Turn Boost Exponent from 1.0 (linear ramp) to 3.5 (late, violent boost) and Base Sensitivity from 40 % to 160 %. W doubles the keyboard sweep rate and S halves it. Turn on X-Ray to see the live Input → Angular Velocity curve with the shaded Precision and Boost zones, your cursor dot on it, and each target’s angular hit cone.',
    examples: ['Call of Duty (ADS response curves: Standard vs Dynamic)', 'Halo (stick acceleration and look-curve presets)', 'Apex Legends (response curve and ADS sensitivity multipliers)', 'Overwatch (per-hero sensitivity with a high-sens flick)', 'Titanfall 2 (stick response curves and turn-assist)'],
    promptTip:
      'Build a fixed 360° aim-turret gallery (the hero is the turret; A / D and Space-jump are repurposed) with four targets orbiting at different radii — a small slow one, a tiny fast one, a wide target oscillating ±63°, and a flanker that relocates ~180° behind the current aim every 2.6 s or when hit. Input is a virtual stick deflection δ ∈ [−1,1]: cursor x offset from the turret over 300 px (3 % dead zone), or A / D ramping at 1.6/s (W ×2, S ×0.5). Aim integrates ω(δ) each tick; Fire (J / Z / Click) is a hit-scan beam that hits a target when |wrap(aim − targetAngle)| ≤ atan(r/R) + 0.012. OFF: ω = 320 °/s · δ · Base. ON: for |δ| ≤ 0.7, ω = 96 · (|δ|/0.7) · Base; above, ω = (96 + (780 − 96) · ((|δ| − 0.7)/0.3)^k) · Base, with k = Turn Boost Exponent. Sliders: Turn Boost Exponent 1.0–3.5 (default 2.3), Base Sensitivity 40–160 % (default 100 %). X-Ray: plot |ω| vs |δ| with the dashed flat line, the S-curve, the shaded Precision / Boost zones and a live cursor dot, plus each target’s angular hit cone from the pivot. Telemetry: Turn Rate (°/s), Zone (PRECISION / BOOST), Targets Hit.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const tn = world.turn;
    if (!tn) return '';
    return `TURN RATE ${Math.round(Math.abs(tn.omega))} °/s · ZONE ${tn.zone} · TARGETS HIT ${tn.hits}`;
  },
});
