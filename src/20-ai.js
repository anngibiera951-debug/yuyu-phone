  /* ---------- AI ---------- */
  let busy = 0;
  const CANCEL = new Error('聊天已切换,这次请求作废');
  // 正文的注入只在"手机自己请求 AI"时才跳过; 正文自己在生成时(哪怕手机同时也在请求)必须照常带上, 否则那一楼就没有气泡格式、只剩旁白
  const injOk = () => busy === 0 || !!doc.body.dataset.generating;
  // 人设补充: 优先用设置里给当前角色写的; 其次读脚本自带数据(作者把脚本内置进角色卡时, 可在脚本数据里写 persona)
  const scriptData = () => { try { const id = fn('getScriptId') && fn('getScriptId')(); return (id && fn('getVariables')({ type: 'script', script_id: id })) || {}; } catch (e) { return {}; } };
  const personaExtra = () => (S.persona || {})[cardName()] || scriptData().persona || '';
  const castNote = (name) => { if (!cast().includes(name)) return ''; const x = stGroup() && stChar(name); const d = x && String(x.description || (x.data && x.data.description) || '').trim(); return d ? `「${name}」的人设:${d.slice(0, 1500)}` : `「${name}」是角色卡里的角色之一,按卡里对TA的设定扮演`; };
  const lockWho = () => { const cs = cast(); return cs.length > 1 ? `这些角色(${cs.join('、')})必须各自` : `「${charName()}」必须`; };
  const personaLock = () => `【人设锁定·最高优先级】你笔下的${lockWho()}严格符合角色卡人设:性格、身份、说话方式、口头禅、价值观、与${userName()}的关系和当前剧情进度,一言一行都要像TA本人。不要变得比设定更热情、更温柔或更好说话,不要客服腔、不要突然表白或讨好,不要 OOC;不要替${userName()}说话或做决定。人设与本条之后的格式要求冲突时,措辞服从人设,格式服从要求。${personaExtra() ? '\n补充人设/说话风格:' + personaExtra() : ''}`;
  async function ai(sys, input, noHist) {
    if (!S.api) throw new Error('小手机的 API 调用已关闭,可在设置里打开');
    const gen = fn(S.usePreset ? 'generate' : 'generateRaw');
    if (!gen) throw new Error('未检测到酒馆助手的 generate 函数');
    busy++;
    const d0 = D;
    // 生成卡死/被中断而一直不返回时, 3 分钟后也要放开 busy, 否则正文的格式提示会一直被过滤掉
    let held = true;
    const release = () => { if (held) { held = false; busy--; } };
    const guard = setTimeout(release, 180000);
    try {
      sys = personaLock() + '\n' + sys;
      // 用户自己写的附加提示词(破限词等): 放在最前面, 手机的每次请求都带
      if (String(S.jb || '').trim()) sys = String(S.jb).trim() + '\n' + ADULT + '\n\n' + sys;
      { const wt = wxText(); if (wt) sys += '\n' + wt; const ct = clkText(); if (ct) sys += '\n' + ct; const rt = remText(); if (rt) sys += '\n' + rt; }
      const cfg = { user_input: input, should_silence: true, max_chat_history: noHist ? 0 : Math.max(0, +S.ctxN || 0) };
      if (S.apiUrl) cfg.custom_api = { apiurl: S.apiUrl, key: S.apiKey, model: S.apiModel, source: 'openai' };
      else if (S.apiModel) cfg.custom_api = { model: S.apiModel };
      if (S.usePreset) cfg.injects = [{ role: 'system', content: sys, position: 'in_chat', depth: 0, should_scan: false }];
      else cfg.ordered_prompts = ['world_info_before', 'persona_description', 'char_description', 'char_personality', 'scenario', 'world_info_after', 'dialogue_examples', 'chat_history', { role: 'system', content: sys }, 'user_input'];
      // 有些中转接口不管要没要流式都回流式数据("data: {...}"), 非流式解析会报 "is not valid JSON": 自动改用流式重试一次, 之后一直用流式
      const isSse = (e) => /not valid JSON|ReadableStream|Unexpected token 'd'/i.test(String((e && e.message) || e));
      let r;
      if (S.aiStream) r = await gen(Object.assign({}, cfg, { should_stream: true }));
      else {
        try { r = await gen(cfg); } catch (e) {
          if (!isSse(e)) throw e;
          r = await gen(Object.assign({}, cfg, { should_stream: true }));
          S.aiStream = true; saveS(); console.info('[小手机] 接口只返回流式数据, 已自动改用流式请求');
        }
      }
      if (D !== d0 || dead) throw CANCEL;   // 等回复的时候切了聊天/清空了数据: 结果作废, 不要写进新聊天
      r = typeof r === 'string' ? r : (r && r.content) || '';
      return r.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').replace(/^[\s\S]*<\/think(?:ing)?>/i, '').trim();
    } finally { clearTimeout(guard); release(); }
  }
  function parseJSON(t) {
    t = String(t || '').replace(/```(?:json)?/gi, '');
    const a = t.indexOf('['), o = t.indexOf('{');
    if (a < 0 && o < 0) return null;
    const s = a >= 0 && (o < 0 || a < o) ? t.slice(a, t.lastIndexOf(']') + 1) : t.slice(o, t.lastIndexOf('}') + 1);
    try { return JSON.parse(s); } catch (e) { /* */ }
    try { return JSON.parse(s.replace(/,\s*([\]}])/g, '$1').replace(/[“”]/g, '"')); } catch (e) { /* */ }
    return null;
  }
  async function aiJSON(sys, input, noHist) {
    for (let i = 0; i < 2; i++) { const j = parseJSON(await ai(sys, input, noHist)); if (j) return j; }
    throw new Error('AI 没有返回可用的内容,请重试');
  }
  // 直连被浏览器跨域拦截时, 改走酒馆自带的 CORS 代理(需在 config.yaml 里 enableCorsProxy: true)
  async function xfetch(url, opt) {
    try { return await win.fetch(url, opt); } catch (e) {
      const r = await win.fetch('/proxy/' + url, Object.assign({}, opt, { headers: Object.assign({}, ctx().getRequestHeaders(), opt && opt.headers) })).catch(() => null);
      if (!r) throw new Error('连不上接口(可能被跨域拦截,可在酒馆 config.yaml 开启 enableCorsProxy)');
      return r;
    }
  }
  // 拉取模型列表: OpenAI 兼容的 GET {接口地址}/models; 语音接口需特殊处理
  async function fetchModels(base, key, isTts) {
    let url = String(base || '').trim().replace(/\/+$/, '').replace(/\/(?:chat\/completions|images\/generations|models)$/, '');
    if (!url) throw new Error('先填接口地址');
    if (isTts) {
      // ElevenLabs: GET /v1/models, 请求头 xi-api-key
      if (/elevenlabs\.io/i.test(url)) {
        const r = await xfetch(url + '/v1/models', { headers: { 'xi-api-key': key } });
        if (!r.ok) throw new Error(`拉取模型失败(${r.status})`);
        const j = await r.json().catch(() => ({}));
        const list = (Array.isArray(j) ? j : []).map((x) => x && (x.model_id || x.id || x.name)).filter(Boolean);
        if (!list.length) throw new Error('接口没有返回模型列表');
        return [...new Set(list)].sort();
      }
      // MiniMax 官方没有"列出语音模型"的接口(请求会 404), 所以用内置的型号表; 中转站如果自己提供了 /models 就把它返回的也并进来
      const builtin = ['speech-2.8-hd', 'speech-2.8-turbo', 'speech-2.6-hd', 'speech-2.6-turbo', 'speech-02-hd', 'speech-02-turbo', 'speech-01-hd', 'speech-01-turbo'];
      let extra = [];
      if (!/minimaxi?\.(?:com|io)/i.test(url)) {
        try {
          if (!/\/v\d+[a-z]*$/i.test(url)) url += '/v1';
          const r = await xfetch(url + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {} });
          const j = r.ok ? await r.json().catch(() => ({})) : {};
          extra = (Array.isArray(j) ? j : j.data || j.models || []).map((x) => (typeof x === 'string' ? x : x && (x.model_id || x.id || x.name))).filter((x) => x && /speech|tts|t2a/i.test(x)).map(String);
        } catch (e) { /* 中转没有这个接口就只用内置表 */ }
      }
      return [...new Set(builtin.concat(extra))];
    }
    if (!/\/v\d+[a-z]*$/i.test(url)) url += '/v1';
    const r = await xfetch(url + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {} });
    if (!r.ok) throw new Error(`拉取模型失败(${r.status}),请检查接口地址和密钥`);
    const j = await r.json().catch(() => ({}));
    const list = (Array.isArray(j) ? j : j.data || j.models || []).map((x) => (typeof x === 'string' ? x : x && (x.id || x.name))).filter(Boolean).map(String);
    if (!list.length) throw new Error('接口没有返回模型列表,请手动填写模型名');
    return [...new Set(list)].sort();
  }

  /* ---------- AI 识图(看图): OpenAI 兼容的 /chat/completions, content 里带 image_url ---------- */
  // 识图接口: 设置里的 seeUrl/seeKey/seeModel; 地址留空时用"独立 API"(apiUrl/apiKey/apiModel)
  const seeCfg = () => {
    const su = String(S.seeUrl || '').trim();
    return { url: su || String(S.apiUrl || '').trim(), key: String((su ? S.seeKey : (S.apiKey || S.seeKey)) || '').trim(), model: String(S.seeModel || S.apiModel || '').trim() };
  };
  const seeOn = () => S.seeOn !== false;
  const seeReady = () => { const c = seeCfg(); return !!(c.url && c.model); };
  const seeBusy = new Set();   // 正在识图的照片(相册里按图片地址记)
  const SEE_PROMPT = '请用中文简洁描述这张图片:画面里有什么、人物的动作和表情、场景和氛围。像给看不见图片的朋友描述照片一样,1~3 句话,不超过 120 字;如果是截图、文字图片或表情包,就写出上面主要的文字和意思。只输出描述本身,不要寒暄,不要用"这张图片"开头。';
  // 太长会切坏 emoji(个别接口会报 failed to read request body), 按字符截断
  const clipSee = (s, n) => { const a = Array.from(String(s || '')); let r = a.slice(0, n).join(''); while (r && !r.isWellFormed()) r = r.slice(0, -1); return r; };
  // 识图: src 可以是 data:、酒馆服务器上的路径、http(s) 链接或本机图 mpimg: 记号; 返回一段中文描述
  async function aiSee(src, extra) {
    const c = seeCfg();
    if (!c.url || !c.model) throw new Error('先在 设置 → AI 接口、生图与语音 → AI 识图 里填识图接口和模型(要支持看图)');
    let url = String(src || '');
    // 本机存的图、服务器上的相对路径: 先取成 data URL 再交给接口(远程接口拿不到本机路径)
    try {
      if (isRef(url)) url = (await imgGet(url.slice(IMGREF.length))) || '';
      else if (url && !/^(?:data:|https?:)/i.test(url)) {
        const r = await win.fetch(url, { headers: ctx().getRequestHeaders ? ctx().getRequestHeaders() : {} });
        if (r && r.ok) { const b = await r.blob(); url = await new Promise((res, rej) => { const fr = new win.FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); }); }
      }
    } catch (e) { /* 取不到就按原链接传 */ }
    if (!url) throw new Error('找不到这张图片');
    if (/^data:/i.test(url)) url = await shrink(url);
    const base = c.url.replace(/\/+$/, '').replace(/\/(?:chat\/completions|completions)$/i, '');
    const ep = base + (/\/v\d+[a-z]*$/i.test(base) ? '' : '/v1') + '/chat/completions';
    const text = String(extra || '').trim() || SEE_PROMPT;
    const r = await xfetch(ep, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, c.key ? { Authorization: 'Bearer ' + c.key } : {}), body: JSON.stringify({ model: c.model, stream: false, messages: [{ role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url } }] }] }) });
    const raw = await r.text().catch(() => '');
    if (!r.ok) throw new Error(`识图失败 ${r.status} ${raw.slice(0, 140)}`);
    let out = '';
    if (/^\s*data:/m.test(raw)) {
      // 有的中转不管 stream:false 都回 SSE
      out = raw.split(/\n/).map((l) => { const m = /^data:\s*(.*)$/.exec(l.trim()); if (!m || m[1] === '[DONE]') return ''; try { const j = JSON.parse(m[1]), d = (j.choices && j.choices[0] && (j.choices[0].delta || j.choices[0].message)) || {}; return typeof d.content === 'string' ? d.content : ''; } catch (e) { return ''; } }).join('');
    } else {
      let j = {}; try { j = JSON.parse(raw); } catch (e) { /* */ }
      const msg = ((j.choices || [])[0] || {}).message || {};
      out = typeof msg.content === 'string' ? msg.content : Array.isArray(msg.content) ? msg.content.map((p) => (p && (p.text || '') ) || '').join('') : '';
    }
    out = String(out || '').replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').replace(/^[\s\S]*<\/think(?:ing)?>/i, '').trim().replace(/^["“「]+|["”」]+$/g, '').replace(/^这张(?:图片|照片|图)(?:里|上|中)?(?:是|有|显示了?)?[:：,]?\s*/, '').trim();
    if (!out) throw new Error('识图接口没有返回内容');
    return clipSee(out, 300);
  }
  // 照片的识图结果记在哪(D.see): 按图片地址记, 相册、聊天里共用; 最多留 200 条
  const seeKey = (u) => hashS('see|' + String(u || ''));
  function seePut(u, t) {
    if (!D || !u || !t) return;
    D.see = D.see || {}; D.see[seeKey(u)] = t;
    const ks = Object.keys(D.see); if (ks.length > 200) ks.slice(0, 60).forEach((k) => delete D.see[k]);
  }

