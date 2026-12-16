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
    const days = [D.days.length ? '〔纪念日〕' + D.days.map((d) => d.name + ' ' + d.date).join('; ') : '', (S.shared || {})[cardName()] && S.shared[cardName()].length ? `〔${userName()}和${charName()}的共享歌单〕` + S.shared[cardName()].slice(0, 6).map((t) => '《' + t.name + '》' + (t.by === 'ta' ? `(${charName()}点的)` : '')).join('') : ''].filter(Boolean).join('\n');
    // 朋友圈里已有的动态也告诉正文的 AI: 它在正文里发新动态、写评论时才接得上之前的
    const pyqMemo = inlineOn() && D.feeds.pyq && D.feeds.pyq.posts.length ? `〔朋友圈里已有的动态(从旧到新)〕\n${feedMemo('pyq', 5)}` : '';
    const body = parts.concat(S.sync ? days : '', pyqMemo, peekMeText(), wxText(), clkText(), remText(), blockText()).filter(Boolean);
    put('myphone_sync', 2, body.length ? `[${userName()}手机里的内容(微信记录等),这些事已经发生,剧情需与之保持一致]\n${body.join('\n\n')}` : '');
  }
  // 允许 TA 偷看我的手机时, 把备忘录和我发过的照片告诉正文的 AI(不额外调用 API, 随正文一起带上)
  const peekMeText = () => {
    if (!au('peekMe') || !D) return '';
    const memos = (D.memos || []).slice(0, 8).map((x) => '- ' + x.text);
    const pics = [].concat(...Object.values(D.chats)).filter((m) => m.from === 'me' && m.type === 'image' && m.text).slice(-5).map((m) => '- ' + m.text);
    if (!memos.length && !pics.length) return '';
    return `〔${userName()}的手机(${charName()}有机会拿到或偷看时能看到这些;看不看、看到后怎么反应由人设决定,没看到之前不要当成已经知道)〕${memos.length ? '\n备忘录:\n' + memos.join('\n') : ''}${pics.length ? '\n相册里最近的照片:\n' + pics.join('\n') : ''}`;
  };
  // TA 的日程里, 此刻大概在做什么(给"主动找我"用, 不额外调用 API)
  // 日程: 单人卡一份(D.plan); 多人卡每个角色一份(D.plans[角色名])
  const planOf = (w) => (w ? (D.plans || {})[w] || (S.plans || {})[cardName() + '/' + w] || [] : D.plan.length ? D.plan : (S.plans || {})[cardName()] || []);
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
    const m = n.match(new RegExp('^(.{1,14}?)' + ARROW + '(.{0,30})$')) || n.match(/^(.{1,12}?)\s*对\s*(.{1,12})$/);
    if (!m) return [n, ''];
    // 收件人是带书名号的群名(《XX》项目群)时, 末尾的 》 上面被当成引号去掉了, 补回来
    let b = m[2].trim(); if (/《/.test(b) && !/》/.test(b)) b += '》';
    return [m[1].trim(), b];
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
  const TAGS = '好友申请|文字|表情|语音|转账|红包|位置|音乐|图片|收款|退回|外卖|购物|代付|引用|视频来电|来电';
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
      // 外语消息后面自带的译文: "原文 || 译文"(和 X 的写法一样), 拆出来放进 tr。原文不是外语的不拆(中文消息里正好写了 || 的, 后半句不能吞掉)
      let tr = '';
      if (tag === '文字' || tag === '语音' || tag === '引用') { const k = v.split(/\s*(?:\|\||｜｜)\s*/); if (k.length > 1 && k[0].trim() && (isForeign(k[0]) || String(S.trLang || '').trim())) { v = k[0].trim(); tr = k.slice(1).join(' ').trim(); } }
      const [a, b, c3] = v.split(/[|｜]/).map((x) => (x || '').trim());
      const add = (x) => { x._t = m ? 1 : 0; if (tr && (x.type === 'text' || x.type === 'voice')) x.tr = tr; out.push(x); };
      if (tag === '好友申请') add({ type: 'freq', text: v || '请求添加你为朋友' });
      else if (tag === '收款' || tag === '退回') add({ act: tag });
      else if (tag === '代付' && !a) add({ act: tag });
      else if (tag === '来电' || tag === '视频来电') { if (strict) add({ act: '来电', video: tag === '视频来电', text: v }); else add({ type: 'text', text: `[${tag}]${v ? ' ' + v : ''}` }); }
      else if (!v) return;
      else if (tag === '外卖' || tag === '购物' || tag === '代付') add({ type: 'order', name: a, price: Math.abs(parseFloat(String(b).replace(/[^\d.]/g, ''))) || 0, note: c3 || '', shop: tag === '外卖' ? '美团外卖' : '淘宝', emoji: tag === '外卖' ? '🥡' : '🛍️', kind: tag === '代付' ? 'ask' : 'gift', status: tag === '代付' ? 'pending' : 'done' });
      else if (tag === '表情') { if (!isMe(name) && !au('stkTa')) return; const k = findStk(v); add(k ? { type: 'sticker', p: k.p, cap: v } : { type: 'text', text: `[${v}]` }); }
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
  // why = 这次主动开口的缘由(天气关心、专注结束等), 写在聊天记录后面
  async function reply(cid, idle, only, why) {
    if (!S.api || isMain()) return;
    if (contact(cid).blocked) return;   // 拉黑了: 对方的消息发不过来
    if (typing[cid]) { typing[cid] = 2; return; }
    typing[cid] = 1; refreshChat(); island();
    const c = contact(cid), name = cname(c);
    try {
      const sys = `【手机微信模式】现在不是写小说。${userName()}正在用手机微信${c.group ? `在群聊「${name}」里聊天,群成员:${c.members.join('、')}` : `和「${name}」聊天`}${c.note ? `(设定:${c.note})` : ''}${!c.group && castNote(name) ? `(${castNote(name)})` : ''}。${c.group && stGroup() ? '群成员人设:\n' + c.members.map((n) => castNote(n).slice(0, 600)).filter(Boolean).join('\n') + '\n' : ''}你只扮演${c.group ? '这些群成员(可以多人发言、互相接话)' : `「${name}」`},结合人设、世界观和当前剧情回复微信。
输出规则:每行一条消息,${c.group ? '行首先写"发言人名字: "再写标签' : '行首必须带标签'},可用标签:
[文字] 内容
${au('stkTa') ? `[表情] 表情含义(如:开心、哭、生气、抱抱、亲亲、爱你、无语、害羞、委屈、晚安、谢谢、疑问、震惊、好的、不要、饿、困、想你、撒娇、得意${S.myStickers.length ? '、' + S.myStickers.slice(0, 40).map((s) => s.cap).join('、') : ''})
` : ''}[语音] 语音的文字内容
[图片] 对图片内容的描述
[转账] 金额|备注
[红包] 金额|祝福语
[位置] 地点名|详细地址
[音乐] 歌名|歌手
[外卖] 商品名|价格|备注 (给对方点外卖,对方会收到订单卡片) / [购物] 商品名|价格|备注 (给对方网购下单)${S.shopAdult ? '(双方都是成年人时,可以是情趣内衣、成人用品等暧昧的礼物)' : ''}
[代付] 商品名|价格 (请对方帮你付款) / 单独一行 [代付] 表示替对方付掉TA发来的代付请求
[引用] 被引用的那句原话|你的回复 (针对对方某一句话回复时用,偶尔用即可)
[收款](收下对方的转账) / [退回](退回对方的转账)${!c.group && au('callIn') ? '\n[来电] 接通后说的第一句话 (直接给对方打语音电话;[视频来电] 是打视频。只有按人设和剧情此刻真的会打电话时才用,平时很少用;一次回复最多一个,放在最后一行)' : ''}${trOn() ? `\n如果某条消息是用外语写的(不是${trLang()}),在这条消息同一行的末尾加 || 和${trLang()}翻译,例:[文字] Good night || 晚安。本来就是${trLang()}的消息不要加。` : ''}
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
      const out = await ai(sys, `${sums ? `【更早的聊天摘要】\n${sums}\n\n` : ''}【微信聊天记录】\n${hist || '(暂无)'}\n\n${why ? why + '\n' : ''}${idle ? `${userName()}已经 ${idle} 分钟没有动静了。请以${actor}的身份主动给${userName()}发消息:按人设和当前关系找一个自然的理由(分享日常、看到的东西、问候、想念、追问之前的事等),不一定要提对方没说话;如果按人设TA绝不会主动找人,就发一条很短、很符合性格的消息。${pn ? `按TA的日程,此刻大概在:${pn}。` : ''}` : `请以${actor}的身份${hist ? '回复最新的消息' : '主动发来消息'}。${atHint}`}`);
      if (D !== dref) return;
      const msgs = (c.group ? parseGroup(out, c) : parseReply(out, name, true)).filter((m) => m.type !== 'freq');
      if (!msgs.length) throw new Error('AI 返回了空内容');
      for (const m of msgs) {
        if (m.quote) { const q = [...chatOf(cid)].reverse().find((x) => x.text && x.from !== 'sys' && (x.text.includes(m.quote.text) || m.quote.text.includes(x.text))); m.quote.who = q ? (q.from === 'me' ? userName() : q.who || name) : userName(); }
        await sleep(450 + Math.random() * 700);
        if (D !== dref) return;
        if (m.act === '来电') { if (!c.group && au('callIn')) incoming(cid, m.video, m.text); continue; }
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
  function push(cid, m) { if (dead) return m; m.id = uid(); m.ts = Date.now(); chatOf(cid).push(m);
    // 没有图的 [图片]: 正文里带进来的先看以前是不是画过; TA 新发来的, 开了"自动生成配图"就画出来(重建旧楼层时不画)
    if (m.type === 'order' && m.from === 'them' && m.name && !odUrl(m.name) && imgOn() && S.imgAuto && (m.src == null || m.src >= (ctx().chat || []).length - 1)) setTimeout(() => ordImg(m.name), 400);
    if (m.type === 'image' && !m.url) {
      const u = m.src != null && D.iimg && D.iimg[imgKey(m.text)];
      if (u) m.url = u;
      else if (m.from === 'them' && imgOn() && S.imgAuto && (m.src == null || m.src >= (ctx().chat || []).length - 1)) setTimeout(() => msgImg(m, m.who || cname(contact(cid))), 400);
    } const c = chatOf(cid); if (c.length > 300) { D.archive = D.archive || {}; D.archive[cid] = (D.archive[cid] || []).concat(c.splice(0, 50)); D.archive[cid] = D.archive[cid].slice(-500); } if (S.autoSum && c.length % 20 === 0) trySummary(cid); saveD(); return m; }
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

