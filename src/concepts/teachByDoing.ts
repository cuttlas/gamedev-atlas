import { definePlatformerConcept } from '../stages/platformer/api';

interface TeachByDoingConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const teachByDoingConcept = definePlatformerConcept<TeachByDoingConceptState>({
  id: 'teach-by-doing',
  shortName: 'Teach by Doing',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'pacing',
      label: 'Scaffolding Pacing',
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
      'A three-beat temple. OFF, the game freezes on a huge five-paragraph wall of text explaining jumping, striking and hazards before you may move — and once you dismiss it, nothing is graded: the first gap is a bottomless chasm, the crystal wall needs a third swing, and the spike pit is wide. You forget half the text and die. ON, there is no text at all: you drop straight into Beat 1, a shallow cushioned dip you cannot die in, so you learn to jump by jumping. Beat 2 is a crystal block too tall to hop — you swing, and it shatters (strike, isolated and safe). Beat 3 asks for both at once: jump a small spike strip and strike the crystal in mid-air. Three beats, three skills, zero words.',
    whyItWorks:
      'This is the Nintendo "1-1" pattern — introduce a verb in a context where failure is impossible, isolate it, then combine it with the next. The beats are a ramp in cognitive load: one new verb per beat, each practised before the next arrives, with failure costs rising only after competence has been shown. Scaffolding Pacing sets that ramp: at 100 % the pit is a shallow safety net and the hazard is narrow; as it drops, the net thins (below 30 % it becomes a real chasm) and the hazard widens until, at 0 %, every beat is at full difficulty from the start — which is exactly what OFF forces. A wall of text asks working memory to hold five rules for several minutes before they can be used; playing the beat moves the rule into procedural memory in seconds.',
    tryThis:
      'OFF: read (or skip) the wall of text, dismiss it with Space or J and try the first gap. Toggle ON — no text, and the same gap is now a safe dip. Break the crystal, then jump the spikes and strike across them in one flight. Drag Scaffolding Pacing to 0 % and feel Beat 1 turn lethal and Beat 3 widen, then back to 100 %. Turn on X-Ray to see the three teaching zones (1: SAFE INTRO, 2: SKILL ISOLATE, 3: COMBINE TEST) tick off with checkmarks.',
    examples: ['Super Mario Bros. World 1-1 (a safe Goomba, a bump block, then a pipe)', 'Portal (test chambers add one mechanic at a time)', 'Hollow Knight (King\'s Pass teaches combat and jump safely)', 'Celeste (each early room isolates one dash use)', 'Mega Man (the first stage is a tutorial in disguise)'],
    promptTip:
      'Build a 2000 px wide tutorial platformer with three beats. Beat 1: a 120 px pit whose floor sits 44 px down (a shallow cushioned dip). Beat 2: a 40×130 crystal block (hp 2, too tall to jump) that stays shattered once broken. Beat 3: a spike strip (width 44 px) ending 24 px before a second crystal block (hp 1) so you must jump the spikes and strike in mid-air. Hazards and falls return you to the beat\'s own checkpoint. OFF: a 5-paragraph modal freezes the sim until Space / J, and scaffolding is forced to 0 (the pit loses its floor and becomes a chasm below 30 %, hazard width = 44 + (1 − s)·90 px). ON: no text — numbered pedestals and guiding chevrons only. Slider: Scaffolding Pacing 0–100 % (default 100 %). X-Ray: three zone bands with names and live checkmarks. Telemetry: Beats Mastered 0/3–3/3, Text Popups (0 vs 1 WALL), Mode.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const t = world.teach;
    if (!t) return '';
    const n = t.mastered.filter(Boolean).length;
    return `BEATS MASTERED ${n}/3 · TEXT POPUPS ${t.on ? '0' : '1 WALL'} · MODE ${t.on ? 'SAFE SANDBOX' : 'WALL OF TEXT'}`;
  },
});
