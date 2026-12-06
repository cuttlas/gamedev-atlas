import { definePlatformerConcept } from '../stages/platformer/api';

interface PlayerAgencyConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const playerAgencyConcept = definePlatformerConcept<PlayerAgencyConceptState>({
  id: 'player-agency',
  shortName: 'Player Agency',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'openness',
      label: 'Route Openness',
      min: 0,
      max: 100,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [0, 30, 60, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A fortress wall splits the arena and the vault sits on the far side. OFF, the game has already decided for you: the upper approach is sealed under a red force-field shutter with a padlock, the lower tunnel is plugged with a hazard-striped lock — only the wooden door in the middle can be smashed, so you walk the one rail the designer laid. ON, all three ways in are genuinely open: climb the floating rafts and drop in from the wall top, smash the door with a strike, or drop into the trench and spring up the lower shaft. Whichever you pick, the HUD names it — ROUTE CHOSEN: HIGH / MID / LOW — and the win feels like yours, because you picked the solution.',
    whyItWorks:
      'Agency is the feeling that your decisions, not the designer\'s script, caused the outcome. It needs real alternatives, not cosmetic ones: each approach here tests a different skill (precision platforming, committed combat, momentum + a spring launch), so choosing is a statement about how you like to play. Route Openness scales the seals continuously — the upper shutter lifts until the gap clears the hero\'s 40 px body (≈ 31%), the lower plug retracts until its doorway fits (≈ 58%) — so you can watch "Active Routes" climb 1 → 2 → 3 as the freedom grows. Ownership comes from attribution: the game tracks which way you crossed the wall and shows it back to you.',
    tryThis:
      'OFF: try to get into the vault — notice you only ever have one way, and the other two are visibly locked out. Toggle ON and take each route in turn (the vault resets a few seconds after you clear it). Drag Route Openness to 0 %, 40 % and 100 % and watch Active Routes change. Turn on X-Ray to see the three solution paths in cyan (HIGH), amber (MID) and green (LOW) — the one you are on lights up, sealed ones turn red.',
    examples: ['Deus Ex (vent, hack, or shoot your way in)', 'Dishonored (rooftops, front door, or sewers)', 'Hitman (every target has a dozen valid approaches)', 'The Legend of Zelda: Breath of the Wild (shrines solved your way)', 'Metal Gear Solid V (infiltrate loud, quiet or from above)'],
    promptTip:
      'Build a 1900 px fortress-vault level: left floor y=420 to x=780, a trench floor y=500 from x=780 to x=1160, vault floor y=420 from x=1160. A 60 px wall at x=1000 from y=120 to y=420 with three openings: a smashable 2-hit barrier door at y=250–330 (reached from two ledge steps at y=375 and y=330), a lower doorway y=420–500 at trench level leading to a spring pad under an open shaft, and an upper approach of five ascending one-way rafts that reach the wall top at y=120. OFF: an upper shutter slab (y=-400 to 120) and a lower plug fill both side approaches (drawn as locked force-field / hazard stripes) so only the door works. ON: Route Openness o (0–100 %) lifts the shutter by 150·o px and retracts the plug by 80·o px; a route is open when its gap ≥ 46 px. Classify the route when the hero crosses the wall centreline by feet-y (<200 HIGH, <420 MID, else LOW). Telemetry: Active Routes (1 + open side routes), Route Chosen, Vault Cleared. X-Ray: three coloured dashed solution paths, the live route glowing, SEALED chips on locked ones.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const a = world.agency;
    if (!a) return '';
    return `ACTIVE ROUTES ${a.routes} · ROUTE CHOSEN ${a.chosen === 'NONE' ? '—' : a.chosen} · VAULT CLEARED ${a.cleared ? 'YES' : a.clears > 0 ? `NO (${a.clears}× before)` : 'NO'}`;
  },
});
