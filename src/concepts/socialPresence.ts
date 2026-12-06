import { definePlatformerConcept } from '../stages/platformer/api';

interface SocialPresenceConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const socialPresenceConcept = definePlatformerConcept<SocialPresenceConceptState>({
  id: 'social-presence',
  shortName: 'Social Presence',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'presence',
      label: 'Ghost Presence',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A hushed climbing shrine: seven stepping-stone ledges rising into the dark. OFF, it is perfectly silent and perfectly empty — a pretty room that only you have ever visited. ON, you are not alone: translucent travellers (recorded asynchronous ghosts, like Journey companions, Dark Souls summon traces or Celeste ghosts) drift and hop across the very same ledges, resting on each. Warm cairns glow where earlier players stopped. Walk near a ghost, or jump (Space) or chime (J / Z) within earshot, and it answers with a harmonic ping and an expanding ripple of light; touching a cairn lights it with a chime. Nobody speaks, nobody can grief you — yet the place feels inhabited.',
    whyItWorks:
      'Social presence is the felt sense that other people share your world. It does not need real-time multiplayer: asynchronous traces (ghost replays, bloodstain messages, cairns) deliver most of the warmth at none of the cost or toxicity. Because the ghosts follow deterministic recorded paths they are free to simulate, and because they only react softly (a ping, a ripple) the player is rewarded for acknowledging them without any obligation. Ghost Presence scales the number of travellers and cairns from an empty shrine to a lively pilgrimage, so you can feel the loneliness curve.',
    tryThis:
      'OFF: climb to the top — nothing but silence. Toggle ON and watch the ghosts hop alongside you; approach one and jump near another to trigger resonance pings; walk over each glowing cairn. Drag Ghost Presence from 0% to 100%. X-Ray draws the proximity resonance rings between you and nearby ghosts, plus the active cairn count.',
    examples: ['Journey (anonymous companions with only a chime to talk)', 'Dark Souls (bloodstains, phantoms and messages from other worlds)', 'Celeste / Trackmania (ghost replays of other runs)', 'Death Stranding (structures left by other players)', 'Animal Crossing (visitors and letters in a shared world)'],
    promptTip:
      'Build a 1700 px shrine of 7 stepping-stone ledges rising to y≈204 (floor y=420). OFF: empty and silent. ON: up to 6 translucent ghost travellers follow deterministic ping-pong waypoint loops (rest 35% / smoothstep hop with a 54 px arc per segment, staggered offsets) and 6 warm cairns glow on ledges 1–6, both scaled by Ghost Presence 0–100% (default 100%) via ceil(presence × max). A ghost within 90 px pings (2.4 s cooldown); a jump or chime (J/Z) within 300 px pings every ghost in range (0.9 s cooldown), each ping spawning an expanding ripple and a rising pentatonic chime. Touching a cairn lights it (+1 found). X-Ray: proximity rings and distance lines from the player to ghosts within 300 px, plus the active cairn count. Telemetry: Active Ghosts, Resonances, Cairns Found.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const s = world.social;
    if (!s) return '';
    return `ACTIVE GHOSTS ${s.ghostsOn} · RESONANCES ${s.resonances} · CAIRNS FOUND ${s.found}/${s.cairnsOn}`;
  },
});
