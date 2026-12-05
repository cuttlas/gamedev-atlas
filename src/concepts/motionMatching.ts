import { definePlatformerConcept } from '../stages/platformer/api';

interface MotionMatchConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const motionMatchingConcept = definePlatformerConcept<MotionMatchConceptState>({
  id: 'motion-matching',
  shortName: 'Motion Match',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'weight',
      label: 'Trajectory Weight',
      min: 0,
      max: 200,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the hero is a rigid state machine: Idle, Run, Stop and Turn are canned clips, and every transition waits a stiff 0.25 s before it commits. Cut hard from right to left and your capsule is already sprinting the other way while the legs keep running the old direction, a red “LEGS DISAGREE” flag hangs over the head, and then the whole pose pops to the pivot clip and pops again into the new run — the HUD counts every pop. ON, the rig is searching a pose database every frame, so the visor flips the same instant you change your mind, the feet plant into a pivot pose and roll straight into a new stride with no visible seam. The Turn Lag readout drops from ≈250 ms to 0 ms.',
    whyItWorks:
      'Motion matching replaces hand-wired transition graphs with a search. Every frame the game builds a query vector — where the root will be at +0.2 / +0.4 / +0.6 s (futurePos, predicted from current velocity and the held input), the stance-foot velocity, and the hip yaw — and scores every pose in a database with a weighted squared distance: cost = w_traj·|Δtrajectory|² + w_foot·|Δfoot velocity|² + yaw and gait-phase continuity terms. The lowest-cost entry wins and is played from that exact frame. Because the best entry is allowed to change every tick, the chosen pose can jump discontinuously, so the displayed pose is inertialized: at a switch the old-minus-new pose is stored as a residual that decays exponentially (τ ≈ 70 ms), hiding the pop without delaying the intent. The Trajectory Weight slider scales the future term: at 0 % the matcher only sees the present, so it turns late (after your velocity has already flipped); at 200 % it anticipates so hard it commits to the turn before the capsule has really reversed.',
    tryThis:
      'OFF first: sprint right with D, then tap A and hold it. Watch the legs keep running right while the capsule slides left, count the pose pops in the top-right panel, and read Turn Lag ≈ 250 ms. Now toggle ON and repeat — same input, but the facing and the plant happen immediately. Cut left-right-left quickly, jump mid-stride, and plant by releasing both keys. Turn on X-Ray to see the cyan future breadcrumbs, the live search heat strip with the winning entry, and the stacked cost bar. Then drag Trajectory Weight to 0 % and watch the turn arrive late, and to 200 % for an over-eager one.',
    examples: ['Ubisoft For Honor (the talk that popularised motion matching)', 'The Last of Us Part II (locomotion blending)', 'Unreal Engine 5 Motion Matching (Pose Search)', 'Madden NFL (agile cuts and plants)', 'Red Dead Redemption 2 (traversal blending)'],
    promptTip:
      'Build an agility arena with a 2-bone-leg hero whose capsule moves identically in both modes (instant-ish accel 4200 px/s²) and only the animation differs. OFF: a canned state machine IDLE / RUN / STOP / TURN where each transition waits 0.25 s before committing (the old pose keeps playing while the capsule already moves the new way), the TURN clip holds 0.12 s, and clips switch with hard pose pops (count them). ON: a procedural pose database built from every (start speed → target speed) cut in {−1,−0.6,−0.25,0,0.25,0.6,1} × {−1,0,1}, with 16 gait phases for run/start clips plus STOP, PIVOT and IDLE entries. Each tick build the query: normalized future displacement at 0.2/0.4/0.6 s from a velocity relaxing toward the input target with τ = 0.12 s, stance-foot velocity = −vx/runSpeed, and the current hip yaw. Cost = w·mean(Δtraj²) + 1.4·Δfoot² + 0.06·[yaw change] + 0.08·phaseDistance². Play the lowest-cost entry and hide the switch with an exponentially decaying pose residual (τ = 70 ms, mirroring offsets when the facing flips). Slider: Trajectory Weight 0–200 % (default 100 %). X-Ray: future breadcrumbs at +0.2/0.4/0.6 s under the hero, the best-match entry index and clip, a stacked cost bar and a heat strip across all database entries. Telemetry: Pose Match Cost, Active Clip, Blend Latency (measured ms from direction change until the rig faces the new way).',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world, enabled }) {
    const mm = world.motion;
    if (!mm) return '';
    const on = enabled ?? mm.on;
    const lat = on ? mm.latencyMs : mm.latencyMs > 0 ? mm.latencyMs : 250;
    const cost = Number.isFinite(mm.cost) ? mm.cost : 0;
    return `POSE MATCH COST ${cost.toFixed(3)} · CLIP ${mm.clip} · BLEND LATENCY ${lat} ms`;
  },
});
