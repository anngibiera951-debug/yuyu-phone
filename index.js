/* 鱼鱼小手机 · 酒馆扩展入口 · 作者:鱼鱼 · 原创,禁止抄袭、盗用署名与倒卖
   在酒馆"扩展 → 安装扩展"里粘贴本仓库链接即可安装; 仓库更新后酒馆会提示/自动更新。
   小手机调用 AI、保存数据要用到「酒馆助手」(JS-Slash-Runner)扩展提供的函数, 所以酒馆助手仍需安装并启用。
   这个文件只负责: 等酒馆助手就绪 → 把需要的函数交给小手机 → 运行同目录下的 dist/phone.js */
const HERE = new URL('.', import.meta.url).href;
const NEED = ['generate', 'generateRaw', 'getVariables', 'updateVariablesWith', 'injectPrompts', 'uninjectPrompts', 'getCurrentCharacterName'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toast = (m) => { try { window.toastr && window.toastr.warning(m, '', { timeOut: 8000 }); } catch (e) { /* */ } };

// 酒馆助手把接口挂在全局的 TavernHelper 上; 它可能比本扩展晚一点初始化, 最多等 30 秒
async function waitHelper() {
  for (let i = 0; i < 60; i++) {
    const th = globalThis.TavernHelper;
    if (th && typeof th.generateRaw === 'function' && typeof th.getVariables === 'function') return th;
    await sleep(500);
  }
  return null;
}

(async () => {
  try {
    const th = await waitHelper();
    // 已经有一个小手机在运行(同时启用了酒馆助手脚本版/加载器版): 不重复加载
    if (document.getElementById('myphone-host')) { console.info('[鱼鱼小手机] 检测到脚本版已在运行, 扩展版不重复加载'); return; }
    const ctx = window.SillyTavern.getContext();
    const api = {
      // 酒馆自带的事件接口(酒馆助手的 eventOn 只给脚本用)
      eventOn: (name, f) => ctx.eventSource.on(name, f),
      tavern_events: (th && th.tavern_events) || ctx.eventTypes || ctx.event_types || {},
    };
    if (th) NEED.forEach((k) => { if (typeof th[k] === 'function') api[k] = th[k]; });
    else toast('鱼鱼小手机:没有检测到「酒馆助手」扩展。请先安装并启用酒馆助手,否则手机无法调用 AI,数据也不会保存。');
    let ver = '';
    try { ver = (await (await fetch(HERE + 'manifest.json', { cache: 'no-cache' })).json()).version || ''; } catch (e) { /* 取不到版本号就不带 */ }
    window.__yuyuPhoneApi = api;
    try { await import(HERE + 'dist/phone.js' + (ver ? '?v=' + encodeURIComponent(ver) : '')); } finally { delete window.__yuyuPhoneApi; }
  } catch (e) {
    console.error('[鱼鱼小手机] 扩展加载失败', e);
    toast('鱼鱼小手机加载失败:' + (e && e.message ? e.message : e));
  }
})();
