import { SYS_NODES, definePlatformerConcept } from '../stages/platformer/api';

interface SystemicDesignConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const systemicDesignConcept = definePlatformerConcept<SystemicDesignConceptState>({
  id: 'systemic-design',
  shortName: 'Systemic Design',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'range',
      label: 'Conductivity Range',
      min: 40,
      max: 140,
      step: 5,
      defaultValue: 85,
      unit: 'px',
      detents: [40, 85, 140],
      format: (v) => `${Math.round(v)} px`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A small chemistry room: an Electric Coil, a Conductive Metal Crate, a Water Puddle and a Powered Gate guarding the goal flag. OFF, every object is an isolated, hand-scripted prop — you can push or strike the metal crate straight into the puddle and nothing happens, because nobody wrote a rule for "crate meets puddle". ON, the objects talk to each other: the coil charges the crate, a charged crate electrifies the puddle with crackling arcs, the puddle feeds the gate receiver, and the gate slides open. Nothing about that chain is scripted as a puzzle — you just slide the crate so the circuit closes, and if you hop in the live puddle you get zapped.',
    whyItWorks:
      'Systemic design replaces one-off scripted interactions with a few general rules that every object obeys, so combinations multiply instead of being authored one by one. Here the whole system is a single rule — "charge flows between conductive things closer than R" — evaluated over a tiny graph: nodes are coil (a source), crate, puddle and receiver, and an edge exists whenever the gap between two bounding boxes is ≤ R. Power is a flood fill from the coil, and the gate simply follows the receiver\'s state. Because the rule is general, the player can discover answers the designer never listed (push the crate halfway, strike it from afar, park it in the puddle). Conductivity Range sets R: too short and no position bridges the gap, too long and charge leaps everywhere and the puzzle collapses.',
    tryThis:
      'OFF: walk the crate right through the puddle and under the gate receiver — nothing responds. Toggle ON and walk the crate toward the coil: it turns CHARGED. Keep sliding it until it sits between the coil and the puddle — arcs jump to the puddle (WET + CHARGED), then to the receiver, and the gate lifts. Strike (J / Z) the crate to launch it across the floor and watch how fast the circuit forms and breaks. Drag Conductivity Range down toward 40 px until no spot can bridge, and up toward 140 px to see charge leaping extra gaps. Turn on X-Ray for the live CHARGED / WET / CONDUCTIVE tags and the glowing propagation graph.',
    examples: ['Zelda: Breath of the Wild (fire, metal, water and wind obey the same rules everywhere)', 'Divinity: Original Sin 2 (electrified water and poison clouds)', 'Noita (every pixel is a simulated material)', 'Half-Life 2 (the physics gun turns props into solutions)', 'Hitman (every object is a possible tool)'],
    promptTip:
      `Build a 1160 px wide chemistry-room platformer with floor at y=420. Objects: an Electric Coil (always-on source, x 230–270), a pushable Conductive Metal Crate (38×38 on the floor, starts at x=120; pushed by walking into it, struck with J / Z for a 560 px/s slide with 1100 px/s² friction, clamped between x=14 and the gate), a Water Puddle (x 420–540, 12 px tall), a gate Receiver (x 566–588) and a full-height Powered Gate at x=700 (solid) guarding a goal zone at x 880–1080. OFF: no propagation rules at all — nothing is ever powered but the coil and the gate never opens. ON: build a graph over nodes [${SYS_NODES.join(', ')}]; add an edge between any two nodes whose bounding-box gap (Euclidean) is ≤ range; flood-fill charge from the coil; the gate opens when the receiver is powered (collision flips at 50 % lift) and re-locks only when the doorway is clear; touching a powered puddle zaps the hero upward. Slider: Conductivity Range 40–140 px (default 85). X-Ray: state tags (CHARGED / WET / CONDUCTIVE) over every object, glowing graph edges with a range ring, and the gap in px. Telemetry: Powered Nodes (n/4), Circuit (COMPLETE / OPEN), Gate State.`,
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const sy = world.systemic;
    if (!sy) return '';
    const n = SYS_NODES.filter((id) => sy.powered[id]).length;
    return `POWERED NODES ${n}/${SYS_NODES.length} · CIRCUIT ${sy.on && sy.powered.receiver ? 'COMPLETE' : 'OPEN'} · GATE ${sy.gateOpen ? 'OPEN' : sy.gateAmt > 0.02 ? 'MOVING' : 'LOCKED'}`;
  },
});
