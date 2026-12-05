import type { StageId } from '../catalog/catalogData';

export interface StageInfo {
  id: StageId;
  name: string;
  tagline: string;
  tech: string;
  status: 'playable' | 'planned';
}

export const STAGES: StageInfo[] = [
  {
    id: 'platformer',
    name: 'Stage 1 · 2D Action-Platformer',
    tagline: 'Controls, jump forgiveness, impact, camera motion, and procedural juice.',
    tech: 'Deterministic 60Hz Canvas',
    status: 'playable',
  },
  {
    id: 'ui-net',
    name: 'Stage 2 · UI & Network Lab',
    tagline: 'Latency simulation, client prediction, rollback, Fitts’s law, and diegetic UI.',
    tech: 'Split Client/Server Sim',
    status: 'planned',
  },
  {
    id: '3d-diorama',
    name: 'Stage 3 · 3D Shader Diorama',
    tagline: 'PBR materials, shadows, reflections, sky/water, camera optics, and foliage.',
    tech: 'Three.js / WebGL',
    status: 'planned',
  },
  {
    id: 'audio',
    name: 'Stage 4 · Spatial Audio Studio',
    tagline: 'HRTF positioning, wall occlusion, Doppler shift, reverb zones, and dynamic music.',
    tech: 'Web Audio API',
    status: 'planned',
  },
  {
    id: 'profiler',
    name: 'Stage 5 · Profiler & Systems Lab',
    tagline: 'Frame budgets, draw-call batching, culling, heatmaps, and regression gates.',
    tech: 'Live Telemetry Canvas',
    status: 'planned',
  },
];
