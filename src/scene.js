// =============================================================================
// Night-sky journey: starfield → golden cross → fireflies → campfire.
// One fixed full-viewport WebGL canvas behind the page content.
// Lazy-loaded by main.js after first paint; never required for content.
// =============================================================================
import {
  AdditiveBlending,
  ACESFilmicToneMapping,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const GROUND_Y = -42; // campfire level (world units)
const FOV = 50;

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

// Small seeded PRNG so the layout is identical on every visit
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Soft radial glow texture generated on a canvas (no image downloads). */
function glowTexture(size = 128, stops = [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Starburst rays texture for the cross halo. */
function raysTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  g.translate(r, r);
  const rand = rng(7);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + rand() * 0.08;
    const len = r * (0.45 + rand() * 0.55);
    const w = 0.012 + rand() * 0.03;
    const grd = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    grd.addColorStop(0, 'rgba(255,240,190,0.9)');
    grd.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len);
    g.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len);
    g.closePath();
    g.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function startScene({ reduceMotion = false } = {}) {
  const root = document.documentElement;
  const canvas = document.getElementById('scene');
  if (!canvas || !hasWebGL2()) {
    root.classList.add('no-webgl');
    return null;
  }

  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const small = window.matchMedia('(max-width: 767px)').matches;
  const isMobile = coarse || small;
  const lowPower = isMobile || (navigator.hardwareConcurrency || 8) <= 4 || navigator.connection?.saveData === true;
  const maxDpr = isMobile ? 1.5 : 2;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    root.classList.add('no-webgl');
    return null;
  }
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  scene.fog = new FogExp2(new Color('#0a2560'), 0.03);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 420);
  scene.add(camera); // camera children (cross, shooting star) are rendered

  // Procedural environment lighting for the metal (no HDR download)
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  // Only the cross uses it (scenery stays dark and is lit by the fire)
  const envMap = envRT.texture;
  pmrem.dispose();

  const hemi = new HemisphereLight(0x3a5cc0, 0x0a0a18, 0.45);
  scene.add(hemi);
  const key = new DirectionalLight(0xfff0d0, 3.2);
  key.position.set(7, 6, 5);
  scene.add(key);
  const rim = new DirectionalLight(0x6f9bff, 1.4);
  rim.position.set(-6, 2, -4);
  scene.add(rim);

  const disposables = [envRT];
  const track = (o) => (disposables.push(o), o);
  const uniformsTime = []; // every shader's uTime
  const pixelUniforms = []; // uPixelRatio
  const viewUniforms = []; // uViewH (px per world unit at distance 1)

  // ---------------------------------------------------------------------------
  // Starfield (GPU twinkle)
  // ---------------------------------------------------------------------------
  const starCount = lowPower ? (isMobile ? 2600 : 4200) : 7000;
  const stars = (() => {
    const r = rng(42);
    const pos = new Float32Array(starCount * 3);
    const size = new Float32Array(starCount);
    const phase = new Float32Array(starCount);
    const col = new Float32Array(starCount * 3);
    const palette = [new Color('#ffffff'), new Color('#dbe6ff'), new Color('#bcd0ff'), new Color('#fff1c9'), new Color('#ffe08a')];
    for (let i = 0; i < starCount; i++) {
      const near = r() < 0.12;
      const x = (r() * 2 - 1) * (near ? 40 : 150);
      const z = near ? -8 - r() * 30 : -40 - r() * 200;
      const y = GROUND_Y + 3 + r() * 120;
      pos.set([x, y, z], i * 3);
      size[i] = 1.1 + Math.pow(r(), 5) * 4.2;
      phase[i] = r();
      const c = palette[Math.floor(Math.pow(r(), 1.6) * palette.length)];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = track(new BufferGeometry());
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new Float32BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new Float32BufferAttribute(phase, 1));
    geo.setAttribute('aColor', new Float32BufferAttribute(col, 3));
    const mat = track(
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPixelRatio: { value: dpr } },
        vertexShader: /* glsl */ `
          attribute float aSize; attribute float aPhase; attribute vec3 aColor;
          uniform float uTime; uniform float uPixelRatio;
          varying vec3 vColor; varying float vTw;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            float speed = 0.5 + fract(aPhase * 7.31) * 2.4;
            float tw = 0.55 + 0.45 * sin(uTime * speed + aPhase * 6.2831);
            vTw = tw; vColor = aColor;
            float att = clamp(46.0 / -mv.z, 0.55, 2.6);
            gl_PointSize = aSize * uPixelRatio * att * (0.7 + 0.3 * tw);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vColor; varying float vTw;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = pow(smoothstep(0.5, 0.0, d), 1.7) * (0.35 + 0.65 * vTw);
            gl_FragColor = vec4(vColor, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending
      })
    );
    uniformsTime.push(mat.uniforms.uTime);
    pixelUniforms.push(mat.uniforms.uPixelRatio);
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  })();
  scene.add(stars);

  // A few big, faint nebula glows for depth/colour
  const nebulaTex = track(glowTexture(128));
  [
    ['#3b5fd0', -60, 20, -200, 150, 0.16],
    ['#7a4fd0', 70, -5, -210, 130, 0.1],
    ['#f6b932', 20, -30, -190, 110, 0.06],
    ['#2a6ad0', -30, -38, -150, 120, 0.12]
  ].forEach(([c, x, y, z, s, o]) => {
    const m = track(new SpriteMaterial({ map: nebulaTex, color: new Color(c), transparent: true, opacity: o, depthWrite: false, blending: AdditiveBlending, fog: false }));
    const sp = new Sprite(m);
    sp.position.set(x, y, z);
    sp.scale.set(s, s * 0.7, 1);
    scene.add(sp);
  });

  // ---------------------------------------------------------------------------
  // Shooting star (child of camera so it is always on-screen when it fires)
  // ---------------------------------------------------------------------------
  const shoot = (() => {
    const mat = track(
      new ShaderMaterial({
        uniforms: { uAlpha: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform float uAlpha;
          void main(){
            float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
            float a = pow(vUv.x, 2.5) * pow(across, 3.0) * uAlpha;
            vec3 col = mix(vec3(0.6,0.75,1.0), vec3(1.0,0.97,0.85), vUv.x);
            gl_FragColor = vec4(col, a);
          }`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending
      })
    );
    const mesh = new Mesh(track(new PlaneGeometry(1, 1)), mat);
    mesh.visible = false;
    mesh.renderOrder = -1;
    camera.add(mesh);
    return { mesh, mat, active: false, t: 0, dur: 1, from: new Vector3(), dir: new Vector3(), next: 3 + Math.random() * 4 };
  })();

  // ---------------------------------------------------------------------------
  // Golden cross (anchored to the hero's [data-cross-anchor] box)
  // ---------------------------------------------------------------------------
  const CROSS_H = 3.0;
  const crossRig = new Group(); // positioned in camera space each frame
  const crossSpin = new Group(); // rotation / float
  camera.add(crossRig);
  crossRig.add(crossSpin);
  {
    const w = 0.21; // half bar width
    const cb = 0.98; // half crossbar length
    const cy = 2.18; // crossbar centre
    const s = new Shape();
    [[-w, 0], [w, 0], [w, cy - w], [cb, cy - w], [cb, cy + w], [w, cy + w], [w, CROSS_H], [-w, CROSS_H], [-w, cy + w], [-cb, cy + w], [-cb, cy - w], [-w, cy - w]].forEach(([x, y], i) =>
      i ? s.lineTo(x, y) : s.moveTo(x, y)
    );
    s.closePath();
    const geo = track(new ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 6, curveSegments: 1 }));
    geo.center();
    const mat = track(
      new MeshStandardMaterial({ color: new Color('#f5b83a'), metalness: 1, roughness: 0.26, envMapIntensity: 1.25, emissive: new Color('#4a2a00'), emissiveIntensity: 0.18, fog: false, envMap })
    );
    const cross = new Mesh(geo, mat);
    crossSpin.add(cross);

    const glow = new Sprite(track(new SpriteMaterial({ map: track(glowTexture(128, [[0, 'rgba(255,236,170,1)'], [0.2, 'rgba(255,200,80,.5)'], [0.55, 'rgba(246,160,40,.12)'], [1, 'rgba(246,160,40,0)']])), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, opacity: 0.85 })));
    glow.scale.set(5.2, 5.2, 1);
    glow.position.set(0, 0.55, -0.6);
    crossRig.add(glow);

    const rays = new Sprite(track(new SpriteMaterial({ map: track(raysTexture()), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, opacity: 0.3 })));
    rays.scale.set(6.4, 6.4, 1);
    rays.position.set(0, 0.55, -0.7);
    crossRig.add(rays);

    const light = new PointLight(0xffc860, 3, 8, 1.5);
    light.position.set(0, 0.6, 2);
    crossRig.add(light);

    crossRig.userData = { cross, glow, rays };
  }

  const anchorEl = document.querySelector('[data-cross-anchor]');
  const anchor = { top: 0, left: 0, width: 0, height: 0 };
  function measureAnchor() {
    if (!anchorEl) return;
    const r = anchorEl.getBoundingClientRect();
    anchor.top = r.top + window.scrollY;
    anchor.left = r.left;
    anchor.width = r.width;
    anchor.height = r.height;
  }

  // ---------------------------------------------------------------------------
  // Fireflies (mid sections)
  // ---------------------------------------------------------------------------
  const fireflyCount = lowPower ? 60 : 140;
  const fireflies = (() => {
    const r = rng(9);
    const pos = new Float32Array(fireflyCount * 3);
    const seed = new Float32Array(fireflyCount);
    for (let i = 0; i < fireflyCount; i++) {
      pos.set([(r() * 2 - 1) * 16, -4 - r() * (Math.abs(GROUND_Y) - 2), -4 - r() * 22], i * 3);
      seed[i] = r();
    }
    const geo = track(new BufferGeometry());
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new Float32BufferAttribute(seed, 1));
    const mat = track(
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uViewH: { value: 800 }, uOpacity: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float aSeed; uniform float uTime; uniform float uViewH;
          varying float vBlink; varying float vSeed;
          void main() {
            vec3 p = position;
            float t = uTime * (0.25 + aSeed * 0.3);
            p += vec3(sin(t * 1.3 + aSeed * 40.0) * 1.4, sin(t * 0.9 + aSeed * 17.0) * 0.8, cos(t * 1.1 + aSeed * 23.0) * 1.2);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            vBlink = pow(max(0.0, sin(uTime * (0.8 + aSeed * 1.4) + aSeed * 31.0)), 3.0);
            vSeed = aSeed;
            gl_PointSize = 0.22 * uViewH / -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uOpacity; varying float vBlink; varying float vSeed;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float core = smoothstep(0.18, 0.0, d);
            float halo = smoothstep(0.5, 0.0, d) * 0.45;
            float a = (core + halo) * (0.15 + 0.85 * vBlink) * uOpacity;
            vec3 col = mix(vec3(1.0, 0.88, 0.45), vec3(0.85, 1.0, 0.5), step(0.6, vSeed));
            gl_FragColor = vec4(col, a);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending
      })
    );
    uniformsTime.push(mat.uniforms.uTime);
    viewUniforms.push(mat.uniforms.uViewH);
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  })();
  scene.add(fireflies);

  // ---------------------------------------------------------------------------
  // Campfire, ground and pines
  // ---------------------------------------------------------------------------
  const camp = new Group();
  camp.position.set(0, GROUND_Y, 0);
  scene.add(camp);

  const ground = new Mesh(track(new CircleGeometry(70, 40)), track(new MeshStandardMaterial({ color: new Color('#0b1426'), roughness: 1, metalness: 0 })));
  ground.rotation.x = -Math.PI / 2;
  camp.add(ground);

  const fireLight = new PointLight(0xff8a2a, 16, 60, 1.3);
  fireLight.position.set(0, 1.1, 0);
  camp.add(fireLight);

  // Logs
  const logMat = track(new MeshStandardMaterial({ color: new Color('#4a2b17'), roughness: 0.95, emissive: new Color('#ff5a10'), emissiveIntensity: 0.08 }));
  const logGeo = track(new CylinderGeometry(0.09, 0.12, 1.35, 7));
  for (let i = 0; i < 5; i++) {
    // teepee: each log leans in towards a point above the centre
    const log = new Mesh(logGeo, logMat);
    const a = (i / 5) * Math.PI * 2 + 0.3;
    log.position.set(Math.cos(a) * 0.42, 0.42, Math.sin(a) * 0.42);
    log.lookAt(0, 1.05, 0); // log has no parent yet, so this is camp-local space
    log.rotateX(Math.PI / 2);
    camp.add(log);
  }
  const lyingLog = new Mesh(logGeo, logMat);
  lyingLog.position.set(0.15, 0.12, 0.55);
  lyingLog.rotation.set(0, 0.5, Math.PI / 2);
  camp.add(lyingLog);
  // Stone ring
  {
    const stoneGeo = track(new DodecahedronGeometry(0.2, 0));
    const stoneMat = track(new MeshStandardMaterial({ color: new Color('#3d4250'), roughness: 0.9, flatShading: true }));
    const n = 11;
    const stones = new InstancedMesh(stoneGeo, stoneMat, n);
    const o = new Object3D();
    const r = rng(3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      o.position.set(Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95);
      o.rotation.set(r() * 3, r() * 3, r() * 3);
      const s = 0.8 + r() * 0.5;
      o.scale.set(s, s * 0.7, s);
      o.updateMatrix();
      stones.setMatrixAt(i, o.matrix);
    }
    camp.add(stones);
  }
  // Pines: instanced low-poly cones + trunks, ringed behind and around the fire
  {
    const r = rng(11);
    const n = lowPower ? 46 : 80;
    const coneGeo = track(new ConeGeometry(1, 1, 7, 1));
    coneGeo.translate(0, 0.5, 0);
    const coneMat = track(new MeshStandardMaterial({ color: new Color('#12302c'), roughness: 0.9, flatShading: true }));
    const trunkGeo = track(new CylinderGeometry(0.12, 0.16, 1, 5));
    trunkGeo.translate(0, 0.5, 0);
    const trunkMat = track(new MeshStandardMaterial({ color: new Color('#2a1a12'), roughness: 1 }));
    const cones = new InstancedMesh(coneGeo, coneMat, n * 2);
    const trunks = new InstancedMesh(trunkGeo, trunkMat, n);
    const o = new Object3D();
    let ci = 0;
    for (let i = 0; i < n; i++) {
      // keep the front (towards the camera, +z) open
      let a;
      do {
        a = r() * Math.PI * 2;
      } while (Math.sin(a) > 0.55 && r() > 0.15);
      const dist = 6 + Math.pow(r(), 0.8) * 36;
      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist - 4;
      if (z > 4 && Math.abs(x) < 9) continue;
      const h = 3 + r() * 5.5;
      const rad = h * (0.26 + r() * 0.08);
      o.rotation.set(0, r() * Math.PI, 0);
      o.position.set(x, 0, z);
      o.scale.set(1, h * 0.25, 1);
      o.updateMatrix();
      trunks.setMatrixAt(i, o.matrix);
      // two stacked tiers
      o.position.set(x, h * 0.18, z);
      o.scale.set(rad, h * 0.62, rad);
      o.updateMatrix();
      cones.setMatrixAt(ci++, o.matrix);
      o.position.set(x, h * 0.45, z);
      o.scale.set(rad * 0.72, h * 0.55, rad * 0.72);
      o.updateMatrix();
      cones.setMatrixAt(ci++, o.matrix);
    }
    cones.count = ci;
    camp.add(cones, trunks);
  }

  // Ground glow + fire halo
  const fireGlowTex = track(glowTexture(128, [[0, 'rgba(255,200,120,1)'], [0.3, 'rgba(255,140,50,.45)'], [1, 'rgba(255,90,20,0)']]));
  const groundGlow = new Mesh(track(new PlaneGeometry(1, 1)), track(new MeshBasicMaterial({ map: fireGlowTex, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.4, fog: false })));
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.02;
  groundGlow.scale.set(9, 9, 1);
  camp.add(groundGlow);
  const halo = new Sprite(track(new SpriteMaterial({ map: fireGlowTex, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.5, fog: false })));
  halo.position.set(0, 1.1, 0);
  halo.scale.set(5, 5, 1);
  camp.add(halo);

  // Flames + embers: GPU particles, positions computed in the vertex shader
  function particleSystem({ count, seed, vertex, fragment }) {
    const r = rng(seed);
    const pos = new Float32Array(count * 3);
    const rnd = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * 0.5;
      pos.set([Math.cos(a) * d, 0.25, Math.sin(a) * d], i * 3);
      rnd.set([r(), r(), r(), r()], i * 4);
    }
    const geo = track(new BufferGeometry());
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('aRand', new Float32BufferAttribute(rnd, 4));
    const mat = track(
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uViewH: { value: 800 } },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending
      })
    );
    uniformsTime.push(mat.uniforms.uTime);
    viewUniforms.push(mat.uniforms.uViewH);
    const p = new Points(geo, mat);
    p.frustumCulled = false;
    return p;
  }

  const flames = particleSystem({
    count: lowPower ? 110 : 190,
    seed: 5,
    vertex: /* glsl */ `
      attribute vec4 aRand; uniform float uTime; uniform float uViewH;
      varying float vLife; varying float vR;
      void main() {
        float speed = 0.75 + aRand.z * 0.7;
        float life = fract(uTime * speed * 0.85 + aRand.w);
        vec3 p = position;
        p.xz *= (1.0 - life * 0.8);
        p.x += sin(uTime * 3.1 + aRand.x * 20.0) * 0.09 * life;
        p.z += cos(uTime * 2.7 + aRand.y * 13.0) * 0.07 * life;
        p.y += life * (1.5 + aRand.z * 0.9);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float size = mix(0.72, 0.18, life) * (0.75 + aRand.x * 0.5);
        gl_PointSize = size * uViewH / -mv.z;
        gl_Position = projectionMatrix * mv;
        vLife = life; vR = aRand.y;
      }`,
    fragment: /* glsl */ `
      varying float vLife; varying float vR;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        a *= smoothstep(0.0, 0.1, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife)) * 0.42;
        vec3 col = mix(vec3(1.0, 0.95, 0.72), vec3(1.0, 0.62, 0.16), smoothstep(0.05, 0.4, vLife));
        col = mix(col, vec3(0.9, 0.22, 0.06), smoothstep(0.4, 0.85, vLife));
        gl_FragColor = vec4(col, a);
      }`
  });
  camp.add(flames);

  const embers = particleSystem({
    count: lowPower ? 50 : 110,
    seed: 6,
    vertex: /* glsl */ `
      attribute vec4 aRand; uniform float uTime; uniform float uViewH;
      varying float vLife; varying float vFlick;
      void main() {
        float speed = 0.12 + aRand.z * 0.16;
        float life = fract(uTime * speed + aRand.w);
        vec3 p = position * 0.6;
        float h = life * (5.0 + aRand.x * 6.0);
        p.y += 0.6 + h;
        p.x += sin(uTime * (0.7 + aRand.y) + aRand.x * 30.0) * (0.25 + life * 1.6);
        p.z += cos(uTime * (0.6 + aRand.x) + aRand.y * 20.0) * (0.2 + life * 1.2);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vFlick = 0.55 + 0.45 * sin(uTime * (9.0 + aRand.z * 9.0) + aRand.y * 50.0);
        gl_PointSize = max(1.5, 0.075 * uViewH / -mv.z);
        gl_Position = projectionMatrix * mv;
        vLife = life;
      }`,
    fragment: /* glsl */ `
      varying float vLife; varying float vFlick;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * (1.0 - vLife) * smoothstep(0.0, 0.05, vLife) * vFlick;
        gl_FragColor = vec4(mix(vec3(1.0, 0.8, 0.35), vec3(1.0, 0.4, 0.08), vLife), a);
      }`
  });
  camp.add(embers);

  // ---------------------------------------------------------------------------
  // Camera path (scroll-driven, lerped)
  // ---------------------------------------------------------------------------
  const G = GROUND_Y;
  const posCurve = new CatmullRomCurve3([
    new Vector3(0, 0, 10),
    new Vector3(-2.5, -9, 9),
    new Vector3(3, -20, 8),
    new Vector3(-1.5, -31, 11),
    new Vector3(0.5, G + 5.5, 13),
    new Vector3(0, G + 2.4, 11)
  ]);
  const lookCurve = new CatmullRomCurve3([
    new Vector3(0, 0, -30),
    new Vector3(1, -11, -30),
    new Vector3(-2, -23, -28),
    new Vector3(1, -35, -20),
    new Vector3(0, G + 2.5, -6),
    new Vector3(0, G + 3.6, 0)
  ]);

  const state = {
    progress: 0,
    progressTarget: 0,
    pointerX: 0,
    pointerY: 0,
    px: 0,
    py: 0,
    time: reduceMotion ? 12.0 : 0,
    width: 0,
    height: 0,
    docH: 1,
    running: false,
    raf: 0,
    last: 0,
    frames: 0,
    slowFrames: 0,
    sampleTime: 0,
    downgraded: 0,
    ready: false
  };
  const tmpPos = new Vector3();
  const tmpLook = new Vector3();

  function readScroll() {
    const max = Math.max(1, state.docH - state.height);
    state.progressTarget = MathUtils.clamp(window.scrollY / max, 0, 1);
  }

  function resize(force = false) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Ignore small height-only changes (mobile URL bar) to avoid flicker
    if (!force && w === state.width && Math.abs(h - state.height) < 120) {
      state.docH = document.documentElement.scrollHeight;
      readScroll();
      measureAnchor();
      return;
    }
    state.width = w;
    state.height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep a little more horizontal field of view on tall phones
    camera.fov = w / h < 0.75 ? FOV + 8 : FOV;
    camera.updateProjectionMatrix();
    const viewH = (h * dpr) / (2 * Math.tan(MathUtils.degToRad(camera.fov) / 2));
    viewUniforms.forEach((u) => (u.value = viewH));
    pixelUniforms.forEach((u) => (u.value = dpr));
    state.docH = document.documentElement.scrollHeight;
    readScroll();
    measureAnchor();
  }

  function placeCross(t) {
    const { cross, glow, rays } = crossRig.userData;
    const top = anchor.top - window.scrollY;
    const visible = anchor.height > 0 && top + anchor.height > -40 && top < state.height + 40;
    crossRig.visible = visible;
    if (!visible) return;
    const cx = anchor.left + anchor.width / 2;
    const cy = top + anchor.height / 2;
    const D = 9;
    const halfH = D * Math.tan(MathUtils.degToRad(camera.fov) / 2);
    const halfW = halfH * camera.aspect;
    crossRig.position.set(((cx / state.width) * 2 - 1) * halfW, -((cy / state.height) * 2 - 1) * halfH, -D);
    const targetPx = Math.min(anchor.height * 0.72, anchor.width * 0.95);
    const worldH = (targetPx / state.height) * 2 * halfH;
    crossRig.scale.setScalar(worldH / CROSS_H);

    const float = reduceMotion ? 0 : Math.sin(t * 0.9) * 0.08;
    crossSpin.position.y = float;
    crossSpin.rotation.y = (reduceMotion ? 0.45 : Math.sin(t * 0.4 + 0.9) * 0.75) + state.px * 0.45;
    crossSpin.rotation.x = -state.py * 0.22 + (reduceMotion ? 0 : Math.sin(t * 0.7) * 0.05);
    crossSpin.rotation.z = state.px * -0.05;
    cross.material.emissiveIntensity = 0.16 + 0.06 * Math.sin(t * 1.7);
    glow.material.opacity = 0.75 + 0.15 * Math.sin(t * 1.3);
    rays.material.rotation = t * 0.05;
  }

  function updateShootingStar(dt) {
    if (reduceMotion) return;
    const s = shoot;
    if (!s.active) {
      s.next -= dt;
      if (s.next <= 0 && state.progress < 0.92) {
        s.active = true;
        s.t = 0;
        s.dur = 0.9 + Math.random() * 0.6;
        const D = 60;
        const halfH = D * Math.tan(MathUtils.degToRad(camera.fov) / 2);
        const halfW = halfH * camera.aspect;
        const dirX = Math.random() < 0.5 ? -1 : 1;
        s.from.set((Math.random() * 1.2 - 0.6) * halfW - dirX * halfW * 0.3, halfH * (0.35 + Math.random() * 0.55), -D);
        s.dir.set(dirX, -0.35 - Math.random() * 0.35, 0).normalize();
        s.travel = halfW * (0.6 + Math.random() * 0.4);
        s.mesh.rotation.z = Math.atan2(s.dir.y, s.dir.x);
        s.mesh.scale.set(halfW * 0.28, 0.16, 1);
        s.mesh.visible = true;
      }
      return;
    }
    s.t += dt / s.dur;
    if (s.t >= 1) {
      s.active = false;
      s.mesh.visible = false;
      s.next = 5 + Math.random() * 8;
      return;
    }
    const e = 1 - Math.pow(1 - s.t, 2);
    s.mesh.position.copy(s.from).addScaledVector(s.dir, e * s.travel);
    s.mat.uniforms.uAlpha.value = Math.sin(Math.PI * s.t);
  }

  function update(dt) {
    state.time += reduceMotion ? 0 : dt;
    const t = state.time;
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 3.2);
    state.progress += (state.progressTarget - state.progress) * k;
    state.px += (state.pointerX - state.px) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 2.5));
    state.py += (state.pointerY - state.py) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 2.5));
    const p = state.progress;
    // Spend most of the scroll in the sky; reach the campfire only near the end
    const pc = p < 0.84 ? (p / 0.84) * 0.78 : 0.78 + ((p - 0.84) / 0.16) * 0.22;

    posCurve.getPoint(pc, tmpPos);
    lookCurve.getPoint(pc, tmpLook);
    // pointer / idle parallax
    const swayX = reduceMotion ? 0 : Math.sin(t * 0.13) * 0.35;
    const swayY = reduceMotion ? 0 : Math.cos(t * 0.11) * 0.2;
    tmpPos.x += state.px * 0.9 + swayX;
    tmpPos.y += state.py * 0.5 + swayY;
    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);
    camera.rotateZ(Math.sin(p * Math.PI) * 0.05);

    uniformsTime.forEach((u) => (u.value = t));
    stars.rotation.y = state.px * 0.01;

    placeCross(t);
    // Studio lights are for the cross only; the forest is lit by the campfire
    key.visible = rim.visible = crossRig.visible;
    hemi.intensity = MathUtils.lerp(0.45, 0.12, MathUtils.smoothstep(p, 0.5, 0.8));
    updateShootingStar(dt);

    // Fireflies fade in through the middle of the journey
    fireflies.material.uniforms.uOpacity.value = MathUtils.smoothstep(p, 0.12, 0.3) * (1 - MathUtils.smoothstep(p, 0.97, 1.0) * 0.5);
    fireflies.visible = p > 0.1;

    // Campfire only matters near the end — skip its draw calls before that
    camp.visible = pc > 0.55;
    if (camp.visible) {
      const flick = reduceMotion ? 1 : 0.82 + 0.1 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1 + 1.3) + 0.04 * Math.sin(t * 23.7);
      fireLight.intensity = 16 * flick;
      halo.material.opacity = 0.26 * flick;
      groundGlow.material.opacity = 0.38 * flick;
      halo.scale.setScalar(3.8 + flick * 0.6);
    }
  }

  function render() {
    renderer.render(scene, camera);
    if (!state.ready) {
      state.ready = true;
      root.classList.add('webgl-ready');
    }
  }

  // Adaptive quality: if frames are slow, lower resolution, then particle counts
  function watchPerformance(dt) {
    state.frames++;
    state.sampleTime += dt;
    if (state.frames < 90) return;
    const avg = state.sampleTime / state.frames;
    state.frames = 0;
    state.sampleTime = 0;
    if (avg > 1 / 40 && state.downgraded === 0 && dpr > 1) {
      state.downgraded = 1;
      dpr = 1;
      renderer.setPixelRatio(dpr);
      resize(true);
    } else if (avg > 1 / 30 && state.downgraded <= 1) {
      state.downgraded = 2;
      stars.geometry.setDrawRange(0, Math.floor(starCount * 0.5));
      fireflies.geometry.setDrawRange(0, Math.floor(fireflyCount * 0.5));
    }
  }

  function frame(now) {
    state.raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - state.last) / 1000));
    state.last = now;
    update(dt);
    render();
    if (dt > 0) watchPerformance(dt);
  }

  function start() {
    if (state.running || reduceMotion) return;
    state.running = true;
    state.last = performance.now();
    state.raf = requestAnimationFrame(frame);
  }
  function stop() {
    state.running = false;
    cancelAnimationFrame(state.raf);
  }

  // Reduced motion: render on demand (scroll/resize) — a still, gentle scene
  let pendingStatic = 0;
  function renderStatic() {
    if (pendingStatic) return;
    pendingStatic = requestAnimationFrame(() => {
      pendingStatic = 0;
      update(0);
      render();
    });
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  const onScroll = () => {
    readScroll();
    if (reduceMotion) renderStatic();
  };
  const onResize = () => {
    resize();
    if (reduceMotion) renderStatic();
  };
  const onPointer = (e) => {
    if (e.pointerType === 'touch') return;
    state.pointerX = (e.clientX / state.width) * 2 - 1;
    state.pointerY = -((e.clientY / state.height) * 2 - 1);
  };
  const onVisibility = () => (document.hidden ? stop() : start());

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => onResize()) : null;
  ro?.observe(document.body);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
    root.classList.remove('webgl-ready');
    root.classList.add('no-webgl');
  });

  function dispose() {
    stop();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', onVisibility);
    ro?.disconnect();
    disposables.forEach((d) => d.dispose?.());
    scene.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
    });
    renderer.dispose();
  }
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) dispose();
  });

  resize(true);
  state.progress = state.progressTarget;
  if (reduceMotion) {
    update(0);
    render();
  } else if (!document.hidden) {
    update(0);
    render();
    start();
  }

  return { dispose };
}
