  /* ---------- 阅读 / 游戏 ---------- */
  const IDB = { run(mode, f) { return new Promise((res, rej) => { const r = win.indexedDB.open('myphone', 1); r.onupgradeneeded = () => r.result.createObjectStore('books'); r.onerror = () => rej(r.error); r.onsuccess = () => { const tx = r.result.transaction('books', mode); const q = f(tx.objectStore('books')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }; }); } };
  const rtop = () => { const b = view.querySelector('.body'); if (b) b.scrollTop = 0; };
  const pageEnd = (t, pos) => { if (pos + 1100 >= t.length) return t.length; const k = t.indexOf('\n', pos + 600); return k < 0 || k > pos + 1100 ? pos + 900 : k + 1; };
  P.book = () => `<div class="app">${nb('阅读', '<a data-act="addbook">＋</a>')}<div class="body">${S.books.map((b, i) => `<div class="row" data-act="openbook" data-i="${i}"><i class="gi">${ico('book-fill', 'color:#ff9500')}</i><div><b>${esc(b.title)}</b><p>读到 ${b.len ? Math.floor((b.pos / b.len) * 100) : 0}% · ${Math.round(b.len / 1000) / 10} 万字</p></div><small data-act="delbook" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 导入 txt 小说</p>'}</div></div>`;
  P.read = (o) => { const b = S.books[o.i]; return `<div class="app read">${nb(esc(b.title), '<a data-act="toc">☰</a>')}<div class="body">${o.text.slice(b.pos, pageEnd(o.text, b.pos)).split(/\n+/).filter((x) => x.trim()).map((x) => `<p>${esc(x.trim())}</p>`).join('')}</div><div class="rbar"><a data-act="rprev">‹ 上一页</a><a data-act="rshare">分享给TA</a><span>${((b.pos / (b.len || 1)) * 100).toFixed(1)}%</span><a data-act="rnext">下一页 ›</a></div></div>`; };
  P.toc = (o) => `<div class="app">${nb('目录')}<div class="body">${o.list.map((c) => `<div class="row" data-act="tocgo" data-pos="${c.pos}"><div><b>${esc(c.t)}</b></div></div>`).join('') || '<p class="emp">没有识别到章节标题</p>'}</div></div>`;
  const GN = 13, GD = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function gline(b, i, p, dx, dy) { let n = 1, open = 0; const x0 = i % GN, y0 = (i / GN) | 0; for (const s of [1, -1]) { let x = x0 + dx * s, y = y0 + dy * s; while (x >= 0 && y >= 0 && x < GN && y < GN && b[y * GN + x] === p) { n++; x += dx * s; y += dy * s; } if (x >= 0 && y >= 0 && x < GN && y < GN && !b[y * GN + x]) open++; } return [n, open]; }
  const gwin = (b, i, p) => GD.some(([dx, dy]) => gline(b, i, p, dx, dy)[0] >= 5);
  function gscore(b, i, p) { let s = 0; for (const [dx, dy] of GD) { const [n, o] = gline(b, i, p, dx, dy); s += n >= 5 ? 1e6 : n === 4 ? (o === 2 ? 1e5 : o ? 1e4 : 0) : n === 3 ? (o === 2 ? 5e3 : o ? 500 : 0) : n === 2 ? (o === 2 ? 200 : o ? 30 : 0) : o; } return s; }
  function gai(b) { let best = -1, bi = -1; for (let i = 0; i < b.length; i++) { if (b[i]) continue; const s = gscore(b, i, 2) * 1.1 + gscore(b, i, 1) + Math.random(); if (s > best) { best = s; bi = i; } } return bi; }
  P.game = () => `<div class="app">${nb('游戏')}<div class="body"><div class="gcard" data-act="gnew"><b>${ico('circle-grid-3x3-fill', 'color:#1c1c1e')} 五子棋</b><p>和 ${esc(charName())} 下一盘,下完 TA 会在微信里说点什么</p></div><div class="gcard" data-act="todopen"><b>${ico('question-circle-fill', 'color:#ff2d55')} 真心话大冒险</b><p>让 ${esc(charName())} 给你出题</p></div><div class="gcard" data-act="g48new"><b>${ico('number-square-fill', 'color:#ff9500')} 2048</b><p>滑动合并数字,不调用 API</p></div><div class="gcard" data-act="mmnew"><b>${ico('square-grid-2x2-fill', 'color:#34c759')} 翻牌配对</b><p>记住位置,两两配对</p></div><div class="gcard" data-act="rpsopen"><b>${ico('hand-raised-fill', 'color:#007aff')} 猜拳</b><p>和 ${esc(charName())} 石头剪刀布</p></div></div></div>`;
  P.gomoku = (o) => `<div class="app">${nb('五子棋', '<a data-act="gnew" data-re="1">↻</a>')}<div class="body"><p class="gst">${o.over ? (o.over === 1 ? '你赢了 🎉' : o.over === 2 ? esc(charName()) + ' 赢了' : '平局') : '你执黑,轮到你落子'}</p><div class="gob">${o.b.map((v, i) => `<i data-act="gmove" data-i="${i}" class="${v ? 's' + v : ''} ${i === o.last ? 'lt' : ''}"></i>`).join('')}</div></div></div>`;
  P.tod = (o) => `<div class="app">${nb('真心话大冒险')}<div class="body"><div class="todq">${loading === 'tod' ? '出题中…' : esc(o.q || '选一个吧')}</div><div class="tbtn"><a data-act="todgo" data-k="真心话">真心话</a><a data-act="todgo" data-k="大冒险">大冒险</a></div>${o.q ? '<div class="tbtn" style="margin-top:10px"><a data-act="todans" style="background:#07c160">去微信回答 TA</a></div>' : ''}</div></div>`;

  const g48add = (o) => { const e = o.g.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (e.length) o.g[rnd(e)] = Math.random() < 0.9 ? 2 : 4; };
  function g48move(o, dir) {
    const g = o.g, at = (r, k) => (dir === 0 ? r * 4 + k : dir === 2 ? r * 4 + 3 - k : dir === 1 ? k * 4 + r : (3 - k) * 4 + r);
    let mv = false;
    for (let r = 0; r < 4; r++) {
      const ln = []; for (let k = 0; k < 4; k++) { const v = g[at(r, k)]; if (v) ln.push(v); }
      for (let k = 0; k < ln.length - 1; k++) if (ln[k] === ln[k + 1]) { ln[k] *= 2; o.score += ln[k]; ln.splice(k + 1, 1); }
      for (let k = 0; k < 4; k++) { const v = ln[k] || 0; if (g[at(r, k)] !== v) mv = true; g[at(r, k)] = v; }
    }
    if (mv) g48add(o);
    o.over = !g.includes(0) && !g.some((v, i) => (i % 4 < 3 && v === g[i + 1]) || (i < 12 && v === g[i + 4]));
  }
  P.g2048 = (o) => `<div class="app">${nb('2048', '<a data-act="g48new" data-re="1">↻</a>')}<div class="body"><p class="gst">分数 ${o.score}${o.over ? ' · 没有能动的格子了' : ''}</p><div class="g48">${o.g.map((v) => `<i style="${v ? `background:hsl(${(Math.log2(v) * 27 + 15) % 360},72%,${v > 4 ? 58 : 84}%);color:${v > 4 ? '#fff' : '#555'}` : ''}">${v || ''}</i>`).join('')}</div><div class="gpad"><a data-act="g48" data-d="1">↑</a><a data-act="g48" data-d="0">←</a><a data-act="g48" data-d="3">↓</a><a data-act="g48" data-d="2">→</a></div></div></div>`;
  P.gmem = (o) => `<div class="app">${nb('翻牌配对', '<a data-act="mmnew" data-re="1">↻</a>')}<div class="body"><p class="gst">${o.done.filter(Boolean).length === 16 ? `全部配对,用了 ${o.moves} 步 🎉` : `已翻 ${o.moves} 步`}</p><div class="gmm">${o.cards.map((c, i) => `<i data-act="mm" data-i="${i}" class="${o.done[i] ? 'ok' : o.open.includes(i) ? 'on' : ''}">${o.done[i] || o.open.includes(i) ? c : ''}</i>`).join('')}</div></div></div>`;
  P.grps = (o) => { const E = ['✊', '✋', '✌️']; return `<div class="app">${nb('猜拳')}<div class="body"><p class="gst">你 ${o.w} : ${o.l} ${esc(charName())}(平 ${o.t})</p><div class="rpsv">${o.me == null ? '<span>出拳吧</span>' : `<b>${E[o.me]}</b><span>${['平局', '你赢了', esc(charName()) + ' 赢了'][o.r]}</span><b>${E[o.ta]}</b>`}</div><div class="tbtn">${E.map((e, k) => `<a data-act="rps" data-k="${k}" style="background:#fff;font-size:30px">${e}</a>`).join('')}</div></div></div>`; };

  function render() {
    if (!shown || !D) return;
    const o = top();
    const keep = {}; view.querySelectorAll('input[id],textarea[id]').forEach((e) => { keep[e.id] = e.value; });
    const sc = (view.querySelector('.body') || {}).scrollTop || 0, pg = view.dataset.pg;
    view.innerHTML = (locked && S.lock ? P.lock : P[o.p] || P.home)(o) + (sheet ? `<div class="mask" data-act="closesheet"></div><div class="sheet">${sheet}</div>` : '');
    view.dataset.pg = o.p + (o.id || o.cid || o.app || '');
    if (pg === view.dataset.pg) { const ap = view.querySelector('.app'); if (ap) ap.classList.add('na'); }
    Object.keys(keep).forEach((id) => { const e = view.querySelector('#' + id); if (e && !e.value) e.value = keep[id]; });
    const b = view.querySelector('.body');
    if (b) b.scrollTop = o.p === 'chat' || o.p === 'call' || o.p === 'tchat' ? b.scrollHeight : pg === view.dataset.pg ? sc : 0;
    const wp = locked && S.lock && S.lockBg ? S.lockBg : S.wall; $('.scr').style.backgroundImage = wp ? `url("${String(wp).replace(/"/g, '%22')}")` : '';
    const h = pnow().getHours(), autoDark = S.autoDark && (h < 7 || h >= 22);
    $('.scr').classList.toggle('dark', autoDark || o.p === 'home' || o.app === 'x' || o.p === 'player' || o.p === 'call' || (o.p === 'peek' && (!o.k || o.k === 'av' || (o.k === 'album' && o.i != null))) || (o.p === 'set' && S.iconGlass !== false) || (locked && S.lock));
    $('.scr').style.setProperty('--bubble-me', S.bubbleColor || '#95ec69');
    fixImgs(view);
    tick(); badge(); charm();
  }
  // vals = 输入框预填的内容(可选; 比如识图结果, 用户可以改一下再点确定)
  const ask = (title, fields, cb, vals) => { const v = vals || []; sheet = `<h3>${title}</h3>${fields.map((f, i) => `<input id="sf${i}" placeholder="${esc(f)}" value="${esc(v[i] || '')}">`).join('')}<div><a data-act="closesheet">取消</a><a class="ok" data-act="sheetok">确定</a></div>`; askCb = cb; render(); const e = view.querySelector('#sf0'); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (er) { /* */ } } };
  let askCb = null;
  // 列表选择弹层(选模型 / 选音色): list = [{ id, label, sub }]
  let pickCb = null, pickList = [];
  const pick = (title, list, cur, cb) => { pickList = list; pickCb = cb; sheet = `<h3>${title}</h3><input id="pf" placeholder="输入关键字筛选…"><section class="plist">${list.map((x, i) => `<a data-act="pickit" data-i="${i}" class="${x.id === cur ? 'on' : ''}">${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</a>`).join('')}</section><div><a data-act="closesheet">取消</a></div>`; render(); };

