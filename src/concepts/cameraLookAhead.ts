import { definePlatformerConcept } from '../stages/platformer/api';

interface LookAheadState {
  currentOffsetX: number;
  targetOffsetX: number;
  lookDir: 1 | -1;
}

export const cameraLookAheadConcept = definePlatformerConcept<LookAheadState>({
  id: 'camera-lead-look-ahead',
  shortName: 'Look-Ahead',
  category: 'game-feel',
  color: '#6366F1',
  stage: 'platformer',
  params: [
    {
      id: 'distance',
      label: 'Lead Dist',
      min: 0,
      max: 180,
      step: 10,
      defaultValue: 110,
      unit: 'px',
      detents: [70, 110, 150],
    },
    {
      id: 'smoothing',
      label: 'Damping',
      min: 1.0,
      max: 8.0,
      step: 0.5,
      defaultValue: 3.0,
      unit: '×',
      detents: [2, 3, 5],
    },
  ],
  explainer: {
    whatYouFeel:
      'The camera smoothly pans ahead of the direction you are running so you always see upcoming obstacles and ledges.',
    whyItWorks:
      'Centering the player wastes 50% of the screen on what you just passed. Leading the camera gives players reaction time — and holding the lead steady when you stop prevents the camera from creeping back and feeling floaty.',
    tryThis:
      'Sprint right down the hurdle track, then flip direction. Turn on A/B Twin to see how much earlier you spot incoming hurdles compared to a locked-center camera!',
    examples: ['Super Mario World', 'Ori and the Blind Forest', 'Dead Cells'],
    promptTip:
      'Add damped camera look-ahead: offset the camera target ~110px in the player’s committed movement direction, hold it steady when stopped (no snap-back), and interpolate smoothly with exponential decay (1 - exp(-k * dt)).',
  },
  createState: () => ({
    currentOffsetX: 0,
    targetOffsetX: 0,
    lookDir: 1,
  }),
  onTick(dt, { params, state, world }) {
    const p = world.player;
    // Only flip camera lead once player commits to moving in that direction,
    // and hold steady when stopped so the world never creeps backwards!
    if (p.vx > 60) state.lookDir = 1;
    else if (p.vx < -60) state.lookDir = -1;

    state.targetOffsetX = state.lookDir * params.distance;
    const alpha = 1 - Math.exp(-params.smoothing * dt);
    state.currentOffsetX += (state.targetOffsetX - state.currentOffsetX) * alpha;
  },
  pipelines: {
    cameraOffset(offset, { state }) {
      return {
        x: offset.x + state.currentOffsetX,
        y: offset.y,
        angle: offset.angle,
      };
    },
  },
  renderXray(g, { state, world }) {
    const p = world.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const tx = px + state.currentOffsetX;

    g.strokeStyle = '#6366F1';
    g.lineWidth = 2;
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(tx, py);
    g.stroke();
    g.setLineDash([]);

    // Camera target reticle
    g.beginPath();
    g.arc(tx, py, 8, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(tx - 13, py);
    g.lineTo(tx + 13, py);
    g.moveTo(tx, py - 13);
    g.lineTo(tx, py + 13);
    g.stroke();

    g.fillStyle = '#818CF8';
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillText(`LEAD ${Math.round(state.currentOffsetX)}px`, tx - 28, py - 16);
  },
  getReadout({ state }) {
    const sign = state.currentOffsetX >= 0 ? '+' : '';
    return `${sign}${Math.round(state.currentOffsetX)}px`;
  },
});
