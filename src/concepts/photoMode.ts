import { definePlatformerConcept } from '../stages/platformer/api';

interface PhotoModeConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const photoModeConcept = definePlatformerConcept<PhotoModeConceptState>({
  id: 'photo-mode',
  shortName: 'Photo Mode',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'zoom',
      label: 'Camera Zoom',
      min: 100,
      max: 250,
      step: 10,
      defaultValue: 140,
      unit: '×',
      detents: [100, 140, 200, 250],
      format: (v) => `${(v / 100).toFixed(1)}×`,
    },
    {
      id: 'frame',
      label: 'Frame Tilt / Letterbox',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 50,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A gorgeous ruined vista: glowing arches, drifting motes, bounce pads that fling you over the ruins. Leap off a pad, strike (J) at the top of the arc — that is the shot. OFF, pressing P does nothing: the world keeps moving, the HUD clutters the frame, and the perfect pose is gone in a heartbeat. ON, P (or the on-canvas PHOTO MODE button) freezes the exact mid-air frame, hides the gameplay HUD, and hands you a camera: scroll the zoom, pan with the move keys, tilt the frame and pull in letterbox bars, then hit CAPTURE (J / Z / Enter / click) for a flash and a counted snapshot. A split-second strike becomes a framed poster.',
    whyItWorks:
      'Photo mode turns a moment of play into a shareable artifact, which is free marketing and player expression in one. It only works because the simulation really stops: the freeze is a true skip of the fixed-timestep update, so the pose is exactly the frame you chose. The camera then becomes an independent transform on a still scene — zoom scales about the subject, pan offsets it, tilt rotates it — while hiding the HUD removes everything that is not the picture. Composition aids (rule of thirds, golden ratio, focal box) teach framing and raise the quality of what players share.',
    tryThis:
      'OFF: jump off a pad and press P mid-air — nothing happens. Toggle ON, leap, strike at the apex and press P. Drag Camera Zoom (1.0–2.5×), pan with A/D/W/S, push Frame Tilt / Letterbox, then press CAPTURE (J) a few times. Press P again to resume. X-Ray overlays the rule-of-thirds and golden-ratio grid with the focal-subject box.',
    examples: ['Ghost of Tsushima / Horizon (cinematic photo modes)', 'The Last of Us Part II (pose, filter and frame)', 'Forza Horizon (freeze-frame camera rigs)', 'Marvel\'s Spider-Man (mid-swing poster shots)', 'Super Mario Odyssey (snapshot mode)'],
    promptTip:
      'Build a 1700 px scenic vista (floor y=420, two bounce pads, two ruin-top ledges, glowing arches and floating motes). ON: P or the on-canvas PHOTO MODE button freezes the fixed-timestep sim mid-frame via an isFrozen pipeline, hides the gameplay HUD and scene labels, and unlocks Camera Zoom 1.0–2.5× (default 1.4×, scaled about the hero), pan (move/jump/down keys, clamped), and Frame Tilt / Letterbox 0–100% (default 50%: tilt = (frame−0.5)·10°, bars up to 12% of height each). CAPTURE (J/Z/Enter/click, ignored for 0.3 s after entering) fires a white flash and increments Shots Taken; P or EXIT resumes. OFF: P and the button do nothing. X-Ray: rule-of-thirds lines, golden-ratio spirals and a focal-subject box around the hero. Telemetry: Mode (PHOTO FROZEN / LIVE), Zoom ×, Shots Taken.',
  },
  createState: () => ({ _: 0 }),
  pipelines: {
    isFrozen: (frozen, ctx) => frozen || !!ctx.world.photo?.frozen,
  },
  getReadout({ world, params }) {
    const ph = world.photo;
    if (!ph) return '';
    const zoom = ph.on ? ph.zoom : ((params?.zoom ?? 140) as number) / 100;
    return `MODE ${ph.frozen ? 'PHOTO FROZEN' : 'LIVE'} · ZOOM ${zoom.toFixed(1)}× · SHOTS ${ph.shots}`;
  },
});
