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
  /* 自定义美化: 用户自己写/上传的 CSS。手机界面的那份放在手机的 shadow DOM 里(只影响小手机, 排在自带样式后面所以能覆盖);
     正文气泡的那份放在酒馆页面上(正文里的气泡不在 shadow DOM 里) */
  const ustyle = doc.createElement('style'); ustyle.id = 'myphone-user-style'; root.appendChild(ustyle);
  const ustyle2 = doc.createElement('style'); ustyle2.id = 'myphone-user-inline-style';
  { const o = doc.getElementById(ustyle2.id); if (o) o.remove(); }
  doc.head.appendChild(ustyle2);
  function applyCss() { const on = S.cssOn !== false; ustyle.textContent = on ? String(S.css || '') : ''; ustyle2.textContent = on ? String(S.cssInline || '') : ''; }
  applyCss();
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
    const rep = [WM + '诊断 #__BUILD__', `模式=${isMain() ? '正文气泡' : '小手机'} 气泡=${inlineOn()} API=${!!S.api} 占用=${busy} 正文生成中=${!!doc.body.dataset.generating} 数据=${!!D} 聊天区=${!!doc.getElementById('chat')}`, `楼层=${els.length} 气泡总数=${rows.length}`, `最后一楼: 命中=${(html.match(LINE) || []).length} 已渲染=${last ? last.querySelectorAll('.mp-r,.mp-c').length : 0}`,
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

