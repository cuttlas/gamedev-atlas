import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface Diorama3DStageProps {
  conceptId: string;
  enabled: boolean;
  params: Record<string, number>;
  xray: boolean;
  resetSignal: number;
  onReadout: (text: string) => void;
}

const SCENE_META: Record<string, { code: string; title: string; hint: string; accent: string }> = {
  'pbr-physically-based-rendering': {
    code: 'SCENE · PBR LIGHTING',
    title: 'MATERIAL TURNTABLE',
    hint: 'Drag to orbit — slide Roughness & Metalness, then toggle PBR OFF for legacy diffuse',
    accent: '#FACC15',
  },
  'shadow-maps': {
    code: 'SCENE · SHADOW MAPS',
    title: 'SUNLIT MONOLITHS',
    hint: 'Drag to orbit & sweep Sun Angle — toggle OFF to see objects lose spatial grounding',
    accent: '#8B5CF6',
  },
  fresnel: {
    code: 'SCENE · FRESNEL RIM',
    title: 'GRAZING-ANGLE SHADER',
    hint: 'Drag to orbit — watch the rim glow wrap around the silhouette (X-Ray shows raw 1 - N·V)',
    accent: '#EC4899',
  },
  'height-fog': {
    code: 'SCENE · ATMOSPHERIC FOG',
    title: 'MISTY PILLAR CANYON',
    hint: 'Drag to orbit & tune Fog Density — toggle OFF to feel distant pillars flatten together',
    accent: '#0EA5E9',
  },
  'wind-animation-trunk-branch-leaf': {
    code: 'SCENE · WIND ANIMATION',
    title: 'PINE GROVE ISLAND',
    hint: 'Drag to orbit — watch travelling gusts ripple across trunks, branches, and grass blades',
    accent: '#22C55E',
  },
  'linear-colour-space': {
    code: 'SCENE · LINEAR COLOR SPACE',
    title: 'WARM / COOL LIGHT FALLOFF',
    hint: 'Toggle OFF to light in gamma space — midtones turn muddy and falloff clips (X-Ray shows raw light contours)',
    accent: '#FACC15',
  },
  'tone-mapping-aces-agx': {
    code: 'SCENE · TONE MAPPING',
    title: 'HDR CRYSTAL CHAMBER',
    hint: 'Compare ACES vs no tone mapping — raise Exposure and watch OFF clip to flat colour (X-Ray plots the curves)',
    accent: '#6366F1',
  },
  vignetting: {
    code: 'SCENE · VIGNETTING',
    title: 'SUNLIT GOLD ARTIFACT',
    hint: 'Toggle OFF for flat edge-to-edge brightness — tune Strength & Radius (X-Ray draws the falloff rings)',
    accent: '#6366F1',
  },
  'bloom-glare': {
    code: 'SCENE · BLOOM / GLARE',
    title: 'NEON MONOLITH VAULT',
    hint: 'Toggle OFF for hard-edged pixels with zero glow — tune Threshold & Strength (X-Ray shows the bright-pass mask)',
    accent: '#6366F1',
  },
  'chromatic-aberration': {
    code: 'SCENE · CHROMATIC ABERRATION',
    title: 'PRISM WIREFRAME HALL',
    hint: 'Look at the white edges near the frame corners — slide Dispersion (X-Ray draws the R / G / B sampling rings)',
    accent: '#6366F1',
  },
  'depth-of-field-bokeh': {
    code: 'SCENE · DEPTH OF FIELD',
    title: 'LANTERN CORRIDOR (4 / 8 / 14 m)',
    hint: 'Drag to look around — slide Focus Distance & Aperture (X-Ray shows the CoC map: green sharp, magenta near, cyan far)',
    accent: '#6366F1',
  },
};

const SCENE_ORBIT: Record<string, { radius: number; targetY: number }> = {
  'height-fog': { radius: 14, targetY: 1.5 },
  'linear-colour-space': { radius: 8.5, targetY: 1.0 },
  'tone-mapping-aces-agx': { radius: 8.2, targetY: 1.6 },
  vignetting: { radius: 8.8, targetY: 1.6 },
  'bloom-glare': { radius: 10.5, targetY: 2.0 },
  'chromatic-aberration': { radius: 9.5, targetY: 1.8 },
};

const FSQ_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Full-screen quad runner for post-processing passes (swap the material, pick a target, draw). */
function createFullscreenPass(renderer: THREE.WebGLRenderer) {
  const passScene = new THREE.Scene();
  const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  passScene.add(quad);
  return {
    run(material: THREE.Material, target: THREE.WebGLRenderTarget | null) {
      quad.material = material;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(passScene, passCam);
      renderer.setRenderTarget(null);
    },
    dispose() {
      quad.geometry.dispose();
    },
  };
}

function makePostRT(
  w: number,
  h: number,
  opts: { samples?: number; depth?: boolean; depthTexture?: THREE.DepthTexture } = {}
) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: opts.depth ?? false,
    samples: opts.samples ?? 0,
    ...(opts.depthTexture ? { depthTexture: opts.depthTexture } : {}),
  });
}

function makePostMaterial(
  uniforms: Record<string, THREE.IUniform>,
  fragmentShader: string,
  toneMapped = false
) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FSQ_VERT,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped,
  });
}

/** Thin cylindrical beam between two points (used for crisp wireframe edges). */
function addBeam(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  geo: THREE.CylinderGeometry
) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const beam = new THREE.Mesh(geo, mat);
  beam.position.copy(a).addScaledVector(dir, 0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  beam.scale.set(radius, len, radius);
  parent.add(beam);
}

/** Raw sRGB (0–1) components of a hex colour, bypassing Three's colour management. */
function srgbVec(hex: number): THREE.Vector3 {
  return new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
}

/** sRGB OETF: linear light -> encoded display value. */
function srgbEncode(c: number): number {
  const x = Math.max(0, Math.min(1, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

/** Same grey-axis transfer as THREE.ACESFilmicToneMapping (exposure/0.6 pre-scale + RRT/ODT fit). */
function acesGray(v: number, exposure: number): number {
  const c = (v * exposure) / 0.6;
  const a = c * (c + 0.0245786) - 0.000090537;
  const b = c * (0.983729 * c + 0.432951) + 0.238081;
  return Math.max(0, Math.min(1, a / b));
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const o = obj as THREE.Mesh;
    o.geometry?.dispose();
    if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
    else o.material?.dispose();
  });
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c0c12);

  // Studio softboxes (warm key, cool fill, bright overhead strip)
  const panels: Array<{ pos: [number, number, number]; scale: [number, number, number]; color: number }> = [
    { pos: [6, 5, 4], scale: [4, 4, 0.2], color: 0xffd7a8 },
    { pos: [-6, 3, -2], scale: [5, 3, 0.2], color: 0x5cc8ff },
    { pos: [0, 8, 0], scale: [8, 0.2, 8], color: 0xffffff },
    { pos: [0, 2, -7], scale: [6, 3, 0.2], color: 0xff6b4a },
  ];
  for (const p of panels) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: p.color })
    );
    mesh.position.set(...p.pos);
    mesh.scale.set(...p.scale);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export const Diorama3DStage: React.FC<Diorama3DStageProps> = ({
  conceptId,
  enabled,
  params,
  xray,
  resetSignal,
  onReadout,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ enabled, params, xray, onReadout });
  propsRef.current = { enabled, params, xray, onReadout };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09090d);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);

    // Drag-to-orbit camera state
    const orbit = {
      theta: 0.65,
      phi: 1.08,
      radius: SCENE_ORBIT[conceptId]?.radius ?? 7.8,
      targetY: SCENE_ORBIT[conceptId]?.targetY ?? 1.0,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    const onPointerDown = (e: PointerEvent) => {
      orbit.dragging = true;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbit.dragging) return;
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.theta -= dx * 0.008;
      orbit.phi = Math.max(0.32, Math.min(1.48, orbit.phi - dy * 0.007));
    };
    const onPointerUp = (e: PointerEvent) => {
      orbit.dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Base lighting + studio environment
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(0xdce6ff, 0x1b1a22, 0.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const d = 7;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    // Subtle ground grid helper for spatial reference
    const floorGrid = new THREE.GridHelper(24, 24, 0x2c2c38, 0x181820);
    floorGrid.position.y = 0.01;
    scene.add(floorGrid);

    // Per-concept scene setup & tick hook
    let updateScene: (time: number, dt: number) => string = () => '3D READY';

    // Optional screen-space overlay pass (post effects / X-Ray plots) drawn after the 3D scene
    let overlayScene: THREE.Scene | null = null;
    let layoutOverlay: (aspect: number) => void = () => {};
    const overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);

    // Optional full post-processing pipeline (replaces the direct scene render) + camera override
    let renderFrame: (() => void) | null = null;
    let resizePost: (pw: number, ph: number) => void = () => {};
    let disposePost: () => void = () => {};
    let autoOrbit = true;
    let placeCamera: (() => void) | null = null;
    const postSize = new THREE.Vector2(0, 0);

    if (conceptId === 'pbr-physically-based-rendering') {
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.9, 0.4, 32),
        new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.75, metalness: 0.1 })
      );
      plinth.position.y = 0.2;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const pbrMat = new THREE.MeshStandardMaterial({
        color: 0xf5b82e,
        roughness: 0.25,
        metalness: 0.85,
        envMapIntensity: 1.4,
      });
      const legacyMat = new THREE.MeshLambertMaterial({ color: 0xf5b82e });

      const knot: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
        new THREE.TorusKnotGeometry(1.05, 0.34, 128, 28),
        pbrMat
      );
      knot.position.set(-0.3, 1.9, 0);
      knot.castShadow = true;
      scene.add(knot);

      const orb: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 48, 32),
        pbrMat
      );
      orb.position.set(1.75, 1.15, 0.6);
      orb.castShadow = true;
      scene.add(orb);

      const wireMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true, transparent: true, opacity: 0.25 });
      const knotWire = new THREE.Mesh(knot.geometry, wireMat);
      knot.add(knotWire);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const r = p.roughness ?? 0.25;
        const m = p.metalness ?? 0.85;
        pbrMat.roughness = r;
        pbrMat.metalness = m;
        knot.material = on ? pbrMat : legacyMat;
        orb.material = on ? pbrMat : legacyMat;
        scene.environment = on ? envTex : null;
        knotWire.visible = xOn;
        knot.rotation.y = t * 0.45;
        knot.rotation.x = Math.sin(t * 0.35) * 0.25;
        return on ? `R ${r.toFixed(2)} · M ${m.toFixed(2)}` : 'LEGACY LAMBERT';
      };
    } else if (conceptId === 'shadow-maps') {
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(11, 0.3, 11),
        new THREE.MeshStandardMaterial({ color: 0x20202a, roughness: 0.85, metalness: 0.05 })
      );
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      scene.add(floor);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3dc, roughness: 0.7, metalness: 0.08 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.35, metalness: 0.3 });

      const pillarPositions: Array<[number, number, number, number]> = [
        [-2.2, 2.8, -1.6, 0.75],
        [-2.2, 2.8, 1.4, 0.75],
        [1.8, 3.6, -1.2, 0.9],
        [0.4, 1.6, 2.0, 0.85],
      ];
      for (const [x, h, z, w] of pillarPositions) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), stoneMat);
        col.position.set(x, h / 2, z);
        col.castShadow = true;
        col.receiveShadow = true;
        scene.add(col);
      }

      // Floating bridge arch
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.35, 1.0), accentMat);
      bridge.position.set(-0.2, 2.9, -1.4);
      bridge.castShadow = true;
      bridge.receiveShadow = true;
      scene.add(bridge);

      const floater = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), accentMat);
      floater.position.set(0.2, 1.8, 0.4);
      floater.castShadow = true;
      scene.add(floater);

      const sunHelper = new THREE.CameraHelper(keyLight.shadow.camera);
      scene.add(sunHelper);

      const sunSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xf5b82e })
      );
      scene.add(sunSphere);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const deg = p.sunAngle ?? 55;
        const rad = (deg * Math.PI) / 180;
        const dist = 9;
        keyLight.position.set(Math.cos(rad) * dist, Math.max(1.8, Math.sin(rad) * dist), 3.5);
        sunSphere.position.copy(keyLight.position).multiplyScalar(0.68);
        keyLight.castShadow = on;
        sunHelper.visible = xOn;
        sunHelper.update();
        floater.position.y = 1.8 + Math.sin(t * 1.8) * 0.35;
        floater.rotation.y = t * 0.9;
        return on ? `SUN ${deg}° · PCF SOFT` : 'SHADOWS OFF';
      };
    } else if (conceptId === 'fresnel') {
      const uniforms = {
        uPower: { value: 2.75 },
        uIntensity: { value: 1.3 },
        uEnabled: { value: 1.0 },
        uXray: { value: 0.0 },
        uBaseColor: { value: new THREE.Color(0x1b1726) },
        uRimColor: { value: new THREE.Color(0xec4899) },
      };

      const fresnelMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 vNormalW;
          varying vec3 vPosW;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vPosW = worldPos.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: `
          uniform float uPower;
          uniform float uIntensity;
          uniform float uEnabled;
          uniform float uXray;
          uniform vec3 uBaseColor;
          uniform vec3 uRimColor;
          varying vec3 vNormalW;
          varying vec3 vPosW;
          void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(cameraPosition - vPosW);
            float ndotv = max(dot(N, V), 0.0);
            float fres = pow(1.0 - ndotv, uPower);

            if (uXray > 0.5 && uEnabled > 0.5) {
              gl_FragColor = vec4(vec3(fres), 1.0);
              return;
            }

            vec3 L = normalize(vec3(0.5, 0.8, 0.4));
            float diff = max(dot(N, L), 0.0) * 0.45 + 0.25;
            vec3 col = uBaseColor * diff;
            if (uEnabled > 0.5) {
              col += uRimColor * fres * uIntensity;
            }
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });

      const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 2), fresnelMat);
      crystal.position.y = 1.9;
      scene.add(crystal);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 24, 64), fresnelMat);
      ring.position.y = 1.9;
      scene.add(ring);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const pow = p.power ?? 2.75;
        const inten = p.intensity ?? 1.3;
        uniforms.uPower.value = pow;
        uniforms.uIntensity.value = inten;
        uniforms.uEnabled.value = on ? 1.0 : 0.0;
        uniforms.uXray.value = xOn ? 1.0 : 0.0;
        crystal.rotation.y = t * 0.4;
        ring.rotation.x = Math.PI * 0.35 + Math.sin(t * 0.7) * 0.25;
        ring.rotation.y = -t * 0.55;
        return on ? `POW ${pow.toFixed(2)} · ${inten.toFixed(1)}×` : 'FLAT DIFFUSE';
      };
    } else if (conceptId === 'height-fog') {
      const fogColor = new THREE.Color(0x101826);
      scene.background = fogColor;
      const fog = new THREE.FogExp2(fogColor.getHex(), 0.06);

      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2a3242, roughness: 0.85, metalness: 0.1 });
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      // Generate a dramatic receding canyon of monolith pillars
      for (let i = 0; i < 28; i++) {
        const ringIdx = Math.floor(i / 4);
        const angle = (i % 4) * (Math.PI / 2) + ringIdx * 0.52;
        const dist = 3.2 + ringIdx * 2.9;
        const h = 2.4 + ((i * 19) % 7) * 0.9;
        const w = 0.85 + (i % 3) * 0.35;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), pillarMat);
        mesh.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist);
        scene.add(mesh);

        if (i % 3 === 0) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.15, w * 0.9), beaconMat);
          cap.position.set(mesh.position.x, h + 0.1, mesh.position.z);
          scene.add(cap);
        }
      }

      // Low-lying height-fog mist strata hovering near the canyon floor
      const darkBg = new THREE.Color(0x09090d);
      const mistPlanes: THREE.Mesh[] = [];
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      for (const y of [0.35, 0.9, 1.55]) {
        const plane = new THREE.Mesh(new THREE.CircleGeometry(22, 32), mistMat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = y;
        scene.add(plane);
        mistPlanes.push(plane);
      }

      // X-Ray depth rings on floor
      const depthRings = new THREE.Group();
      for (const r of [4, 8, 12, 16]) {
        const ringGeo = new THREE.RingGeometry(r - 0.05, r + 0.05, 48);
        const ringMesh = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
        );
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.y = 0.04;
        depthRings.add(ringMesh);
      }
      scene.add(depthRings);

      updateScene = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const density = p.density ?? 0.06;
        fog.density = density;
        scene.fog = on ? fog : null;
        scene.background = on ? fogColor : darkBg;
        mistMat.opacity = on ? Math.min(0.16, density * 1.4) : 0;
        for (const mp of mistPlanes) mp.visible = on;
        depthRings.visible = xOn;
        return on ? `FOG ${Math.round(density * 1000)}%` : 'NO FOG (FLAT)';
      };
    } else if (conceptId === 'wind-animation-trunk-branch-leaf') {
      // Floating turf island
      const island = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 3.2, 0.5, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e2620, roughness: 0.9 })
      );
      island.position.y = -0.25;
      island.receiveShadow = true;
      scene.add(island);

      const turfTop = new THREE.Mesh(
        new THREE.CylinderGeometry(3.85, 3.85, 0.12, 24),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 })
      );
      turfTop.position.y = 0.04;
      turfTop.receiveShadow = true;
      scene.add(turfTop);

      // 5 multi-tiered low-poly pines
      interface TreeRig {
        root: THREE.Group;
        top: THREE.Group;
        x: number;
        z: number;
      }
      const trees: TreeRig[] = [];
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 });
      const leafHiMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.7 });

      const treeCoords: Array<[number, number, number]> = [
        [-1.6, -0.9, 1.15],
        [1.5, -1.2, 1.0],
        [0.0, -0.2, 1.3],
        [-1.2, 1.4, 0.9],
        [1.7, 1.1, 1.05],
      ];

      for (const [x, z, scale] of treeCoords) {
        const root = new THREE.Group();
        root.position.set(x, 0.08, z);
        root.scale.setScalar(scale);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.0, 6), trunkMat);
        trunk.position.y = 0.5;
        trunk.castShadow = true;
        root.add(trunk);

        const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.1, 7), leafMat);
        tier1.position.y = 1.25;
        tier1.castShadow = true;
        root.add(tier1);

        const top = new THREE.Group();
        top.position.y = 1.6;
        const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.95, 7), leafHiMat);
        tier2.position.y = 0.35;
        tier2.castShadow = true;
        top.add(tier2);
        root.add(top);

        scene.add(root);
        trees.push({ root, top, x, z });
      }

      // 72 individual grass blades across the island
      const blades: Array<{ mesh: THREE.Mesh; x: number; z: number }> = [];
      const bladeGeo = new THREE.ConeGeometry(0.045, 0.42, 3);
      bladeGeo.translate(0, 0.21, 0);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.8 });

      for (let i = 0; i < 72; i++) {
        const a = i * 2.39996;
        const r = 0.4 + Math.sqrt(i / 72) * 3.1;
        const bx = Math.cos(a) * r;
        const bz = Math.sin(a) * r;
        const mesh = new THREE.Mesh(bladeGeo, bladeMat);
        mesh.position.set(bx, 0.08, bz);
        mesh.rotation.y = a;
        scene.add(mesh);
        blades.push({ mesh, x: bx, z: bz });
      }

      // X-Ray wind ribbons
      const windLines = new THREE.Group();
      for (let i = -2; i <= 2; i++) {
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.03, 0.03),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
        );
        line.position.set(0, 1.3 + (i % 2) * 0.6, i * 1.1);
        windLines.add(line);
      }
      scene.add(windLines);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const str = on ? (p.strength ?? 1.2) : 0;
        const spd = p.speed ?? 1.75;

        for (const tr of trees) {
          const phase = tr.x * 0.7 + tr.z * 0.4;
          const gust = Math.sin(t * spd * 1.3 - phase) * 0.09 * str;
          const secondary = Math.sin(t * spd * 2.6 - phase + 0.8) * 0.11 * str;
          tr.root.rotation.z = -gust;
          tr.top.rotation.z = -secondary;
        }

        for (const b of blades) {
          const wave = Math.sin(t * spd * 2.8 - b.x * 1.1 - b.z * 0.5);
          b.mesh.rotation.z = -(0.12 + wave * 0.28) * str;
        }

        windLines.visible = xOn && on;
        if (windLines.visible) {
          windLines.children.forEach((child, idx) => {
            child.position.x = ((t * spd * 2.5 + idx * 1.7) % 8) - 4;
          });
        }

        return on ? `FORCE ${str.toFixed(1)}× · ${spd.toFixed(1)}Hz` : 'STATIC (FROZEN)';
      };
    } else if (conceptId === 'linear-colour-space') {
      renderer.toneMapping = THREE.NoToneMapping;
      scene.environment = null;
      scene.background = new THREE.Color(0x0b0b10);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;

      // Shared uniforms: both modes use identical lights, albedo and attenuation — only the colour-space handling differs
      const shared = {
        uPosA: { value: new THREE.Vector3() },
        uPosB: { value: new THREE.Vector3() },
        uColA: { value: srgbVec(0xffa347) },
        uColB: { value: srgbVec(0x5a9dff) },
        uIntensity: { value: 1.0 },
        uLinear: { value: 1.0 },
        uXray: { value: 0.0 },
      };
      const lightVert = `
        varying vec3 vN;
        varying vec3 vP;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `;
      const lightFrag = `
        uniform vec3 uPosA, uPosB, uColA, uColB, uAlbedo;
        uniform float uIntensity, uLinear, uXray;
        varying vec3 vN;
        varying vec3 vP;

        vec3 toLinear(vec3 c) {
          return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
        }
        vec3 toSrgb(vec3 c) {
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
        }
        // Lambert * inverse-square-style attenuation, returned as a scalar irradiance
        float irradiance(vec3 pos, vec3 N) {
          vec3 d = pos - vP;
          float r2 = dot(d, d);
          float ndl = max(dot(N, d * inversesqrt(r2)), 0.0);
          return uIntensity * 9.0 / (r2 + 2.0) * ndl;
        }
        void main() {
          vec3 N = normalize(vN);
          float eA = irradiance(uPosA, N);
          float eB = irradiance(uPosB, N);
          vec3 rad;
          vec3 outCol;
          if (uLinear > 0.5) {
            // Correct: decode sRGB -> linear, light in linear, encode once at the end
            vec3 alb = toLinear(uAlbedo);
            rad = alb * (toLinear(uColA) * eA + toLinear(uColB) * eB) + alb * 0.02;
            outCol = toSrgb(clamp(rad, 0.0, 1.0));
          } else {
            // Naive: do lighting math directly on gamma-encoded values and display them as-is
            rad = uAlbedo * (uColA * eA + uColB * eB) + uAlbedo * 0.02;
            outCol = clamp(rad, 0.0, 1.0);
          }
          if (uXray > 0.5) {
            float lum = dot(rad, vec3(0.2126, 0.7152, 0.0722));
            float v = clamp(lum, 0.0, 1.0);
            float f = fract(v * 10.0);
            float line = 1.0 - smoothstep(0.0, 0.07, min(f, 1.0 - f));
            vec3 xr = mix(vec3(v) * 0.55, vec3(0.98, 0.8, 0.08), line);
            if (max(rad.r, max(rad.g, rad.b)) > 1.0) xr = mix(xr, vec3(1.0, 0.0, 0.4), 0.6);
            outCol = xr;
          }
          gl_FragColor = vec4(outCol, 1.0);
        }
      `;
      const makeLitMat = (albedoHex: number) =>
        new THREE.ShaderMaterial({
          uniforms: { ...shared, uAlbedo: { value: srgbVec(albedoHex) } },
          vertexShader: lightVert,
          fragmentShader: lightFrag,
        });

      const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), makeLitMat(0x8a8a94));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const sphereGeo = new THREE.SphereGeometry(1, 64, 48);
      [
        { x: -2.5, hex: 0xd9695a },
        { x: 0, hex: 0xc8c8c8 },
        { x: 2.5, hex: 0x4fb0a8 },
      ].forEach(({ x, hex }) => {
        const m = new THREE.Mesh(sphereGeo, makeLitMat(hex));
        m.position.set(x, 1, 0);
        scene.add(m);
      });

      const markerA = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffa347 }));
      const markerB = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5a9dff }));
      scene.add(markerA, markerB);

      // X-Ray: half-power falloff rings projected on the floor under each light
      const ringGeo = new THREE.RingGeometry(0.97, 1, 96);
      const ringA = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffa347, side: THREE.DoubleSide }));
      const ringB = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x5a9dff, side: THREE.DoubleSide }));
      for (const r of [ringA, ringB]) {
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.02;
        scene.add(r);
      }

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const inten = p.intensity ?? 1.0;
        const a = t * 0.3;
        shared.uPosA.value.set(Math.cos(a) * 4.2, 2.6, Math.sin(a) * 3.2 + 1.2);
        shared.uPosB.value.set(Math.cos(a + Math.PI) * 4.2, 1.8, Math.sin(a + Math.PI) * 3.2 + 1.2);
        shared.uIntensity.value = inten;
        shared.uLinear.value = on ? 1.0 : 0.0;
        shared.uXray.value = xOn ? 1.0 : 0.0;
        markerA.position.copy(shared.uPosA.value);
        markerB.position.copy(shared.uPosB.value);

        // Radius on the floor where attenuation 9·I/(r²+2) drops to 0.5 (r² = 18·I − 2)
        const r2 = 18 * inten - 2;
        const place = (ring: THREE.Mesh, pos: THREE.Vector3) => {
          const rr = Math.sqrt(Math.max(0.01, r2 - pos.y * pos.y));
          ring.scale.set(rr, rr, 1);
          ring.position.x = pos.x;
          ring.position.z = pos.z;
          ring.visible = xOn;
        };
        place(ringA, shared.uPosA.value);
        place(ringB, shared.uPosB.value);

        // 18% light reflected: what the monitor should show vs what each pipeline shows
        const shown = on ? Math.round(srgbEncode(0.18) * 255) : Math.round(0.18 * 255);
        return on
          ? `LINEAR ✓ · 18% → ${shown}/255 · ${inten.toFixed(1)}×`
          : `GAMMA MATH ✗ · 18% → ${shown}/255 (−${Math.round((1 - shown / Math.round(srgbEncode(0.18) * 255)) * 100)}%) · ${inten.toFixed(1)}×`;
      };
    } else if (conceptId === 'tone-mapping-aces-agx') {
      scene.environment = null;
      scene.background = new THREE.Color(0x020204);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;

      // Dark chamber (room box viewed from inside)
      const chamber = new THREE.Mesh(
        new THREE.BoxGeometry(22, 12, 22),
        new THREE.MeshStandardMaterial({ color: 0x16161f, roughness: 0.85, metalness: 0.0, side: THREE.BackSide })
      );
      chamber.position.y = 6;
      scene.add(chamber);

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(2.7, 3.0, 0.35, 48),
        new THREE.MeshStandardMaterial({ color: 0x15151d, roughness: 0.25, metalness: 0.2 })
      );
      plinth.position.y = 0.175;
      scene.add(plinth);

      // HDR emissive crystals: emissive colour × emissiveIntensity routinely exceeds 1.0
      const crystalDefs = [
        { hex: 0x00e5ff, inten: 3.5, x: -2.1, z: 0.9, h: 1.7 },
        { hex: 0xff2bd6, inten: 4.0, x: 2.0, z: 0.9, h: 1.5 },
        { hex: 0xff7a18, inten: 6.0, x: 0.0, z: -0.2, h: 2.4 },
        { hex: 0x7dff3a, inten: 3.0, x: -1.2, z: -1.6, h: 1.3 },
        { hex: 0x7a5cff, inten: 5.0, x: 1.4, z: -1.7, h: 1.6 },
      ];
      const crystalGeo = new THREE.OctahedronGeometry(0.62, 0);
      const crystals = crystalDefs.map((d) => {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x222230,
          roughness: 0.2,
          metalness: 0.1,
          emissive: new THREE.Color(d.hex),
          emissiveIntensity: d.inten,
        });
        const m = new THREE.Mesh(crystalGeo, mat);
        m.scale.set(1, d.h / 1.1, 1);
        m.position.set(d.x, 0.35 + d.h * 0.62 * 0.9, d.z);
        scene.add(m);
        return { mesh: m, mat, base: d.inten, baseY: m.position.y };
      });

      // Coloured splash lights so the glow actually lights the room
      const splash = [
        { hex: 0x00e5ff, pos: [-2.4, 1.6, 1.6] as const, base: 14 },
        { hex: 0xff2bd6, pos: [2.4, 1.5, 1.6] as const, base: 14 },
        { hex: 0xff7a18, pos: [0, 3.4, 0.4] as const, base: 22 },
      ].map((d) => {
        const l = new THREE.PointLight(d.hex, d.base, 0, 2);
        l.position.set(d.pos[0], d.pos[1], d.pos[2]);
        scene.add(l);
        return { light: l, base: d.base };
      });

      // Bright warm key light + visible HDR lamp orb
      const keyBase = 130;
      const keyPoint = new THREE.PointLight(0xfff0d8, keyBase, 0, 2);
      keyPoint.position.set(2.6, 6.2, 3.4);
      scene.add(keyPoint);
      const orbBase = new THREE.Color().setRGB(6, 5.2, 3.6);
      const orbMat = new THREE.MeshBasicMaterial({ color: orbBase.clone() });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), orbMat);
      orb.position.copy(keyPoint.position);
      scene.add(orb);

      // Brightness ladder: 8 cubes of the same orange, each one stop (2×) brighter than the last
      const ladder: Array<{ mat: THREE.MeshBasicMaterial; value: number }> = [];
      const ladderBase = new THREE.Color(0xff8a3a);
      const cubeGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
      for (let i = 0; i < 8; i++) {
        const value = 0.25 * Math.pow(2, i);
        const mat = new THREE.MeshBasicMaterial({ color: ladderBase.clone().multiplyScalar(value) });
        const cube = new THREE.Mesh(cubeGeo, mat);
        const ang = (i / 8) * Math.PI * 2;
        cube.position.set(Math.cos(ang) * 4.6, 0.3, Math.sin(ang) * 4.6);
        scene.add(cube);
        ladder.push({ mat, value });
      }

      // X-Ray overlay: transfer-curve plot (scene radiance -> display value)
      const PLOT_MAX = 8;
      const N = 64;
      overlayScene = new THREE.Scene();
      const plot = new THREE.Group();
      overlayScene.add(plot);
      const mk = <T extends THREE.Material>(m: T) => {
        m.toneMapped = false;
        return m;
      };
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.12, 0.84),
        mk(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.72, depthTest: false }))
      );
      panel.position.set(0.5, 0.35, -0.01);
      plot.add(panel);
      const mkLine = (pts: number[], hex: number) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
        const l = new THREE.Line(g, mk(new THREE.LineBasicMaterial({ color: hex, depthTest: false })));
        plot.add(l);
        return l;
      };
      // axes + clip level (display = 1.0) + HDR "1.0" scene-value marker
      mkLine([0, 0, 0, 1, 0, 0], 0x71717a);
      mkLine([0, 0, 0, 0, 0.7, 0], 0x71717a);
      mkLine([0, 0.7, 0, 1, 0.7, 0], 0x3f3f46);
      mkLine([1 / PLOT_MAX, 0, 0, 1 / PLOT_MAX, 0.7, 0], 0x3f3f46);
      const clipLine = mkLine(new Array((N + 1) * 3).fill(0), 0xff5a5a);
      const acesLine = mkLine(new Array((N + 1) * 3).fill(0), 0x818cf8);
      const dotClip = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), mk(new THREE.MeshBasicMaterial({ color: 0xff5a5a, depthTest: false })));
      const dotAces = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), mk(new THREE.MeshBasicMaterial({ color: 0x818cf8, depthTest: false })));
      plot.add(dotClip, dotAces);

      layoutOverlay = (aspect) => {
        const s = Math.min(1, aspect / 1.5) * 0.62;
        plot.scale.setScalar(s);
        plot.position.set(aspect - 1.06 * s - 0.04, 0.9 - 0.8 * s, 0);
      };

      const ORANGE_R = 6; // brightest crystal channel (HDR scene value)
      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const exposure = p.exposure ?? 1.0;
        // ON: real ACES filmic curve + renderer exposure. OFF: no curve — exposure still scales linear light, then the display clamps.
        renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
        renderer.toneMappingExposure = on ? exposure : 1;
        const k = on ? 1 : exposure;

        crystals.forEach((c, i) => {
          c.mat.emissiveIntensity = c.base * k;
          c.mesh.rotation.y = t * (0.35 + i * 0.07);
          c.mesh.position.y = c.baseY + Math.sin(t * 1.2 + i * 1.3) * 0.08;
        });
        splash.forEach((s) => (s.light.intensity = s.base * k));
        keyPoint.intensity = keyBase * k;
        orbMat.color.copy(orbBase).multiplyScalar(k);
        ladder.forEach((l) => l.mat.color.copy(ladderBase).multiplyScalar(l.value * k));

        plot.visible = xOn;
        if (xOn) {
          const cp = clipLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          const ap = acesLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i <= N; i++) {
            const x = (i / N) * PLOT_MAX;
            cp.setXYZ(i, i / N, Math.min(x * exposure, 1) * 0.7, 0);
            ap.setXYZ(i, i / N, acesGray(x, exposure) * 0.7, 0);
          }
          cp.needsUpdate = true;
          ap.needsUpdate = true;
          dotClip.position.set(ORANGE_R / PLOT_MAX, Math.min(ORANGE_R * exposure, 1) * 0.7, 0.01);
          dotAces.position.set(ORANGE_R / PLOT_MAX, acesGray(ORANGE_R, exposure) * 0.7, 0.01);
          dotClip.visible = !on;
          dotAces.visible = on;
        }

        const peak = ORANGE_R * exposure;
        return on
          ? `ACES · EXP ${exposure.toFixed(1)}× · ${peak.toFixed(1)} → ${acesGray(ORANGE_R, exposure).toFixed(2)}`
          : `NO TONEMAP · EXP ${exposure.toFixed(1)}× · ${peak.toFixed(1)} → CLIP 1.00`;
      };
    } else if (conceptId === 'vignetting') {
      scene.background = new THREE.Color(0x8db8e8);
      floorGrid.visible = false;
      hemi.intensity = 0.95;
      keyLight.intensity = 3.4;

      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(16, 64),
        new THREE.MeshStandardMaterial({ color: 0xdccfae, roughness: 0.92, metalness: 0.0 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe4dac0, roughness: 0.8, metalness: 0.02 });
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 0.9, 40), stoneMat);
      plinth.position.y = 0.45;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      scene.add(plinth);

      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.2, metalness: 0.92, envMapIntensity: 1.3 });
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.28, 160, 24), goldMat);
      knot.position.y = 2.2;
      knot.castShadow = true;
      scene.add(knot);

      // Ring of sandstone pillars out toward the frame edges
      const pillarGeo = new THREE.CylinderGeometry(0.42, 0.5, 3.0, 20);
      const capGeo = new THREE.BoxGeometry(1.2, 0.25, 1.2);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2;
        const px = Math.cos(ang) * 5.2;
        const pz = Math.sin(ang) * 5.2;
        const col = new THREE.Mesh(pillarGeo, stoneMat);
        col.position.set(px, 1.5, pz);
        col.castShadow = true;
        col.receiveShadow = true;
        scene.add(col);
        const cap = new THREE.Mesh(capGeo, stoneMat);
        cap.position.set(px, 3.12, pz);
        cap.castShadow = true;
        scene.add(cap);
      }

      // Screen-space vignette: colour × (1 − strength · smoothstep(radius, radius + 0.8, |uv·2−1|))
      const vigUniforms = {
        uStrength: { value: 0.75 },
        uRadius: { value: 0.55 },
        uOn: { value: 1.0 },
        uXray: { value: 0.0 },
      };
      const vigMat = new THREE.ShaderMaterial({
        uniforms: vigUniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uStrength;
          uniform float uRadius;
          uniform float uOn;
          uniform float uXray;
          varying vec2 vUv;
          void main() {
            float d = length((vUv - 0.5) * 2.0);
            float m = smoothstep(uRadius, uRadius + 0.8, d);
            float a = uOn * uStrength * m;
            float ring = 0.0;
            if (uXray > 0.5 && uOn > 0.5) {
              float w = max(fwidth(m) * 1.5, 0.002);
              ring += 1.0 - smoothstep(0.0, w, abs(m - 0.25));
              ring += 1.0 - smoothstep(0.0, w, abs(m - 0.50));
              ring += 1.0 - smoothstep(0.0, w, abs(m - 0.75));
              ring += 1.0 - smoothstep(0.0, max(fwidth(d) * 1.5, 0.002), abs(d - uRadius));
              ring = clamp(ring, 0.0, 1.0);
            }
            float alpha = clamp(a + ring * 0.9, 0.0, 1.0);
            vec3 col = mix(vec3(0.0), vec3(0.51, 0.55, 0.97), ring * 0.9 / max(alpha, 0.001));
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      overlayScene = new THREE.Scene();
      const vigQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), vigMat);
      vigQuad.frustumCulled = false;
      overlayScene.add(vigQuad);

      updateScene = (t) => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const strength = p.strength ?? 0.75;
        const radius = p.radius ?? 0.55;
        vigUniforms.uStrength.value = strength;
        vigUniforms.uRadius.value = radius;
        vigUniforms.uOn.value = on ? 1.0 : 0.0;
        vigUniforms.uXray.value = xOn ? 1.0 : 0.0;
        knot.rotation.y = t * 0.5;
        knot.rotation.x = Math.sin(t * 0.4) * 0.2;

        const falloff = (d: number) => {
          const x = Math.max(0, Math.min(1, (d - radius) / 0.8));
          return strength * x * x * (3 - 2 * x);
        };
        const edge = Math.round(falloff(1) * 100);
        const corner = Math.round(falloff(Math.SQRT2) * 100);
        return on
          ? `STR ${Math.round(strength * 100)}% · R ${radius.toFixed(2)} · EDGE −${edge}% · CORNER −${corner}%`
          : 'FLAT · EDGE 100% · CORNER 100%';
      };
    } else if (conceptId === 'bloom-glare') {
      scene.environment = null;
      scene.background = new THREE.Color(0x020207);
      floorGrid.visible = false;
      hemi.intensity = 0.2;
      keyLight.intensity = 0.3;

      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(16, 64),
        new THREE.MeshStandardMaterial({ color: 0x0b0b14, roughness: 0.45, metalness: 0.35 })
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const platform = new THREE.Mesh(
        new THREE.CylinderGeometry(3.3, 3.6, 0.3, 48),
        new THREE.MeshStandardMaterial({ color: 0x0d0d16, roughness: 0.3, metalness: 0.6 })
      );
      platform.position.y = 0.15;
      scene.add(platform);

      // HDR emitters: colour × intensity routinely exceeds 1.0 (stored in a half-float target)
      const emitters: Array<{ peak: number }> = [];
      const addEmissive = (geo: THREE.BufferGeometry, hex: number, inten: number, parent: THREE.Object3D) => {
        const col = new THREE.Color(hex);
        const peak = Math.max(col.r, col.g, col.b) * inten;
        col.multiplyScalar(inten);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col }));
        parent.add(mesh);
        emitters.push({ peak });
        return mesh;
      };

      const strips = [
        { hex: 0x22d3ee, i: 5.0 },
        { hex: 0xf43f5e, i: 1.6 },
        { hex: 0xa3e635, i: 3.2 },
        { hex: 0xa855f7, i: 0.9 },
        { hex: 0xfbbf24, i: 6.5 },
        { hex: 0x38bdf8, i: 2.2 },
        { hex: 0xec4899, i: 4.0 },
        { hex: 0x4ade80, i: 1.2 },
      ];
      const heights = [4.4, 3.2, 5.2, 3.6, 4.8, 3.0, 4.0, 4.6];
      const slabMat = new THREE.MeshStandardMaterial({ color: 0x11111c, roughness: 0.35, metalness: 0.55 });
      strips.forEach((st, i) => {
        const h = heights[i];
        const ang = (i / strips.length) * Math.PI * 2 + 0.2;
        const g = new THREE.Group();
        g.position.set(Math.cos(ang) * 5.6, 0, Math.sin(ang) * 5.6);
        g.lookAt(0, 0, 0);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, h, 0.5), slabMat);
        slab.position.y = h / 2;
        g.add(slab);
        addEmissive(new THREE.BoxGeometry(0.14, h * 0.82, 0.05), st.hex, st.i, g).position.set(0, h / 2, 0.26);
        addEmissive(new THREE.BoxGeometry(1.0, 0.1, 0.55), st.hex, st.i * 0.6, g).position.set(0, h + 0.05, 0);
        scene.add(g);
      });

      // Energy rings + white-hot core
      const ringGroup = new THREE.Group();
      ringGroup.position.y = 2.5;
      scene.add(ringGroup);
      const ringDefs = [
        { R: 1.5, tube: 0.07, hex: 0x22d3ee, i: 5.5 },
        { R: 2.1, tube: 0.08, hex: 0xe879f9, i: 3.0 },
        { R: 2.7, tube: 0.1, hex: 0xfbbf24, i: 1.5 },
      ];
      const ringPivots = ringDefs.map((d) => {
        const pivot = new THREE.Group();
        addEmissive(new THREE.TorusGeometry(d.R, d.tube, 20, 96), d.hex, d.i, pivot);
        ringGroup.add(pivot);
        return pivot;
      });
      addEmissive(new THREE.SphereGeometry(0.42, 32, 24), 0xbfe9ff, 9, ringGroup);

      // Orbiting sparks of graded intensity
      const sparkGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
      const sparkPalette = [0x22d3ee, 0xf43f5e, 0xfbbf24, 0xa3e635, 0xa855f7];
      const sparks = Array.from({ length: 18 }, (_, i) => {
        const mesh = addEmissive(sparkGeo, sparkPalette[i % 5], 0.7 + ((i * 37) % 10) * 0.45, scene);
        return { mesh, r: 3.7 + (i % 4) * 0.3, y: 0.6 + ((i * 53) % 9) * 0.38, s: 0.25 + (i % 5) * 0.09, p: i * 0.9 };
      });

      // Coloured splash lights: they tint nearby surfaces but stay BELOW the bloom threshold
      for (const [hex, x, y, z, inten] of [
        [0x22d3ee, -3, 2.5, 2, 30],
        [0xf43f5e, 3, 2.5, -2, 30],
        [0xfbbf24, 0, 4.5, 0, 36],
      ] as const) {
        const l = new THREE.PointLight(hex, inten, 0, 2);
        l.position.set(x, y, z);
        scene.add(l);
      }

      // HDR render target + threshold → mip-chain Gaussian blur → composite
      const fsq = createFullscreenPass(renderer);
      const LEVELS = 4;
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const brightRT = makePostRT(2, 2);
      const levelA = Array.from({ length: LEVELS }, () => makePostRT(2, 2));
      const levelB = Array.from({ length: LEVELS }, () => makePostRT(2, 2));

      const brightMat = makePostMaterial(
        { tSrc: { value: sceneRT.texture }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1 } },
        `
          uniform sampler2D tSrc;
          uniform vec2 uTexel;
          uniform float uThreshold;
          varying vec2 vUv;
          // Soft-knee bright pass: keeps the part of each pixel's peak channel above the threshold
          vec3 brightPass(vec3 c) {
            float peak = max(c.r, max(c.g, c.b));
            float knee = 0.25 * uThreshold + 0.0001;
            float soft = clamp(peak - uThreshold + knee, 0.0, 2.0 * knee);
            soft = soft * soft / (4.0 * knee);
            float contrib = max(soft, peak - uThreshold) / max(peak, 0.0001);
            return c * contrib;
          }
          void main() {
            vec3 sum = vec3(0.0);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2( 0.5, -0.5)).rgb);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2(-0.5,  0.5)).rgb);
            sum += brightPass(texture2D(tSrc, vUv + uTexel * vec2( 0.5,  0.5)).rgb);
            gl_FragColor = vec4(sum * 0.25, 1.0);
          }
        `
      );
      const downMat = makePostMaterial(
        { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
        `
          uniform sampler2D tSrc;
          uniform vec2 uTexel;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb
                   + texture2D(tSrc, vUv + uTexel * vec2( 0.5, -0.5)).rgb
                   + texture2D(tSrc, vUv + uTexel * vec2(-0.5,  0.5)).rgb
                   + texture2D(tSrc, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
            gl_FragColor = vec4(c * 0.25, 1.0);
          }
        `
      );
      const blurMat = makePostMaterial(
        { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) } },
        `
          uniform sampler2D tSrc;
          uniform vec2 uTexel;
          uniform vec2 uDir;
          varying vec2 vUv;
          void main() {
            vec2 st = uTexel * uDir * 1.25;
            vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
            c += (texture2D(tSrc, vUv + st).rgb + texture2D(tSrc, vUv - st).rgb) * 0.1945946;
            c += (texture2D(tSrc, vUv + st * 2.0).rgb + texture2D(tSrc, vUv - st * 2.0).rgb) * 0.1216216;
            c += (texture2D(tSrc, vUv + st * 3.0).rgb + texture2D(tSrc, vUv - st * 3.0).rgb) * 0.054054;
            c += (texture2D(tSrc, vUv + st * 4.0).rgb + texture2D(tSrc, vUv - st * 4.0).rgb) * 0.016216;
            gl_FragColor = vec4(c, 1.0);
          }
        `
      );
      const compositeMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          tBright: { value: brightRT.texture },
          tL0: { value: levelA[0].texture },
          tL1: { value: levelA[1].texture },
          tL2: { value: levelA[2].texture },
          tL3: { value: levelA[3].texture },
          uStrength: { value: 1.2 },
          uOn: { value: 1 },
          uXray: { value: 0 },
        },
        `
          uniform sampler2D tScene, tBright, tL0, tL1, tL2, tL3;
          uniform float uStrength, uOn, uXray;
          varying vec2 vUv;
          void main() {
            vec3 scn = texture2D(tScene, vUv).rgb;
            vec3 halo = texture2D(tL0, vUv).rgb + texture2D(tL1, vUv).rgb
                      + texture2D(tL2, vUv).rgb + texture2D(tL3, vUv).rgb;
            vec3 hdr = scn + halo * 0.5 * uStrength * uOn;
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              vec3 b = texture2D(tBright, vUv).rgb;
              float peak = max(b.r, max(b.g, b.b));
              float dimScene = clamp(dot(scn, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
              vec3 m = vec3(0.02, 0.02, 0.05) + vec3(dimScene) * 0.10;
              float k = smoothstep(0.0, 0.3, peak);
              vec3 hot = mix(vec3(0.39, 0.40, 0.95), vec3(1.0), clamp(peak / 3.0, 0.0, 1.0));
              gl_FragColor = vec4(mix(m, hot, k), 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        brightRT.setSize(Math.max(1, pw >> 1), Math.max(1, ph >> 1));
        for (let i = 0; i < LEVELS; i++) {
          const lw = Math.max(1, pw >> (i + 1));
          const lh = Math.max(1, ph >> (i + 1));
          levelA[i].setSize(lw, lh);
          levelB[i].setSize(lw, lh);
        }
      };
      disposePost = () => {
        [sceneRT, brightRT, ...levelA, ...levelB].forEach((rt) => rt.dispose());
        [brightMat, downMat, blurMat, compositeMat].forEach((m) => m.dispose());
        fsq.dispose();
      };

      const blurPass = (src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, dx: number, dy: number) => {
        blurMat.uniforms.tSrc.value = src.texture;
        blurMat.uniforms.uTexel.value.set(1 / dst.width, 1 / dst.height);
        blurMat.uniforms.uDir.value.set(dx, dy);
        fsq.run(blurMat, dst);
      };

      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        const threshold = p.threshold ?? 1.0;
        const strength = p.strength ?? 1.2;

        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        if (on || xOn) {
          brightMat.uniforms.uThreshold.value = threshold;
          brightMat.uniforms.uTexel.value.set(1 / sceneRT.width, 1 / sceneRT.height);
          fsq.run(brightMat, brightRT);
        }
        if (on) {
          blurPass(brightRT, levelB[0], 1, 0);
          blurPass(levelB[0], levelA[0], 0, 1);
          for (let i = 1; i < LEVELS; i++) {
            downMat.uniforms.tSrc.value = levelA[i - 1].texture;
            downMat.uniforms.uTexel.value.set(1 / levelA[i - 1].width, 1 / levelA[i - 1].height);
            fsq.run(downMat, levelA[i]);
            blurPass(levelA[i], levelB[i], 1, 0);
            blurPass(levelB[i], levelA[i], 0, 1);
          }
        }

        compositeMat.uniforms.uStrength.value = strength;
        compositeMat.uniforms.uOn.value = on ? 1 : 0;
        compositeMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(compositeMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const threshold = p.threshold ?? 1.0;
        const strength = p.strength ?? 1.2;
        ringPivots.forEach((pv, i) => {
          pv.rotation.x = Math.PI * (0.5 + 0.18 * i) + Math.sin(t * (0.5 + i * 0.2)) * 0.5;
          pv.rotation.y = t * (0.6 - i * 0.22);
        });
        for (const s of sparks) {
          const a = t * s.s + s.p;
          s.mesh.position.set(Math.cos(a) * s.r, s.y + Math.sin(t * 1.3 + s.p) * 0.15, Math.sin(a) * s.r);
          s.mesh.rotation.set(t * 1.2, t * 0.8, 0);
        }
        const hot = emitters.filter((e) => e.peak >= threshold).length;
        return on
          ? `BLOOM ✓ · THR ${threshold.toFixed(2)} · STR ${strength.toFixed(2)}× · ${hot}/${emitters.length} EMITTERS GLOWING`
          : `NO BLOOM · ${hot}/${emitters.length} PIXELS ABOVE ${threshold.toFixed(2)} · HARD EDGES`;
      };
    } else if (conceptId === 'chromatic-aberration') {
      scene.environment = null;
      scene.background = new THREE.Color(0x010103);
      floorGrid.visible = false;
      hemi.visible = false;
      keyLight.visible = false;

      // High-contrast wireframe world: thin white beams on black make every edge a CA test pattern
      const whiteMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(2.2) });
      const darkMat = new THREE.MeshBasicMaterial({ color: 0x0b0b12 });
      const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8);

      const grid = new THREE.GridHelper(44, 44, 0xe5e7eb, 0x8b8fa3);
      grid.position.y = 0.01;
      scene.add(grid);

      const boxFrame = (parent: THREE.Object3D, w: number, h: number, d: number, r: number) => {
        const x = w / 2, y = h / 2, z = d / 2;
        const c: THREE.Vector3[] = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) c.push(new THREE.Vector3(sx * x, sy * y, sz * z));
        for (let i = 0; i < 8; i++) {
          for (let j = i + 1; j < 8; j++) {
            const diff = (i ^ j);
            if (diff === 1 || diff === 2 || diff === 4) addBeam(parent, c[i], c[j], r, whiteMat, beamGeo);
          }
        }
      };

      const monoDefs: Array<[number, number, number, number, number]> = [
        // x, z, w, h, d
        [-5.2, -1.5, 1.2, 4.6, 1.0],
        [5.0, 1.0, 1.4, 5.4, 1.0],
        [-3.2, 4.2, 1.0, 3.2, 1.0],
        [3.6, -4.4, 1.2, 4.0, 1.0],
        [-0.8, -6.2, 1.6, 5.0, 1.0],
        [0.6, 6.0, 1.0, 2.6, 1.0],
        [-6.4, 3.6, 0.9, 3.8, 0.9],
        [6.6, -2.8, 0.9, 2.8, 0.9],
      ];
      for (const [x, z, w, h, d] of monoDefs) {
        const g = new THREE.Group();
        g.position.set(x, h / 2, z);
        g.rotation.y = Math.atan2(x, z) * 0.6;
        g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), darkMat));
        boxFrame(g, w, h, d, 0.03);
        // horizontal slit lines
        for (let k = 1; k <= 3; k++) {
          const yy = -h / 2 + (h * k) / 4;
          addBeam(g, new THREE.Vector3(-w / 2, yy, d / 2 + 0.005), new THREE.Vector3(w / 2, yy, d / 2 + 0.005), 0.018, whiteMat, beamGeo);
        }
        scene.add(g);
      }

      // Rotating sci-fi prism (nested triangular prisms)
      const prismGroup = new THREE.Group();
      prismGroup.position.y = 2.0;
      scene.add(prismGroup);
      const makePrism = (R: number, H: number, r: number) => {
        const g = new THREE.Group();
        const tri = [90, 210, 330].map((deg) => {
          const a = (deg * Math.PI) / 180;
          return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R);
        });
        for (let i = 0; i < 3; i++) {
          const a = tri[i];
          const b = tri[(i + 1) % 3];
          addBeam(g, a.clone().setY(H / 2), b.clone().setY(H / 2), r, whiteMat, beamGeo);
          addBeam(g, a.clone().setY(-H / 2), b.clone().setY(-H / 2), r, whiteMat, beamGeo);
          addBeam(g, a.clone().setY(-H / 2), a.clone().setY(H / 2), r, whiteMat, beamGeo);
        }
        return g;
      };
      const prismOuter = makePrism(1.6, 3.6, 0.045);
      const prismInner = makePrism(0.8, 1.8, 0.035);
      prismGroup.add(prismOuter, prismInner);

      // Ring of white pylons
      const pylonGeo = new THREE.BoxGeometry(0.06, 1.1, 0.06);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const m = new THREE.Mesh(pylonGeo, whiteMat);
        m.position.set(Math.cos(a) * 3.1, 0.55, Math.sin(a) * 3.1);
        scene.add(m);
      }

      // Scene → HDR target → radial RGB dispersion (sampled across a 9-tap spectrum) → screen
      const fsq = createFullscreenPass(renderer);
      const sceneRT = makePostRT(2, 2, { samples: 4, depth: true });
      const caMat = makePostMaterial(
        {
          tScene: { value: sceneRT.texture },
          uStrength: { value: 0.03 },
          uOn: { value: 1 },
          uXray: { value: 0 },
          uRes: { value: new THREE.Vector2(1, 1) },
        },
        `
          uniform sampler2D tScene;
          uniform float uStrength, uOn, uXray;
          uniform vec2 uRes;
          varying vec2 vUv;
          void main() {
            vec2 c = vUv - 0.5;
            float s = uStrength * uOn;
            vec3 acc = vec3(0.0);
            vec3 wsum = vec3(0.0);
            for (int i = 0; i < 9; i++) {
              float t = float(i) / 8.0;
              float k = t * 2.0 - 1.0;                       // -1 (blue end) .. +1 (red end)
              vec3 w = vec3(max(k, 0.0), 1.0 - abs(k), max(-k, 0.0));
              vec3 col = texture2D(tScene, vUv + c * s * k * 1.4).rgb;
              acc += col * w;
              wsum += w;
            }
            vec3 hdr = acc / wsum;
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              float aspect = uRes.x / uRes.y;
              vec2 p = vec2(c.x * aspect, c.y);
              float rr = length(p);
              float lw = 1.6 / uRes.y;
              // radial displacement magnitude |c|·s as a faint heat wash
              float mag = clamp(length(c) * uStrength * uOn / 0.056, 0.0, 1.0);
              vec3 col = gl_FragColor.rgb * 0.35 + vec3(0.39, 0.40, 0.95) * mag * 0.35;
              float ringR = 0.0, ringG = 0.0, ringB = 0.0;
              for (int i = 1; i <= 4; i++) {
                float R = 0.14 * float(i);
                ringG += 1.0 - smoothstep(0.0, lw, abs(rr - R));
                ringR += 1.0 - smoothstep(0.0, lw, abs(rr - R / (1.0 + s * 1.0)));
                ringB += 1.0 - smoothstep(0.0, lw, abs(rr - R / (1.0 - s * 1.0)));
              }
              // spokes = displacement direction (R moves outward→inward along these)
              float ang = atan(p.y, p.x);
              float sp = abs(fract(ang / 0.39269908 + 0.5) - 0.5) * 0.39269908 * rr;
              float spoke = (1.0 - smoothstep(0.0, lw, sp)) * 0.18;
              col += vec3(spoke);
              col = mix(col, vec3(0.2, 1.0, 0.35), clamp(ringG, 0.0, 1.0));
              col = mix(col, vec3(1.0, 0.2, 0.25), clamp(ringR, 0.0, 1.0) * 0.9);
              col = mix(col, vec3(0.3, 0.5, 1.0), clamp(ringB, 0.0, 1.0) * 0.9);
              gl_FragColor = vec4(col, 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.setSize(pw, ph);
        caMat.uniforms.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        caMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        caMat.uniforms.uStrength.value = p.dispersion ?? 0.03;
        caMat.uniforms.uOn.value = on ? 1 : 0;
        caMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(caMat, null);
      };

      updateScene = (t) => {
        const { enabled: on, params: p } = propsRef.current;
        const s = p.dispersion ?? 0.03;
        prismOuter.rotation.y = t * 0.35;
        prismInner.rotation.y = -t * 0.6;
        prismGroup.rotation.z = Math.sin(t * 0.4) * 0.12;
        const cssW = postSize.x / renderer.getPixelRatio();
        const edge = Math.round(0.5 * s * cssW);
        return on
          ? `DISPERSION ${(s * 100).toFixed(1)}% · R/B SHIFT ±${edge}px AT EDGE · CENTRE 0px`
          : 'LENS PERFECT · R=G=B · 0px FRINGE';
      };
    } else if (conceptId === 'depth-of-field-bokeh') {
      scene.environment = null;
      scene.background = new THREE.Color(0x05060c);
      floorGrid.visible = false;
      hemi.intensity = 0.45;
      keyLight.intensity = 0.9;
      keyLight.castShadow = false;

      // First-person camera down the corridor: drag looks around within a narrow cone
      camera.near = 0.2;
      camera.far = 60;
      camera.updateProjectionMatrix();
      autoOrbit = false;
      orbit.theta = 0;
      orbit.phi = 1.08;
      let simT = 0;
      placeCamera = () => {
        const yaw = Math.max(-0.55, Math.min(0.55, orbit.theta));
        orbit.theta = yaw;
        const pitch = (orbit.phi - 1.08) * 0.45;
        camera.position.set(Math.sin(simT * 0.35) * 0.3, 1.7, 0);
        camera.lookAt(
          camera.position.x + Math.sin(yaw) * Math.cos(pitch) * 10,
          camera.position.y + Math.sin(pitch) * 10,
          -Math.cos(yaw) * Math.cos(pitch) * 10
        );
      };

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(70, 70),
        new THREE.MeshStandardMaterial({ color: 0x0c0d15, roughness: 0.5, metalness: 0.3 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.z = -25;
      scene.add(floor);
      const grid = new THREE.GridHelper(70, 70, 0x2c3350, 0x171b2c);
      grid.position.set(0, 0.01, -25);
      scene.add(grid);
      const wall = new THREE.Mesh(
        new THREE.PlaneGeometry(60, 16),
        new THREE.MeshStandardMaterial({ color: 0x0b0c15, roughness: 0.9 })
      );
      wall.position.set(0, 8, -24);
      scene.add(wall);

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc4c8d6, roughness: 0.6, metalness: 0.05 });
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1c26, roughness: 0.5, metalness: 0.6 });
      const poleGeo = new THREE.CylinderGeometry(0.035, 0.05, 1, 8);
      const lanternGeo = new THREE.SphereGeometry(0.26, 24, 16);
      const capGeo = new THREE.ConeGeometry(0.22, 0.2, 8);
      const baseGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
      const bodyGeo = new THREE.CylinderGeometry(0.17, 0.24, 1.0, 12);
      const headGeo = new THREE.SphereGeometry(0.17, 20, 14);
      const shoulderGeo = new THREE.BoxGeometry(0.62, 0.14, 0.26);

      const makeLantern = (hex: number, scale: number, y: number) => {
        const g = new THREE.Group();
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.scale.y = y;
        pole.position.y = y / 2;
        g.add(pole);
        const col = new THREE.Color(hex).multiplyScalar(4.5);
        const bulb = new THREE.Mesh(lanternGeo, new THREE.MeshBasicMaterial({ color: col }));
        bulb.position.y = y + 0.2;
        g.add(bulb);
        const cap = new THREE.Mesh(capGeo, poleMat);
        cap.position.y = y + 0.2 + 0.26 + 0.08;
        g.add(cap);
        g.scale.setScalar(scale);
        return g;
      };
      const makeStatue = (scale: number) => {
        const g = new THREE.Group();
        const base = new THREE.Mesh(baseGeo, stoneMat);
        base.position.y = 0.25;
        const body = new THREE.Mesh(bodyGeo, stoneMat);
        body.position.y = 1.0;
        const shoulders = new THREE.Mesh(shoulderGeo, stoneMat);
        shoulders.position.y = 1.45;
        const head = new THREE.Mesh(headGeo, stoneMat);
        head.position.y = 1.72;
        g.add(base, body, shoulders, head);
        g.scale.setScalar(scale);
        return g;
      };

      const LAYERS = [
        { d: 4, hex: 0xffa347, items: [[-0.3, 'L'], [0.22, 'S']] },
        { d: 8, hex: 0xf472b6, items: [[-0.42, 'S'], [-0.07, 'L'], [0.33, 'S']] },
        { d: 14, hex: 0x22d3ee, items: [[-0.42, 'L'], [-0.2, 'S'], [0.02, 'L'], [0.2, 'S'], [0.4, 'L']] },
      ] as const;
      for (const layer of LAYERS) {
        const scale = 0.8 + layer.d * 0.07;
        for (const [ang, kind] of layer.items) {
          const obj = kind === 'L' ? makeLantern(layer.hex, scale, 1.3) : makeStatue(scale);
          obj.position.set(Math.tan(ang) * layer.d, 0, -layer.d);
          scene.add(obj);
        }
        const l = new THREE.PointLight(layer.hex, 22 + layer.d * 2, 0, 2);
        l.position.set(0, 2.6, -layer.d + 0.5);
        scene.add(l);
      }

      // Fairy lights at every depth — tiny HDR points that become bokeh discs when defocused
      const fairyGeo = new THREE.SphereGeometry(0.06, 10, 8);
      const fairyMats = [0xffe2a8, 0xff9ac8, 0x8ff0ff, 0xb8ffb0].map(
        (hex) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(6) })
      );
      let seed = 7;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (let i = 0; i < 42; i++) {
        const z = -(2.5 + rnd() * 19);
        const f = new THREE.Mesh(fairyGeo, fairyMats[i % 4]);
        f.position.set((rnd() - 0.5) * 2 * (0.5 * -z), 0.35 + rnd() * 3.1, z);
        f.scale.setScalar(0.6 + -z * 0.05);
        scene.add(f);
      }

      // Colour + real DepthTexture render target → Circle-of-Confusion gather
      const fsq = createFullscreenPass(renderer);
      const FOCAL = 0.12; // 120 mm tele lens
      const SENSOR = 0.024; // 24 mm sensor width
      const MAX_R = 0.035; // max CoC radius as a fraction of screen height
      const TAPS = 56;
      const buildRT = (w: number, h: number) =>
        makePostRT(w, h, { samples: 4, depth: true, depthTexture: new THREE.DepthTexture(Math.max(1, w), Math.max(1, h)) });
      let sceneRT = buildRT(2, 2);

      const dofMat = makePostMaterial(
        {
          tColor: { value: sceneRT.texture },
          tDepth: { value: sceneRT.depthTexture },
          uRes: { value: new THREE.Vector2(1, 1) },
          uNear: { value: camera.near },
          uFar: { value: camera.far },
          uFocus: { value: 8 },
          uAperture: { value: 1.8 },
          uOn: { value: 1 },
          uXray: { value: 0 },
        },
        `
          #include <packing>
          uniform sampler2D tColor;
          uniform sampler2D tDepth;
          uniform vec2 uRes;
          uniform float uNear, uFar, uFocus, uAperture, uOn, uXray;
          varying vec2 vUv;
          const int TAPS = ${TAPS};
          const float FOCAL = ${FOCAL.toFixed(3)};
          const float SENSOR = ${SENSOR.toFixed(3)};
          const float MAX_R = ${MAX_R.toFixed(3)};

          float linearDist(vec2 uv) {
            return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
          }
          // Thin-lens Circle of Confusion radius, as a fraction of screen height
          float cocRadius(float d) {
            float cocW = (FOCAL * FOCAL / uAperture) * abs(d - uFocus) / (d * uFocus) / SENSOR; // diameter / sensor width
            return min(0.5 * cocW * (uRes.x / uRes.y), MAX_R);
          }
          void main() {
            float aspect = uRes.x / uRes.y;
            vec3 base = texture2D(tColor, vUv).rgb;
            float d0 = linearDist(vUv);
            float r0 = cocRadius(d0);

            vec3 hdr = base;
            if (uOn > 0.5) {
              float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
              float rot = noise * 6.2831853;
              vec3 acc = base;
              float wsum = 1.0;
              for (int i = 0; i < TAPS; i++) {
                float fi = (float(i) + 0.5) / float(TAPS);
                float rr = sqrt(fi) * r0;
                float a = float(i) * 2.39996323 + rot;
                vec2 uv = vUv + vec2(cos(a) / aspect, sin(a)) * rr;
                vec3 c = texture2D(tColor, uv).rgb;
                float ds = linearDist(uv);
                // Samples behind the centre always spread over it; nearer samples only if their own blur reaches it
                float w = ds > d0 ? 1.0 : clamp((cocRadius(ds) - rr) * uRes.y + 1.0, 0.0, 1.0);
                float peak = max(c.r, max(c.g, c.b));
                w *= 1.0 + peak * peak * 0.2; // bright HDR points dominate → bokeh discs
                acc += c * w;
                wsum += w;
              }
              hdr = acc / wsum;
            }
            gl_FragColor = vec4(hdr, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            if (uXray > 0.5) {
              float px = r0 * uRes.y;
              float s = smoothstep(0.5, 8.0, px);
              vec3 tint = d0 < uFocus ? vec3(1.0, 0.1, 0.8) : vec3(0.0, 0.9, 1.0);
              vec3 map = mix(vec3(0.1, 1.0, 0.3), tint, s);
              float shade = 0.3 + 0.7 * clamp(dot(base, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
              gl_FragColor = vec4(map * shade, 1.0);
            }
          }
        `,
        true
      );

      resizePost = (pw, ph) => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        sceneRT = buildRT(pw, ph);
        dofMat.uniforms.tColor.value = sceneRT.texture;
        dofMat.uniforms.tDepth.value = sceneRT.depthTexture;
        dofMat.uniforms.uRes.value.set(pw, ph);
      };
      disposePost = () => {
        sceneRT.dispose();
        sceneRT.depthTexture?.dispose();
        dofMat.dispose();
        fsq.dispose();
      };
      renderFrame = () => {
        const { enabled: on, params: p, xray: xOn } = propsRef.current;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        dofMat.uniforms.uFocus.value = p.focus ?? 8;
        dofMat.uniforms.uAperture.value = p.aperture ?? 1.8;
        dofMat.uniforms.uOn.value = on ? 1 : 0;
        dofMat.uniforms.uXray.value = xOn ? 1 : 0;
        fsq.run(dofMat, null);
      };

      updateScene = (t) => {
        simT = t;
        const { enabled: on, params: p } = propsRef.current;
        const focus = p.focus ?? 8;
        const N = p.aperture ?? 1.8;
        if (!on) return 'PINHOLE · ALL LAYERS 0px CoC';
        const cssW = postSize.x / renderer.getPixelRatio();
        const cssH = postSize.y / renderer.getPixelRatio();
        const coc = (d: number) => {
          const cocW = ((FOCAL * FOCAL) / N) * (Math.abs(d - focus) / (d * focus)) / SENSOR;
          return Math.round(Math.min(cocW * cssW, 2 * MAX_R * cssH));
        };
        return `FOCUS ${focus.toFixed(1)}m · f/${N.toFixed(1)} · CoC NEAR(4m) ${coc(4)}px · MID(8m) ${coc(8)}px · FAR(14m) ${coc(14)}px`;
      };
    }

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let frame = 0;
    const drawSize = new THREE.Vector2();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const rect = container.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio()) ||
          renderer.domElement.height !== Math.floor(h * renderer.getPixelRatio())) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        const aspect = w / h;
        overlayCam.left = -aspect;
        overlayCam.right = aspect;
        overlayCam.updateProjectionMatrix();
        layoutOverlay(aspect);
      }

      renderer.getDrawingBufferSize(drawSize);
      if (drawSize.x !== postSize.x || drawSize.y !== postSize.y) {
        postSize.copy(drawSize);
        resizePost(drawSize.x, drawSize.y);
      }

      if (autoOrbit && !orbit.dragging) {
        orbit.theta += dt * 0.16;
      }

      if (placeCamera) {
        placeCamera();
      } else {
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      }

      const readout = updateScene(elapsed, dt);
      frame += 1;
      if (frame % 10 === 0) {
        propsRef.current.onReadout(readout);
      }

      if (renderFrame) {
        renderFrame();
      } else {
        renderer.clear();
        renderer.render(scene, camera);
      }
      if (overlayScene) {
        renderer.clearDepth();
        renderer.render(overlayScene, overlayCam);
      }
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      disposePost();
      disposeObject(scene);
      if (overlayScene) disposeObject(overlayScene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [conceptId, resetSignal]);

  const meta = SCENE_META[conceptId] ?? SCENE_META['pbr-physically-based-rendering'];

  return (
    <div className="diorama3d-wrap">
      <div ref={mountRef} className="diorama3d-mount" />
      <div className="diorama3d-hud">
        <div className="uinet-lab-code" style={{ color: meta.accent }}>
          {meta.code}
        </div>
        <h2 className="uinet-lab-title">{meta.title}</h2>
        <p className="uinet-lab-hint">{meta.hint}</p>
      </div>
      <div className="stage-controls-hint">
        <span><kbd>Drag</kbd> Orbit 3D Camera</span>
        <span><kbd>X-Ray</kbd> Debug Overlay</span>
      </div>
    </div>
  );
};
