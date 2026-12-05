import type { Crate, Dummy, Platform } from './api';

export interface ZoneLabel {
  x: number;
  y: number;
  code: string;
  title: string;
  hint: string;
}

export interface DangerZone {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneDef {
  id: string;
  worldWidth: number;
  worldHeight: number;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  labels: ZoneLabel[];
  dangerZones?: DangerZone[];
  createCrates: () => Crate[];
  createDummy: () => Dummy | null;
}

export const WORLD_HEIGHT = 540;

const makeCrate = (id: number, x: number, y: number, hp = 2): Crate => ({
  id,
  x,
  y,
  w: 38,
  h: 38,
  hp,
  maxHp: hp,
  broken: false,
  respawnTimer: 0,
  hitFlash: 0,
  wobble: 0,
});

const makeDummy = (x: number, y: number): Dummy => ({
  x,
  y,
  w: 36,
  h: 64,
  hitFlash: 0,
  tilt: 0,
  tiltVel: 0,
  hitCount: 0,
});

export const SCENES: Record<string, SceneDef> = {
  'coyote-time': {
    id: 'coyote-time',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 140,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 360, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      // 165px gap — feels punishing without Coyote Time, effortless with it!
      { x: 525, y: 420, w: 435, h: 120, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: [{ x: 360, y: 420, w: 165, h: 120 }],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · COYOTE TIME',
        title: 'THE LEDGE GAP',
        hint: 'Run right off the edge and press SPACE a split-second late',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'jump-buffering': {
    id: 'jump-buffering',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Ascending rhythm platforms designed for rapid bunny-hopping
      { x: 260, y: 342, w: 120, h: 18, kind: 'ledge' },
      { x: 430, y: 268, w: 120, h: 18, kind: 'ledge' },
      { x: 600, y: 194, w: 140, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 80,
        y: 120,
        code: 'SCENE · JUMP BUFFERING',
        title: 'RHYTHM STEPS',
        hint: 'Tap SPACE slightly before your feet touch down to chain jumps cleanly',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'squash-and-stretch': {
    id: 'squash-and-stretch',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 300,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Drop ledges to test light vs heavy landing squash
      { x: 140, y: 310, w: 120, h: 18, kind: 'ledge' },
      { x: 560, y: 240, w: 150, h: 18, kind: 'ledge' },
      { x: 370, y: 325, w: 110, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 120,
        code: 'SCENE · SQUASH & STRETCH',
        title: 'ELASTIC DROP ARENA',
        hint: 'Jump, drop from the high ledge, or press J to watch volume-preserving deformation',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  hitstop: {
    id: 'hitstop',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 250,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · HITSTOP',
        title: 'IMPACT DOJO',
        hint: 'Walk up and press J / Z / Click to strike the crates & training dummy',
      },
    ],
    createCrates: () => [
      makeCrate(1, 380, 382, 2),
      makeCrate(2, 424, 382, 2),
      makeCrate(3, 402, 344, 1),
      makeCrate(4, 640, 382, 2),
    ],
    createDummy: () => makeDummy(535, 356),
  },

  'screen-shake-trauma': {
    id: 'screen-shake-trauma',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 240,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // High drop ledge for heavy landing trauma
      { x: 110, y: 235, w: 140, h: 18, kind: 'ledge' },
      { x: 260, y: 325, w: 90, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 120,
        code: 'SCENE · SCREEN SHAKE',
        title: 'DEMOLITION YARD',
        hint: 'Smash crates (J / Click) or drop from the top ledge to trigger trauma² shake',
      },
    ],
    createCrates: () => [
      makeCrate(1, 410, 382, 2),
      makeCrate(2, 454, 382, 2),
      makeCrate(3, 498, 382, 2),
      makeCrate(4, 432, 344, 1),
      makeCrate(5, 476, 344, 1),
    ],
    createDummy: () => makeDummy(620, 356),
  },

  'camera-lead-look-ahead': {
    id: 'camera-lead-look-ahead',
    worldWidth: 2000,
    worldHeight: WORLD_HEIGHT,
    spawnX: 300,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 2000, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 2000, y: 0, w: 40, h: 540, kind: 'solid' },
      // Hurdles spaced down the track so seeing ahead matters
      { x: 640, y: 368, w: 54, h: 52, kind: 'solid' },
      { x: 960, y: 346, w: 58, h: 74, kind: 'solid' },
      { x: 1320, y: 368, w: 54, h: 52, kind: 'solid' },
      { x: 1640, y: 340, w: 62, h: 80, kind: 'solid' },
    ],
    labels: [
      {
        x: 160,
        y: 150,
        code: 'SCENE · CAMERA LOOK-AHEAD',
        title: 'SPRINT CORRIDOR',
        hint: 'Sprint right & turn around — watch how early you spot upcoming hurdles',
      },
      {
        x: 920,
        y: 150,
        code: 'HALFWAY MARK',
        title: 'TURN AROUND',
        hint: 'Flip direction to feel damped camera lead vs. locked center',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'randomized-variation-pitch-volume': {
    id: 'randomized-variation-pitch-volume',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 280,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · SFX VARIATION',
        title: 'FOLEY BOOTH',
        hint: 'Jump repeatedly (SPACE) or punch the dummy (J / Click) 5× in a row and listen!',
      },
    ],
    createCrates: () => [
      makeCrate(1, 560, 382, 2),
      makeCrate(2, 604, 382, 2),
    ],
    createDummy: () => makeDummy(450, 356),
  },

  sandbox: {
    id: 'sandbox',
    worldWidth: 2100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 360, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 515, y: 420, w: 360, h: 120, kind: 'solid' },
      { x: 590, y: 332, w: 96, h: 18, kind: 'ledge' },
      { x: 730, y: 266, w: 96, h: 18, kind: 'ledge' },
      { x: 875, y: 420, w: 540, h: 120, kind: 'solid' },
      { x: 1020, y: 318, w: 150, h: 18, kind: 'ledge' },
      { x: 1415, y: 420, w: 685, h: 120, kind: 'solid' },
      { x: 1620, y: 368, w: 56, h: 52, kind: 'solid' },
      { x: 1840, y: 342, w: 64, h: 78, kind: 'solid' },
      { x: 2100, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: [{ x: 360, y: 420, w: 155, h: 120 }],
    labels: [
      { x: 70, y: 165, code: 'ZONE 01', title: 'COYOTE GAP', hint: 'Coyote Time' },
      { x: 565, y: 165, code: 'ZONE 02', title: 'BUFFER STEPS', hint: 'Jump Buffering' },
      { x: 945, y: 165, code: 'ZONE 03', title: 'IMPACT YARD', hint: 'Hitstop · Shake · SFX' },
      { x: 1510, y: 165, code: 'ZONE 04', title: 'SPRINT CORRIDOR', hint: 'Camera Look-Ahead' },
    ],
    createCrates: () => [
      makeCrate(1, 960, 382, 2),
      makeCrate(2, 1004, 382, 2),
      makeCrate(3, 982, 344, 1),
      makeCrate(4, 1076, 280, 2),
      makeCrate(5, 1320, 382, 2),
    ],
    createDummy: () => makeDummy(1210, 356),
  },
};

export function getScene(sceneId: string): SceneDef {
  return SCENES[sceneId] ?? SCENES.sandbox;
}
