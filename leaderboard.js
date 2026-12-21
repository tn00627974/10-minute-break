// 線上排行榜：Firebase Firestore。
// apiKey 改回 'YOUR...' 開頭時，會改用這台瀏覽器裡的假資料，方便離線測畫面。

const firebaseConfig = {
  apiKey: "AIzaSyDsOnmUUptftW6Cy12WiuHdGLYP3reDHtY",
  authDomain: "xiake-arcade.firebaseapp.com",
  projectId: "xiake-arcade",
  storageBucket: "xiake-arcade.firebasestorage.app",
  messagingSenderId: "139763164258",
  appId: "1:139763164258:web:7e58df75678ec69d009d3b",
  measurementId: "G-0EG8R4FFYB"
};

export const isMock = firebaseConfig.apiKey.startsWith('YOUR');
const isAsc = game => game.startsWith('mines-');      // 踩地雷比秒數，越小越好
const better = (game, a, b) => (isAsc(game) ? a < b : a > b);

// 名字規則要跟 Firestore 安全規則一致；文件 ID 不能有 /
export function cleanName(raw) {
  const name = String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (name.length < 1 || name.length > 12) return { error: '名字要 1 到 12 個字' };
  if (/[\/<>"'&]/.test(name) || name === '.' || name === '..') return { error: '名字不能有 / < > " \' & 這些符號' };
  return { name };
}

/* ---------- Firebase：用到才載入，沒填設定時完全不連線 ---------- */
let fb = null;
async function firestore() {
  if (fb) return fb;
  const [{ initializeApp }, F] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js')
  ]);
  const app = initializeApp(firebaseConfig);
  fb = { F, app, db: F.getFirestore(app) };
  return fb;
}

/* ---------- 身分：Firebase 匿名登入，第一次開大廳時在背景建立 uid（存在瀏覽器裡，之後都同一個） ---------- */
let authP = null;
export function authUid() {
  if (isMock) return Promise.resolve('local-' + deviceId());
  if (!authP) authP = (async () => {
    const { app } = await firestore();
    const A = await import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js');
    const auth = A.getAuth(app);
    await auth.authStateReady();                               // 等瀏覽器裡存的登入狀態讀出來
    if (!auth.currentUser) await A.signInAnonymously(auth);
    return auth.currentUser.uid;
  })().catch(e => { authP = null; throw e; });
  return authP;
}
let myUid = null;
authUid().then(u => { myUid = u; }).catch(() => {});

/* ---------- 日期與週代號：一律用台灣時間，週一 00:00 換週（ISO 週，例：2026-W47） ---------- */
export const dayKey = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
export function weekKey(t = Date.now()) {
  const d = new Date(dayKey(t) + 'T00:00:00Z');               // 台灣的日曆日期，當成 UTC 來算
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7 + 3); // 移到這週的星期四
  const y = d.getUTCFullYear();                               // 星期四在哪一年，這週就算哪一年
  const w = Math.floor((d - Date.UTC(y, 0, 1)) / 864e5 / 7) + 1;
  return `${y}-W${String(w).padStart(2, '0')}`;
}

/* ---------- 本機假資料 ---------- */
const mock = {
  read() { try { return JSON.parse(localStorage.getItem('arcade.mockboard')) || {}; } catch (e) { return {}; } },
  write(d) { try { localStorage.setItem('arcade.mockboard', JSON.stringify(d)); } catch (e) {} }
};
// 週榜／玩家資料的假資料：用 Firestore 路徑當 key 存成一包
const mdb = {
  all() { try { return JSON.parse(localStorage.getItem('arcade.mockdb')) || {}; } catch (e) { return {}; } },
  get(path) { return this.all()[path] ?? null; },
  set(path, v) { const d = this.all(); d[path] = v; try { localStorage.setItem('arcade.mockdb', JSON.stringify(d)); } catch (e) {} },
  list(col) { return Object.entries(this.all()).filter(([k]) => k.startsWith(col + '/') && !k.slice(col.length + 1).includes('/')).map(([k, v]) => ({ id: k.slice(col.length + 1), ...v })); }
};

// 只有破自己紀錄才寫入；回傳 { improved, best }
export async function submitScore(game, name, score) {
  if (isMock) {
    const d = mock.read(), board = d[game] || (d[game] = {}), prev = board[name];
    if (prev != null && !better(game, score, prev)) return { improved: false, best: prev };
    board[name] = score; mock.write(d);
    return { improved: true, best: score };
  }
  const { F, db } = await firestore();
  const ref = F.doc(db, 'leaderboards', game, 'entries', name);
  const old = await F.getDoc(ref);
  if (old.exists() && !better(game, score, old.data().score)) return { improved: false, best: old.data().score };
  const top = (await getBoard(game, 1))[0];                  // 寫入前的第一名
  await F.setDoc(ref, { name, score, updatedAt: F.serverTimestamp() });
  if (!top || better(game, score, top.score))                // 成為新第一名才發動態
    F.addDoc(F.collection(db, 'feed'), {
      game, name, score, prev: top && top.name !== name ? top.name : '', at: F.serverTimestamp()
    }).catch(e => console.warn('動態寫入失敗', e));           // 動態失敗不影響存分數
  return { improved: true, best: score };
}

/* ---------- 後台遊玩紀錄：每局都記，跟排行榜分開，只寫不讀（到 Firebase Console 看）*/
function deviceId() {
  try {
    let id = localStorage.getItem('arcade.device');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('arcade.device', id); }
    return id;
  } catch (e) { return 'unknown'; }
}
export async function logPlay(game, name, score) {
  const row = { game, score, name: name || null, device: deviceId(), uid: myUid };
  try {
    if (isMock) {
      let list = [];
      try { list = JSON.parse(localStorage.getItem('arcade.mockplays')) || []; } catch (e) {}
      list.push({ ...row, at: new Date().toISOString() });
      localStorage.setItem('arcade.mockplays', JSON.stringify(list.slice(-500)));
      return;
    }
    const { F, db } = await firestore();
    await F.addDoc(F.collection(db, 'plays'), { ...row, at: F.serverTimestamp() });
  } catch (e) { console.warn('遊玩紀錄寫入失敗', e); }
}

// 即時監看第一名：cb({ name, score, at } | null)，只回報伺服器確認過的資料（離線快取、自己尚未送達的寫入都跳過）
export async function watchTop(game, cb, onErr) {
  const { F, db } = await firestore();
  const q = F.query(F.collection(db, 'leaderboards', game, 'entries'),
                    F.orderBy('score', isAsc(game) ? 'asc' : 'desc'), F.limit(1));
  return F.onSnapshot(q, { includeMetadataChanges: true }, snap => {
    if (snap.metadata.hasPendingWrites || snap.metadata.fromCache) return;
    const d = snap.docs[0]?.data();
    cb(d ? { name: d.name, score: d.score, at: d.updatedAt?.toMillis() ?? null } : null);
  }, onErr);
}

// 最新 6 筆動態（有人成為新第一名時寫入 feed 集合）
export async function watchFeed(cb, onErr) {
  const { F, db } = await firestore();
  const q = F.query(F.collection(db, 'feed'), F.orderBy('at', 'desc'), F.limit(6));
  return F.onSnapshot(q, snap => cb(snap.docs.map(d => {
    const x = d.data(); return { ...x, at: x.at?.toMillis() ?? Date.now() };
  })), onErr);
}

// 最新消息：news 集合，一個版本一筆，最新的排前面。只能在 Firebase 後台編輯
const MOCK_NEWS = [
  { version: '1.3', date: '2026-11-14', items: [
    { tag: 'new',  group: '夜市夾娃娃', game: 'claw', text: '升級成 3D 機台，搖桿移動、按鈕下爪，急停可以「甩爪」把娃娃撥到洞口。' },
    { tag: 'fix',  group: '大廳', text: '最新動態改為保存在線上，重新整理後「打敗 xxx」不會消失。' } ] },
  { version: '1.2', date: '2026-11-12', items: [
    { tag: 'new',  group: '新遊戲', game: 'pachinko', text: '夜市彈珠台：用拉的發射，底部八個凹槽計分，大當たり期間分數 ×3。' },
    { tag: 'tune', group: '跳格子', game: 'hop', text: '前期速度調慢，比較容易上手。' } ] }
];
export async function getNews(n = 20) {
  if (isMock) return MOCK_NEWS.slice(0, n);
  const { F, db } = await firestore();
  // 只抓已經到發布時間的消息：未來日期的公告可以先寫好，時間到才出現
  const q = F.query(F.collection(db, 'news'), F.where('date', '<=', F.Timestamp.now()), F.orderBy('date', 'desc'), F.limit(n));
  return (await F.getDocs(q)).docs.map(d => {
    const x = d.data(), t = x.date?.toDate?.() ?? new Date(x.date);
    return { version: x.version || d.id, date: t.toLocaleDateString('sv-SE'), items: x.items || [] };   // sv-SE = 本地時區的 YYYY-MM-DD
  });
}

// 前 n 名：[{ name, score }]
export async function getBoard(game, n = 20) {
  if (isMock) {
    return Object.entries(mock.read()[game] || {})
      .map(([name, score]) => ({ name, score }))
      .sort((a, b) => (isAsc(game) ? a.score - b.score : b.score - a.score))
      .slice(0, n);
  }
  const { F, db } = await firestore();
  const q = F.query(F.collection(db, 'leaderboards', game, 'entries'),
                    F.orderBy('score', isAsc(game) ? 'asc' : 'desc'), F.limit(n));
  return (await F.getDocs(q)).docs.map(d => ({ name: d.data().name, score: d.data().score }));
}


/* ========== 夜市攤主之路：玩家資料、每款週榜、人氣王總榜、週結算 ========== */
const sortRows = (game, rows) => rows.sort((a, b) => (isAsc(game) ? a.score - b.score : b.score - a.score));

// players/{uid}：公開可讀，只有本人能寫；updatedAt 由伺服器填（規則用它限制 3 秒內不能連寫）
export async function loadPlayer(uid) {
  if (isMock) return mdb.get('players/' + uid);
  const { F, db } = await firestore();
  const snap = await F.getDoc(F.doc(db, 'players', uid));
  return snap.exists() ? snap.data() : null;
}
export async function savePlayer(uid, data) {
  const { updatedAt, createdAt, ...rest } = data;
  if (isMock) { mdb.set('players/' + uid, { ...rest, createdAt: createdAt || Date.now(), updatedAt: Date.now() }); return; }
  const { F, db } = await firestore();
  await F.setDoc(F.doc(db, 'players', uid), { ...rest, createdAt: createdAt || F.serverTimestamp(), updatedAt: F.serverTimestamp() });
}

// 我的寵物：pets/{uid}，每個 uid 一隻（平台功能，不是排行榜遊戲）；只有本人能讀寫
export async function loadPet(uid) {
  if (isMock) return mdb.get('pets/' + uid);
  const { F, db } = await firestore();
  const snap = await F.getDoc(F.doc(db, 'pets', uid));
  if (!snap.exists()) return null;
  const { updatedAt, ...pet } = snap.data();                 // Timestamp 傳不進 iframe，拿掉
  return pet;
}
export async function savePet(uid, pet) {
  const { updatedAt, ...rest } = pet;
  if (isMock) { mdb.set('pets/' + uid, { ...rest, updatedAt: Date.now() }); return; }
  const { F, db } = await firestore();
  await F.setDoc(F.doc(db, 'pets', uid), { ...rest, updatedAt: F.serverTimestamp() });
}

// 每款週榜：leaderboards/{board}@{週}/entries/{uid}，entry = { name, score, lv, badge, crown }
export async function submitWeekly(board, uid, entry, week = weekKey()) {
  const id = `${board}@${week}`;
  if (isMock) { mdb.set(`leaderboards/${id}/entries/${uid}`, { ...entry, updatedAt: Date.now() }); return; }
  const { F, db } = await firestore();
  await F.setDoc(F.doc(db, 'leaderboards', id, 'entries', uid), { ...entry, updatedAt: F.serverTimestamp() });
}
export async function getWeekBoard(board, n = 20, week = weekKey()) {
  const id = `${board}@${week}`;
  if (isMock) return sortRows(board, mdb.list(`leaderboards/${id}/entries`).map(({ id: uid, ...x }) => ({ uid, ...x }))).slice(0, n);
  const { F, db } = await firestore();
  const q = F.query(F.collection(db, 'leaderboards', id, 'entries'), F.orderBy('score', isAsc(board) ? 'asc' : 'desc'), F.limit(n));
  return (await F.getDocs(q)).docs.map(d => ({ uid: d.id, ...d.data() }));
}

// 人氣王總榜：weekly/{週}/players/{uid}，比本週夜市券；entry = { name, xp, lv, badge, crown }
export async function setPop(uid, entry, week = weekKey()) {
  if (isMock) { mdb.set(`weekly/${week}/players/${uid}`, { ...entry, updatedAt: Date.now() }); return; }
  const { F, db } = await firestore();
  await F.setDoc(F.doc(db, 'weekly', week, 'players', uid), { ...entry, updatedAt: F.serverTimestamp() });
}
export async function getPopBoard(n = 20, week = weekKey()) {
  if (isMock) return mdb.list(`weekly/${week}/players`).map(({ id: uid, ...x }) => ({ uid, ...x, score: x.xp })).sort((a, b) => b.score - a.score).slice(0, n);
  const { F, db } = await firestore();
  const q = F.query(F.collection(db, 'weekly', week, 'players'), F.orderBy('xp', 'desc'), F.limit(n));
  return (await F.getDocs(q)).docs.map(d => ({ uid: d.id, ...d.data(), score: d.data().xp }));
}

// 週結算：weekly/{週} = { champs: { board: { uid, name, score } }, pop: [{ uid, name, xp }] }
// 沒有伺服器排程，新的一週第一個開大廳的人算好寫進去；規則只允許建立一次，已經有人寫過就讀現成的
export async function getSettle(week) {
  if (isMock) return mdb.get('weekly/' + week);
  const { F, db } = await firestore();
  const snap = await F.getDoc(F.doc(db, 'weekly', week));
  return snap.exists() ? snap.data() : null;
}
export async function createSettle(week, boards) {
  const champs = {};
  await Promise.all(boards.map(async b => {
    const [top] = await getWeekBoard(b, 1, week);
    if (top) champs[b] = { uid: top.uid, name: top.name, score: top.score };
  }));
  const pop = (await getPopBoard(3, week)).map(r => ({ uid: r.uid, name: r.name, xp: r.xp }));
  const data = { champs, pop };
  if (isMock) { if (!mdb.get('weekly/' + week)) mdb.set('weekly/' + week, { ...data, at: Date.now() }); return mdb.get('weekly/' + week); }
  const { F, db } = await firestore();
  try { await F.setDoc(F.doc(db, 'weekly', week), { ...data, at: F.serverTimestamp() }); return data; }
  catch (e) { return getSettle(week); }                        // 被別人搶先建立了（規則擋下更新）→ 讀他的
}
