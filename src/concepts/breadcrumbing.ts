import { definePlatformerConcept } from '../stages/platformer/api';

interface BreadcrumbingConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const breadcrumbingConcept = definePlatformerConcept<BreadcrumbingConceptState>({
  id: 'breadcrumbing',
  shortName: 'Breadcrumbing',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'density',
      label: 'Breadcrumb Density',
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
      'A chasm of blind leaps and a zig-zag climb above it. OFF, there is empty air above every jump: you stand at the edge, hesitate, jump a hair short or a hair early and drop into the abyss — the pit teaches you only by punishing you. ON, a string of glowing sparks traces the exact parabola from takeoff to a safe landing. You simply jump into the first spark and follow the trail, collecting a rising chime as you go; by the third gap your thumbs know the rhythm, and when the sparks run out you can still feel the arc.',
    whyItWorks:
      'Breadcrumbs turn an invisible, continuous quantity — the jump trajectory — into a discrete, rewarding trail. The sparks are placed on the real ballistic arc: with takeoff speed vx and launch velocity v₀ under gravity g, y(t) = y₀ − v₀t + ½gt², x(t) = x₀ + vx·t, solved for the time T at which the arc comes back down onto the landing platform (the larger root of ½gT² − v₀T + rise = 0). Because collecting a coin is already a reward, the player aligns their body with the ideal arc without being told to — implicit tutoring through a collection loop. Breadcrumb Density thins the trail (every k-th spark) so you can fade the training wheels out: at 100 % the line is continuous, at 30 % it is a hint, at 0 % it is gone. Arc Confidence measures how closely your actual jump followed the ideal curve.',
    tryThis:
      'OFF: cross the first gaps and count your falls. Toggle ON and chase the sparks — watch Breadcrumbs climb and Falls stay flat. Drag Breadcrumb Density down to 30 % and see how little you need once the rhythm is learned. Turn on X-Ray to see the parabola and its apex, takeoff and landing markers, plus a red line showing how far your live jump is from the ideal arc. Fall on purpose: the trail you missed comes back when you return to that platform.',
    examples: ['Super Mario Bros. (coin arcs over pits)', 'Rayman Legends (lum trails mark every safe leap)', 'Celeste (strawberry and crystal placement teaches dash routes)', 'Sonic the Hedgehog (ring arcs mark jump and loop lines)', 'Donkey Kong Country (banana arcs trace barrel-cannon and vine jumps)'],
    promptTip:
      'Build a chasm-leap and vertical-ascent platformer (hero 28×40, gravity 1780, move 295 px/s, jump v₀ 625 px/s). Generate the level from jump definitions {dir, rise, width}: for each, takeoff at the platform edge, T = (v₀ + √(v₀² − 2g·rise))/g, landing x = x₀ + dir·vx·T placed 40 % into the next platform — flat gap, +70 up, −60 drop, +90 up, then a left/right zig-zag of +80 rises to a summit. Pit = respawn at start and count a fall. OFF: no sparks. ON: sparks every 0.062 s along each ideal arc (y = y₀ − v₀t + ½gt²), pulsing glow, collected within 24 px with a rising-pitch chime; density slider thins every k-th spark; a jump group re-arms when you land on an earlier platform. Arc Confidence = 1 − mean|actual feet-y − ideal arc y| / 34 over the airborne phase. X-Ray: dashed parabola through the sparks with apex / takeoff / landing markers, the formula, and a live deviation line. Telemetry: Breadcrumbs N/Total, Arc Confidence, Falls.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const c = world.crumbs;
    if (!c) return '';
    const conf = c.confidence < 0 ? '—' : `${Math.round(c.confidence * 100)}%`;
    return `BREADCRUMBS ${c.collected}/${c.total} · ARC CONFIDENCE ${conf} · FALLS ${c.falls}`;
  },
});
