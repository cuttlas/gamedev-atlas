import { definePlatformerConcept } from '../stages/platformer/api';

interface DiegeticUiConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const diegeticUiConcept = definePlatformerConcept<DiegeticUiConceptState>({
  id: 'diegetic-ui',
  shortName: 'Diegetic UI',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'glow',
      label: 'Diegetic Glow',
      min: 20,
      max: 150,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [20, 100, 150],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'An energy arena: four stamina charges, an overcharge meter, a training dummy and a few crates. Every strike (J / Z) spends a pip and every air-dash (press Jump again in the air) spends another; they refill over about a second. OFF, that information lives in tiny grey bars stuck in the top-left corner, so every fight you glance away from the hero to find out whether you can swing again — and miss the moment. ON, the same numbers are on the hero: four glowing energy pips down the hero\'s back like a RIG spine, a blade that glows hotter as the overcharge fills, and shield rings orbiting the body (a full ring triggers a shockwave). You never look anywhere but at the action.',
    whyItWorks:
      'A diegetic interface places game information inside the fiction instead of over it. It does not change the data — pips, stamina and overcharge are identical in both modes — it changes where the eye must go. Foveal vision is only about 2° wide, so reading a corner bar means a saccade away from the hero, a fixation, and a saccade back: a few hundred ms during which the action is peripheral. Putting the information on the character costs zero eye travel; the telemetry measures the straight-line distance from the hero to the corner HUD. Diegetic Glow scales the brightness and bloom radius of the in-world elements: at 20 % the pips are dim and easy to miss (the cost of diegesis is legibility), at 150 % they read from across the screen.',
    tryThis:
      'OFF: fight the dummy and watch how often your eyes leave the hero for the corner bars. Toggle ON and keep your eyes on the character: count pips on the spine, watch the blade brighten, and see the ring fill. Chain hits until SHOCK READY appears, then strike. Drag Diegetic Glow down to 20 % and see how legibility suffers, then up to 150 %. Turn on X-Ray to see the eye-travel ray: 0 px at the centre of action versus the long ray to the corner HUD.',
    examples: ['Dead Space (the RIG spine meter and holographic menus)', 'Metro 2033 (watch, gas-mask filter timer and lighter)', 'Fortnite / Halo (ammo counter on the weapon)', 'Death Stranding (stamina and BB readouts on the suit)', 'Hades (weapon and boon effects visible on the hero)'],
    promptTip:
      'Build a 1800 px energy arena (floor y=420, two ledges, one training dummy, three crates). Hero state: 4 energy pips (float, regen 1 pip / 1.15 s), an overcharge meter 0–1. A strike (J / Z) spends 1 pip (or fizzles at 0); a second Jump press while airborne is an air-dash (540 px/s for 0.2 s, costs 1 pip). Each dummy hit adds 0.34 overcharge; at 1.0 the next strike releases a shockwave (refunds 2 pips, expanding ring, hits the dummy within 190 px). OFF: tiny grey bars in the top-left corner (energy pips, charge, stamina) — identical numbers. ON: four glowing pips on the hero\'s back (opposite the facing), a blade whose glow scales with overcharge, and orbiting shield-ring arcs (one per quarter of overcharge); glow slider 20–150 % scales alpha and bloom radius. Eye Travel = straight-line distance in view px from the hero to the corner HUD anchor (0 when diegetic). X-Ray: a ray from hero to corner HUD with its px length versus a 0 px ring on the hero. Telemetry: Energy Pips 0–4, Eye Travel, Mode DIEGETIC / CORNER HUD.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const d = world.diegetic;
    if (!d) return '';
    return `ENERGY PIPS ${Math.floor(d.pips)} · EYE TRAVEL ${d.on ? '0' : Math.round(d.eyeTravel)}px · MODE ${d.on ? 'DIEGETIC' : 'CORNER HUD'}`;
  },
});
