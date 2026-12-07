/* 鱼鱼小手机 · 加载器 · 作者:鱼鱼 · 原创,禁止抄袭、盗用署名与倒卖
   这个脚本本身很小: 它从 GitHub 仓库拉取完整的小手机代码并运行(先试 GitHub 直连, 再试 jsDelivr 镜像)。
   以后更新只需要更新仓库, 不用重新导入脚本。断网时使用上次缓存的版本。 */
(async function () {
  'use strict';
  const win = window.parent && window.parent !== window ? window.parent : window;
  const REPO = 'anngibiera951-debug/yuyu-phone', FILE = 'dist/phone.js';
  const SOURCES = ['https://raw.githubusercontent.com/' + REPO + '/main/' + FILE].concat(
    ['https://cdn.jsdmirror.com/', 'https://fastly.jsdelivr.net/', 'https://testingcf.jsdelivr.net/', 'https://cdn.jsdelivr.net/'].map((m) => m + 'gh/' + REPO + '@main/' + FILE));
  const CKEY = 'myphone_code_v1';
  const toast = (m) => { try { win.toastr && win.toastr.info(m, '', { timeOut: 4000 }); } catch (e) { /* */ } };
  // 防止把镜像的报错页当成代码缓存下来
  const ok = (t) => typeof t === 'string' && t.length > 50000 && t.includes('myphone-host');
  // 代码开头的 "yuyu-build:数字" 是版本号; 镜像有缓存延迟, 可能拿到比本地还旧的代码, 旧的不要
  const build = (t) => { const m = /yuyu-build:(\d+)/.exec(String(t).slice(0, 800)); return m ? +m[1] : 0; };
  async function get(u) {
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 8000);
    try {
      const r = await fetch(u, { cache: 'no-cache', credentials: 'omit', signal: ac.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } finally { clearTimeout(timer); }
  }
  async function pull() {
    for (const u of SOURCES) {
      try { const t = await get(u); if (ok(t)) return t; } catch (e) { /* 换下一个来源 */ }
    }
    return '';
  }
  // 代码缓存放在 IndexedDB: 几百 KB 的代码放 localStorage 会挤占酒馆和小手机设置共用的 5MB 配额。IndexedDB 用不了时才退回 localStorage
  const idb = (mode, f) => Promise.race([new Promise((res, rej) => {
    let r;
    try { r = win.indexedDB.open('yuyu-phone-loader', 1); } catch (e) { rej(e); return; }
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      try {
        const db = r.result, tx = db.transaction('kv', mode), q = f(tx.objectStore('kv'));
        tx.oncomplete = () => { db.close(); res(q.result); };
        tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
      } catch (e) { rej(e); }
    };
  }), new Promise((_, rej) => setTimeout(() => rej(new Error('idb timeout')), 3000))]);
  const lsGet = () => { try { return win.localStorage.getItem(CKEY) || ''; } catch (e) { return ''; } };
  const lsDel = () => { try { win.localStorage.removeItem(CKEY); } catch (e) { /* */ } };
  async function load() {
    try { const t = await idb('readonly', (s) => s.get('code')); if (ok(t)) { lsDel(); return { code: t, old: false }; } } catch (e) { /* */ }
    return { code: lsGet(), old: true };   // 旧版加载器存在 localStorage 里的缓存
  }
  async function save(t) {
    try { await idb('readwrite', (s) => s.put(t, 'code')); lsDel(); return; } catch (e) { /* */ }
    try { win.localStorage.setItem(CKEY, t); } catch (e) { /* 存不下就每次联网拉取 */ }
  }
  // 旧版加载器留下的"版本号"记录(里面带时间戳, 会导致每次都提示有新版本), 清掉
  try { win.localStorage.removeItem('myphone_version_v1'); win.localStorage.removeItem('myphone_last_method_v1'); } catch (e) { /* */ }
  // 在脚本 iframe 的全局作用域里运行, 和直接把代码贴进酒馆助手的效果一样
  const run = (code) => (0, eval)(code + '\n//# sourceURL=yuyu-phone.js');

  const { code: cached, old } = await load();
  if (ok(cached)) {
    // 有缓存: 先立刻启动, 后台检查更新。只有"内容确实不同、而且不比本地旧"才算新版本, 下次刷新生效
    run(cached);
    pull().then(async (t) => {
      if (t && t !== cached && build(t) >= build(cached)) { await save(t); toast('鱼鱼小手机有新版本,刷新页面后生效'); }
      else if (old) await save(cached);   // 把旧缓存搬进 IndexedDB, 腾出 localStorage
    });
    return;
  }
  const fresh = await pull();
  if (!fresh) { toast('鱼鱼小手机加载失败:连不上代码仓库,请检查网络后刷新页面'); return; }
  run(fresh);
  save(fresh);
})();
