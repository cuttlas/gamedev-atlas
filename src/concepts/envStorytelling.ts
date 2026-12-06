import { STORY_BEATS, definePlatformerConcept } from '../stages/platformer/api';

interface EnvStorytellingConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const envStorytellingConcept = definePlatformerConcept<EnvStorytellingConceptState>({
  id: 'environmental-storytelling',
  shortName: 'Env Storytelling',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'detail',
      label: 'Narrative Detail',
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
      'A ruined sanctuary you cross left to right — and there is not a single line of dialogue, text popup or tutorial in it. OFF, the chamber is bare grey greybox: same collision, same jumps, but it is only rectangles, so it says nothing. ON, the same rectangles become a story: a cracked entrance archway, scorch trails with a fallen shield, a toppled guardian statue, a shattered crystal core with flickering embers, and finally a lone intact banner fluttering over the altar. Nobody told you anything, yet you know a battle was fought, the guardian fell, the core broke — and that someone still cared enough to leave a banner. Walking past each vignette registers it as discovered.',
    whyItWorks:
      'Environmental storytelling lets the space do the writing: every prop is evidence, and the player\'s brain assembles cause and effect (archway cracked → guardian toppled → core shattered → banner survived). The five beats are ordered along the route, spaced so each one is in view before the previous one fades, and each is staged with a strong silhouette plus a small moving detail (embers, cloth) that catches the eye — so the level leads the player\'s gaze from beat to beat without a single UI element. The Narrative Detail slider reveals the beats in story order: at 20 % you only have the archway, at 100 % the full arc, and the collision layout never changes — which is the point: the story is free for gameplay.',
    tryThis:
      'OFF: walk the chamber and notice there is nothing to read. Toggle ON and walk right — as you pass each vignette the beat counter in the readout ticks up. Drag Narrative Detail down to 0 % and watch the story peel away from the last beat first, then drag it back up. Turn on X-Ray to see numbered BEAT 1–5 markers, their discovery zones and sightline arrows showing how the level leads your eye from one beat to the next.',
    examples: ['Dark Souls (item descriptions aside, the ruins tell the story)', 'BioShock (Rapture\'s collapse told by its rooms)', 'Journey (the buried temples explain themselves)', 'Hollow Knight (ruined Hallownest)', 'Half-Life 2 (the Ravenholm shrines and graffiti)'],
    promptTip:
      `Build a 2700 px wide ruined-sanctuary platformer chamber with zero text, dialogue or tutorial popups. Collision (identical ON and OFF): a flat floor at y=420, a broken balcony ledge (x 900–1050, y 342), a toppled-statue block (x 1180–1410, y 384), a ledge (x 1520–1680, y 336), a crystal pedestal (x 1790–1910, y 396) and altar steps + dais (x 2170–2570, up to y 368). OFF: draw every platform as a flat grey rectangle — a sterile greybox. ON: dress the chamber with ${STORY_BEATS.length} vignettes in route order — ${STORY_BEATS.map((b) => `${b.id} ${b.name} (x≈${b.x})`).join(', ')} — each a strong silhouette with a small moving detail (flickering embers, a fluttering banner built from a travelling sine wave). Vignette i has visibility clamp(detail·5 − i, 0, 1), so Narrative Detail 0–100 % (default 100 %) peels the story away from the last beat first; stone styling of the platforms blends in with the same slider. A beat is "discovered" when the hero walks within its reach (170–210 px) while it is ≥ 50 % visible, with a brief pulse. X-Ray: numbered BEAT markers, discovery zones and sightline arrows from beat to beat along the player's gaze path. Telemetry: Story Beats Seen (n/5), Dialogue Lines (always 0), Detail %.`,
  },
  createState: () => ({ _: 0 }),
  getReadout({ world, params }) {
    const st = world.story;
    if (!st) return '';
    const detail = Math.round((st.on ? st.detail : (params?.detail ?? 100) / 100) * 100);
    return `STORY BEATS SEEN ${st.seenCount}/${STORY_BEATS.length} · DIALOGUE LINES 0 · DETAIL ${st.on ? detail : 0}%`;
  },
});
