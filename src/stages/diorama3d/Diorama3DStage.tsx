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
};

const SCENE_ORBIT: Record<string, { radius: number; targetY: number }> = {
  'height-fog': { radius: 14, targetY: 1.5 },
  'linear-colour-space': { radius: 8.5, targetY: 1.0 },
  'tone-mapping-aces-agx': { radius: 8.2, targetY: 1.6 },
  vignetting: { radius: 8.8, targetY: 1.6 },
};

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
    }

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let frame = 0;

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

      if (!orbit.dragging) {
        orbit.theta += dt * 0.16;
      }

      camera.position.set(
        Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
        Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
        Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
      );
      camera.lookAt(0, orbit.targetY, 0);

      const readout = updateScene(elapsed, dt);
      frame += 1;
      if (frame % 10 === 0) {
        propsRef.current.onReadout(readout);
      }

      renderer.clear();
      renderer.render(scene, camera);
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
