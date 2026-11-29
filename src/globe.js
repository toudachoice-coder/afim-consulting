/* AFIM Consulting — globe 3D du hero (Three.js).
   Source ES module ; compilé (tree-shaking + minification) vers assets/js/globe.js :
     npm run build:globe
   Chargé en différé par assets/afim.js uniquement sur les appareils compatibles. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry, Float32BufferAttribute,
  Points, ShaderMaterial, Mesh, SphereGeometry, Line, AdditiveBlending, BackSide, Vector3, Color,
  RingGeometry, MeshBasicMaterial, DoubleSide, Quaternion
} from 'three';

const DEG = Math.PI / 180;
const HUB = { lat: 33.57, lon: -7.59 }; // Casablanca
// Points d'ancrage illustratifs (centres de zones, pas des partenaires ni des bureaux)
export const REGIONS = {
  europe: { lat: 49, lon: 9 },
  afrique: { lat: 4, lon: 19 },
  asie: { lat: 33, lon: 100 },
  usa: { lat: 39, lon: -98 },
  canada: { lat: 57, lon: -104 }
};

function toVec(lat, lon, r = 1) {
  const phi = (90 - lat) * DEG, th = (lon + 180) * DEG;
  return new Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
const yawFor = (lon) => Math.PI / 2 - (lon + 180) * DEG;

function landLookup(land) {
  const bin = atob(land.b), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const W = land.w, H = land.h;
  return (lat, lon) => {
    let x = Math.floor((lon + 180) / 360 * W), y = Math.floor((90 - lat) / 180 * H);
    x = Math.min(W - 1, Math.max(0, x)); y = Math.min(H - 1, Math.max(0, y));
    const i = y * W + x; return (bytes[i >> 3] >> (i & 7)) & 1;
  };
}

const dotVS = `
  uniform float uSize; uniform float uPR;
  attribute float aGold;
  varying float vFacing; varying float vGold;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position,1.0);
    vec3 n = normalize(normalMatrix * normalize(position));
    vFacing = dot(n, normalize(-mv.xyz));
    vGold = aGold;
    gl_PointSize = uSize * uPR * (3.2 / -mv.z) * (1.0 + aGold * .35);
    gl_Position = projectionMatrix * mv;
  }`;
const dotFS = `
  uniform vec3 uColor; uniform vec3 uGold; uniform float uAlpha;
  varying float vFacing; varying float vGold;
  void main(){
    vec2 c = gl_PointCoord - .5; float d = length(c);
    if (d > .5) discard;
    float a = smoothstep(.5, .32, d) * smoothstep(-.05, .45, vFacing) * uAlpha;
    gl_FragColor = vec4(mix(uColor, uGold, vGold), a * (.72 + vGold * .28));
  }`;
const bodyVS = `varying vec3 vN; varying vec3 vV;
  void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const bodyFS = `uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uRim; varying vec3 vN; varying vec3 vV;
  void main(){ float f = 1.0 - max(dot(vN, vV), 0.0); vec3 c = mix(uMid, uDeep, smoothstep(.0,.9,f)); c += uRim * pow(f, 3.0) * .4; gl_FragColor = vec4(c, 1.0); }`;
const atmoFS = `uniform vec3 uRim; varying vec3 vN; varying vec3 vV;
  void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.6); gl_FragColor = vec4(uRim, f * .28); }`;
const arcVS = `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const arcFS = `uniform vec3 uColor; uniform float uTime; uniform float uOff; uniform float uDraw; uniform float uHi; varying float vT;
  void main(){
    if (vT > uDraw) discard;
    float h = fract(uTime * .22 + uOff);
    float d = h - vT; float tail = d >= 0.0 ? pow(max(0.0, 1.0 - d / .28), 2.0) : 0.0;
    float a = .42 + uHi * .4 + tail * (.9 + uHi * .3);
    gl_FragColor = vec4(uColor + tail * .25, a);
  }`;
const sprVS = `uniform float uSize; uniform float uPR; attribute float aScale; varying float vFacing;
  void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vFacing = dot(normalize(normalMatrix*normalize(position)), normalize(-mv.xyz));
    gl_PointSize = uSize * aScale * uPR * (3.2 / -mv.z); gl_Position = projectionMatrix*mv; }`;
const sprFS = `uniform vec3 uColor; uniform float uAlpha; uniform float uRing; varying float vFacing;
  void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); if (d > .5) discard;
    float core = smoothstep(.5, .0, d); core = pow(core, 2.2);
    float ring = uRing * smoothstep(.06,.0,abs(d - .36));
    gl_FragColor = vec4(uColor, (core + ring) * uAlpha * smoothstep(-.2,.3,vFacing)); }`;

export function createGlobe(canvas, wrap, opts = {}) {
  const land = landLookup(opts.land);
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const PR = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.8);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(PR);
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 100);
  camera.position.set(0, 0, 4.9);

  const C = { ivory: new Color('#F6F3EA'), gold: new Color('#C8A66A'), gold2: new Color('#DCC08C'), deep: new Color('#04140F'), mid: new Color('#0E3E31'), emer: new Color('#2C8A68') };

  const tilt = new Group(); scene.add(tilt);
  const globe = new Group(); tilt.add(globe);
  tilt.rotation.x = .38;

  // Corps du globe + atmosphère
  const body = new Mesh(new SphereGeometry(.985, 72, 72), new ShaderMaterial({
    vertexShader: bodyVS, fragmentShader: bodyFS,
    uniforms: { uDeep: { value: C.deep }, uMid: { value: C.mid }, uRim: { value: C.emer } }
  }));
  globe.add(body);
  const atmo = new Mesh(new SphereGeometry(1.09, 64, 64), new ShaderMaterial({
    vertexShader: bodyVS, fragmentShader: atmoFS, uniforms: { uRim: { value: C.gold } },
    side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false
  }));
  tilt.add(atmo);

  // Points des terres émergées (sphère de Fibonacci filtrée par le masque)
  const N = small ? 15000 : 26000, pos = [], gold = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const hubV = toVec(HUB.lat, HUB.lon);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lat = Math.asin(y) / DEG;
    // inverse de toVec
    const lon = ((Math.atan2(z, -x) / DEG) - 180 + 540) % 360 - 180;
    if (!land(lat, lon)) continue;
    pos.push(x, y, z);
    const dd = new Vector3(x, y, z).distanceTo(hubV);
    gold.push(dd < .11 ? 1 : dd < .2 ? .45 : 0);
  }
  const dotsGeo = new BufferGeometry();
  dotsGeo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  dotsGeo.setAttribute('aGold', new Float32BufferAttribute(gold, 1));
  const dotsMat = new ShaderMaterial({
    vertexShader: dotVS, fragmentShader: dotFS, transparent: true, depthWrite: false,
    uniforms: { uSize: { value: small ? 2.3 : 2.5 }, uPR: { value: PR }, uColor: { value: C.ivory }, uGold: { value: C.gold2 }, uAlpha: { value: 1 } }
  });
  globe.add(new Points(dotsGeo, dotsMat));

  // Routes commerciales (grands cercles surélevés)
  const arcs = {};
  const heads = [];
  const ARC_SEG = 110;
  Object.keys(REGIONS).forEach((key, idx) => {
    const R = REGIONS[key];
    const a = toVec(HUB.lat, HUB.lon), b = toVec(R.lat, R.lon);
    const ang = a.angleTo(b), lift = .08 + ang * .2;
    const qa = new Quaternion(), qb = new Quaternion().setFromUnitVectors(a, b);
    const pts = [], ts = [], curve = [];
    for (let i = 0; i <= ARC_SEG; i++) {
      const t = i / ARC_SEG;
      const q = qa.clone().slerp(qb, t);
      const v = a.clone().applyQuaternion(q).multiplyScalar(1.004 + Math.sin(Math.PI * t) * lift);
      pts.push(v.x, v.y, v.z); ts.push(t); curve.push(v);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pts, 3));
    g.setAttribute('aT', new Float32BufferAttribute(ts, 1));
    const m = new ShaderMaterial({
      vertexShader: arcVS, fragmentShader: arcFS, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uColor: { value: C.gold }, uTime: { value: 0 }, uOff: { value: idx * .19 }, uDraw: { value: opts.reduced ? 1 : 0 }, uHi: { value: 0 } }
    });
    const line = new Line(g, m);
    globe.add(line);
    arcs[key] = { line, m, curve, hi: 0, target: 0, off: idx * .19 };
  });

  // Marqueurs : têtes lumineuses + destinations + hub
  const sprite = (count, size, color, ring) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aScale', new Float32BufferAttribute(new Float32Array(count).fill(1), 1));
    const m = new ShaderMaterial({ vertexShader: sprVS, fragmentShader: sprFS, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uSize: { value: size }, uPR: { value: PR }, uColor: { value: color }, uAlpha: { value: 1 }, uRing: { value: ring } } });
    const p = new Points(g, m); globe.add(p); return p;
  };
  const keys = Object.keys(REGIONS);
  const headPts = sprite(keys.length, 16, C.gold2, 0);
  const destPts = sprite(keys.length, 22, C.gold, 1);
  keys.forEach((k, i) => { const v = toVec(REGIONS[k].lat, REGIONS[k].lon, 1.006); destPts.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z); });
  destPts.geometry.attributes.position.needsUpdate = true;
  const hubPt = sprite(1, 34, C.gold2, 1);
  const hv = toVec(HUB.lat, HUB.lon, 1.008); hubPt.geometry.attributes.position.setXYZ(0, hv.x, hv.y, hv.z);

  // Onde au départ de Casablanca
  const ringMat = new MeshBasicMaterial({ color: C.gold, transparent: true, opacity: .6, side: DoubleSide, depthWrite: false, blending: AdditiveBlending });
  const ring = new Mesh(new RingGeometry(.02, .026, 48), ringMat);
  ring.position.copy(toVec(HUB.lat, HUB.lon, 1.01));
  ring.lookAt(toVec(HUB.lat, HUB.lon, 2));
  globe.add(ring);

  // Poussière d'étoiles discrète
  const PN = small ? 260 : 520, pp = [];
  for (let i = 0; i < PN; i++) {
    const v = new Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(1.35 + Math.random() * 1.3);
    pp.push(v.x, v.y, v.z);
  }
  const dustGeo = new BufferGeometry(); dustGeo.setAttribute('position', new Float32BufferAttribute(pp, 3));
  const dust = new Points(dustGeo, new ShaderMaterial({
    vertexShader: `uniform float uPR; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = 1.6*uPR*(3.2/-mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor = vec4(uColor, smoothstep(.5,.0,d)*.55); }`,
    uniforms: { uPR: { value: PR }, uColor: { value: C.gold2 } }, transparent: true, depthWrite: false, blending: AdditiveBlending
  }));
  scene.add(dust);

  // État
  const baseYaw = yawFor(HUB.lon) - .55;
  let yaw = baseYaw, auto = 0, focusYaw = null, focusUntil = 0;
  let mx = 0, my = 0, tx = 0, ty = 0, scrollP = 0;
  let running = false, visible = true, raf = 0, last = performance.now(), t0 = last, drawStart = null;
  globe.rotation.y = yaw;

  function resize() {
    const r = wrap.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();

  const onMove = (e) => { tx = (e.clientX / window.innerWidth - .5); ty = (e.clientY / window.innerHeight - .5); };
  if (!opts.reduced && window.matchMedia('(pointer: fine)').matches) window.addEventListener('pointermove', onMove, { passive: true });

  const hero = opts.hero;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const t = Math.max(0, (now - t0) / 1000);
    if (hero) { const r = hero.getBoundingClientRect(); scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height))); }

    // Rotation lente continue, ou orientation vers une zone survolée
    if (focusYaw !== null && now < focusUntil) {
      let d = focusYaw - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 2.6);
    } else {
      if (focusYaw !== null) { focusYaw = null; }
      if (!opts.reduced) yaw += dt * .045;
    }
    mx += (tx - mx) * Math.min(1, dt * 3); my += (ty - my) * Math.min(1, dt * 3);
    globe.rotation.y = yaw + mx * .35 + scrollP * .9;
    tilt.rotation.x = .38 + my * .16 - scrollP * .18;
    tilt.rotation.z = -mx * .05;
    dust.rotation.y = t * .012; dust.rotation.x = mx * .08;

    // Tracé initial puis impulsions lumineuses
    if (drawStart === null) drawStart = now + 500;
    const draw = opts.reduced ? 1 : Math.min(1, Math.max(0, (now - drawStart) / 2200));
    const ease = 1 - Math.pow(1 - draw, 3);
    keys.forEach((k, i) => {
      const A = arcs[k];
      A.hi += (A.target - A.hi) * Math.min(1, dt * 4);
      A.m.uniforms.uTime.value = opts.reduced ? 0 : t;
      A.m.uniforms.uDraw.value = Math.min(1, ease * 1.15 - i * .03);
      A.m.uniforms.uHi.value = A.hi;
      const h = opts.reduced ? 1 : (((t * .22 + A.off) % 1) + 1) % 1;
      const v = A.curve[Math.min(ARC_SEG, Math.round(h * ARC_SEG))];
      headPts.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z);
      headPts.geometry.attributes.aScale.setX(i, (draw < 1 ? 0 : 1) * (1 + A.hi * .6));
      destPts.geometry.attributes.aScale.setX(i, (.6 + .4 * ease) * (1 + A.hi * .9 + Math.sin(t * 2 + i) * .08));
    });
    headPts.geometry.attributes.position.needsUpdate = true;
    headPts.geometry.attributes.aScale.needsUpdate = true;
    destPts.geometry.attributes.aScale.needsUpdate = true;
    const rp = opts.reduced ? .5 : (t * .55) % 1;
    ring.scale.setScalar(1 + rp * 5); ringMat.opacity = .7 * (1 - rp);
    renderer.render(scene, camera);
  }
  function start() { if (running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  const io = new IntersectionObserver((es) => { es.forEach((e) => { visible = e.isIntersecting; visible ? start() : stop(); }); }, { threshold: 0 });
  io.observe(wrap);
  const onVis = () => { document.hidden ? stop() : start(); };
  document.addEventListener('visibilitychange', onVis);

  renderer.render(scene, camera);
  requestAnimationFrame(() => { canvas.classList.add('ready'); wrap.classList.add('webgl-ready'); });
  start();

  return {
    focus(region) {
      keys.forEach((k) => { arcs[k].target = k === region ? 1 : 0; });
      if (region && REGIONS[region]) {
        // Point médian de la route, légèrement à gauche du centre
        const R = REGIONS[region];
        const mid = (R.lon + HUB.lon) / 2;
        focusYaw = yawFor(mid) - scrollP * .9 - .25; focusUntil = performance.now() + 4200;
      } else { focusUntil = performance.now() + 600; }
    },
    destroy() {
      stop(); io.disconnect(); ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      renderer.dispose();
    }
  };
}
