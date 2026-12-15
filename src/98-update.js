  /* ---------- 不刷新页面更新 ----------
     发现仓库里有新版本时, 设置里出现"立即更新": 点了以后把当前这一份收掉(复用页面关闭时的清理: 定时器、监听、界面、正文气泡),
     再当场运行新代码。加载器不用改: 顺手把新代码写进加载器的缓存, 下次刷新也是新的 */
  const STAMP = '__STAMP__';
  let dead = false, upd = null, upBusy = false;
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
