import { PACE_STAGES, definePlatformerConcept } from '../stages/platformer/api';

interface DifficultyPacingConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const difficultyPacingConcept = definePlatformerConcept<DifficultyPacingConceptState>({
  id: 'difficulty-curve-pacing',
  shortName: 'Difficulty Pacing',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'contrast',
      label: 'Pacing Contrast',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Run the four-stage gauntlet (S1 Intro, S2 Escalate, S3 Breather Valley, S4 Climax Peak) with spikes and bobbing drones. OFF, every stage is maximum intensity from the very first step: a hazard every half-second, drones in the intro, no pause anywhere — you die, restart the stage, die again, and by the climax you feel nothing because it already felt like the climax at the start. ON, the same course breathes: the intro teaches one hazard at a time, Escalate adds the drone twist and ramps up, the Breather Valley suddenly thins out so you can exhale and re-centre, and the Climax Peak builds back to full intensity — so the final stretch feels like an earned peak instead of more of the same.',
    whyItWorks:
      'Pacing is difficulty as a function of progress, I(x). A flat maximum line has no contrast, so players get fatigued (hazards per second never drop) and the hardest section cannot feel harder than the first. A sawtooth — ramp, drop, ramp higher — implements the classic beat structure Introduce → Twist → Breather → Climax: tension builds while the player is learning, a valley lets stress and attention recover (it also makes the next ramp feel steeper by contrast), and the peak lands at the end. Here every potential hazard slot has a fixed threshold, and it only exists while the live intensity at its position is above that threshold, so hazard density literally follows the curve. Pacing Contrast blends from the flat line (0 %) to the full sawtooth (100 %), so you can watch the valley appear.',
    tryThis:
      'OFF: run from the start and count how many seconds you survive per attempt; notice spikes and drones are everywhere, even in the intro. Toggle ON and run again — S1 is gentle, S2 introduces drones, S3 is almost empty, S4 is dense. Drag Pacing Contrast down to 0 % and watch the valleys fill back in, then back up to 100 %. Turn on X-Ray to draw the live Intensity vs Progress sawtooth across the top of the whole stage with your marker advancing along it, and faint ghosts where the curve is suppressing hazards.',
    examples: ['Celeste (each chapter’s mechanic is taught, twisted, then mastered)', 'Resident Evil 4 (village chaos → quiet → set-piece)', 'Left 4 Dead (the AI Director’s build-up / relax cycle)', 'Super Mario Bros. 3 (world structure with rest stops)', 'God of War (2018) (combat arenas separated by exploration valleys)'],
    promptTip:
      `Build a 4-stage horizontal platforming gauntlet (${PACE_STAGES.map((s) => `${s.id} ${s.name}`).join(', ')}) with checkpoints at each stage start and a finish flag. Hazards are pre-placed deterministic slots every ~138–178 px — ground spike clusters and vertically bobbing drones (y = floor − 75 − 55·sin(2.2t + φ)) — each with a fixed threshold in [0,0.94]. A hazard exists when its threshold ≤ the live intensity at its x; latch changes only when the hero is > 170 px away and fade them in/out, so nothing pops in next to the player. OFF: intensity = 1 everywhere (every slot active, drones even in the intro) — relentless, no breather. ON: intensity = 1 − contrast · (1 − saw(x)), with a piecewise-linear sawtooth: S1 0.18→0.50, S2 0.55→0.92, S3 0.12→0.30 (breather valley), S4 0.42→1.0. Touching a hazard respawns at the last stage checkpoint; the finish counts a clear. Slider: Pacing Contrast 0–100 % (default 100 %). X-Ray: plot Intensity vs Progress across the top of the stage (flat OFF line dashed, live sawtooth filled) with a live player marker, plus dashed ghosts of suppressed hazards. Telemetry: Stage Beat, Intensity (%), Clears.`,
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const pc = world.pacing;
    if (!pc) return '';
    const stage = PACE_STAGES[Math.max(0, Math.min(PACE_STAGES.length - 1, pc.stage))];
    return `STAGE BEAT ${stage ? `${stage.id} ${stage.beat}` : '—'} · INTENSITY ${Math.round(pc.intensity * 100)}% · CLEARS ${pc.clears}`;
  },
});
