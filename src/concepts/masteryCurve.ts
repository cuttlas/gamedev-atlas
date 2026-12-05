import { definePlatformerConcept } from '../stages/platformer/api';

interface MasteryConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const masteryCurveConcept = definePlatformerConcept<MasteryConceptState>({
  id: 'mastery-curve',
  shortName: 'Mastery Curve',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'reward',
      label: 'Ceiling Depth',
      min: 50,
      max: 150,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [50, 100, 150],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the course has exactly one answer: the shortcut decks are sealed behind red hatching, the boost pads are greyed out and normalized to ×1.0, and whether you play like a beginner or a speedrunner you finish in the same flat ~8.5 seconds — you collect a Bronze medal and there is nothing left to chase. ON, the decks open and the pads light up. The safe ground route still works and still earns Bronze (low floor), but now you can hop onto the upper decks to skip the sticky sludge, chain across the tight gaps, ride a boost pad whose speed lingers in the air, and shave your split down toward Silver and Gold. Every run teaches you something you can do faster next time.',
    whyItWorks:
      'A mastery curve is the relationship between skill and outcome. A low floor means a beginner can complete the content with no special technique; a high ceiling means an expert can do dramatically better, so there is always a next skill to learn. OFF flattens the curve: with sealed shortcuts and inert pads, time = distance ÷ speed regardless of skill, so practice is pointless. ON adds multiple tiers of optional technique — skipping each sludge zone saves ≈ 0.8 s, each boost pad adds speed that decays as exp(−t/0.35 s), and the sky deck chains them — whose rewards stack, so the skill-to-time curve keeps rising instead of plateauing. Importantly, failing a shortcut just drops you back onto the safe route, so risk is cheap and learning is encouraged. Ceiling Depth scales how much the pads pay, and the medal targets scale with it.',
    tryThis:
      'OFF first: run the ground route twice and notice your time barely changes (~8.5 s) and Gold is out of reach. Switch ON: the first time, still take the ground route and bank a Bronze. Then hop onto the first deck (jump a little before the sludge), chain the gap to the second deck, ride its boost pad, drop off with speed. Learn the sky deck for even more. Drag Ceiling Depth to 50% (small reward) and 150% (big reward), and watch the medal targets change. Turn on X-Ray for the dashed optimal racing line above the baseline route and the live Pace Delta against your Best Split.',
    examples: ['Super Meat Boy (par times and dark-world shortcuts)', 'Celeste (B-sides and strawberry routes)', 'Trackmania (author-medal lines)', 'Sonic the Hedgehog (high routes reward speed)', 'Super Mario Bros. 3 (warp whistles and fast clears)'],
    promptTip:
      'Build a timed left-to-right speedrun course with a low-floor / high-ceiling design: a safe ground route with two sticky sludge zones (×0.55 speed) that costs ≈ 8.5 s for anyone, plus optional upper decks that bypass the sludge (tight 60–80 px gaps between decks), boost pads (ground, deck and sky tiers) and a sky deck. Falling off a shortcut just returns you to the safe ground. A live split timer starts at the start line and stops at the finish; medals Bronze ≤ 9.0 s, Silver ≈ 7.4 − 0.2·R s, Gold ≈ 6.6 − 0.7·R s (R = Ceiling Depth). OFF: seal every upper deck (remove collision, draw red hatching) and normalize pads to ×1.0 so beginners and experts finish in the same time (zero skill ceiling). ON: open the decks; a pad sets a speed multiplier 1 + 0.8·R that decays toward 1 with τ = 0.35 s after leaving the pad (carries through jumps). Ceiling Depth slider 50–150% (default 100%). X-Ray overlays the dashed optimal racing line above the baseline route and a live Pace Delta vs Best Split (checkpoint time every 40 px; falls back to gold pace before a best exists). Telemetry: Current Time (s), Best Split (s), Medal Tier.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const m = world.mastery;
    if (!m) return '';
    return `TIME ${m.t.toFixed(2)} s · BEST SPLIT ${m.best === null ? '—' : m.best.toFixed(2) + ' s'} · MEDAL ${m.bestMedal === 'NONE' ? '—' : m.bestMedal}`;
  },
});
