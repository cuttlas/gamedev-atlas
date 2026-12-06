import { definePlatformerConcept } from '../stages/platformer/api';

interface PoiDensityConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const poiDensityConcept = definePlatformerConcept<PoiDensityConceptState>({
  id: 'points-of-interest-density',
  shortName: 'POI Density',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'spacing',
      label: 'POI Spacing',
      min: 250,
      max: 900,
      step: 10,
      defaultValue: 420,
      unit: 'px',
      detents: [250, 420, 650, 900],
      format: (v) => `${Math.round(v)} px`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A 2400 px road runs left to right across an amber desert. OFF it is a dead walk: dune after dune, nothing but distance posts — you reach the end flag bored. ON, the road is seeded with Points of Interest on a steady beat: a glowing Shrine, a floating Breakable Relic you can smash, a Spring Vista pad that throws you up to a lookout, a half-buried Hidden Chest and a tall Bell Tower you can see from half the map. Each one has a faint light shaft, so the next thing worth walking to is always on the horizon. Walk into one and it pulses, names itself and counts.',
    whyItWorks:
      'Open spaces need a rhythm of "something over there". The 40-second rule of open-world design says a player should never travel long without a new, visible, reachable point of interest. Here the stretch is compressed: the hero\'s exploring pace is ~190 px/s, so POI Spacing divides directly into seconds between discoveries (420 px ≈ 2.2 s). The band 304–684 px reads IDEAL; below that the road is CROWDED (no breathing room, discovery becomes noise), above it SPARSE (the horizon is empty long enough for attention to drift). The beacon shafts and the tall Bell Tower matter as much as spacing: a POI only paces you if it is visible before you reach it.',
    tryThis:
      'OFF: run the whole road and feel the emptiness. Toggle ON and run again — notice how you always have a next goal in sight. Drag POI Spacing to 250 px (CROWDED), then 900 px (SPARSE), then back to the 420 px default (IDEAL). Strike the pink relic, bounce off the Spring Vista pad, and watch Next POI count down. X-Ray draws your horizon sightline cone, the distance to the next POI and the average seconds you actually take between discoveries.',
    examples: ['The Legend of Zelda: Breath of the Wild (the 40-second rule)', 'Horizon Zero Dawn (tall silhouettes pull you across the map)', 'Elden Ring (a new ruin or tower at every ridge)', 'Skyrim ("see a mountain, you can climb it", discover-by-wandering)', 'Death Stranding (sparse by design — and the contrast is the point)'],
    promptTip:
      'Build a 2400 px open traversal (floor y=420, player runs left to right, end flag at x=2330). OFF: only distance posts every 200 px — no landmarks. ON: place POIs every S px starting at x=300 (S = POI Spacing slider 250–900, default 420, max 9) cycling Shrine (glowing pillar), Breakable Relic (floating crystal; a strike shatters it), Spring Vista (bounce pad + lookout ledge), Hidden Chest (half-buried, sparkling) and Bell Tower (190 px tall, swinging bell). Each undiscovered POI emits a faint vertical light beam. Discover when the hero is within 105 px; pulse ring + name + chime. Pacing = S ÷ 190 px/s: <1.6 s CROWDED, 1.6–3.6 s IDEAL, >3.6 s SPARSE (OFF = SPARSE). X-Ray: horizon sightline cone toward the next POI (green in sight / amber over the horizon), spacing bracket, measured average seconds between discoveries. Telemetry: POIs Discovered, Next POI (px), Pacing.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const p = world.poi;
    if (!p) return '';
    return `POIs DISCOVERED ${p.discovered} · NEXT POI ${p.nextDx >= 0 ? `${Math.round(p.nextDx)} px` : '—'} · PACING ${p.on ? p.pacing : 'SPARSE (EMPTY)'}`;
  },
});
