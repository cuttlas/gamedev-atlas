import { definePlatformerConcept } from '../stages/platformer/api';

interface AmbientLifeConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const ambientLifeConcept = definePlatformerConcept<AmbientLifeConceptState>({
  id: 'ambient-life',
  shortName: 'Ambient Life',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'density',
      label: 'Life Density',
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
      'A tranquil terraced ruin courtyard with stone ledges, hanging lanterns and open sky. OFF, it is a dead diorama — nothing moves unless you do, the lanterns hang as rigid props and the sky is empty, so even a beautiful set feels like a screenshot. ON, the world answers you: tiny birds perched on the ledges startle and flutter away as you approach (and settle back once you leave), glowing fireflies and pollen motes drift and part around you, rope lanterns swing when you brush past them and keep swaying, and far-off birds cross the sky behind everything. None of it affects the goal — it only makes the place feel inhabited and aware of you.',
    whyItWorks:
      'Ambient life sells a world as a place rather than a level by giving it small, cheap, reactive agents. The birds are a three-state machine (perched → flee → return) triggered by a startle radius around the hero; the fireflies are damped springs chasing slowly wandering targets and repelled by the player; the lanterns are real damped pendulums, θ″ = −ω₀² sin θ − cθ′, nudged toward the hero\'s velocity on contact plus a faint breeze; the distant birds are stateless time-driven parallax. Each is trivially cheap, but together they produce reactivity — the single most convincing sign that a world is alive. Life Density scales the counts and the lantern sensitivity: 0 % is the dead world again, 200 % is a bustling aviary.',
    tryThis:
      'OFF: stroll the terraces — nothing reacts, lanterns are rigid. Toggle ON and walk up to a perched bird: it startles and flaps away, then returns when you leave. Run through a hanging lantern and watch it swing and settle. Drag Life Density to 0 %, then to 200 % and compare. Turn on X-Ray to see each bird\'s startle radius, the pendulum vector of every lantern and the live ambient-agent count.',
    examples: ['Ori and the Blind Forest (reactive fireflies and wildlife)', 'Journey (sand, cloth and creatures respond to you)', 'Red Dead Redemption 2 (birds scatter as you approach)', 'Zelda: Breath of the Wild (butterflies, grass and fireflies)', 'Hollow Knight (drifting motes and settling bugs)'],
    promptTip:
      'Build a 2300 px wide terraced-courtyard platformer (floor y=420 with stepped terraces rising to y=258 and falling back; no goal or hazards). OFF: a dead world — no birds, no fireflies, lanterns hang rigid and unlit. ON: (a) up to 16 tiny birds on fixed perch slots (active = round(16 · density/2)); a bird flees when the hero is within 118 px (flap away from the player, then fly high), and returns to its perch once the hero is > 1.7 × the radius away, scattering again if the hero is still near; (b) up to 80 firefly motes (active = round(80 · density/2)) — damped springs chasing slow Lissajous targets, repelled within 80 px of the hero; (c) 7 hanging rope lanterns as damped pendulums θ″ = −11·sin θ − 0.8·θ′ + breeze, where overlapping the hero adds (v_hero·cos θ − L·ω)/L; (d) up to 12 distant parallax birds drifting across the sky. Slider: Life Density 0–200 % (default 100 %). X-Ray: bird startle-radius circles, lantern pendulum vectors, live ambient-agent count. Telemetry: Ambient Agents, Startled Birds, Swaying Props.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const am = world.ambient;
    if (!am) return '';
    return `AMBIENT AGENTS ${am.nBirds + am.nFlies + am.nFar} · STARTLED BIRDS ${am.startled} · SWAYING PROPS ${am.swaying}`;
  },
});
