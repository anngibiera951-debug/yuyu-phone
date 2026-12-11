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
      const ps = D.contacts.filter((x) => !x.group), a = cavatar(c);
      const icon = (act, attr, cls, g, lb) => `<div class="ic" data-act="${act}" ${attr}><i class="${cls}">${ico(g)}</i><span>${lb}</span></div>`;
      return `<div class="app tah ${S.iconGlass !== false ? 'glass' : ''}"><div class="tabg"${a ? ` style="background-image:url('${esc(a)}')"` : ''}></div><div class="tatop"><a data-act="back">‹</a>${ps.length > 1 ? `<div class="ppl">${ps.map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(dname(x))}</a>`).join('')}</div>` : ''}</div>
<div class="wd"><h1>${hm()}</h1><p>${dayStr(pnow())}</p><p class="taw" data-act="whomenu">${av(a, dname(c))}<span>${nm} 的 iPhone</span>${ico('square-pencil')}</p></div>
<div class="grid">${Object.keys(PKA).map((x) => icon('peekk', `data-k="${x}"`, PKA[x][1], PKA[x][2], PKA[x][0])).join('')}</div>
<div class="dock">${cid === 'main' ? icon('peekwx', '', 'i-wx', 'chat-bubble-2-fill', '') : ''}${icon('peekfind', '', 'i-find', 'location-fill', '')}</div></div>`;
    }
    if (k === 'mom') {
      const ms = momsOf(cid);
      return `<div class="app peek pyqv">${nb('朋友圈', re)}<div class="body"><div class="pcov" style="height:170px"></div><div class="pme" style="margin-bottom:14px"><b>${nm}</b>${av(cavatar(c), dname(c))}</div>${ms.map((p) => momHtml(p, c)).join('') || `<p class="emp">${ld ? '正在偷看…' : '点右上角 ↻ 看看 TA 发过的朋友圈'}</p>`}</div></div>`;
    }
    const list = (D.peek[cid] || {})[k] || [];
    if (o.i != null && list[o.i]) {
      const it = list[o.i];
      if (k === 'album') return `<div class="app peek tadk taph">${nb('', '')}<div class="body"><div class="tabig">${esc(it.title.slice(0, 4))}</div><p>${esc(it.content)}</p><small>${esc(it.time)}</small></div></div>`;
      return `<div class="app peek tan tand">${nb('', '')}<div class="body"><small>${esc(it.time)}</small><h2>${esc(it.title)}</h2><p>${esc(it.content)}</p></div></div>`;
    }
    const head = `<h2 class="tat">${PKA[k][0]}</h2><p class="tas">${nm} 的 iPhone${list.length ? ' · ' + list.length + ' 项' : ''}</p>`;
    const emp = list.length ? '' : `<p class="emp">${ld ? '正在偷看…' : '点右上角 ↻ 看看 TA 的' + PEEK[k][0]}</p>`;
    let body = '', cls = '';
    if (k === 'memo') { cls = 'tan'; body = list.length ? `<div class="tal">${list.map((i, n) => `<div data-act="peeki" data-i="${n}"><b>${esc(i.title)}</b><p><small>${esc(i.time)}</small>${esc(i.content)}</p></div>`).join('')}</div>` : ''; }
    else if (k === 'album') body = `<div class="tag">${list.map((i, n) => `<a data-act="peeki" data-i="${n}">${esc(i.title.slice(0, 4))}<span>${esc(i.content)}</span></a>`).join('')}</div>`;
    else if (k === 'web') body = list.length ? `<div class="tal taw2">${list.map((i) => `<div data-act="exp">${ico('globe')}<span><b>${esc(i.title)}</b><p>${esc(i.content)}</p></span><small>${esc(i.time)}</small></div>`).join('')}</div>` : '';
    else { if (k === 'av') cls = 'tadk tav'; body = list.map((i) => `<div class="tao" data-act="exp"><i>${ico(k === 'av' ? 'play-fill' : 'bag-fill')}</i><div><b>${esc(i.title)}</b><p>${esc(i.content)}</p><small>${esc(i.time)}</small></div></div>`).join(''); }
    return `<div class="app peek ${cls}">${nb('', re)}<div class="body">${head}${body}${emp}</div></div>`;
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
  P.shop = (o) => {
    const tab = o.tab || 'res', ld = loading === 'shop';
    const card = (g, i) => `<div class="gd"><div class="gim">${esc(g.emoji)}</div><div><b>${esc(g.name)}</b><p>${esc(g.desc)}</p><div class="gp"><strong>¥${money(g.price)}</strong><small>${esc(g.sales || '')}</small></div><small style="font-size:11px;color:#a0a0a5">${esc(g.shop || '')} · ${esc(g.plat || '淘宝')}</small><div class="gb"><a data-act="buy" data-i="${i}">自己买</a><a class="g1" data-act="buy" data-i="${i}" data-k="gift">送TA</a><a class="g2" data-act="buy" data-i="${i}" data-k="ask">找TA付</a></div></div></div>`;
    const ords = (D.orders || []).map((x) => `<div class="row"><i class="gi">${esc(x.emoji)}</i><div><b>${esc(x.name)}</b><p>${esc(x.plat)} · ${{ self: '自己买的', gift: '送给' + esc(charName()), ask: '请 ' + esc(charName()) + ' 代付', got: esc(charName()) + ' 送我的' }[x.kind] || ''} · ${new Date(x.ts).toLocaleString()}</p></div><small>¥${money(x.price)}</small></div>`).join('') || '<p class="emp">还没有订单</p>';
    return `<div class="app shop">${nb('外卖 · 购物')}<div class="body"><div class="srch"><input id="shq" placeholder="奶茶 / 鲜花 / 礼物 / ${S.shopAdult ? '情趣内衣' : '零食'}…" value="${esc(o.q || '')}" enterkeyhint="search"><a data-act="shopgo">${ld ? '搜索中…' : '搜索'}</a></div><div class="ptab"><a data-act="shoptab" data-t="res" class="${tab === 'res' ? 'on' : ''}">商品</a><a data-act="shoptab" data-t="ord" class="${tab === 'ord' ? 'on' : ''}">我的订单</a></div>${tab === 'ord' ? ords : D.shop.length ? `<div class="sgd">${D.shop.map(card).join('')}</div>` : `<p class="emp">${ld ? '搜索中…' : '搜一下,看看有什么'}</p>`}</div></div>`;
  };
  P.lock = () => `<div class="home lock" data-act="unlock"><div class="wd"><p>${dayStr(pnow())}</p><h1>${hm()}</h1></div><div class="nts">${notes.slice(0, 4).map((n) => `<div class="nt1" data-act="${n.app ? 'open' : 'chat'}" data-app="${n.app || ''}" data-cid="${n.cid}"><b>${ico(n.app ? 'compass-fill' : 'chat-bubble-fill')} ${esc(n.name)}</b><p>${esc(n.text)}</p></div>`).join('')}</div><p class="ul">轻点解锁</p><p class="wm">${WM}</p></div>`;

