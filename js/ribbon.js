/* Curved project ribbon under Selected work.
   Desktop: WebGL planes on an arc, looping video textures, a vertex-shader bend,
   and a springy radial bulge that follows the pointer.
   Narrow screens and reduced motion keep the poster row. */

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const PROJECTS = [
  { title: 'European Solar and Wind Audit', href: 'https://zkyasin.github.io/eu-solar-wind-audit/', base: 'images/ribbon/eu-solar' },
  { title: 'France Load Forecast', href: 'https://zkyasin.github.io/france-load-forecast/', base: 'images/ribbon/france-load' },
  { title: 'predfoot', href: 'https://huggingface.co/spaces/Ya-SinZ/predfoot', base: 'images/ribbon/predfoot' },
  { title: 'Studio J+1', href: 'https://zkyasin.github.io/psg/', base: 'images/ribbon/psg' }
];

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowQuery = window.matchMedia('(max-width: 760px)');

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
      const d = (rect.left + rect.width / 2 - mid) / scroller.clientWidth;
      const ry = Math.max(-1, Math.min(1, d)) * -28;
      cards[i].style.transform = 'perspective(1100px) rotateY(' + ry + 'deg)';
    }
  }
  scroller.addEventListener('scroll', function () {
    if (!raf) raf = requestAnimationFrame(update);
  }, { passive: true });
  update();
}

function readAccent(target) {
  const hex = (getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#C9A227').replace('#', '');
  if (hex.length < 6) return;
  target.set(
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255
  );
}

function makeOverlay(THREE, title, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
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
  const g = ctx.createLinearGradient(0, h * 0.62, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
  const color = 'rgb(' + Math.round(accent.x * 255) + ',' + Math.round(accent.y * 255) + ',' + Math.round(accent.z * 255) + ')';
  ctx.fillStyle = color;
  ctx.font = '500 34px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 48, h - 58);
  const cx = w - 78;
  const cy = h - 58;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy);
  ctx.lineTo(cx + 7, cy);
  ctx.moveTo(cx + 2, cy - 6);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx + 2, cy + 6);
  ctx.stroke();
  record.texture.needsUpdate = true;
}

async function startGL(root) {
  const THREE = await import(THREE_URL);
  const stage = root.querySelector('.ribbon-stage');
  const canvas = root.querySelector('.ribbon-gl');
  const hits = root.querySelector('.ribbon-hits');

  const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.38, 1.35);
  camera.lookAt(0, 0.02, -2.4);

  const accent = new THREE.Vector3(0.79, 0.64, 0.15);
  readAccent(accent);

  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uAccent: { value: accent } },
    vertexShader: [
      'varying vec3 vWorld;',
      'void main() {',
      '  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 uAccent;',
      'varying vec3 vWorld;',
      'void main() {',
      '  float gx = abs(fract(vWorld.x * 1.35) - 0.5);',
      '  float gz = abs(fract(vWorld.z * 1.35) - 0.5);',
      '  float line = 1.0 - smoothstep(0.0, 0.028, min(gx, gz));',
      '  float mx = abs(fract(vWorld.x * 0.34) - 0.5);',
      '  float mz = abs(fract(vWorld.z * 0.34) - 0.5);',
      '  float major = 1.0 - smoothstep(0.0, 0.02, min(mx, mz));',
      '  float fade = exp(-abs(vWorld.x) * 0.16) * exp(-max(0.0, -vWorld.z - 0.4) * 0.11);',
      '  gl_FragColor = vec4(uAccent, (line * 0.28 + major * 0.45) * fade);',
      '}'
    ].join('\n')
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 16), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.98, -2.2);
  scene.add(floor);

  const vert = [
    'uniform float uTime;',
    'uniform float uHover;',
    'uniform vec2 uPointer;',
    'uniform vec2 uVel;',
    'uniform float uBend;',
    'uniform float uWave;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 p = position;',
    '  vec2 d = uv - uPointer;',
    '  float dist = length(d);',
    '  float gauss = exp(-dot(d, d) * 7.2);',
    '  float ring = sin(dist * 26.0 - uTime * 2.4) * exp(-dist * 3.6);',
    '  p.z += (gauss * 0.30 + ring * 0.05) * uHover;',
    '  p.x += uVel.x * gauss * 0.22;',
    '  p.y += uVel.y * gauss * 0.22;',
    '  p.x += uVel.y * (uv.y - 0.5) * gauss * 0.34;',
    '  p.y += -uVel.x * (uv.x - 0.5) * gauss * 0.28;',
    '  float ang = p.x * uBend;',
    '  p.x = sin(ang) / max(uBend, 0.0001);',
    '  p.z += (1.0 - cos(ang)) / max(uBend, 0.0001) * 0.62;',
    '  p.z += sin(uv.x * 6.28318 + uTime * 0.65 + uWave) * 0.02;',
    '  p.y += sin(uv.x * 3.14159 + uTime * 0.4 + uWave) * 0.01;',
    '  vec2 grad = d * (-14.4) * gauss * 0.36 * uHover;',
    '  vec3 n = normalize(vec3(-grad.x * 1.7, -grad.y * 1.7, 1.0));',
    '  vNormal = normalize(mat3(modelViewMatrix) * n);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
    '}'
  ].join('\n');

  const frag = [
    'uniform sampler2D uMap;',
    'uniform sampler2D uOverlay;',
    'uniform vec3 uAccent;',
    'uniform float uHover;',
    'uniform float uFade;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'void main() {',
    '  vec2 q = abs(vUv - 0.5) - vec2(0.5 - 0.055);',
    '  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.055;',
    '  if (dist > 0.0) discard;',
    '  vec3 tex = texture2D(uMap, vUv).rgb;',
    '  vec4 over = texture2D(uOverlay, vUv);',
    '  vec3 col = mix(tex, over.rgb, over.a);',
    '  vec3 light = normalize(vec3(-0.28, 0.42, 0.86));',
    '  float ndl = clamp(dot(normalize(vNormal), light), 0.0, 1.0);',
    '  col *= 0.78 + 0.36 * ndl;',
    '  col += pow(ndl, 10.0) * uHover * 0.18;',
    '  float vig = smoothstep(0.92, 0.28, length((vUv - 0.5) * vec2(1.15, 1.0)));',
    '  col *= 0.84 + 0.16 * vig;',
    '  float edge = 1.0 - smoothstep(0.0, 0.014, abs(dist));',
    '  col = mix(col, uAccent, edge * 0.75);',
    '  gl_FragColor = vec4(col, uFade);',
    '}'
  ].join('\n');

  const CARD_W = 2.62;
  const CARD_H = 1.56;
  const geo = new THREE.PlaneGeometry(CARD_W, CARD_H, 48, 30);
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
      uTime: { value: 0 },
      uHover: { value: 0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uVel: { value: new THREE.Vector2() },
      uBend: { value: 0.26 },
      uWave: { value: i * 1.3 },
      uMap: { value: poster },
      uOverlay: { value: overlay.texture },
      uAccent: { value: accent },
      uFade: { value: 1 }
    };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true
    }));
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
    hits.appendChild(hit);

    cards.push({
      mesh: mesh,
      uniforms: uniforms,
      overlay: overlay,
      video: video,
      hit: hit,
      hover: 0,
      hoverVel: 0,
      pointer: new THREE.Vector2(0.5, 0.5),
      vel: new THREE.Vector2(),
      velTarget: new THREE.Vector2(),
      hovering: false,
      front: 1
    });
    videos.push(video);
  }

  root.classList.add('is-gl');
  document.documentElement.classList.remove('ribbon-pending');

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerInside = false;
  let pointerNdcX = 0;
  let baseScroll = 0.2;
  let scrollVel = 0;
  let dragging = false;
  let dragMoved = 0;
  let lastX = 0;
  let visible = false;
  let running = false;
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  const localCorners = [
    new THREE.Vector3(-CARD_W / 2, -CARD_H / 2, 0),
    new THREE.Vector3(CARD_W / 2, -CARD_H / 2, 0),
    new THREE.Vector3(CARD_W / 2, CARD_H / 2, 0),
    new THREE.Vector3(-CARD_W / 2, CARD_H / 2, 0)
  ];

  function resize() {
    const w = stage.clientWidth || 1;
    const h = stage.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  new MutationObserver(function () {
    readAccent(accent);
    for (let i = 0; i < cards.length; i++) paintOverlay(cards[i].overlay, PROJECTS[i].title, accent);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-palette'] });

  function place(card, index, shown) {
    const n = cards.length;
    let rel = index - shown;
    rel = ((rel % n) + n) % n;
    if (rel > n / 2) rel -= n;
    const ang = rel * 0.56;
    card.mesh.position.set(Math.sin(ang) * 2.55, 0, -Math.cos(ang) * 1.15 - 1.35);
    card.mesh.rotation.y = ang * 0.48;
    const front = Math.cos(ang);
    card.front = front;
    card.mesh.renderOrder = Math.round(front * 10);
    card.uniforms.uFade.value = THREE.MathUtils.smoothstep(front, 0.05, 0.42);
  }

  function projectHit(card) {
    const rect = stage.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, behind = false;
    card.mesh.updateMatrixWorld();
    for (let i = 0; i < localCorners.length; i++) {
      tmp.copy(localCorners[i]).applyMatrix4(card.mesh.matrixWorld).project(camera);
      if (tmp.z > 1) behind = true;
      const x = (tmp.x * 0.5 + 0.5) * rect.width;
      const y = (-tmp.y * 0.5 + 0.5) * rect.height;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    const show = !behind && card.uniforms.uFade.value > 0.35;
    card.hit.style.display = show ? 'block' : 'none';
    if (!show) return;
    card.hit.style.left = minX + 'px';
    card.hit.style.top = minY + 'px';
    card.hit.style.width = Math.max(0, maxX - minX) + 'px';
    card.hit.style.height = Math.max(0, maxY - minY) + 'px';
    card.hit.style.zIndex = String(10 + Math.round(card.front * 10));
  }

  function setVideos(play) {
    for (let i = 0; i < videos.length; i++) {
      if (play) {
        videos[i].preload = 'auto';
        const pending = videos[i].play();
        if (pending && pending.catch) pending.catch(function () {});
      } else {
        videos[i].pause();
      }
    }
  }

  stage.addEventListener('pointermove', function (e) {
    const rect = stage.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    pointerNdcX = pointer.x;
    pointerInside = true;
    if (!dragging) return;
    const dx = e.clientX - lastX;
    dragMoved += Math.abs(dx);
    baseScroll -= dx / rect.width * 1.55;
    lastX = e.clientX;
  });
  stage.addEventListener('pointerleave', function () { pointerInside = false; });
  stage.addEventListener('pointerdown', function (e) {
    dragging = true;
    dragMoved = 0;
    lastX = e.clientX;
    stage.classList.add('is-drag');
    if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
  });
  window.addEventListener('pointerup', function () {
    dragging = false;
    stage.classList.remove('is-drag');
  });
  stage.addEventListener('click', function (e) {
    if (dragMoved > 8) {
      e.preventDefault();
      e.stopPropagation();
      dragMoved = 0;
    }
  }, true);
  stage.addEventListener('wheel', function (e) {
    if (!pointerInside) return;
    scrollVel += Math.max(-0.9, Math.min(0.9, e.deltaY * 0.0014));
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
    const t = clock.elapsedTime;
    if (!dragging) baseScroll += 0.055 * dt;
    baseScroll += scrollVel * dt;
    scrollVel *= Math.exp(-2.4 * dt);
    const shown = baseScroll + (pointerInside && !dragging ? pointerNdcX * 0.22 : 0);

    for (let i = 0; i < cards.length; i++) place(cards[i], i, shown);
    scene.updateMatrixWorld(true);

    raycaster.setFromCamera(pointer, camera);
    const hits3 = pointerInside ? raycaster.intersectObjects(cards.map(function (c) { return c.mesh; }), false) : [];
    let hovered = -1;
    let hitUv = null;
    if (hits3.length && cards[hits3[0].object.userData.index].uniforms.uFade.value > 0.45) {
      hovered = hits3[0].object.userData.index;
      hitUv = hits3[0].uv;
    }

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      card.uniforms.uTime.value = t;
      const on = hovered === i && hitUv;
      if (on) {
        if (!card.hovering) {
          card.pointer.set(hitUv.x, hitUv.y);
          card.velTarget.set(0, 0);
          card.hovering = true;
        } else {
          card.velTarget.set(
            Math.max(-2.4, Math.min(2.4, (hitUv.x - card.pointer.x) / dt)),
            Math.max(-2.4, Math.min(2.4, (hitUv.y - card.pointer.y) / dt))
          );
          card.pointer.set(hitUv.x, hitUv.y);
        }
      } else if (card.hovering) {
        card.hovering = false;
      }
      card.vel.lerp(card.velTarget, 1 - Math.exp(-12 * dt));
      card.velTarget.multiplyScalar(Math.exp((card.hovering ? -2.2 : -7.5) * dt));
      const target = on ? 1 : 0;
      card.hoverVel += ((target - card.hover) * 170 - card.hoverVel * 14) * dt;
      card.hover += card.hoverVel * dt;
      if (card.hover < 0) card.hover = 0;
      if (card.hover > 1.35) card.hover = 1.35;
      card.uniforms.uHover.value = card.hover;
      card.uniforms.uPointer.value.copy(card.pointer);
      card.uniforms.uVel.value.copy(card.vel);
      projectHit(card);
    }
    renderer.render(scene, camera);
  }
}

boot();
