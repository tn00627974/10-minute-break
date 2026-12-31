/* 🎆 2027 跨年活動：LED 倒數鐘、最後 10 秒全螢幕倒數、煙火、新年籤
   2027-01-07 23:59（台北）後自動關閉。之後刪掉這個檔案和 index.html 裡的 <script src="newyear.js"> 就好
   測試：網址加 ?now=2026-12-31T23:59:45+08:00 可以假裝現在是那個時間（測試時不會寫 Firebase） */
{
const NY = Date.parse('2027-01-01T00:00:00+08:00'), DAY = 864e5, END = NY + 7 * DAY;
const q = new URLSearchParams(location.search).get('now');
window.SKEW = q ? Date.parse(q) - Date.now() || 0 : 0;            // 寵物頁（games/pet.html）也讀這個
const now = () => Date.now() + window.SKEW;
const local = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const today = () => new Date(now()).toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];

/* ===== 可調數值 ===== */
const BIG = 10, SHOW = 13, PX = 4;                                // 最後幾秒全螢幕倒數、煙火放幾秒、一格像素幾 px
const COLORS = ['#ffd23f', '#ff5a6a', '#6cd3ff', '#8df07a', '#ff9ed0', '#fff3c4'];

/* ===== 樣式 ===== */
const CSS = `
.ny-clock{appearance:none;width:100%;border:0;border-radius:14px;padding:12px 18px;display:flex;align-items:center;justify-content:center;gap:10px 22px;flex-wrap:wrap;background:linear-gradient(#23262e,#0f1116);box-shadow:inset 0 0 0 3px #4b505c,inset 0 0 0 5px #15171c,0 5px 0 rgba(0,0,0,.3);color:#ffd9d2;font:900 1.05rem var(--display);letter-spacing:.08em;cursor:pointer}
.ny-clock:focus-visible,.ny-card button:focus-visible,.ny-tube:focus-visible{outline:3px solid #ffd23f;outline-offset:3px}
.ny-led{display:flex;align-items:flex-end;gap:5px;height:44px}
.ny-led svg{height:100%;width:auto;display:block;overflow:visible}
.ny-led path{fill:#ff4a3a;opacity:.1}.ny-led .on{opacity:1;filter:drop-shadow(0 0 4px rgba(255,70,50,.8))}
.ny-led small{font:700 .8rem var(--display);margin:0 9px 1px 1px;color:#ff9c8f}
.ny-pill{position:fixed;left:50%;top:max(58px,calc(env(safe-area-inset-top,0px) + 58px));transform:translateX(-50%);z-index:95;display:flex;align-items:center;gap:10px;padding:7px 9px 7px 16px;border-radius:12px;background:#0f1116;box-shadow:inset 0 0 0 2px #4b505c,0 8px 24px rgba(0,0,0,.45);color:#ffd9d2;font:900 .95rem var(--display)}
.ny-pill .ny-led{height:26px}
.ny-x{appearance:none;border:0;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font:700 1.05rem var(--body);cursor:pointer}
.ny-pill .ny-x{width:30px;height:30px;font-size:.8rem}
.ny-show{position:fixed;inset:0;z-index:96;overflow:hidden;color:#fff;text-align:center;font-family:var(--display)}
.ny-show.light{pointer-events:none;opacity:.85}                                /* 遊戲中：只有煙火飄過，不擋操作 */
.ny-show canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.ny-show .bar{position:absolute;top:max(14px,env(safe-area-inset-top,0px));right:14px;display:flex;gap:8px}
.ny-show .cap{position:absolute;left:0;right:0;top:11%;margin:0;font-size:clamp(1.3rem,5vw,2.2rem);font-weight:900;letter-spacing:.2em;text-indent:.2em}
.ny-hi{position:absolute;left:0;right:0;top:min(55%,calc(86% - 206px));display:grid;justify-items:center;gap:16px;padding:0 16px;animation:ny-up .7s .5s both cubic-bezier(.2,1.5,.5,1)}
.ny-hi h2{margin:0;font-size:clamp(2.4rem,10vw,5rem);line-height:1.05;font-weight:900;letter-spacing:.12em;text-indent:.12em;color:#fff;text-shadow:0 4px 0 #c0263a,0 0 34px rgba(255,120,90,.75)}
.ny-hi div{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.ny-b{appearance:none;border:0;border-radius:999px;min-height:46px;padding:0 22px;font:700 1rem var(--body);cursor:pointer;background:#ffd23f;color:#3a1206}
.ny-b.alt{background:rgba(255,255,255,.16);color:#fff}
@media(max-height:480px){.ny-hi{top:auto;bottom:12px}.ny-hi h2{display:none}}                  /* 手機橫放：只留 2027 和按鈕 */
@keyframes ny-up{from{opacity:0;transform:translateY(30px) scale(.8)}}
/* 1/1 起招牌換成夜空金字 */
.ny .sign{background-image:radial-gradient(120% 90% at 85% 0,#5a2f86,transparent 60%),linear-gradient(135deg,#1c2a6b,#0e1540)!important}
.ny .xmas-hat,.ny .xmas-scene{display:none}
.ny .sign h1{color:#ffd23f}
.ny-scene{position:absolute;right:10px;bottom:0;width:min(40%,280px);height:calc(100% - 26px);pointer-events:none}
@media(max-width:560px){.ny-scene{left:50%;right:auto;width:240px;height:112px;transform:translateX(-50%)}}
.ny-spark{transform-box:fill-box;transform-origin:center;animation:ny-pop 2.6s infinite ease-out}
@keyframes ny-pop{0%{transform:scale(.1);opacity:0}25%{opacity:1}70%{transform:scale(1);opacity:1}100%{transform:scale(1.08);opacity:0}}
/* 新年籤 */
.ny-back{position:fixed;inset:0;z-index:94;display:grid;place-items:center;padding:16px;overflow:auto;background:rgba(20,6,10,.78)}
.ny-card{position:relative;width:min(380px,100%);border-radius:18px;padding:22px 20px 20px;display:grid;justify-items:center;gap:14px;background:#b3202c;color:#fff3d6;text-align:center;box-shadow:inset 0 0 0 3px #e9b84a,0 24px 60px rgba(0,0,0,.5)}
.ny-card h3{margin:0;font:900 1.5rem/1.2 var(--display);letter-spacing:.1em}
.ny-card p{margin:0;font-size:.95rem;line-height:1.6}
.ny-card>.ny-x{position:absolute;top:8px;right:8px}
.ny-tube{appearance:none;border:0;background:none;padding:0;cursor:pointer;border-radius:16px}
.ny-tube svg{display:block;width:190px;height:250px;overflow:visible}
.ny-tube.go .t{animation:ny-shake .16s 9 linear alternate}
.ny-tube .t{transform-origin:95px 230px}
.ny-tube .out{transition:transform .5s cubic-bezier(.2,1.6,.4,1)}.ny-tube.pop .out{transform:translateY(-44px)}
@keyframes ny-shake{from{transform:rotate(-7deg) translateY(2px)}to{transform:rotate(7deg) translateY(-6px)}}
.ny-slip{width:100%;border-radius:6px;padding:14px 14px 16px;background:#fff8e6;color:#3b1414;box-shadow:inset 0 0 0 2px #c5303c,inset 0 0 0 5px #fff8e6,inset 0 0 0 6px #c5303c;animation:ny-up .5s both cubic-bezier(.2,1.3,.5,1)}
.ny-slip .lv{display:flex;align-items:center;justify-content:space-between;padding:4px 8px 10px;border-bottom:1.5px solid #c5303c;font:900 1.05rem var(--display)}
.ny-slip .lv b{font-size:2rem;line-height:1;color:#c5303c;letter-spacing:.1em}
.ny-poem{height:190px;margin:14px auto 0;writing-mode:vertical-rl;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:15px;font:700 1.25rem/1.2 var(--display);letter-spacing:.12em}
.ny-luck{display:flex;align-items:center;gap:12px;width:100%;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.2);text-align:left}
.ny-luck img{width:48px;height:64px;object-fit:cover;border-radius:6px}
.ny-luck span{flex:1;font-size:.88rem}.ny-luck b{display:block;font-size:1.05rem}
@media (prefers-reduced-motion:reduce){.ny-hi,.ny-spark,.ny-slip,.ny-tube.go .t{animation:none}}
`;

/* ===== 七段顯示器數字 ===== */
const SEG = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];   // 上 左上 右上 中 左下 右下 下
const SEGP = ['M4 1h14l-3 4H7z', 'M2 3l4 4v11l-3 3-1-1z', 'M20 3l-4 4v11l3 3 1-1z', 'M4 21l3-2h8l3 2-3 2H7z', 'M2 22l1-1 3 3v11l-4 4z', 'M20 22l-1-1-3 3v11l4 4z', 'M7 37h8l3 4H4z'];
const led = s => [...String(s)].map(d => `<svg viewBox="0 0 22 42" aria-hidden="true">${SEGP.map((p, i) => `<path d="${p}" class="${SEG[d][i] === '1' ? 'on' : ''}"/>`).join('')}</svg>`).join('');
const two = n => String(n).padStart(2, '0');

/* ===== 聲音（程式合成）：倒數滴答、煙火、午夜的學校鐘聲 ===== */
let ac = null, out = null, mute = local.get('xmas.music') === 'off';   // 之前把音樂關掉的人，煙火也先靜音
const wake = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination); } ac.resume(); out.gain.value = mute ? 0 : .5; } catch (e) {} };
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);   // 瀏覽器規定要點過畫面才能出聲
const ready = () => ac && ac.state === 'running';
function tone(f, d, v, type = 'sine', t = 0, f2 = f) {
  if (!ready()) return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f2, s + d);
  g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(v, s + .012); g.gain.exponentialRampToValueAtTime(.0005, s + d);
  o.connect(g).connect(out); o.start(s); o.stop(s + d + .05);
}
function boom(v) {
  if (!ready()) return;
  const n = ac.sampleRate * .7 | 0, b = ac.createBuffer(1, n, ac.sampleRate), c = b.getChannelData(0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  f.type = 'lowpass'; f.frequency.value = rnd(500, 1100); g.gain.value = v; s.buffer = b; s.connect(f).connect(g).connect(out); s.start();
}
// 台灣學校的上下課鐘聲（西敏寺鐘聲，公版曲）：噹噹噹噹——
const bellNote = (f, t) => [1, 2, 2.76, 5.4].forEach((k, i) => tone(f * k, 2.6 / (i + 1), .3 / (i * 1.6 + 1), 'sine', t));
const schoolBell = () => [330, 262, 294, 196, 0, 196, 294, 330, 262].forEach((f, i) => f && bellNote(f * 2, i * .62));

/* ===== 像素煙火 ===== */
// 會炸出圖案的煙火：愛心、飯糰、布丁、小雞、星星、鈴鐺（字元對應顏色）
const PIC_C = { p: '#ff6f9f', h: '#ffd0de', w: '#ffffff', g: '#4fb866', y: '#ffd84a', c: '#c9793a', o: '#ff9a3c', k: '#7a4a28', r: '#ff5a5a' };
const PICS = [
  ['.pp.pp.', 'phppppp', 'ppppppp', '.ppppp.', '..ppp..', '...p...'],
  ['...ww...', '..wwww..', '.wwwwww.', '.wwwwww.', 'wwwggwww', 'wwwggwww', 'wwwggwww'],
  ['..cccc..', '.cccccc.', '.yyyyyy.', 'yyyyyyyy', 'yyyyyyyy', 'yyyyyyyy'],
  ['...yy...', '.yyyyyy.', 'yyyyyyyy', 'ykyyyyky', 'yyyooyyy', 'yyyyyyyy', '.yyyyyy.', '..o..o..'],
  ['...y...', '...y...', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', '.y...y.'],
  ['...o...', '..yyy..', '.yyyyy.', '.yyyyy.', '.yyyyy.', 'yyyyyyy', '...r...']
];
// 坐在屋頂欄杆上看煙火的寵物背影：小雞、貓、兔子、熊、青蛙
const FANS = [
  ['....#....', '...###...', '.#######.', '#########', '#########', '#########', '.#######.'],
  ['.#.....#.', '.##...##.', '.#######.', '#########', '#########', '#########', '.#######.'],
  ['..#...#..', '..#...#..', '..#...#..', '.#######.', '#########', '#########', '.#######.'],
  ['##.....##', '##.###.##', '.#######.', '#########', '#########', '#########', '.#######.'],
  ['.##...##.', '.##...##.', '#########', '#########', '#########', '#########', '.#######.']
];
const FAN_C = [['#f2c53d', '#b98a1f'], ['#f09a45', '#b56a24'], ['#f1f1fb', '#a9abc9'], ['#8a6a58', '#5a4338'], ['#83cf52', '#4c8f33']];   // 身體、陰影
let show = null;                                                   // 目前的表演；同時只有一場

function openShow(light) {
  closeShow();
  const el = document.createElement('div'); el.className = 'ny-show' + (light ? ' light' : '');
  el.innerHTML = light ? '<canvas></canvas>' : `<canvas></canvas><canvas></canvas><p class="cap">2026 最後</p>
    <div class="bar"><button class="ny-x" data-a="mute" type="button"></button><button class="ny-x" data-a="close" type="button" aria-label="關閉">✕</button></div>`;
  document.body.append(el);
  if (!light) { el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '跨年倒數'); document.body.classList.add('ny-on'); }
  const cs = el.querySelectorAll('canvas'), cv = cs[cs.length - 1];
  show = { el, light, cv, g: cv.getContext('2d'), sky: light ? null : cs[0], ps: [], word: [], rockets: [], t0: 0, next: 0, last: performance.now(), raf: 0, n: -1, hop: 0 };
  resize(); paintMute();
  el.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') { skipped = true; closeShow(); }
    if (a === 'mute') { mute = !mute; wake(); paintMute(); }
    if (a === 'again') { closeShow(); celebrate(false); }
    if (a === 'luck') { closeShow(); openLuck(); }
  };
  show.raf = requestAnimationFrame(frame);
  return show;
}
function closeShow() {
  if (!show) return;
  cancelAnimationFrame(show.raf); show.el.remove(); show = null; document.body.classList.remove('ny-on');
  if (ready()) { out.gain.setTargetAtTime(0, ac.currentTime, .1); setTimeout(() => { if (!show) wake(); }, 3000); }   // 鐘聲淡出
}
function paintMute() { const b = show && show.el.querySelector('[data-a=mute]'); if (b) { b.textContent = mute ? '🔇' : '🔊'; b.setAttribute('aria-label', mute ? '打開聲音' : '關掉聲音'); } }
function resize() {
  if (!show) return;
  const W = show.W = Math.ceil(innerWidth / PX), H = show.H = Math.ceil(innerHeight / PX);
  show.cv.width = W; show.cv.height = H;
  if (show.sky) { show.sky.width = W; show.sky.height = H; paintSky(); }
  if (show.text) setWord(show.text);
}
addEventListener('resize', resize);

// 夜空＋校舍屋頂＋坐在屋頂上的寵物
function paintSky(flash = 0) {
  const { sky, W, H } = show, g = sky.getContext('2d'), rows = ['#070a20', '#0b1030', '#111843', '#1a2156', '#282a68', '#3b3277', '#54397f'];
  rows.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, H * i / rows.length | 0, W, H); });
  for (let i = 1; i < rows.length; i++) { g.fillStyle = rows[i]; const y = H * i / rows.length | 0; for (let x = 0; x < W; x++) { if (x % 2) g.fillRect(x, y - 1, 1, 1); if (x % 4 === 0) g.fillRect(x, y - 3, 1, 1); } }   // 像素漸層
  g.fillStyle = '#dfe6ff'; for (let i = 0; i < W * H / 420; i++) { const a = i * 7919 % W, b = (i * i * 31 + i * 53) % (H * .7 | 0); g.globalAlpha = .3 + (i % 5) / 8; g.fillRect(a, b, 1, 1); } g.globalAlpha = 1;
  const base = H * .86 | 0, dark = flash ? '#1d1a4a' : '#0d0f2b';
  for (let x = 0, i = 0; x < W; i++) {                              // 遠處的公寓：窗燈＋屋頂水塔
    const w = 16 + i * 37 % 18, h = 8 + i * 53 % 20; g.fillStyle = '#1b1d4d'; g.fillRect(x, base - h, w, H);
    if (i % 2) { g.fillRect(x + 4, base - h - 6, 6, 5); g.fillRect(x + 4, base - h - 1, 1, 1); g.fillRect(x + 9, base - h - 1, 1, 1); }
    for (let a = 2; a < w - 3; a += 4) for (let b = 3; b < h; b += 5) if ((a * 7 + b * 3 + i) % 5 < 2) { g.fillStyle = '#ffcf6b'; g.globalAlpha = .75; g.fillRect(x + a, base - h + b, 2, 2); g.globalAlpha = 1; }
    x += w + 1;
  }
  g.fillStyle = dark; g.fillRect(0, base, W, H); g.fillStyle = '#3a3f86'; g.fillRect(0, base, W, 1);   // 近處：校舍屋頂和欄杆
  g.fillStyle = dark; for (let x = 0; x < W; x += 6) g.fillRect(x, base - 4, 1, 4); g.fillRect(0, base - 5, W, 1);
  for (let y = base + 6; y < H; y += 9) for (let x = 5; x < W; x += 12) { g.fillStyle = (x * 3 + y) % 7 < 2 ? '#ffdc8a' : '#181b45'; g.fillRect(x, y, 6, 4); }
  FANS.forEach((f, i) => {
    const x = W / 2 + (i - 2) * Math.min(24, W / 6) - 4 | 0, y = base - 5 - f.length - (show.hop && (i + show.hop) % 2 ? 2 : 0);
    f.forEach((r, j) => [...r].forEach((c, k) => { if (c === '#') { g.fillStyle = FAN_C[i][j > f.length - 3 || k > 6 ? 1 : 0]; g.fillRect(x + k, y + j, 1, 1); } }));
  });
}
// 把字變成一堆像素點，飛過去排好
const oc = document.createElement('canvas');
function dots(text, maxW, maxH) {
  const g = oc.getContext('2d', { willReadFrequently: true }); let s = maxH * 1.25 | 0; const font = () => `600 ${s}px Fredoka, "Chiron GoRound TC", sans-serif`;
  g.font = font(); const w = g.measureText(text).width; if (w > maxW) s = s * maxW / w | 0;
  oc.width = maxW + 8; oc.height = s * 1.3 | 0; g.font = font(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, oc.width / 2, oc.height / 2);
  const d = g.getImageData(0, 0, oc.width, oc.height).data, list = [];
  for (let y = 0; y < oc.height; y += 2) for (let x = 0; x < oc.width; x += 2) if (d[(y * oc.width + x) * 4 + 3] > 120) list.push([x - oc.width / 2, y - oc.height / 2]);
  return list;
}
function setWord(text) {
  const { W, H } = show, big = text.length < 3, list = dots(text, W * .86 | 0, big ? H * .52 | 0 : Math.min(H * .3, 90) | 0), cy = big ? H * .47 : H * .36, old = show.word;
  show.text = text;
  for (let i = list.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; }
  show.word = list.map(([x, y], i) => { const p = old[i] || { x: rnd(0, W), y: rnd(0, H), c: pick(COLORS) }; return { x: p.x, y: p.y, c: big ? pick(COLORS) : (y < 0 ? '#ffe680' : '#ffbf3a'), tx: Math.round(W / 2 + x), ty: Math.round(cy + y), k: rnd(9, 17) }; });
}
function scatter() { for (const p of show.word) { const a = rnd(0, 6.283), v = rnd(30, 170); show.ps.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: p.c, t: rnd(.8, 1.9), s: 2, g: 34 }); } show.word = []; show.text = ''; }
function launch(x = rnd(.1, .9)) { const { W, H } = show; show.rockets.push({ x: W * x, y: H * .86, vy: -rnd(1.05, 1.35) * H, ty: H * rnd(.1, .42), c: pick(COLORS) }); tone(500, .5, .035, 'sine', 0, 1500); }
function burst(x, y, c) {
  const { ps, W } = show, k = Math.random(), sz = Math.max(.6, Math.min(1.3, W / 240));
  boom(rnd(.25, .5)); show.flash = 3; show.hop++;
  if (k < .34 && !show.light) {                                             // 圖案煙火（遊戲中不放，免得擋畫面）
    const pic = pick(PICS), z = 4.6 * sz, w = pic[0].length, h = pic.length;
    pic.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '.') return; for (let n = 0; n < 4; n++) { const tx = (i - (w - 1) / 2 + n % 2 * .5) * z, ty = (j - (h - 1) / 2 + (n >> 1) * .5) * z; ps.push({ x, y, vx: tx * 3.3, vy: ty * 3.3, c: PIC_C[ch], t: rnd(1.6, 2.1), s: 2, g: 5, d: 3.3 }); } }));
  } else if (k < .62) {                                             // 圓球：外圈＋內圈兩色
    const c2 = pick(COLORS); for (const [n, v, col] of [[42, 88, c], [22, 46, c2]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; ps.push({ x, y, vx: Math.cos(a) * v * sz, vy: Math.sin(a) * v * sz, c: col, t: rnd(1, 1.5), s: 2, g: 20, d: 1.6 }); }
  } else if (k < .85) {                                             // 滿天星：亂數＋閃爍
    for (let i = 0; i < 90; i++) { const a = rnd(0, 6.283), v = Math.sqrt(Math.random()) * 105 * sz; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: i % 4 ? c : '#fff', t: rnd(.9, 1.7), s: i % 3 ? 1 : 2, g: 26, d: 1.7, tw: 1 }); }
  } else for (let i = 0; i < 70; i++) { const a = rnd(0, 6.283), v = rnd(30, 80) * sz; ps.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, c: i % 3 ? '#ffc94d' : '#ffeeb0', t: rnd(1.8, 2.7), s: 1, g: 42, d: 1.5 }); }   // 金色垂柳
}
function frame(ts) {
  if (!show) return;
  const s = show, { g, W, H } = s, dt = Math.min(.05, (ts - s.last) / 1000); s.last = ts;
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${1 - .0009 ** dt})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';   // 殘影拖尾
  if (s.t0) {                                                       // 午夜之後：一直放到 SHOW 秒，最後 3 秒連發
    const e = (ts - s.t0) / 1000;
    if (e < SHOW && ts >= s.next) { launch(); if (e > SHOW - 3 || e < 1) launch(); s.next = ts + (e > SHOW - 3 ? 130 : rnd(260, 620)); }
    if (e > 1.1 && !s.text && !s.light) setWord('2027');
    if (s.light && e > SHOW + 3) return closeShow();
  }
  for (const r of s.rockets) { r.y += r.vy * dt; r.vy += H * .55 * dt; g.fillStyle = '#fff3c4'; g.fillRect(r.x | 0, r.y | 0, 1, 3); g.fillStyle = r.c; g.fillRect(r.x | 0, (r.y | 0) + 3, 1, 2); if (r.y <= r.ty || r.vy > -8) { r.done = 1; burst(r.x, r.y, r.c); } }
  s.rockets = s.rockets.filter(r => !r.done);
  for (const p of s.ps) { p.t -= dt; const k = Math.exp(-(p.d || 1.2) * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t < .45 && Math.random() < .5 || p.tw && Math.random() < .3) continue; g.fillStyle = p.c; g.fillRect(p.x | 0, p.y | 0, p.s, p.s); }
  s.ps = s.ps.filter(p => p.t > 0);
  if (s.t0) { g.fillStyle = '#0b1030'; for (const p of s.word) g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 4, 4); }   // 2027 的深色外框，煙火再多也看得清楚
  for (const p of s.word) { const k = 1 - Math.exp(-p.k * dt); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; g.fillStyle = s.t0 && Math.random() < .025 ? '#fff' : p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
  if (s.sky && s.flash) { s.flash--; if (s.flash === 2 || !s.flash) paintSky(s.flash); }   // 炸開時屋頂被照亮、寵物跳一下
  s.raf = requestAnimationFrame(frame);
}
function count(n) {                                                 // 全螢幕倒數的每一秒
  if (!show) openShow(false);
  if (show.n === n) return; show.n = n;
  if (calm) { show.el.querySelector('.cap').textContent = `2026 最後 ${n} 秒`; return; }
  show.el.querySelector('.cap').textContent = '2026 最後'; setWord(String(n)); tone(n <= 3 ? 1175 : 880, .16, .22, 'triangle');
}
function celebrate(light) {
  if (!show || show.light !== light) openShow(light);
  const s = show; s.t0 = performance.now(); s.next = s.t0 + 250;
  if (s.word.length) scatter(); boom(.6); if (!light) schoolBell();
  if (light) { if (calm) closeShow(); return; }
  s.el.querySelector('.cap').remove();
  s.el.insertAdjacentHTML('beforeend', `<div class="ny-hi"><h2>新年快樂</h2><div><button class="ny-b" data-a="luck" type="button">🧧 抽新年籤</button><button class="ny-b alt" data-a="again" type="button">再放一次</button><button class="ny-b alt" data-a="close" type="button">回大廳</button></div></div>`);
  if (calm) { cancelAnimationFrame(s.raf); s.g.clearRect(0, 0, s.W, s.H); setWord('2027'); for (const p of s.word) { s.g.fillStyle = p.c; s.g.fillRect(p.tx | 0, p.ty | 0, 2, 2); } }   // 減少動態：只顯示靜態畫面
}

/* ===== 新年籤：一天一次，結果記在這台裝置 ===== */
const LUCK = [
  ['大吉', 'tugwar', '拔河比賽', ['繩子一抓就贏定', '全班跟你同一心', '新年做事有人挺', '輕輕一拉過中線']],
  ['大吉', 'lantern', '平溪放天燈', ['天燈寫下小心願', '慢慢飛到雲上面', '今年想的都會到', '記得抬頭看一眼']],
  ['大吉', 'ninegrid', '夜市九宮格', ['九格一球一球進', '好運排成一直線', '老師點頭同學笑', '加班通通不出現']],
  ['中吉', 'shrimp', '釣蝦場', ['浮標動了先別急', '等牠咬穩再拉起', '耐心的人有蝦吃', '年終也會跟著你']],
  ['中吉', 'bento', '便當裝好裝滿', ['一格一格慢慢裝', '菜色剛好不會滿', '今年錢包也一樣', '裝好裝滿不漏光']],
  ['中吉', 'relay', '大隊接力', ['棒子穩穩交出去', '不用一個人跑完', '找對隊友跑得快', '終點有人等你來']],
  ['中吉', 'claw', '夜市夾娃娃', ['爪子晃晃別心慌', '再試一次夾得上', '想要的東西會來', '口袋先留個地方']],
  ['小吉', 'goldfish', '夜市撈金魚', ['紙網輕輕貼水面', '動作放慢不會破', '急事緩辦就順手', '小魚自己游過來']],
  ['小吉', 'boba', '珍珠接接樂', ['珍珠沉底要攪拌', '甜度冰塊自己選', '日子剛好三分甜', '少熬夜就更圓滿']],
  ['小吉', 'bread', '福利社搶麵包', ['下課鐘響往前衝', '最後一個你搶到', '今年手腳特別快', '限量優惠跑不掉']],
  ['吉', 'mole', '草皮打地鼠', ['煩惱探頭敲一下', '敲完又有新的來', '別怕一隻接一隻', '每敲一下都加分']],
  ['吉', 'squat', '蘿蔔蹲', ['蘿蔔蹲完換你蹲', '聽清楚了再行動', '話聽一半容易錯', '多問一句就成功']]
];
const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'], LUCK_KEY = 'ny2027.luck';
const drawn = () => { try { const d = JSON.parse(local.get(LUCK_KEY)); return d && d.day === today() ? d.i : -1; } catch (e) { return -1; } };
const TUBE = `<svg viewBox="0 0 190 250" aria-hidden="true"><ellipse cx="95" cy="238" rx="62" ry="8" fill="#6d0f1a"/><g class="t">
  ${[[58, -11], [72, -6], [118, 6], [132, 12], [84, -2], [106, 3]].map(([x, r]) => `<g transform="rotate(${r} ${x} 200)"><rect x="${x - 5}" y="52" width="10" height="120" rx="3" fill="#f0cf8d"/><rect x="${x - 5}" y="52" width="10" height="16" rx="3" fill="#d8343f"/></g>`).join('')}
  <g class="out"><rect x="89" y="44" width="12" height="130" rx="3" fill="#ffe3a6"/><rect x="89" y="44" width="12" height="20" rx="3" fill="#d8343f"/></g>
  <path d="M42 104h106l-8 130q-45 10-90 0z" fill="#c98a3d"/><path d="M42 104h24l-4 134-12-4z" fill="#e2ab5e"/><path d="M128 104h20l-8 130-14 3z" fill="#a66b28"/><ellipse cx="95" cy="104" rx="53" ry="9" fill="#7a4a18"/><path d="M42 104a53 9 0 0 0 106 0l-1 9a52 9 0 0 1-104 0z" fill="#e9b84a"/><path d="M48 214q47 11 94 0l-1 9q-46 10-92 0z" fill="#e9b84a"/>
  <rect x="72" y="128" width="46" height="74" rx="4" fill="#d8343f" stroke="#ffd98a" stroke-width="3"/><text x="95" y="160" text-anchor="middle" font-family="Chiron GoRound TC,Noto Sans TC,sans-serif" font-weight="900" font-size="26" fill="#fff3d6">新</text><text x="95" y="191" text-anchor="middle" font-family="Chiron GoRound TC,Noto Sans TC,sans-serif" font-weight="900" font-size="26" fill="#fff3d6">年</text></g></svg>`;
let back = null, luckFrom = null;
function closeLuck() { if (back) { back.remove(); back = null; luckFrom?.focus?.(); } }
function openLuck() {
  closeLuck(); luckFrom = document.activeElement; wake();
  back = document.createElement('div'); back.className = 'ny-back';
  back.innerHTML = '<div class="ny-card" role="dialog" aria-label="新年籤"></div>'; document.body.append(back);
  back.onclick = e => { if (e.target === back || e.target.closest('[data-a=close]')) closeLuck(); };
  const card = back.firstChild, i = drawn(); if (i >= 0) return slip(card, i);
  card.innerHTML = `<button class="ny-x" data-a="close" type="button" aria-label="關閉">✕</button><h3>新年籤</h3><p>想一件今年想做到的事，再點籤筒。</p><button class="ny-tube" type="button" aria-label="搖籤筒，抽一支籤">${TUBE}</button><p>一天可以抽一次，1/7 前都能來抽。</p>`;
  const tube = card.querySelector('.ny-tube'); tube.focus();
  tube.onclick = () => {
    if (tube.classList.contains('go')) return;
    const r = Math.random() * LUCK.length | 0; local.set(LUCK_KEY, JSON.stringify({ day: today(), i: r }));
    tube.classList.add('go'); for (let k = 0; k < 14; k++) tone(rnd(1500, 2600), .04, .1, 'triangle', k * .1);   // 竹籤碰撞聲
    setTimeout(() => { tube.classList.add('pop'); tone(660, .3, .2, 'triangle'); }, calm ? 0 : 1450);
    setTimeout(() => { if (back) { slip(card, r); [523, 659, 784].forEach((f, k) => tone(f, .5, .16, 'triangle', k * .09)); } }, calm ? 300 : 2250);
  };
}
function slip(card, i) {
  const [lv, id, name, poem] = LUCK[i];
  card.innerHTML = `<button class="ny-x" data-a="close" type="button" aria-label="關閉">✕</button><h3>新年籤</h3>
    <div class="ny-slip"><div class="lv"><span>第${CN[i]}籤</span><b>${lv}</b></div><div class="ny-poem">${poem.map(l => `<span>${l}</span>`).join('')}</div></div>
    <div class="ny-luck"><img src="thumbs/${id}.jpg" alt=""><span>今日開運遊戲<b>${name}</b></span><button class="ny-b" type="button">去玩</button></div><p>明天可以再抽一次</p>`;
  const go = card.querySelector('.ny-b'); go.onclick = () => { closeLuck(); location.hash = '#' + id; }; go.focus();
}
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (back) closeLuck(); else if (show && !show.light) { skipped = true; closeShow(); } });

/* ===== 主流程：每 0.2 秒看一次現在幾點 ===== */
const SCENE = `<svg class="ny-scene" viewBox="0 0 280 170" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  ${[[70, 48, 34, '#ffd23f', 0], [196, 38, 40, '#ff6f8b', .9], [134, 74, 26, '#6cd3ff', 1.7]].map(([x, y, r, c, d]) => `<g class="ny-spark" style="animation-delay:${d}s" stroke="${c}" stroke-width="4" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, f = n => (n).toFixed(1); return `<path d="M${f(x + Math.cos(a) * r * .45)} ${f(y + Math.sin(a) * r * .45)}L${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}"/>`; }).join('')}<circle cx="${x}" cy="${y}" r="3" fill="${c}" stroke="none"/></g>`).join('')}
  <path d="M0 170v-34h40v-12h30v12h34v34z" fill="#2a3678"/><path d="M184 170v-40h36v-10h26v10h34v40z" fill="#2a3678"/>
  <path d="M104 170V96l38-22 38 22v74z" fill="#35439a"/><path d="M142 74l38 22v74h-38z" fill="#2c3887"/><path d="M96 98l46-28 46 28-5 7-41-25-41 25z" fill="#ffd23f"/>
  <circle cx="142" cy="116" r="17" fill="#fff8e6" stroke="#ffd23f" stroke-width="4"/><path d="M142 116V103M142 116v-8" stroke="#c0263a" stroke-width="4" stroke-linecap="round"/>
  ${[10, 26, 50, 78, 196, 226, 252].map((x, i) => `<rect x="${x}" y="${146 - i % 2 * 4}" width="9" height="12" fill="${i % 3 ? '#ffdf8f' : '#4a58b4'}"/>`).join('')}<rect x="131" y="144" width="22" height="26" fill="#ffdf8f"/></svg>`;
let clock = null, pill = null, skipped = false, fired = false, state = '', bellText = '';
const playing = () => document.body.classList.contains('playing'), inPet = () => location.hash === '#pet';
function setState(st) {                                             // before（12/31 前）／ eve（最後 24 小時）／ new（1/1–1/7）／ over
  if (st === state) return; state = st;
  const root = document.documentElement, sign = document.querySelector('.sign'), bell = sign.querySelector('.bell'), day1 = st === 'new' && now() < NY + DAY;
  root.classList.toggle('ny', day1); sign.querySelector('.ny-scene')?.remove(); if (day1) sign.insertAdjacentHTML('beforeend', SCENE);
  bellText = bellText || bell.textContent; bell.textContent = st === 'eve' ? '噹——噹——今晚一起跨年！' : day1 ? '噹——噹——2027 新年快樂！' : bellText;
  clock.hidden = st !== 'eve' && st !== 'new'; clock.dataset.s = '';
  document.getElementById('ny-luck').hidden = st !== 'new';
}
function tick() {
  const left = NY - now(), sec = Math.ceil(left / 1000);
  setState(left > DAY ? 'before' : left > 0 ? 'eve' : now() < END ? 'new' : 'over');
  if (state === 'eve') {
    if (clock.dataset.s !== String(sec)) { clock.dataset.s = sec; const h = sec / 3600 | 0, m = sec / 60 % 60 | 0, s = sec % 60;
      clock.innerHTML = `<span>距離 2027 還有</span><span class="ny-led" role="timer">${led(two(h))}<small>時</small>${led(two(m))}<small>分</small>${led(two(s))}<small>秒</small></span>`; }
    fired = false; if (sec > BIG) skipped = false;
    if (sec <= BIG && !skipped) {
      if (playing()) {                                              // 正在玩遊戲：只在上面放小倒數，不擋畫面（寵物頁的螢幕自己會倒數）
        if (show) closeShow();
        if (!inPet()) { if (!pill) { pill = document.createElement('div'); pill.className = 'ny-pill'; document.body.append(pill); pill.onclick = e => { if (e.target.closest('button')) { skipped = true; pill.remove(); pill = null; } }; }
          pill.innerHTML = `跨年倒數 <span class="ny-led">${led(two(sec))}</span><button class="ny-x" type="button" aria-label="關閉">✕</button>`; }
      } else count(sec);
    }
  } else if (state === 'new') {
    if (!clock.dataset.s) { clock.dataset.s = 'new'; clock.innerHTML = `<span class="ny-led">${led(2027)}</span><span>新年快樂！點我再放一次煙火</span>`; }
    if (!fired) { fired = true;
      const live = left > -20000, first = now() < NY + 3 * DAY && !local.get('ny2027.seen');   // 沒跟到倒數的人：1/1–1/3 第一次打開大廳也放一次
      if (live && !skipped) { if (!inPet()) celebrate(playing()); local.set('ny2027.seen', '1'); }
      else if (!live && first && !playing()) { celebrate(false); local.set('ny2027.seen', '1'); }
    }
  }
  if (pill && (state !== 'eve' || !playing())) { pill.remove(); pill = null; }
}
if (now() < END) addEventListener('DOMContentLoaded', () => {
  document.head.insertAdjacentHTML('beforeend', `<style>${CSS}</style>`);
  const sign = document.querySelector('.sign'); if (!sign) return;
  clock = document.createElement('button'); clock.type = 'button'; clock.className = 'ny-clock'; clock.hidden = true; sign.after(clock);
  clock.onclick = () => { if (state === 'new') celebrate(false); };
  sign.querySelector('.sign-actions').insertAdjacentHTML('beforeend', '<button class="random alt" id="ny-luck" type="button" hidden>🧧 抽新年籤</button>');
  document.getElementById('ny-luck').onclick = openLuck;
  document.fonts?.load('600 40px Fredoka', '0123456789');            // 倒數數字的字型先載好
  tick(); setInterval(tick, 200);
});
window.NY2027 = { luck: openLuck, reset() { closeShow(); closeLuck(); fired = skipped = false; state = ''; if (clock) tick(); } };   // 預覽／測試用：改完 SKEW 後呼叫 reset()
}
