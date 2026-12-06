import { definePlatformerConcept } from '../stages/platformer/api';

interface LandmarksConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const landmarksWeeniesConcept = definePlatformerConcept<LandmarksConceptState>({
  id: 'weenies-landmarks-navigation-magnets',
  shortName: 'Landmarks',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'scale',
      label: 'Landmark Scale',
      min: 40,
      max: 160,
      step: 10,
      defaultValue: 110,
      unit: '%',
      detents: [40, 110, 160],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A wide stack of terraces climbing to the right, broken by stone walls with tall windows and a doorway. OFF, the horizon is one flat, featureless band: there is no reason to prefer right over left except that the screen scrolls, and the terraces feel like an endless corridor. ON, a towering citadel spire with a pulsing beacon stands on the horizon from the very first frame. It is the thing you want to reach — you head right without being told — and it keeps re-appearing, larger every terrace, framed in the wall windows as you cross. Step too close to a wall and the stone hides the beacon for a moment; step through the doorway and it re-emerges.',
    whyItWorks:
      'A "weenie" (Walt Disney\'s name for the castle at the end of the park\'s main street) is a visible, distinctive, distant landmark that makes the destination a question the player has already answered. It works through angular size: the spire\'s apparent height follows its angular prominence θ = atan(H / (d + c)), so it is tall enough to read at distance and grows as you close in — a continuous progress signal with no UI. A sightline is a literal ray from the eye to the beacon; level designers place windows and gaps so that ray is clear at the moments you most need orientation and occluded elsewhere, which turns the landmark into a rhythm of reveal and re-reveal. Landmark Scale multiplies H: 40 % is barely a smudge, 160 % dominates the sky.',
    tryThis:
      'OFF: cross the first terraces and notice there is nothing to steer by. Toggle ON and try to look anywhere except at the spire. Drag Landmark Scale to 40 %, then 160 %, and notice how much of your navigation it carries. Stand just left of a wall and watch the beacon vanish, then step back or through the doorway. Turn on X-Ray to see the live sightline ray (green clear, red blocked at the wall that stops it), your angular prominence in degrees and the distance to the citadel.',
    examples: ['Disneyland (Sleeping Beauty Castle at the end of Main Street)', 'The Legend of Zelda: Breath of the Wild (Hyrule Castle visible from the plateau)', 'Dark Souls (Anor Londo and the Lordran skyline)', 'Fallout 3 (the Washington Monument and Capitol)', 'Journey (the mountain with its glowing light)'],
    promptTip:
      'Build a 3400 px wide terrace vista (six terraces rising from y=420 to y=220, no hazards) with four background stone walls (46 px thick) each with a window opening and a ground-level doorway. OFF: a flat uniform horizon band, nothing else. ON: a citadel spire drawn at a screen-locked parallax anchor (x = camX + 0.86·viewW − 0.03·camX) so it is visible from frame 1, with a pulsing beacon, lit windows and atmospheric glow; drawn height H = min(430, 8.2 × θ°) where θ = atan((1400·scale)/(distance + 300)) and distance is px to the citadel at x=3350. Sightline: a ray from the hero\'s eye to the beacon; CLEAR only if at each wall it passes fully through the window or the doorway, else BLOCKED by the first wall. Slider: Landmark Scale 40–160 % (default 110 %). X-Ray: horizon line, the live ray (green / red), the blocking wall, spire bounding box, angular prominence arc + label. Telemetry: Distance to Spire (m, 40 px = 1 m), Sightline CLEAR/BLOCKED, Scale %.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world, params }) {
    const lm = world.landmark;
    if (!lm) return '';
    const scale = Math.round((params?.scale ?? lm.scale * 100));
    if (!lm.on) return `DISTANCE TO SPIRE — (NO LANDMARK) · SIGHTLINE — · SCALE ${scale}%`;
    return `DISTANCE TO SPIRE ${lm.distM.toFixed(0)} m · SIGHTLINE ${lm.clear ? 'CLEAR' : 'BLOCKED'} · SCALE ${scale}%`;
  },
});
