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

