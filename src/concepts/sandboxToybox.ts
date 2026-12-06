import { definePlatformerConcept } from '../stages/platformer/api';
import { toyMoving } from '../stages/platformer/studies';

interface SandboxToyboxConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const sandboxToyboxConcept = definePlatformerConcept<SandboxToyboxConceptState>({
  id: 'sandbox-toybox',
  shortName: 'Sandbox Toybox',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'elasticity',
      label: 'Toy Elasticity / Chaos',
      min: 50,
      max: 180,
      step: 5,
      defaultValue: 110,
      unit: '%',
      detents: [50, 110, 180],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A wide, goal-less playpen. OFF, it is a sterile flat box — floor, two walls, nothing to touch, no reason to be there. ON, it is full of toys: a springy trampoline pad, a pyramid of knockable physics crates, a spring bumper that fires you up and to the right, and a floating chime bell that rings when you (or a crate) reach it. Strike the pyramid and the crates tumble and clack into each other, stomp a crate to bounce off it, bounce off the pad and ride the bumper up to the bell. There is no timer, no score and no way to fail — the only motivation is "what happens if I…?".',
    whyItWorks:
      'A sandbox toy works when the response to input is rich, immediate and open-ended, with nothing to lose. Each toy is a tiny honest physics rule: the pad converts a landing into a fixed upward impulse (v = 760·k px/s), the bumper adds a diagonal launch, the crates are rigid bodies with gravity, floor and wall restitution and an equal-mass impulse exchange when they collide (J = −(1+e)·vₙ / 2) — so chain reactions are emergent, not animated. Toy Elasticity scales every restitution and launch speed at once: low values feel dead and heavy, high values feel gloriously chaotic. Remove the toys (OFF) and the same movement controller has nothing to push against — the player\'s curiosity has nowhere to go.',
    tryThis:
      'OFF: run around the empty box and swing (J / Z) at nothing — there is nothing to learn. Toggle ON: smash the crate pyramid, stand on a crate, jump on the trampoline and ride the bumper at the right end up to the chime bell. Drag Toy Elasticity to 50 % for lumpy, low-energy toys, then to 180 % and watch crates bounce around like popcorn and launches reach far past the bell. Turn on X-Ray to see each toy\'s interaction zone, live impulse vectors and the toy-interaction counter.',
    examples: ['Super Mario 64 (the castle grounds are one big toybox)', 'Totally Accurate Battle Simulator (pure physics play)', 'Garry\'s Mod (a sandbox of props)', 'Katamari Damacy (rolling over everything is the reward)', 'Tony Hawk\'s Pro Skater (every ramp is a toy)'],
    promptTip:
      'Build a 1500 px wide goal-less physics playpen with a flat floor at y=420 and side walls. OFF: strip every toy — an empty sterile box. ON: spawn a pyramid of 6 pushable 38×38 crates plus 2 loose ones (rigid bodies: gravity, floor restitution e_f = clamp(0.12 + 0.22·k, 0.1, 0.62), wall restitution, equal-mass crate/crate impulse J = −(1+e)·vₙ/2 with e = clamp(0.1 + 0.2·k, 0.1, 0.55), resting threshold 90 px/s); a trampoline pad (x 250–370) that sets vy = −760·k on landing (hero or crate); a spring bumper (x 1000–1074) that launches vy = −900·k and vx = +360·k (hero keeps vx for ~1.1 s airborne); a floating chime bell at (1240, 150) that rings with a burst and swing when the hero or a crate overlaps it. Strikes give crates an impulse (430·k, −300·k); stomping a crate bounces the hero (−430·k). Slider: Toy Elasticity 50–180 % (default 110 %). X-Ray: every toy\'s interaction zone, impulse vectors, and the interaction counter. Telemetry: Toys Triggered, Active Physics Props (moving / total), Elasticity %.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const tb = world.toybox;
    if (!tb) return '';
    const moving = tb.bodies.filter(toyMoving).length;
    return `TOYS TRIGGERED ${tb.triggered} · ACTIVE PROPS ${moving}/${tb.bodies.length} · ELASTICITY ${Math.round(tb.k * 100)}%`;
  },
});
