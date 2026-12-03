/* Project ribbon under Selected work.
   Cards sit edge to edge. A shared depth-S in world x, seen in perspective,
   makes one ribbon. Hover bows the middle of a card back without moving its
   silhouette or its texture coordinates. */

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const PROJECTS = [
  { title: 'European Solar and Wind Audit', href: 'https://zkyasin.github.io/eu-solar-wind-audit/', base: 'images/ribbon/eu-solar' },
  { title: 'France Load Forecast', href: 'https://zkyasin.github.io/france-load-forecast/', base: 'images/ribbon/france-load' },
  { title: 'predfoot', href: 'https://huggingface.co/spaces/Ya-SinZ/predfoot', base: 'images/ribbon/predfoot' },
  { title: 'Studio J+1', href: 'https://zkyasin.github.io/psg/', base: 'images/ribbon/psg' }
];

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowQuery = window.matchMedia('(max-width: 760px)');

const FOV = 50;
const CAM_Z = 9.2;
const CARD_H = 4.55;
const CARD_W = CARD_H * (16 / 9);
const GAP = CARD_W * 0.018;
const PITCH = CARD_W + GAP;

function boot() {
  const root = document.querySelector('#work-ribbon');
  if (!root) return;
  if (reduceMotion || narrowQuery.matches) {
    document.documentElement.classList.remove('ribbon-pending');
    if (!reduceMotion) bindSwipe(root);
    return;
  }
  const io = new IntersectionObserver(function (entries) {
    if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
    io.disconnect();
    startGL(root).catch(function (err) {
      console.warn('ribbon: fallback', err);
      document.documentElement.classList.remove('ribbon-pending');
      root.classList.remove('is-gl');
    });
  }, { rootMargin: '320px' });
  io.observe(root);
}

function bindSwipe(root) {
  const scroller = root.querySelector('.ribbon-fallback');
  if (!scroller || scroller.dataset.swipe) return;
  scroller.dataset.swipe = '1';
  const cards = Array.prototype.slice.call(scroller.querySelectorAll('.ribbon-card'));
  let raf = 0;
  function update() {
    raf = 0;
    const mid = scroller.getBoundingClientRect().left + scroller.clientWidth / 2;
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect();
      const d = (rect.left + rect.width / 2 - mid) / (scroller.clientWidth * 0.5);
      const q = Math.max(-1.4, Math.min(1.4, d));
      const depth = Math.sin(Math.PI * (q * 0.85 - 0.15)) * Math.exp(-q * q);
      const ry = -depth * 8;
      const sc = 1 + depth * 0.08;
      cards[i].style.transform = 'perspective(900px) translateZ(' + (depth * 28).toFixed(1) + 'px) rotateY(' + ry.toFixed(2) + 'deg) scale(' + sc.toFixed(3) + ')';
    }
  }
  scroller.addEventListener('scroll', function () {
    if (!raf) raf = requestAnimationFrame(update);
  }, { passive: true });
  update();
}

function readCssColor(name, fallback, target) {
  const hex = (getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback).replace('#', '');
  if (hex.length < 6) return;
  target.set(
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255
  );
}

function makeOverlay(THREE, title, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 900;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  const record = { canvas: canvas, ctx: ctx, texture: texture };
  paintOverlay(record, title, accent);
  return record;
}

function paintOverlay(record, title, accent) {
  const canvas = record.canvas;
  const ctx = record.ctx;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, h * 0.68, 0, h);
  g.addColorStop(0, 'rgba(8,12,10,0)');
  g.addColorStop(1, 'rgba(8,12,10,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
  const color = 'rgb(' + Math.round(accent.x * 255) + ',' + Math.round(accent.y * 255) + ',' + Math.round(accent.z * 255) + ')';
  ctx.fillStyle = color;
  ctx.font = '500 40px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 1;
  ctx.fillText(title, 48, h - 64);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const cx = w - 78;
  const cy = h - 64;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy);
  ctx.lineTo(cx + 6, cy);
  ctx.moveTo(cx + 1, cy - 5);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx + 1, cy + 5);
  ctx.stroke();
  record.texture.needsUpdate = true;
}

const VERT = [
  'uniform float uHover;',
  'uniform float uDent;',
  'uniform float uResY;',
  'uniform float uSheetW;',
  'uniform float uSheetD;',
  'uniform float uSheetT;',
  'uniform float uSheetC;',
  'uniform float uSheetP;',
  'uniform float uSheetV;',
  'varying vec2 vUv;',
  'varying float vWx;',
  'const float SHEET_PI = 3.14159265;',
  'const float SHEET_SHIFT = -0.2;',
  'const float SHEET_TAIL = 1.0;',
  'const float SHEET_BANK = -0.16;',
  'const float SHEET_DIAG = 0.035;',
  'const float SHEET_REAR_Y = 0.08;',
  'const float SHEET_REAR_Z = 0.16;',
  'float sheetQ(float wx) {',
  '  return wx / max(uSheetW, 0.0001) * uSheetT + SHEET_SHIFT;',
  '}',
  'float sheetShape(float q) {',
  '  float g = exp(-SHEET_TAIL * q * q);',
  '  return mix(1.0 - q * q, sin(SHEET_PI * q), uSheetC) * g;',
  '}',
  'float sheetShapeSlope(float q) {',
  '  float g = exp(-SHEET_TAIL * q * q);',
  '  float bowl = -2.0 * q * (1.0 + SHEET_TAIL * (1.0 - q * q));',
  '  float ess = SHEET_PI * cos(SHEET_PI * q) - 2.0 * SHEET_TAIL * q * sin(SHEET_PI * q);',
  '  return mix(bowl, ess, uSheetC) * g;',
  '}',
  'float sheetRoll(float wx) {',
  '  if (uSheetW < 0.001) return 0.0;',
  '  return SHEET_BANK * sheetShapeSlope(sheetQ(wx)) / SHEET_PI * uSheetC * uSheetP;',
  '}',
  'float dome(vec2 uv) {',
  '  vec2 q = uv * 2.0 - 1.0;',
  '  return (1.0 - q.x * q.x) * (1.0 - q.y * q.y);',
  '}',
  'void main() {',
  '  vUv = uv;',
  '  vec3 p = position;',
  '  if (uHover > 0.0001) p.z -= uHover * uDent * uResY * dome(uv);',
  '  vec4 w = modelMatrix * vec4(p, 1.0);',
  '  float a = sheetRoll(w.x);',
  '  if (uSheetV > 0.001 && uSheetW > 0.001) {',
  '    float qe = w.x / uSheetW;',
  '    a += 0.55 * uSheetV * smoothstep(0.35, 0.95, abs(qe)) * sign(qe) * uSheetP;',
  '  }',
  '  float s = sin(a);',
  '  float c = cos(a);',
  '  w.yz = vec2(w.y * c - w.z * s, w.y * s + w.z * c);',
  '  w.z += -uSheetD * sheetShape(sheetQ(w.x)) * uSheetP;',
  '  if (uSheetW > 0.001) {',
  '    float qw = w.x / uSheetW;',
  '    w.y += SHEET_DIAG * w.x * uSheetP;',
  '    if (uSheetV > 0.001) {',
  '      float m = 1.0 - smoothstep(-0.8, 0.35, qw);',
  '      w.y += SHEET_REAR_Y * uSheetW * uSheetV * m * uSheetP;',
  '      w.z += SHEET_REAR_Z * uSheetW * uSheetV * m * uSheetP;',
  '    }',
  '  }',
  '  vWx = w.x;',
  '  gl_Position = projectionMatrix * viewMatrix * w;',
  '}'
].join('\n');

const FRAG = [
  'uniform sampler2D uMap;',
  'uniform sampler2D uOverlay;',
  'uniform vec3 uAccent;',
  'uniform float uHover;',
  'uniform float uFade;',
  'uniform float uSpec;',
  'uniform float uLight;',
  'uniform float uSheetW;',
  'uniform float uSheetD;',
  'uniform float uSheetT;',
  'uniform float uSheetC;',
  'uniform float uSheetP;',
  'uniform vec2 uRes;',
  'varying vec2 vUv;',
  'varying float vWx;',
  'const float SHEET_PI = 3.14159265;',
  'const float SHEET_SHIFT = -0.2;',
  'const float SHEET_TAIL = 1.0;',
  'float sheetShapeSlope(float q) {',
  '  float g = exp(-SHEET_TAIL * q * q);',
  '  float bowl = -2.0 * q * (1.0 + SHEET_TAIL * (1.0 - q * q));',
  '  float ess = SHEET_PI * cos(SHEET_PI * q) - 2.0 * SHEET_TAIL * q * sin(SHEET_PI * q);',
  '  return mix(bowl, ess, uSheetC) * g;',
  '}',
  'float dome(vec2 uv) {',
  '  vec2 q = uv * 2.0 - 1.0;',
  '  return (1.0 - q.x * q.x) * (1.0 - q.y * q.y);',
  '}',
  'void main() {',
  '  vec2 q = abs(vUv - 0.5) - vec2(0.5 - 0.04);',
  '  float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.04;',
  '  if (sdf > 0.004) discard;',
  '  vec2 uv = vUv;',
  '  float crop = 1.6 / (16.0 / 9.0);',
  '  uv.y = (uv.y - 0.5) * crop + 0.5;',
  '  vec3 photo = texture2D(uMap, uv).rgb;',
  '  float ao = smoothstep(0.0, 0.28, vUv.y);',
  '  photo *= mix(mix(0.88, 0.72, uLight), 1.0, ao);',
  '  vec4 over = texture2D(uOverlay, vUv);',
  '  vec3 col = mix(photo, over.rgb, over.a);',
  '  float qq = vWx / max(uSheetW, 0.0001) * uSheetT + SHEET_SHIFT;',
  '  float dzdx = 0.0;',
  '  if (uSheetW > 0.001 && uSheetD > 0.001) {',
  '    dzdx += uSheetD * sheetShapeSlope(qq) * uSheetT / uSheetW * uSheetP;',
  '  }',
  '  float dzdy = 0.0;',
  '  if (uHover > 0.0001) {',
  '    vec2 h = vUv * 2.0 - 1.0;',
  '    float a = uHover * 0.1;',
  '    dzdx += 4.0 * a * uRes.y * h.x * (1.0 - h.y * h.y) / max(uRes.x, 0.0001);',
  '    dzdy += 4.0 * a * h.y * (1.0 - h.x * h.x);',
  '  }',
  '  vec3 n = normalize(vec3(-dzdx, -dzdy, 1.0));',
  '  vec3 light = normalize(vec3(-0.35, 0.45, 1.0));',
  '  vec3 view = vec3(0.0, 0.15, 1.0);',
  '  float d = dot(n, light) * 0.5 + 0.5;',
  '  float shade = smoothstep(-0.15, 0.85, qq) * 0.22 * uSheetP;',
  '  col *= 1.0 - shade * (1.0 - d);',
  '  vec3 halfv = normalize(light + view);',
  '  float spec = pow(max(dot(n, halfv), 0.0), 56.0);',
  '  float amt = max(uHover, shade);',
  '  col += spec * uSpec * amt;',
  '  float rim = smoothstep(0.008, 0.0, abs(sdf));',
  '  col = mix(col, uAccent, rim * mix(0.36, 0.82, uLight));',
  '  gl_FragColor = vec4(col, uFade);',
  '}'
].join('\n');

async function startGL(root) {
  const THREE = await import(THREE_URL);
  const stage = root.querySelector('.ribbon-stage');
  const canvas = root.querySelector('.ribbon-gl');
  const hits = root.querySelector('.ribbon-hits');

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.set(0, 1.15, CAM_Z);
  camera.lookAt(0, -0.35, 0);

  const accent = new THREE.Vector3(0.79, 0.64, 0.15);
  const ink = new THREE.Vector3(0.07, 0.09, 0.07);
  const paper = new THREE.Vector3(0.90, 0.91, 0.89);
  const line = new THREE.Vector3(0.62, 0.52, 0.18);
  const label = new THREE.Vector3(0.86, 0.74, 0.42);
  const shadow = new THREE.Vector3(0.08, 0.1, 0.08);
  const target = {
    accent: new THREE.Vector3(),
    ink: new THREE.Vector3(),
    paper: new THREE.Vector3(),
    light: 1
  };
  let themeLight = 1;
  const lighting = { spec: { value: 0.11 }, light: { value: 1 } };

  function sampleTheme() {
    readCssColor('--accent', '#C9A227', target.accent);
    readCssColor('--ink', '#111612', target.ink);
    readCssColor('--paper', '#e6e9e3', target.paper);
    const luma = target.paper.x * 0.2126 + target.paper.y * 0.7152 + target.paper.z * 0.0722;
    target.light = luma > 0.45 ? 1 : 0;
  }

  function paintLabels() {
    for (let i = 0; i < cards.length; i++) paintOverlay(cards[i].overlay, PROJECTS[i].title, label);
  }

  const sheet = {
    W: { value: 6 },
    D: { value: 2.7 },
    T: { value: 1.15 },
    C: { value: 1 },
    P: { value: 1 },
    V: { value: 0 }
  };

  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uLineColor: { value: line },
      uShadowColor: { value: shadow },
      uLineAlpha: { value: 0.3 },
      uShadowAmt: { value: 0.28 }
    },
    vertexShader: [
      'varying vec3 vWorld;',
      'void main() {',
      '  vec4 w = modelMatrix * vec4(position, 1.0);',
      '  vWorld = w.xyz;',
      '  gl_Position = projectionMatrix * viewMatrix * w;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uLineColor;',
      'uniform vec3 uShadowColor;',
      'uniform float uLineAlpha;',
      'uniform float uShadowAmt;',
      'varying vec3 vWorld;',
      'void main() {',
      '  float gx = abs(fract(vWorld.x * 0.32) - 0.5);',
      '  float gz = abs(fract(vWorld.z * 0.32) - 0.5);',
      '  float line = 1.0 - smoothstep(0.0, 0.045, min(gx, gz));',
      '  float dist = length(vWorld.xz);',
      '  float fade = exp(-dist * 0.075) * smoothstep(22.0, 0.6, dist);',
      '  vec2 s = vWorld.xz - vec2(0.0, 0.35);',
      '  float shadow = exp(-dot(s * vec2(0.16, 0.38), s * vec2(0.16, 0.38)));',
      '  float lineA = line * fade * uLineAlpha;',
      '  float shA = shadow * uShadowAmt;',
      '  float a = lineA + shA * (1.0 - lineA);',
      '  vec3 rgb = mix(uShadowColor, uLineColor, lineA / max(a, 0.0001));',
      '  gl_FragColor = vec4(rgb, a);',
      '}'
    ].join('\n')
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(48, 26, 1, 1), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -CARD_H * 0.62, -2.2);
  floor.renderOrder = -1;
  scene.add(floor);

  const geo = new THREE.PlaneGeometry(1, 1, 64, 24);
  await document.fonts.ready.catch(function () {});

  const cards = [];
  const videos = [];
  for (let i = 0; i < PROJECTS.length; i++) {
    const project = PROJECTS[i];
    const poster = new THREE.TextureLoader().load(project.base + '.webp');
    poster.colorSpace = THREE.LinearSRGBColorSpace;
    poster.minFilter = THREE.LinearFilter;
    poster.magFilter = THREE.LinearFilter;
    poster.generateMipmaps = false;
    const overlay = makeOverlay(THREE, project.title, accent);
    const uniforms = {
      uHover: { value: 0 },
      uDent: { value: 0.18 },
      uResY: { value: CARD_H },
      uRes: { value: new THREE.Vector2(CARD_W, CARD_H) },
      uSheetW: sheet.W,
      uSheetD: sheet.D,
      uSheetT: sheet.T,
      uSheetC: sheet.C,
      uSheetP: sheet.P,
      uSheetV: sheet.V,
      uMap: { value: poster },
      uOverlay: { value: overlay.texture },
      uAccent: { value: accent },
      uSpec: lighting.spec,
      uLight: lighting.light,
      uFade: { value: 1 }
    };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false
    }));
    mesh.scale.set(CARD_W, CARD_H, 1);
    mesh.userData.index = i;
    scene.add(mesh);

    const video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.preload = 'none';
    video.crossOrigin = 'anonymous';
    const webm = document.createElement('source');
    webm.src = project.base + '.webm';
    webm.type = 'video/webm';
    const mp4 = document.createElement('source');
    mp4.src = project.base + '.mp4';
    mp4.type = 'video/mp4';
    video.appendChild(webm);
    video.appendChild(mp4);
    const videoTex = new THREE.VideoTexture(video);
    videoTex.colorSpace = THREE.LinearSRGBColorSpace;
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.magFilter = THREE.LinearFilter;
    videoTex.generateMipmaps = false;
    video.addEventListener('playing', function () { uniforms.uMap.value = videoTex; });

    const hit = document.createElement('a');
    hit.className = 'ribbon-hit';
    hit.href = project.href;
    hit.target = '_blank';
    hit.rel = 'noopener';
    hit.setAttribute('aria-label', project.title);
    hit.draggable = false;
    hit.addEventListener('dragstart', function (event) { event.preventDefault(); });
    hits.appendChild(hit);

    cards.push({ mesh: mesh, uniforms: uniforms, overlay: overlay, hit: hit, hover: 0, hoverVel: 0, x: 0 });
    videos.push(video);
  }

  root.classList.add('is-gl');
  document.documentElement.classList.remove('ribbon-pending');

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerInside = false;
  let scroll = 0.2;
  let velocity = 0.045;
  const DRIFT = 0.04;
  const FRICTION = 1.35;
  let dragging = false;
  let dragMoved = 0;
  let lastX = 0;
  let lastMove = performance.now();
  let visible = false;
  let running = false;
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  const corners = [
    new THREE.Vector3(-0.5, -0.5, 0),
    new THREE.Vector3(0.5, -0.5, 0),
    new THREE.Vector3(0.5, 0.5, 0),
    new THREE.Vector3(-0.5, 0.5, 0)
  ];

  function resize() {
    const w = stage.clientWidth || 1;
    const h = stage.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const halfH = Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * CAM_Z;
    sheet.W.value = halfH * camera.aspect;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  function applyTheme(k) {
    accent.lerp(target.accent, k);
    ink.lerp(target.ink, k);
    paper.lerp(target.paper, k);
    themeLight += (target.light - themeLight) * k;
    const gold = themeLight > 0.5 ? 0.8 : 0.86;
    line.copy(ink).lerp(accent, gold);
    const lift = themeLight > 0.5 ? 0.4 : 0.2;
    label.set(
      accent.x + (1 - accent.x) * lift,
      accent.y + (1 - accent.y) * lift,
      accent.z + (1 - accent.z) * lift
    );
    shadow.copy(paper).multiplyScalar(themeLight > 0.5 ? 0.26 : 0.5);
    floorMat.uniforms.uLineAlpha.value = THREE.MathUtils.lerp(0.62, 0.4, themeLight);
    floorMat.uniforms.uShadowAmt.value = THREE.MathUtils.lerp(0.55, 0.4, themeLight);
    lighting.spec.value = THREE.MathUtils.lerp(0.24, 0.1, themeLight);
    lighting.light.value = themeLight;
  }

  sampleTheme();
  applyTheme(1);
  paintLabels();

  new MutationObserver(function () {
    sampleTheme();
    if (!running) {
      applyTheme(1);
      paintLabels();
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette'] });

  function place(card, index, shown) {
    const n = cards.length;
    let rel = index - shown;
    rel = ((rel % n) + n) % n;
    if (rel > n / 2) rel -= n;
    const x = rel * PITCH;
    card.mesh.position.set(x, 0, 0);
    card.x = x;
    const span = sheet.W.value || 6;
    card.uniforms.uFade.value = 1 - THREE.MathUtils.smoothstep(Math.abs(x), span * 0.9, span * 1.35);
    card.mesh.renderOrder = 10 + Math.round(1000 - Math.abs(x));
  }

  function projectHit(card) {
    const rect = stage.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    card.mesh.updateMatrixWorld();
    for (let i = 0; i < corners.length; i++) {
      tmp.copy(corners[i]).applyMatrix4(card.mesh.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * rect.width;
      const y = (-tmp.y * 0.5 + 0.5) * rect.height;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    const show = card.uniforms.uFade.value > 0.2;
    card.hit.style.display = show ? 'block' : 'none';
    if (!show) return;
    card.hit.style.left = minX + 'px';
    card.hit.style.top = minY + 'px';
    card.hit.style.width = Math.max(0, maxX - minX) + 'px';
    card.hit.style.height = Math.max(0, maxY - minY) + 'px';
    card.hit.style.zIndex = String(card.mesh.renderOrder);
  }

  function setVideos(play) {
    for (let i = 0; i < videos.length; i++) {
      if (play) {
        videos[i].preload = 'auto';
        const pending = videos[i].play();
        if (pending && pending.catch) pending.catch(function () {});
      } else videos[i].pause();
    }
  }

  const TAP_PX = 5;
  const TAP_MS = 250;
  let activePointer = null;
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let suppressClick = false;
  let aimX = 0;
  let aimY = 0;

  function cardFromEventTarget(target) {
    const link = target && target.closest ? target.closest('.ribbon-hit') : null;
    if (!link || !hits.contains(link)) return null;
    for (let i = 0; i < cards.length; i++) if (cards[i].hit === link) return cards[i];
    return null;
  }

  function aimFromEvent(e) {
    if (activePointer != null && e.pointerId !== activePointer) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    aimX = e.clientX;
    aimY = e.clientY;
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    pointerInside = true;
  }

  function pointToCard(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    scene.updateMatrixWorld(true);
    raycaster.setFromCamera(pointer, camera);
    const hits3 = raycaster.intersectObjects(cards.map(function (c) { return c.mesh; }), false);
    for (let i = 0; i < hits3.length; i++) {
      const index = hits3[i].object.userData.index;
      if (cards[index].uniforms.uFade.value > 0.2) return cards[index];
    }
    return null;
  }

  function cardUnderPointer() {
    const under = document.elementFromPoint(aimX, aimY);
    const fromLink = cardFromEventTarget(under);
    if (fromLink && fromLink.uniforms.uFade.value > 0.2) return fromLink;
    return pointToCard(aimX, aimY);
  }

  stage.addEventListener('dragstart', function (event) { event.preventDefault(); });
  stage.addEventListener('pointerover', aimFromEvent, true);
  stage.addEventListener('pointermove', function (e) {
    aimFromEvent(e);
    if (activePointer == null || e.pointerId !== activePointer) return;
    const rect = stage.getBoundingClientRect();
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    dragMoved = dist;
    if (dist < TAP_PX) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastMove) / 1000);
    const dx = e.clientX - lastX;
    const delta = -dx / rect.width * (sheet.W.value * 2 / PITCH) * 0.92;
    scroll += delta;
    velocity = delta / dt;
    lastX = e.clientX;
    lastMove = now;
  }, true);
  stage.addEventListener('pointerleave', function (e) {
    if (activePointer != null) return;
    const next = e.relatedTarget;
    if (next && stage.contains(next)) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (under && stage.contains(under)) return;
    pointerInside = false;
  });
  stage.addEventListener('pointerdown', function (e) {
    if (e.button != null && e.button !== 0) return;
    if (activePointer != null) return;
    activePointer = e.pointerId;
    dragging = true;
    dragMoved = 0;
    downX = lastX = e.clientX;
    downY = e.clientY;
    downTime = lastMove = performance.now();
    velocity = 0;
    stage.classList.add('is-drag');
    if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  function endPointer(e, cancelled) {
    if (activePointer == null || e.pointerId !== activePointer) return;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    const elapsed = performance.now() - downTime;
    const card = pointToCard(e.clientX, e.clientY) || cardFromEventTarget(e.target);
    const tap = !cancelled && dist < TAP_PX && elapsed < TAP_MS && card;
    if (tap) window.open(card.hit.href, '_blank', 'noopener');
    if (tap || dist >= TAP_PX) suppressClick = true;
    if (dist < TAP_PX) velocity = DRIFT;
    dragging = false;
    activePointer = null;
    stage.classList.remove('is-drag');
    if (stage.hasPointerCapture && stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
  }
  stage.addEventListener('pointerup', function (e) { endPointer(e, false); });
  stage.addEventListener('pointercancel', function (e) { endPointer(e, true); });
  stage.addEventListener('click', function (e) {
    if (!suppressClick) return;
    e.preventDefault();
    e.stopPropagation();
    suppressClick = false;
  }, true);
  stage.addEventListener('wheel', function (e) {
    if (!pointerInside) return;
    velocity += Math.max(-1.8, Math.min(1.8, e.deltaY * 0.004));
  }, { passive: true });

  narrowQuery.addEventListener('change', function (event) {
    if (!event.matches) return;
    visible = false;
    root.classList.remove('is-gl');
    setVideos(false);
    bindSwipe(root);
  });

  new IntersectionObserver(function (entries) {
    visible = entries.some(function (entry) { return entry.isIntersecting; });
    setVideos(visible);
    if (visible && !running) {
      running = true;
      clock.getDelta();
      requestAnimationFrame(frame);
    }
  }, { rootMargin: '80px' }).observe(root);

  function frame() {
    if (!visible) { running = false; return; }
    requestAnimationFrame(frame);
    const dt = Math.min(0.033, clock.getDelta() || 0.016);
    const themeGap = accent.distanceTo(target.accent) + Math.abs(themeLight - target.light);
    applyTheme(1 - Math.exp(-6.5 * dt));
    if (themeGap > 0.004) paintLabels();
    if (!dragging) {
      velocity = DRIFT + (velocity - DRIFT) * Math.exp(-FRICTION * dt);
      scroll += velocity * dt;
    }
    sheet.V.value = THREE.MathUtils.clamp(Math.abs(velocity) / 1.4, 0, 1);

    for (let i = 0; i < cards.length; i++) place(cards[i], i, scroll);
    scene.updateMatrixWorld(true);

    raycaster.setFromCamera(pointer, camera);
    let hovered = -1;
    if (pointerInside) {
      const direct = cardUnderPointer();
      if (direct) hovered = direct.mesh.userData.index;
    }

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const target = hovered === i ? 1 : 0;
      card.hoverVel += ((target - card.hover) * 26 - card.hoverVel * 9) * dt;
      card.hover += card.hoverVel * dt;
      card.hover = THREE.MathUtils.clamp(card.hover, 0, 1.05);
      card.uniforms.uHover.value = card.hover;
      projectHit(card);
    }
    renderer.render(scene, camera);
  }
}

boot();
