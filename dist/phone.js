/* 鱼鱼小手机 · 酒馆助手脚本 · 作者:鱼鱼 · 原创,禁止抄袭、盗用署名与倒卖
   yuyu-build:50 yuyu-stamp:c2f21f92fd (加载器靠这个数字判断新旧, 每次发布加 1)
   iOS 风格:微信(聊天/转账/位置/语音/表情包)、小红书、微博、X、音乐、查找(定位)、设置
   特点:手机自己向 AI 请求回复并做容错解析,不依赖正文格式,所以不会"掉格式"。 */
(function () {
  'use strict';
  const win = window.parent && window.parent !== window ? window.parent : window;
  const doc = win.document;
  const HOST_ID = 'myphone-host';
  let dead = false;   // 被一键更新换下来的旧实例: 之后它的回复 / 保存 / 生图结果一律作废
  const WM = String.fromCharCode(0x9c7c, 0x9c7c, 0x5c0f, 0x624b, 0x673a);
  // 给玩家看的版本号: build 33 = V1.0, 之后每次发布小数位加 1, 满 9 进一位(build 43 = V2.0)。build 号本身(yuyu-build:N)照旧每次加 1, 加载器靠它判断新旧
  const ver = (b) => { const k = Math.max(0, (+b || 0) - 23); return Math.floor(k / 10) + '.' + (k % 10); };
  const old = doc.getElementById(HOST_ID);
  if (old) old.remove();

  /* ---------- 小工具 ---------- */
  // 作为酒馆扩展安装时(index.js), 酒馆助手的函数由扩展入口通过 __yuyuPhoneApi 传进来; 作为酒馆助手脚本运行时直接用脚本环境里的全局函数
  const API = (() => { try { return win.__yuyuPhoneApi || {}; } catch (e) { return {}; } })();
  const fn = (n) => (typeof API[n] === 'function' ? API[n] : typeof window[n] === 'function' ? window[n] : typeof win[n] === 'function' ? win[n] : null);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const money = (n) => (Math.round((+n || 0) * 100) / 100).toFixed(2);
  /* 手机时间: 默认和现实一样; 每个聊天可以自定义 —— D.clk = { off: 和现实相差的毫秒 }(时间照常往前走)或 { fix: 停住的那一刻 }。
     界面上显示的时刻(状态栏、主屏、日历、消息时间)都加上这个差值; 存下来的时间戳仍是现实时间 */
  const clkOff = () => { try { const c = D && D.clk; return c ? (c.fix != null ? c.fix - Date.now() : +c.off || 0) : 0; } catch (e) { return 0; } };
  const pnow = () => new Date(Date.now() + clkOff());
  const clkText = () => { try { if (!D || !D.clk) return ''; const d = pnow(); return `〔${userName()}手机上现在的日期和时间〕${d.getFullYear()}年${dayStr(d)} ${hm()}(剧情里的"现在"以这个为准,不是现实中的日期)`; } catch (e) { return ''; } };
  const hm = (t) => { const d = new Date((t || Date.now()) + clkOff()); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const toast = (m) => { try { win.toastr && win.toastr.info(m, '', { timeOut: 2500 }); } catch (e) { /* */ } };
  const ctx = () => { try { return win.SillyTavern.getContext(); } catch (e) { return {}; } };
  // 酒馆的群聊(多张角色卡在一个聊天里): 取当前群和成员
  const stGroup = () => { try { const c = ctx(); if (!c.groupId) return null; return (c.groups || []).find((g) => String(g.id) === String(c.groupId)) || null; } catch (e) { return null; } };
  const stChar = (name) => { try { return (ctx().characters || []).find((x) => x && x.name === name) || null; } catch (e) { return null; } };
  const thumb = (a) => (a ? `/thumbnail?type=avatar&file=${encodeURIComponent(a)}` : '');
  // 多人: 酒馆群聊的成员; 或设置里给当前这张"多人卡"写的角色名单
  const cast = () => { try { const g = stGroup(); if (g) { const cs = ctx().characters || []; return (g.members || []).map((a) => { const x = cs.find((y) => y && y.avatar === a); return x && x.name; }).filter(Boolean); } return (((S.cast || {})[cardName()]) || []).slice(); } catch (e) { return []; } };
  const cardName = () => { const g = stGroup(); if (g && g.name) return g.name; try { const f = fn('getCurrentCharacterName'); const n = f && f(); if (n) return n; } catch (e) { /* */ } return ctx().name2 || '对方'; };
  // 这个聊天里的主角色: 默认就是角色卡的名字; 模拟器/世界卡这类卡可以按聊天另外指定(D.mainName)。按卡存的设置(头像/说话风格/名单等)仍用 cardName()
  const charName = () => { try { if (D && D.mainName) return D.mainName; } catch (e) { /* D 还没准备好 */ } return cardName(); };
  const userName = () => S.nick || ctx().name1 || '我';
  const charAvatar = () => { try { const c = ctx(); const a = c.characters && c.characters[c.characterId] && c.characters[c.characterId].avatar; return a ? `/thumbnail?type=avatar&file=${encodeURIComponent(a)}` : ''; } catch (e) { return ''; } };
  // 酒馆里"我的头像": 不同的酒馆版本/主题里 DOM 不太一样, 按顺序多找几个地方(img 的 src / 背景图 / 酒馆上下文里的 user_avatar)
  const userAvatar = () => {
    try {
      const pick = (el) => { if (!el) return ''; const u = (el.currentSrc || el.getAttribute('src') || el.dataset.src || '').trim(); if (u) return u; const m = ((el.style && el.style.backgroundImage) || '').match(/url\(["']?(.*?)["']?\)/); return m && m[1] ? m[1] : ''; };
      const sels = ['#user_avatar_block .avatar-container.selected img', '#user_avatar_block .avatar-container.selected .avatar', '#user_avatar_block .selected img', '#user_avatar_block img.selected', '#user_avatar_block .avatar.selected', '#chat .mes[is_user="true"] .avatar img', '#chat .mes[is_user="true"] img.avatar'];
      for (const s of sels) { const u = pick(doc.querySelector(s)); if (u) return u; }
      const c = ctx(), a = c && (c.user_avatar || c.userAvatar || c.user_avatar_id);
      if (typeof a === 'string' && a) return /^(data:|https?:|\/\/|\/)/.test(a) ? a : `/thumbnail?type=avatar&file=${encodeURIComponent(a)}`;
    } catch (e) { /* */ }
    return '';
  };

  /* ---------- 设置(全局, localStorage) ---------- */
  const SKEY = 'myphone_settings_v1';
  /* 多端同步: 设置同时存两份 —— 本机 localStorage(缓存, 也保存只属于这台设备的东西)和酒馆服务器的扩展设置(换设备也能读到)。
     启动时谁的时间戳新用谁的; 手机位置、缩放、小说书架只留本机 */
  const LOCALK = ['x', 'y', 'mx', 'my', 'bx', 'by', 'shown', 'zoom', 'books', 'seenBuild', 'pomo'];
  const lsS = (() => { try { return JSON.parse(win.localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { return {}; } })();
  const srvS = (() => { try { const e = ctx().extensionSettings; return (e && e.myphone) || null; } catch (e) { return null; } })();
  const srvPick = {};
  if (srvS && (srvS._ts || 0) >= (lsS._ts || 0)) Object.keys(srvS).forEach((k) => { if (LOCALK.includes(k)) return; if (srvS[k] === '' && typeof lsS[k] === 'string' && lsS[k].startsWith('data:')) return; srvPick[k] = srvS[k]; });
  const S = Object.assign({
    nick: '', ctxN: 20, histN: 30, usePreset: false, sync: true, apiUrl: '', apiKey: '', apiModel: '', cdn: 0, wall: '',
    x: null, y: null, shown: true, inline: true, charm: '🧸', charmOn: true, bead: '#f7b5c8', lock: true, favs: [], myStickers: [], books: [], api: true, toMain: false, cav: {}, chatBg: '', lockBg: '', server: 'netease',
    autoReply: true, xAdult: false, shopAdult: false, cmtNow: false, pyqCover: '', persona: {}, plans: {}, voices: {}, peekMe: false,
    imgUrl: '', imgKey: '', imgModel: '', imgSize: '1024x1024', imgStyle: '', imgAuto: false, myLook: '', iconGlass: true, css: '', cssInline: '', cssOn: true, imgMax: 3, imgProv: 'openai', naiKey: '', naiModel: 'nai-diffusion-4-5-full', naiSize: '832x1216', naiNeg: '', naiSteps: 28, naiScale: 5, naiSampler: 'k_euler_ancestral', tone: '', ring: '',
    ttsOn: false, ttsAuto: false, ttsHost: 'https://api.minimaxi.com', ttsKey: '', ttsGroup: '', ttsModel: 'speech-02-hd', ttsVoice: 'female-shaonv', ttsUserVoice: 'male-qn-qingse', ttsSpeed: 1, ttsProv: 'minimax', autoOn: true, trOn: true, trLang: '', trApi: false, bbiSave: true, stkTa: true, freqOn: true, remTalk: true, oaHost: '', oaKey: '', oaModel: 'tts-1', oaVoice: 'alloy', oaUserVoice: '', oaVoices: {}, elKey: '', elHost: 'https://api.elevenlabs.io', elModel: 'eleven_multilingual_v2', elVoice: '', elUserVoice: '', elVoices: {}, seeOn: true, seeUrl: '', seeKey: '', seeModel: '', icons: {}, inlineStrong: false, listenTalk: true, idleOn: false, idleMin: 30, shared: {}, sharedMin: {}, sound: true, vib: true, callIn: true, keyLocal: false,
    musicApi: ['https://api.qijieya.cn/meting/', 'https://metingapi.nanorocky.top/', 'https://api.i-meto.com/meting/api', 'https://api.injahow.cn/meting/', 'https://api.amarea.cn/meting/', 'https://api.moeyao.cn/meting/'],
  }, lsS, srvPick);
  /* 本机的大图(没传上酒馆的头像/壁纸/表情, 以 data: 开头的整张图)不放 localStorage —— 浏览器给每个网站只有约 5MB, 很容易被撑满。
     大图放 IndexedDB(容量大得多), localStorage 里只留一份去掉大图的设置; 启动后再把大图补回来 */
  const bigDb = (mode, f) => new Promise((res, rej) => {
    let r; try { r = win.indexedDB.open('myphone-big', 1); } catch (e) { rej(e); return; }
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { try { const db = r.result, tx = db.transaction('kv', mode), q = f(tx.objectStore('kv')); tx.oncomplete = () => { db.close(); res(q.result); }; tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); }; } catch (e) { rej(e); } };
  });
  /* 生成的图片: 传不上酒馆服务器时不把整张图塞进聊天变量(聊天文件会被撑大、存不上), 而是放进本机 IndexedDB(键 'I:' + id),
     聊天数据里只留 "mpimg:id" 这个记号; 显示时由 fixImgs() 把记号换成真正的图。这种图只在生成它的这台设备上看得到;
     之后传得上服务器时 slimD()(40-social.js)会补传并换成正常地址 */
  const IMGREF = 'mpimg:', imgMem = new Map(), imgWait = new Map();
  const IMG_PH = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#e5e5ea"/><text x="120" y="112" text-anchor="middle" font-size="15" fill="#8e8e93" font-family="sans-serif">图片只保存在</text><text x="120" y="136" text-anchor="middle" font-size="15" fill="#8e8e93" font-family="sans-serif">生成它的那台设备上</text></svg>');
  const IMG_BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const idbT = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('idb timeout')), ms || 8000))]);
  const isRef = (u) => typeof u === 'string' && u.startsWith(IMGREF);
  async function imgLocal(data) { const id = uid(); try { await idbT(bigDb('readwrite', (st) => st.put(data, 'I:' + id))); imgMem.set(id, data); return IMGREF + id; } catch (e) { return ''; } }
  const imgGet = (id) => {
    if (imgMem.has(id)) return Promise.resolve(imgMem.get(id));
    if (!imgWait.has(id)) imgWait.set(id, idbT(bigDb('readonly', (st) => st.get('I:' + id))).then((d) => { imgWait.delete(id); if (typeof d === 'string' && d) { imgMem.set(id, d); return d; } return ''; }).catch(() => { imgWait.delete(id); return ''; }));
    return imgWait.get(id);
  };
  // 同步拿图(CSS 背景用): 内存里有就给; 没有先返回空并去读, 读到后重画一次
  const imgSrc = (u) => { if (!isRef(u)) return u || ''; const id = u.slice(IMGREF.length); if (imgMem.has(id)) return imgMem.get(id); imgGet(id).then((d) => { if (d && shown) render(); }); return ''; };
  // 把一块界面里 <img src="mpimg:…"> 换成真正的图(正文气泡里的顺手更新"这一楼处理过"的记号, 免得被当成改动重排)
  function fixImgs(sc) {
    if (!sc) return;
    sc.querySelectorAll('img[src^="' + IMGREF + '"]').forEach((im) => {
      const id = im.getAttribute('src').slice(IMGREF.length), mt = im.closest('.mes_text');
      const put = (d) => { const same = mt && mt.__mpDone === mt.innerHTML; im.src = d; if (same) mt.__mpDone = mt.innerHTML; };
      im.dataset.mp = id;
      if (imgMem.has(id)) return put(imgMem.get(id));
      put(IMG_BLANK);
      imgGet(id).then((d) => put(d || IMG_PH));
    });
  }
  // 本机图片最多留 400 张, 超了删最旧的(键里带时间, 按字母序就是时间序)
  setTimeout(() => { bigDb('readonly', (st) => st.getAllKeys()).then((ks) => { const l = (ks || []).filter((k) => typeof k === 'string' && k.startsWith('I:')).sort(); if (l.length > 400) bigDb('readwrite', (st) => { l.slice(0, l.length - 400).forEach((k) => st.delete(k)); return st.count(); }).catch(() => {}); }).catch(() => {}); }, 30000);
  const isBig = (v) => typeof v === 'string' && v.length > 1500 && v.startsWith('data:');
  // 把 src 里的大图补回 dst 里被清空的位置(只补空着的, 不覆盖后来换过的)
  const bigFill = (dst, src) => { if (!dst || !src || typeof dst !== 'object' || typeof src !== 'object') return; Object.keys(dst).forEach((k) => { if (dst[k] === '' && isBig(src[k])) dst[k] = src[k]; else if (dst[k] && typeof dst[k] === 'object') bigFill(dst[k], src[k]); }); };
  let bigKeys = Array.isArray(S._big) ? S._big.slice() : [];   // 还没从 IndexedDB 补回来的键
  delete S._big;
  const bigReady = !bigKeys.length ? Promise.resolve() : bigDb('readonly', (s) => s.get('S')).then((F) => {
    if (F) bigKeys.forEach((k) => { if (S[k] === '' && isBig(F[k])) S[k] = F[k]; else bigFill(S[k], F[k]); });
    bigKeys = [];
    try { if (typeof render === 'function') { render(); if (typeof scanInline === 'function') scanInline(); } } catch (e) { /* 界面还没建好就不用刷新 */ }
  }).catch(() => { bigKeys = []; });
  let bigT = 0;
  // 打开"密钥只存本机"后, 这些键不会同步到酒馆服务器的 settings.json
  const KEYK = ['apiKey', 'imgKey', 'ttsKey', 'elKey', 'oaKey', 'apiUrl', 'naiKey', 'seeKey', 'seeUrl'];
  // 生图是否可用: NovelAI(可以直接用酒馆里保存的密钥)或填了 OpenAI 兼容接口
  const imgOn = () => S.imgProv === 'nai' || S.imgProv === 'bbi' || !!S.imgUrl;
  let srvT = 0;
  // 写到酒馆服务器(settings.json 的 extensionSettings.myphone)。没传上服务器的大图(data: 开头)不同步, 免得把设置文件撑大
  const pushS = () => {
    try {
      const c = ctx();
      if (!c.extensionSettings || typeof c.saveSettingsDebounced !== 'function') return;
      const o = JSON.parse(JSON.stringify(S));
      LOCALK.forEach((k) => delete o[k]);
      if (S.keyLocal) KEYK.forEach((k) => delete o[k]);
      Object.keys(o).forEach((k) => { if (typeof o[k] === 'string' && o[k].length > 100000 && o[k].startsWith('data:')) o[k] = ''; });
      c.extensionSettings.myphone = o;
      c.saveSettingsDebounced();
    } catch (e) { console.warn('[小手机] 设置同步失败', e); }
  };
  // 本机存储满了(多半是没传上图床的大图): 先清掉旧版加载器留在 localStorage 里的代码缓存再试一次, 还不行就提示(10 分钟最多提示一次)
  let quotaT = 0;
  const saveS = () => {
    if (dead) return;
    S._ts = Date.now();
    // 写进 localStorage 的是去掉大图的版本, _big 记下哪些键里有大图
    const o = {}, big = [];
    Object.keys(S).forEach((k) => { let hit = false; const s = JSON.stringify(S[k], (kk, v) => (isBig(v) ? (hit = true, '') : v)); if (s === undefined) return; o[k] = JSON.parse(s); if (hit) big.push(k); });
    o._big = [...new Set(big.concat(bigKeys))];
    if (o._big.length) {
      clearTimeout(bigT);
      bigT = setTimeout(() => bigReady.then(() => bigDb('readwrite', (s) => s.put(JSON.parse(JSON.stringify(S)), 'S'))).catch(() => { try { win.localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { /* IndexedDB 用不了、localStorage 也放不下: 大图只能留到这次关页面为止 */ } }), 400);
    }
    const put = () => win.localStorage.setItem(SKEY, JSON.stringify(o));
    try { put(); } catch (e) {
      try { win.localStorage.removeItem('myphone_code_v1'); put(); } catch (e2) {
        if (Date.now() - quotaT > 600000) { quotaT = Date.now(); toast('浏览器本机存储已满,小手机设置这次只存到了酒馆服务器。建议把上传的头像/壁纸/表情换成图床链接'); }
      }
    }
    clearTimeout(srvT); srvT = setTimeout(pushS, 600);
  };
  // 旧版本把大图直接存在 localStorage 里: 启动后重新保存一次, 把它们搬去 IndexedDB
  setTimeout(() => { try { if ((win.localStorage.getItem(SKEY) || '').length > 100000) saveS(); } catch (e) { /* */ } }, 5000);
  // 第一次升级到带同步的版本(服务器上还没有), 或本机的比服务器新: 把本机设置传上去
  if (srvS ? (lsS._ts || 0) > (srvS._ts || 0) : Object.keys(lsS).length) setTimeout(pushS, 2500);
  // 以前没传上服务器、只存在本机的图片(头像/壁纸/表情), 再试着传一次, 传上去别的设备才看得到
  setTimeout(async () => {
    let ch = false;
    const up = async (v) => { if (typeof v !== 'string' || !v.startsWith('data:image')) return v; const u = await uploadData(v); if (u !== v) ch = true; return u; };
    try {
      for (const k of ['myAvatar', 'wall', 'lockBg', 'chatBg', 'pyqCover', 'charm']) if (S[k]) S[k] = await up(S[k]);
      for (const k of Object.keys(S.cav || {})) S.cav[k] = await up(S.cav[k]);
      for (const s of S.myStickers || []) s.url = await up(s.url);
    } catch (e) { /* 传不上去就继续只留在本机 */ }
    if (ch) saveS();
  }, 4000);
  // 两种聊天模式: phone = 小手机模式(手机自己调 API 回复); main = 正文气泡模式(消息写进正文, 由正文 AI 回复并渲染成气泡)
  if (S.mode !== 'phone' && S.mode !== 'main') S.mode = S.toMain || (S.api === false && S.inline) ? 'main' : 'phone';
  // "允许 AI 替我发帖"不再按平台分开: 旧版任意一个平台开着就算开
  if (S.aiPost == null) S.aiPost = !!(S.aiPostXhs || S.aiPostX || S.aiPostPyq);
  const isMain = () => S.mode === 'main';
  const inlineOn = () => isMain() || !!S.inline;

  /* ---------- 数据(跟随聊天, 聊天变量) ---------- */
  let D = null;
  const blank = () => ({ memos: [],balance: 5200, bills: [], contacts: [], chats: {}, tchats: {}, cmoms: {}, feeds: {}, loc: {}, peek: {}, days: [], plan: [], shop: [], orders: [] });
  const chatId = () => { try { const c = ctx(); return String((typeof c.getCurrentChatId === 'function' ? c.getCurrentChatId() : c.chatId) || ''); } catch (e) { return ''; } };
  /* dFresh = 这次加载时聊天里还没有手机数据(新聊天, 或酒馆还没把聊天变量准备好);
     dHold  = 正在查本机备份, 这期间先不往回写, 免得把空白数据盖到真数据上 */
  let dChat = '', dFresh = false, dHold = false;
  // 手机里有没有实际内容(聊过天、有帖子、加过联系人)
  const dHas = (d) => !!d && ((d.contacts || []).length > 1 || Object.keys(d.chats || {}).some((k) => (d.chats[k] || []).length) || Object.keys(d.feeds || {}).some((k) => ((d.feeds[k] || {}).posts || []).length) || (d.memos || []).length > 0 || (d.rems || []).length > 0);
  function loadD() {
    let d = null;
    try { d = fn('getVariables')({ type: 'chat' }).myphone; } catch (e) { /* */ }
    D = Object.assign(blank(), d ? JSON.parse(JSON.stringify(d)) : {});
    dFresh = !d;
    if (!D.contacts.find((c) => c.id === 'main')) D.contacts.unshift({ id: 'main' });
    ensureCast();
    try { if (D.mainName) fixTchats(); } catch (e) { /* 界面还没准备好时先不管, 下次再整理 */ }
    dChat = chatId();
  }
  /* 本机备份: 每次保存都在浏览器的 IndexedDB 里留一份(按聊天分开)。
     酒馆重启/断线导致聊天文件里的手机数据没存上时, 下次打开这个聊天会发现本机的更新, 自动恢复 */
  const BAKIX = 'myphone_bak_v1';
  function bakPut(id, snap) {
    if (!id || !dHas(snap)) return;
    bigDb('readwrite', (s) => s.put(snap, 'D:' + id)).catch(() => {});
    try {
      const ix = JSON.parse(win.localStorage.getItem(BAKIX) || '{}') || {}; ix[id] = snap._ts;
      const ks = Object.keys(ix);
      if (ks.length > 40) ks.sort((a, b) => ix[a] - ix[b]).slice(0, ks.length - 40).forEach((k) => { delete ix[k]; bigDb('readwrite', (s) => s.delete('D:' + k)).catch(() => {}); });
      win.localStorage.setItem(BAKIX, JSON.stringify(ix));
    } catch (e) { /* */ }
  }
  async function bakCheck() {
    const id = dChat, cur = D; if (!id) return false;
    dHold = true;
    try {
      // 有的浏览器(无痕模式等)IndexedDB 打开后一直没回应: 最多等 2 秒, 不能因为它卡住保存
      const b = await Promise.race([bigDb('readonly', (s) => s.get('D:' + id)), new Promise((res) => setTimeout(() => res(null), 2000))]);
      if (b && D === cur && chatId() === id && (b._ts || 0) > (cur._ts || 0) && dHas(b)) {
        D = Object.assign(blank(), b);
        if (!D.contacts.find((c) => c.id === 'main')) D.contacts.unshift({ id: 'main' });
        ensureCast(); dFresh = false; dHold = false; saveD();
        return true;
      }
    } catch (e) { /* 没有备份或 IndexedDB 用不了 */ }
    dHold = false;
    return false;
  }
  // 多人卡/酒馆群聊: 主聊天变成群聊(成员=卡里的角色), 并给每个角色建一个单独的联系人
  function ensureCast() {
    if (!D) return false;
    const names = cast(), main = D.contacts.find((c) => c.id === 'main'); let ch = false;
    if (names.length > 1) {
      if (!main.group || String(main.members) !== String(names)) { main.group = true; main.members = names.slice(); main.castG = 1; ch = true; }
      names.forEach((n) => { if (!D.contacts.some((c) => c.id !== 'main' && c.name === n)) { D.contacts.push({ id: uid(), name: n, note: '', cast: 1 }); ch = true; } });
    } else if (main.castG) { delete main.group; delete main.members; delete main.castG; ch = true; }
    const before = D.contacts.length;
    D.contacts = D.contacts.filter((c) => !(c.cast && !names.includes(c.name) && !(D.chats[c.id] || []).length));
    return ch || before !== D.contacts.length;
  }
  // 多人卡/酒馆群聊里"TA"指谁: 查找、TA的手机、日记、小游戏这些针对单个人的功能, 默认用名单里的第一个角色(页面里可以再切换)
  function soloId() {
    if (!D) return 'main';
    const m = D.contacts.find((c) => c.id === 'main');
    if (m && m.castG) { const n = cast()[0], x = D.contacts.find((c) => c.id !== 'main' && c.name === n); if (x) return x.id; }
    return 'main';
  }
  const soloName = () => (soloId() === 'main' ? charName() : cast()[0]);
  let saveT = 0;
  // 真正写入: 只写回"加载时的那个聊天", 避免切聊天的瞬间把旧数据写进新聊天; 写完再让酒馆把聊天元数据落盘
  async function flushD(now) {
    clearTimeout(saveT); saveT = 0;
    if (dead || !D || chatId() !== dChat) return;
    if (dHold) { saveD(); return; }
    // 加载时是空白, 现在聊天变量里却已经有手机数据了(酒馆当时还没准备好): 不能用空白的盖上去, 改成重新读取
    if (dFresh) {
      let cur = null; try { cur = fn('getVariables')({ type: 'chat' }).myphone; } catch (e) { /* */ }
      if (dHas(cur)) { dFresh = false; boot(); return; }
    }
    D._ts = Date.now();
    const snap = JSON.parse(JSON.stringify(D)), id = dChat;
    try { await fn('updateVariablesWith')((v) => { v.myphone = snap; return v; }, { type: 'chat' }); dFresh = false; } catch (e) { console.warn('[小手机] 保存失败', e); }
    // now = 页面要关了/切到后台: 不等酒馆的防抖, 立刻让它存聊天文件
    try { const c = ctx(); if (now && typeof c.saveMetadata === 'function') c.saveMetadata(); else if (typeof c.saveMetadataDebounced === 'function') c.saveMetadataDebounced(); else if (typeof c.saveMetadata === 'function') c.saveMetadata(); } catch (e) { /* */ }
    bakPut(id, snap);
    syncInject();
  }
  function saveD() { if (dead) return; clearTimeout(saveT); saveT = setTimeout(flushD, 400); }
  const contact = (id) => D.contacts.find((c) => c.id === id) || D.contacts[0];
  const cname = (c) => (c.id === 'main' ? charName() : c.name);
  // 界面上显示的名字: 有备注名用备注名(只是显示; 提示词和正文里认人仍用真名 cname)
  const dname = (c) => (c && c.alias) || cname(c);
  // 按名字找备注名(通知、群里的发言人、正文气泡上的名字): 通讯录里这个人设了备注就显示备注, 否则原样
  const aname = (n) => { if (!n || !D) return n; const c = D.contacts.find((x) => !x.group && cname(x) === n); return (c && c.alias) || n; };
  /* "TA 的聊天"(D.tchats)是按参与的人存的: 主角色 ↔ 某人 只记对方的名字, 两个 NPC 之间记两个人。
     主角色改名后, 以前按"两个 NPC"存的、其实有主角色参与的对话要改成只记对方(否则标题会变成"R老板 ↔ R老板、小王") */
  function fixTchats() {
    if (!D || !D.tchats) return false;
    const ch = charName(); let chg = false;
    Object.keys(D.tchats).forEach((k) => {
      const t = D.tchats[k], names = String((t && t.name) || k).split('、');
      if (!t || names.length < 2 || !names.includes(ch)) return;
      const nk = names.filter((n) => n !== ch).sort().join('、'); if (!nk || nk === k) return;
      const to = D.tchats[nk];
      if (to) to.msgs = to.msgs.concat(t.msgs).sort((a, b) => (a.ts || 0) - (b.ts || 0)); else D.tchats[nk] = { name: nk, msgs: t.msgs };
      delete D.tchats[k]; nav.forEach((o) => { if (o.p === 'tchat' && o.k === k) o.k = nk; });
      chg = true;
    });
    return chg;
  }
  const simCard = () => /模拟器|模拟人生|系统|世界|旁白|主持|simulator|rpg|narrator/i.test(cardName());
  /* 指定这个聊天的主角色(模拟器/世界卡: 卡名不是角色名)。name 留空 = 改回卡名。
     通讯录里已经有这个人(正文里自动建的)时, 把那边的聊天记录、TA 的手机内容等并进主聊天, 再去掉那个联系人 */
  function setMain(name) {
    if (!D) return;
    name = String(name || '').trim().slice(0, 30);
    const main = D.contacts.find((c) => c.id === 'main');
    if (!main || main.group) return;
    if (!name || name === cardName()) delete D.mainName; else D.mainName = name;
    D.mainAsk = 1;
    const x = D.contacts.find((c) => c.id !== 'main' && !c.group && c.name === charName());
    if (x) {
      const byTs = (a, b) => (a.ts || 0) - (b.ts || 0);
      [D.chats, D.archive || {}].forEach((box) => { if ((box[x.id] || []).length) box.main = (box.main || []).concat(box[x.id]).sort(byTs); delete box[x.id]; });
      const pk = D.peek[x.id];
      if (pk) { const mp = D.peek.main || (D.peek.main = {}); Object.keys(pk).forEach((k) => { mp[k] = (pk[k] || []).concat(mp[k] || []); }); delete D.peek[x.id]; }
      if (D.cmoms && D.cmoms[x.id]) { D.cmoms.main = D.cmoms[x.id].concat(D.cmoms.main || []).sort((a, b) => (b.ts || 0) - (a.ts || 0)); delete D.cmoms[x.id]; }
      if (D.loc && D.loc[x.id]) { if (!D.loc.main) D.loc.main = D.loc[x.id]; delete D.loc[x.id]; }
      if (D.pwall && D.pwall[x.id]) { if (!D.pwall.main) D.pwall.main = D.pwall[x.id]; delete D.pwall[x.id]; }
      main.unread = (main.unread || 0) + (x.unread || 0);
      Object.keys(x).forEach((k) => { if (!['id', 'name', 'auto', 'cast', 'unread'].includes(k) && x[k] && !main[k]) main[k] = x[k]; });
      D.contacts = D.contacts.filter((c) => c !== x);
      nav.forEach((o) => { if (o.cid === x.id) o.cid = 'main'; });
    }
    fixTchats();
    saveD();
  }
  /* 按名字找头像(朋友圈、TA 的聊天、群里的发言人都用它): 我 → 我的头像; 主角色 → 主聊天头像;
     通讯录里有这个人 → 用那边设的头像; 都没有 → 在"TA 的聊天"里单独给这个 NPC 设的头像(D.navs) */
  const nameAv = (n) => { if (!n || !D) return ''; if (n === userName() || n === ctx().name1) return S.myAvatar || userAvatar(); if (n === charName()) return cavatar(contact('main')); const c = D.contacts.find((x) => x.id !== 'main' && !x.group && x.name === n); return (c && cavatar(c)) || (D.navs || {})[n] || (cast().includes(n) ? thumb((stChar(n) || {}).avatar) : ''); };
  const ADULT = '硬性要求:涉及亲密或成人内容时,所有人物都必须是成年人,不得涉及未成年人或在校学生。';
  const cavatar = (c) => c.avatar || (c.id === 'main' ? (S.cav || {})[cardName()] || charAvatar() : cast().includes(c.name) ? thumb((stChar(c.name) || {}).avatar) : '');
  const chatOf = (id) => D.chats[id] || (D.chats[id] = []);
  const bill = (title, amount) => { D.balance = +money(D.balance + amount); D.bills.unshift({ title, amount, ts: Date.now() }); D.bills.length = Math.min(D.bills.length, 60); };

  /* ---------- 界面图标: Framework7 Icons (iOS 风格, MIT 许可, https://github.com/framework7io/framework7-icons), 由工具从 Iconify 生成, 不要手改 ---------- */
  const IC = {
    'search': '<path fill="currentColor" d="M23.957 41.77a18.02 18.02 0 0 0 10.477-3.376l11.109 11.11a2.66 2.66 0 0 0 1.898.773c1.524 0 2.625-1.172 2.625-2.672c0-.703-.234-1.359-.75-1.874L38.277 34.668c2.32-3.047 3.703-6.82 3.703-10.922c0-9.914-8.109-18.023-18.023-18.023c-9.937 0-18.023 8.109-18.023 18.023S14.02 41.77 23.957 41.77m0-3.891c-7.758 0-14.133-6.398-14.133-14.133S16.2 9.613 23.957 9.613c7.734 0 14.133 6.399 14.133 14.133c0 7.735-6.399 14.133-14.133 14.133"/>',
    'chat-bubble-fill': '<path fill="currentColor" d="M2.17 25.56C2.17 13.59 13.733 3.885 28 3.885c14.265 0 25.83 9.704 25.83 21.673c0 11.971-11.565 21.676-25.83 21.676c-1.549 0-3.063-.115-4.537-.333l-.009-.002c-3.489-.832-4.966 3.048-12.917 5.06c-1.633.414-1.83.002-.579-1.325c2.264-2.396 4.446-6.302 2.178-7.972c-.07-.04-.944-.644-1.277-.888c-5.33-3.97-8.689-9.767-8.689-16.216"/>',
    'compass-fill': '<path fill="currentColor" fill-rule="evenodd" d="M28 52C14.745 52 4 41.255 4 28S14.745 4 28 4s24 10.745 24 24s-10.745 24-24 24m3.637-20.363L38.91 17.09l-14.547 7.273L17.09 38.91zm-10.713 3.44l4.766-9.534l4.767 4.767z"/>',
    'person-fill': '<path fill="currentColor" d="M28.012 27.367c5.039 0 9.375-4.5 9.375-10.36c0-5.788-4.36-10.077-9.375-10.077c-5.016 0-9.375 4.383-9.375 10.125c0 5.812 4.36 10.312 9.375 10.312M13.293 49.07h29.438c3.68 0 4.992-1.054 4.992-3.117c0-6.047-7.57-14.39-19.711-14.39c-12.164 0-19.735 8.343-19.735 14.39c0 2.063 1.313 3.117 5.016 3.117"/>',
    'eye-fill': '<path fill="currentColor" d="M28.01 46.403C44.556 46.403 56 33.017 56 28.844c0-4.193-11.465-17.558-27.99-17.558C11.588 11.286 0 24.651 0 28.844c0 4.173 11.671 17.559 28.01 17.559m0-6.053c-6.445 0-11.526-5.226-11.567-11.506C16.422 22.4 21.565 17.34 28.01 17.34c6.404 0 11.547 5.06 11.547 11.505c0 6.28-5.143 11.506-11.547 11.506m0-7.354c2.293 0 4.194-1.88 4.194-4.152c0-2.293-1.9-4.172-4.194-4.172c-2.313 0-4.214 1.88-4.214 4.172c0 2.273 1.9 4.152 4.214 4.152"/>',
    'placemark-fill': '<path fill="currentColor" d="M28 4c9.389 0 17 7 17 19c0 9.13-9.841 22.313-14.548 28.096c-1.354 1.604-3.627 1.54-4.903 0C20.843 45.316 11 32.132 11 23c0-12 7.611-19 17-19m0 11a6 6 0 1 0 0 12a6 6 0 0 0 0-12"/>',
    'photo': '<path fill="currentColor" d="M7.715 49.574h40.57c4.899 0 7.36-2.437 7.36-7.265V13.69c0-4.828-2.461-7.265-7.36-7.265H7.715C2.84 6.426.355 8.84.355 13.69v28.62c0 4.851 2.485 7.265 7.36 7.265m31.57-21.633c-1.055-.937-2.25-1.43-3.515-1.43c-1.313 0-2.462.446-3.54 1.407l-10.593 9.469l-4.336-3.938c-.985-.867-2.04-1.336-3.164-1.336c-1.032 0-2.04.446-3 1.313L4.129 39.73V13.88c0-2.438 1.312-3.68 3.656-3.68h40.43c2.32 0 3.656 1.242 3.656 3.68v25.875Zm-21.469.258c3.024 0 5.508-2.484 5.508-5.531c0-3.023-2.484-5.531-5.508-5.531c-3.046 0-5.53 2.508-5.53 5.531a5.54 5.54 0 0 0 5.53 5.531"/>',
    'photo-fill': '<path fill="currentColor" d="M7.715 49.574h40.57c4.899 0 7.36-2.437 7.36-7.265V13.69c0-4.828-2.461-7.265-7.36-7.265H7.715C2.84 6.426.355 8.84.355 13.69v28.62c0 4.851 2.485 7.265 7.36 7.265m10.218-21c-3.187 0-5.789-2.601-5.789-5.789c0-3.164 2.602-5.789 5.79-5.789c3.164 0 5.765 2.625 5.765 5.79c0 3.187-2.601 5.788-5.766 5.788M7.762 45.801c-2.25 0-3.633-1.36-3.633-3.657v-1.43l7.195-6.28c1.031-.914 2.156-1.383 3.211-1.383c1.125 0 2.32.469 3.352 1.43l4.5 4.03l11.18-9.937c1.171-1.031 2.46-1.5 3.773-1.5c1.289 0 2.625.492 3.75 1.524l10.78 9.984v3.61c0 2.25-1.405 3.609-3.632 3.609Z"/>',
    'text-bubble-fill': '<path fill="currentColor" d="M16.094 52.316c.937 0 1.594-.468 2.695-1.5l8.484-7.734l15.82.023c6.985.024 10.735-3.867 10.735-10.734V14.418c0-6.867-3.75-10.734-10.734-10.734H12.906c-6.96 0-10.734 3.843-10.734 10.734v17.953c0 6.89 3.773 10.734 10.734 10.711h1.102v6.82c0 1.453.773 2.414 2.086 2.414M14.898 16.81c-.843 0-1.5-.657-1.5-1.524c0-.773.657-1.453 1.5-1.453h26.227c.82 0 1.5.68 1.5 1.453a1.5 1.5 0 0 1-1.5 1.524Zm0 8.39a1.48 1.48 0 0 1-1.5-1.5a1.49 1.49 0 0 1 1.5-1.476h26.227c.82 0 1.5.68 1.5 1.476c0 .844-.68 1.5-1.5 1.5Zm0 8.414c-.843 0-1.5-.68-1.5-1.5c0-.867.657-1.5 1.5-1.5h17.063c.797 0 1.477.633 1.477 1.5c0 .82-.68 1.5-1.477 1.5Z"/>',
    'folder-fill': '<path fill="currentColor" d="M47.57 10.563H24.766c-1.594 0-2.555-.399-3.727-1.383l-1.43-1.196c-1.547-1.289-2.742-1.734-5.062-1.734H7.562c-4.101 0-6.468 2.344-6.468 7.078v6.258h53.812v-1.781c0-4.828-2.46-7.242-7.336-7.242M8.453 49.75h39.82c4.195 0 6.633-2.437 6.633-7.266v-19.71H1.094v19.71c0 4.852 2.484 7.266 7.359 7.266"/>',
    'doc-text-fill': '<path fill="currentColor" d="M15.555 53.125h24.89c4.852 0 7.266-2.461 7.266-7.336V24.508H30.742c-3 0-4.406-1.43-4.406-4.43V2.875H15.555c-4.828 0-7.266 2.484-7.266 7.36v35.554c0 4.898 2.438 7.336 7.266 7.336m15.258-31.828h16.64c-.164-.961-.844-1.899-1.945-3.047L32.57 5.102c-1.078-1.125-2.062-1.805-3.047-1.97v16.9c0 .843.446 1.265 1.29 1.265m-11.836 13.36c-.961 0-1.641-.68-1.641-1.594c0-.915.68-1.594 1.64-1.594h18.07c.938 0 1.665.68 1.665 1.593c0 .915-.727 1.594-1.664 1.594Zm0 8.929c-.961 0-1.641-.68-1.641-1.594s.68-1.594 1.64-1.594h18.07c.938 0 1.665.68 1.665 1.594s-.727 1.594-1.664 1.594Z"/>',
    'trash': '<path fill="currentColor" d="m44.524 48.66l1.617-34.265h2.343c.961 0 1.735-.797 1.735-1.758s-.774-1.782-1.735-1.782H38.242V7.34c0-3.352-2.273-5.531-5.882-5.531h-8.766c-3.61 0-5.86 2.18-5.86 5.53v3.516H7.54c-.937 0-1.758.82-1.758 1.782c0 .96.82 1.758 1.758 1.758h2.344L11.5 48.684c.164 3.375 2.39 5.507 5.766 5.507h21.492c3.351 0 5.601-2.156 5.765-5.53M21.484 7.574c0-1.336.985-2.273 2.391-2.273h8.227c1.43 0 2.414.937 2.414 2.273v3.281H21.484Zm-3.867 43.102c-1.36 0-2.367-1.032-2.437-2.39l-1.64-33.891h28.85l-1.546 33.89c-.07 1.383-1.055 2.39-2.438 2.39Zm17.344-4.125c.773 0 1.36-.633 1.383-1.524l.703-24.75c.023-.89-.586-1.547-1.383-1.547c-.726 0-1.336.68-1.36 1.524l-.702 24.773c-.024.844.562 1.524 1.359 1.524m-13.898 0c.797 0 1.382-.68 1.359-1.524l-.703-24.773c-.024-.844-.656-1.524-1.383-1.524c-.797 0-1.383.657-1.36 1.547l.727 24.75c.024.891.586 1.524 1.36 1.524m8.367-1.524V20.254c0-.844-.633-1.524-1.407-1.524c-.773 0-1.43.68-1.43 1.524v24.773c0 .844.657 1.524 1.43 1.524c.75 0 1.407-.68 1.407-1.524"/>',
    'hourglass': '<path fill="currentColor" d="M16.516 49.574h22.757c2.391 0 3.82-1.312 3.82-3.843v-.61c.024-6.469-6.866-11.719-9.89-14.578c-.844-.797-1.289-1.523-1.289-2.578s.445-1.758 1.29-2.578c3-2.907 9.89-7.828 9.89-14.555v-.562c0-2.532-1.43-3.844-3.82-3.844H16.515c-2.344 0-3.633 1.312-3.633 3.633v.773c0 6.727 6.89 11.648 9.914 14.555c.844.82 1.289 1.523 1.289 2.578s-.445 1.781-1.29 2.578c-3.023 2.86-9.913 8.11-9.913 14.578v.82c0 2.32 1.289 3.633 3.633 3.633m2.437-3.21c-1.125 0-1.476-1.243-.375-2.063l8.016-5.977c.258-.21.398-.351.398-.703V26.348c0-1.266-.258-1.899-1.148-2.649c-1.336-1.125-3.867-2.906-5.016-4.523c-.469-.656-.422-1.195.164-1.195h13.992c.586 0 .633.539.164 1.195c-1.148 1.617-3.656 3.398-5.015 4.523c-.89.75-1.149 1.383-1.149 2.649V37.62c0 .352.141.492.399.703l8.039 5.977c1.101.82.726 2.062-.375 2.062Z"/>',
    'arrow-2-circlepath': '<path fill="currentColor" d="M53.949 26.303h-3.087c-1.24-11.47-11.11-20.597-22.873-20.597c-6.851 0-13.07 3.11-17.307 8c-.857.97-.722 2.163.157 2.794c.902.631 1.96.429 2.705-.405a19.12 19.12 0 0 1 14.445-6.558a19.074 19.074 0 0 1 18.997 16.766h-3.358c-1.6 0-2.028 1.082-1.15 2.321l5.026 7.189c.721 1.037 1.803 1.06 2.547 0l5.047-7.166c.902-1.262.474-2.344-1.149-2.344m-51.898 4.8h3.087c1.24 11.47 11.11 20.575 22.85 20.575c6.896 0 13.116-3.133 17.353-8c.811-.97.698-2.186-.158-2.817c-.901-.631-1.96-.406-2.704.428c-3.47 4.034-8.654 6.558-14.49 6.558A19.05 19.05 0 0 1 9.014 31.103h3.358c1.6 0 2.028-1.104 1.15-2.32l-5.049-7.19c-.72-1.036-1.78-1.059-2.524 0L.901 28.76C0 30 .428 31.104 2.051 31.104"/>',
    'square-pencil': '<path fill="currentColor" d="m48.777 9.977l1.688-1.735c.82-.82.82-1.969.023-2.742l-.54-.562c-.725-.727-1.874-.633-2.647.117L45.59 6.742ZM21.801 34.352l4.57-1.993l20.696-20.671l-3.212-3.165l-20.671 20.672l-2.11 4.407c-.187.398.281.937.727.75m-9.727 17.437H39.59c4.218 0 6.656-2.437 6.656-7.266V18.437l-3.773 3.774v22.125c0 2.437-1.313 3.68-2.93 3.68H12.144c-2.343 0-3.656-1.243-3.656-3.68V17.734c0-2.437 1.313-3.703 3.656-3.703h20.274l3.773-3.773H12.074c-4.875 0-7.36 2.437-7.36 7.265v27c0 4.852 2.485 7.266 7.36 7.266"/>',
    'chat-bubble': '<path fill="currentColor" d="M19.504 43.53a8.5 8.5 0 0 1 4.611-.288a28 28 0 0 0 3.885.273c12.462 0 22.281-8.24 22.281-17.977S40.461 7.562 28 7.562c-12.463 0-22.281 8.24-22.281 17.976c0 5.027 2.605 9.786 7.173 13.19a39 39 0 0 0 1.007.703c-.02-.013.055.037-.047-.024l.19.113l.178.131c1.822 1.342 2.692 3.139 2.814 5.098c.978-.543 1.917-1.03 2.47-1.22M2.17 25.56C2.17 13.59 13.733 3.885 28 3.885c14.265 0 25.83 9.704 25.83 21.673c0 11.971-11.565 21.676-25.83 21.676c-1.549 0-3.063-.115-4.537-.333l-.009-.002c-3.489-.832-4.966 3.048-12.917 5.06c-1.633.414-1.83.002-.579-1.325c2.264-2.396 4.446-6.302 2.178-7.972c-.07-.04-.944-.644-1.277-.888c-5.33-3.97-8.689-9.767-8.689-16.216"/>',
    'arrow-2-squarepath': '<path fill="currentColor" d="M40.131 7.904h-18.27c-1.28 0-2.02.65-1.997 1.795s.718 1.818 1.997 1.818h18.203c2.245 0 3.501 1.19 3.501 3.524v24.375l-3.366-3.59l-2.133-2.11c-.763-.741-1.84-.831-2.603-.068s-.718 1.863.045 2.626l7.564 7.519c1.459 1.459 3.097 1.459 4.556 0l7.564-7.519c.785-.763.808-1.863.045-2.626s-1.818-.696-2.582.067l-2.154 2.11l-3.322 3.569V14.862c0-4.646-2.379-6.958-7.048-6.958m-24.24 41.32h18.27c1.28 0 2.02-.65 1.998-1.795c-.023-1.167-.719-1.818-1.998-1.818H15.936c-2.245 0-3.48-1.19-3.48-3.524V17.712l3.345 3.569l2.155 2.132c.763.74 1.818.83 2.604.045c.763-.74.718-1.84-.045-2.604l-7.564-7.541c-1.482-1.437-3.098-1.437-4.58 0L.809 20.854C.9 21.618 0 22.717.763 23.458c.763.786 1.84.696 2.604-.045l2.154-2.132l3.322-3.546v24.532c0 4.646 2.357 6.958 7.048 6.958"/>',
    'camera-fill': '<path fill="currentColor" d="M7.809 50.348H48.19c4.875 0 7.36-2.438 7.36-7.266V18.543c0-4.828-2.485-7.242-7.36-7.242h-5.484c-1.828 0-2.39-.375-3.445-1.547l-1.899-2.11c-1.148-1.288-2.343-1.992-4.781-1.992h-9.328c-2.414 0-3.61.704-4.781 1.992l-1.899 2.11c-1.031 1.148-1.617 1.547-3.445 1.547h-5.32c-4.875 0-7.36 2.414-7.36 7.242v24.539c0 4.828 2.485 7.266 7.36 7.266m20.18-7.5c-7.079 0-12.774-5.696-12.774-12.82c0-7.126 5.695-12.82 12.773-12.82c7.125 0 12.797 5.694 12.797 12.82c0 7.124-5.695 12.82-12.797 12.82m16.851-18.54c-1.594 0-2.906-1.288-2.906-2.882a2.906 2.906 0 1 1 5.812 0c0 1.594-1.312 2.883-2.906 2.883m-16.85 14.977a9.247 9.247 0 0 0 9.258-9.258a9.247 9.247 0 0 0-9.258-9.257c-5.11 0-9.234 4.125-9.234 9.257c0 5.133 4.148 9.258 9.234 9.258"/>',
    'sparkles': '<path fill="currentColor" d="M26.688 12.66c.28 0 .421-.164.492-.422c.726-3.914.68-4.008 4.758-4.781c.28-.047.445-.21.445-.492c0-.281-.164-.445-.446-.492c-4.054-.82-3.937-.914-4.757-4.782c-.07-.257-.211-.421-.492-.421s-.422.164-.493.421c-.82 3.868-.68 3.961-4.757 4.782c-.258.046-.446.21-.446.492c0 .281.188.445.445.492c4.079.82 4.032.867 4.758 4.781c.07.258.211.422.492.422M15.344 28.785c.445 0 .75-.281.797-.703c.843-6.258 1.054-6.258 7.523-7.5c.422-.07.727-.352.727-.797c0-.422-.305-.726-.727-.797c-6.469-.89-6.703-1.101-7.523-7.476c-.047-.422-.352-.727-.797-.727c-.422 0-.727.305-.774.75c-.773 6.281-1.101 6.258-7.523 7.453c-.422.094-.727.375-.727.797c0 .469.305.727.82.797c6.376 1.031 6.657 1.195 7.43 7.453c.047.469.352.75.774.75m15.89 25.946c.61 0 1.055-.446 1.172-1.079c1.664-12.843 3.469-14.789 16.172-16.195c.656-.07 1.102-.562 1.102-1.172s-.446-1.078-1.102-1.172c-12.703-1.406-14.508-3.351-16.172-16.195c-.117-.633-.562-1.055-1.172-1.055s-1.054.422-1.148 1.055c-1.664 12.844-3.492 14.789-16.172 16.195c-.68.094-1.125.563-1.125 1.172c0 .61.445 1.102 1.125 1.172c12.656 1.664 14.414 3.375 16.172 16.195c.094.633.539 1.078 1.148 1.078"/>',
    'battery-100': '<path fill="currentColor" d="M9.463 42h31.385c3.03 0 5.582-.283 7.39-2.091s2.056-4.324 2.056-7.355v-9.09c0-3.031-.248-5.565-2.056-7.355C46.413 14.3 43.878 14 40.848 14H9.41c-2.977 0-5.529.301-7.337 2.109C.266 17.916 0 20.433 0 23.41v9.144c0 3.03.266 5.565 2.073 7.355C3.881 41.717 6.433 42 9.463 42m-.496-2.853c-1.825 0-3.74-.248-4.802-1.311c-1.082-1.082-1.312-2.96-1.312-4.785V23.02c0-1.861.23-3.775 1.294-4.839c1.08-1.08 3.013-1.329 4.873-1.329h32.324c1.808 0 3.74.266 4.803 1.33c1.08 1.08 1.294 2.959 1.294 4.784V33.05c0 1.825-.231 3.703-1.294 4.785c-1.063 1.08-2.995 1.31-4.803 1.31Zm-.354-2.41h33.086c1.311 0 2.038-.178 2.605-.727c.567-.567.726-1.311.726-2.605V22.613c0-1.312-.177-2.038-.726-2.605c-.567-.567-1.294-.727-2.605-.727H8.613c-1.312 0-2.038.16-2.605.727S5.28 21.3 5.28 22.613v10.792c0 1.294.16 2.038.727 2.605c.567.55 1.293.727 2.605.727m44.109-4.254c1.4-.088 3.278-1.878 3.278-4.59c0-2.693-1.879-4.483-3.278-4.571Z"/>',
    'headphones': '<path fill="currentColor" d="M5.523 41.242H6.79c.375 0 .586-.234.586-.586V27.438c0-11.11 8.39-18.329 20.625-18.329c12.258 0 20.625 7.22 20.625 18.329v13.218c0 .352.211.586.586.586h1.266c1.03 0 1.757-.656 1.757-1.617V26.57c0-12.445-9.82-21.093-23.437-21.093h-1.594c-13.617 0-23.437 8.648-23.437 21.093v13.055c0 .96.75 1.617 1.757 1.617m6.75 9.281h2.204c2.882 0 4.5-1.523 4.5-4.218V36.18c0-2.696-1.618-4.22-4.5-4.22h-2.204c-1.57 0-2.437.845-2.437 2.392v13.78c0 1.571.867 2.391 2.437 2.391m29.274 0h2.203c1.594 0 2.484-.82 2.484-2.39V34.352c0-1.547-.89-2.391-2.484-2.391h-2.203c-2.86 0-4.477 1.523-4.477 4.219v10.125c0 2.695 1.617 4.218 4.477 4.218"/>',
    'person-crop-circle-fill': '<path fill="currentColor" d="M28 51.906c13.055 0 23.906-10.828 23.906-23.906c0-13.055-10.875-23.906-23.93-23.906C14.899 4.094 4.095 14.945 4.095 28c0 13.078 10.828 23.906 23.906 23.906M28 14.5c4.477 0 8.039 3.938 8.039 8.672c0 5.039-3.54 8.883-8.04 8.836c-4.522-.047-8.038-3.797-8.038-8.836C19.914 18.437 23.5 14.5 28 14.5m14.25 27.375l.07.305c-3.61 3.843-8.953 6.047-14.32 6.047c-5.39 0-10.734-2.204-14.344-6.047l.07-.305c2.04-2.812 7.055-5.883 14.274-5.883c7.195 0 12.234 3.07 14.25 5.883"/>',
    'paintbrush-fill': '<path fill="currentColor" d="m19.316 22.738l15.657 15.657c1.758 1.757 3.586 1.476 5.226-.165l11.625-11.578c1.64-1.64 1.899-3.468.14-5.226l-2.367-2.344c-2.788 2.484-10.617 8.063-11.835 6.844c-.399-.399-.07-.75.164-.985c2.578-2.648 6.023-6.867 6.469-11.109L32.043 1.48C30.59.4 28.433.8 27.262 1.738c-2.367 3.352-2.32 8.953-7.946 15.657c-1.546 1.875-1.804 3.539 0 5.343M5.488 52.832c3.094 3.047 6.985 3.14 9.75.375c2.18-2.156 4.453-7.945 6.024-10.64l6.562 6.538c1.875 1.876 3.961 1.922 5.719.165l1.477-1.5c1.757-1.758 1.71-3.844-.141-5.72L16.293 23.466c-1.875-1.899-3.937-1.945-5.719-.14L9.098 24.8c-1.805 1.781-1.758 3.82.14 5.719l6.516 6.539c-2.672 1.57-8.484 3.867-10.64 6.023c-2.837 2.813-2.696 6.727.374 9.75m3.188-3.305c-.774-.797-.797-2.062 0-2.859c.82-.797 2.086-.797 2.883 0c.797.82.797 2.039 0 2.86s-2.063.843-2.883 0"/>',
    'person-2-fill': '<path fill="currentColor" d="M38.723 28.549c4.417 0 8.217-3.944 8.217-9.08c0-5.074-3.82-8.833-8.217-8.833c-4.396 0-8.217 3.841-8.217 8.874c0 5.095 3.8 9.039 8.217 9.039m-23.645.473c3.821 0 7.15-3.452 7.15-7.91c0-4.416-3.35-7.683-7.15-7.683c-3.82 0-7.19 3.349-7.169 7.725c0 4.416 3.328 7.868 7.17 7.868M3.616 47.572h15.612c-2.136-3.102.473-9.347 4.89-12.757c-2.28-1.52-5.219-2.65-9.06-2.65C5.793 32.164 0 39.004 0 44.695c0 1.85 1.027 2.877 3.616 2.877m22.186 0h25.822c3.225 0 4.376-.925 4.376-2.733c0-5.3-6.636-12.613-17.297-12.613c-10.641 0-17.277 7.313-17.277 12.614c0 1.807 1.15 2.732 4.376 2.732"/>',
    'chat-bubble-2-fill': '<path fill="currentColor" d="M42.195 11.706C50.233 14.058 56 20.489 56 28.052c0 5.148-2.674 9.775-6.917 12.945l-.37.263l-.587.406l-.06.04c-1.49 1.1-.568 3.414.812 5.265l.256.33q.13.163.263.319l.268.304l.237.256l.178.205c.535.645.483.922-.154.855l-.208-.03a5 5 0 0 1-.379-.083a20 20 0 0 1-3.947-1.432l-.472-.239q-.228-.12-.443-.238l-.415-.235l-.392-.232l-1.526-.937l-.301-.174l-.293-.157c-.772-.396-1.48-.593-2.332-.43l-.169.036a24.6 24.6 0 0 1-5.684.179c8.822-3.42 14.944-10.909 14.944-19.597c0-5.242-2.228-10.047-5.934-13.785zM22.601 7c12.482 0 22.602 8.492 22.602 18.964c0 10.475-10.12 18.966-22.602 18.966q-1.695-.002-3.322-.203l-.655-.09c-.905-.215-1.655-.07-2.443.29l-.298.143l-.304.163l-.312.178l-.83.507l-.545.336l-.588.354l-.42.242l-.445.246l-.233.123l-.487.247a22 22 0 0 1-4.675 1.663l-.242.044c-.821.123-.918-.177-.286-.933l.19-.217l.109-.117q.135-.144.27-.294l.265-.308l.262-.321l.253-.332l.245-.341l.232-.348q.057-.087.111-.176l.211-.355c.981-1.725 1.364-3.538.056-4.5l-.953-.66l-.164-.118C2.94 36.68 0 31.607 0 25.964C0 15.492 10.117 7 22.601 7"/>',
    'bell-fill': '<path fill="currentColor" d="M9.426 43.246h37.148c2.227 0 3.54-1.148 3.54-2.836c0-2.344-2.368-4.453-4.407-6.539c-1.547-1.617-1.969-4.945-2.133-7.64c-.187-9-2.554-15.211-8.812-17.461c-.867-3.047-3.305-5.485-6.75-5.485c-3.47 0-5.883 2.438-6.774 5.485c-6.234 2.25-8.625 8.46-8.789 17.46c-.187 2.696-.586 6.024-2.156 7.641c-2.016 2.086-4.406 4.195-4.406 6.54c0 1.687 1.336 2.835 3.539 2.835m11.437 3.188c.282 3.422 3.164 6.28 7.149 6.28c3.96 0 6.843-2.858 7.148-6.28Z"/>',
    'wand-stars': '<path fill="currentColor" d="M21.871 15.566c.281 0 .422-.164.469-.421c.797-3.75.75-3.891 4.664-4.688c.281-.047.445-.21.445-.469c0-.281-.164-.445-.445-.492c-3.914-.797-3.867-.937-4.664-4.664c-.047-.258-.188-.445-.469-.445s-.422.187-.492.445c-.774 3.727-.727 3.867-4.664 4.664c-.258.047-.445.211-.445.492c0 .258.187.422.445.469c3.937.797 3.89.938 4.664 4.688c.07.257.21.421.492.421m19.36 8.274c.328 0 .515-.211.562-.516c.82-4.453.844-4.734 5.554-5.555c.305-.046.54-.257.54-.585c0-.329-.235-.516-.54-.586c-4.71-.797-4.734-1.078-5.554-5.532c-.047-.304-.234-.539-.562-.539s-.54.235-.586.54c-.797 4.453-.82 4.734-5.532 5.53c-.328.071-.539.258-.539.587s.211.539.54.585c4.71.82 4.734 1.102 5.53 5.555c.047.305.258.516.587.516M9.027 30.566c.329 0 .516-.234.563-.539c.82-4.453.844-4.734 5.555-5.53c.304-.071.539-.259.539-.587s-.235-.539-.54-.586c-4.71-.82-4.734-1.101-5.554-5.555c-.047-.304-.235-.515-.563-.515s-.539.21-.585.515c-.82 4.454-.82 4.735-5.532 5.555c-.328.047-.539.258-.539.586s.211.516.54.586c4.71.797 4.71 1.078 5.53 5.531c.047.305.258.54.586.54m40.008 20.04c1.008 1.007 2.695 1.007 3.61 0c.984-1.032.984-2.626 0-3.61l-22.266-22.36c-.984-.984-2.672-.984-3.61 0c-.984 1.032-.96 2.65 0 3.634ZM35.418 34.504l-6.867-6.89c-.422-.423-.54-.868-.14-1.29c.398-.375.843-.281 1.288.164l6.89 6.89ZM20.16 50.98c.422 0 .727-.305.774-.75c.773-6.258 1.078-6.422 7.43-7.454c.515-.093.82-.328.82-.797c0-.445-.305-.726-.727-.796c-6.398-1.22-6.75-1.196-7.523-7.453c-.047-.446-.352-.75-.774-.75c-.445 0-.75.304-.797.726c-.82 6.352-1.054 6.563-7.523 7.477c-.422.047-.727.351-.727.797c0 .445.305.703.727.796c6.469 1.242 6.68 1.242 7.523 7.5a.774.774 0 0 0 .797.703"/>',
    'globe': '<path fill="currentColor" d="M28.023 51.273c12.727 0 23.25-10.546 23.25-23.273C51.274 15.297 40.727 4.727 28 4.727S4.727 15.297 4.727 28c0 12.727 10.57 23.273 23.296 23.273m-6.75-35.414c1.383-3.492 3.282-6 5.368-6.773v7.312a34 34 0 0 1-5.368-.539m8.063-6.773c2.086.773 4.008 3.281 5.367 6.773a34 34 0 0 1-5.367.54Zm4.945.656c2.508.867 4.782 2.203 6.68 3.961c-1.031.586-2.227 1.078-3.563 1.5c-.843-2.18-1.922-4.031-3.117-5.46m-19.265 3.961a19.5 19.5 0 0 1 6.703-3.96c-1.219 1.429-2.274 3.28-3.14 5.46c-1.313-.422-2.509-.914-3.563-1.5m24.609 12.938c-.117-3.258-.61-6.282-1.383-8.953c1.758-.54 3.305-1.22 4.617-2.016c2.485 3 4.102 6.797 4.383 10.969Zm-30.867 0a19.05 19.05 0 0 1 4.383-10.97c1.289.798 2.859 1.477 4.593 2.017c-.773 2.671-1.242 5.695-1.359 8.953Zm20.578 0v-7.547a37 37 0 0 0 6.234-.727a36.2 36.2 0 0 1 1.29 8.274Zm-10.195 0a33.8 33.8 0 0 1 1.289-8.274c1.922.399 4.03.656 6.21.727v7.547ZM8.758 29.336h7.617c.094 3.305.586 6.398 1.36 9.094c-1.712.539-3.258 1.195-4.547 1.992a19.3 19.3 0 0 1-4.43-11.086m10.36 0h7.523v7.687c-2.18.07-4.29.305-6.211.727c-.727-2.531-1.196-5.414-1.313-8.414m10.218 7.687v-7.687h7.523c-.093 3-.562 5.883-1.289 8.414c-1.945-.422-4.031-.656-6.234-.727m8.906 1.407c.797-2.696 1.266-5.79 1.383-9.094h7.617a18.9 18.9 0 0 1-4.43 11.086c-1.289-.774-2.835-1.453-4.57-1.992m-16.969 1.828a34 34 0 0 1 5.368-.54v7.313c-2.086-.773-3.985-3.281-5.368-6.773m8.063-.54c1.945.048 3.727.235 5.367.54c-1.36 3.492-3.281 6-5.367 6.773Zm-14.25 2.65a19 19 0 0 1 3.492-1.454c.844 2.11 1.852 3.89 3.024 5.32a19.1 19.1 0 0 1-6.516-3.867m22.312-1.454q1.97.597 3.516 1.477a19.2 19.2 0 0 1-6.539 3.867c1.172-1.43 2.203-3.235 3.023-5.344"/>',
    'mic-fill': '<path fill="currentColor" d="M35.102 28V11.266c0-4.336-2.93-7.547-7.102-7.547s-7.102 3.21-7.102 7.547V28c0 4.313 2.93 7.547 7.102 7.547s7.102-3.234 7.102-7.547M17.055 48.742c-.938 0-1.758.844-1.758 1.781c0 .938.82 1.758 1.758 1.758h21.89c.938 0 1.758-.82 1.758-1.758c0-.937-.82-1.78-1.758-1.78h-9.187v-5.134c8.531-.75 14.18-7.054 14.18-15.632v-5.508c0-.914-.82-1.711-1.735-1.711c-.914 0-1.71.797-1.71 1.71v5.509c0 7.148-5.157 12.398-12.493 12.398s-12.492-5.25-12.492-12.398v-5.508c0-.914-.797-1.711-1.711-1.711s-1.735.797-1.735 1.71v5.509c0 8.578 5.649 14.882 14.157 15.632v5.133Z"/>',
    'square-grid-2x2-fill': '<path fill="currentColor" d="M34.434 26.066h10.664c3 0 4.476-1.5 4.476-4.593V10.996c0-3.094-1.476-4.57-4.476-4.57H34.434c-2.977 0-4.477 1.476-4.477 4.57v10.477c0 3.093 1.5 4.593 4.477 4.593m-23.532 0H21.59c2.976 0 4.476-1.5 4.476-4.593V10.996c0-3.094-1.5-4.57-4.476-4.57H10.902c-2.976 0-4.476 1.476-4.476 4.57v10.477c0 3.093 1.5 4.593 4.476 4.593m0 23.508H21.59c2.976 0 4.476-1.476 4.476-4.57v-10.5c0-3.07-1.5-4.57-4.476-4.57H10.902c-2.976 0-4.476 1.5-4.476 4.57v10.5c0 3.094 1.5 4.57 4.476 4.57m23.532 0h10.664c3 0 4.476-1.476 4.476-4.57v-10.5c0-3.07-1.476-4.57-4.476-4.57H34.434c-2.977 0-4.477 1.5-4.477 4.57v10.5c0 3.094 1.5 4.57 4.477 4.57"/>',
    'tray-full-fill': '<path fill="currentColor" d="M7.715 48.004h40.57c4.899 0 7.36-2.438 7.36-7.266V27.801c0-2.11-.352-3.094-1.336-4.453l-8.11-10.946c-2.554-3.492-3.96-4.406-8.11-4.406H17.91c-4.148 0-5.555.914-8.11 4.406L1.692 23.348C.707 24.707.355 25.69.355 27.8v12.937c0 4.852 2.485 7.266 7.36 7.266m20.273-13.57c-3.515 0-5.765-3.047-5.765-5.93v-.07c0-1.055-.633-2.04-1.922-2.04H5.348c-.774 0-.938-.656-.563-1.171l8.672-11.907c1.101-1.5 2.484-2.039 4.195-2.039h20.696c1.71 0 3.093.54 4.195 2.04l8.648 11.906c.375.515.211 1.172-.562 1.172H35.7c-1.289 0-1.922.984-1.922 2.039v.07c0 2.883-2.25 5.93-5.789 5.93m9.867-19.711H18.168c-.656 0-1.125.492-1.125 1.125c0 .632.469 1.125 1.125 1.125h19.687c.633 0 1.102-.492 1.102-1.125s-.469-1.125-1.102-1.125m3.118 5.297H15.05c-.68 0-1.172.585-1.172 1.218a1.16 1.16 0 0 0 1.172 1.172h25.922c.656 0 1.148-.539 1.148-1.172s-.492-1.218-1.148-1.218"/>',
    'list-bullet': '<path fill="currentColor" d="M7.34 16.762a2.936 2.936 0 0 0 2.953-2.93a2.94 2.94 0 0 0-2.953-2.953a2.956 2.956 0 0 0-2.953 2.953c0 1.617 1.336 2.93 2.953 2.93m10.36-1.055h32.015c1.078 0 1.898-.82 1.898-1.875c0-1.078-.82-1.898-1.898-1.898H17.699c-1.055 0-1.875.82-1.875 1.898a1.85 1.85 0 0 0 1.875 1.875M7.34 30.941a2.94 2.94 0 0 0 2.953-2.953a2.94 2.94 0 0 0-2.953-2.953a2.956 2.956 0 0 0-2.953 2.953a2.956 2.956 0 0 0 2.953 2.953m10.36-1.054h32.015a1.876 1.876 0 0 0 1.898-1.899c0-1.054-.82-1.875-1.898-1.875H17.699c-1.055 0-1.875.82-1.875 1.875s.82 1.899 1.875 1.899M7.34 45.12a2.956 2.956 0 0 0 2.953-2.953a2.94 2.94 0 0 0-2.953-2.953a2.956 2.956 0 0 0-2.953 2.953A2.97 2.97 0 0 0 7.34 45.12m10.36-1.078h32.015c1.078 0 1.898-.82 1.898-1.875c0-1.078-.82-1.898-1.898-1.898H17.699c-1.055 0-1.875.82-1.875 1.898a1.85 1.85 0 0 0 1.875 1.875"/>',
    'waveform': '<path fill="currentColor" d="M24.59 49.574c.96 0 1.664-.726 1.664-1.64V8.066c0-.914-.703-1.64-1.664-1.64c-.938 0-1.64.726-1.64 1.64v39.868c0 .914.702 1.64 1.64 1.64m13.64-4.687c.938 0 1.641-.75 1.641-1.664V12.777c0-.914-.703-1.664-1.64-1.664c-.938 0-1.665.75-1.665 1.664v30.446c0 .914.727 1.664 1.664 1.664M17.793 41.09c.938 0 1.64-.727 1.64-1.64v-22.9c0-.913-.703-1.64-1.64-1.64c-.961 0-1.664.727-1.664 1.64v22.9c0 .913.703 1.64 1.664 1.64m13.617-2.531c.938 0 1.664-.727 1.664-1.641V19.082c0-.914-.726-1.64-1.664-1.64s-1.64.726-1.64 1.64v17.836c0 .914.703 1.64 1.64 1.64m13.64-4.196c.938 0 1.641-.75 1.641-1.664V23.3c0-.914-.703-1.664-1.64-1.664a1.64 1.64 0 0 0-1.664 1.664v9.398a1.64 1.64 0 0 0 1.664 1.664m-34.077-1.851c.937 0 1.64-.727 1.64-1.64v-5.743c0-.914-.703-1.64-1.64-1.64c-.961 0-1.664.726-1.664 1.64v5.742c0 .914.703 1.64 1.664 1.64"/>',
    'arrow-clockwise': '<path fill="currentColor" d="M27.145 26.184c.562 0 1.007-.188 1.359-.54l9.656-9.703a1.9 1.9 0 0 0 .586-1.406c0-.515-.21-1.031-.586-1.406l-9.656-9.797c-.328-.375-.797-.562-1.383-.562c-1.031 0-1.828.843-1.828 1.921c0 .493.164.961.516 1.336l6.257 6.14a24 24 0 0 0-4.078-.374A20.626 20.626 0 0 0 7.293 32.488c0 11.508 9.21 20.743 20.695 20.743a20.67 20.67 0 0 0 20.719-20.743c0-1.125-.797-1.945-1.969-1.945c-1.101 0-1.804.82-1.804 1.945a16.9 16.9 0 0 1-16.946 16.969c-9.398 0-16.922-7.547-16.922-16.969a16.855 16.855 0 0 1 16.922-16.922c1.805 0 3.422.141 4.852.446l-7.008 6.96a1.84 1.84 0 0 0-.539 1.337c0 1.078.797 1.875 1.852 1.875"/>',
    'play-fill': '<path fill="currentColor" d="M13.094 47.84c.937 0 1.734-.375 2.672-.914l27.328-15.797c1.945-1.149 2.625-1.899 2.625-3.14c0-1.243-.68-1.993-2.625-3.118L15.766 9.051c-.938-.54-1.735-.89-2.672-.89c-1.735 0-2.813 1.312-2.813 3.35v32.954c0 2.039 1.078 3.375 2.813 3.375"/>',
    'pause-fill': '<path fill="currentColor" d="M16.832 47.09h5.32c2.063 0 3.117-1.078 3.117-3.14V12.026c0-2.132-1.054-3.117-3.117-3.117h-5.32c-2.062 0-3.14 1.078-3.14 3.117V43.95c0 2.063 1.078 3.14 3.14 3.14m17.016 0h5.32c2.063 0 3.14-1.078 3.14-3.14V12.026c0-2.132-1.078-3.117-3.14-3.117h-5.32c-2.063 0-3.117 1.078-3.117 3.117V43.95c0 2.063 1.054 3.14 3.117 3.14"/>',
    'backward-end-fill': '<path fill="currentColor" d="M9.25 47.09h5.32c2.063 0 3.117-1.078 3.117-3.14V28.878a3.7 3.7 0 0 1-.117-.89c0-.329.047-.634.117-.915V12.027c0-2.132-1.054-3.117-3.117-3.117H9.25c-2.062 0-3.14 1.078-3.14 3.117V43.95c0 2.063 1.077 3.14 3.14 3.14m37.266-.703c1.851 0 3.375-1.383 3.375-4.008V13.598c0-2.625-1.524-4.032-3.375-4.032c-.938 0-1.735.305-2.696.868L19.938 24.496c-1.266.75-1.97 1.617-2.25 2.578v1.805c.28.984.984 1.828 2.25 2.601L43.82 45.52c.961.562 1.758.867 2.696.867"/>',
    'forward-end-fill': '<path fill="currentColor" d="M9.484 46.387c.961 0 1.758-.305 2.696-.867l23.883-14.04c1.289-.773 1.992-1.617 2.25-2.601v15.07c0 2.063 1.078 3.14 3.14 3.14h5.32c2.063 0 3.118-1.077 3.118-3.14V12.027c0-2.132-1.055-3.117-3.117-3.117h-5.32c-2.063 0-3.142 1.078-3.142 3.117v15.047c-.257-.96-.96-1.828-2.25-2.578L12.18 10.434c-.961-.563-1.735-.868-2.696-.868c-1.828 0-3.375 1.407-3.375 4.032v28.78c0 2.626 1.547 4.009 3.375 4.009"/>',
    'device-phone-portrait': '<path fill="currentColor" d="M38 2a4 4 0 0 1 4 4v44a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4zm-1 7H19a1 1 0 0 0-1 1v39a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1m-4 37a1 1 0 0 1 0 2H23a1 1 0 0 1 0-2zM31.5 5h-5a.5.5 0 1 0 0 1h5a.5.5 0 1 0 0-1m-7 0a.5.5 0 1 0 0 1a.5.5 0 0 0 0-1"/>',
    'lock-fill': '<path fill="currentColor" d="M28 4.258c-6.54 0-12.516 4.664-12.516 14.25v5.625c-2.53.305-3.773 1.828-3.773 4.828v17.883c0 3.375 1.547 4.898 4.664 4.898h23.25c3.117 0 4.664-1.523 4.664-4.898V28.938c0-3-1.242-4.594-3.773-4.875v-5.555c0-9.586-5.977-14.25-12.516-14.25m-8.742 13.734c0-6.539 3.89-10.125 8.742-10.125s8.742 3.586 8.742 10.125v6.047l-17.484.023Z"/>',
    'book-fill': '<path fill="currentColor" d="M17.09 44.898c3.89 0 6.492 1.454 7.64 2.274c.422.234 1.618.937 1.875.96V12.696c-1.523-2.836-6-5.132-10.64-5.132c-5.86 0-10.828 3.375-11.93 5.648v33.094c0 1.547.914 2.133 2.016 2.133c.89 0 1.476-.305 2.039-.774c1.383-1.242 4.64-2.766 9-2.766m21.844 0c4.359 0 7.594 1.524 9 2.766c.538.445 1.125.773 2.015.773c1.102 0 2.016-.585 2.016-2.132V13.21c-1.102-2.274-6.047-5.648-11.907-5.648c-4.64 0-9.117 2.296-10.64 5.132V48.18c.258-.024 1.453-.75 1.898-1.008c1.125-.82 3.727-2.274 7.618-2.274"/>',
    'gamecontroller-fill': '<path fill="currentColor" d="M7.39 46.806c2.658 0 4.481-.97 6.11-2.987l3.511-4.248c.505-.601 1.087-.892 1.669-.892h18.64c.582 0 1.164.29 1.65.892l3.51 4.248c1.649 2.017 3.453 2.987 6.13 2.987c4.422 0 7.39-2.948 7.39-7.487c0-1.94-.466-4.17-1.203-6.673c-1.183-3.976-3.258-9.388-5.256-13.578c-1.649-3.492-2.503-5.082-6.615-6.013c-3.666-.834-8.729-1.397-14.936-1.397s-11.27.563-14.916 1.397c-4.113.93-4.966 2.521-6.634 6.013c-1.979 4.19-4.054 9.602-5.237 13.578C.446 35.148 0 37.38 0 39.32c0 4.539 2.948 7.487 7.39 7.487m4.908-21.473c0-.97.582-1.57 1.61-1.57h3.472v-3.395c0-.99.582-1.59 1.552-1.59c.95 0 1.513.6 1.513 1.59v3.394h3.297c1.086 0 1.727.601 1.727 1.571c0 1.009-.64 1.63-1.727 1.63h-3.297v3.394c0 .99-.563 1.61-1.513 1.61c-.97 0-1.552-.62-1.552-1.61v-3.394h-3.472c-1.028 0-1.61-.621-1.61-1.63m24.77-3.026c0-1.59 1.242-2.812 2.793-2.812c1.572 0 2.794 1.222 2.794 2.812c0 1.572-1.222 2.774-2.794 2.774c-1.551 0-2.793-1.203-2.793-2.774m-5.703 5.742c0-1.59 1.223-2.813 2.794-2.813s2.773 1.222 2.773 2.813c0 1.571-1.202 2.793-2.773 2.793a2.76 2.76 0 0 1-2.794-2.793"/>',
    'envelope-fill': '<path fill="currentColor" d="M28.047 30.707c.984 0 1.875-.445 2.883-1.477L51.32 9.05c-.867-.843-2.484-1.241-4.804-1.241H8.78c-1.969 0-3.351.375-4.125 1.148l20.508 20.274c1.008 1.007 1.922 1.476 2.883 1.476M2.71 44.418l16.57-16.383L2.664 11.652c-.352.657-.54 1.782-.54 3.399v25.875c0 1.664.212 2.836.587 3.492m50.625-.023c.351-.68.54-1.829.54-3.47V15.052c0-1.57-.165-2.696-.517-3.328L36.812 28.035ZM9.484 48.19h37.734c1.97 0 3.329-.375 4.102-1.125L34.445 30.332l-1.57 1.57c-1.594 1.547-3.117 2.25-4.828 2.25s-3.235-.703-4.828-2.25l-1.57-1.57L4.796 47.043c.89.773 2.46 1.148 4.687 1.148"/>',
    'phone-fill': '<path fill="currentColor" d="M18.156 37.762c6.774 6.773 15.024 12 21.75 12c3.024 0 5.672-1.055 7.805-3.399c1.242-1.383 2.016-3 2.016-4.593c0-1.172-.446-2.297-1.57-3.094l-7.173-5.11c-1.101-.75-2.015-1.125-2.859-1.125c-1.078 0-2.016.61-3.094 1.664l-1.664 1.641a1.26 1.26 0 0 1-.89.375c-.375 0-.704-.14-.961-.258c-1.43-.773-3.914-2.906-6.235-5.203c-2.297-2.297-4.43-4.781-5.18-6.234a2 2 0 0 1-.257-.938c0-.304.093-.61.351-.867l1.64-1.71c1.056-1.079 1.665-2.017 1.665-3.095c0-.843-.375-1.757-1.148-2.859l-5.04-7.102c-.82-1.125-1.968-1.617-3.234-1.617c-1.547 0-3.164.703-4.523 2.04c-2.274 2.18-3.282 4.874-3.282 7.85c0 6.727 5.133 14.884 11.883 21.634"/>',
    'phone-down-fill': '<path fill="currentColor" d="M28.024 17.606c-10.149 0-19.688 2.132-24.446 6.89C1.445 26.652.344 29.254.485 32.395c.093 1.898.68 3.585 1.78 4.687c.845.844 1.97 1.313 3.305 1.102l8.696-1.477c1.312-.21 2.226-.61 2.812-1.219c.774-.75 1.008-1.875 1.008-3.351l.024-2.367c0-.375.163-.657.375-.891c.234-.281.585-.399.843-.469c1.594-.375 4.852-.726 8.696-.726c3.867 0 7.101.28 8.695.75c.234.07.562.21.82.445c.234.234.375.492.375.867l.024 2.39c.023 1.477.257 2.602 1.007 3.352c.61.61 1.524 1.008 2.836 1.219l8.578 1.453c1.383.235 2.555-.258 3.47-1.148c1.1-1.078 1.71-2.742 1.757-4.64c.07-3.165-1.125-5.767-3.234-7.876c-4.781-4.758-14.18-6.89-24.328-6.89"/>',
    'tray-arrow-up-fill': '<path fill="currentColor" d="M28.012 35.184c1.008 0 1.851-.844 1.851-1.828V9.496l-.14-3.516l1.57 1.665l3.562 3.773c.329.375.82.563 1.266.563c.984 0 1.71-.68 1.71-1.641c0-.492-.21-.867-.562-1.219l-7.898-7.664c-.492-.469-.89-.61-1.36-.61c-.491 0-.89.141-1.359.61L18.73 9.121c-.351.352-.562.727-.562 1.219c0 .96.703 1.64 1.687 1.64c.446 0 .961-.187 1.29-.562l3.562-3.773l1.57-1.664l-.14 3.515v23.86c0 .984.867 1.828 1.875 1.828M7.715 55.152h40.57c4.899 0 7.36-2.437 7.36-7.265V34.949c0-2.109-.305-3.117-1.336-4.453l-7.876-10.054c-2.835-3.633-3.96-4.36-8.109-4.36h-4.148v3.281h4.406c1.71 0 2.836.305 4.172 2.016l8.086 10.5c.914 1.195.609 1.664-.68 1.664H35.7c-1.29 0-1.923.984-1.923 2.04v.07c0 2.882-2.25 5.93-5.789 5.93c-3.515 0-5.765-3.048-5.765-5.93v-.07c0-1.056-.633-2.04-1.922-2.04H5.863c-1.336 0-1.547-.562-.703-1.664l8.04-10.43c1.382-1.758 2.507-2.086 4.218-2.086h4.43v-3.28h-4.172c-4.149 0-5.25.726-8.156 4.429l-7.83 9.984C.661 31.832.355 32.84.355 34.95v12.938c0 4.851 2.485 7.265 7.36 7.265"/>',
    'heart': '<path fill="currentColor" d="M4.727 20.64c0 9.985 8.367 19.805 21.562 28.243c.516.304 1.219.633 1.711.633s1.195-.328 1.688-.633c13.218-8.438 21.586-18.258 21.586-28.242c0-8.297-5.696-14.157-13.29-14.157c-4.359 0-7.875 2.063-9.984 5.227c-2.11-3.14-5.648-5.227-9.984-5.227c-7.594 0-13.29 5.86-13.29 14.157m3.773 0c0-6.234 4.031-10.382 9.469-10.382c4.406 0 6.914 2.742 8.437 5.086c.633.937 1.032 1.195 1.594 1.195s.914-.281 1.594-1.195c1.593-2.297 4.054-5.086 8.437-5.086c5.438 0 9.469 4.148 9.469 10.383c0 8.718-9.211 18.117-19.031 24.632c-.235.164-.375.282-.469.282s-.258-.117-.492-.282C17.71 38.758 8.5 29.36 8.5 20.641"/>',
    'heart-fill': '<path fill="currentColor" d="M28 49.516c.492 0 1.195-.328 1.688-.633c13.289-8.367 21.586-18.258 21.586-28.242c0-8.297-5.696-14.157-13.29-14.157c-4.359 0-7.875 2.579-9.984 6.54c-2.11-3.938-5.648-6.54-9.984-6.54c-7.594 0-13.29 5.86-13.29 14.157c0 9.984 8.227 19.992 21.563 28.242c.516.304 1.219.633 1.711.633"/>',
    'arrow-down-to-line': '<path fill="currentColor" d="M12.18 44.465c-1.219 0-2.04.867-2.04 2.086s.821 2.11 2.04 2.11h31.593c1.243 0 2.086-.892 2.086-2.11c0-1.219-.843-2.086-2.086-2.086h-15.28c.398-.117.75-.328 1.077-.68L45.086 28.27c.469-.493.68-1.008.68-1.57c0-1.173-.844-2.063-2.04-2.063a2.2 2.2 0 0 0-1.5.586l-5.25 5.18l-7.054 7.71l.187-5.015V9.426c0-1.219-.89-2.086-2.109-2.086s-2.086.867-2.086 2.086v23.672l.164 5.039l-7.055-7.735l-5.25-5.18c-.375-.374-.937-.585-1.5-.585c-1.171 0-2.039.89-2.039 2.062c0 .563.235 1.078.704 1.57L26.43 43.786a2.4 2.4 0 0 0 1.101.68Z"/>',
    'xmark': '<path fill="currentColor" d="M10.023 43.023c-.796.797-.82 2.157 0 2.954c.82.796 2.157.796 2.977 0l15-15l15 15c.797.796 2.156.82 2.977 0c.796-.82.796-2.157 0-2.954L30.953 28l15.024-15c.796-.797.82-2.156 0-2.953c-.844-.82-2.18-.82-2.977 0l-15 15l-15-15c-.82-.82-2.18-.844-2.977 0c-.796.82-.796 2.156 0 2.953l15 15Z"/>',
    'circle-grid-3x3-fill': '<path fill="currentColor" d="M28 18.86c3.703 0 6.75-3.047 6.75-6.75c0-3.704-3.047-6.75-6.75-6.727s-6.75 3.023-6.75 6.726c0 3.704 3.047 6.75 6.75 6.75m17.016 0c3.68 0 6.726-3.047 6.726-6.75c0-3.704-3.047-6.75-6.726-6.727c-3.703.023-6.75 3.023-6.75 6.726c0 3.704 3.047 6.75 6.75 6.75m-34.008-.024c3.68 0 6.726-3.023 6.726-6.703s-3.047-6.75-6.726-6.75c-3.703 0-6.75 3.07-6.75 6.75s3.047 6.703 6.75 6.703M28 34.75c3.703 0 6.75-3.047 6.75-6.75c0-3.68-3.047-6.75-6.75-6.727c-3.703.024-6.75 3.047-6.75 6.727c0 3.703 3.047 6.75 6.75 6.75m-16.992 0c3.68 0 6.726-3.047 6.726-6.75c0-3.68-3.047-6.75-6.726-6.727c-3.703.024-6.75 3.047-6.75 6.727c0 3.703 3.047 6.75 6.75 6.75m34.008 0c3.68 0 6.726-3.047 6.726-6.75c0-3.68-3.047-6.75-6.726-6.727c-3.703.024-6.75 3.047-6.75 6.727c0 3.703 3.047 6.75 6.75 6.75M11.008 50.64c3.68 0 6.726-3.046 6.726-6.75c0-3.68-3.047-6.726-6.726-6.726c-3.703 0-6.75 3.047-6.75 6.727c0 3.703 3.047 6.75 6.75 6.75m16.992 0c3.703 0 6.75-3.046 6.75-6.75c0-3.68-3.047-6.726-6.75-6.726s-6.75 3.047-6.75 6.727c0 3.703 3.047 6.75 6.75 6.75m17.016 0c3.68 0 6.726-3.046 6.726-6.75c0-3.68-3.047-6.726-6.726-6.726c-3.703 0-6.75 3.047-6.75 6.727c0 3.703 3.047 6.75 6.75 6.75"/>',
    'question-circle-fill': '<path fill="currentColor" d="M28 51.906c13.055 0 23.906-10.828 23.906-23.906c0-13.055-10.875-23.906-23.93-23.906C14.899 4.094 4.095 14.945 4.095 28c0 13.078 10.828 23.906 23.906 23.906m-.445-18.82c-1.29 0-1.97-.656-1.97-1.922v-.328c0-2.414 1.29-3.727 3.071-4.945c2.18-1.477 3.188-2.32 3.188-4.008c0-1.852-1.454-3.117-3.704-3.117c-1.617 0-2.859.82-3.609 2.156c-.797.937-1.031 1.664-2.437 1.664c-.797 0-1.688-.586-1.688-1.688c0-.421.094-.82.211-1.218c.633-2.274 3.469-4.242 7.688-4.242c4.195 0 7.828 2.18 7.828 6.257c0 2.953-1.711 4.36-4.102 5.977c-1.687 1.148-2.531 1.992-2.531 3.375v.305c0 .96-.727 1.734-1.945 1.734m.07 7.055c-1.336 0-2.625-1.078-2.625-2.532s1.265-2.53 2.625-2.53c1.383 0 2.625 1.054 2.625 2.53c0 1.477-1.266 2.532-2.625 2.532"/>',
    'number-square-fill': '<path fill="currentColor" d="M13.785 49.574h28.453c4.899 0 7.336-2.437 7.336-7.265V13.69c0-4.828-2.437-7.265-7.336-7.265H13.785c-4.875 0-7.36 2.414-7.36 7.265v28.62c0 4.851 2.485 7.265 7.36 7.265m7.898-9.586c-1.007 0-1.757-.867-1.546-1.851l.984-4.875h-2.203c-.82 0-1.383-.61-1.383-1.43c0-.96.68-1.664 1.64-1.664h2.626l1.031-4.992h-2.156c-.82 0-1.406-.61-1.406-1.453c0-.938.703-1.664 1.64-1.664h2.578l1.078-5.04c.164-.937.774-1.406 1.758-1.406c1.031 0 1.734.867 1.524 1.852l-.938 4.594h4.57l1.055-5.04c.188-.937.82-1.406 1.781-1.406c1.008 0 1.758.844 1.547 1.852l-.937 4.594h2.18c.796 0 1.382.609 1.382 1.453c0 .96-.68 1.664-1.64 1.664H34.27l-1.055 4.992h2.133c.82 0 1.406.61 1.406 1.43c0 .96-.703 1.664-1.64 1.664h-2.555l-1.125 5.297c-.188.937-.82 1.43-1.805 1.43c-1.008 0-1.711-.868-1.5-1.852l.984-4.852h-4.57L23.44 38.56c-.187.937-.797 1.43-1.758 1.43m3.305-9.539h4.945l1.149-5.508h-4.945Z"/>',
    'hand-raised-fill': '<path fill="currentColor" d="M9.121 36.25c0 11.555 6.399 16.734 15.328 16.734c5.672 0 9.89-1.875 13.266-5.414c4.687-4.968 6.234-12.492 7.125-15.445c.703-2.32 2.039-5.297 2.039-6.867c0-1.008-1.336-1.899-2.227-1.899c-2.015 0-2.765.914-3.96 3.446c-1.313 2.789-2.907 7.992-4.172 7.992c-.727 0-.985-1.29-.985-3.75V8.43c0-1.242-.75-2.367-2.344-2.367c-1.57 0-2.343 1.125-2.343 2.367v18.515c-.75-.21-1.617-.375-2.555-.515V5.36c0-1.243-.773-2.344-2.344-2.344s-2.344 1.101-2.344 2.343v20.907c-.867.047-1.71.14-2.554.28V7.165c0-1.242-.797-2.367-2.344-2.367s-2.344 1.125-2.344 2.367V27.86a16.3 16.3 0 0 0-2.554 1.313v-14.72c0-1.242-.727-2.367-2.297-2.367c-1.617 0-2.39 1.125-2.39 2.367Z"/>',
    'music-note-2': '<path fill="currentColor" d="M46.746 38.984c0 6.89-5.25 9.492-8.719 9.492c-3.96 0-6.796-2.578-6.796-6.235c0-3.586 2.226-6.046 7.007-7.03l3.727-.798c.96-.187 1.453-.89 1.453-1.968l-.087-16.05L26 19.944c-1.055.21-1.242.421-1.242 1.593v21.446c0 6.89-5.25 9.492-8.719 9.492c-3.96 0-6.797-2.578-6.797-6.235c0-3.586 2.227-6.046 7.008-7.03l3.727-.798c.96-.187 1.453-.89 1.453-1.968l-.141-26.063c0-1.406.867-2.25 2.461-2.602l20.664-4.203c1.266-.28 2.344.586 2.344 1.899v8.836q0 .105-.012.206z"/>',
    'gear-alt-fill': '<path fill="currentColor" fill-rule="evenodd" d="M22.792 51.433a23.9 23.9 0 0 1-6.878-2.694l.124-2.425c.169-3.307-2.384-5.85-5.682-5.682l-2.68.137a23.9 23.9 0 0 1-2.854-6.517l2.104-1.9c2.458-2.218 2.452-5.822 0-8.035l-2.243-2.025A23.9 23.9 0 0 1 7.28 15.88l3.076.157c3.307.169 5.85-2.384 5.682-5.682L15.88 7.28a23.9 23.9 0 0 1 6.41-2.597l2.026 2.243c2.22 2.458 5.823 2.452 8.036 0l1.9-2.104a23.9 23.9 0 0 1 6.516 2.853l-.137 2.68c-.169 3.308 2.384 5.851 5.682 5.683l2.425-.124a23.9 23.9 0 0 1 2.694 6.878l-1.69 1.525c-2.457 2.22-2.45 5.823 0 8.036l1.561 1.408a23.9 23.9 0 0 1-2.958 6.975l-2.032-.104c-3.307-.169-5.85 2.384-5.682 5.682l.104 2.032a23.9 23.9 0 0 1-6.975 2.958l-1.408-1.56c-2.22-2.458-5.823-2.452-8.036 0zM28 38c5.523 0 10-4.477 10-10s-4.477-10-10-10s-10 4.477-10 10s4.477 10 10 10"/>',
    'creditcard-fill': '<path fill="currentColor" d="M2.266 17.734h51.468v-2.18c0-4.827-2.46-7.265-7.359-7.265H9.625c-4.898 0-7.36 2.438-7.36 7.266Zm0 22.735c0 4.828 2.46 7.242 7.359 7.242h36.75c4.898 0 7.36-2.414 7.36-7.242V23.055H2.264Zm7.828-5.719v-4.336c0-1.312.914-2.25 2.297-2.25h5.742c1.383 0 2.297.938 2.297 2.25v4.336c0 1.336-.914 2.25-2.297 2.25H12.39c-1.383 0-2.297-.914-2.297-2.25"/>',
    'bag-fill': '<path fill="currentColor" d="M14.559 51.953h27.586c4.218 0 6.656-2.437 6.656-7.266V20.43c0-4.828-2.461-7.266-7.36-7.266h-3.726c-.14-4.922-4.406-9.117-9.703-9.117c-5.32 0-9.586 4.195-9.727 9.117H14.56c-4.875 0-7.36 2.414-7.36 7.266v24.258c0 4.851 2.485 7.265 7.36 7.265M28.012 7.61c3.304 0 5.812 2.485 5.93 5.555h-11.86c.094-3.07 2.602-5.555 5.93-5.555"/>',
    'location-fill': '<path fill="currentColor" d="M5.137 28.223c.82.82 1.64 1.078 3.258 1.078l17.742.094c.164 0 .304 0 .375.093c.07.07.093.211.093.352l.07 17.766c.024 1.617.282 2.437 1.102 3.257c1.102 1.125 2.649.938 3.797-.187c.61-.61 1.102-1.617 1.547-2.555L51.051 9.45c.937-1.968.82-3.422-.14-4.383c-.939-.937-2.392-1.054-4.36-.117L7.879 22.88c-.938.445-1.945.937-2.555 1.547c-1.125 1.148-1.312 2.672-.187 3.797"/>',
    'circle-grid-hex-fill': '<path fill="currentColor" d="M19.399 19.598c3.82 0 7.007-3.188 7.007-6.985c0-3.82-3.187-7.007-7.007-7.007s-7.008 3.187-7.008 7.007c0 3.774 3.164 6.985 7.007 6.985m17.18 0c3.843 0 7.007-3.188 7.007-6.985c0-3.82-3.164-7.007-7.008-7.007c-3.82 0-6.984 3.187-6.984 7.007c0 3.797 3.164 6.985 6.984 6.985M28 35.02c3.82 0 7.008-3.188 7.008-7.008S31.82 21.004 28 21.004s-7.008 3.187-7.008 7.008c0 3.82 3.188 7.008 7.008 7.008m-17.203 0c3.844 0 7.008-3.188 7.008-7.008s-3.164-7.008-7.008-7.008c-3.82 0-6.984 3.187-6.984 7.008c0 3.797 3.14 7.008 6.984 7.008m34.383 0c3.82 0 7.007-3.188 7.007-7.008S49 21.004 45.18 21.004s-7.008 3.187-7.008 7.008c0 3.82 3.188 7.008 7.008 7.008M19.399 50.394c3.82 0 7.007-3.163 7.007-7.007c0-3.797-3.187-6.961-7.007-6.961s-7.008 3.164-7.008 6.96c0 3.798 3.164 7.008 7.007 7.008m17.18 0c3.843 0 7.007-3.163 7.007-7.007c0-3.797-3.164-6.961-7.008-6.961c-3.82 0-6.984 3.164-6.984 6.96c0 3.844 3.164 7.008 6.984 7.008"/>',
    'cloud-sun-fill': '<path fill="currentColor" d="M35.986 17.817c.89 0 1.605-.735 1.605-1.605v-4.177c0-.89-.715-1.605-1.605-1.605s-1.605.715-1.605 1.605v4.177c0 .87.716 1.605 1.605 1.605m-11.215 3.732c.638.638 1.682.618 2.282 0c.599-.62.618-1.625 0-2.244l-2.978-2.977a1.593 1.593 0 0 0-2.263 0c-.619.599-.619 1.624 0 2.262Zm20.15 0c.599.618 1.643.638 2.28 0l2.96-2.959c.618-.638.599-1.663 0-2.262a1.593 1.593 0 0 0-2.263 0l-2.978 2.977c-.619.62-.6 1.625 0 2.244m-3.965 17.21c2.842-1.915 4.602-4.873 4.602-8.277a9.55 9.55 0 0 0-9.572-9.59c-3.5 0-6.536 1.875-8.14 4.679c.812.831 1.508 1.74 2.088 2.862c6.38.522 10.5 4.486 11.022 10.326M8.025 49.413h20.923c5.472 0 9.726-4.138 9.726-9.494c0-5.337-4.331-9.36-10.113-9.398c-2.263-4.312-6.285-6.826-10.964-6.826c-6.285 0-11.622 4.892-12.202 11.235C2.108 35.916 0 38.7 0 42.104c0 4.331 3.268 7.31 8.025 7.31m42.194-17.326h4.176c.87 0 1.586-.715 1.605-1.605c0-.89-.735-1.605-1.605-1.605h-4.177c-.87 0-1.605.716-1.605 1.605c0 .89.735 1.605 1.605 1.605m-2.32 12.589a1.61 1.61 0 0 0 2.261-.02c.6-.618.62-1.643 0-2.243l-2.997-2.978c-.618-.599-1.624-.618-2.243 0a1.634 1.634 0 0 0 0 2.282Z"/>',
    'timer': '<path fill="currentColor" d="M28 51.906c13.055 0 23.906-10.828 23.906-23.906c0-13.055-10.828-23.906-23.883-23.906c-1.242 0-1.851.75-1.851 1.968v9.094c0 1.008.68 1.828 1.71 1.828c1.032 0 1.735-.82 1.735-1.828V8.148C39.93 8.968 47.898 17.5 47.898 28A19.84 19.84 0 0 1 28 47.922c-11.063 0-19.945-8.86-19.922-19.922c.023-4.922 1.781-9.398 4.711-12.844c.726-.914.773-2.015 0-2.836c-.774-.843-2.086-.773-2.93.282C6.273 16.773 4.094 22.164 4.094 28c0 13.078 10.828 23.906 23.906 23.906m3.75-20.297c1.851-1.922 1.477-4.547-.75-6.093l-12.4-8.649c-1.171-.82-2.39.399-1.57 1.57l8.649 12.399c1.547 2.227 4.171 2.625 6.07.773"/>',
    'flame-fill': '<path fill="currentColor" d="M8.125 37.398c0 9.516 7.781 16.243 18.75 16.243c12.445 0 21-8.04 21-21.258c0-20.625-18.094-30.024-31.289-30.024c-2.086 0-3.117 1.032-3.117 2.227c0 .96.515 1.758 1.289 2.86c1.875 2.577 5.062 6.327 5.062 11.038c0 .399-.023.797-.07 1.22c-1.312-2.462-3.633-4.196-6.445-4.196c-.797 0-1.219.469-1.219 1.148c0 .82.187 1.407.187 3.961c0 4.899-4.148 8.203-4.148 16.781m19.219 9.657c-4.688 0-7.805-2.836-7.805-7.055c0-4.43 3.14-6 3.563-8.86c.023-.234.187-.304.351-.14c1.172 1.008 1.899 2.273 2.461 3.727c.117.257.305.28.422.07c1.289-2.25 1.523-5.602 1.219-9.82c-.047-.235.117-.352.328-.258c5.555 2.531 8.39 8.039 8.39 12.984c0 4.969-2.93 9.352-8.93 9.352"/>',
  };
  const ico = (n, st) => `<svg class="ico" viewBox="0 0 56 56"${st ? ` style="${st}"` : ''}>${IC[n] || ''}</svg>`;
  /* ---------- 表情包(ChineseBQB 开源库, 文件名自带含义) ---------- */
  const BQB = [["001Funny_滑稽大佬😏BQB",["滑稽大佬00002-抱竹竿.gif","滑稽大佬00003-抱住-抱墙.gif","滑稽大佬00004-背书包-一名路过的小码农.jpg","滑稽大佬00006-超怂-摩擦-抱住.jpg","滑稽大佬00007-打不着-打不到.gif","滑稽大佬00008-打人-可怜.gif","滑稽大佬00009-咚次嗒次咚咚哒.gif","滑稽大佬00010-反弹.gif","滑稽大佬00011-搞事-搞事情-酒瓶.gif","滑稽大佬00012-鼓掌.gif","滑稽大佬00013-哈腰-低头.gif","滑稽大佬00014-害怕-舞动青春版.gif","滑稽大佬00015-喝咖啡-咖啡.jpg","滑稽大佬00016-横向扭腰-划水.gif","滑稽大佬00018-就不要-不要.gif","滑稽大佬00019-看我的腰-扭起来.gif","滑稽大佬00020-跪着-平移.gif","滑稽大佬00021-垃圾-辣鸡.gif","滑稽大佬00022-浪里个浪.gif","滑稽大佬00024-猫-喵喵喵.gif","滑稽大佬00025-毛巾-布偶滑稽.jpg","滑稽大佬00026-秘技-反复横跳.gif","滑稽大佬00027-摸鱼.gif","滑稽大佬00029-扭屁股-变色-内裤.gif","滑稽大佬00030-扭起来-斗舞.gif","滑稽大佬00031-啪啪啪.gif","滑稽大佬00033-皮球-磕头.gif","滑稽大佬00034-欠收拾.gif","滑稽大佬00035-提起-上吊.gif","滑稽大佬00036-投降.jpg","滑稽大佬00037-兔子-兔纸-看左边-看右边.gif","滑稽大佬00038-要饭.gif","滑稽大佬00039-左右横跳.gif","滑稽大佬00040-我反正萌新一个.jpg","滑稽大佬00041-飞稽.jpg","滑稽大佬00043-滑稽和阴险达成共识.jpg","滑稽大佬00044-妖孽看法宝.jpg","滑稽大佬00045-嘤盖世嘤雄.jpg","滑稽大佬00048-我觉得法律在这里一点用都没有.jpg","滑稽大佬00049-马尾滑稽.jpg","滑稽大佬00051-稍加思索恍然大悟明白110.jpg","滑稽大佬00052-蝴蝶结滑稽.jpg"]],["002CuteGirl_可爱的女孩纸👧BQB",["可爱的女孩纸00001-别人笑我太疯癫我笑他人看不穿.gif","可爱的女孩纸00002-吹刘海儿.gif","可爱的女孩纸00004-笑-矮油.gif","可爱的女孩纸00008-亲亲-害羞.gif","可爱的女孩纸00010-我再也不相信爱情了.gif","可爱的女孩纸00011-嘻嘻嘻嘻.gif","可爱的女孩纸00014-长得美是我错吗.gif","可爱的女孩纸00032-亲亲.gif","可爱的女孩纸00042-吃-咀嚼-吃酸的-眨眼.gif","可爱的女孩纸00044-无聊.gif","可爱的女孩纸00045-哎呀讨厌啦.jpg","可爱的女孩纸00052-微笑-亲亲.jpg","可爱的女孩纸00053-嗨起来.gif","可爱的女孩纸00057-咦啊.gif","可爱的女孩纸00059-战术摇头.gif","可爱的女孩纸00065-翻白眼.gif","可爱的女孩纸00067-疯狂摇头带叉腰.gif","可爱的女孩纸00069-抬头笑.gif","可爱的女孩纸00076-别问我我什么都不知道.gif","可爱的女孩纸00077-今天除了皮又啥也没干.gif","可爱的女孩纸00078-臭猪.gif","可爱的女孩纸00079-被命运卡住脸.gif","可爱的女孩纸00080-哈哈哈哈嗝.gif","可爱的女孩纸00081-先溜一步.gif","可爱的女孩纸00082-搞莫斯啊-搞啥子-搞嘛事儿.gif","可爱的女孩纸00083-小哥哥上车吗.gif","可爱的女孩纸00084-每天睡醒的我.gif","可爱的女孩纸00085-糟了我好像要恋爱了.gif","可爱的女孩纸00086-我好羡慕啊.gif","可爱的女孩纸00087-哼.gif","可爱的女孩纸00089-贵妇出街.gif","可爱的女孩纸00091-上帝啊.gif","可爱的女孩纸00092-暗中观察-偷瞄.gif","可爱的女孩纸00093-问号-疑问.gif","可爱的女孩纸00094-盯.gif","可爱的女孩纸00095-严肃.gif","可爱的女孩纸00096-哼.gif","可爱的女孩纸00097-等一个亲亲.gif","可爱的女孩纸00098-委屈.gif","可爱的女孩纸00099-色诱.gif","可爱的女孩纸00101-委屈巴巴.gif","可爱的女孩纸00103-可把我得意坏了.gif"]],["008HappyDuck_开心鸭🐥BQB",["开心鸭0000013-翻车了鸭.gif","开心鸭00001-今天不想加油鸭.jpg","开心鸭00002-今天也要开心鸭.gif","开心鸭00003-吃太撑了鸭.gif","开心鸭00005-带我玩鸭.gif","开心鸭00006-亲我一口鸭.gif","开心鸭00007-刚下班鸭.gif","开心鸭00008-哎鸭.jpg","开心鸭00009-尼在干嘛鸭.jpg","开心鸭00010-对不起鸭.jpg","开心鸭00011-苍天鸭.jpg","开心鸭00012-冲鸭.jpg"]],["009KumamotoBear_熊本熊🐻BQB",["熊本熊00002-女神看过来.gif","熊本熊00003-晚上好.gif","熊本熊00004-我们去哪里.gif","熊本熊00005-快点-我要去打排位.gif","熊本熊00006-么么哒-辛苦啦.gif","熊本熊00007-次饱了-吃饱了.gif","熊本熊00009-为什么.gif","熊本熊00011-谢谢老板.gif","熊本熊00012-客气了.gif","熊本熊00013-马上来.gif","熊本熊00014-女神我来啦.gif","熊本熊00016-木有-没有.gif","熊本熊00018-礼物呢.gif","熊本熊00021-大红包呢.gif","熊本熊00022-超帅.gif","熊本熊00023-上天.gif","熊本熊00024-宝宝上学去啦.gif","熊本熊00025-起床是什么.gif","熊本熊00029-嚯哈哈哈.gif","熊本熊00031-虽然很不想说-但是晚安喽.gif"]],["010Cat_是喵星人啦🐱BQB",["是喵星人啦00002-给我5块钱猫.jpg","是喵星人啦00004-震惊猫.gif","是喵星人啦00006-我的悲伤打个有这么大猫.jpeg","是喵星人啦00007-凉了猫.jpeg","是喵星人啦00008-瘫会儿猫.jpg","是喵星人啦00009-崽种猫.jpg","是喵星人啦00010-哭了猫.jpg","是喵星人啦00013-猫喝牛奶猫.jpg","是喵星人啦00014-猫问号-疑问猫.jpg","是喵星人啦00017-手枪猫瞄准biubiu猫.gif","是喵星人啦00018-皮猫.jpg","是喵星人啦00019-喵瞪口呆猫.png","是喵星人啦00021-苍天呐猫.jpg","是喵星人啦00022-吃屁猫.png","是喵星人啦00023-揉脸猫.gif","是喵星人啦00024-爱心猫.jpg","是喵星人啦00025-害羞猫.png","是喵星人啦00027-惆怅猫.jpg","是喵星人啦00028-锤桌子猫.gif","是喵星人啦00029-我命运猫.jpg","是喵星人啦00030-开车猫.gif","是喵星人啦00031-擦眼泪猫.jpg","是喵星人啦00032-我在生气莫挨老子猫.jpg","是喵星人啦00034-啊猫.jpg","是喵星人啦00035-我累了猫.jpg","是喵星人啦00045-就知道欺负我猫.jpg","是喵星人啦00047-我错啦别凶我猫.jpg","是喵星人啦00050-在吗猫.jpg","是喵星人啦00051-汤姆的情人猫.jpg","是喵星人啦00052-恰柠檬猫.jpg","是喵星人啦00057-感到鸭力-感到压力猫.jpg","是喵星人啦00058-逃避现实猫.jpg","是喵星人啦00059-不行我受不了这委屈猫.jpg","是喵星人啦00060-今天的生活也是同样的苦涩猫.jpg","是喵星人啦00064-嚯好大的口气猫.jpg","是喵星人啦00067-美滋滋猫.jpg","是喵星人啦00068-灵巧的躲避狗粮猫.jpg","是喵星人啦00070-揣手手猫.jpg","是喵星人啦00073-哼不许凶我猫.gif","是喵星人啦00075-磁悬浮猫车猫.jpg","是喵星人啦00076-赏个肉粽吧大爷猫.gif","是喵星人啦00077-拍头猫.gif"]],["011Dog_狗🐶BQB",["狗00003-快看那只汪.gif","狗00006-大家都听我说-我们都是狗.png","狗00007-迷茫.jpg","狗00011-壁咚.png","狗00014-行8.jpg","狗00015-捏脸.png","狗00016-一脸平静.jpg","狗00018-微笑.jpg","狗00021-强颜欢笑.jpg","狗00023-裹紧我俩的小被子.jpg","狗00025-柯基把屁股一撅发现事情并不简单.jpg","狗00027-我被咬到了.jpg","狗00029-柠檬美容.jpg","狗00033-抱树.jpg","狗00035-被命运卡住喉咙.jpg","狗00036-打屁股.gif","狗00046-行吧.jpg","狗00047-真让人头大.jpg","狗00048-有较强的自我管理意识.jpg","狗00049-愣住.jpg","狗00052-我来啦-接住.jpg","狗00053-以后不许这样了.png"]],["018WangEgg_汪蛋🥚BQB",["汪蛋00001-鼓掌.gif","汪蛋00002-舔雪糕.gif","汪蛋00003-哭着捶桌子.gif","汪蛋00004-扮鬼脸略略略.gif","汪蛋00005-吐舌头.gif","汪蛋00006-扭头.gif","汪蛋00007-摇摆.gif","汪蛋00008-嗷.gif","汪蛋00009-睡觉-晚安.gif","汪蛋00010-招手.gif","汪蛋00012-准备上吊.gif","汪蛋00013-是的我咪咪大说啥都是对的.gif","汪蛋00014-打扫卫生.gif","汪蛋00015-左右扭腰.gif","汪蛋00016-掏耳朵.gif","汪蛋00017-快上菜.gif","汪蛋00018-摸头.gif","汪蛋00019-摔杯子.gif","汪蛋00020-早上好.gif","汪蛋00021-害羞.gif","汪蛋00023-惨.gif","汪蛋00024-磕头.gif","汪蛋00025-惊恐.gif","汪蛋00026-擦眼泪.gif","汪蛋00028-揉脸.gif","汪蛋00029-吃棒棒糖.gif","汪蛋00030-捏.gif","汪蛋00032-切菜.gif","汪蛋00033-左右摇晃.gif","汪蛋00034-挠一挠.gif","汪蛋00035-点头.gif","汪蛋00036-瞪大眼睛.gif","汪蛋00037-震惊.gif","汪蛋00039-打脸.gif","汪蛋00040-甩手.gif","汪蛋00041-亲亲.gif","汪蛋00042-打滚.gif","汪蛋00043-打屁股.gif","汪蛋00044-偷看.gif","汪蛋00046-好刺眼.gif","汪蛋00047-喝果汁.gif","汪蛋00048-敲桌子.gif"]],["020TATANBQB",["小胖男孩00003-出来聊天啦.gif","小胖男孩00006-哇这人真不要脸.gif","小胖男孩00010-喂我的小宝贝在吗.gif","小胖男孩00011-要记得想我哦.gif","小胖男孩00012-吃完这些就减肥.gif","小胖男孩00020-我不能笑.gif","小胖男孩00021-在座的都是垃圾.gif","小胖男孩00022-哈哈哈哈哈.gif","小胖男孩00023-噘嘴.gif","小胖男孩00029-来呀尬舞阿.gif"]],["023Emoji_表情符号BQB",["Emoji00039-公共场所禁止呲牙咧嘴.JPG","Emoji00092-做只快乐的小肥猪.JPG","Emoji00093-暗中观察.JPG","Emoji00116-能饮一杯么.JPG","Emoji00117-把委屈藏在小包包里.JPG","Emoji00118-卑微.JPG","Emoji00119-卑微.JPG","Emoji00120-熬夜冠军奖杯.JPG","Emoji00123-A罩杯.JPG","Emoji00124-我们什么时候能快乐啊.JPG","Emoji00125-我哪敢说话.JPG","Emoji00126-报告我不快乐.JPG","Emoji00127-好期待哇.JPG","Emoji00128-阿尔卑微.JPG","Emoji00130-好喽我打包滚.JPG","Emoji00131-放过俺.JPG","Emoji00132-好兄弟.JPG","Emoji00133-那我就鼓掌呗.JPG","Emoji00135-明白.JPG","Emoji00136-哥哥我来了.JPG","Emoji00137-谁来和我一起喝下这杯爱情水.JPG","Emoji00138-让人怪不好意思的.JPG","Emoji00139-我被爱判处终身孤寂.JPG","Emoji00141-我没有生气呀.JPG","Emoji00142-那么我开动了.JPG","Emoji00146-暗中观察.JPG","Emoji00147-问号-墨镜.JPG","Emoji00148-滚就滚我最会滚了.JPG","Emoji00149-行吧.JPG","Emoji00152-俺来啦.JPG","Emoji00153-要我一直可爱吗.JPG","Emoji00154-您有事儿吗.JPG","Emoji00155-要我一直笑吗.JPG","Emoji00157-问号.JPG","Emoji00159-行.JPG","Emoji00162-打扰了.JPG","Emoji00164-嗨.JPG","Emoji00170-我没有生气呀.JPG","Emoji00173-我什么都没有.JPG","Emoji00174-好可爱不愧是我最喜欢的人.JPG","Emoji00175-请您滚.JPG","Emoji00178-来啦来啦.JPG"]],["035TomAndJerry_猫和老鼠BQB",["猫和老鼠00004-我是谁我在那儿现在才几点.jpg","猫和老鼠00005-我没醉给我满上.jpg","猫和老鼠00006-惬意.jpg","猫和老鼠00007-吓得我都不要脸了.jpg","猫和老鼠00008-去约饭啦.jpg","猫和老鼠00009-我真的很开心心里都乐开花了.jpg","猫和老鼠00010-生无可恋.jpg","猫和老鼠00011-我先走了.jpg","猫和老鼠00012-气到头壳爆炸.jpg","猫和老鼠00014-可爱到窒息.jpg","猫和老鼠00015-打扰了.jpg","猫和老鼠00016-离家出走.jpg","猫和老鼠00017-下得我眼睛都跳出来了.jpg","猫和老鼠00018-十脸震惊.jpg","猫和老鼠00019-我已经坐好等亲亲了.jpg","猫和老鼠00020-爱情工作生活我.jpg","猫和老鼠00021-我水逆.jpg","猫和老鼠00022-想不到吧垃圾.jpg","猫和老鼠00023-我生气了快哄我.jpg","猫和老鼠00024-我先睡了.jpg","猫和老鼠00026-礼貌又不失尴尬的微笑.jpg","猫和老鼠00028-木啊亲亲mua.jpg","猫和老鼠00029-魔镜啊魔镜谁是世界上最穷的人.jpg","猫和老鼠00030-老板早.jpg","猫和老鼠00031-好了好了我知道了.jpg","猫和老鼠00033-我有一个很大胆的想法.jpg","猫和老鼠00034-我能有什么办法.jpg","猫和老鼠00035-乖乖乖我的乖儿子.jpg","猫和老鼠00036-没脸见人了.jpg","猫和老鼠00037-溜了溜了.jpg","猫和老鼠00041-认真工作.jpg","猫和老鼠00042-忍不住流泪.jpg","猫和老鼠00043-巫婆的嘲笑.jpg","猫和老鼠00044-撒泼.jpg","猫和老鼠00045-请看我诚挚的眼神.jpg","猫和老鼠00046-汤姆猫我们走.jpg","猫和老鼠00047-达成共识.jpg","猫和老鼠00048-拜托拜托.jpg","猫和老鼠00049-看热闹不嫌事大.jpg","猫和老鼠00050-我不在乎.jpg","猫和老鼠00051-问号疑问.jpg","猫和老鼠00053-宝宝知错了.jpg"]],["051Call_打电话BQB",["打电话00003-给我带点吃的回来.png","打电话00004-么么哒.png","打电话00005-不在滚.gif","打电话00008-外星语阿巴阿巴阿巴.gif","打电话00009-电话费很贵的啦挂啦.png","打电话00010-好我挂.png","打电话00013-挂了挂了手机没电了.png","打电话00014-挂断.png","打电话00017-没事了我先挂了拜拜.png","打电话00018-我又打过来了.png","打电话00019-歪我的小可爱在吗.png","打电话00021-歪歪歪.png","打电话00024-歪歪.png","打电话00025-溜了溜了溜了.png","打电话00027-歪听得到吗.png","打电话00028-电话费很贵的耶.png","打电话00030-老公我想吃零食.png","打电话00032-喂我的小老公在吗.png","打电话00033-请问我是谁.png","打电话00034-在了我的老婆大人.png","打电话00035-收到-我马上去买.png","打电话00038-快说我是不是小仙女.png","打电话00040-嘟嘟嘟通话时间520.png","打电话00043-歪小可爱在不在.png","打电话00044-晚安.png","打电话00046-歪祖宗在不在.png","打电话00047-是不是做梦在和小姐姐约会啊.png","打电话00056-小姐姐漂亮吗.png","打电话00057-嘟嘟嘟对方正在睡梦中.png","打电话00061-歪歪歪出来搞事.png","打电话00062-歪我失恋了.png","打电话00065-歪仙人板板而噢.png","打电话00067-您好对方已挂断.png","打电话00070-我是呆瓜啊.png","打电话00072-歪老王在吗.png","打电话00073-嘟嘟您所拨打的号码是空号.png","打电话00075-好了好了爸比知道了.png","打电话00076-没空没空忙得很.png","打电话00079-不听不听.png","打电话00086-不在滚.png","打电话00095-垃圾小学生自己回家吧.png","打电话00100-歪出来玩啊.png"]],["052Squirtle_杰尼龟BQB",["杰尼龟00002-给爷整懵了.JPG","杰尼龟00003-无情嘲笑哈哈哈.JPG","杰尼龟00004-憨上加憨.JPG","杰尼龟00005-好兄弟.JPG","杰尼龟00006-憨憨敬礼.JPG","杰尼龟00007-憨批被排挤.JPG","杰尼龟00008-给我冲.JPG","杰尼龟00009-不冲了不冲了.JPG","杰尼龟00011-就是TM的扛不住哇.JPG","杰尼龟00012-明天会更好.JPG","杰尼龟00013-爷好委屈.JPG","杰尼龟00014-不要试图和爷叫嚣可笑.JPG","杰尼龟00015-冲啊.JPG","杰尼龟00019-别想了没有.JPG","杰尼龟00020-憨批军团.JPG","杰尼龟00022-憨憨的春天.JPG","杰尼龟00024-我恰柠檬.JPG","杰尼龟00025-我哪敢说话呀.JPG","杰尼龟00026-等待回应.JPG","杰尼龟00028-爷又快乐咯.JPG","杰尼龟00029-整挺好.JPG","杰尼龟00030-冲冲冲.JPG","杰尼龟00031-冷冷的狗粮胡乱往嘴里塞.JPG","杰尼龟00033-哈哈哈.GIF","杰尼龟00036-快别丢人现眼了快走快走.JPG"]],["055AllHeart_全是心心BQB",["心心00002-章鱼哥爱上蟹老板.jpg","心心00003-狗狗心心.jpg","心心00004-哦豁.jpg","心心00005-看他多开心.jpg","心心00006-还是要微笑.jpg","心心00007-蛙心心.jpeg","心心00008-汤姆和杰瑞.jpeg","心心00009-啊.jpeg","心心00010-猫咪心心.jpeg","心心00011-假笑男孩心心.jpeg","心心00012-男孩开心.jpeg","心心00013-动漫少女白马王子.jpeg","心心00014-猪猪心心.jpeg","心心00015-橘猫心心.jpeg","心心00016-黑人闭眼心.jpeg","心心00017-杰瑞心心.jpeg","心心00020-枪心.jpeg","心心00021-牛奶心.jpeg","心心00024-地图心.jpeg","心心00026-鼠心.jpeg","心心00027-狗meYou.jpg","心心00029-狗电脑心.JPG","心心00034-今天也要爱我鸭.JPG","心心00040-海绵宝宝心心.jpg","心心00044-吃心心.jpg","心心00045-满怀心心.jpg","心心00046-唐老鸭心心.jpg","心心00047-汤姆心心.jpg","心心00053-哭心心.jpg","心心00054-MeYou愉悦.jpg","心心00056-MeYou狗熊.jpg","心心00058-闪耀心.jpg","心心00062-汤姆心.jpg","心心00066-派大星心心.jpg","心心00073-粉熊心心.jpg","心心00074-哆啦A梦心心.jpg","心心00075-贴手心心.jpg","心心00077-心信.jpg","心心00081-海绵宝宝章鱼哥心心.jpg","心心00085-我的眼里都是甜甜蜜蜜.jpg","心心00087-心心信.jpg"]],["057HappyDuck_开心鸭BQB",["开心鸭00002-来自底层的仰望.jpg","开心鸭00003-暗中观察鸭.jpg","开心鸭00004-开心到飞起.jpg","开心鸭00005-被现实鸭垮.jpg","开心鸭00006-爽翻了.jpg","开心鸭00009-今天也要爱我鸭.jpg","开心鸭00010-对不起可爱真的是可以为所欲为.jpg","开心鸭00013-我的马鸭.jpg","开心鸭00014-没眼看鸭.jpg","开心鸭00015-比心.jpg","开心鸭00018-翻车了鸭.jpg","开心鸭00019-问号.jpg","开心鸭00020-刚下班鸭.jpg","开心鸭00021-啵啵啵.jpg","开心鸭00023-优雅鸭.jpg","开心鸭00024-感到鸭力.jpg","开心鸭00025-失去信心跳水自杀.jpg","开心鸭00026-多年的积蓄.jpg","开心鸭00028-兄弟来根烟不.jpg","开心鸭00029-邪魅一笑.jpg","开心鸭00030-今天也要开心鸭.jpg","开心鸭00031-生气的走了.jpg","开心鸭00032-做最浪的鸭鸭.jpg","开心鸭00033-看什么看.jpg","开心鸭00035-被生活掐住了肚皮.jpg","开心鸭00036-吃太撑了鸭.jpg","开心鸭00038-亲我一口鸭.jpg","开心鸭00040-我错了鸭.jpg","开心鸭00041-为什么这样对鸭鸭.jpg","开心鸭00042-今天也要美美的鸭.jpg","开心鸭00043-快起床陪我玩鸭.jpg","开心鸭00044-优鸭.jpg","开心鸭00045-又胖了鸭.jpg","开心鸭00046-气到发胖.jpg","开心鸭00047-开心到飞起.jpg","开心鸭00048-来尬舞鸭.jpg","开心鸭00050-盯.jpg"]],["078BeiFang_北方栖姬_BQB",["北方栖姬00001-那个世界居然有如此美丽的人.jpg","北方栖姬00002-扑街.jpg","北方栖姬00007-晕.jpg","北方栖姬00009-哇有美女.jpg","北方栖姬00011-卖身不卖艺.jpg","北方栖姬00012-就是啊附和.jpg","北方栖姬00015-冷.jpg","北方栖姬00018-666嘛.jpg","北方栖姬00019-哟嚯.jpg","北方栖姬00020-给我条活路吧.jpg","北方栖姬00022-怎么办这个群好像没人了.jpg","北方栖姬00024-他们都去哪里了.jpg","北方栖姬00025-哇我好怕怕.jpg","北方栖姬00028-打排位去.jpg","北方栖姬00029-都闪开我要拿五杀.jpg","北方栖姬00030-哇的一声哭出来.jpg","北方栖姬00031-是的.jpg","北方栖姬00033-似乎没有达成共识.jpg","北方栖姬00034-开黑吗我很卡也很坑.jpg","北方栖姬00036-萌萌哒.jpg","北方栖姬00038-泡妹纸泡妹子.jpg","北方栖姬00041-不要吓我.jpg","北方栖姬00043-然而我并没有钱.jpg","北方栖姬00044-我是射手座的.jpg","北方栖姬00046-快给我.jpg","北方栖姬00048-快到我的碗里来.jpg","北方栖姬00050-喵喵喵.jpg","北方栖姬00051-没有骗我吧.jpg","北方栖姬00052-扔了.jpg","北方栖姬00053-找不到存在感.jpg","北方栖姬00054-人家也想去带人家去啦.jpg","北方栖姬00055-对呀我也是这样认为的.jpg","北方栖姬00056-电量君快不行了.jpg","北方栖姬00057-别挡我我要去浪.jpg","北方栖姬00058-唠玩经验就走.jpg","北方栖姬00059-指谁谁怀孕.jpg","北方栖姬00062-打野路过惩戒炮车.jpg","北方栖姬00064-真是可怕.jpg","北方栖姬00065-害羞.jpg","北方栖姬00066-大小姐驾到统统闪开.jpg","北方栖姬00069-根本停不下来.jpg","北方栖姬00070-我能怎么办我也很无奈啊.jpg"]],["095GenShin_原神_BQB",["原神00001-态度极其嚣张.jpg","原神00002-多喝热水.jpg","原神00003-好气哦.jpg","原神00004-爷下班啦.jpg","原神00005-暗中观察.jpg","原神00006-倒.jpg","原神00007-别不识好歹.png","原神00008-希望人没事.jpg","原神00010-应急食物.jpg","原神00011-啊这.jpg","原神00012-呵.jpg","原神00013-就这.jpg","原神00014-妹妹我呀是真的生气了.jpg","原神00016-人生啊.jpg","原神00017-揭棺而起.jpg","原神00020-喔.jpg","原神00021-变态.jpg","原神00023-客官里边请.jpg","原神00026-哈哈哈.gif","原神00029-我没有那种世俗的欲望.jpg","原神00030-竖中指.jpg","原神00036-一般货色.jpg","原神00037-继续说我在听.jpg","原神00040-暗中观察.gif","原神00044-让我康康让我看看.jpg","原神00045-比划比划.jpg","原神00047-给爷爬起来肝原神.jpg","原神00048-好耶.jpg","原神00049-又歪了对吧.jpg","原神00050-不干正事.jpg","原神00053-年轻人不能至少不应该.jpg","原神00054-心态平和.jpg","原神00055-快恭维我.jpg","原神00056-这就是大佬吗.jpg","原神00057-爬.jpg","原神00059-钟离哥回来了.png","原神00060-让我看看是谁在水贴.jpg","原神00062-老板来瓶椰奶.jpg","原神00063-心情简单.jpg","原神00065-果然是个变态.jpg","原神00067-永别.jpg","原神00069-走旅行者我们要去摧毁提瓦特了.jpg"]]];
  const CDNS = ['https://cdn.jsdmirror.com/gh/zhaoolee/ChineseBQB@master/', 'https://fastly.jsdelivr.net/gh/zhaoolee/ChineseBQB@master/', 'https://gcore.jsdelivr.net/gh/zhaoolee/ChineseBQB@master/', 'https://cdn.jsdelivr.net/gh/zhaoolee/ChineseBQB@master/'];
  const STK = [];
  BQB.forEach(([dir, files], gi) => files.forEach((f) => STK.push({ g: gi, p: dir + '/' + f, cap: f.replace(/\.[a-z]+$/i, '').replace(/^[^-]*-/, '').replace(/-/g, ' ') })));
  const stkUrl = (p, i) => (/^(https?:|data:|\/)/.test(p) ? p : CDNS[((i == null ? S.cdn : i) % CDNS.length)] + encodeURI(p));
  const SYN = { 开心: ['开心', '哈哈', '快乐', '耶', '高兴', '嘿嘿'], 笑: ['笑', '哈哈'], 哭: ['哭', '泪', '呜', '难过', '伤心'], 生气: ['生气', '气', '怒', '哼'], 抱抱: ['抱'], 亲亲: ['亲', '么么', '吻'], 爱你: ['爱', '心心', '比心', '喜欢'], 无语: ['无语', '呵呵', '尴尬', '醉了'], 害羞: ['害羞', '羞', '脸红'], 委屈: ['委屈', '可怜', '弱小', '无助'], 晚安: ['晚安', '睡'], 早安: ['早', '起床'], 谢谢: ['谢'], 疑问: ['问号', '什么', '啥', '懵', '?'], 震惊: ['震惊', '惊', '卧槽', '哇'], 好的: ['好的', '收到', '安排', '嗯', '遵命'], 不要: ['不要', '拒绝', '不行', '别'], 饿: ['饿', '吃', '饭'], 困: ['困', '睡', '累'], 想你: ['想你', '想'], 观察: ['观察', '盯', '偷看'], 加油: ['加油', '冲', '努力'], 得意: ['得意', '厉害', '棒', '优秀'], 害怕: ['怕', '吓', '慌'], 撒娇: ['撒娇', '宠', '求', '嘛'], 再见: ['再见', '拜拜', '走了', '溜'] };
  function findStk(kw) {
    kw = String(kw || '').trim();
    if (!kw) return null;
    const mine = S.myStickers.filter((s) => s.cap && (s.cap.includes(kw) || kw.includes(s.cap)));
    if (mine.length) { const m = rnd(mine); return { p: m.url, cap: m.cap }; }
    let hit = STK.filter((s) => s.cap.includes(kw));
    if (!hit.length) {
      let keys = [];
      Object.keys(SYN).forEach((k) => { if (kw.includes(k) || k.includes(kw) || SYN[k].some((w) => kw.includes(w))) keys = keys.concat(SYN[k]); });
      if (!keys.length) keys = kw.length > 1 ? [kw.slice(0, 2), kw.slice(-2)] : [kw];
      hit = STK.filter((s) => keys.some((w) => s.cap.includes(w)));
    }
    return hit.length ? rnd(hit) : null;
  }

  /* ---------- AI ---------- */
  let busy = 0;
  const CANCEL = new Error('聊天已切换,这次请求作废');
  // 正文的注入只在"手机自己请求 AI"时才跳过; 正文自己在生成时(哪怕手机同时也在请求)必须照常带上, 否则那一楼就没有气泡格式、只剩旁白
  const injOk = () => busy === 0 || !!doc.body.dataset.generating;
  // 人设补充: 优先用设置里给当前角色写的; 其次读脚本自带数据(作者把脚本内置进角色卡时, 可在脚本数据里写 persona)
  const scriptData = () => { try { const id = fn('getScriptId') && fn('getScriptId')(); return (id && fn('getVariables')({ type: 'script', script_id: id })) || {}; } catch (e) { return {}; } };
  const personaExtra = () => (S.persona || {})[cardName()] || scriptData().persona || '';
  const castNote = (name) => { if (!cast().includes(name)) return ''; const x = stGroup() && stChar(name); const d = x && String(x.description || (x.data && x.data.description) || '').trim(); return d ? `「${name}」的人设:${d.slice(0, 1500)}` : `「${name}」是角色卡里的角色之一,按卡里对TA的设定扮演`; };
  const lockWho = () => { const cs = cast(); return cs.length > 1 ? `这些角色(${cs.join('、')})必须各自` : `「${charName()}」必须`; };
  const personaLock = () => `【人设锁定·最高优先级】你笔下的${lockWho()}严格符合角色卡人设:性格、身份、说话方式、口头禅、价值观、与${userName()}的关系和当前剧情进度,一言一行都要像TA本人。不要变得比设定更热情、更温柔或更好说话,不要客服腔、不要突然表白或讨好,不要 OOC;不要替${userName()}说话或做决定。人设与本条之后的格式要求冲突时,措辞服从人设,格式服从要求。${personaExtra() ? '\n补充人设/说话风格:' + personaExtra() : ''}`;
  async function ai(sys, input, noHist) {
    if (!S.api) throw new Error('小手机的 API 调用已关闭,可在设置里打开');
    const gen = fn(S.usePreset ? 'generate' : 'generateRaw');
    if (!gen) throw new Error('未检测到酒馆助手的 generate 函数');
    busy++;
    const d0 = D;
    // 生成卡死/被中断而一直不返回时, 3 分钟后也要放开 busy, 否则正文的格式提示会一直被过滤掉
    let held = true;
    const release = () => { if (held) { held = false; busy--; } };
    const guard = setTimeout(release, 180000);
    try {
      sys = personaLock() + '\n' + sys;
      // 用户自己写的附加提示词(破限词等): 放在最前面, 手机的每次请求都带
      if (String(S.jb || '').trim()) sys = String(S.jb).trim() + '\n' + ADULT + '\n\n' + sys;
      { const wt = wxText(); if (wt) sys += '\n' + wt; const ct = clkText(); if (ct) sys += '\n' + ct; const rt = remText(); if (rt) sys += '\n' + rt; }
      const cfg = { user_input: input, should_silence: true, max_chat_history: noHist ? 0 : Math.max(0, +S.ctxN || 0) };
      if (S.apiUrl) cfg.custom_api = { apiurl: S.apiUrl, key: S.apiKey, model: S.apiModel, source: 'openai' };
      else if (S.apiModel) cfg.custom_api = { model: S.apiModel };
      if (S.usePreset) cfg.injects = [{ role: 'system', content: sys, position: 'in_chat', depth: 0, should_scan: false }];
      else cfg.ordered_prompts = ['world_info_before', 'persona_description', 'char_description', 'char_personality', 'scenario', 'world_info_after', 'dialogue_examples', 'chat_history', { role: 'system', content: sys }, 'user_input'];
      // 有些中转接口不管要没要流式都回流式数据("data: {...}"), 非流式解析会报 "is not valid JSON": 自动改用流式重试一次, 之后一直用流式
      const isSse = (e) => /not valid JSON|ReadableStream|Unexpected token 'd'/i.test(String((e && e.message) || e));
      let r;
      if (S.aiStream) r = await gen(Object.assign({}, cfg, { should_stream: true }));
      else {
        try { r = await gen(cfg); } catch (e) {
          if (!isSse(e)) throw e;
          r = await gen(Object.assign({}, cfg, { should_stream: true }));
          S.aiStream = true; saveS(); console.info('[小手机] 接口只返回流式数据, 已自动改用流式请求');
        }
      }
      if (D !== d0 || dead) throw CANCEL;   // 等回复的时候切了聊天/清空了数据: 结果作废, 不要写进新聊天
      r = typeof r === 'string' ? r : (r && r.content) || '';
      return r.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').replace(/^[\s\S]*<\/think(?:ing)?>/i, '').trim();
    } finally { clearTimeout(guard); release(); }
  }
  function parseJSON(t) {
    t = String(t || '').replace(/```(?:json)?/gi, '');
    const a = t.indexOf('['), o = t.indexOf('{');
    if (a < 0 && o < 0) return null;
    const s = a >= 0 && (o < 0 || a < o) ? t.slice(a, t.lastIndexOf(']') + 1) : t.slice(o, t.lastIndexOf('}') + 1);
    try { return JSON.parse(s); } catch (e) { /* */ }
    try { return JSON.parse(s.replace(/,\s*([\]}])/g, '$1').replace(/[“”]/g, '"')); } catch (e) { /* */ }
    return null;
  }
  async function aiJSON(sys, input, noHist) {
    for (let i = 0; i < 2; i++) { const j = parseJSON(await ai(sys, input, noHist)); if (j) return j; }
    throw new Error('AI 没有返回可用的内容,请重试');
  }
  // 直连被浏览器跨域拦截时, 改走酒馆自带的 CORS 代理(需在 config.yaml 里 enableCorsProxy: true)
  async function xfetch(url, opt) {
    try { return await win.fetch(url, opt); } catch (e) {
      const r = await win.fetch('/proxy/' + url, Object.assign({}, opt, { headers: Object.assign({}, ctx().getRequestHeaders(), opt && opt.headers) })).catch(() => null);
      if (!r) throw new Error('连不上接口(可能被跨域拦截,可在酒馆 config.yaml 开启 enableCorsProxy)');
      return r;
    }
  }
  // 拉取模型列表: OpenAI 兼容的 GET {接口地址}/models; 语音接口需特殊处理
  async function fetchModels(base, key, isTts) {
    let url = String(base || '').trim().replace(/\/+$/, '').replace(/\/(?:chat\/completions|images\/generations|models)$/, '');
    if (!url) throw new Error('先填接口地址');
    if (isTts) {
      // ElevenLabs: GET /v1/models, 请求头 xi-api-key
      if (/elevenlabs\.io/i.test(url)) {
        const r = await xfetch(url + '/v1/models', { headers: { 'xi-api-key': key } });
        if (!r.ok) throw new Error(`拉取模型失败(${r.status})`);
        const j = await r.json().catch(() => ({}));
        const list = (Array.isArray(j) ? j : []).map((x) => x && (x.model_id || x.id || x.name)).filter(Boolean);
        if (!list.length) throw new Error('接口没有返回模型列表');
        return [...new Set(list)].sort();
      }
      // MiniMax 官方没有"列出语音模型"的接口(请求会 404), 所以用内置的型号表; 中转站如果自己提供了 /models 就把它返回的也并进来
      const builtin = ['speech-2.8-hd', 'speech-2.8-turbo', 'speech-2.6-hd', 'speech-2.6-turbo', 'speech-02-hd', 'speech-02-turbo', 'speech-01-hd', 'speech-01-turbo'];
      let extra = [];
      if (!/minimaxi?\.(?:com|io)/i.test(url)) {
        try {
          if (!/\/v\d+[a-z]*$/i.test(url)) url += '/v1';
          const r = await xfetch(url + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {} });
          const j = r.ok ? await r.json().catch(() => ({})) : {};
          extra = (Array.isArray(j) ? j : j.data || j.models || []).map((x) => (typeof x === 'string' ? x : x && (x.model_id || x.id || x.name))).filter((x) => x && /speech|tts|t2a/i.test(x)).map(String);
        } catch (e) { /* 中转没有这个接口就只用内置表 */ }
      }
      return [...new Set(builtin.concat(extra))];
    }
    if (!/\/v\d+[a-z]*$/i.test(url)) url += '/v1';
    const r = await xfetch(url + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {} });
    if (!r.ok) throw new Error(`拉取模型失败(${r.status}),请检查接口地址和密钥`);
    const j = await r.json().catch(() => ({}));
    const list = (Array.isArray(j) ? j : j.data || j.models || []).map((x) => (typeof x === 'string' ? x : x && (x.id || x.name))).filter(Boolean).map(String);
    if (!list.length) throw new Error('接口没有返回模型列表,请手动填写模型名');
    return [...new Set(list)].sort();
  }

  /* ---------- AI 识图(看图): 和聊天用同一个 AI 接口和模型, 模型能看图就能识图 ---------- */
  // 用什么接口识图: 填了"独立 API"(apiUrl + apiModel)就直连它的 /chat/completions;
  // 没填就用酒馆当前的聊天补全 API(OpenAI / Claude / Gemini / 自定义接口 等, 从酒馆的聊天补全设置里取接口和模型)
  const seeOn = () => S.seeOn !== false;
  const seeBusy = new Set();   // 正在识图的照片(相册里按图片地址记)
  const SEE_PROMPT = '请用中文简洁描述这张图片:画面里有什么、人物的动作和表情、场景和氛围。像给看不见图片的朋友描述照片一样,1~3 句话,不超过 120 字;如果是截图、文字图片或表情包,就写出上面主要的文字和意思。只输出描述本身,不要寒暄,不要用"这张图片"开头。';
  // 太长会切坏 emoji(个别接口会报 failed to read request body), 按字符截断
  const clipSee = (s, n) => { const a = Array.from(String(s || '')); let r = a.slice(0, n).join(''); while (r && !r.isWellFormed()) r = r.slice(0, -1); return r; };
  // 酒馆聊天补全各个源里存模型名的键
  const SEE_SRC = { openai: 'openai_model', claude: 'claude_model', google: 'google_model', custom: 'custom_model', mistralai: 'mistralai_model', groq: 'groq_model', deepseek: 'deepseek_model', xai: 'xai_model', openrouter: 'openrouter_model', ai21: 'ai21_model', moonshot: 'moonshot_model', perplexity: 'perplexity_model', togetherai: 'togetherai_model', fireworks: 'fireworks_model', cometapi: 'cometapi_model', azure_openai: 'azure_openai_model', zai: 'zai_model', pollinations: 'pollinations_model', electronhub: 'electronhub_model', vertexai: 'vertexai_model', makersuite: 'google_model' };
  const seeCfg = () => {
    const su = String(S.apiUrl || '').trim(), sm = String(S.apiModel || '').trim();
    if (su && sm) return { kind: 'custom', label: '独立 API · ' + sm, url: su, key: String(S.apiKey || '').trim(), model: sm };
    let c = {};
    try { c = ctx() || {}; } catch (e) { /* */ }
    if (String(c.mainApi || '') !== 'openai') return { kind: 'none', why: '酒馆现在用的不是聊天补全接口(文本补全接口不能带图片)' };
    const o = c.chatCompletionSettings || {}, src = String(o.chat_completion_source || 'openai');
    const model = String(o[SEE_SRC[src] || (src.replace(/-/g, '_') + '_model')] || '').trim();
    if (!model) return { kind: 'none', why: '酒馆里还没选聊天模型' };
    return { kind: 'tavern', label: '酒馆当前 API · ' + model, src, model, o };
  };
  const seeReady = () => seeCfg().kind !== 'none';
  // 酒馆聊天补全的请求体(和酒馆自己发消息走同一个后端接口 /api/backends/chat-completions/generate)
  const seeTavBody = (c, content) => {
    const o = c.o || {};
    const body = { chat_completion_source: c.src, model: c.model, messages: [{ role: 'user', content }], stream: false, max_tokens: 512, temperature: typeof o.temperature === 'number' ? o.temperature : 0.3, reverse_proxy: o.reverse_proxy || '', proxy_password: o.proxy_password || '' };
    ['top_p', 'top_k', 'openai_endpoint', 'vertexai_auth_mode', 'vertexai_region', 'vertexai_project_id', 'azure_openai_version'].forEach((k) => { if (o[k] !== undefined && o[k] !== null && o[k] !== '' && typeof o[k] !== 'object') body[k] = o[k]; });
    if (c.src === 'custom') { body.custom_url = o.custom_url || ''; body.custom_include_body = o.custom_include_body || ''; body.custom_exclude_body = o.custom_exclude_body || ''; body.custom_include_headers = o.custom_include_headers || ''; }
    return body;
  };
  // 从各种接口的返回里把文字抠出来(OpenAI 格式 / Claude / Gemini / 流式 SSE)
  const seeText = (raw) => {
    raw = String(raw || '');
    if (/^\s*data:/m.test(raw)) {
      return raw.split(/\r?\n/).map((l) => {
        const m = /^data:\s*(.*)$/.exec(l.trim()); if (!m || m[1] === '[DONE]') return '';
        try {
          const j = JSON.parse(m[1]), ch = (j.choices || [])[0] || {}, d = ch.delta || ch.message || {};
          if (typeof d.content === 'string') return d.content;
          if (Array.isArray(d.content)) return d.content.map((p) => (p && p.text) || '').join('');
          if (typeof d.text === 'string') return d.text;
          if (typeof ch.text === 'string') return ch.text;
          if (j.candidates && j.candidates[0]) return ((j.candidates[0].content || {}).parts || []).map((p) => (p && p.text) || '').join('');
          if (j.delta && typeof j.delta.text === 'string') return j.delta.text;
        } catch (e) { /* 跳过解析不了的行 */ }
        return '';
      }).join('');
    }
    let j = {}; try { j = JSON.parse(raw); } catch (e) { /* */ }
    const ch = (j.choices || [])[0] || {}, msg = ch.message || ch;
    let out = '';
    if (typeof msg.content === 'string') out = msg.content;
    else if (Array.isArray(msg.content)) out = msg.content.map((p) => (p && (p.text || (typeof p === 'string' ? p : ''))) || '').join('');
    else if (typeof msg.text === 'string') out = msg.text;
    if (!out && Array.isArray(j.content)) out = j.content.map((p) => (p && p.text) || '').join('');
    if (!out && j.candidates && j.candidates[0]) out = ((j.candidates[0].content || {}).parts || []).map((p) => (p && p.text) || '').join('');
    if (!out && j.message && typeof j.message.content === 'string') out = j.message.content;
    if (!out && typeof j.output_text === 'string') out = j.output_text;
    return String(out || '');
  };
  // 识图: src 可以是 data:、酒馆服务器上的路径、http(s) 链接或本机图 mpimg: 记号; 返回一段中文描述
  async function aiSee(src, extra) {
    const c = seeCfg();
    if (c.kind === 'none') throw new Error('当前 AI 接口没法识图:' + (c.why || '先在 设置 → AI 接口 里选好聊天接口和模型'));
    let url = String(src || '');
    // 本机存的图、服务器上的相对路径: 先取成 data URL 再交给接口(远程接口拿不到本机路径)
    try {
      if (isRef(url)) url = (await imgGet(url.slice(IMGREF.length))) || '';
      else if (url && !/^(?:data:|https?:)/i.test(url)) {
        const r = await win.fetch(url, { headers: ctx().getRequestHeaders ? ctx().getRequestHeaders() : {} });
        if (r && r.ok) { const b = await r.blob(); url = await new Promise((res, rej) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); }); }
      }
    } catch (e) { /* 取不到就按原链接传 */ }
    if (!url) throw new Error('找不到这张图片');
    if (/^data:/i.test(url)) url = await shrink(url);
    const text = String(extra || '').trim() || SEE_PROMPT;
    const content = [{ type: 'text', text }, { type: 'image_url', image_url: { url } }];
    let r;
    if (c.kind === 'custom') {
      const base = c.url.replace(/\/+$/, '').replace(/\/(?:chat\/completions|completions)$/i, '');
      const ep = base + (/\/v\d+[a-z]*$/i.test(base) ? '' : '/v1') + '/chat/completions';
      r = await xfetch(ep, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, c.key ? { Authorization: 'Bearer ' + c.key } : {}), body: JSON.stringify({ model: c.model, stream: false, messages: [{ role: 'user', content }] }) });
    } else {
      const h = Object.assign({ 'Content-Type': 'application/json' }, ctx().getRequestHeaders ? ctx().getRequestHeaders() : {});
      r = await win.fetch('/api/backends/chat-completions/generate', { method: 'POST', headers: h, body: JSON.stringify(seeTavBody(c, content)) });
    }
    const raw = await r.text().catch(() => '');
    if (!r.ok) {
      let em = ''; try { const j = JSON.parse(raw); em = (j.error && (j.error.message || j.error)) || j.message || ''; } catch (e) { em = raw; }
      em = String(em).replace(/\s+/g, ' ').slice(0, 120);
      const hint = /image|vision|multimodal|不支持|图片|image_url/i.test(raw) ? '(当前模型可能不支持看图)' : '';
      throw new Error(`识图失败 ${r.status}${hint}${em ? ' ' + em : ''}`);
    }
    let out = seeText(raw);
    out = String(out || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').replace(/^[\s\S]*<\/think(?:ing)?>/i, '').trim().replace(/^["“「]+|["”」]+$/g, '').replace(/^这张(?:图片|照片|图)(?:里|上|中)?(?:是|有|显示了?)?[:：,]?\s*/, '').trim();
    if (!out) throw new Error('AI 没有返回识图内容(这个模型可能不支持看图)');
    return clipSee(out, 300);
  }
  // 照片的识图结果记在哪(D.see): 按图片地址记, 相册、聊天里共用; 最多留 200 条
  const seeKey = (u) => hashS('see|' + String(u || ''));
  function seePut(u, t) {
    if (!D || !u || !t) return;
    D.see = D.see || {}; D.see[seeKey(u)] = t;
    const ks = Object.keys(D.see); if (ks.length > 200) ks.slice(0, 60).forEach((k) => delete D.see[k]);
  }
  /* ---------- 同步到主线剧情 ---------- */
  const line = (m, c) => {
    const who = m.from === 'me' ? userName() : m.from === 'sys' ? '系统' : m.who || cname(c);
    const st = { pending: '待收款', received: '已收款', refunded: '已退回' };
    const ost = { pending: '待付款', paid: '已付款', done: '已下单', refused: '已拒绝' };
    const body = { text: m.text, sticker: `[表情] ${m.cap || ''}`, voice: `[语音] ${m.text}`, image: `[图片] ${m.text}`, transfer: `[${m.hb ? '红包' : '转账'}] ¥${money(m.amount)} ${m.note || ''}(${st[m.status] || ''})`, location: `[位置] ${m.name} ${m.addr || ''}`, music: `[音乐] ${m.name} ${m.artist || ''}`, order: `[${m.kind === 'ask' ? '代付请求' : m.shop === '美团外卖' ? '外卖' : '购物'}] ${m.name} ¥${money(m.price)}${m.note ? ' ' + m.note : ''}(${ost[m.status] || ''})` }[m.type] || m.text || '';
    return `${who}: ${m.quote ? `(引用${m.quote.who}的"${m.quote.text}") ` : ''}${body}${m.log ? '\n(通话内容) ' + m.log : ''}`;
  };
  function setInj(key, text, depth) {
    const c = ctx();
    if (typeof c.setExtensionPrompt !== 'function') return false;
    try { c.setExtensionPrompt(key, text || '', 1, depth || 0, false, 0, injOk); return true; } catch (e) { return false; }
  }
  let hintOn = false;   // 用户刚发的这一楼是不是手机消息(见启动部分的 message_sent)
  function syncInject() {
    if (!D) return;
    const un = fn('uninjectPrompts'), inj = fn('injectPrompts');
    const put = (id, depth, content) => {
      if (setInj(id, content, depth)) return;
      try { if (un) un([id]); if (content && inj) inj([{ id, position: 'in_chat', depth, role: 'system', should_scan: false, filter: injOk, content }]); } catch (e) { /* */ }
    };
    // 弱提示放在较深的位置(存在感低); 只有用户这一楼确实是用手机发的消息时, 才在最贴近回复的位置补一句短提示
    put('myphone_inline', S.inlineStrong ? 0 : 4, inlineOn() ? inlinePrompt() : '');
    put('myphone_hint', 0, inlineOn() && hintOn ? `[${userName()}刚才是用手机发的消息。对方如果回复,按"【微信】名字:内容"的格式逐条写,并穿插在正文叙述里。]` : '');
    // 正文气泡模式下, 手机里发的消息本来就在正文里, 不用再同步一遍
    const sync = S.sync && !isMain();
    const parts = sync ? D.contacts.map((c) => { const l = chatOf(c.id).filter((m) => m.src == null).slice(-12); return l.length ? `〔与${cname(c)}的微信〕\n` + l.map((m) => line(m, c)).join('\n') : ''; }).filter(Boolean) : [];
    if (sync) Object.values(D.tchats || {}).forEach((t) => { const l = t.msgs.filter((m) => m.src == null).slice(-8); if (l.length) parts.push(`〔${charName()}与${t.name}的微信(${userName()}在${charName()}手机上看到的)〕\n` + l.map((m) => `${m.who}: ${line(m, {}).replace(/^[^:]*: /, '')}`).join('\n')); });
    const days = [D.days.length ? '〔纪念日〕' + D.days.map((d) => d.name + ' ' + d.date).join('; ') : '', (S.shared || {})[cardName()] && S.shared[cardName()].length ? `〔${userName()}和${charName()}的共享歌单〕` + S.shared[cardName()].slice(0, 6).map((t) => '《' + t.name + '》' + (t.by === 'ta' ? `(${charName()}点的)` : '')).join('') : ''].filter(Boolean).join('\n');
    // 朋友圈里已有的动态也告诉正文的 AI: 它在正文里发新动态、写评论时才接得上之前的
    const pyqMemo = inlineOn() && D.feeds.pyq && D.feeds.pyq.posts.length ? `〔朋友圈里已有的动态(从旧到新)〕\n${feedMemo('pyq', 5)}` : '';
    const body = parts.concat(S.sync ? days : '', pyqMemo, peekMeText(), wxText(), clkText(), remText(), blockText()).filter(Boolean);
    put('myphone_sync', 2, body.length ? `[${userName()}手机里的内容(微信记录等),这些事已经发生,剧情需与之保持一致]\n${body.join('\n\n')}` : '');
  }
  // 允许 TA 偷看我的手机时, 把备忘录和我发过的照片告诉正文的 AI(不额外调用 API, 随正文一起带上)
  const peekMeText = () => {
    if (!au('peekMe') || !D) return '';
    const memos = (D.memos || []).slice(0, 8).map((x) => '- ' + x.text);
    const pics = [].concat(...Object.values(D.chats)).filter((m) => m.from === 'me' && m.type === 'image' && m.text).slice(-5).map((m) => '- ' + m.text);
    if (!memos.length && !pics.length) return '';
    return `〔${userName()}的手机(${charName()}有机会拿到或偷看时能看到这些;看不看、看到后怎么反应由人设决定,没看到之前不要当成已经知道)〕${memos.length ? '\n备忘录:\n' + memos.join('\n') : ''}${pics.length ? '\n相册里最近的照片:\n' + pics.join('\n') : ''}`;
  };
  // TA 的日程里, 此刻大概在做什么(给"主动找我"用, 不额外调用 API)
  // 日程: 单人卡一份(D.plan); 多人卡每个角色一份(D.plans[角色名])
  const planOf = (w) => (w ? (D.plans || {})[w] || (S.plans || {})[cardName() + '/' + w] || [] : D.plan.length ? D.plan : (S.plans || {})[cardName()] || []);
  const planNow = (w) => {
    const pl = planOf(w), d = new Date(), now = d.getHours() * 60 + d.getMinutes(); let hit = '';
    pl.forEach((p) => { const m = String(p.time).match(/(\d{1,2})[:：](\d{2})/); if (m && +m[1] * 60 + +m[2] <= now) hit = p.thing; });
    return hit;
  };
  /* ---------- 微信:回复 ---------- */
  // "张三→李四"/"张三➡️李四"/"张三->李四"/"张三发给李四" → [发送人, 接收人]; 气泡和小手机里只显示发送人
  const ARROW = '\\s*(?:[→⇒⟶➡➜➔➝➞➤➨⮕↦▶►»＞>]+|-+>|=+>|—+>|发给|回复|@)\\s*';
  function splitWho(n) {
    n = String(n).replace(/[\uFE0F\u200B\u200D]/g, '').replace(/^["“「『《]+|["”」』》]+$/g, '').trim();
    const m = n.match(new RegExp('^(.{1,14}?)' + ARROW + '(.{0,30})$')) || n.match(/^(.{1,12}?)\s*对\s*(.{1,12})$/);
    if (!m) return [n, ''];
    // 收件人是带书名号的群名(《XX》项目群)时, 末尾的 》 上面被当成引号去掉了, 补回来
    let b = m[2].trim(); if (/《/.test(b) && !/》/.test(b)) b += '》';
    return [m[1].trim(), b];
  }
  // 把一条消息和粘在它后面的旁白分开: "到家了吗" 他皱了皱眉 → ["到家了吗", "他皱了皱眉"]; 带标签的([语音]…)不动
  function cleanMsg(t) {
    t = String(t).trim(); if (/^[\[【]/.test(t)) return [t, ''];
    let tail = '';
    const q = t.match(/^["“「『]([^"”」』]+)["”」』]\s*([^"“「『\s][\s\S]*)$/);
    if (q && /[他她它]|TA/.test(q[2])) { t = q[1]; tail = q[2]; }
    const a = t.match(/^([\s\S]*?\S)\s*((?:[（(][^（）()]*(?:[他她它]|TA)[^（）()]*[）)]|\*[^*]{2,}\*)\s*)$/);
    if (a) { t = a[1]; tail = (a[2] + ' ' + tail).trim(); }
    const b = t.match(/^((?:(?:[（(][^（）()]*(?:[他她它]|TA)[^（）()]*[）)]|\*[^*]{2,}\*)\s*)+)(\S[\s\S]*)$/);
    if (b) { t = b[2]; tail = (b[1].trim() + ' ' + tail).trim(); }
    return [t.trim(), tail.trim()];
  }
  const TAGS = '好友申请|文字|表情|语音|转账|红包|位置|音乐|图片|收款|退回|外卖|购物|代付|引用|视频来电|来电';
  // strict = 解析手机自己请求来的回复: 模型偶尔会夹带旁白/小说段落, 或带上"【微信】名字:"前缀, 这里筛掉
  function parseReply(t, name, strict) {
    let out = [];
    const nameRe = new RegExp(`^(?:[\\[【]微信[\\]】]\\s*)?${reEsc(name)}\\s*[:：]\\s*`);
    String(t || '').replace(/```/g, '').split(new RegExp(`\\n|(?=[\\[【](?:${TAGS})[\\]】])`)).forEach((raw) => {
      let s = raw.trim();
      if (!s) return;
      if (strict) {
        s = s.replace(nameRe, '').replace(/^[\[【]微信[\]】]\s*/, '').trim();
        const pm = s.match(/^([^:：\[\]【】]{1,24})[:：]\s*(.+)$/); if (pm && /[→⇒⟶➡➜➔➝➞➤➨⮕↦]|[-=—]>/.test(pm[1])) s = pm[2].trim();   // "张三→李四: 内容"
      }
      const m = s.match(new RegExp(`^[\\[【]\\s*(${TAGS})\\s*[\\]】]\\s*[:：]?\\s*(.*)$`));
      let tag = '文字', v = s;
      if (m) { tag = m[1]; v = m[2].trim(); }
      else v = s.replace(nameRe, '');
      v = v.replace(/^["“「]+|["”」]+$/g, '');
      // 外语消息后面自带的译文: "原文 || 译文"(和 X 的写法一样), 拆出来放进 tr。原文不是外语的不拆(中文消息里正好写了 || 的, 后半句不能吞掉)
      let tr = '';
      if (tag === '文字' || tag === '语音' || tag === '引用') { const k = v.split(/\s*(?:\|\||｜｜)\s*/); if (k.length > 1 && k[0].trim() && (isForeign(k[0]) || String(S.trLang || '').trim())) { v = k[0].trim(); tr = k.slice(1).join(' ').trim(); } }
      const [a, b, c3] = v.split(/[|｜]/).map((x) => (x || '').trim());
      const add = (x) => { x._t = m ? 1 : 0; if (tr && (x.type === 'text' || x.type === 'voice')) x.tr = tr; out.push(x); };
      if (tag === '好友申请') add({ type: 'freq', text: v || '请求添加你为朋友' });
      else if (tag === '收款' || tag === '退回') add({ act: tag });
      else if (tag === '代付' && !a) add({ act: tag });
      else if (tag === '来电' || tag === '视频来电') { if (strict) add({ act: '来电', video: tag === '视频来电', text: v }); else add({ type: 'text', text: `[${tag}]${v ? ' ' + v : ''}` }); }
      else if (!v) return;
      else if (tag === '外卖' || tag === '购物' || tag === '代付') add({ type: 'order', name: a, price: Math.abs(parseFloat(String(b).replace(/[^\d.]/g, ''))) || 0, note: c3 || '', shop: tag === '外卖' ? '美团外卖' : '淘宝', emoji: tag === '外卖' ? '🥡' : '🛍️', kind: tag === '代付' ? 'ask' : 'gift', status: tag === '代付' ? 'pending' : 'done' });
      else if (tag === '表情') { if (!isMe(name) && !au('stkTa')) return; const k = findStk(v); add(k ? { type: 'sticker', p: k.p, cap: v } : { type: 'text', text: `[${v}]` }); }
      else if (tag === '语音') add({ type: 'voice', text: v });
      else if (tag === '图片') add({ type: 'image', text: v });
      else if (tag === '转账' || tag === '红包') { const n = parseFloat(String(a).replace(/[^\d.]/g, '')); if (n > 0) add({ type: 'transfer', hb: tag === '红包', amount: n, note: b || '', status: 'pending' }); else add({ type: 'text', text: v }); }
      else if (tag === '位置') add({ type: 'location', name: a, addr: b || '' });
      else if (tag === '音乐') add({ type: 'music', name: a, artist: b || '' });
      else if (tag === '引用') add(b ? { type: 'text', text: b, quote: { who: '', text: a } } : { type: 'text', text: a });
      else add({ type: 'text', text: strict ? cleanMsg(v)[0] : v });
    });
    if (strict) {
      // 整行都在括号/星号里的是动作旁白; 其它行都带标签时, 没带标签的长段落是小说正文
      const narr = (x) => !x._t && x.type === 'text' && /^[（(*＊].*[）)*＊]$/.test(x.text);
      const tagged = out.some((x) => x._t);
      out = out.filter((x) => !narr(x) && !(tagged && !x._t && x.text && x.text.length > 40));
    }
    out.forEach((x) => { delete x._t; });
    return out.slice(0, 12);
  }
  const typing = {};
  // only = 群聊里指定由谁回复(聊天右上角 ··· → 指定回复)
  // why = 这次主动开口的缘由(天气关心、专注结束等), 写在聊天记录后面
  async function reply(cid, idle, only, why) {
    if (!S.api || isMain()) return;
    if (contact(cid).blocked) return;   // 拉黑了: 对方的消息发不过来
    if (typing[cid]) { typing[cid] = 2; return; }
    typing[cid] = 1; refreshChat(); island();
    const c = contact(cid), name = cname(c);
    try {
      const sys = `【手机微信模式】现在不是写小说。${userName()}正在用手机微信${c.group ? `在群聊「${name}」里聊天,群成员:${c.members.join('、')}` : `和「${name}」聊天`}${c.note ? `(设定:${c.note})` : ''}${!c.group && castNote(name) ? `(${castNote(name)})` : ''}。${c.group && stGroup() ? '群成员人设:\n' + c.members.map((n) => castNote(n).slice(0, 600)).filter(Boolean).join('\n') + '\n' : ''}你只扮演${c.group ? '这些群成员(可以多人发言、互相接话)' : `「${name}」`},结合人设、世界观和当前剧情回复微信。
输出规则:每行一条消息,${c.group ? '行首先写"发言人名字: "再写标签' : '行首必须带标签'},可用标签:
[文字] 内容
${au('stkTa') ? `[表情] 表情含义(如:开心、哭、生气、抱抱、亲亲、爱你、无语、害羞、委屈、晚安、谢谢、疑问、震惊、好的、不要、饿、困、想你、撒娇、得意${S.myStickers.length ? '、' + S.myStickers.slice(0, 40).map((s) => s.cap).join('、') : ''})
` : ''}[语音] 语音的文字内容
[图片] 对图片内容的描述
[转账] 金额|备注
[红包] 金额|祝福语
[位置] 地点名|详细地址
[音乐] 歌名|歌手
[外卖] 商品名|价格|备注 (给对方点外卖,对方会收到订单卡片) / [购物] 商品名|价格|备注 (给对方网购下单)${S.shopAdult ? '(双方都是成年人时,可以是情趣内衣、成人用品等暧昧的礼物)' : ''}
[代付] 商品名|价格 (请对方帮你付款) / 单独一行 [代付] 表示替对方付掉TA发来的代付请求
[引用] 被引用的那句原话|你的回复 (针对对方某一句话回复时用,偶尔用即可)
[收款](收下对方的转账) / [退回](退回对方的转账)${!c.group && au('callIn') ? '\n[来电] 接通后说的第一句话 (直接给对方打语音电话;[视频来电] 是打视频。只有按人设和剧情此刻真的会打电话时才用,平时很少用;一次回复最多一个,放在最后一行)' : ''}${trOn() ? `\n如果某条消息是用外语写的(不是${trLang()}),在这条消息同一行的末尾加 || 和${trLang()}翻译,例:[文字] Good night || 晚安。本来就是${trLang()}的消息不要加。` : ''}
要求:像真人发微信,口语化、短句,一次回复 1~6 条;是否收款、代付、送东西都要符合人设和当下的关系;不要旁白、不要动作和心理描写、不要引号、不要解释,更不要续写小说正文;除消息外不输出任何内容。`;
      const dref = D;
      // 之前自动总结出来的摘要也带上, 聊久了不会忘记早先的事
      const sums = ((D.summaries || {})[cid] || []).map((s) => s.text).join('\n');
      // 群聊: 我最新一条消息里 @ 了谁, 或者指定了谁来回复
      const lastMe = [...chatOf(cid)].reverse().find((x) => x.from === 'me');
      const ats = c.group && !only && lastMe && lastMe.text ? c.members.filter((n) => lastMe.text.includes('@' + n)) : [];
      const whoR = only ? [only] : ats;
      const actor = c.group ? (whoR.length ? whoR.map((n) => `「${n}」`).join('') : '群成员') : `「${name}」`;
      const atHint = c.group && whoR.length ? (only ? `这一次只由${actor}发言,其他人不说话。` : `${userName()} @ 了${actor},这一次主要由被 @ 的人回复,其他人可以不说话或只插一两句。`) : '';
      const pn = c.cast ? planNow(c.name) : cid === 'main' && !c.group ? planNow() : '';
      const hist = chatOf(cid).slice(-(+S.histN || 30)).map((m) => line(m, c)).join('\n');
      const out = await ai(sys, `${sums ? `【更早的聊天摘要】\n${sums}\n\n` : ''}【微信聊天记录】\n${hist || '(暂无)'}\n\n${why ? why + '\n' : ''}${idle ? `${userName()}已经 ${idle} 分钟没有动静了。请以${actor}的身份主动给${userName()}发消息:按人设和当前关系找一个自然的理由(分享日常、看到的东西、问候、想念、追问之前的事等),不一定要提对方没说话;如果按人设TA绝不会主动找人,就发一条很短、很符合性格的消息。${pn ? `按TA的日程,此刻大概在:${pn}。` : ''}` : `请以${actor}的身份${hist ? '回复最新的消息' : '主动发来消息'}。${atHint}`}`);
      if (D !== dref) return;
      const msgs = (c.group ? parseGroup(out, c) : parseReply(out, name, true)).filter((m) => m.type !== 'freq');
      if (!msgs.length) throw new Error('AI 返回了空内容');
      for (const m of msgs) {
        if (m.quote) { const q = [...chatOf(cid)].reverse().find((x) => x.text && x.from !== 'sys' && (x.text.includes(m.quote.text) || m.quote.text.includes(x.text))); m.quote.who = q ? (q.from === 'me' ? userName() : q.who || name) : userName(); }
        await sleep(450 + Math.random() * 700);
        if (D !== dref) return;
        if (m.act === '来电') { if (!c.group && au('callIn')) incoming(cid, m.video, m.text); continue; }
        if (m.act === '代付') {
          const t = [...chatOf(cid)].reverse().find((x) => x.type === 'order' && x.kind === 'ask' && x.from === 'me' && x.status === 'pending');
          if (!t) continue;
          t.status = 'paid'; push(cid, { from: 'sys', type: 'text', text: `${name}已帮你付款 ¥${money(t.price)}「${t.name}」` });
        } else if (m.act) {
          const t = [...chatOf(cid)].reverse().find((x) => x.type === 'transfer' && x.from === 'me' && x.status === 'pending');
          if (!t) continue;
          if (m.act === '收款') { t.status = 'received'; push(cid, { from: 'sys', type: 'text', text: `${name}已收款 ¥${money(t.amount)}` }); }
          else { t.status = 'refunded'; bill(`${name}退回转账`, t.amount); push(cid, { from: 'sys', type: 'text', text: `${name}退回了转账 ¥${money(t.amount)}` }); }
        } else push(cid, Object.assign({ from: 'them' }, m));
        const open = shown && !(locked && S.lock) && top().p === 'chat' && top().cid === cid;
        if (!m.act && m.type === 'voice' && S.ttsOn && S.ttsAuto && open) speak(m.text, m.who || name);
        if (!open) { c.unread = (c.unread || 0) + 1; badge(); if (!m.act) notify((m.who || name) + ': ' + line(m, c).replace(/^[^:]*: /, ''), cid); }
        refreshChat();
      }
    } catch (e) { if (e === CANCEL) return; console.warn('[小手机]', e); if (!idle) push(cid, { from: 'sys', type: 'text', text: `回复失败:${e.message || e}(点输入框右侧 ↑ 可重试)` }); }
    finally {
      const again = typing[cid] === 2;
      typing[cid] = 0; refreshChat(); island();
      if (again) reply(cid);
    }
  }
  function push(cid, m) { if (dead) return m; m.id = uid(); m.ts = Date.now(); chatOf(cid).push(m);
    // 没有图的 [图片]: 正文里带进来的先看以前是不是画过; TA 新发来的, 开了"自动生成配图"就画出来(重建旧楼层时不画)
    if (m.type === 'order' && m.from === 'them' && m.name && !odUrl(m.name) && imgOn() && S.imgAuto && (m.src == null || m.src >= (ctx().chat || []).length - 1)) setTimeout(() => ordImg(m.name), 400);
    if (m.type === 'image' && !m.url) {
      const u = m.src != null && D.iimg && D.iimg[imgKey(m.text)];
      if (u) m.url = u;
      else if (m.from === 'them' && imgOn() && S.imgAuto && (m.src == null || m.src >= (ctx().chat || []).length - 1)) setTimeout(() => msgImg(m, m.who || cname(contact(cid))), 400);
    } const c = chatOf(cid); if (c.length > 300) { D.archive = D.archive || {}; D.archive[cid] = (D.archive[cid] || []).concat(c.splice(0, 50)); D.archive[cid] = D.archive[cid].slice(-500); } if (S.autoSum && c.length % 20 === 0) trySummary(cid); saveD(); return m; }
  /* 智能总结: 每 20 条消息总结一次, 5 次总结后二次总结 */
  async function trySummary(cid) {
    if (!S.api || isMain()) return;
    const c = contact(cid), name = cname(c), chat = chatOf(cid).slice(-20);
    if (chat.length < 10) return;
    try {
      const lines = chat.map((m) => line(m, c)).join('\n');
      const sum = await ai(`【聊天总结】现在不是写小说。请用 1-2 句话总结下面这段微信聊天的要点(聊了什么、决定了什么、约了什么)。只输出总结本身,不要其他内容。`, lines, true);
      D.summaries = D.summaries || {}; D.summaries[cid] = D.summaries[cid] || [];
      D.summaries[cid].push({ text: sum.slice(0, 200), ts: Date.now() });
      if (D.summaries[cid].length >= 5) {
        const all = D.summaries[cid].map((s) => s.text).join(' ');
        const meta = await ai(`【二次总结】现在不是写小说。请把下面这些聊天总结合并成一段更精炼的摘要(100 字以内),保留关键信息。只输出摘要本身,不要其他内容。`, all, true);
        D.summaries[cid] = [{ text: meta.slice(0, 300), ts: Date.now(), meta: true }];
      }
      D.summaries[cid] = D.summaries[cid].slice(-10);
      saveD();
    } catch (e) { console.warn('[总结]', e); }
  }
  let lastSent = '';
  // 只发出去, 不触发回复(收款/送礼之后还想继续说话时用)
  function pushMe(cid, m) { const r = push(cid, Object.assign({ from: 'me' }, m)); refreshChat(); if (isMain()) toMainText(cid, m); return r; }
  function sendMsg(cid, m) { pushMe(cid, m); if (!isMain() && S.autoReply !== false) reply(cid); }
  let pendMain = [];
  const pendHint = () => { const e = $('#ci'); if (e) e.placeholder = isMain() && pendMain.length ? `已写好 ${pendMain.length} 条,点 ↑ 发到正文` : ''; };
  // 手机里发生了一件事(比如下完一盘棋): 小手机模式让 TA 直接回应; 正文气泡模式记一笔, 随下一次 ↑ 一起发到正文
  function nudge(cid, note) { if (!isMain()) return reply(cid); if (note) { pendMain.push('〔手机〕' + note); pendHint(); } }
  function toMainText(cid, m) {
    const c = contact(cid);
    const body = { sticker: `[表情]${m.cap || ''}`, voice: `[语音]${m.text}`, image: `[图片]${m.text}`, transfer: `[${m.hb ? '红包' : '转账'}]${money(m.amount)}${m.note ? '|' + m.note : ''}`, location: `[位置]${m.name}${m.addr ? '|' + m.addr : ''}`, music: `[音乐]${m.name}${m.artist ? '|' + m.artist : ''}`, order: `[${m.kind === 'ask' ? '代付' : m.shop === '美团外卖' ? '外卖' : '购物'}]${m.name}|${money(m.price)}${m.note ? '|' + m.note : ''}` }[m.type] || m.text || '';
    pendMain.push(`【微信】${userName()}${c.id === 'main' && !c.group ? '' : '→' + cname(c)}:${body}${m.quote ? `(引用${m.quote.who}的"${m.quote.text}")` : ''}`); pendHint();
  }
  function flushMain() {
    const ta = doc.getElementById('send_textarea'), sb = doc.getElementById('send_but');
    if (!pendMain.length) return toast('先发几条消息,再点 ↑ 让 TA 回复');
    if (!ta || !sb || doc.body.dataset.generating) return toast('正文正在生成中,稍后再点一次');
    const keep = ta.value;
    lastSent = pendMain.join('\n'); pendMain = [];
    ta.value = lastSent; ta.dispatchEvent(new win.Event('input', { bubbles: true })); sb.click();
    if (keep) setTimeout(() => { ta.value = keep; ta.dispatchEvent(new win.Event('input', { bubbles: true })); }, 400);
    pendHint();
  }

  /* ---------- 社交平台 ---------- */
  const SOC = {
    xhs: { name: '小红书', style: '种草/日常分享/吐槽/八卦吃瓜,标题党,多用 emoji 和话题标签,语气活泼', n: 6 },
    weibo: { name: '微博', style: '微博:明星八卦、社会热点、吃瓜爆料、追星超话、营销号搬运、路人吐槽和玩梗,网感强,话题写成 #话题#', n: 6 },
    x: { name: 'X', style: 'X(推特)推文,简短随性,正文用英文写,带 #hashtag', n: 7 },
    pyq: { name: '朋友圈', style: '微信朋友圈:发布者只能是主角本人以及双方认识的熟人,author 用真实名字或备注名而不是网名;内容是生活动态、照片配文;点赞和评论的也都是熟人', n: 5 },
  };
  const feed = (app) => D.feeds[app] || (D.feeds[app] = { posts: [] });
  const pKey = (app) => ({ x: 'pX', xhs: 'pXhs', weibo: 'pWb' })[app];   // 各平台的自定义提示词存在哪个设置里
  const heatS = (n) => (n >= 1e4 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + '万' : String(n || 0));
  const inTopic = (p, t) => p.topic === t || (p.tags || []).some((x) => String(x).replace(/#/g, '') === t);
  const normCmt = (c) => ({ user: String(c.user || '网友'), text: String(c.text || ''), zh: String(c.zh || ''), to: String(c.to || '') });
  /* 帖子配图: 一条帖子可以有多张。pics = 每张的中文描述, prm = 每张的英文生图提示词, urls = 已生成的图片地址(和 pics 按位置对应, 没生成的是空串)。
     pic / img / imgUrl 是第一张, 给只认单张图的旧代码和旧数据用 */
  const imgMaxN = () => Math.max(1, Math.min(9, Math.round(+S.imgMax) || 3));
  const strList = (v, one) => (Array.isArray(v) ? v : one ? [one] : []).map((x) => String(x || '').trim()).filter(Boolean).slice(0, imgMaxN());
  const postPics = (p) => strList(p.pics, p.pic);
  const postPrm = (p) => strList(Array.isArray(p.imgs) ? p.imgs : p.prm, p.img);
  const pUrls = (p) => (Array.isArray(p.urls) && p.urls.some(Boolean) ? p.urls : p.imgUrl ? [p.imgUrl] : []);
  const pSlots = (p) => Math.max((p.pics || []).length, pUrls(p).length, p.pic || (imgOn() && p.img) ? 1 : 0);
  const findPost = (id) => feed(top().app || 'pyq').posts.concat(...Object.values(D.cmoms || {})).find((x) => x.id === id);
  const normPost = (p) => ({ id: uid(), author: String(p.author || '匿名'), title: String(p.title || ''), content: String(p.content || p.text || ''), tags: Array.isArray(p.tags) ? p.tags.map(String).slice(0, 5) : [], emoji: String(p.emoji || '').slice(0, 4), likes: parseInt(p.likes, 10) || Math.floor(Math.random() * 900), likers: Array.isArray(p.likers) ? p.likers.map(String).slice(0, 12) : [], pics: postPics(p), prm: postPrm(p), pic: postPics(p)[0] || '', img: postPrm(p)[0] || '', imgUrl: String(p.imgUrl || ''), comments: (Array.isArray(p.comments) ? p.comments : []).map(normCmt).filter((c) => c.text), zh: String(p.zh || ''), ts: Date.now() });
  /* 平台上已有内容的摘要(从旧到新), 生成新帖子/评论时带上: 让发帖和评论的人"记得"之前发生过什么 */
  const feedMemo = (app, n, list) => {
    const ps = (list || feed(app).posts).slice(0, n || 8); if (!ps.length) return '';
    return ps.slice().reverse().map((p) => `- ${p.author}${p.mine ? `(${userName()}本人)` : ''}: ${(p.title ? '【' + p.title + '】' : '') + String(p.content || '').slice(0, 90)}${(p.comments || []).length ? '\n' + p.comments.slice(-4).map((c) => `    ${c.user}${c.to ? ' 回复 ' + c.to : ''}: ${String(c.text || '').slice(0, 50)}`).join('\n') : ''}`).join('\n');
  };
  const memoHint = (app, memo) => (memo ? `\n「${SOC[app].name}」上已经有的内容(从旧到新;这些都是已经发生过的事,当事人都记得):\n${memo}\n新内容要接着这些往下发展:同一个人的口吻、近况和之前保持一致,可以提到或延续之前帖子和评论里的事;不要重复已经发过的内容。` : '');
  /* 用户的赞和评论只能由用户自己点/写: AI 生成的内容里凡是署名是用户的点赞、评论一律去掉(和"允许 AI 替我发帖"无关) */
  const noMe = (p) => { p.likers = (p.likers || []).filter((n) => !isMe(n)); p.comments = (p.comments || []).filter((c) => c.me || !isMe(c.user)); return p; };
  const noMeHint = () => `不要替${userName()}点赞或评论:点赞名单和评论人里都不能出现${userName()}。`;
  // 用户发的帖子 / 用户的评论: 先挂起(wait), 下次刷新该平台时一并让 AI 回应
  const pendingOf = (f) => f.posts.filter((p) => p.wait || p.comments.some((c) => c.me && c.wait));
  let loading = '';
  async function withLoad(key, f) { if (loading) return; loading = key; render(); try { await f(); } catch (e) { if (e !== CANCEL) toast(e.message || String(e)); } loading = ''; render(); }
  const adultX = () => '这里的 X 以成人向内容为主(七成以上):福利姬/约拍账号、深夜发言、擦边自拍配文、性话题吐槽、评论区调情和开黄腔,可以直白。硬性要求:涉及的所有人物都必须是成年人,不得涉及未成年人或在校学生,设定里未成年的角色不得出现在这类帖子里';
  // topic: 只有微博用 —— 点开一条热搜时, 生成这个词条下面的讨论
  const genFeed = (app, topic) => withLoad(app, async () => {
    const s = SOC[app], f = feed(app), pend = pendingOf(f).slice(0, 6), dref = D;
    const canImg = imgOn();
    const pendTxt = pend.map((p, i) => `#${i + 1} 作者:${p.author}${p.mine ? `(就是${userName()}本人)` : ''}\n正文:${p.content}\n已有评论:\n${p.comments.slice(-8).map((c) => `${c.user}${c.to ? ' 回复 ' + c.to : ''}: ${c.text}`).join('\n') || '(无)'}`).join('\n\n');
    const sys = `【社交平台模拟】现在不是写小说。请根据当前世界观、人设与剧情进展,生成「${s.name}」上 ${topic ? 5 : s.n} 条新帖子。${topic ? `这些帖子全部是在讨论微博热搜词条「#${topic}#」的(当事人、营销号、吃瓜路人、粉丝等,态度各不相同),每条的 tags 里都带上这个词条。` : ''}发帖人可以是「${charName()}」(${app === 'pyq' ? '用本名' : '用符合其性格的网名'})、剧情中的其他角色或路人;风格:${String(S[pKey(app)] || '').trim() ? String(S[pKey(app)]).trim() + '。' + ADULT : s.style}${app === 'x' && S.xAdult ? ';' + adultX() : ''}。内容应与剧情世界相关,可以有人讨论最近发生的事。${memoHint(app, feedMemo(app, 8))}
${noMeHint()}
${S.aiPost ? `其中可以有 0~1 条是${userName()}本人发的(author 写"${userName()}",内容符合${userName()}的人设和最近经历)。` : `不要替${userName()}发帖,author 不能是${userName()}。`}
${pend.length ? `另外,下面这些帖子里有${userName()}发的帖子或评论还没人回应,请在 replies 里给每个编号生成 2~4 条新评论或回复(回复${userName()}的评论时 to 写"${userName()}";「${charName()}」如果按人设会看到并在意,可以来${app === 'pyq' ? '点赞或' : ''}评论):\n${pendTxt}\n` : ''}只输出 JSON,不要任何其他文字。格式:{"posts":[帖子],"replies":[{"no":编号,${app === 'pyq' ? '"likers":["新来点赞的熟人名字"],' : ''}"comments":[评论]}]${app === 'weibo' && !topic ? ',"hot":[热搜]' : ''}}
${app === 'weibo' && !topic ? '热搜 = {"title":"词条(不带#号,15字以内)","heat":热度数字(几十万到几千万),"tag":"爆、沸、热、新 之一,或空字符串"},一共 10 条,按热度从高到低。这是这个世界里此刻的微博热搜榜:娱乐八卦、社会新闻、生活话题混着来;其中 1~3 条和最近的剧情或剧情里的人物有关(他们不是公众人物时,写成路人视角的同城、校园或行业话题),posts 里也要有帖子在聊榜上的词条\n' : ''}帖子 = {"author":"${app === 'pyq' ? '名字' : '网名'}","title":"标题${app === 'xhs' ? '' : '(可为空字符串)'}","content":"正文","tags":["话题"],"emoji":"一个代表配图的emoji","pics":["每张配图画面的中文描述"]${canImg ? ',"imgs":["和 pics 一一对应的英文生图提示词(单张照片的画面、人物外貌、构图、光线${lookHint()})"]' : ''},"likes":数字${app === 'pyq' ? ',"likers":["点赞的熟人名字"]' : ''},"comments":[评论](2~4条)}
配图 pics:像真人发${s.name}那样,一条帖子 0~${imgMaxN()} 张,多数 1~3 张,纯文字的帖子写空数组 [];多张时是同一件事的几张不同照片(不同角度、不同对象、细节特写);数组里每个元素只描述一张独立的照片,不要把几张写进同一个元素,也不要写成拼图、九宫格
评论 = {"user":"${app === 'pyq' ? '名字' : '网名'}","text":"内容","to":"被回复的人,可省略"${app === 'x' ? ',"zh":"中文翻译"' : ''}}${app === 'x' ? '\nX 的帖子和评论正文用英文写,帖子也多加一个字段 "zh":"中文翻译"' : ''}`;
    const j = await aiJSON(sys, `请生成${s.name}的最新内容。`);
    if (D !== dref) return;
    let posts = (Array.isArray(j) ? j : j.posts || []).map(normPost).map(noMe).filter((p) => p.content || p.title);
    // 一批里排在前面的算更新的(朋友圈新的在上、先发的在下)
    { const t0 = Date.now(); posts.forEach((p, i) => { p.ts = t0 - i; }); }
    if (topic) posts.forEach((p) => { p.topic = topic; if (!inTopic({ tags: p.tags }, topic)) p.tags.unshift(topic); });
    if (app === 'weibo' && !topic && Array.isArray(j.hot) && j.hot.length) {
      const list = j.hot.map((h) => ({ title: String((h && h.title) || (typeof h === 'string' ? h : '')).replace(/#/g, '').trim().slice(0, 24), heat: Math.max(0, parseInt(h && h.heat, 10) || 0), tag: String((h && h.tag) || '').trim().slice(0, 1) })).filter((h) => h.title).slice(0, 10);
      if (list.length) f.hot = { ts: Date.now(), list };
    }
    // AI 替我发的帖: 允许时标成"我的"并注明代发(可删除); 不允许时即使模型硬写了也丢掉
    if (S.aiPost) posts.forEach((p) => { if (isMe(p.author)) { p.mine = true; p.ghost = true; p.author = userName(); } });
    else posts = posts.filter((p) => !isMe(p.author));
    (Array.isArray(j.replies) ? j.replies : []).forEach((r) => {
      const p = pend[(parseInt(r.no, 10) || 0) - 1]; if (!p) return;
      const cms = (Array.isArray(r.comments) ? r.comments : []).map(normCmt).filter((c) => c.text && !isMe(c.user));
      const lks = app === 'pyq' && Array.isArray(r.likers) ? r.likers.map(String).filter((n) => n && !isMe(n) && !(p.likers || []).includes(n)) : [];
      cms.forEach((c) => p.comments.push(c)); p.likers = (p.likers || []).concat(lks).slice(0, 12);
      p.wait = false; p.comments.forEach((c) => { c.wait = false; });
      socNotice(app, p, cms, lks);
    });
    if (!posts.length && !pend.length) throw new Error('没有生成出帖子,请重试');
    f.posts = posts.concat(f.posts).slice(0, app === 'weibo' ? 60 : 40);
    saveD();
    if (canImg && S.imgAuto) setTimeout(async () => { for (const p of posts.slice(0, 3)) if (p.img || p.pic) await postImg(p); }, 50);
  });
  const genComments = (app, post, mine) => withLoad('c' + post.id, async () => {
    const sys = `【社交平台模拟】现在不是写小说。下面是「${SOC[app].name}」上的一条帖子及现有评论。${mine ? `${userName()}刚刚发表了评论:"${mine}"。请生成 1~3 条其他人对这条评论的回复或新的评论。` : `请生成 4~6 条评论${post.mine ? `,其中要有「${charName()}」发的评论(符合人设和与${userName()}的关系)` : ''}。`}评论要像真实的人,有不同态度。评论的人记得自己以前发过、评论过什么,说的话要和之前对得上。${noMeHint()}${app === 'x' && S.xAdult ? adultX() + '。' : ''}${memoHint(app, feedMemo(app, 6, feed(app).posts.filter((x) => x.id !== post.id)))}
只输出 JSON 数组,不要其他文字:[{"user":"网名","text":"评论","to":"被回复的人,可省略"${app === 'x' ? ',"zh":"中文翻译"' : ''}}]${app === 'x' ? '(评论用英文写)' : ''}`;
    const j = await aiJSON(sys, `帖子作者:${post.author}\n${post.title ? '标题:' + post.title + '\n' : ''}正文:${post.content}\n现有评论:\n${post.comments.map((c) => c.user + (c.to ? ' 回复 ' + c.to : '') + ': ' + c.text).join('\n') || '(无)'}`);
    const cms = (Array.isArray(j) ? j : j.comments || []).filter((c) => c && c.text).map(normCmt).filter((c) => !isMe(c.user));
    cms.forEach((c) => post.comments.push(c));
    post.wait = false; post.comments.forEach((c) => { c.wait = false; });
    socNotice(app, post, cms, []);
    saveD();
  });
  /* 有人给我的帖子点赞/评论, 或回复了我的评论: 弹通知 + 朋友圈红点。
     这些内容只会在"我点刷新 / 立即看评论"的那次请求里顺带生成, 小手机不会为此自己去调用 API */
  function socNotice(app, p, cms, likers) {
    const mine = p.mine ? cms.filter((c) => !isMe(c.user)) : cms.filter((c) => isMe(c.to)), lk = p.mine ? likers : [];
    if (!mine.length && !lk.length) return;
    if (app === 'pyq') D.pyqNew = (D.pyqNew || 0) + mine.length + lk.length;
    const c = mine[0];
    notify(`${c ? c.user : lk[0]}: ${c ? (isMe(c.to) ? '回复了你:' : '评论了你:') + c.text : '赞了你的' + SOC[app].name}`, '', null, app);
    badge();
  }

  /* ---------- 生图(OpenAI 兼容的 /v1/images/generations) ---------- */
  // 传到酒馆服务器: 成功返回文件地址, 失败返回 ''
  async function upTry(data) {
    try {
      const ext = ((data.match(/^data:image\/(\w+)/) || [])[1] || 'png').replace('jpeg', 'jpg');
      const r = await win.fetch('/api/files/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ name: `myphone_${Date.now()}.${ext}`, data: data.split(',')[1] }) });
      const j = r.ok ? await r.json() : null;
      if (j && j.path) { const p = String(j.path).replace(/\\/g, '/'); const ok = await new Promise((res) => { const t = new win.Image(); t.onload = () => res(true); t.onerror = () => res(false); t.src = p; }); if (ok) return p; }
    } catch (e) { /* 传不上去 */ }
    return '';
  }
  // 用户自己选的图(头像/壁纸/表情等设置里的图): 传不上去就原样返回, 由设置那边存本机
  async function uploadData(data) { return (await upTry(data)) || data; }
  // 缩小: 最长边超过 1024 的缩到 1024, 转成 JPEG(一张从一两 MB 降到一百多 KB); 缩不了或反而变大就用原图
  function shrink(data) {
    return new Promise((res) => {
      try {
        const im = new win.Image(), t = setTimeout(() => res(data), 6000);
        im.onload = () => { clearTimeout(t); try { const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight, 1)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k)); const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); const o = c.toDataURL('image/jpeg', 0.86); res(o && o.length < data.length ? o : data); } catch (e) { res(data); } };
        im.onerror = () => { clearTimeout(t); res(data); };
        im.src = data;
      } catch (e) { res(data); }
    });
  }
  // 生成的图: 先缩小; 传得上服务器就用服务器地址, 传不上就放本机(聊天数据里只留记号), 本机也放不了才原样留着
  async function keepImg(data) { if (typeof data !== 'string' || !data.startsWith('data:image')) return data; const d = await shrink(data); return (await upTry(d)) || (await imgLocal(d)) || d; }
  /* 给聊天数据瘦身(启动后半分钟一次, 之后每一分半一次, 没事可做时只是扫一遍):
     1) 聊天数据里整张存着的大图(旧版本留下的、聊天里自己发的照片)搬走: 缩小 → 传服务器或放本机, 同一张图只搬一次;
     2) 只存在本机的图再试着传一次(每次最多 3 张; 传不上的话 10 分钟内不再试), 传上去别的设备才看得到。
     头像(avatar / navs)很小, 而且要用在 CSS 里, 不动 */
  let slimBusy = false, upFailAt = 0;
  async function slimD() {
    if (slimBusy || !D || dHold) return;
    const d0 = D, big = [], refs = [];
    const walk = (o) => { if (!o || typeof o !== 'object') return; Object.keys(o).forEach((k) => { const v = o[k]; if (typeof v === 'string') { if (k === 'avatar') return; if (v.length > 30000 && v.startsWith('data:image')) big.push([o, k]); else if (isRef(v)) refs.push([o, k]); } else if (k !== 'navs' && k !== 'sig') walk(v); }); };
    walk(D);
    const canUp = refs.length && Date.now() - upFailAt > 600000;
    if (!big.length && !canUp) return;
    slimBusy = true; let chg = false;
    try {
      const done = new Map();
      for (const [o, k] of big) { if (D !== d0) break; const v = o[k]; if (typeof v !== 'string') continue; let r = done.get(v); if (r == null) { r = await keepImg(v); done.set(v, r); } if (o[k] === v && r !== v) { o[k] = r; chg = true; } }
      if (canUp && D === d0) {
        for (const ref of [...new Set(refs.map((x) => x[0][x[1]]))].slice(0, 3)) {
          const d = await imgGet(ref.slice(IMGREF.length)); if (!d) continue;
          const p = await upTry(d); if (!p) { upFailAt = Date.now(); break; }
          if (D !== d0) break;
          refs.forEach((x) => { if (x[0][x[1]] === ref) { x[0][x[1]] = p; chg = true; } });
        }
      }
      if (chg && D === d0) { saveD(); if (shown) render(); try { scanInline(); } catch (e) { /* */ } }
    } catch (e) { /* 下次再试 */ }
    slimBusy = false;
  }
  /* NovelAI 生图。返回的是 zip 压缩包, 里面是 png。
     填了 Token: 浏览器直接请求 NovelAI(被跨域拦截时走酒馆的 CORS 代理); 没填: 走酒馆自带的 NovelAI 接口, 用酒馆里保存的密钥 */
  async function unzipFirst(buf, ext) {
    const u = new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('NovelAI 返回的不是图片压缩包');
    let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
    for (let k = 0; k < n && p + 46 <= u.length; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new win.TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
      if (name.toLowerCase().endsWith(ext) || /\.(?:png|webp|jpe?g)$/i.test(name)) {
        const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u.subarray(ds, ds + csize);
        if (method === 0) return raw;
        if (method !== 8) throw new Error('压缩包格式不支持');
        const st = new win.Blob([raw]).stream().pipeThrough(new win.DecompressionStream('deflate-raw'));
        return new Uint8Array(await new win.Response(st).arrayBuffer());
      }
      p += 46 + nl + xl + cl;
    }
    throw new Error('NovelAI 返回的压缩包里没有图片');
  }
  const NAIM = ['nai-diffusion-5-full', 'nai-diffusion-5-curated', 'nai-diffusion-5-full-medium', 'nai-diffusion-4-5-full', 'nai-diffusion-4-5-curated', 'nai-diffusion-4-full', 'nai-diffusion-4-curated-preview', 'nai-diffusion-3', 'nai-diffusion-furry-3'];
  async function genNai(prompt) {
    const [w, h] = String(S.naiSize || '832x1216').split(/[x×*]/i).map((x) => parseInt(x, 10) || 0);
    const o = {
      prompt: (S.imgStyle ? S.imgStyle + ', ' : '') + prompt, model: S.naiModel || NAIM[0],
      // 负面提示词末尾固定带上排除未成年形象的词, 不随设置改变
      negative_prompt: (String(S.naiNeg || '').trim() || 'lowres, bad anatomy, bad hands, worst quality, jpeg artifacts, blurry, text, watermark, collage, multiple views, split screen, comic') + ', child, loli, shota',
      width: w || 832, height: h || 1216, scale: +S.naiScale || 5, steps: Math.max(1, Math.min(50, Math.round(+S.naiSteps) || 28)), sampler: S.naiSampler || 'k_euler_ancestral', scheduler: 'karras', seed: Math.floor(Math.random() * 4294967295),
    };
    const key = String(S.naiKey || '').trim();
    if (!key) {
      const r = await win.fetch('/api/novelai/generate-image', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(o) });
      if (!r.ok) throw new Error(r.status === 400 ? '酒馆里没有保存 NovelAI 密钥:在设置 → 生图里填 Token,或先在酒馆的 API 连接里连一次 NovelAI' : `NovelAI 生图失败(${r.status}),具体原因看酒馆后台窗口`);
      const b64 = (await r.text()).trim();
      if (b64.length < 80) throw new Error('NovelAI 没有返回图片');
      return keepImg('data:image/png;base64,' + b64);
    }
    // V5 及以后(nai-diffusion-5-* …): params_version 4, 不再带 ucPreset / qualityToggle / sm / sm_dyn / uncond_scale; 仍然用 v4_prompt(没有 v5_prompt)
    const v5 = /^nai-diffusion-(?:[5-9]|\d\d)/i.test(o.model);
    const body = { action: 'generate', input: o.prompt, model: o.model, parameters: {
      params_version: v5 ? 4 : 3, prompt: o.prompt, cfg_rescale: 0, prefer_brownian: true, negative_prompt: o.negative_prompt, height: o.height, width: o.width, scale: o.scale, seed: o.seed, sampler: o.sampler, noise_schedule: o.scheduler, steps: o.steps, n_samples: 1,
      ucPreset: 0, qualityToggle: false, add_original_image: false, controlnet_strength: 1, deliberate_euler_ancestral_bug: false, dynamic_thresholding: false, legacy: false, legacy_v3_extend: false, sm: false, sm_dyn: false, uncond_scale: 1, skip_cfg_above_sigma: null,
      use_coords: false, characterPrompts: [], reference_image_multiple: [], reference_information_extracted_multiple: [], reference_strength_multiple: [],
      v4_negative_prompt: { caption: { base_caption: o.negative_prompt, char_captions: [] } },
      v4_prompt: { caption: { base_caption: o.prompt, char_captions: [] }, use_coords: false, use_order: true },
    } };
    if (v5) ['ucPreset', 'qualityToggle', 'sm', 'sm_dyn', 'uncond_scale'].forEach((k) => delete body.parameters[k]);
    const r = await xfetch('https://image.novelai.net/ai/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`NovelAI 生图失败 ${r.status}${r.status === 401 ? '(Token 不对或已失效)' : r.status === 402 ? '(需要订阅或点数不足)' : ''} ${(await r.text().catch(() => '')).slice(0, 120)}`);
    // 返回的一般是 zip(里面一张图); 新模型也可能直接返回 png / webp / jpeg
    const mimeOf = (u) => (u[0] === 0x89 && u[1] === 0x50 ? 'image/png' : u[0] === 0xff && u[1] === 0xd8 ? 'image/jpeg' : u[0] === 0x52 && u[1] === 0x49 && u[8] === 0x57 ? 'image/webp' : '');
    const raw = new Uint8Array(await r.arrayBuffer());
    const png = mimeOf(raw) ? raw : await unzipFirst(raw.buffer, '.png');
    const data = await new Promise((res, rej) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(new win.Blob([png], { type: mimeOf(png) || 'image/png' })); });
    return keepImg(data);
  }
  /* 柏宝绘联动(ST-BaiBai-Image / 它的二创 R3, 公开接口 API v1: globalThis.STBaiBaiImage)。
     出图交给柏宝绘: 用它配好的后端(NAI / ComfyUI)、当前出图方案(模型、画师串、质量词、负面词)、并发闸门和限流重试; 小手机只负责显示。
     Key 和地址都在柏宝绘里, 小手机拿不到也不需要 */
  const bbiApi = () => { try { const a = win.STBaiBaiImage || window.STBaiBaiImage; return a && typeof a.generate === 'function' ? a : null; } catch (e) { return null; } };
  const bbiStatus = () => { const a = bbiApi(); if (!a) return null; try { return a.getBackendStatus(); } catch (e) { return null; } };
  // 柏宝绘角色库里这个名字的外貌 tag(没有就是空串)
  const bbiLook = (name) => { const a = S.imgProv === 'bbi' && bbiApi(); if (!a || !name) return ''; try { const c = ((a.getCharacters() || {}).characters || []).find((x) => x && x.name === name); return c ? String(c.tag || '').trim() : ''; } catch (e) { return ''; } };
  async function genBbi(prompt) {
    const a = bbiApi();
    if (!a) throw new Error('没检测到柏宝绘插件:先在酒馆的扩展里安装并启用 柏宝绘(ST-BaiBai-Image),再刷新页面');
    const st = bbiStatus();
    if (st && !st.configured) throw new Error('柏宝绘还没配置好:' + (st.reason || '请到柏宝绘里配置出图后端'));
    let r;
    // 负面词只对 ComfyUI 生效(NAI 的负面词用柏宝绘当前出图方案里的); 固定带上排除未成年形象的词
    try { r = await a.generate({ prompt, negative: 'child, loli, shota', size: 'portrait', save: S.bbiSave !== false, character: charName() }); } catch (e) {
      const c = e && e.code;
      throw new Error(c === 'not_configured' ? '柏宝绘还没配置好:' + (e.message || '') : c === 'rate_limited' ? '柏宝绘:被限流了,稍后再试' : c === 'aborted' ? '已取消' : '柏宝绘出图失败:' + ((e && e.message) || e));
    }
    if (!r || !(r.path || r.dataUrl)) throw new Error('柏宝绘没有返回图片');
    // 已经存进柏宝绘图库的: 直接用图库里的地址(聊天文件里只留一个路径); 没存的照旧压缩后存
    return r.path || keepImg(r.dataUrl);
  }
  async function genImage(prompt) {
    if (dead) throw CANCEL;
    if (S.imgProv === 'bbi') return genBbi(prompt);
    if (S.imgProv === 'nai') return genNai(prompt);
    if (!S.imgUrl) throw new Error('先在设置里填生图接口');
    let url = S.imgUrl.trim().replace(/\/+$/, '');
    if (!/\/images\/generations$/.test(url)) url += (/\/v\d+$/.test(url) ? '' : '/v1') + '/images/generations';
    const r = await win.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.imgKey }, body: JSON.stringify({ model: S.imgModel || 'dall-e-3', prompt: (S.imgStyle ? S.imgStyle + ', ' : '') + prompt + ', one single photo, not a collage, no split panels', n: 1, size: S.imgSize || '1024x1024' }) });
    if (!r.ok) throw new Error(`生图失败 ${r.status} ${(await r.text()).slice(0, 120)}`);
    const d = ((await r.json()).data || [])[0] || {};
    if (d.b64_json) return keepImg('data:image/png;base64,' + d.b64_json);
    if (d.url) { try { const b = await (await win.fetch(d.url)).blob(); const data = await new Promise((res) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); return keepImg(data); } catch (e) { return d.url; } }
    throw new Error('生图接口没有返回图片');
  }
  // 外貌: "我的外貌"(S.myLook)和按角色卡存的"TA 的外貌"(S.look[卡名]); 让 AI 写生图提示词时带上
  const myLook = () => String(S.myLook || '').trim();
  // 小手机里没填 TA 的外貌、而且用的是柏宝绘联动时, 用柏宝绘角色库里同名角色的外貌
  const taLook = () => String((S.look || {})[cardName()] || '').trim() || bbiLook(charName());
  const lookHint = (noMe) => { const a = taLook(), b = noMe ? '' : myLook(); return (a ? `;画面里有「${charName()}」时外貌按:${a}` : '') + (b ? `;画面里有${userName()}时外貌按:${b}` : ''); };
  /* 画面描述(多半是中文) → 一行英文生图提示词(NovelAI 这类只认英文 tag)。me = 画的是我自己, 前面固定带上"我的外貌";
     who = 这张图是谁发的。API 关着或转不了就原样用 */
  async function picPrompt(desc, me, who) {
    desc = String(desc || '').trim(); let p = desc;
    if (S.api && /[\u4e00-\u9fff]/.test(desc)) {
      try { p = String(await ai(`【生图提示词】现在不是写小说。把下面这张照片/图片的画面描述改写成一行英文生图提示词(逗号分隔的短语:画面里的人或物、动作表情、服装、场景、光线、构图)${who ? `。这张图是${who}发的` : ''}${lookHint(me)}。不要解释,只输出提示词。` + ADULT, desc, true)).split('\n')[0].trim() || desc; } catch (e) { p = desc; }
    }
    return (me && myLook() ? myLook() + ', ' : '') + p;
  }
  /* 聊天里没有图的 [图片] 消息(TA 发的、正文里带进来的): 按描述画出来。
     来自正文的(m.src)按文字记在 D.iimg 里: 这一楼被重新导入、正文气泡重排时还能找回这张图 */
  const msgBusy = new Set();
  const imgKey = (t) => hashS('img|' + String(t || ''));
  const mbKey = (m) => (m.src != null ? 'k' + imgKey(m.text) : m.id);
  function iimgPut(text, u) {
    const k = imgKey(text); D.iimg = D.iimg || {}; D.iimg[k] = u;
    const ks = Object.keys(D.iimg); if (ks.length > 150) ks.slice(0, 40).forEach((x) => delete D.iimg[x]);
    Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs)).forEach((a) => a.forEach((x) => { if (x.type === 'image' && !x.url && x.src != null && imgKey(x.text) === k) x.url = u; }));
    inlineShow(k, u);
  }
  async function msgImg(m, who) {
    if (!m || m.url || msgBusy.has(mbKey(m))) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    const d0 = D, bk = mbKey(m); msgBusy.add(bk); render();
    try {
      const u = await genImage(await picPrompt(m.text, m.from === 'me', who));
      if (D === d0) { m.url = u; if (m.src != null) iimgPut(m.text, u); saveD(); }
    } catch (e) { toast(e.message || String(e)); }
    msgBusy.delete(bk); render();
  }
  /* 外卖/购物卡片上的商品图: 按商品名记在 D.iimg 里(键 = odKey(商品名)), 小手机的卡片、正文气泡的卡片、订单列表共用同一张 */
  const odKey = (name) => imgKey('od|' + String(name || ''));
  const odUrl = (name) => (D && D.iimg && D.iimg[odKey(name)]) || '';
  async function ordImg(name) {
    const k = odKey(name);
    if (!name || msgBusy.has('o' + k) || odUrl(name)) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    const d0 = D; msgBusy.add('o' + k); render();
    try {
      const u = await genImage((await picPrompt(name)) + ', product photo, clean background');
      if (D === d0) { D.iimg = D.iimg || {}; D.iimg[k] = u; saveD(); inlineShow(k, u); }
    } catch (e) { toast(e.message || String(e)); }
    msgBusy.delete('o' + k); render();
  }
  const imgBusy = new Set();
  // i = 只生成第几张; force = 已经有图也重画(重新生成); 都不给 = 把还没有图的都生成出来
  async function postImg(p, i, force) {
    if (imgBusy.has(p.id)) return;
    imgBusy.add(p.id); render();
    try {
      const n = Math.max(1, pSlots(p)), urls = pUrls(p).slice();
      const todo = i != null && i >= 0 ? [i] : force ? [0] : [...Array(n).keys()].filter((k) => !urls[k]);
      for (const k of todo) {
        urls[k] = await genImage((p.prm || [])[k] || (p.pics || [])[k] || p.img || p.pic || p.content);
        p.urls = Array.from(urls, (x) => x || ''); p.imgUrl = p.urls.find(Boolean) || '';
        saveD(); render();
      }
    } catch (e) { toast(e.message || String(e)); }
    imgBusy.delete(p.id); render();
  }

  /* ---------- 语音(MiniMax / ElevenLabs / OpenAI 兼容接口) ---------- */
  // 角色自主行为: 总开关(S.autoOn)关着时, 里面的小开关不管开没开都不生效
  function au(k) { return S.autoOn !== false && !!S[k]; }
  /* ---------- 翻译 ---------- */
  // 这段文字是不是外语(汉字以外的字母占了相当一部分): 是才显示"翻译"
  function isForeign(t) {
    const s = String(t || '').replace(/[\s\d\p{P}\p{S}\p{M}\u200d\ufe0f]/gu, '');
    const n = s.replace(/[\u3400-\u9fff]/g, '').length;
    return n >= 4 && n / s.length >= 0.4;
  }
  const trOn = () => S.trOn !== false;
  const trLang = () => String(S.trLang || '').trim() || '简体中文';
  // 这条消息能不能翻译: AI 写的时候已经附了译文(不花 API); 或者开了"用 API 翻译"而且是外语
  const trCan = (m) => trOn() && !!(m.tr || (S.trApi && isForeign(m.text)));
  const trCache = new Map(), trOpen = new Set(), trBusy = new Set();
  const TRFOOT = '<small><i>✓</i>由微信提供翻译支持</small>';
  async function trText(text) {
    text = String(text).trim(); const lang = trLang(), k = lang + '|' + text;
    if (trCache.has(k)) return trCache.get(k);
    const out = String(await ai(`【翻译任务】现在不是角色扮演,也不是写小说。把用户给出的这条聊天消息翻译成${lang}:语气自然口语,保留原来的语气、称呼和 emoji。只输出译文本身,不要解释、不要引号、不要加任何前后缀。`, text, true) || '').replace(/<[^>]+>/g, '').replace(/^\s*(?:译文|翻译)\s*[:：]\s*/, '').replace(/^["“「]+|["”」]+$/g, '').trim();
    if (!out) throw new Error('翻译没有返回内容');
    trCache.set(k, out);
    return out;
  }
  const findMsg = (id) => { if (!D || !id) return null; const ls = Object.values(D.chats || {}).concat(Object.values(D.tchats || {}).map((t) => t.msgs)); for (const l of ls) { const m = l.find((x) => x.id === id); if (m) return m; } return null; };
  const ttsCache = new Map();
  let ttsAudio = null;
  const isEl = () => S.ttsProv === 'eleven';
  const isOa = () => S.ttsProv === 'openai';
  // 当前语音服务商用的各个设置项的名字
  const ttsCfg = () => (isEl() ? { n: 'ElevenLabs', host: 'elHost', key: 'elKey', model: 'elModel', voice: 'elVoice', me: 'elUserVoice', map: 'elVoices' }
    : isOa() ? { n: 'OpenAI 兼容接口', host: 'oaHost', key: 'oaKey', model: 'oaModel', voice: 'oaVoice', me: 'oaUserVoice', map: 'oaVoices' }
      : { n: 'MiniMax', host: 'ttsHost', key: 'ttsKey', model: 'ttsModel', voice: 'ttsVoice', me: 'ttsUserVoice', map: 'voices' });
  // OpenAI 兼容: POST {base}/audio/speech  { model, input, voice, speed, response_format }, 直接返回音频
  const oaBase = () => { let u = String(S.oaHost || '').trim().replace(/\/+$/, '').replace(/\/audio\/speech$/, ''); if (u && !/\/v\d+[a-z]*$/i.test(u)) u += '/v1'; return u; };
  async function ttsOpenai(text, voice) {
    const base = oaBase();
    if (!base) throw new Error('先在设置里填语音的接口地址');
    const body = { model: S.oaModel || 'tts-1', input: text, voice, response_format: 'mp3' };
    const sp = Math.max(0.25, Math.min(4, +S.ttsSpeed || 1));
    if (sp !== 1) body.speed = sp;
    const r = await xfetch(base + '/audio/speech', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, S.oaKey ? { Authorization: 'Bearer ' + S.oaKey } : {}), body: JSON.stringify(body) });
    if (!r.ok) { const j = await r.json().catch(() => ({})), e = j.error; throw new Error('语音接口: ' + ((e && (e.message || (typeof e === 'string' && e))) || j.message || r.status)); }
    const b = await r.blob();
    if (/json|text/i.test(b.type || '')) { let m = ''; try { const j = JSON.parse(await b.text()); m = (j.error && (j.error.message || j.error)) || j.message || ''; } catch (e) { /* 不是 JSON */ } throw new Error('语音接口没有返回音频' + (m ? ': ' + m : '')); }
    return win.URL.createObjectURL(b);
  }
  async function tts(text, name) {
    if (dead) throw CANCEL;
    const el = isEl();
    if (isOa()) {
      const voice = (S.oaVoices || {})[name] || (isMe(name) ? S.oaUserVoice : '') || S.oaVoice || 'alloy';
      text = String(text).replace(/[（(][^）)]*[）)]/g, '').replace(/\*[^*]*\*/g, '').trim();
      if (!text) throw new Error('没有可以朗读的文字');
      const key = 'oa|' + (S.oaModel || '') + '|' + voice + '|' + text;
      if (ttsCache.has(key)) return ttsCache.get(key);
      const u = await ttsOpenai(text, voice);
      ttsCache.set(key, u);
      return u;
    }
    if (!(el ? S.elKey : S.ttsKey)) throw new Error(`先在设置里填 ${el ? 'ElevenLabs' : 'MiniMax'} 的 API Key`);
    const voice = el ? (S.elVoices || {})[name] || (isMe(name) ? S.elUserVoice : '') || S.elVoice : (S.voices || {})[name] || (isMe(name) ? S.ttsUserVoice : '') || S.ttsVoice || 'female-shaonv';
    if (!voice) throw new Error('先在设置里选一个 ElevenLabs 音色(点"拉取音色并选择")');
    text = String(text).replace(/[（(][^）)]*[）)]/g, '').replace(/\*[^*]*\*/g, '').trim();
    if (!text) throw new Error('没有可以朗读的文字');
    const key = (el ? 'el|' : 'mm|') + voice + '|' + text;
    if (ttsCache.has(key)) return ttsCache.get(key);
    const u = await (el ? ttsEleven(text, voice) : ttsMinimax(text, voice));
    ttsCache.set(key, u);
    return u;
  }
  // ElevenLabs: POST /v1/text-to-speech/{voice_id}, 请求头 xi-api-key, 直接返回音频(参数按官方 API 文档)
  const elBase = () => (S.elHost || 'https://api.elevenlabs.io').trim().replace(/\/+$/, '');
  async function ttsEleven(text, voice) {
    const body = { text, model_id: S.elModel || 'eleven_multilingual_v2' };
    const sp = Math.max(0.7, Math.min(1.2, +S.ttsSpeed || 1));
    if (sp !== 1) body.voice_settings = { speed: sp };
    const r = await xfetch(`${elBase()}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'xi-api-key': S.elKey }, body: JSON.stringify(body) });
    if (!r.ok) { const j = await r.json().catch(() => ({})), d = j.detail; throw new Error('ElevenLabs: ' + ((d && (d.message || (Array.isArray(d) && d[0] && d[0].msg) || (typeof d === 'string' && d))) || r.status)); }
    return win.URL.createObjectURL(await r.blob());
  }
  // 音色列表: GET /v2/voices, 每页最多 100 个, 用 has_more + next_page_token 翻页(最多取 5 页)
  async function elVoiceList() {
    let out = [], tok = '';
    for (let i = 0; i < 5; i++) {
      const r = await xfetch(`${elBase()}/v2/voices?page_size=100&include_total_count=false${tok ? '&next_page_token=' + encodeURIComponent(tok) : ''}`, { headers: { 'xi-api-key': S.elKey } });
      if (!r.ok) throw new Error(`拉取音色失败(${r.status}),请检查 API Key`);
      const j = await r.json().catch(() => ({}));
      out = out.concat(j.voices || []);
      if (!j.has_more || !j.next_page_token) break;
      tok = j.next_page_token;
    }
    if (!out.length) throw new Error('这个账号下没有可用的音色');
    return out.map((v) => ({ id: v.voice_id, label: v.name || v.voice_id, sub: [v.category].concat(Object.values(v.labels || {})).filter(Boolean).join(' · ') }));
  }
  async function ttsMinimax(text, voice) {
    const host = (S.ttsHost || 'https://api.minimaxi.com').trim().replace(/\/+$/, '');
    const url = `${host}/v1/t2a_v2${S.ttsGroup ? '?GroupId=' + encodeURIComponent(S.ttsGroup) : ''}`;
    const body = JSON.stringify({ model: S.ttsModel || 'speech-02-hd', text, stream: false, voice_setting: { voice_id: voice, speed: +S.ttsSpeed || 1, vol: 1, pitch: 0 }, audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 } });
    const hd = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.ttsKey };
    let r;
    try { r = await win.fetch(url, { method: 'POST', headers: hd, body }); } catch (e) {
      // 浏览器跨域拦截时, 改走酒馆自带的 CORS 代理(需在 config.yaml 里 enableCorsProxy: true)
      r = await win.fetch('/proxy/' + url, { method: 'POST', headers: Object.assign({}, ctx().getRequestHeaders(), hd), body }).catch(() => null);
      if (!r) throw new Error('连不上 MiniMax(可能被跨域拦截,可在酒馆 config.yaml 开启 enableCorsProxy)');
    }
    const j = await r.json().catch(() => ({}));
    if (!j.data || !j.data.audio) throw new Error('MiniMax: ' + ((j.base_resp && j.base_resp.status_msg) || r.status));
    const hex = j.data.audio, bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    return win.URL.createObjectURL(new win.Blob([bytes], { type: 'audio/mpeg' }));
  }
  async function speak(text, name) {
    if (!S.ttsOn) return;
    try {
      const u = await tts(text, name);
      if (!ttsAudio) ttsAudio = new win.Audio();
      ttsAudio.pause(); ttsAudio.src = u; await ttsAudio.play();
    } catch (e) { if (dead || e === CANCEL) return; toast(e.message || String(e)); }
  }
  /* ---------- 查找(定位) ---------- */
  const genLoc = (cid) => withLoad('loc', async () => {
    const c = contact(cid), name = cname(c);
    const j = await aiJSON(`【手机"查找"定位】现在不是写小说。请根据当前剧情和人设,推断「${name}」此时此刻所在的位置和状态。只输出 JSON,不要其他文字:{"place":"地点名称","address":"详细地址","doing":"正在做什么(一句话)","battery":0到100的数字,"distance":"与${userName()}的距离,如 3.2 公里"}`, `${name}现在在哪里?`);
    const l = { place: String(j.place || '未知地点'), address: String(j.address || ''), doing: String(j.doing || ''), battery: parseInt(j.battery, 10) || 80, distance: String(j.distance || ''), ts: Date.now() };
    const o = D.loc[cid] || (D.loc[cid] = { hist: [] });
    if (o.now) o.hist.unshift(o.now);
    o.hist.length = Math.min(o.hist.length, 10);
    o.now = l; saveD();
  });

  /* ---------- 音乐(多个公开 Meting 接口轮流尝试 + 网易云外链兜底) ---------- */
  const M = { list: [], idx: -1, cur: null, srcs: [], si: 0, lrc: [], li: -1, res: [], audio: null };
  const mid = (u) => { const m = String(u || '').match(/[?&]id=(\w+)/); return m ? m[1] : ''; };
  async function mget(u) { const ac = new win.AbortController(); const t = setTimeout(() => ac.abort(), 7000); try { return await win.fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac.signal }); } finally { clearTimeout(t); } }
  async function msearch(kw) {
    for (const api of S.musicApi) {
      try {
        const data = await (await mget(`${api}?server=${S.server}&type=search&id=${encodeURIComponent(kw)}`)).json();
        const list = (Array.isArray(data) ? data : []).map((x) => ({ name: String(x.name || x.title || '未命名'), artist: [].concat(x.artist || x.author || []).join(' / '), id: mid(x.url), server: S.server, url: String(x.url || ''), pic: String(x.pic || ''), lrc: String(x.lrc || '') })).filter((x) => x.id);
        if (list.length) return list;
      } catch (e) { /* 换下一个接口 */ }
    }
    return [];
  }
  function audio() {
    if (M.audio) return M.audio;
    const a = new win.Audio();
    a.preload = 'metadata';
    const nextSrc = () => { M.si++; if (M.si < M.srcs.length) { a.src = M.srcs[M.si]; a.play().catch(() => {}); } else { toast(`「${M.cur ? M.cur.name : ''}」暂时放不了,换一首试试`); } };
    a.addEventListener('error', () => { if (a.getAttribute('src')) nextSrc(); });
    a.addEventListener('loadedmetadata', () => { if (a.duration > 0 && a.duration < 65 && M.si + 1 < M.srcs.length && !M.cur._pv) { M.cur._pv = 1; nextSrc(); } });
    a.addEventListener('ended', () => mplay(M.idx + 1));
    a.addEventListener('timeupdate', mtick);
    ['play', 'pause'].forEach((ev) => a.addEventListener(ev, () => { island(); if (['music', 'player'].includes(top().p)) render(); }));
    M.audio = a;
    return a;
  }
  function mplay(i, list) {
    if (list) M.list = list;
    if (!M.list.length) return;
    M.idx = (i + M.list.length) % M.list.length;
    const t = M.cur = Object.assign({}, M.list[M.idx]);
    const s = [];
    if (t.url) s.push(t.url);
    S.musicApi.forEach((api) => s.push(`${api}?server=${t.server}&type=url&id=${t.id}&br=320`));
    if (t.server === 'netease') s.push(`https://music.163.com/song/media/outer/url?id=${t.id}.mp3`);
    M.srcs = [...new Set(s)]; M.si = 0; M.lrc = []; M.li = -1;
    const a = audio(); a.src = M.srcs[0]; a.play().catch(() => {});
    if (t.lrc) mget(t.lrc).then((r) => r.text()).then((txt) => {
      if (M.cur !== t) return;
      txt.split(/\r?\n/).forEach((l) => { const s2 = l.replace(/\[[^\]]*\]/g, '').trim(); if (!s2) return; [...l.matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g)].forEach((m) => M.lrc.push({ t: +m[1] * 60 + +m[2] + (m[3] ? parseFloat('0.' + m[3]) : 0), s: s2 })); });
      M.lrc.sort((x, y) => x.t - y.t);
    }).catch(() => {});
    if (M.tog) { const pk = M.tog.pick; M.tog.pick = null; M.tog.songs.push(t.name); M.tog.say = ''; addShared(t, pk != null ? 'ta' : 'me', pk || ''); if (au('listenTalk')) setTimeout(() => { if (M.cur === t && M.tog && !M.tog.say) togTalk(); }, 12000); }
    render(); island();
  }
  function mtick() {
    const a = M.audio; if (!a) return;
    let k = -1; for (let i = 0; i < M.lrc.length; i++) { if (M.lrc[i].t <= a.currentTime + 0.2) k = i; else break; }
    if (top().p !== 'player') { M.li = k; return; }
    const f = $('.pg i'); if (f) f.style.width = (a.duration ? (a.currentTime / a.duration) * 100 : 0) + '%';
    if (k !== M.li) { M.li = k; const el = $('.lyr'); if (el) el.innerHTML = lyrHtml(); }
  }
  const lyrHtml = () => (M.lrc.length ? [-1, 0, 1].map((d) => `<p class="${d ? '' : 'on'}">${esc((M.lrc[M.li + d] || {}).s || '')}</p>`).join('') : '<p>♪ 暂无歌词</p>');
  const isFav = (t) => S.favs.some((f) => f.id === t.id && f.server === t.server);
  /* 一起听: 和 char 一起听歌, TA 会对歌发表感想、也能点歌, 结束后记进微信并同步给剧情 */
  /* 共享歌单: 一起听时放过的歌自动收进来(按角色保存, 换聊天也在), 记下是谁点的、TA 当时说的话 */
  const sharedList = () => { S.shared = S.shared || {}; return S.shared[cardName()] || (S.shared[cardName()] = []); };
  function addShared(t, by, say) {
    if (!t || !t.id) return;
    const l = sharedList(), old = l.find((x) => x.id === t.id && x.server === t.server);
    if (old) { old.n = (old.n || 1) + 1; old.ts = Date.now(); if (say && !old.say) old.say = say; }
    else l.unshift({ name: t.name, artist: t.artist, id: t.id, server: t.server, url: t.url, pic: t.pic, lrc: t.lrc, by: by || 'me', say: say || '', n: 1, ts: Date.now() });
    l.length = Math.min(l.length, 100); saveS();
  }
  const togMin = () => (M.tog ? Math.max(1, Math.round((Date.now() - M.tog.t0) / 60000)) : 0);
  function togStart() {
    M.tog = { t0: Date.now(), songs: [], say: '' };
    if (M.cur) { M.tog.songs.push(M.cur.name); addShared(M.cur, 'me'); }
    push('main', { from: 'sys', type: 'text', text: `${userName()}邀请${charName()}一起听歌${M.cur ? ':《' + M.cur.name + '》' : ''}` });
    render(); if (M.cur && au('listenTalk')) togTalk();
  }
  function togEnd() {
    if (!M.tog) return;
    const songs = [...new Set(M.tog.songs)].slice(-8);
    push('main', { from: 'sys', type: 'text', text: `${userName()}和${charName()}一起听了 ${togMin()} 分钟歌${songs.length ? ':' + songs.map((s) => '《' + s + '》').join('') : ''}` });
    S.sharedMin = S.sharedMin || {}; S.sharedMin[cardName()] = (S.sharedMin[cardName()] || 0) + togMin(); saveS();
    M.tog = null; render();
  }
  async function togTalk() {
    const t = M.cur, o = M.tog; if (!t || !o || o.talking) return;
    o.talking = 1; if (top().p === 'player') render();
    try {
      const ly = (M.lrc[M.li] || {}).s || '';
      const s = await ai(`【一起听歌】现在不是写小说。${userName()}和「${charName()}」正用音乐 App 远程"一起听"(两人戴着同一副耳机的感觉),已经一起听了 ${togMin()} 分钟,现在放的是《${t.name}》- ${t.artist}${ly ? ',正唱到"' + ly + '"' : ''}。请以「${charName()}」的口吻在一起听的聊天框里说一句话(对这首歌、歌词或此刻心情的感想,10~40 字,口语,符合人设)。只输出这句话。`, `《${t.name}》`);
      if (M.tog === o && M.cur === t) { o.say = s.split('\n')[0].replace(/^["“「]|["”」]$/g, ''); addShared(t, 'me', o.say); if (top().p !== 'player') notify(charName() + ': ' + o.say); }
    } catch (e) { toast(e.message || String(e)); }
    o.talking = 0; if (top().p === 'player') render();
  }
  async function togPick() {
    if (!M.tog || M.tog.talking) return;
    M.tog.talking = 1; render();
    try {
      const s = await ai(`【一起听歌·点歌】现在不是写小说。「${charName()}」和${userName()}正在一起听歌,刚听过:${M.tog.songs.slice(-5).join('、') || '(还没有)'}。请以「${charName()}」的品味和此刻心情点一首真实存在的歌。只输出一行:歌名|歌手|一句点这首歌时想说的话`, '点一首歌');
      const [n, a, w] = s.split('\n')[0].split(/[|｜]/).map((x) => (x || '').trim());
      const r = n ? await msearch(n + ' ' + (a || '')) : [];
      if (r.length) { if (M.tog) M.tog.pick = w || ''; mplay(0, r); } else toast(`没搜到 TA 点的《${n || '?'}》`);
      if (M.tog) M.tog.say = w || `想和你听这首:《${n}》`;
    } catch (e) { toast(e.message || String(e)); }
    if (M.tog) M.tog.talking = 0; render();
  }

  /* ---------- 界面骨架 ---------- */
  const host = doc.createElement('div');
  host.id = HOST_ID;
  host.style.cssText = 'position:fixed!important;left:0!important;top:0!important;width:0!important;height:0!important;display:block!important;overflow:visible!important;transform:none!important;filter:none!important;contain:none!important;opacity:1!important;visibility:visible!important;z-index:30000!important;margin:0!important;padding:0!important';
  const root = host.attachShadow({ mode: 'open' });
  ['keydown', 'keyup', 'keypress'].forEach((ev) => host.addEventListener(ev, (e) => e.stopPropagation()));
  root.innerHTML = `<style>:host{all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:30000;font-family:-apple-system,"SF Pro Text","PingFang SC","Helvetica Neue","Microsoft YaHei",sans-serif}*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}a{cursor:pointer;text-decoration:none;color:inherit}input,textarea,select,button{font:inherit;color:#000;outline:none}.ball{position:fixed;right:14px;bottom:120px;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;touch-action:none}.ball em,.ic em,.row small em{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff3b30;color:#fff;font:600 11px/18px sans-serif;text-align:center}.phone{position:fixed;width:390px;height:800px;transform-origin:0 0;border-radius:54px;background:#111;padding:10px;box-shadow:0 0 0 2px #3a3a3c,0 24px 60px rgba(0,0,0,.5)}.scr{position:relative;width:100%;height:100%;border-radius:44px;overflow:hidden;background:linear-gradient(160deg,#2b5876,#4e4376 55%,#f7797d);background-size:cover;background-position:center;color:#000;font-size:15px;display:flex;flex-direction:column}.sb{height:48px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 28px;font-weight:600;font-size:15px;cursor:grab;touch-action:none;position:relative;z-index:5;user-select:none}.scr.dark .sb{color:#fff}.scr:not(.dark) .sb{background:var(--nbg,#f7f7f7)}.si{font-size:10px;letter-spacing:-1px;display:flex;align-items:center;gap:4px}.si u{display:inline-block;width:24px;height:11px;border:1.5px solid currentColor;border-radius:4px;position:relative;opacity:.9}.si u:before{content:"";position:absolute;inset:1.5px;right:5px;background:currentColor;border-radius:1.5px}.isl{position:absolute;left:50%;top:10px;transform:translateX(-50%);height:30px;min-width:110px;max-width:200px;border-radius:16px;background:#000;color:#fff;display:flex;align-items:center;gap:6px;padding:0 12px;font-size:11px;font-weight:500;transition:min-width .3s}.isl span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.isl i{display:none;width:12px;height:12px;border-radius:50%;background:conic-gradient(#ff2d55,#ff9f0a,#ff2d55);animation:spin 2s linear infinite;flex:none}.isl.on{min-width:170px}.isl.on i{display:block}.view{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}.hi{position:absolute;left:50%;bottom:7px;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:#000;opacity:.85;cursor:pointer;z-index:9}.scr.dark .hi{background:#fff}.hi:after{content:"";position:absolute;inset:-12px -30px}@keyframes spin{to{transform:rotate(360deg)}}@keyframes pop{from{transform:scale(.86);opacity:0}to{transform:none;opacity:1}}/* 主屏 */.home{flex:1;display:flex;flex-direction:column;padding:10px 22px 26px;color:#fff}.wd{text-align:center;padding:34px 0 24px;text-shadow:0 2px 10px rgba(0,0,0,.25)}.wd h1{font-size:76px;font-weight:300;letter-spacing:-2px;line-height:1}.wd p{margin-top:6px;font-size:17px;font-weight:500}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:17px 12px;flex:1;align-content:start}.ic{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;cursor:pointer;position:relative}.ic i{position:relative;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:30px;color:#fff;transition:transform .15s}.ic:active i{transform:scale(.9)}.i-find{font-size:38px!important}.i-wal{font-weight:700}.dock{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:14px 10px;border-radius:32px;background:rgba(255,255,255,.25);backdrop-filter:blur(20px);margin-bottom:6px}/* 通用应用 */.app{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--bg,#f2f2f7);animation:pop .22s ease;position:relative;--nbg:#f7f7f7}.nb{flex:none;height:44px;display:grid;grid-template-columns:70px 1fr 70px;align-items:center;background:var(--nbg);border-bottom:.5px solid rgba(0,0,0,.12);padding:0 10px}.nb b{text-align:center;font-size:17px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.nb a{font-size:30px;line-height:1;color:#007aff;font-weight:300}.nb span{text-align:right}.nb span a{font-size:20px}.nb a.pub{font-size:14px;font-weight:600;background:#007aff;color:#fff;padding:5px 12px;border-radius:14px}.spin{display:inline-block;animation:spin 1s linear infinite}.body{flex:1;min-height:0;overflow-y:auto;padding-bottom:24px;scrollbar-width:none}.body::-webkit-scrollbar{display:none}.row{display:flex;background:#fff;border-bottom:.5px solid #e5e5ea;cursor:pointer}.row>div{flex:1;min-width:0}.row b{font-weight:500;font-size:16px}.row p{color:#8e8e93;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.row small{color:#8e8e93;font-size:12px;position:relative;flex:none}.row small.in{color:#f5a623;font-size:16px;font-weight:600}.av{position:relative;flex:none;width:44px;height:44px;border-radius:8px;overflow:hidden;background:linear-gradient(135deg,#a1c4fd,#7f9cf5);display:inline-flex;align-items:center;justify-content:center;color:#fff}.av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}.av b{font-size:18px;font-weight:600;color:#fff}.av.xs{width:22px;height:22px;border-radius:50%;margin-right:5px;vertical-align:middle}.av.xs b{font-size:11px}.emp{text-align:center;color:#8e8e93;padding:40px 20px;font-size:14px}h4{font-size:13px;color:#6d6d72;font-weight:400}.tab{flex:none;display:flex;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12);padding:6px 0 22px}.tab a{flex:1;text-align:center;font-size:11px;color:#8e8e93;line-height:1.5}.tab a.on{color:#07c160}.form{padding:8px 16px 30px}.form label{display:block;font-size:13px;color:#6d6d72;margin-top:12px}.form input:not([type=checkbox]),.form textarea,.form select{display:block;width:100%;margin-top:5px;padding:10px 12px;border:0;border-radius:10px;background:#fff;font-size:15px;resize:none}.form h4{padding:20px 0 0}
.bw{display:flex;flex-direction:column;align-items:flex-start;max-width:70%;min-width:0}.msg.me .bw{align-items:flex-end}.bw .bb{max-width:100%}.gw .bw{max-width:100%}.trl{align-self:flex-end;font-size:11px;line-height:1;color:#1e80ff;padding:4px 3px 0;cursor:pointer}.trb{margin-top:5px;max-width:100%;padding:9px 12px;border-radius:8px;background:#fff;color:#111;font-size:16px;line-height:1.4;word-break:break-word;white-space:pre-wrap;cursor:pointer}.trb small{display:flex;align-items:center;gap:5px;margin-top:6px;font-size:11px;color:#a0a0a5}.trb small i{flex:none;width:13px;height:13px;border-radius:50%;background:#b8b8bd;color:#fff;font-style:normal;font-size:9px;line-height:13px;text-align:center}.trb span{font-size:13px;color:#8e8e93}
.form h3.sh{font-size:18px;font-weight:700;margin:0;padding:30px 0 2px;border-top:.5px solid rgba(128,128,128,.3);margin-top:22px}.form h3.sh:first-child{border-top:0;margin-top:0;padding-top:6px}.gls .form h3.sh{color:#fff;border-top-color:rgba(255,255,255,.25)}.form button{width:100%;margin-top:22px;padding:12px;border:0;border-radius:12px;background:#07c160;color:#fff;font-size:16px;font-weight:600;cursor:pointer}.form button.danger{background:#fff;color:#ff3b30}.tg{display:flex!important;align-items:center;justify-content:space-between;background:#fff;padding:11px 12px;border-radius:10px;color:#000!important;font-size:15px!important;gap:10px}.tg input{display:none}.tg i{flex:none;width:50px;height:30px;border-radius:15px;background:#e9e9ea;position:relative;transition:.2s}.tg i:after{content:"";position:absolute;left:2px;top:2px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2);transition:.2s}.tg input:checked+i{background:#34c759}.tg input:checked+i:after{left:22px}/* 微信聊天 */.chat{--bg:#ededed;--nbg:#ededed}.msgs{padding:10px 12px 14px}.msg{display:flex;gap:9px;margin:9px 0;align-items:flex-start}.msg.me{flex-direction:row-reverse}.msg .av{width:38px;height:38px;border-radius:6px}.bb{max-width:70%;padding:9px 12px;border-radius:8px;background:#fff;font-size:16px;line-height:1.4;word-break:break-word;white-space:pre-wrap}.me .bb{background:var(--bubble-me,#95ec69)}.vo{cursor:pointer;min-width:80px}.vo p{margin-top:6px;padding-top:6px;border-top:.5px solid rgba(0,0,0,.1);font-size:14px;color:#333}.sysm{text-align:center;color:#8e8e93;font-size:12px;margin:10px 30px}.stk{max-width:130px;max-height:130px;border-radius:6px;min-width:40px;min-height:40px}.tf{width:220px;border-radius:8px;background:#fa9d3b;color:#fff;cursor:pointer}.tf>div{display:flex;align-items:center;gap:10px;padding:12px}.tf i{width:36px;height:36px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:18px;flex:none}.tf b{display:block;font-size:17px;font-weight:500}.tf small{font-size:12px;opacity:.9}.tf p{font-size:11px;padding:4px 12px;border-top:.5px solid rgba(255,255,255,.3);opacity:.85}.tf.received,.tf.refunded{background:#fbd5a8}.lc{width:220px;border-radius:8px;background:#fff;overflow:hidden}.lc b{display:block;padding:9px 11px 0;font-weight:500;font-size:15px}.lc small{display:block;padding:2px 11px 8px;color:#8e8e93;font-size:12px}.im{text-align:center}.im p{margin-top:6px;line-height:1.4}.ms{display:flex;align-items:center;gap:10px;width:210px;padding:10px;border-radius:8px;background:#fff;cursor:pointer}.ms i{width:40px;height:40px;border-radius:6px;background:linear-gradient(#fb5c74,#fa233b);color:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px;flex:none}.ms b{display:block;font-weight:500;font-size:14px}.ms small{color:#8e8e93;font-size:12px}.inp{flex:none;display:flex;align-items:center;gap:8px;padding:8px 10px 26px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12)}.inp input{flex:1;min-width:0;height:38px;border:0;border-radius:8px;background:#fff;padding:0 10px;font-size:16px}.inp a{font-size:27px;line-height:1;color:#333}.inp a.snd{font-size:14px;background:#07c160;color:#fff;padding:9px 12px;border-radius:8px;font-weight:500}.pn{flex:none;height:250px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.1);margin-top:-18px;padding-bottom:20px}.plus{display:grid;grid-template-columns:repeat(4,1fr);align-content:start}.plus a{text-align:center}.plus i{display:flex;margin:0 auto 6px;background:#fff;align-items:center;justify-content:center;font-style:normal;font-size:26px}.stkp{display:flex;flex-direction:column}.stab{flex:none;display:flex;gap:6px;overflow-x:scroll;padding:8px 10px;scrollbar-width:thin;align-items:center}.stab input{flex:none;width:76px;height:28px;border:0;border-radius:14px;padding:0 10px;font-size:12px;background:#fff}.stab a{flex:none;font-size:12px;padding:5px 10px;border-radius:14px;background:#e9e9eb;color:#555;white-space:nowrap}.stab a.on{background:#07c160;color:#fff}.sgrid{flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:4px 10px 10px;align-content:start;scrollbar-width:none}.sgrid a{border-radius:8px;background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:12px;color:#888;text-align:center}.sth{width:100%;height:100%;object-fit:contain}/* 弹层 */.mask{position:absolute;inset:0;background:rgba(0,0,0,.4);z-index:20}.sheet{position:absolute;left:28px;right:28px;top:26%;z-index:21;background:rgba(250,250,250,.97);border-radius:14px;padding:18px 16px 0;text-align:center;animation:pop .18s}.sheet h3{font-size:16px;margin-bottom:12px}.sheet input{display:block;width:100%;margin-bottom:9px;padding:9px 11px;border:.5px solid #ccc;border-radius:8px;font-size:15px;background:#fff}.sheet div{display:flex;margin:8px -16px 0;border-top:.5px solid #ccc}.sheet div a{flex:1;color:#007aff}.sheet div a.ok{font-weight:600;border-left:.5px solid #ccc}/* 钱包 */.card{margin:14px 16px;padding:22px 20px;border-radius:16px;background:#fff}.wal .card{background:linear-gradient(135deg,#2aae67,#07c160);color:#fff}.card h2{font-size:38px;font-weight:600;margin-top:6px}.card h3{font-size:19px;margin-bottom:6px}.card p{color:#555;font-size:14px;margin-top:3px}.card small{display:block;color:#8e8e93;margin-top:8px;font-size:12px}/* 社交 */.soc{--bg:#fff;--nbg:#fff}.soc u{color:#3478f6;text-decoration:none}.fab{position:absolute;right:18px;bottom:44px;width:52px;height:52px;border-radius:50%;background:#ff2442;color:#fff;font-size:28px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.25);z-index:3}.xhs .nb b{color:#ff2442}.xhs{--bg:#f5f5f5}.wf{column-count:2;column-gap:6px;padding:6px}.xc{break-inside:avoid;background:#fff;border-radius:8px;overflow:hidden;margin-bottom:6px;cursor:pointer}.cv{aspect-ratio:3/4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center}.xc:nth-child(3n) .cv{aspect-ratio:1}.cv i{font-style:normal;font-size:46px}.cv p{font-size:14px;font-weight:700;color:rgba(0,0,0,.72);line-height:1.35}.cv.big{aspect-ratio:4/3}.cv.big i{font-size:90px}.xc>b{display:block;padding:8px 9px 4px;font-size:13px;font-weight:500;line-height:1.35}.xc small{display:flex;align-items:center;padding:0 9px 9px;font-size:11px;color:#777}.xc small span{margin-left:auto}.tw{display:flex;gap:10px;padding:12px 14px;border-bottom:.5px solid #e6e6e6;cursor:pointer}.tw .av{border-radius:50%;width:42px;height:42px}.tw>div{flex:1;min-width:0}.tw small{color:#8e8e93;font-size:12px}.tw p,.pc p{margin-top:5px;font-size:15px;line-height:1.5;white-space:pre-wrap;word-break:break-word}.ops{display:flex;margin-top:10px;color:#8e8e93;font-size:13px}.ops span{cursor:pointer}.ops .lk{color:#ff2442}.x{--bg:#000;--nbg:#000;color:#e7e9ea}.x .nb{border-color:#2f3336}.x .nb b{color:#fff;font-size:22px}.x .tw{border-color:#2f3336}.x u{color:#1d9bf0}.x .fab{background:#1d9bf0}.x .inp{background:#000;border-color:#2f3336}.x .inp input{background:#202327;color:#fff}.x .inp a.snd{background:#1d9bf0}.x .cm{border-color:#2f3336}.x .form input,.x .form textarea{background:#16181c!important;color:#fff}.x .nb a{color:#1d9bf0}.x h4{color:#71767b}.pc{padding:14px 16px;border-bottom:8px solid rgba(128,128,128,.12)}.pc h3{font-size:18px}.cm{display:flex;gap:6px;padding:10px 16px;border-bottom:.5px solid #eee}.cm>div{flex:1}.cm b{font-size:13px;color:#8e8e93;font-weight:400}.cm p{font-size:14.5px;margin-top:2px;line-height:1.45}.det .inp a.snd{background:#ff2442}/* 查找 */.map{position:relative;height:290px;background:#e8ead8;background-image:linear-gradient(90deg,transparent 46%,#fff 46%,#fff 54%,transparent 54%),linear-gradient(0deg,transparent 30%,#fff 30%,#fff 36%,transparent 36%),linear-gradient(35deg,transparent 60%,#f9e79f 60%,#f9e79f 64%,transparent 64%),radial-gradient(circle at 20% 75%,#bfe3b4 0 18%,transparent 19%),radial-gradient(circle at 82% 22%,#a9d3f5 0 22%,transparent 23%);overflow:hidden}.map.sm{height:86px;display:flex;align-items:center;justify-content:center}.map.sm i{font-style:normal;font-size:26px}.pin{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;padding:3px;background:#fff;border-radius:50%;box-shadow:0 3px 10px rgba(0,0,0,.3)}.pin .av{border-radius:50%}.pulse{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px;border-radius:50%;background:rgba(0,122,255,.35);animation:pulse 2s infinite}@keyframes pulse{to{transform:scale(3.2);opacity:0}}.ppl{display:flex;overflow-x:auto}.ppl a{flex:none;border-radius:16px;background:#fff;font-size:13px}.ppl a.on{background:#007aff;color:#fff}/* 音乐 */.mus{--bg:#fff;--nbg:#fff}.mus .nb b{color:#fa233b}.srch{display:flex;gap:8px;padding:10px 14px;align-items:center}.srch input{flex:1;min-width:0;height:36px;border:0;border-radius:10px;background:#eeeef0;padding:0 12px}.srch a{flex:none;font-size:13px;color:#fa233b;font-weight:500}.mus .row{border:0;padding:8px 16px}.mus .no{width:22px;text-align:center;color:#8e8e93;font-style:normal;font-size:13px}.mus .row small{font-size:20px;color:#fa233b;padding:4px}.mini{flex:none;display:flex;align-items:center;gap:10px;margin:0 10px 26px;padding:8px 12px;border-radius:14px;background:rgba(240,240,242,.96);box-shadow:0 4px 16px rgba(0,0,0,.15);cursor:pointer}.mini>div{flex:1;min-width:0}.mini b{font-size:14px;font-weight:500;display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.mini p{font-size:12px;color:#8e8e93}.mini a{font-size:20px;padding:4px 8px}.cvr{position:relative;flex:none;width:42px;height:42px;border-radius:8px;background:linear-gradient(135deg,#fb5c74,#7f53ac);overflow:hidden;display:flex;align-items:center;justify-content:center;color:#fff}.cvr img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ply{--bg:linear-gradient(#5b3a5e,#1c1c1e);--nbg:transparent;color:#fff;text-align:center}.ply .nb{border:0}.ply .nb a{color:#fff}.ply .body{padding:10px 30px 30px}.ply h3{font-size:21px}.ply .body>p{opacity:.7;margin-top:4px}.lyr{height:84px;margin:16px 0 10px;display:flex;flex-direction:column;justify-content:center;gap:5px}.lyr p{font-size:13px;opacity:.45;min-height:18px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.lyr p.on{font-size:16px;opacity:1;font-weight:600}.pg{height:14px;padding:5px 0;cursor:pointer;background:rgba(255,255,255,.25);background-clip:content-box;border-radius:7px}.pg i{display:block;height:100%;width:0;background:#fff;border-radius:2px}.ctl{display:flex;justify-content:space-between;align-items:center;margin-top:22px;font-size:26px}.ctl .pp{font-size:40px;width:60px}.isl{justify-content:center;cursor:pointer}.isl:before,.isl:after{content:"";position:absolute;top:-6px;width:15px;height:12px;background:#000;clip-path:polygon(50% 0,100% 100%,0 100%)}.isl:before{left:14px;transform:rotate(-14deg)}.isl:after{right:14px;transform:rotate(14deg)}.face{font-size:11px;font-weight:500;white-space:nowrap;display:inline-block;animation:blink 4.5s infinite}@keyframes blink{0%,91%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}.isl.boing{animation:boing .5s}@keyframes boing{0%,100%{transform:translateX(-50%)}30%{transform:translateX(-50%) scale(1.18,.82)}60%{transform:translateX(-50%) scale(.92,1.12)}}.isl.nt{min-width:230px;max-width:250px;background:#000}@keyframes swing{0%,100%{transform:rotate(8deg)}50%{transform:rotate(-8deg)}}.upb{float:right;color:#007aff;font-size:13px}.upbtn{display:block;margin-top:6px;padding:8px 12px;border-radius:8px;background:#e3efff;color:#007aff;font-size:13px;font-weight:500;text-align:center;cursor:pointer;user-select:none}.upbtn:active{background:#cfe2ff}.plist{display:block;max-height:300px;overflow-y:auto;margin:0 -16px;text-align:left;border-top:.5px solid #ccc}.plist a{display:block;padding:11px 16px;font-size:14px;color:#111;border-bottom:.5px solid #eee;word-break:break-all}.plist a.on{color:#007aff;font-weight:600}.plist a small{display:block;color:#8e8e93;font-size:12px;margin-top:2px}.charm{position:absolute;left:2px;top:120px;width:0;z-index:6;transform-origin:top center;animation:swing 3.4s ease-in-out infinite;pointer-events:none;display:flex;flex-direction:column;align-items:center}.charm>*{flex:none}.cord{width:14px;height:30px;border:2px solid #d9c7a3;border-bottom:0;border-radius:8px 8px 2px 2px}.bd{width:13px;height:13px;border-radius:50%;margin-top:1px;background:radial-gradient(circle at 32% 28%,#fff 0 12%,var(--bead,#f7b5c8) 40%,rgba(0,0,0,.3) 135%);box-shadow:0 1px 2px rgba(0,0,0,.3)}.bd:nth-of-type(3){width:17px;height:17px;background:radial-gradient(circle at 32% 28%,#fff 0 14%,#fdf6e3 40%,#b9a67a 135%)}.pd{margin-top:1px;display:flex;flex-direction:column;align-items:center;transform-origin:top center;animation:swing 2.3s ease-in-out infinite reverse}.ring{width:11px;height:14px;border:2px solid #c9c9cf;border-radius:50%;margin-bottom:-4px}.pd span{position:relative;display:flex;align-items:center;justify-content:center;width:60px;height:60px;border-radius:18px;background:rgba(255,255,255,.5);border:2.5px solid rgba(255,255,255,.95);box-shadow:0 5px 10px rgba(0,0,0,.28),inset 0 0 8px rgba(255,255,255,.8);font-size:36px;line-height:1;overflow:hidden}.pd span:after{content:"";position:absolute;left:-30%;top:-60%;width:55%;height:220%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);transform:rotate(28deg)}.pd img{width:100%;height:100%;object-fit:cover}.i-cal{color:#ff3b30!important;font-weight:600}.call{--bg:linear-gradient(#3a4a5e,#15181d);color:#fff;text-align:center}.call .body{padding:40px 24px 10px}.cav .av{width:96px;height:96px;border-radius:50%}.cav .av b{font-size:38px}.call h3{font-size:24px;margin-top:14px}.cst{opacity:.7;margin-top:6px}.clog{margin-top:22px;text-align:left}.cbtn{flex:none;display:flex;justify-content:center;gap:76px}.hang.ans{background:#34c759;transform:none}.sheet div.wrap{flex-wrap:wrap}.sheet div.wrap a{flex:1 0 30%}.gw em{cursor:pointer}.srch{display:flex;gap:10px;padding:10px 14px}.srch input{flex:1;min-width:0;padding:8px 12px;border:0;border-radius:10px;background:rgba(120,120,128,.16);font-size:15px}.srch a{align-self:center;color:#007aff;font-size:15px}.msg.hit{background:rgba(255,159,10,.22);border-radius:10px}.albg{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px}.albg a{aspect-ratio:1;overflow:hidden;background:#e5e5ea;cursor:pointer}.albg img{width:100%;height:100%;object-fit:cover;display:block}.phv .body{text-align:center;padding:12px 14px}.phv .body>img{max-width:100%;max-height:60%;border-radius:10px}.phv p{font-size:13px;color:#666;margin:8px 0 0;line-height:1.5}.phv .tbtn{margin:14px 0 0}.clog p{margin:9px 0;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.14);font-size:15px;line-height:1.45;width:fit-content;max-width:86%}.clog p.me{margin-left:auto;background:rgba(52,199,89,.55)}.call .inp{background:transparent;border:0;padding-bottom:8px}.call .inp input{background:rgba(255,255,255,.18);color:#fff}.hang{flex:none;align-self:center;width:62px;height:62px;margin:6px 0 34px;border-radius:50%;background:#ff3b30;color:#fff;font-size:30px;display:flex;align-items:center;justify-content:center;transform:rotate(135deg)}.alb{display:grid}.alb div{background:#fff;border-radius:12px}.alb i{font-style:normal}.alb p{color:#444;margin-top:6px}.alb small{color:#8e8e93;font-size:11px}.cg{display:grid;grid-template-columns:repeat(7,1fr);gap:6px 4px;text-align:center;margin-top:10px}.cg b{font-size:12px;color:#8e8e93;font-weight:400}.cg i{font-style:normal;font-size:15px;height:32px;line-height:32px;border-radius:50%;position:relative}.cg i.td{background:#ff3b30;color:#fff}.cg i.mk:after{content:"♥";position:absolute;left:0;right:0;bottom:-8px;font-size:9px;line-height:1;color:#ff2d55}.gi{font-style:normal;font-size:34px;flex:none}.lock{cursor:pointer}.lock .wd{padding-top:50px}.nts{flex:1}.nt1{margin-bottom:8px;padding:11px 14px;border-radius:18px;background:rgba(255,255,255,.3);backdrop-filter:blur(20px);color:#fff}.nt1 b{font-size:13px}.nt1 p{font-size:14px;margin-top:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.ul{text-align:center;opacity:.8;font-size:13px;margin-bottom:14px}.gw{max-width:72%;display:flex;flex-direction:column;align-items:flex-start}.gw em{font-style:normal;font-size:11px;color:#888;margin-bottom:2px}.gw .bb{max-width:100%}.plus{overflow-y:auto}.pyq .fab{background:#07c160}.pyq .nb b{color:#111}.pic{display:block}.read{--bg:#f6efe1;--nbg:#f6efe1}.read .body{padding:14px 20px 20px}.read .body p{font-size:17px;line-height:1.85;text-indent:2em;margin-bottom:8px;color:#3b2f20;word-break:break-word}.rbar{flex:none;display:flex;justify-content:space-between;align-items:center;padding:8px 14px 26px;background:#f6efe1;border-top:.5px solid rgba(0,0,0,.1);font-size:14px;color:#8a6d3b}.rbar a{padding:6px 6px}.gob{display:grid;grid-template-columns:repeat(13,1fr);margin:14px;background:#e6c58c;border-radius:8px;padding:6px;box-shadow:0 4px 12px rgba(0,0,0,.2)}.gob i{aspect-ratio:1;position:relative;cursor:pointer;background:linear-gradient(#8a6a3a,#8a6a3a) center/100% 1px no-repeat,linear-gradient(#8a6a3a,#8a6a3a) center/1px 100% no-repeat}.gob i.s1:after,.gob i.s2:after{content:"";position:absolute;inset:8%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#666,#000);box-shadow:0 1px 2px rgba(0,0,0,.5)}.gob i.s2:after{background:radial-gradient(circle at 35% 30%,#fff,#cfcfcf)}.gob i.lt:after{outline:2px solid #ff3b30}.gst{text-align:center;font-size:15px;padding:12px 16px 0}.gcard{margin:14px 16px;padding:18px;border-radius:16px;background:#fff;cursor:pointer}.gcard b{font-size:17px}.gcard p{color:#8e8e93;font-size:13px;margin-top:4px}.todq{margin:16px;padding:22px 18px;border-radius:16px;background:#fff;font-size:17px;line-height:1.6;text-align:center}.tbtn{display:flex;gap:10px;margin:0 16px}.tbtn a{flex:1;text-align:center;padding:12px;border-radius:12px;background:#5e5ce6;color:#fff;font-weight:600}.tbtn a+a{background:#ff2d55}.ball{z-index:9}.phone{z-index:1}.isl,.sb *{touch-action:none}.ball{left:auto}.app.na{animation:none}.sgrid{grid-auto-rows:80px}.sgrid a{aspect-ratio:auto;height:80px;min-height:0}.bb{position:relative}.bb:before{content:"";position:absolute;top:13px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fff}.me .bb:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#95ec69}.vo span{display:flex;align-items:center;gap:6px}.me .vo span{justify-content:flex-end}.me .wv{transform:scaleX(-1)}.tf{position:relative;overflow:visible}.tf:before{content:"";position:absolute;top:14px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fa9d3b}.me .tf:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#fa9d3b}.tf.received:before,.tf.refunded:before{border-right-color:#fbd5a8}.me .tf.received:before,.me .tf.refunded:before{border-left-color:#fbd5a8}.tf.hb{background:#f25d4a}.tf.hb:before{border-right-color:#f25d4a}.me .tf.hb:before{border-left-color:#f25d4a}.tf.hb.received,.tf.hb.refunded{background:#f6b5a8}.tf.hb.received:before,.tf.hb.refunded:before{border-right-color:#f6b5a8}.me .tf.hb.received:before,.me .tf.hb.refunded:before{border-left-color:#f6b5a8}.ic i{width:60px;height:60px;border-radius:14px;box-shadow:0 4px 10px rgba(0,0,0,.22)}.ic i:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(rgba(255,255,255,.2),rgba(255,255,255,0) 46%);pointer-events:none}.ic i svg{width:74%;height:74%;display:block}.ic span{font-weight:500;text-shadow:0 1px 3px rgba(0,0,0,.5);white-space:nowrap}.ic em{z-index:2}.i-wx{background:linear-gradient(#62e36e,#07c160)}.i-xhs{background:#ff2442;font-size:15px!important;font-weight:800;letter-spacing:-.5px}.i-x{background:#000}.i-wal{background:#111}.i-pyq{background:#fff}.i-pyq s{width:38px;height:38px;border-radius:50%;background:conic-gradient(#ff3b30,#ff9500,#ffcc00,#34c759,#5ac8fa,#007aff,#af52de,#ff3b30);-webkit-mask:radial-gradient(circle,transparent 9px,#000 10px);mask:radial-gradient(circle,transparent 9px,#000 10px)}.i-peek{background:linear-gradient(#5ac8fa,#0a7aff)}.i-shop{background:linear-gradient(#ffc93c,#ff8f1f)}.i-book{background:linear-gradient(#ffb340,#ff8a00)}.i-game{background:linear-gradient(135deg,#a78bfa,#6d4bf0)}.i-wea{background:linear-gradient(#4fb0ff,#2b7bf0)}.i-pomo{background:linear-gradient(#ff7a6e,#f0463c)}.ball{transition:opacity .35s}.ball.dim{opacity:.34;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none}.ball.dim.edge{opacity:.22}.ball.dim.has{opacity:.6}.row.fq{align-items:center;cursor:default}.fqb{display:flex;gap:6px;flex:none;align-self:center}.fqb a{padding:5px 12px;border-radius:6px;font-size:13px;background:#07c160;color:#fff}.fqb a+a{background:#f2f2f2;color:#333}.blkbar{flex:none;padding:12px 14px 28px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12);text-align:center;font-size:13px;color:#8e8e93}.blkbar a{color:#576b95;margin-left:8px}.i-wb{background:linear-gradient(#ffa033,#f56a00)}.weibo .nb a{color:#ff8200}.weibo u{color:#eb7350}.weibo .fab{background:#ff8200}.weibo .tw{background:#fff}.hot{margin:10px 12px;border-radius:12px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.06);overflow:hidden}.hot h5{display:flex;justify-content:space-between;align-items:center;padding:12px 14px 6px;font-size:15px;font-weight:700;color:#111}.hot h5 small{font-weight:400;font-size:12px;color:#8e8e93}.hot a.hr{display:flex;align-items:center;gap:10px;padding:9px 14px;font-size:15px;color:#111}.hot a.hr i{font-style:normal;width:18px;text-align:center;font-weight:700;color:#ff8200;flex:none}.hot a.hr.top i{color:#f5303b}.hot a.hr span{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hot a.hr small{color:#a0a0a5;font-size:12px;flex:none}.hot a.hr em{font-style:normal;font-size:11px;color:#fff;border-radius:3px;padding:0 3px;line-height:16px;flex:none;background:#ff8200}.hot a.hr em.t0{background:#c8101e}.hot a.hr em.t1{background:#f86400}.hot a.hr em.t3{background:#ff5a79}.hot .hm{display:block;text-align:center;padding:10px;font-size:13px;color:#8e8e93;border-top:.5px solid #eee}.hth{padding:16px 14px;background:#fff;border-bottom:.5px solid #e6e6e6}.hth b{font-size:19px;color:#111}.hth p{font-size:12px;color:#8e8e93;margin-top:5px}.remh{display:flex;justify-content:space-between;align-items:center;padding:16px 16px 7px;font-size:13px;color:#6d6d72}.remh a{color:#007aff}.row.rdone b{color:#8e8e93;text-decoration:line-through}.remt{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;font-size:13px;color:#6d6d72}.wxc{margin:4px 0 12px;padding:18px 18px 16px;border-radius:18px;background:linear-gradient(160deg,#4a90e2,#2f6fd6 60%,#5b6fe0);color:#fff}.wxh{display:flex;align-items:center;gap:14px}.wxh b{display:block;font-size:46px;line-height:1.1;font-weight:300}.wxh span{font-size:14px;opacity:.9}.wxc p{margin:8px 0 0;font-size:13px;opacity:.92;color:#fff}.wxt{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.wxt i{font-style:normal;font-size:12.5px;padding:3px 10px;border-radius:11px;background:rgba(255,255,255,.22)}.wxd{border-radius:14px;background:#fff;overflow:hidden;color:#111}.wxd div{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:.5px solid #ececf0;font-size:14.5px}.wxd div:last-child{border:0}.wxd span{width:38px}.wxd em{font-style:normal;flex:1}.wxd small{width:38px;text-align:right;color:#5b8def;font-size:12.5px}.wxd b{width:84px;text-align:right;font-weight:500}.pmh{text-align:center;padding:14px 0 4px;color:#ff5a4f}.pmh b{font-size:64px;font-weight:300;line-height:1}.pmh span{margin-left:4px;font-size:15px}.pmc{display:flex;gap:8px;margin:8px 0 4px}.pmc a{flex:1;padding:9px 0;border-radius:11px;background:#f2f2f6;color:#333;text-align:center;font-size:15px;cursor:pointer}.pmc a.on{background:#ff5a4f;color:#fff;font-weight:600}.i-mu{background:linear-gradient(#fc5c7d,#fa233b)}.i-find{background:linear-gradient(#5fe36a,#30c048)}.i-set{background:linear-gradient(#9a9aa0,#636366)}.i-cal{background:#fff;flex-direction:column}.i-cal u{text-decoration:none;font-size:10px;line-height:1.2;color:#ff3b30;font-weight:600;margin-top:2px}.i-cal b{font-size:31px;line-height:1.05;font-weight:300;color:#000}.ppl{scrollbar-width:none;padding:12px 16px 2px;gap:8px}.ppl::-webkit-scrollbar,.stab::-webkit-scrollbar,.sgrid::-webkit-scrollbar{display:none}.ppl a{padding:7px 15px}.row{padding:14px 16px;gap:14px;align-items:flex-start}.row b{display:block;line-height:1.45}.row p{line-height:1.55;margin-top:4px}.row>small{padding-top:3px}.wxl .row,.mus .row,.wal .row{align-items:center}h4{padding:20px 16px 8px}.pk{margin:10px 14px;padding:15px 16px;border-radius:14px;background:#fff;cursor:pointer}.pk b{display:block;font-size:16px;font-weight:600;line-height:1.45}.pk p{margin-top:8px;font-size:14px;line-height:1.7;color:#555;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pk.op p{display:block}.pk small{display:block;margin-top:8px;font-size:12px;color:#a0a0a5}.alb{grid-template-columns:1fr;gap:10px;padding:0 14px}.alb div{display:grid;grid-template-columns:58px 1fr;gap:6px 12px;text-align:left;padding:14px;cursor:pointer}.alb i{grid-row:1/3;font-size:44px;line-height:1.1}.alb p{margin:0;font-size:14px;line-height:1.7;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.alb div.op p{display:block}.alb small{grid-column:2}.pl{display:flex;gap:14px;padding:14px 16px;background:#fff;border-bottom:.5px solid #e5e5ea}.pl small{flex:none;width:44px;color:#ff3b30;font-weight:600;font-size:13px;padding-top:3px}.pl span{flex:1;font-size:15px;line-height:1.65}.ball{width:50px;height:50px;border-radius:15px;border:0;background:rgba(38,38,42,.6);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 4px 14px rgba(0,0,0,.3);font-size:0}.ball i{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle closest-side,rgba(255,255,255,.95) 0 38%,rgba(255,255,255,.55) 39% 62%,rgba(255,255,255,.28) 63% 100%)}.chat .inp{gap:9px;padding:8px 12px 26px;background:rgba(247,247,247,.96)}.chat .inp input{height:36px;border-radius:18px;border:.5px solid #d1d1d6;padding:0 14px}.inp a.ib{width:30px;height:30px;color:#1c1c1e;flex:none}.inp a.ib svg{width:100%;height:100%;display:block}.inp a.snd.rd{width:32px;height:32px;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;flex:none}.snd.rd svg{width:62%;height:62%}.plus{gap:18px 0;padding:20px 12px}.plus a{color:#6d6d72;font-size:11.5px}.plus i{border-radius:16px;color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.12);position:relative}.plus i svg{width:54%;height:54%}.plus i:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(rgba(255,255,255,.22),rgba(255,255,255,0) 50%)}.zh{color:#8e8e93!important;font-size:14px!important;border-left:2px solid #1d9bf0;padding-left:8px;margin-top:6px!important}.ops{gap:22px}.g48,.gmm{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px;padding:10px;border-radius:12px;background:#bbada0;touch-action:none}.g48 i,.gmm i{aspect-ratio:1;border-radius:8px;background:rgba(238,228,218,.35);display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:700;font-size:22px}.gmm{background:#e5e5ea}.gmm i{background:linear-gradient(135deg,#a78bfa,#6d4bf0);font-size:30px;cursor:pointer}.gmm i.on,.gmm i.ok{background:#fff}.gmm i.ok{opacity:.55}.gpad{display:grid;grid-template-columns:repeat(3,54px);gap:8px;justify-content:center}.gpad a{height:46px;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px}.gpad a:first-child{grid-column:2}.gpad a:nth-child(2){grid-column:1}.rpsv{display:flex;align-items:center;justify-content:center;gap:16px;margin:10px 16px 20px;padding:26px 10px;border-radius:16px;background:#fff;font-size:15px}.rpsv b{font-size:54px}.wm{text-align:center;font-size:10px;opacity:.45;letter-spacing:3px;margin-bottom:8px}.wm2{text-align:center;color:#a0a0a5;font-size:11px;margin-top:18px}.sheet div a{font-size:15px}.pn.plus{height:auto;overflow:visible;gap:14px 0;padding:16px 12px 30px;scrollbar-width:none}.pn.plus::-webkit-scrollbar{display:none}.plus i{width:54px;height:54px}.chat .nb span a{font-size:24px;font-weight:700;letter-spacing:1px}.im{width:150px;height:150px;padding:12px;border-radius:10px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:34px;overflow:hidden}.im p{margin:0;font-size:12.5px;color:#5b6675;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pic{width:150px;height:150px;max-width:none;max-height:none;object-fit:cover;border-radius:10px}.mseg{display:flex;gap:4px;padding:3px;border-radius:11px;background:#e3e3e8}.mseg a{flex:1;text-align:center;padding:9px 0;border-radius:9px;font-size:14px;color:#555}.mseg a.on{background:#fff;color:#000;font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.15)}.mtip{font-size:12px;color:#8e8e93;line-height:1.55;margin:8px 4px 0}.sheet div a{padding:12px 4px}.seg{display:flex;margin:8px 14px;padding:2px;border-radius:9px;background:#e3e3e8}.seg a{flex:1;text-align:center;padding:6px 0;border-radius:7px;font-size:13px;color:#333}.seg a.on{background:#fff;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}.tcbar{flex:none;display:flex;gap:10px;padding:8px 12px 26px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12)}.tcbar a{flex:1;text-align:center;padding:9px;border-radius:9px;background:#07c160;color:#fff;font-size:14px}.tcbar a+a{background:#fff;color:#333}.tip{display:block;text-align:center;color:#8e8e93;font-size:12px;padding:6px 0}/* 订单卡片(类似京东/美团分享卡片) */.od{width:236px;border-radius:8px;background:#fff;overflow:hidden;cursor:pointer;color:#111}.od .odt{padding:11px 12px 4px;font-size:15px;line-height:1.4}.od .odm{display:flex;gap:10px;padding:2px 12px 10px;align-items:center}.od .odm>div{flex:1;min-width:0}.od .odn{font-size:12.5px;color:#8e8e93;line-height:1.5}.od .odm i{flex:none;width:54px;height:54px;border-radius:50%;background:#f4f4f6;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:30px}.od .odf{display:flex;align-items:center;gap:6px;padding:7px 12px;border-top:.5px solid #eee;font-size:12px;color:#666}.od .odf b{width:16px;height:16px;border-radius:4px;background:#e1251b;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center}.od .odf b.mt{background:#ffc300;color:#000}.od .odf b.tb{background:#ff5000}.od .odf em{margin-left:auto;font-style:normal;color:#fa9d3b}.od.paid .odf em,.od.done .odf em{color:#07c160}/* 商品卡 */.sgd{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:4px 10px 10px}.gd{background:#fff;border-radius:12px;overflow:hidden;display:flex;flex-direction:column}.gd .gim{aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:56px;background:linear-gradient(135deg,#fff4e6,#ffe1e1)}.gd>div{padding:8px 9px 10px;display:flex;flex-direction:column;gap:3px;flex:1}.gd b{font-size:13.5px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.gd p{font-size:11.5px;color:#8e8e93;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.gd .gp{display:flex;align-items:baseline;gap:6px;margin-top:auto}.gd .gp strong{color:#ff3b30;font-size:17px}.gd .gp small{font-size:11px;color:#a0a0a5}.gd .gb{display:flex;gap:4px;margin-top:6px}.gd .gb a{flex:1;text-align:center;font-size:11.5px;padding:5px 0;border-radius:12px;background:#f2f2f7;color:#333}.gd .gb a.g1{background:#ff9f0a;color:#fff}.gd .gb a.g2{background:#ff2d55;color:#fff}.ptab{display:flex;gap:6px;padding:0 14px 6px}.ptab a{font-size:12px;padding:4px 10px;border-radius:12px;background:#fff;color:#555}.ptab a.on{background:#ff9f0a;color:#fff}/* 朋友圈 */.pyqv{--bg:#fff;--nbg:#fff}.pyqv .body{padding-bottom:30px}.pqnav{position:absolute;left:0;right:0;top:0;height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;z-index:4;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.5)}.pqnav a{font-size:28px;line-height:1}.pqnav span a{font-size:20px;margin-left:16px}.pcov{height:300px;background:linear-gradient(160deg,#2b5876,#4e4376) center/cover;cursor:pointer}.pme{display:flex;justify-content:flex-end;align-items:flex-end;gap:14px;margin:-46px 16px 34px;position:relative}.pme b{color:#fff;font-size:19px;font-weight:600;text-shadow:0 1px 4px rgba(0,0,0,.6);margin-bottom:26px}.pme .av{width:72px;height:72px;border-radius:10px;border:2px solid #fff}.pq{display:flex;gap:10px;padding:14px 16px 12px;border-bottom:.5px solid #ececec}.pq>.av{width:44px;height:44px;border-radius:6px}.pq>div{flex:1;min-width:0}.pq .pqn{display:block;color:#576b95;font-weight:600;font-size:15.5px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pq>div>p{font-size:15.5px;line-height:1.5;margin-top:3px;white-space:pre-wrap;word-break:break-word}.pqf{display:flex;align-items:center;margin-top:8px;position:relative}.pqf small{color:#b2b2b2;font-size:12.5px}.pqf small a{color:#576b95;margin-left:10px}.fmg .body{padding-bottom:64px}.mgr{display:flex;gap:10px;align-items:flex-start;padding:11px 14px;background:#fff;border-bottom:.5px solid #e5e5ea;color:#111}.mgr>div{flex:1;min-width:0;cursor:pointer}.mgr b{font-size:14.5px;font-weight:600}.mgr small{display:block;color:#8e8e93;font-size:11.5px;margin-top:1px}.mgr p{margin:4px 0 0;font-size:13.5px;line-height:1.45;word-break:break-word;color:#333}.mgc{flex:none;width:22px;height:22px;margin-top:2px;border-radius:50%;border:1.5px solid #c7c7cc;box-sizing:border-box;cursor:pointer}.mgc.on{border-color:#07c160;background:#07c160 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 22'%3E%3Cpath d='M6 11.5l3.2 3.2L16 8' fill='none' stroke='%23fff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/100% no-repeat}.mgx{margin-top:8px;padding:6px 9px;border-radius:6px;background:#f2f2f6}.mgx p{display:flex;gap:8px;align-items:flex-start;margin:0;padding:4px 0;font-size:13px;color:#333}.mgx p b{font-size:13px;color:#576b95;font-weight:500;flex:none}.mgx p a{margin-left:auto;flex:none;color:#ff3b30;font-size:12.5px;padding-left:8px}.mgbar{position:absolute;left:0;right:0;bottom:0;z-index:5;display:flex;align-items:center;justify-content:space-between;padding:12px 16px 22px;background:rgba(250,250,250,.96);border-top:.5px solid #d8d8dc;color:#666;font-size:13.5px}.mgbar a{padding:8px 20px;border-radius:18px;background:#d1d1d6;color:#fff;font-size:14px;font-weight:500;cursor:pointer}.mgbar a.on{background:#ff3b30}.pqd{margin-left:auto;width:32px;height:21px;border-radius:4px;background:#f7f7f7;display:flex;align-items:center;justify-content:center;gap:3px}.pqd i{width:4px;height:4px;border-radius:50%;background:#576b95}.pqmn{position:absolute;right:38px;top:-8px;display:flex;background:#4c4c4c;border-radius:5px;overflow:hidden;animation:pop .15s}.pqmn a{color:#fff;font-size:13.5px;padding:9px 16px}.pqmn a+a{border-left:.5px solid #3a3a3a}.pqbox{margin-top:8px;background:#f7f7f7;border-radius:4px;padding:5px 9px;font-size:14px;line-height:1.55}.pqbox .lk{color:#576b95;padding-bottom:3px}.pqbox .lk+p{border-top:.5px solid #e6e6e6;padding-top:3px}.pqbox p b{color:#576b95;font-weight:500}.pqbox p i{color:#b2b2b2;font-style:normal;font-size:12px}.pimg{display:block;margin-top:8px;max-width:190px;max-height:250px;border-radius:2px;object-fit:cover}.pph{margin-top:8px;width:170px;height:170px;border-radius:4px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:10px;text-align:center;cursor:pointer;color:#5b6675;font-size:12px;line-height:1.4}.pph i{font-style:normal;font-size:34px}.pph span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pph em{font-style:normal;color:#007aff}.x .pph{background:#16181c;color:#8b98a5}.cv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cv{position:relative}.xc .cv:has(img) p,.xc .cv:has(img) i{display:none}.wt{color:#a0a0a5;font-size:12px}/* 一起听 */.tog{display:flex;align-items:center;justify-content:center;gap:0;margin:4px 0 6px}.tog .av{width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,255,255,.7)}.tog s{width:34px;height:2px;background:rgba(255,255,255,.6)}.togt{font-size:12.5px;opacity:.75;margin-bottom:10px}.togs{display:flex;gap:8px;align-items:flex-start;text-align:left;margin:4px 0 10px;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.12);font-size:13.5px;line-height:1.5}.togs .av{width:26px;height:26px;border-radius:50%;flex:none}.togb{display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap}.togb a{font-size:13px;padding:7px 14px;border-radius:16px;background:rgba(255,255,255,.16)}.togb a.on{background:#fa233b}.vinyl{width:230px;height:230px;margin:6px auto 18px;border-radius:50%;background:radial-gradient(circle,#2a2a2a 0 58%,#111 59% 60%,#222 61% 70%,#111 71% 72%,#1c1c1c 73% 100%);box-shadow:0 0 0 8px rgba(255,255,255,.06),0 16px 40px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;animation:spin 14s linear infinite;animation-play-state:paused}.vinyl.on{animation-play-state:running}.vinyl span{position:relative;width:138px;height:138px;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,#fb5c74,#7f53ac);display:flex;align-items:center;justify-content:center;font-size:44px}.vinyl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.i-memo{background:linear-gradient(#ffe26a,#ffc400)}.app.gls{background:rgba(22,22,30,.38);-webkit-backdrop-filter:blur(34px) saturate(170%);backdrop-filter:blur(34px) saturate(170%);color:#fff;--nbg:transparent}.gls .nb{border-color:rgba(255,255,255,.14)}.gls .nb b,.gls .nb a{color:#fff}.gls .sgrp{margin:14px 14px 0;border-radius:18px;overflow:hidden;border:.5px solid rgba(255,255,255,.26);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 10px 26px rgba(0,0,0,.16)}.gls .srow{background:rgba(255,255,255,.13);border-bottom:.5px solid rgba(255,255,255,.12);padding:11px 14px}.gls .srow:last-child{border-bottom:0}.gls .srow b{color:#fff}.gls .srow p{color:rgba(255,255,255,.62)}.gls .srow small{color:rgba(255,255,255,.45)}.gls .srow>i{background:linear-gradient(145deg,rgba(255,255,255,.34),rgba(255,255,255,.1))!important;border:.5px solid rgba(255,255,255,.42);box-shadow:inset 0 1px 0 rgba(255,255,255,.45);border-radius:9px;width:32px;height:32px}.gls .srow>i svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.25))}.gls .form label{color:rgba(255,255,255,.72)}.gls .form h4{color:rgba(255,255,255,.85)}.gls .form input:not([type=checkbox]):not([type=color]),.gls .form select,.gls .form textarea{background:rgba(255,255,255,.14)!important;color:#fff;border:.5px solid rgba(255,255,255,.2)}.gls .form input::placeholder,.gls .form textarea::placeholder{color:rgba(255,255,255,.38)}.gls .form select option{color:#000}.gls .tg{background:rgba(255,255,255,.13);color:#fff!important;border:.5px solid rgba(255,255,255,.16)}.gls .tg i{background:rgba(255,255,255,.22)}.gls .upbtn{background:rgba(255,255,255,.18);color:#fff;border:.5px solid rgba(255,255,255,.22)}.gls .tip,.gls .mtip{color:rgba(255,255,255,.6)}.gls .wm2{color:rgba(255,255,255,.42)}.gls .mseg{background:rgba(255,255,255,.12)}.gls .mseg a{color:rgba(255,255,255,.7)}.gls .mseg a.on{background:rgba(255,255,255,.3);color:#fff}.gls .form button{box-shadow:inset 0 1px 0 rgba(255,255,255,.3)}.gls .form button.danger{background:rgba(255,255,255,.14);color:#ff7b72}.glass .ic i{background:linear-gradient(145deg,rgba(255,255,255,.3),rgba(255,255,255,.1))!important;-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%);border:.5px solid rgba(255,255,255,.42);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -1px 0 rgba(0,0,0,.06),0 8px 18px rgba(0,0,0,.2);border-radius:16px;color:#fff!important}.glass .ic i svg{width:32px;height:32px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.28))}.glass .ic i.i-x svg{width:74%;height:74%}.glass .i-cal u,.glass .i-cal b{color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.28)}.glass .i-xhs{font-size:14px!important;text-shadow:0 1px 2px rgba(0,0,0,.28)}.glass .ic:active i{transform:scale(.92)}.glass .dock{background:linear-gradient(145deg,rgba(255,255,255,.24),rgba(255,255,255,.1));-webkit-backdrop-filter:blur(26px) saturate(180%);backdrop-filter:blur(26px) saturate(180%);border:.5px solid rgba(255,255,255,.34);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 10px 24px rgba(0,0,0,.18)}.pimg,.pic,.phv .body>img{cursor:zoom-in}.ico{width:1em;height:1em;display:inline-block;vertical-align:-.14em;flex:none}.tab .ico{font-size:23px}.tab a.on{color:#07c160}.hang{transform:none}.hang .ico{font-size:30px}.srow>i{width:30px;height:30px;border-radius:7px;color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px}.gcard b .ico{font-size:20px;margin-right:4px}.pqnav span a .ico{filter:drop-shadow(0 1px 3px rgba(0,0,0,.5))}.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:8px;max-width:246px}.pgrid.c2{grid-template-columns:repeat(2,1fr);max-width:164px}.pcell{aspect-ratio:1;width:100%;min-width:0;object-fit:cover;display:block;border-radius:2px;cursor:zoom-in;background:#eceef2}div.pcell{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:5px;box-sizing:border-box;text-align:center;font-size:10px;line-height:1.3;color:#6b7684;cursor:pointer;overflow:hidden}div.pcell i{font-style:normal;font-size:22px}div.pcell span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.x div.pcell{background:#16181c;color:#8b98a5}.stor{text-align:left;font-size:13px;line-height:1.7;color:#444;padding:0 4px 6px;word-break:break-all}.rr{display:table;margin-top:6px;padding:4px 11px;border-radius:12px;background:rgba(120,120,128,.18);color:#007aff;font-size:12px;cursor:pointer;user-select:none}.srow{align-items:center}.srow>i{flex:none;font-style:normal;font-size:22px;width:30px;text-align:center}.srow>div{flex:1;min-width:0}.srow p{font-size:12px;color:#8e8e93;margin:2px 0 0}.srow small{font-size:22px;color:#c7c7cc}.i-alb{background:linear-gradient(135deg,#ffd76b,#ff7eb3)}.seen{text-align:right;font-size:11px;color:#a0a0a5;margin:-3px 48px 6px 0}.bb q{display:block;quotes:none;margin-bottom:4px;padding-left:6px;border-left:2px solid rgba(0,0,0,.2);font-size:12.5px;color:#777;white-space:normal}.sumbar{flex:none;padding:8px 12px;background:#fff9e6;border-bottom:.5px solid #f0e5b8;cursor:pointer;user-select:none}.sumbar b{font-size:13px;color:#d4a500;flex:1}.sumbar span{color:#d4a500;font-size:12px}.sumbox{margin-top:6px;padding-top:6px;border-top:.5px solid #f0e5b8}.sumbox p{font-size:12px;color:#666;line-height:1.5;margin:4px 0}.sumbox p.meta{font-weight:600;color:#333}.qbar{flex:none;display:flex;align-items:center;gap:8px;padding:6px 12px;background:#f0f0f0;border-top:.5px solid rgba(0,0,0,.1);font-size:12.5px;color:#666}.qbar span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.qbar a{font-size:14px;color:#999;padding:0 4px}.msg{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.im{cursor:pointer;height:auto;min-height:150px}.im p{display:block;width:100%;max-height:4.5em;overflow:hidden;line-height:1.5;white-space:normal;word-break:break-all;overflow-wrap:anywhere}.im.op p{max-height:none}.tah{--bg:transparent;color:#fff;padding:0 22px 26px}.tah>*{position:relative;z-index:1}.tah>.tabg{position:absolute;z-index:0;inset:-48px 0 0;background:linear-gradient(160deg,#2b5876,#4e4376 55%,#f7797d) center/cover;overflow:hidden}.tabg:after{content:"";position:absolute;inset:0;-webkit-backdrop-filter:blur(26px) saturate(150%);backdrop-filter:blur(26px) saturate(150%);background:rgba(18,20,32,.3)}.tatop{display:flex;align-items:center;gap:6px;height:44px;margin:0 -12px}.tatop>a{flex:none;width:30px;font-size:30px;line-height:1;font-weight:300;color:#fff;cursor:pointer;text-align:center}.tatop .ppl{flex:1;min-width:0;padding:0}.tah .ppl a{padding:6px 13px;background:rgba(255,255,255,.2);color:#fff;border:.5px solid rgba(255,255,255,.3)}.tah .ppl a.on{background:rgba(255,255,255,.92);color:#111}.tah .wd{padding:16px 0 26px}.tah .wd .taw{display:flex;align-items:center;justify-content:center;gap:7px;margin-top:14px;font-size:13px;font-weight:500;cursor:pointer}.taw .av{width:22px;height:22px;border-radius:50%}.taw .av b{font-size:11px}.taw svg{width:14px;height:14px;opacity:.75}.tah .dock{grid-template-columns:repeat(auto-fit,60px);justify-content:center;gap:30px}.i-saf{background:linear-gradient(#5ac8fa,#0a7aff)}.i-pq2{background:linear-gradient(#62e36e,#07c160)}.i-mav{background:linear-gradient(#48484a,#1c1c1e)}.tan{--bg:#f2f2f7}.peek .nb{border:0;background:transparent}.tan .nb a{color:#e0a800}.tat{font-size:30px;font-weight:700;line-height:1.2;padding:2px 18px 0}.tas{padding:3px 18px 14px;font-size:13px;color:#8e8e93}.tal{margin:0 16px;border-radius:12px;background:#fff;overflow:hidden}.tal>div{padding:12px 14px;border-bottom:.5px solid #e5e5ea;cursor:pointer}.tal>div:last-child{border:0}.tal b{display:block;font-size:16px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.tal p{margin-top:3px;font-size:14px;color:#8e8e93;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.tal p small{color:#3c3c43;margin-right:8px;font-size:14px}.tand .body{padding:4px 20px 30px}.tand small{display:block;text-align:center;color:#8e8e93;font-size:12px}.tand h2{font-size:24px;font-weight:700;margin:12px 0 10px;line-height:1.3}.tand p{font-size:16px;line-height:1.75;white-space:pre-wrap;word-break:break-word}.taw2>div{display:flex;gap:11px;align-items:flex-start}.taw2 svg{flex:none;width:30px;height:30px;padding:5px;border-radius:7px;background:#eef0f4;color:#8e8e93;box-sizing:border-box}.taw2 span{flex:1;min-width:0}.taw2 small{flex:none;font-size:12px;color:#a0a0a5;line-height:22px}.taw2 .op b,.taw2 .op p{white-space:normal}.tag{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}.tag a{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:42px;cursor:pointer;background:linear-gradient(135deg,#e9edf5,#cfd6e4);overflow:hidden}.tag a:nth-child(3n+1){background:linear-gradient(135deg,#fde2e4,#e2cfea)}.tag a:nth-child(3n+2){background:linear-gradient(135deg,#d8f3dc,#bde0fe)}.tag a span{position:absolute;left:0;right:0;bottom:0;padding:14px 6px 4px;font-size:10px;line-height:1.3;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.55));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tadk{--bg:#000;color:#fff}.tadk:before{content:"";position:absolute;left:0;right:0;top:-48px;height:48px;background:#000}.tadk .nb a{color:#fff}.taph .body{padding:0 0 30px}.tabig{aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:120px;background:linear-gradient(135deg,#3b4252,#1f232b)}.taph p{padding:16px 18px 6px;font-size:15px;line-height:1.7;color:#f2f2f7}.taph small{display:block;padding:0 18px;color:#8e8e93;font-size:12px}.tao{display:flex;gap:12px;margin:0 16px 10px;padding:14px;border-radius:14px;background:#fff;cursor:pointer}.tao>i{flex:none;width:52px;height:52px;border-radius:10px;background:linear-gradient(#ffc93c,#ff8f1f);display:flex;align-items:center;justify-content:center;color:#fff}.tao>i svg{width:28px;height:28px}.tao>div{flex:1;min-width:0}.tao b{display:block;font-size:15px;font-weight:600;line-height:1.4}.tao p{margin-top:4px;font-size:13px;line-height:1.6;color:#666;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tao.op p{display:block}.tao small{display:block;margin-top:5px;font-size:12px;color:#a0a0a5}.tav .tao{background:#1c1c1e}.tav .tao b{color:#fff}.tav .tao p{color:#aeaeb2}.tav .tao>i{width:84px;background:linear-gradient(135deg,#48484a,#2c2c2e)}.tav .tat{color:#fff}.odm i{overflow:hidden}.odm i[data-act]{cursor:pointer}.odm i img{width:100%;height:100%;object-fit:cover;display:block}.gi img{width:44px;height:44px;border-radius:8px;object-fit:cover;display:block}.tbo{--bg:#f4f4f4}.tbo .nb a{color:#333}.tbo .nb b{font-size:16.5px}.tbot{display:flex;justify-content:space-between;padding:4px 16px 0;margin-bottom:8px;background:transparent;font-size:14px;color:#666}.tbot a{padding:6px 0 7px;white-space:nowrap}.tbot a.on{color:#ff5000;font-weight:600;border-bottom:2.5px solid #ff5000}.tbo1{margin:0 10px 9px;padding:12px 12px 11px;border-radius:12px;background:#fff;cursor:pointer}.tboh{display:flex;align-items:center;gap:8px;font-size:13.5px}.tboh b{flex:1;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tboh span{flex:none;color:#ff5000;font-size:13px}.tbom{display:flex;gap:10px;margin-top:10px}.tbom>i{position:relative;flex:none;width:76px;height:76px;border-radius:8px;background:linear-gradient(135deg,#fff4e6,#ffe1e1);display:flex;align-items:center;justify-content:center;color:#ffb38a;overflow:hidden;font-style:normal}.tbom>i svg{width:30px;height:30px}.tbom>i img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tbom>i em{position:absolute;left:0;right:0;bottom:0;padding:2px 0;background:rgba(0,0,0,.38);color:#fff;font-style:normal;font-size:10px;text-align:center}.tbom>div{flex:1;min-width:0}.tbom .t{font-size:13.5px;line-height:1.45;color:#111;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tbom .n{margin-top:5px;font-size:12px;line-height:1.5;color:#999;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tbo1.op .t,.tbo1.op .n{display:block}.tbom .pr{flex:none;text-align:right;font-size:13.5px;color:#111}.tbom .pr b{font-weight:500;display:block}.tbom .pr small{font-size:12px;color:#999}.tbof{display:flex;align-items:baseline;justify-content:space-between;margin-top:10px;font-size:12.5px;color:#333}.tbof small{color:#a0a0a5;font-size:12px}.tbof b{font-size:16px;font-weight:600}.tbof b small{color:#111;font-size:11px}.tbob{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}.tbob a{padding:5px 12px;border-radius:15px;border:.5px solid #c8c8cc;font-size:12.5px;color:#333}.tbob a.o{border-color:#ff5000;color:#ff5000}.im em{display:block;margin-top:6px;font-style:normal;font-size:11.5px;color:#07c160}.tao>i img{width:100%;height:100%;object-fit:cover;border-radius:inherit}.tao>i{overflow:hidden}.tabg.pic:after{-webkit-backdrop-filter:none;backdrop-filter:none;background:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.08) 40%,rgba(0,0,0,.3))}.tag a img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tag a u{position:absolute;top:4px;right:4px;padding:1px 6px;border-radius:8px;background:rgba(0,0,0,.5);color:#fff;font-size:10px;line-height:1.5;text-decoration:none}.tagen{display:block;margin:12px 16px 0;padding:10px;border-radius:12px;background:#fff;color:#007aff;text-align:center;font-size:14px;font-weight:500;cursor:pointer}.tapic{display:block;width:100%;max-height:62%;object-fit:contain;background:#111;cursor:zoom-in}.taph .tabig{cursor:pointer;flex-direction:column;gap:10px}.taph .tabig em{font-style:normal;font-size:13px;color:#aeaeb2}.taph .tbtn{margin:16px 18px 0}.taph .tbtn a{background:#2c2c2e;font-size:14px;font-weight:500;cursor:pointer}.taph .tbtn a+a{background:#0a84ff}.shop{--bg:#f4f4f4}.tbs{display:flex;align-items:center;gap:6px;margin:8px 10px 0;padding:3px;border:1.5px solid #ff5000;border-radius:12px;background:#fff}.tbs input{flex:1;min-width:0;height:32px;border:0;background:transparent;padding:0 9px;font-size:14px;outline:0}.tbs a{flex:none;padding:6px 15px;border-radius:9px;background:linear-gradient(90deg,#ff7a00,#ff5000);color:#fff;font-size:14px;font-weight:600;cursor:pointer}.tbl .nb a{color:#ff5000}.tbc{display:flex;gap:16px;padding:10px 14px 4px;overflow-x:auto;scrollbar-width:none}.tbc::-webkit-scrollbar{display:none}.tbc a{flex:none;font-size:14.5px;color:#333;cursor:pointer;padding-bottom:4px}.tbc a.on{color:#ff5000;font-weight:700;border-bottom:2.5px solid #ff5000}.tbw{column-count:2;column-gap:7px;padding:7px 8px}.tb1{break-inside:avoid;margin-bottom:7px;border-radius:10px;background:#fff;overflow:hidden;cursor:pointer;padding-bottom:8px}.tbi{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#fff4e6,#ffe1e1);overflow:hidden}.tbi.tall{aspect-ratio:3/4;background:linear-gradient(135deg,#eaf4ff,#f3e8ff)}.tbi i{font-style:normal;font-size:58px}.tbi i svg{width:36px;height:36px;color:#c7c7cc}.tbi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tb1>b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:7px 8px 0;font-size:13.5px;font-weight:500;line-height:1.4;color:#111}.tbt{display:inline-block;margin-right:4px;padding:0 4px;border-radius:3px;background:#ff0036;color:#fff;font-size:10.5px;font-weight:700;line-height:1.5;text-decoration:none;vertical-align:1px}.tbt.mt{background:#ffc300;color:#111}.tbt.jd{background:#e1251b}.tb1>em{display:block;margin:3px 8px 0;font-style:normal;font-size:11.5px;color:#c8690a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tb1>p{display:flex;align-items:baseline;gap:4px;margin:4px 8px 0;white-space:nowrap;overflow:hidden}.tb1 strong{color:#ff5000;font-size:18px;font-weight:700}.tb1 strong small{font-size:11px}.tb1 p>small{font-size:11px;color:#ff5000}.tb1 p span{font-size:11px;color:#999;margin-left:2px}.tbd{--bg:#f4f4f4}.tbd .nb{position:absolute;left:0;right:0;top:0;z-index:3;background:transparent;border:0}.tbd .nb a{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:rgba(0,0,0,.35);color:#fff;font-size:24px;padding-bottom:3px;box-sizing:border-box}.tbd .body{padding-bottom:16px}.tbh{position:relative;aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#fff4e6,#ffe1e1);cursor:pointer;overflow:hidden}.tbh i{font-style:normal;font-size:130px}.tbh img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tbh em{position:absolute;right:10px;bottom:10px;padding:3px 10px;border-radius:11px;background:rgba(0,0,0,.45);color:#fff;font-style:normal;font-size:11.5px}.tbp{padding:10px 14px 11px;background:linear-gradient(90deg,#ff2a3c,#ff5a36 70%,#ff8a2b);color:#fff}.tbp>div{display:flex;align-items:baseline;gap:5px;white-space:nowrap}.tbp small{font-size:12.5px}.tbp b{font-size:28px;font-weight:700;line-height:1.1}.tbp s{font-size:12.5px;text-decoration:none;opacity:.92;margin-left:4px}.tbp span{margin-left:auto;font-size:12px;opacity:.95}.tbp p{display:flex;gap:6px;margin-top:7px;overflow:hidden}.tbp u{flex:none;padding:1px 7px;border-radius:4px;background:#fff;color:#ff2a3c;font-size:11.5px;font-weight:600;text-decoration:none}.tbx{margin-top:8px;padding:12px 14px;background:#fff}.tbp+.tbx{margin-top:0}.tbx h3{font-size:16.5px;font-weight:600;line-height:1.45}.tbk{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.tbk:empty{display:none}.tbk u{padding:2px 8px;border-radius:5px;border:.5px solid #ffb199;color:#ff5000;font-size:12px;text-decoration:none}.tbk u.s{border-color:#e0c9a6;color:#a87532}.tbr p{font-size:13.5px;line-height:1.5;color:#333;padding:5px 0}.tbr p+p{border-top:.5px solid #f0f0f0}.tbr b{color:#22a45d;font-weight:500;margin-right:8px}.tbr span{color:#555}.tbz{font-size:14px;line-height:1.7;color:#333;background:linear-gradient(90deg,#fff5f0,#fdf0ff)}.tbz b{color:#ff3b30;margin-right:4px}.tbx h4{font-size:15px;font-weight:600;margin-bottom:6px}.tbv{font-size:13.5px;line-height:1.6;color:#333;padding:5px 0}.tbv b{display:block;font-size:12px;font-weight:500;color:#8e8e93}.tbb{flex:none;display:flex;gap:0;padding:8px 12px 10px;background:#fff;border-top:.5px solid #eee}.tbb a{flex:1;text-align:center;padding:11px 0;color:#fff;font-size:14.5px;font-weight:600;cursor:pointer}.tbb .b0{background:#ffb000;border-radius:22px 0 0 22px}.tbb .b1{background:#ff8000}.tbb .b2{background:#ff4400;border-radius:0 22px 22px 0}
/* ===== V2.6: TA 手机壁纸铺满、自定义图标 ===== */
.tabg.ph:after{-webkit-backdrop-filter:none;backdrop-filter:none;background:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.08) 40%,rgba(0,0,0,.3))}
.ic i.cus,.glass .ic i.cus{background-image:var(--cu)!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important}
.ic i.cus.tx,.glass .ic i.cus.tx{background:var(--cb,#8e8e93)!important;font-size:30px!important;line-height:1;font-weight:600}
.glass .ic i.cus.tx{font-size:32px!important;text-shadow:0 1px 2px rgba(0,0,0,.25)}
/* ===== V2.6: 设置页: iOS 分组列表 ===== */
.form{padding:6px 16px 34px}
.form h3.sh{font-size:13px;font-weight:500;letter-spacing:.04em;color:#8e8e93;margin:22px 4px 6px;padding:0;border:0}
.gls .form h3.sh{color:rgba(255,255,255,.6);border:0}
.form h4{font-size:13px;font-weight:600;color:#8e8e93;margin:20px 4px 6px;padding:0}
.gls .form h4{color:rgba(255,255,255,.6)}
.form label:not(.tg){display:block;font-size:12.5px;color:#8e8e93;margin:8px 0 0;padding:9px 14px 10px;background:#fff;border-radius:14px;line-height:1.45}
.form label:not(.tg)+label:not(.tg){margin-top:8px}
.form input:not([type=checkbox]):not([type=color]),.form textarea,.form select{display:block;width:100%;margin-top:4px;padding:0 0 1px;border:0;border-radius:0;background:transparent;font-size:16px;color:#000;resize:none;line-height:1.45;outline:none}
.form textarea{min-height:44px}
.form select{-webkit-appearance:none;appearance:none;padding-right:22px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%23c7c7cc' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 2px center}
.form input[type=color]{display:inline-block;width:46px;height:30px;margin-top:0;padding:0;border:0;border-radius:8px;background:transparent;vertical-align:middle;float:right}
.form label:not(.tg):after{content:"";display:block;clear:both}
.gls .form label:not(.tg),.gls .tg{background:rgba(255,255,255,.13);color:#fff!important;border:.5px solid rgba(255,255,255,.16)}
.gls .form label:not(.tg){color:rgba(255,255,255,.68)}
.gls .form input:not([type=checkbox]):not([type=color]),.gls .form textarea,.gls .form select{color:#fff!important;background-color:transparent}
.gls .form input::placeholder,.gls .form textarea::placeholder{color:rgba(255,255,255,.4)}
.tg{display:flex!important;align-items:center;justify-content:space-between;background:#fff;padding:11px 14px;border-radius:14px;color:#000!important;font-size:15px!important;gap:12px;margin-top:8px;line-height:1.4}
.form button{width:100%;margin-top:18px;padding:13px;border:0;border-radius:14px;background:#07c160;color:#fff;font-size:16px;font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent}
.form button:active,.upbtn:active{opacity:.72}
.form button.danger{background:#fff;color:#ff3b30}
.gls .form button.danger{background:rgba(255,255,255,.14);color:#ff6961}
.upbtn{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:8px;padding:11px 12px;border-radius:14px;background:#fff;color:#007aff;font-size:15px;font-weight:500;text-align:center;cursor:pointer;user-select:none}
.upbtn .ico{width:17px;height:17px}
.gls .upbtn{background:rgba(255,255,255,.13);color:#7cc0ff}
.form .tip{text-align:left;padding:8px 6px 0}
.gls .tip,.gls .mtip{color:rgba(255,255,255,.55)}
.mseg{display:flex;gap:2px;padding:2px;border-radius:11px;background:rgba(118,118,128,.14);margin-top:8px}
.gls .mseg{background:rgba(255,255,255,.14)}
.mseg a{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;padding:8px 0;border-radius:9px;font-size:13.5px;color:#333}
.mseg a .ico{width:16px;height:16px}
.mseg a.on{background:#fff;color:#000;font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.14)}
.gls .mseg a{color:#fff}
.gls .mseg a.on{background:rgba(255,255,255,.92);color:#000}
.tbox{background:#fff;border-radius:14px;padding:11px 14px;margin-top:8px;font-size:13px;line-height:1.55;color:#3c3c43}
.tbox b{display:block;font-size:14px;color:#000;margin-bottom:3px}
.tbox p{margin:0 0 2px}
.tbox .ok{color:#07c160;font-weight:500;margin-top:5px}
.tbox .warn{color:#ff9500;font-weight:500;margin-top:5px}
.gls .tbox{background:rgba(255,255,255,.13);color:rgba(255,255,255,.82);border:.5px solid rgba(255,255,255,.16)}
.gls .tbox b{color:#fff}
.icgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 6px;background:#fff;border-radius:16px;padding:16px 8px 14px;margin-top:8px}
.gls .icgrid{background:rgba(255,255,255,.13);border:.5px solid rgba(255,255,255,.16)}
.icopt{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11.5px;color:#3c3c43;cursor:pointer;position:relative}
.gls .icopt{color:rgba(255,255,255,.82)}
.icopt i{position:relative;display:flex;align-items:center;justify-content:center;width:56px;height:56px;border-radius:14px;font-style:normal;font-size:28px;color:#fff;box-shadow:0 3px 8px rgba(0,0,0,.18)}
.icopt i svg{width:74%;height:74%;display:block}
.icopt i.cus{background-image:var(--cu);background-size:cover;background-position:center}
.icopt i.tx{background:var(--cb,#8e8e93);font-size:28px;line-height:1}
.icopt i.i-xhs{font-size:13px!important;font-weight:800;letter-spacing:-.5px}
.icopt i.i-x{background:#000}
.icopt i.i-wal{background:#111}
.icopt i.i-cal{flex-direction:column;background:#fff;color:#ff3b30}
.icopt i.i-cal u{text-decoration:none;font-size:10px;font-weight:600;margin-top:2px;color:#ff3b30}
.icopt i.i-cal b{font-size:28px;font-weight:300;line-height:1.05;color:#000}
.icopt.set:after{content:"";position:absolute;top:42px;right:calc(50% - 36px);width:10px;height:10px;border-radius:50%;background:#07c160;border:2px solid #fff}
.sgrp{margin:14px 14px 0;border-radius:16px;overflow:hidden;background:#fff}
.gls .sgrp{background:rgba(255,255,255,.1)}
.srow b{font-size:16px}
/* ===== V2.6: 微信底部四个 tab / 通讯录 / 发现 ===== */
.wtab{padding-bottom:20px}
.wtab a{position:relative;color:#8e8e93}
.wtab a.on{color:#07c160}
.wtab a em{position:static;display:inline-block;margin-left:3px;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:#fa5151;color:#fff;font:600 10px/16px sans-serif;vertical-align:1px}
.wtab .ico{width:26px;height:26px;display:block;margin:0 auto 1px}
.wxl.cslist .body{background:#ededed}
.csbar{padding:8px 12px}
.csbar a{display:flex;align-items:center;justify-content:center;gap:5px;height:34px;border-radius:8px;background:#fff;color:#8e8e93;font-size:15px}
.csbar .ico{width:17px;height:17px}
.csfix{background:#fff;border-radius:12px;margin:0 12px 12px;overflow:hidden}
.csfix .row{padding:11px 14px;gap:12px;align-items:center;border-bottom:.5px solid #ececec}
.csfix .row .cf{flex:none;width:40px;height:40px;border-radius:8px;color:#fff;display:flex;align-items:center;justify-content:center}
.csfix .row .cf .ico{width:24px;height:24px}
.csfix .row b{font-size:16.5px;font-weight:500}
.csreq{display:flex;align-items:center;gap:12px;padding:8px 14px 10px 26px;border-bottom:.5px solid #ececec;background:#fafafa;cursor:pointer}
.csreq .av{width:36px;height:36px;border-radius:6px}
.csreq>div{flex:1;min-width:0;display:flex;flex-direction:column}
.csreq b{font-size:14.5px;font-weight:500}
.csreq span{font-size:12.5px;color:#8e8e93;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.csreq small em{position:static;display:inline-block;min-width:17px;height:17px;padding:0 5px;border-radius:9px;background:#fa5151;color:#fff;font:600 10.5px/17px sans-serif;font-style:normal;text-align:center}
.csgrp h4{font-size:12.5px;color:#8e8e93;font-weight:500;padding:6px 16px 4px;background:#ededed}
.csgrp .row{padding:10px 16px;gap:12px;align-items:center;border-bottom:.5px solid #ececec;background:#fff}
.csgrp .av{width:42px;height:42px;border-radius:6px}
.csgrp .row b{font-size:16.5px;font-weight:500}
.cidx{position:absolute;right:1px;top:104px;bottom:76px;display:flex;flex-direction:column;justify-content:center;align-items:center;z-index:3;padding:3px 0;border-radius:10px;background:rgba(255,255,255,.6);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.cidx a{display:block;font-size:9.5px;line-height:12px;padding:0 4px;color:#007aff;font-weight:600;cursor:pointer}
.cidx a:active{color:#fa5151}
/* ===== V2.6: 新的朋友 / 通过朋友验证 ===== */
.fqpage .body{background:#ededed}
.fqpage .row.fq{align-items:center;gap:12px;padding:11px 16px;border-bottom:.5px solid #ececec}
.fqpage .row.fq .av{width:46px;height:46px;border-radius:6px}
.fqpage .row.fq b{font-size:16.5px;font-weight:500}
.fqpage .row.fq p{font-size:13px;color:#8e8e93;margin-top:3px}
.fqpage .row.fq .fqb a{padding:5px 14px;border-radius:5px;font-size:14px;background:#07c160;color:#fff;font-weight:500}
.fqpage .remh{color:#8e8e93;font-size:12.5px;padding:18px 16px 6px}
.fqdet .body{background:#f2f2f7;padding-bottom:30px}
.fqtop{display:flex;align-items:center;gap:12px;padding:16px 18px 12px}
.fqtop .av{width:52px;height:52px;border-radius:8px}
.fqtop b{display:block;font-size:18px;font-weight:600}
.fqtop p{font-size:13px;color:#8e8e93;margin-top:2px}
.fqcard{background:#fff;border-radius:12px;margin:8px 12px;overflow:hidden}
.fqrow{display:flex;align-items:center;gap:12px;padding:13px 14px;border-bottom:.5px solid #ececec;cursor:pointer}
.fqrow:last-child{border-bottom:0}
.fqrow label{flex:none;width:64px;font-size:15px;color:#111}
.fqrow .v{flex:1;min-width:0;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:15px;color:#111}
.fqrow .v .ph{color:#b0b0b5}
.fqrow .v span:not(.ph){overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.fqrow .v small{font-size:20px;color:#c7c7cc;flex:none}
.fqrow .v img{width:44px;height:44px;border-radius:6px;object-fit:cover}
.fqmsg{margin:8px 12px;padding:12px 14px;background:#fff;border-radius:12px;font-size:15px;line-height:1.6}
.fqmsg em{display:block;font-style:normal;font-size:12.5px;color:#8e8e93;margin-bottom:4px}
.fqmsg p{color:#111;word-break:break-word}
.fqmsg small{display:block;margin-top:8px;font-size:12px;color:#8e8e93}
.fqmsg small u{text-decoration:none;color:#576b95}
.fqbtns{padding:20px 14px 0;text-align:center}
.fqpage .fqdone{display:block;width:100%;margin:0;padding:13px;border:0;border-radius:10px;background:#07c160;color:#fff;font-size:17px;font-weight:600;cursor:pointer}
.fqpage .fqdone:active{background:#06ad56}
.fqrej{display:inline-block;margin-top:16px;font-size:14px;color:#fa5151;cursor:pointer}
.fqdone2{text-align:center;color:#8e8e93;font-size:14px;padding:26px 0 0}
/* ===== V2.6: 游戏: 俄罗斯方块 / 贪吃蛇 / 扫雷 ===== */
.gpage .body{background:#f2f2f7}
.gcvwrap{display:flex;justify-content:center;margin:2px 0}
#tetcv{width:230px;height:460px;border-radius:16px;box-shadow:0 10px 26px rgba(0,0,0,.28);touch-action:none;outline:none;display:block}
#sncv{width:100%;max-width:350px;height:auto;aspect-ratio:1;border-radius:16px;box-shadow:0 10px 26px rgba(0,0,0,.28);touch-action:none;outline:none;display:block}
.gpage .gst{font-weight:600;font-size:14px;color:#3c3c43;padding-top:10px}
.gpad{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 16px 4px}
.gpad.dpad{grid-template-columns:repeat(3,1fr);gap:8px 26px;margin:14px 46px 4px}
.gpad a{display:flex;align-items:center;justify-content:center;height:46px;border-radius:13px;background:#fff;color:#1c1c1e;font-size:18px;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12),0 3px 10px rgba(0,0,0,.06);user-select:none;-webkit-user-select:none;cursor:pointer;touch-action:manipulation}
.gpad a:active{transform:scale(.94);background:#e5e5ea}
.gpage .tip{text-align:center;padding:8px 18px 0}
.mng{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin:12px 18px;padding:8px;background:#c9c9ce;border-radius:14px;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.mng i{aspect-ratio:1;border-radius:5px;background:linear-gradient(#f7f7fa,#d9d9df);display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:700;font-size:17px;color:#1c1c1e;box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 1px rgba(0,0,0,.14);cursor:pointer}
.mng i.op{background:#e9e9ee;box-shadow:none}
.mng i.mine{background:#ff3b30;box-shadow:none}
.mng i.flag{color:#ff9500;font-size:15px}
.mng i.n1{color:#007aff}.mng i.n2{color:#34c759}.mng i.n3{color:#ff3b30}.mng i.n4{color:#5856d6}.mng i.n5{color:#af52de}.mng i.n6{color:#00c7be}.mng i.n7{color:#8e8e93}.mng i.n8{color:#636366}
/* ===== V2.6: 整体更像 iOS: 字体、列表、导航栏 ===== */
.scr{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Helvetica Neue","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
.wxl .row{padding:12px 16px;gap:12px;align-items:center}
.wxl .row .av{width:46px;height:46px;border-radius:6px}
.wxl .row b{font-size:16.5px;font-weight:500}
.wxl .row p{font-size:13px;margin-top:2px}
.wxl .row small{font-size:11.5px}
.wxl .row small em{position:static;display:inline-block;min-width:18px;height:18px;margin-left:4px;padding:0 5px;border-radius:9px;font:600 11px/18px sans-serif;text-align:center;vertical-align:0}
.nb{height:46px}
.nb b{font-size:17px;letter-spacing:.1px}
.wxl .nb,.cslist .nb,.fqpage .nb{border-bottom:.5px solid rgba(0,0,0,.16);background:rgba(237,237,237,.94)}
.seg{background:rgba(118,118,128,.14);border-radius:9px;margin:8px 12px}
.seg a{font-size:13.5px;padding:6px 0}
.seg a.on{box-shadow:0 1px 3px rgba(0,0,0,.12),0 0 0 .5px rgba(0,0,0,.04)}
/* ===== V2.7: 微信"我"页(头像 + 昵称 + 微信号) ===== */
.mepage .body{background:#ededed}
.mepage .nb,.discover .nb{border-bottom:.5px solid rgba(0,0,0,.16);background:rgba(237,237,237,.94)}
.mecard{display:flex;align-items:center;gap:14px;background:#fff;border-radius:12px;margin:12px 12px 0;padding:18px 14px;cursor:pointer}
.mecard .meav{width:64px;height:64px;border-radius:8px;font-size:24px}
.mecard>div{flex:1;min-width:0}
.mecard b{display:block;font-size:20px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mecard p{font-size:13.5px;color:#8e8e93;margin-top:5px}
.mecard>small{color:#c7c7cc;font-size:22px}
</style>
<div class="ball" data-act="toggle"><i></i><em></em></div>
<div class="phone"><div class="charm"><i class="cord"></i><i class="bd"></i><i class="bd"></i><i class="bd"></i><div class="pd"><b class="ring"></b><span></span></div></div><div class="scr">
  <div class="sb"><b class="clock"></b><div class="isl" data-act="isl"><i></i><b class="face"></b><span></span></div><span class="si">●●●● 5G <u></u></span></div>
  <div class="view"></div>
  <div class="hi" data-act="home"></div>
</div></div>`;
  doc.body.appendChild(host);
  const $ = (s) => root.querySelector(s);
  const phone = $('.phone'), view = $('.view'), ball = $('.ball');
  let shown = !!S.shown;
  let nav = [{ p: 'home' }];
  const top = () => nav[nav.length - 1];
  const go = (o) => { nav.push(o); render(); };
  const back = () => { if (nav.length > 1) nav.pop(); render(); };
  let panel = '', sheet = null, locked = true, notes = [];

  const isSmall = () => win.innerWidth <= 520;
  let baseH = 0, baseW = 0;
  function layout() {
    phone.style.display = shown ? '' : 'none';
    const vv = win.visualViewport, curH = vv ? vv.height : win.innerHeight, W = win.innerWidth;
    if (W !== baseW) { baseW = W; baseH = curH; } else if (curH > baseH) baseH = curH;
    const kb = baseH - curH > 120;
    const small = isSmall(), z = Math.max(0.5, Math.min(1, +S.zoom || 1));
    const sc = Math.min(1, (baseH - (small ? 130 : 24)) / 800, (W - (small ? 24 : 0)) / 390) * z;
    const w = 390 * sc, h = 800 * sc, px = small ? S.mx : S.x, py = small ? S.my : S.y;
    const x = px == null ? (small ? (W - w) / 2 : W - w - 24) : Math.max(60 - w, Math.min(px, W - 60));
    let y = py == null ? (small ? 8 : (baseH - h) / 2) : Math.max(0, Math.min(py, baseH - 60));
    if (kb) y = Math.min(y, curH - h - 4);
    phone.style.left = x + 'px'; phone.style.top = y + 'px'; phone.style.transform = `scale(${sc})`;
    const bx = S.bx == null ? W - 58 : S.bx, by = S.by == null ? baseH * 0.42 : S.by;
    ball.style.left = Math.max(4, Math.min(bx, W - 50)) + 'px'; ball.style.top = Math.max(4, Math.min(by, curH - 50)) + 'px'; ball.style.right = 'auto'; ball.style.bottom = 'auto';
  }
  function toggle(v) { shown = v == null ? !shown : v; S.shown = shown; saveS(); layout(); if (shown) { locked = true; render(); newsCheck(); } }
  const unreadN = () => D.contacts.reduce((a, c) => a + (c.unread || 0), 0) + fqNew();
  const dayStr = (d) => `${d.getMonth() + 1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}`;
  function badge() { const n = unreadN() + (D.pyqNew || 0); ball.querySelector('em').textContent = n || ''; ball.querySelector('em').style.display = n ? '' : 'none'; ball.classList.toggle('has', !!n); }
  const FACES = ['•ᴗ•', '˶ᵔᵕᵔ˶', '=^･ω･^=', '•ㅅ•', '>ᴗ<', '˘ᵕ˘ zZ', '๑•̀ᴗ•́๑'];
  let faceI = 0, ntT = 0;
  function island(nt) {
    const el = $('.isl'), on = M.audio && !M.audio.paused, ty = Object.values(typing).some(Boolean);
    el.classList.toggle('on', !!on && !nt); el.classList.toggle('nt', !!nt);
    if (nt) el.querySelector('.face').innerHTML = ico('envelope-fill'); else el.querySelector('.face').textContent = ty ? '✎ ･ ･ ･' : on ? '' : FACES[faceI % FACES.length];
    el.querySelector('span').textContent = nt || (on && M.cur ? M.cur.name : '');
  }
  /* 提示音(两声短促的"叮咚", 用 WebAudio 合成, 不需要音频文件)和震动; 1.5 秒内最多响一次 */
  let pingCtx = null, pingT = 0;
  const vibe = (p) => { try { if (S.vib && win.navigator.vibrate) win.navigator.vibrate(p); } catch (e) { /* */ } };
  /* 自定义铃声: 设置里填的音频链接, 或上传到本机 IndexedDB 的音频("local:文件名") */
  const audUrl = {};
  async function toneSrc(k) {
    const v = String(S[k] || '').trim(); if (!v) return '';
    if (!v.startsWith('local:')) return v;
    if (!audUrl[k + v]) { const b = await IDB.run('readonly', (s) => s.get('aud_' + k)).catch(() => null); if (!b) return ''; audUrl[k + v] = win.URL.createObjectURL(b); }
    return audUrl[k + v];
  }
  // 放不出来(没设置、文件不在这台设备、链接失效、浏览器不让出声)时返回 null, 调用方改用默认的"叮咚"
  async function playTone(k, loop, maxMs) {
    try {
      const u = await toneSrc(k); if (!u) return null;
      const a = new win.Audio(u); a.loop = !!loop; await a.play();
      if (maxMs) setTimeout(() => { try { a.pause(); } catch (e) { /* */ } }, maxMs);
      return a;
    } catch (e) { return null; }
  }
  function ping(force) {
    const now = Date.now(); if (!force && now - pingT < 1500) return; pingT = now;
    vibe(force ? [220, 120, 220] : 60);
    if (!S.sound) return;
    if (S.tone && !force) playTone('tone', false, 8000).then((a) => { if (!a) beep(); }); else beep();
  }
  /* 看大图(仿微信): 黑底全屏盖满手机屏幕(不超出小手机); 多张时左右滑动或点屏幕左右两侧切换, 下面有小圆点; 点中间关闭。
     onRe(i) = 点"重新生成"时的回调(不传就不显示这个按钮) */
  function zoomImg(list, idx, onRe) {
    list = (Array.isArray(list) ? list : [list]).filter(Boolean); if (!list.length) return;
    let i = Math.min(list.length - 1, Math.max(0, idx || 0)), x0 = null;
    const old = root.getElementById('myphone-zoom'); if (old) old.remove();
    const mk = (tag, css, txt) => { const e = doc.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; return e; };
    const d = mk('div', 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:60;background:#000;display:flex;align-items:center;justify-content:center;user-select:none;touch-action:none'); d.id = 'myphone-zoom';
    const im = mk('img', 'max-width:100%;max-height:78%;object-fit:contain;pointer-events:none');
    const dots = mk('div', 'position:absolute;left:0;right:0;bottom:70px;display:flex;justify-content:center;gap:7px;pointer-events:none');
    const bar = mk('div', 'position:absolute;left:0;right:0;bottom:18px;display:flex;justify-content:center;gap:12px');
    const btn = 'padding:8px 18px;border-radius:18px;background:rgba(255,255,255,.18);color:#fff;font-size:14px;text-decoration:none;cursor:pointer';
    const save = mk('a', btn, '保存图片'); save.download = 'yuyu-phone.png'; save.target = '_blank'; save.rel = 'noopener';
    bar.appendChild(save);
    if (onRe) { const re = mk('a', btn, '重新生成这张'); re.addEventListener('click', () => { d.remove(); onRe(i); }); bar.appendChild(re); }
    const show = () => {
      const u = list[i];
      if (isRef(u)) { im.src = IMG_BLANK; save.removeAttribute('href'); imgGet(u.slice(IMGREF.length)).then((dd) => { if (list[i] !== u) return; im.src = dd || IMG_PH; if (dd) save.href = dd; }); } else { im.src = u; save.href = u; }
      dots.textContent = '';
      if (list.length > 1) list.forEach((u, k) => dots.appendChild(mk('i', `width:7px;height:7px;border-radius:50%;background:#fff;opacity:${k === i ? 1 : 0.35}`)));
    };
    const step = (n) => { i = (i + n + list.length) % list.length; show(); };
    // 关闭: 点任意位置(按钮除外)、点右上角 ✕、或往下滑; 换图: 左右滑, 或点两边的 ‹ ›
    const close = () => d.remove();
    const stop = (el, fn) => { ['pointerdown', 'pointerup', 'click'].forEach((ev) => el.addEventListener(ev, (e) => e.stopPropagation())); if (fn) el.addEventListener('click', fn); return el; };
    stop(save); [...bar.children].slice(1).forEach((x) => stop(x));
    const circ = 'position:absolute;width:38px;height:38px;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;line-height:1;';
    d.appendChild(stop(mk('a', circ + 'top:52px;right:14px;font-size:20px', '✕'), close));
    if (list.length > 1) { d.appendChild(stop(mk('a', circ + 'left:8px;top:50%;margin-top:-19px;font-size:26px', '‹'), () => step(-1))); d.appendChild(stop(mk('a', circ + 'right:8px;top:50%;margin-top:-19px;font-size:26px', '›'), () => step(1))); }
    let y0 = 0, handled = 0;
    d.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
    d.addEventListener('pointerup', (e) => {
      if (x0 == null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; handled = Date.now();
      if (list.length > 1 && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
      else if (dy > 60 || (Math.abs(dx) < 12 && Math.abs(dy) < 12)) close();
    });
    d.addEventListener('pointercancel', () => { x0 = null; });
    // 有的浏览器不发 pointer 事件、只发 click: 这里兜底
    d.addEventListener('click', (e) => { e.stopPropagation(); if (Date.now() - handled > 500) close(); });
    d.appendChild(im); d.appendChild(dots); d.appendChild(bar); show(); $('.scr').appendChild(d);   // 放在手机屏幕里面, 不会超出小手机
  }
  function beep(now) {
    try {
      const AC = win.AudioContext || win.webkitAudioContext; if (!AC) return;
      pingCtx = pingCtx || new AC();
      // 浏览器规定: 页面被点过之前不能出声。这时只申请恢复, 这一声不补响(now = 用户刚点了按钮试听, 恢复后马上响)
      if (pingCtx.state === 'suspended') { const p = pingCtx.resume(); if (now) p.then(() => beep()).catch(() => {}); else p.catch(() => {}); return; }
      const t0 = pingCtx.currentTime;
      [[880, 0], [1320, 0.13]].forEach(([f, d]) => {
        const o = pingCtx.createOscillator(), g = pingCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.12, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.28);
        o.connect(g); g.connect(pingCtx.destination); o.start(t0 + d); o.stop(t0 + d + 0.3);
      });
    } catch (e) { /* */ }
  }
  function notify(t, cid, src, app) { if (cid && !app) { const i0 = t.indexOf(': '); if (i0 > 0) t = aname(t.slice(0, i0)) + t.slice(i0); } if (cid || app) { ping(); const i = t.indexOf(': '); notes.unshift({ cid, src, app, name: t.slice(0, i), text: t.slice(i + 2) }); notes.length = Math.min(notes.length, 8); } clearTimeout(ntT); island(String(t).slice(0, 40)); ntT = setTimeout(() => island(), 2800); }
  function charm() { const el = $('.charm'), v = S.charm || '🧸'; el.style.display = S.charmOn ? '' : 'none'; el.style.setProperty('--bead', S.bead || '#f7b5c8'); el.querySelector('span').innerHTML = /^(https?:|data:|\/)/.test(v) ? `<img src="${esc(v)}">` : esc(v); }
  function pickFile(accept, cb) {
    const inp = doc.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
    doc.body.appendChild(inp); setTimeout(() => inp.remove(), 180000);
    inp.onchange = () => { const f = inp.files[0]; inp.remove(); if (f) Promise.resolve().then(() => cb(f)).catch((e) => toast('导入失败:' + (e.message || e))); };
    inp.click();
  }
  /* 头像裁剪: 方形取景框, 单指拖动、双指捏合 / 滚轮 / 滑杆缩放。done(裁好的图) 或 done(null)= 取消 */
  function cropImg(im, png, done) {
    const old = root.getElementById('myphone-crop'); if (old) old.remove();
    const mk = (tag, css, txt) => { const e = doc.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; return e; };
    const B = 300, OUT = 300;
    const d = mk('div', 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:61;background:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;user-select:none;-webkit-user-select:none'); d.id = 'myphone-crop';
    const tip = mk('div', 'color:#fff;font-size:15px;font-weight:500', '移动和缩放');
    const box = mk('div', `position:relative;width:${B}px;height:${B}px;overflow:hidden;border-radius:10px;background:#000;box-shadow:0 0 0 2px #fff;touch-action:none;cursor:grab`);
    const pic = mk('img', 'position:absolute;max-width:none;max-height:none;pointer-events:none'); pic.draggable = false; pic.src = im.src;
    const grid = mk('div', 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;background-image:linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)),linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)),linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35)),linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.35));background-size:100% 1px,100% 1px,1px 100%,1px 100%;background-position:0 33.3%,0 66.6%,33.3% 0,66.6% 0;background-repeat:no-repeat');
    const rng = mk('input', 'width:240px'); rng.type = 'range'; rng.min = '0'; rng.max = '400'; rng.value = '0';
    const hint = mk('div', 'color:rgba(255,255,255,.6);font-size:12px', '拖动图片调整位置;双指捏合或拖滑杆放大');
    const bar = mk('div', 'display:flex;gap:14px;margin-top:6px');
    const btn = 'padding:9px 30px;border-radius:20px;font-size:15px;cursor:pointer;color:#fff;';
    const no = mk('a', btn + 'background:rgba(255,255,255,.18)', '取消'), ok = mk('a', btn + 'background:#07c160', '完成');
    const min = B / Math.min(im.width, im.height), max = min * 5;
    let z = min, x = (B - im.width * z) / 2, y = (B - im.height * z) / 2;
    const put = () => {
      z = Math.max(min, Math.min(max, z)); x = Math.min(0, Math.max(B - im.width * z, x)); y = Math.min(0, Math.max(B - im.height * z, y));
      pic.style.width = im.width * z + 'px'; pic.style.height = im.height * z + 'px'; pic.style.left = x + 'px'; pic.style.top = y + 'px';
      rng.value = String(Math.round((z / min - 1) * 100));
    };
    const zoomAt = (nz, cx, cy) => { nz = Math.max(min, Math.min(max, nz)); const k = nz / z; x = cx - (cx - x) * k; y = cy - (cy - y) * k; z = nz; put(); };
    // 手机整体是缩放过的(transform: scale): 屏幕上移动的像素要换算回取景框里的像素
    const sc = () => (box.getBoundingClientRect().width / B) || 1;
    const pts = new Map(); let gap = 0;
    const dist = () => { const a = [...pts.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    box.addEventListener('pointerdown', (e) => { e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch (er) { /* */ } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) gap = dist(); });
    box.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return; e.preventDefault();
      const k = sc(), dx = (e.clientX - p.x) / k, dy = (e.clientY - p.y) / k; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1) { x += dx; y += dy; put(); }
      else if (pts.size === 2) { const g = dist(), r = box.getBoundingClientRect(), a = [...pts.values()]; if (gap > 0) zoomAt(z * g / gap, ((a[0].x + a[1].x) / 2 - r.left) / k, ((a[0].y + a[1].y) / 2 - r.top) / k); gap = g; }
    });
    const up = (e) => { pts.delete(e.pointerId); gap = 0; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(z * (e.deltaY < 0 ? 1.1 : 0.9), B / 2, B / 2); }, { passive: false });
    rng.addEventListener('input', () => zoomAt(min * (1 + (+rng.value) / 100), B / 2, B / 2));
    ['pointerdown', 'pointerup', 'click', 'mousedown', 'touchstart'].forEach((ev) => d.addEventListener(ev, (e) => e.stopPropagation()));
    const end = (v) => { d.remove(); done(v); };
    no.addEventListener('click', () => end(null));
    ok.addEventListener('click', () => {
      try {
        const cv = doc.createElement('canvas'); cv.width = cv.height = OUT;
        cv.getContext('2d').drawImage(im, -x / z, -y / z, B / z, B / z, 0, 0, OUT, OUT);
        end(cv.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88));
      } catch (e) { end(null); toast('裁剪失败,换一张图片试试'); }
    });
    box.appendChild(pic); box.appendChild(grid); bar.appendChild(no); bar.appendChild(ok);
    [tip, box, rng, hint, bar].forEach((e) => d.appendChild(e)); put(); $('.scr').appendChild(d);
  }
  function pickImg(max, cb, crop) {
    pickFile('image/*', async (f) => {
      try {
        let data = await new Promise((res, rej) => { const r = new win.FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
        if (f.type !== 'image/gif') {
          const im = new win.Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = data; });
          if (crop && shown) {
            // 头像: 先让用户自己框出要用的那一块(之前是自动居中裁, 人物不在正中间时会裁得很怪)
            data = await new Promise((res) => cropImg(im, f.type === 'image/png', res));
            if (!data) return;
          } else {
            const k = Math.min(1, max / Math.max(im.width, im.height)), cv = doc.createElement('canvas');
            cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            data = cv.toDataURL(f.type === 'image/png' && max <= 400 ? 'image/png' : 'image/jpeg', 0.82);
          }
        }
        const url = await uploadData(data);   // 传不上去就原样返回, 直接存在本地
        if (url.length > 1500000) return toast('图片太大了,换一张小一点的');
        cb(url);
      } catch (e) { toast('图片读取失败'); }
    });
  }
  function tick() { $('.clock').textContent = hm(); }

  const av = (src, name, cls) => `<span class="av ${cls || ''}">${src ? `<img src="${esc(src)}" onerror="this.remove()">` : ''}<b>${esc(String(name || '?').slice(0, 1))}</b></span>`;
  const nb = (title, right, noBack) => `<div class="nb">${noBack ? '<a></a>' : '<a data-act="back">‹</a>'}<b>${title}</b><span>${right || ''}</span></div>`;
  const stkImg = (p, cap, cls) => `<img class="${cls || 'stk'}" data-bqb="${esc(p)}" data-i="${S.cdn}" src="${esc(stkUrl(p))}" alt="${esc(cap || '')}" title="${esc(cap || '')}" loading="lazy">`;

  /* ---------- 各页面 ---------- */
  const P = {};
  const svg = (inner) => `<svg viewBox="0 0 48 48">${inner}</svg>`;
  const G = {
    wx: svg('<path fill="#fff" d="M19 9C10.700 9 4 14.600 4 21.500c0 3.900 2.200 7.400 5.600 9.700L8 36l5.600-2.900c1.700.5 3.500.8 5.400.8h1.200c-.4-1.100-.6-2.200-.6-3.400 0-6.600 6.300-11.900 14-11.900h.9C33 12.900 26.600 9 19 9z"/><path fill="#fff" opacity=".93" d="M44 30.500c0-5.200-5-9.500-11.200-9.500s-11.200 4.300-11.200 9.500S26.600 40 32.800 40c1.300 0 2.600-.2 3.800-.5L41 42l-1.200-4c2.600-1.800 4.200-4.500 4.200-7.500z"/>'),
    x: svg('<path d="M10 9h8l20 30h-8z" fill="#fff"/><path d="M37 9 11 39" stroke="#fff" stroke-width="3.600"/>'),
    wal: svg('<rect x="8" y="9" width="32" height="10" rx="3" fill="#ff5a5f"/><rect x="8" y="15" width="32" height="10" rx="3" fill="#ffcc00"/><rect x="8" y="21" width="32" height="10" rx="3" fill="#34c759"/><rect x="8" y="27" width="32" height="12" rx="3" fill="#0a84ff"/>'),
    memo: svg('<rect x="10" y="8" width="28" height="33" rx="5" fill="#fff"/><path d="M16 18h16M16 25h16M16 32h9" stroke="#e0a800" stroke-width="2.6" stroke-linecap="round"/>'),
    pyq: '<s></s>',
    alb: svg('<rect x="8" y="11" width="32" height="26" rx="5" fill="#fff"/><circle cx="18" cy="20" r="3.500" fill="#ffb340"/><path d="M11 34l9-10 6 6 5-4 7 8z" fill="#34c759"/>'),
    peek: svg('<circle cx="21" cy="21" r="10" fill="none" stroke="#fff" stroke-width="4"/><path d="M29 29l10 10" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'),
    shop: svg('<path d="M11 18h26l-2.500 21h-21z" fill="#fff"/><path d="M18 21v-6a6 6 0 0 1 12 0v6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
    book: svg('<path d="M24 14c-4-3-10-3.500-16-2v24c6-1.500 12-1 16 2 4-3 10-3.500 16-2V12c-6-1.500-12-1-16 2z" fill="#fff"/><path d="M24 14v24" stroke="#ff9500" stroke-width="2"/>'),
    game: svg('<rect x="6" y="15" width="36" height="19" rx="9.500" fill="#fff"/><path d="M15 20.500v8M11 24.500h8" stroke="#7d5bf0" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="22" r="2.300" fill="#7d5bf0"/><circle cx="35.500" cy="27" r="2.300" fill="#7d5bf0"/>'),
    mu: svg('<path d="M20 12l16-4v20.500a5.500 5.500 0 1 1-3-4.900V15.500l-10 2.500v14.500a5.500 5.500 0 1 1-3-4.900z" fill="#fff"/>'),
    find: svg('<circle cx="24" cy="24" r="17" fill="#fff"/><circle cx="24" cy="24" r="11" fill="#cdf3d4"/><circle cx="24" cy="24" r="5.500" fill="#0a84ff" stroke="#fff" stroke-width="2"/>'),
    set: svg('<circle cx="24" cy="24" r="15" fill="none" stroke="#eeeef2" stroke-width="7" stroke-dasharray="5.200 2.654"/><circle cx="24" cy="24" r="11.500" fill="none" stroke="#eeeef2" stroke-width="4"/><circle cx="24" cy="24" r="4" fill="#eeeef2"/>'),
  };
  // 自定义图标(S.icons): id → 图片地址(字符串) 或 { t: 'emoji/文字', b: '#背景色' }; 主屏和 TA 的手机共用
  const cssu = (u) => String(u || '').replace(/["'()\\\s]/g, (c) => encodeURIComponent(c));
  const cusIcon = (id) => { const v = (S.icons || {})[id]; return (typeof v === 'string' && v) || (v && typeof v === 'object' && v.t) ? v : ''; };
  // 一个 App 图标的 <i> 内部: 有自定义图标就用自定义的, 否则用默认的 class + 内容
  const APP_ICONS = [['wx', '微信', 'i-wx', 'chat-bubble-2-fill', ''], ['music', '音乐', 'i-mu', 'music-note-2', ''], ['find', '查找', 'i-find', 'location-fill', ''], ['set', '设置', 'i-set', 'gear-alt-fill', ''], ['xhs', '小红书', 'i-xhs', '', '小红书'], ['weibo', '微博', 'i-wb', 'flame-fill', ''], ['x', 'X', 'i-x', '', 'X'], ['wallet', '钱包', 'i-wal', 'creditcard-fill', ''], ['peek', 'TA的手机', 'i-peek', 'search', ''], ['cal', '日历', 'i-cal', '', ''], ['shop', '外卖购物', 'i-shop', 'bag-fill', ''], ['book', '阅读', 'i-book', 'book-fill', ''], ['game', '游戏', 'i-game', 'gamecontroller-fill', ''], ['memo', '备忘录', 'i-memo', 'doc-text-fill', ''], ['album', '相册', 'i-alb', 'photo-fill', ''], ['wea', '天气', 'i-wea', 'cloud-sun-fill', ''], ['pomo', '专注', 'i-pomo', 'timer', '']];
  const icBox = (id, cls, g, extra) => { const v = cusIcon(id); return v ? (typeof v === 'string' ? `<i class="${cls} cus" style="--cu:url('${cssu(v)}')">${extra || ''}</i>` : `<i class="${cls} cus tx" style="--cb:${cssu(v.b || '#8e8e93')}">${esc(v.t)}${extra || ''}</i>`) : `<i class="${cls}">${g}${extra || ''}</i>`; };
  P.home = () => {
    const d = pnow();
    const ic = (id, lb, cls, g) => `<div class="ic" data-act="open" data-app="${id}">${icBox(id, cls, g)}<span>${lb}</span></div>`;
    const n = unreadN() + (D.pyqNew || 0);   // 朋友圈入口在微信里(底部"朋友圈"), 新动态的红点也算在微信图标上
    // 毛玻璃风格: 半透明的玻璃底 + 白色的单色图标; 关掉后是原来的彩色图标
    const gl = S.iconGlass !== false, g = (k, name) => (gl ? ico(name) : G[k]);
    const wem = n ? `<em>${n}</em>` : '';
    return `<div class="home ${gl ? 'glass' : ''}"><div class="wd"><h1>${hm()}</h1><p>${dayStr(d)}</p>${wxLine()}</div>
<div class="grid">${ic('xhs', '小红书', 'i-xhs', '小红书')}${ic('weibo', '微博', 'i-wb', g('wb', 'flame-fill'))}${ic('x', 'X', 'i-x', G.x)}${ic('wallet', '钱包', 'i-wal', g('wal', 'creditcard-fill'))}${ic('peek', 'TA的手机', 'i-peek', g('peek', 'search'))}${ic('cal', '日历', 'i-cal', '<u>星期' + '日一二三四五六'[d.getDay()] + '</u><b>' + d.getDate() + '</b>')}${ic('shop', '外卖购物', 'i-shop', g('shop', 'bag-fill'))}${ic('book', '阅读', 'i-book', g('book', 'book-fill'))}${ic('game', '游戏', 'i-game', g('game', 'gamecontroller-fill'))}${ic('memo', '备忘录', 'i-memo', g('memo', 'doc-text-fill'))}${ic('album', '相册', 'i-alb', g('alb', 'photo-fill'))}${ic('wea', '天气', 'i-wea', g('wea', 'cloud-sun-fill'))}${ic('pomo', '专注', 'i-pomo', g('pomo', 'timer'))}</div>
<div class="dock"><div class="ic" data-act="open" data-app="wx">${icBox('wx', 'i-wx', g('wx', 'chat-bubble-2-fill'), wem)}</div><div class="ic" data-act="open" data-app="music">${icBox('music', 'i-mu', g('mu', 'music-note-2'))}</div><div class="ic" data-act="open" data-app="find">${icBox('find', 'i-find', g('find', 'location-fill'))}</div><div class="ic" data-act="open" data-app="set">${icBox('set', 'i-set', g('set', 'gear-alt-fill'))}</div></div></div>`;
  };
  // 微信底部四个 tab: 微信 / 通讯录 / 发现 / 我(仿微信)
  const wxTab = (on) => {
    const un = D.contacts.reduce((a, c) => a + (c.unread || 0), 0), fq = fqNew();
    return `<div class="tab wtab"><a class="${on === 'wx' ? 'on' : ''}" data-act="wxhome">${ico('chat-bubble-fill')}<br>微信${un ? `<em>${un}</em>` : ''}</a><a class="${on === 'cs' ? 'on' : ''}" data-act="contacts">${ico('person-2-fill')}<br>通讯录${fq ? `<em>${fq}</em>` : ''}</a><a class="${on === 'dis' ? 'on' : ''}" data-act="discover">${ico('compass-fill')}<br>发现${D.pyqNew ? `<em>${D.pyqNew}</em>` : ''}</a><a class="${on === 'me' ? 'on' : ''}" data-act="wxme">${ico('person-fill')}<br>我</a></div>`;
  };
  P.wx = (o) => {
    const ta = o.tab === 'ta', ch = charName();
    const seg = `<div class="seg"><a data-act="wxtab" data-t="" class="${ta ? '' : 'on'}">我的聊天</a><a data-act="wxtab" data-t="ta" class="${ta ? 'on' : ''}">${esc(ch)}的聊天</a></div>`;
    let rows;
    if (ta) rows = Object.keys(D.tchats).map((k) => { const t = D.tchats[k], m = t.msgs[t.msgs.length - 1]; return `<div class="row" data-act="tchat" data-k="${esc(k)}">${av(nameAv(t.name.split('、')[0]), t.name)}<div><b>${esc(t.name)}</b><p>${m ? esc(m.who + ': ' + line(m, {}).replace(/^[^:]*: /, '')) : ''}</p></div><small>${m ? hm(m.ts) : ''}</small></div>`; }).join('') || `<p class="emp">${esc(ch)}和别人的微信会出现在这里<br>(正文里 ${esc(ch)} 和 NPC 的微信对话会自动归到这一栏)</p>`;
    else rows = D.contacts.map((c) => { const l = chatOf(c.id); const m = l[l.length - 1]; return `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>${c.blocked ? '<i style="font-style:normal;color:#fa5151">[已拉黑] </i>' : ''}${m ? esc(line(m, c).replace(/^[^:]*: /, '')) : '点击开始聊天'}</p></div><small>${m ? hm(m.ts) : ''}${c.unread ? `<em>${c.unread}</em>` : ''}</small></div>`; }).join('');
    return `<div class="app wxl">${nb('微信', `<a data-act="csearch" style="font-size:19px;margin-right:14px">${ico('search')}</a><a data-act="addc">⊕</a>`)}<div class="body">${seg}${rows}</div>${wxTab('wx')}</div>`;
  };
  // 名字的首字母(通讯录用): 英文直接取大写字母; 中文用浏览器自带的中文拼音排序和边界字比较, 取不到就归到 #
  const PY_L = 'ABCDEFGHJKLMNOPQRSTWXYZ'.split(''), PY_B = ['啊', '八', '嚓', '哒', '蛾', '发', '旮', '哈', '讥', '喀', '垃', '妈', '拿', '哦', '啪', '七', '然', '撒', '塌', '挖', '昔', '压', '匝'];
  const pinyinL = (name) => {
    const ch = String(name || '').trim().charAt(0); if (!ch) return '#';
    if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
    if (!/[\u3400-\u9fff]/.test(ch)) return '#';
    try { let L = '#'; for (let i = 0; i < PY_B.length; i++) if (ch.localeCompare(PY_B[i], 'zh-Hans-CN') >= 0) L = PY_L[i]; return L; } catch (e) { return '#'; }
  };
  // 通讯录(仿微信): 新的朋友 + 群聊 + 黑名单, 下面按首字母分组的联系人, 右边 A-Z 索引, 底部四个 tab
  P.contacts = () => {
    const cs = D.contacts.filter((c) => !c.group), gs = D.contacts.filter((c) => c.group), bl = D.contacts.filter((c) => c.blocked && !c.group).length;
    const n = fqNew(), f = (D.freq || []).find((x) => x.st === 'new') || (D.freq || [])[0];
    const groups = {}; cs.forEach((c) => { const L = pinyinL(dname(c)); (groups[L] = groups[L] || []).push(c); });
    const order = Object.keys(groups).sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a < b ? -1 : 1));
    const rowC = (c) => `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b></div></div>`;
    return `<div class="app wxl cslist">${nb('通讯录', `<a data-act="addc" class="addp" title="添加朋友">${ico('person-2-fill')}<u>+</u></a>`)}<div class="body">${cs.length ? `<div class="csbar"><a data-act="csearch">${ico('search')}<span>搜索</span></a></div>` : ''}
<div class="csfix">
  <div class="row" data-act="freq"><i class="cf" style="background:#fa9d3b">${ico('person-2-fill')}</i><div><b>新的朋友</b></div>${n ? `<small><em>${n}</em></small>` : ''}</div>
  ${n && f ? `<div class="csreq" data-act="fqopen" data-id="${f.id}">${av(nameAv(f.name), f.name)}<div><b>${esc(f.name)}</b><span>${esc(f.msg)}</span></div>${n > 1 ? `<small><em>${n}</em></small>` : ''}</div>` : ''}
  <div class="row" data-act="groups"><i class="cf" style="background:#07c160">${ico('chat-bubble-2-fill')}</i><div><b>群聊</b></div><small>${gs.length || ''}</small></div>
  <div class="row" data-act="blklist"><i class="cf" style="background:#8e8e93">${ico('lock-fill')}</i><div><b>黑名单</b></div><small>${bl || ''}</small></div>
</div>
${order.map((L) => `<div class="csgrp" id="csg_${L}"><h4>${L}</h4>${groups[L].map(rowC).join('')}</div>`).join('')}
${cs.length ? '' : '<p class="emp">还没有联系人<br>点右上角 ＋ 添加,或在聊天里点 ⊕ 加人</p>'}
</div>${order.length > 6 ? `<div class="cidx" data-act="csidx">${order.map((L) => `<a data-l="${L}">${L}</a>`).join('')}</div>` : ''}${wxTab('cs')}</div>`;
  };
  P.groups = () => {
    const gs = D.contacts.filter((c) => c.group);
    return `<div class="app wxl">${nb('群聊')}<div class="body">${gs.map((c) => `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>${esc((c.members || []).join('、'))}</p></div></div>`).join('') || '<p class="emp">还没有群聊</p>'}</div></div>`;
  };
  P.discover = () => `<div class="app discover">${nb('发现', '')}<div class="body"><div class="sgrp"><div class="row srow" data-act="open" data-app="pyq"><i style="background:#07c160">${ico('camera-fill')}</i><div><b>朋友圈</b></div><small>${D.pyqNew ? `<em>${D.pyqNew}</em>` : '›'}</small></div><div class="row srow" data-act="csearch"><i style="background:#ff9500">${ico('search')}</i><div><b>搜一搜</b></div><small>›</small></div></div><div class="sgrp" style="margin-top:14px"><div class="row srow" data-act="open" data-app="game"><i style="background:linear-gradient(135deg,#a78bfa,#6d4bf0)">${ico('gamecontroller-fill')}</i><div><b>游戏</b></div><small>›</small></div></div></div>${wxTab('dis')}</div>`;
  // 我(仿微信): 顶部是我的头像 + 昵称 + 微信号, 下面是 钱包 / 朋友圈 / 设置
  P.me = () => {
    const un = userName(), ua = S.myAvatar || userAvatar();
    if (!D.wxid) { let h = 0; for (const ch of un + charName()) h = (h * 31 + ch.codePointAt(0)) >>> 0; D.wxid = h.toString(36).slice(0, 8) || 'me'; }
    const row = (app, ic, bg, lb, right) => `<div class="row srow" data-act="open" data-app="${app}"><i style="background:${bg}">${ico(ic)}</i><div><b>${lb}</b></div><small>${right || '›'}</small></div>`;
    return `<div class="app mepage">${nb('我')}<div class="body"><div class="mecard" data-act="open" data-app="set">${av(ua, un, 'meav')}<div><b>${esc(un)}</b><p>微信号：wxid_${esc(D.wxid)}</p></div><small>›</small></div>
<div class="sgrp">${row('wallet', 'creditcard-fill', '#07c160', '钱包', `¥${money(D.balance)} ›`)}</div>
<div class="sgrp">${row('pyq', 'camera-fill', '#07c160', '朋友圈', '›')}${row('set', 'gear-alt-fill', '#ff9500', '设置', '›')}</div>
</div>${wxTab('me')}</div>`;
  };
  // char 和 NPC 之间的私聊(TA 手机里的), char 在右边
  P.tchat = (o) => {
    const t = D.tchats[o.k]; if (!t) return P.wx({ tab: 'ta' });
    const ch = charName(); let last = 0;
    const html = t.msgs.map((m) => { const tm = m.ts - last > 300000 ? `<div class="sysm t">${hm(m.ts)}</div>` : ''; last = m.ts; const me = m.who === ch; const c = me ? contact('main') : { name: m.who, avatar: nameAv(m.who) }; return tm + bubble(Object.assign({}, m, { from: me ? 'me' : 'them', who: (t.grp || t.name.includes('、')) && !me ? m.who : '' }), c, me ? cavatar(contact('main')) : null, me ? ch : null); }).join('');
    return `<div class="app chat">${nb(t.grp ? esc(t.name) + '(' + (((D.tgrp || {})[t.name] || []).length || new Set(t.msgs.map((m) => m.who)).size) + ')' : t.name.includes('、') ? '群聊(' + (t.name.split('、').length + (new Set(t.msgs.map((m) => m.who)).has(ch) ? 1 : 0)) + ')' : esc(ch) + ' ↔ ' + esc(t.name))}<div class="body msgs" id="msgs">${html || '<p class="emp">还没有消息</p>'}</div><div class="tcbar"><a data-act="tcmore">${loading === 'tc' ? '偷看中…' : ico('eye-fill') + ' 看他们继续聊'}</a><a data-act="tcav">换头像</a><a data-act="tcdel">删除这段</a></div></div>`;
  };
  P.addc = () => `<div class="app">${nb('添加联系人')}<div class="body form"><label>名字<input id="cn" placeholder="例如:妈妈 / 闺蜜小林"></label><label>人物设定(可选)<textarea id="cnote" placeholder="性格、与你的关系等,AI 会按这个扮演"></textarea></label><label>头像图片链接(可选)<input id="cav"></label><label>群成员(用逗号分隔;填了就是群聊,不用写自己)<input id="cmem" placeholder="例如:小林,阿哲,班长"></label><button data-act="savec">添加</button></div></div>`;
  const sk = (d) => `<svg viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  const PLUS = [
    ['stk', sk('<circle cx="24" cy="24" r="15"/><path d="M17 28c2 3.5 12 3.5 14 0M18.5 20v.5M29.5 20v.5"/>'), '表情', '#ffb300'],
    ['tfm', sk('<path d="M11 19h26l-6-6M37 29H11l6 6"/>'), '转账', '#fa9d3b'],
    ['hbm', sk('<rect x="12" y="8" width="24" height="32" rx="4"/><path d="M12 17c6 5 18 5 24 0"/><circle cx="24" cy="23" r="2.5"/>'), '红包', '#f25d4a'],
    ['loc', sk('<path d="M24 41s-12-11-12-20a12 12 0 0 1 24 0c0 9-12 20-12 20z"/><circle cx="24" cy="21" r="4"/>'), '位置', '#34c759'],
    ['voi', sk('<rect x="19" y="8" width="10" height="20" rx="5"/><path d="M13 23a11 11 0 0 0 22 0M24 34v6"/>'), '语音', '#0a84ff'],
    ['img', sk('<rect x="8" y="11" width="32" height="26" rx="4"/><path d="M8 31l9-8 7 6 5-4 11 8"/><circle cx="31" cy="19" r="2.5"/>'), '图片', '#5e5ce6'],
    ['gen', sk('<path d="M9 16h7l3-4h10l3 4h7v21H9z"/><circle cx="24" cy="26" r="6.5"/>'), '拍照', '#ff7a00'],
    ['shm', sk('<path d="M19 34V13l17-4v21"/><circle cx="14.500" cy="34" r="4.5"/><circle cx="31.500" cy="30" r="4.5"/>'), '分享音乐', '#fa233b'],
    ['poke', sk('<path d="M9 13h30v19H22l-8 6v-6H9z"/><path d="M18 22.5h.5M24 22.5h.5M30 22.5h.5"/>'), '让TA说话', '#07c160'],
    ['call', sk('<path d="M14 9l6 1 2 7-4 3a20 20 0 0 0 10 10l3-4 7 2 1 6c-1 3-4 4-7 4C20 38 10 28 10 16c0-3 1-6 4-7z"/>'), '语音通话', '#34c759'],
    ['vcall', sk('<rect x="7" y="14" width="24" height="20" rx="4"/><path d="M31 21l10-6v18l-10-6"/>'), '视频通话', '#30b0c7'],
    ['ord', sk('<path d="M11 18h26l-2.500 21h-21z"/><path d="M18 21v-6a6 6 0 0 1 12 0v6"/>'), '外卖购物', '#ff9f0a'],
    ['clr', sk('<path d="M12 15h24M19 15v-4h10v4M15 15l2 24h14l2-24"/>'), '清空记录', '#8e8e93'],
  ];
  const WAVE = '<svg class="wv" viewBox="0 0 24 24" width="18" height="18"><circle cx="5" cy="12" r="2" fill="currentColor"/><path d="M9 7a7 7 0 0 1 0 10M13 4a11 11 0 0 1 0 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const tfLabel = (m, me) => ({ pending: me ? (m.hb ? '等待对方领取' : '你发起了一笔转账') : (m.hb ? '点击领取红包' : '请收款'), received: me ? (m.hb ? '已被领取' : '已被接收') : (m.hb ? '已领取' + (m.got ? ' ¥' + money(m.got) : '') : '已收款'), refunded: '已退还' }[m.status] || '');
  const tfHtml = (m, me) => `<div class="tf ${m.status} ${m.hb ? 'hb' : ''}" data-act="tf" data-id="${m.id}"><div><i>${m.status === 'received' ? '✓' : m.status === 'refunded' ? '↩' : m.hb ? '福' : '¥'}</i><span><b>${m.hb ? esc(m.note || '恭喜发财,大吉大利') : '¥' + money(m.amount)}</b><small>${esc(tfLabel(m, me))}${!m.hb && m.note ? ' · ' + esc(m.note) : ''}</small></span></div><p>${m.hb ? '微信红包' : '微信转账'}</p></div>`;
  const ordTitle = (m, me) => (m.kind === 'ask' ? `我在${m.shop === '美团外卖' ? '美团' : m.shop || '淘宝'}挑了样好东西,请你帮我付个款吧` : me ? `我给你${m.shop === '美团外卖' ? '点了一份外卖' : '买了个东西'},记得查收哦` : `给你${m.shop === '美团外卖' ? '点了份外卖' : '下单了一件东西'},注意查收~`);
  const ordSt = (m, me) => (m.kind === 'ask' ? { pending: me ? '等待对方付款' : '点击帮TA付款', paid: me ? '对方已付款' : '你已付款', refused: '已拒绝' }[m.status] : m.shop === '美团外卖' ? '骑手配送中' : '已下单');
  const ordHtml = (m, me) => `<div class="od ${m.status || ''}" data-act="od" data-id="${m.id || ''}"><div class="odt">${esc(ordTitle(m, me))}</div><div class="odm"><div><p class="odn">[共1件]${esc(m.name)}</p><p class="odn">¥${money(m.price)}${m.note ? ' · ' + esc(m.note) : ''}</p></div><i${imgOn() && !odUrl(m.name) ? ` data-act="odimg" data-n="${esc(m.name)}" title="点击生成商品图"` : ''}>${odUrl(m.name) ? `<img src="${esc(odUrl(m.name))}">` : msgBusy.has('o' + odKey(m.name)) ? ico('hourglass') : esc(m.emoji || '🛍️')}</i></div><div class="odf"><b class="${m.shop === '美团外卖' ? 'mt' : m.shop === '京东' ? '' : 'tb'}">${m.shop === '美团外卖' ? '美' : m.shop === '京东' ? '京' : '淘'}</b>${esc(m.shop || '淘宝')}<em>${esc(ordSt(m, me))}</em></div></div>`;
  const bubble = (m, c, meAv, meName) => {
    if (m.from === 'sys') return `<div class="sysm">${esc(m.text)}</div>`;
    const me = m.from === 'me';
    const who = me ? meName || userName() : m.who || cname(c);
    let b;
    if (m.type === 'sticker') b = stkImg(m.p, m.cap);
    else if (m.type === 'transfer') b = tfHtml(m, me);
    else if (m.type === 'order') b = ordHtml(m, me);
    else if (m.type === 'location') b = `<div class="lc"><b>${esc(m.name)}</b><small>${esc(m.addr || '')}</small><div class="map sm"><i>${ico('placemark-fill', 'color:#ff3b30')}</i></div></div>`;
    else if (m.type === 'voice') b = `<div class="bb vo" data-act="vo" data-n="${esc(who)}" style="min-width:${66 + sec(m.text) * 4}px"><span>${me ? sec(m.text) + '″ ' + WAVE : WAVE + ' ' + sec(m.text) + '″'}</span><p hidden>${esc(m.text)}</p></div>`;
    else if (m.type === 'image') b = m.url ? `<img class="pic" data-act="zoom" src="${esc(m.url)}" title="${esc(m.text)}">` : `<div class="im" data-act="${imgOn() && m.id ? 'mimg' : 'exp'}" data-id="${m.id || ''}">${ico(msgBusy.has(mbKey(m)) ? 'hourglass' : 'photo', 'font-size:26px')}<p>${esc(m.text)}</p>${imgOn() && m.id ? `<em>${msgBusy.has(mbKey(m)) ? '生成中…' : '点击生成图片'}</em>` : ''}</div>`;
    else if (m.type === 'music') b = `<div class="ms" data-act="msong" data-kw="${esc(m.name + ' ' + (m.artist || ''))}"><i>♪</i><span><b>${esc(m.name)}</b><small>${esc(m.artist || '点击播放')}</small></span></div>`;
    else {
      b = `<div class="bb">${m.quote ? `<q>${esc(m.quote.who)}: ${esc(m.quote.text)}</q>` : ''}${esc(m.text)}</div>`;
      // 外语消息: 气泡右下角一个小小的蓝色"翻译"; 点开后译文在气泡下面(再点译文收起)
      if (m.id && (!m.type || m.type === 'text') && trCan(m)) {
        const op = trOpen.has(m.id);
        b = `<div class="bw">${b}${op ? `<div class="trb" data-act="tr" data-id="${m.id}">${m.tr ? esc(m.tr) + TRFOOT : trBusy.has(m.id) ? '<span>翻译中…</span>' : '<span>翻译失败,点一下重试</span>'}</div>` : `<a class="trl" data-act="tr" data-id="${m.id}">翻译</a>`}</div>`;
      }
    }
    return `<div class="msg ${me ? 'me' : ''}" data-mid="${m.id || ''}">${av(me ? (meAv != null ? meAv : S.myAvatar || userAvatar()) : m.who ? nameAv(m.who) || (c && !c.group && c.avatar) || '' : cavatar(c), who)}${m.who && !me ? `<div class="gw"><em data-act="at" data-n="${esc(m.who)}">${esc(aname(m.who))}</em>${b}</div>` : b}</div>`;
  };
  // 最后一条是我发的时, 下面标一行状态: 小手机模式 = 已送达 / 已读(对方正在输入); 正文气泡模式 = 待发到正文 / 已发送
  const seenHtml = (cid) => { const l = chatOf(cid), m = l[l.length - 1]; return m && m.from === 'me' ? `<div class="seen">${isMain() ? (pendMain.length ? '待发到正文' : '已发送') : typing[cid] ? '已读' : '已送达'}</div>` : ''; };
  const summaryBar = (cid) => {
    const sums = (D.summaries || {})[cid] || [];
    if (!sums.length || !S.autoSum) return '';
    const last = sums[sums.length - 1];
    return `<div class="sumbar" data-act="togsum" data-open="${top().sumOpen ? '1' : ''}"><b>${ico('text-bubble-fill')} 聊天摘要</b><span>${top().sumOpen ? '▼' : '▶'}</span><div class="sumbox" style="display:${top().sumOpen ? 'block' : 'none'}">${sums.slice().reverse().map((s) => `<p class="${s.meta ? 'meta' : ''}">${esc(s.text)}</p>`).join('')}</div></div>`;
  };
  const msgsHtml = (cid) => { const c = contact(cid); let last = 0; return chatOf(cid).map((m) => { const t = m.ts - last > 300000 ? `<div class="sysm t">${hm(m.ts)}</div>` : ''; last = m.ts; return t + bubble(m, c); }).join('') + seenHtml(cid); };
  P.chat = (o) => {
    const c = contact(o.cid);
    let pn = '';
    if (panel === 'plus') pn = `<div class="pn plus">${PLUS.map((x) => `<a data-act="p-${x[0]}"><i style="background:${x[3]}">${x[1]}</i>${x[2]}</a>`).join('')}</div>`;
    if (panel === 'stk') {
      const g = o.g == null ? 0 : o.g, q = o.q || '';
      const items = q ? STK.filter((s) => s.cap.includes(q)).slice(0, 60) : g === -1 ? S.myStickers.map((s) => ({ p: s.url, cap: s.cap })) : STK.filter((s) => s.g === g);
      pn = `<div class="pn stkp"><div class="stab"><input id="sq" placeholder="搜表情" value="${esc(q)}"><a data-act="sg" data-g="-1" class="${g === -1 && !q ? 'on' : ''}">★我的</a>${BQB.map((b, i) => `<a data-act="sg" data-g="${i}" class="${g === i && !q ? 'on' : ''}">${esc(b[0].replace(/^\d+_?/, '').replace(/^[A-Za-z_ ]+/, '').replace(/_?BQB$/, '').replace(/[\u{1F000}-\u{1FFFF}☀-➿]/gu, '') || b[0])}</a>`).join('')}</div><div class="sgrid">${g === -1 && !q ? '<a class="adds" data-act="adds">＋<br>贴链接</a><a class="adds" data-act="upstk">' + ico('folder-fill') + '<br>上传</a><a class="adds" data-act="impstk">' + ico('doc-text-fill') + '<br>导入文档</a><a class="adds" data-act="clrstk">' + ico('trash') + '<br>清空</a>' : ''}${items.map((s) => `<a data-act="sends" data-p="${esc(s.p)}" data-cap="${esc(s.cap)}">${stkImg(s.p, s.cap, 'sth')}</a>`).join('') || '<p class="emp">没有找到</p>'}</div></div>`;
    }
    if (c.blocked) return `<div class="app chat">${nb(esc(dname(c)), '<a data-act="cmenu">···</a>')}<div class="body msgs" id="msgs"${S.chatBg ? ` style="background:url(&quot;${esc(S.chatBg)}&quot;) center/cover"` : ''}>${summaryBar(o.cid)}${msgsHtml(o.cid)}</div><div class="blkbar">已拉黑,收不到对方的消息<a data-act="blk">移出黑名单</a></div></div>`;
    return `<div class="app chat">${nb(typing[o.cid] ? '对方正在输入…' : esc(dname(c)), '<a data-act="cmenu">···</a>')}<div class="body msgs" id="msgs"${S.chatBg ? ` style="background:url(&quot;${esc(S.chatBg)}&quot;) center/cover"` : ''}>${summaryBar(o.cid)}${msgsHtml(o.cid)}</div>
${o.quote ? `<div class="qbar"><span>引用 ${esc(o.quote.who)}: ${esc(o.quote.text)}</span><a data-act="qx">✕</a></div>` : ''}<div class="inp"><a class="ib" data-act="pn" data-pn="stk">${sk('<circle cx="24" cy="24" r="16"/><path d="M17 28c2 3.5 12 3.5 14 0M18.5 20v.5M29.5 20v.5"/>')}</a><input id="ci" placeholder="${isMain() && pendMain.length ? `已写好 ${pendMain.length} 条,点 ↑ 发到正文` : ''}" enterkeyhint="send"><a class="ib" data-act="pn" data-pn="plus">${sk('<circle cx="24" cy="24" r="16"/><path d="M24 16v16M16 24h16"/>')}</a><a class="snd rd" data-act="send">${sk('<path d="M24 36V13M14 22l10-10 10 10"/>')}</a></div>${pn}</div>`;
  };
  function refreshChat() {
    const o = top();
    if (!shown || o.p !== 'chat') { if (shown && (o.p === 'wx' || o.p === 'tchat')) render(); return; }
    const el = $('#msgs'); if (!el) return;
    el.innerHTML = msgsHtml(o.cid); el.scrollTop = el.scrollHeight;
    const t = $('.chat .nb b'); if (t) t.textContent = typing[o.cid] ? '对方正在输入…' : cname(contact(o.cid));
  }
  P.memo = () => `<div class="app">${nb('备忘录', '<a data-act="memoadd">＋</a>')}<div class="body">${remHtml()}<div class="remh">备忘</div>${(D.memos || []).map((x, i) => `<div class="row"><div><b>${esc(x.text)}</b><p>${new Date(x.ts).toLocaleString()}</p></div><small data-act="memodel" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 记点什么</p>'}<p class="tip">${S.peekMe ? `已允许 ${esc(charName())} 偷看:剧情里 TA 有机会时能看到这些` : '现在只有你自己能看到。想让 TA 有机会偷看,在设置里打开"允许 TA 偷看我的手机"'}</p></div></div>`;
  P.wallet =() => `<div class="app wal">${nb('钱包')}<div class="body"><div class="card"><small>零钱余额</small><h2>¥${money(D.balance)}</h2></div><h4>账单</h4>${D.bills.map((b) => `<div class="row"><div><b>${esc(b.title)}</b><p>${new Date(b.ts).toLocaleString()}</p></div><small class="${b.amount > 0 ? 'in' : ''}">${b.amount > 0 ? '+' : ''}${money(b.amount)}</small></div>`).join('') || '<p class="emp">暂无账单</p>'}</div></div>`;
  const GRAD = ['#ffd1dc,#ff9a9e', '#a1c4fd,#c2e9fb', '#d4fc79,#96e6a1', '#fbc2eb,#a6c1ee', '#ffecd2,#fcb69f', '#cfd9df,#e2ebf0', '#fddb92,#d1fdff'];
  const grad = (p) => GRAD[(p.author.length + p.content.length) % GRAD.length];
  const TR = new Set();
  const zhHtml = (p) => (p.zh && TR.has(p.id) ? `<p class="zh">${esc(p.zh)}</p>` : '');
  const trBtn = (p) => (p.zh ? `<span data-act="tr" data-id="${p.id}">${TR.has(p.id) ? '收起译文' : '翻译'}</span>` : '');
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? '刚刚' : s < 3600 ? Math.floor(s / 60) + '分钟前' : s < 86400 ? Math.floor(s / 3600) + '小时前' : Math.floor(s / 86400) + '天前'; };
  // 配图: 有图显示图, 没图但有描述就显示占位(配了生图接口时可点击生成)
  // 配图下面的小按钮: 单张图是"重新生成"(re=1), 多张图还有没生成的是"生成全部配图"
  const rrHtml = (p, txt) => `<a class="rr" data-act="genimg" data-id="${p.id}"${txt ? '' : ' data-re="1"'}>${imgBusy.has(p.id) ? ico('hourglass') + ' 正在生成…' : ico('arrow-2-circlepath') + ' ' + (txt || '重新生成')}</a>`;
  /* 帖子配图(仿微信朋友圈): 1 张按原比例显示; 多张排成正方形小图的格子(2 张和 4 张是两列, 其余三列), 点开看大图。
     还没生成的位置是灰色占位格(写着这张图的描述), 开了生图就能点它生成 */
  const picHtml = (p) => {
    const urls = pUrls(p), n = pSlots(p), can = imgOn() && !p.mine, busy = imgBusy.has(p.id);
    if (!n) return '';
    if (n === 1) return urls[0]
      ? `<img class="pimg" data-act="zoom" data-id="${p.id}" src="${esc(urls[0])}" onerror="this.remove()">${can ? rrHtml(p) : ''}`
      : `<div class="pph" data-act="genimg" data-id="${p.id}"><i>${busy ? ico('hourglass') : esc(p.emoji || '') || ico('photo')}</i><span>${esc(p.pic || '')}</span>${imgOn() ? `<em>${busy ? '生成中…' : '点击生成配图'}</em>` : ''}</div>`;
    const ks = [...Array(n).keys()];
    return `<div class="pgrid ${n === 2 || n === 4 ? 'c2' : ''}">${ks.map((k) => (urls[k]
      ? `<img class="pcell" data-act="zoom" data-id="${p.id}" src="${esc(urls[k])}" loading="lazy">`
      : `<div class="pcell" data-act="${imgOn() ? 'genimg' : ''}" data-id="${p.id}" data-i="${k}"><i>${busy ? ico('hourglass') : esc(p.emoji || '') || ico('photo')}</i><span>${esc((p.pics || [])[k] || '')}</span></div>`)).join('')}</div>${can && ks.some((k) => !urls[k]) ? rrHtml(p, '生成全部配图') : ''}`;
  };
  const waitHint = (f) => (pendingOf(f).length ? `<p class="tip">你有 ${pendingOf(f).length} 条帖子/评论等待回应,点 ↻ 刷新时一起回复</p>` : '');
  P.feed = (o) => {
    const app = o.app, f = feed(app), s = SOC[app], ld = loading === app;
    const empty = `<p class="emp">${ld ? '正在刷新…' : '还没有内容,点右上角 ↻ 刷新'}</p>`;
    if (app === 'pyq') return P.pyq(o);
    let body;
    if (app === 'xhs') body = `<div class="wf">${f.posts.map((p) => `<div class="xc" data-act="post" data-id="${p.id}"><div class="cv" style="background:linear-gradient(135deg,${grad(p)})">${p.imgUrl ? `<img src="${esc(p.imgUrl)}" onerror="this.remove()">` : ''}<i>${esc(p.emoji || '📝')}</i><p>${esc((p.title || p.content).slice(0, 28))}</p></div><b>${esc(p.title || p.content.slice(0, 24))}</b><small>${av(p.mine ? S.myAvatar || userAvatar() : nameAv(p.author), p.author, 'xs')}${esc(p.author)}<span>♡ ${p.likes}</span></small></div>`).join('')}</div>${f.posts.length ? '' : empty}`;
    const tw = (p) => `<div class="tw" data-act="post" data-id="${p.id}">${av(p.mine ? S.myAvatar || userAvatar() : nameAv(p.author), p.author)}<div><b>${esc(p.author)}</b><small>${app === 'weibo' ? ` · ${ago(p.ts)} 来自 微博` : ` @${esc(p.author.replace(/\s/g, '_').slice(0, 12))} · ${hm(p.ts)}`}</small><p>${esc(p.title ? '【' + p.title + '】' : '')}${esc(p.content)} ${p.tags.map((t) => `<u>#${esc(t.replace(/^#|#$/g, ''))}${app === 'weibo' ? '#' : ''}</u>`).join(' ')}</p>${zhHtml(p)}${picHtml(p)}<div class="ops">${trBtn(p)}<span>${ico('chat-bubble')} ${p.comments.length}</span><span>${ico('arrow-2-squarepath')} ${Math.floor(p.likes / 7)}</span><span class="${p.liked ? 'lk' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</span></div></div></div>`;
    // 微博: 点开一条热搜 → 这个词条下面的讨论
    if (o.p === 'hot') {
      const h = ((f.hot || {}).list || []).find((x) => x.title === o.t), l = f.posts.filter((p) => inTopic(p, o.t));
      return `<div class="app soc weibo">${nb('热搜', `<a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="hth"><b>#${esc(o.t)}#</b><p>${h ? `热度 ${heatS(h.heat)} · ` : ''}${l.length} 条讨论</p></div>${l.map(tw).join('') || `<p class="emp">${ld ? '正在看大家怎么说…' : '还没有内容,点右上角 ↻ 看看大家怎么说'}</p>`}</div></div>`;
    }
    if (app !== 'xhs') {
      const hl = (f.hot || {}).list || [];
      const hot = app === 'weibo' ? `<div class="hot"><h5>微博热搜<small>${f.hot ? ago(f.hot.ts) + '更新' : ''}</small></h5>${hl.slice(0, o.all ? 10 : 5).map((h, i) => `<a class="hr ${i < 3 ? 'top' : ''}" data-act="hot" data-i="${i}"><i>${i + 1}</i><span>${esc(h.title)}</span><small>${heatS(h.heat)}</small>${h.tag ? `<em class="t${'爆沸热新'.indexOf(h.tag)}">${esc(h.tag)}</em>` : ''}</a>`).join('') || `<p class="emp" style="padding:16px">${ld ? '正在刷新…' : '点右上角 ↻ 看看现在的热搜'}</p>`}${hl.length > 5 ? `<a class="hm" data-act="hotall">${o.all ? '收起' : '查看完整榜单'}</a>` : ''}</div>` : '';
      body = hot + (f.posts.map(tw).join('') || (hot ? '' : empty));
    }
    return `<div class="app soc ${app}">${nb(app === 'x' ? '𝕏' : s.name, `<a data-act="fmg" style="font-size:14px;margin-right:12px">管理</a><a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body">${waitHint(f)}${body}</div><a class="fab" data-act="compose">＋</a></div>`;
  };
  // 微信朋友圈(参照真实朋友圈: 封面 + 头像昵称 + 方头像蓝名字 + 配图 + 时间 + ·· 菜单 + 灰底赞/评论区)
  P.pyq = (o) => {
    const f = feed('pyq'), ld = loading === 'pyq';
    const posts = f.posts.map((p) => {
      const likers = (p.likers || []).concat(p.liked ? [userName()] : []);
      const cms = p.comments.map((c, i) => `<p data-act="pqr" data-id="${p.id}" data-i="${i}"><b>${esc(c.user)}</b>${c.to ? `回复<b>${esc(c.to)}</b>` : ''}: ${esc(c.text)}${c.wait ? ' <i>(等待回复)</i>' : ''}</p>`).join('');
      return `<div class="pq">${av(p.mine ? S.myAvatar || userAvatar() : nameAv(p.author), p.author)}<div><b class="pqn">${esc(p.author)}</b><p>${esc(p.content)}</p>${picHtml(p)}<div class="pqf"><small>${ago(p.ts)}${p.ghost ? ' · AI 代发' : ''}${p.mine ? '<a data-act="delp" data-id="' + p.id + '">删除</a>' : ''}</small>${o.menu === p.id ? `<div class="pqmn"><a data-act="like" data-id="${p.id}">${p.liked ? '取消' : '♡ 赞'}</a><a data-act="pqc" data-id="${p.id}">${ico('chat-bubble')} 评论</a></div>` : ''}<a class="pqd" data-act="pqm" data-id="${p.id}"><i></i><i></i></a></div>${likers.length || cms ? `<div class="pqbox">${likers.length ? `<p class="lk">♡ ${esc(likers.join(', '))}</p>` : ''}${cms}</div>` : ''}</div></div>`;
    }).join('');
    return `<div class="app soc pyq pyqv"><div class="pqnav"><a data-act="back">‹</a><span><a data-act="fmg" style="font-size:14px">管理</a><a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a><a data-act="compose">${ico('camera-fill')}</a></span></div><div class="body"><div class="pcov" data-act="up" data-k="pyqCover" style="${S.pyqCover ? `background-image:url(&quot;${esc(S.pyqCover)}&quot;)` : ''}" title="点击更换封面"></div><div class="pme"><b>${esc(userName())}</b>${av(S.myAvatar || userAvatar(), userName())}</div>${waitHint(f)}${posts || `<p class="emp">${ld ? '正在刷新…' : '点右上角 ↻ 看看大家在发什么'}</p>`}</div></div>`;
  };
  /* 帖子管理(朋友圈 / 小红书 / X 共用): 勾选后批量删除, 点开一条可以逐条删评论、清掉点赞 */
  P.hot = (o) => P.feed(o);
  P.fmg = (o) => {
    const f = feed(o.app), sel = o.sel || {}, n = Object.keys(sel).length;
    const rows = f.posts.map((p) => {
      const open = o.open === p.id, from = p.ghost ? 'AI 代发' : p.mine ? '我发的' : p.src != null ? '来自正文' : '手机生成';
      const cms = open ? `<div class="mgx">${(p.likers || []).length ? `<p>♡ ${esc(p.likers.join(', '))}<a data-act="mglk" data-id="${p.id}">清空点赞</a></p>` : ''}${p.comments.map((c, i) => `<p><b>${esc(c.user)}</b>${c.to ? ' 回复 ' + esc(c.to) : ''}: ${esc(c.text)}<a data-act="mgcd" data-id="${p.id}" data-i="${i}">删除</a></p>`).join('') || '<p>没有评论</p>'}</div>` : '';
      return `<div class="mgr"><a class="mgc${sel[p.id] ? ' on' : ''}" data-act="mgsel" data-id="${p.id}"></a><div data-act="mgopen" data-id="${p.id}"><b>${esc(p.author)}</b><small>${ago(p.ts)} · ${from} · ${p.comments.length} 条评论 ${open ? '▾' : '▸'}</small><p>${esc(((p.title ? '【' + p.title + '】' : '') + p.content).slice(0, open ? 400 : 60))}</p>${cms}</div></div>`;
    }).join('');
    return `<div class="app soc fmg">${nb('管理' + SOC[o.app].name, f.posts.length ? '<a data-act="mgall" style="font-size:14px">全选</a>' : '')}<div class="body">${rows || '<p class="emp">这里还没有内容</p>'}<p class="tip">点一条可以展开,逐条删除评论。删掉的内容不会再从正文里重新冒出来。</p></div>${f.posts.length ? `<div class="mgbar"><span>已选 ${n} 条</span><a data-act="mgdel" class="${n ? 'on' : ''}">删除所选</a></div>` : ''}</div>`;
  };
  P.post = (o) => {
    const p = feed(o.app).posts.find((x) => x.id === o.id); if (!p) return P.feed(o);
    const ld = loading === 'c' + p.id;
    return `<div class="app soc ${o.app} det">${nb(esc(p.author))}<div class="body">${o.app === 'xhs' ? (p.imgUrl ? `<img class="pimg" data-act="zoom" data-id="${p.id}" style="max-width:100%;max-height:none;width:100%;margin:0" src="${esc(p.imgUrl)}"><div style="padding:0 14px">${imgOn() && !p.mine ? rrHtml(p) : ''}</div>` : `<div class="cv big" style="background:linear-gradient(135deg,${grad(p)})" data-act="${imgOn() ? 'genimg' : ''}" data-id="${p.id}"><i>${imgBusy.has(p.id) ? '⏳' : esc(p.emoji || '📝')}</i>${imgOn() ? `<p style="font-size:12px;font-weight:400">${esc(p.pic || '')}<br>点击生成配图</p>` : ''}</div>`) : ''}<div class="pc">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}<p>${esc(p.content)}</p>${zhHtml(p)}${o.app !== 'xhs' ? picHtml(p) : ''}<p>${p.tags.map((t) => `<u>#${esc(t.replace(/^#|#$/g, ''))}</u>`).join(' ')}</p><div class="ops"><span class="${p.liked ? 'lk' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</span><span>${ico('chat-bubble')} ${p.comments.length}</span>${trBtn(p)}${p.ghost ? '<span>AI 代发</span>' : ''}${p.mine ? `<span data-act="delp" data-id="${p.id}">删除</span>` : ''}<span data-act="cnow">${ld ? '加载中…' : '立即看评论'}</span></div></div><h4>评论 ${p.wait ? '· 刷新列表时会有人回应' : ''}</h4>${p.comments.map((c, i) => `<div class="cm" data-act="cre" data-i="${i}">${av(c.me ? S.myAvatar || userAvatar() : nameAv(c.user), c.user, 'xs')}<div><b>${esc(c.user)}${c.to ? ' ▸ ' + esc(c.to) : ''}</b><p>${esc(c.text)}${c.wait ? ' <span class="wt">(等待回复)</span>' : ''}</p>${c.zh && TR.has(p.id) ? `<p class="zh">${esc(c.zh)}</p>` : ''}</div></div>`).join('') || '<p class="emp">还没有评论</p>'}</div><div class="inp"><input id="cmi" placeholder="${o.to ? '回复 ' + esc(o.to) : '说点什么…'}" enterkeyhint="send"><a class="snd" data-act="cmt">发送</a></div></div>`;
  };
  P.compose = (o) => `<div class="app soc ${o.app}">${nb('发布', '<a data-act="publish" class="pub">发布</a>')}<div class="body form">${o.app === 'xhs' ? '<label>标题(可选)<input id="pt"></label>' : ''}<label>正文<textarea id="pb" rows="7" placeholder="分享你的想法…"></textarea></label>${o.app === 'pyq' ? '' : '<label>话题(空格分隔,可选)<input id="pg"></label>'}<label>配图</label><a class="upbtn" data-act="cimg">${ico('photo')} 选择图片</a><a class="upbtn" data-act="cgen">${ico('sparkles')} AI 生成配图</a>${o.img ? `<img class="pimg" src="${esc(o.img)}">` : ''}<button data-act="ghost" style="background:#5e5ce6">${loading === 'ghost' ? '正在替你写…' : ico('sparkles') + ' 让 AI 替我写'}</button><p class="tip">正文里先写几个字,AI 会按这个方向写;写完还能再改。</p><p class="tip">发布后,下次点 ↻ 刷新时大家会来评论${S.cmtNow ? '(已开启"立即获得回复")' : ''}</p></div></div>`;
  // 搜索(可搜联系人名字和聊天记录); 从某个聊天的 ··· 进来只搜这个聊天, 从微信/通讯录进来搜全部
  P.csearch = (o) => {
    const q = (o.q || '').trim(), ql = q.toLowerCase(), res = [];
    if (q) (o.cid ? [contact(o.cid)] : D.contacts).forEach((c) => { ((D.archive || {})[c.id] || []).concat(chatOf(c.id)).forEach((m) => { if (m.from === 'sys') return; const t = msgText(m, c); if (t.toLowerCase().includes(ql)) res.push({ c, m, t }); }); });
    res.sort((x, y) => y.m.ts - x.m.ts);
    const cr = q && !o.cid ? D.contacts.filter((c) => (dname(c) + ' ' + cname(c)).toLowerCase().includes(ql)) : [];
    const dt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${hm(t)}`; };
    return `<div class="app">${nb(o.cid ? '搜索 · ' + esc(dname(contact(o.cid))) : '搜索')}<div class="body"><div class="srch"><input id="csq" placeholder="输入关键词" value="${esc(q)}" enterkeyhint="search"><a data-act="csgo">搜索</a></div>${cr.map((c) => `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>联系人${c.group ? ' · 群聊' : ''}</p></div></div>`).join('')}${cr.length && res.length ? '<div class="remh">聊天记录</div>' : ''}${res.slice(0, 80).map((r) => `<div class="row" data-act="csopen" data-cid="${r.c.id}" data-id="${r.m.id || ''}">${av(cavatar(r.c), cname(r.c))}<div><b>${esc(r.m.from === 'me' ? userName() : r.m.who ? aname(r.m.who) : dname(r.c))}${o.cid ? '' : ' · ' + esc(dname(r.c))}</b><p>${esc(r.t.slice(0, 90))}</p></div><small>${dt(r.m.ts)}</small></div>`).join('') || (cr.length ? '' : `<p class="emp">${q ? '没有找到' : '可以搜联系人名字、文字、语音、图片描述、转账备注等'}</p>`)}${res.length > 80 ? `<p class="emp">共 ${res.length} 条,只显示最近 80 条</p>` : ''}</div></div>`;
  };
  // 相册: 聊天里发过/收到的照片, 朋友圈、小红书、X 的配图(生成的和自己上传的)
  const albumList = () => {
    const out = [], seen = new Set(), add = (u, t, ts, by) => { if (u && !seen.has(u)) { seen.add(u); out.push({ u, t: String(t || ''), ts: ts || 0, by: by || '' }); } };
    D.contacts.forEach((c) => ((D.archive || {})[c.id] || []).concat(D.chats[c.id] || []).forEach((m) => { if (m.type === 'image' && m.url) add(m.url, m.text, m.ts, m.from === 'me' ? userName() : m.who || cname(c)); }));
    Object.keys(D.feeds || {}).forEach((k) => ((D.feeds[k] || {}).posts || []).forEach((p) => pUrls(p).forEach((u) => add(u, p.content || p.title, p.ts, p.author))));
    Object.keys(D.cmoms || {}).forEach((k) => (D.cmoms[k] || []).forEach((p) => pUrls(p).forEach((u) => add(u, p.content, p.ts, p.author))));
    return out.sort((x, y) => y.ts - x.ts);
  };
  P.album = (o) => {
    const l = albumList(), x = o.i != null ? l[o.i] : null;
    if (x) {
      const vk = seeKey(x.u), sv = (D.see || {})[vk] || '', sb = seeBusy.has(vk);
      return `<div class="app phv">${nb(`${o.i + 1} / ${l.length}`)}<div class="body"><img data-act="zoom" src="${esc(x.u)}"><p>${esc(x.by)}${x.ts ? ' · ' + ago(x.ts) : ''}</p>${x.t ? `<p>${esc(x.t.slice(0, 140))}</p>` : ''}${sv ? `<p style="text-align:left;max-width:300px;margin:10px auto 0;padding:9px 12px;border-radius:10px;background:rgba(0,0,0,.05);color:#333;font-size:13.5px;line-height:1.55;white-space:pre-wrap"><b style="display:block;font-size:11.5px;font-weight:600;color:#8e8e93;margin-bottom:2px">AI 识图</b>${esc(sv)}</p>` : sb ? '<p>AI 正在看这张图…</p>' : ''}<div class="tbtn"><a data-act="phnav" data-d="-1">‹ 上一张</a><a data-act="phwall" data-u="${esc(x.u)}" style="background:#34c759">设为壁纸</a><a data-act="phnav" data-d="1">下一张 ›</a></div><div class="tbtn" style="margin-top:10px"><a data-act="phwallta" data-u="${esc(x.u)}" style="background:#0a84ff">设为 ${esc(dname(contact(soloId())))} 的手机壁纸</a>${seeReady() ? `<a data-act="phsee" data-u="${esc(x.u)}" style="background:#5e5ce6">${sb ? '识图中…' : sv ? '重新识图' : 'AI 识图'}</a>` : ''}</div></div></div>`;
    }
    return `<div class="app">${nb('相册')}<div class="body">${l.length ? `<div class="albg">${l.map((p, i) => `<a data-act="phopen" data-i="${i}"><img src="${esc(p.u)}" loading="lazy"></a>`).join('')}</div>` : '<p class="emp">还没有照片<br>聊天里发的图片、朋友圈 / 小红书 / X 的配图会自动收进这里</p>'}</div></div>`;
  };
  P.find = (o) => {
    const cid = o.cid || soloId(), c = contact(cid), l = (D.loc[cid] || {}).now, hist = (D.loc[cid] || { hist: [] }).hist, ld = loading === 'loc';
    return `<div class="app find">${nb('查找', `<a data-act="locate" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="map">${l ? `<span class="pin">${av(cavatar(c), cname(c))}</span><span class="pulse"></span>` : ''}</div>
<div class="ppl">${D.contacts.filter((x) => !x.group).map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(dname(x))}</a>`).join('')}</div>
<div class="card">${l ? `<h3>${esc(l.place)}</h3><p>${esc(l.address)}</p><p>${esc(l.doing)}</p><small>${esc(l.distance)} · ${ico('battery-100')} ${l.battery}% · ${hm(l.ts)} 更新</small>` : `<p class="emp">${ld ? '正在定位…' : '点右上角 ↻ 定位 ' + esc(dname(c))}</p>`}</div>
${hist.length ? '<h4>历史位置</h4>' + hist.map((h) => `<div class="row"><div><b>${esc(h.place)}</b><p>${esc(h.doing)}</p></div><small>${hm(h.ts)}</small></div>`).join('') : ''}</div></div>`;
  };
  const songRow = (t, i, src) => `<div class="row" data-act="mplay" data-i="${i}" data-src="${src}"><i class="no">${M.cur && M.cur.id === t.id ? '♪' : i + 1}</i><div><b>${esc(t.name)}</b><p>${esc(t.artist)}</p></div><small data-act="fav" data-i="${i}" data-src="${src}">${isFav(t) ? '♥' : '♡'}</small></div>`;
  const sharedHtml = () => {
    const l = sharedList(), ch = charName(), min = (S.sharedMin || {})[cardName()] || 0;
    const rows = l.map((t, i) => `<div class="row" data-act="mplay" data-i="${i}" data-src="shared"><i class="no">${M.cur && M.cur.id === t.id ? '♪' : t.by === 'ta' ? ico('chat-bubble-fill') : i + 1}</i><div><b>${esc(t.name)}</b><p>${esc(t.artist)} · ${t.by === 'ta' ? esc(ch) + ' 点的' : '一起听过'}${t.n > 1 ? ' ' + t.n + ' 次' : ''}${t.say ? ` · “${esc(t.say)}”` : ''}</p></div><small data-act="shdel" data-i="${i}" style="font-size:14px;color:#c7c7cc">✕</small></div>`).join('');
    return `<h4>${ico('headphones')} 和 ${esc(ch)} 的共享歌单 · ${l.length} 首${min ? ' · 一起听了 ' + min + ' 分钟' : ''}${l.length ? ' <a data-act="shall" style="color:#fa233b">▶ 一起听这张歌单</a>' : ''}</h4>${rows || `<p class="emp">在播放页点"邀请 ${esc(ch)} 一起听",听过的歌会自动收进这里</p>`}`;
  };
  P.music = (o) => `<div class="app mus">${nb('音乐')}<div class="body"><div class="srch"><input id="mq" placeholder="搜索歌曲、歌手" value="${esc(o.q || '')}" enterkeyhint="search"><a data-act="msrv">${S.server === 'netease' ? '网易云' : 'QQ音乐'}</a><a data-act="msearch">搜索</a></div>
${loading === 'ms' ? '<p class="emp">搜索中…</p>' : M.res.length ? '<h4>搜索结果</h4>' + M.res.map((t, i) => songRow(t, i, 'res')).join('') : ''}${sharedHtml()}<h4>我喜欢的</h4>${S.favs.map((t, i) => songRow(t, i, 'fav')).join('') || '<p class="emp">搜到歌后点 ♡ 收藏</p>'}</div>
${M.cur ? `<div class="mini" data-act="player"><span class="cvr">${M.cur.pic ? `<img src="${esc(M.cur.pic)}" onerror="this.remove()">` : ''}</span><div><b>${esc(M.cur.name)}</b><p>${esc(M.cur.artist)}</p></div><a data-act="mtoggle">${M.audio && !M.audio.paused ? '❚❚' : '▶'}</a></div>` : ''}</div>`;
  P.player = () => {
    const t = M.cur; if (!t) return P.music({});
    const g = M.tog, ch = charName(), playing = M.audio && !M.audio.paused;
    const top2 = g ? `<div class="tog">${av(S.myAvatar || userAvatar(), userName())}<s></s>${ico('headphones')}<s></s>${av(cavatar(contact('main')), ch)}</div><p class="togt">和 ${esc(ch)} 一起听了 ${togMin()} 分钟</p>` : '';
    const say = g && (g.say || g.talking) ? `<div class="togs">${av(cavatar(contact('main')), ch)}<span>${g.talking && !g.say ? '…' : esc(g.say)}</span></div>` : '';
    const btn = g ? `<div class="togb"><a data-act="togpick">${g.talking ? '…' : 'TA 来点歌'}</a><a data-act="togtalk">聊聊这首</a><a data-act="togend" class="on">结束一起听</a></div>` : `<div class="togb"><a data-act="togstart" class="on">${ico('headphones')} 邀请 ${esc(ch)} 一起听</a></div>`;
    return `<div class="app ply">${nb('')}<div class="body">${top2}<div class="vinyl ${playing ? 'on' : ''}"><span>${t.pic ? `<img src="${esc(t.pic)}" onerror="this.remove()">` : ''}♪</span></div><h3>${esc(t.name)}</h3><p>${esc(t.artist)}</p><div class="lyr">${lyrHtml()}</div>${say}<div class="pg" data-act="seek"><i></i></div>
<div class="ctl"><a data-act="fav" data-src="cur">${isFav(t) ? '♥' : '♡'}</a><a data-act="mprev">${ico('backward-end-fill')}</a><a class="pp" data-act="mtoggle">${ico(playing ? 'pause-fill' : 'play-fill')}</a><a data-act="mnext">${ico('forward-end-fill')}</a><a data-act="mshare">↗</a></div>${btn}</div></div>`;
  };
  // 设置: 首页是分类列表, 几个大类, 点进去是这一类下面的各个小节(GRP 把 SEC 里的小节并成大类)

  P.set = (o) => {
    // 上传按钮放在输入框的 <label> 外面、单独一整行: 之前是标签里一个很小的右浮动链接, 点偏一点就变成聚焦输入框
    const f = (k, lb, ph, type) => `<label>${lb}<input data-set="${k}" ${type === 'n' ? 'type="number" step="any"' : type === 'pw' ? 'type="password"' : ''} value="${esc(S[k] == null ? '' : S[k])}" placeholder="${esc(ph || '')}"></label>${type === 'up' ? `<a class="upbtn" data-act="up" data-k="${k}">${ico('photo')} 上传图片</a>` : ''}`;
    const tg = (k, lb) => `<label class="tg">${lb}<input type="checkbox" data-set="${k}" ${S[k] ? 'checked' : ''}><i></i></label>`;
    const aud = (k, lb) => f(k, lb, '留空用默认声音;也可以填音频链接(mp3 等)') + `<a class="upbtn" data-act="upaud" data-k="${k}">${ico('tray-arrow-up-fill')} 上传音频(只保存在这台设备)</a><a class="upbtn" data-act="tonetest" data-k="${k}">${ico('play-fill')} 试听</a>`;
    const el = isEl(), oa = isOa(), nai = S.imgProv === 'nai', bbi = S.imgProv === 'bbi', bst = bbi ? bbiStatus() : null;
    const ttsRows = `<label>语音服务商<select data-set="ttsProv"><option value="minimax" ${el || oa ? '' : 'selected'}>MiniMax</option><option value="openai" ${oa ? 'selected' : ''}>OpenAI 兼容接口(中转站 / 自建)</option><option value="eleven" ${el ? 'selected' : ''}>ElevenLabs (11Labs)</option></select></label>` + (oa
      ? f('oaHost', '接口地址', 'https://xxx/v1 或完整的 /v1/audio/speech') + f('oaKey', '密钥(接口不需要可留空)', 'sk-...', 'pw') + f('oaModel', '模型', 'tts-1 / gpt-4o-mini-tts / 中转站给的模型名') + '<a class="upbtn" data-act="getmodels" data-k="tts">' + ico('arrow-clockwise') + ' 拉取模型列表</a>' + f('oaVoice', 'TA 的默认音色', 'alloy / nova / onyx … 或接口给的音色名') + f('oaUserVoice', '我的音色', '可留空') + '<p class="tip">适用于"兼容 OpenAI 格式"的语音接口:请求发到 接口地址/audio/speech。音色名以接口提供方的说明为准。</p>'
      : el
      ? f('elKey', 'ElevenLabs API Key', '', 'pw') + f('elHost', '接口域名', 'https://api.elevenlabs.io') + f('elModel', '模型', 'eleven_multilingual_v2 / eleven_flash_v2_5 / eleven_v3') + '<a class="upbtn" data-act="getmodels" data-k="tts">拉取模型列表</a>' + f('elVoice', 'TA 的默认音色 voice_id', '点下面的按钮选择,或手动粘贴') + '<a class="upbtn" data-act="elpick" data-k="elVoice">拉取音色并选择(TA 的)</a>' + f('elUserVoice', '我的音色 voice_id', '可留空') + '<a class="upbtn" data-act="elpick" data-k="elUserVoice">拉取音色并选择(我的)</a>'
      : f('ttsHost', '接口域名', 'https://api.minimaxi.com(国际版 https://api.minimax.io)') + f('ttsKey', 'API Key', '', 'pw') + f('ttsGroup', 'GroupId(旧版接口需要,可留空)', '') + f('ttsModel', '模型(可以手填:官方出了新型号,直接填它的名字就能用)', 'speech-02-hd') + '<a class="upbtn" data-act="getmodels" data-k="tts">选择模型</a>' + f('ttsVoice', 'TA 的默认音色 voice_id', 'female-shaonv') + f('ttsUserVoice', '我的音色 voice_id', 'male-qn-qingse'));
    const main = isMain();
    const modeBox = `<div class="mseg"><a data-act="mode" data-m="phone" class="${main ? '' : 'on'}">${ico('device-phone-portrait')} 小手机模式</a><a data-act="mode" data-m="main" class="${main ? 'on' : ''}">${ico('text-bubble-fill')} 正文气泡模式</a></div><p class="mtip">${main
      ? '正文照常写剧情,手机消息以气泡的形式穿插在正文中间。手机里发的消息会写进正文,由正文的 AI 回复;微信聊天不单独调用 API,写好几条后点 ↑ 一起发到正文。'
      : '手机自己向 AI 请求回复,聊天留在手机里,不占正文楼层,也不会掉格式。'}</p>${main
      ? ''
      : tg('autoReply', '发消息后自动让对方回复(关掉后点 ↑ 或"让TA说话"才回)') + tg('sync', '把微信记录同步给主线剧情') + tg('inline', '正文里出现手机内容时,也渲染成气泡')}`;
    const imgRows = `<label>生图服务<select data-set="imgProv"><option value="openai" ${nai || bbi ? '' : 'selected'}>OpenAI 兼容接口</option><option value="nai" ${nai ? 'selected' : ''}>NovelAI (NAI)</option><option value="bbi" ${bbi ? 'selected' : ''}>柏宝绘联动(用柏宝绘的后端和画师串)</option></select></label>` + (bbi
      ? `<p class="tip" style="text-align:left">${!bbiApi() ? '⚠ 没检测到柏宝绘插件。先在酒馆的"扩展"里安装并启用 柏宝绘(ST-BaiBai-Image)或它的二创版(R3),需要带公开接口的新版本;装好后刷新页面。' : bst && bst.configured ? '✓ 已连接柏宝绘:' + esc((bst.backend === 'nai' ? 'NovelAI' : 'ComfyUI') + ' · ' + (bst.model || '')) : '⚠ 已检测到柏宝绘,但它还没配置好:' + esc((bst && bst.reason) || '请到柏宝绘里配置出图后端')}</p>${tg('bbiSave', '生成的图同时存进柏宝绘的图库(关掉则只在小手机里)')}<p class="tip">出图用的是柏宝绘里当前的出图方案:模型、画师串、质量词、负面词、尺寸都在柏宝绘里改,小手机这边不用填 Key。下面"TA 的外貌"留空时,会用柏宝绘角色库里同名角色的外貌。</p>`
      : nai
      ? f('naiKey', 'NovelAI Token(留空 = 使用酒馆里已经保存的 NovelAI 密钥)', 'pst-...', 'pw') + f('naiModel', '模型(可以手填:官方出了新型号,直接填它的名字就能用)', 'nai-diffusion-5-full(V5) / nai-diffusion-4-5-full') + '<a class="upbtn" data-act="getmodels" data-k="img">选择模型</a>' + f('naiSize', '尺寸(宽x高)', '832x1216 竖图 / 1216x832 横图 / 1024x1024 方图') + f('naiSteps', '步数(超过 28 会额外消耗点数)', '28', 'n') + f('naiScale', '提示词相关度(Scale)', '5', 'n') + f('naiSampler', '采样器', 'k_euler_ancestral') + f('naiNeg', '负面提示词(留空用默认)', 'lowres, bad anatomy, bad hands, worst quality …') + f('imgStyle', '固定画风 / 质量词前缀(英文 tag,可选)', 'masterpiece, best quality, very aesthetic') + '<p class="tip">需要 NovelAI 订阅账号。Token 在 NovelAI 网站的 设置 → Account → Get Persistent API Token 里获取;已经在酒馆里连接过 NovelAI 的可以留空。用最新的 V5 模型(nai-diffusion-5-full)时建议在这里填 Token:留空走的是酒馆自带的 NovelAI 接口,酒馆版本旧的话不认新模型。</p>'
      : f('imgUrl', '接口地址', 'https://xxx/v1 或完整的 /v1/images/generations') + f('imgKey', '密钥', 'sk-...', 'pw') + f('imgModel', '模型', 'dall-e-3 / flux / gpt-image-1 …') + '<a class="upbtn" data-act="getmodels" data-k="img">' + ico('arrow-clockwise') + ' 拉取模型列表</a>' + f('imgSize', '尺寸', '1024x1024') + f('imgStyle', '固定画风前缀(英文,可选)', 'photo, iphone snapshot, natural light')) + f('imgMax', '每条帖子最多几张配图(1~9;每张图调用一次生图接口)', '3', 'n') + tg('imgAuto', '自动生成配图(刷新帖子时前 3 条;TA 的手机相册;购物搜索结果前 4 件)') + `<label>TA 的外貌(当前角色卡:${esc(cardName())};画到 TA 的时候带上,NovelAI 写英文 tag)<input data-look value="${esc(taLook())}" placeholder="1boy, short black hair, tall, black suit"></label>` + f('myLook', '我的外貌(画到"我"的时候带上:聊天里的"拍照"、我发帖的 AI 配图、TA 拍到我的照片;NovelAI 写英文 tag)', '1girl, long black hair, brown eyes, white dress');
    const sc = seeCfg(), seeOK = seeReady();
    const iconsRows = `<p class="tip" style="text-align:left">点一个图标可以上传自己的图片,或用 emoji / 文字代替。改完主屏立即生效;TA 的手机里同名的 App(微信、备忘录、相册、查找)也会跟着换。</p><div class="icgrid">${APP_ICONS.map((a) => { const id = a[0], v = cusIcon(id); const inner = v ? (typeof v === 'string' ? `<i class="cus" style="--cu:url('${cssu(v)}')"></i>` : `<i class="cus tx" style="--cb:${cssu(v.b || '#8e8e93')}">${esc(v.t)}</i>`) : a[2] === 'i-xhs' ? `<i class="i-xhs">${a[4]}</i>` : a[2] === 'i-x' ? `<i class="i-x">${G.x}</i>` : a[2] === 'i-cal' ? `<i class="i-cal"><u>周六</u><b>26</b></i>` : `<i class="${a[2]}">${ico(a[3])}</i>`; return `<div class="icopt${v ? ' set' : ''}" data-act="icset" data-id="${id}">${inner}<span>${a[1]}</span></div>`; }).join('')}</div><button data-act="icclr" style="background:#8e8e93;margin-top:14px">全部恢复默认图标</button>`;
    const seeRows = `${tg('seeOn', 'AI 识图:发图片时先让 AI 看图并写下内容描述(TA 据此知道图片里是什么);长按聊天里的图片、相册里看照片也能点"AI 识图"')}<div class="tbox"><b>识图用哪个接口</b><p>不用单独配置:和你聊天用的是同一个 AI 接口和模型 —— 上面的"独立 API"填了接口地址和模型就用它,没填就用酒馆当前的聊天补全 API。你用的模型能看图(如 gpt-4o、gemini-2.5-flash、qwen-vl-max、glm-4v、claude 3.5 以上),识图就能用;不能看图的模型会提示失败,发图时照旧手写描述。</p>${seeOK ? `<p class="ok">✓ 当前:${esc(sc.label)}</p>` : `<p class="warn">⚠ 现在还不能识图:${esc(sc.why || '先在 设置 → AI 接口 里选好模型')}</p>`}</div><p class="tip">每次识图会多调用一次 API(带图片的提问,回复最多 512 字)。识图结果会写进图片消息的描述里:聊天气泡、相册、正文气泡(正文气泡模式)里显示的都是这段描述。</p>`;
    const ck = D.clk, pn = pnow(), p2 = (n) => String(n).padStart(2, '0');
    const clkBox = `<div class="mseg"><a data-act="clkreal" class="${ck ? '' : 'on'}">现实时间</a><a data-act="clkcus" class="${ck ? 'on' : ''}">自定义时间</a></div><p class="mtip">${ck ? '手机上的日期和时间按下面设的来,并且会告诉 AI"现在"是什么时候。' : '手机上的日期和时间和现实一样。剧情不在现在这个时间时,可以改成自定义。'}</p>${ck ? `<label>手机现在的日期和时间<input type="datetime-local" id="clkv" value="${pn.getFullYear()}-${p2(pn.getMonth() + 1)}-${p2(pn.getDate())}T${p2(pn.getHours())}:${p2(pn.getMinutes())}"></label><label class="tg">让时间停在这一刻(关掉则从设定的时间开始照常往前走)<input type="checkbox" id="clkfz" ${ck.fix != null ? 'checked' : ''}><i></i></label><button data-act="clkset" style="background:#007aff">保存</button>` : ''}<p class="tip">只对当前这个聊天生效(每个聊天可以有自己的时间)。状态栏、主屏、日历和消息时间都会跟着变。</p>`;
    const SEC = [
      ['me', 'person-crop-circle-fill #007aff', '个人资料', '昵称、头像、零钱余额', `${f('nick', '我的昵称', '留空则使用酒馆用户名')}${f('myAvatar', '我的头像链接', '留空则使用酒馆头像', 'up')}<label>零钱余额<input data-bal type="number" value="${money(D.balance)}"></label>`],
      ['look', 'paintbrush-fill #ff2d55', '外观', '壁纸、聊天背景、挂饰、气泡颜色、手机大小', `${f('wall', '主屏壁纸', '留空使用默认壁纸', 'up')}${f('lockBg', '锁屏壁纸', '留空则和主屏相同', 'up')}${f('chatBg', '聊天背景', '留空为默认', 'up')}${f('pyqCover', '朋友圈封面', '留空为默认', 'up')}${tg('iconGlass', '主屏图标用毛玻璃风格(关掉是彩色图标)')}<h4>主屏图标美化</h4>${iconsRows}${tg('charmOn', '显示手机挂饰')}${f('charm', '挂饰吊坠(emoji 或图片)', '🧸', 'up')}<label>串珠颜色<input type="color" data-set="bead" value="${esc(S.bead)}"></label><label>我的气泡颜色<input type="color" data-set="bubbleColor" value="${esc(S.bubbleColor || '#95ec69')}"></label>${tg('autoDark', '夜间自动切换深色模式(22:00-07:00)')}${tg('lock', '显示锁屏和通知')}${f('zoom', '手机大小(0.5 ~ 1,越小越不挡屏幕)', '1')}`],
      ['time', 'timer #5ac8fa', '日期与时间', '用现实时间,或给这个聊天设一个剧情里的时间', clkBox],
      ['css', 'square-pencil #ff9500', '自定义美化', '用自己的 CSS 改主屏、聊天界面、正文气泡的样子', `${tg('cssOn', '启用自定义美化')}<label>手机界面 CSS(主屏、微信、聊天、各个 App;只影响小手机)<textarea data-set="css" rows="8" spellcheck="false" placeholder="/* 例:把我的聊天气泡改成粉色 */&#10;.msg.me .bb { background: #ffc0cb; }">${esc(S.css || '')}</textarea></label><a class="upbtn" data-act="upcss" data-k="css">${ico('tray-arrow-up-fill')} 上传 CSS 文件(替换上面的内容)</a><label>正文气泡 CSS(正文里穿插的气泡;选择器请以 #chat .mp- 开头,否则会影响到酒馆页面)<textarea data-set="cssInline" rows="5" spellcheck="false" placeholder="#chat .mp-b { border-radius: 18px; }">${esc(S.cssInline || '')}</textarea></label><a class="upbtn" data-act="upcss" data-k="cssInline">${ico('tray-arrow-up-fill')} 上传 CSS 文件(替换上面的内容)</a><button data-act="csstpl" style="background:#007aff">下载模板(带各个页面的选择器说明)</button><button data-act="cssexp" style="background:#34c759">导出我现在的美化(可以分享给别人)</button><button class="danger" data-act="cssclr">清空自定义美化</button><p class="tip">改完点一下输入框外面就生效。美化把界面改坏、点不到设置时:点酒馆助手里的「手机位置重置」按钮,会暂时关闭自定义美化。别人分享的 CSS 请确认来源可信再用。</p>`],
      ['role', 'person-2-fill #af52de', '人设与多人卡', '补充人设、说话风格、多人卡角色名单', `<p class="tip">当前角色:${esc(charName())}</p><label>补充人设 / 说话风格(只对这个角色生效,所有手机功能都会带上)<textarea data-persona rows="4" placeholder="例:说话冷淡简短,从不用表情包;叫我&quot;喂&quot;;不会主动转账;生气时只回句号">${esc(personaExtra())}</textarea></label>${stGroup() ? `<p class="wm2" style="text-align:left;margin:10px 0 0">当前是酒馆群聊,成员自动读取:${esc(cast().join('、'))}。主聊天就是群聊,每个成员也有单独的联系人。</p>` : `<label>多人卡:这张卡里的角色名(用逗号分隔;填 2 个以上,主聊天会变成群聊,每个角色另有单独的联系人)<input data-cast value="${esc(cast().join(','))}" placeholder="例如:沈砚,周屿,林晚"></label>`}`],
      ['auto', 'hand-raised-fill #ff9f0a', '角色自主行为', 'TA 主动找我、来电、发表情包、加好友、偷看手机、写日记', `${tg('autoOn', '允许角色自主行为(总开关:关掉后,下面的不管开没开都不生效)')}<div${S.autoOn === false ? ' style="opacity:.4"' : ''}>${tg('idleOn', '很久没动静时,TA 偶尔主动发微信找我(小手机模式)')}${S.idleOn ? f('idleMin', '多少分钟没动静算"很久"(最少 5)', '30', 'n') : ''}${tg('callIn', 'TA 可以主动给我打电话(小手机模式;可接听或拒绝)')}${tg('stkTa', 'TA 可以发表情包(关掉后 TA 不再发表情包,我自己照常能发)')}${tg('freqOn', '剧情里的角色可以主动加我微信(发好友申请;被我拉黑的人也可能重新申请)')}${tg('peekMe', '允许 TA 偷看我的手机(备忘录、我发过的照片,剧情里 TA 有机会时能看到)')}${tg('diaryOn', '随机让 TA 写日记(偶尔自己写一篇备忘录)')}${tg('listenTalk', '一起听歌时 TA 会对每首歌说句话(每首调用一次 API)')}${tg('remTalk', '提醒事项到点时,TA 也来提醒我')}</div><p class="tip">天气 App 里的"每天主动关心天气"也归这个总开关管。</p>`],
      ['chat', 'chat-bubble-2-fill #34c759', '聊天模式', '小手机模式 / 正文气泡模式、自动回复、聊天总结', `${modeBox}${inlineOn() ? tg('inlineStrong', '每一楼都强调手机格式(旧行为;开了容易每层楼都出气泡)') : ''}${tg('trOn', '外语消息带翻译(AI 写外语消息时顺手附上译文,不额外调用 API。小手机里点气泡右下角的"翻译",正文气泡点一下气泡)')}${S.trOn !== false ? f('trLang', '翻译成什么语言', '留空 = 简体中文') + tg('trApi', '没有自带译文的外语消息(以前的消息、我自己发的)也能点"翻译"(每条调用一次 API)') : ''}${tg('autoSum', '智能总结聊天记录(每20条总结一次,5次后二次总结)')}`],
      ['noti', 'bell-fill #ff3b30', '通知与铃声', '提示音、震动、来电铃声', `${tg('sound', '新消息提示音')}${aud('tone', '消息提示音')}${tg('vib', '新消息和来电时震动(安卓手机浏览器;iPhone 不支持)')}<a class="upbtn" data-act="tonetest" data-k="vib">${ico('waveform')} 试一下震动</a><h4>来电</h4>${aud('ring', '来电铃声(响到接听或挂断)')}`],
      ['ai', 'wand-stars #5856d6', 'AI 接口', '默认跟随酒馆当前 API;也可以单独指定接口', `${tg('api', '允许小手机调用 API(关闭后社交、查找、通话等都不再请求 AI)')}${tg('usePreset', '生成时使用酒馆预设(需要破限时开启)')}${tg('aiStream', '手机请求使用流式(接口只支持流式时开启;遇到 not valid JSON 报错会自动开启)')}<label>自定义提示词 / 破限词(可选;手机的每一次请求都会放在最前面。只想用酒馆预设里的破限,开上面的"使用酒馆预设"就行)<textarea data-set="jb" rows="4" placeholder="留空则不加">${esc(S.jb || '')}</textarea></label>${f('ctxN', '参考主线剧情的楼层数', '', 'n')}${f('histN', '参考微信记录条数', '', 'n')}<h4>独立 API(可选,留空则用酒馆当前 API)</h4>${f('apiUrl', '接口地址', 'https://xxx/v1')}${f('apiKey', '密钥', 'sk-...', 'pw')}${f('apiModel', '模型名', '可手动填写,或点下面的按钮选择')}<a class="upbtn" data-act="getmodels" data-k="api">${ico('arrow-clockwise')} 拉取模型列表</a>`],
      ['soc', 'globe #32ade6', '社交平台', '朋友圈、小红书、微博、X、购物', `${tg('aiPost', '允许 AI 替我发帖(朋友圈 / 小红书 / 微博 / X,会标注"AI 代发")')}${tg('cmtNow', '我发帖/评论后立即获得回复(关掉则等下次刷新时一起回复,省 API)')}${tg('xAdult', 'X 以成人向内容为主(仅限成年角色)')}<label>小红书的自定义提示词(留空用默认;写你想要的内容方向和风格,刷新小红书时生效)<textarea data-set="pXhs" rows="3" placeholder="例:多发校园八卦和探店,语气夸张,少用 emoji">${esc(S.pXhs || '')}</textarea></label><label>微博的自定义提示词(留空用默认)<textarea data-set="pWb" rows="3" placeholder="例:以娱乐圈八卦和超话为主,热搜多一些明星相关">${esc(S.pWb || '')}</textarea></label><label>X 的自定义提示词(留空用默认)<textarea data-set="pX" rows="3" placeholder="例:以游戏圈和同人圈的讨论为主">${esc(S.pX || '')}</textarea></label>${tg('shopAdult', '购物/外卖可以出现成人用品(仅限成年角色)')}`],
      ['img', 'photo-fill #ff9500', '生图', '朋友圈 / X / 小红书配图:OpenAI 兼容接口或 NovelAI', imgRows],
      ['see', 'eye-fill #5856d6', 'AI 识图', '用聊天同一个模型看图:发图时自动识别图片内容;长按图片、相册里也能识图', seeRows],
      ['tts', 'mic-fill #00c7be', '语音', 'MiniMax / ElevenLabs / OpenAI 兼容接口,朗读语音消息', `${tg('ttsOn', '开启语音:点语音消息会朗读')}${tg('ttsAuto', '对方发来语音消息时自动播放')}${ttsRows}${f('ttsSpeed', el ? '语速(0.7~1.2)' : oa ? '语速(0.25~4,1 是正常)' : '语速(0.5~2)', '1', 'n')}<p class="tip">每个联系人可在聊天右上角 ··· 里单独设置音色</p><button data-act="ttstest" style="background:#5e5ce6">试听 TA 的声音</button>`],
      ['other', 'square-grid-2x2-fill #8e8e93', '其他', '表情包线路、音乐接口', `<label>表情包线路(图片裂了就换)<select data-set="cdn">${CDNS.map((c, i) => `<option value="${i}" ${+S.cdn === i ? 'selected' : ''}>线路${i + 1} · ${c.split('/')[2]}</option>`).join('')}</select></label><label>音乐接口(一行一个,按顺序尝试)<textarea data-set="musicApi" rows="4">${esc(S.musicApi.join('\n'))}</textarea></label>`],
      ['data', 'tray-full-fill #636366', '数据与诊断', '多端同步、导入导出、密钥保存位置、清空', `<p class="tip">多端同步:聊天里的手机数据跟着聊天存在酒馆;设置(人设、歌单、表情、音色、各 API 密钥等)也会自动存到酒馆服务器,换设备登录同一个酒馆、刷新页面就能读到。手机位置和大小、阅读里的小说、上传的铃声只留在本机。</p>${tg('keyLocal', 'API 密钥和独立接口地址只存在本机(不同步到酒馆服务器;换设备要重新填)')}<button data-act="stor" style="background:#8e8e93">查看本机存储占用 / 清理</button><button data-act="expd" style="background:#34c759">导出手机数据(本聊天 + 设置)</button><button data-act="impd" style="background:#ff9f0a">导入手机数据</button><p class="tip">导出文件不含各种 API 密钥;导入会覆盖本聊天的手机数据。阅读里的小说存在本机,不随数据导出。</p>
<button data-act="rebuild" style="background:#5e5ce6">从正文重建手机消息(消息丢了、对不上时用)</button><p class="tip">每次保存都会在这台设备的浏览器里留一份备份;酒馆重启导致没存上时,下次打开聊天会自动恢复。换了设备或清了浏览器数据时,可以用上面的按钮按正文重新导入。</p><button data-act="diag" style="background:#007aff">诊断正文气泡(结果可发给作者)</button><button class="danger" data-act="wipe">清空本聊天的手机数据</button>`],
    ];
    // 大类: [id, 图标, 标题, 副标题, 包含的小节 id]; 大类 id 沿用第一个小节的 id
    const GRP = [
      ['me', 'person-crop-circle-fill #007aff', '个人资料', '昵称、头像、零钱余额', ['me']],
      ['look', 'paintbrush-fill #ff2d55', '外观与美化', '壁纸、挂饰、气泡颜色、手机大小、自定义图标与 CSS', ['look', 'css']],
      ['role', 'person-2-fill #af52de', '角色与时间', '补充人设、多人卡名单、剧情里的日期时间', ['role', 'time']],
      ['auto', 'hand-raised-fill #ff9f0a', '角色自主行为', 'TA 主动找我、来电、发表情包、加好友、偷看手机、写日记', ['auto']],
      ['chat', 'chat-bubble-2-fill #34c759', '聊天与通知', '小手机 / 正文气泡模式、自动回复、提示音、来电', ['chat', 'noti']],
      ['ai', 'wand-stars #5856d6', 'AI 接口、生图与语音', '聊天用的 API、生图接口、AI 识图、朗读语音的接口', ['ai', 'img', 'see', 'tts']],
      ['soc', 'globe #32ade6', '社交与其他功能', '朋友圈、小红书、微博、X、购物、表情包线路、音乐接口', ['soc', 'other']],
      ['data', 'tray-full-fill #636366', '数据与诊断', '多端同步、导入导出、密钥保存位置、清空', ['data']],
    ];
    const foot = `<p class="wm2">© ${WM} · 原创脚本,禁止抄袭、盗用与倒卖</p>`;
    const row = (id, ic, t, sub) => `<div class="row srow" data-act="setsec" data-s="${id}"><i style="background:${ic.split(' ')[1]}">${ico(ic.split(' ')[0])}</i><div><b>${t}</b><p>${sub}</p></div><small>›</small></div>`;
    // 和主屏统一: 开着毛玻璃风格时, 设置页也是透出壁纸的磨砂玻璃
    const gls = S.iconGlass !== false ? ' gls' : '';
    if (!o.id) return `<div class="app set${gls}">${nb('设置')}<div class="body"><div class="sgrp">${GRP.map((s) => row(s[0], s[1], s[2], s[3])).join('')}</div><div class="sgrp" style="margin-top:14px">${row('news', 'sparkles #ff9500', '本次更新', 'V' + ver(NEWS[0].v) + ' 更新了什么,以及之前的更新')}${upd ? row('upd', 'arrow-clockwise #ff3b30', '立即更新到 V' + ver(upd.b), '不用刷新页面,点一下就换成新版本') : row('upd', 'arrow-clockwise #8e8e93', '检查更新', '当前 V' + ver(BUILD) + ';有新版本时可以不刷新页面直接更新')}</div>${foot}</div></div>`;
    // 旧的小节 id(css / time / img …)也认: 落到包含它的大类
    const g = GRP.find((x) => x[0] === o.id) || GRP.find((x) => x[4].includes(o.id));
    const secs = g ? g[4].map((id) => SEC.find((s) => s[0] === id)) : SEC;
    return `<div class="app set${gls}">${nb(g ? g[2] : '全部设置')}<div class="body form">${secs.length > 1 ? secs.map((s) => `<h3 class="sh">${s[2]}</h3>${s[4]}`).join('') : secs[0][4]}${foot}</div></div>`;
  };

  /* ---------- 群聊 / 通话 / 查手机 / 日历 / 购物 / 锁屏 ---------- */
  const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function parseGroup(text, c) {
    const out = [];
    String(text || '').split(/\n/).forEach((l) => {
      l = l.trim(); if (!l) return;
      const m = l.match(/^([^:：\[\]【】]{1,24})[:：]\s*(.+)$/);
      // 既没有"名字:"也没有标签的行、或冒号前其实是一句话的行, 都是旁白, 不进聊天
      if (m ? /[，。！？!?…]/.test(m[1]) : !/^[\[【]/.test(l)) return;
      const who = m ? splitWho(m[1])[0] : (c.members[0] || '群友');   // "张三→李四"只取发言人
      const msg = parseReply(m ? m[2] : l, who, true)[0];
      if (msg) { if (!msg.act) msg.who = who; out.push(msg); }
    });
    return out.slice(0, 14);
  }
  // 来电: TA 主动打过来(手机请求的回复里带 [来电] / [视频来电] 时触发); 30 秒不接算未接
  function incoming(cid, video, say) {
    if (nav.some((x) => x.p === 'call')) return;
    const o = { p: 'call', cid, video: !!video, st: 'in', in: 1, log: [], t0: 0, first: String(say || '').trim() };
    locked = false; panel = ''; sheet = null; go(o);
    notify(cname(contact(cid)) + ': ' + (video ? '邀请你视频通话' : '邀请你语音通话'), cid);
    // 铃声: 设置了来电铃声就循环播放到接听/挂断, 否则每隔两秒"叮咚"一次; 震动同步
    let ra = null, n = 0;
    if (S.sound && S.ring) playTone('ring', true).then((a) => { ra = a; if (a && o.st !== 'in') a.pause(); });
    const iv = win.setInterval(() => {
      if (o.st !== 'in') { win.clearInterval(iv); if (ra) { try { ra.pause(); } catch (e) { /* */ } } return; }
      if (++n % 5) return;
      if (ra) vibe([220, 120, 220]); else ping(true);
    }, 400);
    setTimeout(() => {
      if (o.st !== 'in') return;
      o.st = 'miss'; const i = nav.indexOf(o); if (i > 0) nav.splice(i, 1);
      push(cid, { from: 'sys', type: 'text', text: '未接来电' }); render();
    }, 30000);
  }
  function startCall(cid, video) { const o = { p: 'call', cid, video, st: 'ring', log: [], t0: 0 }; go(o); callTurn(o); }
  async function callTurn(o) {
    const c = contact(o.cid), name = cname(c), kind = o.video ? '视频' : '语音';
    o.wait = true; render();
    try {
      const sys = `【${kind}通话模式】现在不是写小说。${userName()}正在和「${name}」${kind}通话。${o.in ? `这通电话是「${name}」主动打给${userName()}的,${userName()}已经接起来了。` : ''}你只扮演「${name}」,只输出TA在电话里说的话,口语化,1~3句;可以用(括号)简短描写语气、背景音${o.video ? '或镜头里看到的画面' : ''}。${o.st === 'ring' ? `这是${userName()}刚拨过来的电话:如果按剧情和人设「${name}」此刻不会接或不方便接,只输出"未接"两个字;否则输出接起电话后说的第一句话。` : ''}不要输出其他任何内容。`;
      const out = await ai(sys, `【最近的微信记录】\n${chatOf(o.cid).slice(-10).map((m) => line(m, c)).join('\n') || '(无)'}\n【本次通话】\n${o.log.map((l) => (l.me ? userName() : name) + ': ' + l.t).join('\n') || (o.in ? '(对方打来的电话,刚接通)' : '(刚拨出)')}\n\n请输出「${name}」接下来说的话。`);
      if (top() !== o) return;
      if (o.st === 'ring') { if (/^\s*["“「]?未接/.test(out)) { o.st = 'no'; o.wait = false; render(); return; } o.st = 'on'; o.t0 = Date.now(); }
      const said = out.replace(new RegExp('^' + reEsc(name) + '\\s*[:：]\\s*'), '').trim();
      o.log.push({ t: said });
      if (S.ttsOn) speak(said, name);
    } catch (e) { toast(e.message || String(e)); if (o.st === 'ring') o.st = 'no'; }
    o.wait = false; if (top() === o) render();
  }
  P.call = (o) => { const c = contact(o.cid); return `<div class="app call"><div class="body"><div class="cav">${av(cavatar(c), dname(c))}</div><h3>${esc(dname(c))}</h3><p class="cst">${o.st === 'in' ? (o.video ? '邀请你视频通话…' : '邀请你语音通话…') : o.st === 'ring' ? '正在呼叫…' : o.st === 'no' ? '对方未接听' : (o.video ? '视频通话中' : '语音通话中')}</p><div class="clog">${o.log.map((l) => `<p class="${l.me ? 'me' : ''}">${esc(l.t)}</p>`).join('')}${o.wait && o.st === 'on' ? '<p>…</p>' : ''}</div></div>${o.st === 'on' ? '<div class="inp"><input id="cli" placeholder="对着电话说点什么…" enterkeyhint="send"><a class="snd" data-act="csay">说</a></div>' : ''}${o.st === 'in' ? '<div class="cbtn"><a class="hang" data-act="hang">' + ico('phone-down-fill') + '</a><a class="hang ans" data-act="callok">' + ico('phone-fill') + '</a></div>' : '<a class="hang" data-act="hang">' + ico('phone-down-fill') + '</a>'}</div>`; };
  const PEEK = { memo: ['备忘录', '备忘录里的 5 条内容(待办、随手记、没发出去的话等)'], album: ['相册', '相册里最近的 6 张照片(title 写一个代表照片的 emoji,content 写照片内容描述;每张再多写两个字段:"prm" 写这张照片的英文生图提示词(逗号分隔的短语:画面里的人或物、动作表情、场景、光线),"me" 表示照片里拍的是不是{me}(true / false)。其中可以有一两张是TA拍的或偷拍的{me}{look})'], web: ['浏览记录', '浏览器最近的 7 条浏览或搜索记录'], buy: ['购物记录', '最近的 5 条购物或外卖订单(title 写商品标题,content 写规格和备注;每条再多写几个字段:"price" 实付金额数字,"shop" 店铺名,"plat" 写 淘宝 / 京东 / 美团外卖 之一,"st" 订单状态,如 交易成功 / 卖家已发货 / 待收货 / 已送达)'], av: ['MissAV', '在成人视频网站上最近的 6 条观看记录(title 写片名,content 写标签、时长,以及一句TA为什么点开或看到哪里的备注;只写到片名和标签的程度,不要写露骨细节;内容不得涉及未成年人或在校学生;如果按设定TA未成年或绝不会看这类内容,就只输出空数组 [])'] };
  const genPeek = (cid, kind) => kind === 'mom' ? genMoms(cid) : withLoad('peek', async () => {
    const name = cname(contact(cid));
    const j = await aiJSON(`【查看手机】现在不是写小说。请根据人设、世界观和当前剧情,生成「${name}」手机${PEEK[kind][1].replace(/\{me\}/g, userName()).replace('{look}', lookHint())},要符合TA的性格和最近的经历,可以透露TA没说出口的心思。只输出 JSON 数组,不要其他文字:[{"title":"标题","content":"内容","time":"时间,如 昨天 23:41"}]`, `生成${name}的${PEEK[kind][0]}。`);
    const arr = (Array.isArray(j) ? j : j.items || []).map((x) => Object.assign({ title: String(x.title || ''), content: String(x.content || ''), time: String(x.time || '') }, kind === 'album' ? { prm: String(x.prm || ''), me: x.me === true || x.me === 'true' } : kind === 'buy' ? { price: Math.abs(parseFloat(x.price)) || 0, shop: String(x.shop || '').slice(0, 20), plat: String(x.plat || '').slice(0, 6), st: String(x.st || '').slice(0, 8) } : {}));
    if (!arr.length) throw new Error(kind === 'av' ? 'TA 的手机里没有这类记录' : '没有生成出内容,请重试');
    const box = D.peek[cid] || (D.peek[cid] = {});
    if (kind === 'album') {
      // 刷新相册: 新照片排在前面, 以前已经画出来的照片留着(最多 PK_ALB 张; 超了先丢最旧的, 正当壁纸的那张不丢)
      const wall = ((D.pwall || {})[cid] || {}).u, kept = (box.album || []).filter((x) => x.url);
      while (arr.length + kept.length > PK_ALB) { let j = kept.length - 1; while (j >= 0 && kept[j].url === wall) j--; if (j < 0) break; kept.splice(j, 1); }
      box.album = arr.concat(kept);
    } else box[kind] = arr;
    saveD();
    // 开了"自动生成配图": 相册刷新后把照片一张张画出来
    if (kind === 'album' && imgOn() && S.imgAuto) setTimeout(() => peekImgAll(cid), 50);
  });
  /* TA 相册里的照片: 用生图接口画出来(it.url)。拍的是我(it.me)时带上设置里"我的外貌";
     这种照片画出来后, 没手动给 TA 设过壁纸的话, 有一半可能被 TA 设成手机壁纸(D.pwall[cid] = {u, auto}) */
  const pkBusy = new Set(), PK_ALB = 20;
  async function peekImg(cid, i, force) {
    const it = ((D.peek[cid] || {}).album || [])[i], key = cid + ':' + i;
    if (!it || pkBusy.has(key) || (it.url && !force)) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    pkBusy.add(key); render();
    try {
      const u = await genImage(it.prm ? (it.me && myLook() ? myLook() + ', ' : '') + it.prm : await picPrompt(it.content, it.me));
      if (((D.peek[cid] || {}).album || [])[i] === it) {
        const was = it.url;
        it.url = u; D.pwall = D.pwall || {};
        const w = D.pwall[cid];
        if (w && was && w.u === was) w.u = u;   // 这张正当着壁纸: 重新生成后壁纸跟着换成新图
        if (it.me && (!w || w.auto) && Math.random() < 0.5) { D.pwall[cid] = { u, auto: 1 }; toast(`${dname(contact(cid))} 把你的照片设成了手机壁纸`); }
        saveD();
      }
    } catch (e) { toast(e.message || String(e)); }
    pkBusy.delete(key); render();
  }
  // TA 购物记录里的商品图
  async function peekBuyImg(cid, i) {
    const it = ((D.peek[cid] || {}).buy || [])[i], key = cid + ':buy:' + i;
    if (!it || pkBusy.has(key)) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    pkBusy.add(key); render();
    try { const u = await genImage((await picPrompt(it.title)) + ', product photo, clean background'); if (((D.peek[cid] || {}).buy || [])[i] === it) { it.url = u; saveD(); } } catch (e) { toast(e.message || String(e)); }
    pkBusy.delete(key); render();
  }
  async function peekImgAll(cid) { const l = (D.peek[cid] || {}).album || []; for (let i = 0; i < l.length; i++) if (!l[i].url && (D.peek[cid] || {}).album === l) await peekImg(cid, i); }
  /* 随机让 TA 写日记: 15% 概率, 最多 30 分钟触发一次 */
  let diaryT = 0;
  function tryDiary() {
    if (!au('diaryOn') || !S.api || Date.now() - diaryT < 1800000) return;
    if (Math.random() > 0.15) return;
    diaryT = Date.now();
    // 多人卡: 随机挑一个角色写, 记在那个角色的手机里
    const dcs = D.contacts.filter((c) => c.cast && cast().includes(c.name)), dc = dcs.length ? rnd(dcs) : null, did = dc ? dc.id : 'main', dn = dc ? dc.name : charName();
    withLoad('peek', async () => {
      const j = await aiJSON(`【日记】现在不是写小说。请根据「${dn}」的人设、性格、世界观和当前剧情(包括与${userName()}的关系和最近发生的事),为TA写一篇手机备忘录(日记/随笔/to-do/吐槽等),200 字以内,要符合TA的语气和心境,可以透露TA没说出口的心思。只输出 JSON,不要其他文字:{"title":"标题","content":"内容","time":"时间,如 昨天 23:41"}`, '写一篇日记');
      if (j && j.title && j.content) {
        const o = D.peek[did] || (D.peek[did] = {});
        o.memo = o.memo || [];
        o.memo.unshift({ title: String(j.title), content: String(j.content), time: String(j.time || hm()) });
        o.memo.length = Math.min(o.memo.length, 10);
        saveD();
      }
    });
  }
  /* TA 手机里 TA 自己的朋友圈: 公开的同时出现在你的朋友圈里; "仅自己可见 / 分组可见"的只有偷看 TA 手机才看得到 */
  PEEK.mom = ['朋友圈', ''];
  const genMoms = (cid) => withLoad('peek', async () => {
    const name = cname(contact(cid)), dref = D;
    const j = await aiJSON(`【查看手机·TA的朋友圈】现在不是写小说。请根据人设、世界观和当前剧情,生成「${name}」自己发过的 4~6 条微信朋友圈(从近到远),要符合TA的性格、发圈习惯和最近的经历。其中可以有"仅自己可见"或"部分可见(屏蔽了${userName()})"的,写TA不想让${userName()}看到的心思;按人设很少发圈的人就少发、写得克制。${noMeHint()}${(() => { const m = feedMemo('pyq', 6, momsOf(cid)); return m ? `\nTA 之前发过的朋友圈(从旧到新,已经发生过):\n${m}\n新生成的要接着这些:近况、口吻前后一致,不要重复发过的内容。\n` : ''; })()}只输出 JSON 数组,不要其他文字:[{"content":"配文","pic":"配图画面描述,可为空","emoji":"一个代表配图的emoji","vis":"公开 / 仅自己可见 / 部分可见","ago":"距今多少分钟,数字","likers":["点赞的熟人"],"comments":[{"user":"熟人","text":"评论"}]}]`, `看看${name}的朋友圈。`);
    if (D !== dref) return;
    const arr = (Array.isArray(j) ? j : j.posts || []).map((x) => { const p = noMe(normPost(Object.assign({}, x, { author: name, likes: 0 }))); p.vis = String(x.vis || '公开'); p.ts = Date.now() - (Math.abs(parseInt(x.ago, 10)) || 60) * 60000; return p; }).filter((p) => p.content);
    if (!arr.length) throw new Error('没有生成出内容,请重试');
    D.cmoms = D.cmoms || {};
    D.cmoms[cid] = arr.filter((p) => !/公开/.test(p.vis)).concat(D.cmoms[cid] || []).slice(0, 20);
    const f = feed('pyq'); f.posts = f.posts.concat(arr.filter((p) => /公开/.test(p.vis))).sort((a, b) => b.ts - a.ts).slice(0, 40);
    saveD();
  });
  const momsOf = (cid) => { const name = cname(contact(cid)); return feed('pyq').posts.filter((p) => p.author === name).concat((D.cmoms || {})[cid] || []).sort((a, b) => b.ts - a.ts); };
  const momHtml = (p, c) => `<div class="pq">${av(cavatar(c), cname(c))}<div><b class="pqn">${esc(p.author)}</b><p>${esc(p.content)}</p>${picHtml(p)}<div class="pqf"><small>${ago(p.ts)}${p.vis && !/公开/.test(p.vis) ? ' · ' + ico('lock-fill') + esc(p.vis) : ''}</small></div>${(p.likers || []).length || p.comments.length ? `<div class="pqbox">${(p.likers || []).length ? `<p class="lk">♡ ${esc(p.likers.join(', '))}</p>` : ''}${p.comments.map((cm) => `<p><b>${esc(cm.user)}</b>${cm.to ? `回复<b>${esc(cm.to)}</b>` : ''}: ${esc(cm.text)}</p>`).join('')}</div>` : ''}</div></div>`;
  /* TA 的手机: 先是 TA 的主屏(壁纸 = TA 的头像虚化, 时钟, App 图标), 点图标进对应的 App。
     o.k = 哪个 App(空 = 主屏), o.i = 打开的第几条(备忘录/照片的详情页) */
  const PKA = { memo: ['备忘录', 'i-memo', 'doc-text-fill'], album: ['照片', 'i-alb', 'photo-fill'], web: ['Safari', 'i-saf', 'compass-fill'], buy: ['购物', 'i-shop', 'bag-fill'], mom: ['朋友圈', 'i-pq2', 'camera-fill'], av: ['MissAV', 'i-mav', 'play-fill'] };
  P.peek = (o) => {
    const cid = o.cid || soloId(), c = contact(cid), k = o.k || '', ld = loading === 'peek', nm = esc(dname(c));
    const re = `<a data-act="peekgo" class="${ld ? 'spin' : ''}">↻</a>`;
    if (!k) {
      const ps = D.contacts.filter((x) => !x.group), a = cavatar(c), pw = imgSrc(((D.pwall || {})[cid] || {}).u);
      const icon = (act, attr, cls, g, lb, iid) => `<div class="ic" data-act="${act}" ${attr}>${icBox(iid, cls, ico(g))}<span>${lb}</span></div>`;
      return `<div class="app tah ${S.iconGlass !== false ? 'glass' : ''}"><div class="tabg${pw ? ' ph' : ''}"${pw || a ? ` style="background-image:url('${esc(pw || a)}')"` : ''}></div><div class="tatop"><a data-act="back">‹</a>${ps.length > 1 ? `<div class="ppl">${ps.map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(dname(x))}</a>`).join('')}</div>` : ''}</div>
<div class="wd"><h1>${hm()}</h1><p>${dayStr(pnow())}</p><p class="taw" data-act="whomenu">${av(a, dname(c))}<span>${nm} 的 iPhone</span>${ico('square-pencil')}</p></div>
<div class="grid">${Object.keys(PKA).map((x) => icon('peekk', `data-k="${x}"`, PKA[x][1], PKA[x][2], PKA[x][0], x === 'memo' || x === 'album' ? x : 'pk_' + x)).join('')}</div>
<div class="dock">${cid === 'main' ? icon('peekwx', '', 'i-wx', 'chat-bubble-2-fill', '', 'wx') : ''}${icon('peekfind', '', 'i-find', 'location-fill', '', 'find')}</div></div>`;
    }
    if (k === 'mom') {
      const ms = momsOf(cid);
      return `<div class="app peek pyqv">${nb('朋友圈', re)}<div class="body"><div class="pcov" style="height:170px"></div><div class="pme" style="margin-bottom:14px"><b>${nm}</b>${av(cavatar(c), dname(c))}</div>${ms.map((p) => momHtml(p, c)).join('') || `<p class="emp">${ld ? '正在偷看…' : '点右上角 ↻ 看看 TA 发过的朋友圈'}</p>`}</div></div>`;
    }
    const list = (D.peek[cid] || {})[k] || [];
    if (o.i != null && list[o.i]) {
      const it = list[o.i];
      if (k === 'album') { const bz = pkBusy.has(cid + ':' + o.i); return `<div class="app peek tadk taph">${nb('', '')}<div class="body">${it.url ? `<img class="tapic" data-act="zoom" src="${esc(it.url)}">` : `<div class="tabig" data-act="${imgOn() ? 'pkimg' : ''}">${bz ? ico('hourglass') : esc(it.title.slice(0, 4))}${imgOn() ? `<em>${bz ? '生成中…' : '点击生成这张照片'}</em>` : ''}</div>`}<p>${esc(it.content)}</p><small>${esc(it.time)}${it.me ? ' · 拍的是你' : ''}</small>${it.url ? `<div class="tbtn">${imgOn() ? `<a data-act="pkimg">${bz ? '生成中…' : '重新生成'}</a>` : ''}<a data-act="pkwall">设为 TA 的壁纸</a></div>` : ''}</div></div>`; }
      return `<div class="app peek tan tand">${nb('', '')}<div class="body"><small>${esc(it.time)}</small><h2>${esc(it.title)}</h2><p>${esc(it.content)}</p></div></div>`;
    }
    let ttl = '', head = `<h2 class="tat">${PKA[k][0]}</h2><p class="tas">${nm} 的 iPhone${list.length ? ' · ' + list.length + ' 项' : ''}</p>`;
    const emp = list.length ? '' : `<p class="emp">${ld ? '正在偷看…' : '点右上角 ↻ 看看 TA 的' + PEEK[k][0]}</p>`;
    let body = '', cls = '';
    if (k === 'memo') { cls = 'tan'; body = list.length ? `<div class="tal">${list.map((i, n) => `<div data-act="peeki" data-i="${n}"><b>${esc(i.title)}</b><p><small>${esc(i.time)}</small>${esc(i.content)}</p></div>`).join('')}</div>` : ''; }
    else if (k === 'album') body = `<div class="tag">${list.map((i, n) => `<a data-act="peeki" data-i="${n}">${i.url ? `<img src="${esc(i.url)}" loading="lazy">` : pkBusy.has(cid + ':' + n) ? ico('hourglass') : esc(i.title.slice(0, 4))}${i.me ? '<u>你</u>' : ''}<span>${esc(i.content)}</span></a>`).join('')}</div>${imgOn() && list.some((i) => !i.url) ? `<a class="tagen" data-act="pkimgall">${[...pkBusy].some((x) => x.startsWith(cid + ':')) ? '正在生成照片…' : '生成全部照片'}</a>` : ''}`;
    else if (k === 'web') body = list.length ? `<div class="tal taw2">${list.map((i) => `<div data-act="exp">${ico('globe')}<span><b>${esc(i.title)}</b><p>${esc(i.content)}</p></span><small>${esc(i.time)}</small></div>`).join('')}</div>` : '';
    else if (k === 'buy') {
      // 淘宝"我的订单"的样子: 店铺 + 状态, 商品图(点一下生成)、标题、备注、价格, 实付款和按钮。旧数据没有 price/shop: 从 content 里把金额拆出来
      cls = 'tbo'; ttl = '我的订单';
      head = `<div class="tbot"><a class="on">全部</a><a>待付款</a><a>待发货</a><a>待收货</a><a>退款/售后</a></div>`;
      body = list.map((i, n) => {
        const pm = /[¥￥]\s*([\d,]+(?:\.\d+)?)/.exec(i.content || ''), price = i.price || (pm ? parseFloat(pm[1].replace(/,/g, '')) : 0);
        const note = String(i.content || '').replace(/^\s*[¥￥]\s*[\d,.]+\s*[|｜·,，;；]?\s*/, '');
        const txt = (i.shop || '') + i.title + (i.content || ''), jd = /京东/.test((i.plat || '') + txt);
        // 有平台字段的按字段来; 旧记录没有: 看店名/标题/备注像不像吃的喝的、有没有"(XX店)""送到"这类外卖才有的说法
        const wm = i.plat ? /美团|外卖|饿了么/.test(i.plat) : !jd && /美团|外卖|饿了么|[((][^))]*店[))]|奶茶|咖啡|拿铁|烘焙|蛋糕|甜品|便当|盖饭|炒饭|炸鸡|汉堡|披萨|寿司|烧烤|麻辣烫|米线|螺蛳粉|粥铺|骑手|配送费|准时送|分钟送达|趁热/.test(txt), plat = wm ? '美团外卖' : jd ? '京东' : '淘宝', bz = pkBusy.has(cid + ':buy:' + n);
        return `<div class="tbo1" data-act="exp"><div class="tboh"><b>${shTag({ plat })}${esc(i.shop || (wm ? '外卖订单' : '网购订单'))} ›</b><span>${esc(i.st || (wm ? '已送达' : '交易成功'))}</span></div><div class="tbom"><i${imgOn() ? ` data-act="pkbuyimg" data-i="${n}" title="点击生成商品图"` : ''}>${i.url ? `<img src="${esc(i.url)}">` : ico(bz ? 'hourglass' : 'bag-fill')}${imgOn() && !i.url ? `<em>${bz ? '生成中' : '点击生成'}</em>` : ''}</i><div><p class="t">${esc(i.title)}</p><p class="n">${esc(note)}</p></div><div class="pr"><b>${price ? '¥' + money(price) : ''}</b><small>×1</small></div></div><div class="tbof"><small>${esc(i.time)}</small>${price ? `<span>实付款 <b><small>¥</small>${money(price)}</b></span>` : ''}</div><div class="tbob"><a>${wm ? '联系骑手' : '查看物流'}</a><a>加入购物车</a><a class="o">再买一单</a></div></div>`;
      }).join('');
    }
    else { if (k === 'av') cls = 'tadk tav'; body = list.map((i, n) => `<div class="tao" data-act="exp"><i${k === 'buy' && imgOn() ? ` data-act="pkbuyimg" data-i="${n}" title="点击生成商品图"` : ''}>${k === 'buy' && i.url ? `<img src="${esc(i.url)}">` : ico(k === 'av' ? 'play-fill' : pkBusy.has(cid + ':buy:' + n) ? 'hourglass' : 'bag-fill')}</i><div><b>${esc(i.title)}</b><p>${esc(i.content)}</p><small>${esc(i.time)}</small></div></div>`).join(''); }
    return `<div class="app peek ${cls}">${nb(ttl, re)}<div class="body">${head}${body}${emp}</div></div>`;
  };
  P.cal = (o) => {
    const cs = cast(), pw = cs.length > 1 ? (cs.includes(o.pw) ? o.pw : cs[0]) : '';
    const now = pnow(), y = now.getFullYear(), m = now.getMonth(), today = new Date(y, m, now.getDate());
    const marks = new Set(D.days.map((d) => { const t = new Date(d.date); return t.getMonth() === m ? t.getDate() : 0; }).concat((D.rems || []).filter((r) => !r.done).map((r) => { const t = new Date(r.at + clkOff()); return t.getMonth() === m && t.getFullYear() === y ? t.getDate() : 0; })));
    let cells = '<i></i>'.repeat(new Date(y, m, 1).getDay());
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) cells += `<i class="${d === now.getDate() ? 'td' : ''} ${marks.has(d) ? 'mk' : ''}">${d}</i>`;
    const left = (s) => { const t = new Date(s); if (isNaN(t)) return ''; const past = Math.floor((today - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); let x = new Date(y, t.getMonth(), t.getDate()); if (x < today) x = new Date(y + 1, t.getMonth(), t.getDate()); const n = Math.round((x - today) / 864e5); return (past > 0 ? `已经 ${past} 天 · ` : '') + (n === 0 ? '就是今天 🎉' : `还有 ${n} 天`); };
    return `<div class="app cal">${nb('日历', '<a data-act="addday">＋</a>')}<div class="body"><div class="card"><h3>${y}年${m + 1}月</h3><div class="cg">${'日一二三四五六'.split('').map((x) => `<b>${x}</b>`).join('')}${cells}</div></div><h4>纪念日</h4>${D.days.map((d, i) => `<div class="row"><div><b>${esc(d.name)}</b><p>${esc(d.date)} · ${left(d.date)}</p></div><small data-act="delday" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 添加纪念日</p>'}${remHtml()}${pw ? `<h4>日常日程</h4><div class="ppl" style="padding:0 0 4px">${cs.map((n) => `<a data-act="planw" data-n="${esc(n)}" class="${n === pw ? 'on' : ''}">${esc(n)}</a>`).join('')}</div>` : ''}<h4>${esc(pw || charName())} 的日常日程 <a data-act="plan" style="color:#007aff">${loading === 'plan' ? '生成中…' : '↻ 生成'}</a></h4>${planOf(pw).map((p) => `<div class="pl"><small>${esc(p.time)}</small><span>${esc(p.thing)}</span></div>`).join('')}</div></div>`;
  };
  const PLAT = { 外卖: '美团外卖', 网购: '淘宝', 京东: '京东' };
  /* 购物: 淘宝那样的两列瀑布流 + 商品详情页(o.i = 打开的第几件)。商品图: 开了生图就能点图生成(g.url) */
  const shBusy = new Set();
  async function shopImg(g, force) {
    if (!g || shBusy.has(g) || (g.url && !force)) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    shBusy.add(g); render();
    try { g.url = await genImage((g.prm || g.name) + ', product photo, e-commerce listing photo, clean background'); saveD(); } catch (e) { toast(e.message || String(e)); }
    shBusy.delete(g); render();
  }
  const shTag = (g) => (g.plat === '美团外卖' ? '<u class="tbt mt">外卖</u>' : g.plat === '京东' ? '<u class="tbt jd">京东</u>' : '<u class="tbt">天猫</u>');
  const shopDet = (g, i) => {
    const orig = g.orig > g.price ? g.orig : 0, off = orig ? Math.max(1, Math.round((1 - g.price / orig) * 100)) : 0, wm = g.plat === '美团外卖', busy = shBusy.has(g), revs = g.revs || [];
    return `<div class="app shop tbd">${nb('', '')}<div class="body"><div class="tbh" data-act="shimg" data-i="${i}">${g.url ? `<img src="${esc(g.url)}">` : `<i>${esc(g.emoji)}</i>`}${imgOn() ? `<em>${busy ? '生成中…' : g.url ? '点击重新生成' : '点击生成商品图'}</em>` : ''}</div>
<div class="tbp"><div><small>${orig ? '优惠后' : '到手价'} ¥</small><b>${money(g.price)}</b>${orig ? `<s>优惠前¥${money(orig)}</s>` : ''}<span>${esc(g.sales || '')}</span></div>${off ? `<p><u>已省 ${money(orig - g.price)} 元</u><u>${wm ? '新客立减' : '店铺券已抵扣'}</u></p>` : ''}</div>
<div class="tbx"><h3>${shTag(g)}${esc(g.name)}</h3><p class="tbk">${g.tag ? `<u>${esc(g.tag)}</u>` : ''}${g.shop ? `<u class="s">${esc(g.shop)}</u>` : ''}</p></div>
<div class="tbx tbr"><p><b>${wm ? '预计 30 分钟送达' : '预计明天发货'}</b><span>${wm ? '准时宝 · 超时赔付' : '承诺48小时内发货'}</span></p><p>${g.from ? esc(g.from) + ' · ' : ''}${wm ? '配送费 ¥0 起' : '快递:免运费'}</p><p><b>${wm ? '放心吃' : '退货宝'}</b><span>${wm ? '食安保障 · 极速退款' : '假一赔四 · 极速退款 · 7天无理由'}</span></p></div>
<div class="tbx tbz"><b>划重点:</b>${esc(g.desc)}</div>${revs.length ? `<div class="tbx"><h4>评价 · ${revs.length}</h4>${revs.map((r) => `<p class="tbv"><b>${esc(r.user)}</b>${esc(r.text)}</p>`).join('')}</div>` : ''}</div>
<div class="tbb"><a class="b0" data-act="buy" data-i="${i}" data-k="ask">找TA付</a><a class="b1" data-act="buy" data-i="${i}" data-k="gift">送给TA</a><a class="b2" data-act="buy" data-i="${i}">立即购买</a></div></div>`;
  };
  P.shop = (o) => {
    if (o.i != null && D.shop[o.i]) return shopDet(D.shop[o.i], o.i);
    const tab = o.tab || 'res', ld = loading === 'shop';
    const card = (g, i) => `<div class="tb1" data-act="shopen" data-i="${i}"><div class="tbi${i % 3 === 1 ? ' tall' : ''}">${g.url ? `<img src="${esc(g.url)}" loading="lazy">` : `<i>${shBusy.has(g) ? ico('hourglass') : esc(g.emoji)}</i>`}</div><b>${shTag(g)}${esc(g.name)}</b>${g.tag ? `<em>${esc(g.tag)}</em>` : ''}<p><strong><small>¥</small>${money(g.price)}</strong>${g.orig > g.price ? '<small>优惠后</small>' : ''}<span>${esc(g.sales || '')}</span></p></div>`;
    const ords = (D.orders || []).map((x) => `<div class="row"><i class="gi"${imgOn() && !odUrl(x.name) ? ` data-act="odimg" data-n="${esc(x.name)}"` : ''}>${odUrl(x.name) ? `<img src="${esc(odUrl(x.name))}">` : esc(x.emoji)}</i><div><b>${esc(x.name)}</b><p>${esc(x.plat)} · ${{ self: '自己买的', gift: '送给' + esc(charName()), ask: '请 ' + esc(charName()) + ' 代付', got: esc(charName()) + ' 送我的' }[x.kind] || ''} · ${new Date(x.ts).toLocaleString()}</p></div><small>¥${money(x.price)}</small></div>`).join('') || '<p class="emp">还没有订单</p>';
    const cats = ['推荐', '外卖', '奶茶', '鲜花', '礼物', '零食', '穿搭'].concat(S.shopAdult ? ['情趣'] : []);
    return `<div class="app shop tbl">${nb('购物 · 外卖', `<a data-act="shoptab" data-t="${tab === 'ord' ? 'res' : 'ord'}" style="font-size:14px;font-weight:500">${tab === 'ord' ? '逛逛' : '我的订单'}</a>`)}<div class="body"><div class="tbs"><input id="shq" placeholder="奶茶 / 鲜花 / 礼物 / ${S.shopAdult ? '情趣内衣' : '零食'}…" value="${esc(o.q || '')}" enterkeyhint="search"><a data-act="shopgo">${ld ? '搜索中' : '搜索'}</a></div><div class="tbc">${cats.map((c) => `<a data-act="shopcat" data-q="${c}" class="${(o.q || '') === c ? 'on' : ''}">${c}</a>`).join('')}</div>${tab === 'ord' ? ords : D.shop.length ? `<div class="tbw">${D.shop.map(card).join('')}</div>` : `<p class="emp">${ld ? '搜索中…' : '搜一下,或者点上面的分类逛逛'}</p>`}</div></div>`;
  };
  P.lock = () => `<div class="home lock" data-act="unlock"><div class="wd"><p>${dayStr(pnow())}</p><h1>${hm()}</h1></div><div class="nts">${notes.slice(0, 4).map((n) => `<div class="nt1" data-act="${n.app ? 'open' : 'chat'}" data-app="${n.app || ''}" data-cid="${n.cid}"><b>${ico(n.app ? 'compass-fill' : 'chat-bubble-fill')} ${esc(n.name)}</b><p>${esc(n.text)}</p></div>`).join('')}</div><p class="ul">轻点解锁</p><p class="wm">${WM}</p></div>`;

  /* ---------- 阅读 / 游戏 ---------- */
  const IDB = { run(mode, f) { return new Promise((res, rej) => { const r = win.indexedDB.open('myphone', 1); r.onupgradeneeded = () => r.result.createObjectStore('books'); r.onerror = () => rej(r.error); r.onsuccess = () => { const tx = r.result.transaction('books', mode); const q = f(tx.objectStore('books')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }; }); } };
  /* ---------- 电子书导入: txt / md / html / epub / docx 都拆成纯文本(epub、docx 是 zip 包, 在浏览器里解压) ---------- */
  function zipRead(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('不是有效的压缩包');
    let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true), map = {};
    for (let k = 0; k < n && p + 46 <= u.length; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new win.TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
      if (!/\/$/.test(name)) map[name] = { method, csize, lo };
      p += 46 + nl + xl + cl;
    }
    const dec = new win.TextDecoder('utf-8');
    const keys = Object.keys(map);
    const read = async (name) => {
      const key = map[name] ? name : keys.find((k) => k.toLowerCase() === String(name || '').toLowerCase());
      const z = key && map[key]; if (!z) return '';
      const ds = z.lo + 30 + dv.getUint16(z.lo + 26, true) + dv.getUint16(z.lo + 28, true), raw = u.subarray(ds, ds + z.csize);
      if (z.method === 0) return dec.decode(raw);
      if (z.method !== 8) throw new Error('压缩包格式不支持');
      if (!win.DecompressionStream) throw new Error('这个浏览器不支持解压 epub / docx,请换新版的 Chrome / Edge / Safari');
      const st = new win.Blob([raw]).stream().pipeThrough(new win.DecompressionStream('deflate-raw'));
      return dec.decode(new Uint8Array(await new win.Response(st).arrayBuffer()));
    };
    read.names = keys; return read;
  }
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', hellip: '…', mdash: '—', ndash: '–', middot: '·', copy: '©', reg: '®', times: '×', bull: '•', emsp: ' ', ensp: ' ', thinsp: ' ', laquo: '«', raquo: '»', deg: '°', yen: '¥' };
  const unent = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]{1,9});/gi, (m, g) => {
    if (g[0] === '#') { const c = g[1] === 'x' || g[1] === 'X' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }
    const v = ENT[g.toLowerCase()]; return v === undefined ? m : v;
  });
  function htmlToText(html) {
    let s = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head|svg|nav)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<hr[^>]*>/gi, '\n* * *\n').replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre|table|ul|ol|dd|dt|figcaption|title)>/gi, '\n').replace(/<\/t[dh]>/gi, '\t');
    s = unent(s.replace(/<[^>]*>/g, ''));
    return s.replace(/\r/g, '').replace(/[ \t\u00a0\u3000]+/g, ' ').replace(/ *\n */g, '\n').replace(/\t+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function mdToText(md) {
    const out = [];
    for (const raw of String(md || '').replace(/\r/g, '').split('\n')) {
      let l = raw;
      if (/^\s*(```|~~~)/.test(l)) continue;
      if (/^\s*([-*_]\s*){3,}$/.test(l)) { out.push('————'); continue; }
      l = l.replace(/^ {0,3}#{1,6}\s*/, '').replace(/^ {0,3}>\s?/, '').replace(/^(\s*)[-*+]\s+/, '$1· ').replace(/^\s*\[[ xX]\]\s*/, (m) => (/x/i.test(m) ? '☑ ' : '☐ '));
      l = l.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/\*([^*\n]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1');
      out.push(l);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function epubToText(buf) {
    const read = zipRead(buf), cont = await read('META-INF/container.xml');
    const m = /<rootfile\b[^>]*full-path=["']([^"']+)["']/i.exec(cont);
    const opfPath = m ? unent(m[1]) : (read.names.find((k) => /\.opf$/i.test(k)) || '');
    if (!opfPath) throw new Error('这本 epub 里找不到目录文件');
    const opf = await read(opfPath), dir = opfPath.includes('/') ? opfPath.replace(/[^/]+$/, '') : '';
    const man = {};
    for (const it of opf.matchAll(/<item\b[^>]*>/gi)) { const id = /\bid=["']([^"']+)["']/i.exec(it[0]), href = /\bhref=["']([^"']+)["']/i.exec(it[0]); if (id && href) man[id[1]] = unent(href[1]).split('#')[0]; }
    const order = [];
    for (const it of opf.matchAll(/<itemref\b[^>]*>/gi)) { const idr = /\bidref=["']([^"']+)["']/i.exec(it[0]); if (idr && man[idr[1]]) order.push(man[idr[1]]); }
    if (!order.length) read.names.filter((k) => /\.x?html?$/i.test(k)).forEach((k) => order.push(dir && k.startsWith(dir) ? k.slice(dir.length) : k));
    const join = (a, b) => { if (/^[a-z][a-z0-9+.-]*:/i.test(b)) return b; if (b.startsWith('/')) return b.slice(1); const parts = (a + '/' + b).split('/'), out = []; parts.forEach((x) => { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }); return out.join('/'); };
    const parts = [];
    for (const href of order.slice(0, 600)) { const t = htmlToText(await read(join(dir, href))); if (t) parts.push(t); }
    return parts.join('\n\n');
  }
  async function docxToText(buf) {
    const read = zipRead(buf), xml = await read('word/document.xml');
    if (!xml) throw new Error('这个 docx 里找不到正文');
    let s = xml.replace(/<w:tab\b[^>]*\/>/g, '\t').replace(/<w:br\b[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<\/w:tr>/g, '\n').replace(/<\/w:tc>/g, '\t');
    s = unent(s.replace(/<[^>]+>/g, ''));
    return s.replace(/\r/g, '').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function bookText(f) {
    const name = String((f && f.name) || ''), ext = ((name.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase(), buf = await f.arrayBuffer(), title = name.replace(/\.[^.]+$/, '') || '未命名';
    if (ext === 'epub') return { title, text: await epubToText(buf) };
    if (ext === 'docx') return { title, text: await docxToText(buf) };
    let t; try { t = new win.TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new win.TextDecoder('gbk').decode(buf); }
    t = t.replace(/\r/g, '');
    if (/^(?:html?|xhtml)$/.test(ext) || /^\s*<(!doctype|html)/i.test(t)) t = htmlToText(t);
    else if (/^(?:md|markdown)$/.test(ext)) t = mdToText(t);
    return { title, text: t };
  }
  const rtop = () => { const b = view.querySelector('.body'); if (b) b.scrollTop = 0; };
  const pageEnd = (t, pos) => { if (pos + 1100 >= t.length) return t.length; const k = t.indexOf('\n', pos + 600); return k < 0 || k > pos + 1100 ? pos + 900 : k + 1; };
  P.book = () => `<div class="app">${nb('阅读', '<a data-act="addbook">＋</a>')}<div class="body">${S.books.map((b, i) => `<div class="row" data-act="openbook" data-i="${i}"><i class="gi">${ico('book-fill', 'color:#ff9500')}</i><div><b>${esc(b.title)}</b><p>读到 ${b.len ? Math.floor((b.pos / b.len) * 100) : 0}% · ${Math.round(b.len / 1000) / 10} 万字</p></div><small data-act="delbook" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 导入电子书(txt / md / html / epub / docx)</p>'}</div></div>`;
  P.read = (o) => { const b = S.books[o.i]; return `<div class="app read">${nb(esc(b.title), '<a data-act="toc">☰</a>')}<div class="body">${o.text.slice(b.pos, pageEnd(o.text, b.pos)).split(/\n+/).filter((x) => x.trim()).map((x) => `<p>${esc(x.trim())}</p>`).join('')}</div><div class="rbar"><a data-act="rprev">‹ 上一页</a><a data-act="rshare">分享给TA</a><span>${((b.pos / (b.len || 1)) * 100).toFixed(1)}%</span><a data-act="rnext">下一页 ›</a></div></div>`; };
  P.toc = (o) => `<div class="app">${nb('目录')}<div class="body">${o.list.map((c) => `<div class="row" data-act="tocgo" data-pos="${c.pos}"><div><b>${esc(c.t)}</b></div></div>`).join('') || '<p class="emp">没有识别到章节标题</p>'}</div></div>`;
  const GN = 13, GD = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function gline(b, i, p, dx, dy) { let n = 1, open = 0; const x0 = i % GN, y0 = (i / GN) | 0; for (const s of [1, -1]) { let x = x0 + dx * s, y = y0 + dy * s; while (x >= 0 && y >= 0 && x < GN && y < GN && b[y * GN + x] === p) { n++; x += dx * s; y += dy * s; } if (x >= 0 && y >= 0 && x < GN && y < GN && !b[y * GN + x]) open++; } return [n, open]; }
  const gwin = (b, i, p) => GD.some(([dx, dy]) => gline(b, i, p, dx, dy)[0] >= 5);
  function gscore(b, i, p) { let s = 0; for (const [dx, dy] of GD) { const [n, o] = gline(b, i, p, dx, dy); s += n >= 5 ? 1e6 : n === 4 ? (o === 2 ? 1e5 : o ? 1e4 : 0) : n === 3 ? (o === 2 ? 5e3 : o ? 500 : 0) : n === 2 ? (o === 2 ? 200 : o ? 30 : 0) : o; } return s; }
  function gai(b) { let best = -1, bi = -1; for (let i = 0; i < b.length; i++) { if (b[i]) continue; const s = gscore(b, i, 2) * 1.1 + gscore(b, i, 1) + Math.random(); if (s > best) { best = s; bi = i; } } return bi; }
  P.game = () => `<div class="app">${nb('游戏')}<div class="body"><div class="gcard" data-act="gnew"><b>${ico('circle-grid-3x3-fill', 'color:#1c1c1e')} 五子棋</b><p>和 ${esc(charName())} 下一盘,下完 TA 会在微信里说点什么</p></div><div class="gcard" data-act="todopen"><b>${ico('question-circle-fill', 'color:#ff2d55')} 真心话大冒险</b><p>让 ${esc(charName())} 给你出题</p></div><div class="gcard" data-act="g48new"><b>${ico('number-square-fill', 'color:#ff9500')} 2048</b><p>滑动合并数字,不调用 API</p></div><div class="gcard" data-act="mmnew"><b>${ico('square-grid-2x2-fill', 'color:#34c759')} 翻牌配对</b><p>记住位置,两两配对</p></div><div class="gcard" data-act="rpsopen"><b>${ico('hand-raised-fill', 'color:#007aff')} 猜拳</b><p>和 ${esc(charName())} 石头剪刀布</p></div><div class="gcard" data-act="tetopen"><b>${ico('circle-grid-hex-fill', 'color:#5e5ce6')} 俄罗斯方块</b><p>消行得分,越玩越快;滑动或按键都行,不调用 API</p></div><div class="gcard" data-act="snopen"><b>${ico('arrow-2-circlepath', 'color:#34c759')} 贪吃蛇</b><p>吃果子变长,别撞墙也别咬到自己</p></div><div class="gcard" data-act="mnopen"><b>${ico('flame-fill', 'color:#ff3b30')} 扫雷</b><p>8×8 共 10 颗雷,挖开所有安全格;可以插旗</p></div></div></div>`;
  P.gomoku = (o) => `<div class="app">${nb('五子棋', '<a data-act="gnew" data-re="1">↻</a>')}<div class="body"><p class="gst">${o.over ? (o.over === 1 ? '你赢了 🎉' : o.over === 2 ? esc(charName()) + ' 赢了' : '平局') : '你执黑,轮到你落子'}</p><div class="gob">${o.b.map((v, i) => `<i data-act="gmove" data-i="${i}" class="${v ? 's' + v : ''} ${i === o.last ? 'lt' : ''}"></i>`).join('')}</div></div></div>`;
  P.tod = (o) => `<div class="app">${nb('真心话大冒险')}<div class="body"><div class="todq">${loading === 'tod' ? '出题中…' : esc(o.q || '选一个吧')}</div><div class="tbtn"><a data-act="todgo" data-k="真心话">真心话</a><a data-act="todgo" data-k="大冒险">大冒险</a></div>${o.q ? '<div class="tbtn" style="margin-top:10px"><a data-act="todans" style="background:#07c160">去微信回答 TA</a></div>' : ''}</div></div>`;

  const g48add = (o) => { const e = o.g.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (e.length) o.g[rnd(e)] = Math.random() < 0.9 ? 2 : 4; };
  function g48move(o, dir) {
    const g = o.g, at = (r, k) => (dir === 0 ? r * 4 + k : dir === 2 ? r * 4 + 3 - k : dir === 1 ? k * 4 + r : (3 - k) * 4 + r);
    let mv = false;
    for (let r = 0; r < 4; r++) {
      const ln = []; for (let k = 0; k < 4; k++) { const v = g[at(r, k)]; if (v) ln.push(v); }
      for (let k = 0; k < ln.length - 1; k++) if (ln[k] === ln[k + 1]) { ln[k] *= 2; o.score += ln[k]; ln.splice(k + 1, 1); }
      for (let k = 0; k < 4; k++) { const v = ln[k] || 0; if (g[at(r, k)] !== v) mv = true; g[at(r, k)] = v; }
    }
    if (mv) g48add(o);
    o.over = !g.includes(0) && !g.some((v, i) => (i % 4 < 3 && v === g[i + 1]) || (i < 12 && v === g[i + 4]));
  }
  P.g2048 = (o) => `<div class="app">${nb('2048', '<a data-act="g48new" data-re="1">↻</a>')}<div class="body"><p class="gst">分数 ${o.score}${o.over ? ' · 没有能动的格子了' : ''}</p><div class="g48">${o.g.map((v) => `<i style="${v ? `background:hsl(${(Math.log2(v) * 27 + 15) % 360},72%,${v > 4 ? 58 : 84}%);color:${v > 4 ? '#fff' : '#555'}` : ''}">${v || ''}</i>`).join('')}</div><div class="gpad"><a data-act="g48" data-d="1">↑</a><a data-act="g48" data-d="0">←</a><a data-act="g48" data-d="3">↓</a><a data-act="g48" data-d="2">→</a></div></div></div>`;
  P.gmem = (o) => `<div class="app">${nb('翻牌配对', '<a data-act="mmnew" data-re="1">↻</a>')}<div class="body"><p class="gst">${o.done.filter(Boolean).length === 16 ? `全部配对,用了 ${o.moves} 步 🎉` : `已翻 ${o.moves} 步`}</p><div class="gmm">${o.cards.map((c, i) => `<i data-act="mm" data-i="${i}" class="${o.done[i] ? 'ok' : o.open.includes(i) ? 'on' : ''}">${o.done[i] || o.open.includes(i) ? c : ''}</i>`).join('')}</div></div></div>`;
  P.grps = (o) => { const E = ['✊', '✋', '✌️']; return `<div class="app">${nb('猜拳')}<div class="body"><p class="gst">你 ${o.w} : ${o.l} ${esc(charName())}(平 ${o.t})</p><div class="rpsv">${o.me == null ? '<span>出拳吧</span>' : `<b>${E[o.me]}</b><span>${['平局', '你赢了', esc(charName()) + ' 赢了'][o.r]}</span><b>${E[o.ta]}</b>`}</div><div class="tbtn">${E.map((e, k) => `<a data-act="rps" data-k="${k}" style="background:#fff;font-size:30px">${e}</a>`).join('')}</div></div></div>`; };

  /* ---------- 俄罗斯方块 / 贪吃蛇 / 扫雷: 不调用 API, 画在 canvas / 格子上; 键盘、屏幕按键、滑动都能玩 ---------- */
  const TET = { I: [[1, 1, 1, 1]], O: [[1, 1], [1, 1]], T: [[0, 1, 0], [1, 1, 1]], S: [[0, 1, 1], [1, 1, 0]], Z: [[1, 1, 0], [0, 1, 1]], J: [[1, 0, 0], [1, 1, 1]], L: [[0, 0, 1], [1, 1, 1]] };
  const TET_C = { I: '#32ade6', O: '#ffd60a', T: '#bf5af2', S: '#30d158', Z: '#ff453a', J: '#5e5ce6', L: '#ff9f0a' };
  const TET_W = 10, TET_H = 20, TET_S = 22;   // 10×20 格, 每格 22px(canvas 230×460)
  const rotM = (m) => m[0].map((_, i) => m.map((r) => r[i]).reverse());
  const tetHit = (o, m, x, y) => m.some((row, j) => row.some((v, i) => { if (!v) return false; const X = x + i, Y = y + j; return X < 0 || X >= TET_W || Y >= TET_H || (Y >= 0 && !!o.b[Y * TET_W + X]); }));
  function tetSpawn(o) {
    const k = o.next || rnd(Object.keys(TET)), m = TET[k].map((r) => r.slice());
    o.cur = { k, m, x: Math.floor((TET_W - m[0].length) / 2), y: 0 }; o.next = rnd(Object.keys(TET));
    if (tetHit(o, o.cur.m, o.cur.x, o.cur.y)) { o.over = 1; o.paused = 1; }
  }
  function tetFix(o) {
    o.cur.m.forEach((row, j) => row.forEach((v, i) => { if (v && o.cur.y + j >= 0) o.b[(o.cur.y + j) * TET_W + o.cur.x + i] = o.cur.k; }));
    let n = 0;
    for (let y = TET_H - 1; y >= 0; y--) if (o.b.slice(y * TET_W, y * TET_W + TET_W).every(Boolean)) { o.b.splice(y * TET_W, TET_W); o.b.unshift(...new Array(TET_W).fill(0)); n++; y++; }
    if (n) { o.lines += n; o.score += Math.floor([0, 100, 300, 500, 800][n] * (1 + (o.lv - 1) * 0.5)); o.lv = 1 + Math.floor(o.lines / 10); o.drop = Math.max(90, 650 - (o.lv - 1) * 55); }
    tetSpawn(o);
  }
  function tetKey(o, k) {
    if (o.over) return;
    if (k === 'pause') { o.paused = !o.paused; o.t = 0; return tetDraw(o); }
    if (o.paused) { o.paused = 0; o.t = 0; }
    const c = o.cur;
    if (k === 'left') { if (!tetHit(o, c.m, c.x - 1, c.y)) c.x--; }
    else if (k === 'right') { if (!tetHit(o, c.m, c.x + 1, c.y)) c.x++; }
    else if (k === 'down') { if (!tetHit(o, c.m, c.x, c.y + 1)) { c.y++; o.score += 1; } else tetFix(o); o.t = 0; }
    else if (k === 'rot') { const m = rotM(c.m), dx = [0, -1, 1, -2, 2].find((d) => !tetHit(o, m, c.x + d, c.y)); if (dx != null) { c.m = m; c.x += dx; } }
    else if (k === 'drop') { while (!tetHit(o, c.m, c.x, c.y + 1)) { c.y++; o.score += 2; } tetFix(o); o.t = 0; }
    if (o.over) { o.paused = 1; o.t = 0; }
    tetDraw(o);
  }
  function tetDraw(o) {
    const cv = o.cv, g = cv && cv.getContext && cv.getContext('2d'); if (!g) return;
    const W = cv.width, H = cv.height, bx = (W - TET_W * TET_S) / 2, by = (H - TET_H * TET_S) / 2;
    g.clearRect(0, 0, W, H); g.fillStyle = '#151518'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.055)'; g.lineWidth = 1;
    for (let x = 1; x < TET_W; x++) { g.beginPath(); g.moveTo(bx + x * TET_S, by); g.lineTo(bx + x * TET_S, by + TET_H * TET_S); g.stroke(); }
    for (let y = 1; y < TET_H; y++) { g.beginPath(); g.moveTo(bx, by + y * TET_S); g.lineTo(bx + TET_W * TET_S, by + y * TET_S); g.stroke(); }
    const blk = (x, y, col, a) => { const px = bx + x * TET_S, py = by + y * TET_S; g.globalAlpha = a == null ? 1 : a; g.fillStyle = col; const x0 = px + 1, y0 = py + 1, w = TET_S - 2, h = TET_S - 2; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, w, h, 4); else g.rect(x0, y0, w, h); g.fill(); g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x0 + 2, y0 + 2, w - 4, 3); };
    for (let i = 0; i < o.b.length; i++) if (o.b[i]) blk(i % TET_W, (i / TET_W) | 0, TET_C[o.b[i]] || '#fff');
    if (o.cur && !o.over) {
      const c = o.cur; let gy = c.y; while (!tetHit(o, c.m, c.x, gy + 1)) gy++;
      c.m.forEach((row, j) => row.forEach((v, i) => { if (v && gy > c.y) blk(c.x + i, gy + j, TET_C[c.k], 0.22); }));
      c.m.forEach((row, j) => row.forEach((v, i) => { if (v && c.y + j >= 0) blk(c.x + i, c.y + j, TET_C[c.k]); }));
    }
    if (o.over || o.paused) {
      g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = '#fff';
      g.font = '700 22px -apple-system,"PingFang SC",sans-serif'; g.fillText(o.over ? '游戏结束' : '已暂停', W / 2, H / 2 - 10);
      g.font = '500 14px -apple-system,"PingFang SC",sans-serif'; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillText(o.over ? `分数 ${o.score} · 点右上角 ↻ 再来一局` : '再点"暂停"继续', W / 2, H / 2 + 18);
    }
    const s = view.querySelector('.gscore'); if (s) s.textContent = `分数 ${o.score} · 消行 ${o.lines} · 等级 ${o.lv || 1}`;
  }
  function tetAttach(o) {
    const cv = view.querySelector('#tetcv'); if (!cv) return;
    if (o.cv === cv && o.iv) { tetDraw(o); return; }
    if (o.iv) clearInterval(o.iv);
    o.cv = cv; o.t = 0; o.last = Date.now();
    try { cv.focus({ preventScroll: true }); } catch (e) { /* */ }
    o.iv = win.setInterval(() => {
      if (!cv.isConnected) { clearInterval(o.iv); o.iv = 0; return; }
      if (o.paused || o.over) return;
      const now = Date.now(); o.t += Math.min(250, now - o.last); o.last = now;
      if (o.t >= (o.drop || 650)) { o.t = 0; const c = o.cur; if (!tetHit(o, c.m, c.x, c.y + 1)) c.y++; else tetFix(o); if (o.over) o.paused = 1; tetDraw(o); }
    }, 50);
    let sx = 0, sy = 0;
    cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    cv.addEventListener('pointerup', (e) => {
      if (o.over) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) tetKey(o, o.paused ? 'pause' : 'rot');
      else if (Math.abs(dx) > Math.abs(dy)) tetKey(o, dx > 0 ? 'right' : 'left'); else tetKey(o, dy > 0 ? 'down' : 'drop');
    });
    tetDraw(o);
  }
  P.tet = (o) => `<div class="app gpage">${nb('俄罗斯方块', '<a data-act="tetnew" data-re="1">↻</a>')}<div class="body"><p class="gst gscore">分数 0</p><div class="gcvwrap"><canvas id="tetcv" width="230" height="460" tabindex="0" aria-label="俄罗斯方块"></canvas></div><div class="gpad tetpad"><a data-act="tetkey" data-k="left">◀</a><a data-act="tetkey" data-k="rot">⟳</a><a data-act="tetkey" data-k="right">▶</a><a data-act="tetkey" data-k="down">▼</a><a data-act="tetkey" data-k="drop">⤓</a></div><p class="tip">键盘 ← → ↓ 移动,↑ 旋转,空格 速降,P 暂停;也可以在方块上滑动</p></div></div>`;

  const SN_N = 18, SN_S = 19;   // 18×18 格, 每格 19px(canvas 342×342)
  function snNew(o) { o.sn = [[8, 9], [7, 9], [6, 9]]; o.dir = [1, 0]; o.nd = [1, 0]; o.score = 0; o.over = 0; o.paused = 0; o.speed = 170; snFood(o); }
  function snFood(o) { const free = []; for (let y = 0; y < SN_N; y++) for (let x = 0; x < SN_N; x++) if (!o.sn.some(([a, b]) => a === x && b === y)) free.push([x, y]); o.food = free.length ? rnd(free) : null; }
  function snStep(o) {
    if (o.paused || o.over) return;
    const d = o.nd, h = o.sn[0], nx = h[0] + d[0], ny = h[1] + d[1];
    o.dir = d;
    const eat = o.food && nx === o.food[0] && ny === o.food[1], body = eat ? o.sn : o.sn.slice(0, -1);
    if (nx < 0 || ny < 0 || nx >= SN_N || ny >= SN_N || body.some(([a, b]) => a === nx && b === ny)) { o.over = 1; snDraw(o); return; }
    o.sn.unshift([nx, ny]); if (eat) { o.score += 10; o.speed = Math.max(75, 170 - o.score * 0.8); snFood(o); } else o.sn.pop();
    snDraw(o);
  }
  function snKey(o, k) {
    if (o.over) return;
    const d = o.dir;
    if (k === 'pause') { o.paused = !o.paused; snDraw(o); return; }
    if (o.paused) { o.paused = 0; }
    const nd = k === 'up' ? [0, -1] : k === 'down' ? [0, 1] : k === 'left' ? [-1, 0] : k === 'right' ? [1, 0] : null;
    if (nd && !(o.sn.length > 1 && nd[0] === -d[0] && nd[1] === -d[1])) o.nd = nd;
    if (nd) o.dir = nd;   // 立即转向(下一步也按新方向走)
    snDraw(o);
  }
  function snDraw(o) {
    const cv = o.cv, g = cv && cv.getContext && cv.getContext('2d'); if (!g) return;
    const W = cv.width, H = cv.height, bx = 4, by = 4;
    g.clearRect(0, 0, W, H); g.fillStyle = '#151518'; g.fillRect(0, 0, W, H);
    const cell = (x, y, col, a, r) => { g.globalAlpha = a == null ? 1 : a; g.fillStyle = col; const x0 = bx + x * SN_S + 1, y0 = by + y * SN_S + 1, s = SN_S - 2; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, s, s, r == null ? 5 : r); else g.rect(x0, y0, s, s); g.fill(); g.globalAlpha = 1; };
    if (o.food) { cell(o.food[0], o.food[1], '#ff453a', 1, 9); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(bx + o.food[0] * SN_S + 7, by + o.food[1] * SN_S + 7, 2, 0, 7); g.fill(); }
    o.sn.forEach(([x, y], i) => cell(x, y, i === 0 ? '#30d158' : `hsl(${135 + Math.min(30, i * 1.2)},62%,${Math.max(38, 54 - i * 0.7)}%)`, 1, i === 0 ? 7 : 5));
    if (o.over || o.paused) {
      g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = '#fff';
      g.font = '700 24px -apple-system,"PingFang SC",sans-serif'; g.fillText(o.over ? '游戏结束' : '已暂停', W / 2, H / 2 - 8);
      g.font = '500 15px -apple-system,"PingFang SC",sans-serif'; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillText(o.over ? `得分 ${o.score} · 点右上角 ↻ 再来一局` : '点方向键继续', W / 2, H / 2 + 22);
    }
    const s = view.querySelector('.gscore'); if (s) s.textContent = `得分 ${o.score} · 长度 ${o.sn.length}`;
  }
  function snAttach(o) {
    const cv = view.querySelector('#sncv'); if (!cv) return;
    if (o.cv === cv && o.iv) { snDraw(o); return; }
    if (o.iv) clearInterval(o.iv);
    o.cv = cv; o.t = 0; o.last = Date.now();
    try { cv.focus({ preventScroll: true }); } catch (e) { /* */ }
    o.iv = win.setInterval(() => {
      if (!cv.isConnected) { clearInterval(o.iv); o.iv = 0; return; }
      if (o.paused || o.over) return;
      const now = Date.now(); o.t += Math.min(250, now - o.last); o.last = now;
      if (o.t >= o.speed) { o.t = 0; snStep(o); }
    }, 40);
    let sx = 0, sy = 0;
    cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    cv.addEventListener('pointerup', (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return; snKey(o, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); });
    snDraw(o);
  }
  P.snake = (o) => `<div class="app gpage">${nb('贪吃蛇', '<a data-act="snnew" data-re="1">↻</a>')}<div class="body"><p class="gst gscore">得分 0</p><div class="gcvwrap"><canvas id="sncv" width="350" height="350" tabindex="0" aria-label="贪吃蛇"></canvas></div><div class="gpad dpad"><a data-act="snkey" data-k="up" style="grid-column:2">▲</a><a data-act="snkey" data-k="left">◀</a><a data-act="snkey" data-k="pause">Ⅱ</a><a data-act="snkey" data-k="right">▶</a><a data-act="snkey" data-k="down" style="grid-column:2">▼</a></div><p class="tip">键盘方向键也能玩;在棋盘上滑动转向</p></div></div>`;

  const MN_N = 8, MN_M = 10;   // 8×8 格, 10 颗雷
  function mnNew(o) { o.n = MN_N; o.cells = new Array(MN_N * MN_N).fill(0).map(() => ({ m: 0, o: 0, f: 0, n: 0 })); o.start = 0; o.over = 0; o.flag = 0; }
  function mnPlace(o, i) {
    const x0 = i % MN_N, y0 = (i / MN_N) | 0, ban = new Set([i]);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < MN_N && y < MN_N) ban.add(y * MN_N + x); }
    const pool = o.cells.map((_, k) => k).filter((k) => !ban.has(k));
    for (let n = 0; n < MN_M && pool.length; n++) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; o.cells[k].m = 1; }
    o.cells.forEach((c, k) => { if (c.m) { c.n = 0; return; } let n = 0; const x = k % MN_N, y = (k / MN_N) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < MN_N && Y < MN_N && o.cells[Y * MN_N + X].m) n++; } c.n = n; });
  }
  function mnOpen(o, i) {
    if (o.over) return; const c0 = o.cells[i]; if (!c0 || c0.o || c0.f) return;
    if (!o.start) { mnPlace(o, i); o.start = 1; }
    if (c0.m) { o.over = -1; o.cells.forEach((c) => { if (c.m) c.o = 1; }); return; }
    const st = [i]; c0.o = 1;
    while (st.length) { const k = st.pop(), x = k % MN_N, y = (k / MN_N) | 0; if (o.cells[k].n) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < MN_N && Y < MN_N) { const j = Y * MN_N + X, c = o.cells[j]; if (!c.o && !c.m && !c.f) { c.o = 1; if (!c.n) st.push(j); } } } }
    if (o.cells.every((c) => c.o || c.m || c.f)) { o.over = 1; o.cells.forEach((c) => { if (c.m) c.f = 1; }); }
  }
  P.mine = (o) => {
    const flags = o.cells.filter((c) => c.f || (c.o && c.m)).length;
    return `<div class="app gpage">${nb('扫雷', '<a data-act="mnnew" data-re="1">↻</a>')}<div class="body"><p class="gst">${o.over === 1 ? '全部排完 🎉' : o.over === -1 ? '踩到雷了 💣' : `剩 ${Math.max(0, MN_M - flags)} 颗雷`}${o.over ? '' : ' · ' + (o.flag ? '点格子插旗 🚩' : '点格子挖开 ⛏')}</p><div class="mng">${o.cells.map((c, i) => `<i data-act="mncell" data-i="${i}" class="${c.o ? (c.m && o.over === -1 ? 'op mine' : 'op' + (c.n ? ' n' + c.n : '')) : c.f ? 'flag' : ''}">${c.o ? (c.m ? '💣' : c.n || '') : c.f ? '🚩' : ''}</i>`).join('')}</div><div class="tbtn" style="margin:0 18px 14px"><a data-act="mnflagmode" style="background:${o.flag ? '#ff9500' : '#8e8e93'}">${o.flag ? '🚩 插旗模式(再点切回挖开)' : '⛏ 挖开模式(点这里切换插旗)'}</a></div><p class="tip">第一次点开的那格一定是安全的。电脑上右键也能直接插旗。</p></div></div>`;
  };
  // 每次 render 后: 当前是这几个 canvas 游戏就把画面接上(状态存在 nav 里的页面对象上, 重新渲染不丢)
  function gHook(o) {
    if (!o) return;
    if (o.p === 'tet') tetAttach(o); else if (o.p === 'snake') snAttach(o);
  }

  function render() {
    if (!shown || !D) return;
    const o = top();
    const keep = {}; view.querySelectorAll('input[id],textarea[id]').forEach((e) => { keep[e.id] = e.value; });
    const sc = (view.querySelector('.body') || {}).scrollTop || 0, pg = view.dataset.pg;
    view.innerHTML = (locked && S.lock ? P.lock : P[o.p] || P.home)(o) + (sheet ? `<div class="mask" data-act="closesheet"></div><div class="sheet">${sheet}</div>` : '');
    view.dataset.pg = o.p + (o.id || o.cid || o.app || '');
    if (pg === view.dataset.pg) { const ap = view.querySelector('.app'); if (ap) ap.classList.add('na'); }
    Object.keys(keep).forEach((id) => { const e = view.querySelector('#' + id); if (e && !e.value) e.value = keep[id]; });
    const b = view.querySelector('.body');
    if (b) b.scrollTop = o.p === 'chat' || o.p === 'call' || o.p === 'tchat' ? b.scrollHeight : pg === view.dataset.pg ? sc : 0;
    const wp = locked && S.lock && S.lockBg ? S.lockBg : S.wall; $('.scr').style.backgroundImage = wp ? `url("${String(wp).replace(/"/g, '%22')}")` : '';
    const h = pnow().getHours(), autoDark = S.autoDark && (h < 7 || h >= 22);
    $('.scr').classList.toggle('dark', autoDark || o.p === 'home' || o.app === 'x' || o.p === 'player' || o.p === 'call' || (o.p === 'peek' && (!o.k || o.k === 'av' || (o.k === 'album' && o.i != null))) || (o.p === 'set' && S.iconGlass !== false) || (locked && S.lock));
    $('.scr').style.setProperty('--bubble-me', S.bubbleColor || '#95ec69');
    fixImgs(view);
    tick(); badge(); charm();
    try { gHook(o); } catch (e) { /* */ }
  }
  // vals = 输入框预填的内容(可选; 比如识图结果, 用户可以改一下再点确定)
  const ask = (title, fields, cb, vals) => { const v = vals || []; sheet = `<h3>${title}</h3>${fields.map((f, i) => `<input id="sf${i}" placeholder="${esc(f)}" value="${esc(v[i] || '')}">`).join('')}<div><a data-act="closesheet">取消</a><a class="ok" data-act="sheetok">确定</a></div>`; askCb = cb; render(); const e = view.querySelector('#sf0'); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (er) { /* */ } } };
  let askCb = null;
  // 列表选择弹层(选模型 / 选音色): list = [{ id, label, sub }]
  let pickCb = null, pickList = [];
  const pick = (title, list, cur, cb) => { pickList = list; pickCb = cb; sheet = `<h3>${title}</h3><input id="pf" placeholder="输入关键字筛选…"><section class="plist">${list.map((x, i) => `<a data-act="pickit" data-i="${i}" class="${x.id === cur ? 'on' : ''}">${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</a>`).join('')}</section><div><a data-act="closesheet">取消</a></div>`; render(); };

  /* ---------- 事件 ---------- */
  // 用户评论: 默认挂起, 下次刷新该平台时让 AI 一起回应(设置里可改成立即回复)
  function addCmt(app, p, v, to) {
    if (!v) return;
    p.comments.push({ user: userName(), text: v, me: true, wait: true, to: to || '' });
    saveD(); render();
    if (S.cmtNow) genComments(app, p, v); else toast('评论已发出,下次刷新时会有人回复');
  }
  // char 与 NPC 的私聊记录(key = 对方名字)
  function tpush(k, name, m) {
    const t = D.tchats[k] || (D.tchats[k] = { name, msgs: [] });
    m.id = uid(); m.ts = Date.now(); t.msgs.push(m); if (t.msgs.length > 300) t.msgs.splice(0, 50);
    return m;
  }
  // 导出时去掉的密钥 / 导入时不覆盖的本机位置信息
  // 转账 / 红包共用一个发送入口
  // 聊天菜单 / TA 的手机里"这个人是谁"的几项: 备注名; 主聊天可以改角色名, 其他人可以设为主角色
  const whoLinks = (c) => (c.group ? '' : `<a data-act="alias">备注名</a>${c.id === 'main' ? '<a data-act="mainname">改角色名</a>' : contact('main').group ? '' : '<a data-act="setmain">设为主角色</a>'}`);
  /* 模拟器/世界卡(卡名不是角色名): 第一次打开小手机、通讯录里已经有正文带进来的人时, 问一次主角色是谁 */
  function askMainOnce() {
    if (!shown || !D || D.mainAsk || D.mainName || sheet || !simCard()) return;
    const main = D.contacts.find((c) => c.id === 'main'); if (!main || main.group) return;
    const cs = D.contacts.filter((c) => c.id !== 'main' && !c.group && !c.cast).slice(0, 6); if (!cs.length) return;
    sheet = `<h3>这张卡像是模拟器 / 世界卡<br><small style="font-weight:400;color:#888">主聊天、TA 的手机、备忘录、提醒都会用主角色的名字。这个聊天的主角色是谁?(以后可以在聊天右上角 ··· 里改)</small></h3><div class="wrap">${cs.map((c) => `<a data-act="askmain" data-cid="${c.id}">${esc(c.name)}</a>`).join('')}<a data-act="askmain" data-other="1">其他名字…</a><a data-act="askmain">保持「${esc(cardName())}」</a></div>`;
    render();
  }
  async function selfShot(cid, desc) {
    toast('正在生成照片…');
    try {
      const u = await genImage(await picPrompt(desc, true, userName()));
      sendMsg(cid, { type: 'image', url: u, text: desc });
    } catch (e) { toast(e.message || String(e)); }
  }
  function askTf(hb) {
    const cid = top().cid, c = contact(cid), verb = hb ? '发红包给' : '转账给';
    ask(verb + ' ' + esc(cname(c)), ['金额', hb ? '祝福语(可选)' : '备注(可选)'], (a, n) => {
      const v = parseFloat(a); if (!(v > 0)) return toast('请输入金额'); if (v > D.balance) return toast('余额不足');
      bill(verb + cname(c), -v); panel = '';
      const m = { type: 'transfer', amount: v, note: n, status: 'pending' }; if (hb) m.hb = true;
      if (hb && c.group && !isMain()) { grabHb(cid, pushMe(cid, m)); if (S.autoReply !== false) reply(cid); } else sendMsg(cid, m);
    });
  }
  // 群红包: 我发的由群成员当场抢完(本地随机分, 不调用 API); 别人发的我只能抢到其中一份(见 settleTf)
  function grabHb(cid, m) {
    const mem = (contact(cid).members || []).slice().sort(() => Math.random() - 0.5).slice(0, Math.min(8, Math.round(m.amount * 100))); if (!mem.length) return;
    let left = Math.round(m.amount * 100), best = ['', 0];
    mem.forEach((who, i) => {
      const cut = i === mem.length - 1 ? left : Math.max(1, Math.min(left - (mem.length - 1 - i), Math.round((left / (mem.length - i)) * 2 * Math.random())));
      left -= cut; if (cut > best[1]) best = [who, cut];
      if (cut > 0) push(cid, { from: 'sys', type: 'text', text: `${who} 领取了你的红包 ¥${money(cut / 100)}` });
    });
    m.status = 'received';
    push(cid, { from: 'sys', type: 'text', text: `红包已被领完,${best[0]} 手气最佳` }); refreshChat();
  }
  // 收款/退回、代付/拒绝: 手机里的弹层和正文卡片上的按钮共用。只记账, 不调用 API; 之后发消息或点"让TA说话"时 TA 才回应
  function settleTf(cid, id, ok) {
    const m = chatOf(cid).find((x) => x.id === id); if (!m || m.from === 'me' || m.status !== 'pending') return '';
    const c = contact(cid), who = m.who || cname(c), w = m.hb ? '红包' : '转账'; let t;
    if (ok) {
      const amt = c.group && m.hb ? Math.max(0.01, +money(m.amount * (0.1 + Math.random() * 0.5))) : m.amount;
      m.status = 'received'; if (amt !== m.amount) m.got = amt;
      bill(`收到${who}的${w}`, amt); t = `${userName()}${m.hb ? '领取了' + who + '的红包' : '已收款'} ¥${money(amt)}`;
    } else { m.status = 'refunded'; t = `${userName()}退回了${w} ¥${money(m.amount)}`; }
    push(cid, { from: 'sys', type: 'text', text: t });
    if (isMain()) { pendMain.push('〔手机〕' + t); pendHint(); }
    return t;
  }
  function settleOd(cid, id, ok) {
    const m = chatOf(cid).find((x) => x.id === id); if (!m || m.from === 'me' || m.kind !== 'ask' || m.status !== 'pending') return '';
    if (ok && m.price > D.balance) { toast('余额不足'); return ''; }
    const who = m.who || cname(contact(cid)); let t;
    if (ok) { m.status = 'paid'; bill(`帮${who}代付 ${m.name}`, -m.price); t = `${userName()}已帮${who}付款 ¥${money(m.price)}「${m.name}」`; }
    else { m.status = 'refused'; t = `${userName()}拒绝了代付请求`; }
    push(cid, { from: 'sys', type: 'text', text: t });
    if (isMain()) { pendMain.push('〔手机〕' + t); pendHint(); }
    return t;
  }
  // 一条消息的纯文字内容(不带发言人、不带它自己引用的那一层)
  const msgText = (m, c) => line(Object.assign({}, m, { quote: null }), c).replace(/^[^:]*: /, '');
  // 截断到 n 个字符, 不把 emoji 切成半个(半个字符会让个别接口报 failed to read request body)
  const clip = (s, n) => { const a = Array.from(String(s || '')); let r = a.slice(0, n).join(''); while (r && !r.isWellFormed()) r = r.slice(0, -1); return r; };
  // 长按(或右键)一条消息: 引用 / 复制 / 撤回 / 删除
  function msgMenu(mid) {
    const o = top(); if (o.p !== 'chat') return;
    const m = chatOf(o.cid).find((x) => x.id === mid); if (!m) return;
    const plain = m.type !== 'transfer' && m.type !== 'order';
    const canSee = m.type === 'image' && !!m.url && m.from !== 'sys' && seeReady();
    sheet = `<h3 style="font-weight:400;font-size:14px;color:#666">${esc(clip(msgText(m, contact(o.cid)), 40))}</h3><div>${canSee ? `<a data-act="msee" data-id="${m.id}">AI 识图</a>` : ''}${plain ? `<a data-act="mq" data-id="${m.id}">引用</a><a data-act="mcopy" data-id="${m.id}">复制</a>` : ''}${m.from === 'me' && plain ? `<a data-act="mrecall" data-id="${m.id}">撤回</a>` : ''}<a data-act="mdel" data-id="${m.id}">删除</a></div>`;
    render();
  }
  // 拍一拍: 双击对方头像。只留一行提示, 不调用 API
  function pat(cid, mid) {
    const c = contact(cid), m = chatOf(cid).find((x) => x.id === mid); if (!m || m.from !== 'them') return;
    const t = `${userName()} 拍了拍 ${m.who || cname(c)}`;
    push(cid, { from: 'sys', type: 'text', text: t }); refreshChat();
    if (isMain()) { pendMain.push('〔手机〕' + t); pendHint(); }
  }
  const saveText = (name, text) => { const a = doc.createElement('a'); a.href = win.URL.createObjectURL(new win.Blob([text], { type: 'text/css' })); a.download = name; doc.body.appendChild(a); a.click(); setTimeout(() => { win.URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  const CSSTPL = `/* 鱼鱼小手机 · 美化模板
   用法: 改好后在 设置 → 自定义美化 里上传这个文件(或把内容贴进"手机界面 CSS")。
   这里的样式排在自带样式后面; 没生效时在属性值后面加 !important。
   改坏了点不到设置: 点酒馆助手里的「手机位置重置」按钮, 会暂时关闭自定义美化。
   下面每一段都注释掉了, 想改哪段就去掉那段外面的注释符号。 */

/* ---------- 整机 ---------- */
/* .phone { border-radius: 52px; }                      手机外壳 */
/* .scr { background-image: url("https://图片链接"); }    屏幕(壁纸也可以在 设置 → 外观 里换) */
/* .sb { color: #fff; }                                 顶部状态栏(时间、信号) */
/* .isl { background: #000; }                           灵动岛 */
/* .ball { }                                            收起手机后的悬浮球 */
/* .ball.dim { opacity:.34 }                            悬浮球静置几秒后变淡的程度(.ball.dim.edge 是贴边时) */

/* ---------- 主屏 ---------- */
/* .wd h1 { font-size: 76px; font-weight: 300; }        大时钟 */
/* .wd p { }                                            日期 */
/* .ic i { border-radius: 50%; }                        App 图标(这一行是改成圆形) */
/* .ic span { font-size: 12px; }                        图标下面的名字 */
/* .dock { background: rgba(255,255,255,.2); }          底部 Dock 栏 */

/* ---------- 所有 App 页面通用 ---------- */
/* .app { background: #f2f2f7; }                        页面背景 */
/* .nb { background: #f7f7f7; }                         顶部标题栏 */
/* .nb b { color: #000; }                               标题文字 */
/* .row { background: #fff; }                           列表里的一行(微信列表、搜索结果等) */

/* ---------- 微信聊天界面 ---------- */
/* .app.chat .msgs { background: #ededed; }             聊天背景(也可以在 设置 → 外观 里传图) */
/* .msg .bb { background: #fff; color: #000; border-radius: 6px; }   对方的气泡 */
/* .msg.me .bb { background: #95ec69; color: #000; }    我的气泡 */
/* .msg .av { border-radius: 50%; }                     头像(这一行是改成圆形) */
/* .gw em { color: #888; }                              群聊里气泡上方的名字 */
/* .sysm { color: #999; }                               时间、"已收款"这类灰色系统提示 */
/* .inp { background: #f7f7f7; }                        底部输入栏 */
/* .inp input { background: #fff; border-radius: 6px; } 输入框 */
/* .snd { background: #07c160; }                        发送按钮 */

/* ---------- 朋友圈 ---------- */
/* .pq .pqn { color: #576b95; }                         发帖人的名字 */
/* .pq > div > p { font-size: 15.5px; }                 正文 */
/* .pqbox { background: #f7f7f7; }                      点赞和评论区 */

/* ---------- 字体(整台手机) ---------- */
/* .phone, .phone input, .phone textarea { font-family: "你的字体", sans-serif; } */
`;
  const SECRET = ['apiKey', 'imgKey', 'ttsKey', 'elKey', 'oaKey', 'apiUrl', 'naiKey', 'seeKey', 'seeUrl'];
  const LOCAL = ['x', 'y', 'mx', 'my', 'bx', 'by', 'shown', 'zoom', 'books'];
  let pendImp = null;
  const A = {
    toggle: () => toggle(),
    tr: (d) => { if (TR.has(d.id)) TR.delete(d.id); else TR.add(d.id); render(); },
    gmem: () => { const c = contact(top().cid); sheet = null; ask('群成员(逗号分隔,现有:' + esc((c.members || []).join('、')) + ')', ['例如:小林,阿哲,班长'], (v) => { const l = [...new Set(String(v || '').split(/[,，、\s]+/).filter(Boolean))]; if (!l.length) return; c.members = l; c.group = true; saveD(); }); },
    // 点图片看大图; 帖子的配图可以左右翻同一条帖子里的其他几张, 也可以在大图里重新生成这一张
    zoom: (d, el) => {
      const src = el.dataset.mp ? IMGREF + el.dataset.mp : el.getAttribute('src'), p = d.id ? findPost(d.id) : null;
      if (!p) return zoomImg([el.currentSrc || el.src]);
      const all = pUrls(p), list = all.filter(Boolean);
      zoomImg(list, list.indexOf(src), imgOn() && !p.mine ? (j) => postImg(p, all.indexOf(list[j]), true) : null);
    },
    // 本机存储占用: 浏览器的 localStorage 是酒馆和所有脚本共用的(约 5MB), 列出最占地方的几项
    stor: () => {
      const rows = [], kb = (n) => (n / 1024 >= 100 ? Math.round(n / 1024) : (n / 1024).toFixed(1)) + ' KB'; let total = 0;
      try { const ls = win.localStorage; for (let i = 0; i < ls.length; i++) { const k = ls.key(i), n = (k.length + (ls.getItem(k) || '').length); total += n; rows.push([k, n]); } } catch (e) { /* */ }
      rows.sort((a, b) => b[1] - a[1]);
      const mine = (k) => /^myphone_/.test(k);
      sheet = `<h3>本机存储占用</h3><div class="stor" style="display:block;border:0;margin:0"><p>一共用了约 <b>${kb(total)}</b>(浏览器上限约 5000 KB,酒馆和所有脚本共用)</p>${rows.slice(0, 6).map((r) => `<p>${mine(r[0]) ? '【小手机】' : ''}${esc(r[0].slice(0, 34))}:${kb(r[1])}</p>`).join('')}<p style="color:#8e8e93">小手机自己的图片(头像、壁纸、表情)现在放在另一个空间更大的地方,不占这里。占用大的如果不是【小手机】的项,就是酒馆或别的脚本的数据。</p></div><div><a data-act="closesheet">关闭</a><a class="ok" data-act="storclean">清理小手机缓存</a></div>`; render();
    },
    storclean: () => { sheet = null; try { win.localStorage.removeItem('myphone_code_v1'); win.localStorage.removeItem('myphone_version_v1'); win.localStorage.removeItem('myphone_last_method_v1'); } catch (e) { /* */ } saveS(); render(); toast('已清理(代码缓存下次打开会自动重新下载)'); },
    clkreal: () => { delete D.clk; saveD(); tick(); render(); },
    clkcus: () => { if (!D.clk) { D.clk = { off: 0 }; saveD(); } render(); },
    clkset: () => { const e = view.querySelector('#clkv'), fz = view.querySelector('#clkfz'), t = e && e.value ? new Date(e.value).getTime() : NaN; if (isNaN(t)) return toast('先选一个日期和时间'); D.clk = fz && fz.checked ? { fix: t } : { off: t - Date.now() }; saveD(); tick(); render(); toast('手机时间已设置'); },
    setsec: (d) => (d.s === 'news' ? showNews(true) : d.s === 'upd' ? upGo() : go({ p: 'set', id: d.s })),
    rebuild: () => { sheet = `<h3>按正文重新导入手机消息?</h3><p class="tip" style="padding:0 6px 12px">会把正文里的微信、朋友圈等重新导入一遍(来自正文的内容先清掉再导,转账等状态会回到未处理);只在手机里发的内容不受影响。</p><div><a data-act="closesheet">取消</a><a class="ok" data-act="rebuildok">重建</a></div>`; render(); },
    rebuildok: async () => { sheet = null; render(); if (!inlineOn()) return toast('需要先在 设置 → 聊天模式 里打开正文气泡'); const k = await rebuildAll(true); toast(`${WM} 已按正文导入 ${k} 条手机内容`); },
    fmg: () => go({ p: 'fmg', app: top().app || 'pyq', sel: {}, open: '' }),
    mgsel: (d) => { const o = top(); o.sel = o.sel || {}; if (o.sel[d.id]) delete o.sel[d.id]; else o.sel[d.id] = 1; render(); },
    mgall: () => { const o = top(), ps = feed(o.app).posts, all = ps.length && ps.every((p) => (o.sel || {})[p.id]); o.sel = {}; if (!all) ps.forEach((p) => { o.sel[p.id] = 1; }); render(); },
    mgopen: (d) => { const o = top(); o.open = o.open === d.id ? '' : d.id; render(); },
    mgcd: (d) => { const p = feed(top().app).posts.find((x) => x.id === d.id); if (p) { p.comments.splice(+d.i, 1); saveD(); render(); } },
    mglk: (d) => { const p = feed(top().app).posts.find((x) => x.id === d.id); if (p) { p.likers = []; saveD(); render(); } },
    mgdel: () => { const o = top(), n = Object.keys(o.sel || {}).length; if (!n) return toast('先勾选要删除的内容'); sheet = `<h3>删除选中的 ${n} 条?</h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="mgdelok">删除</a></div>`; render(); },
    mgdelok: () => { const o = top(), f = feed(o.app), sel = o.sel || {}; f.posts.forEach((p) => { if (sel[p.id]) markGone(p); }); f.posts = f.posts.filter((p) => !sel[p.id]); o.sel = {}; sheet = null; saveD(); render(); },
    upcss: (d) => pickFile('.css,.txt,text/css,text/plain', async (f) => {
      if (f.size > 300 * 1024) return toast('文件太大了(300KB 以内)。CSS 里不要直接塞图片,图片请用链接');
      const t = await f.text();
      S[d.k] = t.charCodeAt(0) === 0xFEFF ? t.slice(1) : t; S.cssOn = true; saveS(); applyCss(); render(); toast('已应用:' + f.name);
    }),
    csstpl: () => saveText('鱼鱼小手机-美化模板.css', CSSTPL),
    cssexp: () => { if (!S.css && !S.cssInline) return toast('还没有自定义美化'); saveText('鱼鱼小手机-我的美化.css', '/* ===== 手机界面 CSS ===== */\n' + (S.css || '') + '\n\n/* ===== 正文气泡 CSS(要单独贴到"正文气泡 CSS"那一栏) ===== */\n' + (S.cssInline ? '/*\n' + S.cssInline.split('*/').join('* /') + '\n*/' : '') + '\n'); },
    cssclr: () => { sheet = '<h3>清空自定义美化?</h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="cssclrok">清空</a></div>'; render(); },
    cssclrok: () => { sheet = null; S.css = ''; S.cssInline = ''; saveS(); applyCss(); render(); },
    upaud: (d) => pickFile('audio/*', async (f) => {
      if (f.size > 3 * 1024 * 1024) return toast('音频太大了,请选 3MB 以内的');
      await IDB.run('readwrite', (s) => s.put(f, 'aud_' + d.k));
      Object.keys(audUrl).forEach((x) => { if (x.startsWith(d.k)) delete audUrl[x]; });
      S[d.k] = 'local:' + f.name; saveS(); render(); toast('已设置(只保存在这台设备上)');
    }),
    tonetest: (d) => {
      if (d.k === 'vib') { if (!win.navigator.vibrate) return toast('这个浏览器不支持震动(iPhone 上的浏览器都不支持)'); try { win.navigator.vibrate([220, 120, 220]); } catch (e) { /* */ } return toast('已发出震动(电脑上不会有感觉)'); }
      playTone(d.k, false, 8000).then((a) => { if (a) return; beep(true); toast(S[d.k] ? '这个音频放不出来(文件不在这台设备上或链接失效),先用默认声音' : '当前是默认声音'); });
    },
    // 群聊里点成员名字 = @TA
    at: (d) => { const e = view.querySelector('#ci'); if (!e || top().p !== 'chat') return; e.value = (e.value ? e.value.replace(/\s*$/, ' ') : '') + '@' + d.n + ' '; e.focus(); },
    rwho: () => { const c = contact(top().cid); sheet = `<h3>这一次让谁来回复?</h3><div class="wrap">${(c.members || []).map((n) => `<a data-act="rgo" data-n="${esc(n)}">${esc(n)}</a>`).join('')}<a data-act="closesheet">取消</a></div>`; render(); },
    rgo: (d) => { sheet = null; render(); reply(top().cid, 0, d.n); },
    csearch: () => { const cid = top().p === 'chat' ? top().cid : ''; sheet = null; panel = ''; go({ p: 'csearch', cid, q: '' }); const e = view.querySelector('#csq'); if (e) e.focus(); },
    csgo: () => { const e = view.querySelector('#csq'); top().q = e ? e.value.trim() : ''; render(); },
    csopen: (d) => { const id = d.id; A.chat({ cid: d.cid }); setTimeout(() => { const el = id && view.querySelector(`.msg[data-mid="${id}"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('hit'); } else toast('这条消息比较早,已经归档,不在当前聊天页里'); }, 80); },
    phopen: (d) => go({ p: 'album', i: +d.i }),
    phnav: (d) => { const o = top(), n = albumList().length; if (!n) return back(); o.i = (o.i + +d.d + n) % n; render(); },
    phwall: (d) => { const set = (u) => { S.wall = u; saveS(); render(); toast('已设为主屏壁纸'); }; if (isRef(d.u)) imgGet(d.u.slice(IMGREF.length)).then((x) => (x ? set(x) : toast('这张图不在这台设备上'))); else set(d.u); },
    callok: () => { const o = top(); if (o.p !== 'call' || o.st !== 'in') return; o.st = 'on'; o.t0 = Date.now(); if (o.first) { o.log.push({ t: o.first }); if (S.ttsOn) speak(o.first, cname(contact(o.cid))); render(); } else callTurn(o); },
    planw: (d) => { top().pw = d.n; render(); },
    cmenu: () => { const c = contact(top().cid); sheet = `<h3>${esc(dname(c))}</h3><div class="wrap">${isMain() ? '' : '<a data-act="regen">重新回复</a>'}${c.group && !isMain() ? '<a data-act="rwho">指定回复</a>' : ''}<a data-act="csearch">搜索记录</a>${whoLinks(c)}<a data-act="cav">换头像</a><a data-act="cavx">默认头像</a><a data-act="setvoice">音色</a>${c.group && !c.castG ? '<a data-act="gmem">群成员</a>' : ''}${c.group ? '' : `<a data-act="blk"${c.blocked ? '' : ' style="color:#fa5151"'}>${c.blocked ? '移出黑名单' : '拉黑'}</a>`}${c.id !== 'main' ? '<a data-act="delc">删除</a>' : ''}</div>`; render(); },
    // 撤掉 TA 最近这一轮回复(已收款的转账、已付的代付除外), 重新生成
    regen: () => {
      sheet = null; const cid = top().cid, l = chatOf(cid);
      if (typing[cid]) return render();
      while (l.length) {
        const m = l[l.length - 1];
        const drop = m.src == null && (m.from === 'them' ? !((m.type === 'transfer' || (m.type === 'order' && m.kind === 'ask')) && m.status !== 'pending') : m.from === 'sys' && /^回复失败/.test(m.text || ''));
        if (!drop) break; l.pop();
      }
      saveD(); render(); reply(cid);
    },
    mode: (d) => setMode(d.m),
    ghost: async () => {
      const o = top(), s = SOC[o.app], hint = ((view.querySelector('#pb') || {}).value || '').trim(); let j = null;
      await withLoad('ghost', async () => { j = await aiJSON(`【社交平台模拟】现在不是写小说。请替「${userName()}」写一条准备发在「${s.name}」上的帖子:用${userName()}本人的口吻,符合TA的人设和最近的剧情经历;风格:${s.style}${o.app === 'x' && S.xAdult ? ';' + adultX() : ''}。${hint ? `TA 想发的大致内容是:"${hint}",请围绕它来写。` : ''}只输出 JSON,不要其他文字:{"title":"标题(可为空字符串)","content":"正文","tags":["话题"]}`, `替${userName()}写一条${s.name}。`); });
      if (Array.isArray(j)) j = j[0];
      if (!j || top() !== o) return;
      const put = (id, v) => { const e = view.querySelector(id); if (e && v) e.value = v; };
      put('#pt', String(j.title || '')); put('#pb', String(j.content || j.text || '')); put('#pg', (Array.isArray(j.tags) ? j.tags : []).map((t) => String(t).replace(/^#|#$/g, '')).join(' '));
    },
    setvoice: () => { const n = cname(contact(top().cid)), tc = ttsCfg(), map = tc.map; sheet = null; ask(`${esc(n)} 的 ${tc.n} 音色`, [`音色(当前:${(S[map] || {})[n] || '默认 ' + (S[tc.voice] || '未设置')})`], (v) => { S[map] = S[map] || {}; if (v) S[map][n] = v; else delete S[map][n]; saveS(); toast(v ? '已设置' : '已恢复默认音色'); }); },
    elpick: async (d) => {
      if (!S.elKey) return toast('先填 ElevenLabs API Key');
      toast('正在拉取音色…');
      try { const l = await elVoiceList(); pick(`选择音色(共 ${l.length} 个)`, l, S[d.k], (v) => { S[d.k] = v; saveS(); render(); toast('已选择音色'); }); } catch (e) { toast(e.message || String(e)); }
    },
    ttstest: () => { if (!S.ttsOn) return toast('先打开"开启语音"'); speak('你好呀,今天过得怎么样?', charName()); },
    wxtab: (d) => { top().tab = d.t; render(); },
    tchat: (d) => go({ p: 'tchat', k: d.k }),
    tcav: () => { const o = top(), t = D.tchats[o.k]; if (!t) return; const set = (n) => pickImg(300, (u) => { const c = D.contacts.find((x) => x.id !== 'main' && !x.group && x.name === n); if (c) c.avatar = u; else { D.navs = D.navs || {}; D.navs[n] = u; } saveD(); render(); scanInline(); }, true); const ns = t.name.split('、'); if (ns.length > 1) pick('给谁换头像', ns.map((n) => ({ id: n, label: n })), '', (x) => set(x && x.id ? x.id : x)); else set(ns[0]); },
    tcdel: () => { delete D.tchats[top().k]; saveD(); back(); },
    tcmore: () => { const k = top().k, t = D.tchats[k]; if (!t) return; const ch = charName(); withLoad('tc', async () => {
      const out = await ai(`【${ch}的手机·微信私聊】现在不是写小说。这是「${ch}」和「${t.name}」之间的微信,${userName()}不在这个聊天里,是在偷看${ch}的手机。请根据人设、两人的关系和当前剧情,续写他们接下来的 2~6 条微信。每行一条,格式:发言人名字: [标签] 内容。可用标签 [文字] [表情] [语音] [图片] [转账]金额|备注 [位置]。只输出消息。`, `【聊天记录】\n${t.msgs.slice(-20).map((m) => m.who + ': ' + line(m, {}).replace(/^[^:]*: /, '')).join('\n') || '(暂无)'}`);
      parseGroup(out, { members: [ch].concat(t.name.split('、')) }).forEach((m) => { if (!m.act) tpush(k, t.name, m); }); saveD(); }); },
    pqm: (d) => { const o = top(); o.menu = o.menu === d.id ? '' : d.id; render(); },
    pqc: (d) => { top().menu = ''; const p = feed('pyq').posts.find((x) => x.id === d.id); if (p) ask('评论', ['说点什么…'], (v) => addCmt('pyq', p, v, '')); },
    pqr: (d) => { const p = feed('pyq').posts.find((x) => x.id === d.id), c = p && p.comments[+d.i]; if (!c || c.me) return; ask('回复 ' + esc(c.user), ['说点什么…'], (v) => addCmt('pyq', p, v, c.user)); },
    cre: (d) => { const o = top(), p = feed(o.app).posts.find((x) => x.id === o.id), c = p && p.comments[+d.i]; if (!c || c.me) return; o.to = c.user; render(); const e = view.querySelector('#cmi'); if (e) e.focus(); },
    cnow: () => { const o = top(), p = feed(o.app).posts.find((x) => x.id === o.id); if (p) genComments(o.app, p, (p.comments.filter((c) => c.me && c.wait).pop() || {}).text); },
    genimg: (d) => { const p = feed(top().app || 'pyq').posts.concat(...Object.values(D.cmoms || {})).find((x) => x.id === d.id); if (!p) return; if (!imgOn()) return toast('先在设置 → 生图 里填接口'); postImg(p, d.i != null ? +d.i : undefined, d.re === '1'); },
    cimg: () => { const o = top(); pickImg(1080, (u) => { o.img = u; render(); }); },
    od: (d) => { const cid = top().cid, m = cid && chatOf(cid).find((x) => x.id === d.id); if (!m || m.from === 'me' || m.kind !== 'ask' || m.status !== 'pending') return; sheet = `<h3>帮 ${esc(cname(contact(cid)))} 付款 ¥${money(m.price)}<br><small style="font-weight:400;color:#888">${esc(m.name)}</small></h3><div><a data-act="odno" data-id="${m.id}">拒绝</a><a class="ok" data-act="odpay" data-id="${m.id}">付款</a></div>`; render(); },
    odpay: (d) => { sheet = null; settleOd(top().cid, d.id, true); render(); },
    odno: (d) => { sheet = null; settleOd(top().cid, d.id, false); render(); },
    mq: (d) => { const o = top(), c = contact(o.cid), m = chatOf(o.cid).find((x) => x.id === d.id); sheet = null; if (m) o.quote = { who: m.from === 'me' ? userName() : m.who || cname(c), text: clip(msgText(m, c), 40) }; render(); const e = view.querySelector('#ci'); if (e) e.focus(); },
    mcopy: (d) => { const o = top(), m = chatOf(o.cid).find((x) => x.id === d.id); sheet = null; render(); if (!m) return; try { win.navigator.clipboard.writeText(msgText(m, contact(o.cid))).then(() => toast('已复制'), () => toast('复制失败,浏览器不允许')); } catch (e) { toast('复制失败,浏览器不允许'); } },
    qx: () => { top().quote = null; render(); },
    mrecall: (d) => {
      const cid = top().cid, l = chatOf(cid), i = l.findIndex((x) => x.id === d.id); sheet = null; if (i < 0) return render();
      const t = `${userName()}撤回了一条消息`;
      l[i] = { id: l[i].id, ts: l[i].ts, from: 'sys', type: 'text', text: t }; saveD();
      if (isMain()) { pendMain.push('〔手机〕' + t); pendHint(); }
      render();
    },
    mdel: (d) => { const cid = top().cid; D.chats[cid] = chatOf(cid).filter((x) => x.id !== d.id); sheet = null; saveD(); render(); },
    memoadd: () => ask('新备忘录', ['写点什么…'], (v) => { if (!v) return; D.memos = [{ id: uid(), text: v.slice(0, 300), ts: Date.now() }].concat(D.memos || []).slice(0, 50); saveD(); }),
    memodel: (d) => { (D.memos || []).splice(+d.i, 1); saveD(); render(); },
    togstart: () => togStart(), togend: () => togEnd(), togtalk: () => togTalk(), togpick: () => togPick(),
    shoptab: (d) => { top().tab = d.t; render(); },
    'p-ord': () => { panel = ''; go({ p: 'shop' }); },
    cav: () => { const c = contact(top().cid); sheet = null; render(); pickImg(300, (u) => { if (c.id === 'main' && !D.mainName) { S.cav = S.cav || {}; S.cav[cardName()] = u; saveS(); } else { c.avatar = u; saveD(); } render(); scanInline(); }, true); },
    cavx: () => { const c = contact(top().cid); sheet = null; if (c.id === 'main' && !c.avatar) { if (S.cav) delete S.cav[cardName()]; saveS(); } else { c.avatar = ''; saveD(); } render(); },
    impstk: () => pickFile('.txt,.json,.csv,.md,text/plain,application/json', async (f) => {
      const t = await f.text(); let n = 0, j = null;
      const add = (cap, url) => { url = String(url || '').trim(); if (/^https?:\/\//.test(url) && !S.myStickers.some((s) => s.url === url)) { S.myStickers.push({ url, cap: String(cap || '表情').trim().slice(0, 20) || '表情' }); n++; } };
      try { j = JSON.parse(t); } catch (e) { /* 不是 JSON 就按行读 */ }
      if (j && typeof j === 'object') (Array.isArray(j) ? j : Object.keys(j).map((k) => ({ name: k, url: j[k] }))).forEach((x) => { if (typeof x === 'string') add('', x); else if (x) add(x.cap || x.name || x.title || x.desc, x.url || x.src || x.link); });
      else t.split(/\r?\n/).forEach((l) => { const m = l.match(/https?:\/\/[^\s"'<>)\]]+/); if (m) add(l.replace(m[0], '').replace(/^[\s\-—–:：|,，=!\[\]()]+|[\s\-—–:：|,，=!\[\]()]+$/g, ''), m[0]); });
      saveS(); if (n) { top().g = -1; top().q = ''; } render(); toast(n ? `导入了 ${n} 个表情` : '文档里没有找到图片链接');
    }),
    clrstk: () => { sheet = '<h3>清空"我的"表情?</h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="clrstkok">清空</a></div>'; render(); },
    clrstkok: () => { sheet = null; S.myStickers = []; saveS(); render(); },
    g48new: (d) => { const o = { p: 'g2048', g: new Array(16).fill(0), score: 0, over: false }; g48add(o); g48add(o); if (d.re) nav.pop(); go(o); },
    g48: (d) => { const o = top(); if (o.p !== 'g2048' || o.over) return; g48move(o, +d.d); render(); },
    mmnew: (d) => { const e = ['🐱', '🐶', '🐰', '🦊', '🐻', '🐼', '🐸', '🐧']; if (d.re) nav.pop(); go({ p: 'gmem', cards: e.concat(e).sort(() => Math.random() - 0.5), open: [], done: [], moves: 0 }); },
    mm: (d) => { const o = top(), i = +d.i; if (o.lock || o.done[i] || o.open.includes(i)) return; o.open.push(i); if (o.open.length === 2) { o.moves++; const [a, b] = o.open; if (o.cards[a] === o.cards[b]) { o.done[a] = o.done[b] = 1; o.open = []; } else { o.lock = 1; setTimeout(() => { o.open = []; o.lock = 0; if (top() === o) render(); }, 700); } } render(); },
    rpsopen: () => go({ p: 'grps', w: 0, l: 0, t: 0 }),
    rps: (d) => { const o = top(), me = +d.k, ta = Math.floor(Math.random() * 3), r = (me - ta + 3) % 3; o.me = me; o.ta = ta; o.r = r; if (r === 1) o.w++; else if (r === 2) o.l++; else o.t++; render(); },
    // 新游戏: 俄罗斯方块 / 贪吃蛇 / 扫雷(状态存在 nav 里的页面对象上, 不调用 API)
    tetopen: () => { const o = { p: 'tet', b: new Array(TET_W * TET_H).fill(0), score: 0, lines: 0, lv: 1, drop: 650, over: 0, paused: 0, next: '' }; tetSpawn(o); go(o); },
    tetnew: (d) => { const o = top(); if (o.p !== 'tet') return; const n = { p: 'tet', b: new Array(TET_W * TET_H).fill(0), score: 0, lines: 0, lv: 1, drop: 650, over: 0, paused: 0, next: '' }; tetSpawn(n); if (d.re) nav.pop(); go(n); },
    tetkey: (d) => { const o = top(); if (o.p === 'tet') tetKey(o, d.k); },
    snopen: () => { const o = { p: 'snake' }; snNew(o); go(o); },
    snnew: (d) => { const o = top(); if (o.p !== 'snake') return; const n = { p: 'snake' }; snNew(n); if (d.re) nav.pop(); go(n); },
    snkey: (d) => { const o = top(); if (o.p === 'snake') snKey(o, d.k); },
    mnopen: () => { const o = { p: 'mine' }; mnNew(o); go(o); },
    mnnew: (d) => { const o = top(); if (o.p !== 'mine') return; const n = { p: 'mine' }; mnNew(n); if (d.re) nav.pop(); go(n); },
    mncell: (d) => { const o = top(); if (o.p !== 'mine' || o.over) return; const i = +d.i, c = o.cells[i]; if (o.flag) { if (c && !c.o) c.f = c.f ? 0 : 1; } else mnOpen(o, i); render(); },
    mnflagmode: () => { const o = top(); if (o.p !== 'mine') return; o.flag = !o.flag; render(); },
    mnflag: (d) => { const o = top(); if (o.p !== 'mine' || o.over) return; const c = o.cells[+d.i]; if (c && !c.o) { c.f = c.f ? 0 : 1; render(); } },
    // 微信底部 tab: 微信 / 通讯录 / 发现 / 我
    wxhome: () => { const o = top(); if (o.p === 'wx') { if (o.tab) { o.tab = ''; render(); } } else if (o.p === 'contacts' || o.p === 'discover' || o.p === 'me') { nav[nav.length - 1] = { p: 'wx' }; render(); } else go({ p: 'wx' }); },
    contacts: () => { const o = top(); if (o.p === 'contacts') return; if (o.p === 'wx' || o.p === 'discover' || o.p === 'me') { nav[nav.length - 1] = { p: 'contacts' }; render(); } else go({ p: 'contacts' }); },
    discover: () => { const o = top(); if (o.p === 'discover') return; if (o.p === 'wx' || o.p === 'contacts' || o.p === 'me') { nav[nav.length - 1] = { p: 'discover' }; render(); } else go({ p: 'discover' }); },
    wxme: () => { const o = top(); if (o.p === 'me') return; if (o.p === 'wx' || o.p === 'contacts' || o.p === 'discover') { nav[nav.length - 1] = { p: 'me' }; render(); } else go({ p: 'me' }); },
    groups: () => go({ p: 'groups' }),
    blklist: () => go({ p: 'freq', blk: 1 }),
    csidx: (d, el) => { const L = d.l; const t = view.querySelector('#csg_' + L); if (t && t.scrollIntoView) t.scrollIntoView({ block: 'start' }); },
    // 自定义图标(设置 → 外观与美化 → 主屏图标美化)
    icset: (d) => { const id = d.id, nm = (APP_ICONS.find((x) => x[0] === id) || [id, id])[1], cur = cusIcon(id); sheet = `<h3>${esc(nm)} 的图标</h3><div class="wrap">${cur ? `<a data-act="icrst" data-id="${id}">恢复默认图标</a>` : ''}<a data-act="icup" data-id="${id}">上传图片</a><a data-act="ictx" data-id="${id}">用 emoji / 文字</a></div><div><a data-act="closesheet">取消</a></div>`; render(); },
    icup: (d) => { sheet = null; pickImg(240, (u) => { S.icons = S.icons || {}; S.icons[d.id] = u; saveS(); toast('图标已换好'); render(); }); },
    ictx: (d) => { sheet = null; const id = d.id, cur = (S.icons || {})[id]; ask('用 emoji 或 1~2 个字当图标', ['emoji 或文字,例如 🐱', '背景颜色,如 #ff9500(留空用灰色)'], (t, b) => { if (!t) return; S.icons = S.icons || {}; S.icons[id] = { t: Array.from(t).slice(0, 2).join(''), b: /^#[0-9a-fA-F]{3,8}$/.test(b || '') ? b : '#8e8e93' }; saveS(); render(); }, [cur && cur.t ? cur.t : '', cur && cur.b ? cur.b : '']); },
    icrst: (d) => { sheet = null; if (S.icons) delete S.icons[d.id]; saveS(); render(); },
    icclr: () => { sheet = '<h3>把所有图标恢复成默认?</h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="icclrok">恢复默认</a></div>'; render(); },
    icclrok: () => { sheet = null; S.icons = {}; saveS(); render(); toast('已恢复默认图标'); },
    exp: (d, el) => el.classList.toggle('op'),
    tr: async (d) => {
      const m = findMsg(d.id); if (!m) return;
      if (trOpen.has(m.id) && (m.tr || trBusy.has(m.id))) { trOpen.delete(m.id); return render(); }
      trOpen.add(m.id);
      if (m.tr || trBusy.has(m.id)) return render();
      trBusy.add(m.id); render();
      try { const t = await trText(m.text); const m2 = findMsg(d.id); if (m2) { m2.tr = t; saveD(); } } catch (e) { toast(e.message || String(e)); }
      trBusy.delete(m.id); render();
    },
    'p-hbm': () => askTf(true),
    diag: () => diag(),
    addbook: () => pickFile('.txt,.md,.markdown,.html,.htm,.xhtml,.epub,.docx,text/plain,text/markdown,text/html,application/epub+zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document', async (f) => {
      try {
        const r = await bookText(f); let t = String(r.text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
        if (!t) return toast('这个文件里没有读出文字');
        if (t.length > 8000000) t = t.slice(0, 8000000);
        const id = uid();
        await IDB.run('readwrite', (s) => s.put(t, id));
        S.books.push({ id, title: r.title, pos: 0, len: t.length }); saveS(); render();
        toast(`已导入《${r.title}》(约 ${(t.length / 10000).toFixed(1)} 万字)`);
      } catch (e) { toast('导入失败:' + ((e && e.message) || e)); }
    }),
    openbook: async (d) => { const b = S.books[+d.i]; const t = await IDB.run('readonly', (s) => s.get(b.id)).catch(() => null); if (!t) return toast('这本书的文件不在这台设备上了,请重新导入'); go({ p: 'read', i: +d.i, text: t }); rtop(); },
    delbook: (d) => { const b = S.books.splice(+d.i, 1)[0]; saveS(); if (b) IDB.run('readwrite', (s) => s.delete(b.id)).catch(() => {}); render(); },
    rnext: () => { const o = top(), b = S.books[o.i], e = pageEnd(o.text, b.pos); if (e >= o.text.length) return toast('已经是最后一页'); b.pos = e; saveS(); render(); rtop(); },
    rprev: () => { const o = top(), b = S.books[o.i]; if (!b.pos) return; const p = Math.max(0, b.pos - 900), k = o.text.lastIndexOf('\n', p); b.pos = p && k > p - 300 ? k + 1 : p; saveS(); render(); rtop(); },
    toc: () => { const o = top(), list = [], re = /^[ \t　]*(第[零一二三四五六七八九十百千万两\d]+[章节回卷集部][^\n]{0,30})$/gm; let m; while ((m = re.exec(o.text)) && list.length < 800) list.push({ t: m[1].trim(), pos: m.index }); go({ p: 'toc', list, i: o.i }); },
    tocgo: (d) => { const o = top(); S.books[o.i].pos = +d.pos; saveS(); nav.pop(); render(); rtop(); },
    rshare: () => { const o = top(), b = S.books[o.i]; sendMsg('main', { type: 'text', text: `[分享小说《${b.title}》里的一段] ${o.text.slice(b.pos, b.pos + 280).replace(/\s+/g, ' ')}…` }); toast('已分享给 ' + charName()); },
    gnew: (d) => { const o = { p: 'gomoku', b: new Array(GN * GN).fill(0), last: -1, over: 0 }; if (d.re) nav.pop(); go(o); },
    gmove: (d) => {
      const o = top(), i = +d.i; if (o.over || o.b[i]) return;
      const end = (w) => { o.over = w; const t = `${userName()}和${charName()}下了一盘五子棋,${w === 1 ? userName() + '赢了' : w === 2 ? charName() + '赢了' : '打成了平局'}`; push('main', { from: 'sys', type: 'text', text: t }); nudge('main', t); };
      o.b[i] = 1;
      if (gwin(o.b, i, 1)) end(1); else { const j = gai(o.b); if (j < 0) end(3); else { o.b[j] = 2; o.last = j; if (gwin(o.b, j, 2)) end(2); } }
      render();
    },
    todopen: () => go({ p: 'tod' }),
    todgo: (d) => { const o = top(); withLoad('tod', async () => { o.q = (await ai(`【真心话大冒险】现在不是写小说。「${soloName()}」正在和${userName()}玩真心话大冒险,请以「${soloName()}」的口吻给${userName()}出一个"${d.k}"题目,要符合人设和两人目前的关系。只输出题目本身,一两句话,不要其他内容。`, `出一个${d.k}题目`)).split('\n')[0]; o.k = d.k; }); },
    todans: () => { const o = top(); push('main', { from: 'them', who: contact('main').group ? soloName() : undefined, type: 'text', text: `【${o.k}】${o.q}` }); nav.pop(); A.chat({ cid: 'main' }); },
    unlock: () => { locked = false; render(); },
    'p-call': () => { panel = ''; startCall(top().cid, false); },
    'p-vcall': () => { panel = ''; startCall(top().cid, true); },
    csay: () => { const o = top(), e = view.querySelector('#cli'), v = e.value.trim(); if (!v || o.wait) return; e.value = ''; o.log.push({ me: 1, t: v }); callTurn(o); },
    hang: () => { const o = top(), st = o.st; if (o.p !== 'call') return; o.st = 'end'; nav.pop(); if (st === 'on') { const s = Math.round((Date.now() - o.t0) / 1000), nm = cname(contact(o.cid)); push(o.cid, { from: 'sys', type: 'text', text: `${o.video ? '视频' : '语音'}通话 ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, log: o.log.map((l) => (l.me ? userName() : nm) + ': ' + l.t).join(' / ').slice(0, 800) }); } else push(o.cid, { from: 'sys', type: 'text', text: st === 'in' ? '已拒绝来电' : '通话未接通' }); render(); },
    peekgo: () => genPeek(top().cid || soloId(), top().k || 'memo'),
    peekk: (d) => go({ p: 'peek', cid: top().cid || soloId(), k: d.k }),
    peeki: (d) => { const o = top(); go({ p: 'peek', cid: o.cid || soloId(), k: o.k, i: +d.i }); },
    peekwx: () => go({ p: 'wx', tab: 'ta' }),
    peekfind: () => go({ p: 'find', cid: top().cid || soloId() }),
    // 备注名 / 主角色: 聊天右上角菜单和 TA 的手机主屏共用
    whomenu: () => { const c = contact(top().cid || soloId()); sheet = `<h3>${esc(dname(c))}${c.alias ? `<br><small style="font-weight:400;color:#888">本名:${esc(cname(c))}</small>` : ''}</h3><div class="wrap">${whoLinks(c)}${(D.pwall || {})[c.id] ? '<a data-act="pwallx">恢复默认壁纸</a>' : ''}</div>`; render(); },
    alias: () => { const c = contact(top().cid || soloId()); sheet = null; ask(`给「${esc(cname(c))}」设置备注名`, [c.alias ? `当前:${c.alias}(留空 = 去掉备注)` : '备注名(只改手机里显示的名字)'], (v) => { if (v) c.alias = v.slice(0, 20); else delete c.alias; saveD(); }); },
    mainname: () => { sheet = null; ask('这个聊天的主角色叫什么', [`当前:${charName()}(留空 = 用角色卡名)`], (v) => { setMain(v); toast(`主角色:${charName()}`); syncInject(); scanInline(); }); },
    setmain: () => { const c = contact(top().cid || soloId()); sheet = null; if (c.id === 'main' || c.group) return render(); const n = c.name; setMain(n); toast(`已把「${n}」设为这个聊天的主角色`); syncInject(); scanInline(); render(); },
    askmain: (d) => { sheet = null; D.mainAsk = 1; saveD(); if (d.cid) { const c = D.contacts.find((x) => x.id === d.cid); if (c) { setMain(c.name); toast(`已把「${c.name}」设为这个聊天的主角色`); syncInject(); scanInline(); } render(); } else if (d.other) A.mainname(); else render(); },
    addday: () => ask('添加纪念日', ['名称,如:在一起', '日期,如 2026-02-14'], (n, d) => { if (n && !isNaN(new Date(d))) { D.days.push({ name: n, date: d }); saveD(); } else toast('日期请写成 2026-02-14 这样'); }),
    delday: (d) => { D.days.splice(+d.i, 1); saveD(); render(); },
    plan: () => { const cs = cast(), w = cs.length > 1 ? (cs.includes(top().pw) ? top().pw : cs[0]) : ''; withLoad('plan', async () => { const j = await aiJSON(`【日程】现在不是写小说。请只根据「${w || charName()}」的人设、职业、性格和生活习惯,生成TA普通一天的日程安排 6~8 项,体现TA的性格和作息;不要复述、总结或延续已经发生的剧情。每项不超过 20 个字。只输出 JSON 数组,不要其他文字:[{"time":"09:00","thing":"做什么"}]`, '生成日常日程', true); const pl = (Array.isArray(j) ? j : j.plan || []).map((x) => ({ time: String(x.time || ''), thing: String(x.thing || '') })).filter((x) => x.thing); if (!pl.length) throw new Error('没有生成出日程,请重试'); S.plans = S.plans || {}; if (w) { D.plans = D.plans || {}; D.plans[w] = pl; S.plans[cardName() + '/' + w] = pl; } else { D.plan = pl; S.plans[cardName()] = pl; } saveS(); await flushD(); }); },
    shopgo: () => { const q = view.querySelector('#shq').value.trim(); if (!q) return; top().q = q; top().tab = 'res'; withLoad('shop', async () => {
      const j = await aiJSON(`【购物/外卖平台】现在不是写小说。根据世界观(物价、时代、地点要符合设定),为搜索词生成 6 件商品或外卖,像真实电商平台的搜索结果:商品要具体、有真实感(品牌感的名字、规格、口味/尺码等)。${S.shopAdult ? '如果搜索词是成人向的(情趣内衣、玩具、计生用品等),可以照常给出这类商品,描述可以暧昧;只面向成年人。' : ''}只输出 JSON 数组,不要其他文字:[{"name":"商品标题(含规格,像电商标题)","desc":"两三句卖点介绍","price":到手价数字,"orig":优惠前原价数字,"tag":"一句促销或热度短语,如 本周热度+9% / 官方立减15%","emoji":"一个emoji","shop":"店铺名","from":"发货地,如 浙江杭州","sales":"如 已售2000+","type":"外卖 或 网购","revs":[{"user":"买家昵称","text":"一句真实口吻的评价"}],"prm":"这件商品的英文生图提示词"}]`, '搜索:' + q);
      D.shop = (Array.isArray(j) ? j : j.items || []).map((x) => ({ name: String(x.name || ''), desc: String(x.desc || ''), price: Math.abs(parseFloat(x.price)) || 9.9, orig: Math.abs(parseFloat(x.orig)) || 0, tag: String(x.tag || '').slice(0, 24), emoji: String(x.emoji || '🛍️').slice(0, 4), shop: String(x.shop || ''), from: String(x.from || '').slice(0, 12), sales: String(x.sales || ''), revs: (Array.isArray(x.revs) ? x.revs : []).slice(0, 3).map((r) => ({ user: String((r && r.user) || '买家'), text: String((r && r.text) || '') })).filter((r) => r.text), prm: String(x.prm || ''), plat: PLAT[String(x.type || '').trim()] || (/外卖/.test(x.type) ? '美团外卖' : '淘宝') })).filter((x) => x.name);
      saveD();
      if (imgOn() && S.imgAuto) { const l = D.shop; setTimeout(async () => { for (const g of l.slice(0, 4)) if (D.shop === l) await shopImg(g); }, 50); }
    }); },
    shopcat: (d) => { const e = view.querySelector('#shq'); if (e) { e.value = d.q; A.shopgo(); } },
    shopen: (d) => go({ p: 'shop', i: +d.i }),
    shimg: (d) => { if (imgOn()) shopImg(D.shop[+d.i], true); },
    // TA 的手机: 相册生图 / 壁纸
    odimg: (d) => ordImg(d.n),
    pkbuyimg: (d) => peekBuyImg(top().cid || soloId(), +d.i),
    // 聊天里的 [图片]: 点一下按描述生成
    mimg: (d) => { const o = top(); let m = null, who = ''; if (o.p === 'tchat') { const t = D.tchats[o.k]; m = t && t.msgs.find((x) => x.id === d.id); who = m ? m.who : ''; } else { m = chatOf(o.cid).find((x) => x.id === d.id); who = m ? (m.from === 'me' ? userName() : m.who || cname(contact(o.cid))) : ''; } if (m) msgImg(m, who); },
    // 发帖时让 AI 画配图(画面描述留空就按正文来; 带上"我的外貌")
    cgen: () => { const o = top(); if (!imgOn()) return toast('先在设置 → 生图 里填接口'); const pb = view.querySelector('#pb'), txt = pb ? pb.value.trim() : ''; ask('AI 生成配图', ['画面描述(留空 = 按正文来画)'], async (a) => { const desc = a || txt; if (!desc) return toast('先写点正文,或者填画面描述'); toast('正在生成配图…'); try { const u = await genImage(await picPrompt(desc, true, userName())); if (nav.includes(o)) { o.img = u; render(); } } catch (e) { toast(e.message || String(e)); } }); },
    pkimg: () => { const o = top(); peekImg(o.cid || soloId(), o.i, true); },
    pkimgall: () => peekImgAll(top().cid || soloId()),
    pkwall: () => { const o = top(), cid = o.cid || soloId(), it = ((D.peek[cid] || {}).album || [])[o.i]; if (!it || !it.url) return; D.pwall = D.pwall || {}; D.pwall[cid] = { u: it.url }; saveD(); toast('已设为 TA 的手机壁纸'); },
    pwallx: () => { sheet = null; const cid = top().cid || soloId(); if (D.pwall) delete D.pwall[cid]; saveD(); render(); },
    phwallta: (d) => { const cid = soloId(); D.pwall = D.pwall || {}; D.pwall[cid] = { u: d.u }; saveD(); toast(`已设为 ${dname(contact(cid))} 的手机壁纸`); },
    // 聊天里"拍照": 按描述(加上设置里"我的外貌")用生图接口画一张, 当作我拍的照片发出去
    'p-gen': () => { const cid = top().cid; if (!imgOn()) return toast('先在设置 → 生图 里填接口'); ask('拍一张照片发给 TA(AI 生成)', ['画面描述,如:我在咖啡店的自拍'], (a) => { if (!a) return; panel = ''; selfShot(cid, a); }); },
    buy: (d) => {
      const g = D.shop[+d.i]; if (!g) return;
      const ord = { type: 'order', name: g.name, price: g.price, emoji: g.emoji, shop: g.plat, note: '', kind: d.k === 'ask' ? 'ask' : 'gift', status: d.k === 'ask' ? 'pending' : 'done' };
      if (d.k !== 'ask') { if (g.price > D.balance) return toast('余额不足'); bill('购买 ' + g.name, -g.price); }
      if (g.url) { D.iimg = D.iimg || {}; D.iimg[odKey(g.name)] = g.url; }   // 商品页已经有图: 订单和聊天卡片直接用这张
      D.orders = [{ name: g.name, price: g.price, emoji: g.emoji, plat: g.plat, kind: d.k || 'self', ts: Date.now() }].concat(D.orders || []).slice(0, 40);
      if (d.k) { pushMe('main', ord); saveD(); toast(d.k === 'ask' ? '已发给 ' + charName() + ',等 TA 付款' : '已送给 ' + charName() + ',可以去微信再说点什么'); A.chat({ cid: 'main' }); return; }
      toast('下单成功'); saveD(); render();
    },
    isl: () => { const el = $('.isl'); faceI++; island(); el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing'); if (M.cur && M.audio && !M.audio.paused && top().p !== 'player') go({ p: 'player' }); },
    up: (d) => pickImg(['wall', 'lockBg', 'chatBg', 'pyqCover'].includes(d.k) ? 1200 : 300, (u) => { S[d.k] = u; saveS(); render(); }, d.k === 'myAvatar'),
    upstk: () => pickImg(300, (u) => ask('这个表情的含义', ['如:开心 / 抱抱'], (c) => { S.myStickers.push({ url: u, cap: c || '表情' }); saveS(); })),
    home: () => { nav = [{ p: 'home' }]; panel = ''; sheet = null; render(); },
    back: () => { panel = ''; sheet = null; back(); },
    open: (d) => { if (['wx', 'peek', 'memo', 'cal'].includes(d.app)) setTimeout(askMainOnce, 350); const m = { wx: { p: 'wx' }, wallet: { p: 'wallet' }, music: { p: 'music' }, find: { p: 'find' }, set: { p: 'set' }, peek: { p: 'peek' }, cal: { p: 'cal' }, shop: { p: 'shop' }, book: { p: 'book' }, game: { p: 'game' }, memo: { p: 'memo' }, album: { p: 'album' }, wea: { p: 'wea' }, pomo: { p: 'pomo' } }[d.app] || { p: 'feed', app: d.app }; locked = false; if (d.app === 'pyq') { notes = notes.filter((x) => x.app !== 'pyq'); if (D.pyqNew) { D.pyqNew = 0; saveD(); } } go(m); },
    chat: (d) => { locked = false; notes = notes.filter((x) => x.cid !== d.cid); contact(d.cid).unread = 0; saveD(); panel = ''; go({ p: 'chat', cid: d.cid }); },
    addc: () => go({ p: 'addc' }),
    savec: () => { const n = view.querySelector('#cn').value.trim(); if (!n) return toast('请填写名字'); const mem = view.querySelector('#cmem').value.split(/[,，、\s]+/).filter(Boolean); D.contacts.push({ id: uid(), name: n, note: view.querySelector('#cnote').value.trim(), avatar: view.querySelector('#cav').value.trim(), group: mem.length > 0, members: mem }); saveD(); view.querySelectorAll('input,textarea').forEach((e) => { e.value = ''; }); back(); },
    delc: () => { sheet = null; const cid = top().cid; D.contacts = D.contacts.filter((c) => c.id !== cid); delete D.chats[cid]; saveD(); back(); },
    send: () => { const o = top(), e = view.querySelector('#ci'), v = e.value.trim(), cid = o.cid; e.value = ''; if (v) { const q = o.quote; o.quote = null; sendMsg(cid, q ? { type: 'text', text: v, quote: q } : { type: 'text', text: v }); if (q) render(); } else if (isMain()) flushMain(); else reply(cid); },
    togsum: () => { top().sumOpen = !top().sumOpen; render(); },
    pn: (d) => { panel = panel === d.pn ? '' : d.pn; render(); },
    sg: (d) => { top().g = +d.g; top().q = ''; const e = view.querySelector('#sq'); if (e) e.value = ''; render(); },
    sends: (d) => { sendMsg(top().cid, { type: 'sticker', p: d.p, cap: d.cap }); },
    adds: () => ask('添加自定义表情', ['图片链接(https://...)', '表情含义,如:开心'], (u, c) => { if (/^(https?:|data:|\/)/.test(u)) { S.myStickers.push({ url: u, cap: c || '表情' }); saveS(); } else toast('需要 http(s) 图片链接'); }),
    'p-stk': () => { panel = 'stk'; render(); },
    'p-tfm': () => askTf(false),
    'p-loc': () => ask('发送位置', ['地点名称', '详细地址(可选)'], (a, b) => { if (a) { panel = ''; sendMsg(top().cid, { type: 'location', name: a, addr: b }); } }),
    'p-voi': () => ask('发送语音', ['你说的话'], (a) => { if (a) { panel = ''; sendMsg(top().cid, { type: 'voice', text: a }); } }),
    'p-img': () => { const cid = top().cid; pickImg(720, async (u) => {
      // 开了 AI 识图: 先让 AI 看图写下内容描述, 预填到输入框里(可以改), TA 据此知道图片里是什么
      let pre = '';
      // (没配置识图接口时不提示, 照旧手写描述)
      if (seeOn() && seeReady()) { toast('正在识图…'); try { pre = await aiSee(u); } catch (e) { toast(e.message || String(e)); } }
      ask('图片里是什么?(可不填;填了 TA 才知道内容)', ['例如:我刚做的晚饭'], (a) => { panel = ''; sendMsg(cid, { type: 'image', url: u, text: a || '一张照片' }); }, [pre]);
    }); },
    // 长按图片消息 → AI 识图: 结果记在这张图上(D.see), 相册里也能看到
    msee: async (d) => {
      const o = top(), m = chatOf(o.cid).find((x) => x.id === d.id); if (!m || !m.url) return;
      const key = seeKey(m.url); seeBusy.add(key);
      sheet = `<h3>AI 识图</h3><p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#8e8e93;text-align:left">正在看这张图…</p><div><a data-act="closesheet">关闭</a></div>`; render();
      let t = '', er = '';
      try { t = await aiSee(m.url); m.see = t; seePut(m.url, t); saveD(); } catch (e) { er = (e && e.message) || String(e); }
      seeBusy.delete(key);
      if (!sheet || !/AI 识图/.test(String(sheet))) return;   // 中途已经关掉或打开了别的弹层
      sheet = `<h3>AI 识图</h3><p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#333;text-align:left;white-space:pre-wrap;-webkit-user-select:text;user-select:text">${esc(er ? er : t)}</p><div><a data-act="closesheet">关闭</a></div>`; render();
    },
    // 相册看照片 → AI 识图
    phsee: async (d) => {
      const u = d.u, key = seeKey(u); if (seeBusy.has(key)) return;
      let real = u; if (isRef(u)) real = (await imgGet(u.slice(IMGREF.length))) || '';
      if (!real) return toast('这张图不在这台设备上,没法识图');
      seeBusy.add(key); render();
      try { const t = await aiSee(real); seePut(u, t); saveD(); } catch (e) { toast(e.message || String(e)); }
      seeBusy.delete(key); if (top().p === 'album' && top().i != null) render();
    },
    'p-shm': () => { if (!M.cur) return toast('先在音乐里放一首歌'); panel = ''; sendMsg(top().cid, { type: 'music', name: M.cur.name, artist: M.cur.artist }); },
    'p-poke': () => { panel = ''; render(); if (isMain()) flushMain(); else reply(top().cid); },
    'p-clr': () => { sheet = '<h3>清空和 TA 的聊天记录?</h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="clrok">清空</a></div>'; render(); },
    clrok: () => { sheet = null; D.chats[top().cid] = []; saveD(); panel = ''; render(); },
    vo: (d, el) => { const p = el.querySelector('p'); p.hidden = !p.hidden; if (S.ttsOn) speak(p.textContent, d.n); },
    tf: (d) => { const cid = top().cid, m = chatOf(cid).find((x) => x.id === d.id); if (!m || m.from === 'me' || m.status !== 'pending') return; sheet = `<h3>${m.hb ? '红包' : '转账'} ¥${money(m.amount)}${m.note ? '<br><small style="font-weight:400;color:#888">' + esc(m.note) + '</small>' : ''}</h3><div><a data-act="tfno" data-id="${m.id}">退回</a><a class="ok" data-act="tfok" data-id="${m.id}">收款</a></div>`; render(); },
    // 收款/退回只记账, 不再自动调用 API —— 收完可以继续打字, 发消息(或点"让TA说话")时 TA 才回复
    tfok: (d) => { sheet = null; settleTf(top().cid, d.id, true); render(); },
    tfno: (d) => { sheet = null; settleTf(top().cid, d.id, false); render(); },
    msong: async (d) => { toast('正在找这首歌…'); const r = await msearch(d.kw.trim()); if (r.length) mplay(0, r); else toast('没搜到这首歌'); },
    closesheet: () => { sheet = null; render(); },
    pickit: (d) => { const x = pickList[+d.i], cb = pickCb; sheet = null; pickCb = null; render(); if (x && cb) cb(x.id); },
    getmodels: async (d) => {
      if (d.k === 'img' && S.imgProv === 'nai') return pick('选择 NovelAI 模型', NAIM.map((m) => ({ id: m, label: m })), S.naiModel, (m) => { S.naiModel = m; saveS(); render(); toast('已选择 ' + m); });
      const img = d.k === 'img', tts = d.k === 'tts', tc = ttsCfg(), base = img ? S.imgUrl : tts ? S[tc.host] : S.apiUrl;
      if (!base) return toast(img ? '先填生图的接口地址' : tts ? '先填语音接口地址' : '接口地址留空时跟随酒馆当前的 API,模型在酒馆里选;要单独指定就先填接口地址');
      toast('正在拉取模型列表…');
      try {
        const l = tts ? await fetchModels(isOa() ? base.replace(/\/audio\/speech\/?$/, '') : base, S[tc.key], !isOa()) : await fetchModels(base, img ? S.imgKey : S.apiKey);
        const cur = tts ? S[tc.model] : (img ? S.imgModel : S.apiModel);
        pick(`选择模型(共 ${l.length} 个)`, l.map((m) => ({ id: m, label: m })), cur, (m) => { S[tts ? tc.model : (img ? 'imgModel' : 'apiModel')] = m; saveS(); render(); toast('已选择 ' + m); });
      } catch (e) { toast(e.message || String(e)); }
    },
    sheetok: () => { const v = [...view.querySelectorAll('.sheet input')].map((e) => e.value.trim()); sheet = null; const cb = askCb; askCb = null; render(); if (cb) cb(...v); render(); },
    refresh: () => genFeed(top().app, top().p === 'hot' ? top().t : ''),
    hot: (d) => { const f = feed('weibo'), h = ((f.hot || {}).list || [])[+d.i]; if (!h) return; go({ p: 'hot', app: 'weibo', t: h.title }); if (!f.posts.some((p) => inTopic(p, h.title))) genFeed('weibo', h.title); },
    hotall: () => { const o = top(); o.all = !o.all; render(); },
    post: (d) => go({ p: 'post', app: top().app, id: d.id }),
    like: (d) => { const p = feed(top().app).posts.find((x) => x.id === d.id); if (p) { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; saveD(); render(); } },
    compose: () => go({ p: 'compose', app: top().app }),
    publish: () => { const o = top(), g = (id) => { const e = view.querySelector(id); const v = e ? e.value.trim() : ''; if (e) e.value = ''; return v; }; const content = g('#pb'), title = g('#pt'), tags = g('#pg'); if (!content && !o.img) return toast('写点内容吧'); const p = normPost({ author: userName(), title, content, tags: tags ? tags.split(/[\s,，#]+/).filter(Boolean) : [], likes: 0, emoji: '✨', imgUrl: o.img || '' }); p.mine = true; p.likes = 0; p.wait = true; feed(o.app).posts.unshift(p); saveD(); nav.pop(); if (o.app === 'pyq') render(); else go({ p: 'post', app: o.app, id: p.id }); if (S.cmtNow) genComments(o.app, p); else toast('已发布,下次刷新时大家会来评论'); },
    delp: (d) => { const o = top(), id = d.id || o.id; const f = feed(o.app); f.posts.forEach((x) => { if (x.id === id) markGone(x); }); f.posts = f.posts.filter((x) => x.id !== id); saveD(); if (o.p === 'post') back(); else render(); },
    cmt: () => { const o = top(), e = view.querySelector('#cmi'), v = e.value.trim(); if (!v) return; e.value = ''; const p = feed(o.app).posts.find((x) => x.id === o.id); if (!p) return; addCmt(o.app, p, v, o.to || ''); o.to = ''; render(); },
    locate: () => genLoc(top().cid || soloId()),
    findc: (d) => { top().cid = d.cid; render(); },
    msrv: () => { S.server = S.server === 'netease' ? 'tencent' : 'netease'; saveS(); render(); },
    msearch: () => { const q = view.querySelector('#mq').value.trim(); if (!q) return; top().q = q; withLoad('ms', async () => { M.res = await msearch(q); if (!M.res.length) toast('没搜到,或接口暂时连不上'); }); },
    mplay: (d) => mplay(+d.i, (d.src === 'fav' ? S.favs : d.src === 'shared' ? sharedList() : M.res).slice()),
    shdel: (d) => { sharedList().splice(+d.i, 1); saveS(); render(); },
    expd: () => {
      const st = JSON.parse(JSON.stringify(S));
      SECRET.forEach((k) => delete st[k]);
      const blob = new win.Blob([JSON.stringify({ app: 'myphone', v: 6, char: charName(), time: new Date().toISOString(), data: D, settings: st }, null, 1)], { type: 'application/json' });
      const a = doc.createElement('a'); a.href = win.URL.createObjectURL(blob); a.download = `小手机_${charName()}_${new Date().toISOString().slice(0, 10)}.json`;
      doc.body.appendChild(a); a.click(); setTimeout(() => { win.URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
    impd: () => pickFile('.json,application/json', async (f) => {
      let j = null; try { j = JSON.parse(await f.text()); } catch (e) { /* */ }
      if (!j || j.app !== 'myphone' || !j.data) return toast('这不是小手机导出的数据文件');
      pendImp = j;
      sheet = `<h3>导入「${esc(j.char || '?')}」的手机数据?<br><small style="font-weight:400;color:#888">会覆盖当前聊天的手机数据(${esc(String(j.time || '').slice(0, 10))} 导出)</small></h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="impok">导入</a></div>`; render();
    }),
    impok: () => {
      const j = pendImp; pendImp = null; sheet = null; if (!j) return render();
      D = Object.assign(blank(), JSON.parse(JSON.stringify(j.data)));
      if (!D.contacts.find((c) => c.id === 'main')) D.contacts.unshift({ id: 'main' });
      if (j.settings) Object.keys(j.settings).forEach((k) => { if (!SECRET.includes(k) && !LOCAL.includes(k)) S[k] = j.settings[k]; });
      saveS(); flushD(); nav = [{ p: 'home' }]; render(); badge(); toast('导入完成');
    },
    shall: () => { const l = sharedList().slice(); if (!l.length) return; mplay(0, l); if (!M.tog) togStart(); go({ p: 'player' }); },
    fav: (d) => { const t = d.src === 'cur' ? M.cur : (d.src === 'fav' ? S.favs : M.res)[+d.i]; if (!t) return; if (isFav(t)) S.favs = S.favs.filter((f) => !(f.id === t.id && f.server === t.server)); else S.favs.push({ name: t.name, artist: t.artist, id: t.id, server: t.server, url: t.url, pic: t.pic, lrc: t.lrc }); saveS(); render(); },
    player: () => go({ p: 'player' }),
    mtoggle: () => { const a = M.audio; if (!a) return; if (a.paused) a.play().catch(() => {}); else a.pause(); },
    mprev: () => mplay(M.idx - 1), mnext: () => mplay(M.idx + 1),
    mshare: () => { sendMsg('main', { type: 'music', name: M.cur.name, artist: M.cur.artist }); toast('已分享给 ' + charName()); },
    seek: (d, el, e) => { const a = M.audio, r = el.getBoundingClientRect(); if (a && a.duration) a.currentTime = ((e.clientX - r.left) / r.width) * a.duration; },
    wipe: () => { sheet = `<h3>确定清空本聊天的手机数据?</h3><div><a data-act="closesheet">取消</a><a class="ok" data-act="wipeok">清空</a></div>`; render(); },
    wipeok: () => { sheet = null; D = blank(); D.contacts.push({ id: 'main' }); D.base = (ctx().chat || []).length; D.v = 25; nosig = {}; saveD(); nav = [{ p: 'home' }]; render(); },
  };
  /* 主动找你: 很久没有操作(手机里没动、正文也没发消息)时, char 偶尔主动发一条微信; 每段沉默只发一次, 你有动作后才会重新计时 */
  let lastAct = Date.now(), idleSent = false;
  const touch = () => { lastAct = Date.now(); idleSent = false; };
  function idleCheck() {
    if (!au('idleOn') || isMain() || !S.api || !D || idleSent || busy || Object.values(typing).some(Boolean) || doc.body.dataset.generating) return;
    const min = Math.max(5, +S.idleMin || 30), gone = (Date.now() - lastAct) / 60000;
    if (gone < min || Math.random() > 0.5) return;
    idleSent = true;
    // 多半是主角色来找; 偶尔是别的聊过天的联系人
    const others = D.contacts.filter((c) => c.id !== 'main' && !c.group && !c.blocked && (D.chats[c.id] || []).length);
    reply(others.length && (contact('main').blocked || Math.random() < 0.25) ? rnd(others).id : 'main', Math.round(gone));
  }
  const idleIv = win.setInterval(idleCheck, 60000);
  ['click', 'keydown'].forEach((ev) => root.addEventListener(ev, touch, true));
  let moved = false;
  root.addEventListener('click', (e) => {
    if (lpEat) { lpEat = false; return; }   // 长按弹出菜单后, 松手那一下不算点击
    if (moved) { moved = false; return; }
    const el = e.target.closest('[data-act]'); if (!el) return;
    const f = A[el.dataset.act]; if (!f) return;
    e.stopPropagation(); if (el.tagName === 'A') e.preventDefault();
    try { f(el.dataset, el, e); } catch (err) { console.warn('[小手机]', err); }
  });
  // 聊天里: 长按/右键消息弹菜单, 双击对方头像拍一拍
  let lpT = 0, lpEat = false, lpXY = null, avTap = ['', 0];
  const msgOf = (e) => (top().p === 'chat' && e.target.closest ? e.target.closest('.msg[data-mid]') : null);
  const lpStop = () => { clearTimeout(lpT); lpT = 0; };
  root.addEventListener('pointerdown', (e) => {
    moved = false;   // 新的一次按下: 清掉上一次拖动留下的标记, 免得它吞掉这一次点击
    lpEat = false; lpStop(); const ms = msgOf(e); if (!ms || !ms.dataset.mid || (e.button != null && e.button > 0)) return;
    lpXY = [e.clientX, e.clientY];
    lpT = setTimeout(() => { lpT = 0; lpEat = true; msgMenu(ms.dataset.mid); }, 520);
  });
  root.addEventListener('pointermove', (e) => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 8) lpStop(); });
  ['pointercancel', 'pointerleave'].forEach((ev) => root.addEventListener(ev, lpStop));
  root.addEventListener('pointerup', (e) => {
    lpStop(); const ms = msgOf(e); if (!ms || ms.classList.contains('me') || !e.target.closest('.av')) return;
    const now = Date.now(); if (avTap[0] === ms.dataset.mid && now - avTap[1] < 380) { avTap = ['', 0]; pat(top().cid, ms.dataset.mid); } else avTap = [ms.dataset.mid, now];
  });
  root.addEventListener('contextmenu', (e) => { const ms = msgOf(e); if (ms && ms.dataset.mid) { e.preventDefault(); lpStop(); msgMenu(ms.dataset.mid); return; } const mc = e.target.closest && e.target.closest('.mng i[data-i]'); if (mc && top().p === 'mine') { e.preventDefault(); A.mnflag({ i: mc.dataset.i }); } });
  let sw = null;
  root.addEventListener('pointerdown', (e) => { sw = top().p === 'g2048' && e.target.closest && e.target.closest('.g48') ? [e.clientX, e.clientY] : null; });
  root.addEventListener('pointerup', (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; A.g48({ d: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1) }); });
  // 左边缘往右滑 = 返回(仿 iOS): 聊天 → 上一页 → 主屏; 微信/通讯录/发现/我 → 主屏
  let sb = null;
  const sbSkip = (p) => p === 'home' || p === 'g2048' || p === 'tet' || p === 'snake' || p === 'mine';
  root.addEventListener('pointerdown', (e) => {
    sb = null;
    if (!shown || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = phone.getBoundingClientRect(); if (e.clientX - r.left > 30) return;
    if (sbSkip(top().p)) return;
    if (e.target.closest && e.target.closest('input,textarea,select,.g48,canvas')) return;
    sb = { x: e.clientX, y: e.clientY, t: Date.now(), on: false };
  });
  root.addEventListener('pointermove', (e) => {
    if (!sb) return; const dx = e.clientX - sb.x, dy = e.clientY - sb.y;
    if (!sb.on) { if (dx > 24 && dx > Math.abs(dy) * 1.4) { sb.on = true; lpStop(); } return; }
    lpStop();
  });
  root.addEventListener('pointerup', (e) => {
    if (!sb) return; const g = sb; sb = null; if (!g.on) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (dx < 64 || Math.abs(dy) > dx * 0.8 || Date.now() - g.t > 900) return;
    moved = true; setTimeout(() => { moved = false; }, 60);
    if (sheet) { sheet = null; render(); return; }
    if (panel) { panel = ''; render(); return; }
    A.back();
  });
  root.addEventListener('pointercancel', () => { sb = null; });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.target.tagName === 'TEXTAREA') return;
    const m = { ci: 'send', cmi: 'cmt', mq: 'msearch', cli: 'csay', shq: 'shopgo', csq: 'csgo' }[e.target.id];
    if (m) { e.preventDefault(); A[m](); } else if (e.target.id === 'sq') { top().q = e.target.value.trim(); render(); } else if (e.target.closest('.sheet')) A.sheetok();
  });
  // 游戏键盘: 俄罗斯方块 / 贪吃蛇(canvas 拿到焦点时方向键生效)
  root.addEventListener('keydown', (e) => {
    const o = top(); if (!shown || !o || (e.target && e.target.closest && e.target.closest('input,textarea,select'))) return;
    if (o.p === 'tet') { const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'rot', ' ': 'drop', Spacebar: 'drop', p: 'pause', P: 'pause' }[e.key]; if (k) { e.preventDefault(); tetKey(o, k); } }
    else if (o.p === 'snake') { const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'pause', Spacebar: 'pause', p: 'pause', P: 'pause' }[e.key]; if (k) { e.preventDefault(); snKey(o, k); } }
  });
  root.addEventListener('input', (e) => { if (e.target.id !== 'pf') return; const q = e.target.value.trim().toLowerCase(); view.querySelectorAll('.plist a').forEach((a) => { a.style.display = a.textContent.toLowerCase().includes(q) ? '' : 'none'; }); });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'pf') return;
    if (t.dataset.bal != null) { D.balance = +money(t.value); saveD(); return; }
    if (t.dataset.cast != null) { const l = [...new Set(t.value.split(/[,，、\s]+/).map((x) => x.trim()).filter(Boolean))]; S.cast = S.cast || {}; if (l.length) S.cast[cardName()] = l; else delete S.cast[cardName()]; saveS(); ensureCast(); saveD(); render(); return; }
    if (t.dataset.look != null) { S.look = S.look || {}; const v = t.value.trim(); if (v) S.look[cardName()] = v; else delete S.look[cardName()]; saveS(); return; }
    if (t.dataset.persona != null) { S.persona = S.persona || {}; S.persona[cardName()] = t.value.trim(); saveS(); return; }
    const k = t.dataset.set; if (!k) return;
    S[k] = t.type === 'checkbox' ? t.checked : k === 'musicApi' ? t.value.split(/\n/).map((x) => x.trim()).filter(Boolean) : t.type === 'number' || k === 'cdn' ? +t.value : t.value.trim();
    if (k === 'idleMin') S.idleMin = Math.max(5, Math.round(+S.idleMin) || 30);
    if (/^css/.test(k)) { if (k !== 'cssOn') S[k] = t.value; applyCss(); }
    saveS(); syncInject(); if (['wall', 'charm', 'charmOn', 'bead', 'lock', 'idleOn', 'idleMin', 'ttsProv', 'imgProv', 'seeOn', 'iconGlass', 'autoOn', 'trOn', 'trApi'].includes(k)) render(); if (k === 'inline') { if (inlineOn()) scanInline(); else unInline(true); } if (k === 'zoom') { S.zoom = parseFloat(S.zoom) || 1; saveS(); layout(); }
  });
  function setMode(m) {
    const was = inlineOn();
    S.mode = m === 'main' ? 'main' : 'phone'; S.toMain = isMain(); saveS();
    pendMain = []; syncInject();
    if (inlineOn()) scanInline(); else if (was) unInline(true);
    if (shown) render();
  }
  root.addEventListener('error', (e) => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.bqb && !/^(https?:|data:|\/)/.test(t.dataset.bqb)) { const n = +t.dataset.i + 1; if (n - S.cdn < CDNS.length) { t.dataset.i = n; t.src = stkUrl(t.dataset.bqb, n); } } }, true);

  /* 拖动:状态栏拖手机, 悬浮球可拖 */
  function drag(handle, target, onEnd, onDouble) {
    let lastTap = 0;
    handle.addEventListener('pointerdown', (e) => {
      const r = target.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top, sx = e.clientX, sy = e.clientY;
      let on = false;
      try { handle.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      const mv = (ev) => { if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return; on = true; moved = true; if (ev.cancelable) ev.preventDefault(); target.style.left = ev.clientX - ox + 'px'; target.style.top = ev.clientY - oy + 'px'; target.style.right = 'auto'; target.style.bottom = 'auto'; };
      const up = () => { doc.removeEventListener('pointermove', mv); doc.removeEventListener('pointerup', up); doc.removeEventListener('pointercancel', up); if (on) { onEnd(parseFloat(target.style.left), parseFloat(target.style.top)); setTimeout(() => { moved = false; }, 80); } else if (onDouble) { const now = Date.now(); if (now - lastTap < 380) { lastTap = 0; onDouble(); } else lastTap = now; } };
      doc.addEventListener('pointermove', mv, { passive: false }); doc.addEventListener('pointerup', up); doc.addEventListener('pointercancel', up);
    });
  }
  drag($('.sb'), phone, (x, y) => { if (isSmall()) { S.mx = x; S.my = y; } else { S.x = x; S.y = y; } saveS(); }, () => toggle(false));
  drag(ball, ball, (x, y) => { S.bx = x; S.by = y; saveS(); });
  if (S.bx != null) { ball.style.left = Math.min(S.bx, win.innerWidth - 50) + 'px'; ball.style.top = Math.min(S.by, win.innerHeight - 50) + 'px'; ball.style.right = 'auto'; ball.style.bottom = 'auto'; }

  /* ---------- 正文中插气泡/帖子:一行一条,【平台】名字:内容 ---------- */
  // 参考柏柏的提示词结构: 用标签包裹, 强调"涉及时应按格式输出"而不是"大概率不需要"
  // 多人卡/群聊: 示例里用第一个角色的名字; 有群聊时告诉正文的 AI 群消息怎么写
  const egName = () => cast()[0] || charName();
  const groupHint = () => {
    const cs = cast();
    const gl = D ? D.contacts.filter((c) => c.group && (c.members || []).length).map((g) => `「${cname(g)}」(成员:${g.members.join('、')}、${userName()})`).concat(Object.keys(D.tgrp || {}).map((k) => `「${k}」(成员:${D.tgrp[k].join('、')};${userName()}不在群里)`)) : [];
    return (cs.length > 1 ? `\n这里有多个角色:${cs.join('、')}。他们各自用自己的名字发消息,不要用"${charName()}"当发送人。\n` : '')
      + `
## 微信群
三个人以上在同一个聊天里说话就是微信群,群里的消息必须用【群聊】,名字写成"发言人→群名",同一个群的消息一行一条连着写(会显示成一张群聊卡片)。
- 群名按人设和剧情自己起,要像真实的微信群名;同一个群前后必须用同一个群名。
- 一个群第一次出现时,先想清楚群里一共有哪些人、${userName()}在不在群里,在群名后面用括号写出全部成员:
【群聊】${egName()}→群名(${egName()}、成员B、成员C、${userName()}):内容
【群聊】成员B→群名:内容
- 之后再写群聊,先对照下面"现有群聊":是已有的群就用原来的群名,不用再写成员;有新人进群,在群名后面的括号里写上新成员;确实是另一个群才起新群名。
- ${userName()}不在群里的群(比如${egName()}和同事、朋友的群),成员里不要写${userName()}。
`
      + (gl.length ? `现有群聊:${gl.join(';')}\n` : '');
  };
  const inlinePrompt = () => `<手机聊天格式>
## 消息聊天
在正文中涉及手机聊天消息时,应按照以下格式输出,每一条单独写成一行:
【平台】名字:内容
平台只能是:微信、朋友圈、小红书、微博、X

示例:
【微信】${userName()}:你好
【微信】${egName()}:到家了吗
【小红书】${egName()}:周末探店,这家真的绝

不是和${userName()}聊、而是${egName()}和别人(NPC)之间的微信,名字写成"发送人→接收人":
【微信】某NPC→${egName()}:明天还来吗
【微信】${egName()}→某NPC:看情况
${groupHint()}
帖子下面的评论(朋友圈、小红书、微博、X 都一样):紧跟在那条帖子后面一行一条地写,名字写成"评论人→发帖人";评论区里回复别的评论,写成"评论人→被回复的人"。帖子和它的评论会显示在同一张卡片里:
【小红书】${egName()}:今天的晚霞
【小红书】吃瓜路人甲→${egName()}:这也太甜了吧
【小红书】${egName()}→吃瓜路人甲:谢谢夸奖
评论之前已经发过的帖子,也是写"评论人→发帖人"。不同的帖子之间用正文叙述隔开;评论不要写成一条新帖子。
朋友圈是连续的:发新动态、写评论前先想想这个人之前发过什么、别人评论过什么,前后要对得上,不要重复发已经发过的内容。${S.aiPost ? '' : `不要替${userName()}发朋友圈或帖子。`}不要替${userName()}点赞、评论。

X 上的内容用英文写,并在同一行后面加 || 和中文翻译:
【X】night_owl:what a day || 真是漫长的一天
${trOn() ? `微信和群聊里的消息如果是用外语写的(不是${trLang()}),也在同一行后面加 || 和${trLang()}翻译;本来就是${trLang()}的消息不要加:
【微信】${egName()}:Good night || 晚安
` : ''}
## 特殊消息格式
微信的内容还可以写成:
${au('stkTa') ? '[表情]开心、' : ''}[语音]内容、[转账]金额、[红包]金额|祝福、[位置]地点、[图片]描述、[外卖]商品|价格|备注、[购物]商品|价格|备注(${egName()}按人设可能主动给${userName()}点外卖/买东西${S.shopAdult ? ',成年人之间也可以是情趣用品等暧昧礼物' : ''})、[代付]商品|价格(请对方代付)、[收款] / [退回](收下或退回对方的转账)

特殊消息均为独立消息,不可多个特殊消息合并为一条,也不可附带文字消息内容
${au('stkTa') ? '' : `${userName()}以外的人不发表情包。\n`}${au('freqOn') ? `
还不是${userName()}微信好友的人(剧情里新认识的、要到或拿到联系方式的角色),想加${userName()}微信时,按人设可以主动发好友申请,单独一行:
【微信】名字:[好友申请]验证消息
已经在和${userName()}微信聊天的人不用申请。
` : ''}
## 语音 / 视频通话
打电话、接电话、电话里说的每一句,都用【通话】一行一条来写(每句显示成一条通话气泡),中间照常穿插正文的场景、动作和神态描写;第一行写谁打给谁,视频通话把 [语音通话] 换成 [视频通话]:
【通话】${egName()}→${userName()}:[语音通话]
【通话】${egName()}:喂,到家了吗
【通话】${userName()}:刚到
【通话】${egName()}:[挂断]
${userName()}在电话里说的话只按${userName()}实际输入的内容复述,不要替${userName()}编台词;对方还没接就先停在第一行。没接写 [未接],拒接写 [拒接]。电话里的语气、背景音写在正文叙述里,不要写进通话内容。

## 输出要求
这些行会被渲染成手机气泡,穿插在正文叙述中间。手机消息之外照常写场景、动作、神态和心理等正文,不要让整条回复只有手机消息。旁白、动作和心理描写只能写在正文里,不要写进【平台】名字:后面的消息内容里。

## 注意
${S.inlineStrong ? '' : `大多数回复不需要任何手机内容,照常写正文即可。不要为了使用这个格式而特意安排角色看手机、发消息;面对面的交谈一律写成正文对白,完全没有手机内容时不要写这种行。
`}${userName()}发送的消息,需要在输出的正文使用正确格式复述一次;但已经写进正文里的消息不要在后面的回复里再写一遍,手机里的聊天记录只是给你参考。消息发送人或接收人如为${userName()},应直接使用姓名,而非用"你"字代称。
</手机聊天格式>`;
  const APPS = { 微信: 'wx', 短信: 'wx', 电话: 'wx', 通话: 'wx', 语音通话: 'wx', 视频通话: 'wx', 语音电话: 'wx', 视频电话: 'wx', 来电: 'wx', 朋友圈: 'pyq', 小红书: 'xhs', 微博: 'weibo', x: 'x', 推特: 'x', twitter: 'x' };
  const LINE = /(?:[\[【<(（]|&lt;)\s*(群聊(?:\s*[·•\-—|｜\/]\s*[^\]】\n<]{1,30})?|微信群|群消息|微信|短信|语音通话|视频通话|语音电话|视频电话|来电|电话|通话|朋友圈|小红书|微博|推特|twitter|x)\s*(?:[\]】>)）]|&gt;)\s*((?:[（(][^）)<\n:：]{0,90}[）)]|[^:：<\n，。！？!?、；“”"…]){1,40}?)\s*[:：]\s*((?:(?![\[【]\s*(?:群聊[^\]】\n<]{0,32}|微信群|群消息|微信|短信|朋友圈|小红书|微博|推特|twitter|x)\s*[\]】])(?![\[【]\s*(?:语音通话|视频通话|语音电话|视频电话|来电|电话|通话)\s*[\]】]\s*[^:：<\n\[\]【】]{1,40}[:：])[^<\n]|<(?!\/?(?:br|p|div)\b)[^>]*>)+)/gi;
  const MSG = /(?:&lt;|<)msg(?:&gt;|>)\s*([^|<&]+?)\|([^|<&]+?)\|([\s\S]+?)\|([^|<&]*?)\s*(?:&lt;|<)\/msg(?:&gt;|>)/gi;
  const RED = /(?:&lt;|<)rednote(?:&gt;|>)([\s\S]+?)(?:&lt;|<)\/rednote(?:&gt;|>)/gi;
  /* 用户在酒馆输入框里用普通文字写"发微信": 认"发/回 + 微信/消息/信息/短信/语音"、"发给X/发过去"、"打字"、"回他/回她",
     后面跟引号里的内容(或冒号后的整句)。没有这些写法的叙述和当面说的话不算手机消息。酒馆排版后引号会被包进 <q> 标签 */
  const UTO = '([^:：<\\n,，。"“「]{1,6}?)';
  const ULEAD = `(?:(?:给|跟|向|对)${UTO})?(?:(?:发送?|回复?)了?(?:过去)?(?:一条|一句|一个|个|条)?(?:微信|消息|信息|短信|语音)(?:给${UTO})?(?:过去)?|发了?(?:过去|给${UTO})|(?:打字|输入)(?:回复?)?|回复?(?:他|她|它|TA|ta|对方))(?:说|问|道)?`;
  const USERLINE = new RegExp(`(${ULEAD}\\s*[:：,，]?\\s*)(?:<q>)?(?:["“「『]|&quot;)([^<\\n"”」』]+?)(?:["”」』]|&quot;)(?:<\\/q>)?|(${ULEAD}\\s*[:：]\\s*)([^<\\n"“「『]+)`, 'g');
  const legacy = (t) => String(t).replace(/\[zz-([\d.]+)[^\]]*\]/g, '[转账]$1').replace(/\[bqb-([^\]]+)\]/g, '[表情]$1').replace(/\[(?:img|vedio|video)-([^\]]+)\]/g, '[图片]$1');
  function transform(s, isUser, items) {
    // 整理一条"【平台】名字:内容": 冒号前面是旁白时返回 null
    const prep = (app, name, text, to) => {
      // 【群聊】发言人→群名 / 【群聊·群名】发言人: 一律是微信群里的消息
      let grp = false, gto = ''; const gm = /^(?:群聊|微信群|群消息)\s*[·•\-—|｜\/]?\s*(.*)$/.exec(h2t(app));
      if (gm) { grp = true; app = '微信'; gto = gm[1] || ''; }
      name = h2t(name); text = h2t(String(text).replace(/<\/?(?:em|i)\b[^>]*>/gi, '*'));
      // 群名后面括号里的成员名单: "A→群名(A、B、C)"; 括号里只是人数("148人")时只去掉括号
      let mem = null;
      const cut = (t) => { const pm = /^(.*?)\s*[（(]([^）)]*)[）)]\s*$/.exec(t); if (!pm) return t; const l = pm[2].split(/[、,，\/\s]+/).map((x) => x.replace(/^(?:成员|群成员)[:：]?/, '').trim()).filter((x) => x && !/^\d+人?$/.test(x)); if (l.length) mem = (mem || []).concat(l.map((x) => (/^\{\{user\}\}$/i.test(x) ? userName() : x))); return pm[1].trim(); };
      if (grp || new RegExp(ARROW).test(name)) { name = cut(name); if (gto) gto = cut(gto); }
      if (mem && !grp && mem.length < 2) mem = null;
      const sw2 = splitWho(name); name = sw2[0]; if (sw2[1]) to = sw2[1];
      // 冒号前面是一句叙述而不是名字(例:【微信】提示音响了,她看了一眼:是他) → 这是旁白, 不做成气泡、不进小手机
      const known = isMe(name) || name === charName() || (D && D.contacts.some((x) => cname(x) === name));
      if (!known && (/[,，。]/.test(name) || /^(?:[他她它]|TA)./.test(name) || (name.match(/[一-鿿]/g) || []).length > 8)) return null;
      if (/^\{\{user\}\}$/i.test(name)) name = userName();
      if (to && /^\{\{user\}\}$/i.test(to)) to = userName();
      /* 通话: 【通话】/【电话】/【语音通话】/【视频通话】… 开头的行, 或微信行里带 [来电] [打电话] [语音通话] [挂断] [未接] 这类标签的行。
         call.k: start 打过来/拨出 | say 电话里的一句话 | end 挂断 | miss 未接 | rej 拒接 */
      let call = null;
      if (!grp) {
        const capp = /电话|通话|来电/.test(app);
        const ct = /^\s*[\[【]\s*(视频来电|来电|打电话|拨打电话|呼叫|电话|通话|语音通话|视频通话|语音电话|视频电话|接通|接听|挂断|挂电话|通话结束|结束通话|未接来电|未接听|未接|拒接|已拒绝|拒绝)\s*[\]】]\s*[:：]?\s*(.*)$/.exec(text);
        if (ct) { const t = ct[1]; call = { k: /挂|结束/.test(t) ? 'end' : /未接/.test(t) ? 'miss' : /拒/.test(t) ? 'rej' : /接通|接听/.test(t) ? 'say' : 'start', video: /视频/.test(t) || /视频/.test(app) }; text = ct[2].trim(); }
        else if (capp) { const hd = /^(语音|视频)(?:通话|电话)\s*(\d{1,2}[:：]\d{2})?$/.exec(text); call = hd ? { k: 'start', video: hd[1] === '视频' || /视频/.test(app), dur: hd[2] || '' } : { k: 'say', video: /视频/.test(app) }; if (hd) text = ''; }
        if (call) { const dm = /^(\d{1,2})[:：](\d{2})$/.exec(text); if (dm) { call.dur = dm[1] + ':' + dm[2]; text = ''; } app = '微信'; }
      }
      to = to ? h2t(to) : '';
      if (grp && !to) to = gto;
      // 同一行里跟在消息后面的旁白(引号外的叙述、括号/星号里的动作)不进气泡、也不进小手机, 原样留在正文里
      let tail = '';
      if (APPS[app.toLowerCase()] === 'wx') { const cm = cleanMsg(text); text = cm[0]; tail = cm[1]; }
      text = text.replace(/\*([^*\n]+)\*/g, '$1');   // 消息里剩下的 *强调* 去掉星号
      if (!text && !call) return null;
      return { app, key: APPS[app.toLowerCase()], name, text, to, tail, grp, mem, call, drop: !isMe(name) && !au('stkTa') && /^\s*[\[【]表情[\]】]/.test(text) };
    };
    const add = (app, name, text, to) => {
      const p = prep(app, name, text, to); if (!p) return null;
      const h = rowHtml(p.app, p.name, p.text, p.to);
      if (h && items) items.push({ app: p.key, name: p.name, text: p.text, to: p.to });
      return h && p.tail ? h + esc(p.tail) : h;
    };
    /* 帖子串: 一条帖子和紧跟在它后面的评论(中间只隔着换行)合成一张卡片。
       朋友圈的评论必须写"评论人→发圈的人"(不带箭头的是另一条朋友圈); 小红书 / X / 微博里, 紧跟在帖子后面的同平台内容都算这条帖子的评论。
       第一行就是"评论人→发帖人"时, 评论的是之前的帖子: 卡片上显示那条旧帖子的开头 */
    const GAP = /^(?:\s|&nbsp;|<br\s*\/?>|<\/?p\b[^>]*>|<\/?span\b[^>]*>)*$/i;
    const lines = []; let lm; LINE.lastIndex = 0;
    while ((lm = LINE.exec(s))) lines.push({ i: lm.index, e: lm.index + lm[0].length, all: lm[0], p: prep(lm[1], lm[2], lm[3]) });
    LINE.lastIndex = 0;
    if (lines.length) {
      /* 哪些微信行是"群里的消息": 用了【群聊】的; 收件人是已有的群; 或者收件人不是任何一个人、名字像群名 / 这一楼有好几个人都在往它那儿发(3 人以上, 或 2 人且名字不短于 4 个字 —— 两个人给同一个陌生人发消息不算群) */
      const wxl = lines.map((l) => l.p).filter((p) => p && p.key === 'wx');
      const isPerson = (n) => isMe(n) || n === charName() || cast().includes(n) || (D && D.contacts.some((x) => !x.group && cname(x) === n));
      const senders = new Set(wxl.map((p) => p.name)), toSet = {};
      wxl.forEach((p) => { if (p.to && !p.grp) (toSet[p.to] = toSet[p.to] || new Set()).add(p.name); });
      wxl.forEach((p) => { if (p.grp || !p.to) return; if (p.mem || grpFind(p.to) || (D && (D.tgrp || {})[p.to]) || (!isPerson(p.to) && !senders.has(p.to) && (/群|小组|项目组|工作室|小队|一家人|家族|同学会|[0-9一二三四五六七八九十]班$|.{2,}[班组部]$/.test(p.to) || toSet[p.to].size >= 3 || (toSet[p.to].size >= 2 && p.to.length >= 4)))) p.grp = true; });
      // 【群聊】没写群名: 沿用这一楼前面出现过的群名; 没有就用唯一的那个群, 再没有就叫"群聊"
      let lastG = '';
      wxl.forEach((p) => { if (!p.grp) return; if (p.to) lastG = p.to; else { const gs = D ? D.contacts.filter((x) => x.group) : []; p.to = lastG || (gs.length === 1 ? cname(gs[0]) : '群聊'); } });
      let out = '', pos = 0;
      for (let k = 0; k < lines.length; k++) {
        const m = lines[k], p = m.p;
        out += s.slice(pos, m.i); pos = m.e;
        if (!p) { out += m.all; continue; }
        if (p.drop) continue;
        if (p.key === 'wx' && p.call) {
          const h = callRow(p);
          if (items) items.push({ app: 'wx', name: p.name, text: '', to: p.to, cl: p });
          out += h ? h + (p.tail ? esc(p.tail) : '') : '';
          continue;
        }
        if (p.key === 'wx' && p.grp) {
          // 同一个群连着的几条消息 → 一张群聊卡片(像真的微信群: 群名(人数)、头像、名字、气泡)
          const list = [m]; let j = k + 1;
          for (; j < lines.length; j++) { const q = lines[j].p; if (!q || q.key !== 'wx' || !q.grp || q.to !== p.to || !GAP.test(s.slice(lines[j - 1].e, lines[j].i))) break; list.push(lines[j]); }
          const rows = [];
          list.forEach((x) => { const q = x.p, h = rowHtml(q.app, q.name, q.text, q.to); if (h) { rows.push(h.replace('<!--mp-->', '')); if (items) items.push({ app: 'wx', name: q.name, text: q.text, to: q.to, grp: true, mem: q.mem }); } });
          if (!rows.length) { out += m.all; continue; }
          out += grpCard(p.to, list.map((x) => x.p.name), rows, [].concat(...list.map((x) => x.p.mem || []))) + list.map((x) => x.p.tail).filter(Boolean).map((t) => esc(t)).join(' ');
          pos = list[list.length - 1].e; k = j - 1; continue;
        }
        if (p.key === 'wx') { const h = rowHtml(p.app, p.name, p.text, p.to); if (h) { if (items) items.push({ app: 'wx', name: p.name, text: p.text, to: p.to }); out += h + (p.tail ? esc(p.tail) : ''); } else out += m.all; continue; }
        const on = p.to || p.name, names = new Set([p.name, on]), list = [p];
        let j = k + 1;
        for (; j < lines.length; j++) { const q = lines[j].p; if (!q || q.key !== p.key || !GAP.test(s.slice(lines[j - 1].e, lines[j].i))) break; if (q.to ? !names.has(q.to) : p.key === 'pyq') break; names.add(q.name); list.push(q); }
        const post = p.to ? null : p, cms = p.to ? list : list.slice(1);
        const h = threadHtml(p.app, on, post, cms);
        if (!h) { out += m.all; continue; }
        if (items) { if (post) items.push({ app: p.key, name: post.name, text: post.text, to: '' }); cms.forEach((c) => items.push({ app: p.key, name: c.name, text: c.text, on, to: c.to && c.to !== on ? c.to : '' })); }
        out += h; pos = lines[j - 1].e; k = j - 1;
      }
      s = out + s.slice(pos);
    }
    s = s.replace(MSG, (all, a, b, t) => add('微信', a, legacy(h2t(t)), /^群/.test(b) ? '' : b) || all);
    s = s.replace(RED, (all, body) => { const f = h2t(body).split('|'); return add('小红书', f[1] || f[0], [f[2], f[4] || f[3]].filter(Boolean).join(' ')) || all; });

    // 叙述部分("给他发了条微信:")原样留在正文里, 只把引号里的内容换成气泡; "他/她/对方"这类代词不当作收件人名字
    if (isUser) s = s.replace(USERLINE, (all, l1, a, b, c, q, l2, d, e2, f2, pl) => { let to = a || b || c || d || e2 || f2 || ''; if (/^(?:他|她|它|TA|ta|你|对方|那边|过去)/.test(to)) to = ''; const h = add('微信', userName(), q || pl, to); return h ? (l1 || l2) + h : all; });
    return s;
  }
  // 一通电话的概况: 谁和谁、语音还是视频、接没接、多久、说了什么
  function callInfo(ps) {
    const names = []; ps.forEach((p) => { [p.name, p.to].forEach((n) => { if (n && !names.includes(n)) names.push(n); }); });
    const others = names.filter((n) => !isMe(n)), has = (k) => ps.some((p) => p.call.k === k);
    const says = ps.filter((p) => p.text && p.call.k !== 'miss' && p.call.k !== 'rej');
    return { video: ps.some((p) => p.call.video), dur: (ps.find((p) => p.call.dur) || { call: {} }).call.dur || '', st: says.length ? (has('end') ? 'end' : 'on') : has('rej') ? 'rej' : has('miss') ? 'miss' : has('end') ? 'end' : 'in',
      peer: others[0] || '', mine: names.some(isMe) || others.length < 2, from: ps[0].name, log: says.map((p) => p.name + ': ' + p.text.split(/\s*(?:\|\||｜｜)\s*/)[0]).join(' / ').slice(0, 800) };
  }
  const callLabel = (c) => (c.st === 'miss' ? '未接来电' : c.st === 'rej' ? '已拒绝来电' : (c.video ? '视频通话' : '语音通话') + (c.dur ? ' ' + c.dur : ''));
  /* 正文里的通话: 每一行各自显示, 穿插在正文叙述中间。
     说的话 = "通话条"(语音条的样子, 带一个小电话标记, 文字直接显示; 开着语音时点一下朗读);
     打过来 / 挂断 / 未接 / 拒接 = 居中的一行小字 */
  function callRow(p) {
    const c = p.call, kind = c.video ? '视频通话' : '语音通话', me = isMe(p.name);
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    const note = c.k === 'start' ? (c.dur ? kind + ' ' + c.dur : me ? `你向${p.to ? aname(p.to) : '对方'}发起了${kind}` : `${aname(p.name)} ${p.to && !isMe(p.to) ? '向' + aname(p.to) + '发起了' : '邀请你'}${kind}`)
      : c.k === 'end' ? '通话结束' + (c.dur ? ' ' + c.dur : '') : c.k === 'miss' ? (me ? '未接听' : '对方未接听') : c.k === 'rej' ? (me ? '已拒绝' : '对方已拒绝') : '';
    const pill = note ? `<div class="mp-r mp-s mp-cs${c.k === 'miss' || c.k === 'rej' ? ' mp-csx' : ''}" data-app="wx" ${vis}><span>${ico(c.video ? 'camera-fill' : c.k === 'start' ? 'phone-fill' : 'phone-down-fill', 'width:12px;height:12px;vertical-align:-1px;margin-right:4px')}${esc(note)}</span></div><!--mp-->` : '';
    if (!p.text || c.k === 'miss' || c.k === 'rej') return pill;
    const bar = (rowHtml('微信', p.name, '[语音]' + p.text, p.to) || '').replace('class="mp-b mp-vo"', 'class="mp-b mp-vo mp-cb mp-open"').replace('title="点击转文字">', `title="通话${S.ttsOn ? ',点一下朗读' : ''}"><b class="mp-cbi">${ico(c.video ? 'camera-fill' : 'phone-fill', 'width:11px;height:11px')}</b>`);
    return c.k === 'end' ? bar + pill : pill + bar;
  }
  // 按名字找群(群名前面带"群聊:"也认)
  const grpFind = (n) => { if (!D || !n) return null; const k = String(n).replace(/^群聊?[:：]\s*/, ''); return D.contacts.find((x) => x.group && (cname(x) === n || cname(x) === k)) || null; };
  function grpCard(gname, names, rows, mem) {
    const g = grpFind(gname), tg = !g && D && (D.tgrp || {})[gname], set = new Set((g && g.members) || tg || []);
    names.concat(mem || []).forEach((n) => { if (!isMe(n)) set.add(n); });
    // 我在不在这个群: 手机里已有这个群 / 我在群里说了话 / 成员名单里有我 → 在; 名单里没有我、或者已经记成"TA 的群" → 不在; 没写名单的新群按"在"算
    const inMe = !!g || names.concat(mem || []).some(isMe) || (!tg && !(mem && mem.length));
    return `<div class="mp-gc" data-g="${esc(gname)}" style="display:block!important;visibility:visible!important;opacity:1!important"><div class="mp-gh"><i>‹</i><b>${esc(g ? dname(g) : gname)}(${set.size + (inMe ? 1 : 0)})</b><i>···</i></div><div class="mp-gb">${rows.join('')}</div></div><!--mp-->`;
  }
  const isMe = (n) => !!n && (n === (ctx().name1 || '') || n === userName() || /^(我|user|\{\{user\}\})$/i.test(n));
  const dec = doc.createElement('textarea');
  const h2t = (h) => { dec.innerHTML = String(h).replace(/<[^>]+>/g, ''); return dec.value.trim(); };
  const fakeN = (s) => (s.length * 37 + s.charCodeAt(0)) % 900 + 12;
  const sec = (t) => Math.max(2, Math.min(60, Math.ceil(String(t).length / 3)));
  /* 把连续的微信消息切成"一段对话": 同一段里的人互相在聊。
     有"A→B"写法时按收发人精确分; 没有时按出场的人推断(两人在聊, 第三个人插进来就开新的一段) */
  function runSplit(list, nameOf, toOf) {
    const runs = []; let run = null;
    list.forEach((it) => {
      const a = nameOf(it), b = toOf(it), set = run && run.set;
      // 用"A→B"写法开出来的 char↔NPC 对话, 后面不带箭头的消息视为发给 user 的, 另起一段
      /* 不带箭头的消息一律当作"和 user 的聊天": 每个人各是一段(user 自己的消息跟着前面那个人)。
         以前是"两个人先后出现就当他们在互相聊", 结果 char 和 NPC 先后各给 user 发消息时, 会被当成 char↔NPC 的聊天收进"TA 的聊天", user 这边只剩后半段 */
      const nm = set ? [...set].filter((n) => !isMe(n)) : [];
      const fits = run && (b ? (set.has(a) && set.has(b)) || (set.size < 2 && (set.has(a) || set.has(b))) : run.arrow ? [...set].some(isMe) && set.has(a) : isMe(a) ? nm.length <= 1 : nm.every((x) => x === a));
      if (!fits) { run = { set: new Set(), items: [], arrow: false }; runs.push(run); }
      run.set.add(a); if (b) { run.set.add(b); run.arrow = true; } run.items.push(it);
    });
    return runs;
  }
  // 一段对话属于谁的手机: 有 user 参与或只有一个人说话 -> user 的微信; 否则 -> char(或 NPC 之间)的微信
  const runOwner = (set) => { const names = [...set]; if (names.some(isMe) || names.length < 2) return { mine: true }; const ch = charName(); const others = names.filter((n) => n !== ch); return { mine: false, key: (set.has(ch) ? others : names).sort().join('、') }; };
  // 流式输出后文字会被切成很多 <span> 片段, 直接在 HTML 上认不出来: 改用原文重新排版, 或去掉片段标签后再识别
  function reflow(el, html, isUser) {
    if (el.__mpSkip === html) return null;
    const mesEl = el.closest('.mes');
    if (doc.body.dataset.generating && mesEl && !mesEl.nextElementSibling) return null;
    const tries = [];
    try { const id = mesEl ? +mesEl.getAttribute('mesid') : NaN, m = (ctx().chat || [])[id], mf = ctx().messageFormatting; if (m && typeof mf === 'function') tries.push(String(mf(m.mes, m.name, !!m.is_system, !!m.is_user, id))); } catch (e) { /* */ }
    tries.push(html.replace(/<span\b[^>]*>|<\/span>/gi, ''));
    for (const b of tries) { const o = transform(b, isUser); if (o !== b) return [b, o]; }
    el.__mpSkip = html;
    return null;
  }
  /* 正文里的帖子卡片: 帖子 + 下面的评论区。post = null 时是评论之前楼层的帖子 */
  function threadHtml(appName, on, post, cms) {
    const app = APPS[appName.toLowerCase()];
    if (!app || app === 'wx' || !on) return null;
    const src = isMe(on) ? S.myAvatar || userAvatar() : nameAv(on);
    const avh = `<span class="mp-av" style="overflow:hidden;position:relative;flex:none">${src ? `<img src="${esc(src)}" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover">` : ''}${esc(on.slice(0, 1))}</span>`;
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    const sp = (t) => { if (app !== 'x') return [String(t), '']; const k = String(t).split(/\s*(?:\|\||｜｜)\s*/); return [k[0], k.slice(1).join(' ')]; };
    // 先切出话题再转义, 否则 &#39; 这类转义符里的 # 会被当成话题(英文帖子里的 ' 会显示成乱码)
    const tagify = (t) => String(t).split(/(#[^\s#]+#?)/).map((x, i) => (i % 2 ? `<u>${esc(x)}</u>` : esc(x))).join('');
    let old = null; if (!post && D) old = feed(app).posts.find((p) => p.author === on || (isMe(on) && p.mine));
    const pt = post ? sp(post.text) : ['', ''], seed = post ? post.text : on + (cms[0] ? cms[0].text : '');
    const cmh = cms.map((c) => { const k = sp(c.text); return `<div class="mp-cm"><b>${esc(c.name)}</b>${c.to && c.to !== on ? ` 回复 <b>${esc(c.to)}</b>` : ''}: ${esc(k[0])}${k[1] ? `<div class="mp-zh">${esc(k[1])}</div>` : ''}</div>`; }).join('');
    const anyZh = pt[1] || cms.some((c) => sp(c.text)[1]);
    return `<div class="mp-c mp-${app}" data-app="${app}" ${vis}>${avh}<div><em>${esc(on)}${app === 'x' ? `<s>@${esc(on.replace(/\s/g, '_').slice(0, 14))}</s>` : ''}<i>${esc(SOC[app].name)}</i></em>${post ? `<p>${tagify(pt[0])}</p>` : old ? `<p class="mp-old">${esc(((old.title ? '【' + old.title + '】' : '') + old.content).slice(0, 70))}</p>` : ''}${pt[1] ? `<p class="mp-zh">${esc(pt[1])}</p>` : ''}<small><span>♡ ${fakeN(seed)}</span><span>💬 ${cms.length || fakeN(on + seed) % 80}</span><span>↗ 分享</span>${anyZh ? '<a class="mp-tr">翻译</a>' : ''}</small>${cmh ? `<div class="mp-cms">${cmh}</div>` : ''}</div></div><!--mp-->`;
  }
  function rowHtml(appName, name, text, to) {
    const app = APPS[appName.toLowerCase()];
    if (!app || !name || !text) return null;
    const me = isMe(name);
    const src = me ? S.myAvatar || userAvatar() : nameAv(name);
    const avh = `<span class="mp-av" style="overflow:hidden;position:relative;flex:none">${src ? `<img src="${esc(src)}" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover">` : ''}${esc(name.slice(0, 1))}</span>`;
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    let zh = ''; if (app === 'x') { const k = text.split(/\s*(?:\|\||｜｜)\s*/); if (k[1]) { text = k[0]; zh = k.slice(1).join(' '); } }
    // 先切出话题再转义, 否则 &#39; 这类转义符里的 # 会被当成话题(英文帖子里的 ' 会显示成乱码)
    const tagify = (t) => String(t).split(/(#[^\s#]+#?)/).map((x, i) => (i % 2 ? `<u>${esc(x)}</u>` : esc(x))).join('');
    if (app !== 'wx') return threadHtml(appName, name, { name, text }, []);
    const m = parseReply(text, name)[0];
    if (!m) return null;
    if (m.type === 'freq') return me ? null : `<div class="mp-r mp-fqr" data-app="wx" data-n="${esc(name)}" data-to="" ${vis}>${avh}<div><em>${esc(aname(name))}</em><div class="mp-fq" data-n="${esc(name)}" title="点击处理"><b>请求添加你为朋友</b><span>${esc(m.text)}</span><small>点击 通过 / 拒绝</small></div></div></div><!--mp-->`;
    if (m.act) return `<div class="mp-r mp-s" data-app="wx" data-n="${esc(name)}" data-to="${esc(to || '')}" ${vis}><span>${esc(name)}${m.act === '收款' ? ' 已收款' : m.act === '退回' ? ' 退回了转账' : ' 已代付'}</span></div><!--mp-->`;
    const b = m.type === 'sticker' ? `<img class="mp-stk" data-bqb="${esc(m.p)}" data-i="${S.cdn}" src="${esc(stkUrl(m.p))}" title="${esc(m.cap)}">`
      : m.type === 'transfer' ? `<div class="mp-tf${m.hb ? ' mp-hb' : ''}" data-n="${esc(name)}"><div><i>${m.hb ? '福' : '¥'}</i><span><b>${m.hb ? esc(m.note || '恭喜发财,大吉大利') : '¥' + money(m.amount)}</b><small>${me ? '已发出' : '点击收款 / 退回'}${!m.hb && m.note ? ' · ' + esc(m.note) : ''}</small></span></div><p>${m.hb ? '微信红包' : '微信转账'}</p></div>`
      : m.type === 'order' ? `<div class="mp-od" data-n="${esc(name)}"${m.kind === 'ask' && !me ? ' data-ask="1"' : ''}><div class="mp-odt">${esc(ordTitle(m, me))}</div><div class="mp-odm"><span>[共1件]${esc(m.name)}<br>¥${money(m.price)}${m.note ? ' · ' + esc(m.note) : ''}</span><i data-k="${odKey(m.name)}" data-name="${esc(m.name)}"${imgOn() && !odUrl(m.name) ? ' title="点击生成商品图"' : ''}>${odUrl(m.name) ? `<img src="${esc(odUrl(m.name))}">` : esc(m.emoji)}</i></div><div class="mp-odf"><b class="${m.shop === '美团外卖' ? 'mt' : ''}">${m.shop === '美团外卖' ? '美' : '淘'}</b>${esc(m.shop)}${m.kind === 'ask' && !me ? '<em>点击代付 / 拒绝</em>' : ''}</div></div>`
      : m.type === 'location' ? `<div class="mp-lc"><b>${esc(m.name)}</b><small>${esc(m.addr || '')}</small><div class="mp-map">${ico('placemark-fill', 'color:#ff3b30;width:26px;height:26px')}</div></div>`
      : m.type === 'image' && D && D.iimg && D.iimg[imgKey(m.text)] ? `<div class="mp-pic"><img src="${esc(D.iimg[imgKey(m.text)])}" title="${esc(m.text)}"></div>`
      : m.type === 'image' ? `<div class="mp-img" data-k="${imgKey(m.text)}" data-me="${me ? 1 : ''}" data-n="${esc(name)}" title="点击展开/收起"><svg viewBox="0 0 48 48" width="40" height="40"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="10" width="34" height="28" rx="4"/><path d="M7 32l10-9 7 6 5-4 12 9"/><circle cx="31" cy="19" r="2.5"/></g></svg><span>${esc(m.text)}</span>${imgOn() ? '<em>点击生成图片</em>' : ''}</div>`
      : m.type === 'voice' ? `<div class="mp-b mp-vo" data-n="${esc(name)}" style="min-width:${60 + sec(m.text) * 4}px" title="点击转文字">${me ? `<i>${sec(m.text)}″</i> ${WAVE}` : `${WAVE} <i>${sec(m.text)}″</i>`}<div class="mp-vt" data-t="${esc(m.text)}">${esc(m.text)}${m.tr ? `<small>${esc(m.tr)}</small>` : ''}</div></div>`
      : `<div class="mp-b"${m.type !== 'music' && trCan(m) ? ` data-tr="${esc(m.text)}" data-trv="${esc(m.tr || '')}" title="点一下翻译" style="cursor:pointer"` : ''}>${m.quote ? `<q>${esc(m.quote.text)}</q>` : ''}${m.type === 'music' ? '🎵 ' : ''}${esc(m.type === 'music' ? m.name + ' ' + (m.artist || '') : m.text)}</div>`;
    return `<div class="mp-r${me ? ' mp-me' : ''}" data-app="wx" data-n="${esc(name)}" data-to="${esc(to || '')}" ${vis}>${avh}<div><em>${esc(aname(name))}</em>${b}</div></div><!--mp-->`;
  }
  /* 正文里保持一条消息一个独立气泡(谁发给谁只在小手机里分类, 正文不显示); 只清掉 <p> 里塞 <div> 时浏览器拆出来的空段落, 免得气泡之间空一大截 */
  function groupRows(el) {
    const isMp = (n) => n && n.nodeType === 1 && /\bmp-(r|c|gc)\b/.test(n.className);
    el.querySelectorAll('p').forEach((p) => { if (!p.textContent.trim() && !p.querySelector('*:not(br)') && (isMp(p.previousElementSibling) || isMp(p.nextElementSibling))) p.remove(); });
  }
  // 酒馆助手渲染的状态栏/前端界面(iframe)、脚本、媒体等: 绝对不能被重写, 否则状态栏会消失
  const PROT = 'iframe,.TH-render,script,style,canvas,video,audio,object,embed,[data-mp-keep]';
  const isProt = (n) => n.nodeType === 1 && (n.matches(PROT) || !!n.querySelector(PROT));
  const nodeHtml = (n) => (n.nodeType === 1 ? n.outerHTML : n.nodeType === 3 ? esc(n.nodeValue) : n.nodeType === 8 ? `<!--${n.nodeValue}-->` : '');
  const tfHtml2 = (html, isUser) => { let o = transform(html, isUser); if (o !== html) return o; const b = html.replace(/<span\b[^>]*>|<\/span>/gi, ''); if (b !== html) { o = transform(b, isUser); if (o !== b) return o; } return null; };
  // 只替换"受保护节点之间"的那几段, 受保护的节点原封不动留在原处
  function patchRuns(el, isUser) {
    let changed = false, run = [];
    const flush = () => {
      if (!run.length) return; const nodes = run; run = [];
      const out = tfHtml2(nodes.map(nodeHtml).join(''), isUser); if (out == null) return;
      const t = doc.createElement('template'); t.innerHTML = out.replace(/(<!--mp-->)(?:\s*<br\s*\/?>)+/g, '$1');
      nodes[0].parentNode.insertBefore(t.content, nodes[0]); nodes.forEach((n) => n.remove()); changed = true;
    };
    [...el.childNodes].forEach((n) => { if (isProt(n)) { flush(); if (!n.matches(PROT)) changed = patchRuns(n, isUser) || changed; } else run.push(n); });
    flush();
    return changed;
  }
  function unInline(reload) {
    doc.querySelectorAll('#chat .mes_text').forEach((el) => { if (el.__mpOrig != null && el.querySelector('.mp-r,.mp-c') && !el.querySelector(PROT)) el.innerHTML = el.__mpOrig; el.__mpOrig = null; el.__mpDone = null; });
    if (reload && doc.querySelector('#chat .mp-r,#chat .mp-c')) { try { ctx().reloadCurrentChat(); } catch (e) { /* */ } }
  }
  const hasPhoneText = (txt, isUser) => { LINE.lastIndex = 0; MSG.lastIndex = 0; USERLINE.lastIndex = 0; const r = LINE.test(txt) || MSG.test(txt) || /<rednote>/i.test(txt) || (isUser && USERLINE.test(txt)); LINE.lastIndex = 0; MSG.lastIndex = 0; USERLINE.lastIndex = 0; return r; };
  function scanInline(lim) { scanInline0(lim); try { fixImgs(doc.getElementById('chat')); } catch (e) { /* */ } }
  function scanInline0(lim) {
    if (!inlineOn() || !D) return;
    let list = [...doc.querySelectorAll('#chat .mes_text')]; if (lim) list = list.slice(-lim);
    list.forEach((el) => {
      if (el.querySelector('textarea')) return;
      try {
        const mesEl = el.closest('.mes'), isUser = !!mesEl && mesEl.getAttribute('is_user') === 'true';
        if (!hasPhoneText(el.textContent, isUser)) return;
        if (el.querySelector(PROT)) {
          // 有状态栏等前端界面: 逐段局部替换
          if (patchRuns(el, isUser)) { el.querySelectorAll('pre').forEach((p) => { if (p.querySelector('.mp-r,.mp-c') && !p.querySelector(PROT)) { const d = doc.createElement('div'); d.innerHTML = (p.querySelector('code') || p).innerHTML; p.replaceWith(d); } }); groupRows(el); }
          return;
        }
        const html = el.innerHTML;
        if (el.__mpDone === html) return;   // 这一楼处理过且之后没变: 不再重排(否则有一行认不出时会每 0.2 秒重画一次、一直闪)
        let out = transform(html, isUser), base = html;
        if (out === html) { const alt = reflow(el, html, isUser); if (!alt) return; base = alt[0]; out = alt[1]; }
        if (out === base) return;
        el.__mpOrig = base; el.innerHTML = out.replace(/(<!--mp-->)(?:\s*<br\s*\/?>)+/g, '$1');
        el.querySelectorAll('pre').forEach((p) => { if (p.querySelector('.mp-r,.mp-c')) { const d = doc.createElement('div'); d.innerHTML = (p.querySelector('code') || p).innerHTML; p.replaceWith(d); } });
        groupRows(el);
        el.__mpDone = el.innerHTML;
      } catch (e) { console.warn('[小手机] 这一楼渲染失败', e); }
    });
  }
  /* 删除/重 roll 后: 清掉来自这些楼层的手机内容(联系人、TA 的聊天、帖子、通知都一起清) */
  function purgeSrc(test) {
    if (!D) return 0;
    let n = 0;
    const keep = (m) => !(m.src != null && test(m.src));
    // 这些楼里的 [收款]/[退回]/[代付] 跟着作废: 被它处理过的那笔转账/代付变回"待处理", 记过的账撤掉
    Object.keys(D.chats).forEach((k) => { const a = D.chats[k]; a.forEach((m, i) => { if (m.from === 'sys' && !keep(m)) undoAct(a, m, i); }); });
    Object.keys(D.chats).forEach((k) => { const a = D.chats[k], b = a.filter(keep); n += a.length - b.length; D.chats[k] = b; });
    Object.keys(D.tchats || {}).forEach((k) => { const t = D.tchats[k], b = t.msgs.filter(keep); n += t.msgs.length - b.length; t.msgs = b; if (!b.length) delete D.tchats[k]; });
    Object.keys(D.feeds).forEach((k) => { const a = D.feeds[k].posts, b = a.filter(keep); n += a.length - b.length; b.forEach((p) => { const c = (p.comments || []).filter(keep); n += (p.comments || []).length - c.length; p.comments = c; }); D.feeds[k].posts = b; });
    Object.keys(D.archive || {}).forEach((k) => { const a = D.archive[k] || [], b = a.filter(keep); n += a.length - b.length; D.archive[k] = b; });
    notes = notes.filter(keep);
    if (D.freq) { const b = D.freq.filter((f) => !(f.st === 'new' && f.src != null && test(f.src))); n += D.freq.length - b.length; D.freq = b; }
    if (n) {
      D.contacts = D.contacts.filter((c) => !(c.auto && !c.blocked && !chatOf(c.id).length));
      D.contacts.forEach((c) => { if (c.unread) { const l = chatOf(c.id); let k = 0; for (let i = l.length - 1; i >= 0 && l[i].from !== 'me'; i--) if (l[i].from === 'them') k++; c.unread = Math.min(c.unread, k); } });
    }
    return n;
  }
  function undoAct(a, m, i) {
    const u = m.undo; let t = null;
    if (u) t = a.find((x) => x.id === u.tid);
    else {
      // 旧版本导入的系统提示没记是哪一笔: 按文字找它前面最近一笔金额相同、已处理的转账
      const r = /(已收款|退回了转账) ¥([\d.]+)$/.exec(m.text || '');
      if (r) for (let j = i - 1; j >= 0; j--) { const x = a[j]; if (x.type === 'transfer' && x.status === (r[1] === '已收款' ? 'received' : 'refunded') && money(x.amount) === r[2]) { t = x; break; } }
    }
    if (!t || t.status === 'pending') return;
    t.status = 'pending'; delete t.got;
    if (u && u.bts) { const b = D.bills.findIndex((x) => x.ts === u.bts && x.amount === u.amt); if (b >= 0) { D.balance = +money(D.balance - u.amt); D.bills.splice(b, 1); } }
    if (u && u.key && D.acts) delete D.acts[u.key];
  }
  // 正文气泡里的 [图片]: 画好后把占位换成图(顺手更新"这一楼处理过"的记号, 免得被当成改动重排)
  function inlineShow(k, u) {
    doc.querySelectorAll('#chat .mp-odm i[data-k="' + k + '"]').forEach((i) => {
      const mt = i.closest('.mes_text'), same = mt && mt.__mpDone === mt.innerHTML;
      i.innerHTML = '<img src="' + esc(u) + '">'; if (same) mt.__mpDone = mt.innerHTML;
    });
    doc.querySelectorAll('#chat .mp-img[data-k="' + k + '"]').forEach((im) => {
      const d = doc.createElement('div'); d.className = 'mp-pic'; d.innerHTML = '<img src="' + esc(u) + '">';
      const mt = im.closest('.mes_text'), same = mt && mt.__mpDone === mt.innerHTML;
      im.replaceWith(d); if (same) mt.__mpDone = mt.innerHTML;
    });
  }
  const inBusy = new Set();
  async function inlineImg(im) {
    const k = im.dataset.k, text = (im.querySelector('span') || {}).textContent || '', me = !!im.dataset.me;
    if (!D || inBusy.has(k)) return toast('这张图正在生成…');
    // 手机里有这条消息就走手机那边(图会同时出现在聊天和相册里)
    let m = null; Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs)).forEach((a) => a.forEach((x) => { if (!m && x.type === 'image' && !x.url && x.src != null && imgKey(x.text) === k) m = x; }));
    inBusy.add(k); toast('正在生成图片…');
    try {
      if (m) await msgImg(m, im.dataset.n);
      else { const d0 = D, u = await genImage(await picPrompt(text, me, im.dataset.n)); if (D === d0) { iimgPut(text, u); saveD(); } }
    } catch (e) { toast(e.message || String(e)); }
    inBusy.delete(k);
  }
  // 正文自动建的群, 消息被清光(重 roll / 删楼)后不留空群
  const dropEmptyGroups = () => { if (!D) return; D.contacts = D.contacts.filter((c) => !(c.auto && c.group && !(D.chats[c.id] || []).length)); Object.keys(D.tgrp || {}).forEach((k) => { const t = (D.tchats || {})['群·' + k]; if (!t || !t.msgs.length) { delete D.tgrp[k]; if (t) delete D.tchats['群·' + k]; } }); };
  const afterPurge = () => { dropEmptyGroups(); saveD(); badge(); if (shown) render(); };
  /* 导入小手机用的正文: 必须和用户在楼层里看到的一致。
     原始文本里常带思维链/写作计划(被预设的正则或折叠块藏起来了), 里面提到的"【微信】某某:…"不是真的消息, 不能进手机。
     所以: 先去掉 <think>/<thinking> 等标签块, 再让酒馆按显示规则(含正则脚本)排一遍版, 最后去掉折叠块 */
  const THINK = 'think|thinking|thought|reasoning|cot|analysis|plan';
  function importSource(mes, id) {
    const raw = String(mes.mes || '').replace(new RegExp('<(' + THINK + ')\\b[^>]*>[\\s\\S]*?<\\/\\1>', 'gi'), '').replace(new RegExp('^[\\s\\S]*<\\/(?:' + THINK + ')>', 'i'), '');
    try {
      const mf = ctx().messageFormatting;
      if (typeof mf === 'function') return String(mf(raw, mes.name, !!mes.is_system, !!mes.is_user, id)).replace(/<details\b[\s\S]*?<\/details>/gi, '');
    } catch (e) { /* 排版失败就退回原始文本 */ }
    return raw;
  }
  const purgeActs = (n) => { Object.keys(D.acts || {}).forEach((k) => { if (+k.split(':')[0] >= n) delete D.acts[k]; }); };
  /* ---- 来源对账 ----
     手机里从正文导入的每条内容都记着来自哪一楼(src); 另外给每一楼记一个"指纹"(D.sig[楼层] = 这一楼文字的校验值)。
     不管酒馆有没有发出事件, 只要发现某一楼现在的文字和导入时不一样(重 roll、切换 swipe、编辑、删楼后楼层号错位),
     就清掉这一楼以前导入的内容, 按现在的文字重新导入; 没变的楼层不动(不会重复提醒、不会重复计未读)。
     nosig = 检查过、里面没有手机内容的楼层(只记在内存里) */
  const hashS = (s) => { s = String(s); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return s.length + '.' + h; };
  const fpOf = (m) => hashS(m.mes || '');
  let nosig = {}, lastTs = 0;
  const nextTs = () => (lastTs = Math.max(Date.now(), lastTs + 1));
  const srcLists = () => Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs), Object.values(D.feeds).map((f) => f.posts));
  const srcTs = (id) => { let t = 0; srcLists().forEach((a) => a.forEach((m) => { if (m.src === id && m.ts && (!t || m.ts < t)) t = m.ts; })); return t; };
  const srcSet = () => { const s = new Set(); srcLists().forEach((a) => a.forEach((m) => { if (m.src != null) s.add(m.src); })); return s; };
  const sortFeed = (f) => { f.posts.sort((a, b) => (b.ts || 0) - (a.ts || 0)); };
  // 在"管理"里手动删掉的、来自正文的帖子: 记下来, 这一楼被重新导入时不再冒出来
  const goneKey = (author, content) => hashS(author + '|' + content);
  // 一条消息的"内容指纹"(不含发言人): 文字去掉空白和标点; 转账 / 订单带上金额; 没有内容的返回空(不参与比对)
  const msgSig = (m) => { const t = String(m.text || m.cap || m.name || '').replace(/[\s\u200b-\u200d\ufe0f]/g, '').replace(/[，。！？、；：,.!?;:'"“”‘’（）()\[\]【】~～…—-]/g, ''); return t ? (m.type || 'text') + ':' + t + (m.amount != null ? '|' + m.amount : '') + (m.price != null ? '|' + m.price : '') : ''; };
  // 手机里"我"发过的消息里有没有同样内容的一条(限有收件人的只看那个聊天, 没写的看所有聊天)。
  // 只在正文 AI 写的楼层上用: 小手机模式下, 正文里"我"的消息都是把手机里的话又写了一遍;
  // 正文气泡模式下手机里的记录本来就来自正文, 只认"手机里发出去的"那几条(正文 AI 复述它们时不再记一遍)
  const mineHas = (m, id, toName) => { const sig = msgSig(m); if (!sig || !D) return false; const c = toName && D.contacts.find((x) => !x.group && cname(x) === toName); if (toName && !c) return false; const ls = c ? [chatOf(c.id)] : Object.values(D.chats); for (const l of ls) for (let i = l.length - 1, n = 0; i >= 0 && n < 300; i--, n++) { const x = l[i]; if (x.from !== 'me' || x.src === id || (isMain() && x.src != null) || msgSig(x) !== sig) continue; return true; } return false; };
  // 手机里"这个人"发来的消息里有没有同样内容的一条(小手机模式下, 正文 AI 复述手机里的聊天时不记第二遍)
  const theirsHas = (cid, who, m, id) => { const sig = msgSig(m); if (!sig) return false; const l = chatOf(cid); for (let i = l.length - 1, n = 0; i >= 0 && n < 300; i--, n++) { const x = l[i]; if (x.from !== 'them' || x.src === id || (x.who || cname(contact(cid))) !== who || msgSig(x) !== sig) continue; return true; } return false; };
  const markGone = (p) => { if (p.src == null) return; D.gone = D.gone || {}; D.gone[goneKey(p.author, p.content)] = 1; const ks = Object.keys(D.gone); if (ks.length > 300) ks.slice(0, 100).forEach((k) => delete D.gone[k]); };
  /* full = 检查所有导入过内容的楼层(启动、删楼、生成结束时); 否则只看最后 4 楼(每 1.5 秒一次, 很轻) */
  function reconcile(full, quiet) {
    if (!inlineOn() || !D || dHold) return;
    const chat = ctx().chat || [], n = chat.length; if (!n) return;
    D.sig = D.sig || {};
    const ids = new Set(); for (let i = Math.max(0, n - 4); i < n; i++) ids.add(i);
    let have = null;
    if (full) {
      have = srcSet();
      const cut = purgeSrc((s) => s >= n);
      Object.keys(D.sig).forEach((k) => { if (+k >= n) delete D.sig[k]; else ids.add(+k); });
      have.forEach((s) => { if (s < n) ids.add(s); });
      if (cut) afterPurge();
    }
    const base = D.base || 0;
    [...ids].sort((a, b) => a - b).forEach((id) => {
      const m = chat[id]; if (!m || id < base) return;
      const fp = fpOf(m);
      if (D.sig[id] === fp || nosig[id] === fp) return;
      // 旧版本导入的内容没有指纹: 认下现在的文字, 不重新导入(否则已收的转账等状态会被重置)
      if (D.sig[id] == null && nosig[id] == null) { have = have || srcSet(); if (have.has(id)) { D.sig[id] = fp; saveD(); return; } }
      importInline(id, { quiet });
    });
  }
  /* 按正文把手机内容重新导入一遍。blank = 手机数据是空的(丢了), 连"从手机发到正文"的那些楼也导回来;
     force = 用户点了"从正文重建": 每一楼都清掉重导 */
  async function rebuildAll(force, blank2) {
    if (!inlineOn() || !D) return 0;
    const dref = D, chat = ctx().chat || [];
    D.sig = D.sig || {};
    if (force) { D.base = 0; D.gone = {}; }
    for (let id = D.base || 0; id < chat.length; id++) {
      if (D !== dref) return 0;
      const m = chat[id]; if (!m) continue;
      if (force) { delete D.sig[id]; delete nosig[id]; }
      if (!force && !hasPhoneText(String(m.mes || ''), !!m.is_user)) continue;
      importInline(id, { quiet: true, final: true, blank: blank2 });
      if (id % 20 === 19) await sleep(0);
    }
    let k = 0; srcLists().forEach((a) => a.forEach((x) => { if (x.src != null) k++; }));
    D.contacts.forEach((c) => { c.unread = 0; });
    saveD(); badge(); if (shown) render();
    return k;
  }
  // 旧版本留下的朋友圈顺序可能是乱的(旧楼层被重新导入后跳到最上面): 让来自正文的帖子按楼层排回去, 只做一次
  function fixFeedOrder() {
    if (!D || D.v >= 25) return;
    Object.values(D.feeds).forEach((f) => {
      const ps = f.posts.filter((p) => p.src != null); if (ps.length < 2) return;
      const tss = ps.map((p) => p.ts || 0).sort((a, b) => b - a);
      ps.map((p, i) => [p, i]).sort((a, b) => (b[0].src - a[0].src) || (a[1] - b[1])).forEach((x, i) => { x[0].ts = tss[i]; });
      sortFeed(f);
    });
    D.v = 25; saveD();
  }
  /* v32 一次性修复:
     1) v30 之前正文里的【微博】帖子被并进了小红书: 按原楼层的文字认出来, 搬到微博(评论、配图原样带过去);
     2) 以前重 roll 掉 [收款]/[退回] 后, 我发出的转账还卡在"已收款/已退还": 后面找不到对应的系统提示的, 还原成待收款 */
  function fixV32() {
    if (!D || D.v >= 32) return;
    const chat = ctx().chat || [], xs = (D.feeds.xhs || {}).posts || [];
    const ids = [...new Set(xs.filter((p) => p.src != null).map((p) => p.src))];
    if (ids.length && !chat.length) return;   // 正文还没读进来, 下次再做
    let moved = 0;
    ids.forEach((id) => {
      const mes = chat[id]; if (!mes) return;
      const items = [];
      try { transform(importSource(mes, id), !!mes.is_user, items); } catch (e) { return; }
      items.filter((it) => it.app === 'weibo' && !it.on).forEach((it) => {
        const txt = String(it.text || '');
        const i = xs.findIndex((p) => p.src === id && p.content === txt && (p.mine ? isMe(it.name) : p.author === it.name));
        if (i >= 0) { feed('weibo').posts.push(xs.splice(i, 1)[0]); moved++; }
      });
    });
    if (moved) sortFeed(feed('weibo'));
    Object.keys(D.chats).forEach((cid) => { const a = D.chats[cid], c = D.contacts.find((x) => x.id === cid); if (c && !c.group) a.forEach((m, i) => {
      if (m.type !== 'transfer' || m.hb || m.from !== 'me' || (m.status !== 'received' && m.status !== 'refunded')) return;
      if (!a.slice(i + 1).some((x) => x.from === 'sys' && /已收款|退回了转账/.test(x.text || '') && String(x.text).includes('¥' + money(m.amount)))) { m.status = 'pending'; delete m.got; }
    }); });
    D.v = 32; saveD();
  }
  /* opt.quiet = 不加未读、不弹通知; opt.final = 这一楼已经写完(酒馆发了"收到消息"事件), 不用管是否还在生成;
     opt.blank = 手机数据丢了正在重建 */
  function importInline(id, opt) {
    opt = opt || {};
    if (!inlineOn() || !D || isNaN(id)) return;
    const chat = ctx().chat || [], mes = chat[id];
    if (!mes) { if (purgeSrc((s) => s >= id)) afterPurge(); return; }
    if (id < (D.base || 0)) return;
    D.sig = D.sig || {};
    const fp = fpOf(mes);
    if (D.sig[id] === fp || nosig[id] === fp) return;   // 这一楼导入过, 文字没变
    // 最后一楼还在生成(重 roll / 流式输出到一半): 先把这一楼旧的内容清掉, 等写完再导入
    if (!opt.final && !mes.is_user && id === chat.length - 1 && doc.body.dataset.generating) { delete D.sig[id]; delete nosig[id]; if (purgeSrc((s) => s === id)) afterPurge(); return; }
    if (mes.is_user && lastSent && String(mes.mes || '').trim() === lastSent) { lastSent = ''; (mes.extra = mes.extra || {}).mp = 1; nosig[id] = fp; return; }
    if (mes.is_user && mes.extra && mes.extra.mp && !opt.blank) { nosig[id] = fp; return; }
    // 先清掉这一楼以前导入的内容(重 roll / 切换 swipe / 编辑后不会残留旧消息), 即使新内容里没有手机消息也要保存
    const prevTs = srcTs(id);
    const removed = purgeSrc((s) => s === id);
    const items = [];
    transform(importSource(mes, id), !!mes.is_user, items);
    if (!items.length) { delete D.sig[id]; nosig[id] = fp; if (removed) afterPurge(); return; }
    D.sig[id] = fp; delete nosig[id];
    // 旧楼层被重新导入时不再提醒; 时间沿用这一楼原来的(不会跳到最新)
    const quiet = !!opt.quiet || id < chat.length - 2;
    let tk = prevTs || 0;
    const stamp = (m) => { if (m) m.ts = tk ? tk++ : nextTs(); return m; };
    const ch = charName(), byAi = !mes.is_user, touched = new Set();
    items.filter((it) => it.app !== 'wx').forEach((it) => {
      const me = isMe(it.name), f = feed(it.app);
      // "评论人→发圈的人": 挂到那个人最近一条朋友圈下面。AI 写的、署名是用户的评论一律不收
      if (it.on) {
        if (me && byAi) return;
        const tgt = f.posts.find((p) => p.author === it.on || (isMe(it.on) && p.mine));
        if (tgt) { const kc = it.app === 'x' ? it.text.split(/\s*(?:\|\||｜｜)\s*/) : [it.text]; const c = Object.assign(normCmt({ user: me ? userName() : it.name, text: kc[0], zh: kc.slice(1).join(' '), to: it.to || '' }), { src: id }); if (me) c.me = true; tgt.comments.push(c); if (!quiet && !me) socNotice(it.app, tgt, [c], []); return; }
      }
      // AI 在正文里替用户发的帖: 没开"允许 AI 替我发帖"就不收; 开了的标成"AI 代发"
      if (me && byAi && !S.aiPost) return;
      const k = it.app === 'x' ? it.text.split(/\s*(?:\|\||｜｜)\s*/) : [it.text];
      if ((D.gone || {})[goneKey(me ? userName() : it.name, k[0])]) return;
      const p = normPost({ author: it.name, content: k[0], zh: k.slice(1).join(' '), likes: fakeN(it.text) });
      p.src = id; p.mine = me; if (me) { p.author = userName(); if (byAi) p.ghost = true; }
      stamp(p); f.posts.unshift(p); touched.add(f);
    });
    touched.forEach(sortFeed);
    let actNo = 0;
    // 发到群里的消息("发言人→群名"): 直接进对应的群聊, 不参与下面的一对一分段
    const grpOf = (it) => { if (!it.to) return null; const k = it.to.replace(/^群(?:聊)?[:：]?\s*/, ''); let g = D.contacts.find((x) => x.group && (cname(x) === it.to || cname(x) === k)) || null; if (!g && it.grp) { g = { id: uid(), name: it.to, note: '', avatar: '', group: true, members: [], auto: 1 }; D.contacts.push(g); } return g; };
    /* 我在不在群里: 成员名单里有我 / 我在这个群里说了话 / 没写名单 → 在, 进我的微信;
       名单里没有我 → 这是 TA 和别人的群, 进"TA 的聊天"(D.tgrp 记着这些群的成员), 之后我在里面说话了再转成我的群 */
    // 正文里的一通电话: 小手机里只留一条通话记录(说了什么在正文的通话卡片里看); char 和别人之间的电话不记
    {
      const cls = items.filter((it) => it.cl); cls.forEach((it) => { it.done = 1; });
      // 这一楼里可能不止一通: 遇到新的"打过来"就另算一通
      const calls = []; cls.forEach((it) => { if (!calls.length || (it.cl.call.k === 'start' && calls[calls.length - 1].some((x) => x.call.k !== 'start'))) calls.push([]); calls[calls.length - 1].push(it.cl); });
      calls.forEach((ps) => {
        const cl = callInfo(ps); if (!cl.mine) return;
        const who = cl.peer || ch;
        let c = D.contacts.find((x) => !x.group && cname(x) === who);
        if (c && isRej(c, id)) return;
        // 通话跨了好几楼(我一句、TA 一句): 只有开头那一楼记一条, 后面的楼不再重复记
        const lastM = c && chatOf(c.id).slice(-1)[0];
        if (!ps.some((x) => x.call.k !== 'say' && x.call.k !== 'end') && lastM && lastM.callrec && lastM.src !== id) return;
        if (!c) { c = { id: uid(), name: who, note: '', auto: 1 }; D.contacts.push(c); }
        const m = { from: 'sys', type: 'text', src: id, callrec: 1, text: cl.st === 'in' ? (isMe(cl.from) ? '你发起了' : who + ' 邀请你') + (cl.video ? '视频通话' : '语音通话') : callLabel(cl) };
        if (cl.log) m.log = cl.log;
        stamp(push(c.id, m));
      });
    }
    D.tgrp = D.tgrp || {};
    const meIn = new Set(items.filter((it) => it.app === 'wx' && it.grp && (isMe(it.name) || (it.mem || []).some(isMe))).map((it) => it.to));
    const others = (l) => (l || []).filter((n) => n && !isMe(n));
    items.filter((it) => it.app === 'wx' && it.grp && it.to && !D.contacts.some((x) => x.group && cname(x) === it.to)).forEach((it) => {
      const known = D.tgrp[it.to];
      if (meIn.has(it.to)) { if (known) { D.contacts.push({ id: uid(), name: it.to, note: '', avatar: '', group: true, members: known.slice(), auto: 1 }); delete D.tgrp[it.to]; } return; }
      if (!known && !(it.mem && it.mem.length)) return;
      const l = known || (D.tgrp[it.to] = []);
      others([it.name].concat(it.mem || [])).forEach((n) => { if (!l.includes(n)) l.push(n); });
      const msg = parseReply(it.text, it.name)[0];
      it.done = 1;
      if (!msg || msg.act || msg.type === 'freq') return;
      const k = '群·' + it.to; stamp(tpush(k, it.to, Object.assign({ from: 'them', who: it.name, src: id }, msg))); D.tchats[k].grp = 1;
    });
    items.filter((it) => it.app === 'wx' && !it.done && grpOf(it)).forEach((it) => {
      const g = grpOf(it), msg = parseReply(it.text, it.name)[0], me = isMe(it.name);
      // 正文里在这个群说过话的人、名单里写到的人, 自动算作群成员
      g.members = g.members || []; others([it.name].concat(it.mem || [])).forEach((n) => { if (!g.members.includes(n)) g.members.push(n); });
      if (!msg || msg.act || msg.type === 'freq') return;
      if (me && chatOf(g.id).some((x) => x.from === 'me' && x.src == null && Date.now() - x.ts < 20000 && line(x, g) === line(Object.assign({ from: 'me' }, msg), g))) return;
      if (byAi && !isMain() && theirsHas(g.id, it.name, msg, id)) return;
      stamp(push(g.id, Object.assign({ from: me ? 'me' : 'them', src: id }, me ? {} : { who: it.name }, msg)));
      if (!me && !quiet) { g.unread = (g.unread || 0) + 1; notify(it.name + ': ' + it.text, g.id, id); }
    });
    runSplit(items.filter((it) => it.app === 'wx' && !it.done && !grpOf(it)), (it) => it.name, (it) => it.to).forEach((run) => {
      const own = runOwner(run.set);
      const other = [...run.set].find((n) => !isMe(n));
      run.items.forEach((it) => {
        const msg = parseReply(it.text, it.name)[0];
        if (!msg) return;
        // 好友申请: 进"新的朋友", 不进聊天
        if (msg.type === 'freq') { if (!isMe(it.name) && own.mine) addFreq(it.name, msg.text, id, quiet); return; }
        if (!own.mine) { if (!msg.act && !(byAi && !isMain() && theirsHas(own.key, it.name, msg, id))) stamp(tpush(own.key, own.key, Object.assign({ from: 'them', who: it.name, src: id }, msg))); return; }
        const me = isMe(it.name);
        const who = me ? (it.to && !isMe(it.to) ? it.to : other || ch) : it.name;
        // 正文 AI 把我发过的话又写了一遍: 手机里已经有同样内容的一条就不再记(否则会重复, 没写收件人时还会记到这一段里刚出现的别人名下)
        if (me && byAi && !msg.act && mineHas(msg, id, it.to && !isMe(it.to) ? it.to : '')) return;
        let c = D.contacts.find((x) => cname(x) === who);
        if (!me && c && isRej(c, id)) return;   // 拉黑期间对方发的: 被拒收, 手机里收不到
        if (!me && byAi && !isMain() && c && theirsHas(c.id, it.name, msg, id)) return;   // 正文 AI 复述了手机里已有的消息
        if (msg.act) {
          // 正文里的 [收款]/[退回]/[代付]: 处理对方发来的、还没处理的那一笔。同一楼会被重复导入(编辑/重渲染), 记账只记一次
          if (!c) return;
          const key = `${id}:${actNo++}`, pay = msg.act === '代付';
          const t = [...chatOf(c.id)].reverse().find((x) => (pay ? x.type === 'order' && x.kind === 'ask' : x.type === 'transfer') && x.status === 'pending' && (x.from === 'me') !== me);
          if (!t) return;
          const amt = pay ? t.price : t.amount, got = msg.act === '收款';
          t.status = pay ? 'paid' : got ? 'received' : 'refunded';
          D.acts = D.acts || {};
          const undo = { tid: t.id, key, bts: 0, amt: 0 };
          if (!D.acts[key]) {
            D.acts[key] = 1; const ks = Object.keys(D.acts); if (ks.length > 200) ks.slice(0, 50).forEach((k) => delete D.acts[k]);
            const b0 = D.bills[0];
            if (pay) { if (me) bill(`帮${who}代付 ${t.name}`, -amt); } else if (me && got) bill('收到' + who + '的' + (t.hb ? '红包' : '转账'), amt); else if (!me && !got) bill(who + '退回转账', amt);
            if (D.bills[0] && D.bills[0] !== b0) { undo.bts = D.bills[0].ts; undo.amt = D.bills[0].amount; }
          }
          // undo: 这一楼被重 roll/删掉时, 靠它把那笔转账还原(见 undoAct)
          stamp(push(c.id, { from: 'sys', type: 'text', src: id, undo, text: pay ? `${it.name}已帮${me ? 'TA' : '你'}付款 ¥${money(amt)}「${t.name}」` : `${it.name}${got ? '已收款' : '退回了转账'} ¥${money(amt)}` }));
          return;
        }
        if (!c) { c = { id: uid(), name: who, note: '', auto: 1 }; D.contacts.push(c); }
        if (me && chatOf(c.id).some((x) => x.from === 'me' && x.src == null && Date.now() - x.ts < 20000 && line(x, c) === line(Object.assign({ from: 'me' }, msg), c))) return;
        stamp(push(c.id, Object.assign({ from: me ? 'me' : 'them', src: id }, msg)));
        if (!me && !quiet) { c.unread = (c.unread || 0) + 1; notify(who + ': ' + it.text, c.id, id); }
      });
    });
    // 旧楼层重新导入: 消息按时间排回原来的位置, 不堆在聊天末尾
    if (prevTs) Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs)).forEach((a) => { if (a.some((m) => m.src === id)) a.sort((x, y) => (x.ts || 0) - (y.ts || 0)); });
    dropEmptyGroups();
    saveD(); badge(); if (shown) render();
  }
  const istyle = doc.createElement('style');
  istyle.id = 'myphone-inline-style';
  istyle.textContent = "#chat .mp-r,#chat .mp-c{display:flex;gap:9px;align-items:flex-start;text-align:left;white-space:normal;color:#111;font:15px/1.45 -apple-system,\"PingFang SC\",\"Microsoft YaHei\",sans-serif}#chat .mp-r{margin:10px 0}#chat .mp-cb{cursor:pointer;padding-left:34px;background:#f1fbf4;box-shadow:0 0 0 1px rgba(7,193,96,.28),0 1px 3px rgba(0,0,0,.1)}#chat .mp-me .mp-cb{background:#95ec69;box-shadow:0 0 0 1px rgba(7,150,70,.3),0 1px 3px rgba(0,0,0,.1)}#chat .mp-cbi{position:absolute;left:9px;top:10px;width:18px;height:18px;border-radius:50%;background:#07c160;color:#fff;display:flex;align-items:center;justify-content:center}#chat .mp-me .mp-cbi{background:#fff;color:#07c160;left:auto;right:9px}#chat .mp-me .mp-cb{padding-left:12px;padding-right:34px;text-align:right}#chat .mp-cb .mp-vt{display:block}#chat .mp-cs>span{display:inline-flex;align-items:center}#chat .mp-csx>span{color:#fa5151}#chat .mp-vt small{display:block;margin-top:4px;font-size:12.5px;color:#777}#chat .mp-trb{margin-top:5px;max-width:min(100%,420px);padding:9px 12px;border-radius:9px;background:#fff;color:#111;word-break:break-word;overflow-wrap:anywhere;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16);cursor:pointer}#chat .mp-trb small{display:flex;align-items:center;gap:5px;margin-top:6px;font-size:11px;line-height:1.3;color:#a0a0a5}#chat .mp-trb small i{flex:none;width:13px;height:13px;border-radius:50%;background:#b8b8bd;color:#fff;font-style:normal;font-size:9px;line-height:13px;text-align:center}#chat .mp-trb span{font-size:13px;color:#8e8e93}#chat .mp-gc{margin:12px 0;max-width:480px;border-radius:14px;overflow:hidden;background:#ededed;box-shadow:0 1px 5px rgba(0,0,0,.18);text-align:left;white-space:normal}#chat .mp-gh{display:flex;align-items:center;padding:11px 12px;background:#ededed;border-bottom:.5px solid rgba(0,0,0,.1);color:#111;font:600 16px/1.3 -apple-system,\"PingFang SC\",\"Microsoft YaHei\",sans-serif}#chat .mp-gh b{flex:1;min-width:0;text-align:center;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 6px}#chat .mp-gh i{flex:none;width:26px;font-style:normal;font-size:20px;line-height:1;color:#111;text-align:center}#chat .mp-gb{padding:2px 12px 6px}#chat .mp-gb .mp-b{box-shadow:none}#chat .mp-me{flex-direction:row-reverse}#chat .mp-r>div{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:calc(100% - 94px)}#chat .mp-me>div{align-items:flex-end}#chat .mp-av{position:relative;flex:none;width:38px;height:38px;border-radius:6px;overflow:hidden;background:linear-gradient(135deg,#a1c4fd,#7f9cf5);color:#fff;font-weight:600;font-size:16px;font-style:normal;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.18)}#chat .mp-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;margin:0;border-radius:0}#chat .mp-r em{display:block;font-style:normal;font-size:11px;line-height:1.2;color:#9a9a9e;margin:0 2px 3px}#chat .mp-me em{display:none}#chat .mp-s{justify-content:center}#chat .mp-s>span{font-size:12px;line-height:1.5;color:#9a9a9e;padding:2px 10px;border-radius:10px;background:rgba(128,128,128,.2)}#chat .mp-b{position:relative;display:block;max-width:min(100%,420px);padding:9px 12px;border-radius:9px;background:#fff;color:#111;word-break:break-word;overflow-wrap:anywhere;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-b:before{content:\"\";position:absolute;top:13px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fff}#chat .mp-me .mp-b{background:#95ec69}#chat .mp-me .mp-b:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#95ec69}#chat .mp-b b{color:inherit;font-weight:600}#chat .mp-b small{color:#888;font-size:12px}#chat .mp-lc{width:220px;max-width:100%;border-radius:8px;background:#fff;color:#111;overflow:hidden;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-lc b{display:block;padding:9px 11px 0;font-weight:500;font-size:15px;line-height:1.4;color:#111;word-break:break-word}#chat .mp-lc small{display:block;padding:2px 11px 8px;color:#8e8e93;font-size:12px;line-height:1.4;min-height:4px}#chat .mp-map{height:86px;display:flex;align-items:center;justify-content:center;background:#e8ead8;background-image:linear-gradient(90deg,transparent 46%,#fff 46%,#fff 54%,transparent 54%),linear-gradient(0deg,transparent 30%,#fff 30%,#fff 36%,transparent 36%),linear-gradient(35deg,transparent 60%,#f9e79f 60%,#f9e79f 64%,transparent 64%),radial-gradient(circle at 20% 75%,#bfe3b4 0 18%,transparent 19%),radial-gradient(circle at 82% 22%,#a9d3f5 0 22%,transparent 23%)}#chat .mp-map svg{width:26px;height:26px;flex:none}#chat .mp-b q{display:block;quotes:none;margin-bottom:4px;padding-left:6px;border-left:2px solid rgba(0,0,0,.2);font-size:12.5px;color:#777}#chat .mp-stk{max-width:120px;max-height:120px;border-radius:6px}#chat .mp-vo{cursor:pointer}#chat .mp-vo i{font-style:normal;color:#555}#chat .mp-vo svg{vertical-align:-4px}#chat .mp-me .mp-vo svg{transform:scaleX(-1)}#chat .mp-vt{display:none;margin-top:6px;padding-top:6px;border-top:1px solid rgba(0,0,0,.12);font-size:14px;text-align:left}#chat .mp-open .mp-vt{display:block}#chat .mp-tf{cursor:pointer;width:215px;max-width:100%;border-radius:9px;overflow:hidden;background:linear-gradient(135deg,#fbab4a,#f78d2c);color:#fff;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.18)}#chat .mp-tf>div{display:flex;align-items:center;gap:10px;padding:11px 12px}#chat .mp-tf i{flex:none;width:34px;height:34px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:17px;color:#fff}#chat .mp-tf b{display:block;font-size:16px;font-weight:500;color:#fff}#chat .mp-tf small{font-size:12px;opacity:.9;color:#fff}#chat .mp-tf p{margin:0!important;padding:4px 12px;font-size:11px;line-height:1.5;border-top:1px solid rgba(255,255,255,.3);opacity:.9;color:#fff!important;text-align:left}#chat .mp-hb{background:linear-gradient(135deg,#f6705c,#e94a3c)}#chat .mp-img{cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:160px;max-width:100%;min-height:150px;padding:14px 12px;box-sizing:border-box;border-radius:10px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);color:#5b6675;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-img svg{flex:none}#chat .mp-img span{display:block;width:100%;max-height:4.5em;overflow:hidden;font-size:12.5px;line-height:1.5;text-align:center;white-space:normal;word-break:break-all;overflow-wrap:anywhere}#chat .mp-img.mp-open span{max-height:none}#chat .mp-odm i{overflow:hidden;cursor:pointer}#chat .mp-odm i img{width:100%;height:100%;object-fit:cover;margin:0;border-radius:0;display:block}#chat .mp-img em{font-style:normal;font-size:11.5px;line-height:1.5;padding:2px 11px;border-radius:11px;background:#07c160;color:#fff}#chat .mp-pic img{display:block;max-width:min(100%,230px);max-height:320px;border-radius:10px;margin:0;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-od{width:230px;max-width:100%;border-radius:9px;overflow:hidden;background:#fff;color:#111;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-od[data-ask]{cursor:pointer}#chat .mp-odt{padding:10px 12px 4px;font-size:14.5px;line-height:1.4;color:#111}#chat .mp-odm{display:flex;align-items:center;gap:10px;padding:2px 12px 10px;font-size:12.5px;line-height:1.5;color:#8e8e93}#chat .mp-odm span{flex:1;min-width:0;word-break:break-all}#chat .mp-odm i{flex:none;width:50px;height:50px;border-radius:50%;background:#f4f4f6;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:28px}#chat .mp-odf{display:flex;align-items:center;gap:6px;padding:6px 12px;border-top:1px solid #eee;font-size:12px;color:#666}#chat .mp-odf b{width:16px;height:16px;border-radius:4px;background:#ff5000;color:#fff;font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center}#chat .mp-odf b.mt{background:#ffc300;color:#000}#chat .mp-odf em{margin-left:auto;font-style:normal;color:#fa9d3b}#chat .mp-act{display:flex;gap:8px;margin-top:6px}#chat .mp-act a{padding:5px 14px;border-radius:14px;font-size:13px;line-height:1.4;background:#07c160;color:#fff;cursor:pointer;text-decoration:none}#chat .mp-act a+a{background:#fff;color:#333;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)}#chat .mp-done{margin-top:5px;font-size:12px;color:#9a9a9e}#chat .mp-c{margin:10px 0;max-width:420px;padding:13px 14px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.18)}#chat .mp-c .mp-av{width:40px;height:40px;border-radius:50%;box-shadow:none}#chat .mp-c>div{flex:1;min-width:0}#chat .mp-c em{display:flex;align-items:center;gap:6px;font-style:normal;font-weight:600;font-size:14.5px;line-height:1.3;color:#111}#chat .mp-c em s{text-decoration:none;font-weight:400;font-size:12.5px;color:#8e8e93;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#chat .mp-c em i{flex:none;margin-left:auto;font-style:normal;font-weight:500;font-size:11px;line-height:1.5;padding:0 8px;border-radius:9px;color:#fff;background:#ff2442}#chat .mp-c p{margin:4px 0 9px!important;font-size:15px;line-height:1.55;color:inherit;word-break:break-word;overflow-wrap:anywhere}#chat .mp-c u{color:#3478f6;text-decoration:none}#chat .mp-c small{display:flex;align-items:center;gap:20px;color:#8e8e93;font-size:12.5px;line-height:1.2}#chat .mp-tr{margin-left:auto;cursor:pointer;color:#1d9bf0;text-decoration:none}#chat .mp-c .mp-zh{display:none;margin:-3px 0 9px!important;padding-left:8px;border-left:2px solid #1d9bf0;color:#8b98a5;font-size:14px}#chat .mp-tron .mp-zh{display:block}#chat .mp-cms{margin-top:10px;padding:7px 10px;border-radius:8px;background:#f4f4f6;font-size:13.5px;line-height:1.55;color:#333;text-align:left}#chat .mp-cm{padding:2px 0;word-break:break-word;overflow-wrap:anywhere}#chat .mp-cm b{font-weight:600;color:#576b95}#chat .mp-cm .mp-zh{margin:1px 0 3px!important;font-size:12.5px}#chat .mp-c .mp-old{color:#8e8e93;font-size:13.5px;padding-left:8px;border-left:2px solid #d8d8dc}#chat .mp-x .mp-cms{background:#16181c;color:#e7e9ea}#chat .mp-x .mp-cm b{color:#1d9bf0}#chat .mp-fq{display:flex;flex-direction:column;gap:3px;min-width:180px;max-width:260px;padding:10px 12px;border-radius:8px;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.1);cursor:pointer}#chat .mp-fq b{font-size:14px;font-weight:600;color:#111}#chat .mp-fq span{font-size:13.5px;color:#555;word-break:break-word}#chat .mp-fq small{font-size:12px;color:#576b95}#chat .mp-r:not(.mp-me)>.mp-av{cursor:pointer}#chat .mp-xhs u{color:#13386c}#chat .mp-weibo em i{background:#ff8200}#chat .mp-weibo u{color:#eb7350}#chat .mp-pyq .mp-av{border-radius:6px}#chat .mp-pyq em,#chat .mp-pyq u{color:#576b95}#chat .mp-pyq em i{background:#07c160}#chat .mp-x{background:#000;color:#e7e9ea}#chat .mp-x em{color:#e7e9ea}#chat .mp-x em s,#chat .mp-x small{color:#71767b}#chat .mp-x em i{background:#e7e9ea;color:#000}#chat .mp-x u{color:#1d9bf0}";
  const oldStyle = doc.getElementById(istyle.id); if (oldStyle) oldStyle.remove();
  doc.head.appendChild(istyle);
  /* 自定义美化: 用户自己写/上传的 CSS。手机界面的那份放在手机的 shadow DOM 里(只影响小手机, 排在自带样式后面所以能覆盖);
     正文气泡的那份放在酒馆页面上(正文里的气泡不在 shadow DOM 里) */
  const ustyle = doc.createElement('style'); ustyle.id = 'myphone-user-style'; root.appendChild(ustyle);
  const ustyle2 = doc.createElement('style'); ustyle2.id = 'myphone-user-inline-style';
  { const o = doc.getElementById(ustyle2.id); if (o) o.remove(); }
  doc.head.appendChild(ustyle2);
  function applyCss() { const on = S.cssOn !== false; ustyle.textContent = on ? String(S.css || '') : ''; ustyle2.textContent = on ? String(S.cssInline || '') : ''; }
  applyCss();
  let scanT = 0;
  const chatEl = doc.getElementById('chat');
  const kick = () => { if (!scanT) scanT = win.setTimeout(() => { scanT = 0; try { scanInline(); } catch (e) { console.warn('[小手机] 渲染气泡出错', e); } }, 200); };
  const mo = new win.MutationObserver(kick);
  // 保险: 用酒馆页面自己的定时器每 1.5 秒检查最近 20 楼; 并直接监听酒馆原生的渲染事件
  const scanIv = win.setInterval(() => { try { scanInline(20); } catch (e) { /* */ } try { reconcile(false); } catch (e) { console.warn('[小手机] 对账出错', e); } }, 1500);
  const stEs = ctx().eventSource, stEt = ctx().eventTypes || ctx().event_types || {};
  const stEvs = ['CHARACTER_MESSAGE_RENDERED', 'USER_MESSAGE_RENDERED', 'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED'].map((k) => stEt[k]).filter(Boolean);
  try { if (stEs) stEvs.forEach((k) => stEs.on(k, kick)); } catch (e) { /* */ }
  const stOff = () => { try { if (stEs) { stEvs.forEach((k) => stEs.removeListener(k, kick)); } } catch (e) { /* */ } };
  function diag() {
    const els = [...doc.querySelectorAll('#chat .mes_text')], last = els[els.length - 1];
    let err = '';
    try { scanInline(); } catch (e) { err = String((e && e.stack) || e).slice(0, 240); }
    const rows = doc.querySelectorAll('#chat .mp-r, #chat .mp-c'), r = rows[0], cs = r ? win.getComputedStyle(r) : null, bx = r ? r.getBoundingClientRect() : null;
    const html = last ? last.innerHTML : '';
    const rep = [WM + '诊断 #50', `模式=${isMain() ? '正文气泡' : '小手机'} 气泡=${inlineOn()} API=${!!S.api} 占用=${busy} 正文生成中=${!!doc.body.dataset.generating} 数据=${!!D} 聊天区=${!!doc.getElementById('chat')}`, `楼层=${els.length} 气泡总数=${rows.length}`, `最后一楼: 命中=${(html.match(LINE) || []).length} 已渲染=${last ? last.querySelectorAll('.mp-r,.mp-c').length : 0}`,
      r ? `首个气泡: display=${cs.display} 尺寸=${Math.round(bx.width)}x${Math.round(bx.height)} 透明度=${cs.opacity} ${cs.visibility}` : '页面上没有气泡元素', err ? '错误: ' + err : '无错误',
      `助手接口: 事件=${!!fn('eventOn')} 生成=${!!fn('generateRaw')} 变量=${!!fn('getVariables')} 原生事件=${stEvs.length}`, (() => { try { const j = JSON.stringify(D || {}); return `手机数据=${Math.round(j.length / 1024)}KB 整张存着的图=${(j.match(/"data:image/g) || []).length} 本机图=${(j.match(/"mpimg:/g) || []).length}`; } catch (e) { return '手机数据=?'; } })(), '最后一楼开头: ' + html.slice(0, 240)].join('\n');
    try { win.navigator.clipboard.writeText(rep); } catch (e) { /* */ }
    win.alert(rep + '\n\n(已复制,可直接粘贴发给作者)');
  }
  mo.observe(chatEl || doc.body, { childList: true, subtree: true, characterData: true });
  const onImgErr = (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('mp-stk') && !/^(https?:|data:|\/)/.test(t.dataset.bqb)) { const n = +t.dataset.i + 1; if (n - S.cdn < CDNS.length) { t.dataset.i = n; t.src = stkUrl(t.dataset.bqb, n); } } };
  doc.addEventListener('error', onImgErr, true);
  const onVo = (e) => { const v = e.target && e.target.closest && e.target.closest('.mp-vo'); if (v) { if (!v.classList.contains('mp-cb')) v.classList.toggle('mp-open'); if (S.ttsOn) { const t = v.querySelector('.mp-vt'); if (t && v.classList.contains('mp-open')) speak(t.dataset.t || t.textContent, v.dataset.n); } }
    const oi = e.target && e.target.closest && e.target.closest('.mp-odm i[data-k]'); if (oi && imgOn() && !oi.querySelector('img')) { toast('正在生成商品图…'); ordImg(oi.dataset.name); }
    const trEl = e.target && e.target.closest && e.target.closest('.mp-b[data-tr],.mp-trb');
    if (trEl && D) {
      const bb = trEl.classList.contains('mp-trb') ? trEl.previousElementSibling : trEl, old = bb && bb.nextElementSibling;
      if (old && old.classList.contains('mp-trb')) old.remove();
      else if (bb && bb.dataset.tr) {
        const box = doc.createElement('div'); box.className = 'mp-trb'; bb.insertAdjacentElement('afterend', box);
        const txt = bb.dataset.tr, k = imgKey(txt), show = (t) => { box.innerHTML = esc(t) + TRFOOT; };
        D.itr = D.itr || {};
        if (bb.dataset.trv) show(bb.dataset.trv);
        else if (D.itr[k]) show(D.itr[k]);
        else {
          box.innerHTML = '<span>翻译中…</span>';
          trText(txt).then((t) => { if (D) { D.itr = D.itr || {}; D.itr[k] = t; const ks = Object.keys(D.itr); if (ks.length > 300) ks.slice(0, 80).forEach((x) => delete D.itr[x]); saveD(); } show(t); }).catch((er) => { box.remove(); toast(er.message || String(er)); });
        }
      }
    }
    const im = e.target && e.target.closest && e.target.closest('.mp-img'); if (im) { if (e.target.closest('em') && im.dataset.k) inlineImg(im); else im.classList.toggle('mp-open'); }
    const trb = e.target && e.target.closest && e.target.closest('.mp-tr'); if (trb) { const cd = trb.closest('.mp-c'); if (cd) cd.classList.toggle('mp-tron'); }
    // 正文卡片上直接收款/退回、付款/拒绝(不用再跳进手机): 点一下卡片出按钮, 再点按钮才执行
    const at = (sel) => (e.target && e.target.closest ? e.target.closest(sel) : null);
    const btn = at('.mp-act a');
    if (btn && D) {
      const box = btn.parentNode, ok = btn.dataset.k === 'ok', od = box.dataset.t === 'od';
      if (box.dataset.t === 'fq' || box.dataset.t === 'bk') {
        const done = doc.createElement('div'); done.className = 'mp-done';
        if (box.dataset.t === 'fq') { done.textContent = fqDo(box.dataset.id, ok) ? (ok ? '已通过,现在可以聊天了' : '已拒绝') : '这条申请已经处理过了'; box.replaceWith(done); return; }
        if (!ok) return box.remove();
        const bc = D.contacts.find((x) => x.id === box.dataset.cid); if (!bc) return box.remove();
        const was = !!bc.blocked; setBlock(bc, !was); done.textContent = was ? '已移出黑名单' : '已拉黑,不会再收到 TA 的消息'; box.replaceWith(done);
        return;
      }
      const t = od ? settleOd(box.dataset.cid, box.dataset.id, ok) : settleTf(box.dataset.cid, box.dataset.id, ok);
      if (t) { const done = doc.createElement('div'); done.className = 'mp-done'; done.textContent = od ? (ok ? '已付款' : '已拒绝') : ok ? '已收款' : '已退回'; box.replaceWith(done); badge(); if (shown) render(); }
      else if (!(od && ok)) box.remove();
      return;
    }
    const fq = at('.mp-fq');
    if (fq && D) {
      const nx = fq.nextElementSibling;
      if (nx && nx.classList.contains('mp-act')) return nx.remove();
      if (nx && nx.classList.contains('mp-done')) return;
      const f = (D.freq || []).find((x) => x.name === fq.dataset.n && x.st === 'new');
      if (!f) return toast('这条申请已经处理过了');
      fq.insertAdjacentHTML('afterend', `<div class="mp-act" data-t="fq" data-id="${esc(f.id)}"><a data-k="ok">通过</a><a data-k="no">拒绝</a></div>`);
      return;
    }
    // 点对方的头像: 拉黑 / 移出黑名单
    const avc = at('.mp-r>.mp-av');
    if (avc && D) {
      const row = avc.parentNode, n = row.dataset.n, body = row.lastElementChild;
      if (row.dataset.app !== 'wx' || !n || isMe(n) || row.classList.contains('mp-me') || !body || body === avc) return;
      const old = body.querySelector('.mp-act[data-t=bk]'); if (old) return old.remove();
      const bc = D.contacts.find((x) => !x.group && cname(x) === n);
      if (!bc) return toast('手机里还没有和 ' + n + ' 的聊天,没法拉黑');
      body.insertAdjacentHTML('beforeend', `<div class="mp-act" data-t="bk" data-cid="${esc(bc.id)}"><a data-k="ok"${bc.blocked ? '' : ' style="background:#fa5151"'}>${bc.blocked ? '移出黑名单' : '拉黑 ' + esc(n)}</a><a data-k="no">取消</a></div>`);
      return;
    }
    const card = at('.mp-tf,.mp-od[data-ask]');
    if (card && D && !isMe(card.dataset.n)) {
      const nx = card.nextElementSibling;
      if (nx && nx.classList.contains('mp-act')) return nx.remove();
      if (nx && nx.classList.contains('mp-done')) return;
      const gcEl = card.closest('.mp-gc'), od = card.classList.contains('mp-od'), c = gcEl ? grpFind(gcEl.dataset.g) : D.contacts.find((x) => cname(x) === card.dataset.n);
      const t = c && [...chatOf(c.id)].reverse().find((x) => x.from === 'them' && x.status === 'pending' && (!gcEl || x.who === card.dataset.n) && (od ? x.type === 'order' && x.kind === 'ask' : x.type === 'transfer'));
      if (!t) return toast('这笔已经处理过了,或者还没同步到手机里');
      card.insertAdjacentHTML('afterend', `<div class="mp-act" data-t="${od ? 'od' : 'tf'}" data-cid="${esc(c.id)}" data-id="${esc(t.id)}"><a data-k="ok">${od ? '付款 ¥' + money(t.price) : t.hb ? '领取' : '收款'}</a><a data-k="no">${od ? '拒绝' : '退回'}</a></div>`);
    }
  };
  doc.addEventListener('click', onVo);

  /* ---------- 微信拉黑 + 好友申请 ----------
     c.blocked = 拉黑的时刻, c.blockAt = 拉黑时正文已有的楼层数(这之后的楼层里 TA 发的微信算"被拒收");
     c.rejR = 以前拉黑过的楼层区间(移出黑名单后, 那段时间里被拒收的消息也不会补进来)。
     D.freq = [{ id, name, msg, ts, st: new / ok / no / gone, src }] 好友申请。
     拉黑以后对方会不会重新来加: 小手机模式调一次 API 按人设判断; 正文模式写进提示里, 由正文的 AI 决定, 想加就写一行【微信】名字:[好友申请]验证消息 */
  function isRej(c, id) { return !!c && !c.group && ((!!c.blocked && id >= (c.blockAt || 0)) || (c.rejR || []).some((r) => id >= r[0] && id < r[1])); }
  function fqNew() { try { return ((D && D.freq) || []).filter((f) => f.st === 'new').length; } catch (e) { return 0; } }
  function blockText() {
    try {
      if (!D) return '';
      const bl = D.contacts.filter((c) => c.blocked && !c.group); if (!bl.length) return '';
      const u = userName();
      const one = (c) => { const n = cname(c), fs = (D.freq || []).filter((f) => f.name === n && f.ts >= c.blocked), wait = fs.some((f) => f.st === 'new'), no = fs.filter((f) => f.st === 'no').length, min = Math.round((Date.now() - c.blocked) / 60000); return `${n}(${min < 2 ? '刚刚拉黑' : min < 120 ? min + ' 分钟前拉黑' : Math.round(min / 60) + ' 小时前拉黑'}${wait ? `;已经发了好友申请,${u}还没处理` : no ? `;发过 ${no} 次好友申请,都被${u}拒绝了` : ''})`; };
      return `〔微信黑名单〕${u}在微信上把 ${bl.map(one).join('、')} 拉黑了。被拉黑的人给${u}发微信会显示"消息已发出,但被对方拒收了",${u}收不到。TA 发现自己被拉黑后怎么反应、会不会主动重新加${u}为好友,由 TA 的人设、和${u}的关系以及之前发生的事决定(有人马上低头求和,有人嘴硬不理,有人过一阵才来加,有人被拒绝后就不再加)。${inlineOn() ? `决定重新加好友时,在正文里单独写一行:【微信】名字:[好友申请]验证消息。申请被通过之前,TA 发的其它微信${u}都收不到;已经发了申请还没被处理时不要重复发。` : ''}`;
    } catch (e) { return ''; }
  }
  function addFreq(name, msg, src, quiet) {
    if (!D || !name || isMe(name)) return null;
    const c = D.contacts.find((x) => !x.group && cname(x) === name);
    if (c && !c.blocked) return null;   // 本来就是好友
    D.freq = D.freq || [];
    if (src != null && D.freq.some((f) => f.src === src && f.name === name)) return null;   // 这一楼的申请已经处理过了
    let f = D.freq.find((x) => x.name === name && x.st === 'new');
    msg = String(msg || '').trim().slice(0, 60) || '我是' + name;
    if (f) { f.msg = msg; f.ts = Date.now(); if (src != null) f.src = src; }
    else { f = { id: uid(), name, msg, ts: Date.now(), st: 'new' }; if (src != null) f.src = src; D.freq.unshift(f); D.freq.length = Math.min(D.freq.length, 30); }
    if (!quiet) notify(`${name}: 请求添加你为朋友`, '', src, 'wx');
    saveD(); syncInject(); badge(); if (shown) render();
    return f;
  }
  // 小手机模式: 被拉黑的人按人设决定要不要来加(调用一次 API)。申请被拒绝后还会再判断, 最多 3 次
  async function blockJudge(c, again) {
    const dref = D, name = cname(c);
    await sleep(again ? 5000 + Math.random() * 5000 : 3000 + Math.random() * 3000);
    try {
      if (D !== dref || !c.blocked || isMain() || !S.api) return;
      const fs = (D.freq || []).filter((f) => f.name === name && f.ts >= c.blocked), no = fs.filter((f) => f.st === 'no').length;
      if (no >= 3 || fs.some((f) => f.st === 'new')) return;
      const hist = chatOf(c.id).filter((m) => m.from !== 'sys').slice(-16).map((m) => line(m, c)).join('\n');
      const sys = `【手机微信模式】现在不是写小说。${userName()}刚刚在微信上把「${name}」拉黑了${c.note ? `(「${name}」的设定:${c.note})` : ''}${castNote(name) ? `(${castNote(name)})` : ''}。「${name}」再发消息时会看到"消息已发出,但被对方拒收了"。${no ? `「${name}」之前已经发过 ${no} 次好友申请,都被${userName()}拒绝了。` : ''}
请根据「${name}」的人设、和${userName()}的关系、以及拉黑前发生的事,判断「${name}」${no ? '被拒绝之后还会不会再' : '发现自己被拉黑后会不会主动重新'}申请加${userName()}为好友:有人会马上低头求和,有人嘴硬不理,有人自尊心强或者无所谓就不会加。要符合人设,不要为了剧情强行加。
只输出 JSON,不要其他文字:{"add":true 或 false,"msg":"好友申请里的验证消息(以「${name}」的口吻,30字以内;不加时留空)"}`;
      const j = await aiJSON(sys, `【拉黑前的微信聊天记录】\n${hist || '(暂无)'}`);
      if (D !== dref || !c.blocked) return;
      if (j && (j.add === true || j.add === 'true' || j.add === 1)) { delete c.bjNo; addFreq(name, j.msg); }
      else { c.bjNo = 1; saveD(); if (shown) render(); }
    } catch (e) { if (e !== CANCEL) console.warn('[小手机] 拉黑后的判断出错', e); }
  }
  function setBlock(c, on, via) {
    if (!D || !c || c.group) return;
    const name = cname(c), n = (ctx().chat || []).length;
    if (on) {
      if (c.blocked) return;
      c.blocked = Date.now(); c.blockAt = n; c.unread = 0; delete c.bjNo;
      notes = notes.filter((x) => x.cid !== c.id);
      push(c.id, { from: 'sys', type: 'text', text: `你已将"${name}"加入黑名单,不会再收到对方的消息` });
      if (!isMain() && S.api && au('freqOn')) blockJudge(c);
    } else {
      if (!c.blocked) return;
      if (n > (c.blockAt || 0)) c.rejR = (c.rejR || []).concat([[c.blockAt || 0, n]]).slice(-10);
      delete c.blocked; delete c.blockAt; delete c.bjNo;
      (D.freq || []).forEach((f) => { if (f.name === name && f.st === 'new') f.st = via === 'ok' ? 'ok' : 'gone'; });
      push(c.id, { from: 'sys', type: 'text', text: via === 'ok' ? `你已添加了${name},现在可以开始聊天了` : `你已将"${name}"移出黑名单` });
      if (!isMain() && S.api && via === 'ok') reply(c.id, 0, null, `【提示】${userName()}之前把你拉黑了,刚刚通过了你的好友申请。请按人设和你们现在的关系,给${userName()}发一两条微信。`);
    }
    saveD(); syncInject(); markRej(); badge(); refreshChat(); if (shown) render();
  }
  function fqDo(id, ok) {
    const f = ((D && D.freq) || []).find((x) => x.id === id && x.st === 'new'); if (!f) return false;
    let c = D.contacts.find((x) => !x.group && cname(x) === f.name);
    if (ok) {
      if (c) setBlock(c, false, 'ok');
      else { c = { id: uid(), name: f.name, note: '' }; D.contacts.push(c); push(c.id, { from: 'sys', type: 'text', text: `你已添加了${f.name},现在可以开始聊天了` }); }
      // "通过朋友验证"里填的备注 / 电话 / 标签 / 备忘存到联系人上
      if (c) { if (f.note) c.alias = String(f.note).slice(0, 20); if (f.phone) c.phone = f.phone; if (f.tag) c.tags = [f.tag]; if (f.memoText) c.fqMemo = f.memoText; }
      f.st = 'ok';
    } else { f.st = 'no'; if (c && c.blocked && !isMain() && S.api && au('freqOn')) blockJudge(c, true); }
    saveD(); syncInject(); badge(); if (shown) render();
    return true;
  }
  // 微信列表最上面的"新的朋友"(旧版用; 现在在通讯录里)
  function fqRow() {
    const n = fqNew(), bl = D.contacts.filter((c) => c.blocked).length, f = (D.freq || [])[0];
    if (!(D.freq || []).length && !bl) return '';
    return `<div class="row" data-act="freq"><span class="av" style="background:#fa9d3b;color:#fff">${ico('person-2-fill', 'width:24px;height:24px')}</span><div><b>新的朋友</b><p>${n && f ? esc(f.name + ': ' + f.msg) : bl ? `黑名单 ${bl} 人` : '没有新的申请'}</p></div><small>${n ? `<em>${n}</em>` : ''}</small></div>`;
  }
  const fqSt = { ok: '已添加', no: '已拒绝', gone: '已过期' };
  const blRow = (c) => `<div class="row">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>${(D.freq || []).some((f) => f.name === cname(c) && f.st === 'new') ? '发来了好友申请' : c.bjNo ? '对方暂时没有来加你' : '已拉黑'}</p></div><small data-act="unblk" data-cid="${c.id}" style="color:#576b95;font-size:14px">移出</small></div>`;
  // 新的朋友(仿微信): 每条申请一行, 新的右边一个绿色"接受"按钮; 点进去是"通过朋友验证"(备注/验证消息/电话/标签/备忘/照片)
  P.freq = (o) => {
    const bl = D.contacts.filter((c) => c.blocked);
    if (o.blk) return `<div class="app fqpage">${nb('黑名单')}<div class="body">${bl.map(blRow).join('') || '<p class="emp" style="padding:26px 0">黑名单是空的<br>聊天右上角 ··· 里可以拉黑</p>'}<p class="tip">拉黑后收不到对方的消息。对方会不会重新来加你,由 TA 的人设决定${isMain() ? '(正文模式下由正文的 AI 在接下来的剧情里决定)' : ''}。</p></div></div>`;
    return `<div class="app fqpage">${nb('新的朋友')}<div class="body">${(D.freq || []).map((f) => `<div class="row fq" data-act="fqopen" data-id="${f.id}">${av(nameAv(f.name), f.name)}<div><b>${esc(f.name)}</b><p>${esc(f.msg)}</p></div>${f.st === 'new' ? `<span class="fqb"><a data-act="fqok" data-id="${f.id}">接受</a></span>` : `<small>${fqSt[f.st] || ''}</small>`}</div>`).join('') || '<p class="emp" style="padding:26px 0">还没有好友申请</p>'}<div class="remh">黑名单</div>${bl.map(blRow).join('') || '<p class="emp" style="padding:16px 0">黑名单是空的</p>'}<p class="tip">拉黑后收不到对方的消息。对方会不会重新来加你,由 TA 的人设决定${isMain() ? '(正文模式下由正文的 AI 在接下来的剧情里决定)' : ''}。</p></div></div>`;
  };
  // 通过朋友验证(仿微信): 备注 / 验证消息 / 电话 / 标签 / 备忘 / 照片, 底部绿色"完成"; 也可以拒绝
  P.fq = (o) => {
    const f = ((D && D.freq) || []).find((x) => x.id === o.id); if (!f) return P.freq({});
    const done = f.st !== 'new', nm = f.note ? esc(f.note) : esc(f.name);
    return `<div class="app fqpage fqdet">${nb('通过朋友验证')}<div class="body">
<div class="fqtop">${av(nameAv(f.name), f.name)}<div><b>${nm}</b><p>请求添加你为朋友</p></div></div>
<div class="fqcard"><div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="note"><label>备注</label><div class="v">${f.note ? esc(f.note) : '<span class="ph">添加备注</span>'}</div></div></div>
<div class="fqmsg"><em>验证消息</em><p>${esc(f.msg)}</p><small>选词填入 <u>${esc(f.name)}</u> 的备注和标签</small></div>
<div class="fqcard">
  <div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="phone"><label>电话</label><div class="v">${f.phone ? esc(f.phone) : '<span class="ph">＋添加电话</span>'}</div></div>
  <div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="tag"><label>标签</label><div class="v">${f.tag ? esc(f.tag) : '<span class="ph">添加标签</span>'}<small>›</small></div></div>
  <div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="memo"><label>备忘</label><div class="v">${f.memoText ? esc(f.memoText) : '<span class="ph">添加备忘</span>'}<small>›</small></div></div>
  <div class="fqrow" data-act="fqphoto" data-id="${f.id}"><label>照片</label><div class="v">${f.photo ? `<img src="${esc(f.photo)}">` : '<span class="ph">添加照片</span>'}<small>›</small></div></div>
</div>
${done ? `<p class="fqdone2">${fqSt[f.st] || '已处理'}</p>` : `<div class="fqbtns"><button class="fqdone" data-act="fqdone" data-id="${f.id}">完成</button><a class="fqrej" data-act="fqrej" data-id="${f.id}">拒绝申请</a></div>`}
</div></div>`;
  };
  Object.assign(A, {
    blk: () => { sheet = null; const c = contact(top().cid); setBlock(c, !c.blocked); },
    unblk: (d) => setBlock(D.contacts.find((c) => c.id === d.cid), false),
    freq: () => go({ p: 'freq' }),
    fqok: (d) => { fqDo(d.id, true); },
    fqno: (d) => { fqDo(d.id, false); },
    fqopen: (d) => { if ((D.freq || []).some((f) => f.id === d.id)) go({ p: 'fq', id: d.id }); },
    fqdone: (d) => { if (fqDo(d.id, true)) { const i = nav.length - 1; if (top().p === 'fq') { nav.pop(); render(); } } },
    fqrej: (d) => { fqDo(d.id, false); },
    fqset: (d) => {
      const f = ((D.freq) || []).find((x) => x.id === d.id); if (!f) return;
      const M = { note: ['备注名(通过后显示的名字;留空 = 去掉)', '例如:妈妈 / 同事小王', f.note], phone: ['电话', '手机号或座机', f.phone], tag: ['标签', '例如:同事 / 家人 / 同学', f.tag], memo: ['备忘', '描述、提醒…', f.memoText] }[d.k]; if (!M) return;
      const key = d.k === 'memo' ? 'memoText' : d.k;
      ask(M[0], [M[1]], (v) => { const f2 = (D.freq || []).find((x) => x.id === d.id); if (!f2) return; if (v) f2[key] = v.slice(0, 60); else delete f2[key]; saveD(); if (top().p === 'fq') render(); }, [M[2] || '']);
    },
    fqphoto: (d) => { pickImg(360, (u) => { const f = (D.freq || []).find((x) => x.id === d.id); if (!f) return; f.photo = u; saveD(); if (top().p === 'fq') render(); }); },
  });
  /* 正文里: 拉黑之后的楼层中, 被拉黑的人发来的微信气泡标成"被拒收"。
     只给楼层加一个属性 + 一段样式, 不改气泡本身的 HTML(否则会被当成正文变了而重新渲染) */
  let rejCss = null, rejOn = false;
  function markRej() {
    try {
      if (!D) return;
      const cs = D.contacts.filter((c) => !c.group && (c.blocked || (c.rejR || []).length));
      if (!cs.length && !rejOn) return;
      rejOn = cs.length > 0;
      if (!rejCss) { rejCss = doc.getElementById('myphone-rej') || doc.createElement('style'); rejCss.id = 'myphone-rej'; doc.head.appendChild(rejCss); }
      const q = (s) => String(s).replace(/["\\]/g, '\\$&');
      const css = cs.map((c) => { const n = q(cname(c)), sel = `#chat .mes[data-mprej*="|${n}|"] .mp-r[data-n="${n}"]:not(.mp-me):not(.mp-s):not(.mp-fqr)`; return `${sel}>div::after{content:"消息已发出,但被对方拒收了";display:block;margin-top:4px;font-size:12px;line-height:1.4;color:#9a9a9e}${sel}>div>em::after{content:"!";display:inline-block;margin-left:6px;width:15px;height:15px;border-radius:50%;background:#fa5151;color:#fff;font:700 11px/15px sans-serif;text-align:center;vertical-align:1px}${sel}{opacity:.72!important}`; }).join('');
      if (rejCss.textContent !== css) rejCss.textContent = css;
      doc.querySelectorAll('#chat .mes').forEach((el) => { const id = +el.getAttribute('mesid'), v = cs.filter((c) => isRej(c, id)).map((c) => cname(c)), s = v.length ? '|' + v.join('|') + '|' : ''; if ((el.dataset.mprej || '') !== s) { if (s) el.dataset.mprej = s; else delete el.dataset.mprej; } });
    } catch (e) { /* */ }
  }
  const rejIv = win.setInterval(markRej, 2000);
  /* ---------- 悬浮球: 不碰它几秒后自动变淡(贴着屏幕左右边缘时更淡、更快), 不挡正文; 碰一下恢复 ---------- */
  let dimT = 0;
  function ballWake() {
    try {
      ball.classList.remove('dim'); clearTimeout(dimT);
      const r = ball.getBoundingClientRect(), edge = r.width > 0 && (r.left < 18 || r.right > win.innerWidth - 18);
      ball.classList.toggle('edge', edge);
      dimT = setTimeout(() => ball.classList.add('dim'), edge ? 900 : 2600);
    } catch (e) { /* */ }
  }
  ['pointerdown', 'pointerup', 'pointerenter', 'pointermove', 'click'].forEach((ev) => ball.addEventListener(ev, ballWake));
  win.addEventListener('resize', ballWake);
  setTimeout(ballWake, 800);
  window.addEventListener('pagehide', () => { win.clearInterval(rejIv); clearTimeout(dimT); });
  /* ---------- 天气 + 番茄钟(专注) ---------- */
  /* 天气: 设置里填城市 → 用 Open-Meteo(免费、不用密钥)查实时和未来几天; 结果缓存在设置里, 一小时内不重复查。
     天气会写进给 AI 的提示里(正文和手机聊天都带), TA 可以自然地提醒加衣带伞; 小手机模式下每天还能主动发一次微信 */
  const WX_ICO = {
    sun: '<circle cx="24" cy="24" r="9" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.600 10.600l3.500 3.500M33.900 33.900l3.500 3.500M10.600 37.400l3.500-3.500M33.900 14.100l3.500-3.500"/></g>',
    part: '<circle cx="17" cy="17" r="7" fill="currentColor" opacity=".75"/><path d="M15 38a8 8 0 0 1 1.200-15.900A10 10 0 0 1 35.500 25 6.500 6.500 0 0 1 35 38z" fill="currentColor"/>',
    cloud: '<path d="M13 37a9 9 0 0 1 1.400-17.900A11.500 11.500 0 0 1 36.600 22 7.500 7.500 0 0 1 36 37z" fill="currentColor"/>',
    fog: '<g stroke="currentColor" stroke-width="3.400" stroke-linecap="round"><path d="M9 16h30M6 24h36M9 32h30"/></g>',
    rain: '<path d="M13 28a8 8 0 0 1 1.200-15.900A10.500 10.500 0 0 1 34.500 15 6.800 6.800 0 0 1 34 28z" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M16 33l-2 6M24 33l-2 6M32 33l-2 6"/></g>',
    snow: '<path d="M13 28a8 8 0 0 1 1.200-15.900A10.500 10.500 0 0 1 34.500 15 6.800 6.800 0 0 1 34 28z" fill="currentColor"/><g fill="currentColor"><circle cx="15" cy="36" r="2.200"/><circle cx="24" cy="38" r="2.200"/><circle cx="33" cy="36" r="2.200"/></g>',
    storm: '<path d="M13 27a8 8 0 0 1 1.200-15.900A10.500 10.500 0 0 1 34.500 14 6.800 6.800 0 0 1 34 27z" fill="currentColor"/><path d="M25 28l-6 9h5l-2 7 7-10h-5l3-6z" fill="currentColor"/>',
  };
  const wxKind = (c) => (c === 0 ? ['晴', 'sun'] : c <= 2 ? ['多云', 'part'] : c === 3 ? ['阴', 'cloud'] : c <= 48 ? ['雾', 'fog'] : c <= 57 ? ['毛毛雨', 'rain'] : c <= 67 ? ['雨', 'rain'] : c <= 77 ? ['雪', 'snow'] : c <= 82 ? ['阵雨', 'rain'] : c <= 86 ? ['阵雪', 'snow'] : ['雷雨', 'storm']);
  const wxIco = (c, size, color) => `<svg viewBox="0 0 48 48" width="${size}" height="${size}" style="color:${color || 'inherit'};flex:none;vertical-align:-.2em">${WX_ICO[wxKind(c)[1]]}</svg>`;
  const wxNow = () => { const c = String(S.wCity || '').trim(), w = S.wx; return c && w && w.city === c && w.cur && (w.days || []).length ? w : null; };
  let wxBusy = false, wxErr = '';
  async function wxFetch(force) {
    const city = String(S.wCity || '').trim(); if (!city || wxBusy) return null;
    const w = S.wx;
    if (!force && w && w.city === city && Date.now() - w.ts < 3600000) return w;
    wxBusy = true; wxErr = ''; if (force && shown) render();
    try {
      let g = w && w.city === city && w.lat != null ? w : null;
      if (!g) {
        const j = await (await xfetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name=' + encodeURIComponent(city))).json();
        const x = (j.results || [])[0]; if (!x) throw new Error('找不到这个城市,换个写法试试(例如:上海、成都、Tokyo)');
        g = { lat: x.latitude, lon: x.longitude, name: x.name || city, area: [x.admin1, x.country].filter((v) => v && v !== x.name).join(' · ') };
      }
      const j = await (await xfetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=4&past_days=1`)).json();
      if (!j.current || !j.daily) throw new Error('天气接口没有返回数据,稍后再试');
      const dl = j.daily, R = Math.round, day = (i) => ({ d: dl.time[i], code: dl.weather_code[i], hi: R(dl.temperature_2m_max[i]), lo: R(dl.temperature_2m_min[i]), pop: dl.precipitation_probability_max[i] == null ? null : R(dl.precipitation_probability_max[i]) });
      // past_days=1: 第 0 天是昨天(用来判断"比昨天降温"), 之后是今天和未来 3 天
      S.wx = { city, lat: g.lat, lon: g.lon, name: g.name, area: g.area || '', ts: Date.now(), cur: { t: R(j.current.temperature_2m), feel: R(j.current.apparent_temperature), code: j.current.weather_code, wind: R(j.current.wind_speed_10m), hum: R(j.current.relative_humidity_2m) }, yday: day(0), days: dl.time.slice(1).map((x, i) => day(i + 1)) };
      saveS(); syncInject();
    } catch (e) { wxErr = (e && e.message) || '天气获取失败'; if (force) toast(wxErr); }
    wxBusy = false; if (shown) render();
    wxDaily();
    return wxNow();
  }
  // 值得提醒的事(给界面上的小提示, 也告诉 AI)
  function wxTips(w) {
    const t = w.days[0], y = w.yday, a = [];
    if (y && t.hi <= y.hi - 5) a.push(`比昨天降温 ${y.hi - t.hi}°`); else if (y && t.hi >= y.hi + 5) a.push(`比昨天升温 ${t.hi - y.hi}°`);
    if ((t.pop != null && t.pop >= 50) || ['rain', 'storm'].includes(wxKind(t.code)[1])) a.push('有雨,出门带伞'); else if (wxKind(t.code)[1] === 'snow') a.push('有雪,路滑');
    if (t.lo <= 0) a.push('很冷,注意保暖'); else if (t.lo <= 10) a.push('偏冷,多穿点'); else if (t.hi >= 33) a.push('很热,注意防暑');
    if (t.hi - t.lo >= 10) a.push('早晚温差大');
    if (w.cur.wind >= 30) a.push('风大');
    return a;
  }
  const wxDayLine = (x) => `${wxKind(x.code)[0]} ${x.lo}~${x.hi}°C${x.pop != null ? `,降水概率 ${x.pop}%` : ''}`;
  // 写进提示词的天气(超过 6 小时没更新就不带, 免得说错)
  function wxText() {
    const w = wxNow(); if (!w || S.wTell === false || Date.now() - w.ts > 6 * 3600000) return '';
    const tips = wxTips(w);
    return `〔${userName()}所在城市「${w.name}」的天气〕现在${wxKind(w.cur.code)[0]},${w.cur.t}°C(体感 ${w.cur.feel}°C);今天${wxDayLine(w.days[0])}${tips.length ? '(' + tips.join(';') + ')' : ''};明天${w.days[1] ? wxDayLine(w.days[1]) : '未知'}。${charName()}知道这些(就像自己也看了天气预报),可以在合适的时候自然地关心一句(降温提醒加衣、下雨提醒带伞、太热提醒防暑等),不用每次都提,也不要像播报天气。`;
  }
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  // 小手机模式: 每个角色每天主动发一次天气关心(早上 6 点以后, 拿到当天的天气时)。会调用一次 API
  function wxDaily() {
    try {
      const w = wxNow();
      if (!w || S.autoOn === false || S.wPush === false || S.wTell === false || !S.api || isMain() || !D || busy || focusOn() || Object.values(typing).some(Boolean) || doc.body.dataset.generating) return;
      if (new Date().getHours() < 6 || Date.now() - w.ts > 2 * 3600000) return;
      S.wDay = S.wDay || {}; const who = cardName(); if (S.wDay[who] === dayKey()) return;
      S.wDay[who] = dayKey(); saveS();
      const tips = wxTips(w);
      reply(soloId(), 0, null, `【主动关心】你看了今天的天气:${userName()}那边(${w.name})现在${wxKind(w.cur.code)[0]} ${w.cur.t}°C,今天${wxDayLine(w.days[0])}${tips.length ? ',' + tips.join(',') : ''}。请主动给${userName()}发一两条微信,结合天气自然地关心一下(该加衣就提醒加衣,该带伞就提醒带伞;天气平平常常就随口聊一句),语气要符合人设和你们现在的关系,不要像天气预报播报。`);
    } catch (e) { /* */ }
  }
  const wxLine = () => { const w = wxNow(); return w ? `<p data-act="open" data-app="wea" style="margin-top:8px;font-size:14px;font-weight:500;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px">${wxIco(w.cur.code, 18)}${esc(w.name)} ${wxKind(w.cur.code)[0]} ${w.cur.t}° · ${w.days[0].lo}~${w.days[0].hi}°</p>` : ''; };
  P.wea = () => {
    const w = wxNow(), tgl = (k, lb, on) => `<label class="tg">${lb}<input type="checkbox" data-set="${k}" ${on ? 'checked' : ''}><i></i></label>`;
    const wk = (s) => { const d = new Date(s + 'T12:00:00'); return '周' + '日一二三四五六'[d.getDay()]; };
    const tips = w ? wxTips(w) : [];
    const card = w ? `<div class="wxc"><div class="wxh">${wxIco(w.cur.code, 64, '#fff')}<div><b>${w.cur.t}°</b><span>${wxKind(w.cur.code)[0]} · 体感 ${w.cur.feel}°</span></div></div><p>${esc(w.name)}${w.area ? ' · ' + esc(w.area) : ''}</p><p>今天 ${w.days[0].lo}° ~ ${w.days[0].hi}°${w.days[0].pop != null ? ' · 降水 ' + w.days[0].pop + '%' : ''} · 湿度 ${w.cur.hum}% · 风 ${w.cur.wind}km/h</p>${tips.length ? `<div class="wxt">${tips.map((t) => `<i>${esc(t)}</i>`).join('')}</div>` : ''}</div>
<div class="wxd">${w.days.map((x, i) => `<div><span>${i ? wk(x.d) : '今天'}</span>${wxIco(x.code, 24, '#5b8def')}<em>${wxKind(x.code)[0]}</em><small>${x.pop != null ? x.pop + '%' : ''}</small><b>${x.lo}° ~ ${x.hi}°</b></div>`).join('')}</div><p class="tip">${ago(w.ts)}更新 · 数据来自 Open-Meteo</p>`
      : `<p class="emp">${wxBusy ? '正在查天气…' : wxErr ? esc(wxErr) : '填上你所在的城市,主屏会显示天气,' + esc(charName()) + ' 也会知道你那边的冷暖'}</p>`;
    return `<div class="app wea">${nb('天气', S.wCity ? `<a data-act="wxgo" class="${wxBusy ? 'spin' : ''}">↻</a>` : '')}<div class="body form">${card}<label>我所在的城市<input id="wci" value="${esc(S.wCity || '')}" placeholder="例如:上海 / 成都 / Tokyo" enterkeyhint="done"></label><button data-act="wxgo" style="background:#007aff">${wxBusy ? '正在查…' : '保存并查询'}</button>${tgl('wTell', `把天气告诉 ${esc(charName())}(TA 会在聊天和剧情里自然地提醒你加衣、带伞;不额外调用 API)`, S.wTell !== false)}${tgl('wPush', `${esc(charName())} 每天主动发一次微信关心天气(小手机模式;每天调用一次 API)`, S.wPush !== false)}<p class="tip">城市只用来查天气,存在你自己的设置里。剧情不在现实世界、不想让 TA 提天气时,把上面两个开关关掉。</p></div></div>`;
  };

  /* 番茄钟: 开始后用一层遮罩盖住整个酒馆页面(包括小手机), 到时间才能继续用; 刷新页面会自动恢复。
     想提前结束要长按"放弃"2 秒。脚本拦不住换标签页、关浏览器 —— 这是给自己的约束, 不是真正的锁 */
  const focusOn = () => !!(S.pomo && S.pomo.end > Date.now());
  let focusEl = null, focusIv = 0, focusHold = 0;
  const focusKey = (e) => { if (!focusEl) return; if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return; e.stopPropagation(); e.preventDefault(); };
  const focusIn = (e) => { if (focusEl && e.target && !focusEl.contains(e.target) && e.target.blur) e.target.blur(); };
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  function focusClose() {
    win.clearInterval(focusIv); focusIv = 0; win.clearInterval(focusHold); focusHold = 0;
    doc.removeEventListener('keydown', focusKey, true); doc.removeEventListener('focusin', focusIn, true);
    if (focusEl) { focusEl.remove(); focusEl = null; }
  }
  const focusLogAdd = (p, ok, min) => { S.pomoLog = [{ ts: Date.now(), min, task: p.task || '', ok }].concat(S.pomoLog || []).slice(0, 40); };
  // 结束(ok=完成 / 放弃): 记一笔, 告诉 TA
  function focusEnd(ok, quiet) {
    const p = S.pomo; if (!p) return;
    const min = ok ? p.min : Math.max(0, Math.floor((Date.now() - p.start) / 60000));
    focusLogAdd(p, ok, min); S.pomo = null; saveS();
    if (quiet) { focusClose(); return; }
    if (ok) ping(true);
    if (focusEl) {
      win.clearInterval(focusIv); focusIv = 0;
      focusEl.querySelector('.mpf-box').innerHTML = `<div class="mpf-done">${ok ? '专注完成' : '这次先到这里'}</div><div class="mpf-sub">${ok ? `${p.min} 分钟${p.task ? ' · ' + esc(p.task) : ''},做得很好` : `坚持了 ${min} 分钟${p.task ? ' · ' + esc(p.task) : ''}`}</div><a class="mpf-ok">回到酒馆</a>`;
      focusEl.querySelector('.mpf-ok').addEventListener('click', () => { focusClose(); if (shown) render(); });
    }
    if (S.pomoTalk !== false && D) {
      const what = `${p.task ? `「${p.task}」` : '手头的事'}`;
      const note = ok ? `${userName()}刚刚放下手机,专心做${what},坚持了 ${p.min} 分钟,现在回来了` : `${userName()}本来打算专心做${what} ${p.min} 分钟,只坚持了 ${min} 分钟就回来了`;
      try {
        if (isMain()) nudge('main', note);
        else if (S.api) reply(soloId(), 0, null, `【刚刚发生】${note}。请主动给${userName()}发一两条微信:${ok ? '夸一夸、问问进展或让TA休息一下' : '按人设调侃、安慰或鼓励一下'},语气符合人设和你们现在的关系。`);
      } catch (e) { /* */ }
    }
  }
  function focusShow() {
    const p = S.pomo; if (!p) return;
    focusClose();
    const d = doc.createElement('div'); d.id = 'myphone-focus';
    d.style.cssText = 'position:fixed!important;left:0;top:0;right:0;bottom:0;z-index:2147483600!important;display:flex;align-items:center;justify-content:center;background:rgba(14,16,24,.94);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fff;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none';
    const C = 2 * Math.PI * 104;
    d.innerHTML = `<style>#myphone-focus .mpf-box{display:flex;flex-direction:column;align-items:center;text-align:center;padding:20px}#myphone-focus .mpf-t{font-size:15px;color:rgba(255,255,255,.6);letter-spacing:2px}#myphone-focus .mpf-task{margin-top:6px;font-size:19px;font-weight:600;max-width:300px;word-break:break-word}#myphone-focus .mpf-ring{position:relative;width:240px;height:240px;margin:26px 0 18px}#myphone-focus .mpf-ring svg{transform:rotate(-90deg)}#myphone-focus .mpf-ring b{position:absolute;left:0;right:0;top:50%;margin-top:-34px;font-size:54px;line-height:68px;font-weight:300;font-variant-numeric:tabular-nums}#myphone-focus .mpf-sub{font-size:14px;line-height:1.6;color:rgba(255,255,255,.6);max-width:300px}#myphone-focus .mpf-quit{position:relative;overflow:hidden;margin-top:34px;padding:10px 26px;border-radius:22px;background:rgba(255,255,255,.1);color:rgba(255,255,255,.75);font-size:14px;cursor:pointer;touch-action:none}#myphone-focus .mpf-quit i{position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,69,58,.75)}#myphone-focus .mpf-quit span{position:relative}#myphone-focus .mpf-done{font-size:30px;font-weight:700}#myphone-focus .mpf-ok{margin-top:30px;padding:12px 40px;border-radius:24px;background:#34c759;color:#fff;font-size:16px;font-weight:600;cursor:pointer}</style>
<div class="mpf-box"><div class="mpf-t">专 注 中</div>${p.task ? `<div class="mpf-task">${esc(p.task)}</div>` : ''}<div class="mpf-ring"><svg width="240" height="240" viewBox="0 0 240 240"><circle cx="120" cy="120" r="104" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10"/><circle class="mpf-arc" cx="120" cy="120" r="104" fill="none" stroke="#ff6b5e" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg><b></b></div><div class="mpf-sub">和 ${esc(soloName())} 说好了,到点再回来。<br>这段时间酒馆和小手机都先锁上。</div><a class="mpf-quit"><i></i><span>放弃(长按 2 秒)</span></a></div>`;
    ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel', 'contextmenu'].forEach((ev) => d.addEventListener(ev, (e) => e.stopPropagation()));
    d.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    d.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    const time = d.querySelector('.mpf-ring b'), arc = d.querySelector('.mpf-arc'), quit = d.querySelector('.mpf-quit'), bar = quit.querySelector('i');
    const total = Math.max(1, p.end - p.start);
    const upd = () => { const left = p.end - Date.now(); if (left <= 0) return focusEnd(true); time.textContent = mmss(left); arc.setAttribute('stroke-dashoffset', String(C * (1 - left / total))); };
    let t0 = 0;
    const stop = () => { win.clearInterval(focusHold); focusHold = 0; bar.style.width = '0'; };
    quit.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); t0 = Date.now(); focusHold = win.setInterval(() => { const k = (Date.now() - t0) / 2000; bar.style.width = Math.min(100, k * 100) + '%'; if (k >= 1) { stop(); focusEnd(false); } }, 50); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => quit.addEventListener(ev, stop));
    doc.body.appendChild(d); focusEl = d;
    doc.addEventListener('keydown', focusKey, true); doc.addEventListener('focusin', focusIn, true);
    try { if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur(); } catch (e) { /* */ }
    upd(); focusIv = win.setInterval(upd, 250);
  }
  // 脚本加载时: 还在专注中(比如刷新了页面)→ 遮罩恢复; 离开期间已经到点 → 记为完成
  function focusResume() {
    const p = S.pomo; if (!p) return;
    if (p.end > Date.now()) return focusShow();
    focusLogAdd(p, true, p.min); S.pomo = null; saveS(); toast(`${WM} 上一次 ${p.min} 分钟的专注已完成`);
  }
  P.pomo = (o) => {
    const min = o.min || S.pomoMin || 25, today = new Date().toDateString();
    const log = S.pomoLog || [], td = log.filter((x) => new Date(x.ts).toDateString() === today), sum = td.reduce((a, x) => a + (x.min || 0), 0);
    return `<div class="app pomo">${nb('专注')}<div class="body form"><div class="pmh"><b>${min}</b><span>分钟</span></div><div class="pmc">${[15, 25, 45, 60].map((n) => `<a data-act="pomomin" data-n="${n}" class="${n === min ? 'on' : ''}">${n}</a>`).join('')}</div><label>自定义时长(分钟,1~180)<input id="pmn" type="number" inputmode="numeric" value="${min}"></label><label>这段时间要做什么(可不填)<input id="pmt" value="${esc(o.task || '')}" placeholder="例如:背单词 / 写作业 / 睡觉"></label><button data-act="pomostart" style="background:#ff5a4f">开始专注</button><p class="tip">开始后整个酒馆页面(包括小手机)会被锁住,到时间才能继续用;刷新页面也会接着锁。实在要提前结束:长按"放弃"2 秒。</p><label class="tg">结束后告诉 ${esc(soloName())},让 TA 说两句(小手机模式会调用一次 API;正文气泡模式随下一条消息带上)<input type="checkbox" data-set="pomoTalk" ${S.pomoTalk !== false ? 'checked' : ''}><i></i></label><h4>今天专注了 ${sum} 分钟 · ${td.filter((x) => x.ok).length} 次完成</h4>${log.slice(0, 8).map((x) => `<div class="row"><div><b>${x.ok ? '完成' : '放弃'} · ${x.min} 分钟${x.task ? ' · ' + esc(x.task) : ''}</b><p>${new Date(x.ts).toLocaleString()}</p></div></div>`).join('') || '<p class="emp" style="padding:16px">还没有记录</p>'}</div></div>`;
  };
  G.wea = svg('<circle cx="18" cy="18" r="7.500" fill="#ffd60a"/><path d="M15 38a8 8 0 0 1 1.200-15.900A10 10 0 0 1 35.500 25 6.500 6.500 0 0 1 35 38z" fill="#fff"/>');
  G.pomo = svg('<circle cx="24" cy="27" r="14" fill="#fff"/><path d="M24 18v9l6 4" fill="none" stroke="#ff5a4f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 8h10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>');
  G.wb = svg('<path d="M25.500 5c.8 7.500 9.500 11 9.500 21.500a11 11 0 0 1-22 0c0-5.500 3.200-9 5.300-12.300.9 3.200 2.300 4.900 4.400 5.900-.3-5.600.300-10.300 2.800-15.100z" fill="#fff"/>');
  /* ---------- 提醒事项 ----------
     D.rems = [{ id, text, at(现实时间戳), done }]。填的是手机时间, 存的时候减掉手机时间和现实的差值。
     到点: 手机响一下 + 通知; 再让 TA 来提醒一句(小手机模式调一次 API 发微信, 正文模式是在下一次正文里带一句提示) */
  const p2d = (n) => String(n).padStart(2, '0');
  function remFmt(at) { const d = new Date(at + clkOff()), n = pnow(); return (d.toDateString() === n.toDateString() ? '今天' : `${d.getFullYear() !== n.getFullYear() ? d.getFullYear() + '年' : ''}${d.getMonth() + 1}月${d.getDate()}日`) + ` ${p2d(d.getHours())}:${p2d(d.getMinutes())}`; }
  function remHtml() {
    const l = ((D && D.rems) || []).slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.done ? b.at - a.at : a.at - b.at));
    return `<div class="remh">提醒事项<a data-act="remadd">＋ 新提醒</a></div>${l.map((r) => `<div class="row ${r.done ? 'rdone' : ''}"><div><b>${esc(r.text)}</b><p>⏰ ${remFmt(r.at)}${r.done ? ' · 已提醒' : ''}</p></div><small data-act="remdel" data-id="${r.id}">删除</small></div>`).join('') || '<p class="emp" style="padding:14px 0">设一个提醒,到点手机会响</p>'}<label class="tg" style="margin:10px 12px 0">到点时让 ${esc(charName())} 也来提醒我<input type="checkbox" data-set="remTalk" ${S.remTalk !== false ? 'checked' : ''}><i></i></label>`;
  }
  function remText() {
    try {
      if (!D || !au('remTalk')) return '';
      const now = Date.now(), l = (D.rems || []).filter((r) => !r.done && r.at - now < 48 * 3600000).sort((a, b) => a.at - b.at).slice(0, 5);
      if (!l.length) return '';
      return `〔${userName()}手机里的提醒事项(${userName()}跟${charName()}提过,${charName()}记得;快到时间时可以自然地提一句,不用每次都说)〕\n${l.map((r) => `- ${remFmt(r.at)} ${r.text}`).join('\n')}`;
    } catch (e) { return ''; }
  }
  function remCheck() {
    try {
      if (!D || !Array.isArray(D.rems) || focusOn()) return;
      const now = Date.now(), due = D.rems.filter((r) => !r.done && r.at <= now);
      if (!due.length) return;
      due.forEach((r) => { r.done = true; });
      D.rems = D.rems.filter((r) => !r.done || now - r.at < 30 * 864e5).slice(-60);
      saveD(); syncInject();
      ping(true); toast('⏰ 提醒:' + due.map((r) => r.text).join('、')); notify('提醒: ' + due[0].text, '', null, 'memo'); render();
      const fresh = due.filter((r) => now - r.at < 3 * 3600000);   // 过了很久才补响的(比如一直没开酒馆), 就不让 TA 再来说了
      if (!fresh.length || !au('remTalk')) return;
      const what = fresh.map((r) => `"${r.text}"`).join('、');
      if (isMain()) nudge('main', `${userName()}手机上设的提醒到点了:${what}。${charName()}知道这件事,可以在接下来的正文里自然地提醒或催一下`);
      else if (S.api && !busy && !Object.values(typing).some(Boolean) && !doc.body.dataset.generating) reply(soloId(), 0, null, `【提醒】${userName()}之前在手机里设了提醒:${what},现在时间到了。请主动给${userName()}发一两条微信提醒或催一下这件事,语气符合人设和你们现在的关系,不要像闹钟播报。`);
    } catch (e) { console.warn('[小手机] 提醒出错', e); }
  }
  Object.assign(A, {
    remadd: () => {
      const d = new Date(pnow().getTime() + 3600000);
      sheet = `<h3>新提醒</h3><input id="sf0" placeholder="提醒我做什么" maxlength="60"><input id="sf1" type="datetime-local" value="${d.getFullYear()}-${p2d(d.getMonth() + 1)}-${p2d(d.getDate())}T${p2d(d.getHours())}:${p2d(d.getMinutes())}"><div><a data-act="closesheet">取消</a><a class="ok" data-act="sheetok">确定</a></div>`;
      askCb = (text, when) => {
        const t = new Date(when).getTime();
        if (!text) return toast('写一下要提醒什么');
        if (isNaN(t)) return toast('选一个提醒的时间');
        D.rems = (D.rems || []).concat({ id: uid(), text: text.slice(0, 60), at: t - clkOff(), done: false });
        saveD(); syncInject(); remCheck();
      };
      render(); const e = view.querySelector('#sf0'); if (e) e.focus();
    },
    remdel: (d) => { D.rems = (D.rems || []).filter((r) => r.id !== d.id); saveD(); syncInject(); render(); },
    wxgo: async () => { const e = view.querySelector('#wci'), v = e ? e.value.trim() : String(S.wCity || ''); if (!v) { S.wCity = ''; S.wx = null; saveS(); syncInject(); return render(); } if (v !== S.wCity) { S.wCity = v; saveS(); } await wxFetch(true); },
    pomomin: (d) => { const o = top(), t = view.querySelector('#pmt'); o.min = +d.n; if (t) o.task = t.value; render(); },
    pomostart: () => {
      const o = top(), n = view.querySelector('#pmn'), t = view.querySelector('#pmt');
      const min = Math.max(1, Math.min(180, Math.round(+(n && n.value) || o.min || 25))), task = String((t && t.value) || '').trim().slice(0, 40);
      S.pomoMin = min; S.pomo = { start: Date.now(), end: Date.now() + min * 60000, min, task }; saveS(); focusShow();
    },
  });
  // 每分钟: 天气过期了就更新(页面在前台时), 顺便看今天的天气关心发了没有
  const lifeIv = win.setInterval(() => { try { if (doc.visibilityState !== 'hidden' && S.wCity && !focusOn()) { const w = wxNow(); if (!w || Date.now() - w.ts > 3600000) wxFetch(); else wxDaily(); } } catch (e) { /* */ } }, 60000);
  const remIv = win.setInterval(remCheck, 20000);
  setTimeout(remCheck, 4000);
  window.addEventListener('pagehide', () => { win.clearInterval(lifeIv); win.clearInterval(remIv); focusClose(); });
  setTimeout(() => { try { focusResume(); if (S.wCity) wxFetch(); } catch (e) { console.warn('[小手机] 天气/专注启动出错', e); } }, 1200);
  /* ---------- 更新报告 ---------- */
  const BUILD = +'50' || 0;
  // 有值得告诉玩家的更新时在最前面加一条(v 写当时的 build 号, 显示时用 ver() 换成 V1.0 这种); 弹窗只显示最新的一条;
  // 设置 → 本次更新 里: 最新一条展开, 之前的折叠(带小红点, 点开过就消失), 只保留最近 NEWS_KEEP 条;
  // 再早的只显示 s(20 字以内的一句话), 没写 s 的不显示 —— 一条快掉出最近 10 条时, 给它补一个 s 并可以删掉 items
  const NEWS_KEEP = 10;
  // 只是小修小补、不加条目的版本不会弹窗
  const NEWS = [
    { v: 50, date: '2026-12-28', items: [
      '微信/通讯录/发现/我的页面恢复了左上角返回箭头;另外新增手势:从手机屏幕左边缘往右滑 = 返回(iOS 那种滑动手势)——聊天里滑一下回到微信列表,再滑一下回到主屏,微信/通讯录/发现/我 滑一下直接回主屏。扫雷、俄罗斯方块、贪吃蛇和 2048 里不生效',
      '微信底部的"我"改成了仿微信的个人页:顶部显示我的头像、昵称和微信号,下面是 钱包 / 朋友圈 / 设置 入口(点顶部也能直接进设置)',
      '修复:我的头像在有些酒馆里显示不出来的问题(换了更稳的读取方式,找不到时还会试着从聊天记录里"我"的消息头像取)',
    ] },
    { v: 49, date: '2026-12-26', items: [
      '游戏里新增:俄罗斯方块、贪吃蛇、扫雷(不调用 API)。俄罗斯方块和贪吃蛇用屏幕按键、滑动或键盘方向键玩;扫雷可以切"插旗模式",电脑上右键也能插旗',
      '主屏图标可以自己换了:设置 → 外观与美化 → 主屏图标美化,点任意 App 图标,可以上传自己的图片,或者用 emoji / 1~2 个字加个背景色。改完主屏立刻生效,TA 的手机里同名的 App 也会跟着换',
      '设置界面重做成了 iOS 分组列表的样子:每个设置项一张圆角卡片,说明文字变成小标题,开关、输入框、按钮统一了样式',
      '通讯录来了(仿微信):微信底部变成了 微信 / 通讯录 / 发现 / 我 四个 tab。通讯录里有搜索、新的朋友、群聊、黑名单,下面按首字母 A–Z 分组列出联系人,右边有字母索引',
      '"新的朋友"仿微信重做了:点开一条申请进入"通过朋友验证"页,可以填备注、电话、标签、备忘、照片,点"完成"通过;也可以拒绝',
      'AI 识图改成跟着聊天用的 AI 接口和模型走,不再单独填识图接口:用的模型能看图(如 gpt-4o、gemini-2.5-flash、qwen-vl-max、glm-4v、claude 3.5 以上)就能识图,不能看图会提示失败,发图照旧手写描述',
      '电子书支持更多格式:除了 txt,现在还能导入 md、html、epub、docx(在浏览器里直接解出文字,章节、目录照常可用)',
      '修复:给 TA 的手机设了生成的壁纸后没有铺满全屏(只显示成一小块)的问题',
      '整体 UI 又向 iOS 靠拢了一些:字体、微信列表的行高和头像圆角、导航栏、底部分段条都调得更接近原生',
    ] },
    { v: 48, date: '2026-12-26', items: [
      '新功能 AI 识图:在聊天里点 ＋ → 图片 选好照片后,AI 先看图把内容写下来,预填在描述框里(可以改),再发给 TA —— TA 就知道照片里是什么了,能接着照片的内容回你;正文气泡模式下这段描述也会写进正文',
      '长按聊天里的图片(TA 发的或你发的)有"AI 识图";相册里看照片时也能点"AI 识图",结果会记在这张照片上',
      '识图用的是 OpenAI 兼容的 /chat/completions 接口,模型要支持看图(如 gpt-4o、gemini-2.5-flash、qwen-vl-max、glm-4v)。设置 → AI 接口、生图与语音 → AI 识图 里填接口地址、密钥、模型;留空会用"独立 API"里的配置',
      '默认开着"AI 识图";没配置识图接口时发图照旧手写描述,不会报错。识图会多调用一次 API,可以在设置里关掉',
    ] },
    { v: 47, date: '2026-12-16', items: [
      '修复:正文里把手机里聊过的话又写了一遍时,手机里会多出重复的消息;没写收件人时还可能记到别人聊天里。现在正文 AI 复述已有的消息不再重复记',
      '修复:引用消息时 emoji 被截成半个字符,个别接口会因此报 failed to read request body',
      '修复:点立即更新时,正在进行的那次回复不会在更新后把旧数据写回来',
    ] },
    { v: 46, date: '2026-12-15', items: [
      '正文里的语音 / 视频通话:电话里的每一句显示成一条通话气泡(和微信语音条一样穿插在正文中间,带一个小电话标记),打过来、挂断、未接是一行小字;开着语音时点一下气泡,会按说话人的音色读出来',
      '认的写法:【通话】【电话】【语音通话】【视频通话】开头的行,或者微信行里的 [来电] [打电话] [语音通话] [视频通话] [挂断] [未接] [拒接]',
      '小手机里只留一条通话记录(语音通话 / 未接来电),通话内容在正文里看',
    ] },
    { v: 45, date: '2026-12-15', items: [
      '生图可以和 柏宝绘(ST-BaiBai-Image,包括二创版 R3)联动:设置 → 生图 → 生图服务 选"柏宝绘联动",小手机里所有生图都交给柏宝绘来画,用的是你在柏宝绘里配好的后端、出图方案和画师串,这边不用再填 Key',
      '联动时生成的图可以同时存进柏宝绘的图库;小手机里没填"TA 的外貌"时,会用柏宝绘角色库里同名角色的外貌',
    ] },
    { v: 44, date: '2026-12-15', items: [
      '翻译不再额外调用 API:开着"外语消息带翻译"时,AI 写外语消息会顺手把译文附在后面(和 X 帖子一样),点"翻译"直接显示。不需要时把开关关掉,AI 就不写译文',
      '以前的消息、自己发的外语消息没有自带译文;想翻这些,可以在 设置 → 聊天模式 里另外打开"用 API 翻译"(默认关)',
    ] },
    { v: 43, date: '2026-12-15', items: [
      '以后更新不用刷新页面了:有新版本时会提示,到 设置 → 立即更新 点一下,小手机当场换成新版本(聊天和数据都在)。也可以随时点"检查更新"',
      '不会自己偷偷更新,什么时候换由你决定;正在生成回复时会让你等这条回完',
      '刷新页面的老办法照样能用',
    ] },
    { v: 42, date: '2026-12-15', items: [
      '外语消息可以翻译了:小手机里,外语气泡右下角有一个蓝色的"翻译",点一下译文出现在气泡下面;正文气泡直接点一下气泡。再点一下收起',
      '开关和"翻译成什么语言"在 设置 → 聊天与通知 → 聊天模式 里(默认开,默认翻成简体中文;每条翻译调用一次 API,翻过的会记住)',
      '正文里的微信群:群名由 AI 按剧情起,第一次出现时写清成员;我不在的群会收进"TA 的聊天"',
    ] },
    { v: 41, date: '2026-12-13', items: [
      '正文里的微信群消息会显示成一张群聊卡片(群名、人数、头像、名字、气泡,和真的微信群一样),并且直接进手机里的那个群;手机里没有这个群会自动建。写法:【群聊】发言人→群名:内容',
      '修复:群名比较长(比如带书名号的项目群)时,正文里的群消息不显示成气泡',
      '设置里新增"角色自主行为":TA 主动发微信、来电、发表情包、加好友、偷看手机、写日记、听歌搭话、到点提醒都收在这里,上面有一个总开关,关掉后里面的全部不生效',
      '新开关:TA 可以发表情包(关掉后 TA 不再发表情包)',
      '新开关:剧情里的角色可以主动加我微信(正文里新认识的人会发好友申请,在"新的朋友"里通过或拒绝)',
      'NovelAI 生图支持最新的 V5 模型(nai-diffusion-5-full 等),在 设置 → 生图 → 选择模型 里选;NovelAI 和 MiniMax 的模型名都可以手填,官方出了新型号直接填名字就能用',
    ] },
    { v: 40, date: '2026-12-12', items: [
      '语音多了一种接法:OpenAI 兼容接口(中转站 / 自建的语音服务)。设置 → AI 接口、生图与语音 → 语音服务商里选它,填接口地址、密钥、模型和音色就能朗读',
    ] },
    { v: 39, date: '2026-12-12', items: [
      '设置重新整理成 7 个大类:外观和自定义美化放在一起,人设 / 多人卡和日期时间放在一起,AI 接口、生图、语音放在一起,聊天模式和通知铃声放在一起;里面的选项一个没少',
      '去掉了"全部展开"',
    ] },
    { v: 38, date: '2026-12-11', items: [
      'TA 的手机 → 购物 换成了淘宝"我的订单"的样子:店铺、订单状态、商品图(点一下生成)、实付款;以前生成的记录不用重来',
      'TA 的手机相册点 ↻ 刷新时,已经画出来的照片会留着(新照片排在前面,最多留 20 张),不会白画;重新生成正当壁纸的那张照片时,壁纸跟着换成新图',
      '备注名现在到处都生效:通知、锁屏、群里的发言人、搜索、查找、正文气泡上的名字',
      '修复:给模拟器 / 世界卡指定主角色后,"TA 的聊天"标题里主角色的名字出现两次',
      'TA 购物记录里的外卖订单认得更准了',
    ] },
    { v: 35, date: '2026-12-11', items: [
      'TA 的手机相册可以出图了:设置 → 生图 填好接口后,点照片就能生成;打开"自动生成配图"的话,刷新相册会自动一张张画出来',
      'TA 的手机可以换壁纸:TA 相册里的照片、你自己相册里的图都能设成 TA 的壁纸;TA 拍到你的照片,有一半可能被 TA 自己设成壁纸',
      '设置 → 生图 新增"我的外貌"(所有角色卡通用):画到你的时候会带上。聊天 ＋ 里新增"拍照",写一句描述就生成一张你的照片发给 TA',
      '能出图的地方都能生图了:TA 在微信里发的 [图片](小手机里和正文气泡里都是点一下生成,开了自动生成配图会自己画)、TA 和别人的聊天、你发帖时的"AI 生成配图"、聊天里的外卖 / 购物卡片(点卡片上的小图)、TA 购物记录里的商品。设置 → 生图 里还能写"TA 的外貌"(每张角色卡各写各的),画到 TA 时前后一致',
      '购物换成了淘宝那样的两列瀑布流:有促销标签、优惠前价格、已售数量,点进去是商品详情页(发货、保障、划重点、评价),商品图也能生成',
    ] },
    { v: 33, date: '2026-12-11', items: [
      '版本号换了写法:从这一版起叫 V1.0,之后 V1.1、V1.2 … 到 V1.9 的下一版是 V2.0',
      '设置 → 本次更新 里,之前的更新收成一行一行的,没看过的带小红点,点一下展开详情,看过红点就消失;只保留最近 10 次更新',
    ] },
    { v: 32, date: '2026-12-11', items: [
      '模拟器 / 世界卡可以指定主角色了:卡名是"XX模拟器"时,聊天右上角 ··· → 改角色名,或在某个联系人的 ··· 里点"设为主角色"(会把 TA 的聊天记录和手机内容并进主聊天)。之后主聊天、TA 的手机、备忘录、提醒都用这个角色的名字。这类卡第一次打开微信时会主动问一次',
      '新增备注名:聊天右上角 ··· → 备注名,只改手机里显示的名字,不影响剧情',
      'TA 的手机换了新样子:先是 TA 的主屏,点图标进备忘录、照片、Safari、购物、朋友圈,备忘录和照片可以点开看',
      '修复:正文里的 [收款] / [退回] 被重 roll 掉后,那笔转账会变回待收款,记的账也撤回',
      '修复:以前写在正文里、被收进小红书的【微博】旧帖,现在会自动搬到微博',
    ] },
    { v: 31, date: '2026-12-11', items: [
      '悬浮球不碰它几秒后会自动变淡(贴在屏幕边上时更淡),不再挡正文;碰一下就恢复',
      '新增拉黑:聊天右上角 ··· → 拉黑;正文气泡里点对方的头像也能拉黑。拉黑后收不到对方的微信,正文里 TA 发来的气泡会显示"被拒收"',
      '被拉黑的人会不会重新来加你,由 TA 的人设决定:会的话,好友申请出现在 微信 → 新的朋友(正文气泡里是一张申请卡片),可以通过或拒绝;黑名单也在这里管理',
    ] },
    { v: 30, date: '2026-12-10', items: [
      '微博回来了:主屏新增微博,顶上是热搜榜(点 ↻ 刷新),点一条热搜能看这个词条下面大家在说什么;正文里写的【微博】也会收进这里。设置 → 社交平台 可以给微博写自定义提示词',
      '新增提醒事项:在 备忘录 或 日历 里点"＋ 新提醒",写上要做的事和时间;到点手机会响,TA 也会来提醒你(不想让 TA 提醒可以关掉)',
    ] },
    { v: 29, date: '2026-12-10', items: [
      '正文里的小红书 / X / 微博 / 朋友圈:帖子和它的评论合成一张卡片显示;评论进手机后挂在帖子下面,不再变成单独的帖子(旧楼层可以在 设置 → 数据与诊断 → 从正文重建)',
      '新增 设置 → 日期与时间:手机可以用现实时间,也可以给当前聊天设一个剧情里的日期时间(可以让时间停住),AI 也会知道"现在"是什么时候',
      '小红书、X 的帖子和评论区也会显示你给这个人设的头像',
    ] },
    { v: 28, date: '2026-12-09', items: [
      '修复:正文里 TA 和别人先后给你发消息时,前半段被收进"TA 的聊天"、你这边只剩后半段(已经错位的,可以在 设置 → 数据与诊断 → 从正文重建)',
      '头像统一:朋友圈、群聊里的发言人、"TA 的聊天"里的 NPC,都会用你在通讯录里给这个人设的头像;"TA 的聊天"里也能直接换头像',
      '主屏的朋友圈图标收进微信了(微信底部的"朋友圈"),新动态的红点显示在微信图标上',
      '可以自己写提示词:设置 → AI 接口 里的"自定义提示词 / 破限词";设置 → 社交平台 里小红书和 X 各有一个自定义提示词',
    ] },
    { v: 27, date: '2026-12-08', items: [
      '新 App「天气」:填上你所在的城市,主屏显示实时天气和未来几天;TA 也会知道你那边的冷暖,在聊天和剧情里提醒你加衣、带伞',
      '小手机模式下,TA 每天会主动发一次微信关心天气(天气 App 里可以关;每天多调用一次 API)',
      '新 App「专注」(番茄钟):开始后酒馆和小手机会被锁住,到时间才能继续用;刷新也会接着锁,实在要提前结束就长按"放弃"2 秒',
      '专注结束后 TA 会来说两句(可以关)',
    ] },
    { v: 25, date: '2026-12-08', items: [
      '正文气泡:重 roll、切换、编辑、删除楼层后,手机里的微信和朋友圈会跟着更新,不再留着上一次的内容',
      '数据更稳:每次保存都在本机留一份备份,酒馆重启没存上时自动恢复;手机空了还能按正文找回(设置 → 数据与诊断 → 从正文重建)',
      '朋友圈:新的在上、先发的在下;发圈和评论的人会记得之前发过什么;正文里可以写"评论人→发圈的人"给朋友圈留评论',
      '朋友圈 / 小红书 / X 新增「管理」:批量删帖、逐条删评论、清空点赞',
      'AI 不会再替你点赞、评论;关掉"允许 AI 替我发帖"后,正文里替你发的帖也不会进手机',
      '换头像可以自己裁剪:拖动、缩放选出要用的那一块',
      '正文里的位置卡片和微信里的样子统一了',
      '新增更新报告(就是这个):以后每次更新了什么都会在这里告诉你',
    ] },
    { v: 24, date: '2026-12-07', items: ['看大图更容易关闭:点任意位置、点 ✕ 或往下滑', '修复滑动后第一次点击无效'] },
    { v: 23, date: '2026-12-07', items: ['看大图改在手机屏幕内显示,不再超出小手机'] },
    { v: 22, date: '2026-12-07', s: '自定义美化(CSS)', items: ['自定义美化:可以填写 / 上传 CSS,下载模板,导出分享'] },
    { v: 21, date: '2026-12-07', s: '设置页毛玻璃风格', items: ['设置页统一为毛玻璃风格'] },
  ];
  let newsPending = false;
  /* 盖在手机屏幕上的卡片(不走 sheet: 切换聊天时 sheet 会被清掉)。all = 从设置里点进来, 连最近几版一起显示 */
  function showNews(all) {
    const old = root.getElementById('myphone-news'); if (old) old.remove();
    const mk = (tag, css, txt) => { const e = doc.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; return e; };
    const d = mk('div', 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:59;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)'); d.id = 'myphone-news';
    const card = mk('div', 'width:312px;max-height:78%;display:flex;flex-direction:column;border-radius:20px;background:rgba(252,252,253,.97);color:#1c1c1e;box-shadow:0 18px 50px rgba(0,0,0,.35);overflow:hidden;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif');
    const head = mk('div', 'padding:20px 20px 10px;text-align:center');
    head.appendChild(mk('div', 'display:inline-block;padding:2px 10px;border-radius:10px;background:#ff9500;color:#fff;font-size:11.5px;font-weight:600;letter-spacing:.5px', 'V' + ver(NEWS[0].v) + ' · ' + NEWS[0].date));
    head.appendChild(mk('div', 'margin-top:8px;font-size:18px;font-weight:700', WM + ' 更新了什么'));
    const body = mk('div', 'flex:1;min-height:0;overflow-y:auto;padding:2px 20px 6px;-webkit-overflow-scrolling:touch');
    const item = (box, t, cur) => { const r = mk('div', 'display:flex;gap:9px;padding:6px 0;font-size:13.5px;line-height:1.5'); r.appendChild(mk('i', 'flex:none;width:6px;height:6px;margin-top:8px;border-radius:50%;background:' + (cur ? '#ff9500' : '#c7c7cc'))); r.appendChild(mk('span', 'flex:1;min-width:0', t)); box.appendChild(r); };
    NEWS[0].items.forEach((t) => item(body, t, true));
    if (all) {
      // 之前的更新: 只留最近 NEWS_KEEP 版, 折叠成一行(没点开过的带小红点), 点一下展开; 更早的只剩一句话
      const read = S.newsRead || {};
      if (NEWS.length > 1) body.appendChild(mk('div', 'margin:14px 0 4px;font-size:12px;font-weight:600;color:#8e8e93', '之前的更新'));
      NEWS.slice(1, NEWS_KEEP).forEach((n) => {
        const h = mk('div', 'display:flex;align-items:center;gap:7px;padding:10px 0;border-top:.5px solid #e5e5ea;font-size:13.5px;font-weight:600;cursor:pointer');
        const dot = mk('i', 'flex:none;width:7px;height:7px;border-radius:50%;background:#ff3b30;visibility:' + (read[n.v] ? 'hidden' : 'visible'));
        const arr = mk('span', 'flex:none;color:#c7c7cc;font-size:16px;font-weight:400;transition:transform .15s', '›');
        h.appendChild(mk('span', 'flex:none', 'V' + ver(n.v))); h.appendChild(mk('span', 'flex:1;font-weight:400;font-size:12px;color:#8e8e93', n.date)); h.appendChild(dot); h.appendChild(arr);
        const box = mk('div', 'display:none;padding:0 0 6px');
        n.items.forEach((t) => item(box, t, false));
        h.dataset.nv = n.v;
        h.addEventListener('click', () => {
          const open = box.style.display === 'none'; box.style.display = open ? 'block' : 'none'; arr.style.transform = open ? 'rotate(90deg)' : '';
          if (open && !(S.newsRead || {})[n.v]) { dot.style.visibility = 'hidden'; S.newsRead = S.newsRead || {}; S.newsRead[n.v] = 1; Object.keys(S.newsRead).forEach((k) => { if (!NEWS.slice(1, NEWS_KEEP).some((x) => String(x.v) === k)) delete S.newsRead[k]; }); saveS(); }
        });
        body.appendChild(h); body.appendChild(box);
      });
      const older = NEWS.slice(NEWS_KEEP).filter((n) => n.s);
      if (older.length) { body.appendChild(mk('div', 'margin:12px 0 4px;padding-top:10px;border-top:.5px solid #e5e5ea;font-size:12px;font-weight:600;color:#8e8e93', '更早')); older.forEach((n) => body.appendChild(mk('div', 'padding:2px 0;font-size:12px;line-height:1.5;color:#8e8e93', 'V' + ver(n.v) + '  ' + String(n.s).slice(0, 20)))); }
    }
    const foot = mk('div', 'padding:10px 20px 16px;text-align:center');
    const ok = mk('a', 'display:block;padding:11px 0;border-radius:13px;background:#007aff;color:#fff;font-size:15.5px;font-weight:600;cursor:pointer', '知道了');
    foot.appendChild(ok);
    if (!all) foot.appendChild(mk('div', 'margin-top:8px;font-size:11.5px;color:#8e8e93', '以后可以在 设置 → 本次更新 里再看'));
    const close = () => { d.remove(); if ((S.seenBuild || 0) < BUILD) { S.seenBuild = BUILD; saveS(); } };
    ['pointerdown', 'pointerup', 'click', 'mousedown', 'touchstart'].forEach((ev) => d.addEventListener(ev, (e) => e.stopPropagation()));
    ok.addEventListener('click', close);
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
    card.appendChild(head); card.appendChild(body); card.appendChild(foot); d.appendChild(card); $('.scr').appendChild(d);
  }
  function newsCheck() { if (!newsPending || !shown) return; newsPending = false; showNews(false); }
  /* ---------- 不刷新页面更新 ----------
     发现仓库里有新版本时, 设置里出现"立即更新": 点了以后把当前这一份收掉(复用页面关闭时的清理: 定时器、监听、界面、正文气泡),
     再当场运行新代码。加载器不用改: 顺手把新代码写进加载器的缓存, 下次刷新也是新的 */
  const STAMP = 'c2f21f92fd';
  let upd = null, upBusy = false;
  const UP_REPO = 'anngibiera951-debug/yuyu-phone', UP_FILE = 'dist/phone.js';
  const UP_SRC = ['https://raw.githubusercontent.com/' + UP_REPO + '/main/' + UP_FILE].concat(['https://cdn.jsdelivr.net/', 'https://fastly.jsdelivr.net/', 'https://testingcf.jsdelivr.net/', 'https://cdn.jsdmirror.com/'].map((m) => m + 'gh/' + UP_REPO + '@main/' + UP_FILE));
  const upOk = (t) => typeof t === 'string' && t.length > 50000 && t.includes('myphone-host');
  const upBuild = (t) => { const m = /yuyu-build:(\d+)/.exec(String(t).slice(0, 800)); return m ? +m[1] : 0; };
  const upStamp = (t) => { const m = /yuyu-stamp:([0-9a-f]{6,})/.exec(String(t).slice(0, 800)); return m ? m[1] : ''; };
  async function upGet(u) {
    const ac = new win.AbortController(), tm = setTimeout(() => ac.abort(), 15000);
    try { const r = await win.fetch(u, { cache: 'no-cache', credentials: 'omit', signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } finally { clearTimeout(tm); }
  }
  // 返回: 1 = 有新版本, 0 = 已经是最新, -1 = 连不上
  async function upCheck() {
    if (upBusy) return 0; upBusy = true;
    try {
      let got = false;
      for (let i = 0; i < UP_SRC.length; i++) {
        let t = ''; try { t = await upGet(UP_SRC[i]); } catch (e) { continue; }
        if (!upOk(t)) continue;
        got = true;
        const b = upBuild(t), st = upStamp(t);
        // 版本号更大; 或者版本号一样但内容不同(悄悄修过的; 只信 GitHub 直连, 镜像可能还是旧内容)
        if (b > BUILD || (b === BUILD && i === 0 && st && st !== STAMP)) { upd = { code: t, b }; return 1; }
        if (b >= BUILD) return 0;   // 这个来源比本地还旧(镜像没跟上): 换下一个
      }
      return got ? 0 : -1;
    } finally { upBusy = false; }
  }
  const upSave = (code) => Promise.race([new Promise((res) => {
    try {
      const r = win.indexedDB.open('yuyu-phone-loader', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onerror = () => res(false);
      r.onsuccess = () => { try { const db = r.result, tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(code, 'code'); tx.oncomplete = () => { db.close(); res(true); }; tx.onerror = tx.onabort = () => { db.close(); res(false); }; } catch (e) { res(false); } };
    } catch (e) { res(false); }
  }), new Promise((res) => setTimeout(() => res(false), 3000))]);
  async function upApply() {
    if (!upd || dead) return;
    if (busy || Object.values(typing).some(Boolean) || doc.body.dataset.generating) return toast('正在生成回复,等这一条回完再更新');
    const code = upd.code, v = ver(upd.b);
    toast(WM + ' 正在更新到 V' + v + ' …');
    await upSave(code);
    dead = true;
    try { window.dispatchEvent(new Event('pagehide')); } catch (e) { console.warn('[小手机] 收尾出错', e); }
    try { const ca = fn('eventClearAll'); if (ca) ca(); } catch (e) { /* */ }
    try { const h = doc.getElementById(HOST_ID); if (h) h.remove(); } catch (e) { /* */ }
    try { (0, eval)(code + '\n//# sourceURL=yuyu-phone.js'); } catch (e) { console.error('[小手机] 更新失败', e); try { win.toastr && win.toastr.error('鱼鱼小手机更新失败,请刷新页面', '', { timeOut: 6000 }); } catch (e2) { /* */ } }
  }
  async function upGo() {
    if (upd) return upApply();
    toast('正在检查更新…');
    const r = await upCheck();
    if (dead) return;
    if (r === 1) { toast(`${WM} 有新版本 V${ver(upd.b)},再点一下"立即更新"`); if (shown) render(); }
    else toast(r < 0 ? '连不上代码仓库,稍后再试' : `已经是最新版本 V${ver(BUILD)}`);
  }
  // 自动检查: 启动半分钟后一次, 之后每小时一次(页面在后台时不查); 只提示, 不会自己更新
  const upAuto = async () => { if (dead || upd || doc.visibilityState === 'hidden' || win.location.protocol === 'file:') return; if ((await upCheck()) === 1 && !dead) { toast(`${WM} 有新版本 V${ver(upd.b)}:设置 → 立即更新(不用刷新页面)`); if (shown) render(); } };
  const upT = setTimeout(upAuto, 30000), upIv = setInterval(upAuto, 3600000);
  window.addEventListener('pagehide', () => { clearTimeout(upT); clearInterval(upIv); });
  /* ---------- 启动 ---------- */
  function boot() { pendMain = []; nosig = {}; loadD(); nav = [{ p: 'home' }]; panel = ''; sheet = null; layout(); render(); island(); syncInject(); scanInline(); afterLoad(); }
  /* 加载完以后: ① 本机备份比聊天文件里的新(上次没存上) → 恢复; ② 手机是空的但正文里有手机消息 → 按正文找回;
     ③ 平时 → 和正文对一遍账(清掉已经不存在/改过的楼层留下的内容) */
  async function afterLoad() {
    const dref = D, fresh = dFresh;
    const restored = await bakCheck();
    if (!restored && D !== dref) return;
    if (restored) { toast(WM + ' 已从本机备份恢复手机数据'); badge(); if (shown) render(); syncInject(); }
    const n = (ctx().chat || []).length; if (!n || !inlineOn() || !D) return;
    try {
      if (!restored && fresh && !dHas(D)) { const k = await rebuildAll(false, true); if (k) toast(`${WM} 已按正文找回 ${k} 条手机内容`); }
      else reconcile(true, true);
      fixFeedOrder(); fixV32();
    } catch (e) { console.warn('[小手机] 对账出错', e); }
  }
  const on0 = fn('eventOn'), on = on0 && ((n, f) => on0(n, (...a) => (dead ? undefined : f(...a))));
  try {
    if (on) {
      const gb = fn('getButtonEvent');
      if (gb) { on(gb('手机显隐切换'), () => toggle()); on(gb('手机位置重置'), () => { S.x = S.y = S.mx = S.my = S.bx = S.by = null; saveS(); ball.style.cssText = ''; if ((S.css || S.cssInline) && S.cssOn !== false) { S.cssOn = false; saveS(); applyCss(); toast('已暂时关闭自定义美化(设置 → 自定义美化里可以重新打开)'); } toggle(true); }); }
      const ev = window.tavern_events || win.tavern_events || API.tavern_events || {};
      on(ev.CHAT_CHANGED || 'chat_id_changed', () => { M.tog = null; setTimeout(boot, 300); });
      [ev.MESSAGE_RECEIVED || 'message_received', ev.MESSAGE_SENT || 'message_sent', ev.MESSAGE_EDITED || 'message_edited', ev.MESSAGE_UPDATED || 'message_updated'].forEach((n) => on(n, (id) => setTimeout(() => importInline(+id, { final: true }), 250)));
      // 切换 swipe / 重 roll: 新的一条可能还在生成, 不当成"已写完"
      on(ev.MESSAGE_SWIPED || 'message_swiped', (id) => setTimeout(() => importInline(+id), 250));
      // 删除楼层(包括"重新生成"时酒馆先删掉最后一楼): 参数是删除后的楼层数, 清掉这之后导入的手机内容
      on(ev.MESSAGE_DELETED || 'message_deleted', (len) => { const n = isNaN(+len) ? (ctx().chat || []).length : +len; if (D) purgeActs(n); if (purgeSrc((s) => s >= n)) afterPurge(); setTimeout(() => { try { reconcile(true, true); } catch (e) { /* */ } }, 300); });
      on(ev.MESSAGE_SENT || 'message_sent', () => { touch(); tryDiary(); });
      // 用户这一楼是手机消息(从小手机发到正文的, 或正文里写了"发微信:…")时, 给这一次生成补一句格式提示; 生成结束后撤掉
      on(ev.MESSAGE_SENT || 'message_sent', (id) => { const m = (ctx().chat || [])[+id], t = m ? String(m.mes || '') : ''; USERLINE.lastIndex = 0; LINE.lastIndex = 0; hintOn = !!(m && m.is_user && inlineOn() && ((lastSent && t.trim() === lastSent) || USERLINE.test(t) || LINE.test(t))); USERLINE.lastIndex = 0; LINE.lastIndex = 0; syncInject(); });
      on(ev.GENERATION_ENDED || 'generation_ended', () => { if (hintOn) { hintOn = false; syncInject(); } setTimeout(() => { try { reconcile(true); } catch (e) { /* */ } }, 400); });
      if (gb) on(gb('切换聊天模式'), () => { setMode(isMain() ? 'phone' : 'main'); toast(WM + ' 已切换到' + (isMain() ? '正文气泡模式' : '小手机模式')); });
      ['character_message_rendered', 'user_message_rendered', 'message_updated', 'message_swiped', 'generation_ended'].forEach((n) => on(n, kick));
      if (gb) on(gb('重新渲染正文气泡'), () => diag());
      if (gb) on(gb('小手机API开关'), () => { S.api = !S.api; saveS(); toast(WM + ' API 调用已' + (S.api ? '开启' : '关闭')); if (shown) render(); });
    }
  } catch (e) { console.warn('[小手机] 事件绑定失败', e); }
  const onResize = () => layout();
  win.addEventListener('resize', onResize); if (win.visualViewport) win.visualViewport.addEventListener('resize', onResize);
  let slimN = 0;
  const timer = setInterval(() => { if (++slimN % 6 === 2) slimD(); tick(); if (M.tog && top().p === 'player') { const e = view.querySelector('.togt'); if (e) e.textContent = `和 ${charName()} 一起听了 ${togMin()} 分钟`; } if (top().p === 'home' && shown && !sheet) { const h = view.querySelector('.wd h1'); if (h) h.textContent = hm(); } }, 15000);
  // 刷新/关闭页面前把还没写盘的数据立刻存掉(之前 400ms 防抖内刷新会丢, 比如刚生成的日程)
  const onUnload = () => { if (saveT) flushD(true); };
  win.addEventListener('beforeunload', onUnload);
  // 手机浏览器切到后台时不一定触发 beforeunload: 页面一隐藏就把没存的数据和设置写掉
  const onHide = () => { if (doc.visibilityState !== 'hidden') return; if (saveT) flushD(true); if (srvT) { clearTimeout(srvT); srvT = 0; pushS(); } };
  doc.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', () => { onUnload(); doc.removeEventListener('visibilitychange', onHide); win.clearInterval(idleIv); win.removeEventListener('beforeunload', onUnload); clearInterval(timer); win.removeEventListener('resize', onResize); if (win.visualViewport) win.visualViewport.removeEventListener('resize', onResize); if (M.audio) { M.audio.pause(); M.audio.removeAttribute('src'); } try { const un = fn('uninjectPrompts'); un && un(['myphone_sync', 'myphone_inline']); } catch (e) { /* */ } setInj('myphone_sync', ''); setInj('myphone_inline', ''); setInj('myphone_hint', ''); mo.disconnect(); win.clearTimeout(scanT); win.clearInterval(scanIv); stOff(); doc.removeEventListener('error', onImgErr, true); doc.removeEventListener('click', onVo); try { unInline(); } catch (e) { /* */ } istyle.remove(); ustyle2.remove(); host.remove(); });
  boot();
  console.log('✅ 鱼鱼小手机 V' + ver(BUILD) + ' (build 50) 已加载'); toast(WM + '已加载');
  // 更新报告: 老用户升级后弹一次(手机收起时先提示, 打开手机再弹); 第一次安装的不弹
  if ((S.seenBuild || 0) < NEWS[0].v) {
    if (lsS._ts || srvS) { newsPending = true; if (shown) setTimeout(newsCheck, 900); else toast(`${WM} 已更新到 V${ver(BUILD)},打开小手机看看更新了什么`); }
    else { S.seenBuild = BUILD; saveS(); }
  }
})();
