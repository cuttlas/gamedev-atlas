import * as THREE from 'three';

export interface SceneMetaEntry {
  code: string;
  title: string;
  hint: string;
  accent: string;
}

export interface SceneOrbitEntry {
  radius: number;
  targetY: number;
  theta?: number;
  phi?: number;
}

export interface Diorama3DSceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  floorGrid: THREE.GridHelper;
  envTex: THREE.Texture;
  orbit: {
    theta: number;
    phi: number;
    radius: number;
    targetY: number;
    dragging: boolean;
    lastX: number;
    lastY: number;
  };
  overlayCam: THREE.OrthographicCamera;
  getState: () => {
    enabled: boolean;
    params: Record<string, number>;
    xray: boolean;
  };
}

export interface Diorama3DSceneHooks {
  update: (time: number, dt: number) => string;
  renderFrame?: () => void;
  resizePost?: (pw: number, ph: number) => void;
  dispose?: () => void;
  overlayScene?: THREE.Scene | null;
  layoutOverlay?: (aspect: number) => void;
  autoOrbit?: boolean;
  placeCamera?: () => void;
}

export interface Registered3DScene {
  meta: SceneMetaEntry;
  orbit?: SceneOrbitEntry;
  setup: (ctx: Diorama3DSceneContext) => Diorama3DSceneHooks;
}

const REGISTRY = new Map<string, Registered3DScene>();

export function registerDiorama3DScene(id: string, entry: Registered3DScene): void {
  REGISTRY.set(id, entry);
}

export function getRegisteredDiorama3DScene(id: string): Registered3DScene | undefined {
  return REGISTRY.get(id);
}
