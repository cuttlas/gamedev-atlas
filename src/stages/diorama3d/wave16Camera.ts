import * as THREE from 'three';
import { registerDiorama3DScene } from './registry';
import type { Diorama3DSceneContext, Diorama3DSceneHooks } from './registry';

/**
 * Wave 16 — World 03 · 3D Camera & Temporal.
 * Five self-contained scenes (registered via the modular registry) that each own their render
 * targets / materials / textures and release them in `hooks.dispose()`.
 */

const ACCENT = '#6366F1';

// ───────────────────────────── shared helpers ─────────────────────────────

const FSQ_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Appended to the last pass: renderer tone mapping + output colour space (same as a direct render). */
const TONE_OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Karis-style reversible range compression so HDR highlights can't dominate temporal history. */
const COMPRESS_GLSL = /* glsl */ `
  vec3 compressHDR(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 expandHDR(vec3 c) { return c / (1.0 - min(max(c.r, max(c.g, c.b)), 0.995)); }
`;

function createPass(renderer: THREE.WebGLRenderer) {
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

interface RTOpts {
  samples?: number;
  depth?: boolean;
  depthTex?: boolean;
  type?: THREE.TextureDataType;
  nearest?: boolean;
}

function makeRT(w: number, h: number, o: RTOpts = {}) {
  const W = Math.max(1, Math.floor(w));
  const H = Math.max(1, Math.floor(h));
  const f = o.nearest ? THREE.NearestFilter : THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(W, H, {
    type: o.type ?? THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: f,
    magFilter: f,
    depthBuffer: !!(o.depth || o.depthTex),
    samples: o.samples ?? 0,
    ...(o.depthTex ? { depthTexture: new THREE.DepthTexture(W, H) } : {}),
  });
}

function disposeRT(rt: THREE.WebGLRenderTarget | null | undefined) {
  if (!rt) return;
  rt.depthTexture?.dispose();
  rt.dispose();
}

function postMat(uniforms: Record<string, THREE.IUniform>, frag: string, toneMapped = false) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: FSQ_VERT,
    fragmentShader: frag,
    depthTest: false,
    depthWrite: false,
    toneMapped,
  });
}

interface Hud {
  mesh: THREE.Mesh;
  g: CanvasRenderingContext2D | null;
  W: number;
  H: number;
  commit: () => void;
  dispose: () => void;
}

/** Canvas-backed screen-space panel for the overlay pass. */
function createHud(w: number, h: number, px = 640): Hud {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = Math.round((px * h) / w);
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(w, h);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 10;
  return {
    mesh,
    g,
    W: canvas.width,
    H: canvas.height,
    commit: () => {
      tex.needsUpdate = true;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

function hudFrame(hud: Hud, title: string, color = ACCENT) {
  const g = hud.g;
  if (!g) return;
  g.clearRect(0, 0, hud.W, hud.H);
  g.fillStyle = 'rgba(5,5,9,0.86)';
  g.fillRect(0, 0, hud.W, hud.H);
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, hud.W - 3, hud.H - 3);
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.font = 'bold 26px ui-monospace, Menlo, Consolas, monospace';
  g.fillText(title, 18, 30);
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const MONO = 'ui-monospace, Menlo, Consolas, monospace';

/** Standard scene prep shared by all five: tame the stage defaults and return the live state getter. */
function prepLights(c: Diorama3DSceneContext, opts: { key?: number; hemi?: number; shadowSize?: number; shadowRange?: number } = {}) {
  c.hemi.intensity = opts.hemi ?? 0.55;
  c.keyLight.intensity = opts.key ?? 2.2;
  const r = opts.shadowRange ?? 9;
  const cam = c.keyLight.shadow.camera;
  cam.left = -r;
  cam.right = r;
  cam.top = r;
  cam.bottom = -r;
  cam.far = 40;
  cam.updateProjectionMatrix();
  c.keyLight.shadow.mapSize.set(opts.shadowSize ?? 1024, opts.shadowSize ?? 1024);
}

/** Collects disposables so every scene releases geometry / materials / textures in `dispose()`. */
function createBin() {
  const items: Array<{ dispose: () => void }> = [];
  return {
    add<T extends { dispose: () => void }>(x: T): T {
      items.push(x);
      return x;
    },
    disposeAll() {
      items.forEach((i) => i.dispose());
      items.length = 0;
    },
  };
}

function std(color: number, rough = 0.5, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

// ───────────────────────────── 1 · Physical camera ─────────────────────────────

const EV_REF = 8; // studio lighting level (EV100): the default f/2.8 · 1/125 · ISO 400 (EV 7.9) is "correct"
const FOCAL_MM = 85;
const SENSOR_H_MM = 24;
const FOCUS_M = 5.5;

registerDiorama3DScene('physical-camera-aperture-shutter-iso', {
  meta: {
    code: 'SCENE · PHYSICAL CAMERA',
    title: 'STUDIO STILL-LIFE',
    hint: 'Drag to pan — open the Aperture for shallow focus, slow the Shutter to blur the rotor, raise ISO for grain',
    accent: ACCENT,
  },
  orbit: { radius: 8, targetY: 0.8, theta: 0.65, phi: 1.1 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, floorGrid, orbit } = c;
    const bin = createBin();
    const tAdd = <T extends { dispose: () => void }>(x: T) => bin.add(x);

    camera.fov = (2 * Math.atan(SENSOR_H_MM / 2 / FOCAL_MM) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    prepLights(c, { key: 3.0, hemi: 0.5, shadowSize: 2048, shadowRange: 9 });
    c.keyLight.position.set(3.5, 7, -1);
    c.keyLight.target.position.set(0, 0, -6);
    scene.add(c.keyLight.target);
    floorGrid.position.z = -6;

    const CAM_Y = 0.8;
    const add = (m: THREE.Mesh, cast = true) => {
      m.castShadow = cast;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };

    // Studio floor + back wall
    const floor = add(new THREE.Mesh(tAdd(new THREE.PlaneGeometry(40, 40)), tAdd(std(0x1c1a20, 0.55, 0.1))), false);
    floor.rotation.x = -Math.PI / 2;
    const wall = add(new THREE.Mesh(tAdd(new THREE.PlaneGeometry(40, 10)), tAdd(std(0x101018, 0.9))), false);
    wall.position.set(0, 5, -14);

    // Foreground lantern @ 2.5 m
    const lantern = new THREE.Group();
    lantern.position.set(-0.36, 0, -2.5);
    const plinthGeo = tAdd(new THREE.BoxGeometry(0.34, 0.56, 0.34));
    const plinth = new THREE.Mesh(plinthGeo, tAdd(std(0x2a2630, 0.6, 0.2)));
    plinth.position.y = 0.28;
    lantern.add(plinth);
    const brass = tAdd(std(0xb08a4a, 0.3, 0.9));
    const lBase = new THREE.Mesh(tAdd(new THREE.BoxGeometry(0.22, 0.04, 0.22)), brass);
    lBase.position.y = 0.58;
    const glassMat = tAdd(
      new THREE.MeshStandardMaterial({ color: 0x221408, emissive: 0xffa94d, emissiveIntensity: 3.2, roughness: 0.2 })
    );
    const glass = new THREE.Mesh(tAdd(new THREE.CylinderGeometry(0.075, 0.085, 0.26, 24)), glassMat);
    glass.position.y = 0.73;
    const lCap = new THREE.Mesh(tAdd(new THREE.ConeGeometry(0.14, 0.1, 4)), brass);
    lCap.position.y = 0.91;
    lCap.rotation.y = Math.PI / 4;
    const postGeo = tAdd(new THREE.BoxGeometry(0.014, 0.28, 0.014));
    [
      [0.1, 0.1],
      [-0.1, 0.1],
      [0.1, -0.1],
      [-0.1, -0.1],
    ].forEach(([x, z]) => {
      const p = new THREE.Mesh(postGeo, brass);
      p.position.set(x, 0.73, z);
      lantern.add(p);
    });
    const handle = new THREE.Mesh(tAdd(new THREE.TorusGeometry(0.05, 0.007, 8, 24, Math.PI)), brass);
    handle.position.y = 0.96;
    lantern.add(lBase, glass, lCap, handle);
    lantern.traverse((o) => {
      o.castShadow = true;
    });
    scene.add(lantern);
    const lanternLight = new THREE.PointLight(0xffb060, 4, 5, 2);
    lanternLight.position.set(-0.36, 0.75, -2.5);
    scene.add(lanternLight);

    // Hero bust @ 5.5 m
    const bust = new THREE.Group();
    bust.position.set(-0.05, 0, -FOCUS_M);
    const ceramic = tAdd(std(0xe8e2d8, 0.38, 0.0));
    const ped = new THREE.Mesh(tAdd(new THREE.BoxGeometry(0.52, 0.75, 0.52)), tAdd(std(0x2a2630, 0.5, 0.25)));
    ped.position.y = 0.375;
    const shoulders = new THREE.Mesh(tAdd(new THREE.SphereGeometry(0.28, 32, 16)), ceramic);
    shoulders.scale.set(1.3, 0.62, 0.8);
    shoulders.position.y = 0.92;
    const neck = new THREE.Mesh(tAdd(new THREE.CylinderGeometry(0.075, 0.095, 0.18, 20)), ceramic);
    neck.position.y = 1.1;
    const head = new THREE.Mesh(tAdd(new THREE.SphereGeometry(0.17, 32, 24)), ceramic);
    head.scale.set(0.88, 1.12, 0.96);
    head.position.y = 1.34;
    const nose = new THREE.Mesh(tAdd(new THREE.ConeGeometry(0.03, 0.09, 12)), ceramic);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.33, 0.17);
    const crown = new THREE.Mesh(tAdd(new THREE.TorusGeometry(0.165, 0.012, 10, 48)), tAdd(std(0xd9b24c, 0.25, 1)));
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.44;
    bust.add(ped, shoulders, neck, head, nose, crown);
    bust.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    scene.add(bust);

    // Spinning rotor (beside the bust, same focal distance)
    const rotorPos = new THREE.Vector3(0.82, 1.05, -FOCUS_M);
    const rotor = new THREE.Group();
    rotor.position.copy(rotorPos);
    const hubMat = tAdd(std(0x30303c, 0.35, 0.9));
    const hub = new THREE.Mesh(tAdd(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 20)), hubMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);
    const bladeGeo = tAdd(new THREE.BoxGeometry(0.3, 0.05, 0.018));
    const bladeColors = [0x00e5ff, 0xff4d8d, 0x00e5ff, 0xff4d8d];
    bladeColors.forEach((col, i) => {
      const m = tAdd(new THREE.MeshStandardMaterial({ color: 0x15151c, emissive: col, emissiveIntensity: 1.6, roughness: 0.4 }));
      const arm = new THREE.Mesh(bladeGeo, m);
      const holder = new THREE.Group();
      holder.rotation.z = (i * Math.PI) / 2;
      arm.position.x = 0.19;
      holder.add(arm);
      rotor.add(holder);
    });
    rotor.traverse((o) => {
      o.castShadow = true;
    });
    scene.add(rotor);
    const pole = new THREE.Mesh(tAdd(new THREE.CylinderGeometry(0.018, 0.018, rotorPos.y, 10)), hubMat);
    pole.position.set(rotorPos.x, rotorPos.y / 2, rotorPos.z - 0.05);
    pole.castShadow = true;
    scene.add(pole);

    // Background neon pillars @ 11 m
    const neonColors = [0x00e5ff, 0xff2bd6, 0xffc400, 0x7cff6b, 0xff4d4d, 0x7a5cff];
    const pillarGeo = tAdd(new THREE.CylinderGeometry(0.12, 0.12, 2.6, 20));
    neonColors.forEach((col, i) => {
      const m = tAdd(new THREE.MeshStandardMaterial({ color: 0x050508, emissive: col, emissiveIntensity: 3.6, roughness: 0.3 }));
      const p = new THREE.Mesh(pillarGeo, m);
      p.position.set(-2.1 + i * 0.84, 1.3, -11);
      scene.add(p);
    });

    // Camera: fixed on a tripod, drag pans a few degrees
    const theta0 = orbit.theta;
    const phi0 = orbit.phi;
    const placeCamera = () => {
      const dT = clamp(orbit.theta - theta0, -1.4, 1.4);
      const dP = clamp(orbit.phi - phi0, -0.7, 0.4);
      orbit.theta = theta0 + dT;
      const yaw = dT * 0.12;
      const pitch = dP * -0.12;
      camera.position.set(0, CAM_Y, 0);
      camera.lookAt(
        Math.sin(yaw) * 10,
        CAM_Y + Math.sin(pitch) * 10,
        -Math.cos(yaw) * Math.cos(pitch) * 10
      );
    };

    // ── post pipeline ──
    const pass = createPass(renderer);
    let sceneRT = makeRT(2, 2, { samples: 4, depthTex: true });
    let mbRT = makeRT(2, 2);

    const mbMat = postMat(
      {
        tSrc: { value: sceneRT.texture },
        uC: { value: new THREE.Vector2(0.5, 0.5) },
        uR: { value: 0.2 },
        uAngle: { value: 0 },
        uAspect: { value: 1 },
      },
      /* glsl */ `
        uniform sampler2D tSrc; uniform vec2 uC; uniform float uR; uniform float uAngle; uniform float uAspect;
        varying vec2 vUv;
        void main() {
          vec4 base = texture2D(tSrc, vUv);
          vec2 asp = vec2(uAspect, 1.0);
          vec2 d = (vUv - uC) * asp;
          if (uAngle < 0.002 || length(d) > uR) { gl_FragColor = base; return; }
          vec3 acc = vec3(0.0);
          for (int i = 0; i < 20; i++) {
            float a = (float(i) / 19.0 - 0.5) * uAngle;
            float cs = cos(a), sn = sin(a);
            vec2 r = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
            acc += texture2D(tSrc, uC + r / asp).rgb;
          }
          gl_FragColor = vec4(acc / 20.0, 1.0);
        }
      `
    );

    const finalMat = postMat(
      {
        tColor: { value: sceneRT.texture },
        tDepth: { value: sceneRT.depthTexture },
        uRes: { value: new THREE.Vector2(2, 2) },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
        uFocus: { value: FOCUS_M },
        uCocK: { value: 0 },
        uMaxR: { value: 30 },
        uOn: { value: 1 },
        uGain: { value: 1 },
        uGrain: { value: 0 },
        uTime: { value: 0 },
        uXray: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tColor; uniform sampler2D tDepth;
        uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform float uFocus; uniform float uCocK; uniform float uMaxR;
        uniform float uOn; uniform float uGain; uniform float uGrain; uniform float uTime; uniform float uXray;
        varying vec2 vUv;
        float linZ(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
        float cocPx(float z) { return uCocK * abs(z - uFocus) / z; }
        float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main() {
          float z0 = linZ(texture2D(tDepth, vUv).r);
          float rawR = uOn > 0.5 ? cocPx(z0) : 0.0;
          float r0 = min(rawR, uMaxR);
          vec3 col = texture2D(tColor, vUv).rgb;
          if (uOn > 0.5 && r0 > 0.6) {
            float a0 = ign(gl_FragCoord.xy) * 6.2831853;
            vec3 acc = col; float wsum = 1.0;
            for (int i = 0; i < 40; i++) {
              float fi = float(i);
              float rr = r0 * sqrt((fi + 0.5) / 40.0);
              float aa = fi * 2.39996323 + a0;
              vec2 uv = vUv + vec2(cos(aa), sin(aa)) * rr / uRes;
              float cs = min(cocPx(linZ(texture2D(tDepth, uv).r)), uMaxR);
              float w = clamp(cs - rr + 1.0, 0.0, 1.0);
              vec3 s = texture2D(tColor, uv).rgb;
              float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
              w *= 1.0 + 0.5 * clamp(lum - 1.5, 0.0, 6.0);
              acc += s * w; wsum += w;
            }
            col = acc / wsum;
          }
          col *= uGain;
          float lum2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
          vec3 n = vec3(hash(gl_FragCoord.xy + uTime * 37.0), hash(gl_FragCoord.xy * 1.37 + uTime * 61.0), hash(gl_FragCoord.xy * 0.73 + uTime * 17.0)) - 0.5;
          col = max(col + n * 2.0 * uGrain * (0.25 + sqrt(max(lum2, 0.0))), 0.0);
          if (uXray > 0.5) {
            float rr = uCocK * abs(z0 - uFocus) / z0;
            vec3 far = vec3(0.25, 0.45, 1.0);
            vec3 near = vec3(1.0, 0.28, 0.2);
            vec3 tint = mix(vec3(0.1, 1.0, 0.45), z0 < uFocus ? near : far, smoothstep(0.0, 10.0, rr));
            col = mix(col * 0.4, tint * 0.9, 0.55);
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );

    const hud = createHud(1.15, 0.78, 704);
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);
    let hudClock = 0;

    const tmp = new THREE.Vector3();
    const tmp2 = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    let spin = 0;
    const OMEGA = 14; // rotor angular speed (rad/s)

    let readout = '';
    let evNow = EV_REF;
    let cocLantern = 0;
    let cocPillar = 0;
    const live = { N: 2.8, T: 125, ISO: 400, gain: 1, on: true };

    const renderFrame = () => {
      const st = c.getState();
      renderer.setRenderTarget(sceneRT);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);

      const W = sceneRT.width;
      const H = sceneRT.height;
      const on = st.enabled;
      finalMat.uniforms.uRes.value.set(W, H);
      finalMat.uniforms.uOn.value = on ? 1 : 0;
      finalMat.uniforms.uXray.value = st.xray ? 1 : 0;
      finalMat.uniforms.uGain.value = live.gain;
      finalMat.uniforms.uGrain.value = on ? 0.02 * Math.sqrt(live.ISO / 100) : 0;
      finalMat.uniforms.uTime.value = performance.now() / 1000;
      // sensor-plane circle of confusion → pixel radius
      const cocM = (FOCAL_MM / 1000) ** 2 / ((live.N * (FOCUS_M - FOCAL_MM / 1000)));
      finalMat.uniforms.uCocK.value = ((0.5 * cocM) / (SENSOR_H_MM / 1000)) * H;
      finalMat.uniforms.uMaxR.value = 0.04 * H;
      finalMat.uniforms.uNear.value = camera.near;
      finalMat.uniforms.uFar.value = camera.far;
      cocLantern = ((2 * finalMat.uniforms.uCocK.value * Math.abs(2.5 - FOCUS_M)) / 2.5);
      cocPillar = ((2 * finalMat.uniforms.uCocK.value * Math.abs(11 - FOCUS_M)) / 11);

      let colorTex: THREE.Texture = sceneRT.texture;
      const blurAngle = on ? OMEGA / live.T : 0;
      if (on && blurAngle > 0.002) {
        // project rotor centre + radius into UV space
        tmp.copy(rotorPos).project(camera);
        camRight.setFromMatrixColumn(camera.matrixWorld, 0);
        tmp2.copy(rotorPos).addScaledVector(camRight, 0.42).project(camera);
        const aspect = W / H;
        const cx = tmp.x * 0.5 + 0.5;
        const cy = tmp.y * 0.5 + 0.5;
        const rr = Math.hypot((tmp2.x - tmp.x) * 0.5 * aspect, (tmp2.y - tmp.y) * 0.5);
        mbMat.uniforms.tSrc.value = sceneRT.texture;
        mbMat.uniforms.uC.value.set(cx, cy);
        mbMat.uniforms.uR.value = rr;
        mbMat.uniforms.uAngle.value = blurAngle;
        mbMat.uniforms.uAspect.value = aspect;
        pass.run(mbMat, mbRT);
        colorTex = mbRT.texture;
      }
      finalMat.uniforms.tColor.value = colorTex;
      finalMat.uniforms.tDepth.value = sceneRT.depthTexture;
      pass.run(finalMat, null);
    };

    const drawHud = () => {
      const g = hud.g;
      if (!g) return;
      hudFrame(hud, `EXPOSURE TRIANGLE · EV100 ${evNow.toFixed(1)}`);
      const rows: Array<{ label: string; frac: number; text: string; color: string }> = [
        { label: 'APERTURE', frac: Math.log(live.N / 1.4) / Math.log(16 / 1.4), text: `f/${live.N.toFixed(1)}`, color: '#818cf8' },
        { label: 'SHUTTER', frac: Math.log(live.T / 30) / Math.log(1000 / 30), text: `1/${Math.round(live.T)}s`, color: '#34d399' },
        { label: 'ISO', frac: Math.log(live.ISO / 100) / Math.log(32), text: `ISO ${Math.round(live.ISO)}`, color: '#fbbf24' },
      ];
      rows.forEach((r, i) => {
        const y = 92 + i * 78;
        g.fillStyle = '#9ca3af';
        g.font = `20px ${MONO}`;
        g.fillText(r.label, 22, y - 22);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(22, y - 6, 440, 22);
        g.fillStyle = r.color;
        g.fillRect(22, y - 6, 440 * clamp(r.frac, 0.02, 1), 22);
        g.fillStyle = '#f3f4f6';
        g.font = `bold 30px ${MONO}`;
        g.fillText(r.text, 484, y + 6);
      });
      // exposure meter (−4 … +4 stops)
      const stops = clamp(EV_REF - evNow, -4, 4);
      const my = 352;
      g.fillStyle = 'rgba(255,255,255,0.1)';
      g.fillRect(22, my, 660, 14);
      g.fillStyle = '#6b7280';
      for (let s = -4; s <= 4; s++) g.fillRect(22 + ((s + 4) / 8) * 660 - 1, my - 6, 2, 26);
      g.fillStyle = Math.abs(EV_REF - evNow) < 0.7 ? '#34d399' : '#f87171';
      g.fillRect(22 + ((stops + 4) / 8) * 660 - 6, my - 10, 12, 34);
      g.fillStyle = '#9ca3af';
      g.font = `18px ${MONO}`;
      g.fillText('UNDER', 22, my + 44);
      g.fillText('OVER', 626, my + 44);
      g.fillStyle = '#e5e7eb';
      g.fillText(`${EV_REF - evNow >= 0 ? '+' : ''}${(EV_REF - evNow).toFixed(1)} EV · gain ×${live.gain.toFixed(2)}`, 248, my + 44);
      g.fillStyle = '#818cf8';
      g.font = `18px ${MONO}`;
      g.fillText(`FOCUS ${FOCUS_M.toFixed(1)} m · CoC lantern ${cocLantern.toFixed(1)} px · pillars ${cocPillar.toFixed(1)} px`, 22, 424);
      hud.commit();
    };

    return {
      autoOrbit: false,
      placeCamera,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(aspect - 0.62, 0.58, 0),
      renderFrame,
      resizePost: (pw, ph) => {
        disposeRT(sceneRT);
        disposeRT(mbRT);
        sceneRT = makeRT(pw, ph, { samples: 4, depthTex: true });
        mbRT = makeRT(pw, ph);
        mbMat.uniforms.tSrc.value = sceneRT.texture;
        finalMat.uniforms.tColor.value = sceneRT.texture;
        finalMat.uniforms.tDepth.value = sceneRT.depthTexture;
      },
      update: (t, dt) => {
        const st = c.getState();
        const N = st.params.aperture ?? 2.8;
        const T = st.params.shutter ?? 125;
        const ISO = st.params.iso ?? 400;
        const ev = Math.log2((N * N) / (1 / T)) - Math.log2(ISO / 100);
        evNow = ev;
        live.N = N;
        live.T = T;
        live.ISO = ISO;
        live.on = st.enabled;
        // ON: physically coupled exposure gain; OFF: arbitrary fixed "Brightness" multiplier
        live.gain = st.enabled ? 2 ** (EV_REF - ev) : 1;

        spin += dt * OMEGA;
        rotor.rotation.z = spin;
        glassMat.emissiveIntensity = 3.2 + Math.sin(t * 9) * 0.15;
        lanternLight.intensity = 4 + Math.sin(t * 9) * 0.2;

        hudClock += dt;
        hud.mesh.visible = st.xray;
        if (st.xray && hudClock > 0.1) {
          hudClock = 0;
          drawHud();
        }

        readout = st.enabled
          ? `f/${N.toFixed(1)} · 1/${Math.round(T)} · ISO ${Math.round(ISO)} · EV100 ${ev.toFixed(1)} · Exposure Gain ×${live.gain.toFixed(2)}`
          : `Brightness ×1.00 (uncoupled) · f/${N.toFixed(1)} · 1/${Math.round(T)} · ISO ${Math.round(ISO)} have NO effect · EV100 ${ev.toFixed(1)} ignored`;
        return readout;
      },
      dispose: () => {
        pass.dispose();
        disposeRT(sceneRT);
        disposeRT(mbRT);
        mbMat.dispose();
        finalMat.dispose();
        hud.dispose();
        bin.disposeAll();
        scene.remove(c.keyLight.target);
      },
    };
  },
});

// ───────────────────────────── 2 · TAA ─────────────────────────────

const halton = (index: number, base: number) => {
  let f = 1;
  let r = 0;
  let i = index;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
};
const HALTON_N = 8;

registerDiorama3DScene('taa-temporal-anti-aliasing', {
  meta: {
    code: 'SCENE · TEMPORAL AA',
    title: 'WIRE FENCE & SCAFFOLD',
    hint: 'The camera sways gently — toggle TAA OFF to see wires crawl, ON to see them resolve. X-Ray shows Halton jitter + history rejection',
    accent: ACCENT,
  },
  orbit: { radius: 10.5, targetY: 2.0, theta: 1.35, phi: 1.3 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    camera.fov = 40;
    camera.updateProjectionMatrix();
    prepLights(c, { key: 2.6, hemi: 0.7, shadowRange: 12 });
    floorGrid.visible = false;

    const steel = bin.add(std(0x8d96a6, 0.3, 0.95));
    const dark = bin.add(std(0x30343e, 0.4, 0.85));
    const up = new THREE.Vector3(0, 1, 0);

    // Collect thin segments into InstancedMeshes (steel / dark)
    const segsSteel: Array<[THREE.Vector3, THREE.Vector3, number]> = [];
    const segsDark: Array<[THREE.Vector3, THREE.Vector3, number]> = [];
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

    // Fence panel A: rails, pickets and chain-link diagonals (front, slightly angled)
    const panel = (x0: number, x1: number, z0: number, z1: number, h: number, pitch: number) => {
      const lerpP = (u: number, y: number) => V(x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * u);
      segsSteel.push([lerpP(0, h), lerpP(1, h), 0.022]);
      segsSteel.push([lerpP(0, h * 0.5), lerpP(1, h * 0.5), 0.016]);
      segsSteel.push([lerpP(0, 0.08), lerpP(1, 0.08), 0.022]);
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.floor(len / pitch);
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        segsSteel.push([lerpP(u, 0.08), lerpP(u, h), 0.014]);
      }
      // chain-link diagonal wires (zig-zag between bottom and top rails)
      const step = (h - 0.08) * 0.7;
      for (let p = 0; p + step <= len; p += step) {
        segsDark.push([lerpP(p / len, 0.08), lerpP((p + step) / len, h), 0.007]);
        segsDark.push([lerpP(p / len, h), lerpP((p + step) / len, 0.08), 0.007]);
      }
    };
    panel(-8, 8, 1.2, -0.5, 2.6, 0.17);
    panel(-8, 8, -2.2, -3.4, 3.0, 0.23);

    // Scaffold tower ("shimmering grid architecture")
    const tower = (cx: number, cz: number, w: number, d: number, floors: number) => {
      const fh = 1.0;
      const corners = [
        [cx - w / 2, cz - d / 2],
        [cx + w / 2, cz - d / 2],
        [cx + w / 2, cz + d / 2],
        [cx - w / 2, cz + d / 2],
      ];
      corners.forEach(([x, z]) => segsSteel.push([V(x, 0, z), V(x, floors * fh, z), 0.03]));
      for (let f = 1; f <= floors; f++) {
        for (let k = 0; k < 4; k++) {
          const a = corners[k];
          const b = corners[(k + 1) % 4];
          segsSteel.push([V(a[0], f * fh, a[1]), V(b[0], f * fh, b[1]), 0.02]);
          // cross braces
          segsDark.push([V(a[0], (f - 1) * fh, a[1]), V(b[0], f * fh, b[1]), 0.01]);
          segsDark.push([V(b[0], (f - 1) * fh, b[1]), V(a[0], f * fh, a[1]), 0.01]);
          // fine mesh lines
          for (let m = 1; m < 7; m++) {
            const u = m / 7;
            const px = a[0] + (b[0] - a[0]) * u;
            const pz = a[1] + (b[1] - a[1]) * u;
            segsDark.push([V(px, (f - 1) * fh, pz), V(px, f * fh, pz), 0.006]);
          }
        }
      }
    };
    tower(-3.5, -6.5, 3.2, 2.6, 5);
    tower(3.8, -7.5, 2.6, 2.2, 4);
    // long thin catenary-like wires across the scene
    for (let i = 0; i < 6; i++) {
      segsDark.push([V(-8, 3.6 + i * 0.12, -4.5 - i * 0.2), V(8, 3.3 + i * 0.07, -5.2), 0.006]);
    }

    const boxGeo = bin.add(new THREE.BoxGeometry(1, 1, 1));
    const instanced: THREE.InstancedMesh[] = [];
    const buildInst = (segs: Array<[THREE.Vector3, THREE.Vector3, number]>, mat: THREE.Material) => {
      const mesh = new THREE.InstancedMesh(boxGeo, mat, segs.length);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      const dir = new THREE.Vector3();
      const mid = new THREE.Vector3();
      segs.forEach(([a, b, th], i) => {
        dir.subVectors(b, a);
        const len = dir.length();
        mid.addVectors(a, b).multiplyScalar(0.5);
        q.setFromUnitVectors(up, dir.normalize());
        s.set(th, len, th);
        m4.compose(mid, q, s);
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      scene.add(mesh);
      instanced.push(mesh);
    };
    buildInst(segsSteel, steel);
    buildInst(segsDark, dark);

    // Bright sky backdrop (high-contrast background makes jaggies obvious) + ground
    const sky = new THREE.Mesh(
      bin.add(new THREE.PlaneGeometry(60, 20)),
      bin.add(new THREE.MeshBasicMaterial({ color: 0xc4cde0 }))
    );
    sky.position.set(0, 8, -16);
    scene.add(sky);
    const ground = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(60, 40)), bin.add(std(0x6a7080, 0.9)));
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -6;
    ground.receiveShadow = true;
    scene.add(ground);

    // ── TAA state ──
    const pass = createPass(renderer);
    let sceneRT = makeRT(2, 2, { depthTex: true });
    let hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let readIdx = 0;
    let histValid = false;
    let frameCount = 0;
    const prevVP = new THREE.Matrix4();
    const currVP = new THREE.Matrix4();
    const invCurrVP = new THREE.Matrix4();
    const viewInv = new THREE.Matrix4();
    const jitterPx = new THREE.Vector2();
    let lastOn = true;

    const resolveMat = postMat(
      {
        tCurr: { value: sceneRT.texture },
        tHist: { value: hist[0].texture },
        tDepth: { value: sceneRT.depthTexture },
        uInvCurrVP: { value: invCurrVP },
        uPrevVP: { value: prevVP },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uFeedback: { value: 0.88 },
        uValid: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tCurr; uniform sampler2D tHist; uniform sampler2D tDepth;
        uniform mat4 uInvCurrVP; uniform mat4 uPrevVP; uniform vec2 uTexel; uniform float uFeedback; uniform float uValid;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        // Catmull-Rom history fetch (5 bilinear taps) keeps reprojected detail crisp
        vec3 histCR(vec2 uv) {
          vec2 pos = uv / uTexel;
          vec2 c = floor(pos - 0.5) + 0.5;
          vec2 f = pos - c;
          vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
          vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
          vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
          vec2 w3 = f * f * (-0.5 + 0.5 * f);
          vec2 w12 = w1 + w2;
          vec2 t12 = w2 / w12;
          vec2 p0 = (c - 1.0) * uTexel;
          vec2 p3 = (c + 2.0) * uTexel;
          vec2 p12 = (c + t12) * uTexel;
          vec3 r = vec3(0.0);
          r += texture2D(tHist, vec2(p12.x, p0.y)).rgb * (w12.x * w0.y);
          r += texture2D(tHist, vec2(p0.x, p12.y)).rgb * (w0.x * w12.y);
          r += texture2D(tHist, vec2(p12.x, p12.y)).rgb * (w12.x * w12.y);
          r += texture2D(tHist, vec2(p3.x, p12.y)).rgb * (w3.x * w12.y);
          r += texture2D(tHist, vec2(p12.x, p3.y)).rgb * (w12.x * w3.y);
          return max(r, 0.0);
        }
        void main() {
          // nearest depth in 3x3 → stable reprojection on thin edges
          float d = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) d = min(d, texture2D(tDepth, vUv + vec2(float(x), float(y)) * uTexel).r);
          vec4 w = uInvCurrVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
          w /= w.w;
          vec4 pc = uPrevVP * w;
          vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
          vec3 mn = vec3(1e5); vec3 mx = vec3(-1e5);
          vec3 cur = compressHDR(texture2D(tCurr, vUv).rgb);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 s = compressHDR(texture2D(tCurr, vUv + vec2(float(x), float(y)) * uTexel).rgb);
            mn = min(mn, s); mx = max(mx, s);
          }
          vec3 h = histCR(puv);
          vec3 hc = clamp(h, mn, mx);
          float inside = step(0.0, puv.x) * step(puv.x, 1.0) * step(0.0, puv.y) * step(puv.y, 1.0);
          float fb = uFeedback * uValid * inside;
          float rej = clamp(length(h - hc) * 10.0, 0.0, 1.0) * uValid * inside;
          gl_FragColor = vec4(mix(cur, hc, fb), rej);
        }
      `
    );

    const showMat = postMat(
      { tTex: { value: hist[0].texture }, uXray: { value: 0 }, uOn: { value: 1 } },
      /* glsl */ `
        uniform sampler2D tTex; uniform float uXray; uniform float uOn;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        void main() {
          vec4 s = texture2D(tTex, vUv);
          vec3 col = expandHDR(s.rgb);
          if (uXray > 0.5) {
            col = col * 0.45;
            col = mix(col, vec3(1.0, 0.05, 0.8) * 1.6, clamp(s.a * 1.4, 0.0, 1.0) * uOn);
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );

    const hud = createHud(0.82, 0.82, 360);
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);
    let hudClock = 0;
    let tNow = 0;
    const live = { on: true, fb: 0.88, js: 1 };

    const drawHud = (idx: number) => {
      const g = hud.g;
      if (!g) return;
      hudFrame(hud, 'HALTON(2,3) × 8');
      const S = 250;
      const ox = (hud.W - S) / 2;
      const oy = 62;
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(ox, oy, S, S);
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 2;
      g.strokeRect(ox, oy, S, S);
      g.beginPath();
      g.moveTo(ox + S / 2, oy);
      g.lineTo(ox + S / 2, oy + S);
      g.moveTo(ox, oy + S / 2);
      g.lineTo(ox + S, oy + S / 2);
      g.strokeStyle = 'rgba(255,255,255,0.15)';
      g.stroke();
      for (let i = 0; i < HALTON_N; i++) {
        const jx = (halton(i + 1, 2) - 0.5) * live.js;
        const jy = (halton(i + 1, 3) - 0.5) * live.js;
        const px = ox + S / 2 + jx * S;
        const py = oy + S / 2 - jy * S;
        const cur = i === idx;
        g.fillStyle = cur ? '#f472b6' : live.on ? '#818cf8' : '#4b5563';
        g.beginPath();
        g.arc(px, py, cur ? 10 : 6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e5e7eb';
        g.font = `14px ${MONO}`;
        g.fillText(String(i + 1), px + 10, py - 8);
      }
      g.fillStyle = '#9ca3af';
      g.font = `15px ${MONO}`;
      g.fillText('one pixel · sub-pixel jitter samples', ox, oy + S + 22);
      g.fillStyle = '#f472b6';
      g.fillText('magenta = history rejected by 3×3 clamp', ox - 14, oy + S + 46);
      hud.commit();
    };

    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(aspect - 0.45, 0.55, 0),
      placeCamera: () => {
        // gentle handheld-style sway so sub-pixel crawl is visible (user drag still orbits)
        const th = orbit.theta + Math.sin(tNow * 0.55) * 0.045;
        const ph = orbit.phi + Math.sin(tNow * 0.37 + 1.0) * 0.012;
        camera.position.set(
          Math.sin(ph) * Math.cos(th) * orbit.radius,
          Math.cos(ph) * orbit.radius + orbit.targetY,
          Math.sin(ph) * Math.sin(th) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, -2.5);
      },
      resizePost: (pw, ph) => {
        disposeRT(sceneRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        sceneRT = makeRT(pw, ph, { depthTex: true });
        hist = [makeRT(pw, ph), makeRT(pw, ph)];
        resolveMat.uniforms.tCurr.value = sceneRT.texture;
        resolveMat.uniforms.tDepth.value = sceneRT.depthTexture;
        resolveMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        histValid = false;
      },
      renderFrame: () => {
        const st = c.getState();
        const on = st.enabled;
        const W = sceneRT.width;
        const H = sceneRT.height;
        if (on !== lastOn) {
          histValid = false;
          lastOn = on;
        }
        // un-jittered matrices for reprojection
        camera.updateMatrixWorld(true);
        viewInv.copy(camera.matrixWorld).invert();
        currVP.multiplyMatrices(camera.projectionMatrix, viewInv);
        invCurrVP.copy(currVP).invert();

        const js = st.params.jitter ?? 1;
        const idx = frameCount % HALTON_N;
        if (on && js > 0) {
          jitterPx.set((halton(idx + 1, 2) - 0.5) * js, (halton(idx + 1, 3) - 0.5) * js);
          camera.setViewOffset(W, H, jitterPx.x, jitterPx.y, W, H);
        } else {
          jitterPx.set(0, 0);
        }
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        camera.clearViewOffset();

        const writeIdx = 1 - readIdx;
        resolveMat.uniforms.tHist.value = hist[readIdx].texture;
        resolveMat.uniforms.uFeedback.value = on ? (st.params.feedback ?? 0.88) : 0;
        resolveMat.uniforms.uValid.value = on && histValid ? 1 : 0;
        pass.run(resolveMat, hist[writeIdx]);
        showMat.uniforms.tTex.value = hist[writeIdx].texture;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        showMat.uniforms.uOn.value = on ? 1 : 0;
        pass.run(showMat, null);

        prevVP.copy(currVP);
        histValid = true;
        readIdx = writeIdx;
        frameCount += 1;

        hudClock += 1;
        hud.mesh.visible = st.xray;
        if (st.xray && hudClock % 4 === 0) drawHud(idx);
      },
      update: (t) => {
        tNow = t;
        const st = c.getState();
        live.on = st.enabled;
        live.fb = st.params.feedback ?? 0.88;
        live.js = st.params.jitter ?? 1;
        return st.enabled
          ? `Jitter Halton ${HALTON_N}× (${live.js.toFixed(2)} px) · History Blend ${Math.round(live.fb * 100)}% · Mode TAA`
          : 'Jitter OFF (0 px) · History Blend 0% · Mode RAW 1×';
      },
      dispose: () => {
        camera.clearViewOffset();
        pass.dispose();
        disposeRT(sceneRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        resolveMat.dispose();
        showMat.dispose();
        hud.dispose();
        instanced.forEach((m) => m.dispose());
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 3 · Motion vectors ─────────────────────────────

function makeGearGeometry(teeth: number, rOut: number, rIn: number, depth: number, hole: number) {
  const shape = new THREE.Shape();
  const da = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * da;
    const pts: Array<[number, number]> = [
      [rIn, a + da * 0.04],
      [rOut, a + da * 0.2],
      [rOut, a + da * 0.46],
      [rIn, a + da * 0.62],
    ];
    pts.forEach(([r, ang], k) => {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  shape.holes.push(h);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

registerDiorama3DScene('motion-vectors', {
  meta: {
    code: 'SCENE · MOTION VECTORS',
    title: 'KINETIC STUDIO',
    hint: 'Toggle ON to colour every moving pixel by its exact screen-space velocity — the grid wall stays black. X-Ray shows the raw RG buffer',
    accent: ACCENT,
  },
  orbit: { radius: 11.5, targetY: 2.4, theta: 1.5, phi: 1.32 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 2.6, hemi: 0.6, shadowRange: 9 });
    floorGrid.visible = false;

    const add = (m: THREE.Mesh) => {
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    };

    // Stationary grid backdrop (canvas-drawn grid)
    const gc = document.createElement('canvas');
    gc.width = gc.height = 1024;
    const gg = gc.getContext('2d');
    if (gg) {
      gg.fillStyle = '#12121c';
      gg.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i <= 32; i++) {
        gg.strokeStyle = i % 4 === 0 ? 'rgba(129,140,248,0.75)' : 'rgba(129,140,248,0.28)';
        gg.lineWidth = i % 4 === 0 ? 3 : 1.5;
        gg.beginPath();
        gg.moveTo(i * 32, 0);
        gg.lineTo(i * 32, 1024);
        gg.moveTo(0, i * 32);
        gg.lineTo(1024, i * 32);
        gg.stroke();
      }
    }
    const gridTex = bin.add(new THREE.CanvasTexture(gc));
    gridTex.colorSpace = THREE.SRGBColorSpace;
    gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
    gridTex.repeat.set(2.4, 1.2);
    gridTex.anisotropy = 8;
    const wall = add(new THREE.Mesh(bin.add(new THREE.PlaneGeometry(16, 8)), bin.add(std(0xffffff, 0.8, 0, { map: gridTex }))));
    wall.position.set(0, 3.6, -3.2);
    wall.castShadow = false;
    const floor = add(new THREE.Mesh(bin.add(new THREE.PlaneGeometry(26, 14)), bin.add(std(0x1b1b26, 0.7, 0.15))));
    floor.rotation.x = -Math.PI / 2;
    floor.castShadow = false;

    // Gears (meshing pair + slow back gear)
    const gearMatA = bin.add(std(0xc4a35a, 0.35, 0.9));
    const gearMatB = bin.add(std(0x8fa3c8, 0.35, 0.9));
    const bigGear = add(new THREE.Mesh(bin.add(makeGearGeometry(18, 1.3, 1.1, 0.34, 0.2)), gearMatA));
    bigGear.position.set(-2.5, 2.0, 0);
    const smallGear = add(new THREE.Mesh(bin.add(makeGearGeometry(10, 0.72, 0.56, 0.34, 0.12)), gearMatB));
    smallGear.position.set(-0.55, 2.0, 0);
    const backGear = add(new THREE.Mesh(bin.add(makeGearGeometry(14, 1.0, 0.82, 0.22, 0.16)), gearMatA));
    backGear.position.set(-2.9, 4.6, -1.0);

    // Pendulum sphere (bobbing)
    const pivot = new THREE.Group();
    pivot.position.set(2.6, 5.2, 0);
    scene.add(pivot);
    const rodGeo = bin.add(new THREE.CylinderGeometry(0.025, 0.025, 1, 10));
    const rod = new THREE.Mesh(rodGeo, bin.add(std(0xb8bcc8, 0.3, 0.9)));
    rod.castShadow = true;
    pivot.add(rod);
    const bob = new THREE.Mesh(bin.add(new THREE.SphereGeometry(0.42, 32, 24)), bin.add(std(0xe0364a, 0.25, 0.4)));
    bob.castShadow = true;
    pivot.add(bob);
    const pivotCap = add(new THREE.Mesh(bin.add(new THREE.SphereGeometry(0.1, 16, 12)), gearMatB));
    pivotCap.position.copy(pivot.position);

    // Orbiting glowing drone
    const droneOrbit = new THREE.Group();
    droneOrbit.position.set(1.0, 3.4, 0);
    droneOrbit.rotation.x = 0.45;
    scene.add(droneOrbit);
    const drone = new THREE.Group();
    droneOrbit.add(drone);
    const droneCore = new THREE.Mesh(
      bin.add(new THREE.SphereGeometry(0.2, 24, 16)),
      bin.add(new THREE.MeshStandardMaterial({ color: 0x021015, emissive: 0x22e5ff, emissiveIntensity: 3.0 }))
    );
    const droneRing = new THREE.Mesh(bin.add(new THREE.TorusGeometry(0.34, 0.025, 10, 40)), bin.add(std(0x20242e, 0.3, 0.9)));
    droneRing.rotation.x = Math.PI / 2;
    drone.add(droneCore, droneRing);
    const armGeo = bin.add(new THREE.BoxGeometry(0.1, 0.02, 0.1));
    const armMat = bin.add(new THREE.MeshStandardMaterial({ color: 0x10141c, emissive: 0xff4dd8, emissiveIntensity: 2.2 }));
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(armGeo, armMat);
      const a = (i * Math.PI) / 2;
      arm.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      drone.add(arm);
    }
    droneOrbit.traverse((o) => {
      o.castShadow = true;
    });

    // ── velocity machinery ──
    interface Tracked {
      mesh: THREE.Mesh;
      orig: THREE.Material | THREE.Material[];
      vel: THREE.ShaderMaterial;
      prev: THREE.Matrix4;
    }
    scene.updateMatrixWorld(true);
    const tracked: Tracked[] = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const vel = new THREE.ShaderMaterial({
        uniforms: { uPrevMVP: { value: new THREE.Matrix4() } },
        vertexShader: /* glsl */ `
          uniform mat4 uPrevMVP;
          varying vec4 vCurr;
          varying vec4 vPrev;
          void main() {
            vec4 p = vec4(position, 1.0);
            vCurr = projectionMatrix * modelViewMatrix * p;
            vPrev = uPrevMVP * p;
            gl_Position = vCurr;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec4 vCurr;
          varying vec4 vPrev;
          void main() {
            // currNDC - prevNDC, halved = screen-space motion in UV units per frame
            vec2 v = (vCurr.xy / vCurr.w - vPrev.xy / vPrev.w) * 0.5;
            gl_FragColor = vec4(v, 0.0, 1.0);
          }
        `,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      bin.add(vel);
      tracked.push({ mesh: m, orig: m.material, vel, prev: m.matrixWorld.clone() });
    });
    const prevVP = new THREE.Matrix4();
    const currVP = new THREE.Matrix4();
    let prevValid = false;

    const pass = createPass(renderer);
    let sceneRT = makeRT(2, 2, { samples: 4, depth: true });
    let velRT = makeRT(2, 2, { depth: true, nearest: true });
    const RED_W = 64;
    const RED_H = 36;
    const redRT = makeRT(RED_W, RED_H, { type: THREE.UnsignedByteType, nearest: true });
    const redBuf = new Uint8Array(RED_W * RED_H * 4);

    const reduceMat = postMat(
      { tVel: { value: velRT.texture }, uRes: { value: new THREE.Vector2(2, 2) } },
      /* glsl */ `
        uniform sampler2D tVel; uniform vec2 uRes;
        varying vec2 vUv;
        void main() {
          float peak = 0.0; float cnt = 0.0;
          for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
            vec2 uv = vUv + (vec2(float(x), float(y)) - 1.5) * (1.0 / vec2(${RED_W}.0, ${RED_H}.0)) * 0.25;
            float m = length(texture2D(tVel, uv).rg * uRes);
            peak = max(peak, m);
            cnt += step(0.2, m);
          }
          gl_FragColor = vec4(clamp(peak / 32.0, 0.0, 1.0), cnt / 16.0, 0.0, 1.0);
        }
      `
    );

    const compositeSrc = (xray: boolean) => /* glsl */ `
      ${xray ? '#define XRAY' : ''}
      uniform sampler2D tScene; uniform sampler2D tVel;
      uniform vec2 uRes; uniform float uGain; uniform float uCell; uniform float uLine;
      varying vec2 vUv;
      vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
      float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0); return length(pa - ba * h); }
      void main() {
        vec2 v = texture2D(tVel, vUv).rg;
        vec2 vp = v * uRes;
        float mag = length(vp);
        #ifdef XRAY
          // canonical RG velocity buffer: stationary = (0,0) black
          vec3 col = vec3(abs(vp) * uGain * 0.06, 0.0);
          // arrow field
          vec2 fc = gl_FragCoord.xy;
          vec2 cc = (floor(fc / uCell) + 0.5) * uCell;
          vec2 cv = texture2D(tVel, cc / uRes).rg * uRes;
          float cm = length(cv);
          if (cm > 0.12) {
            vec2 a = cv * uGain * 0.7;
            float la = length(a);
            float cap = uCell * 0.46;
            if (la > cap) a *= cap / la;
            la = length(a);
            vec2 dir = a / max(la, 1e-4);
            vec2 ort = vec2(-dir.y, dir.x);
            vec2 p = fc - cc;
            float hs = min(uCell * 0.22, max(la * 0.6, 2.0));
            float d = sdSeg(p, -a, a);
            d = min(d, sdSeg(p, a, a - dir * hs + ort * hs * 0.6));
            d = min(d, sdSeg(p, a, a - dir * hs - ort * hs * 0.6));
            float k = 1.0 - smoothstep(uLine * 0.5, uLine * 0.5 + 1.0, d);
            vec3 ac = hsv2rgb(vec3(atan(cv.y, cv.x) / 6.2831853 + 0.5, 0.35, 1.0));
            col = mix(col, ac * 1.2, k);
          }
          gl_FragColor = vec4(col, 1.0);
        #else
          vec3 base = texture2D(tScene, vUv).rgb;
          vec2 tv = -v * uGain * 0.35;
          vec3 acc = vec3(0.0); float ws = 0.0;
          for (int i = 0; i < 14; i++) {
            float t = float(i) / 13.0;
            float w = 1.0 - t * 0.85;
            acc += texture2D(tScene, vUv + tv * t).rgb * w; ws += w;
          }
          vec3 trail = acc / ws;
          float k = clamp(mag * uGain * 0.07, 0.0, 1.0);
          vec3 tint = hsv2rgb(vec3(atan(v.y, v.x) / 6.2831853 + 0.5, 0.9, 1.0));
          vec3 col = mix(trail, trail * 0.45, k) + tint * k * 1.1;
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        #endif
        }
      `;
    const compUniforms = () => ({
      tScene: { value: sceneRT.texture },
      tVel: { value: velRT.texture },
      uRes: { value: new THREE.Vector2(2, 2) },
      uGain: { value: 6 },
      uCell: { value: 40 },
      uLine: { value: 1.6 },
    });
    const onMat = postMat(compUniforms(), compositeSrc(false), true);
    const xrayMat = postMat(compUniforms(), compositeSrc(true), false);

    const hud = createHud(0.95, 0.2, 640);
    {
      hudFrame(hud, 'RG16F VELOCITY BUFFER · arrows = direction × gain');
      hud.commit();
    }
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    // Phase-integrated animation so speed changes never cause jumps
    const ph = { gear: 0, pend: 0, drone: 0, bob: 0 };
    const live = { peak: 0, moving: 0, hasData: false };
    const clearCol = new THREE.Color();
    let frame = 0;

    const setAll = (useVel: boolean) => {
      tracked.forEach((t) => {
        t.mesh.material = useVel ? t.vel : t.orig;
      });
    };

    return {
      autoOrbit: false,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(-aspect + 0.55, 0.88, 0),
      resizePost: (pw, ph2) => {
        disposeRT(sceneRT);
        disposeRT(velRT);
        sceneRT = makeRT(pw, ph2, { samples: 4, depth: true });
        velRT = makeRT(pw, ph2, { depth: true, nearest: true });
        [onMat, xrayMat].forEach((m) => {
          m.uniforms.tScene.value = sceneRT.texture;
          m.uniforms.tVel.value = velRT.texture;
          m.uniforms.uRes.value.set(pw, ph2);
        });
        reduceMat.uniforms.tVel.value = velRT.texture;
        reduceMat.uniforms.uRes.value.set(pw, ph2);
      },
      renderFrame: () => {
        const st = c.getState();
        const active = st.enabled || st.xray;
        const W = sceneRT.width;
        const H = sceneRT.height;

        if (!active) {
          renderer.clear();
          renderer.render(scene, camera);
        } else {
          renderer.setRenderTarget(sceneRT);
          renderer.clear();
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
        }

        // matrices are current after the render above
        currVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        if (active) {
          tracked.forEach((t) => {
            const u = t.vel.uniforms.uPrevMVP.value as THREE.Matrix4;
            u.multiplyMatrices(prevValid ? prevVP : currVP, prevValid ? t.prev : t.mesh.matrixWorld);
          });
          const bg = scene.background;
          const shadowAuto = renderer.shadowMap.autoUpdate;
          const wasVisible = floorGrid.visible;
          renderer.getClearColor(clearCol);
          const clearAlpha = renderer.getClearAlpha();
          scene.background = null;
          renderer.shadowMap.autoUpdate = false;
          floorGrid.visible = false;
          renderer.setClearColor(0x000000, 0);
          setAll(true);
          renderer.setRenderTarget(velRT);
          renderer.clear();
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          setAll(false);
          renderer.setClearColor(clearCol, clearAlpha);
          renderer.shadowMap.autoUpdate = shadowAuto;
          scene.background = bg;
          floorGrid.visible = wasVisible;

          // tiny reduction target → CPU telemetry
          pass.run(reduceMat, redRT);
          frame += 1;
          if (frame % 8 === 0) {
            try {
              renderer.readRenderTargetPixels(redRT, 0, 0, RED_W, RED_H, redBuf);
              let peak = 0;
              let mv = 0;
              const n = RED_W * RED_H;
              for (let i = 0; i < n; i++) {
                peak = Math.max(peak, redBuf[i * 4]);
                mv += redBuf[i * 4 + 1];
              }
              live.peak = (peak / 255) * 32;
              live.moving = (mv / (n * 255)) * 100;
              live.hasData = true;
            } catch {
              // readback unavailable — telemetry falls back to last values
            }
          }

          const mat = st.xray ? xrayMat : onMat;
          mat.uniforms.uGain.value = st.params.gain ?? 6;
          mat.uniforms.uRes.value.set(W, H);
          mat.uniforms.uCell.value = 40 * renderer.getPixelRatio();
          mat.uniforms.uLine.value = 1.6 * renderer.getPixelRatio();
          pass.run(mat, null);
        }

        tracked.forEach((t) => t.prev.copy(t.mesh.matrixWorld));
        prevVP.copy(currVP);
        prevValid = true;
        hud.mesh.visible = st.xray;
      },
      update: (_t, dt) => {
        const st = c.getState();
        const sp = st.params.speed ?? 1.2;
        ph.gear += dt * sp * 0.9;
        ph.pend += dt * sp * 1.7;
        ph.drone += dt * sp * 2.2;
        ph.bob += dt * sp * 2.6;
        bigGear.rotation.z = ph.gear;
        smallGear.rotation.z = -ph.gear * (18 / 10) + Math.PI / 10;
        backGear.rotation.z = -ph.gear * 0.5;
        const L = 3.0 + Math.sin(ph.bob) * 0.18;
        pivot.rotation.z = Math.sin(ph.pend) * 0.75;
        rod.scale.y = L;
        rod.position.y = -L / 2;
        bob.position.y = -L - 0.2;
        const a = ph.drone;
        drone.position.set(Math.cos(a) * 2.6, Math.sin(a * 1.0) * 0.25, Math.sin(a) * 2.6);
        droneRing.rotation.y = a * 5;
        droneRing.rotation.z = Math.sin(a * 2) * 0.2;
        if (!st.enabled && !st.xray) return 'Motion vectors OFF · lit scene only · velocity buffer not rendered';
        const peak = live.hasData ? live.peak : 0;
        const mv = live.hasData ? live.moving : 0;
        return `Peak Velocity ${peak.toFixed(1)} px/f · Moving Pixels ${mv.toFixed(1)}% · Buffer RG16F Velocity`;
      },
      dispose: () => {
        setAll(false);
        pass.dispose();
        disposeRT(sceneRT);
        disposeRT(velRT);
        disposeRT(redRT);
        reduceMat.dispose();
        onMat.dispose();
        xrayMat.dispose();
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 4 · Specular aliasing ─────────────────────────────

const SPEC_MAX_VAR = 0.25;

registerDiorama3DScene('specular-aliasing', {
  meta: {
    code: 'SCENE · SPECULAR AA',
    title: 'CORRUGATED CHROME',
    hint: 'Let the camera orbit — OFF: white firefly sparkle; ON: derivative-driven roughness tames it. X-Ray shows the curvature heatmap',
    accent: ACCENT,
  },
  orbit: { radius: 9.5, targetY: 1.9, theta: 0.9, phi: 1.2 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit } = c;
    const bin = createBin();
    prepLights(c, { key: 0.6, hemi: 0.25 });
    c.floorGrid.visible = false;

    const shared = {
      uLightPos: { value: new THREE.Vector3(3, 4, 4) },
      uStrength: { value: 1.2 },
      uBase: { value: 0.08 },
      uOn: { value: 1 },
      uXray: { value: 0 },
      uMaxVar: { value: SPEC_MAX_VAR },
    };

    const specVert = /* glsl */ `
      uniform vec3 uAxis; uniform vec3 uAxis2; uniform float uFreq; uniform float uFreq2;
      varying vec3 vNW; varying vec3 vPW; varying vec3 vTW; varying vec3 vTW2; varying float vPh; varying float vPh2;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPW = wp.xyz;
        vNW = normalize(mat3(modelMatrix) * normal);
        vTW = normalize(mat3(modelMatrix) * uAxis);
        vTW2 = normalize(mat3(modelMatrix) * uAxis2);
        vPh = dot(position, uAxis) * uFreq;
        vPh2 = dot(position, uAxis2) * uFreq2;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `;
    const specFrag = /* glsl */ `
      uniform vec3 uLightPos; uniform float uStrength; uniform float uBase; uniform float uOn; uniform float uXray; uniform float uMaxVar;
      uniform float uAmp; uniform float uAmp2; uniform vec3 uF0; uniform float uRoughMul;
      varying vec3 vNW; varying vec3 vPW; varying vec3 vTW; varying vec3 vTW2; varying float vPh; varying float vPh2;
      vec3 heat(float t) {
        vec3 a = vec3(0.05, 0.08, 0.35); vec3 b = vec3(0.85, 0.1, 0.6); vec3 c = vec3(1.0, 0.88, 0.2);
        return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0);
      }
      vec3 envColor(vec3 R) {
        float up = R.y * 0.5 + 0.5;
        vec3 sky = mix(vec3(0.02, 0.02, 0.04), vec3(0.32, 0.42, 0.7), pow(up, 1.6));
        sky += vec3(1.0, 0.9, 0.8) * 0.9 * smoothstep(0.93, 0.99, dot(R, normalize(vec3(0.4, 0.8, 0.3))));
        sky += vec3(0.4, 0.6, 1.0) * 0.5 * smoothstep(0.95, 0.99, dot(R, normalize(vec3(-0.7, 0.3, 0.2))));
        return sky;
      }
      void main() {
        vec3 V = normalize(cameraPosition - vPW);
        vec3 N0 = normalize(vNW);
        if (dot(N0, V) < 0.0) N0 = -N0;
        vec3 Tp = vTW - N0 * dot(vTW, N0);
        vec3 T = Tp / max(length(Tp), 1e-4);
        vec3 Tp2 = vTW2 - N0 * dot(vTW2, N0);
        vec3 T2 = Tp2 / max(length(Tp2), 1e-4);
        vec3 N = normalize(N0 - T * uAmp * cos(vPh) - T2 * uAmp2 * cos(vPh2));

        // ── geometric / Toksvig-style normal-variance specular AA ──
        vec3 dnx = dFdx(N); vec3 dny = dFdy(N);
        float variance = 0.25 * (dot(dnx, dnx) + dot(dny, dny));
        float kernel = min(2.0 * variance * uStrength, uMaxVar) * uOn;
        float baseR = uBase * uRoughMul;
        float rough = sqrt(baseR * baseR + kernel);
        float a = max(rough * rough, 0.0015);

        if (uXray > 0.5) {
          float curv = length(dnx) + length(dny);
          float boosted = uOn > 0.5 ? smoothstep(0.0, 0.03, kernel) : 1.0;
          vec3 h = heat(clamp(curv * 1.4, 0.0, 1.0)) * (0.25 + 0.75 * boosted);
          gl_FragColor = vec4(h, 1.0);
          ${TONE_OUT}
          return;
        }

        vec3 L = uLightPos - vPW;
        float d2 = dot(L, L);
        L *= inversesqrt(d2);
        vec3 H = normalize(L + V);
        float NoL = max(dot(N, L), 0.0);
        float NoV = max(dot(N, V), 1e-3);
        float NoH = max(dot(N, H), 0.0);
        float VoH = max(dot(V, H), 0.0);
        float a2 = a * a;
        float dd = NoH * NoH * (a2 - 1.0) + 1.0;
        float D = a2 / (3.14159265 * dd * dd);
        float k = a * 0.5;
        float G = (NoL / (NoL * (1.0 - k) + k)) * (NoV / (NoV * (1.0 - k) + k));
        vec3 F = uF0 + (1.0 - uF0) * pow(1.0 - VoH, 5.0);
        vec3 spec = D * G * F / (4.0 * NoL * NoV + 1e-4) * NoL;
        vec3 light = vec3(1.0, 0.96, 0.9) * 3.0 / (1.0 + 0.07 * d2);
        vec3 col = spec * light;

        vec3 R = reflect(-V, N);
        vec3 env = mix(envColor(R), vec3(0.16, 0.19, 0.28), clamp(rough * 2.2, 0.0, 1.0));
        vec3 Fe = uF0 + (1.0 - uF0) * pow(1.0 - NoV, 5.0) * (1.0 - rough);
        col += env * Fe * 0.9;
        col += uF0 * 0.02;
        gl_FragColor = vec4(col, 1.0);
        ${TONE_OUT}
      }
    `;

    const makeSpecMat = (o: {
      axis: [number, number, number];
      freq: number;
      amp: number;
      axis2?: [number, number, number];
      freq2?: number;
      amp2?: number;
      f0?: [number, number, number];
      roughMul?: number;
    }) =>
      bin.add(
        new THREE.ShaderMaterial({
          uniforms: {
            ...shared,
            uAxis: { value: new THREE.Vector3(...o.axis) },
            uAxis2: { value: new THREE.Vector3(...(o.axis2 ?? [1, 0, 0])) },
            uFreq: { value: o.freq },
            uFreq2: { value: o.freq2 ?? 0 },
            uAmp: { value: o.amp },
            uAmp2: { value: o.amp2 ?? 0 },
            uF0: { value: new THREE.Vector3(...(o.f0 ?? [0.91, 0.93, 0.97])) },
            uRoughMul: { value: o.roughMul ?? 1 },
          },
          vertexShader: specVert,
          fragmentShader: specFrag,
          side: THREE.DoubleSide,
        })
      );

    const RIDGE = (2 * Math.PI) / 0.02; // 2 cm corrugation wavelength
    const pipeMat = makeSpecMat({ axis: [0, 1, 0], freq: RIDGE, amp: 0.42 });
    const ringMat = makeSpecMat({ axis: [0, 1, 0], freq: 0, amp: 0, f0: [0.95, 0.85, 0.7] });
    const panelMat = makeSpecMat({ axis: [1, 0, 0], freq: RIDGE * 0.8, amp: 0.34, axis2: [0, 1, 0], freq2: RIDGE * 0.8, amp2: 0.34, f0: [0.78, 0.82, 0.9] });

    const pipeGeoH = bin.add(new THREE.CylinderGeometry(0.2, 0.2, 7, 64, 1, true));
    [0.9, 1.9, 2.9].forEach((y, i) => {
      const p = new THREE.Mesh(pipeGeoH, pipeMat);
      p.rotation.z = Math.PI / 2;
      p.rotation.y = (i - 1) * 0.28;
      p.position.set(0, y, -0.2 - i * 0.4);
      scene.add(p);
    });
    const pipeGeoV = bin.add(new THREE.CylinderGeometry(0.17, 0.17, 4.2, 64, 1, true));
    [-3.4, 3.4].forEach((x) => {
      const p = new THREE.Mesh(pipeGeoV, pipeMat);
      p.position.set(x, 2.1, 0.4);
      scene.add(p);
    });
    const diag = new THREE.Mesh(bin.add(new THREE.CylinderGeometry(0.15, 0.15, 5, 64, 1, true)), pipeMat);
    diag.rotation.z = 0.9;
    diag.position.set(0.2, 2.2, 1.4);
    scene.add(diag);

    // sharp curved chrome rings
    const ringGeo = bin.add(new THREE.TorusGeometry(1.3, 0.04, 14, 160));
    [-1.8, 0, 1.8].forEach((x, i) => {
      const r = new THREE.Mesh(ringGeo, ringMat);
      r.position.set(x, 2.0, 1.0);
      r.rotation.y = 0.5 + i * 0.35;
      scene.add(r);
    });
    const ringGeo2 = bin.add(new THREE.TorusGeometry(0.62, 0.025, 12, 128));
    const r2 = new THREE.Mesh(ringGeo2, ringMat);
    r2.position.set(0, 1.0, 2.2);
    r2.rotation.x = Math.PI / 2.3;
    scene.add(r2);

    // bumpy metal panels
    const panelGeo = bin.add(new THREE.PlaneGeometry(3.4, 2.4, 1, 1));
    [-2.4, 2.4].forEach((x, i) => {
      const p = new THREE.Mesh(panelGeo, panelMat);
      p.position.set(x, 1.5, -2.8);
      p.rotation.y = i === 0 ? 0.45 : -0.45;
      scene.add(p);
    });
    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(30, 20)), bin.add(std(0x0b0b11, 0.6, 0.3)));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.01;
    scene.add(floor);

    // Visible key-light bulb
    const bulb = new THREE.Mesh(
      bin.add(new THREE.SphereGeometry(0.12, 16, 12)),
      bin.add(new THREE.MeshBasicMaterial({ color: 0xffffff }))
    );
    scene.add(bulb);

    const hud = createHud(1.0, 0.3, 640);
    {
      const g = hud.g;
      hudFrame(hud, '|dFdx(N)| + |dFdy(N)|  CURVATURE');
      if (g) {
        const grad = g.createLinearGradient(20, 0, hud.W - 20, 0);
        grad.addColorStop(0, '#0d1459');
        grad.addColorStop(0.5, '#d91a99');
        grad.addColorStop(1, '#ffe033');
        g.fillStyle = grad;
        g.fillRect(20, 96, hud.W - 40, 40);
        g.fillStyle = '#c9c9d6';
        g.font = `20px ${MONO}`;
        g.fillText('flat', 20, 160);
        g.fillText('roughness boosted →', hud.W - 270, 160);
      }
      hud.commit();
    }
    const overlay = new THREE.Scene();
    overlay.add(hud.mesh);

    let lightPhase = 0;
    return {
      autoOrbit: true,
      overlayScene: overlay,
      layoutOverlay: (aspect) => hud.mesh.position.set(-aspect + 0.56, -0.82, 0),
      update: (_t, dt) => {
        const st = c.getState();
        lightPhase += dt * 0.55;
        shared.uLightPos.value.set(Math.cos(lightPhase) * 4.6, 3.6 + Math.sin(lightPhase * 0.7) * 0.6, Math.sin(lightPhase) * 4.6 + 1.0);
        bulb.position.copy(shared.uLightPos.value);
        const strength = st.params.aaStrength ?? 1.2;
        const base = st.params.roughness ?? 0.08;
        shared.uStrength.value = strength;
        shared.uBase.value = base;
        shared.uOn.value = st.enabled ? 1 : 0;
        shared.uXray.value = st.xray ? 1 : 0;
        hud.mesh.visible = st.xray;

        // Analytic estimate of the worst-case boost on the corrugated pipes at the current pixel footprint
        const H = Math.max(1, renderer.domElement.height / renderer.getPixelRatio());
        const pxW = (2 * orbit.radius * Math.tan((camera.fov * Math.PI) / 360)) / H;
        const dphi = (2 * Math.PI * pxW) / 0.02;
        const dN2 = 0.42 * 0.42 * (1 - Math.cos(dphi));
        const variance = 0.25 * (dN2 + 0.5 * dN2);
        const kernel = st.enabled ? Math.min(2 * variance * strength, SPEC_MAX_VAR) : 0;
        const boost = Math.sqrt(base * base + kernel) - base;
        const sparkling = !st.enabled || boost < 0.04;
        return `Specular AA ${st.enabled ? 'dFdx/dFdy' : 'OFF'} · Max Rough Boost +${boost.toFixed(2)} (${base.toFixed(2)}→${(base + boost).toFixed(2)}) · Shimmer ${sparkling ? 'SPARKLING' : 'STABLE'}`;
      },
      dispose: () => {
        hud.dispose();
        bin.disposeAll();
      },
    };
  },
});

// ───────────────────────────── 5 · Ghosting ─────────────────────────────

registerDiorama3DScene('ghosting', {
  meta: {
    code: 'SCENE · TEMPORAL GHOSTING',
    title: 'RACING CUBE & SPHERE',
    hint: 'OFF: 92% raw history smears trails. ON: 3×3 neighbourhood clamp snaps ghosts away. X-Ray paints rejected history magenta',
    accent: ACCENT,
  },
  orbit: { radius: 9, targetY: 1.7, theta: Math.PI / 2, phi: 1.45 },
  setup(c): Diorama3DSceneHooks {
    const { scene, camera, renderer, orbit, floorGrid } = c;
    const bin = createBin();
    prepLights(c, { key: 2.4, hemi: 0.8 });
    floorGrid.visible = false;
    camera.fov = 40;
    camera.updateProjectionMatrix();

    // Textured wall (bricks + stripes so stable history is visibly stable)
    const wc = document.createElement('canvas');
    wc.width = wc.height = 1024;
    const wg = wc.getContext('2d');
    if (wg) {
      wg.fillStyle = '#2a2d3a';
      wg.fillRect(0, 0, 1024, 1024);
      const bw = 128;
      const bh = 64;
      for (let y = 0; y < 16; y++) {
        for (let x = -1; x < 9; x++) {
          const ox = (y % 2) * (bw / 2);
          const shade = 38 + ((x * 37 + y * 61) % 22);
          wg.fillStyle = `rgb(${shade + 12},${shade + 16},${shade + 34})`;
          wg.fillRect(x * bw + ox + 3, y * bh + 3, bw - 6, bh - 6);
        }
      }
      wg.fillStyle = 'rgba(129,140,248,0.55)';
      for (let i = 0; i < 4; i++) wg.fillRect(0, 192 + i * 256, 1024, 8);
    }
    const wallTex = bin.add(new THREE.CanvasTexture(wc));
    wallTex.colorSpace = THREE.SRGBColorSpace;
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(2.2, 1.0);
    wallTex.anisotropy = 8;
    const wall = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(18, 7)), bin.add(std(0xffffff, 0.85, 0, { map: wallTex })));
    wall.position.set(0, 3.2, -1.4);
    wall.receiveShadow = true;
    scene.add(wall);
    const floor = new THREE.Mesh(bin.add(new THREE.PlaneGeometry(26, 12)), bin.add(std(0x16161f, 0.7, 0.1)));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Fast actors
    const cube = new THREE.Mesh(
      bin.add(new THREE.BoxGeometry(0.9, 0.9, 0.9)),
      bin.add(new THREE.MeshStandardMaterial({ color: 0x06180f, emissive: 0x2dffa8, emissiveIntensity: 4.5, roughness: 0.3 }))
    );
    cube.position.y = 2.2;
    cube.castShadow = true;
    scene.add(cube);
    const sphere = new THREE.Mesh(bin.add(new THREE.SphereGeometry(0.62, 40, 28)), bin.add(std(0x050507, 0.35, 0.5)));
    sphere.position.y = 1.0;
    sphere.castShadow = true;
    scene.add(sphere);

    const pass = createPass(renderer);
    let sceneRT = makeRT(2, 2, { samples: 4, depth: true });
    let hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] = [makeRT(2, 2), makeRT(2, 2)];
    let readIdx = 0;
    let histValid = false;
    const resolveMat = postMat(
      {
        tCurr: { value: sceneRT.texture },
        tHist: { value: hist[0].texture },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uWeight: { value: 0.92 },
        uClamp: { value: 1 },
        uValid: { value: 0 },
      },
      /* glsl */ `
        uniform sampler2D tCurr; uniform sampler2D tHist;
        uniform vec2 uTexel; uniform float uWeight; uniform float uClamp; uniform float uValid;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        void main() {
          vec3 mn = vec3(1e5); vec3 mx = vec3(-1e5);
          vec3 cur = compressHDR(texture2D(tCurr, vUv).rgb);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 s = compressHDR(texture2D(tCurr, vUv + vec2(float(x), float(y)) * uTexel).rgb);
            mn = min(mn, s); mx = max(mx, s);
          }
          vec3 h = texture2D(tHist, vUv).rgb;
          vec3 hc = clamp(h, mn, mx);
          float rej = smoothstep(0.015, 0.08, length(h - hc)) * uValid;
          vec3 used = uClamp > 0.5 ? hc : h;
          gl_FragColor = vec4(mix(cur, used, uWeight * uValid), rej);
        }
      `
    );
    const showMat = postMat(
      { tTex: { value: hist[0].texture }, uXray: { value: 0 }, uOn: { value: 1 } },
      /* glsl */ `
        uniform sampler2D tTex; uniform float uXray; uniform float uOn;
        varying vec2 vUv;
        ${COMPRESS_GLSL}
        void main() {
          vec4 s = texture2D(tTex, vUv);
          vec3 col = expandHDR(s.rgb);
          if (uXray > 0.5) {
            col *= 0.5;
            float k = clamp(s.a * 1.3, 0.0, 1.0) * mix(0.3, 1.0, uOn);
            col = mix(col, vec3(1.0, 0.05, 0.85) * 1.7, k);
          }
          gl_FragColor = vec4(col, 1.0);
          ${TONE_OUT}
        }
      `,
      true
    );

    const th0 = orbit.theta;
    const ph0 = orbit.phi;
    const phase = { a: 0, b: 1.7 };
    return {
      autoOrbit: false,
      placeCamera: () => {
        orbit.theta = clamp(orbit.theta, th0 - 0.25, th0 + 0.25);
        orbit.phi = clamp(orbit.phi, ph0 - 0.2, ph0 + 0.2);
        camera.position.set(
          Math.sin(orbit.phi) * Math.cos(orbit.theta) * orbit.radius,
          Math.cos(orbit.phi) * orbit.radius + orbit.targetY,
          Math.sin(orbit.phi) * Math.sin(orbit.theta) * orbit.radius
        );
        camera.lookAt(0, orbit.targetY, 0);
      },
      resizePost: (pw, ph) => {
        disposeRT(sceneRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        sceneRT = makeRT(pw, ph, { samples: 4, depth: true });
        hist = [makeRT(pw, ph), makeRT(pw, ph)];
        resolveMat.uniforms.tCurr.value = sceneRT.texture;
        resolveMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
        histValid = false;
      },
      renderFrame: () => {
        const st = c.getState();
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);

        const w = hist[1 - readIdx];
        resolveMat.uniforms.tHist.value = hist[readIdx].texture;
        resolveMat.uniforms.uWeight.value = st.params.historyWeight ?? 0.92;
        resolveMat.uniforms.uClamp.value = st.enabled ? 1 : 0;
        resolveMat.uniforms.uValid.value = histValid ? 1 : 0;
        pass.run(resolveMat, w);
        showMat.uniforms.tTex.value = w.texture;
        showMat.uniforms.uXray.value = st.xray ? 1 : 0;
        showMat.uniforms.uOn.value = st.enabled ? 1 : 0;
        pass.run(showMat, null);
        readIdx = 1 - readIdx;
        histValid = true;
      },
      update: (_t, dt) => {
        const st = c.getState();
        const sp = st.params.objectSpeed ?? 1.4;
        phase.a += dt * sp * 2.2;
        phase.b += dt * sp * 2.2 * 1.15;
        cube.position.x = Math.sin(phase.a) * 3.4;
        cube.rotation.set(phase.a * 0.7, phase.a, 0);
        sphere.position.x = Math.sin(phase.b) * 3.4;
        const wgt = st.params.historyWeight ?? 0.92;
        return `Clamp Guard ${st.enabled ? '3×3 AABB' : 'UNCLAMPED'} · Ghost Trail ${st.enabled ? 'ELIMINATED' : 'SMEARED'} · History ${Math.round(wgt * 100)}% (≈${(1 / (1 - wgt)).toFixed(0)} frame memory)`;
      },
      dispose: () => {
        pass.dispose();
        disposeRT(sceneRT);
        disposeRT(hist[0]);
        disposeRT(hist[1]);
        resolveMat.dispose();
        showMat.dispose();
        bin.disposeAll();
      },
    };
  },
});
