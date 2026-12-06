import { definePlatformerConcept } from '../stages/platformer/api';

interface PlayerExpressionConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const playerExpressionConcept = definePlatformerConcept<PlayerExpressionConceptState>({
  id: 'player-expression',
  shortName: 'Expression',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'variety',
      label: 'Variety Bonus',
      min: 0,
      max: 200,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [0, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A neon acrobatics arena with orange targets, gold airborne rings and three bounce pads. You have four moves: Jump-Strike (J in the air), Spin-Slash (J on the ground), Air-Bounce (launch off a pad) and Rapid-Dash (a second Jump press mid-air). OFF, every move is worth a flat 100 — mash one button forever and the score ticks up exactly the same as the most elaborate combo, so there is no reason to play creatively. ON, a Devil-May-Cry-style rank letter appears (D → C → B → A → S → SSS): chain different moves and the letter climbs, the hero leaves a trail whose colour matches the move, and the multiplier grows. Spam one move and the rank sags and a red STALE tag appears.',
    whyItWorks:
      'Players express themselves only when the game pays attention to how they play, not just what they hit. A short ring buffer of the last six moves yields a variety count V (1–4). The multiplier is 1 + bonus × 0.5 × (V − 1), taxed by ×(1 − 0.3·repeats) when the same move is pressed back-to-back. The style meter gains +18·bonus for a move not used in the last two, +6·bonus for a recent one, and loses 14 for an immediate repeat, then drains at 7 / s when you stop — so only sustained variety reaches SSS. Variety Bonus scales both the reward and the multiplier: at 0 % the system collapses back to the flat OFF behaviour, at 200 % a clean four-move cycle explodes.',
    tryThis:
      'OFF: spam J, then try a long varied combo — compare the score. Toggle ON and cycle strike → bounce → slash → dash around the pads and rings, watching the rank climb toward SSS. Now spam one button and watch STALE appear and the rank fall. Strike the orange targets for a hit bonus, fly through the gold rings, and drag Variety Bonus to 0 %, 100 % and 200 %. X-Ray shows the six-slot move buffer, the stale penalty and the live style meter with its rank ticks.',
    examples: ['Devil May Cry (Style Rank D → SSS)', 'Bayonetta (Climax combos punish repetition)', 'Tony Hawk\'s Pro Skater (combo multiplier needs distinct tricks)', 'Hi-Fi Rush (rhythm combos reward variety)', 'Sunset Overdrive (grind, bounce and air-trick style meter)'],
    promptTip:
      'Build a 2000 px acrobatic arena (floor y=420) with three spring pads, two ledges, five target orbs (strike to pop, 2.4 s respawn) and five vertical airborne rings (touch to collect). Four moves detected from input: Jump-Strike (attack while airborne), Spin-Slash (attack grounded, with a spin arc), Air-Bounce (spring-pad launch), Rapid-Dash (second Jump press mid-air = 0.18 s horizontal dash). Keep a ring buffer of the last 6 moves. OFF: each move = 100 pts (×1.5 if it connects), rank fixed at D. ON: unique = distinct moves in the buffer; mult = (1 + b·0.5·(unique−1)) × (repeat ? max(0.25, 1 − 0.3·repeats) : 1) with Variety Bonus b = 0–2; style meter +18b fresh / +6b recent / −14·min(1,2b) on immediate repeat, −7/s after 1.6 s idle; rank thresholds at meter 0/15/35/55/75/92 = D/C/B/A/S/SSS. Colour-coded hero trail per move. X-Ray: move ring buffer chips, stale-penalty tag, style meter with rank ticks. Telemetry: Style Rank, Unique Moves, Variety Mult.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const e = world.expression;
    if (!e) return '';
    return `STYLE RANK ${e.rank} · UNIQUE MOVES ${e.unique} · VARIETY MULT ×${e.mult.toFixed(1)}`;
  },
});
