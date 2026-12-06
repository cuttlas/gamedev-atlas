import { definePlatformerConcept } from '../stages/platformer/api';

interface ReplayabilityConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const replayabilityConcept = definePlatformerConcept<ReplayabilityConceptState>({
  id: 'replayability',
  shortName: 'Replayability',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'variety',
      label: 'Run Variety',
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
      'A fast roguelite micro-run: walk to the glowing portal on the right, grab the shards on the ledges, dodge three floor spikes — about ten seconds. The portal (or NEW RUN, or R) starts the next run. OFF, every run is the exact same chamber: same ledges, same spikes, same pads, same shards, no modifiers — by Run 2 you already know every beat and the card is stale. ON, each run rolls a fresh deterministic seed that reshuffles platform heights, hazard positions and pad placement, and from Run 2 a Run Mutator joins in — LOW GRAVITY floaty jumps, TURBO SPEED sprinting, HIGH BOUNCE mega pads, or DOUBLE SHARDS. Run 5 genuinely plays differently from Run 1.',
    whyItWorks:
      'Replayability is variety with memory. A seeded PRNG gives procedural variety that is still reproducible (the same seed always builds the same level, so runs can be shared and compared); mutators then change the rules, not just the layout, so even familiar geometry demands new decisions. The structural diff vs. Run 1 quantifies how different a run really is. Run Variety interpolates between the hand-authored baseline layout and the fully seeded one: at 0% every run is Run 1, at 100% the layout can shift completely and mutators switch on (from 20%).',
    tryThis:
      'OFF: finish Run 1, take the portal, finish Run 2 — identical. Toggle ON, keep going through the portal (or press R / click NEW RUN) and watch the seed, layout and mutator change each run. Try each mutator: float under LOW GRAVITY, overshoot under TURBO, launch off HIGH BOUNCE pads. Drag Run Variety to 0% to collapse everything back to Run 1. X-Ray shows the active seed, the mutator card and the layout diff % vs Run 1.',
    examples: ['Hades / Dead Cells (seeded rooms + boon / mutator variety)', 'The Binding of Isaac (seed sharing and item synergies)', 'Spelunky (procedurally generated levels with daily seeds)', 'Slay the Spire (ascension modifiers on a fixed core)', 'Minecraft (world seeds)'],
    promptTip:
      'Build a 1600 px run chamber (floor y=420; portal at x≈1510; 5 ledges, 2 bounce pads, 3 floor spikes, 6 shards). Run 1 uses a hand-authored base layout and seed #4A9F. NEW RUN (on-canvas button, R key, or touching the portal) increments the run and derives seed = (0x4A9F ^ run·0x9E37) + run·0x1F3D mod 0x10000. ON: a deterministic mulberry32 PRNG from the seed regenerates ledge x/y (≤70 px steps), spike and pad x; the layout is lerped from the base by Run Variety 0–100% (default 100%); from Run 2 and variety ≥ 20% a mutator is chosen from the seed: LOW GRAVITY (gravity ×0.55), TURBO SPEED (target speed ×1.4 through horizontalVelocity), HIGH BOUNCE (pad launch ×1.32), DOUBLE SHARDS (shards score ×2). OFF: every run uses the base layout and no mutator. X-Ray: seed label, mutator card and structural diff % vs Run 1 (normalised ledge/pad/spike deltas). Telemetry: Run #, Mutator, Layout Variety %.',
  },
  createState: () => ({ _: 0 }),
  pipelines: {
    gravityMult: (mult, ctx) => (ctx.world.replay?.mutator === 'LOW GRAVITY' ? mult * 0.55 : mult),
    horizontalVelocity: (base, ctx, mv) => {
      if (ctx.world.replay?.mutator !== 'TURBO SPEED') return base;
      const target = mv.targetVx * 1.4;
      const rate = mv.grounded ? 2600 : 1900;
      if (mv.prevVx < target) return Math.min(target, mv.prevVx + rate * mv.dt);
      if (mv.prevVx > target) return Math.max(target, mv.prevVx - rate * mv.dt);
      return mv.prevVx;
    },
  },
  getReadout({ world }) {
    const r = world.replay;
    if (!r) return '';
    return `RUN #${r.run} · MUTATOR ${r.mutator} · LAYOUT VARIETY ${r.diff}%`;
  },
});
