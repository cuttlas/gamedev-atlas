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
  {
    id: 'debounce-throttle',
    shortName: 'Debounce & Throttle',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'delay',
        label: 'Delay',
        min: 50,
        max: 600,
        step: 50,
        defaultValue: 300,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'Sweeping the mouse or mashing Fire produces dozens of events per second, yet the guarded handler runs only a handful of times — the server load meter stays calm instead of redlining.',
      whyItWorks:
        'Debounce waits for a quiet gap of `delay` ms after the last event before firing once (ideal for search boxes and resize). Throttle guarantees at most one call per `delay` ms with a leading and trailing edge (ideal for scroll, aim updates and spam-clicks). Both cut redundant work without losing the final value.',
      tryThis:
        'Sweep the mouse across the pad with Raw (OFF) and watch the call bars carpet the timeline and overload the server. Flip ON, switch between Debounce and Throttle, mash Fire, and drag Delay from 50ms to 600ms. Enable X-Ray to see the silence window and cooldown brackets.',
      examples: ['Search-as-you-type boxes', 'Window resize & scroll handlers', 'Fire-rate and ability spam limits', 'Telemetry & autosave batching'],
      promptTip:
        'Wrap high-frequency handlers: debounce text search and autosave (trailing edge, 250–400ms), throttle pointer-move, scroll and spam-prone buttons (leading + trailing edge, ~100ms), and always flush the pending call on unmount.',
    },
  },
  {
    id: 'progressive-disclosure',
    shortName: 'Progressive Disclosure',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'controls',
        label: 'Wall Size',
        min: 12,
        max: 28,
        step: 4,
        defaultValue: 20,
        unit: 'ctrls',
      },
    ],
    explainer: {
      whatYouFeel:
        'The settings screen with three clear choices feels calm and inviting; the 20-control wall of jargon makes you hunt line by line for one setting.',
      whyItWorks:
        'Show the few choices nearly everyone needs up front and tuck the long tail behind an explicit, grouped “Advanced” drawer. You trade one deliberate click for a huge cut in visual search cost (Hick’s Law) and cognitive load.',
      tryThis:
        'Press START and find Shadow Quality to switch it to LOW — first with Progressive Disclosure OFF (the wall), then ON (open Advanced → Graphics). Compare your times, then raise Wall Size and enable X-Ray to see usage heat per control.',
      examples: ['Overwatch / Valorant settings tabs', 'Skyrim character creation', 'Steam launch options', 'Dark Souls difficulty-free design'],
      promptTip:
        'Apply progressive disclosure: surface the 3 most-used controls, hide the long tail behind a labelled Advanced drawer organised into short categories, and remember the open/closed state between sessions.',
    },
  },
  {
    id: 'skeleton-screens-placeholders',
    shortName: 'Skeleton Screens',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'latency',
        label: 'Server Delay',
        min: 300,
        max: 2500,
        step: 100,
        defaultValue: 1200,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'With skeletons the lobby appears to be there instantly and fills in place; without them you stare at a blank flash, then content pops in and shoves everything below it around.',
      whyItWorks:
        'A skeleton reserves the exact final dimensions of every block and shimmers to signal progress, so the structure paints at 0ms and data swaps in with zero layout shift (CLS 0.00). Without it, each late-arriving block changes the document height and pushes buttons out from under your cursor.',
      tryThis:
        'Hit Reload Data with Skeleton Screens OFF and watch the Ready button jump as avatar and stat blocks pop in — note the CLS score. Flip ON and reload: same data, zero shift. Raise Server Delay to 2500ms to feel the gap.',
      examples: ['Steam library & store pages', 'Xbox / PlayStation dashboards', 'Discord server loading', 'Twitch channel grid'],
      promptTip:
        'Render skeleton placeholders with the same fixed dimensions as the loaded content (explicit heights, aspect-ratio boxes), shimmer them with a subtle gradient, and swap data in place so nothing reflows.',
    },
  },
  {
    id: 'lag-compensation-rewind',
    shortName: 'Lag Compensation',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'ping',
        label: 'Ping (RTT)',
        min: 40,
        max: 360,
        step: 20,
        defaultValue: 200,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'You put the crosshair on the drone, click, and it counts — even at 200ms ping. With compensation off, shots that were dead on target on your screen come back as server misses.',
      whyItWorks:
        'The target you see is already RTT/2 old, and your shot needs another RTT/2 to reach the server — by then the target has moved on. The server keeps a short history of every hitbox and, when your shot arrives, rewinds targets to the exact moment you fired before running the hit test (RTT/2 of packet flight + RTT/2 of snapshot age).',
      tryThis:
        'Set Ping to ~240ms and click the moving drone with Lag Compensation OFF — count the "SERVER SAYS MISS" verdicts. Flip it ON and repeat. Enable X-Ray to see the amber server-now hitbox versus the cyan rewound hitbox the server actually tested.',
      examples: ['Counter-Strike (Source lag comp)', 'Valorant', 'Overwatch', 'Team Fortress 2'],
      promptTip:
        'Implement server-side lag compensation: store a ~1s ring buffer of timestamped hitbox transforms per player, and when a hitscan shot arrives rewind all targets to (arrivalTime − clientLatency − interpDelay) before the ray test, capping rewind at ~200ms.',
    },
  },
  {
    id: 'rollback-netcode',
    shortName: 'Rollback Netcode',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'ping',
        label: 'Ping (RTT)',
        min: 40,
        max: 240,
        step: 20,
        defaultValue: 140,
        unit: 'ms',
      },
      {
        id: 'inputDelay',
        label: 'Input Delay',
        min: 0,
        max: 6,
        step: 1,
        defaultValue: 0,
        unit: 'frames',
      },
    ],
    explainer: {
      whatYouFeel:
        'Your ship answers the very frame you press a key, even at 140ms ping. Delay-based netcode makes every press feel like steering through syrup and hitches whenever a packet runs late.',
      whyItWorks:
        'Lockstep refuses to advance until the remote input for the frame arrives. Rollback simulates immediately, guesses the remote input (repeat last), saves a snapshot every frame, and when the real input contradicts the guess it restores the old snapshot and re-simulates the missed frames in a single tick.',
      tryThis:
        'Leave Ping at 140ms and watch INPUT LAG with Rollback OFF, then ON. Raise Input Delay to trade a few frames of local lag for shallower rollbacks. Enable X-Ray to see amber predicted frames, red re-simulated frames and the pre-rollback ghost of the remote ship.',
      examples: ['GGPO / Street Fighter III 3rd Strike Online', 'Guilty Gear Strive', 'Mortal Kombat 11', 'Skullgirls'],
      promptTip:
        'Build the game as a deterministic fixed-timestep function of (state, inputs). Snapshot state each frame, predict missing remote inputs by repeating the last one, and on a misprediction restore the snapshot and re-run frames up to the present, capping the prediction window at ~8–12 frames.',
    },
  },
  {
    id: 'rubber-banding-network',
    shortName: 'Network Rubber-Banding',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'loss',
        label: 'Packet Loss',
        min: 0,
        max: 50,
        step: 5,
        defaultValue: 25,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'On a lossy connection your ship either gets yanked backwards in sudden jolts (the classic rubber-band) or has its mistakes quietly melted away over a quarter of a second without you noticing.',
      whyItWorks:
        'When input or snapshot packets drop, the server never simulated part of your movement, so its authoritative position diverges from your prediction. Snapping to the corrected position teleports you. Instead, keep rendering where you were and decay the error offset exponentially: offset ← offset · e^(−k·dt).',
      tryThis:
        'Keep Packet Loss at 25% and watch the arena with Smoothing OFF — the trail turns red at every snap. Switch it ON and compare; drag Loss to 50% and to 0%. Enable X-Ray to see the amber server truth and the packets dying on the wire.',
      examples: ['Rocket League', 'Fortnite', 'Valorant', 'World of Warcraft movement'],
      promptTip:
        'On each server snapshot, replay unacknowledged inputs on top of the authoritative state, then keep the old visual position as a decaying error offset (offset *= exp(-k * dt), k ≈ 8–12) and only hard-snap when the error exceeds a teleport threshold.',
    },
  },
  {
    id: 'perceived-latency',
    shortName: 'Perceived Latency',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'latency',
        label: 'Server Latency',
        min: 200,
        max: 1200,
        step: 50,
        defaultValue: 650,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'The exact same 650ms server call feels broken and frozen when the button just sits there, yet feels snappy and alive when the press acknowledges instantly and a progress animation carries you through the wait.',
      whyItWorks:
        'Perceived wait is not wall-clock time. Feedback inside ~100ms reads as direct manipulation, and anything under the Doherty Threshold (~400ms) keeps flow unbroken. Instant press acknowledgement plus anticipation animation resets the user’s sense of "did it work?" and fills the wait with meaningful motion, so identical latency is judged far shorter.',
      tryThis:
        'Click Craft Gear with Perceived Latency OFF and watch the dead button for 650ms. Flip it ON and click again — the Wall-Clock timer reads the same, but Time to First Feedback drops from the full latency to under 16ms. Enable X-Ray to see the 100ms and 400ms lines on the timeline.',
      examples: ['Destiny 2 gear transmog', 'Genshin Impact crafting', 'Hearthstone pack opening', 'Steam purchase buttons'],
      promptTip:
        'Acknowledge every press within one frame (pressed state, sound, haptic), show determinate or anticipatory progress for waits over ~100ms, and transition optimistically so the user is never staring at an unchanged screen while the network works.',
    },
  },
  {
    id: 'prefetching',
    shortName: 'Prefetching',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'delay',
        label: 'Network Delay',
        min: 150,
        max: 900,
        step: 50,
        defaultValue: 450,
        unit: 'ms',
      },
      {
        id: 'intent',
        label: 'Hover Intent',
        min: 0,
        max: 250,
        step: 10,
        defaultValue: 80,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'Opening a quest card feels instant because its heavy details were already fetched while your cursor was still on the way — with prefetch OFF every open stalls behind a spinner.',
      whyItWorks:
        'Hover and focus are strong intent signals: the pointer typically rests on a target 100–300ms before the click. Starting the fetch then hides that head start inside the user’s own motion, leaving only the remaining in-flight time (or zero on a cache hit). A short intent delay filters out accidental fly-over hovers that would waste bandwidth.',
      tryThis:
        'With Prefetching OFF, open three cards and feel the spinner each time. Flip ON, hover a card for ~½ second, then click it for a 0ms open. Click mid-flight to pay only the remaining ms, then Clear Cache to re-test. Raise Hover Intent to see fly-overs stop wasting fetches.',
      examples: ['Next.js <Link> prefetch', 'Steam store hover previews', 'Wowhead tooltips', 'Epic Games launcher'],
      promptTip:
        'Start fetching on hover/focus after a 50–100ms intent delay, store in-flight promises in a cache keyed by resource so a click joins the existing request, cancel or deprioritise fly-overs, and track wasted-prefetch ratio to tune aggressiveness.',
    },
  },
  {
    id: 'visual-hierarchy',
    shortName: 'Visual Hierarchy',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'contrast',
        label: 'Hierarchy Contrast',
        min: 0,
        max: 100,
        step: 10,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'On the structured loot-choice modal your eye lands on the primary button immediately; on the flat version every line shouts equally and you have to read your way to the action.',
      whyItWorks:
        'Size, weight, colour contrast and whitespace create ordered focal weights. A clear 3-tier typographic scale plus one high-contrast call-to-action lets the eye follow an F-pattern from heading to stats to action, cutting visual search time. Flattening all weights forces serial scanning of every element.',
      tryThis:
        'Press Start Scan Test and find the primary CTA with Visual Hierarchy OFF (flat soup), then ON. Compare the Last Find Time. Drag Hierarchy Contrast down to blend the tiers, and enable X-Ray to see numbered focal-weight badges and heat rings.',
      examples: ['Diablo loot prompts', 'Hades boon selection', 'Fortnite item shop', 'Zelda: Breath of the Wild inventory'],
      promptTip:
        'Design a 3-tier hierarchy per screen: one dominant focal CTA (largest/highest contrast), a clear heading tier, and visibly muted secondary metadata. Group related items with whitespace and keep at most one primary action per view.',
    },
  },
  {
    id: 'focus-states-controller-navigation',
    shortName: 'Focus & Nav',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'ring',
        label: 'Focus Ring',
        min: 1,
        max: 4,
        step: 1,
        defaultValue: 2,
        unit: 'px',
      },
    ],
    explainer: {
      whatYouFeel:
        'With spatial navigation each arrow press lands exactly on the neighbouring slot you expect and you always know where you are; with the broken mode you press right and end up somewhere random with no visible cursor.',
      whyItWorks:
        'Controller and keyboard users have no pointer, so a visible focus indicator is their only cursor. Spatial navigation picks the nearest focusable in the pressed direction (weighting the perpendicular offset), matching the 2D layout in the user’s head. Linear tab order ignores geometry and creates jumps and dead ends.',
      tryThis:
        'Use Arrow keys / WASD and Enter or Space (or the on-screen D-Pad) with the concept OFF — no visible focus and 1D tab order. Flip ON and navigate again. Enable X-Ray to see the neighbour graph arrows and distance calculation, and widen the Focus Ring slider.',
      examples: ['Elden Ring inventory', 'Steam Big Picture', 'Xbox & PlayStation dashboards', 'Zelda item menu'],
      promptTip:
        'Implement spatial focus navigation: on a directional press choose the candidate whose centre lies in that direction with minimal (primary distance + 2× perpendicular offset), wrap at edges optionally, and always render a high-contrast visible focus ring plus an active/pressed state.',
    },
  },
  {
    id: 'tick-rate',
    shortName: 'Tick Rate',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'hz',
        label: 'Server Tick Rate',
        min: 10,
        max: 128,
        step: 2,
        defaultValue: 64,
        unit: 'Hz',
      },
    ],
    explainer: {
      whatYouFeel:
        'At 10Hz the strafing target visibly steps forward in coarse jumps and your clicks land a beat late and behind it; at 64–128Hz the same target glides and shots register almost the instant you click.',
      whyItWorks:
        'An authoritative server only advances the world and judges shots on discrete ticks, every 1000/Hz ms (100ms at 10Hz, 15.6ms at 64Hz, 7.8ms at 128Hz). Between ticks nothing changes, so a fast target jumps speed × interval pixels at once and a click waits up to one full interval for its verdict. Higher tick rates shrink both the positional gap and the wait, at the cost of CPU and bandwidth.',
      tryThis:
        'Click the moving target with Tick Rate OFF (locked 10Hz) and watch the hit ratio and shot delay, then switch it ON and drag the slider between 10 and 128Hz. Enable X-Ray to see the amber snapshot dots and the live tick-pulse waveform.',
      examples: ['Valorant (128 tick)', 'Counter-Strike 2 sub-tick', 'Overwatch', 'Fortnite'],
      promptTip:
        'Run the authoritative simulation on a fixed tick (accumulate dt, step at 1000/tickRate ms), process queued player inputs and hit tests only inside the tick, and expose the tick rate as a tunable so you can trade CPU and bandwidth against responsiveness.',
    },
  },
  {
    id: 'extrapolation-dead-reckoning',
    shortName: 'Dead Reckoning',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'interval',
        label: 'Packet Interval',
        min: 80,
        max: 500,
        step: 20,
        defaultValue: 220,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'The remote craft keeps flowing through packet gaps and dropouts instead of freezing in place and then teleporting forward every time a packet finally lands.',
      whyItWorks:
        'Each packet carries position, velocity and acceleration. Between packets the client extrapolates p + v·dt + ½·a·dt² from the packet timestamp, so motion continues. When the next authoritative packet arrives, the difference between the old prediction and the new one is kept as an offset that decays exponentially, bleeding the error away instead of snapping.',
      tryThis:
        'Watch the craft with Dead Reckoning OFF — it freezes then jumps. Turn it ON, stretch Packet Interval to 400ms and press Trigger Packet Dropout to see prediction error grow. Enable X-Ray for the true ghost, prediction cone and correction tether.',
      examples: ['Racing games (Forza, Mario Kart)', 'Flight sims', 'Battlefield vehicles', 'Starcraft-style unit movement'],
      promptTip:
        'Include position, velocity and acceleration in each snapshot, extrapolate from the packet timestamp with a capped horizon (~1s), and on each new packet store the visual-versus-predicted difference as an offset that decays with exp(-k·dt) rather than snapping.',
    },
  },
  {
    id: 'instant-feedback',
    shortName: 'Instant Feedback',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'delay',
        label: 'Feedback Delay (OFF)',
        min: 120,
        max: 600,
        step: 20,
        defaultValue: 280,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'Every skill press visibly answers inside a single frame — the button drops, a ring bursts, the cooldown sweeps and damage numbers fly — so you never wonder whether your input registered.',
      whyItWorks:
        'Below roughly 100ms an input feels directly connected to its result, and one display frame (~16ms) is the gold standard. Stacking several cheap cues (depress, shockwave, cooldown sweep, floating numbers, a click sound) on the same frame confirms the action immediately, even before heavier gameplay results settle.',
      tryThis:
        'Press 1–4 or click skills with Instant Feedback OFF and feel the dead silence until the delayed flip, then turn it ON. Enable X-Ray to read the input-to-photon meter against the 16ms and 100ms marks, and try Rapid-Fire Combo.',
      examples: ['Diablo / Path of Exile hotbars', 'League of Legends abilities', 'Fighting-game input flashes', 'Destiny 2 ability cooldowns'],
      promptTip:
        'Acknowledge every input on the same frame: pressed state, hover state, a short shockwave or flash, an immediate cooldown sweep, floating numbers and a subtle click sound — and drive them from the input event, never from the server response.',
    },
  },
  {
    id: 'loading-masking-corridors-elevators-fades',
    shortName: 'Loading Masking',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'stream',
        label: 'Asset Stream Time',
        min: 1,
        max: 4,
        step: 0.2,
        defaultValue: 2.4,
        unit: 's',
      },
    ],
    explainer: {
      whatYouFeel:
        'Entering the vault feels like one continuous trip — a sealing airlock and descending elevator — instead of the world freezing into a black loading screen.',
      whyItWorks:
        'Streaming the next zone still takes the same wall-clock time; masking hides it inside a diegetic transition (corridor, elevator, airlock, door) that keeps motion, sound and HUD alive. The player experiences travel instead of waiting, and no immersion break occurs.',
      tryThis:
        'Walk into the airlock (or press Enter Vault Sector) with Loading Masking OFF and watch the hard cut to 0–100%, then ON. Stretch Asset Stream Time to 4s and enable X-Ray to see the same GEOMETRY / TEXTURES / NAV_MESH / AUDIO_BANK chunks streaming behind the walls.',
      examples: ['Mass Effect elevators', 'God of War (2018) corridors', 'The Last of Us squeeze gaps', 'Resident Evil door animations'],
      promptTip:
        'Begin async streaming of the next zone the moment the player commits to the transition, play an interactive airlock/elevator sequence at least as long as the expected stream, and only open the doors when every required chunk reports ready.',
    },
  },
  {
    id: 'graceful-degradation',
    shortName: 'Graceful Degrade',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'bandwidth',
        label: 'Connection Bandwidth',
        min: 0.1,
        max: 25,
        step: 0.1,
        defaultValue: 1.5,
        unit: 'Mbps',
      },
    ],
    explainer: {
      whatYouFeel:
        'When the connection tanks, the lobby simply gets plainer — the live feed becomes a pixelated preview, then a static card, then text — but you can always Ready Up and swap your loadout. Without it, the whole screen dies into a spinning error wall.',
      whyItWorks:
        'Every feature is assigned a bandwidth budget and a cheaper substitute. As measured throughput falls through each threshold the UI sheds the most expensive feature first (HD stream, then live telemetry, then the canvas preview) while the core action path costs ~0 Mbps and stays alive. A fragile design treats the rich feature as a hard dependency, so one missed threshold blocks everything.',
      tryThis:
        'Leave Graceful Degradation OFF at the default 1.5 Mbps — the panel is walled off and even Ready Up is dead. Switch it ON, drag Bandwidth from 25 down to 0.1 Mbps, and hit Simulate Outage. Enable X-Ray to see the tier ladder and the feature-shedding checklist.',
      examples: ['Fortnite / Apex lobbies on weak Wi-Fi', 'Steam Deck offline mode', 'Destiny 2 Director fallback', 'Twitch low-bandwidth player'],
      promptTip:
        'Define capability tiers keyed to measured bandwidth (e.g. HD stream > 8 Mbps, low-res canvas > 2.5, static card > 0.6, text queue below), shed the most expensive feature first with hysteresis, and keep core actions like Ready Up and loadout selection independent of every network-dependent widget.',
    },
  },
  {
    id: 'progressive-enhancement',
    shortName: 'Prog Enhance',
    category: 'responsiveness',
    color: '#84CC16',
    stage: 'ui-net',
    params: [
      {
        id: 'speed',
        label: 'Load Speed',
        min: 0.5,
        max: 4,
        step: 0.5,
        defaultValue: 1,
        unit: '×',
      },
      {
        id: 'tierCap',
        label: 'Tier Cap',
        min: 0,
        max: 2,
        step: 1,
        defaultValue: 2,
        unit: '',
        detents: [0, 1, 2],
        format: (v: number) => (v < 0.5 ? 'T0 Core' : v < 1.5 ? 'T1 Styled+Filter' : 'T2 Live Ping'),
      },
    ],
    explainer: {
      whatYouFeel:
        'The server list is usable the instant the page appears — you can already click Join Match — then search and sort quietly appear, then live ping sparklines fade in, all without anything you did being reset.',
      whyItWorks:
        'Layer the experience: a server-rendered core that works with zero JavaScript, an interactive layer that upgrades it in place when its script lands, and a rich telemetry layer on top when the heavy bundle finally arrives. Time-to-interactive equals the core\'s arrival (0 ms) instead of the slowest bundle. An all-or-nothing SPA shows a blank skeleton until every script finishes.',
      tryThis:
        'Press Reload App with Progressive Enhancement OFF and try to click anything while the skeleton shimmers. Turn it ON, Reload again, and click Join Match immediately — then type in the search box the moment it appears. Slow the Load Speed to 0.5× and open X-Ray to compare TTI.',
      examples: ['Steam Store pages', 'Battle.net launcher news feed', 'Wikipedia-style server-rendered pages', 'GOG Galaxy library'],
      promptTip:
        'Ship the server list as plain server-rendered HTML with working Join links, then hydrate search/sort in place from a small script and lazy-load the charting bundle — preserve selection and typed input across each upgrade and never gate the core action on the heaviest script.',
    },
  },
  {
    id: 'gestalt-principles',
    shortName: 'Gestalt UI',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'grouping',
        label: 'Grouping Strength',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'The HUD stops being sixteen identical tiles and reads as four clear families — vitals, weapon, buffs, quest — so a Shield buff or Low Ammo warning jumps out in a glance instead of a hunt.',
      whyItWorks:
        'The brain groups by Proximity (close things belong together), Similarity (shared color and glyph), Common Region (an enclosing border) and Figure-Ground (an element that pops from its backdrop). Tight gaps inside groups and wide gaps between them, consistent color per family, a crisp container and a high-contrast danger state turn 16 items into 4 chunks.',
      tryThis:
        'Hit Start Scan with Gestalt OFF and find Shield Buff and Low Ammo in the uniform gray grid, then switch it ON and repeat. Drag Grouping Strength from 100% down to 0% and watch the spacing ratio collapse. Enable X-Ray to see each Gestalt law outlined.',
      examples: ['Diablo / Path of Exile HUDs', 'Overwatch hero panel', 'Destiny 2 loadout screen', 'Dark Souls inventory'],
      promptTip:
        'Design the HUD in families: keep intra-group gaps around 3–4px and inter-group gaps 8× larger, give each family one color and glyph language, wrap groups in a bordered container, and reserve a single high-contrast accent for urgent states like low ammo.',
    },
  },
  {
    id: 'jitter-buffer',
    shortName: 'Jitter Buffer',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'jitter',
        label: 'Network Jitter',
        min: 0,
        max: 120,
        step: 5,
        defaultValue: 55,
        unit: 'ms',
      },
      {
        id: 'depth',
        label: 'Buffer Depth',
        min: 20,
        max: 160,
        step: 10,
        defaultValue: 80,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'The drone moves with steady, even velocity even though its packets arrive in clumps — in exchange it is always a fixed beat behind. Without the buffer it lurches, freezes and bursts forward.',
      whyItWorks:
        'Packets are sent every 33 ms but arrive at uneven times. A jitter buffer holds each packet until its scheduled playout time (send time + base latency + depth) and releases them on a perfectly even clock, trading a fixed added delay for smooth playback. A packet that arrives after its playout slot is too late and gets dropped; the gap is concealed by extrapolating.',
      tryThis:
        'With Jitter Buffer OFF, raise Network Jitter to 80–120 ms and watch the red stutter trail. Turn it ON. Then drop Buffer Depth below the jitter and watch Late Drops climb, or raise it and feel the added delay. Enable X-Ray for the arrival-vs-playout timeline.',
      examples: ['VoIP / Discord voice', 'Valorant & CS2 snapshot buffering', 'Rocket League input buffering', 'Twitch / game-streaming playback'],
      promptTip:
        'Queue incoming state packets by sequence number, play them out on a fixed 1/30 s cadence at (sendTime + baseLatency + bufferDepth), drop or conceal packets that miss their slot, and size the depth from measured jitter (e.g. a high percentile of recent arrival variance) rather than a constant.',
    },
  },
  {
    id: 'server-reconciliation',
    shortName: 'Reconciliation',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'rtt',
        label: 'Server Latency (RTT)',
        min: 60,
        max: 350,
        step: 10,
        defaultValue: 180,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'With reconciliation OFF your avatar keeps getting yanked backwards — every authoritative update lands a full round-trip late and erases everything you pressed since. Switch it ON and the same updates arrive silently: you never feel a correction unless the server genuinely disagrees.',
      whyItWorks:
        'The client tags every input with a sequence number, applies it immediately, and keeps it in an unacknowledged buffer. Each server state says "this is where you were after input N". The client rewinds to that authoritative position, drops inputs ≤ N, and replays every remaining input in one tick. If the server agreed, the result is bit-identical to what you already showed — zero visible change. If it did not (a knockback), the error shows up once and your newer inputs still survive.',
      tryThis:
        'Leave Auto-Patrol on, set RTT to 350 ms, and watch the red sawtooth with Reconciliation OFF. Turn it ON and the sawtooth vanishes. Then press Inject Server Pushback in both modes. Enable X-Ray to see the unacked input strip, the lagging server ghost and the green replay arc.',
      examples: ['Quake / Source engine movement', 'Overwatch', 'Rocket League', 'Valorant'],
      promptTip:
        'Add server reconciliation to my predicted movement: stamp each input with an increasing sequence number, apply it locally and push it onto a pending-input buffer; when a server state with lastProcessedSeq arrives, set position to the server value, discard inputs with seq <= lastProcessedSeq, and re-apply the remaining inputs using the exact same movement function the server runs.',
    },
  },
  {
    id: 'snapshot-compression-delta-encoding',
    shortName: 'Delta Encoding',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'entities',
        label: 'Entity Count',
        min: 15,
        max: 120,
        step: 5,
        defaultValue: 75,
        unit: '',
      },
    ],
    explainer: {
      whatYouFeel:
        'The bandwidth bar jumps from slamming into the red cap to barely moving. The battle looks identical — nothing visible was lost, only bytes you never needed to send.',
      whyItWorks:
        'In a crowded scene most entities do nothing on a given tick. Delta encoding compares each entity against the last snapshot the client acknowledged (the baseline) and sends a 1-bit dirty mask per entity plus only the changed fields, quantized (10-bit x/y, 6-bit facing) instead of 32-byte floats. Unchanged entities cost one bit. The client rebuilds full state by applying the delta to the same baseline.',
      tryThis:
        'With Delta Encoding OFF, push Entity Count past 70 and watch the bar break the 64 KB/s budget. Turn it ON, drag the count to 120, then enable X-Ray: bright cyan units are transmitted, grey ones cost a single bit. Watch the packet breakdown bar shrink to a sliver of the full snapshot.',
      examples: ['Quake 3 snapshot deltas', 'Overwatch state replication', 'Fortnite replication graph', 'Battlefield / Apex Legends netcode'],
      promptTip:
        'Implement delta-compressed snapshots: keep a ring of past world states, always diff against the last acknowledged baseline tick, write a dirty bitmask followed by quantized changed fields (positions in 10–16 bits relative to world bounds), and fall back to a full snapshot when the client has not acked within the ring window.',
    },
  },
  {
    id: 'interest-management-relevancy',
    shortName: 'Interest Mgmt',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'radius',
        label: 'Interest Radius',
        min: 60,
        max: 240,
        step: 5,
        defaultValue: 125,
        unit: 'px',
      },
    ],
    explainer: {
      whatYouFeel:
        'Everything near you stays perfectly live, while the crowd on the far side of the map simply stops costing anything. The replicated counter drops from 80/80 to a handful and the bandwidth readout falls with it.',
      whyItWorks:
        'A client cannot see most of a big world, so the server should not send it. Entities are bucketed in a spatial hash grid; each tick the server only queries the cells under your interest circle and replicates actors inside it. A hysteresis margin (enter at R, leave at R + margin) stops entities on the border from flickering in and out every tick. Cost scales with what is near you, not with total player count.',
      tryThis:
        'Turn Interest Management OFF and note 80/80 replicated. Switch it ON, then drag your avatar with the mouse or WASD across the crowd. Shrink the radius to 60 px and widen it to 240 px, and enable X-Ray to see the grid cells being queried and the dashed outer hysteresis ring.',
      examples: ['Fortnite replication graph', 'Unreal network relevancy', 'World of Warcraft zone phasing', 'EVE Online grids'],
      promptTip:
        'Add interest management: bucket entities in a uniform spatial hash grid, per client query only the cells overlapping an interest radius, add hysteresis (enter at R, leave at R × 1.2) to prevent flicker, and replicate only entities in that set, optionally prioritising by distance.',
    },
  },
  {
    id: 'minimap-compass',
    shortName: 'Minimap & Compass',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'zoom',
        label: 'Minimap Zoom',
        min: 0.6,
        max: 2,
        step: 0.1,
        defaultValue: 1,
        unit: '×',
      },
    ],
    explainer: {
      whatYouFeel:
        'Without the HUD you wander a dark maze with no sense of where you are or which way is north. Turn it on and you always know your heading, what you have explored and exactly which way (and how far) each beacon lies.',
      whyItWorks:
        'The compass bar maps the player\'s heading onto a horizontal strip, so any objective bearing becomes a single left-right offset: relative = (bearing − heading) wrapped to ±180°. The minimap adds spatial memory through fog-of-war and shows the whole route at a glance. North-up keeps the map stable like a paper map; rotate-with-player makes "up" always mean "forward", which removes mental rotation for turn-by-turn navigation.',
      tryThis:
        'Hunt the beacons with Minimap & Compass OFF, then turn it ON and try again. Flip the minimap between NORTH-UP and ROTATE-WITH-PLAYER while turning corners, and drag Minimap Zoom to trade overview for detail. Enable X-Ray to see the view frustum and the bearing angle to every beacon.',
      examples: ['Skyrim compass bar', 'Destiny / Halo radar', 'Zelda: Breath of the Wild minimap', 'Assassin\'s Creed objective markers'],
      promptTip:
        'Build a compass bar and minimap: compute each objective\'s bearing with atan2(dx, -dy), show (bearing − playerHeading) wrapped to ±180° on a scrolling strip with distance labels, render a fog-of-war minimap with a facing cone and edge-clamped objective pings, and offer a north-up / rotate-with-player toggle.',
    },
  },
  {
    id: 'authoritative-server',
    shortName: 'Auth Server',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'strictness',
        label: 'Server Strictness',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'With a client-authoritative server, a single button press lets you sprint through solid walls and plant the flag in seconds. Flip the server to authoritative and the same cheats snap you straight back to your last legal position, with red VIOLATION REJECTED alerts piling up.',
      whyItWorks:
        'The client is only ever a suggestion. Each tick it sends the position it claims; the authoritative server compares that claim with its own last valid state and checks the implied speed (distance ÷ elapsed time ≤ max speed), sweeps the path against wall geometry, and rate-limits packets. A claim that fails any rule is discarded and the server sends back its own position, so the client is rubber-banded to the truth. Honest play never trips the checks; cheating costs you every cheated metre.',
      tryThis:
        'With Authoritative Server OFF, hit SPEEDHACK (3×) or TELEPORT THROUGH WALL and walk to the flag — the server just believes you. Turn it ON and repeat. Enable X-Ray to see the red dashed Client Claimed ghost versus the cyan Server Validated ring, and lower Server Strictness to find where each rule stops catching you.',
      examples: ['Valorant / Riot Vanguard', 'Counter-Strike server-side movement checks', 'Overwatch', 'Fortnite dedicated servers'],
      promptTip:
        'Make the server authoritative over movement: clients send inputs or claimed positions with timestamps; the server validates distance against maxSpeed × dt, raycasts the path against world collision, rate-limits packets, rejects invalid moves and sends back its own position so the client reconciles (rubber-bands) to it.',
    },
  },
  {
    id: 'clock-synchronization',
    shortName: 'Clock Sync',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'offset',
        label: 'Initial Clock Offset',
        min: -400,
        max: 400,
        step: 20,
        defaultValue: 260,
        unit: 'ms',
      },
      {
        id: 'rtt',
        label: 'Network RTT',
        min: 20,
        max: 240,
        step: 10,
        defaultValue: 90,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'Server and client argue about when the laser gate opens — by hundreds of milliseconds — until you turn sync on. Then the client clock slides into agreement and both gates open and close on exactly the same beat.',
      whyItWorks:
        'A client cannot read the server clock directly because every packet takes time to travel. NTP-style sync records four timestamps: t0 (client send), t1 (server receive), t2 (server send), t3 (client receive). Assuming the path is symmetric, offset = ((t1 − t0) + (t2 − t3)) / 2 and RTT = (t3 − t0) − (t2 − t1). The client keeps the lowest-RTT recent sample (least queueing noise) and slews its clock toward the server instead of jumping, so time never runs backwards.',
      tryThis:
        'Leave Clock Sync OFF and watch the Disagree strip light up red with the default +260 ms offset. Turn it ON and press Trigger Sync Pulse, then drag Initial Clock Offset and Network RTT. Enable X-Ray to see the t0 → t1 → t2 → t3 ladder and the offset sparkline collapse into the ±2 ms lock band.',
      examples: ['Overwatch / Valorant server time sync', 'Rocket League', 'Source engine clock sync', 'NTP / PTP'],
      promptTip:
        'Add NTP-style clock sync: ping the server every second with the client send time, have the server reply with its receive and send timestamps, compute offset = ((t1−t0)+(t2−t3))/2 and RTT = (t3−t0)−(t2−t1), keep the lowest-RTT sample of the last 8, and slew the local clock toward the server instead of jumping.',
    },
  },
  {
    id: 'input-to-photon-latency',
    shortName: 'Input-to-Photon',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'queueDepth',
        label: 'Render Queue Depth',
        min: 1,
        max: 3,
        step: 1,
        defaultValue: 3,
        unit: 'frames',
      },
      {
        id: 'refresh',
        label: 'Display Refresh',
        min: 60,
        max: 240,
        step: 12,
        defaultValue: 60,
        unit: 'Hz',
      },
    ],
    explainer: {
      whatYouFeel:
        'With a buffered pipeline, the muzzle flash lands almost a tenth of a second after your click — shooting feels sluggish and detached. Switch to the low-latency pipeline and the flash appears so quickly it feels attached to your finger.',
      whyItWorks:
        'Latency is the sum of every stage between input and light: input polling (125 Hz = up to 8 ms), the sim tick, a CPU/GPU render queue that holds up to 3 frames, GPU time, then the VSync wait and scanout. Low-latency pipelines poll at 1000 Hz, submit just in time with a 1-frame queue, and scan out immediately (VRR / tearing allowed), cutting the whole chain to a handful of frames-worth of milliseconds. A higher refresh rate shrinks every frame-sized stage.',
      tryThis:
        'Click the range with Low-Latency OFF and read the Total Latency (~86–105 ms), then turn it ON (~14–22 ms) and click again. In buffered mode drop Render Queue Depth to 1 and raise Display Refresh to 240 Hz. Enable X-Ray to see the Gantt bar and which stage is the bottleneck.',
      examples: ['NVIDIA Reflex', 'AMD Anti-Lag', 'Counter-Strike 2', 'Valorant', 'Fighting games (frame-perfect inputs)'],
      promptTip:
        'Cut input-to-photon latency: poll input at 1000 Hz on its own thread, sample input as late as possible in the frame, limit the render queue to one frame (just-in-time submission), avoid VSync buffering with VRR or tearing, and measure click-to-photon with a high-speed camera or LDAT.',
    },
  },
  {
    id: 'contextual-prompts',
    shortName: 'Context Prompts',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'radius',
        label: 'Trigger Radius',
        min: 40,
        max: 130,
        step: 5,
        defaultValue: 75,
        unit: 'px',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: a wall of a dozen keybinds sits on screen the whole time, whether anything is nearby or not, and you have to hunt for the right one. ON: the HUD is clean, and one crisp prompt blooms exactly where you need it, right above the thing you can use.',
      whyItWorks:
        'Showing only relevant actions keeps the player\'s working memory free. Each frame the game finds the nearest interactable inside a proximity radius and anchors one prompt to it in world space; leave the radius and it fades out. A single interact key (E) replaces a dozen memorised binds, and the prompt text doubles as the label so no tutorial is needed.',
      tryThis:
        'Walk around the base camp with Contextual Prompts OFF and try to use the terminal, airlock, crate and campfire. Switch it ON and walk up to each — press E or click the prompt. Drag Trigger Radius from 40 to 130 px, and enable X-Ray to see each trigger circle, the distance readouts, and the HUD element count drop from 13 to 1.',
      examples: ['The Last of Us', 'Destiny 2', 'Zelda: Breath of the Wild', 'Fallout 4', 'Hades'],
      promptTip:
        'Add context-sensitive interaction prompts: every frame find the nearest interactable within a trigger radius, show exactly one world-anchored prompt with its key and verb (e.g. "[E] HACK TERMINAL"), fade it in/out, bind every interaction to one shared interact key, and hide the prompt the moment the player leaves range.',
    },
  },
  {
    id: 'waypoints-markers',
    shortName: 'Waypoints',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'margin',
        label: 'Edge Margin',
        min: 16,
        max: 64,
        step: 4,
        defaultValue: 28,
        unit: 'px',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: the objectives are somewhere out in a huge field and you have zero directional cues — you wander blindly until one happens to scroll into view. ON: crisp chevrons ride the edge of the screen pointing straight at every hidden objective, with a live distance readout, and each one melts into an in-world marker as it comes into view.',
      whyItWorks:
        'An off-screen target is projected onto the viewport boundary: cast a ray from the player through the objective and clamp it to a rectangle inset by the margin, using t = min((Xedge − Sx)/dx, (Yedge − Sy)/dy). Where t ≥ 1 the objective is already inside the rectangle, so the same formula places the marker on the objective itself — the edge chevron and the in-world diamond are one continuous mapping. Colour and icon encode priority, distance (in metres) tells you how far to commit.',
      tryThis:
        'Walk with WASD / Arrows or click to move, hunting the 3 objectives with Waypoints OFF, then turn it ON and follow the chevrons. Drag Edge Margin from 16 to 64 px and watch the clamp rectangle shrink. Enable X-Ray to see the full rays from the player to each hidden objective, the viewport-edge intersections and the clamping math.',
      examples: ['The Witcher 3 quest markers', 'Destiny 2 waypoints', 'Assassin\'s Creed objective pins', 'Ghost of Tsushima', 'Fortnite ping markers'],
      promptTip:
        'Add off-screen waypoint markers: each frame project the objective into screen space, and if it is outside the viewport cast a ray from the player to it and clamp the intersection to the screen rectangle inset by a margin. Draw a rotated chevron + priority icon + distance label at the clamped point, and crossfade to a normal in-world marker as the target enters view.',
    },
  },
  {
    id: 'safe-area-overscan',
    shortName: 'Safe Area',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'safeInset',
        label: 'Safe Inset',
        min: 0,
        max: 12,
        step: 1,
        defaultValue: 6,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: with every HUD widget glued to the 0% edge, a TV\'s overscan, a phone\'s rounded corners, notch and home bar visibly slice off your health bar, minimap and hotbar. ON: everything pulls inward and stays fully readable on every screen.',
      whyItWorks:
        'Displays do not show every pixel: TVs crop up to 5% per side (overscan), phones round the corners and cut notches and gesture bars. Broadcast standards define an Action-Safe area (95% of the frame) and a Title-Safe area (90%). Anchoring each HUD widget to the frame edge plus a safe inset — expressed as a percentage of width and height, so it scales with the display — keeps text and critical info inside the region that is guaranteed to be visible.',
      tryThis:
        'Switch between TV OVERSCAN 90%, PHONE NOTCH + BAR and DESKTOP 100% with Safe Area OFF and count the clipped widgets in the HUD audit. Turn it ON, then drag Safe Inset down from 6% to 0% to find the smallest margin that is safe on each display. Enable X-Ray for the Action-Safe (95%) and Title-Safe (90%) guides and the clipped pixels highlighted in red.',
      examples: ['Xbox / PlayStation TRC safe-zone rules', 'iOS safe area insets', 'Android display cutouts', 'Call of Duty HUD Safe Area slider', 'Halo HUD margins'],
      promptTip:
        'Respect the safe area: anchor every HUD widget to the screen edge plus a configurable inset (percentage of width/height), default to Title-Safe 90% on TV, read platform safe-area insets (notch, rounded corners, home indicator) at runtime, and expose a "HUD Margin" slider in settings.',
    },
  },
  {
    id: 'deadlock-freedom',
    shortName: 'Deadlock Free',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'contention',
        label: 'Contention Rate',
        min: 20,
        max: 100,
        step: 10,
        defaultValue: 70,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: two server workers hum along for a few seconds, then both freeze at 0 ops/sec with a flashing DEADLOCKED alert — each waiting forever for a lock the other holds. ON: throughput hums along smoothly for as long as you watch, no matter how hard you hammer contention.',
      whyItWorks:
        'A deadlock needs four conditions at once: mutual exclusion, hold-and-wait, no preemption, and a circular wait. Thread A holds α and wants β while thread B holds β and wants α — a cycle in the wait-for graph. Imposing one global lock order (always α before β) makes a cycle impossible: whichever thread gets α first simply finishes, and the other waits its turn. You lose a little parallelism, never liveness.',
      tryThis:
        'With Lock Ordering OFF press TRIGGER CONTENTION until the threads deadlock, then Force Reset. Raise Contention Rate to 100% to hit it faster, or drop it to 20% to see how rare-but-certain it is. Switch Lock Ordering ON and spam contention — it never freezes. Enable X-Ray to watch the wait-for graph turn red the instant a cycle forms.',
      examples: ['Database row-lock ordering', 'Linux kernel lockdep', 'MMO trade/auction servers', 'Java synchronized + ordered locks'],
      promptTip:
        'Prevent deadlocks in the game server: assign every mutex a global rank, always acquire multiple locks in ascending rank order (e.g. sort by entity id), never call out to unknown code while holding a lock, and add a lock-wait watchdog that logs the wait-for cycle in debug builds.',
    },
  },
  {
    id: 'race-conditions',
    shortName: 'Race Conditions',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'jitter',
        label: 'Interleaving Jitter',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 75,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: two players withdraw 100g at the same instant and the guild bank only drops by 100 — the other 100g is created from thin air, and the unique relic can be claimed twice. ON: every single withdrawal and claim is accounted for, with zero integrity errors, even under auto-stress.',
      whyItWorks:
        'A withdrawal is a read-modify-write: read the balance, compute balance − 100, write it back. If both threads read before either writes, both write 900 and one update is lost — a classic double-spend. Compare-And-Swap makes the write conditional on the value still being what you read; the loser detects the conflict, re-reads and retries, so updates serialize without a lock. A mutex gives the same guarantee by letting only one thread into the critical section.',
      tryThis:
        'With Atomic Sync OFF press CONCURRENT WITHDRAW and compare Expected vs Actual gold, then hit CLAIM RELIC. Turn on AUTO-STRESS and watch duped gold pile up. Switch Atomic Sync ON and repeat — the counters stay clean. Drag Interleaving Jitter to 0% for a perfect collision, and enable X-Ray to see the red overlapping critical sections.',
      examples: ['Duplication exploits in MMOs and auction houses', 'Diablo II / Path of Exile item dupes', 'Database transactions (CAS / optimistic locking)', 'std::atomic compare_exchange'],
      promptTip:
        'Make shared game state race-free: never read-modify-write balances or unique items across threads without synchronization — use atomic compare-and-swap with a retry loop, a mutex, or (best) route all mutations through one authoritative server thread / transaction, and add invariant checks that flag any gold or item count that does not reconcile.',
    },
  },
  {
    id: 'accessibility-remapping-subtitles-colour-blind-modes-motion-comfort',
    shortName: 'Accessibility',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'subScale',
        label: 'Subtitle Scale',
        min: 100,
        max: 160,
        step: 5,
        defaultValue: 125,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: flip Simulate Color Vision to DEUTERANOPIA and the red enemy and green ally melt into the same muddy yellow — you cannot tell who to shoot. Audio cues have no captions, damage hits strobe and shake the screen, and the fire key is welded to one button. ON: allies are blue circles, enemies are orange triangles, every sound has a directional caption, hits fade in softly, and you can rebind the key in one click.',
      whyItWorks:
        'About 1 in 12 men and 1 in 200 women have a colour-vision deficiency, and red/green is the most common confusion. WCAG 1.4.1 says colour must never be the only carrier of meaning, so you pair it with a second channel — shape, pattern, icon or text — and pick a palette that differs in luminance. Closed captions turn audio-only information (direction, source) into text, a reduced-motion setting swaps shake and strobe for gentle fades (WCAG 2.3.1 caps flashes at 3 per second), and remappable controls let players with limited mobility put every action where they can reach it.',
      tryThis:
        'With Accessibility OFF, switch Simulate Color Vision to DEUTERANOPIA and try to pick out the enemy marker. Wait for a damage hit to see the strobe and shake. Turn it ON: the shapes still read perfectly, captions such as [◄ EXPLOSION LEFT] appear (drag Subtitle Scale up to 160%), and hits fade calmly. Click the key button, press a new key, then fire with it. Enable X-Ray for the live WCAG checklist.',
      examples: ['The Last of Us Part II', 'Celeste Assist Mode', 'Forza Horizon colour-blind filters', 'Fortnite Visualize Sound Effects', 'God of War Ragnarök'],
      promptTip:
        'Add an accessibility layer: never encode information in colour alone (pair every colour with a shape or icon and test the palette under deuteranopia/protanopia matrices), show directional closed captions for gameplay-critical audio with a scalable font, provide a reduced-motion option that replaces screen shake and flashes with slow fades (max 3 flashes/s), and store all input bindings in a remappable action map.',
    },
  },
  {
    id: 'readable-text-at-distance-legibility',
    shortName: '10-Foot UI Text',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'distance',
        label: 'Viewing Distance',
        min: 2,
        max: 12,
        step: 1,
        defaultValue: 8,
        unit: 'ft',
      },
      {
        id: 'scrim',
        label: 'Scrim Opacity',
        min: 0,
        max: 95,
        step: 5,
        defaultValue: 85,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: at couch distance the quest tooltip collapses into grey fuzz over the busy backdrop — you can see that text exists but cannot read a word. ON: bold, high-contrast type on a dark plate stays crisp and scannable even when you push the viewer to 12 feet.',
      whyItWorks:
        'Legibility is set by the angle a glyph subtends at the eye, not by pixels: angular size = 2·atan(h / 2d). Moving from a desk (2 ft) to a couch (8–10 ft) shrinks that angle 4–5×, so console UI guidelines call for roughly 16–20 arcminutes of cap height. Contrast matters just as much: WCAG wants 4.5:1 (AA) to 7:1 (AAA), and text drawn straight over a noisy scene inherits the worst-case background patch. A scrim plate fixes the background luminance, so large bold type with generous line-height and a short measure stays readable.',
      tryThis:
        'Leave Viewing Distance at 8 ft and toggle 10-Foot Typography OFF — try reading the weapon stats. Turn it ON, then push distance to 12 ft and watch the badge fall from AAA to AA. Drag Scrim Opacity down to 0% and see the contrast crash even with big text. Enable X-Ray for the angular cap height in arcminutes, the live WCAG contrast ratio and the AAA / AA / FAIL badge.',
      examples: ['Xbox / PlayStation TRC text-size rules', 'Netflix and Steam Big Picture TV UI', 'Destiny 2 console HUD', 'Halo Infinite menu type', 'God of War subtitle plates'],
      promptTip:
        'Make the UI legible at 10 feet: size text by angular height (target at least 16–20 arcminutes of cap height at the expected viewing distance, roughly 28–40px on a 1080p TV), enforce a 7:1 contrast ratio with a semi-opaque scrim behind text over 3D scenes, use bold weights, 1.4–1.6 line-height and a 35–45 character measure, and expose a UI-scale slider.',
    },
  },
  {
    id: 'bandwidth-budget',
    shortName: 'Bandwidth Budget',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'cap',
        label: 'Bandwidth Cap',
        min: 20,
        max: 120,
        step: 2,
        defaultValue: 48,
        unit: 'KB/s',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: five streams blast at full rate, the send queue overflows, latency balloons past 300 ms and your combat hits get dropped at random. ON: the shaper spends the budget on input and hits first, quietly slows far-away actors and cosmetics, and keeps latency flat with zero critical loss.',
      whyItWorks:
        'A link drains at a fixed rate, so anything offered above it piles up in the send buffer: queue delay = queued bytes / drain rate (bufferbloat), and once the buffer is full a tail-drop discards packets with no regard for importance. A bandwidth budget works backwards: each tick, give every stream a byte allowance in priority order — Tier 1 (input, combat) first, then nearby actors, then distant actors and cosmetics — and scale each stream\'s update rate (Hz) to fit. Low-value data degrades gracefully while critical data is never starved.',
      tryThis:
        'With Priority Shaper OFF watch Used vs Cap and the queue delay climb, then press SPIKE BATTLE to see combat hits drop. Turn the shaper ON and repeat. Drag Bandwidth Cap down to 24 KB/s to see Distant Actors fall to a trickle while Tier 1 stays untouched, or up to 120 KB/s where everything fits. Enable X-Ray for the stacked allocation bar against the budget line and per-stream throttle rates.',
      examples: ['Fortnite replication graph', 'Overwatch network priorities', 'Unreal Engine NetPriority / NetUpdateFrequency', 'Quake III snapshot rate limiting'],
      promptTip:
        'Add a per-connection bandwidth budget: each network tick, allocate bytes to replication streams in strict priority tiers (input and combat first), scale update frequency of lower tiers to fit the remaining budget, measure the send-queue delay, and never let low-priority traffic cause critical packets to be dropped.',
    },
  },
  {
    id: 'starvation',
    shortName: 'Starvation',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'load',
        label: 'High-Pri Load',
        min: 40,
        max: 100,
        step: 5,
        defaultValue: 85,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: the world save, telemetry flush and asset GC sit frozen in the queue while their wait clock climbs past 10 s, 20 s, 30 s and flips to STARVED. ON: each waiting job slowly gains priority, gets promoted, runs and finishes — with a hard ceiling on its wait — while input and combat stay snappy.',
      whyItWorks:
        'Strict static priority always runs the highest-priority ready task, so if high-priority work arrives faster than the worker can drain it, low-priority tasks never run: starvation. Priority aging adds a bonus that grows with time spent waiting — effectivePri = basePri + waitTime × agingRate. After a bounded time even the lowest job outranks fresh high-priority work, runs to completion, and is removed, giving a provable worst-case latency instead of an unbounded one.',
      tryThis:
        'Keep Priority Aging OFF at 85% load and watch Max Low-Pri Wait grow until jobs flash STARVED!. Drag High-Pri Load down toward 55% to find the point where leftover capacity lets low jobs trickle through. Turn aging ON and watch the wait stay capped near 3 s. Enable X-Ray to see each task\'s basePri → effectivePri bar and the cyan promotion when a job overtakes input.',
      examples: ['Linux CFS / MLFQ priority boost', 'Unity and Unreal job-system priorities', 'Database lock queues with fair share', 'Windows scheduler priority boost'],
      promptTip:
        'Prevent starvation in the engine task scheduler: compute effectivePri = basePri + waitTime × agingRate for every queued job, pick the highest effective priority, expose max wait time per priority class as a metric, and alert when any queued task exceeds a latency threshold.',
    },
  },
  {
    id: 'information-scent',
    shortName: 'Info Scent',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'clarity',
        label: 'Scent Clarity',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: every menu card is called System A, Group 2 or Misc — you click blind, open the wrong group, back out and try the next, burning 5–8 clicks per setting. ON: the labels and keyword previews point straight at the target and you land it in exactly 2 clicks with zero backtracking.',
      whyItWorks:
        'Information foraging theory says people follow "information scent": the proximal cues (labels, previews, counts, breadcrumbs) they use to estimate how likely a link leads to what they want. When scent is strong, the forager commits to the right branch; when it is weak, every link looks equally probable, so they sample at random and pay the cost of each wrong turn. Good scent reduces the expected number of wrong branches from (n−1)/2 toward zero.',
      tryThis:
        'Click NEXT TASK with Scent Clarity at 100% and watch yourself hit 2 clicks. Toggle Information Scent OFF and repeat — count the backtracks. Drag Scent Clarity to ~50% to see labels without previews. Enable X-Ray for the scent score on each card, the numbered visit order, and the optimal vs actual click path.',
      examples: ['Destiny 2 director menus', 'Skyrim and Fallout pause menus', 'Steam settings pages', 'Overwatch options tabs'],
      promptTip:
        'Improve information scent in the settings menu: use descriptive semantic category names instead of generic ones, surface 3–4 preview keywords of the most-used items under each category, show item counts, add breadcrumbs, and add a search box — then measure clicks-to-target and backtracks in playtests.',
    },
  },
  {
    id: 'recognition-over-recall',
    shortName: 'Recognition',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'hints',
        label: 'Hint Scaffolding',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: a blank command box demands an exact code like WS1+IC2+FT1 from memory — you stall, guess, mistype or open the manual. ON: a visual recipe grid with icons, ingredients and live HAVE / NEED badges lets you spot the item and click once. Crafting drops from many seconds to about one or two.',
      whyItWorks:
        'Recall must retrieve an item from long-term memory with no cue, which is slow, error-prone and limited by working memory (about 4±1 chunks). Recognition only compares what is on screen against what you already know, which is a fast perceptual match with far lower cognitive load. Interfaces should make options, state and requirements visible rather than forcing players to remember them.',
      tryThis:
        'Craft a few orders with Hint Scaffolding at 100%, then toggle the concept OFF and try again — peeking at the manual costs time and counts as an error. Drag Hint Scaffolding down to see names only, then icons, then ingredients, then HAVE / NEED badges appear. Enable X-Ray to compare average time, errors and working-memory load per mode.',
      examples: ['Minecraft recipe book', 'Diablo / Path of Exile crafting benches', 'Skyrim alchemy menu', 'Command palettes and context menus'],
      promptTip:
        'Replace memorised command entry with recognition: show a browsable recipe grid with icons and names, display each recipe\'s required ingredients with live have/need counts, disable unavailable options with a reason, and let the player craft with a single click.',
    },
  },
  {
    id: 'wayfinding',
    shortName: 'Wayfinding',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'cues',
        label: 'Environmental Cues',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: every corridor is the same flat grey, so you wander, loop back past the same corner and have no idea which way the exit is. ON: coloured district trims, tall landmark statues, floor chevrons and a warm golden glow around the exit tell you where you are and which way to go without any minimap.',
      whyItWorks:
        'Lynch\'s five elements of legible space — paths, edges, districts, nodes and landmarks — let people build a cognitive map. Distinct districts give identity to regions, landmarks give fixed reference points visible from afar, and lighting and leading lines pull the eye toward goals. Without differentiation, places alias and players lose orientation; with it, they navigate subconsciously.',
      tryThis:
        'Walk with WASD / Arrows (or click to auto-walk) and try to reach the exit with Environmental Cues at 0%. Raise the slider to layer trims, chevrons, landmarks and the beacon one at a time. Enable X-Ray for sightlines, landmark visibility radii and your breadcrumb trail, plus a directness score.',
      examples: ['Dark Souls and Elden Ring level design', 'Half-Life 2 lambda markers and lighting', 'Dishonored vertical landmarks', 'Journey\'s distant mountain'],
      promptTip:
        'Improve level wayfinding without a minimap: give each district its own colour palette and material, place unique tall landmarks visible from multiple corridors, light the objective warmer than its surroundings, and add floor leading lines toward critical paths — then track path directness in playtests.',
    },
  },
  {
    id: 'idempotency',
    shortName: 'Idempotency',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'rate',
        label: 'Duplicate / Retry Rate',
        min: 0,
        max: 85,
        step: 5,
        defaultValue: 50,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: you click BUY SWORD once, the ACK is lost, the client retries, and the server charges you again — wallet drifts and flips to CORRUPTED. ON: every retry is recognised and answered with the cached receipt, so the wallet stays exactly right however flaky the link gets.',
      whyItWorks:
        'Networks are at-least-once: when an ACK is lost the client cannot tell whether the server ran the request, so it must retry. An operation is idempotent if running it N times has the same effect as running it once. Attaching a unique Idempotency-Key to each logical request lets the server record the key and its result, then replay that stored result for any repeat instead of executing again.',
      tryThis:
        'Hammer BUY SWORD and CLAIM DAILY at 50% retry rate with the concept OFF and watch Double-Charges climb and Wallet Integrity turn CORRUPTED. Toggle it ON, press RESET SHOP and repeat — duplicates are blocked and integrity stays EXACT. Enable X-Ray for the live Key Table (KEY → STATUS → CACHED RESULT) and cyan blocked vs red double-charge markers.',
      examples: ['Stripe Idempotency-Key header', 'Steam and console store purchases', 'Daily login reward claims', 'Matchmaking and lobby join requests'],
      promptTip:
        'Make shop and reward endpoints idempotent: have the client generate a unique Idempotency-Key per user action and resend the same key on every retry; on the server store key → result (with a TTL) in the same transaction as the state change, and replay the stored response for repeated keys.',
    },
  },
  {
    id: 'consistency-standards',
    shortName: 'Consistency',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'pattern',
        label: 'Pattern Consistency',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: Inventory, Shop and Settings each hide Confirm somewhere different — right and green here, left and red there, grey with a × icon on the third — so you hunt for the button, hit Cancel by habit and watch the Mis-Click counter climb. ON: Confirm is always bottom-right in the accent colour with a ✓, Cancel is always a muted outline on the left, and every action takes roughly half the time with zero mis-clicks.',
      whyItWorks:
        'Jakob\'s Law and Nielsen\'s consistency heuristic: players build a motor and visual habit from the first screen and expect it to transfer. A shared design system (position, colour roles, icons, spacing, shortcut keys) turns that habit into a free, correct prediction; every deviation forces a fresh visual search and a chance of a slip, which costs both time and trust.',
      tryThis:
        'Let AUTO-PLAY run at 100% and read Avg Action, then toggle the concept OFF and compare — then click or press keys yourself (Enter / Esc vs Space / Y / S). Drag Pattern Consistency to see icons, keys, colours, spacing and finally placement lock to the design system one by one. Enable X-Ray for placement-parity lines, per-screen token chips and the live Mis-Click counter.',
      examples: ['Zelda / Mario menu A=confirm, B=back', 'Steam and Epic launcher dialogs', 'Overwatch and Valorant settings screens', 'Apple and Material design systems'],
      promptTip:
        'Build a single menu design system for the game: define tokens for button roles (primary confirm on the right in the accent colour, secondary cancel on the left as a muted outline), shared icons, spacing scale and keyboard shortcuts (Enter confirm, Esc cancel), then audit every screen against it and measure mis-click rate and task time.',
    },
  },
  {
    id: 'mental-model',
    shortName: 'Mental Model',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'fidelity',
        label: 'Spatial Mapping Fidelity',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: the LEFT switch fires the RIGHT thruster, the TOP shield slider raises the BOTTOM shield and red means GO — every order needs a mental translation, so a naive operator is wrong most of the time. ON: each switch sits where the system it controls sits and status colours follow convention, so your first instinct is the right input.',
      whyItWorks:
        'Norman\'s natural mapping: when controls are laid out in the same spatial arrangement as the things they control (and signals use learned conventions), the user\'s mental model of how it works matches the system\'s real model, so no translation or memorisation is needed. Crossed mappings create stimulus-response incompatibility, which raises reaction time and error rate.',
      tryThis:
        'Watch the auto-pilot operator at 100% fidelity, then toggle the concept OFF and watch Error Rate jump. Click AUTO-PILOT to take over and try to fire the LEFT thruster. Drag Spatial Mapping Fidelity down to see shield, fore/aft and left/right pairs flip one by one, and enable X-Ray to see the connector lines tangle with red crossing markers.',
      examples: ['Stove burner knob layouts', 'Flight-sim and Elite Dangerous HOTAS bindings', 'Racing-game camera and gear controls', 'Traffic-light colour conventions in HUDs'],
      promptTip:
        'Audit the control scheme for natural mapping: place each control spatially in line with what it affects, keep left/right and up/down consistent between input and result, and use universal colour conventions (green = go / safe, red = danger) — then test with new players and count wrong inputs per task.',
    },
  },
  {
    id: 'localization',
    shortName: 'Localization',
    category: 'interface',
    color: '#14B8A6',
    stage: 'ui-net',
    params: [
      {
        id: 'stress',
        label: 'Text Expansion Stress',
        min: 100,
        max: 160,
        step: 5,
        defaultValue: 135,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: a pixel-locked English dialog — switch to German and the title and buttons clip off mid-word, Japanese breaks mid-number, and Arabic renders backwards and left-aligned. ON: containers grow and wrap, Arabic flips to a true right-to-left layout with mirrored arrows, and numbers and dates reformat per locale, with zero overflows in every language.',
      whyItWorks:
        'Translated text is rarely the same width as English: German and Finnish commonly run 30–40% longer, CJK is shorter but taller and wraps differently, and Arabic and Hebrew are right-to-left. Fluid layout (flex / auto sizing with expansion headroom), logical start/end alignment, bidi-aware mirroring and locale-aware Intl number and date formatting make the UI adapt instead of break. Pseudolocalization catches hard-coded layouts before translators ever see the build.',
      tryThis:
        'Click DE Deutsch with the concept OFF and count the clipped fields, then try JA and AR. Turn the concept ON and cycle every locale, including PSEUDO [!!Ḻőçãĺ!!]. Drag Text Expansion Stress to 160% on DE or PSEUDO and watch the flexible layout absorb it. Enable X-Ray for container bounds, headroom margins and red clipping detectors.',
      examples: ['Genshin Impact and Final Fantasy XIV UI', 'Steam Deck and Switch system menus', 'Pokémon multi-language releases', 'Unity and Unreal localization / pseudolocale test modes'],
      promptTip:
        'Make the UI localization-ready: move all strings to resource tables with placeholders, use auto-sized flexible containers with at least 40% expansion headroom, use start/end instead of left/right and mirror directional icons for RTL, format numbers and dates via Intl (or ICU), and add a pseudolocale build that accents and pads strings to expose overflow.',
    },
  },
  {
    id: 'cheat-resistance',
    shortName: 'Cheat Resist',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'strictness',
        label: 'Fog-of-War / Heuristic Strictness',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 100,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: the server blindly ships every enemy position — including ones behind walls — so WALLHACK reads them straight from memory, AIMBOT snaps 180° in one frame and gets a headshot, and PACKET REPLAY duplicates a shot. ON: wallhack finds nothing to draw, the aimbot is flagged by its angular velocity and the replay is rejected as a stale signed nonce.',
      whyItWorks:
        'You cannot trust the client, so you deny it information and validate what it claims. Server-side fog-of-war culling never sends occluded entities, so there is nothing to read. Behavioural heuristics compare measured angular velocity against what a human can physically do. Signed, monotonically increasing sequence nonces make every packet single-use, so captured packets cannot be replayed. Each layer catches what the others miss.',
      tryThis:
        'Click WALLHACK, AIMBOT and PACKET REPLAY with the concept OFF and watch Exploits Landed rise, then toggle it ON and repeat. Try LEGIT FLICK to confirm real players are not flagged. Lower the strictness slider to leak a peek margin around you, then below ~25% to drop nonce checks and ~13% to let the snap-aim through. Enable X-Ray for the raw wire payload and the anomaly gauge.',
      examples: ['Valorant Fog of War', 'Counter-Strike VAC and Overwatch trust factor', 'Easy Anti-Cheat and BattlEye', 'Signed session tokens in competitive matchmaking'],
      promptTip:
        'Harden the multiplayer server: keep it authoritative, cull entities the player cannot see before serialising snapshots, validate inputs against physical limits (max aim angular velocity, fire rate, movement speed) with a scored anomaly threshold, and attach an HMAC-signed incrementing sequence nonce to every client packet to reject replays.',
    },
  },
  {
    id: 'fixed-timestep',
    shortName: 'Fixed Timestep',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'fps',
        label: 'Simulated FPS',
        min: 15,
        max: 120,
        step: 1,
        defaultValue: 24,
        unit: 'FPS',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: at 24 FPS the live jumper lands on a visibly different arc than the 60 Hz ghost, and a 180 ms lag spike lets it tunnel straight through the floor. ON: the live jumper sits exactly on the ghost at every frame rate and a lag spike just costs a few catch-up steps.',
      whyItWorks:
        'Integrating physics with the raw frame delta makes the result depend on frame rate: semi-implicit Euler has a different error per step size, and one huge dt moves the body further than the floor is thick. A fixed-timestep accumulator adds frame time into a bucket and drains it in exact 1/60 s steps (with a clamped max frame time to avoid the spiral of death), then renders with alpha = acc / FIXED_DT so motion stays smooth between steps.',
      tryThis:
        'Drop Simulated FPS to 15–24 with the concept OFF and watch the peak height drift, then press TRIGGER 180ms LAG SPIKE to see the ball clip through the floor. Turn the concept ON and repeat: drift stays at 0 px. Enable X-Ray to watch the accumulator bucket fill and drain.',
      examples: ['Unity FixedUpdate', 'Box2D / Bullet step loops', 'Quake III and Source engine simulation', 'Gaffer On Games "Fix Your Timestep"'],
      promptTip:
        'Decouple simulation from rendering: accumulate clamped frame time, run physics in fixed 1/60 s steps while acc >= FIXED_DT, then render with interpolation alpha = acc / FIXED_DT between the previous and current physics states.',
    },
  },
  {
    id: 'determinism',
    shortName: 'Determinism',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'entities',
        label: 'Chaos / Entities',
        min: 6,
        max: 24,
        step: 1,
        defaultValue: 14,
        unit: '',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: two peers fed the exact same inputs start identical, then within about two seconds their particles drift apart until the DESYNC banner fires. ON: both screens stay pixel-identical with 0.00 px divergence and matching checksums every tick.',
      whyItWorks:
        'Lockstep netcode sends only inputs, so every peer must compute bit-identical state. Unseeded Math.random(), wall-clock reads and unstable iteration order each inject tiny per-peer differences that chaotic collisions amplify. A shared seeded PRNG (Mulberry32), a canonical ID-sorted update order and an integer tick clock remove every hidden input.',
      tryThis:
        'Press RESET & REPLAY with the concept OFF and watch Peer B peel away from Peer A. Turn it ON and replay: checksums stay equal. Raise Chaos / Entities to 24 to speed the divergence up when OFF, and enable X-Ray to see both state hashes and the divergence lines.',
      examples: ['StarCraft / Age of Empires lockstep', 'Factorio multiplayer', 'Fighting-game rollback netcode', 'Replay systems in racing sims'],
      promptTip:
        'Make the simulation deterministic: drive it only from (state, input stream, tick number), use a seeded PRNG instance owned by the sim, iterate entities in a stable ID order, never read wall-clock time, and hash the state each tick to detect desyncs early.',
    },
  },
  {
    id: 'eventual-consistency',
    shortName: 'Eventual Consist',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'gossip',
        label: 'Gossip Latency',
        min: 100,
        max: 900,
        step: 20,
        defaultValue: 380,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: write in two regions or cut the network and the three regions settle on three different truths forever. ON: every region accepts writes instantly, and once the partition heals all three silently converge on the same score and flag owner.',
      whyItWorks:
        'With replicas that accept writes locally you trade immediate agreement for availability. CRDTs make merging safe: a PN-Counter keeps one monotonic slot per region (merge = per-slot max, value = sum) and an LWW-Register keeps the write with the highest (timestamp, region) pair. Merge is commutative, associative and idempotent, so gossip order, duplication and delay cannot change the final state.',
      tryThis:
        'With the concept OFF, press WRITE US and WRITE EU a few times while the partition is toggled and watch the values stay split. Turn it ON and repeat; after you heal the partition the packets fly and the state reads CONVERGED. Raise Gossip Latency to stretch the convergence window and enable X-Ray for version vectors.',
      examples: ['Amazon Dynamo / DynamoDB', 'Redis CRDT (Active-Active)', 'Riak and Cassandra', 'Guild or leaderboard counters in MMOs'],
      promptTip:
        'Model shared game state as CRDTs: use a PN-Counter for scores and an LWW-Register (timestamp + node id tie-break) for ownership, let every region write locally, and gossip full or delta state periodically with a merge that is commutative, associative and idempotent.',
    },
  },
  {
    id: 'livelock',
    shortName: 'Livelock',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'tempo',
        label: 'Retry Tempo',
        min: 2,
        max: 12,
        step: 1,
        defaultValue: 6,
        unit: 'Hz',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: two overly polite agents meet in a corridor, both step aside to the same lane on the same tick, collide again and dance forever: CPU activity pegged at 100% while throughput stays at zero. ON: random backoff makes one agent wait longer, symmetry breaks and both pass.',
      whyItWorks:
        'Livelock is deadlock with motion: every participant keeps reacting, but a perfectly symmetric deterministic policy means they keep reacting identically. Randomised exponential backoff gives each retry a different, growing wait, so one party almost always acts first and the other sees a clear path. This is how Ethernet CSMA/CD and lock retry loops escape contention.',
      tryThis:
        'Press RESET CORRIDOR with the concept OFF and watch Wasted Retries climb while Useful Passes stays at 0. Turn the concept ON and reset: passes start flowing. Raise Retry Tempo to burn more CPU for nothing when OFF, and enable X-Ray to see the backoff timers and the activity vs throughput plot.',
      examples: ['Ethernet CSMA/CD backoff', 'Optimistic lock and CAS retry loops', 'Matchmaking retry storms', 'Two NPCs blocking each other in a doorway'],
      promptTip:
        'Break symmetry in retry logic: on conflict wait a random interval from an exponentially growing window (with jitter and a cap) instead of a fixed or identical delay, and give agents unique priorities or IDs so ties resolve deterministically.',
    },
  },
  {
    id: 'atomicity',
    shortName: 'Atomicity',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'delay',
        label: 'Step Delay',
        min: 150,
        max: 600,
        step: 50,
        defaultValue: 300,
        unit: 'ms',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: crash the server mid-trade and the player is left 100g poorer and without their Ore, but with no Relic Sword — value has vanished. ON: the same crash rolls back automatically and the player is exactly where they started, with zero lost items.',
      whyItWorks:
        'A trade is three writes that only make sense together. Without a transaction each write is durable on its own, so a crash exposes a half-applied world. A write-ahead log stages the changes and commits them as one unit; if the process dies before COMMIT, recovery discards the staged entries and replays nothing, preserving the conservation-of-value invariant.',
      tryThis:
        'With the crash armed (default) and the concept OFF, press EXECUTE TRADE and check Value Integrity. Turn the concept ON and run it again: the WAL shows BEGIN, STAGE 1, STAGE 2, ROLLBACK and your inventory is untouched. Click the crash button to disarm it and see a clean COMMIT. Enable X-Ray for the log and invariant check.',
      examples: ['Database transactions (ACID)', 'Auction-house and player trading systems', 'Save-game write-to-temp-then-rename', 'Steam / console purchase flows'],
      promptTip:
        'Make multi-step state changes atomic: write intent to a transaction log or staging copy, apply all steps against it, commit with a single atomic swap, and on crash or error roll back to the pre-transaction state. Assert that total value is conserved before and after.',
    },
  },
  {
    id: 'floating-point-determinism',
    shortName: 'Float Determinism',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'speed',
        label: 'Simulation Speed',
        min: 0.5,
        max: 6,
        step: 0.5,
        defaultValue: 2,
        unit: '×',
        format: (v) => `${v.toFixed(1)}×`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: two machines run the same 600-tick billiard simulation with the same code and inputs. They start identical, drift apart by a single bit, and within seconds the balls are in completely different places: DESYNC. ON: both machines stay bit-for-bit identical for every tick, forever, with 0 ULP of drift.',
      whyItWorks:
        'IEEE-754 float32 add, multiply and sqrt are exact-rounded, but compilers and CPUs are free to fuse a*b+c into one FMA (one rounding instead of two) and libm sin/cos may differ in the last bit. A collision-heavy simulation is chaotic, so a 1-ULP difference grows roughly exponentially. Fixed-point Q16.16 integer math (with a baked trig lookup table) is exact and identical on every CPU, so lockstep and replay stay in sync.',
      tryThis:
        'Watch the OFF run: balls start identical, then the red ghost lines appear in X-Ray as the 1-ULP gap explodes. Raise Simulation Speed to hit DESYNC sooner, then turn the concept ON and press RESET: drift stays at 0.000 px and the bit rows never light up red.',
      examples: ['Deterministic lockstep RTS (StarCraft, Age of Empires)', 'Rollback fighting games (GGPO)', 'Factorio and Dwarf Fortress save/replay', 'Fixed-point physics in Photon Quantum'],
      promptTip:
        'Make the gameplay simulation cross-platform deterministic: replace float math with Q16.16 or Q32.32 fixed-point (or a soft-float library), use lookup tables for trig, never use FMA or fast-math flags, avoid hash-map iteration order, and checksum the world state every N ticks to detect desync.',
    },
  },
  {
    id: 'large-world-coordinates-origin-rebasing',
    shortName: 'Origin Rebasing',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'dist',
        label: 'Distance from Origin',
        min: 1,
        max: 7,
        step: 0.001,
        defaultValue: 6.602,
        unit: 'm',
        format: (v) => {
          const x = Math.pow(10, v);
          const digit = Math.pow(10, Math.floor(Math.log10(x)) - 2);
          return `${Math.max(10, Math.round(x / digit) * digit).toLocaleString('en-US')} m`;
        },
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: at thousands of kilometres from (0,0) the spacecraft hull warps, the orbit path turns into stair-steps, and the whole view snaps in chunky jumps. ON: the same ship at the same distance glides perfectly smoothly, because the world quietly re-centres on the camera.',
      whyItWorks:
        'A float32 has only 24 significant bits. The farther a number is from zero, the more of those bits go to the whole-metre part and the fewer remain for the fraction: at about 4,000 km the spacing between representable values is 0.25 m, at 10,000 km it is 1 m. Floating-origin rebasing keeps positions in float64 on the CPU, subtracts a nearby origin (localPos = worldPos - origin), and only then rounds to float32, so the camera always sits near (0,0) where float32 is accurate to micrometres.',
      tryThis:
        'Drag Distance from Origin up to 10,000,000 m with the concept OFF and watch the ship distort, then slide it down toward 10 m and see the jitter vanish. Turn the concept ON at the maximum distance: smooth again, and X-Ray shows the origin shift counter ticking up.',
      examples: ['Kerbal Space Program (floating origin)', 'Space Engineers and Star Citizen (64-bit coordinates)', 'Unreal Engine 5 Large World Coordinates', 'Microsoft Flight Simulator'],
      promptTip:
        'Support huge worlds: store authoritative positions in float64 (or integer sector + local offset), render in camera-relative float32 by subtracting the origin on the CPU first, and shift the floating origin whenever the camera moves more than a threshold away from it, offsetting all live objects together.',
    },
  },
  {
    id: 'linearizability',
    shortName: 'Linearizability',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'overlap',
        label: 'Clock Overlap',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 35,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: P2 reads x = 2, and then, strictly later in real time, P3 reads x = 1. Time went backwards. ON: once any client has seen x = 2, every read that begins afterwards sees 2 or newer, as if one global register had been updated at a single instant.',
      whyItWorks:
        'A history is linearizable if every operation can be given a single linearization point somewhere between its invocation and its response, so that the points form a legal sequential history and respect real-time order (if A finished before B started, A comes first). Reads served from lagging replicas break this guarantee. Consensus or leader-ordered reads restore it. Operations that overlap in time may legally be ordered either way, which is why a wide Clock Overlap can hide the bug.',
      tryThis:
        'Press RUN SCENARIO with the concept OFF and watch the red stale read appear on P3. Raise Clock Overlap to near 100% and see the history become legal again because the calls overlap. Turn the concept ON and press RE-SHUFFLE a few times: it stays LINEARIZABLE. Enable X-Ray for the green linearization points.',
      examples: ['etcd and ZooKeeper (linearizable reads)', 'Google Spanner (external consistency)', 'Redis single-node and CockroachDB', 'Shared match state such as "who holds the flag"'],
      promptTip:
        'Make shared match state linearizable: route writes and reads through a single leader or a consensus group (Raft/Paxos), use read-index or leases so reads cannot be stale, and record operation histories in tests, then check them with a linearizability checker such as Jepsen Knossos or Porcupine.',
    },
  },
  {
    id: 'fuzzing',
    shortName: 'Fuzzing',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'rate',
        label: 'Mutation Rate',
        min: 50,
        max: 500,
        step: 10,
        defaultValue: 220,
        unit: '/s',
        format: (v) => `${Math.round(v)}/s`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: four hand-written test packets all pass, a perfect green wall, while three nasty crashes sit undetected in the decoder. ON: the fuzzer mutates packets hundreds of times a second, branch coverage climbs from 22% toward 96%, and the three crashes are found and reduced to tiny reproducers.',
      whyItWorks:
        'A coverage-guided fuzzer instruments the code under test, mutates inputs (bit flips, interesting integers, NaN bit patterns, splices) and keeps any input that reaches a branch never seen before. That feedback loop steers it deep into the parser far faster than random bytes. When an input crashes the target, a minimiser removes bytes while the same crash still reproduces. Hand-written examples only test the paths their author imagined.',
      tryThis:
        'With the concept OFF run the 4 manual tests and note the 22% coverage and 0 crashes. Turn it ON: watch the coverage bar climb, then enable X-Ray to see the 64-branch heatmap light up and flash white-red when a crash site fires. Raise Mutation Rate to find them sooner.',
      examples: ['AFL++ and libFuzzer', 'Google OSS-Fuzz', 'Game server packet parsers and save-file loaders', 'Console certification robustness tests'],
      promptTip:
        'Add a coverage-guided fuzz target for the network packet decoder: feed arbitrary bytes into decode(), seed the corpus with valid packets, add a dictionary of interesting values (NaN, 0, 255, field magic numbers), run under sanitizers, and fail CI on any crash, hang or assertion with the minimised input saved as a regression test.',
    },
  },
  {
    id: 'property-based-testing',
    shortName: 'Property Tests',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'seeds',
        label: 'Seeds per Run',
        min: 100,
        max: 2000,
        step: 100,
        defaultValue: 1000,
        unit: '',
        format: (v) => `${Math.round(v).toLocaleString('en-US')}`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: three hand-picked examples pass while a negative-quantity trade exploit sits in the engine. ON: random operation sequences find a violated invariant within a few seeds, and the failing trace is automatically shrunk from dozens of operations to a two-step counterexample you can read at a glance.',
      whyItWorks:
        'Property-based testing states universal invariants (gold is conserved, item counts never go negative, decode(encode(x)) == x) and checks them against many randomly generated operation sequences, including inputs no human would write. When one fails, shrinking repeatedly deletes operations and simplifies arguments while the failure persists, converging on a minimal reproducer.',
      tryThis:
        'Leave BUG INJECTED on and run the 3 unit tests with the concept OFF: all green. Turn the concept ON and watch the seed counter stop at the first failure, then enable X-Ray to watch the staircase shrink to the minimal Spawn(B), Trade(A to B, -1, Sword) pair. Toggle the bug OFF to see 1000 seeds pass cleanly.',
      examples: ['QuickCheck (Haskell) and Hypothesis (Python)', 'fast-check (TypeScript)', 'Jepsen-style randomised testing', 'Economy and trading-system invariants in MMOs'],
      promptTip:
        'Write property-based tests for the inventory and economy engine: generate random operation sequences with a fast-check arbitrary, assert conservation of total gold, non-negative item counts and encode/decode round-trips after every step, and let the library shrink failures to a minimal counterexample.',
    },
  },
  {
    id: 'systems-correctness',
    shortName: 'Sys Correctness',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'fault',
        label: 'Fault Injection',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 50,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: duplicated and re-ordered messages push wallets negative and some lobbies freeze in MATCHED forever. ON: the very same faults are rejected by the state machine or retried by a timeout, so nothing illegal ever happens and every lobby finishes.',
      whyItWorks:
        'Correctness has two independent halves. Safety says nothing bad ever happens (no double-spend, no illegal transition QUEUED to COMMITTED); it is enforced with guards, idempotency keys and invariants. Liveness says something good eventually happens (every queued player is matched and committed); it is enforced with timeouts, retries and failover. A system with only safety can deadlock politely, and one with only liveness can race ahead into corruption, so you need both.',
      tryThis:
        'Leave Fault Injection at 50% with the concept OFF and watch Safety flip to VIOLATED and Liveness to STUCK. Turn it ON: illegal transitions stay at 0 and every lobby keeps cycling. Enable X-Ray to see the IDLE, QUEUED, MATCHED, COMMITTED automaton and both assertions.',
      examples: ['Lamport safety/liveness properties', 'TLA+ models of matchmaking and trading', 'Steam / console trade and purchase flows', 'Game server lobby state machines'],
      promptTip:
        'Model the lobby and economy as an explicit state machine: allow only declared transitions, make commits idempotent with request ids, assert balance >= 0 as an invariant, and add timeouts with bounded retries so every non-terminal state eventually progresses. Test safety and liveness separately.',
    },
  },
  {
    id: 'liveness',
    shortName: 'Liveness',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'lease',
        label: 'Lease Timeout',
        min: 0.5,
        max: 4,
        step: 0.1,
        defaultValue: 1.5,
        unit: 's',
        format: (v) => `${v.toFixed(1)} s`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: the host crashes holding the room lock and every waiting player stares at WAITING FOR HOST... forever. ON: a few seconds later the lease expires, a healthy worker takes over, and the queue flows again.',
      whyItWorks:
        'A plain lock is safe (never two hosts) but not live: if the holder dies, nobody can ever acquire it. A lease is a lock with an expiry that the holder must keep renewing with heartbeats. When heartbeats stop, the lease runs out after the timeout and another worker can be elected. Stall time is bounded by roughly the lease timeout plus election time, trading failover speed against false positives from slow heartbeats.',
      tryThis:
        'With the concept OFF press CRASH LEADER and watch Max Wait climb without end. Turn it ON and crash again: the lease bar drains, the failover event fires and the queue resumes. Drag Lease Timeout to 4.0 s to feel slower recovery, and to 0.5 s for near-instant failover.',
      examples: ['etcd / ZooKeeper leader leases', 'Redis Redlock-style room locks', 'Kubernetes leader election', 'Dedicated game server fleets (Agones, GameLift)'],
      promptTip:
        'Guard each match room with a lease, not a bare lock: the host renews it with a heartbeat every timeout/3, expiry hands the room to another worker with a fencing token so a zombie host cannot write, and queued players show a bounded-wait message instead of waiting forever.',
    },
  },
  {
    id: 'serializability',
    shortName: 'Serializability',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'interleave',
        label: 'Interleaving',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 50,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: while a 50g transfer is in flight, the audit sees account A already debited and account B not yet credited, and reports 950g in a 1000g economy. ON: the audit always sees 1000g, as if it ran strictly before or strictly after the transfer.',
      whyItWorks:
        'A schedule is serializable when its outcome equals some serial execution of the same transactions. Two operations conflict if they touch the same item and at least one writes; each conflict adds an edge to the precedence graph, and the schedule is serializable exactly when that graph has no cycle. Two-phase locking or serializable snapshot isolation prevents cycles by delaying or aborting one side.',
      tryThis:
        'Move Interleaving to about 50% with the concept OFF: the graph grows a red Tx1 to Tx2 to Tx1 cycle and Total drops to 950g. Slide to 0% or 100% and the transactions no longer overlap. Turn the concept ON and drag through the whole range: always SERIALIZABLE. Press the TX2 button to switch to Interest +10%.',
      examples: ['PostgreSQL SERIALIZABLE (SSI)', 'Google Spanner', 'CockroachDB', 'Guild banks, auction houses and trade windows'],
      promptTip:
        'Run multi-account transfers and audits in serializable transactions: lock or version every row they touch, validate read/write conflicts at commit, retry the loser, and add a property test that total currency is conserved under random concurrent transactions.',
    },
  },
  {
    id: 'invariants',
    shortName: 'Invariants',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'stress',
        label: 'Stress Rate',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 35,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: an edge case quietly drives HP to -42, gold to NaN or the player to y = -99999, and the game keeps ticking until some unrelated crash much later. ON: the exact tick and operation that broke a rule is caught and repaired the moment it happens.',
      whyItWorks:
        'An invariant is a property that must hold after every state change: HP stays within 0 and MaxHP, gold is never negative, the total number of items is conserved, positions stay inside the world. Checking them cheaply every tick makes bugs fail fast, close to their cause, instead of surfacing as a mysterious crash minutes later when the corrupted value finally gets used.',
      tryThis:
        'Press INJECT EDGE CASE with the concept OFF and watch a card turn BROKEN while the sim keeps going, then watch the delayed fatal error. Turn it ON and inject again: the violation is caught on the same tick with the operation named. Raise Stress Rate to see many caught per second.',
      examples: ['assert() / debug checks in engine code', 'Design by contract (Eiffel, Dafny)', 'Anti-cheat server-side state validation', 'Rust debug_assert! and C++ contracts'],
      promptTip:
        'Add a checkInvariants(state) pass at the end of every simulation tick in dev and staging: assert hp in [0, maxHp], gold >= 0, conservation of item totals and position inside world bounds, and on failure log the previous tick, the operation that ran and a state diff, then clamp or abort.',
    },
  },
  {
    id: 'vacuously-true',
    shortName: 'Vacuously True',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'count',
        label: 'Filter / Spawn Count',
        min: 0,
        max: 20,
        step: 1,
        defaultValue: 0,
        unit: '',
        format: (v) => `${Math.round(v)} items`,
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: the suite proudly reports 100% GREEN PASS with 0 items checked, because a typo in a filter matched nothing. ON: the same run is stopped with a loud VACUOUS TEST BLOCKED (0 SAMPLES) warning.',
      whyItWorks:
        'A universal statement over an empty set is vacuously true: for all x in the empty set, P(x) holds, whatever P is. JavaScript [].every(fn) returns true for the same reason. If a filter, spawn function or fixture silently yields nothing, every for-all assertion passes without testing anything. A non-empty precondition (expect(items.length).toBeGreaterThan(0)) turns that silent pass into an explicit failure.',
      tryThis:
        'Press RUN SUITE with Filter / Spawn Count at 0 and the concept OFF: all green, 0 checked. Turn the concept ON: blocked. Raise the count to 8 for a REAL PASS, then press PLANT BUG to watch a real failure get caught.',
      examples: ['Jest / Vitest expect(arr.length).toBeGreaterThan(0)', 'Property-based tests that generate empty inputs', 'CI suites after a renamed tag or test fixture', 'Python all([]) and Rust iter().all() on empty iterators'],
      promptTip:
        'In tests, assert the sample is non-empty before every for-all check (expect(enemies.length).toBeGreaterThan(0)), or use a helper such as assertAllNonEmpty(items, predicate) that fails on zero samples, and report how many items each assertion actually checked.',
    },
  },
  {
    id: 'golden-snapshot-tests',
    shortName: 'Golden Snapshots',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'noise',
        label: 'Noise / Drift',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 15,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: physics drift and a renamed field slip through without a single red test. ON: the candidate world state is compared with the committed golden snapshot line by line, and the exact changed lines and mismatched hash light up.',
      whyItWorks:
        'A golden-master (snapshot) test serializes a deterministic result to a canonical text form, commits it as the approved baseline and diffs every later run against it. Hashing the serialization gives a cheap equality check (SHA-256 match or mismatch), while the line diff shows exactly which field changed. Intended changes are accepted by deliberately updating the golden file, which makes every behavior change a reviewed decision.',
      tryThis:
        'With the concept OFF press INJECT DRIFT and RUN SNAPSHOT DIFF: nothing is checked. Turn it ON and run again: the hashes differ and the diff hunk names the field. Raise Noise / Drift to see more lines change, then press UPDATE GOLDEN to accept the new baseline and watch the hashes match again.',
      examples: ['Jest toMatchSnapshot / insta (Rust)', 'Replay and save-file golden files', 'Physics regression scenes with state hashes', 'Rendering reference-image comparisons'],
      promptTip:
        'Add golden snapshot tests: run a fixed-seed deterministic simulation, serialize world state to canonical sorted-key JSON with rounded floats, compare to a committed golden file in CI, print a unified diff on mismatch, and require an explicit UPDATE_GOLDEN=1 run to accept changes.',
    },
  },
  {
    id: 'regression-gates',
    shortName: 'Regression Gates',
    category: 'multiplayer',
    color: '#06B6D4',
    stage: 'ui-net',
    params: [
      {
        id: 'strict',
        label: 'Budget Strictness',
        min: 0,
        max: 100,
        step: 5,
        defaultValue: 50,
        unit: '%',
      },
    ],
    explainer: {
      whatYouFeel:
        'OFF: every PR merges straight to main, including the one that adds 7.4 ms to the frame and the one that desyncs netcode, and the escaped-bug counter climbs. ON: the same PRs hit a red MERGE BLOCKED with the exact failing metric, and only clean PRs reach main.',
      whyItWorks:
        'A regression gate is an automated, objective check that must pass before a change can merge: build and type check, unit and property tests, a performance budget (a frame must stay under 16.6 ms for 60 fps), and visual or golden diffs. Ordering gates from cheap to expensive fails fast, and a stricter budget lowers the threshold so smaller regressions are caught at the cost of more false alarms.',
      tryThis:
        'Press INJECT PERF/BUG REGRESSION then SUBMIT PR with the concept OFF and watch main get slower and the escaped bugs rise. Turn it ON and repeat: the PR is blocked at the gate that caught it. Drag Budget Strictness to 0% to see the perf regression sneak through, and to 100% to demand the full 16.6 ms budget.',
      examples: ['GitHub required status checks and merge queues', 'Unity / Unreal build farms with perf budgets', 'Console certification (TRC / TCR) pipelines', 'Chromium and Mozilla perf regression bots'],
      promptTip:
        'Add merge gates in CI: typecheck and build, unit and property tests, a headless benchmark that fails if p95 frame time exceeds 16.6 ms or regresses more than a set percentage against main, and golden image or state-hash diffs, all required checks before merge with the failing metric printed in the PR.',
    },
  },
];

export const BUILT_UINET_MAP = new Map<string, UiNetConceptModule>(
  BUILT_UINET_CONCEPTS.map((c) => [c.id, c])
);
