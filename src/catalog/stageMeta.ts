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
    tagline: 'Latency simulation, client prediction, interpolation, optimistic UI, Fitts’s & Hick’s laws.',
    tech: 'Split Client/Server Sim',
    status: 'playable',
  },
  {
    id: '3d-diorama',
    name: 'Stage 3 · 3D Shader Diorama',
    tagline: 'PBR materials, shadow maps, Fresnel shaders, atmospheric fog, and animated foliage.',
    tech: 'Three.js / WebGL',
    status: 'playable',
  },
  {
    id: 'audio',
    name: 'Stage 4 · Spatial Audio Studio',
    tagline: 'HRTF positioning, wall occlusion, convolution reverb zones, Doppler shift, and adaptive music.',
    tech: 'Web Audio API',
    status: 'playable',
  },
  {
    id: 'profiler',
    name: 'Stage 5 · Profiler & Systems Lab',
    tagline: 'Frustum culling, LODs, 16.6ms frame budgets, overdraw heatmaps, and playtest telemetry.',
    tech: 'Live Telemetry Canvas',
    status: 'playable',
  },
];
