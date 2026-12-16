  /* ---------- 社交平台 ---------- */
  const SOC = {
    xhs: { name: '小红书', style: '种草/日常分享/吐槽/八卦吃瓜,标题党,多用 emoji 和话题标签,语气活泼', n: 6 },
    weibo: { name: '微博', style: '微博:明星八卦、社会热点、吃瓜爆料、追星超话、营销号搬运、路人吐槽和玩梗,网感强,话题写成 #话题#', n: 6 },
    x: { name: 'X', style: 'X(推特)推文,简短随性,正文用英文写,带 #hashtag', n: 7 },
    pyq: { name: '朋友圈', style: '微信朋友圈:发布者只能是主角本人以及双方认识的熟人,author 用真实名字或备注名而不是网名;内容是生活动态、照片配文;点赞和评论的也都是熟人', n: 5 },
  };
  const feed = (app) => D.feeds[app] || (D.feeds[app] = { posts: [] });
  const pKey = (app) => ({ x: 'pX', xhs: 'pXhs', weibo: 'pWb' })[app];   // 各平台的自定义提示词存在哪个设置里
  const heatS = (n) => (n >= 1e4 ? (n / 1e4).toFixed(n >= 1e6 ? 0 : 1) + '万' : String(n || 0));
  const inTopic = (p, t) => p.topic === t || (p.tags || []).some((x) => String(x).replace(/#/g, '') === t);
  const normCmt = (c) => ({ user: String(c.user || '网友'), text: String(c.text || ''), zh: String(c.zh || ''), to: String(c.to || '') });
  /* 帖子配图: 一条帖子可以有多张。pics = 每张的中文描述, prm = 每张的英文生图提示词, urls = 已生成的图片地址(和 pics 按位置对应, 没生成的是空串)。
     pic / img / imgUrl 是第一张, 给只认单张图的旧代码和旧数据用 */
  const imgMaxN = () => Math.max(1, Math.min(9, Math.round(+S.imgMax) || 3));
  const strList = (v, one) => (Array.isArray(v) ? v : one ? [one] : []).map((x) => String(x || '').trim()).filter(Boolean).slice(0, imgMaxN());
  const postPics = (p) => strList(p.pics, p.pic);
  const postPrm = (p) => strList(Array.isArray(p.imgs) ? p.imgs : p.prm, p.img);
  const pUrls = (p) => (Array.isArray(p.urls) && p.urls.some(Boolean) ? p.urls : p.imgUrl ? [p.imgUrl] : []);
  const pSlots = (p) => Math.max((p.pics || []).length, pUrls(p).length, p.pic || (imgOn() && p.img) ? 1 : 0);
  const findPost = (id) => feed(top().app || 'pyq').posts.concat(...Object.values(D.cmoms || {})).find((x) => x.id === id);
  const normPost = (p) => ({ id: uid(), author: String(p.author || '匿名'), title: String(p.title || ''), content: String(p.content || p.text || ''), tags: Array.isArray(p.tags) ? p.tags.map(String).slice(0, 5) : [], emoji: String(p.emoji || '').slice(0, 4), likes: parseInt(p.likes, 10) || Math.floor(Math.random() * 900), likers: Array.isArray(p.likers) ? p.likers.map(String).slice(0, 12) : [], pics: postPics(p), prm: postPrm(p), pic: postPics(p)[0] || '', img: postPrm(p)[0] || '', imgUrl: String(p.imgUrl || ''), comments: (Array.isArray(p.comments) ? p.comments : []).map(normCmt).filter((c) => c.text), zh: String(p.zh || ''), ts: Date.now() });
  /* 平台上已有内容的摘要(从旧到新), 生成新帖子/评论时带上: 让发帖和评论的人"记得"之前发生过什么 */
  const feedMemo = (app, n, list) => {
    const ps = (list || feed(app).posts).slice(0, n || 8); if (!ps.length) return '';
    return ps.slice().reverse().map((p) => `- ${p.author}${p.mine ? `(${userName()}本人)` : ''}: ${(p.title ? '【' + p.title + '】' : '') + String(p.content || '').slice(0, 90)}${(p.comments || []).length ? '\n' + p.comments.slice(-4).map((c) => `    ${c.user}${c.to ? ' 回复 ' + c.to : ''}: ${String(c.text || '').slice(0, 50)}`).join('\n') : ''}`).join('\n');
  };
  const memoHint = (app, memo) => (memo ? `\n「${SOC[app].name}」上已经有的内容(从旧到新;这些都是已经发生过的事,当事人都记得):\n${memo}\n新内容要接着这些往下发展:同一个人的口吻、近况和之前保持一致,可以提到或延续之前帖子和评论里的事;不要重复已经发过的内容。` : '');
  /* 用户的赞和评论只能由用户自己点/写: AI 生成的内容里凡是署名是用户的点赞、评论一律去掉(和"允许 AI 替我发帖"无关) */
  const noMe = (p) => { p.likers = (p.likers || []).filter((n) => !isMe(n)); p.comments = (p.comments || []).filter((c) => c.me || !isMe(c.user)); return p; };
  const noMeHint = () => `不要替${userName()}点赞或评论:点赞名单和评论人里都不能出现${userName()}。`;
  // 用户发的帖子 / 用户的评论: 先挂起(wait), 下次刷新该平台时一并让 AI 回应
  const pendingOf = (f) => f.posts.filter((p) => p.wait || p.comments.some((c) => c.me && c.wait));
  let loading = '';
  async function withLoad(key, f) { if (loading) return; loading = key; render(); try { await f(); } catch (e) { if (e !== CANCEL) toast(e.message || String(e)); } loading = ''; render(); }
  const adultX = () => '这里的 X 以成人向内容为主(七成以上):福利姬/约拍账号、深夜发言、擦边自拍配文、性话题吐槽、评论区调情和开黄腔,可以直白。硬性要求:涉及的所有人物都必须是成年人,不得涉及未成年人或在校学生,设定里未成年的角色不得出现在这类帖子里';
  // topic: 只有微博用 —— 点开一条热搜时, 生成这个词条下面的讨论
  const genFeed = (app, topic) => withLoad(app, async () => {
    const s = SOC[app], f = feed(app), pend = pendingOf(f).slice(0, 6), dref = D;
    const canImg = imgOn();
    const pendTxt = pend.map((p, i) => `#${i + 1} 作者:${p.author}${p.mine ? `(就是${userName()}本人)` : ''}\n正文:${p.content}\n已有评论:\n${p.comments.slice(-8).map((c) => `${c.user}${c.to ? ' 回复 ' + c.to : ''}: ${c.text}`).join('\n') || '(无)'}`).join('\n\n');
    const sys = `【社交平台模拟】现在不是写小说。请根据当前世界观、人设与剧情进展,生成「${s.name}」上 ${topic ? 5 : s.n} 条新帖子。${topic ? `这些帖子全部是在讨论微博热搜词条「#${topic}#」的(当事人、营销号、吃瓜路人、粉丝等,态度各不相同),每条的 tags 里都带上这个词条。` : ''}发帖人可以是「${charName()}」(${app === 'pyq' ? '用本名' : '用符合其性格的网名'})、剧情中的其他角色或路人;风格:${String(S[pKey(app)] || '').trim() ? String(S[pKey(app)]).trim() + '。' + ADULT : s.style}${app === 'x' && S.xAdult ? ';' + adultX() : ''}。内容应与剧情世界相关,可以有人讨论最近发生的事。${memoHint(app, feedMemo(app, 8))}
${noMeHint()}
${S.aiPost ? `其中可以有 0~1 条是${userName()}本人发的(author 写"${userName()}",内容符合${userName()}的人设和最近经历)。` : `不要替${userName()}发帖,author 不能是${userName()}。`}
${pend.length ? `另外,下面这些帖子里有${userName()}发的帖子或评论还没人回应,请在 replies 里给每个编号生成 2~4 条新评论或回复(回复${userName()}的评论时 to 写"${userName()}";「${charName()}」如果按人设会看到并在意,可以来${app === 'pyq' ? '点赞或' : ''}评论):\n${pendTxt}\n` : ''}只输出 JSON,不要任何其他文字。格式:{"posts":[帖子],"replies":[{"no":编号,${app === 'pyq' ? '"likers":["新来点赞的熟人名字"],' : ''}"comments":[评论]}]${app === 'weibo' && !topic ? ',"hot":[热搜]' : ''}}
${app === 'weibo' && !topic ? '热搜 = {"title":"词条(不带#号,15字以内)","heat":热度数字(几十万到几千万),"tag":"爆、沸、热、新 之一,或空字符串"},一共 10 条,按热度从高到低。这是这个世界里此刻的微博热搜榜:娱乐八卦、社会新闻、生活话题混着来;其中 1~3 条和最近的剧情或剧情里的人物有关(他们不是公众人物时,写成路人视角的同城、校园或行业话题),posts 里也要有帖子在聊榜上的词条\n' : ''}帖子 = {"author":"${app === 'pyq' ? '名字' : '网名'}","title":"标题${app === 'xhs' ? '' : '(可为空字符串)'}","content":"正文","tags":["话题"],"emoji":"一个代表配图的emoji","pics":["每张配图画面的中文描述"]${canImg ? ',"imgs":["和 pics 一一对应的英文生图提示词(单张照片的画面、人物外貌、构图、光线${lookHint()})"]' : ''},"likes":数字${app === 'pyq' ? ',"likers":["点赞的熟人名字"]' : ''},"comments":[评论](2~4条)}
配图 pics:像真人发${s.name}那样,一条帖子 0~${imgMaxN()} 张,多数 1~3 张,纯文字的帖子写空数组 [];多张时是同一件事的几张不同照片(不同角度、不同对象、细节特写);数组里每个元素只描述一张独立的照片,不要把几张写进同一个元素,也不要写成拼图、九宫格
评论 = {"user":"${app === 'pyq' ? '名字' : '网名'}","text":"内容","to":"被回复的人,可省略"${app === 'x' ? ',"zh":"中文翻译"' : ''}}${app === 'x' ? '\nX 的帖子和评论正文用英文写,帖子也多加一个字段 "zh":"中文翻译"' : ''}`;
    const j = await aiJSON(sys, `请生成${s.name}的最新内容。`);
    if (D !== dref) return;
    let posts = (Array.isArray(j) ? j : j.posts || []).map(normPost).map(noMe).filter((p) => p.content || p.title);
    // 一批里排在前面的算更新的(朋友圈新的在上、先发的在下)
    { const t0 = Date.now(); posts.forEach((p, i) => { p.ts = t0 - i; }); }
    if (topic) posts.forEach((p) => { p.topic = topic; if (!inTopic({ tags: p.tags }, topic)) p.tags.unshift(topic); });
    if (app === 'weibo' && !topic && Array.isArray(j.hot) && j.hot.length) {
      const list = j.hot.map((h) => ({ title: String((h && h.title) || (typeof h === 'string' ? h : '')).replace(/#/g, '').trim().slice(0, 24), heat: Math.max(0, parseInt(h && h.heat, 10) || 0), tag: String((h && h.tag) || '').trim().slice(0, 1) })).filter((h) => h.title).slice(0, 10);
      if (list.length) f.hot = { ts: Date.now(), list };
    }
    // AI 替我发的帖: 允许时标成"我的"并注明代发(可删除); 不允许时即使模型硬写了也丢掉
    if (S.aiPost) posts.forEach((p) => { if (isMe(p.author)) { p.mine = true; p.ghost = true; p.author = userName(); } });
    else posts = posts.filter((p) => !isMe(p.author));
    (Array.isArray(j.replies) ? j.replies : []).forEach((r) => {
      const p = pend[(parseInt(r.no, 10) || 0) - 1]; if (!p) return;
      const cms = (Array.isArray(r.comments) ? r.comments : []).map(normCmt).filter((c) => c.text && !isMe(c.user));
      const lks = app === 'pyq' && Array.isArray(r.likers) ? r.likers.map(String).filter((n) => n && !isMe(n) && !(p.likers || []).includes(n)) : [];
      cms.forEach((c) => p.comments.push(c)); p.likers = (p.likers || []).concat(lks).slice(0, 12);
      p.wait = false; p.comments.forEach((c) => { c.wait = false; });
      socNotice(app, p, cms, lks);
    });
    if (!posts.length && !pend.length) throw new Error('没有生成出帖子,请重试');
    f.posts = posts.concat(f.posts).slice(0, app === 'weibo' ? 60 : 40);
    saveD();
    if (canImg && S.imgAuto) setTimeout(async () => { for (const p of posts.slice(0, 3)) if (p.img || p.pic) await postImg(p); }, 50);
  });
  const genComments = (app, post, mine) => withLoad('c' + post.id, async () => {
    const sys = `【社交平台模拟】现在不是写小说。下面是「${SOC[app].name}」上的一条帖子及现有评论。${mine ? `${userName()}刚刚发表了评论:"${mine}"。请生成 1~3 条其他人对这条评论的回复或新的评论。` : `请生成 4~6 条评论${post.mine ? `,其中要有「${charName()}」发的评论(符合人设和与${userName()}的关系)` : ''}。`}评论要像真实的人,有不同态度。评论的人记得自己以前发过、评论过什么,说的话要和之前对得上。${noMeHint()}${app === 'x' && S.xAdult ? adultX() + '。' : ''}${memoHint(app, feedMemo(app, 6, feed(app).posts.filter((x) => x.id !== post.id)))}
只输出 JSON 数组,不要其他文字:[{"user":"网名","text":"评论","to":"被回复的人,可省略"${app === 'x' ? ',"zh":"中文翻译"' : ''}}]${app === 'x' ? '(评论用英文写)' : ''}`;
    const j = await aiJSON(sys, `帖子作者:${post.author}\n${post.title ? '标题:' + post.title + '\n' : ''}正文:${post.content}\n现有评论:\n${post.comments.map((c) => c.user + (c.to ? ' 回复 ' + c.to : '') + ': ' + c.text).join('\n') || '(无)'}`);
    const cms = (Array.isArray(j) ? j : j.comments || []).filter((c) => c && c.text).map(normCmt).filter((c) => !isMe(c.user));
    cms.forEach((c) => post.comments.push(c));
    post.wait = false; post.comments.forEach((c) => { c.wait = false; });
    socNotice(app, post, cms, []);
    saveD();
  });
  /* 有人给我的帖子点赞/评论, 或回复了我的评论: 弹通知 + 朋友圈红点。
     这些内容只会在"我点刷新 / 立即看评论"的那次请求里顺带生成, 小手机不会为此自己去调用 API */
  function socNotice(app, p, cms, likers) {
    const mine = p.mine ? cms.filter((c) => !isMe(c.user)) : cms.filter((c) => isMe(c.to)), lk = p.mine ? likers : [];
    if (!mine.length && !lk.length) return;
    if (app === 'pyq') D.pyqNew = (D.pyqNew || 0) + mine.length + lk.length;
    const c = mine[0];
    notify(`${c ? c.user : lk[0]}: ${c ? (isMe(c.to) ? '回复了你:' : '评论了你:') + c.text : '赞了你的' + SOC[app].name}`, '', null, app);
    badge();
  }

  /* ---------- 生图(OpenAI 兼容的 /v1/images/generations) ---------- */
  // 传到酒馆服务器: 成功返回文件地址, 失败返回 ''
  async function upTry(data) {
    try {
      const ext = ((data.match(/^data:image\/(\w+)/) || [])[1] || 'png').replace('jpeg', 'jpg');
      const r = await win.fetch('/api/files/upload', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify({ name: `myphone_${Date.now()}.${ext}`, data: data.split(',')[1] }) });
      const j = r.ok ? await r.json() : null;
      if (j && j.path) { const p = String(j.path).replace(/\\/g, '/'); const ok = await new Promise((res) => { const t = new win.Image(); t.onload = () => res(true); t.onerror = () => res(false); t.src = p; }); if (ok) return p; }
    } catch (e) { /* 传不上去 */ }
    return '';
  }
  // 用户自己选的图(头像/壁纸/表情等设置里的图): 传不上去就原样返回, 由设置那边存本机
  async function uploadData(data) { return (await upTry(data)) || data; }
  // 缩小: 最长边超过 1024 的缩到 1024, 转成 JPEG(一张从一两 MB 降到一百多 KB); 缩不了或反而变大就用原图
  function shrink(data) {
    return new Promise((res) => {
      try {
        const im = new win.Image(), t = setTimeout(() => res(data), 6000);
        im.onload = () => { clearTimeout(t); try { const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight, 1)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k)); const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); const o = c.toDataURL('image/jpeg', 0.86); res(o && o.length < data.length ? o : data); } catch (e) { res(data); } };
        im.onerror = () => { clearTimeout(t); res(data); };
        im.src = data;
      } catch (e) { res(data); }
    });
  }
  // 生成的图: 先缩小; 传得上服务器就用服务器地址, 传不上就放本机(聊天数据里只留记号), 本机也放不了才原样留着
  async function keepImg(data) { if (typeof data !== 'string' || !data.startsWith('data:image')) return data; const d = await shrink(data); return (await upTry(d)) || (await imgLocal(d)) || d; }
  /* 给聊天数据瘦身(启动后半分钟一次, 之后每一分半一次, 没事可做时只是扫一遍):
     1) 聊天数据里整张存着的大图(旧版本留下的、聊天里自己发的照片)搬走: 缩小 → 传服务器或放本机, 同一张图只搬一次;
     2) 只存在本机的图再试着传一次(每次最多 3 张; 传不上的话 10 分钟内不再试), 传上去别的设备才看得到。
     头像(avatar / navs)很小, 而且要用在 CSS 里, 不动 */
  let slimBusy = false, upFailAt = 0;
  async function slimD() {
    if (slimBusy || !D || dHold) return;
    const d0 = D, big = [], refs = [];
    const walk = (o) => { if (!o || typeof o !== 'object') return; Object.keys(o).forEach((k) => { const v = o[k]; if (typeof v === 'string') { if (k === 'avatar') return; if (v.length > 30000 && v.startsWith('data:image')) big.push([o, k]); else if (isRef(v)) refs.push([o, k]); } else if (k !== 'navs' && k !== 'sig') walk(v); }); };
    walk(D);
    const canUp = refs.length && Date.now() - upFailAt > 600000;
    if (!big.length && !canUp) return;
    slimBusy = true; let chg = false;
    try {
      const done = new Map();
      for (const [o, k] of big) { if (D !== d0) break; const v = o[k]; if (typeof v !== 'string') continue; let r = done.get(v); if (r == null) { r = await keepImg(v); done.set(v, r); } if (o[k] === v && r !== v) { o[k] = r; chg = true; } }
      if (canUp && D === d0) {
        for (const ref of [...new Set(refs.map((x) => x[0][x[1]]))].slice(0, 3)) {
          const d = await imgGet(ref.slice(IMGREF.length)); if (!d) continue;
          const p = await upTry(d); if (!p) { upFailAt = Date.now(); break; }
          if (D !== d0) break;
          refs.forEach((x) => { if (x[0][x[1]] === ref) { x[0][x[1]] = p; chg = true; } });
        }
      }
      if (chg && D === d0) { saveD(); if (shown) render(); try { scanInline(); } catch (e) { /* */ } }
    } catch (e) { /* 下次再试 */ }
    slimBusy = false;
  }
  /* NovelAI 生图。返回的是 zip 压缩包, 里面是 png。
     填了 Token: 浏览器直接请求 NovelAI(被跨域拦截时走酒馆的 CORS 代理); 没填: 走酒馆自带的 NovelAI 接口, 用酒馆里保存的密钥 */
  async function unzipFirst(buf, ext) {
    const u = new Uint8Array(buf), dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
    let e = -1;
    for (let i = u.length - 22; i >= Math.max(0, u.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('NovelAI 返回的不是图片压缩包');
    let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true);
    for (let k = 0; k < n && p + 46 <= u.length; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new win.TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
      if (name.toLowerCase().endsWith(ext) || /\.(?:png|webp|jpe?g)$/i.test(name)) {
        const ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u.subarray(ds, ds + csize);
        if (method === 0) return raw;
        if (method !== 8) throw new Error('压缩包格式不支持');
        const st = new win.Blob([raw]).stream().pipeThrough(new win.DecompressionStream('deflate-raw'));
        return new Uint8Array(await new win.Response(st).arrayBuffer());
      }
      p += 46 + nl + xl + cl;
    }
    throw new Error('NovelAI 返回的压缩包里没有图片');
  }
  const NAIM = ['nai-diffusion-5-full', 'nai-diffusion-5-curated', 'nai-diffusion-5-full-medium', 'nai-diffusion-4-5-full', 'nai-diffusion-4-5-curated', 'nai-diffusion-4-full', 'nai-diffusion-4-curated-preview', 'nai-diffusion-3', 'nai-diffusion-furry-3'];
  async function genNai(prompt) {
    const [w, h] = String(S.naiSize || '832x1216').split(/[x×*]/i).map((x) => parseInt(x, 10) || 0);
    const o = {
      prompt: (S.imgStyle ? S.imgStyle + ', ' : '') + prompt, model: S.naiModel || NAIM[0],
      // 负面提示词末尾固定带上排除未成年形象的词, 不随设置改变
      negative_prompt: (String(S.naiNeg || '').trim() || 'lowres, bad anatomy, bad hands, worst quality, jpeg artifacts, blurry, text, watermark, collage, multiple views, split screen, comic') + ', child, loli, shota',
      width: w || 832, height: h || 1216, scale: +S.naiScale || 5, steps: Math.max(1, Math.min(50, Math.round(+S.naiSteps) || 28)), sampler: S.naiSampler || 'k_euler_ancestral', scheduler: 'karras', seed: Math.floor(Math.random() * 4294967295),
    };
    const key = String(S.naiKey || '').trim();
    if (!key) {
      const r = await win.fetch('/api/novelai/generate-image', { method: 'POST', headers: ctx().getRequestHeaders(), body: JSON.stringify(o) });
      if (!r.ok) throw new Error(r.status === 400 ? '酒馆里没有保存 NovelAI 密钥:在设置 → 生图里填 Token,或先在酒馆的 API 连接里连一次 NovelAI' : `NovelAI 生图失败(${r.status}),具体原因看酒馆后台窗口`);
      const b64 = (await r.text()).trim();
      if (b64.length < 80) throw new Error('NovelAI 没有返回图片');
      return keepImg('data:image/png;base64,' + b64);
    }
    // V5 及以后(nai-diffusion-5-* …): params_version 4, 不再带 ucPreset / qualityToggle / sm / sm_dyn / uncond_scale; 仍然用 v4_prompt(没有 v5_prompt)
    const v5 = /^nai-diffusion-(?:[5-9]|\d\d)/i.test(o.model);
    const body = { action: 'generate', input: o.prompt, model: o.model, parameters: {
      params_version: v5 ? 4 : 3, prompt: o.prompt, cfg_rescale: 0, prefer_brownian: true, negative_prompt: o.negative_prompt, height: o.height, width: o.width, scale: o.scale, seed: o.seed, sampler: o.sampler, noise_schedule: o.scheduler, steps: o.steps, n_samples: 1,
      ucPreset: 0, qualityToggle: false, add_original_image: false, controlnet_strength: 1, deliberate_euler_ancestral_bug: false, dynamic_thresholding: false, legacy: false, legacy_v3_extend: false, sm: false, sm_dyn: false, uncond_scale: 1, skip_cfg_above_sigma: null,
      use_coords: false, characterPrompts: [], reference_image_multiple: [], reference_information_extracted_multiple: [], reference_strength_multiple: [],
      v4_negative_prompt: { caption: { base_caption: o.negative_prompt, char_captions: [] } },
      v4_prompt: { caption: { base_caption: o.prompt, char_captions: [] }, use_coords: false, use_order: true },
    } };
    if (v5) ['ucPreset', 'qualityToggle', 'sm', 'sm_dyn', 'uncond_scale'].forEach((k) => delete body.parameters[k]);
    const r = await xfetch('https://image.novelai.net/ai/generate-image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`NovelAI 生图失败 ${r.status}${r.status === 401 ? '(Token 不对或已失效)' : r.status === 402 ? '(需要订阅或点数不足)' : ''} ${(await r.text().catch(() => '')).slice(0, 120)}`);
    // 返回的一般是 zip(里面一张图); 新模型也可能直接返回 png / webp / jpeg
    const mimeOf = (u) => (u[0] === 0x89 && u[1] === 0x50 ? 'image/png' : u[0] === 0xff && u[1] === 0xd8 ? 'image/jpeg' : u[0] === 0x52 && u[1] === 0x49 && u[8] === 0x57 ? 'image/webp' : '');
    const raw = new Uint8Array(await r.arrayBuffer());
    const png = mimeOf(raw) ? raw : await unzipFirst(raw.buffer, '.png');
    const data = await new Promise((res, rej) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(new win.Blob([png], { type: mimeOf(png) || 'image/png' })); });
    return keepImg(data);
  }
  /* 柏宝绘联动(ST-BaiBai-Image / 它的二创 R3, 公开接口 API v1: globalThis.STBaiBaiImage)。
     出图交给柏宝绘: 用它配好的后端(NAI / ComfyUI)、当前出图方案(模型、画师串、质量词、负面词)、并发闸门和限流重试; 小手机只负责显示。
     Key 和地址都在柏宝绘里, 小手机拿不到也不需要 */
  const bbiApi = () => { try { const a = win.STBaiBaiImage || window.STBaiBaiImage; return a && typeof a.generate === 'function' ? a : null; } catch (e) { return null; } };
  const bbiStatus = () => { const a = bbiApi(); if (!a) return null; try { return a.getBackendStatus(); } catch (e) { return null; } };
  // 柏宝绘角色库里这个名字的外貌 tag(没有就是空串)
  const bbiLook = (name) => { const a = S.imgProv === 'bbi' && bbiApi(); if (!a || !name) return ''; try { const c = ((a.getCharacters() || {}).characters || []).find((x) => x && x.name === name); return c ? String(c.tag || '').trim() : ''; } catch (e) { return ''; } };
  async function genBbi(prompt) {
    const a = bbiApi();
    if (!a) throw new Error('没检测到柏宝绘插件:先在酒馆的扩展里安装并启用 柏宝绘(ST-BaiBai-Image),再刷新页面');
    const st = bbiStatus();
    if (st && !st.configured) throw new Error('柏宝绘还没配置好:' + (st.reason || '请到柏宝绘里配置出图后端'));
    let r;
    // 负面词只对 ComfyUI 生效(NAI 的负面词用柏宝绘当前出图方案里的); 固定带上排除未成年形象的词
    try { r = await a.generate({ prompt, negative: 'child, loli, shota', size: 'portrait', save: S.bbiSave !== false, character: charName() }); } catch (e) {
      const c = e && e.code;
      throw new Error(c === 'not_configured' ? '柏宝绘还没配置好:' + (e.message || '') : c === 'rate_limited' ? '柏宝绘:被限流了,稍后再试' : c === 'aborted' ? '已取消' : '柏宝绘出图失败:' + ((e && e.message) || e));
    }
    if (!r || !(r.path || r.dataUrl)) throw new Error('柏宝绘没有返回图片');
    // 已经存进柏宝绘图库的: 直接用图库里的地址(聊天文件里只留一个路径); 没存的照旧压缩后存
    return r.path || keepImg(r.dataUrl);
  }
  async function genImage(prompt) {
    if (dead) throw CANCEL;
    if (S.imgProv === 'bbi') return genBbi(prompt);
    if (S.imgProv === 'nai') return genNai(prompt);
    if (!S.imgUrl) throw new Error('先在设置里填生图接口');
    let url = S.imgUrl.trim().replace(/\/+$/, '');
    if (!/\/images\/generations$/.test(url)) url += (/\/v\d+$/.test(url) ? '' : '/v1') + '/images/generations';
    const r = await win.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.imgKey }, body: JSON.stringify({ model: S.imgModel || 'dall-e-3', prompt: (S.imgStyle ? S.imgStyle + ', ' : '') + prompt + ', one single photo, not a collage, no split panels', n: 1, size: S.imgSize || '1024x1024' }) });
    if (!r.ok) throw new Error(`生图失败 ${r.status} ${(await r.text()).slice(0, 120)}`);
    const d = ((await r.json()).data || [])[0] || {};
    if (d.b64_json) return keepImg('data:image/png;base64,' + d.b64_json);
    if (d.url) { try { const b = await (await win.fetch(d.url)).blob(); const data = await new Promise((res) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); return keepImg(data); } catch (e) { return d.url; } }
    throw new Error('生图接口没有返回图片');
  }
  // 外貌: "我的外貌"(S.myLook)和按角色卡存的"TA 的外貌"(S.look[卡名]); 让 AI 写生图提示词时带上
  const myLook = () => String(S.myLook || '').trim();
  // 小手机里没填 TA 的外貌、而且用的是柏宝绘联动时, 用柏宝绘角色库里同名角色的外貌
  const taLook = () => String((S.look || {})[cardName()] || '').trim() || bbiLook(charName());
  const lookHint = (noMe) => { const a = taLook(), b = noMe ? '' : myLook(); return (a ? `;画面里有「${charName()}」时外貌按:${a}` : '') + (b ? `;画面里有${userName()}时外貌按:${b}` : ''); };
  /* 画面描述(多半是中文) → 一行英文生图提示词(NovelAI 这类只认英文 tag)。me = 画的是我自己, 前面固定带上"我的外貌";
     who = 这张图是谁发的。API 关着或转不了就原样用 */
  async function picPrompt(desc, me, who) {
    desc = String(desc || '').trim(); let p = desc;
    if (S.api && /[\u4e00-\u9fff]/.test(desc)) {
      try { p = String(await ai(`【生图提示词】现在不是写小说。把下面这张照片/图片的画面描述改写成一行英文生图提示词(逗号分隔的短语:画面里的人或物、动作表情、服装、场景、光线、构图)${who ? `。这张图是${who}发的` : ''}${lookHint(me)}。不要解释,只输出提示词。` + ADULT, desc, true)).split('\n')[0].trim() || desc; } catch (e) { p = desc; }
    }
    return (me && myLook() ? myLook() + ', ' : '') + p;
  }
  /* 聊天里没有图的 [图片] 消息(TA 发的、正文里带进来的): 按描述画出来。
     来自正文的(m.src)按文字记在 D.iimg 里: 这一楼被重新导入、正文气泡重排时还能找回这张图 */
  const msgBusy = new Set();
  const imgKey = (t) => hashS('img|' + String(t || ''));
  const mbKey = (m) => (m.src != null ? 'k' + imgKey(m.text) : m.id);
  function iimgPut(text, u) {
    const k = imgKey(text); D.iimg = D.iimg || {}; D.iimg[k] = u;
    const ks = Object.keys(D.iimg); if (ks.length > 150) ks.slice(0, 40).forEach((x) => delete D.iimg[x]);
    Object.values(D.chats).concat(Object.values(D.tchats || {}).map((t) => t.msgs)).forEach((a) => a.forEach((x) => { if (x.type === 'image' && !x.url && x.src != null && imgKey(x.text) === k) x.url = u; }));
    inlineShow(k, u);
  }
  async function msgImg(m, who) {
    if (!m || m.url || msgBusy.has(mbKey(m))) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    const d0 = D, bk = mbKey(m); msgBusy.add(bk); render();
    try {
      const u = await genImage(await picPrompt(m.text, m.from === 'me', who));
      if (D === d0) { m.url = u; if (m.src != null) iimgPut(m.text, u); saveD(); }
    } catch (e) { toast(e.message || String(e)); }
    msgBusy.delete(bk); render();
  }
  /* 外卖/购物卡片上的商品图: 按商品名记在 D.iimg 里(键 = odKey(商品名)), 小手机的卡片、正文气泡的卡片、订单列表共用同一张 */
  const odKey = (name) => imgKey('od|' + String(name || ''));
  const odUrl = (name) => (D && D.iimg && D.iimg[odKey(name)]) || '';
  async function ordImg(name) {
    const k = odKey(name);
    if (!name || msgBusy.has('o' + k) || odUrl(name)) return;
    if (!imgOn()) return toast('先在设置 → 生图 里填接口');
    const d0 = D; msgBusy.add('o' + k); render();
    try {
      const u = await genImage((await picPrompt(name)) + ', product photo, clean background');
      if (D === d0) { D.iimg = D.iimg || {}; D.iimg[k] = u; saveD(); inlineShow(k, u); }
    } catch (e) { toast(e.message || String(e)); }
    msgBusy.delete('o' + k); render();
  }
  const imgBusy = new Set();
  // i = 只生成第几张; force = 已经有图也重画(重新生成); 都不给 = 把还没有图的都生成出来
  async function postImg(p, i, force) {
    if (imgBusy.has(p.id)) return;
    imgBusy.add(p.id); render();
    try {
      const n = Math.max(1, pSlots(p)), urls = pUrls(p).slice();
      const todo = i != null && i >= 0 ? [i] : force ? [0] : [...Array(n).keys()].filter((k) => !urls[k]);
      for (const k of todo) {
        urls[k] = await genImage((p.prm || [])[k] || (p.pics || [])[k] || p.img || p.pic || p.content);
        p.urls = Array.from(urls, (x) => x || ''); p.imgUrl = p.urls.find(Boolean) || '';
        saveD(); render();
      }
    } catch (e) { toast(e.message || String(e)); }
    imgBusy.delete(p.id); render();
  }

