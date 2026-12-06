import { definePlatformerConcept } from '../stages/platformer/api';

interface IntrinsicMotivationConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const intrinsicMotivationConcept = definePlatformerConcept<IntrinsicMotivationConceptState>({
  id: 'intrinsic-vs-extrinsic-motivation',
  shortName: 'Motivation',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'richness',
      label: 'Intrinsic Richness',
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
      'A long flat park with a nagging checklist bar on top of the screen: "TASK: CLICK/JUMP 10× FOR +5 XP" and "TOUCH MARKER 5×". OFF, that is all there is — a monotonous floor, five floor markers to tap, a jump counter to fill. You do it because the bar tells you to; each +5 XP is a tiny dopamine blip that fades in seconds, and the engagement gauge never climbs past a low plateau. ON, the checklist disappears and the park comes alive: springy bounce pads fling you skyward, acrobatic rings hang at the apex, ledges invite you to string tricks together. Nothing tells you to — but a bounce, a mid-air strike and a clean landing simply feel good, and the intrinsic gauge rides up while the chain counter keeps your mastery alive.',
    whyItWorks:
      'Self-Determination Theory says lasting motivation comes from autonomy, competence and relatedness, not from rewards. Intrinsic motivation is doing the activity for its own sake — here the physics itself is the toy. Extrinsic motivation is doing it for an outside reward (the XP). Layering a loud extrinsic reward on top of an activity that is already fun can erode interest (the over-justification effect); layering it on top of a boring one just creates a grind that stops the moment the reward does. The fix is "intrinsic play + light framing": make the verb expressive first (bounce, rings, chains that reward mastery), and keep any score quiet. Intrinsic Richness scales how many pads, ledges and rings exist — at 0% the ON state degrades to an empty field with no checklist either, proving that framing alone cannot carry a game.',
    tryThis:
      'OFF: jump around and touch the markers — watch the checklist crawl and the engagement score sag. Toggle ON and hit the first pad, strike (J) mid-air, thread the ring and land cleanly: the Tricks counter and chain build with no instruction. Then drag Intrinsic Richness to 0% — the toys vanish and so does the fun. X-Ray shows the live Intrinsic Playtime vs Extrinsic Checklist gauges and the engagement score.',
    examples: ['Super Mario Odyssey (cappy bounces and captures reward play itself)', 'Tony Hawk\'s Pro Skater (combo chains are their own reward)', 'Celeste (movement mastery without score)', 'Kirby and the Forgotten Land (toy-box traversal)', 'Daily-login "do 10 jumps" quests (the extrinsic grind to avoid)'],
    promptTip:
      'Build an 1900 px trick park (floor y=420). OFF: bare floor, five floor markers (x 260/700/1120/1500/1800) and a checklist bar "TASK: CLICK/JUMP 10× FOR +5 XP" with Jump x/10 and Touch Marker x/5; completing an item grants +5 XP, fills a short-lived extrinsic gauge (decay 0.28/s) and resets the counter. ON: hide the checklist and enable 3 bounce pads (spring launch), 3 ledges and 8 acrobatic rings (alive only when their support exists), scaled by Intrinsic Richness 0–100% (default 100%) via ceil(richness × count). A bounce arms a trick; landing it scores +1 trick, chain +1 (3 s window), rings score +1 each, a mid-air strike adds style. Intrinsic gauge (+0.2 bounce, +0.24 ring, +0.14 landing, decay 0.1/s) vs extrinsic gauge drive engagement = 0.92·intrinsic + 0.4·extrinsic. X-Ray: dual gauge, engagement %. Telemetry: Tricks Landed, Driver (INTRINSIC / EXTRINSIC GRIND), Richness %.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world, params }) {
    const m = world.motive;
    if (!m) return '';
    const rich = m.on ? Math.round((params?.richness ?? 100) as number) : 0;
    const driver = m.on && m.richness > 0.05 ? 'INTRINSIC' : 'EXTRINSIC GRIND';
    return `TRICKS LANDED ${m.tricks} · DRIVER ${driver} · RICHNESS ${rich}%`;
  },
});
