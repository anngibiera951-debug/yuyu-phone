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
  console.log('✅ 鱼鱼小手机 V' + ver(BUILD) + ' (build __BUILD__) 已加载'); toast(WM + '已加载');
  // 更新报告: 老用户升级后弹一次(手机收起时先提示, 打开手机再弹); 第一次安装的不弹
  if ((S.seenBuild || 0) < NEWS[0].v) {
    if (lsS._ts || srvS) { newsPending = true; if (shown) setTimeout(newsCheck, 900); else toast(`${WM} 已更新到 V${ver(BUILD)},打开小手机看看更新了什么`); }
    else { S.seenBuild = BUILD; saveS(); }
  }
})();
