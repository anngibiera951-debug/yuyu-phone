/* 鱼鱼小手机 · 酒馆助手脚本 · 作者:鱼鱼 · 原创,禁止抄袭、盗用署名与倒卖
   yuyu-build:18 (加载器靠这个数字判断新旧, 每次发布加 1)
   iOS 风格:微信(聊天/转账/位置/语音/表情包)、小红书、微博、X、音乐、查找(定位)、设置
   特点:手机自己向 AI 请求回复并做容错解析,不依赖正文格式,所以不会"掉格式"。 */
(function () {
  'use strict';
  const win = window.parent && window.parent !== window ? window.parent : window;
  const doc = win.document;
  const HOST_ID = 'myphone-host';
  const WM = String.fromCharCode(0x9c7c, 0x9c7c, 0x5c0f, 0x624b, 0x673a);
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
  const hm = (t) => { const d = new Date(t || Date.now()); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const toast = (m) => { try { win.toastr && win.toastr.info(m, '', { timeOut: 2500 }); } catch (e) { /* */ } };
  const ctx = () => { try { return win.SillyTavern.getContext(); } catch (e) { return {}; } };
  // 酒馆的群聊(多张角色卡在一个聊天里): 取当前群和成员
  const stGroup = () => { try { const c = ctx(); if (!c.groupId) return null; return (c.groups || []).find((g) => String(g.id) === String(c.groupId)) || null; } catch (e) { return null; } };
  const stChar = (name) => { try { return (ctx().characters || []).find((x) => x && x.name === name) || null; } catch (e) { return null; } };
  const thumb = (a) => (a ? `/thumbnail?type=avatar&file=${encodeURIComponent(a)}` : '');
  // 多人: 酒馆群聊的成员; 或设置里给当前这张"多人卡"写的角色名单
  const cast = () => { try { const g = stGroup(); if (g) { const cs = ctx().characters || []; return (g.members || []).map((a) => { const x = cs.find((y) => y && y.avatar === a); return x && x.name; }).filter(Boolean); } return (((S.cast || {})[charName()]) || []).slice(); } catch (e) { return []; } };
  const charName = () => { const g = stGroup(); if (g && g.name) return g.name; try { const f = fn('getCurrentCharacterName'); const n = f && f(); if (n) return n; } catch (e) { /* */ } return ctx().name2 || '对方'; };
  const userName = () => S.nick || ctx().name1 || '我';
  const charAvatar = () => { try { const c = ctx(); const a = c.characters && c.characters[c.characterId] && c.characters[c.characterId].avatar; return a ? `/thumbnail?type=avatar&file=${encodeURIComponent(a)}` : ''; } catch (e) { return ''; } };
  const userAvatar = () => { const i = doc.querySelector('#user_avatar_block .avatar-container.selected img'); return (i && i.getAttribute('src')) || ''; };

  /* ---------- 设置(全局, localStorage) ---------- */
  const SKEY = 'myphone_settings_v1';
  /* 多端同步: 设置同时存两份 —— 本机 localStorage(缓存, 也保存只属于这台设备的东西)和酒馆服务器的扩展设置(换设备也能读到)。
     启动时谁的时间戳新用谁的; 手机位置、缩放、小说书架只留本机 */
  const LOCALK = ['x', 'y', 'mx', 'my', 'bx', 'by', 'shown', 'zoom', 'books'];
  const lsS = (() => { try { return JSON.parse(win.localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { return {}; } })();
  const srvS = (() => { try { const e = ctx().extensionSettings; return (e && e.myphone) || null; } catch (e) { return null; } })();
  const srvPick = {};
  if (srvS && (srvS._ts || 0) >= (lsS._ts || 0)) Object.keys(srvS).forEach((k) => { if (LOCALK.includes(k)) return; if (srvS[k] === '' && typeof lsS[k] === 'string' && lsS[k].startsWith('data:')) return; srvPick[k] = srvS[k]; });
  const S = Object.assign({
    nick: '', ctxN: 20, histN: 30, usePreset: false, sync: true, apiUrl: '', apiKey: '', apiModel: '', cdn: 0, wall: '',
    x: null, y: null, shown: true, inline: true, charm: '🧸', charmOn: true, bead: '#f7b5c8', lock: true, favs: [], myStickers: [], books: [], api: true, toMain: false, cav: {}, chatBg: '', lockBg: '', server: 'netease',
    autoReply: true, xAdult: false, shopAdult: false, cmtNow: false, pyqCover: '', persona: {}, plans: {}, voices: {}, peekMe: false,
    imgUrl: '', imgKey: '', imgModel: '', imgSize: '1024x1024', imgStyle: '', imgAuto: false, imgProv: 'openai', naiKey: '', naiModel: 'nai-diffusion-4-5-full', naiSize: '832x1216', naiNeg: '', naiSteps: 28, naiScale: 5, naiSampler: 'k_euler_ancestral', tone: '', ring: '',
    ttsOn: false, ttsAuto: false, ttsHost: 'https://api.minimaxi.com', ttsKey: '', ttsGroup: '', ttsModel: 'speech-02-hd', ttsVoice: 'female-shaonv', ttsUserVoice: 'male-qn-qingse', ttsSpeed: 1, ttsProv: 'minimax', elKey: '', elHost: 'https://api.elevenlabs.io', elModel: 'eleven_multilingual_v2', elVoice: '', elUserVoice: '', elVoices: {}, inlineStrong: false, listenTalk: true, idleOn: false, idleMin: 30, shared: {}, sharedMin: {}, sound: true, vib: true, callIn: true, keyLocal: false,
    musicApi: ['https://api.qijieya.cn/meting/', 'https://metingapi.nanorocky.top/', 'https://api.i-meto.com/meting/api', 'https://api.injahow.cn/meting/', 'https://api.amarea.cn/meting/', 'https://api.moeyao.cn/meting/'],
  }, lsS, srvPick);
  // 打开"密钥只存本机"后, 这些键不会同步到酒馆服务器的 settings.json
  const KEYK = ['apiKey', 'imgKey', 'ttsKey', 'elKey', 'apiUrl', 'naiKey'];
  // 生图是否可用: NovelAI(可以直接用酒馆里保存的密钥)或填了 OpenAI 兼容接口
  const imgOn = () => S.imgProv === 'nai' || !!S.imgUrl;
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
    S._ts = Date.now();
    const put = () => win.localStorage.setItem(SKEY, JSON.stringify(S));
    try { put(); } catch (e) {
      try { win.localStorage.removeItem('myphone_code_v1'); put(); } catch (e2) {
        if (Date.now() - quotaT > 600000) { quotaT = Date.now(); toast('浏览器本机存储已满,小手机设置这次只存到了酒馆服务器。建议把上传的头像/壁纸/表情换成图床链接'); }
      }
    }
    clearTimeout(srvT); srvT = setTimeout(pushS, 600);
  };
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
  let dChat = '';
  function loadD() {
    let d = null;
    try { d = fn('getVariables')({ type: 'chat' }).myphone; } catch (e) { /* */ }
    D = Object.assign(blank(), d ? JSON.parse(JSON.stringify(d)) : {});
    if (!D.contacts.find((c) => c.id === 'main')) D.contacts.unshift({ id: 'main' });
    ensureCast();
    dChat = chatId();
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
  async function flushD() {
    clearTimeout(saveT); saveT = 0;
    if (!D || chatId() !== dChat) return;
    const snap = JSON.parse(JSON.stringify(D));
    try { await fn('updateVariablesWith')((v) => { v.myphone = snap; return v; }, { type: 'chat' }); } catch (e) { console.warn('[小手机] 保存失败', e); }
    try { const c = ctx(); if (typeof c.saveMetadataDebounced === 'function') c.saveMetadataDebounced(); else if (typeof c.saveMetadata === 'function') c.saveMetadata(); } catch (e) { /* */ }
    syncInject();
  }
  function saveD() { clearTimeout(saveT); saveT = setTimeout(flushD, 400); }
  const contact = (id) => D.contacts.find((c) => c.id === id) || D.contacts[0];
  const cname = (c) => (c.id === 'main' ? charName() : c.name);
  const cavatar = (c) => c.avatar || (c.id === 'main' ? (S.cav || {})[charName()] || charAvatar() : cast().includes(c.name) ? thumb((stChar(c.name) || {}).avatar) : '');
  const chatOf = (id) => D.chats[id] || (D.chats[id] = []);
  const bill = (title, amount) => { D.balance = +money(D.balance + amount); D.bills.unshift({ title, amount, ts: Date.now() }); D.bills.length = Math.min(D.bills.length, 60); };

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
  const personaExtra = () => (S.persona || {})[charName()] || scriptData().persona || '';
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
      if (D !== d0) throw CANCEL;   // 等回复的时候切了聊天/清空了数据: 结果作废, 不要写进新聊天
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
    const days = [D.days.length ? '〔纪念日〕' + D.days.map((d) => d.name + ' ' + d.date).join('; ') : '', (S.shared || {})[charName()] && S.shared[charName()].length ? `〔${userName()}和${charName()}的共享歌单〕` + S.shared[charName()].slice(0, 6).map((t) => '《' + t.name + '》' + (t.by === 'ta' ? `(${charName()}点的)` : '')).join('') : ''].filter(Boolean).join('\n');
    const body = parts.concat(S.sync ? days : '', peekMeText()).filter(Boolean);
    put('myphone_sync', 2, body.length ? `[${userName()}手机里的内容(微信记录等),这些事已经发生,剧情需与之保持一致]\n${body.join('\n\n')}` : '');
  }
  // 允许 TA 偷看我的手机时, 把备忘录和我发过的照片告诉正文的 AI(不额外调用 API, 随正文一起带上)
  const peekMeText = () => {
    if (!S.peekMe || !D) return '';
    const memos = (D.memos || []).slice(0, 8).map((x) => '- ' + x.text);
    const pics = [].concat(...Object.values(D.chats)).filter((m) => m.from === 'me' && m.type === 'image' && m.text).slice(-5).map((m) => '- ' + m.text);
    if (!memos.length && !pics.length) return '';
    return `〔${userName()}的手机(${charName()}有机会拿到或偷看时能看到这些;看不看、看到后怎么反应由人设决定,没看到之前不要当成已经知道)〕${memos.length ? '\n备忘录:\n' + memos.join('\n') : ''}${pics.length ? '\n相册里最近的照片:\n' + pics.join('\n') : ''}`;
  };
  // TA 的日程里, 此刻大概在做什么(给"主动找我"用, 不额外调用 API)
  // 日程: 单人卡一份(D.plan); 多人卡每个角色一份(D.plans[角色名])
  const planOf = (w) => (w ? (D.plans || {})[w] || (S.plans || {})[charName() + '/' + w] || [] : D.plan.length ? D.plan : (S.plans || {})[charName()] || []);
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
    const m = n.match(new RegExp('^(.{1,14}?)' + ARROW + '(.{0,14})$')) || n.match(/^(.{1,12}?)\s*对\s*(.{1,12})$/);
    return m ? [m[1].trim(), m[2].trim()] : [n, ''];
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
  const TAGS = '文字|表情|语音|转账|红包|位置|音乐|图片|收款|退回|外卖|购物|代付|引用|视频来电|来电';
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
      const [a, b, c3] = v.split(/[|｜]/).map((x) => (x || '').trim());
      const add = (x) => { x._t = m ? 1 : 0; out.push(x); };
      if (tag === '收款' || tag === '退回') add({ act: tag });
      else if (tag === '代付' && !a) add({ act: tag });
      else if (tag === '来电' || tag === '视频来电') { if (strict) add({ act: '来电', video: tag === '视频来电', text: v }); else add({ type: 'text', text: `[${tag}]${v ? ' ' + v : ''}` }); }
      else if (!v) return;
      else if (tag === '外卖' || tag === '购物' || tag === '代付') add({ type: 'order', name: a, price: Math.abs(parseFloat(String(b).replace(/[^\d.]/g, ''))) || 0, note: c3 || '', shop: tag === '外卖' ? '美团外卖' : '淘宝', emoji: tag === '外卖' ? '🥡' : '🛍️', kind: tag === '代付' ? 'ask' : 'gift', status: tag === '代付' ? 'pending' : 'done' });
      else if (tag === '表情') { const k = findStk(v); add(k ? { type: 'sticker', p: k.p, cap: v } : { type: 'text', text: `[${v}]` }); }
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
  async function reply(cid, idle, only) {
    if (!S.api || isMain()) return;
    if (typing[cid]) { typing[cid] = 2; return; }
    typing[cid] = 1; refreshChat(); island();
    const c = contact(cid), name = cname(c);
    try {
      const sys = `【手机微信模式】现在不是写小说。${userName()}正在用手机微信${c.group ? `在群聊「${name}」里聊天,群成员:${c.members.join('、')}` : `和「${name}」聊天`}${c.id !== 'main' && c.note ? `(设定:${c.note})` : ''}${!c.group && castNote(name) ? `(${castNote(name)})` : ''}。${c.group && stGroup() ? '群成员人设:\n' + c.members.map((n) => castNote(n).slice(0, 600)).filter(Boolean).join('\n') + '\n' : ''}你只扮演${c.group ? '这些群成员(可以多人发言、互相接话)' : `「${name}」`},结合人设、世界观和当前剧情回复微信。
输出规则:每行一条消息,${c.group ? '行首先写"发言人名字: "再写标签' : '行首必须带标签'},可用标签:
[文字] 内容
[表情] 表情含义(如:开心、哭、生气、抱抱、亲亲、爱你、无语、害羞、委屈、晚安、谢谢、疑问、震惊、好的、不要、饿、困、想你、撒娇、得意${S.myStickers.length ? '、' + S.myStickers.slice(0, 40).map((s) => s.cap).join('、') : ''})
[语音] 语音的文字内容
[图片] 对图片内容的描述
[转账] 金额|备注
[红包] 金额|祝福语
[位置] 地点名|详细地址
[音乐] 歌名|歌手
[外卖] 商品名|价格|备注 (给对方点外卖,对方会收到订单卡片) / [购物] 商品名|价格|备注 (给对方网购下单)${S.shopAdult ? '(双方都是成年人时,可以是情趣内衣、成人用品等暧昧的礼物)' : ''}
[代付] 商品名|价格 (请对方帮你付款) / 单独一行 [代付] 表示替对方付掉TA发来的代付请求
[引用] 被引用的那句原话|你的回复 (针对对方某一句话回复时用,偶尔用即可)
[收款](收下对方的转账) / [退回](退回对方的转账)${!c.group && S.callIn ? '\n[来电] 接通后说的第一句话 (直接给对方打语音电话;[视频来电] 是打视频。只有按人设和剧情此刻真的会打电话时才用,平时很少用;一次回复最多一个,放在最后一行)' : ''}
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
      const out = await ai(sys, `${sums ? `【更早的聊天摘要】\n${sums}\n\n` : ''}【微信聊天记录】\n${hist || '(暂无)'}\n\n${idle ? `${userName()}已经 ${idle} 分钟没有动静了。请以${actor}的身份主动给${userName()}发消息:按人设和当前关系找一个自然的理由(分享日常、看到的东西、问候、想念、追问之前的事等),不一定要提对方没说话;如果按人设TA绝不会主动找人,就发一条很短、很符合性格的消息。${pn ? `按TA的日程,此刻大概在:${pn}。` : ''}` : `请以${actor}的身份${hist ? '回复最新的消息' : '主动发来消息'}。${atHint}`}`);
      if (D !== dref) return;
      const msgs = c.group ? parseGroup(out, c) : parseReply(out, name, true);
      if (!msgs.length) throw new Error('AI 返回了空内容');
      for (const m of msgs) {
        if (m.quote) { const q = [...chatOf(cid)].reverse().find((x) => x.text && x.from !== 'sys' && (x.text.includes(m.quote.text) || m.quote.text.includes(x.text))); m.quote.who = q ? (q.from === 'me' ? userName() : q.who || name) : userName(); }
        await sleep(450 + Math.random() * 700);
        if (D !== dref) return;
        if (m.act === '来电') { if (!c.group && S.callIn) incoming(cid, m.video, m.text); continue; }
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
  function push(cid, m) { m.id = uid(); m.ts = Date.now(); chatOf(cid).push(m); const c = chatOf(cid); if (c.length > 300) { D.archive = D.archive || {}; D.archive[cid] = (D.archive[cid] || []).concat(c.splice(0, 50)); D.archive[cid] = D.archive[cid].slice(-500); } if (S.autoSum && c.length % 20 === 0) trySummary(cid); saveD(); return m; }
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
    weibo: { name: '微博' },   // 微博 App 已下线: 正文里写成【微博】的内容仍会渲染, 并归到小红书的信息流
    x: { name: 'X', style: 'X(推特)推文,简短随性,正文用英文写,带 #hashtag', n: 7 },
    pyq: { name: '朋友圈', style: '微信朋友圈:发布者只能是主角本人以及双方认识的熟人,author 用真实名字或备注名而不是网名;内容是生活动态、照片配文;点赞和评论的也都是熟人', n: 5 },
  };
  const feed = (app) => { if (app === 'weibo') app = 'xhs'; return D.feeds[app] || (D.feeds[app] = { posts: [] }); };
  const normCmt = (c) => ({ user: String(c.user || '网友'), text: String(c.text || ''), zh: String(c.zh || ''), to: String(c.to || '') });
  const normPost = (p) => ({ id: uid(), author: String(p.author || '匿名'), title: String(p.title || ''), content: String(p.content || p.text || ''), tags: Array.isArray(p.tags) ? p.tags.map(String).slice(0, 5) : [], emoji: String(p.emoji || '').slice(0, 4), likes: parseInt(p.likes, 10) || Math.floor(Math.random() * 900), likers: Array.isArray(p.likers) ? p.likers.map(String).slice(0, 12) : [], pic: String(p.pic || ''), img: String(p.img || ''), imgUrl: String(p.imgUrl || ''), comments: (Array.isArray(p.comments) ? p.comments : []).map(normCmt).filter((c) => c.text), zh: String(p.zh || ''), ts: Date.now() });
  // 用户发的帖子 / 用户的评论: 先挂起(wait), 下次刷新该平台时一并让 AI 回应
  const pendingOf = (f) => f.posts.filter((p) => p.wait || p.comments.some((c) => c.me && c.wait));
  let loading = '';
  async function withLoad(key, f) { if (loading) return; loading = key; render(); try { await f(); } catch (e) { if (e !== CANCEL) toast(e.message || String(e)); } loading = ''; render(); }
  const adultX = () => '这里的 X 以成人向内容为主(七成以上):福利姬/约拍账号、深夜发言、擦边自拍配文、性话题吐槽、评论区调情和开黄腔,可以直白。硬性要求:涉及的所有人物都必须是成年人,不得涉及未成年人或在校学生,设定里未成年的角色不得出现在这类帖子里';
  const genFeed = (app) => withLoad(app, async () => {
    const s = SOC[app], f = feed(app), pend = pendingOf(f).slice(0, 6), dref = D;
    const canImg = imgOn();
    const pendTxt = pend.map((p, i) => `#${i + 1} 作者:${p.author}${p.mine ? `(就是${userName()}本人)` : ''}\n正文:${p.content}\n已有评论:\n${p.comments.slice(-8).map((c) => `${c.user}${c.to ? ' 回复 ' + c.to : ''}: ${c.text}`).join('\n') || '(无)'}`).join('\n\n');
    const sys = `【社交平台模拟】现在不是写小说。请根据当前世界观、人设与剧情进展,生成「${s.name}」上 ${s.n} 条新帖子。发帖人可以是「${charName()}」(${app === 'pyq' ? '用本名' : '用符合其性格的网名'})、剧情中的其他角色或路人;风格:${s.style}${app === 'x' && S.xAdult ? ';' + adultX() : ''}。内容应与剧情世界相关,可以有人讨论最近发生的事。
${S.aiPost ? `其中可以有 0~1 条是${userName()}本人发的(author 写"${userName()}",内容符合${userName()}的人设和最近经历)。` : `不要替${userName()}发帖,author 不能是${userName()}。`}
${pend.length ? `另外,下面这些帖子里有${userName()}发的帖子或评论还没人回应,请在 replies 里给每个编号生成 2~4 条新评论或回复(回复${userName()}的评论时 to 写"${userName()}";「${charName()}」如果按人设会看到并在意,可以来${app === 'pyq' ? '点赞或' : ''}评论):\n${pendTxt}\n` : ''}只输出 JSON,不要任何其他文字。格式:{"posts":[帖子],"replies":[{"no":编号,${app === 'pyq' ? '"likers":["新来点赞的熟人名字"],' : ''}"comments":[评论]}]}
帖子 = {"author":"${app === 'pyq' ? '名字' : '网名'}","title":"标题${app === 'xhs' ? '' : '(可为空字符串)'}","content":"正文","tags":["话题"],"emoji":"一个代表配图的emoji","pic":"配图画面的中文描述(没有配图就写空字符串)"${canImg ? ',"img":"配图的英文生图提示词(画面、人物外貌、构图、光线)"' : ''},"likes":数字${app === 'pyq' ? ',"likers":["点赞的熟人名字"]' : ''},"comments":[评论](2~4条)}
评论 = {"user":"${app === 'pyq' ? '名字' : '网名'}","text":"内容","to":"被回复的人,可省略"${app === 'x' ? ',"zh":"中文翻译"' : ''}}${app === 'x' ? '\nX 的帖子和评论正文用英文写,帖子也多加一个字段 "zh":"中文翻译"' : ''}`;
    const j = await aiJSON(sys, `请生成${s.name}的最新内容。`);
    if (D !== dref) return;
    let posts = (Array.isArray(j) ? j : j.posts || []).map(normPost).filter((p) => p.content || p.title);
    // AI 替我发的帖: 允许时标成"我的"并注明代发(可删除); 不允许时即使模型硬写了也丢掉
    if (S.aiPost) posts.forEach((p) => { if (isMe(p.author)) { p.mine = true; p.ghost = true; p.author = userName(); } });
    else posts = posts.filter((p) => !isMe(p.author));
    (Array.isArray(j.replies) ? j.replies : []).forEach((r) => {
      const p = pend[(parseInt(r.no, 10) || 0) - 1]; if (!p) return;
      const cms = (Array.isArray(r.comments) ? r.comments : []).map(normCmt).filter((c) => c.text);
      const lks = app === 'pyq' && Array.isArray(r.likers) ? r.likers.map(String).filter((n) => n && !isMe(n) && !(p.likers || []).includes(n)) : [];
      cms.forEach((c) => p.comments.push(c)); p.likers = (p.likers || []).concat(lks).slice(0, 12);
      p.wait = false; p.comments.forEach((c) => { c.wait = false; });
      socNotice(app, p, cms, lks);
    });
    if (!posts.length && !pend.length) throw new Error('没有生成出帖子,请重试');
    f.posts = posts.concat(f.posts).slice(0, 40);
    saveD();
    if (canImg && S.imgAuto) setTimeout(async () => { for (const p of posts.slice(0, 3)) if (p.img || p.pic) await postImg(p); }, 50);
  });
  const genComments = (app, post, mine) => withLoad('c' + post.id, async () => {
    const sys = `【社交平台模拟】现在不是写小说。下面是「${SOC[app].name}」上的一条帖子及现有评论。${mine ? `${userName()}刚刚发表了评论:"${mine}"。请生成 1~3 条其他人对这条评论的回复或新的评论。` : `请生成 4~6 条评论${post.mine ? `,其中要有「${charName()}」发的评论(符合人设和与${userName()}的关系)` : ''}。`}评论要像真实的人,有不同态度。${app === 'x' && S.xAdult ? adultX() + '。' : ''}
只输出 JSON 数组,不要其他文字:[{"user":"网名","text":"评论","to":"被回复的人,可省略"${app === 'x' ? ',"zh":"中文翻译"' : ''}}]${app === 'x' ? '(评论用英文写)' : ''}`;
    const j = await aiJSON(sys, `帖子作者:${post.author}\n${post.title ? '标题:' + post.title + '\n' : ''}正文:${post.content}\n现有评论:\n${post.comments.map((c) => c.user + (c.to ? ' 回复 ' + c.to : '') + ': ' + c.text).join('\n') || '(无)'}`);
    const cms = (Array.isArray(j) ? j : j.comments || []).filter((c) => c && c.text).map(normCmt);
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
  async function uploadData(data) {
    try {
      const ext = ((data.match(/^data:image\/(\w+)/) || [])[1] || 'png').replace('jpeg', 'jpg');
      const r = await win.fetch('/api/files/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ name: `myphone_${Date.now()}.${ext}`, data: data.split(',')[1] }) });
      const j = r.ok ? await r.json() : null;
      if (j && j.path) { const p = String(j.path).replace(/\\/g, '/'); const ok = await new Promise((res) => { const t = new win.Image(); t.onload = () => res(true); t.onerror = () => res(false); t.src = p; }); if (ok) return p; }
    } catch (e) { /* 传不上去就直接用原数据 */ }
    return data;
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
      if (name.toLowerCase().endsWith(ext)) {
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
  const NAIM = ['nai-diffusion-4-5-full', 'nai-diffusion-4-5-curated', 'nai-diffusion-4-full', 'nai-diffusion-4-curated-preview', 'nai-diffusion-3', 'nai-diffusion-furry-3'];
  async function genNai(prompt) {
    const [w, h] = String(S.naiSize || '832x1216').split(/[x×*]/i).map((x) => parseInt(x, 10) || 0);
    const o = {
      prompt: (S.imgStyle ? S.imgStyle + ', ' : '') + prompt, model: S.naiModel || NAIM[0],
      // 负面提示词末尾固定带上排除未成年形象的词, 不随设置改变
      negative_prompt: (String(S.naiNeg || '').trim() || 'lowres, bad anatomy, bad hands, worst quality, jpeg artifacts, blurry, text, watermark') + ', child, loli, shota',
      width: w || 832, height: h || 1216, scale: +S.naiScale || 5, steps: Math.max(1, Math.min(50, Math.round(+S.naiSteps) || 28)), sampler: S.naiSampler || 'k_euler_ancestral', scheduler: 'karras', seed: Math.floor(Math.random() * 4294967295),
    };
    const key = String(S.naiKey || '').trim();
    if (!key) {
      const r = await win.fetch('/api/novelai/generate-image', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(o) });
      if (!r.ok) throw new Error(r.status === 400 ? '酒馆里没有保存 NovelAI 密钥:在设置 → 生图里填 Token,或先在酒馆的 API 连接里连一次 NovelAI' : `NovelAI 生图失败(${r.status}),具体原因看酒馆后台窗口`);
      const b64 = (await r.text()).trim();
      if (b64.length < 80) throw new Error('NovelAI 没有返回图片');
      return uploadData('data:image/png;base64,' + b64);
    }
    const body = { action: 'generate', input: o.prompt, model: o.model, parameters: {
      params_version: 3, prefer_brownian: true, negative_prompt: o.negative_prompt, height: o.height, width: o.width, scale: o.scale, seed: o.seed, sampler: o.sampler, noise_schedule: o.scheduler, steps: o.steps, n_samples: 1,
      ucPreset: 0, qualityToggle: false, add_original_image: false, controlnet_strength: 1, deliberate_euler_ancestral_bug: false, dynamic_thresholding: false, legacy: false, legacy_v3_extend: false, sm: false, sm_dyn: false, uncond_scale: 1, skip_cfg_above_sigma: null,
      use_coords: false, characterPrompts: [], reference_image_multiple: [], reference_information_extracted_multiple: [], reference_strength_multiple: [],
      v4_negative_prompt: { caption: { base_caption: o.negative_prompt, char_captions: [] } },
      v4_prompt: { caption: { base_caption: o.prompt, char_captions: [] }, use_coords: false, use_order: true },
    } };
    const r = await xfetch('https://image.novelai.net/ai/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`NovelAI 生图失败 ${r.status}${r.status === 401 ? '(Token 不对或已失效)' : r.status === 402 ? '(需要订阅或点数不足)' : ''} ${(await r.text().catch(() => '')).slice(0, 120)}`);
    const png = await unzipFirst(await r.arrayBuffer(), '.png');
    const data = await new Promise((res, rej) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(new win.Blob([png], { type: 'image/png' })); });
    return uploadData(data);
  }
  async function genImage(prompt) {
    if (S.imgProv === 'nai') return genNai(prompt);
    if (!S.imgUrl) throw new Error('先在设置里填生图接口');
    let url = S.imgUrl.trim().replace(/\/+$/, '');
    if (!/\/images\/generations$/.test(url)) url += (/\/v\d+$/.test(url) ? '' : '/v1') + '/images/generations';
    const r = await win.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.imgKey }, body: JSON.stringify({ model: S.imgModel || 'dall-e-3', prompt: (S.imgStyle ? S.imgStyle + ', ' : '') + prompt, n: 1, size: S.imgSize || '1024x1024' }) });
    if (!r.ok) throw new Error(`生图失败 ${r.status} ${(await r.text()).slice(0, 120)}`);
    const d = ((await r.json()).data || [])[0] || {};
    if (d.b64_json) return uploadData('data:image/png;base64,' + d.b64_json);
    if (d.url) { try { const b = await (await win.fetch(d.url)).blob(); const data = await new Promise((res) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); return uploadData(data); } catch (e) { return d.url; } }
    throw new Error('生图接口没有返回图片');
  }
  const imgBusy = new Set();
  async function postImg(p) {
    if (imgBusy.has(p.id)) return;
    imgBusy.add(p.id); render();
    try { p.imgUrl = await genImage(p.img || p.pic || p.content); saveD(); } catch (e) { toast(e.message || String(e)); }
    imgBusy.delete(p.id); render();
  }

  /* ---------- 语音(MiniMax / ElevenLabs) ---------- */
  const ttsCache = new Map();
  let ttsAudio = null;
  const isEl = () => S.ttsProv === 'eleven';
  async function tts(text, name) {
    const el = isEl();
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
    } catch (e) { toast(e.message || String(e)); }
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
    if (M.tog) { const pk = M.tog.pick; M.tog.pick = null; M.tog.songs.push(t.name); M.tog.say = ''; addShared(t, pk != null ? 'ta' : 'me', pk || ''); if (S.listenTalk) setTimeout(() => { if (M.cur === t && M.tog && !M.tog.say) togTalk(); }, 12000); }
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
  const sharedList = () => { S.shared = S.shared || {}; return S.shared[charName()] || (S.shared[charName()] = []); };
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
    render(); if (M.cur && S.listenTalk) togTalk();
  }
  function togEnd() {
    if (!M.tog) return;
    const songs = [...new Set(M.tog.songs)].slice(-8);
    push('main', { from: 'sys', type: 'text', text: `${userName()}和${charName()}一起听了 ${togMin()} 分钟歌${songs.length ? ':' + songs.map((s) => '《' + s + '》').join('') : ''}` });
    S.sharedMin = S.sharedMin || {}; S.sharedMin[charName()] = (S.sharedMin[charName()] || 0) + togMin(); saveS();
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
  root.innerHTML = `<style>:host{all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:30000;font-family:-apple-system,"SF Pro Text","PingFang SC","Helvetica Neue","Microsoft YaHei",sans-serif}*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}a{cursor:pointer;text-decoration:none;color:inherit}input,textarea,select,button{font:inherit;color:#000;outline:none}.ball{position:fixed;right:14px;bottom:120px;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;touch-action:none}.ball em,.ic em,.row small em{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff3b30;color:#fff;font:600 11px/18px sans-serif;text-align:center}.phone{position:fixed;width:390px;height:800px;transform-origin:0 0;border-radius:54px;background:#111;padding:10px;box-shadow:0 0 0 2px #3a3a3c,0 24px 60px rgba(0,0,0,.5)}.scr{position:relative;width:100%;height:100%;border-radius:44px;overflow:hidden;background:linear-gradient(160deg,#2b5876,#4e4376 55%,#f7797d);background-size:cover;background-position:center;color:#000;font-size:15px;display:flex;flex-direction:column}.sb{height:48px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 28px;font-weight:600;font-size:15px;cursor:grab;touch-action:none;position:relative;z-index:5;user-select:none}.scr.dark .sb{color:#fff}.scr:not(.dark) .sb{background:var(--nbg,#f7f7f7)}.si{font-size:10px;letter-spacing:-1px;display:flex;align-items:center;gap:4px}.si u{display:inline-block;width:24px;height:11px;border:1.5px solid currentColor;border-radius:4px;position:relative;opacity:.9}.si u:before{content:"";position:absolute;inset:1.5px;right:5px;background:currentColor;border-radius:1.5px}.isl{position:absolute;left:50%;top:10px;transform:translateX(-50%);height:30px;min-width:110px;max-width:200px;border-radius:16px;background:#000;color:#fff;display:flex;align-items:center;gap:6px;padding:0 12px;font-size:11px;font-weight:500;transition:min-width .3s}.isl span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.isl i{display:none;width:12px;height:12px;border-radius:50%;background:conic-gradient(#ff2d55,#ff9f0a,#ff2d55);animation:spin 2s linear infinite;flex:none}.isl.on{min-width:170px}.isl.on i{display:block}.view{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}.hi{position:absolute;left:50%;bottom:7px;transform:translateX(-50%);width:134px;height:5px;border-radius:3px;background:#000;opacity:.85;cursor:pointer;z-index:9}.scr.dark .hi{background:#fff}.hi:after{content:"";position:absolute;inset:-12px -30px}@keyframes spin{to{transform:rotate(360deg)}}@keyframes pop{from{transform:scale(.86);opacity:0}to{transform:none;opacity:1}}/* 主屏 */.home{flex:1;display:flex;flex-direction:column;padding:10px 22px 26px;color:#fff}.wd{text-align:center;padding:34px 0 40px;text-shadow:0 2px 10px rgba(0,0,0,.25)}.wd h1{font-size:76px;font-weight:300;letter-spacing:-2px;line-height:1}.wd p{margin-top:6px;font-size:17px;font-weight:500}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px 12px;flex:1;align-content:start}.ic{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;cursor:pointer;position:relative}.ic i{position:relative;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:30px;color:#fff;transition:transform .15s}.ic:active i{transform:scale(.9)}.i-find{font-size:38px!important}.i-wal{font-weight:700}.dock{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:14px 10px;border-radius:32px;background:rgba(255,255,255,.25);backdrop-filter:blur(20px);margin-bottom:6px}/* 通用应用 */.app{flex:1;min-height:0;display:flex;flex-direction:column;background:var(--bg,#f2f2f7);animation:pop .22s ease;position:relative;--nbg:#f7f7f7}.nb{flex:none;height:44px;display:grid;grid-template-columns:70px 1fr 70px;align-items:center;background:var(--nbg);border-bottom:.5px solid rgba(0,0,0,.12);padding:0 10px}.nb b{text-align:center;font-size:17px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.nb a{font-size:30px;line-height:1;color:#007aff;font-weight:300}.nb span{text-align:right}.nb span a{font-size:20px}.nb a.pub{font-size:14px;font-weight:600;background:#007aff;color:#fff;padding:5px 12px;border-radius:14px}.spin{display:inline-block;animation:spin 1s linear infinite}.body{flex:1;min-height:0;overflow-y:auto;padding-bottom:24px;scrollbar-width:none}.body::-webkit-scrollbar{display:none}.row{display:flex;background:#fff;border-bottom:.5px solid #e5e5ea;cursor:pointer}.row>div{flex:1;min-width:0}.row b{font-weight:500;font-size:16px}.row p{color:#8e8e93;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.row small{color:#8e8e93;font-size:12px;position:relative;flex:none}.row small.in{color:#f5a623;font-size:16px;font-weight:600}.av{position:relative;flex:none;width:44px;height:44px;border-radius:8px;overflow:hidden;background:linear-gradient(135deg,#a1c4fd,#7f9cf5);display:inline-flex;align-items:center;justify-content:center;color:#fff}.av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}.av b{font-size:18px;font-weight:600;color:#fff}.av.xs{width:22px;height:22px;border-radius:50%;margin-right:5px;vertical-align:middle}.av.xs b{font-size:11px}.emp{text-align:center;color:#8e8e93;padding:40px 20px;font-size:14px}h4{font-size:13px;color:#6d6d72;font-weight:400}.tab{flex:none;display:flex;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12);padding:6px 0 22px}.tab a{flex:1;text-align:center;font-size:11px;color:#8e8e93;line-height:1.5}.tab a.on{color:#07c160}.form{padding:8px 16px 30px}.form label{display:block;font-size:13px;color:#6d6d72;margin-top:12px}.form input:not([type=checkbox]),.form textarea,.form select{display:block;width:100%;margin-top:5px;padding:10px 12px;border:0;border-radius:10px;background:#fff;font-size:15px;resize:none}.form h4{padding:20px 0 0}.form button{width:100%;margin-top:22px;padding:12px;border:0;border-radius:12px;background:#07c160;color:#fff;font-size:16px;font-weight:600;cursor:pointer}.form button.danger{background:#fff;color:#ff3b30}.tg{display:flex!important;align-items:center;justify-content:space-between;background:#fff;padding:11px 12px;border-radius:10px;color:#000!important;font-size:15px!important;gap:10px}.tg input{display:none}.tg i{flex:none;width:50px;height:30px;border-radius:15px;background:#e9e9ea;position:relative;transition:.2s}.tg i:after{content:"";position:absolute;left:2px;top:2px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.2);transition:.2s}.tg input:checked+i{background:#34c759}.tg input:checked+i:after{left:22px}/* 微信聊天 */.chat{--bg:#ededed;--nbg:#ededed}.msgs{padding:10px 12px 14px}.msg{display:flex;gap:9px;margin:9px 0;align-items:flex-start}.msg.me{flex-direction:row-reverse}.msg .av{width:38px;height:38px;border-radius:6px}.bb{max-width:70%;padding:9px 12px;border-radius:8px;background:#fff;font-size:16px;line-height:1.4;word-break:break-word;white-space:pre-wrap}.me .bb{background:var(--bubble-me,#95ec69)}.vo{cursor:pointer;min-width:80px}.vo p{margin-top:6px;padding-top:6px;border-top:.5px solid rgba(0,0,0,.1);font-size:14px;color:#333}.sysm{text-align:center;color:#8e8e93;font-size:12px;margin:10px 30px}.stk{max-width:130px;max-height:130px;border-radius:6px;min-width:40px;min-height:40px}.tf{width:220px;border-radius:8px;background:#fa9d3b;color:#fff;cursor:pointer}.tf>div{display:flex;align-items:center;gap:10px;padding:12px}.tf i{width:36px;height:36px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:18px;flex:none}.tf b{display:block;font-size:17px;font-weight:500}.tf small{font-size:12px;opacity:.9}.tf p{font-size:11px;padding:4px 12px;border-top:.5px solid rgba(255,255,255,.3);opacity:.85}.tf.received,.tf.refunded{background:#fbd5a8}.lc{width:220px;border-radius:8px;background:#fff;overflow:hidden}.lc b{display:block;padding:9px 11px 0;font-weight:500;font-size:15px}.lc small{display:block;padding:2px 11px 8px;color:#8e8e93;font-size:12px}.im{text-align:center}.im p{margin-top:6px;line-height:1.4}.ms{display:flex;align-items:center;gap:10px;width:210px;padding:10px;border-radius:8px;background:#fff;cursor:pointer}.ms i{width:40px;height:40px;border-radius:6px;background:linear-gradient(#fb5c74,#fa233b);color:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px;flex:none}.ms b{display:block;font-weight:500;font-size:14px}.ms small{color:#8e8e93;font-size:12px}.inp{flex:none;display:flex;align-items:center;gap:8px;padding:8px 10px 26px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12)}.inp input{flex:1;min-width:0;height:38px;border:0;border-radius:8px;background:#fff;padding:0 10px;font-size:16px}.inp a{font-size:27px;line-height:1;color:#333}.inp a.snd{font-size:14px;background:#07c160;color:#fff;padding:9px 12px;border-radius:8px;font-weight:500}.pn{flex:none;height:250px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.1);margin-top:-18px;padding-bottom:20px}.plus{display:grid;grid-template-columns:repeat(4,1fr);align-content:start}.plus a{text-align:center}.plus i{display:flex;margin:0 auto 6px;background:#fff;align-items:center;justify-content:center;font-style:normal;font-size:26px}.stkp{display:flex;flex-direction:column}.stab{flex:none;display:flex;gap:6px;overflow-x:scroll;padding:8px 10px;scrollbar-width:thin;align-items:center}.stab input{flex:none;width:76px;height:28px;border:0;border-radius:14px;padding:0 10px;font-size:12px;background:#fff}.stab a{flex:none;font-size:12px;padding:5px 10px;border-radius:14px;background:#e9e9eb;color:#555;white-space:nowrap}.stab a.on{background:#07c160;color:#fff}.sgrid{flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:4px 10px 10px;align-content:start;scrollbar-width:none}.sgrid a{border-radius:8px;background:#fff;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:12px;color:#888;text-align:center}.sth{width:100%;height:100%;object-fit:contain}/* 弹层 */.mask{position:absolute;inset:0;background:rgba(0,0,0,.4);z-index:20}.sheet{position:absolute;left:28px;right:28px;top:26%;z-index:21;background:rgba(250,250,250,.97);border-radius:14px;padding:18px 16px 0;text-align:center;animation:pop .18s}.sheet h3{font-size:16px;margin-bottom:12px}.sheet input{display:block;width:100%;margin-bottom:9px;padding:9px 11px;border:.5px solid #ccc;border-radius:8px;font-size:15px;background:#fff}.sheet div{display:flex;margin:8px -16px 0;border-top:.5px solid #ccc}.sheet div a{flex:1;color:#007aff}.sheet div a.ok{font-weight:600;border-left:.5px solid #ccc}/* 钱包 */.card{margin:14px 16px;padding:22px 20px;border-radius:16px;background:#fff}.wal .card{background:linear-gradient(135deg,#2aae67,#07c160);color:#fff}.card h2{font-size:38px;font-weight:600;margin-top:6px}.card h3{font-size:19px;margin-bottom:6px}.card p{color:#555;font-size:14px;margin-top:3px}.card small{display:block;color:#8e8e93;margin-top:8px;font-size:12px}/* 社交 */.soc{--bg:#fff;--nbg:#fff}.soc u{color:#3478f6;text-decoration:none}.fab{position:absolute;right:18px;bottom:44px;width:52px;height:52px;border-radius:50%;background:#ff2442;color:#fff;font-size:28px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.25);z-index:3}.xhs .nb b{color:#ff2442}.xhs{--bg:#f5f5f5}.wf{column-count:2;column-gap:6px;padding:6px}.xc{break-inside:avoid;background:#fff;border-radius:8px;overflow:hidden;margin-bottom:6px;cursor:pointer}.cv{aspect-ratio:3/4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center}.xc:nth-child(3n) .cv{aspect-ratio:1}.cv i{font-style:normal;font-size:46px}.cv p{font-size:14px;font-weight:700;color:rgba(0,0,0,.72);line-height:1.35}.cv.big{aspect-ratio:4/3}.cv.big i{font-size:90px}.xc>b{display:block;padding:8px 9px 4px;font-size:13px;font-weight:500;line-height:1.35}.xc small{display:flex;align-items:center;padding:0 9px 9px;font-size:11px;color:#777}.xc small span{margin-left:auto}.tw{display:flex;gap:10px;padding:12px 14px;border-bottom:.5px solid #e6e6e6;cursor:pointer}.tw .av{border-radius:50%;width:42px;height:42px}.tw>div{flex:1;min-width:0}.tw small{color:#8e8e93;font-size:12px}.tw p,.pc p{margin-top:5px;font-size:15px;line-height:1.5;white-space:pre-wrap;word-break:break-word}.ops{display:flex;margin-top:10px;color:#8e8e93;font-size:13px}.ops span{cursor:pointer}.ops .lk{color:#ff2442}.x{--bg:#000;--nbg:#000;color:#e7e9ea}.x .nb{border-color:#2f3336}.x .nb b{color:#fff;font-size:22px}.x .tw{border-color:#2f3336}.x u{color:#1d9bf0}.x .fab{background:#1d9bf0}.x .inp{background:#000;border-color:#2f3336}.x .inp input{background:#202327;color:#fff}.x .inp a.snd{background:#1d9bf0}.x .cm{border-color:#2f3336}.x .form input,.x .form textarea{background:#16181c!important;color:#fff}.x .nb a{color:#1d9bf0}.x h4{color:#71767b}.pc{padding:14px 16px;border-bottom:8px solid rgba(128,128,128,.12)}.pc h3{font-size:18px}.cm{display:flex;gap:6px;padding:10px 16px;border-bottom:.5px solid #eee}.cm>div{flex:1}.cm b{font-size:13px;color:#8e8e93;font-weight:400}.cm p{font-size:14.5px;margin-top:2px;line-height:1.45}.det .inp a.snd{background:#ff2442}/* 查找 */.map{position:relative;height:290px;background:#e8ead8;background-image:linear-gradient(90deg,transparent 46%,#fff 46%,#fff 54%,transparent 54%),linear-gradient(0deg,transparent 30%,#fff 30%,#fff 36%,transparent 36%),linear-gradient(35deg,transparent 60%,#f9e79f 60%,#f9e79f 64%,transparent 64%),radial-gradient(circle at 20% 75%,#bfe3b4 0 18%,transparent 19%),radial-gradient(circle at 82% 22%,#a9d3f5 0 22%,transparent 23%);overflow:hidden}.map.sm{height:86px;display:flex;align-items:center;justify-content:center}.map.sm i{font-style:normal;font-size:26px}.pin{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2;padding:3px;background:#fff;border-radius:50%;box-shadow:0 3px 10px rgba(0,0,0,.3)}.pin .av{border-radius:50%}.pulse{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px;border-radius:50%;background:rgba(0,122,255,.35);animation:pulse 2s infinite}@keyframes pulse{to{transform:scale(3.2);opacity:0}}.ppl{display:flex;overflow-x:auto}.ppl a{flex:none;border-radius:16px;background:#fff;font-size:13px}.ppl a.on{background:#007aff;color:#fff}/* 音乐 */.mus{--bg:#fff;--nbg:#fff}.mus .nb b{color:#fa233b}.srch{display:flex;gap:8px;padding:10px 14px;align-items:center}.srch input{flex:1;min-width:0;height:36px;border:0;border-radius:10px;background:#eeeef0;padding:0 12px}.srch a{flex:none;font-size:13px;color:#fa233b;font-weight:500}.mus .row{border:0;padding:8px 16px}.mus .no{width:22px;text-align:center;color:#8e8e93;font-style:normal;font-size:13px}.mus .row small{font-size:20px;color:#fa233b;padding:4px}.mini{flex:none;display:flex;align-items:center;gap:10px;margin:0 10px 26px;padding:8px 12px;border-radius:14px;background:rgba(240,240,242,.96);box-shadow:0 4px 16px rgba(0,0,0,.15);cursor:pointer}.mini>div{flex:1;min-width:0}.mini b{font-size:14px;font-weight:500;display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.mini p{font-size:12px;color:#8e8e93}.mini a{font-size:20px;padding:4px 8px}.cvr{position:relative;flex:none;width:42px;height:42px;border-radius:8px;background:linear-gradient(135deg,#fb5c74,#7f53ac);overflow:hidden;display:flex;align-items:center;justify-content:center;color:#fff}.cvr img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.ply{--bg:linear-gradient(#5b3a5e,#1c1c1e);--nbg:transparent;color:#fff;text-align:center}.ply .nb{border:0}.ply .nb a{color:#fff}.ply .body{padding:10px 30px 30px}.ply h3{font-size:21px}.ply .body>p{opacity:.7;margin-top:4px}.lyr{height:84px;margin:16px 0 10px;display:flex;flex-direction:column;justify-content:center;gap:5px}.lyr p{font-size:13px;opacity:.45;min-height:18px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.lyr p.on{font-size:16px;opacity:1;font-weight:600}.pg{height:14px;padding:5px 0;cursor:pointer;background:rgba(255,255,255,.25);background-clip:content-box;border-radius:7px}.pg i{display:block;height:100%;width:0;background:#fff;border-radius:2px}.ctl{display:flex;justify-content:space-between;align-items:center;margin-top:22px;font-size:26px}.ctl .pp{font-size:40px;width:60px}.isl{justify-content:center;cursor:pointer}.isl:before,.isl:after{content:"";position:absolute;top:-6px;width:15px;height:12px;background:#000;clip-path:polygon(50% 0,100% 100%,0 100%)}.isl:before{left:14px;transform:rotate(-14deg)}.isl:after{right:14px;transform:rotate(14deg)}.face{font-size:11px;font-weight:500;white-space:nowrap;display:inline-block;animation:blink 4.5s infinite}@keyframes blink{0%,91%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}.isl.boing{animation:boing .5s}@keyframes boing{0%,100%{transform:translateX(-50%)}30%{transform:translateX(-50%) scale(1.18,.82)}60%{transform:translateX(-50%) scale(.92,1.12)}}.isl.nt{min-width:230px;max-width:250px;background:#000}@keyframes swing{0%,100%{transform:rotate(8deg)}50%{transform:rotate(-8deg)}}.upb{float:right;color:#007aff;font-size:13px}.upbtn{display:block;margin-top:6px;padding:8px 12px;border-radius:8px;background:#e3efff;color:#007aff;font-size:13px;font-weight:500;text-align:center;cursor:pointer;user-select:none}.upbtn:active{background:#cfe2ff}.plist{display:block;max-height:300px;overflow-y:auto;margin:0 -16px;text-align:left;border-top:.5px solid #ccc}.plist a{display:block;padding:11px 16px;font-size:14px;color:#111;border-bottom:.5px solid #eee;word-break:break-all}.plist a.on{color:#007aff;font-weight:600}.plist a small{display:block;color:#8e8e93;font-size:12px;margin-top:2px}.charm{position:absolute;left:2px;top:120px;width:0;z-index:6;transform-origin:top center;animation:swing 3.4s ease-in-out infinite;pointer-events:none;display:flex;flex-direction:column;align-items:center}.charm>*{flex:none}.cord{width:14px;height:30px;border:2px solid #d9c7a3;border-bottom:0;border-radius:8px 8px 2px 2px}.bd{width:13px;height:13px;border-radius:50%;margin-top:1px;background:radial-gradient(circle at 32% 28%,#fff 0 12%,var(--bead,#f7b5c8) 40%,rgba(0,0,0,.3) 135%);box-shadow:0 1px 2px rgba(0,0,0,.3)}.bd:nth-of-type(3){width:17px;height:17px;background:radial-gradient(circle at 32% 28%,#fff 0 14%,#fdf6e3 40%,#b9a67a 135%)}.pd{margin-top:1px;display:flex;flex-direction:column;align-items:center;transform-origin:top center;animation:swing 2.3s ease-in-out infinite reverse}.ring{width:11px;height:14px;border:2px solid #c9c9cf;border-radius:50%;margin-bottom:-4px}.pd span{position:relative;display:flex;align-items:center;justify-content:center;width:60px;height:60px;border-radius:18px;background:rgba(255,255,255,.5);border:2.5px solid rgba(255,255,255,.95);box-shadow:0 5px 10px rgba(0,0,0,.28),inset 0 0 8px rgba(255,255,255,.8);font-size:36px;line-height:1;overflow:hidden}.pd span:after{content:"";position:absolute;left:-30%;top:-60%;width:55%;height:220%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.5),transparent);transform:rotate(28deg)}.pd img{width:100%;height:100%;object-fit:cover}.i-cal{color:#ff3b30!important;font-weight:600}.call{--bg:linear-gradient(#3a4a5e,#15181d);color:#fff;text-align:center}.call .body{padding:40px 24px 10px}.cav .av{width:96px;height:96px;border-radius:50%}.cav .av b{font-size:38px}.call h3{font-size:24px;margin-top:14px}.cst{opacity:.7;margin-top:6px}.clog{margin-top:22px;text-align:left}.cbtn{flex:none;display:flex;justify-content:center;gap:76px}.hang.ans{background:#34c759;transform:none}.sheet div.wrap{flex-wrap:wrap}.sheet div.wrap a{flex:1 0 30%}.gw em{cursor:pointer}.srch{display:flex;gap:10px;padding:10px 14px}.srch input{flex:1;min-width:0;padding:8px 12px;border:0;border-radius:10px;background:rgba(120,120,128,.16);font-size:15px}.srch a{align-self:center;color:#007aff;font-size:15px}.msg.hit{background:rgba(255,159,10,.22);border-radius:10px}.albg{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px}.albg a{aspect-ratio:1;overflow:hidden;background:#e5e5ea;cursor:pointer}.albg img{width:100%;height:100%;object-fit:cover;display:block}.phv .body{text-align:center;padding:12px 14px}.phv .body>img{max-width:100%;max-height:60%;border-radius:10px}.phv p{font-size:13px;color:#666;margin:8px 0 0;line-height:1.5}.phv .tbtn{margin:14px 0 0}.clog p{margin:9px 0;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.14);font-size:15px;line-height:1.45;width:fit-content;max-width:86%}.clog p.me{margin-left:auto;background:rgba(52,199,89,.55)}.call .inp{background:transparent;border:0;padding-bottom:8px}.call .inp input{background:rgba(255,255,255,.18);color:#fff}.hang{flex:none;align-self:center;width:62px;height:62px;margin:6px 0 34px;border-radius:50%;background:#ff3b30;color:#fff;font-size:30px;display:flex;align-items:center;justify-content:center;transform:rotate(135deg)}.alb{display:grid}.alb div{background:#fff;border-radius:12px}.alb i{font-style:normal}.alb p{color:#444;margin-top:6px}.alb small{color:#8e8e93;font-size:11px}.cg{display:grid;grid-template-columns:repeat(7,1fr);gap:6px 4px;text-align:center;margin-top:10px}.cg b{font-size:12px;color:#8e8e93;font-weight:400}.cg i{font-style:normal;font-size:15px;height:32px;line-height:32px;border-radius:50%;position:relative}.cg i.td{background:#ff3b30;color:#fff}.cg i.mk:after{content:"♥";position:absolute;left:0;right:0;bottom:-8px;font-size:9px;line-height:1;color:#ff2d55}.gi{font-style:normal;font-size:34px;flex:none}.lock{cursor:pointer}.lock .wd{padding-top:50px}.nts{flex:1}.nt1{margin-bottom:8px;padding:11px 14px;border-radius:18px;background:rgba(255,255,255,.3);backdrop-filter:blur(20px);color:#fff}.nt1 b{font-size:13px}.nt1 p{font-size:14px;margin-top:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.ul{text-align:center;opacity:.8;font-size:13px;margin-bottom:14px}.gw{max-width:72%;display:flex;flex-direction:column;align-items:flex-start}.gw em{font-style:normal;font-size:11px;color:#888;margin-bottom:2px}.gw .bb{max-width:100%}.plus{overflow-y:auto}.pyq .fab{background:#07c160}.pyq .nb b{color:#111}.pic{display:block}.read{--bg:#f6efe1;--nbg:#f6efe1}.read .body{padding:14px 20px 20px}.read .body p{font-size:17px;line-height:1.85;text-indent:2em;margin-bottom:8px;color:#3b2f20;word-break:break-word}.rbar{flex:none;display:flex;justify-content:space-between;align-items:center;padding:8px 14px 26px;background:#f6efe1;border-top:.5px solid rgba(0,0,0,.1);font-size:14px;color:#8a6d3b}.rbar a{padding:6px 6px}.gob{display:grid;grid-template-columns:repeat(13,1fr);margin:14px;background:#e6c58c;border-radius:8px;padding:6px;box-shadow:0 4px 12px rgba(0,0,0,.2)}.gob i{aspect-ratio:1;position:relative;cursor:pointer;background:linear-gradient(#8a6a3a,#8a6a3a) center/100% 1px no-repeat,linear-gradient(#8a6a3a,#8a6a3a) center/1px 100% no-repeat}.gob i.s1:after,.gob i.s2:after{content:"";position:absolute;inset:8%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#666,#000);box-shadow:0 1px 2px rgba(0,0,0,.5)}.gob i.s2:after{background:radial-gradient(circle at 35% 30%,#fff,#cfcfcf)}.gob i.lt:after{outline:2px solid #ff3b30}.gst{text-align:center;font-size:15px;padding:12px 16px 0}.gcard{margin:14px 16px;padding:18px;border-radius:16px;background:#fff;cursor:pointer}.gcard b{font-size:17px}.gcard p{color:#8e8e93;font-size:13px;margin-top:4px}.todq{margin:16px;padding:22px 18px;border-radius:16px;background:#fff;font-size:17px;line-height:1.6;text-align:center}.tbtn{display:flex;gap:10px;margin:0 16px}.tbtn a{flex:1;text-align:center;padding:12px;border-radius:12px;background:#5e5ce6;color:#fff;font-weight:600}.tbtn a+a{background:#ff2d55}.ball{z-index:9}.phone{z-index:1}.isl,.sb *{touch-action:none}.ball{left:auto}.app.na{animation:none}.sgrid{grid-auto-rows:80px}.sgrid a{aspect-ratio:auto;height:80px;min-height:0}.bb{position:relative}.bb:before{content:"";position:absolute;top:13px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fff}.me .bb:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#95ec69}.vo span{display:flex;align-items:center;gap:6px}.me .vo span{justify-content:flex-end}.me .wv{transform:scaleX(-1)}.tf{position:relative;overflow:visible}.tf:before{content:"";position:absolute;top:14px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fa9d3b}.me .tf:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#fa9d3b}.tf.received:before,.tf.refunded:before{border-right-color:#fbd5a8}.me .tf.received:before,.me .tf.refunded:before{border-left-color:#fbd5a8}.tf.hb{background:#f25d4a}.tf.hb:before{border-right-color:#f25d4a}.me .tf.hb:before{border-left-color:#f25d4a}.tf.hb.received,.tf.hb.refunded{background:#f6b5a8}.tf.hb.received:before,.tf.hb.refunded:before{border-right-color:#f6b5a8}.me .tf.hb.received:before,.me .tf.hb.refunded:before{border-left-color:#f6b5a8}.ic i{width:60px;height:60px;border-radius:14px;box-shadow:0 4px 10px rgba(0,0,0,.22)}.ic i:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(rgba(255,255,255,.2),rgba(255,255,255,0) 46%);pointer-events:none}.ic i svg{width:74%;height:74%;display:block}.ic span{font-weight:500;text-shadow:0 1px 3px rgba(0,0,0,.5);white-space:nowrap}.ic em{z-index:2}.i-wx{background:linear-gradient(#62e36e,#07c160)}.i-xhs{background:#ff2442;font-size:15px!important;font-weight:800;letter-spacing:-.5px}.i-x{background:#000}.i-wal{background:#111}.i-pyq{background:#fff}.i-pyq s{width:38px;height:38px;border-radius:50%;background:conic-gradient(#ff3b30,#ff9500,#ffcc00,#34c759,#5ac8fa,#007aff,#af52de,#ff3b30);-webkit-mask:radial-gradient(circle,transparent 9px,#000 10px);mask:radial-gradient(circle,transparent 9px,#000 10px)}.i-peek{background:linear-gradient(#5ac8fa,#0a7aff)}.i-shop{background:linear-gradient(#ffc93c,#ff8f1f)}.i-book{background:linear-gradient(#ffb340,#ff8a00)}.i-game{background:linear-gradient(135deg,#a78bfa,#6d4bf0)}.i-mu{background:linear-gradient(#fc5c7d,#fa233b)}.i-find{background:linear-gradient(#5fe36a,#30c048)}.i-set{background:linear-gradient(#9a9aa0,#636366)}.i-cal{background:#fff;flex-direction:column}.i-cal u{text-decoration:none;font-size:10px;line-height:1.2;color:#ff3b30;font-weight:600;margin-top:2px}.i-cal b{font-size:31px;line-height:1.05;font-weight:300;color:#000}.ppl{scrollbar-width:none;padding:12px 16px 2px;gap:8px}.ppl::-webkit-scrollbar,.stab::-webkit-scrollbar,.sgrid::-webkit-scrollbar{display:none}.ppl a{padding:7px 15px}.row{padding:14px 16px;gap:14px;align-items:flex-start}.row b{display:block;line-height:1.45}.row p{line-height:1.55;margin-top:4px}.row>small{padding-top:3px}.wxl .row,.mus .row,.wal .row{align-items:center}h4{padding:20px 16px 8px}.pk{margin:10px 14px;padding:15px 16px;border-radius:14px;background:#fff;cursor:pointer}.pk b{display:block;font-size:16px;font-weight:600;line-height:1.45}.pk p{margin-top:8px;font-size:14px;line-height:1.7;color:#555;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pk.op p{display:block}.pk small{display:block;margin-top:8px;font-size:12px;color:#a0a0a5}.alb{grid-template-columns:1fr;gap:10px;padding:0 14px}.alb div{display:grid;grid-template-columns:58px 1fr;gap:6px 12px;text-align:left;padding:14px;cursor:pointer}.alb i{grid-row:1/3;font-size:44px;line-height:1.1}.alb p{margin:0;font-size:14px;line-height:1.7;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.alb div.op p{display:block}.alb small{grid-column:2}.pl{display:flex;gap:14px;padding:14px 16px;background:#fff;border-bottom:.5px solid #e5e5ea}.pl small{flex:none;width:44px;color:#ff3b30;font-weight:600;font-size:13px;padding-top:3px}.pl span{flex:1;font-size:15px;line-height:1.65}.ball{width:50px;height:50px;border-radius:15px;border:0;background:rgba(38,38,42,.6);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 4px 14px rgba(0,0,0,.3);font-size:0}.ball i{width:34px;height:34px;border-radius:50%;background:radial-gradient(circle closest-side,rgba(255,255,255,.95) 0 38%,rgba(255,255,255,.55) 39% 62%,rgba(255,255,255,.28) 63% 100%)}.chat .inp{gap:9px;padding:8px 12px 26px;background:rgba(247,247,247,.96)}.chat .inp input{height:36px;border-radius:18px;border:.5px solid #d1d1d6;padding:0 14px}.inp a.ib{width:30px;height:30px;color:#1c1c1e;flex:none}.inp a.ib svg{width:100%;height:100%;display:block}.inp a.snd.rd{width:32px;height:32px;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;flex:none}.snd.rd svg{width:62%;height:62%}.plus{gap:18px 0;padding:20px 12px}.plus a{color:#6d6d72;font-size:11.5px}.plus i{border-radius:16px;color:#fff;box-shadow:0 2px 6px rgba(0,0,0,.12);position:relative}.plus i svg{width:54%;height:54%}.plus i:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(rgba(255,255,255,.22),rgba(255,255,255,0) 50%)}.zh{color:#8e8e93!important;font-size:14px!important;border-left:2px solid #1d9bf0;padding-left:8px;margin-top:6px!important}.ops{gap:22px}.g48,.gmm{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px;padding:10px;border-radius:12px;background:#bbada0;touch-action:none}.g48 i,.gmm i{aspect-ratio:1;border-radius:8px;background:rgba(238,228,218,.35);display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:700;font-size:22px}.gmm{background:#e5e5ea}.gmm i{background:linear-gradient(135deg,#a78bfa,#6d4bf0);font-size:30px;cursor:pointer}.gmm i.on,.gmm i.ok{background:#fff}.gmm i.ok{opacity:.55}.gpad{display:grid;grid-template-columns:repeat(3,54px);gap:8px;justify-content:center}.gpad a{height:46px;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:20px}.gpad a:first-child{grid-column:2}.gpad a:nth-child(2){grid-column:1}.rpsv{display:flex;align-items:center;justify-content:center;gap:16px;margin:10px 16px 20px;padding:26px 10px;border-radius:16px;background:#fff;font-size:15px}.rpsv b{font-size:54px}.wm{text-align:center;font-size:10px;opacity:.45;letter-spacing:3px;margin-bottom:8px}.wm2{text-align:center;color:#a0a0a5;font-size:11px;margin-top:18px}.sheet div a{font-size:15px}.pn.plus{height:auto;overflow:visible;gap:14px 0;padding:16px 12px 30px;scrollbar-width:none}.pn.plus::-webkit-scrollbar{display:none}.plus i{width:54px;height:54px}.chat .nb span a{font-size:24px;font-weight:700;letter-spacing:1px}.im{width:150px;height:150px;padding:12px;border-radius:10px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;font-size:34px;overflow:hidden}.im p{margin:0;font-size:12.5px;color:#5b6675;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pic{width:150px;height:150px;max-width:none;max-height:none;object-fit:cover;border-radius:10px}.mseg{display:flex;gap:4px;padding:3px;border-radius:11px;background:#e3e3e8}.mseg a{flex:1;text-align:center;padding:9px 0;border-radius:9px;font-size:14px;color:#555}.mseg a.on{background:#fff;color:#000;font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.15)}.mtip{font-size:12px;color:#8e8e93;line-height:1.55;margin:8px 4px 0}.sheet div a{padding:12px 4px}.seg{display:flex;margin:8px 14px;padding:2px;border-radius:9px;background:#e3e3e8}.seg a{flex:1;text-align:center;padding:6px 0;border-radius:7px;font-size:13px;color:#333}.seg a.on{background:#fff;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}.tcbar{flex:none;display:flex;gap:10px;padding:8px 12px 26px;background:#f7f7f7;border-top:.5px solid rgba(0,0,0,.12)}.tcbar a{flex:1;text-align:center;padding:9px;border-radius:9px;background:#07c160;color:#fff;font-size:14px}.tcbar a+a{background:#fff;color:#333}.tip{display:block;text-align:center;color:#8e8e93;font-size:12px;padding:6px 0}/* 订单卡片(类似京东/美团分享卡片) */.od{width:236px;border-radius:8px;background:#fff;overflow:hidden;cursor:pointer;color:#111}.od .odt{padding:11px 12px 4px;font-size:15px;line-height:1.4}.od .odm{display:flex;gap:10px;padding:2px 12px 10px;align-items:center}.od .odm>div{flex:1;min-width:0}.od .odn{font-size:12.5px;color:#8e8e93;line-height:1.5}.od .odm i{flex:none;width:54px;height:54px;border-radius:50%;background:#f4f4f6;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:30px}.od .odf{display:flex;align-items:center;gap:6px;padding:7px 12px;border-top:.5px solid #eee;font-size:12px;color:#666}.od .odf b{width:16px;height:16px;border-radius:4px;background:#e1251b;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center}.od .odf b.mt{background:#ffc300;color:#000}.od .odf b.tb{background:#ff5000}.od .odf em{margin-left:auto;font-style:normal;color:#fa9d3b}.od.paid .odf em,.od.done .odf em{color:#07c160}/* 商品卡 */.sgd{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:4px 10px 10px}.gd{background:#fff;border-radius:12px;overflow:hidden;display:flex;flex-direction:column}.gd .gim{aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:56px;background:linear-gradient(135deg,#fff4e6,#ffe1e1)}.gd>div{padding:8px 9px 10px;display:flex;flex-direction:column;gap:3px;flex:1}.gd b{font-size:13.5px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.gd p{font-size:11.5px;color:#8e8e93;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.gd .gp{display:flex;align-items:baseline;gap:6px;margin-top:auto}.gd .gp strong{color:#ff3b30;font-size:17px}.gd .gp small{font-size:11px;color:#a0a0a5}.gd .gb{display:flex;gap:4px;margin-top:6px}.gd .gb a{flex:1;text-align:center;font-size:11.5px;padding:5px 0;border-radius:12px;background:#f2f2f7;color:#333}.gd .gb a.g1{background:#ff9f0a;color:#fff}.gd .gb a.g2{background:#ff2d55;color:#fff}.ptab{display:flex;gap:6px;padding:0 14px 6px}.ptab a{font-size:12px;padding:4px 10px;border-radius:12px;background:#fff;color:#555}.ptab a.on{background:#ff9f0a;color:#fff}/* 朋友圈 */.pyqv{--bg:#fff;--nbg:#fff}.pyqv .body{padding-bottom:30px}.pqnav{position:absolute;left:0;right:0;top:0;height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;z-index:4;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.5)}.pqnav a{font-size:28px;line-height:1}.pqnav span a{font-size:20px;margin-left:16px}.pcov{height:300px;background:linear-gradient(160deg,#2b5876,#4e4376) center/cover;cursor:pointer}.pme{display:flex;justify-content:flex-end;align-items:flex-end;gap:14px;margin:-46px 16px 34px;position:relative}.pme b{color:#fff;font-size:19px;font-weight:600;text-shadow:0 1px 4px rgba(0,0,0,.6);margin-bottom:26px}.pme .av{width:72px;height:72px;border-radius:10px;border:2px solid #fff}.pq{display:flex;gap:10px;padding:14px 16px 12px;border-bottom:.5px solid #ececec}.pq>.av{width:44px;height:44px;border-radius:6px}.pq>div{flex:1;min-width:0}.pq .pqn{display:block;color:#576b95;font-weight:600;font-size:15.5px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pq>div>p{font-size:15.5px;line-height:1.5;margin-top:3px;white-space:pre-wrap;word-break:break-word}.pqf{display:flex;align-items:center;margin-top:8px;position:relative}.pqf small{color:#b2b2b2;font-size:12.5px}.pqf small a{color:#576b95;margin-left:10px}.pqd{margin-left:auto;width:32px;height:21px;border-radius:4px;background:#f7f7f7;display:flex;align-items:center;justify-content:center;gap:3px}.pqd i{width:4px;height:4px;border-radius:50%;background:#576b95}.pqmn{position:absolute;right:38px;top:-8px;display:flex;background:#4c4c4c;border-radius:5px;overflow:hidden;animation:pop .15s}.pqmn a{color:#fff;font-size:13.5px;padding:9px 16px}.pqmn a+a{border-left:.5px solid #3a3a3a}.pqbox{margin-top:8px;background:#f7f7f7;border-radius:4px;padding:5px 9px;font-size:14px;line-height:1.55}.pqbox .lk{color:#576b95;padding-bottom:3px}.pqbox .lk+p{border-top:.5px solid #e6e6e6;padding-top:3px}.pqbox p b{color:#576b95;font-weight:500}.pqbox p i{color:#b2b2b2;font-style:normal;font-size:12px}.pimg{display:block;margin-top:8px;max-width:190px;max-height:250px;border-radius:2px;object-fit:cover}.pph{margin-top:8px;width:170px;height:170px;border-radius:4px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:10px;text-align:center;cursor:pointer;color:#5b6675;font-size:12px;line-height:1.4}.pph i{font-style:normal;font-size:34px}.pph span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.pph em{font-style:normal;color:#007aff}.x .pph{background:#16181c;color:#8b98a5}.cv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cv{position:relative}.xc .cv:has(img) p,.xc .cv:has(img) i{display:none}.wt{color:#a0a0a5;font-size:12px}/* 一起听 */.tog{display:flex;align-items:center;justify-content:center;gap:0;margin:4px 0 6px}.tog .av{width:58px;height:58px;border-radius:50%;border:2px solid rgba(255,255,255,.7)}.tog s{width:34px;height:2px;background:rgba(255,255,255,.6)}.togt{font-size:12.5px;opacity:.75;margin-bottom:10px}.togs{display:flex;gap:8px;align-items:flex-start;text-align:left;margin:4px 0 10px;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.12);font-size:13.5px;line-height:1.5}.togs .av{width:26px;height:26px;border-radius:50%;flex:none}.togb{display:flex;gap:8px;justify-content:center;margin-top:16px;flex-wrap:wrap}.togb a{font-size:13px;padding:7px 14px;border-radius:16px;background:rgba(255,255,255,.16)}.togb a.on{background:#fa233b}.vinyl{width:230px;height:230px;margin:6px auto 18px;border-radius:50%;background:radial-gradient(circle,#2a2a2a 0 58%,#111 59% 60%,#222 61% 70%,#111 71% 72%,#1c1c1c 73% 100%);box-shadow:0 0 0 8px rgba(255,255,255,.06),0 16px 40px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;animation:spin 14s linear infinite;animation-play-state:paused}.vinyl.on{animation-play-state:running}.vinyl span{position:relative;width:138px;height:138px;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,#fb5c74,#7f53ac);display:flex;align-items:center;justify-content:center;font-size:44px}.vinyl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.i-memo{background:linear-gradient(#ffe26a,#ffc400)}.pimg,.pic,.phv .body>img{cursor:zoom-in}.rr{display:table;margin-top:6px;padding:4px 11px;border-radius:12px;background:rgba(120,120,128,.18);color:#007aff;font-size:12px;cursor:pointer;user-select:none}.srow{align-items:center}.srow>i{flex:none;font-style:normal;font-size:22px;width:30px;text-align:center}.srow>div{flex:1;min-width:0}.srow p{font-size:12px;color:#8e8e93;margin:2px 0 0}.srow small{font-size:22px;color:#c7c7cc}.i-alb{background:linear-gradient(135deg,#ffd76b,#ff7eb3)}.seen{text-align:right;font-size:11px;color:#a0a0a5;margin:-3px 48px 6px 0}.bb q{display:block;quotes:none;margin-bottom:4px;padding-left:6px;border-left:2px solid rgba(0,0,0,.2);font-size:12.5px;color:#777;white-space:normal}.sumbar{flex:none;padding:8px 12px;background:#fff9e6;border-bottom:.5px solid #f0e5b8;cursor:pointer;user-select:none}.sumbar b{font-size:13px;color:#d4a500;flex:1}.sumbar span{color:#d4a500;font-size:12px}.sumbox{margin-top:6px;padding-top:6px;border-top:.5px solid #f0e5b8}.sumbox p{font-size:12px;color:#666;line-height:1.5;margin:4px 0}.sumbox p.meta{font-weight:600;color:#333}.qbar{flex:none;display:flex;align-items:center;gap:8px;padding:6px 12px;background:#f0f0f0;border-top:.5px solid rgba(0,0,0,.1);font-size:12.5px;color:#666}.qbar span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.qbar a{font-size:14px;color:#999;padding:0 4px}.msg{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.im{cursor:pointer;height:auto;min-height:150px}.im p{display:block;width:100%;max-height:4.5em;overflow:hidden;line-height:1.5;white-space:normal;word-break:break-all;overflow-wrap:anywhere}.im.op p{max-height:none}</style>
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
  function toggle(v) { shown = v == null ? !shown : v; S.shown = shown; saveS(); layout(); if (shown) { locked = true; render(); } }
  const unreadN = () => D.contacts.reduce((a, c) => a + (c.unread || 0), 0);
  const dayStr = (d) => `${d.getMonth() + 1}月${d.getDate()}日 星期${'日一二三四五六'[d.getDay()]}`;
  function badge() { const n = unreadN() + (D.pyqNew || 0); ball.querySelector('em').textContent = n || ''; ball.querySelector('em').style.display = n ? '' : 'none'; }
  const FACES = ['•ᴗ•', '˶ᵔᵕᵔ˶', '=^･ω･^=', '•ㅅ•', '>ᴗ<', '˘ᵕ˘ zZ', '๑•̀ᴗ•́๑'];
  let faceI = 0, ntT = 0;
  function island(nt) {
    const el = $('.isl'), on = M.audio && !M.audio.paused, ty = Object.values(typing).some(Boolean);
    el.classList.toggle('on', !!on && !nt); el.classList.toggle('nt', !!nt);
    el.querySelector('.face').textContent = nt ? '💌' : ty ? '✎ ･ ･ ･' : on ? '' : FACES[faceI % FACES.length];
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
  // 放大看图: 盖在整个页面上, 点任意位置关闭
  function zoomImg(u) {
    if (!u) return;
    const old = doc.getElementById('myphone-zoom'); if (old) old.remove();
    const d = doc.createElement('div'); d.id = 'myphone-zoom';
    d.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;background:rgba(0,0,0,.92);display:flex;align-items:center;justify-content:center;cursor:zoom-out';
    const im = doc.createElement('img'); im.src = u; im.style.cssText = 'max-width:96vw;max-height:88vh;object-fit:contain;border-radius:6px';
    const a = doc.createElement('a'); a.textContent = '保存图片'; a.href = u; a.download = 'yuyu-phone.png'; a.target = '_blank'; a.rel = 'noopener';
    a.style.cssText = 'position:absolute;bottom:16px;left:50%;transform:translateX(-50%);padding:8px 20px;border-radius:18px;background:rgba(255,255,255,.2);color:#fff;font-size:14px;text-decoration:none';
    a.addEventListener('click', (e) => e.stopPropagation());
    d.appendChild(im); d.appendChild(a); d.addEventListener('click', () => d.remove()); doc.body.appendChild(d);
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
  function notify(t, cid, src, app) { if (cid || app) { ping(); const i = t.indexOf(': '); notes.unshift({ cid, src, app, name: t.slice(0, i), text: t.slice(i + 2) }); notes.length = Math.min(notes.length, 8); } clearTimeout(ntT); island(String(t).slice(0, 40)); ntT = setTimeout(() => island(), 2800); }
  function charm() { const el = $('.charm'), v = S.charm || '🧸'; el.style.display = S.charmOn ? '' : 'none'; el.style.setProperty('--bead', S.bead || '#f7b5c8'); el.querySelector('span').innerHTML = /^(https?:|data:|\/)/.test(v) ? `<img src="${esc(v)}">` : esc(v); }
  function pickFile(accept, cb) {
    const inp = doc.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0';
    doc.body.appendChild(inp); setTimeout(() => inp.remove(), 180000);
    inp.onchange = () => { const f = inp.files[0]; inp.remove(); if (f) Promise.resolve().then(() => cb(f)).catch((e) => toast('导入失败:' + (e.message || e))); };
    inp.click();
  }
  function pickImg(max, cb) {
    pickFile('image/*', async (f) => {
      try {
        let data = await new Promise((res, rej) => { const r = new win.FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
        if (f.type !== 'image/gif') {
          const im = new win.Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = data; });
          const k = Math.min(1, max / Math.max(im.width, im.height)), cv = doc.createElement('canvas');
          cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
          data = cv.toDataURL(f.type === 'image/png' && max <= 400 ? 'image/png' : 'image/jpeg', 0.82);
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
  P.home = () => {
    const d = new Date();
    const ic = (id, lb, cls, g) => `<div class="ic" data-act="open" data-app="${id}"><i class="${cls}">${g}</i><span>${lb}</span></div>`;
    const n = unreadN();
    return `<div class="home"><div class="wd"><h1>${hm()}</h1><p>${dayStr(d)}</p></div>
<div class="grid">${ic('xhs', '小红书', 'i-xhs', '小红书')}${ic('x', 'X', 'i-x', G.x)}${ic('wallet', '钱包', 'i-wal', G.wal)}${ic('pyq', '朋友圈', 'i-pyq', G.pyq + (D.pyqNew ? `<em>${D.pyqNew}</em>` : ''))}${ic('peek', 'TA的手机', 'i-peek', G.peek)}${ic('cal', '日历', 'i-cal', '<u>星期' + '日一二三四五六'[d.getDay()] + '</u><b>' + d.getDate() + '</b>')}${ic('shop', '外卖购物', 'i-shop', G.shop)}${ic('book', '阅读', 'i-book', G.book)}${ic('game', '游戏', 'i-game', G.game)}${ic('memo', '备忘录', 'i-memo', G.memo)}${ic('album', '相册', 'i-alb', G.alb)}</div>
<div class="dock">${ic('wx', '', 'i-wx', G.wx + (n ? `<em>${n}</em>` : ''))}${ic('music', '', 'i-mu', G.mu)}${ic('find', '', 'i-find', G.find)}${ic('set', '', 'i-set', G.set)}</div></div>`;
  };
  P.wx = (o) => {
    const ta = o.tab === 'ta', ch = charName();
    const seg = `<div class="seg"><a data-act="wxtab" data-t="" class="${ta ? '' : 'on'}">我的聊天</a><a data-act="wxtab" data-t="ta" class="${ta ? 'on' : ''}">${esc(ch)}的聊天</a></div>`;
    let rows;
    if (ta) rows = Object.keys(D.tchats).map((k) => { const t = D.tchats[k], m = t.msgs[t.msgs.length - 1]; return `<div class="row" data-act="tchat" data-k="${esc(k)}">${av('', t.name)}<div><b>${esc(t.name)}</b><p>${m ? esc(m.who + ': ' + line(m, {}).replace(/^[^:]*: /, '')) : ''}</p></div><small>${m ? hm(m.ts) : ''}</small></div>`; }).join('') || `<p class="emp">${esc(ch)}和别人的微信会出现在这里<br>(正文里 ${esc(ch)} 和 NPC 的微信对话会自动归到这一栏)</p>`;
    else rows = D.contacts.map((c) => { const l = chatOf(c.id); const m = l[l.length - 1]; return `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), cname(c))}<div><b>${esc(cname(c))}</b><p>${m ? esc(line(m, c).replace(/^[^:]*: /, '')) : '点击开始聊天'}</p></div><small>${m ? hm(m.ts) : ''}${c.unread ? `<em>${c.unread}</em>` : ''}</small></div>`; }).join('');
    return `<div class="app wxl">${nb('微信', '<a data-act="csearch" style="font-size:16px;margin-right:12px">🔍</a><a data-act="addc">⊕</a>')}<div class="body">${seg}${rows}</div><div class="tab"><a class="on">💬<br>微信</a><a data-act="open" data-app="pyq">🧿<br>朋友圈${D.pyqNew ? ` (${D.pyqNew})` : ''}</a><a data-act="open" data-app="wallet">👤<br>我 · 钱包</a></div></div>`;
  };
  // char 和 NPC 之间的私聊(TA 手机里的), char 在右边
  P.tchat = (o) => {
    const t = D.tchats[o.k]; if (!t) return P.wx({ tab: 'ta' });
    const ch = charName(); let last = 0;
    const html = t.msgs.map((m) => { const tm = m.ts - last > 300000 ? `<div class="sysm t">${hm(m.ts)}</div>` : ''; last = m.ts; const me = m.who === ch; const c = me ? contact('main') : D.contacts.find((x) => cname(x) === m.who) || { name: m.who }; return tm + bubble(Object.assign({}, m, { from: me ? 'me' : 'them', who: t.name.includes('、') && !me ? m.who : '' }), c, me ? cavatar(contact('main')) : null, me ? ch : null); }).join('');
    return `<div class="app chat">${nb(esc(ch) + ' ↔ ' + esc(t.name))}<div class="body msgs" id="msgs">${html || '<p class="emp">还没有消息</p>'}</div><div class="tcbar"><a data-act="tcmore">${loading === 'tc' ? '偷看中…' : '👀 看他们继续聊'}</a><a data-act="tcdel">删除这段</a></div></div>`;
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
  const ordHtml = (m, me) => `<div class="od ${m.status || ''}" data-act="od" data-id="${m.id || ''}"><div class="odt">${esc(ordTitle(m, me))}</div><div class="odm"><div><p class="odn">[共1件]${esc(m.name)}</p><p class="odn">¥${money(m.price)}${m.note ? ' · ' + esc(m.note) : ''}</p></div><i>${esc(m.emoji || '🛍️')}</i></div><div class="odf"><b class="${m.shop === '美团外卖' ? 'mt' : m.shop === '京东' ? '' : 'tb'}">${m.shop === '美团外卖' ? '美' : m.shop === '京东' ? '京' : '淘'}</b>${esc(m.shop || '淘宝')}<em>${esc(ordSt(m, me))}</em></div></div>`;
  const bubble = (m, c, meAv, meName) => {
    if (m.from === 'sys') return `<div class="sysm">${esc(m.text)}</div>`;
    const me = m.from === 'me';
    const who = me ? meName || userName() : m.who || cname(c);
    let b;
    if (m.type === 'sticker') b = stkImg(m.p, m.cap);
    else if (m.type === 'transfer') b = tfHtml(m, me);
    else if (m.type === 'order') b = ordHtml(m, me);
    else if (m.type === 'location') b = `<div class="lc"><b>${esc(m.name)}</b><small>${esc(m.addr || '')}</small><div class="map sm"><i>📍</i></div></div>`;
    else if (m.type === 'voice') b = `<div class="bb vo" data-act="vo" data-n="${esc(who)}" style="min-width:${66 + sec(m.text) * 4}px"><span>${me ? sec(m.text) + '″ ' + WAVE : WAVE + ' ' + sec(m.text) + '″'}</span><p hidden>${esc(m.text)}</p></div>`;
    else if (m.type === 'image') b = m.url ? `<img class="pic" data-act="zoom" src="${esc(m.url)}" title="${esc(m.text)}">` : `<div class="im" data-act="exp" title="点击展开/收起">🖼️<p>${esc(m.text)}</p></div>`;
    else if (m.type === 'music') b = `<div class="ms" data-act="msong" data-kw="${esc(m.name + ' ' + (m.artist || ''))}"><i>♪</i><span><b>${esc(m.name)}</b><small>${esc(m.artist || '点击播放')}</small></span></div>`;
    else b = `<div class="bb">${m.quote ? `<q>${esc(m.quote.who)}: ${esc(m.quote.text)}</q>` : ''}${esc(m.text)}</div>`;
    return `<div class="msg ${me ? 'me' : ''}" data-mid="${m.id || ''}">${av(me ? (meAv != null ? meAv : S.myAvatar || userAvatar()) : m.who ? (c && c.avatar) || '' : cavatar(c), who)}${m.who && !me ? `<div class="gw"><em data-act="at" data-n="${esc(m.who)}">${esc(m.who)}</em>${b}</div>` : b}</div>`;
  };
  // 最后一条是我发的时, 下面标一行状态: 小手机模式 = 已送达 / 已读(对方正在输入); 正文气泡模式 = 待发到正文 / 已发送
  const seenHtml = (cid) => { const l = chatOf(cid), m = l[l.length - 1]; return m && m.from === 'me' ? `<div class="seen">${isMain() ? (pendMain.length ? '待发到正文' : '已发送') : typing[cid] ? '已读' : '已送达'}</div>` : ''; };
  const summaryBar = (cid) => {
    const sums = (D.summaries || {})[cid] || [];
    if (!sums.length || !S.autoSum) return '';
    const last = sums[sums.length - 1];
    return `<div class="sumbar" data-act="togsum" data-open="${top().sumOpen ? '1' : ''}"><b>💬 聊天摘要</b><span>${top().sumOpen ? '▼' : '▶'}</span><div class="sumbox" style="display:${top().sumOpen ? 'block' : 'none'}">${sums.slice().reverse().map((s) => `<p class="${s.meta ? 'meta' : ''}">${esc(s.text)}</p>`).join('')}</div></div>`;
  };
  const msgsHtml = (cid) => { const c = contact(cid); let last = 0; return chatOf(cid).map((m) => { const t = m.ts - last > 300000 ? `<div class="sysm t">${hm(m.ts)}</div>` : ''; last = m.ts; return t + bubble(m, c); }).join('') + seenHtml(cid); };
  P.chat = (o) => {
    const c = contact(o.cid);
    let pn = '';
    if (panel === 'plus') pn = `<div class="pn plus">${PLUS.map((x) => `<a data-act="p-${x[0]}"><i style="background:${x[3]}">${x[1]}</i>${x[2]}</a>`).join('')}</div>`;
    if (panel === 'stk') {
      const g = o.g == null ? 0 : o.g, q = o.q || '';
      const items = q ? STK.filter((s) => s.cap.includes(q)).slice(0, 60) : g === -1 ? S.myStickers.map((s) => ({ p: s.url, cap: s.cap })) : STK.filter((s) => s.g === g);
      pn = `<div class="pn stkp"><div class="stab"><input id="sq" placeholder="搜表情" value="${esc(q)}"><a data-act="sg" data-g="-1" class="${g === -1 && !q ? 'on' : ''}">★我的</a>${BQB.map((b, i) => `<a data-act="sg" data-g="${i}" class="${g === i && !q ? 'on' : ''}">${esc(b[0].replace(/^\d+_?/, '').replace(/^[A-Za-z_ ]+/, '').replace(/_?BQB$/, '').replace(/[\u{1F000}-\u{1FFFF}☀-➿]/gu, '') || b[0])}</a>`).join('')}</div><div class="sgrid">${g === -1 && !q ? '<a class="adds" data-act="adds">＋<br>贴链接</a><a class="adds" data-act="upstk">📁<br>上传</a><a class="adds" data-act="impstk">📄<br>导入文档</a><a class="adds" data-act="clrstk">🗑<br>清空</a>' : ''}${items.map((s) => `<a data-act="sends" data-p="${esc(s.p)}" data-cap="${esc(s.cap)}">${stkImg(s.p, s.cap, 'sth')}</a>`).join('') || '<p class="emp">没有找到</p>'}</div></div>`;
    }
    return `<div class="app chat">${nb(typing[o.cid] ? '对方正在输入…' : esc(cname(c)), '<a data-act="cmenu">···</a>')}<div class="body msgs" id="msgs"${S.chatBg ? ` style="background:url(&quot;${esc(S.chatBg)}&quot;) center/cover"` : ''}>${summaryBar(o.cid)}${msgsHtml(o.cid)}</div>
${o.quote ? `<div class="qbar"><span>引用 ${esc(o.quote.who)}: ${esc(o.quote.text)}</span><a data-act="qx">✕</a></div>` : ''}<div class="inp"><a class="ib" data-act="pn" data-pn="stk">${sk('<circle cx="24" cy="24" r="16"/><path d="M17 28c2 3.5 12 3.5 14 0M18.5 20v.5M29.5 20v.5"/>')}</a><input id="ci" placeholder="${isMain() && pendMain.length ? `已写好 ${pendMain.length} 条,点 ↑ 发到正文` : ''}" enterkeyhint="send"><a class="ib" data-act="pn" data-pn="plus">${sk('<circle cx="24" cy="24" r="16"/><path d="M24 16v16M16 24h16"/>')}</a><a class="snd rd" data-act="send">${sk('<path d="M24 36V13M14 22l10-10 10 10"/>')}</a></div>${pn}</div>`;
  };
  function refreshChat() {
    const o = top();
    if (!shown || o.p !== 'chat') { if (shown && (o.p === 'wx' || o.p === 'tchat')) render(); return; }
    const el = $('#msgs'); if (!el) return;
    el.innerHTML = msgsHtml(o.cid); el.scrollTop = el.scrollHeight;
    const t = $('.chat .nb b'); if (t) t.textContent = typing[o.cid] ? '对方正在输入…' : cname(contact(o.cid));
  }
  P.memo = () => `<div class="app">${nb('备忘录', '<a data-act="memoadd">＋</a>')}<div class="body">${(D.memos || []).map((x, i) => `<div class="row"><div><b>${esc(x.text)}</b><p>${new Date(x.ts).toLocaleString()}</p></div><small data-act="memodel" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 记点什么</p>'}<p class="tip">${S.peekMe ? `已允许 ${esc(charName())} 偷看:剧情里 TA 有机会时能看到这些` : '现在只有你自己能看到。想让 TA 有机会偷看,在设置里打开"允许 TA 偷看我的手机"'}</p></div></div>`;
  P.wallet =() => `<div class="app wal">${nb('钱包')}<div class="body"><div class="card"><small>零钱余额</small><h2>¥${money(D.balance)}</h2></div><h4>账单</h4>${D.bills.map((b) => `<div class="row"><div><b>${esc(b.title)}</b><p>${new Date(b.ts).toLocaleString()}</p></div><small class="${b.amount > 0 ? 'in' : ''}">${b.amount > 0 ? '+' : ''}${money(b.amount)}</small></div>`).join('') || '<p class="emp">暂无账单</p>'}</div></div>`;
  const GRAD = ['#ffd1dc,#ff9a9e', '#a1c4fd,#c2e9fb', '#d4fc79,#96e6a1', '#fbc2eb,#a6c1ee', '#ffecd2,#fcb69f', '#cfd9df,#e2ebf0', '#fddb92,#d1fdff'];
  const grad = (p) => GRAD[(p.author.length + p.content.length) % GRAD.length];
  const TR = new Set();
  const zhHtml = (p) => (p.zh && TR.has(p.id) ? `<p class="zh">${esc(p.zh)}</p>` : '');
  const trBtn = (p) => (p.zh ? `<span data-act="tr" data-id="${p.id}">${TR.has(p.id) ? '收起译文' : '翻译'}</span>` : '');
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? '刚刚' : s < 3600 ? Math.floor(s / 60) + '分钟前' : s < 86400 ? Math.floor(s / 3600) + '小时前' : Math.floor(s / 86400) + '天前'; };
  // 配图: 有图显示图, 没图但有描述就显示占位(配了生图接口时可点击生成)
  // 生成的配图下面的"重新生成": 不满意就重画一张(自己上传的图不显示); 新图出来之前旧图一直保留, 失败也不会丢
  const rrHtml = (p) => (p.imgUrl && imgOn() && !p.mine ? `<a class="rr" data-act="genimg" data-id="${p.id}">${imgBusy.has(p.id) ? '⏳ 正在重新生成…' : '🎲 重新生成'}</a>` : '');
  const picHtml = (p) => (p.imgUrl ? `<img class="pimg" data-act="zoom" src="${esc(p.imgUrl)}" onerror="this.remove()">${rrHtml(p)}` : p.pic || (imgOn() && p.img) ? `<div class="pph" data-act="genimg" data-id="${p.id}"><i>${imgBusy.has(p.id) ? '⏳' : esc(p.emoji || '🖼️')}</i><span>${esc(p.pic || '')}</span>${imgOn() ? `<em>${imgBusy.has(p.id) ? '生成中…' : '点击生成配图'}</em>` : ''}</div>` : '');
  const waitHint = (f) => (pendingOf(f).length ? `<p class="tip">你有 ${pendingOf(f).length} 条帖子/评论等待回应,点 ↻ 刷新时一起回复</p>` : '');
  P.feed = (o) => {
    const app = o.app, f = feed(app), s = SOC[app], ld = loading === app;
    const empty = `<p class="emp">${ld ? '正在刷新…' : '还没有内容,点右上角 ↻ 刷新'}</p>`;
    if (app === 'pyq') return P.pyq(o);
    let body;
    if (app === 'xhs') body = `<div class="wf">${f.posts.map((p) => `<div class="xc" data-act="post" data-id="${p.id}"><div class="cv" style="background:linear-gradient(135deg,${grad(p)})">${p.imgUrl ? `<img src="${esc(p.imgUrl)}" onerror="this.remove()">` : ''}<i>${esc(p.emoji || '📝')}</i><p>${esc((p.title || p.content).slice(0, 28))}</p></div><b>${esc(p.title || p.content.slice(0, 24))}</b><small>${av(p.mine ? S.myAvatar || userAvatar() : '', p.author, 'xs')}${esc(p.author)}<span>♡ ${p.likes}</span></small></div>`).join('')}</div>${f.posts.length ? '' : empty}`;
    else body = f.posts.map((p) => `<div class="tw" data-act="post" data-id="${p.id}">${av(p.mine ? S.myAvatar || userAvatar() : '', p.author)}<div><b>${esc(p.author)}</b><small> @${esc(p.author.replace(/\s/g, '_').slice(0, 12))} · ${hm(p.ts)}</small><p>${esc(p.title ? '【' + p.title + '】' : '')}${esc(p.content)} ${p.tags.map((t) => `<u>#${esc(t.replace(/^#|#$/g, ''))}</u>`).join(' ')}</p>${zhHtml(p)}${picHtml(p)}<div class="ops">${trBtn(p)}<span>💬 ${p.comments.length}</span><span>🔁 ${Math.floor(p.likes / 7)}</span><span class="${p.liked ? 'lk' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</span></div></div></div>`).join('') || empty;
    return `<div class="app soc ${app}">${nb(app === 'x' ? '𝕏' : s.name, `<a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body">${waitHint(f)}${body}</div><a class="fab" data-act="compose">＋</a></div>`;
  };
  // 微信朋友圈(参照真实朋友圈: 封面 + 头像昵称 + 方头像蓝名字 + 配图 + 时间 + ·· 菜单 + 灰底赞/评论区)
  P.pyq = (o) => {
    const f = feed('pyq'), ld = loading === 'pyq';
    const posts = f.posts.map((p) => {
      const likers = (p.likers || []).concat(p.liked ? [userName()] : []);
      const cms = p.comments.map((c, i) => `<p data-act="pqr" data-id="${p.id}" data-i="${i}"><b>${esc(c.user)}</b>${c.to ? `回复<b>${esc(c.to)}</b>` : ''}: ${esc(c.text)}${c.wait ? ' <i>(等待回复)</i>' : ''}</p>`).join('');
      return `<div class="pq">${av(p.mine ? S.myAvatar || userAvatar() : p.author === charName() ? cavatar(contact('main')) : '', p.author)}<div><b class="pqn">${esc(p.author)}</b><p>${esc(p.content)}</p>${picHtml(p)}<div class="pqf"><small>${ago(p.ts)}${p.ghost ? ' · AI 代发' : ''}${p.mine ? '<a data-act="delp" data-id="' + p.id + '">删除</a>' : ''}</small>${o.menu === p.id ? `<div class="pqmn"><a data-act="like" data-id="${p.id}">${p.liked ? '取消' : '♡ 赞'}</a><a data-act="pqc" data-id="${p.id}">💬 评论</a></div>` : ''}<a class="pqd" data-act="pqm" data-id="${p.id}"><i></i><i></i></a></div>${likers.length || cms ? `<div class="pqbox">${likers.length ? `<p class="lk">♡ ${esc(likers.join(', '))}</p>` : ''}${cms}</div>` : ''}</div></div>`;
    }).join('');
    return `<div class="app soc pyq pyqv"><div class="pqnav"><a data-act="back">‹</a><span><a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a><a data-act="compose">📷</a></span></div><div class="body"><div class="pcov" data-act="up" data-k="pyqCover" style="${S.pyqCover ? `background-image:url(&quot;${esc(S.pyqCover)}&quot;)` : ''}" title="点击更换封面"></div><div class="pme"><b>${esc(userName())}</b>${av(S.myAvatar || userAvatar(), userName())}</div>${waitHint(f)}${posts || `<p class="emp">${ld ? '正在刷新…' : '点右上角 ↻ 看看大家在发什么'}</p>`}</div></div>`;
  };
  P.post = (o) => {
    const p = feed(o.app).posts.find((x) => x.id === o.id); if (!p) return P.feed(o);
    const ld = loading === 'c' + p.id;
    return `<div class="app soc ${o.app} det">${nb(esc(p.author))}<div class="body">${o.app === 'xhs' ? (p.imgUrl ? `<img class="pimg" data-act="zoom" style="max-width:100%;max-height:none;width:100%;margin:0" src="${esc(p.imgUrl)}"><div style="padding:0 14px">${rrHtml(p)}</div>` : `<div class="cv big" style="background:linear-gradient(135deg,${grad(p)})" data-act="${imgOn() ? 'genimg' : ''}" data-id="${p.id}"><i>${imgBusy.has(p.id) ? '⏳' : esc(p.emoji || '📝')}</i>${imgOn() ? `<p style="font-size:12px;font-weight:400">${esc(p.pic || '')}<br>点击生成配图</p>` : ''}</div>`) : ''}<div class="pc">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}<p>${esc(p.content)}</p>${zhHtml(p)}${o.app === 'x' ? picHtml(p) : ''}<p>${p.tags.map((t) => `<u>#${esc(t.replace(/^#|#$/g, ''))}</u>`).join(' ')}</p><div class="ops"><span class="${p.liked ? 'lk' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</span><span>💬 ${p.comments.length}</span>${trBtn(p)}${p.ghost ? '<span>AI 代发</span>' : ''}${p.mine ? `<span data-act="delp" data-id="${p.id}">删除</span>` : ''}<span data-act="cnow">${ld ? '加载中…' : '立即看评论'}</span></div></div><h4>评论 ${p.wait ? '· 刷新列表时会有人回应' : ''}</h4>${p.comments.map((c, i) => `<div class="cm" data-act="cre" data-i="${i}">${av(c.me ? S.myAvatar || userAvatar() : '', c.user, 'xs')}<div><b>${esc(c.user)}${c.to ? ' ▸ ' + esc(c.to) : ''}</b><p>${esc(c.text)}${c.wait ? ' <span class="wt">(等待回复)</span>' : ''}</p>${c.zh && TR.has(p.id) ? `<p class="zh">${esc(c.zh)}</p>` : ''}</div></div>`).join('') || '<p class="emp">还没有评论</p>'}</div><div class="inp"><input id="cmi" placeholder="${o.to ? '回复 ' + esc(o.to) : '说点什么…'}" enterkeyhint="send"><a class="snd" data-act="cmt">发送</a></div></div>`;
  };
  P.compose = (o) => `<div class="app soc ${o.app}">${nb('发布', '<a data-act="publish" class="pub">发布</a>')}<div class="body form">${o.app === 'xhs' ? '<label>标题(可选)<input id="pt"></label>' : ''}<label>正文<textarea id="pb" rows="7" placeholder="分享你的想法…"></textarea></label>${o.app === 'pyq' ? '' : '<label>话题(空格分隔,可选)<input id="pg"></label>'}<label>配图</label><a class="upbtn" data-act="cimg">📁 选择图片</a>${o.img ? `<img class="pimg" src="${esc(o.img)}">` : ''}<button data-act="ghost" style="background:#5e5ce6">${loading === 'ghost' ? '正在替你写…' : '✨ 让 AI 替我写'}</button><p class="tip">正文里先写几个字,AI 会按这个方向写;写完还能再改。</p><p class="tip">发布后,下次点 ↻ 刷新时大家会来评论${S.cmtNow ? '(已开启"立即获得回复")' : ''}</p></div></div>`;
  // 搜索聊天记录(含已归档的旧消息); 从某个聊天的 ··· 进来只搜这个聊天, 从微信列表进来搜全部
  P.csearch = (o) => {
    const q = (o.q || '').trim(), ql = q.toLowerCase(), res = [];
    if (q) (o.cid ? [contact(o.cid)] : D.contacts).forEach((c) => { ((D.archive || {})[c.id] || []).concat(chatOf(c.id)).forEach((m) => { if (m.from === 'sys') return; const t = msgText(m, c); if (t.toLowerCase().includes(ql)) res.push({ c, m, t }); }); });
    res.sort((x, y) => y.m.ts - x.m.ts);
    const dt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${hm(t)}`; };
    return `<div class="app">${nb(o.cid ? '搜索 · ' + esc(cname(contact(o.cid))) : '搜索聊天记录')}<div class="body"><div class="srch"><input id="csq" placeholder="输入关键词" value="${esc(q)}" enterkeyhint="search"><a data-act="csgo">搜索</a></div>${res.slice(0, 80).map((r) => `<div class="row" data-act="csopen" data-cid="${r.c.id}" data-id="${r.m.id || ''}">${av(cavatar(r.c), cname(r.c))}<div><b>${esc(r.m.from === 'me' ? userName() : r.m.who || cname(r.c))}${o.cid ? '' : ' · ' + esc(cname(r.c))}</b><p>${esc(r.t.slice(0, 90))}</p></div><small>${dt(r.m.ts)}</small></div>`).join('') || `<p class="emp">${q ? '没有找到' : '可以搜文字、语音、图片描述、转账备注等'}</p>`}${res.length > 80 ? `<p class="emp">共 ${res.length} 条,只显示最近 80 条</p>` : ''}</div></div>`;
  };
  // 相册: 聊天里发过/收到的照片, 朋友圈、小红书、X 的配图(生成的和自己上传的)
  const albumList = () => {
    const out = [], seen = new Set(), add = (u, t, ts, by) => { if (u && !seen.has(u)) { seen.add(u); out.push({ u, t: String(t || ''), ts: ts || 0, by: by || '' }); } };
    D.contacts.forEach((c) => ((D.archive || {})[c.id] || []).concat(D.chats[c.id] || []).forEach((m) => { if (m.type === 'image' && m.url) add(m.url, m.text, m.ts, m.from === 'me' ? userName() : m.who || cname(c)); }));
    Object.keys(D.feeds || {}).forEach((k) => ((D.feeds[k] || {}).posts || []).forEach((p) => add(p.imgUrl, p.content || p.title, p.ts, p.author)));
    Object.keys(D.cmoms || {}).forEach((k) => (D.cmoms[k] || []).forEach((p) => add(p.imgUrl, p.content, p.ts, p.author)));
    return out.sort((x, y) => y.ts - x.ts);
  };
  P.album = (o) => {
    const l = albumList(), x = o.i != null ? l[o.i] : null;
    if (x) return `<div class="app phv">${nb(`${o.i + 1} / ${l.length}`)}<div class="body"><img data-act="zoom" src="${esc(x.u)}"><p>${esc(x.by)}${x.ts ? ' · ' + ago(x.ts) : ''}</p>${x.t ? `<p>${esc(x.t.slice(0, 140))}</p>` : ''}<div class="tbtn"><a data-act="phnav" data-d="-1">‹ 上一张</a><a data-act="phwall" data-u="${esc(x.u)}" style="background:#34c759">设为壁纸</a><a data-act="phnav" data-d="1">下一张 ›</a></div></div></div>`;
    return `<div class="app">${nb('相册')}<div class="body">${l.length ? `<div class="albg">${l.map((p, i) => `<a data-act="phopen" data-i="${i}"><img src="${esc(p.u)}" loading="lazy"></a>`).join('')}</div>` : '<p class="emp">还没有照片<br>聊天里发的图片、朋友圈 / 小红书 / X 的配图会自动收进这里</p>'}</div></div>`;
  };
  P.find = (o) => {
    const cid = o.cid || soloId(), c = contact(cid), l = (D.loc[cid] || {}).now, hist = (D.loc[cid] || { hist: [] }).hist, ld = loading === 'loc';
    return `<div class="app find">${nb('查找', `<a data-act="locate" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="map">${l ? `<span class="pin">${av(cavatar(c), cname(c))}</span><span class="pulse"></span>` : ''}</div>
<div class="ppl">${D.contacts.filter((x) => !x.group).map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(cname(x))}</a>`).join('')}</div>
<div class="card">${l ? `<h3>${esc(l.place)}</h3><p>${esc(l.address)}</p><p>${esc(l.doing)}</p><small>${esc(l.distance)} · 🔋${l.battery}% · ${hm(l.ts)} 更新</small>` : `<p class="emp">${ld ? '正在定位…' : '点右上角 ↻ 定位 ' + esc(cname(c))}</p>`}</div>
${hist.length ? '<h4>历史位置</h4>' + hist.map((h) => `<div class="row"><div><b>${esc(h.place)}</b><p>${esc(h.doing)}</p></div><small>${hm(h.ts)}</small></div>`).join('') : ''}</div></div>`;
  };
  const songRow = (t, i, src) => `<div class="row" data-act="mplay" data-i="${i}" data-src="${src}"><i class="no">${M.cur && M.cur.id === t.id ? '♪' : i + 1}</i><div><b>${esc(t.name)}</b><p>${esc(t.artist)}</p></div><small data-act="fav" data-i="${i}" data-src="${src}">${isFav(t) ? '♥' : '♡'}</small></div>`;
  const sharedHtml = () => {
    const l = sharedList(), ch = charName(), min = (S.sharedMin || {})[ch] || 0;
    const rows = l.map((t, i) => `<div class="row" data-act="mplay" data-i="${i}" data-src="shared"><i class="no">${M.cur && M.cur.id === t.id ? '♪' : t.by === 'ta' ? '💬' : i + 1}</i><div><b>${esc(t.name)}</b><p>${esc(t.artist)} · ${t.by === 'ta' ? esc(ch) + ' 点的' : '一起听过'}${t.n > 1 ? ' ' + t.n + ' 次' : ''}${t.say ? ` · “${esc(t.say)}”` : ''}</p></div><small data-act="shdel" data-i="${i}" style="font-size:14px;color:#c7c7cc">✕</small></div>`).join('');
    return `<h4>🎧 和 ${esc(ch)} 的共享歌单 · ${l.length} 首${min ? ' · 一起听了 ' + min + ' 分钟' : ''}${l.length ? ' <a data-act="shall" style="color:#fa233b">▶ 一起听这张歌单</a>' : ''}</h4>${rows || `<p class="emp">在播放页点"邀请 ${esc(ch)} 一起听",听过的歌会自动收进这里</p>`}`;
  };
  P.music = (o) => `<div class="app mus">${nb('音乐')}<div class="body"><div class="srch"><input id="mq" placeholder="搜索歌曲、歌手" value="${esc(o.q || '')}" enterkeyhint="search"><a data-act="msrv">${S.server === 'netease' ? '网易云' : 'QQ音乐'}</a><a data-act="msearch">搜索</a></div>
${loading === 'ms' ? '<p class="emp">搜索中…</p>' : M.res.length ? '<h4>搜索结果</h4>' + M.res.map((t, i) => songRow(t, i, 'res')).join('') : ''}${sharedHtml()}<h4>我喜欢的</h4>${S.favs.map((t, i) => songRow(t, i, 'fav')).join('') || '<p class="emp">搜到歌后点 ♡ 收藏</p>'}</div>
${M.cur ? `<div class="mini" data-act="player"><span class="cvr">${M.cur.pic ? `<img src="${esc(M.cur.pic)}" onerror="this.remove()">` : ''}</span><div><b>${esc(M.cur.name)}</b><p>${esc(M.cur.artist)}</p></div><a data-act="mtoggle">${M.audio && !M.audio.paused ? '❚❚' : '▶'}</a></div>` : ''}</div>`;
  P.player = () => {
    const t = M.cur; if (!t) return P.music({});
    const g = M.tog, ch = charName(), playing = M.audio && !M.audio.paused;
    const top2 = g ? `<div class="tog">${av(S.myAvatar || userAvatar(), userName())}<s></s>🎧<s></s>${av(cavatar(contact('main')), ch)}</div><p class="togt">和 ${esc(ch)} 一起听了 ${togMin()} 分钟</p>` : '';
    const say = g && (g.say || g.talking) ? `<div class="togs">${av(cavatar(contact('main')), ch)}<span>${g.talking && !g.say ? '…' : esc(g.say)}</span></div>` : '';
    const btn = g ? `<div class="togb"><a data-act="togpick">${g.talking ? '…' : 'TA 来点歌'}</a><a data-act="togtalk">聊聊这首</a><a data-act="togend" class="on">结束一起听</a></div>` : `<div class="togb"><a data-act="togstart" class="on">🎧 邀请 ${esc(ch)} 一起听</a></div>`;
    return `<div class="app ply">${nb('')}<div class="body">${top2}<div class="vinyl ${playing ? 'on' : ''}"><span>${t.pic ? `<img src="${esc(t.pic)}" onerror="this.remove()">` : ''}♪</span></div><h3>${esc(t.name)}</h3><p>${esc(t.artist)}</p><div class="lyr">${lyrHtml()}</div>${say}<div class="pg" data-act="seek"><i></i></div>
<div class="ctl"><a data-act="fav" data-src="cur">${isFav(t) ? '♥' : '♡'}</a><a data-act="mprev">⏮</a><a class="pp" data-act="mtoggle">${playing ? '❚❚' : '▶'}</a><a data-act="mnext">⏭</a><a data-act="mshare">↗</a></div>${btn}</div></div>`;
  };
  // 设置: 首页是分类列表, 点进去才是各项设置("全部展开"= 以前的长页面)
  P.set = (o) => {
    // 上传按钮放在输入框的 <label> 外面、单独一整行: 之前是标签里一个很小的右浮动链接, 点偏一点就变成聚焦输入框
    const f = (k, lb, ph, type) => `<label>${lb}<input data-set="${k}" ${type === 'n' ? 'type="number" step="any"' : type === 'pw' ? 'type="password"' : ''} value="${esc(S[k] == null ? '' : S[k])}" placeholder="${esc(ph || '')}"></label>${type === 'up' ? `<a class="upbtn" data-act="up" data-k="${k}">📁 上传图片</a>` : ''}`;
    const tg = (k, lb) => `<label class="tg">${lb}<input type="checkbox" data-set="${k}" ${S[k] ? 'checked' : ''}><i></i></label>`;
    const aud = (k, lb) => f(k, lb, '留空用默认声音;也可以填音频链接(mp3 等)') + `<a class="upbtn" data-act="upaud" data-k="${k}">📁 上传音频(只保存在这台设备)</a><a class="upbtn" data-act="tonetest" data-k="${k}">▶ 试听</a>`;
    const el = isEl(), nai = S.imgProv === 'nai';
    const ttsRows = `<label>语音服务商<select data-set="ttsProv"><option value="minimax" ${el ? '' : 'selected'}>MiniMax</option><option value="eleven" ${el ? 'selected' : ''}>ElevenLabs (11Labs)</option></select></label>` + (el
      ? f('elKey', 'ElevenLabs API Key', '', 'pw') + f('elHost', '接口域名', 'https://api.elevenlabs.io') + f('elModel', '模型', 'eleven_multilingual_v2 / eleven_flash_v2_5 / eleven_v3') + '<a class="upbtn" data-act="getmodels" data-k="tts">拉取模型列表</a>' + f('elVoice', 'TA 的默认音色 voice_id', '点下面的按钮选择,或手动粘贴') + '<a class="upbtn" data-act="elpick" data-k="elVoice">拉取音色并选择(TA 的)</a>' + f('elUserVoice', '我的音色 voice_id', '可留空') + '<a class="upbtn" data-act="elpick" data-k="elUserVoice">拉取音色并选择(我的)</a>'
      : f('ttsHost', '接口域名', 'https://api.minimaxi.com(国际版 https://api.minimax.io)') + f('ttsKey', 'API Key', '', 'pw') + f('ttsGroup', 'GroupId(旧版接口需要,可留空)', '') + f('ttsModel', '模型', 'speech-02-hd') + '<a class="upbtn" data-act="getmodels" data-k="tts">选择模型</a>' + f('ttsVoice', 'TA 的默认音色 voice_id', 'female-shaonv') + f('ttsUserVoice', '我的音色 voice_id', 'male-qn-qingse'));
    const main = isMain();
    const modeBox = `<div class="mseg"><a data-act="mode" data-m="phone" class="${main ? '' : 'on'}">📱 小手机模式</a><a data-act="mode" data-m="main" class="${main ? 'on' : ''}">💬 正文气泡模式</a></div><p class="mtip">${main
      ? '正文照常写剧情,手机消息以气泡的形式穿插在正文中间。手机里发的消息会写进正文,由正文的 AI 回复;微信聊天不单独调用 API,写好几条后点 ↑ 一起发到正文。'
      : '手机自己向 AI 请求回复,聊天留在手机里,不占正文楼层,也不会掉格式。'}</p>${main
      ? ''
      : tg('autoReply', '发消息后自动让对方回复(关掉后点 ↑ 或"让TA说话"才回)') + tg('idleOn', '很久没动静时,TA 偶尔主动发微信找我') + (S.idleOn ? f('idleMin', '多少分钟没动静算"很久"(最少 5)', '30', 'n') : '') + tg('sync', '把微信记录同步给主线剧情') + tg('inline', '正文里出现手机内容时,也渲染成气泡')}`;
    const imgRows = `<label>生图服务<select data-set="imgProv"><option value="openai" ${nai ? '' : 'selected'}>OpenAI 兼容接口</option><option value="nai" ${nai ? 'selected' : ''}>NovelAI (NAI)</option></select></label>` + (nai
      ? f('naiKey', 'NovelAI Token(留空 = 使用酒馆里已经保存的 NovelAI 密钥)', 'pst-...', 'pw') + f('naiModel', '模型', 'nai-diffusion-4-5-full') + '<a class="upbtn" data-act="getmodels" data-k="img">选择模型</a>' + f('naiSize', '尺寸(宽x高)', '832x1216 竖图 / 1216x832 横图 / 1024x1024 方图') + f('naiSteps', '步数(超过 28 会额外消耗点数)', '28', 'n') + f('naiScale', '提示词相关度(Scale)', '5', 'n') + f('naiSampler', '采样器', 'k_euler_ancestral') + f('naiNeg', '负面提示词(留空用默认)', 'lowres, bad anatomy, bad hands, worst quality …') + f('imgStyle', '固定画风 / 质量词前缀(英文 tag,可选)', 'masterpiece, best quality, very aesthetic') + '<p class="tip">需要 NovelAI 订阅账号。Token 在 NovelAI 网站的 设置 → Account → Get Persistent API Token 里获取;已经在酒馆里连接过 NovelAI 的可以留空。</p>'
      : f('imgUrl', '接口地址', 'https://xxx/v1 或完整的 /v1/images/generations') + f('imgKey', '密钥', 'sk-...', 'pw') + f('imgModel', '模型', 'dall-e-3 / flux / gpt-image-1 …') + '<a class="upbtn" data-act="getmodels" data-k="img">🔄 拉取模型列表</a>' + f('imgSize', '尺寸', '1024x1024') + f('imgStyle', '固定画风前缀(英文,可选)', 'photo, iphone snapshot, natural light')) + tg('imgAuto', '刷新时自动给前 3 条帖子生成配图');
    const SEC = [
      ['me', '👤', '个人资料', '昵称、头像、零钱余额', `${f('nick', '我的昵称', '留空则使用酒馆用户名')}${f('myAvatar', '我的头像链接', '留空则使用酒馆头像', 'up')}<label>零钱余额<input data-bal type="number" value="${money(D.balance)}"></label>`],
      ['look', '🎨', '外观', '壁纸、聊天背景、挂饰、气泡颜色、手机大小', `${f('wall', '主屏壁纸', '留空使用默认壁纸', 'up')}${f('lockBg', '锁屏壁纸', '留空则和主屏相同', 'up')}${f('chatBg', '聊天背景', '留空为默认', 'up')}${f('pyqCover', '朋友圈封面', '留空为默认', 'up')}${tg('charmOn', '显示手机挂饰')}${f('charm', '挂饰吊坠(emoji 或图片)', '🧸', 'up')}<label>串珠颜色<input type="color" data-set="bead" value="${esc(S.bead)}"></label><label>我的气泡颜色<input type="color" data-set="bubbleColor" value="${esc(S.bubbleColor || '#95ec69')}"></label>${tg('autoDark', '夜间自动切换深色模式(22:00-07:00)')}${tg('lock', '显示锁屏和通知')}${f('zoom', '手机大小(0.5 ~ 1,越小越不挡屏幕)', '1')}`],
      ['role', '🎭', '人设与多人卡', '补充人设、说话风格、多人卡角色名单', `<p class="tip">当前角色:${esc(charName())}</p><label>补充人设 / 说话风格(只对这个角色生效,所有手机功能都会带上)<textarea data-persona rows="4" placeholder="例:说话冷淡简短,从不用表情包;叫我&quot;喂&quot;;不会主动转账;生气时只回句号">${esc(personaExtra())}</textarea></label>${stGroup() ? `<p class="wm2" style="text-align:left;margin:10px 0 0">当前是酒馆群聊,成员自动读取:${esc(cast().join('、'))}。主聊天就是群聊,每个成员也有单独的联系人。</p>` : `<label>多人卡:这张卡里的角色名(用逗号分隔;填 2 个以上,主聊天会变成群聊,每个角色另有单独的联系人)<input data-cast value="${esc(cast().join(','))}" placeholder="例如:沈砚,周屿,林晚"></label>`}`],
      ['chat', '💬', '聊天模式', '小手机模式 / 正文气泡模式、自动回复、聊天总结', `${modeBox}${inlineOn() ? tg('inlineStrong', '每一楼都强调手机格式(旧行为;开了容易每层楼都出气泡)') : ''}${tg('autoSum', '智能总结聊天记录(每20条总结一次,5次后二次总结)')}`],
      ['noti', '🔔', '通知与铃声', '提示音、震动、来电铃声', `${tg('sound', '新消息提示音')}${aud('tone', '消息提示音')}${tg('vib', '新消息和来电时震动(安卓手机浏览器;iPhone 不支持)')}<a class="upbtn" data-act="tonetest" data-k="vib">📳 试一下震动</a><h4>来电</h4>${tg('callIn', 'TA 可以主动给我打电话(小手机模式;可接听或拒绝)')}${aud('ring', '来电铃声(响到接听或挂断)')}`],
      ['ai', '🤖', 'AI 接口', '默认跟随酒馆当前 API;也可以单独指定接口', `${tg('api', '允许小手机调用 API(关闭后社交、查找、通话等都不再请求 AI)')}${tg('usePreset', '生成时使用酒馆预设(需要破限时开启)')}${tg('aiStream', '手机请求使用流式(接口只支持流式时开启;遇到 not valid JSON 报错会自动开启)')}${f('ctxN', '参考主线剧情的楼层数', '', 'n')}${f('histN', '参考微信记录条数', '', 'n')}<h4>独立 API(可选,留空则用酒馆当前 API)</h4>${f('apiUrl', '接口地址', 'https://xxx/v1')}${f('apiKey', '密钥', 'sk-...', 'pw')}${f('apiModel', '模型名', '可手动填写,或点下面的按钮选择')}<a class="upbtn" data-act="getmodels" data-k="api">🔄 拉取模型列表</a>`],
      ['soc', '🌐', '社交平台', '朋友圈、小红书、X、购物', `${tg('aiPost', '允许 AI 替我发帖(朋友圈 / 小红书 / X,会标注"AI 代发")')}${tg('cmtNow', '我发帖/评论后立即获得回复(关掉则等下次刷新时一起回复,省 API)')}${tg('xAdult', 'X 以成人向内容为主(仅限成年角色)')}${tg('shopAdult', '购物/外卖可以出现成人用品(仅限成年角色)')}`],
      ['img', '🖼️', '生图', '朋友圈 / X / 小红书配图:OpenAI 兼容接口或 NovelAI', imgRows],
      ['tts', '🎙️', '语音', 'MiniMax / ElevenLabs 朗读语音消息', `${tg('ttsOn', '开启语音:点语音消息会朗读')}${tg('ttsAuto', '对方发来语音消息时自动播放')}${ttsRows}${f('ttsSpeed', el ? '语速(0.7~1.2)' : '语速(0.5~2)', '1', 'n')}<p class="tip">每个联系人可在聊天右上角 ··· 里单独设置音色</p><button data-act="ttstest" style="background:#5e5ce6">试听 TA 的声音</button>`],
      ['other', '🧩', '其他', '偷看手机、一起听歌、日记、表情包线路、音乐接口', `${tg('peekMe', '允许 TA 偷看我的手机(备忘录、我发过的照片,剧情里 TA 有机会时能看到)')}${tg('listenTalk', '一起听歌时 TA 会对每首歌说句话(每首调用一次 API)')}${tg('diaryOn', '随机让 TA 写日记(偶尔自己写一篇备忘录)')}<label>表情包线路(图片裂了就换)<select data-set="cdn">${CDNS.map((c, i) => `<option value="${i}" ${+S.cdn === i ? 'selected' : ''}>线路${i + 1} · ${c.split('/')[2]}</option>`).join('')}</select></label><label>音乐接口(一行一个,按顺序尝试)<textarea data-set="musicApi" rows="4">${esc(S.musicApi.join('\n'))}</textarea></label>`],
      ['data', '💾', '数据与诊断', '多端同步、导入导出、密钥保存位置、清空', `<p class="tip">多端同步:聊天里的手机数据跟着聊天存在酒馆;设置(人设、歌单、表情、音色、各 API 密钥等)也会自动存到酒馆服务器,换设备登录同一个酒馆、刷新页面就能读到。手机位置和大小、阅读里的小说、上传的铃声只留在本机。</p>${tg('keyLocal', 'API 密钥和独立接口地址只存在本机(不同步到酒馆服务器;换设备要重新填)')}<button data-act="expd" style="background:#34c759">导出手机数据(本聊天 + 设置)</button><button data-act="impd" style="background:#ff9f0a">导入手机数据</button><p class="tip">导出文件不含各种 API 密钥;导入会覆盖本聊天的手机数据。阅读里的小说存在本机,不随数据导出。</p>
<button data-act="diag" style="background:#007aff">诊断正文气泡(结果可发给作者)</button><button class="danger" data-act="wipe">清空本聊天的手机数据</button>`],
    ];
    const foot = `<p class="wm2">© ${WM} · 原创脚本,禁止抄袭、盗用与倒卖</p>`;
    const row = (id, ico, t, sub) => `<div class="row srow" data-act="setsec" data-s="${id}"><i>${ico}</i><div><b>${t}</b><p>${sub}</p></div><small>›</small></div>`;
    if (!o.id) return `<div class="app set">${nb('设置')}<div class="body">${SEC.map((s) => row(s[0], s[1], s[2], s[3])).join('')}${row('all', '📋', '全部展开', '在一页里显示所有设置')}${foot}</div></div>`;
    const one = SEC.find((s) => s[0] === o.id);
    return `<div class="app set">${nb(one ? one[2] : '全部设置')}<div class="body form">${one ? one[4] : SEC.map((s) => `<h4>${s[1]} ${s[2]}</h4>${s[4]}`).join('')}${foot}</div></div>`;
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
  P.call = (o) => { const c = contact(o.cid); return `<div class="app call"><div class="body"><div class="cav">${av(cavatar(c), cname(c))}</div><h3>${esc(cname(c))}</h3><p class="cst">${o.st === 'in' ? (o.video ? '邀请你视频通话…' : '邀请你语音通话…') : o.st === 'ring' ? '正在呼叫…' : o.st === 'no' ? '对方未接听' : (o.video ? '视频通话中' : '语音通话中')}</p><div class="clog">${o.log.map((l) => `<p class="${l.me ? 'me' : ''}">${esc(l.t)}</p>`).join('')}${o.wait && o.st === 'on' ? '<p>…</p>' : ''}</div></div>${o.st === 'on' ? '<div class="inp"><input id="cli" placeholder="对着电话说点什么…" enterkeyhint="send"><a class="snd" data-act="csay">说</a></div>' : ''}${o.st === 'in' ? '<div class="cbtn"><a class="hang" data-act="hang">✆</a><a class="hang ans" data-act="callok">✆</a></div>' : '<a class="hang" data-act="hang">✆</a>'}</div>`; };
  const PEEK = { memo: ['备忘录', '备忘录里的 5 条内容(待办、随手记、没发出去的话等)'], album: ['相册', '相册里最近的 6 张照片(title 写一个代表照片的 emoji,content 写照片内容描述)'], web: ['浏览记录', '浏览器最近的 7 条浏览或搜索记录'], buy: ['购物记录', '最近的 5 条购物或外卖订单(content 里写金额和备注)'], av: ['MissAV', '在成人视频网站上最近的 6 条观看记录(title 写片名,content 写标签、时长,以及一句TA为什么点开或看到哪里的备注;只写到片名和标签的程度,不要写露骨细节;内容不得涉及未成年人或在校学生;如果按设定TA未成年或绝不会看这类内容,就只输出空数组 [])'] };
  const genPeek = (cid, kind) => kind === 'mom' ? genMoms(cid) : withLoad('peek', async () => {
    const name = cname(contact(cid));
    const j = await aiJSON(`【查看手机】现在不是写小说。请根据人设、世界观和当前剧情,生成「${name}」手机${PEEK[kind][1]},要符合TA的性格和最近的经历,可以透露TA没说出口的心思。只输出 JSON 数组,不要其他文字:[{"title":"标题","content":"内容","time":"时间,如 昨天 23:41"}]`, `生成${name}的${PEEK[kind][0]}。`);
    const arr = (Array.isArray(j) ? j : j.items || []).map((x) => ({ title: String(x.title || ''), content: String(x.content || ''), time: String(x.time || '') }));
    if (!arr.length) throw new Error(kind === 'av' ? 'TA 的手机里没有这类记录' : '没有生成出内容,请重试');
    (D.peek[cid] || (D.peek[cid] = {}))[kind] = arr; saveD();
  });
  /* 随机让 TA 写日记: 15% 概率, 最多 30 分钟触发一次 */
  let diaryT = 0;
  function tryDiary() {
    if (!S.diaryOn || !S.api || Date.now() - diaryT < 1800000) return;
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
    const j = await aiJSON(`【查看手机·TA的朋友圈】现在不是写小说。请根据人设、世界观和当前剧情,生成「${name}」自己发过的 4~6 条微信朋友圈(从近到远),要符合TA的性格、发圈习惯和最近的经历。其中可以有"仅自己可见"或"部分可见(屏蔽了${userName()})"的,写TA不想让${userName()}看到的心思;按人设很少发圈的人就少发、写得克制。只输出 JSON 数组,不要其他文字:[{"content":"配文","pic":"配图画面描述,可为空","emoji":"一个代表配图的emoji","vis":"公开 / 仅自己可见 / 部分可见","ago":"距今多少分钟,数字","likers":["点赞的熟人"],"comments":[{"user":"熟人","text":"评论"}]}]`, `看看${name}的朋友圈。`);
    if (D !== dref) return;
    const arr = (Array.isArray(j) ? j : j.posts || []).map((x) => { const p = normPost(Object.assign({}, x, { author: name, likes: 0 })); p.vis = String(x.vis || '公开'); p.ts = Date.now() - (Math.abs(parseInt(x.ago, 10)) || 60) * 60000; return p; }).filter((p) => p.content);
    if (!arr.length) throw new Error('没有生成出内容,请重试');
    D.cmoms = D.cmoms || {};
    D.cmoms[cid] = arr.filter((p) => !/公开/.test(p.vis)).concat(D.cmoms[cid] || []).slice(0, 20);
    const f = feed('pyq'); f.posts = f.posts.concat(arr.filter((p) => /公开/.test(p.vis))).sort((a, b) => b.ts - a.ts).slice(0, 40);
    saveD();
  });
  const momsOf = (cid) => { const name = cname(contact(cid)); return feed('pyq').posts.filter((p) => p.author === name).concat((D.cmoms || {})[cid] || []).sort((a, b) => b.ts - a.ts); };
  const momHtml = (p, c) => `<div class="pq">${av(cavatar(c), cname(c))}<div><b class="pqn">${esc(p.author)}</b><p>${esc(p.content)}</p>${picHtml(p)}<div class="pqf"><small>${ago(p.ts)}${p.vis && !/公开/.test(p.vis) ? ' · 🔒' + esc(p.vis) : ''}</small></div>${(p.likers || []).length || p.comments.length ? `<div class="pqbox">${(p.likers || []).length ? `<p class="lk">♡ ${esc(p.likers.join(', '))}</p>` : ''}${p.comments.map((cm) => `<p><b>${esc(cm.user)}</b>${cm.to ? `回复<b>${esc(cm.to)}</b>` : ''}: ${esc(cm.text)}</p>`).join('')}</div>` : ''}</div></div>`;
  P.peek = (o) => {
    const cid = o.cid || soloId(), k = o.k || 'memo', list = (D.peek[cid] || {})[k] || [], ld = loading === 'peek';
    if (k === 'mom') {
      const c = contact(cid), ms = momsOf(cid);
      return `<div class="app peek pyqv">${nb(esc(cname(c)) + ' 的手机', `<a data-act="peekgo" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="ppl">${D.contacts.filter((x) => !x.group).map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(cname(x))}</a>`).join('')}</div><div class="ppl">${Object.keys(PEEK).map((x) => `<a data-act="peekk" data-k="${x}" class="${x === k ? 'on' : ''}">${PEEK[x][0]}</a>`).join('')}</div><div class="pcov" style="height:170px;margin-top:10px"></div><div class="pme" style="margin-bottom:14px"><b>${esc(cname(c))}</b>${av(cavatar(c), cname(c))}</div>${ms.map((p) => momHtml(p, c)).join('') || `<p class="emp">${ld ? '正在偷看…' : '点右上角 ↻ 看看 TA 发过的朋友圈'}</p>`}</div></div>`;
    }
    return `<div class="app peek">${nb(esc(cname(contact(cid))) + ' 的手机', `<a data-act="peekgo" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="ppl">${D.contacts.filter((x) => !x.group).map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(cname(x))}</a>`).join('')}</div><div class="ppl">${Object.keys(PEEK).map((x) => `<a data-act="peekk" data-k="${x}" class="${x === k ? 'on' : ''}">${PEEK[x][0]}</a>`).join('')}</div><div style="height:10px"></div>${k === 'album' ? `<div class="alb">${list.map((i) => `<div data-act="exp"><i>${esc(i.title.slice(0, 4))}</i><p>${esc(i.content)}</p><small>${esc(i.time)}</small></div>`).join('')}</div>` : list.map((i) => `<div class="pk" data-act="exp"><b>${esc(i.title)}</b><p>${esc(i.content)}</p><small>${esc(i.time)}</small></div>`).join('')}${list.length ? '' : `<p class="emp">${ld ? '正在偷看…' : '点右上角 ↻ 看看 TA 的' + PEEK[k][0]}</p>`}</div></div>`;
  };
  P.cal = (o) => {
    const cs = cast(), pw = cs.length > 1 ? (cs.includes(o.pw) ? o.pw : cs[0]) : '';
    const now = new Date(), y = now.getFullYear(), m = now.getMonth(), today = new Date(y, m, now.getDate());
    const marks = new Set(D.days.map((d) => { const t = new Date(d.date); return t.getMonth() === m ? t.getDate() : 0; }));
    let cells = '<i></i>'.repeat(new Date(y, m, 1).getDay());
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) cells += `<i class="${d === now.getDate() ? 'td' : ''} ${marks.has(d) ? 'mk' : ''}">${d}</i>`;
    const left = (s) => { const t = new Date(s); if (isNaN(t)) return ''; const past = Math.floor((today - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5); let x = new Date(y, t.getMonth(), t.getDate()); if (x < today) x = new Date(y + 1, t.getMonth(), t.getDate()); const n = Math.round((x - today) / 864e5); return (past > 0 ? `已经 ${past} 天 · ` : '') + (n === 0 ? '就是今天 🎉' : `还有 ${n} 天`); };
    return `<div class="app cal">${nb('日历', '<a data-act="addday">＋</a>')}<div class="body"><div class="card"><h3>${y}年${m + 1}月</h3><div class="cg">${'日一二三四五六'.split('').map((x) => `<b>${x}</b>`).join('')}${cells}</div></div><h4>纪念日</h4>${D.days.map((d, i) => `<div class="row"><div><b>${esc(d.name)}</b><p>${esc(d.date)} · ${left(d.date)}</p></div><small data-act="delday" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 添加纪念日</p>'}${pw ? `<h4>日常日程</h4><div class="ppl" style="padding:0 0 4px">${cs.map((n) => `<a data-act="planw" data-n="${esc(n)}" class="${n === pw ? 'on' : ''}">${esc(n)}</a>`).join('')}</div>` : ''}<h4>${esc(pw || charName())} 的日常日程 <a data-act="plan" style="color:#007aff">${loading === 'plan' ? '生成中…' : '↻ 生成'}</a></h4>${planOf(pw).map((p) => `<div class="pl"><small>${esc(p.time)}</small><span>${esc(p.thing)}</span></div>`).join('')}</div></div>`;
  };
  const PLAT = { 外卖: '美团外卖', 网购: '淘宝', 京东: '京东' };
  P.shop = (o) => {
    const tab = o.tab || 'res', ld = loading === 'shop';
    const card = (g, i) => `<div class="gd"><div class="gim">${esc(g.emoji)}</div><div><b>${esc(g.name)}</b><p>${esc(g.desc)}</p><div class="gp"><strong>¥${money(g.price)}</strong><small>${esc(g.sales || '')}</small></div><small style="font-size:11px;color:#a0a0a5">${esc(g.shop || '')} · ${esc(g.plat || '淘宝')}</small><div class="gb"><a data-act="buy" data-i="${i}">自己买</a><a class="g1" data-act="buy" data-i="${i}" data-k="gift">送TA</a><a class="g2" data-act="buy" data-i="${i}" data-k="ask">找TA付</a></div></div></div>`;
    const ords = (D.orders || []).map((x) => `<div class="row"><i class="gi">${esc(x.emoji)}</i><div><b>${esc(x.name)}</b><p>${esc(x.plat)} · ${{ self: '自己买的', gift: '送给' + esc(charName()), ask: '请 ' + esc(charName()) + ' 代付', got: esc(charName()) + ' 送我的' }[x.kind] || ''} · ${new Date(x.ts).toLocaleString()}</p></div><small>¥${money(x.price)}</small></div>`).join('') || '<p class="emp">还没有订单</p>';
    return `<div class="app shop">${nb('外卖 · 购物')}<div class="body"><div class="srch"><input id="shq" placeholder="奶茶 / 鲜花 / 礼物 / ${S.shopAdult ? '情趣内衣' : '零食'}…" value="${esc(o.q || '')}" enterkeyhint="search"><a data-act="shopgo">${ld ? '搜索中…' : '搜索'}</a></div><div class="ptab"><a data-act="shoptab" data-t="res" class="${tab === 'res' ? 'on' : ''}">商品</a><a data-act="shoptab" data-t="ord" class="${tab === 'ord' ? 'on' : ''}">我的订单</a></div>${tab === 'ord' ? ords : D.shop.length ? `<div class="sgd">${D.shop.map(card).join('')}</div>` : `<p class="emp">${ld ? '搜索中…' : '搜一下,看看有什么'}</p>`}</div></div>`;
  };
  P.lock = () => `<div class="home lock" data-act="unlock"><div class="wd"><p>${dayStr(new Date())}</p><h1>${hm()}</h1></div><div class="nts">${notes.slice(0, 4).map((n) => `<div class="nt1" data-act="${n.app ? 'open' : 'chat'}" data-app="${n.app || ''}" data-cid="${n.cid}"><b>${n.app ? '🧿' : '💬'} ${esc(n.name)}</b><p>${esc(n.text)}</p></div>`).join('')}</div><p class="ul">轻点解锁</p><p class="wm">${WM}</p></div>`;

  /* ---------- 阅读 / 游戏 ---------- */
  const IDB = { run(mode, f) { return new Promise((res, rej) => { const r = win.indexedDB.open('myphone', 1); r.onupgradeneeded = () => r.result.createObjectStore('books'); r.onerror = () => rej(r.error); r.onsuccess = () => { const tx = r.result.transaction('books', mode); const q = f(tx.objectStore('books')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }; }); } };
  const rtop = () => { const b = view.querySelector('.body'); if (b) b.scrollTop = 0; };
  const pageEnd = (t, pos) => { if (pos + 1100 >= t.length) return t.length; const k = t.indexOf('\n', pos + 600); return k < 0 || k > pos + 1100 ? pos + 900 : k + 1; };
  P.book = () => `<div class="app">${nb('阅读', '<a data-act="addbook">＋</a>')}<div class="body">${S.books.map((b, i) => `<div class="row" data-act="openbook" data-i="${i}"><i class="gi">📖</i><div><b>${esc(b.title)}</b><p>读到 ${b.len ? Math.floor((b.pos / b.len) * 100) : 0}% · ${Math.round(b.len / 1000) / 10} 万字</p></div><small data-act="delbook" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 导入 txt 小说</p>'}</div></div>`;
  P.read = (o) => { const b = S.books[o.i]; return `<div class="app read">${nb(esc(b.title), '<a data-act="toc">☰</a>')}<div class="body">${o.text.slice(b.pos, pageEnd(o.text, b.pos)).split(/\n+/).filter((x) => x.trim()).map((x) => `<p>${esc(x.trim())}</p>`).join('')}</div><div class="rbar"><a data-act="rprev">‹ 上一页</a><a data-act="rshare">分享给TA</a><span>${((b.pos / (b.len || 1)) * 100).toFixed(1)}%</span><a data-act="rnext">下一页 ›</a></div></div>`; };
  P.toc = (o) => `<div class="app">${nb('目录')}<div class="body">${o.list.map((c) => `<div class="row" data-act="tocgo" data-pos="${c.pos}"><div><b>${esc(c.t)}</b></div></div>`).join('') || '<p class="emp">没有识别到章节标题</p>'}</div></div>`;
  const GN = 13, GD = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function gline(b, i, p, dx, dy) { let n = 1, open = 0; const x0 = i % GN, y0 = (i / GN) | 0; for (const s of [1, -1]) { let x = x0 + dx * s, y = y0 + dy * s; while (x >= 0 && y >= 0 && x < GN && y < GN && b[y * GN + x] === p) { n++; x += dx * s; y += dy * s; } if (x >= 0 && y >= 0 && x < GN && y < GN && !b[y * GN + x]) open++; } return [n, open]; }
  const gwin = (b, i, p) => GD.some(([dx, dy]) => gline(b, i, p, dx, dy)[0] >= 5);
  function gscore(b, i, p) { let s = 0; for (const [dx, dy] of GD) { const [n, o] = gline(b, i, p, dx, dy); s += n >= 5 ? 1e6 : n === 4 ? (o === 2 ? 1e5 : o ? 1e4 : 0) : n === 3 ? (o === 2 ? 5e3 : o ? 500 : 0) : n === 2 ? (o === 2 ? 200 : o ? 30 : 0) : o; } return s; }
  function gai(b) { let best = -1, bi = -1; for (let i = 0; i < b.length; i++) { if (b[i]) continue; const s = gscore(b, i, 2) * 1.1 + gscore(b, i, 1) + Math.random(); if (s > best) { best = s; bi = i; } } return bi; }
  P.game = () => `<div class="app">${nb('游戏')}<div class="body"><div class="gcard" data-act="gnew"><b>⚫ 五子棋</b><p>和 ${esc(charName())} 下一盘,下完 TA 会在微信里说点什么</p></div><div class="gcard" data-act="todopen"><b>🎲 真心话大冒险</b><p>让 ${esc(charName())} 给你出题</p></div><div class="gcard" data-act="g48new"><b>🔢 2048</b><p>滑动合并数字,不调用 API</p></div><div class="gcard" data-act="mmnew"><b>🃏 翻牌配对</b><p>记住位置,两两配对</p></div><div class="gcard" data-act="rpsopen"><b>✊ 猜拳</b><p>和 ${esc(charName())} 石头剪刀布</p></div></div></div>`;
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
    const h = new Date().getHours(), autoDark = S.autoDark && (h < 7 || h >= 22);
    $('.scr').classList.toggle('dark', autoDark || o.p === 'home' || o.app === 'x' || o.p === 'player' || o.p === 'call' || (locked && S.lock));
    $('.scr').style.setProperty('--bubble-me', S.bubbleColor || '#95ec69');
    tick(); badge(); charm();
  }
  const ask = (title, fields, cb) => { sheet = `<h3>${title}</h3>${fields.map((f, i) => `<input id="sf${i}" placeholder="${esc(f)}">`).join('')}<div><a data-act="closesheet">取消</a><a class="ok" data-act="sheetok">确定</a></div>`; askCb = cb; render(); const e = view.querySelector('#sf0'); if (e) e.focus(); };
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
  // 长按(或右键)一条消息: 引用 / 复制 / 撤回 / 删除
  function msgMenu(mid) {
    const o = top(); if (o.p !== 'chat') return;
    const m = chatOf(o.cid).find((x) => x.id === mid); if (!m) return;
    const plain = m.type !== 'transfer' && m.type !== 'order';
    sheet = `<h3 style="font-weight:400;font-size:14px;color:#666">${esc(msgText(m, contact(o.cid)).slice(0, 40))}</h3><div>${plain ? `<a data-act="mq" data-id="${m.id}">引用</a><a data-act="mcopy" data-id="${m.id}">复制</a>` : ''}${m.from === 'me' && plain ? `<a data-act="mrecall" data-id="${m.id}">撤回</a>` : ''}<a data-act="mdel" data-id="${m.id}">删除</a></div>`;
    render();
  }
  // 拍一拍: 双击对方头像。只留一行提示, 不调用 API
  function pat(cid, mid) {
    const c = contact(cid), m = chatOf(cid).find((x) => x.id === mid); if (!m || m.from !== 'them') return;
    const t = `${userName()} 拍了拍 ${m.who || cname(c)}`;
    push(cid, { from: 'sys', type: 'text', text: t }); refreshChat();
    if (isMain()) { pendMain.push('〔手机〕' + t); pendHint(); }
  }
  const SECRET = ['apiKey', 'imgKey', 'ttsKey', 'elKey', 'apiUrl', 'naiKey'];
  const LOCAL = ['x', 'y', 'mx', 'my', 'bx', 'by', 'shown', 'zoom', 'books'];
  let pendImp = null;
  const A = {
    toggle: () => toggle(),
    tr: (d) => { if (TR.has(d.id)) TR.delete(d.id); else TR.add(d.id); render(); },
    gmem: () => { const c = contact(top().cid); sheet = null; ask('群成员(逗号分隔,现有:' + esc((c.members || []).join('、')) + ')', ['例如:小林,阿哲,班长'], (v) => { const l = [...new Set(String(v || '').split(/[,，、\s]+/).filter(Boolean))]; if (!l.length) return; c.members = l; c.group = true; saveD(); }); },
    zoom: (d, el) => zoomImg(el.currentSrc || el.src),
    setsec: (d) => go({ p: 'set', id: d.s }),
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
    phwall: (d) => { S.wall = d.u; saveS(); render(); toast('已设为主屏壁纸'); },
    callok: () => { const o = top(); if (o.p !== 'call' || o.st !== 'in') return; o.st = 'on'; o.t0 = Date.now(); if (o.first) { o.log.push({ t: o.first }); if (S.ttsOn) speak(o.first, cname(contact(o.cid))); render(); } else callTurn(o); },
    planw: (d) => { top().pw = d.n; render(); },
    cmenu: () => { const c = contact(top().cid); sheet = `<h3>${esc(cname(c))}</h3><div class="wrap">${isMain() ? '' : '<a data-act="regen">重新回复</a>'}${c.group && !isMain() ? '<a data-act="rwho">指定回复</a>' : ''}<a data-act="csearch">搜索记录</a><a data-act="cav">换头像</a><a data-act="cavx">默认头像</a><a data-act="setvoice">音色</a>${c.group && !c.castG ? '<a data-act="gmem">群成员</a>' : ''}${c.id !== 'main' ? '<a data-act="delc">删除</a>' : ''}</div>`; render(); },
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
    setvoice: () => { const n = cname(contact(top().cid)), el = isEl(), map = el ? 'elVoices' : 'voices'; sheet = null; ask(`${esc(n)} 的 ${el ? 'ElevenLabs' : 'MiniMax'} 音色`, [`voice_id(当前:${(S[map] || {})[n] || '默认 ' + ((el ? S.elVoice : S.ttsVoice) || '未设置')})`], (v) => { S[map] = S[map] || {}; if (v) S[map][n] = v; else delete S[map][n]; saveS(); toast(v ? '已设置' : '已恢复默认音色'); }); },
    elpick: async (d) => {
      if (!S.elKey) return toast('先填 ElevenLabs API Key');
      toast('正在拉取音色…');
      try { const l = await elVoiceList(); pick(`选择音色(共 ${l.length} 个)`, l, S[d.k], (v) => { S[d.k] = v; saveS(); render(); toast('已选择音色'); }); } catch (e) { toast(e.message || String(e)); }
    },
    ttstest: () => { if (!S.ttsOn) return toast('先打开"开启语音"'); speak('你好呀,今天过得怎么样?', charName()); },
    wxtab: (d) => { top().tab = d.t; render(); },
    tchat: (d) => go({ p: 'tchat', k: d.k }),
    tcdel: () => { delete D.tchats[top().k]; saveD(); back(); },
    tcmore: () => { const k = top().k, t = D.tchats[k]; if (!t) return; const ch = charName(); withLoad('tc', async () => {
      const out = await ai(`【${ch}的手机·微信私聊】现在不是写小说。这是「${ch}」和「${t.name}」之间的微信,${userName()}不在这个聊天里,是在偷看${ch}的手机。请根据人设、两人的关系和当前剧情,续写他们接下来的 2~6 条微信。每行一条,格式:发言人名字: [标签] 内容。可用标签 [文字] [表情] [语音] [图片] [转账]金额|备注 [位置]。只输出消息。`, `【聊天记录】\n${t.msgs.slice(-20).map((m) => m.who + ': ' + line(m, {}).replace(/^[^:]*: /, '')).join('\n') || '(暂无)'}`);
      parseGroup(out, { members: [ch].concat(t.name.split('、')) }).forEach((m) => { if (!m.act) tpush(k, t.name, m); }); saveD(); }); },
    pqm: (d) => { const o = top(); o.menu = o.menu === d.id ? '' : d.id; render(); },
    pqc: (d) => { top().menu = ''; const p = feed('pyq').posts.find((x) => x.id === d.id); if (p) ask('评论', ['说点什么…'], (v) => addCmt('pyq', p, v, '')); },
    pqr: (d) => { const p = feed('pyq').posts.find((x) => x.id === d.id), c = p && p.comments[+d.i]; if (!c || c.me) return; ask('回复 ' + esc(c.user), ['说点什么…'], (v) => addCmt('pyq', p, v, c.user)); },
    cre: (d) => { const o = top(), p = feed(o.app).posts.find((x) => x.id === o.id), c = p && p.comments[+d.i]; if (!c || c.me) return; o.to = c.user; render(); const e = view.querySelector('#cmi'); if (e) e.focus(); },
    cnow: () => { const o = top(), p = feed(o.app).posts.find((x) => x.id === o.id); if (p) genComments(o.app, p, (p.comments.filter((c) => c.me && c.wait).pop() || {}).text); },
    genimg: (d) => { const p = feed(top().app || 'pyq').posts.concat(...Object.values(D.cmoms || {})).find((x) => x.id === d.id); if (!p) return; if (!imgOn()) return toast('先在设置 → 生图 里填接口'); postImg(p); },
    cimg: () => { const o = top(); pickImg(1080, (u) => { o.img = u; render(); }); },
    od: (d) => { const cid = top().cid, m = cid && chatOf(cid).find((x) => x.id === d.id); if (!m || m.from === 'me' || m.kind !== 'ask' || m.status !== 'pending') return; sheet = `<h3>帮 ${esc(cname(contact(cid)))} 付款 ¥${money(m.price)}<br><small style="font-weight:400;color:#888">${esc(m.name)}</small></h3><div><a data-act="odno" data-id="${m.id}">拒绝</a><a class="ok" data-act="odpay" data-id="${m.id}">付款</a></div>`; render(); },
    odpay: (d) => { sheet = null; settleOd(top().cid, d.id, true); render(); },
    odno: (d) => { sheet = null; settleOd(top().cid, d.id, false); render(); },
    mq: (d) => { const o = top(), c = contact(o.cid), m = chatOf(o.cid).find((x) => x.id === d.id); sheet = null; if (m) o.quote = { who: m.from === 'me' ? userName() : m.who || cname(c), text: msgText(m, c).slice(0, 40) }; render(); const e = view.querySelector('#ci'); if (e) e.focus(); },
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
    cav: () => { const c = contact(top().cid); sheet = null; render(); pickImg(300, (u) => { if (c.id === 'main') { S.cav = S.cav || {}; S.cav[charName()] = u; saveS(); } else { c.avatar = u; saveD(); } render(); scanInline(); }); },
    cavx: () => { const c = contact(top().cid); sheet = null; if (c.id === 'main') { if (S.cav) delete S.cav[charName()]; saveS(); } else { c.avatar = ''; saveD(); } render(); },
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
    exp: (d, el) => el.classList.toggle('op'),
    'p-hbm': () => askTf(true),
    diag: () => diag(),
    addbook: () => pickFile('.txt,text/plain', async (f) => {
      const buf = await f.arrayBuffer(); let t;
      try { t = new win.TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new win.TextDecoder('gbk').decode(buf); }
      t = t.replace(/\r/g, ''); const id = uid();
      await IDB.run('readwrite', (s) => s.put(t, id));
      S.books.push({ id, title: f.name.replace(/\.txt$/i, ''), pos: 0, len: t.length }); saveS(); render();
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
    peekk: (d) => { top().k = d.k; render(); },
    addday: () => ask('添加纪念日', ['名称,如:在一起', '日期,如 2026-02-14'], (n, d) => { if (n && !isNaN(new Date(d))) { D.days.push({ name: n, date: d }); saveD(); } else toast('日期请写成 2026-02-14 这样'); }),
    delday: (d) => { D.days.splice(+d.i, 1); saveD(); render(); },
    plan: () => { const cs = cast(), w = cs.length > 1 ? (cs.includes(top().pw) ? top().pw : cs[0]) : ''; withLoad('plan', async () => { const j = await aiJSON(`【日程】现在不是写小说。请只根据「${w || charName()}」的人设、职业、性格和生活习惯,生成TA普通一天的日程安排 6~8 项,体现TA的性格和作息;不要复述、总结或延续已经发生的剧情。每项不超过 20 个字。只输出 JSON 数组,不要其他文字:[{"time":"09:00","thing":"做什么"}]`, '生成日常日程', true); const pl = (Array.isArray(j) ? j : j.plan || []).map((x) => ({ time: String(x.time || ''), thing: String(x.thing || '') })).filter((x) => x.thing); if (!pl.length) throw new Error('没有生成出日程,请重试'); S.plans = S.plans || {}; if (w) { D.plans = D.plans || {}; D.plans[w] = pl; S.plans[charName() + '/' + w] = pl; } else { D.plan = pl; S.plans[charName()] = pl; } saveS(); await flushD(); }); },
    shopgo: () => { const q = view.querySelector('#shq').value.trim(); if (!q) return; top().q = q; top().tab = 'res'; withLoad('shop', async () => { const j = await aiJSON(`【购物/外卖平台】现在不是写小说。根据世界观(物价、时代、地点要符合设定),为搜索词生成 6 件商品或外卖,商品要具体、有真实感(品牌感的名字、规格、口味/尺码等)。${S.shopAdult ? '如果搜索词是成人向的(情趣内衣、玩具、计生用品等),可以照常给出这类商品,描述可以暧昧;只面向成年人。' : ''}只输出 JSON 数组,不要其他文字:[{"name":"商品名(含规格)","desc":"一句话卖点","price":数字,"emoji":"一个emoji","shop":"店铺名","sales":"如 月售2000+","type":"外卖 或 网购"}]`, '搜索:' + q); D.shop = (Array.isArray(j) ? j : j.items || []).map((x) => ({ name: String(x.name || ''), desc: String(x.desc || ''), price: Math.abs(parseFloat(x.price)) || 9.9, emoji: String(x.emoji || '🛍️').slice(0, 4), shop: String(x.shop || ''), sales: String(x.sales || ''), plat: PLAT[String(x.type || '').trim()] || (/外卖/.test(x.type) ? '美团外卖' : '淘宝') })).filter((x) => x.name); saveD(); }); },
    buy: (d) => {
      const g = D.shop[+d.i]; if (!g) return;
      const ord = { type: 'order', name: g.name, price: g.price, emoji: g.emoji, shop: g.plat, note: '', kind: d.k === 'ask' ? 'ask' : 'gift', status: d.k === 'ask' ? 'pending' : 'done' };
      if (d.k !== 'ask') { if (g.price > D.balance) return toast('余额不足'); bill('购买 ' + g.name, -g.price); }
      D.orders = [{ name: g.name, price: g.price, emoji: g.emoji, plat: g.plat, kind: d.k || 'self', ts: Date.now() }].concat(D.orders || []).slice(0, 40);
      if (d.k) { pushMe('main', ord); saveD(); toast(d.k === 'ask' ? '已发给 ' + charName() + ',等 TA 付款' : '已送给 ' + charName() + ',可以去微信再说点什么'); A.chat({ cid: 'main' }); return; }
      toast('下单成功'); saveD(); render();
    },
    isl: () => { const el = $('.isl'); faceI++; island(); el.classList.remove('boing'); void el.offsetWidth; el.classList.add('boing'); if (M.cur && M.audio && !M.audio.paused && top().p !== 'player') go({ p: 'player' }); },
    up: (d) => pickImg(['wall', 'lockBg', 'chatBg', 'pyqCover'].includes(d.k) ? 1200 : 300, (u) => { S[d.k] = u; saveS(); render(); }),
    upstk: () => pickImg(300, (u) => ask('这个表情的含义', ['如:开心 / 抱抱'], (c) => { S.myStickers.push({ url: u, cap: c || '表情' }); saveS(); })),
    home: () => { nav = [{ p: 'home' }]; panel = ''; sheet = null; render(); },
    back: () => { panel = ''; sheet = null; back(); },
    open: (d) => { const m = { wx: { p: 'wx' }, wallet: { p: 'wallet' }, music: { p: 'music' }, find: { p: 'find' }, set: { p: 'set' }, peek: { p: 'peek' }, cal: { p: 'cal' }, shop: { p: 'shop' }, book: { p: 'book' }, game: { p: 'game' }, memo: { p: 'memo' }, album: { p: 'album' } }[d.app] || { p: 'feed', app: d.app }; locked = false; if (d.app === 'pyq') { notes = notes.filter((x) => x.app !== 'pyq'); if (D.pyqNew) { D.pyqNew = 0; saveD(); } } go(m); },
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
    'p-img': () => { const cid = top().cid; pickImg(720, (u) => ask('图片里是什么?(可不填;填了 TA 才知道内容)', ['例如:我刚做的晚饭'], (a) => { panel = ''; sendMsg(cid, { type: 'image', url: u, text: a || '一张照片' }); })); },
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
      const img = d.k === 'img', tts = d.k === 'tts', base = img ? S.imgUrl : tts ? (isEl() ? S.elHost : S.ttsHost) : S.apiUrl;
      if (!base) return toast(img ? '先填生图的接口地址' : tts ? '先填语音接口地址' : '接口地址留空时跟随酒馆当前的 API,模型在酒馆里选;要单独指定就先填接口地址');
      toast('正在拉取模型列表…');
      try {
        const l = tts ? await fetchModels(base, isEl() ? S.elKey : S.ttsKey, tts) : await fetchModels(base, img ? S.imgKey : S.apiKey);
        const cur = tts ? (isEl() ? S.elModel : S.ttsModel) : (img ? S.imgModel : S.apiModel);
        pick(`选择模型(共 ${l.length} 个)`, l.map((m) => ({ id: m, label: m })), cur, (m) => { S[tts ? (isEl() ? 'elModel' : 'ttsModel') : (img ? 'imgModel' : 'apiModel')] = m; saveS(); render(); toast('已选择 ' + m); });
      } catch (e) { toast(e.message || String(e)); }
    },
    sheetok: () => { const v = [...view.querySelectorAll('.sheet input')].map((e) => e.value.trim()); sheet = null; const cb = askCb; askCb = null; render(); if (cb) cb(...v); render(); },
    refresh: () => genFeed(top().app),
    post: (d) => go({ p: 'post', app: top().app, id: d.id }),
    like: (d) => { const p = feed(top().app).posts.find((x) => x.id === d.id); if (p) { p.liked = !p.liked; p.likes += p.liked ? 1 : -1; saveD(); render(); } },
    compose: () => go({ p: 'compose', app: top().app }),
    publish: () => { const o = top(), g = (id) => { const e = view.querySelector(id); const v = e ? e.value.trim() : ''; if (e) e.value = ''; return v; }; const content = g('#pb'), title = g('#pt'), tags = g('#pg'); if (!content && !o.img) return toast('写点内容吧'); const p = normPost({ author: userName(), title, content, tags: tags ? tags.split(/[\s,，#]+/).filter(Boolean) : [], likes: 0, emoji: '✨', imgUrl: o.img || '' }); p.mine = true; p.likes = 0; p.wait = true; feed(o.app).posts.unshift(p); saveD(); nav.pop(); if (o.app === 'pyq') render(); else go({ p: 'post', app: o.app, id: p.id }); if (S.cmtNow) genComments(o.app, p); else toast('已发布,下次刷新时大家会来评论'); },
    delp: (d) => { const o = top(), id = d.id || o.id; const f = feed(o.app); f.posts = f.posts.filter((x) => x.id !== id); saveD(); if (o.p === 'post') back(); else render(); },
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
    wipeok: () => { sheet = null; D = blank(); D.contacts.push({ id: 'main' }); saveD(); nav = [{ p: 'home' }]; render(); },
  };
  /* 主动找你: 很久没有操作(手机里没动、正文也没发消息)时, char 偶尔主动发一条微信; 每段沉默只发一次, 你有动作后才会重新计时 */
  let lastAct = Date.now(), idleSent = false;
  const touch = () => { lastAct = Date.now(); idleSent = false; };
  function idleCheck() {
    if (!S.idleOn || isMain() || !S.api || !D || idleSent || busy || Object.values(typing).some(Boolean) || doc.body.dataset.generating) return;
    const min = Math.max(5, +S.idleMin || 30), gone = (Date.now() - lastAct) / 60000;
    if (gone < min || Math.random() > 0.5) return;
    idleSent = true;
    // 多半是主角色来找; 偶尔是别的聊过天的联系人
    const others = D.contacts.filter((c) => c.id !== 'main' && !c.group && (D.chats[c.id] || []).length);
    reply(others.length && Math.random() < 0.25 ? rnd(others).id : 'main', Math.round(gone));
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
  root.addEventListener('contextmenu', (e) => { const ms = msgOf(e); if (ms && ms.dataset.mid) { e.preventDefault(); lpStop(); msgMenu(ms.dataset.mid); } });
  let sw = null;
  root.addEventListener('pointerdown', (e) => { sw = top().p === 'g2048' && e.target.closest && e.target.closest('.g48') ? [e.clientX, e.clientY] : null; });
  root.addEventListener('pointerup', (e) => { if (!sw) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1]; sw = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; A.g48({ d: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1) }); });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || e.target.tagName === 'TEXTAREA') return;
    const m = { ci: 'send', cmi: 'cmt', mq: 'msearch', cli: 'csay', shq: 'shopgo', csq: 'csgo' }[e.target.id];
    if (m) { e.preventDefault(); A[m](); } else if (e.target.id === 'sq') { top().q = e.target.value.trim(); render(); } else if (e.target.closest('.sheet')) A.sheetok();
  });
  root.addEventListener('input', (e) => { if (e.target.id !== 'pf') return; const q = e.target.value.trim().toLowerCase(); view.querySelectorAll('.plist a').forEach((a) => { a.style.display = a.textContent.toLowerCase().includes(q) ? '' : 'none'; }); });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'pf') return;
    if (t.dataset.bal != null) { D.balance = +money(t.value); saveD(); return; }
    if (t.dataset.cast != null) { const l = [...new Set(t.value.split(/[,，、\s]+/).map((x) => x.trim()).filter(Boolean))]; S.cast = S.cast || {}; if (l.length) S.cast[charName()] = l; else delete S.cast[charName()]; saveS(); ensureCast(); saveD(); render(); return; }
    if (t.dataset.persona != null) { S.persona = S.persona || {}; S.persona[charName()] = t.value.trim(); saveS(); return; }
    const k = t.dataset.set; if (!k) return;
    S[k] = t.type === 'checkbox' ? t.checked : k === 'musicApi' ? t.value.split(/\n/).map((x) => x.trim()).filter(Boolean) : t.type === 'number' || k === 'cdn' ? +t.value : t.value.trim();
    if (k === 'idleMin') S.idleMin = Math.max(5, Math.round(+S.idleMin) || 30);
    saveS(); syncInject(); if (['wall', 'charm', 'charmOn', 'bead', 'lock', 'idleOn', 'idleMin', 'ttsProv', 'imgProv'].includes(k)) render(); if (k === 'inline') { if (inlineOn()) scanInline(); else unInline(true); } if (k === 'zoom') { S.zoom = parseFloat(S.zoom) || 1; saveS(); layout(); }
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
    const gs = D ? D.contacts.filter((c) => c.group && (c.members || []).length) : [], cs = cast();
    return (cs.length > 1 ? `\n这里有多个角色:${cs.join('、')}。他们各自用自己的名字发消息,不要用"${charName()}"当发送人。\n` : '')
      + (gs.length ? `\n微信群里的消息,名字写成"发言人→群名"。现有群聊:${gs.map((g) => `「${cname(g)}」(成员:${g.members.join('、')}、${userName()})`).join(';')}\n【微信】${gs[0].members[0]}→${cname(gs[0])}:内容\n` : '');
  };
  const inlinePrompt = () => `<手机聊天格式>
## 消息聊天
在正文中涉及手机聊天消息时,应按照以下格式输出,每一条单独写成一行:
【平台】名字:内容
平台只能是:微信、朋友圈、小红书、X

示例:
【微信】${userName()}:你好
【微信】${egName()}:到家了吗
【小红书】吃瓜路人甲:这也太甜了吧

不是和${userName()}聊、而是${egName()}和别人(NPC)之间的微信,名字写成"发送人→接收人":
【微信】某NPC→${egName()}:明天还来吗
【微信】${egName()}→某NPC:看情况
${groupHint()}
X 上的内容用英文写,并在同一行后面加 || 和中文翻译:
【X】night_owl:what a day || 真是漫长的一天

## 特殊消息格式
微信的内容还可以写成:
[表情]开心、[语音]内容、[转账]金额、[红包]金额|祝福、[位置]地点、[图片]描述、[外卖]商品|价格|备注、[购物]商品|价格|备注(${egName()}按人设可能主动给${userName()}点外卖/买东西${S.shopAdult ? ',成年人之间也可以是情趣用品等暧昧礼物' : ''})、[代付]商品|价格(请对方代付)、[收款] / [退回](收下或退回对方的转账)

特殊消息均为独立消息,不可多个特殊消息合并为一条,也不可附带文字消息内容

## 输出要求
这些行会被渲染成手机气泡,穿插在正文叙述中间。手机消息之外照常写场景、动作、神态和心理等正文,不要让整条回复只有手机消息。旁白、动作和心理描写只能写在正文里,不要写进【平台】名字:后面的消息内容里。

## 注意
${S.inlineStrong ? '' : `大多数回复不需要任何手机内容,照常写正文即可。不要为了使用这个格式而特意安排角色看手机、发消息;面对面的交谈一律写成正文对白,完全没有手机内容时不要写这种行。
`}${userName()}发送的消息,需要在输出的正文使用正确格式复述一次。消息发送人或接收人如为${userName()},应直接使用姓名,而非用"你"字代称。
</手机聊天格式>`;
  const APPS = { 微信: 'wx', 短信: 'wx', 电话: 'wx', 通话: 'wx', 朋友圈: 'pyq', 小红书: 'xhs', 微博: 'weibo', x: 'x', 推特: 'x', twitter: 'x' };
  const LINE = /(?:[\[【<(（]|&lt;)\s*(微信|短信|电话|通话|朋友圈|小红书|微博|推特|twitter|x)\s*(?:[\]】>)）]|&gt;)\s*([^:：<\n，。！？!?、；“”"…]{1,30}?)\s*[:：]\s*((?:(?![\[【]\s*(?:微信|短信|电话|通话|朋友圈|小红书|微博|推特|twitter|x)\s*[\]】])[^<\n]|<(?!\/?(?:br|p|div)\b)[^>]*>)+)/gi;
  const MSG = /(?:&lt;|<)msg(?:&gt;|>)\s*([^|<&]+?)\|([^|<&]+?)\|([\s\S]+?)\|([^|<&]*?)\s*(?:&lt;|<)\/msg(?:&gt;|>)/gi;
  const RED = /(?:&lt;|<)rednote(?:&gt;|>)([\s\S]+?)(?:&lt;|<)\/rednote(?:&gt;|>)/gi;
  /* 用户在酒馆输入框里用普通文字写"发微信": 认"发/回 + 微信/消息/信息/短信/语音"、"发给X/发过去"、"打字"、"回他/回她",
     后面跟引号里的内容(或冒号后的整句)。没有这些写法的叙述和当面说的话不算手机消息。酒馆排版后引号会被包进 <q> 标签 */
  const UTO = '([^:：<\\n,，。"“「]{1,6}?)';
  const ULEAD = `(?:(?:给|跟|向|对)${UTO})?(?:(?:发送?|回复?)了?(?:过去)?(?:一条|一句|一个|个|条)?(?:微信|消息|信息|短信|语音)(?:给${UTO})?(?:过去)?|发了?(?:过去|给${UTO})|(?:打字|输入)(?:回复?)?|回复?(?:他|她|它|TA|ta|对方))(?:说|问|道)?`;
  const USERLINE = new RegExp(`(${ULEAD}\\s*[:：,，]?\\s*)(?:<q>)?(?:["“「『]|&quot;)([^<\\n"”」』]+?)(?:["”」』]|&quot;)(?:<\\/q>)?|(${ULEAD}\\s*[:：]\\s*)([^<\\n"“「『]+)`, 'g');
  const legacy = (t) => String(t).replace(/\[zz-([\d.]+)[^\]]*\]/g, '[转账]$1').replace(/\[bqb-([^\]]+)\]/g, '[表情]$1').replace(/\[(?:img|vedio|video)-([^\]]+)\]/g, '[图片]$1');
  function transform(s, isUser, items) {
    const add = (app, name, text, to) => {
      name = h2t(name); text = h2t(String(text).replace(/<\/?(?:em|i)\b[^>]*>/gi, '*')); const sw2 = splitWho(name); name = sw2[0]; if (sw2[1]) to = sw2[1];
      // 冒号前面是一句叙述而不是名字(例:【微信】提示音响了,她看了一眼:是他) → 这是旁白, 不做成气泡、不进小手机
      const known = isMe(name) || name === charName() || (D && D.contacts.some((x) => cname(x) === name));
      if (!known && (/[,，。]/.test(name) || /^(?:[他她它]|TA)./.test(name) || (name.match(/[一-鿿]/g) || []).length > 8)) return null;
      if (/^\{\{user\}\}$/i.test(name)) name = userName();
      if (to && /^\{\{user\}\}$/i.test(to)) to = userName();
      if (/电话|通话/.test(app)) text = '[语音]' + text;
      to = to ? h2t(to) : '';
      // 同一行里跟在消息后面的旁白(引号外的叙述、括号/星号里的动作)不进气泡、也不进小手机, 原样留在正文里
      let tail = '';
      if (APPS[app.toLowerCase()] === 'wx') { const cm = cleanMsg(text); text = cm[0]; tail = cm[1]; }
      text = text.replace(/\*([^*\n]+)\*/g, '$1');   // 消息里剩下的 *强调* 去掉星号
      if (!text) return null;
      const h = rowHtml(app, name, text, to);
      if (h && items) items.push({ app: APPS[app.toLowerCase()], name, text, to });
      return h && tail ? h + esc(tail) : h;
    };
    s = s.replace(MSG, (all, a, b, t) => add('微信', a, legacy(h2t(t)), /^群/.test(b) ? '' : b) || all);
    s = s.replace(RED, (all, body) => { const f = h2t(body).split('|'); return add('小红书', f[1] || f[0], [f[2], f[4] || f[3]].filter(Boolean).join(' ')) || all; });
    s = s.replace(LINE, (all, a, n, t) => add(a, n, t) || all);
    // 叙述部分("给他发了条微信:")原样留在正文里, 只把引号里的内容换成气泡; "他/她/对方"这类代词不当作收件人名字
    if (isUser) s = s.replace(USERLINE, (all, l1, a, b, c, q, l2, d, e2, f2, pl) => { let to = a || b || c || d || e2 || f2 || ''; if (/^(?:他|她|它|TA|ta|你|对方|那边|过去)/.test(to)) to = ''; const h = add('微信', userName(), q || pl, to); return h ? (l1 || l2) + h : all; });
    return s;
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
      const fits = run && (b ? (set.has(a) && set.has(b)) || (set.size < 2 && (set.has(a) || set.has(b))) : (set.has(a) || set.size < 2) && !(run.arrow && ![...set].some(isMe)));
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
  function rowHtml(appName, name, text, to) {
    const app = APPS[appName.toLowerCase()];
    if (!app || !name || !text) return null;
    const me = isMe(name), c = D.contacts.find((x) => cname(x) === name);
    const src = me ? S.myAvatar || userAvatar() : name === charName() ? cavatar(contact('main')) : (c && cavatar(c)) || '';
    const avh = `<span class="mp-av" style="overflow:hidden;position:relative;flex:none">${src ? `<img src="${esc(src)}" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover">` : ''}${esc(name.slice(0, 1))}</span>`;
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    let zh = ''; if (app === 'x') { const k = text.split(/\s*(?:\|\||｜｜)\s*/); if (k[1]) { text = k[0]; zh = k.slice(1).join(' '); } }
    // 先切出话题再转义, 否则 &#39; 这类转义符里的 # 会被当成话题(英文帖子里的 ' 会显示成乱码)
    const tagify = (t) => String(t).split(/(#[^\s#]+#?)/).map((x, i) => (i % 2 ? `<u>${esc(x)}</u>` : esc(x))).join('');
    if (app !== 'wx') return `<div class="mp-c mp-${app}" data-app="${app}" ${vis}>${avh}<div><em>${esc(name)}${app === 'x' ? `<s>@${esc(name.replace(/\s/g, '_').slice(0, 14))}</s>` : ''}<i>${esc(SOC[app].name)}</i></em><p>${tagify(text)}</p>${zh ? `<p class="mp-zh">${esc(zh)}</p>` : ''}<small><span>♡ ${fakeN(text)}</span><span>💬 ${fakeN(name + text) % 80}</span><span>↗ 分享</span>${zh ? '<a class="mp-tr">翻译</a>' : ''}</small></div></div><!--mp-->`;
    const m = parseReply(text, name)[0];
    if (!m) return null;
    if (m.act) return `<div class="mp-r mp-s" data-app="wx" data-n="${esc(name)}" data-to="${esc(to || '')}" ${vis}><span>${esc(name)}${m.act === '收款' ? ' 已收款' : m.act === '退回' ? ' 退回了转账' : ' 已代付'}</span></div><!--mp-->`;
    const b = m.type === 'sticker' ? `<img class="mp-stk" data-bqb="${esc(m.p)}" data-i="${S.cdn}" src="${esc(stkUrl(m.p))}" title="${esc(m.cap)}">`
      : m.type === 'transfer' ? `<div class="mp-tf${m.hb ? ' mp-hb' : ''}" data-n="${esc(name)}"><div><i>${m.hb ? '福' : '¥'}</i><span><b>${m.hb ? esc(m.note || '恭喜发财,大吉大利') : '¥' + money(m.amount)}</b><small>${me ? '已发出' : '点击收款 / 退回'}${!m.hb && m.note ? ' · ' + esc(m.note) : ''}</small></span></div><p>${m.hb ? '微信红包' : '微信转账'}</p></div>`
      : m.type === 'order' ? `<div class="mp-od" data-n="${esc(name)}"${m.kind === 'ask' && !me ? ' data-ask="1"' : ''}><div class="mp-odt">${esc(ordTitle(m, me))}</div><div class="mp-odm"><span>[共1件]${esc(m.name)}<br>¥${money(m.price)}${m.note ? ' · ' + esc(m.note) : ''}</span><i>${esc(m.emoji)}</i></div><div class="mp-odf"><b class="${m.shop === '美团外卖' ? 'mt' : ''}">${m.shop === '美团外卖' ? '美' : '淘'}</b>${esc(m.shop)}${m.kind === 'ask' && !me ? '<em>点击代付 / 拒绝</em>' : ''}</div></div>`
      : m.type === 'location' ? `<div class="mp-b">📍 <b>${esc(m.name)}</b><br><small>${esc(m.addr || '')}</small></div>`
      : m.type === 'image' ? `<div class="mp-img" title="点击展开/收起"><svg viewBox="0 0 48 48" width="40" height="40"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="10" width="34" height="28" rx="4"/><path d="M7 32l10-9 7 6 5-4 12 9"/><circle cx="31" cy="19" r="2.5"/></g></svg><span>${esc(m.text)}</span></div>`
      : m.type === 'voice' ? `<div class="mp-b mp-vo" data-n="${esc(name)}" style="min-width:${60 + sec(m.text) * 4}px" title="点击转文字">${me ? `<i>${sec(m.text)}″</i> ${WAVE}` : `${WAVE} <i>${sec(m.text)}″</i>`}<div class="mp-vt">${esc(m.text)}</div></div>`
      : `<div class="mp-b">${m.quote ? `<q>${esc(m.quote.text)}</q>` : ''}${m.type === 'music' ? '🎵 ' : ''}${esc(m.type === 'music' ? m.name + ' ' + (m.artist || '') : m.text)}</div>`;
    return `<div class="mp-r${me ? ' mp-me' : ''}" data-app="wx" data-n="${esc(name)}" data-to="${esc(to || '')}" ${vis}>${avh}<div><em>${esc(name)}</em>${b}</div></div><!--mp-->`;
  }
  /* 正文里保持一条消息一个独立气泡(谁发给谁只在小手机里分类, 正文不显示); 只清掉 <p> 里塞 <div> 时浏览器拆出来的空段落, 免得气泡之间空一大截 */
  function groupRows(el) {
    const isMp = (n) => n && n.nodeType === 1 && /\bmp-(r|c)\b/.test(n.className);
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
  function scanInline(lim) {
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
    Object.keys(D.chats).forEach((k) => { const a = D.chats[k], b = a.filter(keep); n += a.length - b.length; D.chats[k] = b; });
    Object.keys(D.tchats || {}).forEach((k) => { const t = D.tchats[k], b = t.msgs.filter(keep); n += t.msgs.length - b.length; t.msgs = b; if (!b.length) delete D.tchats[k]; });
    Object.keys(D.feeds).forEach((k) => { const a = D.feeds[k].posts, b = a.filter(keep); n += a.length - b.length; D.feeds[k].posts = b; });
    notes = notes.filter(keep);
    if (n) {
      D.contacts = D.contacts.filter((c) => !(c.auto && !chatOf(c.id).length));
      D.contacts.forEach((c) => { if (c.unread) { const l = chatOf(c.id); let k = 0; for (let i = l.length - 1; i >= 0 && l[i].from !== 'me'; i--) if (l[i].from === 'them') k++; c.unread = Math.min(c.unread, k); } });
    }
    return n;
  }
  const afterPurge = () => { saveD(); badge(); if (shown) render(); };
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
  function importInline(id) {
    if (!inlineOn() || !D || isNaN(id)) return;
    const mes = (ctx().chat || [])[id];
    if (!mes) { if (purgeSrc((s) => s >= id)) afterPurge(); return; }
    if (mes.is_user && lastSent && String(mes.mes || '').trim() === lastSent) { lastSent = ''; (mes.extra = mes.extra || {}).mp = 1; return; }
    if (mes.is_user && mes.extra && mes.extra.mp) return;
    // 先清掉这一楼以前导入的内容(重 roll / 切换 swipe / 编辑后不会残留旧消息), 即使新内容里没有手机消息也要保存
    const removed = purgeSrc((s) => s === id);
    const items = [];
    transform(importSource(mes, id), !!mes.is_user, items);
    if (!items.length) { if (removed) afterPurge(); return; }
    const ch = charName();
    items.filter((it) => it.app !== 'wx').forEach((it) => { const k = it.app === 'x' ? it.text.split(/\s*(?:\|\||｜｜)\s*/) : [it.text]; const p = normPost({ author: it.name, content: k[0], zh: k.slice(1).join(' '), likes: fakeN(it.text) }); p.src = id; p.mine = isMe(it.name); feed(it.app).posts.unshift(p); });
    let actNo = 0;
    // 发到群里的消息("发言人→群名"): 直接进对应的群聊, 不参与下面的一对一分段
    const grpOf = (it) => { if (!it.to) return null; const k = it.to.replace(/^群(?:聊)?[:：]?\s*/, ''); return D.contacts.find((x) => x.group && (cname(x) === it.to || cname(x) === k)) || null; };
    items.filter((it) => it.app === 'wx' && grpOf(it)).forEach((it) => {
      const g = grpOf(it), msg = parseReply(it.text, it.name)[0], me = isMe(it.name);
      if (!msg || msg.act) return;
      if (me && chatOf(g.id).some((x) => x.from === 'me' && x.src == null && Date.now() - x.ts < 20000 && line(x, g) === line(Object.assign({ from: 'me' }, msg), g))) return;
      push(g.id, Object.assign({ from: me ? 'me' : 'them', src: id }, me ? {} : { who: it.name }, msg));
      if (!me) { g.unread = (g.unread || 0) + 1; notify(it.name + ': ' + it.text, g.id, id); }
    });
    runSplit(items.filter((it) => it.app === 'wx' && !grpOf(it)), (it) => it.name, (it) => it.to).forEach((run) => {
      const own = runOwner(run.set);
      const other = [...run.set].find((n) => !isMe(n));
      run.items.forEach((it) => {
        const msg = parseReply(it.text, it.name)[0];
        if (!msg) return;
        if (!own.mine) { if (!msg.act) tpush(own.key, own.key, Object.assign({ from: 'them', who: it.name, src: id }, msg)); return; }
        const me = isMe(it.name);
        const who = me ? (it.to && !isMe(it.to) ? it.to : other || ch) : it.name;
        let c = D.contacts.find((x) => cname(x) === who);
        if (msg.act) {
          // 正文里的 [收款]/[退回]/[代付]: 处理对方发来的、还没处理的那一笔。同一楼会被重复导入(编辑/重渲染), 记账只记一次
          if (!c) return;
          const key = `${id}:${actNo++}`, pay = msg.act === '代付';
          const t = [...chatOf(c.id)].reverse().find((x) => (pay ? x.type === 'order' && x.kind === 'ask' : x.type === 'transfer') && x.status === 'pending' && (x.from === 'me') !== me);
          if (!t) return;
          const amt = pay ? t.price : t.amount, got = msg.act === '收款';
          t.status = pay ? 'paid' : got ? 'received' : 'refunded';
          D.acts = D.acts || {};
          if (!D.acts[key]) {
            D.acts[key] = 1; const ks = Object.keys(D.acts); if (ks.length > 200) ks.slice(0, 50).forEach((k) => delete D.acts[k]);
            if (pay) { if (me) bill(`帮${who}代付 ${t.name}`, -amt); } else if (me && got) bill('收到' + who + '的' + (t.hb ? '红包' : '转账'), amt); else if (!me && !got) bill(who + '退回转账', amt);
          }
          push(c.id, { from: 'sys', type: 'text', src: id, text: pay ? `${it.name}已帮${me ? 'TA' : '你'}付款 ¥${money(amt)}「${t.name}」` : `${it.name}${got ? '已收款' : '退回了转账'} ¥${money(amt)}` });
          return;
        }
        if (!c) { c = { id: uid(), name: who, note: '', auto: 1 }; D.contacts.push(c); }
        if (me && chatOf(c.id).some((x) => x.from === 'me' && x.src == null && Date.now() - x.ts < 20000 && line(x, c) === line(Object.assign({ from: 'me' }, msg), c))) return;
        push(c.id, Object.assign({ from: me ? 'me' : 'them', src: id }, msg));
        if (!me) { c.unread = (c.unread || 0) + 1; notify(who + ': ' + it.text, c.id, id); }
      });
    });
    saveD(); badge(); if (shown) render();
  }
  const istyle = doc.createElement('style');
  istyle.id = 'myphone-inline-style';
  istyle.textContent = "#chat .mp-r,#chat .mp-c{display:flex;gap:9px;align-items:flex-start;text-align:left;white-space:normal;color:#111;font:15px/1.45 -apple-system,\"PingFang SC\",\"Microsoft YaHei\",sans-serif}#chat .mp-r{margin:10px 0}#chat .mp-me{flex-direction:row-reverse}#chat .mp-r>div{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:calc(100% - 94px)}#chat .mp-me>div{align-items:flex-end}#chat .mp-av{position:relative;flex:none;width:38px;height:38px;border-radius:6px;overflow:hidden;background:linear-gradient(135deg,#a1c4fd,#7f9cf5);color:#fff;font-weight:600;font-size:16px;font-style:normal;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.18)}#chat .mp-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;margin:0;border-radius:0}#chat .mp-r em{display:block;font-style:normal;font-size:11px;line-height:1.2;color:#9a9a9e;margin:0 2px 3px}#chat .mp-me em{display:none}#chat .mp-s{justify-content:center}#chat .mp-s>span{font-size:12px;line-height:1.5;color:#9a9a9e;padding:2px 10px;border-radius:10px;background:rgba(128,128,128,.2)}#chat .mp-b{position:relative;display:block;max-width:min(100%,420px);padding:9px 12px;border-radius:9px;background:#fff;color:#111;word-break:break-word;overflow-wrap:anywhere;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-b:before{content:\"\";position:absolute;top:13px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fff}#chat .mp-me .mp-b{background:#95ec69}#chat .mp-me .mp-b:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#95ec69}#chat .mp-b b{color:inherit;font-weight:600}#chat .mp-b small{color:#888;font-size:12px}#chat .mp-b q{display:block;quotes:none;margin-bottom:4px;padding-left:6px;border-left:2px solid rgba(0,0,0,.2);font-size:12.5px;color:#777}#chat .mp-stk{max-width:120px;max-height:120px;border-radius:6px}#chat .mp-vo{cursor:pointer}#chat .mp-vo i{font-style:normal;color:#555}#chat .mp-vo svg{vertical-align:-4px}#chat .mp-me .mp-vo svg{transform:scaleX(-1)}#chat .mp-vt{display:none;margin-top:6px;padding-top:6px;border-top:1px solid rgba(0,0,0,.12);font-size:14px;text-align:left}#chat .mp-open .mp-vt{display:block}#chat .mp-tf{cursor:pointer;width:215px;max-width:100%;border-radius:9px;overflow:hidden;background:linear-gradient(135deg,#fbab4a,#f78d2c);color:#fff;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.18)}#chat .mp-tf>div{display:flex;align-items:center;gap:10px;padding:11px 12px}#chat .mp-tf i{flex:none;width:34px;height:34px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:17px;color:#fff}#chat .mp-tf b{display:block;font-size:16px;font-weight:500;color:#fff}#chat .mp-tf small{font-size:12px;opacity:.9;color:#fff}#chat .mp-tf p{margin:0!important;padding:4px 12px;font-size:11px;line-height:1.5;border-top:1px solid rgba(255,255,255,.3);opacity:.9;color:#fff!important;text-align:left}#chat .mp-hb{background:linear-gradient(135deg,#f6705c,#e94a3c)}#chat .mp-img{cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:160px;max-width:100%;min-height:150px;padding:14px 12px;box-sizing:border-box;border-radius:10px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);color:#5b6675;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-img svg{flex:none}#chat .mp-img span{display:block;width:100%;max-height:4.5em;overflow:hidden;font-size:12.5px;line-height:1.5;text-align:center;white-space:normal;word-break:break-all;overflow-wrap:anywhere}#chat .mp-img.mp-open span{max-height:none}#chat .mp-od{width:230px;max-width:100%;border-radius:9px;overflow:hidden;background:#fff;color:#111;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-od[data-ask]{cursor:pointer}#chat .mp-odt{padding:10px 12px 4px;font-size:14.5px;line-height:1.4;color:#111}#chat .mp-odm{display:flex;align-items:center;gap:10px;padding:2px 12px 10px;font-size:12.5px;line-height:1.5;color:#8e8e93}#chat .mp-odm span{flex:1;min-width:0;word-break:break-all}#chat .mp-odm i{flex:none;width:50px;height:50px;border-radius:50%;background:#f4f4f6;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:28px}#chat .mp-odf{display:flex;align-items:center;gap:6px;padding:6px 12px;border-top:1px solid #eee;font-size:12px;color:#666}#chat .mp-odf b{width:16px;height:16px;border-radius:4px;background:#ff5000;color:#fff;font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center}#chat .mp-odf b.mt{background:#ffc300;color:#000}#chat .mp-odf em{margin-left:auto;font-style:normal;color:#fa9d3b}#chat .mp-act{display:flex;gap:8px;margin-top:6px}#chat .mp-act a{padding:5px 14px;border-radius:14px;font-size:13px;line-height:1.4;background:#07c160;color:#fff;cursor:pointer;text-decoration:none}#chat .mp-act a+a{background:#fff;color:#333;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)}#chat .mp-done{margin-top:5px;font-size:12px;color:#9a9a9e}#chat .mp-c{margin:10px 0;max-width:420px;padding:13px 14px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.18)}#chat .mp-c .mp-av{width:40px;height:40px;border-radius:50%;box-shadow:none}#chat .mp-c>div{flex:1;min-width:0}#chat .mp-c em{display:flex;align-items:center;gap:6px;font-style:normal;font-weight:600;font-size:14.5px;line-height:1.3;color:#111}#chat .mp-c em s{text-decoration:none;font-weight:400;font-size:12.5px;color:#8e8e93;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#chat .mp-c em i{flex:none;margin-left:auto;font-style:normal;font-weight:500;font-size:11px;line-height:1.5;padding:0 8px;border-radius:9px;color:#fff;background:#ff2442}#chat .mp-c p{margin:4px 0 9px!important;font-size:15px;line-height:1.55;color:inherit;word-break:break-word;overflow-wrap:anywhere}#chat .mp-c u{color:#3478f6;text-decoration:none}#chat .mp-c small{display:flex;align-items:center;gap:20px;color:#8e8e93;font-size:12.5px;line-height:1.2}#chat .mp-tr{margin-left:auto;cursor:pointer;color:#1d9bf0;text-decoration:none}#chat .mp-c .mp-zh{display:none;margin:-3px 0 9px!important;padding-left:8px;border-left:2px solid #1d9bf0;color:#8b98a5;font-size:14px}#chat .mp-tron .mp-zh{display:block}#chat .mp-xhs u{color:#13386c}#chat .mp-weibo em i{background:#ff8200}#chat .mp-weibo u{color:#eb7350}#chat .mp-pyq .mp-av{border-radius:6px}#chat .mp-pyq em,#chat .mp-pyq u{color:#576b95}#chat .mp-pyq em i{background:#07c160}#chat .mp-x{background:#000;color:#e7e9ea}#chat .mp-x em{color:#e7e9ea}#chat .mp-x em s,#chat .mp-x small{color:#71767b}#chat .mp-x em i{background:#e7e9ea;color:#000}#chat .mp-x u{color:#1d9bf0}";
  const oldStyle = doc.getElementById(istyle.id); if (oldStyle) oldStyle.remove();
  doc.head.appendChild(istyle);
  let scanT = 0;
  const chatEl = doc.getElementById('chat');
  const kick = () => { if (!scanT) scanT = win.setTimeout(() => { scanT = 0; try { scanInline(); } catch (e) { console.warn('[小手机] 渲染气泡出错', e); } }, 200); };
  const mo = new win.MutationObserver(kick);
  // 保险: 用酒馆页面自己的定时器每 1.5 秒检查最近 20 楼; 并直接监听酒馆原生的渲染事件
  const scanIv = win.setInterval(() => { try { scanInline(20); } catch (e) { /* */ } }, 1500);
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
    const rep = [WM + '诊断 #18', `模式=${isMain() ? '正文气泡' : '小手机'} 气泡=${inlineOn()} API=${!!S.api} 占用=${busy} 正文生成中=${!!doc.body.dataset.generating} 数据=${!!D} 聊天区=${!!doc.getElementById('chat')}`, `楼层=${els.length} 气泡总数=${rows.length}`, `最后一楼: 命中=${(html.match(LINE) || []).length} 已渲染=${last ? last.querySelectorAll('.mp-r,.mp-c').length : 0}`,
      r ? `首个气泡: display=${cs.display} 尺寸=${Math.round(bx.width)}x${Math.round(bx.height)} 透明度=${cs.opacity} ${cs.visibility}` : '页面上没有气泡元素', err ? '错误: ' + err : '无错误',
      `助手接口: 事件=${!!fn('eventOn')} 生成=${!!fn('generateRaw')} 变量=${!!fn('getVariables')} 原生事件=${stEvs.length}`, '最后一楼开头: ' + html.slice(0, 240)].join('\n');
    try { win.navigator.clipboard.writeText(rep); } catch (e) { /* */ }
    win.alert(rep + '\n\n(已复制,可直接粘贴发给作者)');
  }
  mo.observe(chatEl || doc.body, { childList: true, subtree: true, characterData: true });
  const onImgErr = (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('mp-stk') && !/^(https?:|data:|\/)/.test(t.dataset.bqb)) { const n = +t.dataset.i + 1; if (n - S.cdn < CDNS.length) { t.dataset.i = n; t.src = stkUrl(t.dataset.bqb, n); } } };
  doc.addEventListener('error', onImgErr, true);
  const onVo = (e) => { const v = e.target && e.target.closest && e.target.closest('.mp-vo'); if (v) { v.classList.toggle('mp-open'); if (S.ttsOn) { const t = v.querySelector('.mp-vt'); if (t) speak(t.textContent, v.dataset.n); } }
    const im = e.target && e.target.closest && e.target.closest('.mp-img'); if (im) im.classList.toggle('mp-open');
    const trb = e.target && e.target.closest && e.target.closest('.mp-tr'); if (trb) { const cd = trb.closest('.mp-c'); if (cd) cd.classList.toggle('mp-tron'); }
    // 正文卡片上直接收款/退回、付款/拒绝(不用再跳进手机): 点一下卡片出按钮, 再点按钮才执行
    const at = (sel) => (e.target && e.target.closest ? e.target.closest(sel) : null);
    const btn = at('.mp-act a');
    if (btn && D) {
      const box = btn.parentNode, ok = btn.dataset.k === 'ok', od = box.dataset.t === 'od';
      const t = od ? settleOd(box.dataset.cid, box.dataset.id, ok) : settleTf(box.dataset.cid, box.dataset.id, ok);
      if (t) { const done = doc.createElement('div'); done.className = 'mp-done'; done.textContent = od ? (ok ? '已付款' : '已拒绝') : ok ? '已收款' : '已退回'; box.replaceWith(done); badge(); if (shown) render(); }
      else if (!(od && ok)) box.remove();
      return;
    }
    const card = at('.mp-tf,.mp-od[data-ask]');
    if (card && D && !isMe(card.dataset.n)) {
      const nx = card.nextElementSibling;
      if (nx && nx.classList.contains('mp-act')) return nx.remove();
      if (nx && nx.classList.contains('mp-done')) return;
      const od = card.classList.contains('mp-od'), c = D.contacts.find((x) => cname(x) === card.dataset.n);
      const t = c && [...chatOf(c.id)].reverse().find((x) => x.from === 'them' && x.status === 'pending' && (od ? x.type === 'order' && x.kind === 'ask' : x.type === 'transfer'));
      if (!t) return toast('这笔已经处理过了,或者还没同步到手机里');
      card.insertAdjacentHTML('afterend', `<div class="mp-act" data-t="${od ? 'od' : 'tf'}" data-cid="${esc(c.id)}" data-id="${esc(t.id)}"><a data-k="ok">${od ? '付款 ¥' + money(t.price) : t.hb ? '领取' : '收款'}</a><a data-k="no">${od ? '拒绝' : '退回'}</a></div>`);
    }
  };
  doc.addEventListener('click', onVo);

  /* ---------- 启动 ---------- */
  function boot() { pendMain = []; loadD(); nav = [{ p: 'home' }]; panel = ''; sheet = null; const n = (ctx().chat || []).length; if (n && purgeSrc((s) => s >= n)) saveD(); layout(); render(); island(); syncInject(); scanInline(); }
  const on = fn('eventOn');
  try {
    if (on) {
      const gb = fn('getButtonEvent');
      if (gb) { on(gb('手机显隐切换'), () => toggle()); on(gb('手机位置重置'), () => { S.x = S.y = S.mx = S.my = S.bx = S.by = null; saveS(); ball.style.cssText = ''; toggle(true); }); }
      const ev = window.tavern_events || win.tavern_events || API.tavern_events || {};
      on(ev.CHAT_CHANGED || 'chat_id_changed', () => { M.tog = null; setTimeout(boot, 300); });
      [ev.MESSAGE_RECEIVED || 'message_received', ev.MESSAGE_SENT || 'message_sent', ev.MESSAGE_EDITED || 'message_edited', ev.MESSAGE_SWIPED || 'message_swiped', ev.MESSAGE_UPDATED || 'message_updated'].forEach((n) => on(n, (id) => setTimeout(() => importInline(+id), 250)));
      // 删除楼层(包括"重新生成"时酒馆先删掉最后一楼): 参数是删除后的楼层数, 清掉这之后导入的手机内容
      on(ev.MESSAGE_DELETED || 'message_deleted', (len) => { const n = isNaN(+len) ? (ctx().chat || []).length : +len; if (D) purgeActs(n); if (purgeSrc((s) => s >= n)) afterPurge(); });
      on(ev.MESSAGE_SENT || 'message_sent', () => { touch(); tryDiary(); });
      // 用户这一楼是手机消息(从小手机发到正文的, 或正文里写了"发微信:…")时, 给这一次生成补一句格式提示; 生成结束后撤掉
      on(ev.MESSAGE_SENT || 'message_sent', (id) => { const m = (ctx().chat || [])[+id], t = m ? String(m.mes || '') : ''; USERLINE.lastIndex = 0; LINE.lastIndex = 0; hintOn = !!(m && m.is_user && inlineOn() && ((lastSent && t.trim() === lastSent) || USERLINE.test(t) || LINE.test(t))); USERLINE.lastIndex = 0; LINE.lastIndex = 0; syncInject(); });
      on(ev.GENERATION_ENDED || 'generation_ended', () => { if (hintOn) { hintOn = false; syncInject(); } });
      if (gb) on(gb('切换聊天模式'), () => { setMode(isMain() ? 'phone' : 'main'); toast(WM + ' 已切换到' + (isMain() ? '正文气泡模式' : '小手机模式')); });
      ['character_message_rendered', 'user_message_rendered', 'message_updated', 'message_swiped', 'generation_ended'].forEach((n) => on(n, kick));
      if (gb) on(gb('重新渲染正文气泡'), () => diag());
      if (gb) on(gb('小手机API开关'), () => { S.api = !S.api; saveS(); toast(WM + ' API 调用已' + (S.api ? '开启' : '关闭')); if (shown) render(); });
    }
  } catch (e) { console.warn('[小手机] 事件绑定失败', e); }
  const onResize = () => layout();
  win.addEventListener('resize', onResize); if (win.visualViewport) win.visualViewport.addEventListener('resize', onResize);
  const timer = setInterval(() => { tick(); if (M.tog && top().p === 'player') { const e = view.querySelector('.togt'); if (e) e.textContent = `和 ${charName()} 一起听了 ${togMin()} 分钟`; } if (top().p === 'home' && shown && !sheet) { const h = view.querySelector('.wd h1'); if (h) h.textContent = hm(); } }, 15000);
  // 刷新/关闭页面前把还没写盘的数据立刻存掉(之前 400ms 防抖内刷新会丢, 比如刚生成的日程)
  const onUnload = () => { if (saveT) flushD(); };
  win.addEventListener('beforeunload', onUnload);
  // 手机浏览器切到后台时不一定触发 beforeunload: 页面一隐藏就把没存的数据和设置写掉
  const onHide = () => { if (doc.visibilityState !== 'hidden') return; if (saveT) flushD(); if (srvT) { clearTimeout(srvT); srvT = 0; pushS(); } };
  doc.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', () => { onUnload(); doc.removeEventListener('visibilitychange', onHide); win.clearInterval(idleIv); win.removeEventListener('beforeunload', onUnload); clearInterval(timer); win.removeEventListener('resize', onResize); if (win.visualViewport) win.visualViewport.removeEventListener('resize', onResize); if (M.audio) { M.audio.pause(); M.audio.removeAttribute('src'); } try { const un = fn('uninjectPrompts'); un && un(['myphone_sync', 'myphone_inline']); } catch (e) { /* */ } setInj('myphone_sync', ''); setInj('myphone_inline', ''); setInj('myphone_hint', ''); mo.disconnect(); win.clearTimeout(scanT); win.clearInterval(scanIv); stOff(); doc.removeEventListener('error', onImgErr, true); doc.removeEventListener('click', onVo); try { unInline(); } catch (e) { /* */ } istyle.remove(); host.remove(); });
  boot();
  console.log('✅ 鱼鱼小手机 v18 已加载'); toast(WM + '已加载');
})();
