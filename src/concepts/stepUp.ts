import { definePlatformerConcept, type Platform } from '../stages/platformer/api';

type ProbeStatus = 'IDLE' | 'CLEAR' | 'TOO TALL' | 'NO CLEARANCE';

interface StepState {
  steps: number;
  lastRise: number;
  maxRise: number;
  flash: number;
  flashX: number;
  flashY: number;
  probe: ProbeStatus;
  probeRise: number;
}

const FLOOR_PROBE = 120; // ignore anything taller than this when probing / color-coding

/** Highest solid surface (smallest y) at world x, optionally ignoring one platform. */
function surfaceYAt(plats: Platform[], x: number, ignore?: Platform): number | null {
  let best: number | null = null;
  for (const o of plats) {
    if (o === ignore || o.kind === 'ledge') continue;
    if (x >= o.x && x <= o.x + o.w && (best === null || o.y < best)) best = o.y;
  }
  return best;
}

export const stepUpConcept = definePlatformerConcept<StepState>({
  id: 'step-up-step-offset',
  shortName: 'Step-Up',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'maxStep',
      label: 'Max Step Height',
      min: 4,
      max: 20,
      step: 1,
      defaultValue: 12,
      unit: 'px',
      detents: [8, 12, 16],
      format: (v) => `${Math.round(v)}px`,
    },
  ],
  explainer: {
    whatYouFeel:
      'You sprint down the course and low curbs and stairs simply melt under your feet — no hop, no hitch, no lost speed. OFF, even a 4px lip stops you dead and forces an awkward jump for every tiny bump in the floor.',
    whyItWorks:
      'A character that cannot walk over what a person would barely notice feels broken. Step offset lets grounded horizontal motion climb any obstacle up to maxStepHeight, provided the space above it is clear: probe forward, check clearance, lift the feet onto the obstacle and keep the velocity. The height cap is essential — tall walls must still block, or collision stops meaning anything.',
    tryThis:
      'Hold → and run the whole course without touching Jump. At 12px the 4–12px curbs and the 9px stairs glide, but the 14px curb stops you — drag Max Step to 14+ and it opens up. Even at 20px the 44px wall still blocks (jump it). Toggle OFF (or hold Tab) and try the first 4px curb.',
    examples: ['Quake / Source engines', 'Unreal CharacterMovement', 'Minecraft', 'Zelda: Breath of the Wild'],
    promptTip:
      'Add step-up (step offset): when grounded and horizontal movement hits an obstacle whose top is ≤ maxStepHeight above the feet and the box above it is clear, move the character up onto it (smooth the visual offset over ~100ms) and keep full horizontal speed. Obstacles taller than maxStepHeight must still block.',
  },
  createState: () => ({
    steps: 0,
    lastRise: 0,
    maxRise: 0,
    flash: 0,
    flashX: 0,
    flashY: 0,
    probe: 'IDLE',
    probeRise: 0,
  }),
  onTick(dt, { params, state, world }) {
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);

    // Live probe: what is directly in front of the feet right now?
    const p = world.player;
    const feet = p.y + p.h;
    const aheadX = p.facing === 1 ? p.x + p.w + 3 : p.x - 3;
    let rise = 0;
    for (const o of world.platforms) {
      if (o.kind === 'ledge' || o.x < 0) continue;
      if (aheadX >= o.x && aheadX <= o.x + o.w && o.y < feet - 0.5 && o.y + o.h > feet - 0.5) {
        rise = Math.max(rise, feet - o.y);
      }
    }
    state.probeRise = rise;
    if (!p.grounded || rise <= 0) {
      state.probe = 'IDLE';
    } else if (rise > params.maxStep) {
      state.probe = 'TOO TALL';
    } else {
      // Clearance: a player-sized box sitting on top of the obstacle must be free
      let free = true;
      for (const o of world.platforms) {
        if (o.kind === 'ledge') continue;
        if (
          aheadX >= o.x - p.w &&
          aheadX <= o.x + o.w + p.w &&
          p.x + p.w + 3 > o.x &&
          p.x - 3 < o.x + o.w &&
          feet - rise - p.h < o.y + o.h &&
          feet - rise > o.y &&
          o.y < feet - rise - 0.5
        ) {
          free = false;
        }
      }
      state.probe = free ? 'CLEAR' : 'NO CLEARANCE';
    }
  },
  onEvent(event, payload, { state }) {
    if (event !== 'steppedUp') return;
    const p = payload as { rise: number; x: number; y: number };
    state.steps += 1;
    state.lastRise = p.rise;
    state.maxRise = Math.max(state.maxRise, p.rise);
    state.flash = 0.7;
    state.flashX = p.x;
    state.flashY = p.y;
  },
  pipelines: {
    stepHeight(px, { params }) {
      return Math.max(px, params.maxStep);
    },
  },
  renderXray(g, { params, state, world }) {
    const maxStep = params.maxStep;
    const plats = world.platforms;
    g.font = '700 10px "JetBrains Mono", monospace';

    // Color-code every obstacle face the player could walk into: green = steppable, red = too tall
    for (const plat of plats) {
      if (plat.kind !== 'solid' || plat.x < 0 || plat.w >= 2000) continue;
      const faces: { side: -1 | 1; rise: number }[] = [];
      const leftSurf = surfaceYAt(plats, plat.x - 2, plat);
      const rightSurf = surfaceYAt(plats, plat.x + plat.w + 2, plat);
      if (leftSurf !== null && leftSurf - plat.y > 0 && leftSurf - plat.y <= FLOOR_PROBE) {
        faces.push({ side: -1, rise: leftSurf - plat.y });
      }
      if (rightSurf !== null && rightSurf - plat.y > 0 && rightSurf - plat.y <= FLOOR_PROBE) {
        faces.push({ side: 1, rise: rightSurf - plat.y });
      }
      for (const f of faces) {
        const ok = f.rise <= maxStep;
        const col = ok ? '#34D399' : '#FF3366';
        g.fillStyle = ok ? 'rgba(52, 211, 153, 0.35)' : 'rgba(255, 51, 102, 0.35)';
        const fx = f.side === -1 ? plat.x - 5 : plat.x + plat.w;
        g.fillRect(fx, plat.y, 5, f.rise);
        g.strokeStyle = col;
        g.lineWidth = 1.5;
        g.strokeRect(fx, plat.y, 5, f.rise);
        // Highlight the top edge
        g.fillStyle = col;
        g.fillRect(plat.x, plat.y - 2, plat.w, 2);
        // Height tag, only on the face the label won't collide with a neighbour
        const lx = f.side === -1 ? plat.x - 4 : plat.x + plat.w - 24;
        g.fillText(`${f.rise.toFixed(0)}${ok ? '✓' : '✗'}`, lx, plat.y - 6 - (f.side === 1 && faces.length > 1 ? 10 : 0));
      }
    }

    // Step probe: forward foot-box (what gets lifted) + clearance box above it
    const p = world.player;
    const feet = p.y + p.h;
    const dir = p.facing;
    const probeW = 14;
    const px = dir === 1 ? p.x + p.w : p.x - probeW;
    const status = state.probe;
    const tone =
      status === 'CLEAR' ? '#34D399' : status === 'IDLE' ? '#38D9E8' : '#FF3366';
    g.fillStyle = status === 'IDLE' ? 'rgba(56, 217, 232, 0.22)' : tone + '55';
    g.fillRect(px, feet - maxStep, probeW, maxStep);
    g.strokeStyle = tone;
    g.lineWidth = 2;
    g.strokeRect(px, feet - maxStep, probeW, maxStep);
    g.setLineDash([4, 3]);
    g.lineWidth = 1.5;
    g.strokeRect(dir === 1 ? p.x + 3 : p.x - 3, feet - maxStep - p.h, p.w, p.h);
    g.setLineDash([]);
    g.fillStyle = tone;
    g.fillText(
      status === 'IDLE' ? `MAX ${Math.round(maxStep)}px` : `${status} · ${state.probeRise.toFixed(0)}px`,
      p.x - 8,
      feet - maxStep - p.h - 6
    );

    if (state.flash > 0) {
      g.globalAlpha = Math.min(1, state.flash * 2);
      g.fillStyle = '#34D399';
      g.fillText(`STEP +${state.lastRise.toFixed(0)}px`, state.flashX - 22, state.flashY - p.h - 14 - (0.7 - state.flash) * 18);
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, params }) {
    return `STEPS ${state.steps} · MAX STEP ${Math.round(params.maxStep)}px · TALLEST ${state.maxRise.toFixed(0)}px · PROBE ${state.probe}`;
  },
});
