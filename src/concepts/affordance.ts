import { definePlatformerConcept } from '../stages/platformer/api';

interface AffordanceState {
  /** Frames left on the "DISCOVERED" pop for each element type. */
  popSpring: number;
  popBarrier: number;
  popSpikes: number;
  seen: { spring: number; barrier: number; spikes: number };
}

/** Inherent legibility of each signifier at 100% clarity (cracks are subtler than a glowing spring). */
const BASE_SIGNAL = { spring: 0.96, barrier: 0.82, spikes: 0.92 } as const;

export const affordanceConcept = definePlatformerConcept<AffordanceState>({
  id: 'affordance',
  shortName: 'Affordance',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'clarity',
      label: 'Signifier Clarity',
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
      'The room explains itself. The amber coil begs to be stepped on, the glowing cracks say "hit me", and the red teeth say "stay away" — you move with confidence, never guessing. OFF, every block is the same dead grey and the room becomes a guessing game where discovering what bounces, breaks or kills costs you a death.',
    whyItWorks:
      'An affordance is what an object lets you do; a signifier is the visual cue that tells you so. Players read shape, colour and motion in a fraction of a second: coils and upward chevrons mean "launch", cracks mean "fragile", sharp red-striped teeth mean "harm". Consistent signifiers teach the rules of the world without a tutorial, make failure feel fair (you were warned), and let designers hide nothing important. Remove them and you swap mastery for trial-and-error.',
    tryThis:
      'Toggle OFF (or hold Tab) and try to reach the far end of the room by guessing — which grey block is the spring? Then switch ON and do it in seconds: bounce over the tall pillar, smash the cracked wall (J / Z / Click, 3 hits) and hop the spikes. Drag Signifier Clarity down to 30% to feel the cues fade, and turn on X-Ray to see each cue\'s signal strength.',
    examples: ['Super Mario Bros.', 'Celeste', 'Hollow Knight', 'Portal 2', 'Uncharted'],
    promptTip:
      'Add affordance signifiers: give every interactive element a distinct, consistent visual language — springs get a coiled amber sprite with an upward chevron glow, breakable walls get glowing cracks that widen with damage, hazards get sharp red-striped teeth. Add subtle idle micro-motion (bob, pulse, glint) so they read as live, expose a clarity multiplier for tuning, and never reuse a signifier for a different behaviour.',
  },
  createState: () => ({
    popSpring: 0,
    popBarrier: 0,
    popSpikes: 0,
    seen: { spring: 0, barrier: 0, spikes: 0 },
  }),
  onTick(_dt, { state, world }) {
    const w = world.interactions;
    if (w.spring > state.seen.spring) state.popSpring = 60;
    if (w.barrier > state.seen.barrier) state.popBarrier = 60;
    if (w.spikes > state.seen.spikes) state.popSpikes = 60;
    state.seen = { ...w };
    if (state.popSpring > 0) state.popSpring -= 1;
    if (state.popBarrier > 0) state.popBarrier -= 1;
    if (state.popSpikes > 0) state.popSpikes -= 1;
  },
  renderXray(g, { params, state, world }) {
    const clarity = params.clarity / 100;
    g.font = '700 10px "JetBrains Mono", monospace';

    const callout = (
      label: string,
      color: string,
      tx: number,
      ty: number,
      ax: number,
      ay: number,
      base: number,
      pop: number
    ) => {
      const strength = Math.round(base * clarity * 100);
      const bw = Math.max(label.length * 6.4, 64) + 14;
      const bh = 32;
      const bx = Math.round(tx - bw / 2);
      const by = Math.round(ty - bh);
      // Leader line to the element
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(tx, by + bh);
      g.lineTo(ax, ay);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = color;
      g.beginPath();
      g.arc(ax, ay, 3, 0, Math.PI * 2);
      g.fill();
      // Tag
      g.fillStyle = 'rgba(5, 5, 8, 0.88)';
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      g.strokeRect(bx, by, bw, bh);
      g.fillStyle = color;
      g.fillText(label, bx + 7, by + 13);
      // Signal strength bar
      g.fillStyle = 'rgba(255, 255, 255, 0.14)';
      g.fillRect(bx + 7, by + 19, bw - 40, 6);
      g.fillStyle = strength > 0 ? color : 'rgba(255,255,255,0.14)';
      g.fillRect(bx + 7, by + 19, ((bw - 40) * strength) / 100, 6);
      g.fillStyle = '#FFFFFF';
      g.fillText(`${strength}%`, bx + bw - 28, by + 26);
      if (pop > 0) {
        g.globalAlpha = Math.min(1, pop / 20);
        g.fillStyle = '#34D399';
        g.fillText('✓ DISCOVERED', bx, by - 5 - (60 - pop) * 0.15);
        g.globalAlpha = 1;
      }
    };

    for (const pl of world.platforms) {
      if (pl.role === 'spring') {
        callout('BOUNCE ↑', '#F59E0B', pl.x + pl.w / 2, pl.y - 52, pl.x + pl.w / 2, pl.y + 2, BASE_SIGNAL.spring, state.popSpring);
      } else if (pl.role === 'barrier') {
        const bx = pl.x >= 0 ? pl.x : (pl.homeX ?? 0);
        callout(
          'BREAK [J]',
          '#FF8A3D',
          bx + pl.w / 2,
          pl.y - 26,
          bx + pl.w / 2,
          pl.y + 8,
          BASE_SIGNAL.barrier,
          state.popBarrier
        );
      }
    }
    for (const dz of world.dangerZones) {
      if (dz.role !== 'spikes') continue;
      callout('HAZARD !', '#FF3366', dz.x + dz.w / 2, dz.y - 36, dz.x + dz.w / 2, dz.y + 2, BASE_SIGNAL.spikes, state.popSpikes);
    }
  },
  getReadout({ params, world }) {
    const w = world.interactions;
    const discovered = (w.spring > 0 ? 1 : 0) + (w.barrier > 0 ? 1 : 0) + (w.spikes > 0 ? 1 : 0);
    const active = params.clarity >= 5 ? 3 : 0;
    return `SIGNIFIERS ${active}/3 · DISCOVERED ${discovered}/3 · CLARITY ${Math.round(params.clarity)}%`;
  },
});
