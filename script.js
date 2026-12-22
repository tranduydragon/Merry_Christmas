/* ================= CẤU HÌNH — CHỈNH Ở ĐÂY ================= */
const CONFIG = {
  sender: "Trần Viết Duy",          // Người gửi
  receiver: "Đỗ Hân",               // Người nhận
  hint: "Chạm vào cây thông nhé 🎄", // Dòng gợi ý ở màn hình đầu
  message: "Thì nhân dịp Merry Christmas, anh chúc em giáng sinh vui vẻ nè, luôn xinh đẹp, gặp nhiều may mắn nhó. Cũng cuối năm rồi, học hành thật tốt, đạt được nhiều điểm cao và đỗ được trường mình muốn nhen! Nhớ giữ gìn sức khỏe.",
  goal: 25,                         // Số điểm cần để mở hộp quà (càng lớn, chơi càng lâu)
  coalPenalty: 2,                   // Hứng nhầm than bị trừ bao nhiêu điểm
  coalToast: "Úi, né cục than ra nha!",
  spawnEvery: 0.45,                 // Giây giữa mỗi lần rơi vật phẩm (nhỏ hơn = rơi dày hơn)
  fallSpeed: 0.36,                  // Tốc độ rơi ban đầu (tỉ lệ chiều cao màn hình mỗi giây)
  ramp: 0.018,                      // Mỗi giây chơi, game nhanh thêm bấy nhiêu (0 = không tăng độ khó)
  rampMax: 1,                       // Mức tăng độ khó tối đa (1 = nhanh gấp đôi lúc đầu)
  coalMax: 0.32,                    // Tỉ lệ cục than tối đa
  bigStarChance: 0.07,              // Tỉ lệ sao vàng lớn (+3 điểm, rơi nhanh)
  wordDelay: 90,                    // Tốc độ chữ hiện dần trong thư (ms mỗi từ)
  musicVolume: 0.35                 // Âm lượng nhạc nền (0 đến 1)
};
/* =========================================================== */

const $ = s => document.querySelector(s);
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const LOW = MOBILE || (navigator.hardwareConcurrency || 8) <= 4;
const REDUCE = matchMedia('(prefers-reduced-motion:reduce)').matches;
document.querySelectorAll('[data-fill]').forEach(e => e.textContent = CONFIG[e.dataset.fill]);

/* ---------- Chuyển bước ---------- */
let step = 'scene';
function show(name) {
  step = name; document.body.dataset.step = name;
  document.querySelectorAll('.step').forEach(e => e.classList.toggle('on', e.dataset.step === name));
  if (name === 'game') startGame();
  if (name === 'gift') { confetti(160); resetGift(); }
  if (name === 'letter') typeLetter();
}

/* ---------- Nhạc nền từ file MP3 ---------- */
const Music = (() => {
  const audio = $('#bgMusic');
  let on = true;
  let started = false;

  audio.volume = CONFIG.musicVolume;

  async function unlock() {
    if (!on || started) return;

    try {
      await audio.play();
      started = true;
    } catch (e) {
      // Trình duyệt chưa cho phép phát nhạc
    }
  }

  function toggle() {
    on = !on;

    if (on) {
      unlock();
    } else {
      audio.pause();
    }

    $('#music').textContent = on ? '🔊 Nhạc' : '🔇 Nhạc';
  }

  return { unlock, toggle };
})();

// Thử phát khi tải trang
Music.unlock();

// Tự phát lại sau lần tương tác đầu tiên
['pointerdown', 'touchend', 'keydown'].forEach(ev => {
  addEventListener(ev, () => Music.unlock(), { once: true });
});

$('#music').addEventListener('click', e => {
  e.stopPropagation();
  Music.toggle();
});

/* ---------- Pháo giấy ---------- */
const cf = $('#confetti'), cx = cf.getContext('2d'); let bits = [], cfRun = false;
function confetti(n) {
  cf.width = innerWidth; cf.height = innerHeight;
  const cols = ['#ffd57a', '#ff9fcf', '#7dffc6', '#fff', '#b99cff', '#ff6b6b'];
  for (let i = 0; i < n; i++) bits.push({ x: Math.random() * cf.width, y: -20 - Math.random() * 200, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 4, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[i % 6], s: 5 + Math.random() * 6 });
  if (!cfRun) { cfRun = true; requestAnimationFrame(cfLoop); }
}
function cfLoop() {
  cx.clearRect(0, 0, cf.width, cf.height);
  bits.forEach(b => { b.x += b.vx + Math.sin(b.y * .02); b.y += b.vy; b.r += b.vr; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.fillStyle = b.c; cx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); cx.restore(); });
  bits = bits.filter(b => b.y < cf.height + 20);
  if (bits.length) requestAnimationFrame(cfLoop); else { cfRun = false; cx.clearRect(0, 0, cf.width, cf.height); }
}

/* ---------- Mini game ---------- */
const gc = $('#game'), g = gc.getContext('2d');
let gameOn = false, score = 0, items = [], bx = 0, spawnT = 0, lastT = 0, W = 0, H = 0, dpr = 1, toastTm, elapsed = 0, streak = 0;
function sizeGame() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; gc.width = W * dpr; gc.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
addEventListener('resize', sizeGame);
function moveBasket(e) { const p = e.touches ? e.touches[0] : e; bx = Math.max(30, Math.min(W - 30, p.clientX)); }
gc.addEventListener('pointermove', moveBasket);
gc.addEventListener('pointerdown', moveBasket);
function startGame() {
  sizeGame(); score = 0; items = []; bx = W / 2; spawnT = 0; elapsed = 0; streak = 0; lastT = performance.now(); gameOn = true; updScore();
  requestAnimationFrame(gameLoop);
}
function updScore() { $('#score').textContent = score + '/' + CONFIG.goal; $('#barFill').style.width = Math.min(100, score / CONFIG.goal * 100) + '%'; }
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastTm); toastTm = setTimeout(() => e.classList.remove('on'), 1300); }
function gameLoop(now) {
  if (!gameOn) return;
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; elapsed += dt;
  const ramp = 1 + Math.min(CONFIG.rampMax, elapsed * CONFIG.ramp);   // càng chơi càng nhanh, càng dày
  spawnT -= dt;
  if (spawnT <= 0) {
    spawnT = CONFIG.spawnEvery / ramp * (.7 + Math.random() * .6);
    const r = Math.random(), coalP = Math.min(CONFIG.coalMax, .16 + elapsed * .004);
    const type = r < coalP ? 'coal' : r < coalP + CONFIG.bigStarChance ? 'big' : Math.random() < .55 ? 'gift' : 'star';
    const x0 = 36 + Math.random() * (W - 72);
    items.push({ x0, x: x0, y: -30, type, v: H * CONFIG.fallSpeed * ramp * (.8 + Math.random() * .5) * (type === 'big' ? 1.45 : 1), rot: Math.random() * 6, sw: elapsed > 8 && Math.random() < .45 ? 25 + Math.random() * 40 : 0 });
  }
  g.clearRect(0, 0, W, H);
  const by = H - 90 - Math.min(40, H * .05);
  items.forEach(it => {
    it.y += it.v * dt; it.rot += dt * 2; it.x = Math.max(24, Math.min(W - 24, it.x0 + Math.sin(it.y * .018 + it.rot) * it.sw));
    if (!it.hit && it.y > by - 20 && it.y < by + 30 && Math.abs(it.x - bx) < 44) {
      it.hit = true;
      if (it.type === 'coal') { score = Math.max(0, score - CONFIG.coalPenalty); streak = 0; toast(CONFIG.coalToast); }
      else {
        score += it.type === 'big' ? 3 : 1; streak++;
        if (it.type === 'big') toast('Sao may mắn! +3 🌟');
        if (streak % 5 === 0) { score++; toast('Combo x' + streak + '! +1 🎉'); }
      }
      updScore();
    }
    g.save(); g.translate(it.x, it.y); g.font = '38px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (it.type === 'coal') { g.rotate(it.rot); g.fillStyle = '#1b1b22'; g.strokeStyle = '#555'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff6'; g.fillRect(-6, -8, 5, 3); }
    else { g.shadowColor = '#ffd57a'; g.shadowBlur = it.type === 'gift' ? 6 : 18; if (it.type === 'big') { g.font = '54px serif'; g.shadowBlur = 30; } g.fillText(it.type === 'gift' ? '🎁' : it.type === 'star' ? '⭐' : '🌟', 0, 0); }
    g.restore();
  });
  items = items.filter(i => !i.hit && i.y < H + 40);
  g.font = '60px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🧦', bx, by + 10);
  if (streak >= 3) { g.font = '600 15px Quicksand, sans-serif'; g.fillStyle = '#ffd57a'; g.fillText('Chuỗi ' + streak, bx, by - 34); }
  if (score >= CONFIG.goal) { gameOn = false; show('gift'); return; }
  requestAnimationFrame(gameLoop);
}
$('#skip').addEventListener('click', () => { gameOn = false; show('gift'); });

/* ---------- Hộp quà & lá thư ---------- */
function resetGift() { $('#gift').classList.remove('open'); $('.glow').classList.remove('on'); }
let opening = false;
$('#gift').addEventListener('click', () => {
  if (opening) return; opening = true;
  $('#gift').classList.add('open'); $('.glow').classList.add('on'); confetti(120);
  setTimeout(() => { show('letter'); opening = false; }, 1500);
});
let typeTimers = [];
function typeLetter() {
  typeTimers.forEach(clearTimeout); typeTimers = [];
  const m = $('#msg'); m.innerHTML = ''; $('#sign').classList.remove('on'); $('#replay').classList.remove('on');
  const words = CONFIG.message.split(' ');
  words.forEach((w, i) => typeTimers.push(setTimeout(() => {
    const s = document.createElement('span'); s.textContent = w + ' '; m.appendChild(s);
  }, 600 + i * CONFIG.wordDelay)));
  const end = 600 + words.length * CONFIG.wordDelay;
  typeTimers.push(setTimeout(() => $('#sign').classList.add('on'), end + 300));
  typeTimers.push(setTimeout(() => $('#replay').classList.add('on'), end + 1200));
}
$('#replay').addEventListener('click', () => show('scene'));
(function () { // tuyết nhỏ rơi trong thiệp
  const f = $('.flakes');
  for (let i = 0; i < 16; i++) { const e = document.createElement('i'); e.textContent = '❅'; e.style.left = Math.random() * 100 + '%'; e.style.fontSize = 10 + Math.random() * 14 + 'px'; e.style.animationDuration = 8 + Math.random() * 8 + 's'; e.style.animationDelay = -Math.random() * 12 + 's'; f.appendChild(e); }
})();

/* ---------- Cảnh 3D (Three.js) ---------- */
let treeClick = () => { show('game'); };
function fallbackMode() {
  document.body.classList.add('fallback');
  const s = $('#snowCss');
  for (let i = 0; i < 40; i++) { const e = document.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.animationDuration = 5 + Math.random() * 8 + 's'; e.style.animationDelay = -Math.random() * 8 + 's'; e.style.width = e.style.height = 3 + Math.random() * 5 + 'px'; s.appendChild(e); }
  $('#fallbackTree').addEventListener('click', treeClick);
}

function initScene() {
  const T = THREE, cv = $('#stage'), FOV = 40, rnd = Math.random;
  const renderer = new T.WebGLRenderer({ canvas: cv, antialias: !LOW, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.5 : 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .1, 200), world = new T.Group();
  scene.add(world);
  const info = { H: 15.6, W: 27, d: 21, ly: 5 };

  /* Texture phát sáng & ngôi sao */
  const mkTex = draw => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); return new T.CanvasTexture(c); };
  const glowTex = mkTex(x => { const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); });
  const starTex = mkTex(x => {
    const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,240,170,.9)'); r.addColorStop(.4, 'rgba(255,210,90,.25)'); r.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128);
    x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 13 : 30; x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } x.closePath();
    x.fillStyle = '#ffe48a'; x.shadowColor = '#ffd24d'; x.shadowBlur = 14; x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#ffe48a'; x.stroke(); x.fill();
  });

  /* Vật liệu hạt lấp lánh: mỗi hạt có màu, cỡ, pha nhấp nháy riêng */
  const sparkMat = new T.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uS: { value: 800 }, uMap: { value: glowTex } },
    vertexShader: 'attribute float aSize;attribute float aPh;attribute vec3 aCol;varying vec3 vC;varying float vA;uniform float uT;uniform float uS;void main(){vC=aCol;float tw=.65+.35*sin(uT*2.4+aPh*6.283);vA=tw;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,aSize*uS/-mv.z*(.8+.2*tw));gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform sampler2D uMap;varying vec3 vC;varying float vA;void main(){vec4 t=texture2D(uMap,gl_PointCoord);gl_FragColor=vec4(vC,t.a*vA);}',
    transparent: true, depthWrite: false, blending: T.AdditiveBlending
  });
  function sparkles(P, C, S, Ph) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('aCol', new T.BufferAttribute(new Float32Array(C), 3));
    g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(S), 1));
    g.setAttribute('aPh', new T.BufferAttribute(new Float32Array(Ph), 1));
    const p = new T.Points(g, sparkMat); p.frustumCulled = false; return p;
  }
  const col = hex => new T.Color(hex);
  const mixC = (a, b, k) => a.clone().lerp(b, k);

  function resize() {
    const w = innerWidth, h = innerHeight, a = w / h;
    renderer.setSize(w, h, false); cam.aspect = a;
    info.H = Math.max(15.6, 8.8 / a); info.W = info.H * a;
    info.d = info.H / (2 * Math.tan(FOV * Math.PI / 360)); info.ly = info.H * .32;
    cam.position.set(0, info.ly + .9, info.d); cam.lookAt(0, info.ly, 0); cam.updateProjectionMatrix();
    sparkMat.uniforms.uS.value = renderer.domElement.height / (2 * Math.tan(FOV * Math.PI / 360));
    placeActors();
  }

  scene.add(new T.AmbientLight(0x9fb4ff, .85));
  const moon = new T.DirectionalLight(0xdbe6ff, .9); moon.position.set(-5, 10, 9); scene.add(moon);
  const warm = new T.PointLight(0xffd9a0, 1.5, 18); warm.position.set(0, 2.5, 4); world.add(warm);
  const M = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .5, metalness: .05 }, o));
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const sph = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new T.SphereGeometry(r, 24, 18), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const tube = (pts, r, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 24, r, 8), mat);
  const lathe = (pts, mat) => new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 40), mat);
  const sprite = (map, color, sx, sy, op = 1) => { const s = new T.Sprite(new T.SpriteMaterial({ map, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op })); s.scale.set(sx, sy, 1); return s; };

  /* Sao nền */
  { const P = [], C = [], S = [], Ph = [];
    for (let i = 0; i < 180; i++) { P.push((rnd() - .5) * 110, 2 + rnd() * 36, -40); C.push(.8, .88, 1); S.push(.3 + rnd() * .5); Ph.push(rnd()); }
    scene.add(sparkles(P, C, S, Ph)); }

  /* Tuyết rơi */
  const SN = LOW ? 450 : 900, sP = [], sC = [], sS = [], sPh = [], sv = [];
  for (let i = 0; i < SN; i++) { sP.push((rnd() - .5) * 34, rnd() * 24, -8 + rnd() * 16); sC.push(1, 1, 1); sS.push(.05 + rnd() * .1); sPh.push(rnd()); sv.push(.5 + rnd() * .9); }
  const snow = sparkles(sP, sC, sS, sPh); scene.add(snow);

  /* Cây thông hạt sáng: nhiều tầng, viền tầng uốn lượn */
  const tree = new T.Group(); world.add(tree);
  const TB = [.4, 1.55, 2.7, 3.8, 4.9, 6.0, 7.1], TH = [2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.0], TR = [3.55, 3.1, 2.65, 2.2, 1.75, 1.3, .85];
  const wsum = TR.reduce((a, b) => a + b, 0), PN = LOW ? 15000 : 32000;
  const gA = col(0x0e7a2c), gB = col(0x45c94f), white = col(0xf2fff0), cyan = col(0xa6f58a);
  const P = [], C = [], S = [], Ph = [];
  const skin = (k, s, a) => { // điểm trên mặt nón của tầng k, s: 0 đỉnh→1 viền dưới
    const top = TB[k] + TH[k], bot = TB[k], scallop = (.5 + .5 * Math.cos(9 * a + k * 1.3)) * .38 * s * s * s;
    return { r: TR[k] * s, y: top - s * (top - bot) - scallop };
  };
  for (let i = 0; i < PN; i++) {
    let u = rnd() * wsum, k = 0; while (u > TR[k] && k < 6) { u -= TR[k]; k++; }
    const s = Math.pow(rnd(), .62), a = rnd() * 6.283, p = skin(k, s, a), inner = .4 + .6 * Math.pow(rnd(), .35);
    const rr = p.r * inner; P.push(Math.cos(a) * rr, p.y, Math.sin(a) * rr);
    const edge = inner * s, roll = rnd();
    const c = roll < .08 ? white : roll < .14 ? cyan : mixC(gA, gB, Math.min(1, rnd() * .55 + edge * .45));
    C.push(c.r, c.g, c.b); S.push(.05 + rnd() * .065); Ph.push(rnd());
  }
  /* Dây đèn xoắn ốc quanh cây */
  for (let h = 0; h < 2; h++) for (let i = 0; i < 520; i++) {
    const t = i / 520, y = .5 + t * 8.2, R = Math.max(.1, 3.7 * (1 - t) + .08), a = t * 26 + h * Math.PI;
    P.push(Math.cos(a) * R * 1.01, y - .1, Math.sin(a) * R * 1.01);
    const c = h ? col(0xfff3c4) : col(0xffd57a); C.push(c.r, c.g, c.b); S.push(.09 + rnd() * .05); Ph.push(rnd());
  }
  /* Bóng đèn màu lấp lánh */
  const orn = [0xff3d7a, 0x3da5ff, 0xffc61a, 0xff3b30, 0xb06bff, 0xff8a1a].map(col);
  for (let i = 0; i < 95; i++) {
    const k = Math.floor(rnd() * 7), s = .45 + rnd() * .55, a = rnd() * 6.283, p = skin(k, s, a), c = orn[i % 6];
    P.push(Math.cos(a) * p.r * 1.02, p.y, Math.sin(a) * p.r * 1.02); C.push(c.r, c.g, c.b); S.push(.36 + rnd() * .24); Ph.push(rnd());
  }
  tree.add(sparkles(P, C, S, Ph));
  const star = sprite(starTex, 0xffffff, 2.2, 2.2); star.position.set(0, 9.35, 0); tree.add(star);
  const aura = sprite(glowTex, 0x3adf5c, 15, 15, .14); aura.position.set(0, 4.8, -1.5); world.add(aura);
  const pool = mesh(new T.PlaneGeometry(10, 10), new T.MeshBasicMaterial({ map: glowTex, color: 0x5dff7a, transparent: true, opacity: .28, blending: T.AdditiveBlending, depthWrite: false }), 0, .05, 0); pool.rotation.x = -Math.PI / 2; world.add(pool);
  { const bP = [], bC = [], bS = [], bPh = [], bc = [col(0xffffff), col(0xffd57a), col(0xff9fcf), col(0x9fdcff)];
    for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, r = 1 + rnd() * 3.8, c = bc[i % 4]; bP.push(Math.cos(a) * r, .1 + rnd() * .5, Math.sin(a) * r * .8 + .3); bC.push(c.r, c.g, c.b); bS.push(.06 + rnd() * .12); bPh.push(rnd()); }
    world.add(sparkles(bP, bC, bS, bPh)); }
  const hit = mesh(new T.ConeGeometry(3.7, 9.6, 14), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 5.2, 0); world.add(hit);

  /* Hộp quà truyền thống (thân, nắp, ruy băng chữ thập, nơ) dựng hoàn toàn bằng hạt ánh sáng */
  function gift(c, rib, s, x, z, ry) {
    const P = [], C = [], S = [], Ph = [], bc = col(c), rc = col(rib), edge = bc.clone().lerp(white, .55), rb = rc.clone().lerp(white, .25);
    const add = (px, py, pz, k, sz) => { P.push(px * s, py * s, pz * s); C.push(k.r, k.g, k.b); S.push(sz); Ph.push(rnd()); };
    const w = .55, w2 = .6, H = .9, hl = .72 * H, rw = .11, R = () => rnd() * 2 - 1;
    const half = y => y > hl ? w2 : w;
    for (let i = 0; i < 520; i++) { // bề mặt thân, nắp và mặt trên
      const f = Math.floor(rnd() * 5), u = R(), y = f === 4 ? H : rnd() * H, hw = half(y);
      let px, pz, onRib;
      if (f === 4) { px = u * w2; pz = R() * w2; onRib = Math.abs(px) < rw || Math.abs(pz) < rw; }
      else if (f < 2) { px = u * hw; pz = (f ? 1 : -1) * hw; onRib = Math.abs(px) < rw; }
      else { pz = u * hw; px = (f === 2 ? 1 : -1) * hw; onRib = Math.abs(pz) < rw; }
      add(px, y, pz, onRib ? rb : bc, onRib ? .07 : .055);
    }
    const line = (a, b, k, n) => { for (let i = 0; i <= n; i++) { const t = i / n; add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, k, .075); } };
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i, q) => {   // viền sáng: 4 cạnh đứng và 3 vòng ngang
      const n = q[(i + 1) % 4]; line([a * w, 0, b * w], [a * w, hl, b * w], edge, 18); line([a * w2, hl, b * w2], [a * w2, H, b * w2], edge, 8);
      [[0, w], [hl, w2], [H, w2]].forEach(([y, ww]) => line([a * ww, y, b * ww], [n[0] * ww, y, n[1] * ww], edge, 14));
    });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 70; j++) {   // nơ: hai vòng cánh và hai đuôi
      const sd = i ? -1 : 1, a = j / 70 * 6.283;
      add(sd * (.3 + Math.cos(a) * .27), H + .2 + Math.sin(a) * .2 * Math.abs(Math.sin(a / 2 + .2)) * 1.4, Math.sin(a) * .06, rb, .07);
    }
    for (let j = 0; j < 24; j++) { const t = j / 24; add(.1 + t * .28, H + .02 - t * .1, t * .28, rb, .07); add(-.1 - t * .28, H + .02 - t * .1, -t * .28, rb, .07); }
    for (let j = 0; j < 14; j++) add(R() * .08, H + .06 + R() * .06, R() * .08, white, .1);
    const g = sparkles(P, C, S, Ph); g.position.set(x, .02, z); g.rotation.y = ry; world.add(g);
  }
  gift(0xff5a5a, 0xffd57a, .9, -2.5, 2.2, .3); gift(0x3fe0a8, 0xffffff, .75, 2.4, 2.6, -.4); gift(0x5f8bff, 0xffd57a, .65, .3, 3.5, .8);
  gift(0xff7fbc, 0xfff3c9, .65, -3.8, .9, -.2); gift(0xffc94d, 0xff5a5a, .55, 3.9, 1.0, .5); gift(0xb08cff, 0xffffff, .55, -1.1, 3.4, 1.1);

  /* Bướm bằng hạt sáng: viền cánh chấm tròn, có chấm trong */
  function wingPts() {
    const pts = [], ell = (cx, cy, rx, ry, rot, n, inner) => {
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const put = (x, y) => pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283; put(Math.cos(a) * rx, Math.sin(a) * ry); }
      for (let i = 0; i < inner; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * .75; put(Math.cos(a) * rx * r, Math.sin(a) * ry * r); }
    };
    ell(.62, .4, .62, .4, .55, 64, 20); ell(.45, -.32, .4, .3, -.45, 44, 10); ell(.6, .4, .28, .18, .55, 24, 0); ell(.45, -.32, .16, .12, -.45, 14, 0);
    return pts;
  }
  const bcols = [0x6fc8ff, 0xc08cff, 0xffc94d, 0xff7fc0, 0x7dffa8, 0xff7a5c, 0xfff27a, 0x5ff0e6], flies = [], wp = wingPts();
  for (let i = 0; i < (LOW ? 4 : 7); i++) {
    const c = col(bcols[i % bcols.length]), b = new T.Group(), wings = [1, -1].map(sd => {
      const P = [], C = [], S = [], Ph = [];
      wp.forEach(([x, y]) => { P.push(x * sd, y, 0); const m = c.clone().lerp(white, rnd() * .3); C.push(m.r, m.g, m.b); S.push(.05 + rnd() * .05); Ph.push(rnd()); });
      const g = new T.Group(); g.add(sparkles(P, C, S, Ph)); b.add(g); return g;
    });
    const bp = [], bc2 = [], bs = [], bph = []; for (let j = 0; j < 12; j++) { bp.push(0, -.45 + j * .09, 0); bc2.push(1, 1, 1); bs.push(.07); bph.push(rnd()); }
    b.add(sparkles(bp, bc2, bs, bph)); b.scale.setScalar(.75 + rnd() * .5); world.add(b);
    flies.push({ b, wr: wings[0], wl: wings[1], r: 2.6 + rnd() * 3.6, sp: (.18 + rnd() * .22) * (i % 2 ? 1 : -1), ph: rnd() * 6.28, y: 2 + rnd() * 6.5 });
  }

  /* Đặt nhân vật theo kích thước màn hình */
  function placeActors() { flies.forEach(f => f.rmax = Math.min(f.r, info.W * .46)); }
  addEventListener('resize', resize); resize();

  /* Tương tác: kéo xoay nhẹ, chạm cây thông */
  let yaw = 0, tYaw = 0, down = null, moved = 0, glow = 0, hover = false;
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  function pick(e) { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(mouse, cam); return ray.intersectObject(hit).length > 0; }
  cv.addEventListener('pointerdown', e => { down = e.clientX; moved = 0; });
  addEventListener('pointermove', e => {
    if (step !== 'scene') return;
    if (down !== null) { moved += Math.abs(e.movementX || 0); tYaw = Math.max(-.7, Math.min(.7, tYaw + (e.movementX || 0) * .006)); }
    else hover = pick(e);
  });
  addEventListener('pointerup', e => {
    if (down !== null && step === 'scene' && moved < 8 && pick(e)) { glow = 2; setTimeout(() => step === 'scene' && treeClick(), 650); }
    down = null;
  });

  const clock = new T.Clock(); 
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    sparkMat.uniforms.uT.value = t;
    yaw += (tYaw - yaw) * .06; world.rotation.y = yaw; if (down === null) tYaw *= .995;
    tree.rotation.y += dt * .3;
    glow += ((hover ? .9 : 0) - glow) * .06;
    warm.intensity = 1.5 + glow * 1.5 + Math.sin(t * 2) * .15; pool.material.opacity = .28 + glow * .25; aura.material.opacity = .16 + glow * .12;
    const sc = 2.2 + Math.sin(t * 3) * .2 + glow * .7; star.scale.set(sc, sc, 1);
    const pa = snow.geometry.attributes.position.array;
    for (let i = 0; i < SN; i++) { pa[i * 3 + 1] -= sv[i] * dt * 1.3; pa[i * 3] += Math.sin(t * .7 + i) * dt * .12; if (pa[i * 3 + 1] < -.5) pa[i * 3 + 1] = 24; }
    snow.geometry.attributes.position.needsUpdate = true;
    flies.forEach(f => {
      const a = t * f.sp + f.ph, r = f.rmax || f.r;
      f.b.position.set(Math.cos(a) * r, f.y + Math.sin(t * .7 + f.ph) * 1.2, Math.sin(a) * r * .55 + 1);
      f.b.rotation.set(-.12, Math.sin(a) * .4, Math.cos(t * .8 + f.ph) * .2);
      const ang = .25 + (.5 + .5 * Math.sin(t * 8 + f.ph)) * .9; f.wr.rotation.y = -ang; f.wl.rotation.y = ang;
    });
    renderer.render(scene, cam);
  })();
}

try {
  if (!window.THREE) throw new Error('no three');
  initScene();
} catch (err) { console.warn('Chuyển sang chế độ nhẹ:', err); fallbackMode(); }
