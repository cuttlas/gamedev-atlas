import { definePlatformerConcept } from '../stages/platformer/api';
import { ftFunSeconds, ftStep } from '../stages/platformer/studies';

interface FtueOnboardingConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const ftueOnboardingConcept = definePlatformerConcept<FtueOnboardingConceptState>({
  id: 'onboarding-first-time-user-experience-ftue',
  shortName: 'FTUE Onboarding',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'polish',
      label: 'FTUE Polish',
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
      'The first 30 seconds of a game, as a scene: Move → Jump → Strike → reach the goal flag across a warm sunrise vista. OFF, the game is hostile: a cluttered 3-step popup stack (TERMS OF SERVICE → CONTROL WALL → HUD TOUR) blocks you before you have moved a pixel, and the moment it clears you are dropped next to a spike strip before you have even jumped once. The Friction Events counter ticks up and the Time-to-First-Fun clock keeps running. ON, you are moving on frame 1 into an inviting vista, and tiny diegetic prompts teach exactly one verb at a time: A/D fades the instant you walk, SPACE appears at the first safe ledge, J appears at the first crystal. Fun arrives in a few seconds.',
    whyItWorks:
      'The FTUE is where most players are lost: every wall of text, legal gate and unlearnable first challenge is a drop-off. Good onboarding minimises Time-to-First-Fun, teaches by doing (one verb per beat, in a safe space), uses prompts that live in the world and vanish once learned, and never punishes before the player knows the rules. The funnel (Move, Jump, Strike, Goal) is exactly how studios measure completion. FTUE Polish scales how well-tuned that opening is: prompt clarity and — at low values — an unskippable logo splash that burns seconds before you can move, showing how every second of friction compounds.',
    tryThis:
      'OFF: press Space or J to click through the three popups, then walk into the spike strip — watch Friction Events and Time-to-Fun. Then toggle ON: you are already moving; follow the A/D → SPACE → J prompts and hit the goal flag. Drag FTUE Polish to 0% to see the logo-splash delay and faint prompts. X-Ray shows the live Time-to-First-Fun clock, friction count and the 4-step funnel.',
    examples: ['Super Mario Bros. World 1-1 (move, jump, strike a block, all in a safe vista)', 'Half-Life 2 (a quiet opening that teaches by doing)', 'Celeste (instant control, prompts only at the first obstacle)', 'Hades (play first, explain later)', 'Mobile games with a forced TOS + tutorial popup stack (the friction to avoid)'],
    promptTip:
      'Build a 1900 px opening vista (floor y=420, a 150 px safe ledge at x=560/y=340, three crystals at x 980/1090/1200, goal flag at x=1760). OFF: block all input behind three stacked popups (TERMS OF SERVICE, CONTROL WALL, HUD TOUR; dismiss with Jump/Strike, +1 friction each), then a lethal spike strip at x 230–350 right after spawn (+1 friction per death). ON: control from frame 1, a warm sunrise palette, and diegetic prompts — A/D until the player has moved 60 px, SPACE near the first ledge until they land on it, J near the first crystal until one shatters. FTUE Polish 0–100% (default 100%) scales prompt strength and adds an unskippable (1−polish)×3.5 s logo splash. Track FTUE step 1–4 (Move, Jump, Strike, Goal), Friction Events and Time-to-First-Fun (first ledge landing or crystal shatter, measured from scene start). X-Ray: TTFF clock, friction count and funnel bars.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const f = world.ftue;
    if (!f) return '';
    const fun = f.funAt >= 0 ? `${ftFunSeconds(f, world.time).toFixed(1)}s` : `${world.time.toFixed(1)}s…`;
    return `FTUE STEP ${ftStep(f)}/4 · FRICTION EVENTS ${f.friction} · TIME-TO-FUN ${fun}`;
  },
});
