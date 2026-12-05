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
};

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
      radius: conceptId === 'height-fog' ? 14 : 7.8,
      targetY: conceptId === 'height-fog' ? 1.5 : 1.0,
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

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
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
