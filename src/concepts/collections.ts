import { definePlatformerConcept } from '../stages/platformer/api';

interface CollectionsConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const collectionsConcept = definePlatformerConcept<CollectionsConceptState>({
  id: 'collections-completionism',
  shortName: 'Collectibles',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'hint',
      label: 'Missing-Relic Hint',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 75,
      unit: '%',
      detents: [0, 75, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A multi-tier gallery with eight numbered Artifact Relics (01–08) tucked on ledges, a step, high platforms and a far alcove. OFF, touching a relic just makes it vanish — no sound, no counter, no sign you ever collected anything or that there is a set to finish. ON, a collection tray appears at the top of the screen: eight slots (● ● ● ○ ○ ○ ○ ○) that light up one by one as you grab relics, each pickup chiming one step higher on the scale. Missing relics glint, a soft arrow nudges you toward the nearest one, and when the eighth slot locks in the screen erupts in a golden "100% COMPLETE!" burst and a set bonus.',
    whyItWorks:
      'Completionism is driven by visible, finite sets: the Zeigarnik effect makes incomplete tasks nag at us, and the goal-gradient effect makes effort rise as the finish line nears. A tray turns scattered pickups into one goal you can see (3/8, then 7/8), and escalating chimes make each slot a micro-reward. Hint Glint is the gentle assist that keeps the last relic from becoming a chore: it scales the sparkle on every missing relic and the directional arrow toward the nearest one, so at 0 % you hunt blind and at 100 % you are practically guided. Without the tray, the same relics are just litter.',
    tryThis:
      'OFF: collect a few relics — nothing tells you how many are left. Toggle ON, press Reset, and fill the tray; listen for the rising chimes. Drag Missing-Relic Hint to 0 % and hunt for the last relic blind, then raise it to 100 % and follow the glint. Collect all eight for the golden burst. Turn on X-Ray for faint radar ticks pointing at every uncollected relic with their numbers.',
    examples: ['Super Mario 64 / Odyssey (stars and moons with a counter)', 'Hollow Knight (map completion % and charm slots)', 'Assassin\'s Creed (feathers and collectible trackers)', 'Pokémon (the Pokédex slot-by-slot)', 'Rayman Legends (Teensies tray and unlock gates)'],
    promptTip:
      'Build a 1900 px relic gallery: floor y=420, eight one-way ledges / a solid step climbing to y≈190 and a far alcove ledge, with 8 numbered diamond relics (01–08) on them. Pickup = player centre within 26×34 px. OFF: the relic simply disappears, no sound, no counter, no tray. ON: a top-centre 8-slot tray (filled slots show their number, empty slots ○) plus a ● ○ dot line and COLLECTED n/8 / COMPLETE % panels; each pickup plays a chime climbing a major scale (semitones 0,2,4,5,7,9,11,12) and flashes its slot. Hint Glint h = 0–100 % (default 75): scales a periodic sparkle star on every missing relic, the glow on the nearest relic, and a small directional arrow from the hero toward it. On the 8th relic: golden "100% COMPLETE!" burst (radial rays + particle fountain + 6-note fanfare) and Set Bonus +1000. X-Ray: a radar ring around the hero with a tick and number pointing to every uncollected relic (nearest highlighted green). Telemetry: Collected (N/8), Completion %, Set Bonus.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const c = world.collect;
    if (!c) return '';
    const pct = Math.round((c.collected / 8) * 100);
    const bonus = !c.on ? 'NONE' : c.completed ? '+1000' : 'LOCKED';
    return `COLLECTED ${c.collected}/8 · COMPLETION ${pct}% · SET BONUS ${bonus}`;
  },
});
