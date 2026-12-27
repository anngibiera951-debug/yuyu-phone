  /* ---------- 各页面 ---------- */
  const P = {};
  const svg = (inner) => `<svg viewBox="0 0 48 48">${inner}</svg>`;
  const G = {
    wx: svg('<path fill="#fff" d="M19 9C10.700 9 4 14.600 4 21.500c0 3.900 2.200 7.400 5.600 9.700L8 36l5.600-2.900c1.700.5 3.500.8 5.400.8h1.200c-.4-1.100-.6-2.200-.6-3.400 0-6.600 6.300-11.900 14-11.900h.9C33 12.900 26.600 9 19 9z"/><path fill="#fff" opacity=".93" d="M44 30.500c0-5.200-5-9.500-11.200-9.500s-11.200 4.300-11.200 9.500S26.600 40 32.800 40c1.300 0 2.600-.2 3.800-.5L41 42l-1.200-4c2.600-1.800 4.200-4.500 4.200-7.500z"/>'),
    x: svg('<path d="M10 9h8l20 30h-8z" fill="#fff"/><path d="M37 9 11 39" stroke="#fff" stroke-width="3.600"/>'),
    wal: svg('<rect x="8" y="9" width="32" height="10" rx="3" fill="#ff5a5f"/><rect x="8" y="15" width="32" height="10" rx="3" fill="#ffcc00"/><rect x="8" y="21" width="32" height="10" rx="3" fill="#34c759"/><rect x="8" y="27" width="32" height="12" rx="3" fill="#0a84ff"/>'),
    memo: svg('<rect x="10" y="8" width="28" height="33" rx="5" fill="#fff"/><path d="M16 18h16M16 25h16M16 32h9" stroke="#e0a800" stroke-width="2.6" stroke-linecap="round"/>'),
    pyq: '<s></s>',
    alb: svg('<rect x="8" y="11" width="32" height="26" rx="5" fill="#fff"/><circle cx="18" cy="20" r="3.500" fill="#ffb340"/><path d="M11 34l9-10 6 6 5-4 7 8z" fill="#34c759"/>'),
    peek: svg('<circle cx="21" cy="21" r="10" fill="none" stroke="#fff" stroke-width="4"/><path d="M29 29l10 10" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'),
    shop: svg('<path d="M11 18h26l-2.500 21h-21z" fill="#fff"/><path d="M18 21v-6a6 6 0 0 1 12 0v6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'),
    book: svg('<path d="M24 14c-4-3-10-3.500-16-2v24c6-1.500 12-1 16 2 4-3 10-3.500 16-2V12c-6-1.500-12-1-16 2z" fill="#fff"/><path d="M24 14v24" stroke="#ff9500" stroke-width="2"/>'),
    game: svg('<rect x="6" y="15" width="36" height="19" rx="9.500" fill="#fff"/><path d="M15 20.500v8M11 24.500h8" stroke="#7d5bf0" stroke-width="3" stroke-linecap="round"/><circle cx="31" cy="22" r="2.300" fill="#7d5bf0"/><circle cx="35.500" cy="27" r="2.300" fill="#7d5bf0"/>'),
    mu: svg('<path d="M20 12l16-4v20.500a5.500 5.500 0 1 1-3-4.900V15.500l-10 2.500v14.500a5.500 5.500 0 1 1-3-4.900z" fill="#fff"/>'),
    find: svg('<circle cx="24" cy="24" r="17" fill="#fff"/><circle cx="24" cy="24" r="11" fill="#cdf3d4"/><circle cx="24" cy="24" r="5.500" fill="#0a84ff" stroke="#fff" stroke-width="2"/>'),
    set: svg('<circle cx="24" cy="24" r="15" fill="none" stroke="#eeeef2" stroke-width="7" stroke-dasharray="5.200 2.654"/><circle cx="24" cy="24" r="11.500" fill="none" stroke="#eeeef2" stroke-width="4"/><circle cx="24" cy="24" r="4" fill="#eeeef2"/>'),
  };
  // 自定义图标(S.icons): id → 图片地址(字符串) 或 { t: 'emoji/文字', b: '#背景色' }; 主屏和 TA 的手机共用
  const cssu = (u) => String(u || '').replace(/["'()\\\s]/g, (c) => encodeURIComponent(c));
  const cusIcon = (id) => { const v = (S.icons || {})[id]; return (typeof v === 'string' && v) || (v && typeof v === 'object' && v.t) ? v : ''; };
  // 一个 App 图标的 <i> 内部: 有自定义图标就用自定义的, 否则用默认的 class + 内容
  const APP_ICONS = [['wx', '微信', 'i-wx', 'chat-bubble-2-fill', ''], ['music', '音乐', 'i-mu', 'music-note-2', ''], ['find', '查找', 'i-find', 'location-fill', ''], ['set', '设置', 'i-set', 'gear-alt-fill', ''], ['xhs', '小红书', 'i-xhs', '', '小红书'], ['weibo', '微博', 'i-wb', 'flame-fill', ''], ['x', 'X', 'i-x', '', 'X'], ['wallet', '钱包', 'i-wal', 'creditcard-fill', ''], ['peek', 'TA的手机', 'i-peek', 'search', ''], ['cal', '日历', 'i-cal', '', ''], ['shop', '外卖购物', 'i-shop', 'bag-fill', ''], ['book', '阅读', 'i-book', 'book-fill', ''], ['game', '游戏', 'i-game', 'gamecontroller-fill', ''], ['memo', '备忘录', 'i-memo', 'doc-text-fill', ''], ['album', '相册', 'i-alb', 'photo-fill', ''], ['wea', '天气', 'i-wea', 'cloud-sun-fill', ''], ['pomo', '专注', 'i-pomo', 'timer', '']];
  const icBox = (id, cls, g, extra) => { const v = cusIcon(id); return v ? (typeof v === 'string' ? `<i class="${cls} cus" style="--cu:url('${cssu(v)}')">${extra || ''}</i>` : `<i class="${cls} cus tx" style="--cb:${cssu(v.b || '#8e8e93')}">${esc(v.t)}${extra || ''}</i>`) : `<i class="${cls}">${g}${extra || ''}</i>`; };
  P.home = () => {
    const d = pnow();
    const ic = (id, lb, cls, g) => `<div class="ic" data-act="open" data-app="${id}">${icBox(id, cls, g)}<span>${lb}</span></div>`;
    const n = unreadN() + (D.pyqNew || 0);   // 朋友圈入口在微信里(底部"朋友圈"), 新动态的红点也算在微信图标上
    // 毛玻璃风格: 半透明的玻璃底 + 白色的单色图标; 关掉后是原来的彩色图标
    const gl = S.iconGlass !== false, g = (k, name) => (gl ? ico(name) : G[k]);
    const wem = n ? `<em>${n}</em>` : '';
    return `<div class="home ${gl ? 'glass' : ''}"><div class="wd"><h1>${hm()}</h1><p>${dayStr(d)}</p>${wxLine()}</div>
<div class="grid">${ic('xhs', '小红书', 'i-xhs', '小红书')}${ic('weibo', '微博', 'i-wb', g('wb', 'flame-fill'))}${ic('x', 'X', 'i-x', G.x)}${ic('wallet', '钱包', 'i-wal', g('wal', 'creditcard-fill'))}${ic('peek', 'TA的手机', 'i-peek', g('peek', 'search'))}${ic('cal', '日历', 'i-cal', '<u>星期' + '日一二三四五六'[d.getDay()] + '</u><b>' + d.getDate() + '</b>')}${ic('shop', '外卖购物', 'i-shop', g('shop', 'bag-fill'))}${ic('book', '阅读', 'i-book', g('book', 'book-fill'))}${ic('game', '游戏', 'i-game', g('game', 'gamecontroller-fill'))}${ic('memo', '备忘录', 'i-memo', g('memo', 'doc-text-fill'))}${ic('album', '相册', 'i-alb', g('alb', 'photo-fill'))}${ic('wea', '天气', 'i-wea', g('wea', 'cloud-sun-fill'))}${ic('pomo', '专注', 'i-pomo', g('pomo', 'timer'))}</div>
<div class="dock"><div class="ic" data-act="open" data-app="wx">${icBox('wx', 'i-wx', g('wx', 'chat-bubble-2-fill'), wem)}</div><div class="ic" data-act="open" data-app="music">${icBox('music', 'i-mu', g('mu', 'music-note-2'))}</div><div class="ic" data-act="open" data-app="find">${icBox('find', 'i-find', g('find', 'location-fill'))}</div><div class="ic" data-act="open" data-app="set">${icBox('set', 'i-set', g('set', 'gear-alt-fill'))}</div></div></div>`;
  };
  // 微信底部四个 tab: 微信 / 通讯录 / 发现 / 我(仿微信)
  const wxTab = (on) => {
    const un = D.contacts.reduce((a, c) => a + (c.unread || 0), 0), fq = fqNew();
    return `<div class="tab wtab"><a class="${on === 'wx' ? 'on' : ''}" data-act="wxhome">${ico('chat-bubble-fill')}<br>微信${un ? `<em>${un}</em>` : ''}</a><a class="${on === 'cs' ? 'on' : ''}" data-act="contacts">${ico('person-2-fill')}<br>通讯录${fq ? `<em>${fq}</em>` : ''}</a><a class="${on === 'dis' ? 'on' : ''}" data-act="discover">${ico('compass-fill')}<br>发现${D.pyqNew ? `<em>${D.pyqNew}</em>` : ''}</a><a class="${on === 'me' ? 'on' : ''}" data-act="wxme">${ico('person-fill')}<br>我</a></div>`;
  };
  P.wx = (o) => {
    const ta = o.tab === 'ta', ch = charName();
    const seg = `<div class="seg"><a data-act="wxtab" data-t="" class="${ta ? '' : 'on'}">我的聊天</a><a data-act="wxtab" data-t="ta" class="${ta ? 'on' : ''}">${esc(ch)}的聊天</a></div>`;
    let rows;
    if (ta) rows = Object.keys(D.tchats).map((k) => { const t = D.tchats[k], m = t.msgs[t.msgs.length - 1]; return `<div class="row" data-act="tchat" data-k="${esc(k)}">${av(nameAv(t.name.split('、')[0]), t.name)}<div><b>${esc(t.name)}</b><p>${m ? esc(m.who + ': ' + line(m, {}).replace(/^[^:]*: /, '')) : ''}</p></div><small>${m ? hm(m.ts) : ''}</small></div>`; }).join('') || `<p class="emp">${esc(ch)}和别人的微信会出现在这里<br>(正文里 ${esc(ch)} 和 NPC 的微信对话会自动归到这一栏)</p>`;
    else rows = D.contacts.map((c) => { const l = chatOf(c.id); const m = l[l.length - 1]; return `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>${c.blocked ? '<i style="font-style:normal;color:#fa5151">[已拉黑] </i>' : ''}${m ? esc(line(m, c).replace(/^[^:]*: /, '')) : '点击开始聊天'}</p></div><small>${m ? hm(m.ts) : ''}${c.unread ? `<em>${c.unread}</em>` : ''}</small></div>`; }).join('');
    return `<div class="app wxl">${nb('微信', `<a data-act="csearch" style="font-size:19px;margin-right:14px">${ico('search')}</a><a data-act="addc">⊕</a>`)}<div class="body">${seg}${rows}</div>${wxTab('wx')}</div>`;
  };
  // 名字的首字母(通讯录用): 英文直接取大写字母; 中文用浏览器自带的中文拼音排序和边界字比较, 取不到就归到 #
  const PY_L = 'ABCDEFGHJKLMNOPQRSTWXYZ'.split(''), PY_B = ['啊', '八', '嚓', '哒', '蛾', '发', '旮', '哈', '讥', '喀', '垃', '妈', '拿', '哦', '啪', '七', '然', '撒', '塌', '挖', '昔', '压', '匝'];
  const pinyinL = (name) => {
    const ch = String(name || '').trim().charAt(0); if (!ch) return '#';
    if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
    if (!/[\u3400-\u9fff]/.test(ch)) return '#';
    try { let L = '#'; for (let i = 0; i < PY_B.length; i++) if (ch.localeCompare(PY_B[i], 'zh-Hans-CN') >= 0) L = PY_L[i]; return L; } catch (e) { return '#'; }
  };
  // 通讯录(仿微信): 新的朋友 + 群聊 + 黑名单, 下面按首字母分组的联系人, 右边 A-Z 索引, 底部四个 tab
  P.contacts = () => {
    const cs = D.contacts.filter((c) => !c.group), gs = D.contacts.filter((c) => c.group), bl = D.contacts.filter((c) => c.blocked && !c.group).length;
    const n = fqNew(), f = (D.freq || []).find((x) => x.st === 'new') || (D.freq || [])[0];
    const groups = {}; cs.forEach((c) => { const L = pinyinL(dname(c)); (groups[L] = groups[L] || []).push(c); });
    const order = Object.keys(groups).sort((a, b) => (a === '#' ? 1 : b === '#' ? -1 : a < b ? -1 : 1));
    const rowC = (c) => `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b></div></div>`;
    return `<div class="app wxl cslist">${nb('通讯录', `<a data-act="addc" class="addp" title="添加朋友">${ico('person-2-fill')}<u>+</u></a>`)}<div class="body">${cs.length ? `<div class="csbar"><a data-act="csearch">${ico('search')}<span>搜索</span></a></div>` : ''}
<div class="csfix">
  <div class="row" data-act="freq"><i class="cf" style="background:#fa9d3b">${ico('person-2-fill')}</i><div><b>新的朋友</b></div>${n ? `<small><em>${n}</em></small>` : ''}</div>
  ${n && f ? `<div class="csreq" data-act="fqopen" data-id="${f.id}">${av(nameAv(f.name), f.name)}<div><b>${esc(f.name)}</b><span>${esc(f.msg)}</span></div>${n > 1 ? `<small><em>${n}</em></small>` : ''}</div>` : ''}
  <div class="row" data-act="groups"><i class="cf" style="background:#07c160">${ico('chat-bubble-2-fill')}</i><div><b>群聊</b></div><small>${gs.length || ''}</small></div>
  <div class="row" data-act="blklist"><i class="cf" style="background:#8e8e93">${ico('lock-fill')}</i><div><b>黑名单</b></div><small>${bl || ''}</small></div>
</div>
${order.map((L) => `<div class="csgrp" id="csg_${L}"><h4>${L}</h4>${groups[L].map(rowC).join('')}</div>`).join('')}
${cs.length ? '' : '<p class="emp">还没有联系人<br>点右上角 ＋ 添加,或在聊天里点 ⊕ 加人</p>'}
</div>${order.length > 6 ? `<div class="cidx" data-act="csidx">${order.map((L) => `<a data-l="${L}">${L}</a>`).join('')}</div>` : ''}${wxTab('cs')}</div>`;
  };
  P.groups = () => {
    const gs = D.contacts.filter((c) => c.group);
    return `<div class="app wxl">${nb('群聊')}<div class="body">${gs.map((c) => `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>${esc((c.members || []).join('、'))}</p></div></div>`).join('') || '<p class="emp">还没有群聊</p>'}</div></div>`;
  };
  P.discover = () => `<div class="app discover">${nb('发现', '')}<div class="body"><div class="sgrp"><div class="row srow" data-act="open" data-app="pyq"><i style="background:#07c160">${ico('camera-fill')}</i><div><b>朋友圈</b></div><small>${D.pyqNew ? `<em>${D.pyqNew}</em>` : '›'}</small></div><div class="row srow" data-act="csearch"><i style="background:#ff9500">${ico('search')}</i><div><b>搜一搜</b></div><small>›</small></div></div><div class="sgrp" style="margin-top:14px"><div class="row srow" data-act="open" data-app="game"><i style="background:linear-gradient(135deg,#a78bfa,#6d4bf0)">${ico('gamecontroller-fill')}</i><div><b>游戏</b></div><small>›</small></div></div></div>${wxTab('dis')}</div>`;
  // 我(仿微信): 顶部是我的头像 + 昵称 + 微信号, 下面是 钱包 / 朋友圈 / 设置
  P.me = () => {
    const un = userName(), ua = S.myAvatar || userAvatar();
    if (!D.wxid) { let h = 0; for (const ch of un + charName()) h = (h * 31 + ch.codePointAt(0)) >>> 0; D.wxid = h.toString(36).slice(0, 8) || 'me'; }
    const row = (app, ic, bg, lb, right) => `<div class="row srow" data-act="open" data-app="${app}"><i style="background:${bg}">${ico(ic)}</i><div><b>${lb}</b></div><small>${right || '›'}</small></div>`;
    return `<div class="app mepage">${nb('我')}<div class="body"><div class="mecard" data-act="open" data-app="set">${av(ua, un, 'meav')}<div><b>${esc(un)}</b><p>微信号：wxid_${esc(D.wxid)}</p></div><small>›</small></div>
<div class="sgrp">${row('wallet', 'creditcard-fill', '#07c160', '钱包', `¥${money(D.balance)} ›`)}</div>
<div class="sgrp">${row('pyq', 'camera-fill', '#07c160', '朋友圈', '›')}${row('set', 'gear-alt-fill', '#ff9500', '设置', '›')}</div>
</div>${wxTab('me')}</div>`;
  };
  // char 和 NPC 之间的私聊(TA 手机里的), char 在右边
  P.tchat = (o) => {
    const t = D.tchats[o.k]; if (!t) return P.wx({ tab: 'ta' });
    const ch = charName(); let last = 0;
    const html = t.msgs.map((m) => { const tm = m.ts - last > 300000 ? `<div class="sysm t">${hm(m.ts)}</div>` : ''; last = m.ts; const me = m.who === ch; const c = me ? contact('main') : { name: m.who, avatar: nameAv(m.who) }; return tm + bubble(Object.assign({}, m, { from: me ? 'me' : 'them', who: (t.grp || t.name.includes('、')) && !me ? m.who : '' }), c, me ? cavatar(contact('main')) : null, me ? ch : null); }).join('');
    return `<div class="app chat">${nb(t.grp ? esc(t.name) + '(' + (((D.tgrp || {})[t.name] || []).length || new Set(t.msgs.map((m) => m.who)).size) + ')' : t.name.includes('、') ? '群聊(' + (t.name.split('、').length + (new Set(t.msgs.map((m) => m.who)).has(ch) ? 1 : 0)) + ')' : esc(ch) + ' ↔ ' + esc(t.name))}<div class="body msgs" id="msgs">${html || '<p class="emp">还没有消息</p>'}</div><div class="tcbar"><a data-act="tcmore">${loading === 'tc' ? '偷看中…' : ico('eye-fill') + ' 看他们继续聊'}</a><a data-act="tcav">换头像</a><a data-act="tcdel">删除这段</a></div></div>`;
  };
  P.addc = () => `<div class="app">${nb('添加联系人')}<div class="body form"><label>名字<input id="cn" placeholder="例如:妈妈 / 闺蜜小林"></label><label>人物设定(可选)<textarea id="cnote" placeholder="性格、与你的关系等,AI 会按这个扮演"></textarea></label><label>头像图片链接(可选)<input id="cav"></label><label>群成员(用逗号分隔;填了就是群聊,不用写自己)<input id="cmem" placeholder="例如:小林,阿哲,班长"></label><button data-act="savec">添加</button></div></div>`;
  const sk = (d) => `<svg viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  const PLUS = [
    ['stk', sk('<circle cx="24" cy="24" r="15"/><path d="M17 28c2 3.5 12 3.5 14 0M18.5 20v.5M29.5 20v.5"/>'), '表情', '#ffb300'],
    ['tfm', sk('<path d="M11 19h26l-6-6M37 29H11l6 6"/>'), '转账', '#fa9d3b'],
    ['hbm', sk('<rect x="12" y="8" width="24" height="32" rx="4"/><path d="M12 17c6 5 18 5 24 0"/><circle cx="24" cy="23" r="2.5"/>'), '红包', '#f25d4a'],
    ['loc', sk('<path d="M24 41s-12-11-12-20a12 12 0 0 1 24 0c0 9-12 20-12 20z"/><circle cx="24" cy="21" r="4"/>'), '位置', '#34c759'],
    ['voi', sk('<rect x="19" y="8" width="10" height="20" rx="5"/><path d="M13 23a11 11 0 0 0 22 0M24 34v6"/>'), '语音', '#0a84ff'],
    ['img', sk('<rect x="8" y="11" width="32" height="26" rx="4"/><path d="M8 31l9-8 7 6 5-4 11 8"/><circle cx="31" cy="19" r="2.5"/>'), '图片', '#5e5ce6'],
    ['gen', sk('<path d="M9 16h7l3-4h10l3 4h7v21H9z"/><circle cx="24" cy="26" r="6.5"/>'), '拍照', '#ff7a00'],
    ['shm', sk('<path d="M19 34V13l17-4v21"/><circle cx="14.500" cy="34" r="4.5"/><circle cx="31.500" cy="30" r="4.5"/>'), '分享音乐', '#fa233b'],
    ['poke', sk('<path d="M9 13h30v19H22l-8 6v-6H9z"/><path d="M18 22.5h.5M24 22.5h.5M30 22.5h.5"/>'), '让TA说话', '#07c160'],
    ['call', sk('<path d="M14 9l6 1 2 7-4 3a20 20 0 0 0 10 10l3-4 7 2 1 6c-1 3-4 4-7 4C20 38 10 28 10 16c0-3 1-6 4-7z"/>'), '语音通话', '#34c759'],
    ['vcall', sk('<rect x="7" y="14" width="24" height="20" rx="4"/><path d="M31 21l10-6v18l-10-6"/>'), '视频通话', '#30b0c7'],
    ['ord', sk('<path d="M11 18h26l-2.500 21h-21z"/><path d="M18 21v-6a6 6 0 0 1 12 0v6"/>'), '外卖购物', '#ff9f0a'],
    ['clr', sk('<path d="M12 15h24M19 15v-4h10v4M15 15l2 24h14l2-24"/>'), '清空记录', '#8e8e93'],
  ];
  const WAVE = '<svg class="wv" viewBox="0 0 24 24" width="18" height="18"><circle cx="5" cy="12" r="2" fill="currentColor"/><path d="M9 7a7 7 0 0 1 0 10M13 4a11 11 0 0 1 0 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const tfLabel = (m, me) => ({ pending: me ? (m.hb ? '等待对方领取' : '你发起了一笔转账') : (m.hb ? '点击领取红包' : '请收款'), received: me ? (m.hb ? '已被领取' : '已被接收') : (m.hb ? '已领取' + (m.got ? ' ¥' + money(m.got) : '') : '已收款'), refunded: '已退还' }[m.status] || '');
  const tfHtml = (m, me) => `<div class="tf ${m.status} ${m.hb ? 'hb' : ''}" data-act="tf" data-id="${m.id}"><div><i>${m.status === 'received' ? '✓' : m.status === 'refunded' ? '↩' : m.hb ? '福' : '¥'}</i><span><b>${m.hb ? esc(m.note || '恭喜发财,大吉大利') : '¥' + money(m.amount)}</b><small>${esc(tfLabel(m, me))}${!m.hb && m.note ? ' · ' + esc(m.note) : ''}</small></span></div><p>${m.hb ? '微信红包' : '微信转账'}</p></div>`;
  const ordTitle = (m, me) => (m.kind === 'ask' ? `我在${m.shop === '美团外卖' ? '美团' : m.shop || '淘宝'}挑了样好东西,请你帮我付个款吧` : me ? `我给你${m.shop === '美团外卖' ? '点了一份外卖' : '买了个东西'},记得查收哦` : `给你${m.shop === '美团外卖' ? '点了份外卖' : '下单了一件东西'},注意查收~`);
  const ordSt = (m, me) => (m.kind === 'ask' ? { pending: me ? '等待对方付款' : '点击帮TA付款', paid: me ? '对方已付款' : '你已付款', refused: '已拒绝' }[m.status] : m.shop === '美团外卖' ? '骑手配送中' : '已下单');
  const ordHtml = (m, me) => `<div class="od ${m.status || ''}" data-act="od" data-id="${m.id || ''}"><div class="odt">${esc(ordTitle(m, me))}</div><div class="odm"><div><p class="odn">[共1件]${esc(m.name)}</p><p class="odn">¥${money(m.price)}${m.note ? ' · ' + esc(m.note) : ''}</p></div><i${imgOn() && !odUrl(m.name) ? ` data-act="odimg" data-n="${esc(m.name)}" title="点击生成商品图"` : ''}>${odUrl(m.name) ? `<img src="${esc(odUrl(m.name))}">` : msgBusy.has('o' + odKey(m.name)) ? ico('hourglass') : esc(m.emoji || '🛍️')}</i></div><div class="odf"><b class="${m.shop === '美团外卖' ? 'mt' : m.shop === '京东' ? '' : 'tb'}">${m.shop === '美团外卖' ? '美' : m.shop === '京东' ? '京' : '淘'}</b>${esc(m.shop || '淘宝')}<em>${esc(ordSt(m, me))}</em></div></div>`;
  const bubble = (m, c, meAv, meName) => {
    if (m.from === 'sys') return `<div class="sysm">${esc(m.text)}</div>`;
    const me = m.from === 'me';
    const who = me ? meName || userName() : m.who || cname(c);
    let b;
    if (m.type === 'sticker') b = stkImg(m.p, m.cap);
    else if (m.type === 'transfer') b = tfHtml(m, me);
    else if (m.type === 'order') b = ordHtml(m, me);
    else if (m.type === 'location') b = `<div class="lc"><b>${esc(m.name)}</b><small>${esc(m.addr || '')}</small><div class="map sm"><i>${ico('placemark-fill', 'color:#ff3b30')}</i></div></div>`;
    else if (m.type === 'voice') b = `<div class="bb vo" data-act="vo" data-n="${esc(who)}" style="min-width:${66 + sec(m.text) * 4}px"><span>${me ? sec(m.text) + '″ ' + WAVE : WAVE + ' ' + sec(m.text) + '″'}</span><p hidden>${esc(m.text)}</p></div>`;
    else if (m.type === 'image') b = m.url ? `<img class="pic" data-act="zoom" src="${esc(m.url)}" title="${esc(m.text)}">` : `<div class="im" data-act="${imgOn() && m.id ? 'mimg' : 'exp'}" data-id="${m.id || ''}">${ico(msgBusy.has(mbKey(m)) ? 'hourglass' : 'photo', 'font-size:26px')}<p>${esc(m.text)}</p>${imgOn() && m.id ? `<em>${msgBusy.has(mbKey(m)) ? '生成中…' : '点击生成图片'}</em>` : ''}</div>`;
    else if (m.type === 'music') b = `<div class="ms" data-act="msong" data-kw="${esc(m.name + ' ' + (m.artist || ''))}"><i>♪</i><span><b>${esc(m.name)}</b><small>${esc(m.artist || '点击播放')}</small></span></div>`;
    else {
      b = `<div class="bb">${m.quote ? `<q>${esc(m.quote.who)}: ${esc(m.quote.text)}</q>` : ''}${esc(m.text)}</div>`;
      // 外语消息: 气泡右下角一个小小的蓝色"翻译"; 点开后译文在气泡下面(再点译文收起)
      if (m.id && (!m.type || m.type === 'text') && trCan(m)) {
        const op = trOpen.has(m.id);
        b = `<div class="bw">${b}${op ? `<div class="trb" data-act="tr" data-id="${m.id}">${m.tr ? esc(m.tr) + TRFOOT : trBusy.has(m.id) ? '<span>翻译中…</span>' : '<span>翻译失败,点一下重试</span>'}</div>` : `<a class="trl" data-act="tr" data-id="${m.id}">翻译</a>`}</div>`;
      }
    }
    return `<div class="msg ${me ? 'me' : ''}" data-mid="${m.id || ''}">${av(me ? (meAv != null ? meAv : S.myAvatar || userAvatar()) : m.who ? nameAv(m.who) || (c && !c.group && c.avatar) || '' : cavatar(c), who)}${m.who && !me ? `<div class="gw"><em data-act="at" data-n="${esc(m.who)}">${esc(aname(m.who))}</em>${b}</div>` : b}</div>`;
  };
  // 最后一条是我发的时, 下面标一行状态: 小手机模式 = 已送达 / 已读(对方正在输入); 正文气泡模式 = 待发到正文 / 已发送
  const seenHtml = (cid) => { const l = chatOf(cid), m = l[l.length - 1]; return m && m.from === 'me' ? `<div class="seen">${isMain() ? (pendMain.length ? '待发到正文' : '已发送') : typing[cid] ? '已读' : '已送达'}</div>` : ''; };
  const summaryBar = (cid) => {
    const sums = (D.summaries || {})[cid] || [];
    if (!sums.length || !S.autoSum) return '';
    const last = sums[sums.length - 1];
    return `<div class="sumbar" data-act="togsum" data-open="${top().sumOpen ? '1' : ''}"><b>${ico('text-bubble-fill')} 聊天摘要</b><span>${top().sumOpen ? '▼' : '▶'}</span><div class="sumbox" style="display:${top().sumOpen ? 'block' : 'none'}">${sums.slice().reverse().map((s) => `<p class="${s.meta ? 'meta' : ''}">${esc(s.text)}</p>`).join('')}</div></div>`;
  };
  const msgsHtml = (cid) => { const c = contact(cid); let last = 0; return chatOf(cid).map((m) => { const t = m.ts - last > 300000 ? `<div class="sysm t">${hm(m.ts)}</div>` : ''; last = m.ts; return t + bubble(m, c); }).join('') + seenHtml(cid); };
  P.chat = (o) => {
    const c = contact(o.cid);
    let pn = '';
    if (panel === 'plus') pn = `<div class="pn plus">${PLUS.map((x) => `<a data-act="p-${x[0]}"><i style="background:${x[3]}">${x[1]}</i>${x[2]}</a>`).join('')}</div>`;
    if (panel === 'stk') {
      const g = o.g == null ? 0 : o.g, q = o.q || '';
      const items = q ? STK.filter((s) => s.cap.includes(q)).slice(0, 60) : g === -1 ? S.myStickers.map((s) => ({ p: s.url, cap: s.cap })) : STK.filter((s) => s.g === g);
      pn = `<div class="pn stkp"><div class="stab"><input id="sq" placeholder="搜表情" value="${esc(q)}"><a data-act="sg" data-g="-1" class="${g === -1 && !q ? 'on' : ''}">★我的</a>${BQB.map((b, i) => `<a data-act="sg" data-g="${i}" class="${g === i && !q ? 'on' : ''}">${esc(b[0].replace(/^\d+_?/, '').replace(/^[A-Za-z_ ]+/, '').replace(/_?BQB$/, '').replace(/[\u{1F000}-\u{1FFFF}☀-➿]/gu, '') || b[0])}</a>`).join('')}</div><div class="sgrid">${g === -1 && !q ? '<a class="adds" data-act="adds">＋<br>贴链接</a><a class="adds" data-act="upstk">' + ico('folder-fill') + '<br>上传</a><a class="adds" data-act="impstk">' + ico('doc-text-fill') + '<br>导入文档</a><a class="adds" data-act="clrstk">' + ico('trash') + '<br>清空</a>' : ''}${items.map((s) => `<a data-act="sends" data-p="${esc(s.p)}" data-cap="${esc(s.cap)}">${stkImg(s.p, s.cap, 'sth')}</a>`).join('') || '<p class="emp">没有找到</p>'}</div></div>`;
    }
    if (c.blocked) return `<div class="app chat">${nb(esc(dname(c)), '<a data-act="cmenu">···</a>')}<div class="body msgs" id="msgs"${S.chatBg ? ` style="background:url(&quot;${esc(S.chatBg)}&quot;) center/cover"` : ''}>${summaryBar(o.cid)}${msgsHtml(o.cid)}</div><div class="blkbar">已拉黑,收不到对方的消息<a data-act="blk">移出黑名单</a></div></div>`;
    return `<div class="app chat">${nb(typing[o.cid] ? '对方正在输入…' : esc(dname(c)), '<a data-act="cmenu">···</a>')}<div class="body msgs" id="msgs"${S.chatBg ? ` style="background:url(&quot;${esc(S.chatBg)}&quot;) center/cover"` : ''}>${summaryBar(o.cid)}${msgsHtml(o.cid)}</div>
${o.quote ? `<div class="qbar"><span>引用 ${esc(o.quote.who)}: ${esc(o.quote.text)}</span><a data-act="qx">✕</a></div>` : ''}<div class="inp"><a class="ib" data-act="pn" data-pn="stk">${sk('<circle cx="24" cy="24" r="16"/><path d="M17 28c2 3.5 12 3.5 14 0M18.5 20v.5M29.5 20v.5"/>')}</a><input id="ci" placeholder="${isMain() && pendMain.length ? `已写好 ${pendMain.length} 条,点 ↑ 发到正文` : ''}" enterkeyhint="send"><a class="ib" data-act="pn" data-pn="plus">${sk('<circle cx="24" cy="24" r="16"/><path d="M24 16v16M16 24h16"/>')}</a><a class="snd rd" data-act="send">${sk('<path d="M24 36V13M14 22l10-10 10 10"/>')}</a></div>${pn}</div>`;
  };
  function refreshChat() {
    const o = top();
    if (!shown || o.p !== 'chat') { if (shown && (o.p === 'wx' || o.p === 'tchat')) render(); return; }
    const el = $('#msgs'); if (!el) return;
    el.innerHTML = msgsHtml(o.cid); el.scrollTop = el.scrollHeight;
    const t = $('.chat .nb b'); if (t) t.textContent = typing[o.cid] ? '对方正在输入…' : cname(contact(o.cid));
  }
  P.memo = () => `<div class="app">${nb('备忘录', '<a data-act="memoadd">＋</a>')}<div class="body">${remHtml()}<div class="remh">备忘</div>${(D.memos || []).map((x, i) => `<div class="row"><div><b>${esc(x.text)}</b><p>${new Date(x.ts).toLocaleString()}</p></div><small data-act="memodel" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 记点什么</p>'}<p class="tip">${S.peekMe ? `已允许 ${esc(charName())} 偷看:剧情里 TA 有机会时能看到这些` : '现在只有你自己能看到。想让 TA 有机会偷看,在设置里打开"允许 TA 偷看我的手机"'}</p></div></div>`;
  P.wallet =() => `<div class="app wal">${nb('钱包')}<div class="body"><div class="card"><small>零钱余额</small><h2>¥${money(D.balance)}</h2></div><h4>账单</h4>${D.bills.map((b) => `<div class="row"><div><b>${esc(b.title)}</b><p>${new Date(b.ts).toLocaleString()}</p></div><small class="${b.amount > 0 ? 'in' : ''}">${b.amount > 0 ? '+' : ''}${money(b.amount)}</small></div>`).join('') || '<p class="emp">暂无账单</p>'}</div></div>`;
  const GRAD = ['#ffd1dc,#ff9a9e', '#a1c4fd,#c2e9fb', '#d4fc79,#96e6a1', '#fbc2eb,#a6c1ee', '#ffecd2,#fcb69f', '#cfd9df,#e2ebf0', '#fddb92,#d1fdff'];
  const grad = (p) => GRAD[(p.author.length + p.content.length) % GRAD.length];
  const TR = new Set();
  const zhHtml = (p) => (p.zh && TR.has(p.id) ? `<p class="zh">${esc(p.zh)}</p>` : '');
  const trBtn = (p) => (p.zh ? `<span data-act="tr" data-id="${p.id}">${TR.has(p.id) ? '收起译文' : '翻译'}</span>` : '');
  const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? '刚刚' : s < 3600 ? Math.floor(s / 60) + '分钟前' : s < 86400 ? Math.floor(s / 3600) + '小时前' : Math.floor(s / 86400) + '天前'; };
  // 配图: 有图显示图, 没图但有描述就显示占位(配了生图接口时可点击生成)
  // 配图下面的小按钮: 单张图是"重新生成"(re=1), 多张图还有没生成的是"生成全部配图"
  const rrHtml = (p, txt) => `<a class="rr" data-act="genimg" data-id="${p.id}"${txt ? '' : ' data-re="1"'}>${imgBusy.has(p.id) ? ico('hourglass') + ' 正在生成…' : ico('arrow-2-circlepath') + ' ' + (txt || '重新生成')}</a>`;
  /* 帖子配图(仿微信朋友圈): 1 张按原比例显示; 多张排成正方形小图的格子(2 张和 4 张是两列, 其余三列), 点开看大图。
     还没生成的位置是灰色占位格(写着这张图的描述), 开了生图就能点它生成 */
  const picHtml = (p) => {
    const urls = pUrls(p), n = pSlots(p), can = imgOn() && !p.mine, busy = imgBusy.has(p.id);
    if (!n) return '';
    if (n === 1) return urls[0]
      ? `<img class="pimg" data-act="zoom" data-id="${p.id}" src="${esc(urls[0])}" onerror="this.remove()">${can ? rrHtml(p) : ''}`
      : `<div class="pph" data-act="genimg" data-id="${p.id}"><i>${busy ? ico('hourglass') : esc(p.emoji || '') || ico('photo')}</i><span>${esc(p.pic || '')}</span>${imgOn() ? `<em>${busy ? '生成中…' : '点击生成配图'}</em>` : ''}</div>`;
    const ks = [...Array(n).keys()];
    return `<div class="pgrid ${n === 2 || n === 4 ? 'c2' : ''}">${ks.map((k) => (urls[k]
      ? `<img class="pcell" data-act="zoom" data-id="${p.id}" src="${esc(urls[k])}" loading="lazy">`
      : `<div class="pcell" data-act="${imgOn() ? 'genimg' : ''}" data-id="${p.id}" data-i="${k}"><i>${busy ? ico('hourglass') : esc(p.emoji || '') || ico('photo')}</i><span>${esc((p.pics || [])[k] || '')}</span></div>`)).join('')}</div>${can && ks.some((k) => !urls[k]) ? rrHtml(p, '生成全部配图') : ''}`;
  };
  const waitHint = (f) => (pendingOf(f).length ? `<p class="tip">你有 ${pendingOf(f).length} 条帖子/评论等待回应,点 ↻ 刷新时一起回复</p>` : '');
  P.feed = (o) => {
    const app = o.app, f = feed(app), s = SOC[app], ld = loading === app;
    const empty = `<p class="emp">${ld ? '正在刷新…' : '还没有内容,点右上角 ↻ 刷新'}</p>`;
    if (app === 'pyq') return P.pyq(o);
    let body;
    if (app === 'xhs') body = `<div class="wf">${f.posts.map((p) => `<div class="xc" data-act="post" data-id="${p.id}"><div class="cv" style="background:linear-gradient(135deg,${grad(p)})">${p.imgUrl ? `<img src="${esc(p.imgUrl)}" onerror="this.remove()">` : ''}<i>${esc(p.emoji || '📝')}</i><p>${esc((p.title || p.content).slice(0, 28))}</p></div><b>${esc(p.title || p.content.slice(0, 24))}</b><small>${av(p.mine ? S.myAvatar || userAvatar() : nameAv(p.author), p.author, 'xs')}${esc(p.author)}<span>♡ ${p.likes}</span></small></div>`).join('')}</div>${f.posts.length ? '' : empty}`;
    const tw = (p) => `<div class="tw" data-act="post" data-id="${p.id}">${av(p.mine ? S.myAvatar || userAvatar() : nameAv(p.author), p.author)}<div><b>${esc(p.author)}</b><small>${app === 'weibo' ? ` · ${ago(p.ts)} 来自 微博` : ` @${esc(p.author.replace(/\s/g, '_').slice(0, 12))} · ${hm(p.ts)}`}</small><p>${esc(p.title ? '【' + p.title + '】' : '')}${esc(p.content)} ${p.tags.map((t) => `<u>#${esc(t.replace(/^#|#$/g, ''))}${app === 'weibo' ? '#' : ''}</u>`).join(' ')}</p>${zhHtml(p)}${picHtml(p)}<div class="ops">${trBtn(p)}<span>${ico('chat-bubble')} ${p.comments.length}</span><span>${ico('arrow-2-squarepath')} ${Math.floor(p.likes / 7)}</span><span class="${p.liked ? 'lk' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</span></div></div></div>`;
    // 微博: 点开一条热搜 → 这个词条下面的讨论
    if (o.p === 'hot') {
      const h = ((f.hot || {}).list || []).find((x) => x.title === o.t), l = f.posts.filter((p) => inTopic(p, o.t));
      return `<div class="app soc weibo">${nb('热搜', `<a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="hth"><b>#${esc(o.t)}#</b><p>${h ? `热度 ${heatS(h.heat)} · ` : ''}${l.length} 条讨论</p></div>${l.map(tw).join('') || `<p class="emp">${ld ? '正在看大家怎么说…' : '还没有内容,点右上角 ↻ 看看大家怎么说'}</p>`}</div></div>`;
    }
    if (app !== 'xhs') {
      const hl = (f.hot || {}).list || [];
      const hot = app === 'weibo' ? `<div class="hot"><h5>微博热搜<small>${f.hot ? ago(f.hot.ts) + '更新' : ''}</small></h5>${hl.slice(0, o.all ? 10 : 5).map((h, i) => `<a class="hr ${i < 3 ? 'top' : ''}" data-act="hot" data-i="${i}"><i>${i + 1}</i><span>${esc(h.title)}</span><small>${heatS(h.heat)}</small>${h.tag ? `<em class="t${'爆沸热新'.indexOf(h.tag)}">${esc(h.tag)}</em>` : ''}</a>`).join('') || `<p class="emp" style="padding:16px">${ld ? '正在刷新…' : '点右上角 ↻ 看看现在的热搜'}</p>`}${hl.length > 5 ? `<a class="hm" data-act="hotall">${o.all ? '收起' : '查看完整榜单'}</a>` : ''}</div>` : '';
      body = hot + (f.posts.map(tw).join('') || (hot ? '' : empty));
    }
    return `<div class="app soc ${app}">${nb(app === 'x' ? '𝕏' : s.name, `<a data-act="fmg" style="font-size:14px;margin-right:12px">管理</a><a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body">${waitHint(f)}${body}</div><a class="fab" data-act="compose">＋</a></div>`;
  };
  // 微信朋友圈(参照真实朋友圈: 封面 + 头像昵称 + 方头像蓝名字 + 配图 + 时间 + ·· 菜单 + 灰底赞/评论区)
  P.pyq = (o) => {
    const f = feed('pyq'), ld = loading === 'pyq';
    const posts = f.posts.map((p) => {
      const likers = (p.likers || []).concat(p.liked ? [userName()] : []);
      const cms = p.comments.map((c, i) => `<p data-act="pqr" data-id="${p.id}" data-i="${i}"><b>${esc(c.user)}</b>${c.to ? `回复<b>${esc(c.to)}</b>` : ''}: ${esc(c.text)}${c.wait ? ' <i>(等待回复)</i>' : ''}</p>`).join('');
      return `<div class="pq">${av(p.mine ? S.myAvatar || userAvatar() : nameAv(p.author), p.author)}<div><b class="pqn">${esc(p.author)}</b><p>${esc(p.content)}</p>${picHtml(p)}<div class="pqf"><small>${ago(p.ts)}${p.ghost ? ' · AI 代发' : ''}${p.mine ? '<a data-act="delp" data-id="' + p.id + '">删除</a>' : ''}</small>${o.menu === p.id ? `<div class="pqmn"><a data-act="like" data-id="${p.id}">${p.liked ? '取消' : '♡ 赞'}</a><a data-act="pqc" data-id="${p.id}">${ico('chat-bubble')} 评论</a></div>` : ''}<a class="pqd" data-act="pqm" data-id="${p.id}"><i></i><i></i></a></div>${likers.length || cms ? `<div class="pqbox">${likers.length ? `<p class="lk">♡ ${esc(likers.join(', '))}</p>` : ''}${cms}</div>` : ''}</div></div>`;
    }).join('');
    return `<div class="app soc pyq pyqv"><div class="pqnav"><a data-act="back">‹</a><span><a data-act="fmg" style="font-size:14px">管理</a><a data-act="refresh" class="${ld ? 'spin' : ''}">↻</a><a data-act="compose">${ico('camera-fill')}</a></span></div><div class="body"><div class="pcov" data-act="up" data-k="pyqCover" style="${S.pyqCover ? `background-image:url(&quot;${esc(S.pyqCover)}&quot;)` : ''}" title="点击更换封面"></div><div class="pme"><b>${esc(userName())}</b>${av(S.myAvatar || userAvatar(), userName())}</div>${waitHint(f)}${posts || `<p class="emp">${ld ? '正在刷新…' : '点右上角 ↻ 看看大家在发什么'}</p>`}</div></div>`;
  };
  /* 帖子管理(朋友圈 / 小红书 / X 共用): 勾选后批量删除, 点开一条可以逐条删评论、清掉点赞 */
  P.hot = (o) => P.feed(o);
  P.fmg = (o) => {
    const f = feed(o.app), sel = o.sel || {}, n = Object.keys(sel).length;
    const rows = f.posts.map((p) => {
      const open = o.open === p.id, from = p.ghost ? 'AI 代发' : p.mine ? '我发的' : p.src != null ? '来自正文' : '手机生成';
      const cms = open ? `<div class="mgx">${(p.likers || []).length ? `<p>♡ ${esc(p.likers.join(', '))}<a data-act="mglk" data-id="${p.id}">清空点赞</a></p>` : ''}${p.comments.map((c, i) => `<p><b>${esc(c.user)}</b>${c.to ? ' 回复 ' + esc(c.to) : ''}: ${esc(c.text)}<a data-act="mgcd" data-id="${p.id}" data-i="${i}">删除</a></p>`).join('') || '<p>没有评论</p>'}</div>` : '';
      return `<div class="mgr"><a class="mgc${sel[p.id] ? ' on' : ''}" data-act="mgsel" data-id="${p.id}"></a><div data-act="mgopen" data-id="${p.id}"><b>${esc(p.author)}</b><small>${ago(p.ts)} · ${from} · ${p.comments.length} 条评论 ${open ? '▾' : '▸'}</small><p>${esc(((p.title ? '【' + p.title + '】' : '') + p.content).slice(0, open ? 400 : 60))}</p>${cms}</div></div>`;
    }).join('');
    return `<div class="app soc fmg">${nb('管理' + SOC[o.app].name, f.posts.length ? '<a data-act="mgall" style="font-size:14px">全选</a>' : '')}<div class="body">${rows || '<p class="emp">这里还没有内容</p>'}<p class="tip">点一条可以展开,逐条删除评论。删掉的内容不会再从正文里重新冒出来。</p></div>${f.posts.length ? `<div class="mgbar"><span>已选 ${n} 条</span><a data-act="mgdel" class="${n ? 'on' : ''}">删除所选</a></div>` : ''}</div>`;
  };
  P.post = (o) => {
    const p = feed(o.app).posts.find((x) => x.id === o.id); if (!p) return P.feed(o);
    const ld = loading === 'c' + p.id;
    return `<div class="app soc ${o.app} det">${nb(esc(p.author))}<div class="body">${o.app === 'xhs' ? (p.imgUrl ? `<img class="pimg" data-act="zoom" data-id="${p.id}" style="max-width:100%;max-height:none;width:100%;margin:0" src="${esc(p.imgUrl)}"><div style="padding:0 14px">${imgOn() && !p.mine ? rrHtml(p) : ''}</div>` : `<div class="cv big" style="background:linear-gradient(135deg,${grad(p)})" data-act="${imgOn() ? 'genimg' : ''}" data-id="${p.id}"><i>${imgBusy.has(p.id) ? '⏳' : esc(p.emoji || '📝')}</i>${imgOn() ? `<p style="font-size:12px;font-weight:400">${esc(p.pic || '')}<br>点击生成配图</p>` : ''}</div>`) : ''}<div class="pc">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}<p>${esc(p.content)}</p>${zhHtml(p)}${o.app !== 'xhs' ? picHtml(p) : ''}<p>${p.tags.map((t) => `<u>#${esc(t.replace(/^#|#$/g, ''))}</u>`).join(' ')}</p><div class="ops"><span class="${p.liked ? 'lk' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</span><span>${ico('chat-bubble')} ${p.comments.length}</span>${trBtn(p)}${p.ghost ? '<span>AI 代发</span>' : ''}${p.mine ? `<span data-act="delp" data-id="${p.id}">删除</span>` : ''}<span data-act="cnow">${ld ? '加载中…' : '立即看评论'}</span></div></div><h4>评论 ${p.wait ? '· 刷新列表时会有人回应' : ''}</h4>${p.comments.map((c, i) => `<div class="cm" data-act="cre" data-i="${i}">${av(c.me ? S.myAvatar || userAvatar() : nameAv(c.user), c.user, 'xs')}<div><b>${esc(c.user)}${c.to ? ' ▸ ' + esc(c.to) : ''}</b><p>${esc(c.text)}${c.wait ? ' <span class="wt">(等待回复)</span>' : ''}</p>${c.zh && TR.has(p.id) ? `<p class="zh">${esc(c.zh)}</p>` : ''}</div></div>`).join('') || '<p class="emp">还没有评论</p>'}</div><div class="inp"><input id="cmi" placeholder="${o.to ? '回复 ' + esc(o.to) : '说点什么…'}" enterkeyhint="send"><a class="snd" data-act="cmt">发送</a></div></div>`;
  };
  P.compose = (o) => `<div class="app soc ${o.app}">${nb('发布', '<a data-act="publish" class="pub">发布</a>')}<div class="body form">${o.app === 'xhs' ? '<label>标题(可选)<input id="pt"></label>' : ''}<label>正文<textarea id="pb" rows="7" placeholder="分享你的想法…"></textarea></label>${o.app === 'pyq' ? '' : '<label>话题(空格分隔,可选)<input id="pg"></label>'}<label>配图</label><a class="upbtn" data-act="cimg">${ico('photo')} 选择图片</a><a class="upbtn" data-act="cgen">${ico('sparkles')} AI 生成配图</a>${o.img ? `<img class="pimg" src="${esc(o.img)}">` : ''}<button data-act="ghost" style="background:#5e5ce6">${loading === 'ghost' ? '正在替你写…' : ico('sparkles') + ' 让 AI 替我写'}</button><p class="tip">正文里先写几个字,AI 会按这个方向写;写完还能再改。</p><p class="tip">发布后,下次点 ↻ 刷新时大家会来评论${S.cmtNow ? '(已开启"立即获得回复")' : ''}</p></div></div>`;
  // 搜索(可搜联系人名字和聊天记录); 从某个聊天的 ··· 进来只搜这个聊天, 从微信/通讯录进来搜全部
  P.csearch = (o) => {
    const q = (o.q || '').trim(), ql = q.toLowerCase(), res = [];
    if (q) (o.cid ? [contact(o.cid)] : D.contacts).forEach((c) => { ((D.archive || {})[c.id] || []).concat(chatOf(c.id)).forEach((m) => { if (m.from === 'sys') return; const t = msgText(m, c); if (t.toLowerCase().includes(ql)) res.push({ c, m, t }); }); });
    res.sort((x, y) => y.m.ts - x.m.ts);
    const cr = q && !o.cid ? D.contacts.filter((c) => (dname(c) + ' ' + cname(c)).toLowerCase().includes(ql)) : [];
    const dt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${hm(t)}`; };
    return `<div class="app">${nb(o.cid ? '搜索 · ' + esc(dname(contact(o.cid))) : '搜索')}<div class="body"><div class="srch"><input id="csq" placeholder="输入关键词" value="${esc(q)}" enterkeyhint="search"><a data-act="csgo">搜索</a></div>${cr.map((c) => `<div class="row" data-act="chat" data-cid="${c.id}">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>联系人${c.group ? ' · 群聊' : ''}</p></div></div>`).join('')}${cr.length && res.length ? '<div class="remh">聊天记录</div>' : ''}${res.slice(0, 80).map((r) => `<div class="row" data-act="csopen" data-cid="${r.c.id}" data-id="${r.m.id || ''}">${av(cavatar(r.c), cname(r.c))}<div><b>${esc(r.m.from === 'me' ? userName() : r.m.who ? aname(r.m.who) : dname(r.c))}${o.cid ? '' : ' · ' + esc(dname(r.c))}</b><p>${esc(r.t.slice(0, 90))}</p></div><small>${dt(r.m.ts)}</small></div>`).join('') || (cr.length ? '' : `<p class="emp">${q ? '没有找到' : '可以搜联系人名字、文字、语音、图片描述、转账备注等'}</p>`)}${res.length > 80 ? `<p class="emp">共 ${res.length} 条,只显示最近 80 条</p>` : ''}</div></div>`;
  };
  // 相册: 聊天里发过/收到的照片, 朋友圈、小红书、X 的配图(生成的和自己上传的)
  const albumList = () => {
    const out = [], seen = new Set(), add = (u, t, ts, by) => { if (u && !seen.has(u)) { seen.add(u); out.push({ u, t: String(t || ''), ts: ts || 0, by: by || '' }); } };
    D.contacts.forEach((c) => ((D.archive || {})[c.id] || []).concat(D.chats[c.id] || []).forEach((m) => { if (m.type === 'image' && m.url) add(m.url, m.text, m.ts, m.from === 'me' ? userName() : m.who || cname(c)); }));
    Object.keys(D.feeds || {}).forEach((k) => ((D.feeds[k] || {}).posts || []).forEach((p) => pUrls(p).forEach((u) => add(u, p.content || p.title, p.ts, p.author))));
    Object.keys(D.cmoms || {}).forEach((k) => (D.cmoms[k] || []).forEach((p) => pUrls(p).forEach((u) => add(u, p.content, p.ts, p.author))));
    return out.sort((x, y) => y.ts - x.ts);
  };
  P.album = (o) => {
    const l = albumList(), x = o.i != null ? l[o.i] : null;
    if (x) {
      const vk = seeKey(x.u), sv = (D.see || {})[vk] || '', sb = seeBusy.has(vk);
      return `<div class="app phv">${nb(`${o.i + 1} / ${l.length}`)}<div class="body"><img data-act="zoom" src="${esc(x.u)}"><p>${esc(x.by)}${x.ts ? ' · ' + ago(x.ts) : ''}</p>${x.t ? `<p>${esc(x.t.slice(0, 140))}</p>` : ''}${sv ? `<p style="text-align:left;max-width:300px;margin:10px auto 0;padding:9px 12px;border-radius:10px;background:rgba(0,0,0,.05);color:#333;font-size:13.5px;line-height:1.55;white-space:pre-wrap"><b style="display:block;font-size:11.5px;font-weight:600;color:#8e8e93;margin-bottom:2px">AI 识图</b>${esc(sv)}</p>` : sb ? '<p>AI 正在看这张图…</p>' : ''}<div class="tbtn"><a data-act="phnav" data-d="-1">‹ 上一张</a><a data-act="phwall" data-u="${esc(x.u)}" style="background:#34c759">设为壁纸</a><a data-act="phnav" data-d="1">下一张 ›</a></div><div class="tbtn" style="margin-top:10px"><a data-act="phwallta" data-u="${esc(x.u)}" style="background:#0a84ff">设为 ${esc(dname(contact(soloId())))} 的手机壁纸</a>${seeReady() ? `<a data-act="phsee" data-u="${esc(x.u)}" style="background:#5e5ce6">${sb ? '识图中…' : sv ? '重新识图' : 'AI 识图'}</a>` : ''}</div></div></div>`;
    }
    return `<div class="app">${nb('相册')}<div class="body">${l.length ? `<div class="albg">${l.map((p, i) => `<a data-act="phopen" data-i="${i}"><img src="${esc(p.u)}" loading="lazy"></a>`).join('')}</div>` : '<p class="emp">还没有照片<br>聊天里发的图片、朋友圈 / 小红书 / X 的配图会自动收进这里</p>'}</div></div>`;
  };
  P.find = (o) => {
    const cid = o.cid || soloId(), c = contact(cid), l = (D.loc[cid] || {}).now, hist = (D.loc[cid] || { hist: [] }).hist, ld = loading === 'loc';
    return `<div class="app find">${nb('查找', `<a data-act="locate" class="${ld ? 'spin' : ''}">↻</a>`)}<div class="body"><div class="map">${l ? `<span class="pin">${av(cavatar(c), cname(c))}</span><span class="pulse"></span>` : ''}</div>
<div class="ppl">${D.contacts.filter((x) => !x.group).map((x) => `<a data-act="findc" data-cid="${x.id}" class="${x.id === cid ? 'on' : ''}">${esc(dname(x))}</a>`).join('')}</div>
<div class="card">${l ? `<h3>${esc(l.place)}</h3><p>${esc(l.address)}</p><p>${esc(l.doing)}</p><small>${esc(l.distance)} · ${ico('battery-100')} ${l.battery}% · ${hm(l.ts)} 更新</small>` : `<p class="emp">${ld ? '正在定位…' : '点右上角 ↻ 定位 ' + esc(dname(c))}</p>`}</div>
${hist.length ? '<h4>历史位置</h4>' + hist.map((h) => `<div class="row"><div><b>${esc(h.place)}</b><p>${esc(h.doing)}</p></div><small>${hm(h.ts)}</small></div>`).join('') : ''}</div></div>`;
  };
  const songRow = (t, i, src) => `<div class="row" data-act="mplay" data-i="${i}" data-src="${src}"><i class="no">${M.cur && M.cur.id === t.id ? '♪' : i + 1}</i><div><b>${esc(t.name)}</b><p>${esc(t.artist)}</p></div><small data-act="fav" data-i="${i}" data-src="${src}">${isFav(t) ? '♥' : '♡'}</small></div>`;
  const sharedHtml = () => {
    const l = sharedList(), ch = charName(), min = (S.sharedMin || {})[cardName()] || 0;
    const rows = l.map((t, i) => `<div class="row" data-act="mplay" data-i="${i}" data-src="shared"><i class="no">${M.cur && M.cur.id === t.id ? '♪' : t.by === 'ta' ? ico('chat-bubble-fill') : i + 1}</i><div><b>${esc(t.name)}</b><p>${esc(t.artist)} · ${t.by === 'ta' ? esc(ch) + ' 点的' : '一起听过'}${t.n > 1 ? ' ' + t.n + ' 次' : ''}${t.say ? ` · “${esc(t.say)}”` : ''}</p></div><small data-act="shdel" data-i="${i}" style="font-size:14px;color:#c7c7cc">✕</small></div>`).join('');
    return `<h4>${ico('headphones')} 和 ${esc(ch)} 的共享歌单 · ${l.length} 首${min ? ' · 一起听了 ' + min + ' 分钟' : ''}${l.length ? ' <a data-act="shall" style="color:#fa233b">▶ 一起听这张歌单</a>' : ''}</h4>${rows || `<p class="emp">在播放页点"邀请 ${esc(ch)} 一起听",听过的歌会自动收进这里</p>`}`;
  };
  P.music = (o) => `<div class="app mus">${nb('音乐')}<div class="body"><div class="srch"><input id="mq" placeholder="搜索歌曲、歌手" value="${esc(o.q || '')}" enterkeyhint="search"><a data-act="msrv">${S.server === 'netease' ? '网易云' : 'QQ音乐'}</a><a data-act="msearch">搜索</a></div>
${loading === 'ms' ? '<p class="emp">搜索中…</p>' : M.res.length ? '<h4>搜索结果</h4>' + M.res.map((t, i) => songRow(t, i, 'res')).join('') : ''}${sharedHtml()}<h4>我喜欢的</h4>${S.favs.map((t, i) => songRow(t, i, 'fav')).join('') || '<p class="emp">搜到歌后点 ♡ 收藏</p>'}</div>
${M.cur ? `<div class="mini" data-act="player"><span class="cvr">${M.cur.pic ? `<img src="${esc(M.cur.pic)}" onerror="this.remove()">` : ''}</span><div><b>${esc(M.cur.name)}</b><p>${esc(M.cur.artist)}</p></div><a data-act="mtoggle">${M.audio && !M.audio.paused ? '❚❚' : '▶'}</a></div>` : ''}</div>`;
  P.player = () => {
    const t = M.cur; if (!t) return P.music({});
    const g = M.tog, ch = charName(), playing = M.audio && !M.audio.paused;
    const top2 = g ? `<div class="tog">${av(S.myAvatar || userAvatar(), userName())}<s></s>${ico('headphones')}<s></s>${av(cavatar(contact('main')), ch)}</div><p class="togt">和 ${esc(ch)} 一起听了 ${togMin()} 分钟</p>` : '';
    const say = g && (g.say || g.talking) ? `<div class="togs">${av(cavatar(contact('main')), ch)}<span>${g.talking && !g.say ? '…' : esc(g.say)}</span></div>` : '';
    const btn = g ? `<div class="togb"><a data-act="togpick">${g.talking ? '…' : 'TA 来点歌'}</a><a data-act="togtalk">聊聊这首</a><a data-act="togend" class="on">结束一起听</a></div>` : `<div class="togb"><a data-act="togstart" class="on">${ico('headphones')} 邀请 ${esc(ch)} 一起听</a></div>`;
    return `<div class="app ply">${nb('')}<div class="body">${top2}<div class="vinyl ${playing ? 'on' : ''}"><span>${t.pic ? `<img src="${esc(t.pic)}" onerror="this.remove()">` : ''}♪</span></div><h3>${esc(t.name)}</h3><p>${esc(t.artist)}</p><div class="lyr">${lyrHtml()}</div>${say}<div class="pg" data-act="seek"><i></i></div>
<div class="ctl"><a data-act="fav" data-src="cur">${isFav(t) ? '♥' : '♡'}</a><a data-act="mprev">${ico('backward-end-fill')}</a><a class="pp" data-act="mtoggle">${ico(playing ? 'pause-fill' : 'play-fill')}</a><a data-act="mnext">${ico('forward-end-fill')}</a><a data-act="mshare">↗</a></div>${btn}</div></div>`;
  };
  // 设置: 首页是分类列表, 几个大类, 点进去是这一类下面的各个小节(GRP 把 SEC 里的小节并成大类)

  P.set = (o) => {
    // 上传按钮放在输入框的 <label> 外面、单独一整行: 之前是标签里一个很小的右浮动链接, 点偏一点就变成聚焦输入框
    const f = (k, lb, ph, type) => `<label>${lb}<input data-set="${k}" ${type === 'n' ? 'type="number" step="any"' : type === 'pw' ? 'type="password"' : ''} value="${esc(S[k] == null ? '' : S[k])}" placeholder="${esc(ph || '')}"></label>${type === 'up' ? `<a class="upbtn" data-act="up" data-k="${k}">${ico('photo')} 上传图片</a>` : ''}`;
    const tg = (k, lb) => `<label class="tg">${lb}<input type="checkbox" data-set="${k}" ${S[k] ? 'checked' : ''}><i></i></label>`;
    const aud = (k, lb) => f(k, lb, '留空用默认声音;也可以填音频链接(mp3 等)') + `<a class="upbtn" data-act="upaud" data-k="${k}">${ico('tray-arrow-up-fill')} 上传音频(只保存在这台设备)</a><a class="upbtn" data-act="tonetest" data-k="${k}">${ico('play-fill')} 试听</a>`;
    const el = isEl(), oa = isOa(), nai = S.imgProv === 'nai', bbi = S.imgProv === 'bbi', bst = bbi ? bbiStatus() : null;
    const ttsRows = `<label>语音服务商<select data-set="ttsProv"><option value="minimax" ${el || oa ? '' : 'selected'}>MiniMax</option><option value="openai" ${oa ? 'selected' : ''}>OpenAI 兼容接口(中转站 / 自建)</option><option value="eleven" ${el ? 'selected' : ''}>ElevenLabs (11Labs)</option></select></label>` + (oa
      ? f('oaHost', '接口地址', 'https://xxx/v1 或完整的 /v1/audio/speech') + f('oaKey', '密钥(接口不需要可留空)', 'sk-...', 'pw') + f('oaModel', '模型', 'tts-1 / gpt-4o-mini-tts / 中转站给的模型名') + '<a class="upbtn" data-act="getmodels" data-k="tts">' + ico('arrow-clockwise') + ' 拉取模型列表</a>' + f('oaVoice', 'TA 的默认音色', 'alloy / nova / onyx … 或接口给的音色名') + f('oaUserVoice', '我的音色', '可留空') + '<p class="tip">适用于"兼容 OpenAI 格式"的语音接口:请求发到 接口地址/audio/speech。音色名以接口提供方的说明为准。</p>'
      : el
      ? f('elKey', 'ElevenLabs API Key', '', 'pw') + f('elHost', '接口域名', 'https://api.elevenlabs.io') + f('elModel', '模型', 'eleven_multilingual_v2 / eleven_flash_v2_5 / eleven_v3') + '<a class="upbtn" data-act="getmodels" data-k="tts">拉取模型列表</a>' + f('elVoice', 'TA 的默认音色 voice_id', '点下面的按钮选择,或手动粘贴') + '<a class="upbtn" data-act="elpick" data-k="elVoice">拉取音色并选择(TA 的)</a>' + f('elUserVoice', '我的音色 voice_id', '可留空') + '<a class="upbtn" data-act="elpick" data-k="elUserVoice">拉取音色并选择(我的)</a>'
      : f('ttsHost', '接口域名', 'https://api.minimaxi.com(国际版 https://api.minimax.io)') + f('ttsKey', 'API Key', '', 'pw') + f('ttsGroup', 'GroupId(旧版接口需要,可留空)', '') + f('ttsModel', '模型(可以手填:官方出了新型号,直接填它的名字就能用)', 'speech-02-hd') + '<a class="upbtn" data-act="getmodels" data-k="tts">选择模型</a>' + f('ttsVoice', 'TA 的默认音色 voice_id', 'female-shaonv') + f('ttsUserVoice', '我的音色 voice_id', 'male-qn-qingse'));
    const main = isMain();
    const modeBox = `<div class="mseg"><a data-act="mode" data-m="phone" class="${main ? '' : 'on'}">${ico('device-phone-portrait')} 小手机模式</a><a data-act="mode" data-m="main" class="${main ? 'on' : ''}">${ico('text-bubble-fill')} 正文气泡模式</a></div><p class="mtip">${main
      ? '正文照常写剧情,手机消息以气泡的形式穿插在正文中间。手机里发的消息会写进正文,由正文的 AI 回复;微信聊天不单独调用 API,写好几条后点 ↑ 一起发到正文。'
      : '手机自己向 AI 请求回复,聊天留在手机里,不占正文楼层,也不会掉格式。'}</p>${main
      ? ''
      : tg('autoReply', '发消息后自动让对方回复(关掉后点 ↑ 或"让TA说话"才回)') + tg('sync', '把微信记录同步给主线剧情') + tg('inline', '正文里出现手机内容时,也渲染成气泡')}`;
    const imgRows = `<label>生图服务<select data-set="imgProv"><option value="openai" ${nai || bbi ? '' : 'selected'}>OpenAI 兼容接口</option><option value="nai" ${nai ? 'selected' : ''}>NovelAI (NAI)</option><option value="bbi" ${bbi ? 'selected' : ''}>柏宝绘联动(用柏宝绘的后端和画师串)</option></select></label>` + (bbi
      ? `<p class="tip" style="text-align:left">${!bbiApi() ? '⚠ 没检测到柏宝绘插件。先在酒馆的"扩展"里安装并启用 柏宝绘(ST-BaiBai-Image)或它的二创版(R3),需要带公开接口的新版本;装好后刷新页面。' : bst && bst.configured ? '✓ 已连接柏宝绘:' + esc((bst.backend === 'nai' ? 'NovelAI' : 'ComfyUI') + ' · ' + (bst.model || '')) : '⚠ 已检测到柏宝绘,但它还没配置好:' + esc((bst && bst.reason) || '请到柏宝绘里配置出图后端')}</p>${tg('bbiSave', '生成的图同时存进柏宝绘的图库(关掉则只在小手机里)')}<p class="tip">出图用的是柏宝绘里当前的出图方案:模型、画师串、质量词、负面词、尺寸都在柏宝绘里改,小手机这边不用填 Key。下面"TA 的外貌"留空时,会用柏宝绘角色库里同名角色的外貌。</p>`
      : nai
      ? f('naiKey', 'NovelAI Token(留空 = 使用酒馆里已经保存的 NovelAI 密钥)', 'pst-...', 'pw') + f('naiModel', '模型(可以手填:官方出了新型号,直接填它的名字就能用)', 'nai-diffusion-5-full(V5) / nai-diffusion-4-5-full') + '<a class="upbtn" data-act="getmodels" data-k="img">选择模型</a>' + f('naiSize', '尺寸(宽x高)', '832x1216 竖图 / 1216x832 横图 / 1024x1024 方图') + f('naiSteps', '步数(超过 28 会额外消耗点数)', '28', 'n') + f('naiScale', '提示词相关度(Scale)', '5', 'n') + f('naiSampler', '采样器', 'k_euler_ancestral') + f('naiNeg', '负面提示词(留空用默认)', 'lowres, bad anatomy, bad hands, worst quality …') + f('imgStyle', '固定画风 / 质量词前缀(英文 tag,可选)', 'masterpiece, best quality, very aesthetic') + '<p class="tip">需要 NovelAI 订阅账号。Token 在 NovelAI 网站的 设置 → Account → Get Persistent API Token 里获取;已经在酒馆里连接过 NovelAI 的可以留空。用最新的 V5 模型(nai-diffusion-5-full)时建议在这里填 Token:留空走的是酒馆自带的 NovelAI 接口,酒馆版本旧的话不认新模型。</p>'
      : f('imgUrl', '接口地址', 'https://xxx/v1 或完整的 /v1/images/generations') + f('imgKey', '密钥', 'sk-...', 'pw') + f('imgModel', '模型', 'dall-e-3 / flux / gpt-image-1 …') + '<a class="upbtn" data-act="getmodels" data-k="img">' + ico('arrow-clockwise') + ' 拉取模型列表</a>' + f('imgSize', '尺寸', '1024x1024') + f('imgStyle', '固定画风前缀(英文,可选)', 'photo, iphone snapshot, natural light')) + f('imgMax', '每条帖子最多几张配图(1~9;每张图调用一次生图接口)', '3', 'n') + tg('imgAuto', '自动生成配图(刷新帖子时前 3 条;TA 的手机相册;购物搜索结果前 4 件)') + `<label>TA 的外貌(当前角色卡:${esc(cardName())};画到 TA 的时候带上,NovelAI 写英文 tag)<input data-look value="${esc(taLook())}" placeholder="1boy, short black hair, tall, black suit"></label>` + f('myLook', '我的外貌(画到"我"的时候带上:聊天里的"拍照"、我发帖的 AI 配图、TA 拍到我的照片;NovelAI 写英文 tag)', '1girl, long black hair, brown eyes, white dress');
    const sc = seeCfg(), seeOK = seeReady();
    const iconsRows = `<p class="tip" style="text-align:left">点一个图标可以上传自己的图片,或用 emoji / 文字代替。改完主屏立即生效;TA 的手机里同名的 App(微信、备忘录、相册、查找)也会跟着换。</p><div class="icgrid">${APP_ICONS.map((a) => { const id = a[0], v = cusIcon(id); const inner = v ? (typeof v === 'string' ? `<i class="cus" style="--cu:url('${cssu(v)}')"></i>` : `<i class="cus tx" style="--cb:${cssu(v.b || '#8e8e93')}">${esc(v.t)}</i>`) : a[2] === 'i-xhs' ? `<i class="i-xhs">${a[4]}</i>` : a[2] === 'i-x' ? `<i class="i-x">${G.x}</i>` : a[2] === 'i-cal' ? `<i class="i-cal"><u>周六</u><b>26</b></i>` : `<i class="${a[2]}">${ico(a[3])}</i>`; return `<div class="icopt${v ? ' set' : ''}" data-act="icset" data-id="${id}">${inner}<span>${a[1]}</span></div>`; }).join('')}</div><button data-act="icclr" style="background:#8e8e93;margin-top:14px">全部恢复默认图标</button>`;
    const seeRows = `${tg('seeOn', 'AI 识图:发图片时先让 AI 看图并写下内容描述(TA 据此知道图片里是什么);长按聊天里的图片、相册里看照片也能点"AI 识图"')}<div class="tbox"><b>识图用哪个接口</b><p>不用单独配置:和你聊天用的是同一个 AI 接口和模型 —— 上面的"独立 API"填了接口地址和模型就用它,没填就用酒馆当前的聊天补全 API。你用的模型能看图(如 gpt-4o、gemini-2.5-flash、qwen-vl-max、glm-4v、claude 3.5 以上),识图就能用;不能看图的模型会提示失败,发图时照旧手写描述。</p>${seeOK ? `<p class="ok">✓ 当前:${esc(sc.label)}</p>` : `<p class="warn">⚠ 现在还不能识图:${esc(sc.why || '先在 设置 → AI 接口 里选好模型')}</p>`}</div><p class="tip">每次识图会多调用一次 API(带图片的提问,回复最多 512 字)。识图结果会写进图片消息的描述里:聊天气泡、相册、正文气泡(正文气泡模式)里显示的都是这段描述。</p>`;
    const ck = D.clk, pn = pnow(), p2 = (n) => String(n).padStart(2, '0');
    const clkBox = `<div class="mseg"><a data-act="clkreal" class="${ck ? '' : 'on'}">现实时间</a><a data-act="clkcus" class="${ck ? 'on' : ''}">自定义时间</a></div><p class="mtip">${ck ? '手机上的日期和时间按下面设的来,并且会告诉 AI"现在"是什么时候。' : '手机上的日期和时间和现实一样。剧情不在现在这个时间时,可以改成自定义。'}</p>${ck ? `<label>手机现在的日期和时间<input type="datetime-local" id="clkv" value="${pn.getFullYear()}-${p2(pn.getMonth() + 1)}-${p2(pn.getDate())}T${p2(pn.getHours())}:${p2(pn.getMinutes())}"></label><label class="tg">让时间停在这一刻(关掉则从设定的时间开始照常往前走)<input type="checkbox" id="clkfz" ${ck.fix != null ? 'checked' : ''}><i></i></label><button data-act="clkset" style="background:#007aff">保存</button>` : ''}<p class="tip">只对当前这个聊天生效(每个聊天可以有自己的时间)。状态栏、主屏、日历和消息时间都会跟着变。</p>`;
    const SEC = [
      ['me', 'person-crop-circle-fill #007aff', '个人资料', '昵称、头像、零钱余额', `${f('nick', '我的昵称', '留空则使用酒馆用户名')}<div class="avcur">${av(S.myAvatar || userAvatar(), userName())}<div><b>现在用的头像</b><p>${S.myAvatar ? '你上传的头像' : userAvatar() ? '酒馆头像' : '没找到酒馆头像,先用名字首字'}</p></div>${S.myAvatar ? '<a data-act="avclr">改回酒馆头像</a>' : ''}</div>${f('myAvatar', '我的头像链接', '留空则使用酒馆头像', 'up')}<label>零钱余额<input data-bal type="number" value="${money(D.balance)}"></label>`],
      ['look', 'paintbrush-fill #ff2d55', '外观', '壁纸、聊天背景、挂饰、气泡颜色、手机大小', `${f('wall', '主屏壁纸', '留空使用默认壁纸', 'up')}${f('lockBg', '锁屏壁纸', '留空则和主屏相同', 'up')}${f('chatBg', '聊天背景', '留空为默认', 'up')}${f('pyqCover', '朋友圈封面', '留空为默认', 'up')}${tg('iconGlass', '主屏图标用毛玻璃风格(关掉是彩色图标)')}<h4>主屏图标美化</h4>${iconsRows}${tg('charmOn', '显示手机挂饰')}${f('charm', '挂饰吊坠(emoji 或图片)', '🧸', 'up')}<label>串珠颜色<input type="color" data-set="bead" value="${esc(S.bead)}"></label><label>我的气泡颜色<input type="color" data-set="bubbleColor" value="${esc(S.bubbleColor || '#95ec69')}"></label>${tg('autoDark', '夜间自动切换深色模式(22:00-07:00)')}${tg('lock', '显示锁屏和通知')}${f('zoom', '手机大小(0.5 ~ 1,越小越不挡屏幕)', '1')}`],
      ['time', 'timer #5ac8fa', '日期与时间', '用现实时间,或给这个聊天设一个剧情里的时间', clkBox],
      ['css', 'square-pencil #ff9500', '自定义美化', '用自己的 CSS 改主屏、聊天界面、正文气泡的样子', `${tg('cssOn', '启用自定义美化')}<label>手机界面 CSS(主屏、微信、聊天、各个 App;只影响小手机)<textarea data-set="css" rows="8" spellcheck="false" placeholder="/* 例:把我的聊天气泡改成粉色 */&#10;.msg.me .bb { background: #ffc0cb; }">${esc(S.css || '')}</textarea></label><a class="upbtn" data-act="upcss" data-k="css">${ico('tray-arrow-up-fill')} 上传 CSS 文件(替换上面的内容)</a><label>正文气泡 CSS(正文里穿插的气泡;选择器请以 #chat .mp- 开头,否则会影响到酒馆页面)<textarea data-set="cssInline" rows="5" spellcheck="false" placeholder="#chat .mp-b { border-radius: 18px; }">${esc(S.cssInline || '')}</textarea></label><a class="upbtn" data-act="upcss" data-k="cssInline">${ico('tray-arrow-up-fill')} 上传 CSS 文件(替换上面的内容)</a><button data-act="csstpl" style="background:#007aff">下载模板(带各个页面的选择器说明)</button><button data-act="cssexp" style="background:#34c759">导出我现在的美化(可以分享给别人)</button><button class="danger" data-act="cssclr">清空自定义美化</button><p class="tip">改完点一下输入框外面就生效。美化把界面改坏、点不到设置时:点酒馆助手里的「手机位置重置」按钮,会暂时关闭自定义美化。别人分享的 CSS 请确认来源可信再用。</p>`],
      ['role', 'person-2-fill #af52de', '人设与多人卡', '补充人设、说话风格、多人卡角色名单', `<p class="tip">当前角色:${esc(charName())}</p><label>补充人设 / 说话风格(只对这个角色生效,所有手机功能都会带上)<textarea data-persona rows="4" placeholder="例:说话冷淡简短,从不用表情包;叫我&quot;喂&quot;;不会主动转账;生气时只回句号">${esc(personaExtra())}</textarea></label>${stGroup() ? `<p class="wm2" style="text-align:left;margin:10px 0 0">当前是酒馆群聊,成员自动读取:${esc(cast().join('、'))}。主聊天就是群聊,每个成员也有单独的联系人。</p>` : `<label>多人卡:这张卡里的角色名(用逗号分隔;填 2 个以上,主聊天会变成群聊,每个角色另有单独的联系人)<input data-cast value="${esc(cast().join(','))}" placeholder="例如:沈砚,周屿,林晚"></label>`}`],
      ['auto', 'hand-raised-fill #ff9f0a', '角色自主行为', 'TA 主动找我、来电、发表情包、加好友、偷看手机、写日记', `${tg('autoOn', '允许角色自主行为(总开关:关掉后,下面的不管开没开都不生效)')}<div${S.autoOn === false ? ' style="opacity:.4"' : ''}>${tg('idleOn', '很久没动静时,TA 偶尔主动发微信找我(小手机模式)')}${S.idleOn ? f('idleMin', '多少分钟没动静算"很久"(最少 5)', '30', 'n') : ''}${tg('callIn', 'TA 可以主动给我打电话(小手机模式;可接听或拒绝)')}${tg('stkTa', 'TA 可以发表情包(关掉后 TA 不再发表情包,我自己照常能发)')}${tg('freqOn', '剧情里的角色可以主动加我微信(发好友申请;被我拉黑的人也可能重新申请)')}${tg('peekMe', '允许 TA 偷看我的手机(备忘录、我发过的照片,剧情里 TA 有机会时能看到)')}${tg('diaryOn', '随机让 TA 写日记(偶尔自己写一篇备忘录)')}${tg('listenTalk', '一起听歌时 TA 会对每首歌说句话(每首调用一次 API)')}${tg('remTalk', '提醒事项到点时,TA 也来提醒我')}</div><p class="tip">天气 App 里的"每天主动关心天气"也归这个总开关管。</p>`],
      ['chat', 'chat-bubble-2-fill #34c759', '聊天模式', '小手机模式 / 正文气泡模式、自动回复、聊天总结', `${modeBox}${inlineOn() ? tg('inlineStrong', '每一楼都强调手机格式(旧行为;开了容易每层楼都出气泡)') : ''}${tg('trOn', '外语消息带翻译(AI 写外语消息时顺手附上译文,不额外调用 API。小手机里点气泡右下角的"翻译",正文气泡点一下气泡)')}${S.trOn !== false ? f('trLang', '翻译成什么语言', '留空 = 简体中文') + tg('trApi', '没有自带译文的外语消息(以前的消息、我自己发的)也能点"翻译"(每条调用一次 API)') : ''}${tg('autoSum', '智能总结聊天记录(每20条总结一次,5次后二次总结)')}`],
      ['noti', 'bell-fill #ff3b30', '通知与铃声', '提示音、震动、来电铃声', `${tg('sound', '新消息提示音')}${aud('tone', '消息提示音')}${tg('vib', '新消息和来电时震动(安卓手机浏览器;iPhone 不支持)')}<a class="upbtn" data-act="tonetest" data-k="vib">${ico('waveform')} 试一下震动</a><h4>来电</h4>${aud('ring', '来电铃声(响到接听或挂断)')}`],
      ['ai', 'wand-stars #5856d6', 'AI 接口', '默认跟随酒馆当前 API;也可以单独指定接口', `${tg('api', '允许小手机调用 API(关闭后社交、查找、通话等都不再请求 AI)')}${tg('usePreset', '生成时使用酒馆预设(需要破限时开启)')}${tg('aiStream', '手机请求使用流式(接口只支持流式时开启;遇到 not valid JSON 报错会自动开启)')}<label>自定义提示词 / 破限词(可选;手机的每一次请求都会放在最前面。只想用酒馆预设里的破限,开上面的"使用酒馆预设"就行)<textarea data-set="jb" rows="4" placeholder="留空则不加">${esc(S.jb || '')}</textarea></label>${f('ctxN', '参考主线剧情的楼层数', '', 'n')}${f('histN', '参考微信记录条数', '', 'n')}<h4>独立 API(可选,留空则用酒馆当前 API)</h4>${f('apiUrl', '接口地址', 'https://xxx/v1')}${f('apiKey', '密钥', 'sk-...', 'pw')}${f('apiModel', '模型名', '可手动填写,或点下面的按钮选择')}<a class="upbtn" data-act="getmodels" data-k="api">${ico('arrow-clockwise')} 拉取模型列表</a>`],
      ['soc', 'globe #32ade6', '社交平台', '朋友圈、小红书、微博、X、购物', `${tg('aiPost', '允许 AI 替我发帖(朋友圈 / 小红书 / 微博 / X,会标注"AI 代发")')}${tg('cmtNow', '我发帖/评论后立即获得回复(关掉则等下次刷新时一起回复,省 API)')}${tg('xAdult', 'X 以成人向内容为主(仅限成年角色)')}<label>小红书的自定义提示词(留空用默认;写你想要的内容方向和风格,刷新小红书时生效)<textarea data-set="pXhs" rows="3" placeholder="例:多发校园八卦和探店,语气夸张,少用 emoji">${esc(S.pXhs || '')}</textarea></label><label>微博的自定义提示词(留空用默认)<textarea data-set="pWb" rows="3" placeholder="例:以娱乐圈八卦和超话为主,热搜多一些明星相关">${esc(S.pWb || '')}</textarea></label><label>X 的自定义提示词(留空用默认)<textarea data-set="pX" rows="3" placeholder="例:以游戏圈和同人圈的讨论为主">${esc(S.pX || '')}</textarea></label>${tg('shopAdult', '购物/外卖可以出现成人用品(仅限成年角色)')}`],
      ['img', 'photo-fill #ff9500', '生图', '朋友圈 / X / 小红书配图:OpenAI 兼容接口或 NovelAI', imgRows],
      ['see', 'eye-fill #5856d6', 'AI 识图', '用聊天同一个模型看图:发图时自动识别图片内容;长按图片、相册里也能识图', seeRows],
      ['tts', 'mic-fill #00c7be', '语音', 'MiniMax / ElevenLabs / OpenAI 兼容接口,朗读语音消息', `${tg('ttsOn', '开启语音:点语音消息会朗读')}${tg('ttsAuto', '对方发来语音消息时自动播放')}${ttsRows}${f('ttsSpeed', el ? '语速(0.7~1.2)' : oa ? '语速(0.25~4,1 是正常)' : '语速(0.5~2)', '1', 'n')}<p class="tip">每个联系人可在聊天右上角 ··· 里单独设置音色</p><button data-act="ttstest" style="background:#5e5ce6">试听 TA 的声音</button>`],
      ['other', 'square-grid-2x2-fill #8e8e93', '其他', '表情包线路、音乐接口', `<label>表情包线路(图片裂了就换)<select data-set="cdn">${CDNS.map((c, i) => `<option value="${i}" ${+S.cdn === i ? 'selected' : ''}>线路${i + 1} · ${c.split('/')[2]}</option>`).join('')}</select></label><label>音乐接口(一行一个,按顺序尝试)<textarea data-set="musicApi" rows="4">${esc(S.musicApi.join('\n'))}</textarea></label>`],
      ['data', 'tray-full-fill #636366', '数据与诊断', '多端同步、导入导出、密钥保存位置、清空', `<p class="tip">多端同步:聊天里的手机数据跟着聊天存在酒馆;设置(人设、歌单、表情、音色、各 API 密钥等)也会自动存到酒馆服务器,换设备登录同一个酒馆、刷新页面就能读到。手机位置和大小、阅读里的小说、上传的铃声只留在本机。</p>${tg('keyLocal', 'API 密钥和独立接口地址只存在本机(不同步到酒馆服务器;换设备要重新填)')}<button data-act="stor" style="background:#8e8e93">查看本机存储占用 / 清理</button><button data-act="expd" style="background:#34c759">导出手机数据(本聊天 + 设置)</button><button data-act="impd" style="background:#ff9f0a">导入手机数据</button><p class="tip">导出文件不含各种 API 密钥;导入会覆盖本聊天的手机数据。阅读里的小说存在本机,不随数据导出。</p>
<button data-act="rebuild" style="background:#5e5ce6">从正文重建手机消息(消息丢了、对不上时用)</button><p class="tip">每次保存都会在这台设备的浏览器里留一份备份;酒馆重启导致没存上时,下次打开聊天会自动恢复。换了设备或清了浏览器数据时,可以用上面的按钮按正文重新导入。</p><button data-act="diag" style="background:#007aff">诊断正文气泡(结果可发给作者)</button><button class="danger" data-act="wipe">清空本聊天的手机数据</button>`],
    ];
    // 大类: [id, 图标, 标题, 副标题, 包含的小节 id]; 大类 id 沿用第一个小节的 id
    const GRP = [
      ['me', 'person-crop-circle-fill #007aff', '个人资料', '昵称、头像、零钱余额', ['me']],
      ['look', 'paintbrush-fill #ff2d55', '外观与美化', '壁纸、挂饰、气泡颜色、手机大小、自定义图标与 CSS', ['look', 'css']],
      ['role', 'person-2-fill #af52de', '角色与时间', '补充人设、多人卡名单、剧情里的日期时间', ['role', 'time']],
      ['auto', 'hand-raised-fill #ff9f0a', '角色自主行为', 'TA 主动找我、来电、发表情包、加好友、偷看手机、写日记', ['auto']],
      ['chat', 'chat-bubble-2-fill #34c759', '聊天与通知', '小手机 / 正文气泡模式、自动回复、提示音、来电', ['chat', 'noti']],
      ['ai', 'wand-stars #5856d6', 'AI 接口、生图与语音', '聊天用的 API、生图接口、AI 识图、朗读语音的接口', ['ai', 'img', 'see', 'tts']],
      ['soc', 'globe #32ade6', '社交与其他功能', '朋友圈、小红书、微博、X、购物、表情包线路、音乐接口', ['soc', 'other']],
      ['data', 'tray-full-fill #636366', '数据与诊断', '多端同步、导入导出、密钥保存位置、清空', ['data']],
    ];
    const foot = `<p class="wm2">© ${WM} · 原创脚本,禁止抄袭、盗用与倒卖</p>`;
    const row = (id, ic, t, sub) => `<div class="row srow" data-act="setsec" data-s="${id}"><i style="background:${ic.split(' ')[1]}">${ico(ic.split(' ')[0])}</i><div><b>${t}</b><p>${sub}</p></div><small>›</small></div>`;
    // 和主屏统一: 开着毛玻璃风格时, 设置页也是透出壁纸的磨砂玻璃
    const gls = S.iconGlass !== false ? ' gls' : '';
    if (!o.id) return `<div class="app set${gls}">${nb('设置')}<div class="body"><div class="sgrp">${GRP.map((s) => row(s[0], s[1], s[2], s[3])).join('')}</div><div class="sgrp" style="margin-top:14px">${row('news', 'sparkles #ff9500', '本次更新', 'V' + ver(NEWS[0].v) + ' 更新了什么,以及之前的更新')}${upd ? row('upd', 'arrow-clockwise #ff3b30', '立即更新到 V' + ver(upd.b), '不用刷新页面,点一下就换成新版本') : row('upd', 'arrow-clockwise #8e8e93', '检查更新', '当前 V' + ver(BUILD) + ';有新版本时可以不刷新页面直接更新')}</div>${foot}</div></div>`;
    // 旧的小节 id(css / time / img …)也认: 落到包含它的大类
    const g = GRP.find((x) => x[0] === o.id) || GRP.find((x) => x[4].includes(o.id));
    const secs = g ? g[4].map((id) => SEC.find((s) => s[0] === id)) : SEC;
    return `<div class="app set${gls}">${nb(g ? g[2] : '全部设置')}<div class="body form">${secs.length > 1 ? secs.map((s) => `<h3 class="sh">${s[2]}</h3>${s[4]}`).join('') : secs[0][4]}${foot}</div></div>`;
  };

