import { definePlatformerConcept, type Platform } from '../stages/platformer/api';

interface CornerState {
  nudges: number;
  bonks: number;
  flash: number;
  flashKind: 'nudge' | 'bonk';
  flashX: number;
  flashY: number;
  lastDx: number;
}

/** True when nothing else touches the corner, i.e. it is a real open edge (not a wall or adjoining slab). */
function isOpenCorner(plats: Platform[], self: Platform, cornerX: number, side: -1 | 1): boolean {
  const probeX = cornerX + side * 2;
  const probeY = self.y + self.h / 2;
  for (const o of plats) {
    if (o === self || o.kind === 'ledge') continue;
    if (probeX >= o.x && probeX <= o.x + o.w && probeY >= o.y && probeY <= o.y + o.h) return false;
  }
  return true;
}

export const cornerCorrectionConcept = definePlatformerConcept<CornerState>({
  id: 'corner-correction',
  shortName: 'Corner Correction',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'margin',
      label: 'Corner Margin',
      min: 0,
      max: 20,
      step: 1,
      defaultValue: 8,
      unit: 'px',
      detents: [4, 8, 12],
    },
  ],
  explainer: {
    whatYouFeel:
      'Jumping up into a narrow gap and clipping the edge with your head slides you around the corner instead of stopping dead — you almost never feel the pixel-perfect alignment the collision box secretly demanded.',
    whyItWorks:
      'Hitboxes are stricter than perception. If the head overlaps an overhead edge by only a few pixels while rising, nudging X to the open side and keeping upward velocity delivers the jump the player meant to make, with no bonk and no lost momentum.',
    tryThis:
      'Climb both chimneys by jumping up through the 36px gaps (you are 28px wide). Flip the switch OFF (or hold Tab) and you must line up within 8px or you bonk; drag the margin up to feel it get easier.',
    examples: ['Celeste', 'Super Meat Boy', 'Hollow Knight'],
    promptTip:
      'Add corner correction: when moving upward and the head overlaps a ceiling by ≤ 6–8px at its left or right edge, shift the player horizontally past the corner (if the shifted box is free) instead of zeroing vertical velocity.',
  },
  createState: () => ({
    nudges: 0,
    bonks: 0,
    flash: 0,
    flashKind: 'nudge',
    flashX: 0,
    flashY: 0,
    lastDx: 0,
  }),
  onTick(dt, { state }) {
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
  },
  onEvent(event, payload, { state }) {
    if (event === 'cornerNudged') {
      const p = payload as { dx: number; x: number; y: number };
      state.nudges += 1;
      state.lastDx = p.dx;
      state.flash = 0.8;
      state.flashKind = 'nudge';
      state.flashX = p.x;
      state.flashY = p.y;
    } else if (event === 'bonked') {
      const p = payload as { x: number; y: number };
      state.bonks += 1;
      state.flash = 0.8;
      state.flashKind = 'bonk';
      state.flashX = p.x;
      state.flashY = p.y;
    }
  },
  pipelines: {
    cornerMargin(px, { params }) {
      return Math.max(px, params.margin);
    },
  },
  renderXray(g, { params, state, world }) {
    const n = params.margin;
    const plats = world.platforms;

    // Forgiveness strips along the underside of every open overhead corner
    for (const plat of plats) {
      if (plat.kind !== 'solid' || plat.x < 0 || plat.y + plat.h >= 400) continue;
      const bottom = plat.y + plat.h;
      g.fillStyle = 'rgba(56, 217, 232, 0.35)';
      g.strokeStyle = '#38D9E8';
      g.lineWidth = 1.5;
      if (n > 0 && isOpenCorner(plats, plat, plat.x, -1)) {
        g.fillRect(plat.x, bottom - 4, n, 10);
        g.strokeRect(plat.x, bottom - 4, n, 10);
      }
      if (n > 0 && isOpenCorner(plats, plat, plat.x + plat.w, 1)) {
        g.fillRect(plat.x + plat.w - n, bottom - 4, n, 10);
        g.strokeRect(plat.x + plat.w - n, bottom - 4, n, 10);
      }
    }

    if (state.flash > 0) {
      g.globalAlpha = Math.min(1, state.flash * 1.8);
      g.font = '700 11px "JetBrains Mono", monospace';
      if (state.flashKind === 'nudge') {
        g.fillStyle = '#34D399';
        g.fillText(
          `NUDGE ${state.lastDx > 0 ? '+' : ''}${state.lastDx.toFixed(1)}px`,
          state.flashX - 30,
          state.flashY - 10
        );
      } else {
        g.fillStyle = '#E85D3F';
        g.fillText('BONK!', state.flashX - 16, state.flashY + 54);
      }
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, params }) {
    return `NUDGES ${state.nudges} · BONKS ${state.bonks} · MARGIN ${Math.round(params.margin)}px`;
  },
});
