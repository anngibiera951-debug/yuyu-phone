  /* ---------- 阅读 / 游戏 ---------- */
  const IDB = { run(mode, f) { return new Promise((res, rej) => { const r = win.indexedDB.open('myphone', 1); r.onupgradeneeded = () => r.result.createObjectStore('books'); r.onerror = () => rej(r.error); r.onsuccess = () => { const tx = r.result.transaction('books', mode); const q = f(tx.objectStore('books')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }; }); } };
  /* ---------- 电子书导入: txt / md / html / epub / docx 都拆成纯文本(epub、docx 是 zip 包, 在浏览器里解压) ---------- */
  function zipRead(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('不是有效的压缩包');
    let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true), map = {};
    for (let k = 0; k < n && p + 46 <= u.length; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new win.TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
      if (!/\/$/.test(name)) map[name] = { method, csize, lo };
      p += 46 + nl + xl + cl;
    }
    const dec = new win.TextDecoder('utf-8');
    const keys = Object.keys(map);
    const read = async (name) => {
      const key = map[name] ? name : keys.find((k) => k.toLowerCase() === String(name || '').toLowerCase());
      const z = key && map[key]; if (!z) return '';
      const ds = z.lo + 30 + dv.getUint16(z.lo + 26, true) + dv.getUint16(z.lo + 28, true), raw = u.subarray(ds, ds + z.csize);
      if (z.method === 0) return dec.decode(raw);
      if (z.method !== 8) throw new Error('压缩包格式不支持');
      if (!win.DecompressionStream) throw new Error('这个浏览器不支持解压 epub / docx,请换新版的 Chrome / Edge / Safari');
      const st = new win.Blob([raw]).stream().pipeThrough(new win.DecompressionStream('deflate-raw'));
      return dec.decode(new Uint8Array(await new win.Response(st).arrayBuffer()));
    };
    read.names = keys; return read;
  }
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', hellip: '…', mdash: '—', ndash: '–', middot: '·', copy: '©', reg: '®', times: '×', bull: '•', emsp: ' ', ensp: ' ', thinsp: ' ', laquo: '«', raquo: '»', deg: '°', yen: '¥' };
  const unent = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]{1,9});/gi, (m, g) => {
    if (g[0] === '#') { const c = g[1] === 'x' || g[1] === 'X' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m; }
    const v = ENT[g.toLowerCase()]; return v === undefined ? m : v;
  });
  function htmlToText(html) {
    let s = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head|svg|nav)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<hr[^>]*>/gi, '\n* * *\n').replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre|table|ul|ol|dd|dt|figcaption|title)>/gi, '\n').replace(/<\/t[dh]>/gi, '\t');
    s = unent(s.replace(/<[^>]*>/g, ''));
    return s.replace(/\r/g, '').replace(/[ \t\u00a0\u3000]+/g, ' ').replace(/ *\n */g, '\n').replace(/\t+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function mdToText(md) {
    const out = [];
    for (const raw of String(md || '').replace(/\r/g, '').split('\n')) {
      let l = raw;
      if (/^\s*(```|~~~)/.test(l)) continue;
      if (/^\s*([-*_]\s*){3,}$/.test(l)) { out.push('————'); continue; }
      l = l.replace(/^ {0,3}#{1,6}\s*/, '').replace(/^ {0,3}>\s?/, '').replace(/^(\s*)[-*+]\s+/, '$1· ').replace(/^\s*\[[ xX]\]\s*/, (m) => (/x/i.test(m) ? '☑ ' : '☐ '));
      l = l.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/\*([^*\n]+)\*/g, '$1').replace(/`([^`]+)`/g, '$1');
      out.push(l);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function epubToText(buf) {
    const read = zipRead(buf), cont = await read('META-INF/container.xml');
    const m = /<rootfile\b[^>]*full-path=["']([^"']+)["']/i.exec(cont);
    const opfPath = m ? unent(m[1]) : (read.names.find((k) => /\.opf$/i.test(k)) || '');
    if (!opfPath) throw new Error('这本 epub 里找不到目录文件');
    const opf = await read(opfPath), dir = opfPath.includes('/') ? opfPath.replace(/[^/]+$/, '') : '';
    const man = {};
    for (const it of opf.matchAll(/<item\b[^>]*>/gi)) { const id = /\bid=["']([^"']+)["']/i.exec(it[0]), href = /\bhref=["']([^"']+)["']/i.exec(it[0]); if (id && href) man[id[1]] = unent(href[1]).split('#')[0]; }
    const order = [];
    for (const it of opf.matchAll(/<itemref\b[^>]*>/gi)) { const idr = /\bidref=["']([^"']+)["']/i.exec(it[0]); if (idr && man[idr[1]]) order.push(man[idr[1]]); }
    if (!order.length) read.names.filter((k) => /\.x?html?$/i.test(k)).forEach((k) => order.push(dir && k.startsWith(dir) ? k.slice(dir.length) : k));
    const join = (a, b) => { if (/^[a-z][a-z0-9+.-]*:/i.test(b)) return b; if (b.startsWith('/')) return b.slice(1); const parts = (a + '/' + b).split('/'), out = []; parts.forEach((x) => { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }); return out.join('/'); };
    const parts = [];
    for (const href of order.slice(0, 600)) { const t = htmlToText(await read(join(dir, href))); if (t) parts.push(t); }
    return parts.join('\n\n');
  }
  async function docxToText(buf) {
    const read = zipRead(buf), xml = await read('word/document.xml');
    if (!xml) throw new Error('这个 docx 里找不到正文');
    let s = xml.replace(/<w:tab\b[^>]*\/>/g, '\t').replace(/<w:br\b[^>]*\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<\/w:tr>/g, '\n').replace(/<\/w:tc>/g, '\t');
    s = unent(s.replace(/<[^>]+>/g, ''));
    return s.replace(/\r/g, '').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function bookText(f) {
    const name = String((f && f.name) || ''), ext = ((name.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase(), buf = await f.arrayBuffer(), title = name.replace(/\.[^.]+$/, '') || '未命名';
    if (ext === 'epub') return { title, text: await epubToText(buf) };
    if (ext === 'docx') return { title, text: await docxToText(buf) };
    let t; try { t = new win.TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new win.TextDecoder('gbk').decode(buf); }
    t = t.replace(/\r/g, '');
    if (/^(?:html?|xhtml)$/.test(ext) || /^\s*<(!doctype|html)/i.test(t)) t = htmlToText(t);
    else if (/^(?:md|markdown)$/.test(ext)) t = mdToText(t);
    return { title, text: t };
  }
  const rtop = () => { const b = view.querySelector('.body'); if (b) b.scrollTop = 0; };
  const pageEnd = (t, pos) => { if (pos + 1100 >= t.length) return t.length; const k = t.indexOf('\n', pos + 600); return k < 0 || k > pos + 1100 ? pos + 900 : k + 1; };
  P.book = () => `<div class="app">${nb('阅读', '<a data-act="addbook">＋</a>')}<div class="body">${S.books.map((b, i) => `<div class="row" data-act="openbook" data-i="${i}"><i class="gi">${ico('book-fill', 'color:#ff9500')}</i><div><b>${esc(b.title)}</b><p>读到 ${b.len ? Math.floor((b.pos / b.len) * 100) : 0}% · ${Math.round(b.len / 1000) / 10} 万字</p></div><small data-act="delbook" data-i="${i}">删除</small></div>`).join('') || '<p class="emp">点右上角 ＋ 导入电子书(txt / md / html / epub / docx)</p>'}</div></div>`;
  P.read = (o) => { const b = S.books[o.i]; return `<div class="app read">${nb(esc(b.title), '<a data-act="toc">☰</a>')}<div class="body">${o.text.slice(b.pos, pageEnd(o.text, b.pos)).split(/\n+/).filter((x) => x.trim()).map((x) => `<p>${esc(x.trim())}</p>`).join('')}</div><div class="rbar"><a data-act="rprev">‹ 上一页</a><a data-act="rshare">分享给TA</a><span>${((b.pos / (b.len || 1)) * 100).toFixed(1)}%</span><a data-act="rnext">下一页 ›</a></div></div>`; };
  P.toc = (o) => `<div class="app">${nb('目录')}<div class="body">${o.list.map((c) => `<div class="row" data-act="tocgo" data-pos="${c.pos}"><div><b>${esc(c.t)}</b></div></div>`).join('') || '<p class="emp">没有识别到章节标题</p>'}</div></div>`;
  const GN = 13, GD = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function gline(b, i, p, dx, dy) { let n = 1, open = 0; const x0 = i % GN, y0 = (i / GN) | 0; for (const s of [1, -1]) { let x = x0 + dx * s, y = y0 + dy * s; while (x >= 0 && y >= 0 && x < GN && y < GN && b[y * GN + x] === p) { n++; x += dx * s; y += dy * s; } if (x >= 0 && y >= 0 && x < GN && y < GN && !b[y * GN + x]) open++; } return [n, open]; }
  const gwin = (b, i, p) => GD.some(([dx, dy]) => gline(b, i, p, dx, dy)[0] >= 5);
  function gscore(b, i, p) { let s = 0; for (const [dx, dy] of GD) { const [n, o] = gline(b, i, p, dx, dy); s += n >= 5 ? 1e6 : n === 4 ? (o === 2 ? 1e5 : o ? 1e4 : 0) : n === 3 ? (o === 2 ? 5e3 : o ? 500 : 0) : n === 2 ? (o === 2 ? 200 : o ? 30 : 0) : o; } return s; }
  function gai(b) { let best = -1, bi = -1; for (let i = 0; i < b.length; i++) { if (b[i]) continue; const s = gscore(b, i, 2) * 1.1 + gscore(b, i, 1) + Math.random(); if (s > best) { best = s; bi = i; } } return bi; }
  P.game = () => `<div class="app">${nb('游戏')}<div class="body"><div class="gcard" data-act="gnew"><b>${ico('circle-grid-3x3-fill', 'color:#1c1c1e')} 五子棋</b><p>和 ${esc(charName())} 下一盘,下完 TA 会在微信里说点什么</p></div><div class="gcard" data-act="todopen"><b>${ico('question-circle-fill', 'color:#ff2d55')} 真心话大冒险</b><p>让 ${esc(charName())} 给你出题</p></div><div class="gcard" data-act="g48new"><b>${ico('number-square-fill', 'color:#ff9500')} 2048</b><p>滑动合并数字,不调用 API</p></div><div class="gcard" data-act="mmnew"><b>${ico('square-grid-2x2-fill', 'color:#34c759')} 翻牌配对</b><p>记住位置,两两配对</p></div><div class="gcard" data-act="rpsopen"><b>${ico('hand-raised-fill', 'color:#007aff')} 猜拳</b><p>和 ${esc(charName())} 石头剪刀布</p></div><div class="gcard" data-act="tetopen"><b>${ico('circle-grid-hex-fill', 'color:#5e5ce6')} 俄罗斯方块</b><p>消行得分,越玩越快;滑动或按键都行,不调用 API</p></div><div class="gcard" data-act="snopen"><b>${ico('arrow-2-circlepath', 'color:#34c759')} 贪吃蛇</b><p>吃果子变长,别撞墙也别咬到自己</p></div><div class="gcard" data-act="mnopen"><b>${ico('flame-fill', 'color:#ff3b30')} 扫雷</b><p>8×8 共 10 颗雷,挖开所有安全格;可以插旗</p></div></div></div>`;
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

  /* ---------- 俄罗斯方块 / 贪吃蛇 / 扫雷: 不调用 API, 画在 canvas / 格子上; 键盘、屏幕按键、滑动都能玩 ---------- */
  const TET = { I: [[1, 1, 1, 1]], O: [[1, 1], [1, 1]], T: [[0, 1, 0], [1, 1, 1]], S: [[0, 1, 1], [1, 1, 0]], Z: [[1, 1, 0], [0, 1, 1]], J: [[1, 0, 0], [1, 1, 1]], L: [[0, 0, 1], [1, 1, 1]] };
  const TET_C = { I: '#32ade6', O: '#ffd60a', T: '#bf5af2', S: '#30d158', Z: '#ff453a', J: '#5e5ce6', L: '#ff9f0a' };
  const TET_W = 10, TET_H = 20, TET_S = 22;   // 10×20 格, 每格 22px(canvas 230×460)
  const rotM = (m) => m[0].map((_, i) => m.map((r) => r[i]).reverse());
  const tetHit = (o, m, x, y) => m.some((row, j) => row.some((v, i) => { if (!v) return false; const X = x + i, Y = y + j; return X < 0 || X >= TET_W || Y >= TET_H || (Y >= 0 && !!o.b[Y * TET_W + X]); }));
  function tetSpawn(o) {
    const k = o.next || rnd(Object.keys(TET)), m = TET[k].map((r) => r.slice());
    o.cur = { k, m, x: Math.floor((TET_W - m[0].length) / 2), y: 0 }; o.next = rnd(Object.keys(TET));
    if (tetHit(o, o.cur.m, o.cur.x, o.cur.y)) { o.over = 1; o.paused = 1; }
  }
  function tetFix(o) {
    o.cur.m.forEach((row, j) => row.forEach((v, i) => { if (v && o.cur.y + j >= 0) o.b[(o.cur.y + j) * TET_W + o.cur.x + i] = o.cur.k; }));
    let n = 0;
    for (let y = TET_H - 1; y >= 0; y--) if (o.b.slice(y * TET_W, y * TET_W + TET_W).every(Boolean)) { o.b.splice(y * TET_W, TET_W); o.b.unshift(...new Array(TET_W).fill(0)); n++; y++; }
    if (n) { o.lines += n; o.score += Math.floor([0, 100, 300, 500, 800][n] * (1 + (o.lv - 1) * 0.5)); o.lv = 1 + Math.floor(o.lines / 10); o.drop = Math.max(90, 650 - (o.lv - 1) * 55); }
    tetSpawn(o);
  }
  function tetKey(o, k) {
    if (o.over) return;
    if (k === 'pause') { o.paused = !o.paused; o.t = 0; return tetDraw(o); }
    if (o.paused) { o.paused = 0; o.t = 0; }
    const c = o.cur;
    if (k === 'left') { if (!tetHit(o, c.m, c.x - 1, c.y)) c.x--; }
    else if (k === 'right') { if (!tetHit(o, c.m, c.x + 1, c.y)) c.x++; }
    else if (k === 'down') { if (!tetHit(o, c.m, c.x, c.y + 1)) { c.y++; o.score += 1; } else tetFix(o); o.t = 0; }
    else if (k === 'rot') { const m = rotM(c.m), dx = [0, -1, 1, -2, 2].find((d) => !tetHit(o, m, c.x + d, c.y)); if (dx != null) { c.m = m; c.x += dx; } }
    else if (k === 'drop') { while (!tetHit(o, c.m, c.x, c.y + 1)) { c.y++; o.score += 2; } tetFix(o); o.t = 0; }
    if (o.over) { o.paused = 1; o.t = 0; }
    tetDraw(o);
  }
  function tetDraw(o) {
    const cv = o.cv, g = cv && cv.getContext && cv.getContext('2d'); if (!g) return;
    const W = cv.width, H = cv.height, bx = (W - TET_W * TET_S) / 2, by = (H - TET_H * TET_S) / 2;
    g.clearRect(0, 0, W, H); g.fillStyle = '#151518'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.055)'; g.lineWidth = 1;
    for (let x = 1; x < TET_W; x++) { g.beginPath(); g.moveTo(bx + x * TET_S, by); g.lineTo(bx + x * TET_S, by + TET_H * TET_S); g.stroke(); }
    for (let y = 1; y < TET_H; y++) { g.beginPath(); g.moveTo(bx, by + y * TET_S); g.lineTo(bx + TET_W * TET_S, by + y * TET_S); g.stroke(); }
    const blk = (x, y, col, a) => { const px = bx + x * TET_S, py = by + y * TET_S; g.globalAlpha = a == null ? 1 : a; g.fillStyle = col; const x0 = px + 1, y0 = py + 1, w = TET_S - 2, h = TET_S - 2; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, w, h, 4); else g.rect(x0, y0, w, h); g.fill(); g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x0 + 2, y0 + 2, w - 4, 3); };
    for (let i = 0; i < o.b.length; i++) if (o.b[i]) blk(i % TET_W, (i / TET_W) | 0, TET_C[o.b[i]] || '#fff');
    if (o.cur && !o.over) {
      const c = o.cur; let gy = c.y; while (!tetHit(o, c.m, c.x, gy + 1)) gy++;
      c.m.forEach((row, j) => row.forEach((v, i) => { if (v && gy > c.y) blk(c.x + i, gy + j, TET_C[c.k], 0.22); }));
      c.m.forEach((row, j) => row.forEach((v, i) => { if (v && c.y + j >= 0) blk(c.x + i, c.y + j, TET_C[c.k]); }));
    }
    if (o.over || o.paused) {
      g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = '#fff';
      g.font = '700 22px -apple-system,"PingFang SC",sans-serif'; g.fillText(o.over ? '游戏结束' : '已暂停', W / 2, H / 2 - 10);
      g.font = '500 14px -apple-system,"PingFang SC",sans-serif'; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillText(o.over ? `分数 ${o.score} · 点右上角 ↻ 再来一局` : '再点"暂停"继续', W / 2, H / 2 + 18);
    }
    const s = view.querySelector('.gscore'); if (s) s.textContent = `分数 ${o.score} · 消行 ${o.lines} · 等级 ${o.lv || 1}`;
  }
  function tetAttach(o) {
    const cv = view.querySelector('#tetcv'); if (!cv) return;
    if (o.cv === cv && o.iv) { tetDraw(o); return; }
    if (o.iv) clearInterval(o.iv);
    o.cv = cv; o.t = 0; o.last = Date.now();
    try { cv.focus({ preventScroll: true }); } catch (e) { /* */ }
    o.iv = win.setInterval(() => {
      if (!cv.isConnected) { clearInterval(o.iv); o.iv = 0; return; }
      if (o.paused || o.over) return;
      const now = Date.now(); o.t += Math.min(250, now - o.last); o.last = now;
      if (o.t >= (o.drop || 650)) { o.t = 0; const c = o.cur; if (!tetHit(o, c.m, c.x, c.y + 1)) c.y++; else tetFix(o); if (o.over) o.paused = 1; tetDraw(o); }
    }, 50);
    let sx = 0, sy = 0;
    cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    cv.addEventListener('pointerup', (e) => {
      if (o.over) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) tetKey(o, o.paused ? 'pause' : 'rot');
      else if (Math.abs(dx) > Math.abs(dy)) tetKey(o, dx > 0 ? 'right' : 'left'); else tetKey(o, dy > 0 ? 'down' : 'drop');
    });
    tetDraw(o);
  }
  P.tet = (o) => `<div class="app gpage">${nb('俄罗斯方块', '<a data-act="tetnew" data-re="1">↻</a>')}<div class="body"><p class="gst gscore">分数 0</p><div class="gcvwrap"><canvas id="tetcv" width="230" height="460" tabindex="0" aria-label="俄罗斯方块"></canvas></div><div class="gpad tetpad"><a data-act="tetkey" data-k="left">◀</a><a data-act="tetkey" data-k="rot">⟳</a><a data-act="tetkey" data-k="right">▶</a><a data-act="tetkey" data-k="down">▼</a><a data-act="tetkey" data-k="drop">⤓</a></div><p class="tip">键盘 ← → ↓ 移动,↑ 旋转,空格 速降,P 暂停;也可以在方块上滑动</p></div></div>`;

  const SN_N = 18, SN_S = 19;   // 18×18 格, 每格 19px(canvas 342×342)
  function snNew(o) { o.sn = [[8, 9], [7, 9], [6, 9]]; o.dir = [1, 0]; o.nd = [1, 0]; o.score = 0; o.over = 0; o.paused = 0; o.speed = 170; snFood(o); }
  function snFood(o) { const free = []; for (let y = 0; y < SN_N; y++) for (let x = 0; x < SN_N; x++) if (!o.sn.some(([a, b]) => a === x && b === y)) free.push([x, y]); o.food = free.length ? rnd(free) : null; }
  function snStep(o) {
    if (o.paused || o.over) return;
    const d = o.nd, h = o.sn[0], nx = h[0] + d[0], ny = h[1] + d[1];
    o.dir = d;
    const eat = o.food && nx === o.food[0] && ny === o.food[1], body = eat ? o.sn : o.sn.slice(0, -1);
    if (nx < 0 || ny < 0 || nx >= SN_N || ny >= SN_N || body.some(([a, b]) => a === nx && b === ny)) { o.over = 1; snDraw(o); return; }
    o.sn.unshift([nx, ny]); if (eat) { o.score += 10; o.speed = Math.max(75, 170 - o.score * 0.8); snFood(o); } else o.sn.pop();
    snDraw(o);
  }
  function snKey(o, k) {
    if (o.over) return;
    const d = o.dir;
    if (k === 'pause') { o.paused = !o.paused; snDraw(o); return; }
    if (o.paused) { o.paused = 0; }
    const nd = k === 'up' ? [0, -1] : k === 'down' ? [0, 1] : k === 'left' ? [-1, 0] : k === 'right' ? [1, 0] : null;
    if (nd && !(o.sn.length > 1 && nd[0] === -d[0] && nd[1] === -d[1])) o.nd = nd;
    if (nd) o.dir = nd;   // 立即转向(下一步也按新方向走)
    snDraw(o);
  }
  function snDraw(o) {
    const cv = o.cv, g = cv && cv.getContext && cv.getContext('2d'); if (!g) return;
    const W = cv.width, H = cv.height, bx = 4, by = 4;
    g.clearRect(0, 0, W, H); g.fillStyle = '#151518'; g.fillRect(0, 0, W, H);
    const cell = (x, y, col, a, r) => { g.globalAlpha = a == null ? 1 : a; g.fillStyle = col; const x0 = bx + x * SN_S + 1, y0 = by + y * SN_S + 1, s = SN_S - 2; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, s, s, r == null ? 5 : r); else g.rect(x0, y0, s, s); g.fill(); g.globalAlpha = 1; };
    if (o.food) { cell(o.food[0], o.food[1], '#ff453a', 1, 9); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(bx + o.food[0] * SN_S + 7, by + o.food[1] * SN_S + 7, 2, 0, 7); g.fill(); }
    o.sn.forEach(([x, y], i) => cell(x, y, i === 0 ? '#30d158' : `hsl(${135 + Math.min(30, i * 1.2)},62%,${Math.max(38, 54 - i * 0.7)}%)`, 1, i === 0 ? 7 : 5));
    if (o.over || o.paused) {
      g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.fillStyle = '#fff';
      g.font = '700 24px -apple-system,"PingFang SC",sans-serif'; g.fillText(o.over ? '游戏结束' : '已暂停', W / 2, H / 2 - 8);
      g.font = '500 15px -apple-system,"PingFang SC",sans-serif'; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillText(o.over ? `得分 ${o.score} · 点右上角 ↻ 再来一局` : '点方向键继续', W / 2, H / 2 + 22);
    }
    const s = view.querySelector('.gscore'); if (s) s.textContent = `得分 ${o.score} · 长度 ${o.sn.length}`;
  }
  function snAttach(o) {
    const cv = view.querySelector('#sncv'); if (!cv) return;
    if (o.cv === cv && o.iv) { snDraw(o); return; }
    if (o.iv) clearInterval(o.iv);
    o.cv = cv; o.t = 0; o.last = Date.now();
    try { cv.focus({ preventScroll: true }); } catch (e) { /* */ }
    o.iv = win.setInterval(() => {
      if (!cv.isConnected) { clearInterval(o.iv); o.iv = 0; return; }
      if (o.paused || o.over) return;
      const now = Date.now(); o.t += Math.min(250, now - o.last); o.last = now;
      if (o.t >= o.speed) { o.t = 0; snStep(o); }
    }, 40);
    let sx = 0, sy = 0;
    cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
    cv.addEventListener('pointerup', (e) => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return; snKey(o, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); });
    snDraw(o);
  }
  P.snake = (o) => `<div class="app gpage">${nb('贪吃蛇', '<a data-act="snnew" data-re="1">↻</a>')}<div class="body"><p class="gst gscore">得分 0</p><div class="gcvwrap"><canvas id="sncv" width="350" height="350" tabindex="0" aria-label="贪吃蛇"></canvas></div><div class="gpad dpad"><a data-act="snkey" data-k="up" style="grid-column:2">▲</a><a data-act="snkey" data-k="left">◀</a><a data-act="snkey" data-k="pause">Ⅱ</a><a data-act="snkey" data-k="right">▶</a><a data-act="snkey" data-k="down" style="grid-column:2">▼</a></div><p class="tip">键盘方向键也能玩;在棋盘上滑动转向</p></div></div>`;

  const MN_N = 8, MN_M = 10;   // 8×8 格, 10 颗雷
  function mnNew(o) { o.n = MN_N; o.cells = new Array(MN_N * MN_N).fill(0).map(() => ({ m: 0, o: 0, f: 0, n: 0 })); o.start = 0; o.over = 0; o.flag = 0; }
  function mnPlace(o, i) {
    const x0 = i % MN_N, y0 = (i / MN_N) | 0, ban = new Set([i]);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = x0 + dx, y = y0 + dy; if (x >= 0 && y >= 0 && x < MN_N && y < MN_N) ban.add(y * MN_N + x); }
    const pool = o.cells.map((_, k) => k).filter((k) => !ban.has(k));
    for (let n = 0; n < MN_M && pool.length; n++) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; o.cells[k].m = 1; }
    o.cells.forEach((c, k) => { if (c.m) { c.n = 0; return; } let n = 0; const x = k % MN_N, y = (k / MN_N) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < MN_N && Y < MN_N && o.cells[Y * MN_N + X].m) n++; } c.n = n; });
  }
  function mnOpen(o, i) {
    if (o.over) return; const c0 = o.cells[i]; if (!c0 || c0.o || c0.f) return;
    if (!o.start) { mnPlace(o, i); o.start = 1; }
    if (c0.m) { o.over = -1; o.cells.forEach((c) => { if (c.m) c.o = 1; }); return; }
    const st = [i]; c0.o = 1;
    while (st.length) { const k = st.pop(), x = k % MN_N, y = (k / MN_N) | 0; if (o.cells[k].n) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < MN_N && Y < MN_N) { const j = Y * MN_N + X, c = o.cells[j]; if (!c.o && !c.m && !c.f) { c.o = 1; if (!c.n) st.push(j); } } } }
    if (o.cells.every((c) => c.o || c.m || c.f)) { o.over = 1; o.cells.forEach((c) => { if (c.m) c.f = 1; }); }
  }
  P.mine = (o) => {
    const flags = o.cells.filter((c) => c.f || (c.o && c.m)).length;
    return `<div class="app gpage">${nb('扫雷', '<a data-act="mnnew" data-re="1">↻</a>')}<div class="body"><p class="gst">${o.over === 1 ? '全部排完 🎉' : o.over === -1 ? '踩到雷了 💣' : `剩 ${Math.max(0, MN_M - flags)} 颗雷`}${o.over ? '' : ' · ' + (o.flag ? '点格子插旗 🚩' : '点格子挖开 ⛏')}</p><div class="mng">${o.cells.map((c, i) => `<i data-act="mncell" data-i="${i}" class="${c.o ? (c.m && o.over === -1 ? 'op mine' : 'op' + (c.n ? ' n' + c.n : '')) : c.f ? 'flag' : ''}">${c.o ? (c.m ? '💣' : c.n || '') : c.f ? '🚩' : ''}</i>`).join('')}</div><div class="tbtn" style="margin:0 18px 14px"><a data-act="mnflagmode" style="background:${o.flag ? '#ff9500' : '#8e8e93'}">${o.flag ? '🚩 插旗模式(再点切回挖开)' : '⛏ 挖开模式(点这里切换插旗)'}</a></div><p class="tip">第一次点开的那格一定是安全的。电脑上右键也能直接插旗。</p></div></div>`;
  };
  // 每次 render 后: 当前是这几个 canvas 游戏就把画面接上(状态存在 nav 里的页面对象上, 重新渲染不丢)
  function gHook(o) {
    if (!o) return;
    if (o.p === 'tet') tetAttach(o); else if (o.p === 'snake') snAttach(o);
  }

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
    try { gHook(o); } catch (e) { /* */ }
  }
  // vals = 输入框预填的内容(可选; 比如识图结果, 用户可以改一下再点确定)
  const ask = (title, fields, cb, vals) => { const v = vals || []; sheet = `<h3>${title}</h3>${fields.map((f, i) => `<input id="sf${i}" placeholder="${esc(f)}" value="${esc(v[i] || '')}">`).join('')}<div><a data-act="closesheet">取消</a><a class="ok" data-act="sheetok">确定</a></div>`; askCb = cb; render(); const e = view.querySelector('#sf0'); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (er) { /* */ } } };
  let askCb = null;
  // 列表选择弹层(选模型 / 选音色): list = [{ id, label, sub }]
  let pickCb = null, pickList = [];
  const pick = (title, list, cur, cb) => { pickList = list; pickCb = cb; sheet = `<h3>${title}</h3><input id="pf" placeholder="输入关键字筛选…"><section class="plist">${list.map((x, i) => `<a data-act="pickit" data-i="${i}" class="${x.id === cur ? 'on' : ''}">${esc(x.label)}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</a>`).join('')}</section><div><a data-act="closesheet">取消</a></div>`; render(); };

