import { definePlatformerConcept } from '../stages/platformer/api';

interface RootMotionConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const rootMotionConcept = definePlatformerConcept<RootMotionConceptState>({
  id: 'root-motion',
  shortName: 'Root Motion',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'stride',
      label: 'Stride Scale',
      min: 0.6,
      max: 1.6,
      step: 0.05,
      defaultValue: 1,
      unit: '×',
      detents: [0.6, 1, 1.6],
      format: (v) => `${v.toFixed(2)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the hero is a capsule on ice: it slides along at one flat speed while the legs run their own animation on top, so every planted boot visibly skates across the floor rulers — the pace never matches the stride, and a lunge is just legs flailing in place. ON, the body is carried by the animation itself: each foot that touches down stays glued to its tick mark until it lifts (0 px/s of slip), the step-to-step surge of a real stride shows up in your speed, and a lunge fires a short acceleration burst that you can feel arrive with the front foot. Turn on X-Ray and every touchdown drops a pin — green when the foot stayed put, red when it slid.',
    whyItWorks:
      'A walk cycle is already a record of how fast the body moves: while a foot is planted, it is stationary in the world, so the hips must travel exactly as fast as that foot travels backwards relative to them. Root motion extracts that number from the animation — Δroot = −Δ(foot offset) over each stance — and hands it to the character controller, instead of driving the capsule at a constant speed and hoping the legs match. The stride scale slider scales the authored half-stride, which scales speed with it (a longer step is a faster body). A lunge is simply a stride with a larger amplitude and a faster playback rate, so its burst of acceleration falls out of the same math. The cost: the animation now owns your movement, so it has to be authored and blended carefully — which is why shooters often keep capsule movement and only use root motion for melee, vaults and finishers.',
    tryThis:
      'OFF first: hold D and watch the red skid streaks and the climbing FOOT SLIP number, then tap J / Z / Click to lunge — the legs lunge, the body does not. Switch ON and repeat: the boots stay on their ruler ticks, FOOT SLIP reads 0 px/s, and the lunge surges forward on the front foot. Drag Stride Scale to 0.6× (shuffle) and 1.6× (long bounding strides): ON, your speed changes with the stride; OFF, the capsule ignores it and the skating gets worse. Turn on X-Ray for the ground-anchor pins, the planted-foot rings and the root-speed vs foot-speed curve.',
    examples: ['Dark Souls (rolls, backstabs and heavy attacks drive the body)', 'Uncharted / The Last of Us (traversal and melee animations)', 'God of War (finishers and lunge strikes)', 'Unreal Engine / Unity (root motion animation extraction)', 'Street Fighter (dashes baked into the animation)'],
    promptTip:
      'Build a long flat runway with crisp floor ruler ticks (10 / 50 / 100 px) and a hero with articulated 2-bone legs (hip → knee → ankle, analytic IK). Drive a gait phase φ in cycles; leg A is in stance on φ∈[0,0.5), leg B half a cycle later. Stance foot offset (px ahead of the root) = A·(0.7·cos(πu) + 0.3·(1−2u)) for u=φ/0.5 ∈ [0,1], swing foot = −A_prev + (A_next + A_prev)·smoothstep(s) with a sine lift. OFF: capsule vx = ±MOVE_SPEED uniformly, decoupled from the legs, so the stance foot slides at (vx + d(offset)/dt). ON: vx = −d(stance foot offset)/dt measured over the tick (Δroot = −Δoffset, split at half-cycle boundaries), so the planted foot has exactly 0 px/s of world slip. Stride Scale (0.6–1.6×, default 1×) scales A (half-stride = 21 px × scale, capped by leg reach) and therefore speed. An attack queues a lunge: the next stance segment uses 1.5× half-stride and 1.5× playback rate (an acceleration burst). X-Ray drops ground-anchor pins where each foot touches down (green if drift < 1.5 px, red if it slid), rings each foot and plots root speed vs planted-foot world speed. Telemetry: Foot Slip (px/s), Stride Phase, Mode (ROOT MOTION vs ICE SKATE).',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world, enabled }) {
    const rm = world.rootMotion;
    if (!rm) return '';
    return `FOOT SLIP ${Math.round(rm.slip)} px/s · STRIDE PHASE ${Math.round(rm.stridePhase * 100)}% · MODE ${enabled ? 'ROOT MOTION' : 'ICE SKATE'}`;
  },
});
