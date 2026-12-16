  /* ---------- 正文中插气泡/帖子:一行一条,【平台】名字:内容 ---------- */
  // 参考柏柏的提示词结构: 用标签包裹, 强调"涉及时应按格式输出"而不是"大概率不需要"
  // 多人卡/群聊: 示例里用第一个角色的名字; 有群聊时告诉正文的 AI 群消息怎么写
  const egName = () => cast()[0] || charName();
  const groupHint = () => {
    const cs = cast();
    const gl = D ? D.contacts.filter((c) => c.group && (c.members || []).length).map((g) => `「${cname(g)}」(成员:${g.members.join('、')}、${userName()})`).concat(Object.keys(D.tgrp || {}).map((k) => `「${k}」(成员:${D.tgrp[k].join('、')};${userName()}不在群里)`)) : [];
    return (cs.length > 1 ? `\n这里有多个角色:${cs.join('、')}。他们各自用自己的名字发消息,不要用"${charName()}"当发送人。\n` : '')
      + `
## 微信群
三个人以上在同一个聊天里说话就是微信群,群里的消息必须用【群聊】,名字写成"发言人→群名",同一个群的消息一行一条连着写(会显示成一张群聊卡片)。
- 群名按人设和剧情自己起,要像真实的微信群名;同一个群前后必须用同一个群名。
- 一个群第一次出现时,先想清楚群里一共有哪些人、${userName()}在不在群里,在群名后面用括号写出全部成员:
【群聊】${egName()}→群名(${egName()}、成员B、成员C、${userName()}):内容
【群聊】成员B→群名:内容
- 之后再写群聊,先对照下面"现有群聊":是已有的群就用原来的群名,不用再写成员;有新人进群,在群名后面的括号里写上新成员;确实是另一个群才起新群名。
- ${userName()}不在群里的群(比如${egName()}和同事、朋友的群),成员里不要写${userName()}。
`
      + (gl.length ? `现有群聊:${gl.join(';')}\n` : '');
  };
  const inlinePrompt = () => `<手机聊天格式>
## 消息聊天
在正文中涉及手机聊天消息时,应按照以下格式输出,每一条单独写成一行:
【平台】名字:内容
平台只能是:微信、朋友圈、小红书、微博、X

示例:
【微信】${userName()}:你好
【微信】${egName()}:到家了吗
【小红书】${egName()}:周末探店,这家真的绝

不是和${userName()}聊、而是${egName()}和别人(NPC)之间的微信,名字写成"发送人→接收人":
【微信】某NPC→${egName()}:明天还来吗
【微信】${egName()}→某NPC:看情况
${groupHint()}
帖子下面的评论(朋友圈、小红书、微博、X 都一样):紧跟在那条帖子后面一行一条地写,名字写成"评论人→发帖人";评论区里回复别的评论,写成"评论人→被回复的人"。帖子和它的评论会显示在同一张卡片里:
【小红书】${egName()}:今天的晚霞
【小红书】吃瓜路人甲→${egName()}:这也太甜了吧
【小红书】${egName()}→吃瓜路人甲:谢谢夸奖
评论之前已经发过的帖子,也是写"评论人→发帖人"。不同的帖子之间用正文叙述隔开;评论不要写成一条新帖子。
朋友圈是连续的:发新动态、写评论前先想想这个人之前发过什么、别人评论过什么,前后要对得上,不要重复发已经发过的内容。${S.aiPost ? '' : `不要替${userName()}发朋友圈或帖子。`}不要替${userName()}点赞、评论。

X 上的内容用英文写,并在同一行后面加 || 和中文翻译:
【X】night_owl:what a day || 真是漫长的一天
${trOn() ? `微信和群聊里的消息如果是用外语写的(不是${trLang()}),也在同一行后面加 || 和${trLang()}翻译;本来就是${trLang()}的消息不要加:
【微信】${egName()}:Good night || 晚安
` : ''}
## 特殊消息格式
微信的内容还可以写成:
${au('stkTa') ? '[表情]开心、' : ''}[语音]内容、[转账]金额、[红包]金额|祝福、[位置]地点、[图片]描述、[外卖]商品|价格|备注、[购物]商品|价格|备注(${egName()}按人设可能主动给${userName()}点外卖/买东西${S.shopAdult ? ',成年人之间也可以是情趣用品等暧昧礼物' : ''})、[代付]商品|价格(请对方代付)、[收款] / [退回](收下或退回对方的转账)

特殊消息均为独立消息,不可多个特殊消息合并为一条,也不可附带文字消息内容
${au('stkTa') ? '' : `${userName()}以外的人不发表情包。\n`}${au('freqOn') ? `
还不是${userName()}微信好友的人(剧情里新认识的、要到或拿到联系方式的角色),想加${userName()}微信时,按人设可以主动发好友申请,单独一行:
【微信】名字:[好友申请]验证消息
已经在和${userName()}微信聊天的人不用申请。
` : ''}
## 语音 / 视频通话
打电话、接电话、电话里说的每一句,都用【通话】一行一条来写(每句显示成一条通话气泡),中间照常穿插正文的场景、动作和神态描写;第一行写谁打给谁,视频通话把 [语音通话] 换成 [视频通话]:
【通话】${egName()}→${userName()}:[语音通话]
【通话】${egName()}:喂,到家了吗
【通话】${userName()}:刚到
【通话】${egName()}:[挂断]
${userName()}在电话里说的话只按${userName()}实际输入的内容复述,不要替${userName()}编台词;对方还没接就先停在第一行。没接写 [未接],拒接写 [拒接]。电话里的语气、背景音写在正文叙述里,不要写进通话内容。

## 输出要求
这些行会被渲染成手机气泡,穿插在正文叙述中间。手机消息之外照常写场景、动作、神态和心理等正文,不要让整条回复只有手机消息。旁白、动作和心理描写只能写在正文里,不要写进【平台】名字:后面的消息内容里。

## 注意
${S.inlineStrong ? '' : `大多数回复不需要任何手机内容,照常写正文即可。不要为了使用这个格式而特意安排角色看手机、发消息;面对面的交谈一律写成正文对白,完全没有手机内容时不要写这种行。
`}${userName()}发送的消息,需要在输出的正文使用正确格式复述一次;但已经写进正文里的消息不要在后面的回复里再写一遍,手机里的聊天记录只是给你参考。消息发送人或接收人如为${userName()},应直接使用姓名,而非用"你"字代称。
</手机聊天格式>`;
  const APPS = { 微信: 'wx', 短信: 'wx', 电话: 'wx', 通话: 'wx', 语音通话: 'wx', 视频通话: 'wx', 语音电话: 'wx', 视频电话: 'wx', 来电: 'wx', 朋友圈: 'pyq', 小红书: 'xhs', 微博: 'weibo', x: 'x', 推特: 'x', twitter: 'x' };
  const LINE = /(?:[\[【<(（]|&lt;)\s*(群聊(?:\s*[·•\-—|｜\/]\s*[^\]】\n<]{1,30})?|微信群|群消息|微信|短信|语音通话|视频通话|语音电话|视频电话|来电|电话|通话|朋友圈|小红书|微博|推特|twitter|x)\s*(?:[\]】>)）]|&gt;)\s*((?:[（(][^）)<\n:：]{0,90}[）)]|[^:：<\n，。！？!?、；“”"…]){1,40}?)\s*[:：]\s*((?:(?![\[【]\s*(?:群聊[^\]】\n<]{0,32}|微信群|群消息|微信|短信|朋友圈|小红书|微博|推特|twitter|x)\s*[\]】])(?![\[【]\s*(?:语音通话|视频通话|语音电话|视频电话|来电|电话|通话)\s*[\]】]\s*[^:：<\n\[\]【】]{1,40}[:：])[^<\n]|<(?!\/?(?:br|p|div)\b)[^>]*>)+)/gi;
  const MSG = /(?:&lt;|<)msg(?:&gt;|>)\s*([^|<&]+?)\|([^|<&]+?)\|([\s\S]+?)\|([^|<&]*?)\s*(?:&lt;|<)\/msg(?:&gt;|>)/gi;
  const RED = /(?:&lt;|<)rednote(?:&gt;|>)([\s\S]+?)(?:&lt;|<)\/rednote(?:&gt;|>)/gi;
  /* 用户在酒馆输入框里用普通文字写"发微信": 认"发/回 + 微信/消息/信息/短信/语音"、"发给X/发过去"、"打字"、"回他/回她",
     后面跟引号里的内容(或冒号后的整句)。没有这些写法的叙述和当面说的话不算手机消息。酒馆排版后引号会被包进 <q> 标签 */
  const UTO = '([^:：<\\n,，。"“「]{1,6}?)';
  const ULEAD = `(?:(?:给|跟|向|对)${UTO})?(?:(?:发送?|回复?)了?(?:过去)?(?:一条|一句|一个|个|条)?(?:微信|消息|信息|短信|语音)(?:给${UTO})?(?:过去)?|发了?(?:过去|给${UTO})|(?:打字|输入)(?:回复?)?|回复?(?:他|她|它|TA|ta|对方))(?:说|问|道)?`;
  const USERLINE = new RegExp(`(${ULEAD}\\s*[:：,，]?\\s*)(?:<q>)?(?:["“「『]|&quot;)([^<\\n"”」』]+?)(?:["”」』]|&quot;)(?:<\\/q>)?|(${ULEAD}\\s*[:：]\\s*)([^<\\n"“「『]+)`, 'g');
  const legacy = (t) => String(t).replace(/\[zz-([\d.]+)[^\]]*\]/g, '[转账]$1').replace(/\[bqb-([^\]]+)\]/g, '[表情]$1').replace(/\[(?:img|vedio|video)-([^\]]+)\]/g, '[图片]$1');
  function transform(s, isUser, items) {
    // 整理一条"【平台】名字:内容": 冒号前面是旁白时返回 null
    const prep = (app, name, text, to) => {
      // 【群聊】发言人→群名 / 【群聊·群名】发言人: 一律是微信群里的消息
      let grp = false, gto = ''; const gm = /^(?:群聊|微信群|群消息)\s*[·•\-—|｜\/]?\s*(.*)$/.exec(h2t(app));
      if (gm) { grp = true; app = '微信'; gto = gm[1] || ''; }
      name = h2t(name); text = h2t(String(text).replace(/<\/?(?:em|i)\b[^>]*>/gi, '*'));
      // 群名后面括号里的成员名单: "A→群名(A、B、C)"; 括号里只是人数("148人")时只去掉括号
      let mem = null;
      const cut = (t) => { const pm = /^(.*?)\s*[（(]([^）)]*)[）)]\s*$/.exec(t); if (!pm) return t; const l = pm[2].split(/[、,，\/\s]+/).map((x) => x.replace(/^(?:成员|群成员)[:：]?/, '').trim()).filter((x) => x && !/^\d+人?$/.test(x)); if (l.length) mem = (mem || []).concat(l.map((x) => (/^\{\{user\}\}$/i.test(x) ? userName() : x))); return pm[1].trim(); };
      if (grp || new RegExp(ARROW).test(name)) { name = cut(name); if (gto) gto = cut(gto); }
      if (mem && !grp && mem.length < 2) mem = null;
      const sw2 = splitWho(name); name = sw2[0]; if (sw2[1]) to = sw2[1];
      // 冒号前面是一句叙述而不是名字(例:【微信】提示音响了,她看了一眼:是他) → 这是旁白, 不做成气泡、不进小手机
      const known = isMe(name) || name === charName() || (D && D.contacts.some((x) => cname(x) === name));
      if (!known && (/[,，。]/.test(name) || /^(?:[他她它]|TA)./.test(name) || (name.match(/[一-鿿]/g) || []).length > 8)) return null;
      if (/^\{\{user\}\}$/i.test(name)) name = userName();
      if (to && /^\{\{user\}\}$/i.test(to)) to = userName();
      /* 通话: 【通话】/【电话】/【语音通话】/【视频通话】… 开头的行, 或微信行里带 [来电] [打电话] [语音通话] [挂断] [未接] 这类标签的行。
         call.k: start 打过来/拨出 | say 电话里的一句话 | end 挂断 | miss 未接 | rej 拒接 */
      let call = null;
      if (!grp) {
        const capp = /电话|通话|来电/.test(app);
        const ct = /^\s*[\[【]\s*(视频来电|来电|打电话|拨打电话|呼叫|电话|通话|语音通话|视频通话|语音电话|视频电话|接通|接听|挂断|挂电话|通话结束|结束通话|未接来电|未接听|未接|拒接|已拒绝|拒绝)\s*[\]】]\s*[:：]?\s*(.*)$/.exec(text);
        if (ct) { const t = ct[1]; call = { k: /挂|结束/.test(t) ? 'end' : /未接/.test(t) ? 'miss' : /拒/.test(t) ? 'rej' : /接通|接听/.test(t) ? 'say' : 'start', video: /视频/.test(t) || /视频/.test(app) }; text = ct[2].trim(); }
        else if (capp) { const hd = /^(语音|视频)(?:通话|电话)\s*(\d{1,2}[:：]\d{2})?$/.exec(text); call = hd ? { k: 'start', video: hd[1] === '视频' || /视频/.test(app), dur: hd[2] || '' } : { k: 'say', video: /视频/.test(app) }; if (hd) text = ''; }
        if (call) { const dm = /^(\d{1,2})[:：](\d{2})$/.exec(text); if (dm) { call.dur = dm[1] + ':' + dm[2]; text = ''; } app = '微信'; }
      }
      to = to ? h2t(to) : '';
      if (grp && !to) to = gto;
      // 同一行里跟在消息后面的旁白(引号外的叙述、括号/星号里的动作)不进气泡、也不进小手机, 原样留在正文里
      let tail = '';
      if (APPS[app.toLowerCase()] === 'wx') { const cm = cleanMsg(text); text = cm[0]; tail = cm[1]; }
      text = text.replace(/\*([^*\n]+)\*/g, '$1');   // 消息里剩下的 *强调* 去掉星号
      if (!text && !call) return null;
      return { app, key: APPS[app.toLowerCase()], name, text, to, tail, grp, mem, call, drop: !isMe(name) && !au('stkTa') && /^\s*[\[【]表情[\]】]/.test(text) };
    };
    const add = (app, name, text, to) => {
      const p = prep(app, name, text, to); if (!p) return null;
      const h = rowHtml(p.app, p.name, p.text, p.to);
      if (h && items) items.push({ app: p.key, name: p.name, text: p.text, to: p.to });
      return h && p.tail ? h + esc(p.tail) : h;
    };
    /* 帖子串: 一条帖子和紧跟在它后面的评论(中间只隔着换行)合成一张卡片。
       朋友圈的评论必须写"评论人→发圈的人"(不带箭头的是另一条朋友圈); 小红书 / X / 微博里, 紧跟在帖子后面的同平台内容都算这条帖子的评论。
       第一行就是"评论人→发帖人"时, 评论的是之前的帖子: 卡片上显示那条旧帖子的开头 */
    const GAP = /^(?:\s|&nbsp;|<br\s*\/?>|<\/?p\b[^>]*>|<\/?span\b[^>]*>)*$/i;
    const lines = []; let lm; LINE.lastIndex = 0;
    while ((lm = LINE.exec(s))) lines.push({ i: lm.index, e: lm.index + lm[0].length, all: lm[0], p: prep(lm[1], lm[2], lm[3]) });
    LINE.lastIndex = 0;
    if (lines.length) {
      /* 哪些微信行是"群里的消息": 用了【群聊】的; 收件人是已有的群; 或者收件人不是任何一个人、名字像群名 / 这一楼有好几个人都在往它那儿发(3 人以上, 或 2 人且名字不短于 4 个字 —— 两个人给同一个陌生人发消息不算群) */
      const wxl = lines.map((l) => l.p).filter((p) => p && p.key === 'wx');
      const isPerson = (n) => isMe(n) || n === charName() || cast().includes(n) || (D && D.contacts.some((x) => !x.group && cname(x) === n));
      const senders = new Set(wxl.map((p) => p.name)), toSet = {};
      wxl.forEach((p) => { if (p.to && !p.grp) (toSet[p.to] = toSet[p.to] || new Set()).add(p.name); });
      wxl.forEach((p) => { if (p.grp || !p.to) return; if (p.mem || grpFind(p.to) || (D && (D.tgrp || {})[p.to]) || (!isPerson(p.to) && !senders.has(p.to) && (/群|小组|项目组|工作室|小队|一家人|家族|同学会|[0-9一二三四五六七八九十]班$|.{2,}[班组部]$/.test(p.to) || toSet[p.to].size >= 3 || (toSet[p.to].size >= 2 && p.to.length >= 4)))) p.grp = true; });
      // 【群聊】没写群名: 沿用这一楼前面出现过的群名; 没有就用唯一的那个群, 再没有就叫"群聊"
      let lastG = '';
      wxl.forEach((p) => { if (!p.grp) return; if (p.to) lastG = p.to; else { const gs = D ? D.contacts.filter((x) => x.group) : []; p.to = lastG || (gs.length === 1 ? cname(gs[0]) : '群聊'); } });
      let out = '', pos = 0;
      for (let k = 0; k < lines.length; k++) {
        const m = lines[k], p = m.p;
        out += s.slice(pos, m.i); pos = m.e;
        if (!p) { out += m.all; continue; }
        if (p.drop) continue;
        if (p.key === 'wx' && p.call) {
          const h = callRow(p);
          if (items) items.push({ app: 'wx', name: p.name, text: '', to: p.to, cl: p });
          out += h ? h + (p.tail ? esc(p.tail) : '') : '';
          continue;
        }
        if (p.key === 'wx' && p.grp) {
          // 同一个群连着的几条消息 → 一张群聊卡片(像真的微信群: 群名(人数)、头像、名字、气泡)
          const list = [m]; let j = k + 1;
          for (; j < lines.length; j++) { const q = lines[j].p; if (!q || q.key !== 'wx' || !q.grp || q.to !== p.to || !GAP.test(s.slice(lines[j - 1].e, lines[j].i))) break; list.push(lines[j]); }
          const rows = [];
          list.forEach((x) => { const q = x.p, h = rowHtml(q.app, q.name, q.text, q.to); if (h) { rows.push(h.replace('<!--mp-->', '')); if (items) items.push({ app: 'wx', name: q.name, text: q.text, to: q.to, grp: true, mem: q.mem }); } });
          if (!rows.length) { out += m.all; continue; }
          out += grpCard(p.to, list.map((x) => x.p.name), rows, [].concat(...list.map((x) => x.p.mem || []))) + list.map((x) => x.p.tail).filter(Boolean).map((t) => esc(t)).join(' ');
          pos = list[list.length - 1].e; k = j - 1; continue;
        }
        if (p.key === 'wx') { const h = rowHtml(p.app, p.name, p.text, p.to); if (h) { if (items) items.push({ app: 'wx', name: p.name, text: p.text, to: p.to }); out += h + (p.tail ? esc(p.tail) : ''); } else out += m.all; continue; }
        const on = p.to || p.name, names = new Set([p.name, on]), list = [p];
        let j = k + 1;
        for (; j < lines.length; j++) { const q = lines[j].p; if (!q || q.key !== p.key || !GAP.test(s.slice(lines[j - 1].e, lines[j].i))) break; if (q.to ? !names.has(q.to) : p.key === 'pyq') break; names.add(q.name); list.push(q); }
        const post = p.to ? null : p, cms = p.to ? list : list.slice(1);
        const h = threadHtml(p.app, on, post, cms);
        if (!h) { out += m.all; continue; }
        if (items) { if (post) items.push({ app: p.key, name: post.name, text: post.text, to: '' }); cms.forEach((c) => items.push({ app: p.key, name: c.name, text: c.text, on, to: c.to && c.to !== on ? c.to : '' })); }
        out += h; pos = lines[j - 1].e; k = j - 1;
      }
      s = out + s.slice(pos);
    }
    s = s.replace(MSG, (all, a, b, t) => add('微信', a, legacy(h2t(t)), /^群/.test(b) ? '' : b) || all);
    s = s.replace(RED, (all, body) => { const f = h2t(body).split('|'); return add('小红书', f[1] || f[0], [f[2], f[4] || f[3]].filter(Boolean).join(' ')) || all; });

    // 叙述部分("给他发了条微信:")原样留在正文里, 只把引号里的内容换成气泡; "他/她/对方"这类代词不当作收件人名字
    if (isUser) s = s.replace(USERLINE, (all, l1, a, b, c, q, l2, d, e2, f2, pl) => { let to = a || b || c || d || e2 || f2 || ''; if (/^(?:他|她|它|TA|ta|你|对方|那边|过去)/.test(to)) to = ''; const h = add('微信', userName(), q || pl, to); return h ? (l1 || l2) + h : all; });
    return s;
  }
  // 一通电话的概况: 谁和谁、语音还是视频、接没接、多久、说了什么
  function callInfo(ps) {
    const names = []; ps.forEach((p) => { [p.name, p.to].forEach((n) => { if (n && !names.includes(n)) names.push(n); }); });
    const others = names.filter((n) => !isMe(n)), has = (k) => ps.some((p) => p.call.k === k);
    const says = ps.filter((p) => p.text && p.call.k !== 'miss' && p.call.k !== 'rej');
    return { video: ps.some((p) => p.call.video), dur: (ps.find((p) => p.call.dur) || { call: {} }).call.dur || '', st: says.length ? (has('end') ? 'end' : 'on') : has('rej') ? 'rej' : has('miss') ? 'miss' : has('end') ? 'end' : 'in',
      peer: others[0] || '', mine: names.some(isMe) || others.length < 2, from: ps[0].name, log: says.map((p) => p.name + ': ' + p.text.split(/\s*(?:\|\||｜｜)\s*/)[0]).join(' / ').slice(0, 800) };
  }
  const callLabel = (c) => (c.st === 'miss' ? '未接来电' : c.st === 'rej' ? '已拒绝来电' : (c.video ? '视频通话' : '语音通话') + (c.dur ? ' ' + c.dur : ''));
  /* 正文里的通话: 每一行各自显示, 穿插在正文叙述中间。
     说的话 = "通话条"(语音条的样子, 带一个小电话标记, 文字直接显示; 开着语音时点一下朗读);
     打过来 / 挂断 / 未接 / 拒接 = 居中的一行小字 */
  function callRow(p) {
    const c = p.call, kind = c.video ? '视频通话' : '语音通话', me = isMe(p.name);
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    const note = c.k === 'start' ? (c.dur ? kind + ' ' + c.dur : me ? `你向${p.to ? aname(p.to) : '对方'}发起了${kind}` : `${aname(p.name)} ${p.to && !isMe(p.to) ? '向' + aname(p.to) + '发起了' : '邀请你'}${kind}`)
      : c.k === 'end' ? '通话结束' + (c.dur ? ' ' + c.dur : '') : c.k === 'miss' ? (me ? '未接听' : '对方未接听') : c.k === 'rej' ? (me ? '已拒绝' : '对方已拒绝') : '';
    const pill = note ? `<div class="mp-r mp-s mp-cs${c.k === 'miss' || c.k === 'rej' ? ' mp-csx' : ''}" data-app="wx" ${vis}><span>${ico(c.video ? 'camera-fill' : c.k === 'start' ? 'phone-fill' : 'phone-down-fill', 'width:12px;height:12px;vertical-align:-1px;margin-right:4px')}${esc(note)}</span></div><!--mp-->` : '';
    if (!p.text || c.k === 'miss' || c.k === 'rej') return pill;
    const bar = (rowHtml('微信', p.name, '[语音]' + p.text, p.to) || '').replace('class="mp-b mp-vo"', 'class="mp-b mp-vo mp-cb mp-open"').replace('title="点击转文字">', `title="通话${S.ttsOn ? ',点一下朗读' : ''}"><b class="mp-cbi">${ico(c.video ? 'camera-fill' : 'phone-fill', 'width:11px;height:11px')}</b>`);
    return c.k === 'end' ? bar + pill : pill + bar;
  }
  // 按名字找群(群名前面带"群聊:"也认)
  const grpFind = (n) => { if (!D || !n) return null; const k = String(n).replace(/^群聊?[:：]\s*/, ''); return D.contacts.find((x) => x.group && (cname(x) === n || cname(x) === k)) || null; };
  function grpCard(gname, names, rows, mem) {
    const g = grpFind(gname), tg = !g && D && (D.tgrp || {})[gname], set = new Set((g && g.members) || tg || []);
    names.concat(mem || []).forEach((n) => { if (!isMe(n)) set.add(n); });
    // 我在不在这个群: 手机里已有这个群 / 我在群里说了话 / 成员名单里有我 → 在; 名单里没有我、或者已经记成"TA 的群" → 不在; 没写名单的新群按"在"算
    const inMe = !!g || names.concat(mem || []).some(isMe) || (!tg && !(mem && mem.length));
    return `<div class="mp-gc" data-g="${esc(gname)}" style="display:block!important;visibility:visible!important;opacity:1!important"><div class="mp-gh"><i>‹</i><b>${esc(g ? dname(g) : gname)}(${set.size + (inMe ? 1 : 0)})</b><i>···</i></div><div class="mp-gb">${rows.join('')}</div></div><!--mp-->`;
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
      /* 不带箭头的消息一律当作"和 user 的聊天": 每个人各是一段(user 自己的消息跟着前面那个人)。
         以前是"两个人先后出现就当他们在互相聊", 结果 char 和 NPC 先后各给 user 发消息时, 会被当成 char↔NPC 的聊天收进"TA 的聊天", user 这边只剩后半段 */
      const nm = set ? [...set].filter((n) => !isMe(n)) : [];
      const fits = run && (b ? (set.has(a) && set.has(b)) || (set.size < 2 && (set.has(a) || set.has(b))) : run.arrow ? [...set].some(isMe) && set.has(a) : isMe(a) ? nm.length <= 1 : nm.every((x) => x === a));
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
  /* 正文里的帖子卡片: 帖子 + 下面的评论区。post = null 时是评论之前楼层的帖子 */
  function threadHtml(appName, on, post, cms) {
    const app = APPS[appName.toLowerCase()];
    if (!app || app === 'wx' || !on) return null;
    const src = isMe(on) ? S.myAvatar || userAvatar() : nameAv(on);
    const avh = `<span class="mp-av" style="overflow:hidden;position:relative;flex:none">${src ? `<img src="${esc(src)}" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover">` : ''}${esc(on.slice(0, 1))}</span>`;
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    const sp = (t) => { if (app !== 'x') return [String(t), '']; const k = String(t).split(/\s*(?:\|\||｜｜)\s*/); return [k[0], k.slice(1).join(' ')]; };
    // 先切出话题再转义, 否则 &#39; 这类转义符里的 # 会被当成话题(英文帖子里的 ' 会显示成乱码)
    const tagify = (t) => String(t).split(/(#[^\s#]+#?)/).map((x, i) => (i % 2 ? `<u>${esc(x)}</u>` : esc(x))).join('');
    let old = null; if (!post && D) old = feed(app).posts.find((p) => p.author === on || (isMe(on) && p.mine));
    const pt = post ? sp(post.text) : ['', ''], seed = post ? post.text : on + (cms[0] ? cms[0].text : '');
    const cmh = cms.map((c) => { const k = sp(c.text); return `<div class="mp-cm"><b>${esc(c.name)}</b>${c.to && c.to !== on ? ` 回复 <b>${esc(c.to)}</b>` : ''}: ${esc(k[0])}${k[1] ? `<div class="mp-zh">${esc(k[1])}</div>` : ''}</div>`; }).join('');
    const anyZh = pt[1] || cms.some((c) => sp(c.text)[1]);
    return `<div class="mp-c mp-${app}" data-app="${app}" ${vis}>${avh}<div><em>${esc(on)}${app === 'x' ? `<s>@${esc(on.replace(/\s/g, '_').slice(0, 14))}</s>` : ''}<i>${esc(SOC[app].name)}</i></em>${post ? `<p>${tagify(pt[0])}</p>` : old ? `<p class="mp-old">${esc(((old.title ? '【' + old.title + '】' : '') + old.content).slice(0, 70))}</p>` : ''}${pt[1] ? `<p class="mp-zh">${esc(pt[1])}</p>` : ''}<small><span>♡ ${fakeN(seed)}</span><span>💬 ${cms.length || fakeN(on + seed) % 80}</span><span>↗ 分享</span>${anyZh ? '<a class="mp-tr">翻译</a>' : ''}</small>${cmh ? `<div class="mp-cms">${cmh}</div>` : ''}</div></div><!--mp-->`;
  }
  function rowHtml(appName, name, text, to) {
    const app = APPS[appName.toLowerCase()];
    if (!app || !name || !text) return null;
    const me = isMe(name);
    const src = me ? S.myAvatar || userAvatar() : nameAv(name);
    const avh = `<span class="mp-av" style="overflow:hidden;position:relative;flex:none">${src ? `<img src="${esc(src)}" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover">` : ''}${esc(name.slice(0, 1))}</span>`;
    const vis = 'style="display:flex!important;visibility:visible!important;opacity:1!important"';
    let zh = ''; if (app === 'x') { const k = text.split(/\s*(?:\|\||｜｜)\s*/); if (k[1]) { text = k[0]; zh = k.slice(1).join(' '); } }
    // 先切出话题再转义, 否则 &#39; 这类转义符里的 # 会被当成话题(英文帖子里的 ' 会显示成乱码)
    const tagify = (t) => String(t).split(/(#[^\s#]+#?)/).map((x, i) => (i % 2 ? `<u>${esc(x)}</u>` : esc(x))).join('');
    if (app !== 'wx') return threadHtml(appName, name, { name, text }, []);
    const m = parseReply(text, name)[0];
    if (!m) return null;
    if (m.type === 'freq') return me ? null : `<div class="mp-r mp-fqr" data-app="wx" data-n="${esc(name)}" data-to="" ${vis}>${avh}<div><em>${esc(aname(name))}</em><div class="mp-fq" data-n="${esc(name)}" title="点击处理"><b>请求添加你为朋友</b><span>${esc(m.text)}</span><small>点击 通过 / 拒绝</small></div></div></div><!--mp-->`;
    if (m.act) return `<div class="mp-r mp-s" data-app="wx" data-n="${esc(name)}" data-to="${esc(to || '')}" ${vis}><span>${esc(name)}${m.act === '收款' ? ' 已收款' : m.act === '退回' ? ' 退回了转账' : ' 已代付'}</span></div><!--mp-->`;
    const b = m.type === 'sticker' ? `<img class="mp-stk" data-bqb="${esc(m.p)}" data-i="${S.cdn}" src="${esc(stkUrl(m.p))}" title="${esc(m.cap)}">`
      : m.type === 'transfer' ? `<div class="mp-tf${m.hb ? ' mp-hb' : ''}" data-n="${esc(name)}"><div><i>${m.hb ? '福' : '¥'}</i><span><b>${m.hb ? esc(m.note || '恭喜发财,大吉大利') : '¥' + money(m.amount)}</b><small>${me ? '已发出' : '点击收款 / 退回'}${!m.hb && m.note ? ' · ' + esc(m.note) : ''}</small></span></div><p>${m.hb ? '微信红包' : '微信转账'}</p></div>`
      : m.type === 'order' ? `<div class="mp-od" data-n="${esc(name)}"${m.kind === 'ask' && !me ? ' data-ask="1"' : ''}><div class="mp-odt">${esc(ordTitle(m, me))}</div><div class="mp-odm"><span>[共1件]${esc(m.name)}<br>¥${money(m.price)}${m.note ? ' · ' + esc(m.note) : ''}</span><i data-k="${odKey(m.name)}" data-name="${esc(m.name)}"${imgOn() && !odUrl(m.name) ? ' title="点击生成商品图"' : ''}>${odUrl(m.name) ? `<img src="${esc(odUrl(m.name))}">` : esc(m.emoji)}</i></div><div class="mp-odf"><b class="${m.shop === '美团外卖' ? 'mt' : ''}">${m.shop === '美团外卖' ? '美' : '淘'}</b>${esc(m.shop)}${m.kind === 'ask' && !me ? '<em>点击代付 / 拒绝</em>' : ''}</div></div>`
      : m.type === 'location' ? `<div class="mp-lc"><b>${esc(m.name)}</b><small>${esc(m.addr || '')}</small><div class="mp-map">${ico('placemark-fill', 'color:#ff3b30;width:26px;height:26px')}</div></div>`
      : m.type === 'image' && D && D.iimg && D.iimg[imgKey(m.text)] ? `<div class="mp-pic"><img src="${esc(D.iimg[imgKey(m.text)])}" title="${esc(m.text)}"></div>`
      : m.type === 'image' ? `<div class="mp-img" data-k="${imgKey(m.text)}" data-me="${me ? 1 : ''}" data-n="${esc(name)}" title="点击展开/收起"><svg viewBox="0 0 48 48" width="40" height="40"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="10" width="34" height="28" rx="4"/><path d="M7 32l10-9 7 6 5-4 12 9"/><circle cx="31" cy="19" r="2.5"/></g></svg><span>${esc(m.text)}</span>${imgOn() ? '<em>点击生成图片</em>' : ''}</div>`
      : m.type === 'voice' ? `<div class="mp-b mp-vo" data-n="${esc(name)}" style="min-width:${60 + sec(m.text) * 4}px" title="点击转文字">${me ? `<i>${sec(m.text)}″</i> ${WAVE}` : `${WAVE} <i>${sec(m.text)}″</i>`}<div class="mp-vt" data-t="${esc(m.text)}">${esc(m.text)}${m.tr ? `<small>${esc(m.tr)}</small>` : ''}</div></div>`
      : `<div class="mp-b"${m.type !== 'music' && trCan(m) ? ` data-tr="${esc(m.text)}" data-trv="${esc(m.tr || '')}" title="点一下翻译" style="cursor:pointer"` : ''}>${m.quote ? `<q>${esc(m.quote.text)}</q>` : ''}${m.type === 'music' ? '🎵 ' : ''}${esc(m.type === 'music' ? m.name + ' ' + (m.artist || '') : m.text)}</div>`;
    return `<div class="mp-r${me ? ' mp-me' : ''}" data-app="wx" data-n="${esc(name)}" data-to="${esc(to || '')}" ${vis}>${avh}<div><em>${esc(aname(name))}</em>${b}</div></div><!--mp-->`;
  }
  /* 正文里保持一条消息一个独立气泡(谁发给谁只在小手机里分类, 正文不显示); 只清掉 <p> 里塞 <div> 时浏览器拆出来的空段落, 免得气泡之间空一大截 */
  function groupRows(el) {
    const isMp = (n) => n && n.nodeType === 1 && /\bmp-(r|c|gc)\b/.test(n.className);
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
  function scanInline(lim) { scanInline0(lim); try { fixImgs(doc.getElementById('chat')); } catch (e) { /* */ } }
  function scanInline0(lim) {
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
    // 这些楼里的 [收款]/[退回]/[代付] 跟着作废: 被它处理过的那笔转账/代付变回"待处理", 记过的账撤掉
    Object.keys(D.chats).forEach((k) => { const a = D.chats[k]; a.forEach((m, i) => { if (m.from === 'sys' && !keep(m)) undoAct(a, m, i); }); });
    Object.keys(D.chats).forEach((k) => { const a = D.chats[k], b = a.filter(keep); n += a.length - b.length; D.chats[k] = b; });
    Object.keys(D.tchats || {}).forEach((k) => { const t = D.tchats[k], b = t.msgs.filter(keep); n += t.msgs.length - b.length; t.msgs = b; if (!b.length) delete D.tchats[k]; });
    Object.keys(D.feeds).forEach((k) => { const a = D.feeds[k].posts, b = a.filter(keep); n += a.length - b.length; b.forEach((p) => { const c = (p.comments || []).filter(keep); n += (p.comments || []).length - c.length; p.comments = c; }); D.feeds[k].posts = b; });
    Object.keys(D.archive || {}).forEach((k) => { const a = D.archive[k] || [], b = a.filter(keep); n += a.length - b.length; D.archive[k] = b; });
    notes = notes.filter(keep);
    if (D.freq) { const b = D.freq.filter((f) => !(f.st === 'new' && f.src != null && test(f.src))); n += D.freq.length - b.length; D.freq = b; }
    if (n) {
      D.contacts = D.contacts.filter((c) => !(c.auto && !c.blocked && !chatOf(c.id).length));
      D.contacts.forEach((c) => { if (c.unread) { const l = chatOf(c.id); let k = 0; for (let i = l.length - 1; i >= 0 && l[i].from !== 'me'; i--) if (l[i].from === 'them') k++; c.unread = Math.min(c.unread, k); } });
    }
    return n;
  }
  function undoAct(a, m, i) {
    const u = m.undo; let t = null;
    if (u) t = a.find((x) => x.id === u.tid);
    else {
      // 旧版本导入的系统提示没记是哪一笔: 按文字找它前面最近一笔金额相同、已处理的转账
      const r = /(已收款|退回了转账) ¥([\d.]+)$/.exec(m.text || '');
      if (r) for (let j = i - 1; j >= 0; j--) { const x = a[j]; if (x.type === 'transfer' && x.status === (r[1] === '已收款' ? 'received' : 'refunded') && money(x.amount) === r[2]) { t = x; break; } }
    }
    if (!t || t.status === 'pending') return;
    t.status = 'pending'; delete t.got;
    if (u && u.bts) { const b = D.bills.findIndex((x) => x.ts === u.bts && x.amount === u.amt); if (b >= 0) { D.balance = +money(D.balance - u.amt); D.bills.splice(b, 1); } }
    if (u && u.key && D.acts) delete D.acts[u.key];
  }
  // 正文气泡里的 [图片]: 画好后把占位换成图(顺手更新"这一楼处理过"的记号, 免得被当成改动重排)
  function inlineShow(k, u) {
    doc.querySelectorAll('#chat .mp-odm i[data-k="' + k + '"]').forEach((i) => {
      const mt = i.closest('.mes_text'), same = mt && mt.__mpDone === mt.innerHTML;
      i.innerHTML = '<img src="' + esc(u) + '">'; if (same) mt.__mpDone = mt.innerHTML;
    });
    doc.querySelectorAll('#chat .mp-img[data-k="' + k + '"]').forEach((im) => {
      const d = doc.createElement('div'); d.className = 'mp-pic'; d.innerHTML = '<img src="' + esc(u) + '">';
      const mt = im.closest('.mes_text'), same = mt && mt.__mpDone === mt.innerHTML;
      im.replaceWith(d); if (same) mt.__mpDone = mt.innerHTML;
    });
  }
  const inBusy = new Set();
  async function inlineImg(im) {
    const k = im.dataset.k, text = (im.querySelector('span') || {}).textContent || '', me = !!im.dataset.me;
    if (!D || inBusy.has(k)) return toast('这张图正在生成…');
    // 手机里有这条消息就走手机那边(图会同时出现在聊天和相册里)
    let m = null; Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs)).forEach((a) => a.forEach((x) => { if (!m && x.type === 'image' && !x.url && x.src != null && imgKey(x.text) === k) m = x; }));
    inBusy.add(k); toast('正在生成图片…');
    try {
      if (m) await msgImg(m, im.dataset.n);
      else { const d0 = D, u = await genImage(await picPrompt(text, me, im.dataset.n)); if (D === d0) { iimgPut(text, u); saveD(); } }
    } catch (e) { toast(e.message || String(e)); }
    inBusy.delete(k);
  }
  // 正文自动建的群, 消息被清光(重 roll / 删楼)后不留空群
  const dropEmptyGroups = () => { if (!D) return; D.contacts = D.contacts.filter((c) => !(c.auto && c.group && !(D.chats[c.id] || []).length)); Object.keys(D.tgrp || {}).forEach((k) => { const t = (D.tchats || {})['群·' + k]; if (!t || !t.msgs.length) { delete D.tgrp[k]; if (t) delete D.tchats['群·' + k]; } }); };
  const afterPurge = () => { dropEmptyGroups(); saveD(); badge(); if (shown) render(); };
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
  /* ---- 来源对账 ----
     手机里从正文导入的每条内容都记着来自哪一楼(src); 另外给每一楼记一个"指纹"(D.sig[楼层] = 这一楼文字的校验值)。
     不管酒馆有没有发出事件, 只要发现某一楼现在的文字和导入时不一样(重 roll、切换 swipe、编辑、删楼后楼层号错位),
     就清掉这一楼以前导入的内容, 按现在的文字重新导入; 没变的楼层不动(不会重复提醒、不会重复计未读)。
     nosig = 检查过、里面没有手机内容的楼层(只记在内存里) */
  const hashS = (s) => { s = String(s); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return s.length + '.' + h; };
  const fpOf = (m) => hashS(m.mes || '');
  let nosig = {}, lastTs = 0;
  const nextTs = () => (lastTs = Math.max(Date.now(), lastTs + 1));
  const srcLists = () => Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs), Object.values(D.feeds).map((f) => f.posts));
  const srcTs = (id) => { let t = 0; srcLists().forEach((a) => a.forEach((m) => { if (m.src === id && m.ts && (!t || m.ts < t)) t = m.ts; })); return t; };
  const srcSet = () => { const s = new Set(); srcLists().forEach((a) => a.forEach((m) => { if (m.src != null) s.add(m.src); })); return s; };
  const sortFeed = (f) => { f.posts.sort((a, b) => (b.ts || 0) - (a.ts || 0)); };
  // 在"管理"里手动删掉的、来自正文的帖子: 记下来, 这一楼被重新导入时不再冒出来
  const goneKey = (author, content) => hashS(author + '|' + content);
  // 一条消息的"内容指纹"(不含发言人): 文字去掉空白和标点; 转账 / 订单带上金额; 没有内容的返回空(不参与比对)
  const msgSig = (m) => { const t = String(m.text || m.cap || m.name || '').replace(/[\s\u200b-\u200d\ufe0f]/g, '').replace(/[，。！？、；：,.!?;:'"“”‘’（）()\[\]【】~～…—-]/g, ''); return t ? (m.type || 'text') + ':' + t + (m.amount != null ? '|' + m.amount : '') + (m.price != null ? '|' + m.price : '') : ''; };
  // 手机里"我"发过的消息里有没有同样内容的一条(限有收件人的只看那个聊天, 没写的看所有聊天)。
  // 只在正文 AI 写的楼层上用: 小手机模式下, 正文里"我"的消息都是把手机里的话又写了一遍;
  // 正文气泡模式下手机里的记录本来就来自正文, 只认"手机里发出去的"那几条(正文 AI 复述它们时不再记一遍)
  const mineHas = (m, id, toName) => { const sig = msgSig(m); if (!sig || !D) return false; const c = toName && D.contacts.find((x) => !x.group && cname(x) === toName); if (toName && !c) return false; const ls = c ? [chatOf(c.id)] : Object.values(D.chats); for (const l of ls) for (let i = l.length - 1, n = 0; i >= 0 && n < 300; i--, n++) { const x = l[i]; if (x.from !== 'me' || x.src === id || (isMain() && x.src != null) || msgSig(x) !== sig) continue; return true; } return false; };
  // 手机里"这个人"发来的消息里有没有同样内容的一条(小手机模式下, 正文 AI 复述手机里的聊天时不记第二遍)
  const theirsHas = (cid, who, m, id) => { const sig = msgSig(m); if (!sig) return false; const l = chatOf(cid); for (let i = l.length - 1, n = 0; i >= 0 && n < 300; i--, n++) { const x = l[i]; if (x.from !== 'them' || x.src === id || (x.who || cname(contact(cid))) !== who || msgSig(x) !== sig) continue; return true; } return false; };
  const markGone = (p) => { if (p.src == null) return; D.gone = D.gone || {}; D.gone[goneKey(p.author, p.content)] = 1; const ks = Object.keys(D.gone); if (ks.length > 300) ks.slice(0, 100).forEach((k) => delete D.gone[k]); };
  /* full = 检查所有导入过内容的楼层(启动、删楼、生成结束时); 否则只看最后 4 楼(每 1.5 秒一次, 很轻) */
  function reconcile(full, quiet) {
    if (!inlineOn() || !D || dHold) return;
    const chat = ctx().chat || [], n = chat.length; if (!n) return;
    D.sig = D.sig || {};
    const ids = new Set(); for (let i = Math.max(0, n - 4); i < n; i++) ids.add(i);
    let have = null;
    if (full) {
      have = srcSet();
      const cut = purgeSrc((s) => s >= n);
      Object.keys(D.sig).forEach((k) => { if (+k >= n) delete D.sig[k]; else ids.add(+k); });
      have.forEach((s) => { if (s < n) ids.add(s); });
      if (cut) afterPurge();
    }
    const base = D.base || 0;
    [...ids].sort((a, b) => a - b).forEach((id) => {
      const m = chat[id]; if (!m || id < base) return;
      const fp = fpOf(m);
      if (D.sig[id] === fp || nosig[id] === fp) return;
      // 旧版本导入的内容没有指纹: 认下现在的文字, 不重新导入(否则已收的转账等状态会被重置)
      if (D.sig[id] == null && nosig[id] == null) { have = have || srcSet(); if (have.has(id)) { D.sig[id] = fp; saveD(); return; } }
      importInline(id, { quiet });
    });
  }
  /* 按正文把手机内容重新导入一遍。blank = 手机数据是空的(丢了), 连"从手机发到正文"的那些楼也导回来;
     force = 用户点了"从正文重建": 每一楼都清掉重导 */
  async function rebuildAll(force, blank2) {
    if (!inlineOn() || !D) return 0;
    const dref = D, chat = ctx().chat || [];
    D.sig = D.sig || {};
    if (force) { D.base = 0; D.gone = {}; }
    for (let id = D.base || 0; id < chat.length; id++) {
      if (D !== dref) return 0;
      const m = chat[id]; if (!m) continue;
      if (force) { delete D.sig[id]; delete nosig[id]; }
      if (!force && !hasPhoneText(String(m.mes || ''), !!m.is_user)) continue;
      importInline(id, { quiet: true, final: true, blank: blank2 });
      if (id % 20 === 19) await sleep(0);
    }
    let k = 0; srcLists().forEach((a) => a.forEach((x) => { if (x.src != null) k++; }));
    D.contacts.forEach((c) => { c.unread = 0; });
    saveD(); badge(); if (shown) render();
    return k;
  }
  // 旧版本留下的朋友圈顺序可能是乱的(旧楼层被重新导入后跳到最上面): 让来自正文的帖子按楼层排回去, 只做一次
  function fixFeedOrder() {
    if (!D || D.v >= 25) return;
    Object.values(D.feeds).forEach((f) => {
      const ps = f.posts.filter((p) => p.src != null); if (ps.length < 2) return;
      const tss = ps.map((p) => p.ts || 0).sort((a, b) => b - a);
      ps.map((p, i) => [p, i]).sort((a, b) => (b[0].src - a[0].src) || (a[1] - b[1])).forEach((x, i) => { x[0].ts = tss[i]; });
      sortFeed(f);
    });
    D.v = 25; saveD();
  }
  /* v32 一次性修复:
     1) v30 之前正文里的【微博】帖子被并进了小红书: 按原楼层的文字认出来, 搬到微博(评论、配图原样带过去);
     2) 以前重 roll 掉 [收款]/[退回] 后, 我发出的转账还卡在"已收款/已退还": 后面找不到对应的系统提示的, 还原成待收款 */
  function fixV32() {
    if (!D || D.v >= 32) return;
    const chat = ctx().chat || [], xs = (D.feeds.xhs || {}).posts || [];
    const ids = [...new Set(xs.filter((p) => p.src != null).map((p) => p.src))];
    if (ids.length && !chat.length) return;   // 正文还没读进来, 下次再做
    let moved = 0;
    ids.forEach((id) => {
      const mes = chat[id]; if (!mes) return;
      const items = [];
      try { transform(importSource(mes, id), !!mes.is_user, items); } catch (e) { return; }
      items.filter((it) => it.app === 'weibo' && !it.on).forEach((it) => {
        const txt = String(it.text || '');
        const i = xs.findIndex((p) => p.src === id && p.content === txt && (p.mine ? isMe(it.name) : p.author === it.name));
        if (i >= 0) { feed('weibo').posts.push(xs.splice(i, 1)[0]); moved++; }
      });
    });
    if (moved) sortFeed(feed('weibo'));
    Object.keys(D.chats).forEach((cid) => { const a = D.chats[cid], c = D.contacts.find((x) => x.id === cid); if (c && !c.group) a.forEach((m, i) => {
      if (m.type !== 'transfer' || m.hb || m.from !== 'me' || (m.status !== 'received' && m.status !== 'refunded')) return;
      if (!a.slice(i + 1).some((x) => x.from === 'sys' && /已收款|退回了转账/.test(x.text || '') && String(x.text).includes('¥' + money(m.amount)))) { m.status = 'pending'; delete m.got; }
    }); });
    D.v = 32; saveD();
  }
  /* opt.quiet = 不加未读、不弹通知; opt.final = 这一楼已经写完(酒馆发了"收到消息"事件), 不用管是否还在生成;
     opt.blank = 手机数据丢了正在重建 */
  function importInline(id, opt) {
    opt = opt || {};
    if (!inlineOn() || !D || isNaN(id)) return;
    const chat = ctx().chat || [], mes = chat[id];
    if (!mes) { if (purgeSrc((s) => s >= id)) afterPurge(); return; }
    if (id < (D.base || 0)) return;
    D.sig = D.sig || {};
    const fp = fpOf(mes);
    if (D.sig[id] === fp || nosig[id] === fp) return;   // 这一楼导入过, 文字没变
    // 最后一楼还在生成(重 roll / 流式输出到一半): 先把这一楼旧的内容清掉, 等写完再导入
    if (!opt.final && !mes.is_user && id === chat.length - 1 && doc.body.dataset.generating) { delete D.sig[id]; delete nosig[id]; if (purgeSrc((s) => s === id)) afterPurge(); return; }
    if (mes.is_user && lastSent && String(mes.mes || '').trim() === lastSent) { lastSent = ''; (mes.extra = mes.extra || {}).mp = 1; nosig[id] = fp; return; }
    if (mes.is_user && mes.extra && mes.extra.mp && !opt.blank) { nosig[id] = fp; return; }
    // 先清掉这一楼以前导入的内容(重 roll / 切换 swipe / 编辑后不会残留旧消息), 即使新内容里没有手机消息也要保存
    const prevTs = srcTs(id);
    const removed = purgeSrc((s) => s === id);
    const items = [];
    transform(importSource(mes, id), !!mes.is_user, items);
    if (!items.length) { delete D.sig[id]; nosig[id] = fp; if (removed) afterPurge(); return; }
    D.sig[id] = fp; delete nosig[id];
    // 旧楼层被重新导入时不再提醒; 时间沿用这一楼原来的(不会跳到最新)
    const quiet = !!opt.quiet || id < chat.length - 2;
    let tk = prevTs || 0;
    const stamp = (m) => { if (m) m.ts = tk ? tk++ : nextTs(); return m; };
    const ch = charName(), byAi = !mes.is_user, touched = new Set();
    items.filter((it) => it.app !== 'wx').forEach((it) => {
      const me = isMe(it.name), f = feed(it.app);
      // "评论人→发圈的人": 挂到那个人最近一条朋友圈下面。AI 写的、署名是用户的评论一律不收
      if (it.on) {
        if (me && byAi) return;
        const tgt = f.posts.find((p) => p.author === it.on || (isMe(it.on) && p.mine));
        if (tgt) { const kc = it.app === 'x' ? it.text.split(/\s*(?:\|\||｜｜)\s*/) : [it.text]; const c = Object.assign(normCmt({ user: me ? userName() : it.name, text: kc[0], zh: kc.slice(1).join(' '), to: it.to || '' }), { src: id }); if (me) c.me = true; tgt.comments.push(c); if (!quiet && !me) socNotice(it.app, tgt, [c], []); return; }
      }
      // AI 在正文里替用户发的帖: 没开"允许 AI 替我发帖"就不收; 开了的标成"AI 代发"
      if (me && byAi && !S.aiPost) return;
      const k = it.app === 'x' ? it.text.split(/\s*(?:\|\||｜｜)\s*/) : [it.text];
      if ((D.gone || {})[goneKey(me ? userName() : it.name, k[0])]) return;
      const p = normPost({ author: it.name, content: k[0], zh: k.slice(1).join(' '), likes: fakeN(it.text) });
      p.src = id; p.mine = me; if (me) { p.author = userName(); if (byAi) p.ghost = true; }
      stamp(p); f.posts.unshift(p); touched.add(f);
    });
    touched.forEach(sortFeed);
    let actNo = 0;
    // 发到群里的消息("发言人→群名"): 直接进对应的群聊, 不参与下面的一对一分段
    const grpOf = (it) => { if (!it.to) return null; const k = it.to.replace(/^群(?:聊)?[:：]?\s*/, ''); let g = D.contacts.find((x) => x.group && (cname(x) === it.to || cname(x) === k)) || null; if (!g && it.grp) { g = { id: uid(), name: it.to, note: '', avatar: '', group: true, members: [], auto: 1 }; D.contacts.push(g); } return g; };
    /* 我在不在群里: 成员名单里有我 / 我在这个群里说了话 / 没写名单 → 在, 进我的微信;
       名单里没有我 → 这是 TA 和别人的群, 进"TA 的聊天"(D.tgrp 记着这些群的成员), 之后我在里面说话了再转成我的群 */
    // 正文里的一通电话: 小手机里只留一条通话记录(说了什么在正文的通话卡片里看); char 和别人之间的电话不记
    {
      const cls = items.filter((it) => it.cl); cls.forEach((it) => { it.done = 1; });
      // 这一楼里可能不止一通: 遇到新的"打过来"就另算一通
      const calls = []; cls.forEach((it) => { if (!calls.length || (it.cl.call.k === 'start' && calls[calls.length - 1].some((x) => x.call.k !== 'start'))) calls.push([]); calls[calls.length - 1].push(it.cl); });
      calls.forEach((ps) => {
        const cl = callInfo(ps); if (!cl.mine) return;
        const who = cl.peer || ch;
        let c = D.contacts.find((x) => !x.group && cname(x) === who);
        if (c && isRej(c, id)) return;
        // 通话跨了好几楼(我一句、TA 一句): 只有开头那一楼记一条, 后面的楼不再重复记
        const lastM = c && chatOf(c.id).slice(-1)[0];
        if (!ps.some((x) => x.call.k !== 'say' && x.call.k !== 'end') && lastM && lastM.callrec && lastM.src !== id) return;
        if (!c) { c = { id: uid(), name: who, note: '', auto: 1 }; D.contacts.push(c); }
        const m = { from: 'sys', type: 'text', src: id, callrec: 1, text: cl.st === 'in' ? (isMe(cl.from) ? '你发起了' : who + ' 邀请你') + (cl.video ? '视频通话' : '语音通话') : callLabel(cl) };
        if (cl.log) m.log = cl.log;
        stamp(push(c.id, m));
      });
    }
    D.tgrp = D.tgrp || {};
    const meIn = new Set(items.filter((it) => it.app === 'wx' && it.grp && (isMe(it.name) || (it.mem || []).some(isMe))).map((it) => it.to));
    const others = (l) => (l || []).filter((n) => n && !isMe(n));
    items.filter((it) => it.app === 'wx' && it.grp && it.to && !D.contacts.some((x) => x.group && cname(x) === it.to)).forEach((it) => {
      const known = D.tgrp[it.to];
      if (meIn.has(it.to)) { if (known) { D.contacts.push({ id: uid(), name: it.to, note: '', avatar: '', group: true, members: known.slice(), auto: 1 }); delete D.tgrp[it.to]; } return; }
      if (!known && !(it.mem && it.mem.length)) return;
      const l = known || (D.tgrp[it.to] = []);
      others([it.name].concat(it.mem || [])).forEach((n) => { if (!l.includes(n)) l.push(n); });
      const msg = parseReply(it.text, it.name)[0];
      it.done = 1;
      if (!msg || msg.act || msg.type === 'freq') return;
      const k = '群·' + it.to; stamp(tpush(k, it.to, Object.assign({ from: 'them', who: it.name, src: id }, msg))); D.tchats[k].grp = 1;
    });
    items.filter((it) => it.app === 'wx' && !it.done && grpOf(it)).forEach((it) => {
      const g = grpOf(it), msg = parseReply(it.text, it.name)[0], me = isMe(it.name);
      // 正文里在这个群说过话的人、名单里写到的人, 自动算作群成员
      g.members = g.members || []; others([it.name].concat(it.mem || [])).forEach((n) => { if (!g.members.includes(n)) g.members.push(n); });
      if (!msg || msg.act || msg.type === 'freq') return;
      if (me && chatOf(g.id).some((x) => x.from === 'me' && x.src == null && Date.now() - x.ts < 20000 && line(x, g) === line(Object.assign({ from: 'me' }, msg), g))) return;
      if (byAi && !isMain() && theirsHas(g.id, it.name, msg, id)) return;
      stamp(push(g.id, Object.assign({ from: me ? 'me' : 'them', src: id }, me ? {} : { who: it.name }, msg)));
      if (!me && !quiet) { g.unread = (g.unread || 0) + 1; notify(it.name + ': ' + it.text, g.id, id); }
    });
    runSplit(items.filter((it) => it.app === 'wx' && !it.done && !grpOf(it)), (it) => it.name, (it) => it.to).forEach((run) => {
      const own = runOwner(run.set);
      const other = [...run.set].find((n) => !isMe(n));
      run.items.forEach((it) => {
        const msg = parseReply(it.text, it.name)[0];
        if (!msg) return;
        // 好友申请: 进"新的朋友", 不进聊天
        if (msg.type === 'freq') { if (!isMe(it.name) && own.mine) addFreq(it.name, msg.text, id, quiet); return; }
        if (!own.mine) { if (!msg.act && !(byAi && !isMain() && theirsHas(own.key, it.name, msg, id))) stamp(tpush(own.key, own.key, Object.assign({ from: 'them', who: it.name, src: id }, msg))); return; }
        const me = isMe(it.name);
        const who = me ? (it.to && !isMe(it.to) ? it.to : other || ch) : it.name;
        // 正文 AI 把我发过的话又写了一遍: 手机里已经有同样内容的一条就不再记(否则会重复, 没写收件人时还会记到这一段里刚出现的别人名下)
        if (me && byAi && !msg.act && mineHas(msg, id, it.to && !isMe(it.to) ? it.to : '')) return;
        let c = D.contacts.find((x) => cname(x) === who);
        if (!me && c && isRej(c, id)) return;   // 拉黑期间对方发的: 被拒收, 手机里收不到
        if (!me && byAi && !isMain() && c && theirsHas(c.id, it.name, msg, id)) return;   // 正文 AI 复述了手机里已有的消息
        if (msg.act) {
          // 正文里的 [收款]/[退回]/[代付]: 处理对方发来的、还没处理的那一笔。同一楼会被重复导入(编辑/重渲染), 记账只记一次
          if (!c) return;
          const key = `${id}:${actNo++}`, pay = msg.act === '代付';
          const t = [...chatOf(c.id)].reverse().find((x) => (pay ? x.type === 'order' && x.kind === 'ask' : x.type === 'transfer') && x.status === 'pending' && (x.from === 'me') !== me);
          if (!t) return;
          const amt = pay ? t.price : t.amount, got = msg.act === '收款';
          t.status = pay ? 'paid' : got ? 'received' : 'refunded';
          D.acts = D.acts || {};
          const undo = { tid: t.id, key, bts: 0, amt: 0 };
          if (!D.acts[key]) {
            D.acts[key] = 1; const ks = Object.keys(D.acts); if (ks.length > 200) ks.slice(0, 50).forEach((k) => delete D.acts[k]);
            const b0 = D.bills[0];
            if (pay) { if (me) bill(`帮${who}代付 ${t.name}`, -amt); } else if (me && got) bill('收到' + who + '的' + (t.hb ? '红包' : '转账'), amt); else if (!me && !got) bill(who + '退回转账', amt);
            if (D.bills[0] && D.bills[0] !== b0) { undo.bts = D.bills[0].ts; undo.amt = D.bills[0].amount; }
          }
          // undo: 这一楼被重 roll/删掉时, 靠它把那笔转账还原(见 undoAct)
          stamp(push(c.id, { from: 'sys', type: 'text', src: id, undo, text: pay ? `${it.name}已帮${me ? 'TA' : '你'}付款 ¥${money(amt)}「${t.name}」` : `${it.name}${got ? '已收款' : '退回了转账'} ¥${money(amt)}` }));
          return;
        }
        if (!c) { c = { id: uid(), name: who, note: '', auto: 1 }; D.contacts.push(c); }
        if (me && chatOf(c.id).some((x) => x.from === 'me' && x.src == null && Date.now() - x.ts < 20000 && line(x, c) === line(Object.assign({ from: 'me' }, msg), c))) return;
        stamp(push(c.id, Object.assign({ from: me ? 'me' : 'them', src: id }, msg)));
        if (!me && !quiet) { c.unread = (c.unread || 0) + 1; notify(who + ': ' + it.text, c.id, id); }
      });
    });
    // 旧楼层重新导入: 消息按时间排回原来的位置, 不堆在聊天末尾
    if (prevTs) Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs)).forEach((a) => { if (a.some((m) => m.src === id)) a.sort((x, y) => (x.ts || 0) - (y.ts || 0)); });
    dropEmptyGroups();
    saveD(); badge(); if (shown) render();
  }
  const istyle = doc.createElement('style');
  istyle.id = 'myphone-inline-style';
  istyle.textContent = "#chat .mp-r,#chat .mp-c{display:flex;gap:9px;align-items:flex-start;text-align:left;white-space:normal;color:#111;font:15px/1.45 -apple-system,\"PingFang SC\",\"Microsoft YaHei\",sans-serif}#chat .mp-r{margin:10px 0}#chat .mp-cb{cursor:pointer;padding-left:34px;background:#f1fbf4;box-shadow:0 0 0 1px rgba(7,193,96,.28),0 1px 3px rgba(0,0,0,.1)}#chat .mp-me .mp-cb{background:#95ec69;box-shadow:0 0 0 1px rgba(7,150,70,.3),0 1px 3px rgba(0,0,0,.1)}#chat .mp-cbi{position:absolute;left:9px;top:10px;width:18px;height:18px;border-radius:50%;background:#07c160;color:#fff;display:flex;align-items:center;justify-content:center}#chat .mp-me .mp-cbi{background:#fff;color:#07c160;left:auto;right:9px}#chat .mp-me .mp-cb{padding-left:12px;padding-right:34px;text-align:right}#chat .mp-cb .mp-vt{display:block}#chat .mp-cs>span{display:inline-flex;align-items:center}#chat .mp-csx>span{color:#fa5151}#chat .mp-vt small{display:block;margin-top:4px;font-size:12.5px;color:#777}#chat .mp-trb{margin-top:5px;max-width:min(100%,420px);padding:9px 12px;border-radius:9px;background:#fff;color:#111;word-break:break-word;overflow-wrap:anywhere;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16);cursor:pointer}#chat .mp-trb small{display:flex;align-items:center;gap:5px;margin-top:6px;font-size:11px;line-height:1.3;color:#a0a0a5}#chat .mp-trb small i{flex:none;width:13px;height:13px;border-radius:50%;background:#b8b8bd;color:#fff;font-style:normal;font-size:9px;line-height:13px;text-align:center}#chat .mp-trb span{font-size:13px;color:#8e8e93}#chat .mp-gc{margin:12px 0;max-width:480px;border-radius:14px;overflow:hidden;background:#ededed;box-shadow:0 1px 5px rgba(0,0,0,.18);text-align:left;white-space:normal}#chat .mp-gh{display:flex;align-items:center;padding:11px 12px;background:#ededed;border-bottom:.5px solid rgba(0,0,0,.1);color:#111;font:600 16px/1.3 -apple-system,\"PingFang SC\",\"Microsoft YaHei\",sans-serif}#chat .mp-gh b{flex:1;min-width:0;text-align:center;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 6px}#chat .mp-gh i{flex:none;width:26px;font-style:normal;font-size:20px;line-height:1;color:#111;text-align:center}#chat .mp-gb{padding:2px 12px 6px}#chat .mp-gb .mp-b{box-shadow:none}#chat .mp-me{flex-direction:row-reverse}#chat .mp-r>div{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:calc(100% - 94px)}#chat .mp-me>div{align-items:flex-end}#chat .mp-av{position:relative;flex:none;width:38px;height:38px;border-radius:6px;overflow:hidden;background:linear-gradient(135deg,#a1c4fd,#7f9cf5);color:#fff;font-weight:600;font-size:16px;font-style:normal;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(0,0,0,.18)}#chat .mp-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;margin:0;border-radius:0}#chat .mp-r em{display:block;font-style:normal;font-size:11px;line-height:1.2;color:#9a9a9e;margin:0 2px 3px}#chat .mp-me em{display:none}#chat .mp-s{justify-content:center}#chat .mp-s>span{font-size:12px;line-height:1.5;color:#9a9a9e;padding:2px 10px;border-radius:10px;background:rgba(128,128,128,.2)}#chat .mp-b{position:relative;display:block;max-width:min(100%,420px);padding:9px 12px;border-radius:9px;background:#fff;color:#111;word-break:break-word;overflow-wrap:anywhere;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-b:before{content:\"\";position:absolute;top:13px;left:-5px;border:5px solid transparent;border-left:0;border-right-color:#fff}#chat .mp-me .mp-b{background:#95ec69}#chat .mp-me .mp-b:before{left:auto;right:-5px;border:5px solid transparent;border-right:0;border-left-color:#95ec69}#chat .mp-b b{color:inherit;font-weight:600}#chat .mp-b small{color:#888;font-size:12px}#chat .mp-lc{width:220px;max-width:100%;border-radius:8px;background:#fff;color:#111;overflow:hidden;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-lc b{display:block;padding:9px 11px 0;font-weight:500;font-size:15px;line-height:1.4;color:#111;word-break:break-word}#chat .mp-lc small{display:block;padding:2px 11px 8px;color:#8e8e93;font-size:12px;line-height:1.4;min-height:4px}#chat .mp-map{height:86px;display:flex;align-items:center;justify-content:center;background:#e8ead8;background-image:linear-gradient(90deg,transparent 46%,#fff 46%,#fff 54%,transparent 54%),linear-gradient(0deg,transparent 30%,#fff 30%,#fff 36%,transparent 36%),linear-gradient(35deg,transparent 60%,#f9e79f 60%,#f9e79f 64%,transparent 64%),radial-gradient(circle at 20% 75%,#bfe3b4 0 18%,transparent 19%),radial-gradient(circle at 82% 22%,#a9d3f5 0 22%,transparent 23%)}#chat .mp-map svg{width:26px;height:26px;flex:none}#chat .mp-b q{display:block;quotes:none;margin-bottom:4px;padding-left:6px;border-left:2px solid rgba(0,0,0,.2);font-size:12.5px;color:#777}#chat .mp-stk{max-width:120px;max-height:120px;border-radius:6px}#chat .mp-vo{cursor:pointer}#chat .mp-vo i{font-style:normal;color:#555}#chat .mp-vo svg{vertical-align:-4px}#chat .mp-me .mp-vo svg{transform:scaleX(-1)}#chat .mp-vt{display:none;margin-top:6px;padding-top:6px;border-top:1px solid rgba(0,0,0,.12);font-size:14px;text-align:left}#chat .mp-open .mp-vt{display:block}#chat .mp-tf{cursor:pointer;width:215px;max-width:100%;border-radius:9px;overflow:hidden;background:linear-gradient(135deg,#fbab4a,#f78d2c);color:#fff;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.18)}#chat .mp-tf>div{display:flex;align-items:center;gap:10px;padding:11px 12px}#chat .mp-tf i{flex:none;width:34px;height:34px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:17px;color:#fff}#chat .mp-tf b{display:block;font-size:16px;font-weight:500;color:#fff}#chat .mp-tf small{font-size:12px;opacity:.9;color:#fff}#chat .mp-tf p{margin:0!important;padding:4px 12px;font-size:11px;line-height:1.5;border-top:1px solid rgba(255,255,255,.3);opacity:.9;color:#fff!important;text-align:left}#chat .mp-hb{background:linear-gradient(135deg,#f6705c,#e94a3c)}#chat .mp-img{cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:160px;max-width:100%;min-height:150px;padding:14px 12px;box-sizing:border-box;border-radius:10px;background:linear-gradient(135deg,#eef1f6,#cdd5e0);color:#5b6675;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-img svg{flex:none}#chat .mp-img span{display:block;width:100%;max-height:4.5em;overflow:hidden;font-size:12.5px;line-height:1.5;text-align:center;white-space:normal;word-break:break-all;overflow-wrap:anywhere}#chat .mp-img.mp-open span{max-height:none}#chat .mp-odm i{overflow:hidden;cursor:pointer}#chat .mp-odm i img{width:100%;height:100%;object-fit:cover;margin:0;border-radius:0;display:block}#chat .mp-img em{font-style:normal;font-size:11.5px;line-height:1.5;padding:2px 11px;border-radius:11px;background:#07c160;color:#fff}#chat .mp-pic img{display:block;max-width:min(100%,230px);max-height:320px;border-radius:10px;margin:0;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-od{width:230px;max-width:100%;border-radius:9px;overflow:hidden;background:#fff;color:#111;text-align:left;box-shadow:0 1px 3px rgba(0,0,0,.16)}#chat .mp-od[data-ask]{cursor:pointer}#chat .mp-odt{padding:10px 12px 4px;font-size:14.5px;line-height:1.4;color:#111}#chat .mp-odm{display:flex;align-items:center;gap:10px;padding:2px 12px 10px;font-size:12.5px;line-height:1.5;color:#8e8e93}#chat .mp-odm span{flex:1;min-width:0;word-break:break-all}#chat .mp-odm i{flex:none;width:50px;height:50px;border-radius:50%;background:#f4f4f6;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:28px}#chat .mp-odf{display:flex;align-items:center;gap:6px;padding:6px 12px;border-top:1px solid #eee;font-size:12px;color:#666}#chat .mp-odf b{width:16px;height:16px;border-radius:4px;background:#ff5000;color:#fff;font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center}#chat .mp-odf b.mt{background:#ffc300;color:#000}#chat .mp-odf em{margin-left:auto;font-style:normal;color:#fa9d3b}#chat .mp-act{display:flex;gap:8px;margin-top:6px}#chat .mp-act a{padding:5px 14px;border-radius:14px;font-size:13px;line-height:1.4;background:#07c160;color:#fff;cursor:pointer;text-decoration:none}#chat .mp-act a+a{background:#fff;color:#333;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.18)}#chat .mp-done{margin-top:5px;font-size:12px;color:#9a9a9e}#chat .mp-c{margin:10px 0;max-width:420px;padding:13px 14px;border-radius:14px;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.18)}#chat .mp-c .mp-av{width:40px;height:40px;border-radius:50%;box-shadow:none}#chat .mp-c>div{flex:1;min-width:0}#chat .mp-c em{display:flex;align-items:center;gap:6px;font-style:normal;font-weight:600;font-size:14.5px;line-height:1.3;color:#111}#chat .mp-c em s{text-decoration:none;font-weight:400;font-size:12.5px;color:#8e8e93;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#chat .mp-c em i{flex:none;margin-left:auto;font-style:normal;font-weight:500;font-size:11px;line-height:1.5;padding:0 8px;border-radius:9px;color:#fff;background:#ff2442}#chat .mp-c p{margin:4px 0 9px!important;font-size:15px;line-height:1.55;color:inherit;word-break:break-word;overflow-wrap:anywhere}#chat .mp-c u{color:#3478f6;text-decoration:none}#chat .mp-c small{display:flex;align-items:center;gap:20px;color:#8e8e93;font-size:12.5px;line-height:1.2}#chat .mp-tr{margin-left:auto;cursor:pointer;color:#1d9bf0;text-decoration:none}#chat .mp-c .mp-zh{display:none;margin:-3px 0 9px!important;padding-left:8px;border-left:2px solid #1d9bf0;color:#8b98a5;font-size:14px}#chat .mp-tron .mp-zh{display:block}#chat .mp-cms{margin-top:10px;padding:7px 10px;border-radius:8px;background:#f4f4f6;font-size:13.5px;line-height:1.55;color:#333;text-align:left}#chat .mp-cm{padding:2px 0;word-break:break-word;overflow-wrap:anywhere}#chat .mp-cm b{font-weight:600;color:#576b95}#chat .mp-cm .mp-zh{margin:1px 0 3px!important;font-size:12.5px}#chat .mp-c .mp-old{color:#8e8e93;font-size:13.5px;padding-left:8px;border-left:2px solid #d8d8dc}#chat .mp-x .mp-cms{background:#16181c;color:#e7e9ea}#chat .mp-x .mp-cm b{color:#1d9bf0}#chat .mp-fq{display:flex;flex-direction:column;gap:3px;min-width:180px;max-width:260px;padding:10px 12px;border-radius:8px;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.1);cursor:pointer}#chat .mp-fq b{font-size:14px;font-weight:600;color:#111}#chat .mp-fq span{font-size:13.5px;color:#555;word-break:break-word}#chat .mp-fq small{font-size:12px;color:#576b95}#chat .mp-r:not(.mp-me)>.mp-av{cursor:pointer}#chat .mp-xhs u{color:#13386c}#chat .mp-weibo em i{background:#ff8200}#chat .mp-weibo u{color:#eb7350}#chat .mp-pyq .mp-av{border-radius:6px}#chat .mp-pyq em,#chat .mp-pyq u{color:#576b95}#chat .mp-pyq em i{background:#07c160}#chat .mp-x{background:#000;color:#e7e9ea}#chat .mp-x em{color:#e7e9ea}#chat .mp-x em s,#chat .mp-x small{color:#71767b}#chat .mp-x em i{background:#e7e9ea;color:#000}#chat .mp-x u{color:#1d9bf0}";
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
  const scanIv = win.setInterval(() => { try { scanInline(20); } catch (e) { /* */ } try { reconcile(false); } catch (e) { console.warn('[小手机] 对账出错', e); } }, 1500);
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
      `助手接口: 事件=${!!fn('eventOn')} 生成=${!!fn('generateRaw')} 变量=${!!fn('getVariables')} 原生事件=${stEvs.length}`, (() => { try { const j = JSON.stringify(D || {}); return `手机数据=${Math.round(j.length / 1024)}KB 整张存着的图=${(j.match(/"data:image/g) || []).length} 本机图=${(j.match(/"mpimg:/g) || []).length}`; } catch (e) { return '手机数据=?'; } })(), '最后一楼开头: ' + html.slice(0, 240)].join('\n');
    try { win.navigator.clipboard.writeText(rep); } catch (e) { /* */ }
    win.alert(rep + '\n\n(已复制,可直接粘贴发给作者)');
  }
  mo.observe(chatEl || doc.body, { childList: true, subtree: true, characterData: true });
  const onImgErr = (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('mp-stk') && !/^(https?:|data:|\/)/.test(t.dataset.bqb)) { const n = +t.dataset.i + 1; if (n - S.cdn < CDNS.length) { t.dataset.i = n; t.src = stkUrl(t.dataset.bqb, n); } } };
  doc.addEventListener('error', onImgErr, true);
  const onVo = (e) => { const v = e.target && e.target.closest && e.target.closest('.mp-vo'); if (v) { if (!v.classList.contains('mp-cb')) v.classList.toggle('mp-open'); if (S.ttsOn) { const t = v.querySelector('.mp-vt'); if (t && v.classList.contains('mp-open')) speak(t.dataset.t || t.textContent, v.dataset.n); } }
    const oi = e.target && e.target.closest && e.target.closest('.mp-odm i[data-k]'); if (oi && imgOn() && !oi.querySelector('img')) { toast('正在生成商品图…'); ordImg(oi.dataset.name); }
    const trEl = e.target && e.target.closest && e.target.closest('.mp-b[data-tr],.mp-trb');
    if (trEl && D) {
      const bb = trEl.classList.contains('mp-trb') ? trEl.previousElementSibling : trEl, old = bb && bb.nextElementSibling;
      if (old && old.classList.contains('mp-trb')) old.remove();
      else if (bb && bb.dataset.tr) {
        const box = doc.createElement('div'); box.className = 'mp-trb'; bb.insertAdjacentElement('afterend', box);
        const txt = bb.dataset.tr, k = imgKey(txt), show = (t) => { box.innerHTML = esc(t) + TRFOOT; };
        D.itr = D.itr || {};
        if (bb.dataset.trv) show(bb.dataset.trv);
        else if (D.itr[k]) show(D.itr[k]);
        else {
          box.innerHTML = '<span>翻译中…</span>';
          trText(txt).then((t) => { if (D) { D.itr = D.itr || {}; D.itr[k] = t; const ks = Object.keys(D.itr); if (ks.length > 300) ks.slice(0, 80).forEach((x) => delete D.itr[x]); saveD(); } show(t); }).catch((er) => { box.remove(); toast(er.message || String(er)); });
        }
      }
    }
    const im = e.target && e.target.closest && e.target.closest('.mp-img'); if (im) { if (e.target.closest('em') && im.dataset.k) inlineImg(im); else im.classList.toggle('mp-open'); }
    const trb = e.target && e.target.closest && e.target.closest('.mp-tr'); if (trb) { const cd = trb.closest('.mp-c'); if (cd) cd.classList.toggle('mp-tron'); }
    // 正文卡片上直接收款/退回、付款/拒绝(不用再跳进手机): 点一下卡片出按钮, 再点按钮才执行
    const at = (sel) => (e.target && e.target.closest ? e.target.closest(sel) : null);
    const btn = at('.mp-act a');
    if (btn && D) {
      const box = btn.parentNode, ok = btn.dataset.k === 'ok', od = box.dataset.t === 'od';
      if (box.dataset.t === 'fq' || box.dataset.t === 'bk') {
        const done = doc.createElement('div'); done.className = 'mp-done';
        if (box.dataset.t === 'fq') { done.textContent = fqDo(box.dataset.id, ok) ? (ok ? '已通过,现在可以聊天了' : '已拒绝') : '这条申请已经处理过了'; box.replaceWith(done); return; }
        if (!ok) return box.remove();
        const bc = D.contacts.find((x) => x.id === box.dataset.cid); if (!bc) return box.remove();
        const was = !!bc.blocked; setBlock(bc, !was); done.textContent = was ? '已移出黑名单' : '已拉黑,不会再收到 TA 的消息'; box.replaceWith(done);
        return;
      }
      const t = od ? settleOd(box.dataset.cid, box.dataset.id, ok) : settleTf(box.dataset.cid, box.dataset.id, ok);
      if (t) { const done = doc.createElement('div'); done.className = 'mp-done'; done.textContent = od ? (ok ? '已付款' : '已拒绝') : ok ? '已收款' : '已退回'; box.replaceWith(done); badge(); if (shown) render(); }
      else if (!(od && ok)) box.remove();
      return;
    }
    const fq = at('.mp-fq');
    if (fq && D) {
      const nx = fq.nextElementSibling;
      if (nx && nx.classList.contains('mp-act')) return nx.remove();
      if (nx && nx.classList.contains('mp-done')) return;
      const f = (D.freq || []).find((x) => x.name === fq.dataset.n && x.st === 'new');
      if (!f) return toast('这条申请已经处理过了');
      fq.insertAdjacentHTML('afterend', `<div class="mp-act" data-t="fq" data-id="${esc(f.id)}"><a data-k="ok">通过</a><a data-k="no">拒绝</a></div>`);
      return;
    }
    // 点对方的头像: 拉黑 / 移出黑名单
    const avc = at('.mp-r>.mp-av');
    if (avc && D) {
      const row = avc.parentNode, n = row.dataset.n, body = row.lastElementChild;
      if (row.dataset.app !== 'wx' || !n || isMe(n) || row.classList.contains('mp-me') || !body || body === avc) return;
      const old = body.querySelector('.mp-act[data-t=bk]'); if (old) return old.remove();
      const bc = D.contacts.find((x) => !x.group && cname(x) === n);
      if (!bc) return toast('手机里还没有和 ' + n + ' 的聊天,没法拉黑');
      body.insertAdjacentHTML('beforeend', `<div class="mp-act" data-t="bk" data-cid="${esc(bc.id)}"><a data-k="ok"${bc.blocked ? '' : ' style="background:#fa5151"'}>${bc.blocked ? '移出黑名单' : '拉黑 ' + esc(n)}</a><a data-k="no">取消</a></div>`);
      return;
    }
    const card = at('.mp-tf,.mp-od[data-ask]');
    if (card && D && !isMe(card.dataset.n)) {
      const nx = card.nextElementSibling;
      if (nx && nx.classList.contains('mp-act')) return nx.remove();
      if (nx && nx.classList.contains('mp-done')) return;
      const gcEl = card.closest('.mp-gc'), od = card.classList.contains('mp-od'), c = gcEl ? grpFind(gcEl.dataset.g) : D.contacts.find((x) => cname(x) === card.dataset.n);
      const t = c && [...chatOf(c.id)].reverse().find((x) => x.from === 'them' && x.status === 'pending' && (!gcEl || x.who === card.dataset.n) && (od ? x.type === 'order' && x.kind === 'ask' : x.type === 'transfer'));
      if (!t) return toast('这笔已经处理过了,或者还没同步到手机里');
      card.insertAdjacentHTML('afterend', `<div class="mp-act" data-t="${od ? 'od' : 'tf'}" data-cid="${esc(c.id)}" data-id="${esc(t.id)}"><a data-k="ok">${od ? '付款 ¥' + money(t.price) : t.hb ? '领取' : '收款'}</a><a data-k="no">${od ? '拒绝' : '退回'}</a></div>`);
    }
  };
  doc.addEventListener('click', onVo);

