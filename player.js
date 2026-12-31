// 校園升級之路：學生等級（轉學生→校園傳說）、每日任務、集章、徽章、週獎勵。
// 只靠遊戲回報的分數（arcade:score）判斷，遊戲本身不用改。資料存在 players/{uid}，匿名 uid 由 leaderboard.js 建立。
import { authUid, loadPlayer, savePlayer, submitWeekly, setPop, getSettle, createSettle, dayKey, weekKey, isMock } from './leaderboard.js';

/* ---------- 數值（[PLACEHOLDER] 上線後依後台 plays 再調） ---------- */
const XP = { play: 5, playCap: 50, easy: 30, mid: 50, special: 80, clear: 50, champ: 300, pop: 200 };
const CLAIM_CAP = 1200;                                     // 一次領週獎勵的上限，配合 Firestore 規則的單次增加上限
// 有固定分數級距的遊戲才進「門檻任務」：[普通, 挑戰]；每天乘上 0.8～1.2 的隨機倍率
// 格式：遊戲id: [普通門檻, 挑戰門檻]，單位跟該遊戲的成績一樣
//   普通 → 中等任務「○○ 拿到 X」用；挑戰 → 指定任務「今日挑戰」用
export const GOALS = {
  chicken:  [800, 2500],     // 夜市炸雞排（元）
  hop:      [30, 80],        // 粉筆跳格子（格）
  takoyaki: [300, 800],      // 夜市章魚燒（分）
  bigfish:  [500, 5000],     // 夜市大魚吃小魚（分）
  survivor: [800, 2500],     // 夜市小兵倖存者（分）
  dance:    [8000, 20000],   // 夜市跳舞機（分）
  pushcart: [600, 2000],     // 夜市攤車推推樂（分）
  hoop:     [40, 100],       // 夜市投籃機（分）
  tower:    [12, 30],        // 疊疊塔（層）　← 猜的，上線後再調
  plane:    [8, 25],         // 筆記本紙飛機（枝）← 猜的，上線後再調
  snack:    [1500, 4000],    // 夜市小吃合成（分）← 猜的，上線後再調
  idiom:    [3000, 5000],    // 成語猜一猜（分）：普通＝4 次內猜中、挑戰＝2 次內
  lunch:    [800, 2000],     // 營養午餐打菜（分）← 猜的，上線後再調
  dodgeball: [300, 1000],    // 下課躲避球（分）← 猜的，上線後再調
  jumprope: [30, 80],        // 跳繩大會（下）← 猜的，上線後再調
  chalkmath: [600, 1500],    // 黑板速算（分）← 猜的，上線後再調
  mutou:    [300, 1200],     // 一二三木頭人（分）← 猜的，上線後再調
  bread:    [600, 1800],     // 福利社搶麵包（分）← 猜的，上線後再調
  note:     [800, 2500],     // 傳紙條（分）← 猜的，上線後再調
  icecream: [500, 1500],     // 土耳其冰淇淋（分）← 猜的，上線後再調
  sweep:    [400, 1200],     // 掃地大作戰（分）← 猜的，上線後再調
  drinksort: [600, 1800],   // 手搖飲分層（分）← 猜的，上線後再調
  pencilcase: [500, 1500],  // 鉛筆盒大塞車（分）← 猜的，上線後再調
  dismissal: [1000, 3000],  // 放學路隊（分）← 猜的，上線後再調
  stalls: [400, 800],       // 夜市攤位規劃（分）← 猜的，上線後再調
  groups: [500, 900],       // 四個一組（分）← 猜的，上線後再調
  ninegrid: [300, 900],     // 夜市九宮格（分）← 猜的，上線後再調
  eraser: [300, 900],       // 擦膠大戰（分）← 猜的，上線後再調
  freezetag: [400, 1200],   // 閃電布丁（分）← 猜的，上線後再調
  spintop: [300, 900],      // 戰鬥陀螺（分）← 猜的，上線後再調
  shrimp: [300, 800],       // 釣蝦場（分）← 猜的，上線後再調
  bento: [800, 2500],      // 便當裝好裝滿（分）← 猜的，上線後再調
  tugwar: [400, 1200],     // 拔河比賽（分）← 猜的，上線後再調
  spotdiff: [600, 1800],   // 教室找不同（分）← 猜的，上線後再調
  squat: [800, 2500],      // 蘿蔔蹲（分）← 猜的，上線後再調
  lantern: [400, 1200],    // 平溪放天燈（分）← 猜的，上線後再調
  pickred: [50, 90],       // 撿紅點（分）← 猜的，上線後再調
  banqi: [100, 450],       // 暗棋（分）← 猜的，上線後再調
  relay: [600, 1100],      // 大隊接力（分）← 猜的，上線後再調
  bumper: [500, 1500],     // 夜市碰碰車（分）← 猜的，上線後再調
  tanghulu: [400, 1200]    // 夜市糖葫蘆（分）← 猜的，上線後再調
};
const needOf = lv => 100 + 20 * lv;                          // 從 lv 升到 lv+1 需要的夜市券
export function levelOf(xp) {
  let lv = 1, rest = Math.max(0, xp | 0);
  while (rest >= needOf(lv)) { rest -= needOf(lv); lv++; }
  return { lv, cur: rest, need: needOf(lv) };
}
export const TITLES = [[1, '轉學生'], [5, '值日生'], [10, '小組長'], [15, '風紀股長'], [20, '班長'], [30, '模範生'], [40, '學生會長'], [50, '校園傳說']];
export const UNLOCKS = { 5: '名字變粉筆紅', 10: '頭像換鉛筆框', 15: '名字變黑板綠', 20: '名字變獎狀金', 30: '頭像換星星貼紙框', 40: '頭像換校徽框', 50: '名字發光' };
export function look(lv) {                                   // 稱號、名字顏色、頭像框都由等級算出來，不另外存
  const title = [...TITLES].reverse().find(([l]) => lv >= l)[1];
  const color = lv >= 20 ? 'gold' : lv >= 15 ? 'green' : lv >= 5 ? 'red' : '';
  const frame = lv >= 40 ? 'crest' : lv >= 30 ? 'sticker' : lv >= 10 ? 'pencil' : '';
  return { title, color, frame, glow: lv >= 50 };
}
export const BADGES = [
  { id: 'newbie', icon: '🎫', name: '新手上路', cond: '完成第一個每日任務' },
  { id: 'nonstop', icon: '🏮', name: '不打烊', cond: '連續 7 天全清每日任務' },
  { id: 'allgames', icon: '🎪', name: '夜市全制霸', cond: '每一款遊戲都玩過' },
  { id: 'hundred', icon: '💯', name: '百場老手', cond: '累計玩 100 局' },
  { id: 'champ', icon: '🏆', name: '週冠軍', cond: '任一款拿過週榜第 1 名' },
  { id: 'pop', icon: '👑', name: '人氣王', cond: '拿過人氣王總榜前 3 名' },
  { id: 'goldchicken', icon: '🍗', name: '金黃雞排師', cond: '夜市炸雞排 5,000 以上', game: 'chicken', score: 5000 },
  { id: 'poolking', icon: '🐟', name: '池王', cond: '夜市大魚吃小魚 20,000 分以上', game: 'bigfish', score: 20000 },
  { id: 'tako', icon: '🐙', name: '章魚燒職人', cond: '夜市章魚燒 1,500 分以上', game: 'takoyaki', score: 1500 },
  { id: 'ratking', icon: '⚔️', name: '打倒老鼠王', cond: '夜市小兵倖存者 3,000 分以上', game: 'survivor', score: 3000 }
];
export const badgeIcon = id => BADGES.find(b => b.id === id)?.icon || '';

const isAsc = b => b.startsWith('mines-');
const better = (b, x, y) => (isAsc(b) ? x < y : x > y);
const reach = (b, s, goal) => (isAsc(b) ? s <= goal : s >= goal);
const gameOf = b => (b.startsWith('mines-') ? 'mines' : b);
const shiftDay = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/* ---------- 以日期為種子的亂數：全站同一天抽到同一組任務 ---------- */
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (const c of seed) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const nice = v => { const m = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); return Math.max(1, Math.round(v / m) * m); };   // 留兩位有效數字

let games = {}, boards = [], fmt = (b, v) => `${v}`;
const catOf = id => games[id]?.cat;

export function tasksFor(date) {
  const r = rng('tasks:' + date), pick = a => a[Math.floor(r() * a.length)];
  // 當天才上架的新遊戲隔天才進任務，免得 00:02 一上架，當天的任務整個重抽
  const pool = Object.keys(GOALS).filter(id => games[id] && !(games[id].since >= date));
  const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5);
  const ch = pool[day % pool.length];                        // 指定任務依日期輪流，每款都會輪到
  const goal = (id, i) => nice(GOALS[id][i] * (0.8 + 0.4 * r()));
  const cats = [...new Set(Object.values(games).map(g => g.cat))];
  const easy = pick([
    { id: 'play2', text: '今天玩任意 2 款遊戲', need: 2, val: d => d.games.length },
    { id: 'plays3', text: '今天玩 3 局', need: 3, val: d => d.plays },
    ...cats.map(c => ({ id: 'cat:' + c, text: `今天玩 1 款${c}遊戲`, need: 1, val: d => d.games.filter(g => catOf(g) === c).length }))
  ]);
  const others = pool.filter(id => id !== ch), g2 = pick(others), g2goal = goal(g2, 0);
  const mid = pick([
    { id: 'goal:' + g2, text: `${games[g2].title} 拿到 ${fmt(g2, g2goal)}`, game: g2, goal: g2goal },
    { id: 'goal:' + g2, text: `${games[g2].title} 拿到 ${fmt(g2, g2goal)}`, game: g2, goal: g2goal },
    { id: 'cats3', text: '今天玩 3 種不同類型', need: 3, val: d => new Set(d.games.map(catOf)).size },
    { id: 'record', text: '打破自己任一款的歷史排行最佳紀錄' }
  ]);
  const chGoal = goal(ch, 1);
  const special = { id: 'ch:' + ch, text: `今日挑戰：${games[ch].title} 拿到 ${fmt(ch, chGoal)}`, game: ch, goal: chGoal };
  return [{ ...easy, kind: 'easy', xp: XP.easy }, { ...mid, kind: 'mid', xp: XP.mid }, { ...special, kind: 'special', xp: XP.special }];
}

/* ---------- 玩家資料 ---------- */
let uid = null, p = null;
const subs = new Set();
const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.warn(e); } });
export const subscribe = f => (subs.add(f), () => subs.delete(f));

function blank() {
  return { name: '', xp: 0, weekXp: { week: '', xp: 0 }, weekBest: { week: '', s: {} }, best: {}, played: [], plays: 0,
    badges: [], badge: '', daily: { date: '', done: [], games: [], plays: 0, playXp: 0, top: {}, cleared: false },
    streak: { last: '', days: 0 }, stamps: 0, stampDays: [], claimedWeeks: [], crownWeek: '', device: '' };
}
function normalize(x) {
  const b = blank(), o = { ...b, ...x };
  for (const k of ['weekXp', 'weekBest', 'daily', 'streak']) o[k] = { ...b[k], ...(x[k] || {}) };
  return o;
}
const ls = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const LOCAL_BEST = { mahjong2048: 'mj2048.best', bricks: 'riso.best', rooftop: 'roofcat.best' };
function migrate() {                                         // 第一次：把這台瀏覽器裡的名字和最佳分數搬上來（不給起始獎勵）
  const o = blank();
  try { o.name = localStorage.getItem('arcade.name') || ''; o.device = localStorage.getItem('arcade.device') || ''; } catch (e) {}
  for (const id of Object.keys(games)) {
    if (id === 'mines') {
      const m = ls('mines.best') || {};
      for (const lv of ['easy', 'mid', 'hard']) if (m[lv] > 0) { o.best['mines-' + lv] = m[lv]; if (!o.played.includes('mines')) o.played.push('mines'); }
      continue;
    }
    const v = ls(LOCAL_BEST[id] || id + '.best');
    if (typeof v === 'number' && v > 0) { o.best[id] = v; o.played.push(id); }
  }
  return o;
}
function rollover() {                                        // 換日、換週時歸零
  const today = dayKey(), week = weekKey();
  if (p.daily.date !== today) p.daily = { date: today, done: [], games: [], plays: 0, playXp: 0, top: {}, cleared: false };
  if (p.weekXp.week !== week) p.weekXp = { week, xp: 0 };
  if (p.weekBest.week !== week) p.weekBest = { week, s: {} };
}
function gain(n, events, week = true) {
  const before = levelOf(p.xp).lv;
  p.xp += n; if (week) p.weekXp.xp += n;
  const after = levelOf(p.xp).lv;
  for (let lv = before + 1; lv <= after; lv++) events.push({ type: 'level', lv, title: look(lv).title, unlock: UNLOCKS[lv] || '' });
  if (week) popDirty = true;
}
function award(id, events) {
  if (p.badges.includes(id)) return;
  p.badges.push(id); events.push({ type: 'badge', id });
  if (!p.badge) p.badge = id;                                 // 第一枚徽章自動掛上
}
function checkBadges(events) {
  if (p.plays >= 100) award('hundred', events);
  if (p.streak.days >= 7) award('nonstop', events);
  if (Object.keys(games).every(id => p.played.includes(id))) award('allgames', events);
  for (const b of BADGES) if (b.game && (p.best[b.game] || 0) >= b.score) award(b.id, events);
}

/* ---------- 存檔：合併寫入，同一份文件至少隔 3.3 秒（Firestore 規則擋 3 秒內連寫） ---------- */
let dirty = false, popDirty = false, timer = 0, lastSave = 0, fails = 0;
const weekly = new Map();
function schedule(delay = 600) {
  if (timer) return;
  timer = setTimeout(flush, Math.max(delay, lastSave + 3300 - Date.now()));
}
const queue = () => { dirty = true; schedule(); };
const snap = () => ({ name: p.name, lv: levelOf(p.xp).lv, badge: p.badge || '', crown: p.crownWeek === weekKey() });
async function flush() {
  timer = 0;
  if (!uid || !p) return;
  const jobs = [];
  if (dirty) {
    dirty = false; lastSave = Date.now();
    jobs.push(savePlayer(uid, p).then(() => { fails = 0; }).catch(e => {
      console.warn('玩家資料存檔失敗', e); dirty = true; if (++fails < 4) schedule(3500);
    }));
  }
  if (p.name) {
    if (popDirty) { popDirty = false; jobs.push(setPop(uid, { ...snap(), xp: p.weekXp.xp }, p.weekXp.week).catch(e => { console.warn('人氣王榜寫入失敗', e); popDirty = true; })); }
    for (const [b, score] of weekly) {
      weekly.delete(b);
      jobs.push(submitWeekly(b, uid, { ...snap(), score }, p.weekBest.week).catch(e => console.warn('週榜寫入失敗', e)));
    }
  }
  await Promise.all(jobs);
  if (!timer) waiters.splice(0).forEach(r => r());
}
const waiters = [];
export const afterSave = () => new Promise(r => (timer ? waiters.push(r) : r()));   // 等排隊中的寫入送出（週榜要重讀時用）
addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); flush(); } });

/* ---------- 上週結算：看上週結果，有自己就領獎（每週只領一次） ---------- */
async function settle(events) {
  const last = weekKey(Date.now() - 7 * 864e5);
  if (p.claimedWeeks.includes(last)) return false;
  let s = await getSettle(last);
  if (!s) s = await createSettle(last, boards);
  if (!s) return false;
  const champs = Object.entries(s.champs || {}).filter(([, c]) => c.uid === uid).map(([b]) => b);
  const popRank = (s.pop || []).findIndex(x => x.uid === uid);
  let xp = champs.length * XP.champ + (popRank >= 0 ? XP.pop : 0);
  if (xp) {
    xp = Math.min(xp, CLAIM_CAP);
    gain(xp, events, false);                                  // 週獎勵不算進本週人氣王
    if (champs.length) award('champ', events);
    if (popRank >= 0) { award('pop', events); p.crownWeek = weekKey(); popDirty = true; }
    events.push({ type: 'week', week: last, champs, popRank, xp });
  }
  p.claimedWeeks = [...p.claimedWeeks, last].slice(-8);
  return true;
}

/* ---------- 對外 ---------- */
let readyP = null;
export function init(opt) {
  if (readyP) return readyP;
  games = Object.fromEntries(opt.games.map(g => [g.id, g]));
  boards = opt.games.flatMap(g => (g.id === 'mines' ? ['mines-easy', 'mines-mid', 'mines-hard'] : [g.id]));
  if (opt.fmt) fmt = opt.fmt;
  readyP = (async () => {
    uid = await authUid();
    const saved = await loadPlayer(uid);
    p = saved ? normalize(saved) : migrate();
    const events = [];
    rollover();
    try { await settle(events); } catch (e) { console.warn('週結算失敗', e); }
    checkBadges(events);
    if (!saved || events.length || saved.daily?.date !== p.daily.date || saved.weekXp?.week !== p.weekXp.week) { dirty = true; await flush(); }
    emit();
    return events;
  })();
  readyP.catch(e => { console.warn('玩家資料載入失敗', e); readyP = null; });
  return readyP;
}
export const ready = () => readyP || Promise.reject(new Error('not init'));
export const me = () => (p ? { uid, p, ...levelOf(p.xp), ...look(levelOf(p.xp).lv) } : null);

export function todayTasks(date = dayKey()) {
  const list = tasksFor(date);
  if (!p) return list.map(t => ({ ...t, done: false }));
  const d = p.daily.date === date ? p.daily : { done: [], games: [], plays: 0, top: {} };
  return list.map(t => ({ ...t, done: d.done.includes(t.id), have: t.val ? t.val(d) : null, top: t.game ? d.top[t.game] : null }));
}
export function stampWeek() {                                // 本週一到週日，哪幾天全清
  const mon = shiftDay(dayKey(), -((new Date(dayKey() + 'T00:00:00Z').getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => { const d = shiftDay(mon, i); return { date: d, stamped: !!p?.stampDays.includes(d), today: d === dayKey() }; });
}

// 每局結束呼叫：回傳這局觸發的事件（任務完成、全清蓋章、升級、新徽章）
export async function onScore(board, score) {
  await ready();
  rollover();
  const events = [], d = p.daily, id = gameOf(board), prev = p.best[board];
  p.plays++; d.plays++;
  if (!p.played.includes(id)) p.played.push(id);
  if (!d.games.includes(id)) d.games.push(id);
  if (d.playXp < XP.playCap) { d.playXp += XP.play; gain(XP.play, events); }
  const counts = !isAsc(board) ? score > 0 : true;
  if (counts && (d.top[board] == null || better(board, score, d.top[board]))) d.top[board] = score;
  const isRecord = counts && prev != null && better(board, score, prev);
  if (counts && (prev == null || better(board, score, prev))) p.best[board] = score;

  for (const t of tasksFor(d.date)) {                         // 判斷今天的 3 個任務
    if (d.done.includes(t.id)) continue;
    const ok = t.val ? t.val(d) >= t.need : t.id === 'record' ? isRecord : (t.game === board && counts && reach(board, score, t.goal));
    if (!ok) continue;
    d.done.push(t.id); gain(t.xp, events); events.push({ type: 'task', task: t, xp: t.xp });
    award('newbie', events);
  }
  if (!d.cleared && d.done.length >= 3) {                      // 全清：加券、蓋章、連續天數
    d.cleared = true; gain(XP.clear, events);
    p.stamps++; p.stampDays = [...p.stampDays.filter(x => x >= shiftDay(d.date, -13)), d.date];
    p.streak = { last: d.date, days: p.streak.last === shiftDay(d.date, -1) ? p.streak.days + 1 : 1 };
    events.push({ type: 'clear', xp: XP.clear, days: p.streak.days });
  }
  checkBadges(events);
  if (counts && (p.weekBest.s[board] == null || better(board, score, p.weekBest.s[board]))) {   // 本週最佳 → 週榜
    p.weekBest.s[board] = score; weekly.set(board, score);
    events.push({ type: 'weekbest', board, score });
  }
  queue(); emit();
  return events;
}
export async function setName(name) {
  await ready();
  if (!name || p.name === name) return;
  p.name = name; popDirty = true;
  if (p.weekBest.week === weekKey()) for (const [b, s] of Object.entries(p.weekBest.s)) weekly.set(b, s);   // 之前沒名字沒上週榜的補上
  queue(); emit();
}
export async function setBadge(id) {
  await ready();
  if (id && !p.badges.includes(id)) return;
  p.badge = id || ''; popDirty = true;
  if (p.weekBest.week === weekKey()) for (const [b, s] of Object.entries(p.weekBest.s)) weekly.set(b, s);   // 週榜上的徽章也換掉
  queue(); emit();
}
export function refreshDay() { if (p) { const before = p.daily.date; rollover(); if (before !== p.daily.date) { queue(); emit(); } } }

if (isMock) window.__player = { me, todayTasks, onScore, tasksFor, levelOf, flush: () => flush() };
