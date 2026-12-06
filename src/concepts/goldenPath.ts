import { definePlatformerConcept } from '../stages/platformer/api';

interface GoldenPathConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const goldenPathConcept = definePlatformerConcept<GoldenPathConceptState>({
  id: 'golden-path',
  shortName: 'Golden Path',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'contrast',
      label: 'Path Contrast',
      min: 0,
      max: 100,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A forked, multi-layered cavern. The way out is a door on the far right, but the cave offers a low tunnel that dead-ends against a wall and a high nook that dead-ends in a pocket. OFF, every ledge, floor and alcove wears the same flat grey — nothing says "this way", so you wander into the tunnel, bump the rubble, back out and guess again. ON, the main route glows: warm key lights pool over the ledges that matter, a painted gold trim runs along the walkable stretches, pale light shafts and marching chevrons lean toward the next hop, and the exit door burns like a beacon — while the two alcoves stay cool, dim and visibly secondary. You are pulled to the exit without a single word of instruction.',
    whyItWorks:
      'The Golden Path is the route the designer wants most players to take, and the cheapest way to hold it is visual hierarchy, not signage. Warm, bright, high-saturation light reads as "destination" because the eye is drawn to the highest luminance contrast in a scene (a saliency map peaks on the lit ledge, not the grey one), and leading lines — edges, light shafts, chevrons — add a direction vector the eye follows to the next hop. Path Contrast scales the whole stack (key-light intensity, trim, shafts and the alcove dimming): at 0 % the cave is the flat-grey control, at 100 % the route is unmissable. Crucially the alcoves are only dimmed, never hidden, so exploration stays a free choice — the path is a suggestion with gravity, not a rail.',
    tryThis:
      'OFF: try to leave the cavern and notice where you hesitate. Toggle ON and just follow the gold. Drag Path Contrast to 0 %, then 40 %, then 100 % and find the point where you stop thinking about direction. Walk into the low tunnel (alcove A) and the high nook (alcove B) on purpose — they are still there, just secondary. Turn on X-Ray to see the dashed Golden Path spline, MAIN / OPTIONAL tags and your live alignment to the route.',
    examples: ['Uncharted (yellow-painted ledges mark the climb)', 'Mirror\'s Edge (Runner Vision paints the route red)', 'Half-Life 2 (lit doorways and light shafts lead the way)', 'Tomb Raider (white chalk and ledge highlights)', 'Super Mario Odyssey (gold-lit paths toward the next moon)'],
    promptTip:
      'Build a 2800 px wide cavern platformer (floor y=420, ceiling stalactites, no hazards). Main route: six one-way ledges climbing and descending over two 120 px-tall walls at x=1050 and x=2040, exit door at x=2560. Dead ends: a low floor tunnel ending against wall A, and a high nook (ledges → pocket with back wall). OFF: every platform uses one flat grey fill/stroke. ON (Path Contrast c = 0–100 %): main ledges get a gold top trim + warm fill, radial warm key lights (additive) over each main ledge and along the floor stretches that lie on the route, faint light shafts and animated chevrons along each path segment, an exit beacon beam, and the alcoves are dimmed by a cool overlay with alpha 0.42·c — everything scaled by c. Telemetry: On-Path % (time within 80 px of the route polyline ÷ run time), Branch (MAIN / ALCOVE A / ALCOVE B / OFF-PATH), Goal Reached. X-Ray: dashed Catmull-style spline through the route waypoints, MAIN / OPTIONAL tags, a line from the hero to the nearest route point with alignment % = 1 − distance/130.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const g = world.golden;
    if (!g) return '';
    const pct = g.totalT > 0.2 ? Math.round((g.onPathT / g.totalT) * 100) : 0;
    return `ON-PATH ${pct}% · BRANCH ${g.branch} · GOAL REACHED ${g.reached ? 'YES' : g.goals > 0 ? `NO (${g.goals}× before)` : 'NO'}`;
  },
});
