  /* ---------- 查找(定位) ---------- */
  const genLoc = (cid) => withLoad('loc', async () => {
    const c = contact(cid), name = cname(c);
    const j = await aiJSON(`【手机"查找"定位】现在不是写小说。请根据当前剧情和人设,推断「${name}」此时此刻所在的位置和状态。只输出 JSON,不要其他文字:{"place":"地点名称","address":"详细地址","doing":"正在做什么(一句话)","battery":0到100的数字,"distance":"与${userName()}的距离,如 3.2 公里"}`, `${name}现在在哪里?`);
    const l = { place: String(j.place || '未知地点'), address: String(j.address || ''), doing: String(j.doing || ''), battery: parseInt(j.battery, 10) || 80, distance: String(j.distance || ''), ts: Date.now() };
    const o = D.loc[cid] || (D.loc[cid] = { hist: [] });
    if (o.now) o.hist.unshift(o.now);
    o.hist.length = Math.min(o.hist.length, 10);
    o.now = l; saveD();
  });

  /* ---------- 音乐(多个公开 Meting 接口轮流尝试 + 网易云外链兜底) ---------- */
  const M = { list: [], idx: -1, cur: null, srcs: [], si: 0, lrc: [], li: -1, res: [], audio: null };
  const mid = (u) => { const m = String(u || '').match(/[?&]id=(\w+)/); return m ? m[1] : ''; };
  async function mget(u) { const ac = new win.AbortController(); const t = setTimeout(() => ac.abort(), 7000); try { return await win.fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac.signal }); } finally { clearTimeout(t); } }
  async function msearch(kw) {
    for (const api of S.musicApi) {
      try {
        const data = await (await mget(`${api}?server=${S.server}&type=search&id=${encodeURIComponent(kw)}`)).json();
        const list = (Array.isArray(data) ? data : []).map((x) => ({ name: String(x.name || x.title || '未命名'), artist: [].concat(x.artist || x.author || []).join(' / '), id: mid(x.url), server: S.server, url: String(x.url || ''), pic: String(x.pic || ''), lrc: String(x.lrc || '') })).filter((x) => x.id);
        if (list.length) return list;
      } catch (e) { /* 换下一个接口 */ }
    }
    return [];
  }
  function audio() {
    if (M.audio) return M.audio;
    const a = new win.Audio();
    a.preload = 'metadata';
    const nextSrc = () => { M.si++; if (M.si < M.srcs.length) { a.src = M.srcs[M.si]; a.play().catch(() => {}); } else { toast(`「${M.cur ? M.cur.name : ''}」暂时放不了,换一首试试`); } };
    a.addEventListener('error', () => { if (a.getAttribute('src')) nextSrc(); });
    a.addEventListener('loadedmetadata', () => { if (a.duration > 0 && a.duration < 65 && M.si + 1 < M.srcs.length && !M.cur._pv) { M.cur._pv = 1; nextSrc(); } });
    a.addEventListener('ended', () => mplay(M.idx + 1));
    a.addEventListener('timeupdate', mtick);
    ['play', 'pause'].forEach((ev) => a.addEventListener(ev, () => { island(); if (['music', 'player'].includes(top().p)) render(); }));
    M.audio = a;
    return a;
  }
  function mplay(i, list) {
    if (list) M.list = list;
    if (!M.list.length) return;
    M.idx = (i + M.list.length) % M.list.length;
    const t = M.cur = Object.assign({}, M.list[M.idx]);
    const s = [];
    if (t.url) s.push(t.url);
    S.musicApi.forEach((api) => s.push(`${api}?server=${t.server}&type=url&id=${t.id}&br=320`));
    if (t.server === 'netease') s.push(`https://music.163.com/song/media/outer/url?id=${t.id}.mp3`);
    M.srcs = [...new Set(s)]; M.si = 0; M.lrc = []; M.li = -1;
    const a = audio(); a.src = M.srcs[0]; a.play().catch(() => {});
    if (t.lrc) mget(t.lrc).then((r) => r.text()).then((txt) => {
      if (M.cur !== t) return;
      txt.split(/\r?\n/).forEach((l) => { const s2 = l.replace(/\[[^\]]*\]/g, '').trim(); if (!s2) return; [...l.matchAll(/\[(\d+):(\d+)(?:[.:](\d+))?\]/g)].forEach((m) => M.lrc.push({ t: +m[1] * 60 + +m[2] + (m[3] ? parseFloat('0.' + m[3]) : 0), s: s2 })); });
      M.lrc.sort((x, y) => x.t - y.t);
    }).catch(() => {});
    if (M.tog) { const pk = M.tog.pick; M.tog.pick = null; M.tog.songs.push(t.name); M.tog.say = ''; addShared(t, pk != null ? 'ta' : 'me', pk || ''); if (au('listenTalk')) setTimeout(() => { if (M.cur === t && M.tog && !M.tog.say) togTalk(); }, 12000); }
    render(); island();
  }
  function mtick() {
    const a = M.audio; if (!a) return;
    let k = -1; for (let i = 0; i < M.lrc.length; i++) { if (M.lrc[i].t <= a.currentTime + 0.2) k = i; else break; }
    if (top().p !== 'player') { M.li = k; return; }
    const f = $('.pg i'); if (f) f.style.width = (a.duration ? (a.currentTime / a.duration) * 100 : 0) + '%';
    if (k !== M.li) { M.li = k; const el = $('.lyr'); if (el) el.innerHTML = lyrHtml(); }
  }
  const lyrHtml = () => (M.lrc.length ? [-1, 0, 1].map((d) => `<p class="${d ? '' : 'on'}">${esc((M.lrc[M.li + d] || {}).s || '')}</p>`).join('') : '<p>♪ 暂无歌词</p>');
  const isFav = (t) => S.favs.some((f) => f.id === t.id && f.server === t.server);
  /* 一起听: 和 char 一起听歌, TA 会对歌发表感想、也能点歌, 结束后记进微信并同步给剧情 */
  /* 共享歌单: 一起听时放过的歌自动收进来(按角色保存, 换聊天也在), 记下是谁点的、TA 当时说的话 */
  const sharedList = () => { S.shared = S.shared || {}; return S.shared[cardName()] || (S.shared[cardName()] = []); };
  function addShared(t, by, say) {
    if (!t || !t.id) return;
    const l = sharedList(), old = l.find((x) => x.id === t.id && x.server === t.server);
    if (old) { old.n = (old.n || 1) + 1; old.ts = Date.now(); if (say && !old.say) old.say = say; }
    else l.unshift({ name: t.name, artist: t.artist, id: t.id, server: t.server, url: t.url, pic: t.pic, lrc: t.lrc, by: by || 'me', say: say || '', n: 1, ts: Date.now() });
    l.length = Math.min(l.length, 100); saveS();
  }
  const togMin = () => (M.tog ? Math.max(1, Math.round((Date.now() - M.tog.t0) / 60000)) : 0);
  function togStart() {
    M.tog = { t0: Date.now(), songs: [], say: '' };
    if (M.cur) { M.tog.songs.push(M.cur.name); addShared(M.cur, 'me'); }
    push('main', { from: 'sys', type: 'text', text: `${userName()}邀请${charName()}一起听歌${M.cur ? ':《' + M.cur.name + '》' : ''}` });
    render(); if (M.cur && au('listenTalk')) togTalk();
  }
  function togEnd() {
    if (!M.tog) return;
    const songs = [...new Set(M.tog.songs)].slice(-8);
    push('main', { from: 'sys', type: 'text', text: `${userName()}和${charName()}一起听了 ${togMin()} 分钟歌${songs.length ? ':' + songs.map((s) => '《' + s + '》').join('') : ''}` });
    S.sharedMin = S.sharedMin || {}; S.sharedMin[cardName()] = (S.sharedMin[cardName()] || 0) + togMin(); saveS();
    M.tog = null; render();
  }
  async function togTalk() {
    const t = M.cur, o = M.tog; if (!t || !o || o.talking) return;
    o.talking = 1; if (top().p === 'player') render();
    try {
      const ly = (M.lrc[M.li] || {}).s || '';
      const s = await ai(`【一起听歌】现在不是写小说。${userName()}和「${charName()}」正用音乐 App 远程"一起听"(两人戴着同一副耳机的感觉),已经一起听了 ${togMin()} 分钟,现在放的是《${t.name}》- ${t.artist}${ly ? ',正唱到"' + ly + '"' : ''}。请以「${charName()}」的口吻在一起听的聊天框里说一句话(对这首歌、歌词或此刻心情的感想,10~40 字,口语,符合人设)。只输出这句话。`, `《${t.name}》`);
      if (M.tog === o && M.cur === t) { o.say = s.split('\n')[0].replace(/^["“「]|["”」]$/g, ''); addShared(t, 'me', o.say); if (top().p !== 'player') notify(charName() + ': ' + o.say); }
    } catch (e) { toast(e.message || String(e)); }
    o.talking = 0; if (top().p === 'player') render();
  }
  async function togPick() {
    if (!M.tog || M.tog.talking) return;
    M.tog.talking = 1; render();
    try {
      const s = await ai(`【一起听歌·点歌】现在不是写小说。「${charName()}」和${userName()}正在一起听歌,刚听过:${M.tog.songs.slice(-5).join('、') || '(还没有)'}。请以「${charName()}」的品味和此刻心情点一首真实存在的歌。只输出一行:歌名|歌手|一句点这首歌时想说的话`, '点一首歌');
      const [n, a, w] = s.split('\n')[0].split(/[|｜]/).map((x) => (x || '').trim());
      const r = n ? await msearch(n + ' ' + (a || '')) : [];
      if (r.length) { if (M.tog) M.tog.pick = w || ''; mplay(0, r); } else toast(`没搜到 TA 点的《${n || '?'}》`);
      if (M.tog) M.tog.say = w || `想和你听这首:《${n}》`;
    } catch (e) { toast(e.message || String(e)); }
    if (M.tog) M.tog.talking = 0; render();
  }

