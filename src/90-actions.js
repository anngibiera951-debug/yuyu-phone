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
    avclr: () => { S.myAvatar = ''; saveS(); render(); toast('已改回酒馆头像'); },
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

