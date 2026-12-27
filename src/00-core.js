/* 鱼鱼小手机 · 酒馆助手脚本 · 作者:鱼鱼 · 原创,禁止抄袭、盗用署名与倒卖
   yuyu-build:51 yuyu-stamp:__STAMP__ (加载器靠这个数字判断新旧, 每次发布加 1)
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
  // 酒馆里"我的头像": 不同的酒馆版本/主题里 DOM 不太一样, 按顺序多找几个地方
  // 先看酒馆聊天里"我"的消息旁边显示的那个头像(就是酒馆里你看到的自己的头像), 再看酒馆的用户头像列表, 最后看酒馆上下文/设置里的头像文件名
  const userAvatar = () => {
    try {
      const pick = (el) => {
        if (!el) return '';
        const u = (el.currentSrc || el.getAttribute('src') || el.dataset.src || '').trim();
        if (u && !/^data:image\/gif;base64,R0lGODlhAQAB/i.test(u) && u !== 'about:blank') return u;   // 跳过 1x1 透明占位图
        let bg = (el.style && el.style.backgroundImage) || '';
        if (!bg || bg === 'none') { try { bg = win.getComputedStyle(el).backgroundImage || ''; } catch (e2) { bg = ''; } }
        const m = bg.match(/url\(["']?(.*?)["']?\)/); return m && m[1] ? m[1] : '';
      };
      const sels = ['#chat .mes[is_user="true"] .avatar img', '#chat .mes[is_user="true"] img.avatar', '#chat .mes[is_user="true"] .avatar',
        '#user_avatar_block .avatar-container.selected img', '#user_avatar_block .avatar-container.selected .avatar', '#user_avatar_block .selected img', '#user_avatar_block img.selected', '#user_avatar_block .avatar.selected'];
      for (const s of sels) { const u = pick(doc.querySelector(s)); if (u) return u; }
      const c = ctx() || {};
      const a = c.user_avatar || c.userAvatar || c.user_avatar_id || (c.powerUserSettings && c.powerUserSettings.default_persona) || (win.power_user && win.power_user.default_persona);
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

