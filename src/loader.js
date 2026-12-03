/* 鱼鱼小手机 · 加载器 · 作者:鱼鱼 · 原创,禁止抄袭、盗用署名与倒卖
   这个脚本本身很小: 它从 GitHub 仓库(经 jsDelivr 镜像)拉取完整的小手机代码并运行。
   以后更新只需要更新仓库, 不用重新导入脚本。断网时使用上次缓存的版本。 */
(async function () {
  'use strict';
  const win = window.parent && window.parent !== window ? window.parent : window;
  const PATH = 'gh/anngibiera951-debug/yuyu-phone@main/dist/phone.js';
  const MIRRORS = ['https://cdn.jsdmirror.com/', 'https://fastly.jsdelivr.net/', 'https://testingcf.jsdelivr.net/', 'https://cdn.jsdelivr.net/'];
  const CKEY = 'myphone_code_v1';
  const toast = (m) => { try { win.toastr && win.toastr.info(m, '', { timeOut: 4000 }); } catch (e) { /* */ } };
  // 防止把镜像的报错页当成代码缓存下来
  const ok = (t) => typeof t === 'string' && t.length > 50000 && t.includes('myphone-host');
  async function get(u) {
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 8000);
    try {
      const r = await fetch(u, { cache: 'no-cache', credentials: 'omit', signal: ac.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    } finally { clearTimeout(timer); }
  }
  async function pull() {
    for (const m of MIRRORS) {
      try { const t = await get(m + PATH); if (ok(t)) return t; } catch (e) { /* 换下一个镜像 */ }
    }
    return '';
  }
  const save = (t) => { try { win.localStorage.setItem(CKEY, t); } catch (e) { /* 存不下就每次联网拉取 */ } };
  // 在脚本 iframe 的全局作用域里运行, 和直接把代码贴进酒馆助手的效果一样
  const run = (code) => (0, eval)(code + '\n//# sourceURL=yuyu-phone.js');

  let cached = '';
  try { cached = win.localStorage.getItem(CKEY) || ''; } catch (e) { /* */ }
  if (ok(cached)) {
    // 有缓存: 先立刻启动, 后台检查更新, 有新版本下次刷新生效
    run(cached);
    pull().then((t) => { if (t && t !== cached) { save(t); toast('鱼鱼小手机有新版本,刷新页面后生效'); } });
    return;
  }
  const fresh = await pull();
  if (!fresh) { toast('鱼鱼小手机加载失败:连不上代码仓库的镜像,请检查网络后刷新页面'); return; }
  save(fresh);
  run(fresh);
})();
