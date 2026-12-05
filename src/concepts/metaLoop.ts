import { definePlatformerConcept } from '../stages/platformer/api';

interface MetaConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const metaLoopConcept = definePlatformerConcept<MetaConceptState>({
  id: 'meta-loop',
  shortName: 'Meta Loop',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'gain',
      label: 'Meta Gain',
      min: 50,
      max: 200,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [50, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, every ten-second run is a clean slate: you sprint, grab shards and reach the gate — and the banking popup says RUN WIPED. Nothing carries over, the high vault stays out of reach, and run five feels exactly like run one. ON, the same run banks its shards into a permanent total: your first extraction unlocks +20% jump, the next gives +25% speed and a shard magnet, and a few runs later you finally leap onto the high vault that was impossible at the start. The ten-second loop (CORE RUN) now sits inside a slower loop (META PROGRESSION), and every short run permanently expands what the next one can reach.',
    whyItWorks:
      'Roguelites survive on two nested loops. The core loop is the minute-to-minute action — here a ten-second sprint and extraction — which has to be fun on its own. The meta loop converts the outcome of that loop into persistent power (banked shards → permanent tiers), so a failed or mediocre run still moves you forward and the game world can be gated by earned ability rather than by a level counter. Tier thresholds at 8, 22 and 44 banked shards are spaced so each unlock arrives after roughly one more run; the Meta Gain slider scales the banked amount (bank = round((shards + extraction bonus) × gain)), stretching or compressing that pacing. Upgrades are latched at the start of a run, so you always feel them arrive on the next attempt, which is the hook that makes you press Retry.',
    tryThis:
      'OFF first: run three times — the banking popup always says RUN WIPED and the ladder on the right never lights beyond R1. Switch ON: collect shards and reach the gate for the +3 extraction bonus, then watch BANKED climb and R2 (+20% JUMP) light up. On the next run, jump for the cyan T1 shards you could not reach before. Keep going for R3 (speed + magnet) and R4: the golden HIGH VAULT only opens once the stacked jump bonus can reach it. Drag Meta Gain to 50% (slow) and 200% (fast unlocks). Turn on X-Ray for the concentric CORE RUN ⊂ META PROGRESSION diagram with unlocked upgrade nodes lit.',
    examples: ['Hades (the House of Hades upgrades between escapes)', 'Dead Cells (permanent blueprints and rune unlocks)', 'Rogue Legacy (castle upgrades from banked gold)', 'Vampire Survivors (gold → permanent PowerUps)', 'Slay the Spire (card unlocks across runs)'],
    promptTip:
      'Build a fast 10-second roguelite sprint-and-extraction chamber: a flat runway with a low hurdle, a mid ledge, a row of cyan "T1" shards at a height only a +20% jump can reach, a golden high vault only reachable with the full stacked jump bonus, and an Extraction Gate at the far end. A 10 s run clock starts on first input; touching the gate ends the run with a +3 shard extraction bonus, otherwise time-up ends it. On run end, bank = round((shards collected + bonus) × Meta Gain). ON: banked shards persist and unlock permanent tiers at 8 / 22 / 44 (Tier 1 = +20% jump, Tier 2 = +25% speed and a 120 px shard magnet, Tier 3 = a further +15% jump to reach the high vault); the tier in effect is latched at the start of each run. OFF: every run reset wipes banked shards and tier (tier 0 always). Meta Gain slider 50–200% (default 100%). X-Ray draws the concentric CORE RUN ⊂ META PROGRESSION dual-loop diagram: inner ring = time left in the run, outer ring = progress to the next threshold, with unlocked upgrade nodes lit. Telemetry: Run #, Meta Shards, Permanent Tier (0–3).',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const m = world.meta;
    if (!m) return '';
    return `RUN #${m.run} · META SHARDS ${m.meta} · PERMANENT TIER ${m.tier}`;
  },
});
