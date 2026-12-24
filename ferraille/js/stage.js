// Rendu : chargement des modèles Blender, matériaux, ciel, qualité adaptative.
import * as T from '../vendor/three.js';
import { Physics } from './physics.js';

const gltf = new T.GLTFLoader(), tex = new T.TextureLoader();
const load = f => gltf.loadAsync(`assets/${f}.glb`).then(g => g.scene);

/** Texture de détail grise et répétable, dessinée au vol : béton, métal, sable, neige. */
function detail(kind) {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), rnd = Math.random;
  g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, N, N);
  const wrap = f => { for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { g.save(); g.translate(x, y); f(); g.restore(); } };
  for (let i = 0; i < 46; i++) { // taches douces
    const x = rnd() * N, y = rnd() * N, r = 30 + rnd() * 90, d = rnd() < .5;
    wrap(() => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, d ? 'rgba(90,85,90,.13)' : 'rgba(255,255,255,.2)'); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
  }
  if (kind === 'beton') {
    g.strokeStyle = 'rgba(40,34,40,.5)'; g.lineWidth = 3; g.strokeRect(0, 0, N, N); g.beginPath(); g.moveTo(0, N / 2); g.lineTo(N, N / 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 4); g.lineTo(N, 4); g.moveTo(0, N / 2 + 4); g.lineTo(N, N / 2 + 4); g.stroke();
    for (const x of [40, N - 40]) for (const y of [40, N / 2 - 40, N / 2 + 40, N - 40]) { g.fillStyle = 'rgba(40,34,40,.4)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  } else if (kind === 'fer') {
    for (let i = 0; i < 90; i++) { g.strokeStyle = rnd() < .5 ? 'rgba(60,50,50,.16)' : 'rgba(255,255,255,.3)'; g.lineWidth = .6 + rnd() * 1.6; const x = rnd() * N, y = rnd() * N, l = 10 + rnd() * 70, a = rnd() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = rnd() * N, w = 3 + rnd() * 10, q = g.createLinearGradient(0, 0, 0, N); q.addColorStop(0, 'rgba(90,50,30,.28)'); q.addColorStop(1, 'rgba(90,50,30,0)'); g.fillStyle = q; g.fillRect(x, 0, w, N * (.3 + rnd() * .6)); }
  } else if (kind === 'sable' || kind === 'neige') {
    for (let i = 0; i < 26; i++) { const y = i / 26 * N; g.strokeStyle = kind === 'sable' ? 'rgba(120,70,40,.17)' : 'rgba(90,120,170,.12)'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= N; x += 16) g.lineTo(x, y + Math.sin(x / N * Math.PI * 4 + i * .7) * 6); g.stroke(); }
  } else {
    g.strokeStyle = 'rgba(30,26,34,.35)'; g.lineWidth = 2.5; g.strokeRect(0, 0, N, N);
    for (let i = 0; i < 5; i++) { let x = rnd() * N, y = rnd() * N; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo(x += (rnd() - .5) * 70, y += (rnd() - .5) * 70); g.stroke(); }
  }
  const id = g.getImageData(0, 0, N, N), a = id.data;
  for (let i = 0; i < a.length; i += 4) { const n = (rnd() - .5) * 26; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  g.putImageData(id, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.colorSpace = T.SRGBColorSpace;
  return t;
}

export class Stage {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.autoClear = false; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.25;
    this.canvas = canvas;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(70, 1, .08, 220); this.cam.rotation.order = 'YXZ';
    this.gun = new T.Scene(); this.gunCam = new T.PerspectiveCamera(52, 1, .01, 10);
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, 1.5); this.sun = new T.DirectionalLight(0xffffff, 3);
    this.gHemi = this.hemi.clone(); this.gSun = this.sun.clone(); this.gSun.position.set(-.6, 1, .5);
    this.flash = new T.PointLight(0xffb060, 0, 9, 1.6); this.gFlash = new T.PointLight(0xffb060, 0, 2, 1.5);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.flash); this.gun.add(this.gHemi, this.gSun, this.gFlash);
    this.mats = {
      matte: new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .7 }),
      glow: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.9, 1.9, 1.9) }),
    };
    this.details = {}; this.maps = {}; this.level = null; this.scale = 1; this.good = 0; this.bad = 0; this.quality = 'auto';
  }
  async loadCommon() {
    const [w, e, o] = await Promise.all([load('armes'), load('ennemis'), load('objets')]);
    const grab = s => Object.fromEntries(s.children.map(c => { this.dress(c); return [c.name, c]; }));
    this.weapons = grab(w); this.enemies = grab(e); this.props = grab(o);
  }
  /** Remplace les matériaux du fichier par ceux, partagés, du jeu. */
  dress(root, mats = this.mats) { root.traverse(m => { if (m.isMesh) { m.material = mats[m.material.name] || mats.matte; m.userData.mat = m.material.name; } }); return root; }

  async setMap(name) {
    if (this.level?.name === name) return this.level;
    const D = k => (this.details[k] ||= detail(k));
    const [scene, data, lm] = await Promise.all([load(name), fetch(`assets/${name}.json`).then(r => r.json()), tex.loadAsync(`assets/${name}.webp`)]);
    if (this.level) { // libère la carte précédente : la mémoire est comptée sur iPhone
      this.scene.remove(this.level.root, this.level.sky);
      this.level.root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); this.level.lm.dispose(); this.level.envRT.dispose(); this.level.sky.geometry.dispose(); this.level.sky.material.dispose();
    }
    lm.flipY = false; lm.channel = 1; lm.colorSpace = T.SRGBColorSpace; lm.anisotropy = 2;
    const E = data.env, lit = map => new T.MeshBasicMaterial({ vertexColors: true, map, lightMap: lm, lightMapIntensity: data.lightRange * Math.PI * (E.snow ? 1.55 : 1.08) });
    const mats = { sol: lit(D({ depot: 'bitume', canyon: 'sable', givre: 'neige' }[name])), mur: lit(D(name === 'canyon' ? 'fer' : 'beton')), fer: lit(D('fer')), neon: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.2, 2.2, 2.2) }), horizon: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(E.fog).lerp(new T.Color('#ffffff'), .35) }) };
    scene.traverse(m => { if (m.isMesh) { m.material = mats[m.material.name] || mats.mur; m.matrixAutoUpdate = false; m.updateMatrix(); } });
    const sun = new T.Vector3(...E.sun).normalize(), sky = this.makeSky(E, sun);
    this.scene.add(scene, sky);
    this.scene.fog = new T.Fog(new T.Color(E.fog), E.fogNear, E.fogFar);
    this.sun.position.copy(sun).multiplyScalar(20); this.sun.color.set(E.sunColor); this.sun.intensity = name === 'givre' ? 1.6 : 3;
    this.hemi.color.set(E.hemi); this.hemi.groundColor.set(E.bounce); this.hemi.intensity = name === 'givre' ? 1.5 : 1.7;
    this.gSun.color.copy(this.sun.color); this.gSun.intensity = this.sun.intensity * .9; this.gHemi.color.copy(this.hemi.color); this.gHemi.groundColor.copy(this.hemi.groundColor); this.gHemi.intensity = this.hemi.intensity;
    const pm = new T.PMREMGenerator(this.r), es = new T.Scene(); es.add(sky.clone()); const envRT = pm.fromScene(es, .04); pm.dispose();
    for (const s of [this.scene, this.gun]) { s.environment = envRT.texture; s.environmentIntensity = .55; }
    return this.level = { name, data, root: scene, sky, lm, envRT, phys: new Physics(data.boxes, data.half), snow: !!E.snow };
  }
  makeSky(E, sun) {
    const c = h => new T.Color(h);
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { top: { value: c(E.top) }, mid: { value: c(E.mid) }, low: { value: c(E.low) }, sc: { value: c(E.sunColor) }, sun: { value: sun }, stars: { value: E.snow ? 1 : 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sc, sun; uniform float stars;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.);
          vec3 c = mix(low, mid, smoothstep(0., .22, y)); c = mix(c, top, smoothstep(.15, .75, y));
          float s = max(dot(v, normalize(sun)), 0.); c += sc * (pow(s, 900.) * 6. + pow(s, 24.) * .32) * (1. - stars * .55);
          vec2 q = v.xz / (y + .18); float k = n(q * 1.6) * .6 + n(q * 3.7) * .3 + n(q * 8.) * .1;
          c = mix(c, mix(low, vec3(1.), .35), smoothstep(.52, .82, k) * smoothstep(.02, .25, y) * mix(.55, .12, stars));
          if (stars > .5) { vec2 g = floor(v.xz / (y + .3) * 90.); c += step(.9965, h(g)) * h(g + 3.) * smoothstep(.1, .4, y); c += vec3(.12, .75, .5) * pow(n(vec2(q.x * 1.2, 1.)), 3.) * smoothstep(.12, .35, y) * smoothstep(.75, .35, y) * .75; }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const s = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10;
    return s;
  }
  resize() {
    const w = innerWidth, h = innerHeight, max = Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2.5 : 2);
    this.r.setPixelRatio(this.quality === 'low' ? Math.min(1, max) : this.quality === 'high' ? max : Math.max(.85, max * this.scale));
    this.r.setSize(w, h, false);
    this.cam.aspect = this.gunCam.aspect = w / h; this.portrait = h > w;
    this.gunCam.fov = this.portrait ? 66 : 50; this.gunCam.updateProjectionMatrix();
  }
  /** Champ de vision vertical pour un grossissement donné, plus ouvert en portrait. */
  setZoom(z) {
    const base = this.portrait ? 84 : 66, f = 2 * Math.atan(Math.tan(base * Math.PI / 360) / z) * 180 / Math.PI;
    if (Math.abs(f - this.cam.fov) > .01) { this.cam.fov = f; }
    this.cam.updateProjectionMatrix();
  }
  /** Baisse la résolution si l'image rame, la remonte prudemment ensuite. */
  adapt(dt) {
    if (this.quality !== 'auto' || dt > .2) return;
    if (dt > .0215) { this.bad++; this.good = 0; } else { this.good++; this.bad = Math.max(0, this.bad - .5); }
    if (this.bad > 40 && this.scale > .5) { this.scale -= .1; this.bad = 0; this.ceil = this.scale; this.resize(); } else if (this.good > 900 && this.scale < Math.min(1, (this.ceil ?? 1) + .001)) { this.scale = Math.min(1, this.scale + .1); this.good = 0; this.resize(); }
  }
  render(withGun) {
    this.r.clear(); this.r.render(this.scene, this.cam);
    if (withGun) { this.r.clearDepth(); this.r.render(this.gun, this.gunCam); }
  }
}
