import type { UiNetConceptModule } from '../../stages/uinet/types';

export const BUILT_UINET_CONCEPTS: UiNetConceptModule[] = [
  {
    id: 'client-side-prediction',
    shortName: 'Client Prediction',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'latency',
        label: 'Ping (RTT)',
        min: 0,
        max: 400,
        step: 20,
        defaultValue: 180,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'Your character responds instantly to keypresses even on a 180ms+ connection instead of feeling like you are steering through mud.',
      whyItWorks:
        'Instead of waiting a full round-trip for the authoritative server to confirm movement, the client simulates your inputs immediately and quietly reconciles any tiny mismatch when the server snapshot arrives.',
      tryThis:
        'Move the ship with WASD / Arrows at 180ms Ping. Toggle Client Prediction OFF to feel raw round-trip lag, then toggle it ON and watch the ghosted server position trail behind in X-Ray mode.',
      examples: ['QuakeWorld', 'Counter-Strike', 'Rocket League', 'Overwatch'],
      promptTip:
        'Implement client-side prediction with server reconciliation: apply local player inputs immediately with sequence numbers, send inputs to the authoritative server, and replay unacknowledged inputs when server state arrives.',
    },
  },
  {
    id: 'entity-interpolation',
    shortName: 'Entity Interpolation',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'tickRate',
        label: 'Server Tick',
        min: 2,
        max: 20,
        step: 1,
        defaultValue: 6,
        unit: 'Hz',
      },
    ],
    explainer: {
      whatYouFeel:
        'Other players glide smoothly across the screen at 60fps even when the server only broadcasts position updates 6 times per second.',
      whyItWorks:
        'Servers send discrete snapshots to save bandwidth. By rendering remote entities slightly in the past (1–2 ticks behind) and smoothly lerping between the two most recent snapshots, choppy teleports become fluid motion.',
      tryThis:
        'Drop Server Tick down to 4–6Hz and toggle Entity Interpolation OFF to see raw teleport stuttering. Flip it ON and enable X-Ray to see the discrete server snapshots being bridged.',
      examples: ['Source Engine (TF2 / CS)', 'Valorant', 'Fortnite'],
      promptTip:
        'Add entity interpolation for remote players: buffer timestamped server snapshots, render remote entities at (now - interpolationDelay), and linearly interpolate position/rotation between surrounding snapshots.',
    },
  },
  {
    id: 'optimistic-ui',
    shortName: 'Optimistic UI',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'latency',
        label: 'Server Delay',
        min: 100,
        max: 1200,
        step: 100,
        defaultValue: 600,
        unit: 'ms',
      },
      {
        id: 'failRate',
        label: 'Fail Chance',
        min: 0,
        max: 50,
        step: 10,
        defaultValue: 20,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'Buying an item, claiming loot, or equipping gear feels instantaneous — even when the backend server takes 600ms to confirm.',
      whyItWorks:
        'Assuming success for the 99% case eliminates perceived latency. If the server eventually rejects the request, the UI cleanly rolls back the state and explains why.',
      tryThis:
        'Click the Buy / Claim buttons with Optimistic UI OFF (watch everything freeze on spinners), then switch it ON and click rapidly. Crank Fail Chance up to watch automatic rollback in action!',
      examples: ['Destiny 2 Inventory', 'Hearthstone Collection', 'Modern live-service lobbies'],
      promptTip:
        'Use optimistic UI updates for player actions: immediately apply the expected state change with a subtle pending indicator, and automatically roll back with an error toast if the server rejects the mutation.',
    },
  },
  {
    id: 'fitts-s-law',
    shortName: 'Fitts’s Law',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'targetSize',
        label: 'Target Size',
        min: 20,
        max: 84,
        step: 4,
        defaultValue: 64,
        unit: 'px',
      },
    ],
    explainer: {
      whatYouFeel:
        'Larger, closer buttons feel effortless and snappy to hit; tiny, far-apart buttons make you slow down and miss.',
      whyItWorks:
        'Fitts’s Law models acquisition time as T = a + b · log₂(2D / W). Doubling a button’s hit area (or pinning it to a screen edge) dramatically cuts misclicks and aiming fatigue.',
      tryThis:
        'Click the glowing target 5 times with Fitts’s Law ON (large ergonomic hitboxes), then flip it OFF (tiny cramped 20px buttons) and compare your average hit time in milliseconds!',
      examples: ['Minecraft / League hotbars', 'Overwatch hero select', 'RTS minimap corners'],
      promptTip:
        'Apply Fitts’s Law to frequent HUD actions: size primary clickable targets generously (48–64px+), keep high-frequency buttons close to the cursor’s natural resting zone, or pin them to screen edges.',
    },
  },
  {
    id: 'hick-s-law',
    shortName: 'Hick’s Law',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'choices',
        label: 'Cluttered Count',
        min: 8,
        max: 24,
        step: 4,
        defaultValue: 16,
        unit: 'opts',
      },
    ],
    explainer: {
      whatYouFeel:
        'Picking the right ability from 4 clear options feels instant; scanning a wall of 16+ buttons makes your brain stall.',
      whyItWorks:
        'Decision time grows logarithmically with the number of choices: T = b · log₂(N + 1). Chunking menus into 3–5 clear options (or progressive disclosure) keeps combat and menus snappy.',
      tryThis:
        'Click the prompted ability as fast as you can! Compare Hick’s Law ON (focused 4-slot bar) vs. OFF (cluttered 16-slot grid) and watch your real reaction time jump.',
      examples: ['Persona 5 combat menu', 'Mass Effect radial wheel', 'Hades 3-boon choices'],
      promptTip:
        'Apply Hick’s Law to player choices: limit simultaneous combat/upgrade options to 3–4 clearly distinct items and group secondary actions into progressive sub-menus.',
    },
  },
];

export const BUILT_UINET_MAP = new Map<string, UiNetConceptModule>(
  BUILT_UINET_CONCEPTS.map((c) => [c.id, c])
);
