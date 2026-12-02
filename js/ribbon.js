/* Curved project ribbon.
   Each card is a gently bent plane on a wide cylinder. Hover eases the
   whole card forward and deepens that bend. The picture itself is not warped. */

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const PROJECTS = [
  { title: 'European Solar and Wind Audit', href: 'https://zkyasin.github.io/eu-solar-wind-audit/', base: 'images/ribbon/eu-solar' },
  { title: 'France Load Forecast', href: 'https://zkyasin.github.io/france-load-forecast/', base: 'images/ribbon/france-load' },
  { title: 'predfoot', href: 'https://huggingface.co/spaces/Ya-SinZ/predfoot', base: 'images/ribbon/predfoot' },
  { title: 'Studio J+1', href: 'https://zkyasin.github.io/psg/', base: 'images/ribbon/psg' }
];

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrowQuery = window.matchMedia('(max-width: 760px)');

const CARD_W = 2.36;
const CARD_H = CARD_W * 9 / 16;
const RADIUS = 7.15;
const STEP = 0.47;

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
  let velocity = 0;
  let lastLeft = scroller.scrollLeft;
  let lastT = performance.now();
  function update() {
    raf = 0;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastT) / 1000);
    lastT = now;
    const mid = scroller.getBoundingClientRect().left + scroller.clientWidth / 2;
    for (let i = 0; i < cards.length; i++) {
      const rect = cards[i].getBoundingClientRect();
      const d = (rect.left + rect.width / 2 - mid) / scroller.clientWidth;
      const ry = Math.max(-1, Math.min(1, d)) * -22;
      cards[i].style.transform = 'perspective(1200px) rotateY(' + ry.toFixed(2) + 'deg)';
    }
    velocity = (scroller.scrollLeft - lastLeft) / dt;
    lastLeft = scroller.scrollLeft;
  }
  scroller.addEventListener('scroll', function () {
    if (!raf) raf = requestAnimationFrame(update);
  }, { passive: true });
  scroller.addEventListener('pointerup', function () {
    const start = performance.now();
    const v0 = velocity;
    function coast(now) {
      const t = (now - start) / 1000;
      if (t > 0.7 || Math.abs(v0) < 40) return;
      scroller.scrollLeft += v0 * Math.exp(-3.2 * t) * 0.016;
      requestAnimationFrame(coast);
    }
    requestAnimationFrame(coast);
  });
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
  const g = ctx.createLinearGradient(0, h * 0.72, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  const color = 'rgb(' + Math.round(accent.x * 255) + ',' + Math.round(accent.y * 255) + ',' + Math.round(accent.z * 255) + ')';
  ctx.fillStyle = color;
  ctx.font = '500 42px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 56, h - 78);
  const cx = w - 86;
  const cy = h - 78;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.lineWidth = 2.25;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.moveTo(cx + 2, cy - 7);
  ctx.lineTo(cx + 9, cy);
  ctx.lineTo(cx + 2, cy + 7);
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
  camera.position.set(0, 0.32, 5.2);
  camera.lookAt(0, -0.1, 0);

  const accent = new THREE.Vector3(0.79, 0.64, 0.15);
  readAccent(accent);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 18),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uOrigin: { value: new THREE.Vector2(0, 0) } },
      vertexShader: [
        'varying vec3 vWorld;',
        'void main() {',
        '  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec2 uOrigin;',
        'varying vec3 vWorld;',
        'void main() {',
        '  vec2 p = vWorld.xz - uOrigin;',
        '  float gx = abs(fract(vWorld.x * 0.85) - 0.5);',
        '  float gz = abs(fract(vWorld.z * 0.85) - 0.5);',
        '  float line = 1.0 - smoothstep(0.0, 0.035, min(gx, gz));',
        '  float dist = length(p);',
        '  float fade = exp(-dist * 0.22) * smoothstep(11.0, 3.2, dist);',
        '  gl_FragColor = vec4(vec3(0.42, 0.43, 0.45), line * fade * 0.16);',
        '}'
      ].join('\n')
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.86, -1.4);
  scene.add(floor);

  const vert = [
    'uniform float uHover;',
    'uniform float uBend;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  float k = max(uBend * (1.0 + uHover * 0.65), 0.0001);',
    '  float a = position.x * k;',
    '  vec3 p = vec3(sin(a) / k, position.y, (1.0 - cos(a)) / k);',
    '  p.z += uHover * 0.42;',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
    '}'
  ].join('\n');

  const frag = [
    'uniform sampler2D uMap;',
    'uniform sampler2D uOverlay;',
    'uniform vec3 uAccent;',
    'uniform float uFade;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec2 q = abs(vUv - 0.5) - vec2(0.5 - 0.045);',
    '  float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.045;',
    '  float alpha = 1.0 - smoothstep(0.0, 0.006, sdf);',
    '  if (alpha < 0.02) discard;',
    '  vec2 uv = vUv;',
    '  float crop = 1.6 / (16.0 / 9.0);',
    '  uv.y = (uv.y - 0.5) * crop + 0.5;',
    '  vec3 tex = texture2D(uMap, uv).rgb;',
    '  vec4 over = texture2D(uOverlay, vUv);',
    '  vec3 col = mix(tex, over.rgb, over.a);',
    '  float rim = smoothstep(0.02, 0.0, abs(sdf));',
    '  col = mix(col, uAccent, rim * 0.28);',
    '  gl_FragColor = vec4(col, alpha * uFade);',
    '}'
  ].join('\n');

  const geo = new THREE.PlaneGeometry(CARD_W, CARD_H, 72, 16);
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
      uBend: { value: 0.22 },
      uMap: { value: poster },
      uOverlay: { value: overlay.texture },
      uAccent: { value: accent },
      uFade: { value: 1 }
    };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: uniforms,
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: true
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
      front: 1
    });
    videos.push(video);
  }

  root.classList.add('is-gl');
  document.documentElement.classList.remove('ribbon-pending');

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerInside = false;
  let scroll = 0.15;
  let velocity = 0.028;
  const DRIFT = 0.03;
  const FRICTION = 1.45;
  let dragging = false;
  let dragMoved = 0;
  let lastX = 0;
  let lastMove = performance.now();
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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
    const ang = rel * STEP;
    card.mesh.position.set(
      Math.sin(ang) * RADIUS,
      0,
      -RADIUS * (1 - Math.cos(ang))
    );
    card.mesh.rotation.y = -ang;
    const depth = Math.cos(ang);
    card.front = depth;
    card.mesh.renderOrder = Math.round(depth * 20);
    card.uniforms.uFade.value = THREE.MathUtils.smoothstep(depth, 0.2, 0.55);
    card.rel = rel;
  }

  function projectHit(card) {
    const rect = stage.getBoundingClientRect();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    card.mesh.updateMatrixWorld();
    for (let i = 0; i < localCorners.length; i++) {
      tmp.copy(localCorners[i]).applyMatrix4(card.mesh.matrixWorld).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * rect.width;
      const y = (-tmp.y * 0.5 + 0.5) * rect.height;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    const show = Math.abs(card.rel) < 1.65 && card.uniforms.uFade.value > 0.25;
    card.hit.style.display = show ? 'block' : 'none';
    if (!show) return;
    card.hit.style.left = minX + 'px';
    card.hit.style.top = minY + 'px';
    card.hit.style.width = Math.max(0, maxX - minX) + 'px';
    card.hit.style.height = Math.max(0, maxY - minY) + 'px';
    card.hit.style.zIndex = String(20 + Math.round(card.front * 10));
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
    pointerInside = true;
    if (!dragging) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastMove) / 1000);
    const dx = e.clientX - lastX;
    const delta = -dx / rect.width * 1.15;
    scroll += delta;
    velocity = delta / dt;
    dragMoved += Math.abs(dx);
    lastX = e.clientX;
    lastMove = now;
  });
  stage.addEventListener('pointerleave', function () { pointerInside = false; });
  stage.addEventListener('pointerdown', function (e) {
    dragging = true;
    dragMoved = 0;
    lastX = e.clientX;
    lastMove = performance.now();
    velocity = DRIFT;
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
    const kick = Math.max(-1.6, Math.min(1.6, e.deltaY * 0.0032));
    velocity += kick;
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
    if (!dragging) {
      velocity = DRIFT + (velocity - DRIFT) * Math.exp(-FRICTION * dt);
      scroll += velocity * dt;
    }

    for (let i = 0; i < cards.length; i++) place(cards[i], i, scroll);
    scene.updateMatrixWorld(true);

    raycaster.setFromCamera(pointer, camera);
    const hits3 = pointerInside ? raycaster.intersectObjects(cards.map(function (c) { return c.mesh; }), false) : [];
    let hovered = -1;
    if (hits3.length && Math.abs(cards[hits3[0].object.userData.index].rel) < 1.4) {
      hovered = hits3[0].object.userData.index;
    }

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const target = hovered === i ? 1 : 0;
      card.hoverVel += ((target - card.hover) * 28 - card.hoverVel * 9.5) * dt;
      card.hover += card.hoverVel * dt;
      if (card.hover < 0) card.hover = 0;
      if (card.hover > 1.15) card.hover = 1.15;
      card.uniforms.uHover.value = card.hover;
      projectHit(card);
    }
    renderer.render(scene, camera);
  }
}

boot();
