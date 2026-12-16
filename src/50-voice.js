  /* ---------- 语音(MiniMax / ElevenLabs / OpenAI 兼容接口) ---------- */
  // 角色自主行为: 总开关(S.autoOn)关着时, 里面的小开关不管开没开都不生效
  function au(k) { return S.autoOn !== false && !!S[k]; }
  /* ---------- 翻译 ---------- */
  // 这段文字是不是外语(汉字以外的字母占了相当一部分): 是才显示"翻译"
  function isForeign(t) {
    const s = String(t || '').replace(/[\s\d\p{P}\p{S}\p{M}\u200d\ufe0f]/gu, '');
    const n = s.replace(/[\u3400-\u9fff]/g, '').length;
    return n >= 4 && n / s.length >= 0.4;
  }
  const trOn = () => S.trOn !== false;
  const trLang = () => String(S.trLang || '').trim() || '简体中文';
  // 这条消息能不能翻译: AI 写的时候已经附了译文(不花 API); 或者开了"用 API 翻译"而且是外语
  const trCan = (m) => trOn() && !!(m.tr || (S.trApi && isForeign(m.text)));
  const trCache = new Map(), trOpen = new Set(), trBusy = new Set();
  const TRFOOT = '<small><i>✓</i>由微信提供翻译支持</small>';
  async function trText(text) {
    text = String(text).trim(); const lang = trLang(), k = lang + '|' + text;
    if (trCache.has(k)) return trCache.get(k);
    const out = String(await ai(`【翻译任务】现在不是角色扮演,也不是写小说。把用户给出的这条聊天消息翻译成${lang}:语气自然口语,保留原来的语气、称呼和 emoji。只输出译文本身,不要解释、不要引号、不要加任何前后缀。`, text, true) || '').replace(/<[^>]+>/g, '').replace(/^\s*(?:译文|翻译)\s*[:：]\s*/, '').replace(/^["“「]+|["”」]+$/g, '').trim();
    if (!out) throw new Error('翻译没有返回内容');
    trCache.set(k, out);
    return out;
  }
  const findMsg = (id) => { if (!D || !id) return null; const ls = Object.values(D.chats || {}).concat(Object.values(D.tchats || {}).map((t) => t.msgs)); for (const l of ls) { const m = l.find((x) => x.id === id); if (m) return m; } return null; };
  const ttsCache = new Map();
  let ttsAudio = null;
  const isEl = () => S.ttsProv === 'eleven';
  const isOa = () => S.ttsProv === 'openai';
  // 当前语音服务商用的各个设置项的名字
  const ttsCfg = () => (isEl() ? { n: 'ElevenLabs', host: 'elHost', key: 'elKey', model: 'elModel', voice: 'elVoice', me: 'elUserVoice', map: 'elVoices' }
    : isOa() ? { n: 'OpenAI 兼容接口', host: 'oaHost', key: 'oaKey', model: 'oaModel', voice: 'oaVoice', me: 'oaUserVoice', map: 'oaVoices' }
      : { n: 'MiniMax', host: 'ttsHost', key: 'ttsKey', model: 'ttsModel', voice: 'ttsVoice', me: 'ttsUserVoice', map: 'voices' });
  // OpenAI 兼容: POST {base}/audio/speech  { model, input, voice, speed, response_format }, 直接返回音频
  const oaBase = () => { let u = String(S.oaHost || '').trim().replace(/\/+$/, '').replace(/\/audio\/speech$/, ''); if (u && !/\/v\d+[a-z]*$/i.test(u)) u += '/v1'; return u; };
  async function ttsOpenai(text, voice) {
    const base = oaBase();
    if (!base) throw new Error('先在设置里填语音的接口地址');
    const body = { model: S.oaModel || 'tts-1', input: text, voice, response_format: 'mp3' };
    const sp = Math.max(0.25, Math.min(4, +S.ttsSpeed || 1));
    if (sp !== 1) body.speed = sp;
    const r = await xfetch(base + '/audio/speech', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, S.oaKey ? { Authorization: 'Bearer ' + S.oaKey } : {}), body: JSON.stringify(body) });
    if (!r.ok) { const j = await r.json().catch(() => ({})), e = j.error; throw new Error('语音接口: ' + ((e && (e.message || (typeof e === 'string' && e))) || j.message || r.status)); }
    const b = await r.blob();
    if (/json|text/i.test(b.type || '')) { let m = ''; try { const j = JSON.parse(await b.text()); m = (j.error && (j.error.message || j.error)) || j.message || ''; } catch (e) { /* 不是 JSON */ } throw new Error('语音接口没有返回音频' + (m ? ': ' + m : '')); }
    return win.URL.createObjectURL(b);
  }
  async function tts(text, name) {
    if (dead) throw CANCEL;
    const el = isEl();
    if (isOa()) {
      const voice = (S.oaVoices || {})[name] || (isMe(name) ? S.oaUserVoice : '') || S.oaVoice || 'alloy';
      text = String(text).replace(/[（(][^）)]*[）)]/g, '').replace(/\*[^*]*\*/g, '').trim();
      if (!text) throw new Error('没有可以朗读的文字');
      const key = 'oa|' + (S.oaModel || '') + '|' + voice + '|' + text;
      if (ttsCache.has(key)) return ttsCache.get(key);
      const u = await ttsOpenai(text, voice);
      ttsCache.set(key, u);
      return u;
    }
    if (!(el ? S.elKey : S.ttsKey)) throw new Error(`先在设置里填 ${el ? 'ElevenLabs' : 'MiniMax'} 的 API Key`);
    const voice = el ? (S.elVoices || {})[name] || (isMe(name) ? S.elUserVoice : '') || S.elVoice : (S.voices || {})[name] || (isMe(name) ? S.ttsUserVoice : '') || S.ttsVoice || 'female-shaonv';
    if (!voice) throw new Error('先在设置里选一个 ElevenLabs 音色(点"拉取音色并选择")');
    text = String(text).replace(/[（(][^）)]*[）)]/g, '').replace(/\*[^*]*\*/g, '').trim();
    if (!text) throw new Error('没有可以朗读的文字');
    const key = (el ? 'el|' : 'mm|') + voice + '|' + text;
    if (ttsCache.has(key)) return ttsCache.get(key);
    const u = await (el ? ttsEleven(text, voice) : ttsMinimax(text, voice));
    ttsCache.set(key, u);
    return u;
  }
  // ElevenLabs: POST /v1/text-to-speech/{voice_id}, 请求头 xi-api-key, 直接返回音频(参数按官方 API 文档)
  const elBase = () => (S.elHost || 'https://api.elevenlabs.io').trim().replace(/\/+$/, '');
  async function ttsEleven(text, voice) {
    const body = { text, model_id: S.elModel || 'eleven_multilingual_v2' };
    const sp = Math.max(0.7, Math.min(1.2, +S.ttsSpeed || 1));
    if (sp !== 1) body.voice_settings = { speed: sp };
    const r = await xfetch(`${elBase()}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'xi-api-key': S.elKey }, body: JSON.stringify(body) });
    if (!r.ok) { const j = await r.json().catch(() => ({})), d = j.detail; throw new Error('ElevenLabs: ' + ((d && (d.message || (Array.isArray(d) && d[0] && d[0].msg) || (typeof d === 'string' && d))) || r.status)); }
    return win.URL.createObjectURL(await r.blob());
  }
  // 音色列表: GET /v2/voices, 每页最多 100 个, 用 has_more + next_page_token 翻页(最多取 5 页)
  async function elVoiceList() {
    let out = [], tok = '';
    for (let i = 0; i < 5; i++) {
      const r = await xfetch(`${elBase()}/v2/voices?page_size=100&include_total_count=false${tok ? '&next_page_token=' + encodeURIComponent(tok) : ''}`, { headers: { 'xi-api-key': S.elKey } });
      if (!r.ok) throw new Error(`拉取音色失败(${r.status}),请检查 API Key`);
      const j = await r.json().catch(() => ({}));
      out = out.concat(j.voices || []);
      if (!j.has_more || !j.next_page_token) break;
      tok = j.next_page_token;
    }
    if (!out.length) throw new Error('这个账号下没有可用的音色');
    return out.map((v) => ({ id: v.voice_id, label: v.name || v.voice_id, sub: [v.category].concat(Object.values(v.labels || {})).filter(Boolean).join(' · ') }));
  }
  async function ttsMinimax(text, voice) {
    const host = (S.ttsHost || 'https://api.minimaxi.com').trim().replace(/\/+$/, '');
    const url = `${host}/v1/t2a_v2${S.ttsGroup ? '?GroupId=' + encodeURIComponent(S.ttsGroup) : ''}`;
    const body = JSON.stringify({ model: S.ttsModel || 'speech-02-hd', text, stream: false, voice_setting: { voice_id: voice, speed: +S.ttsSpeed || 1, vol: 1, pitch: 0 }, audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 } });
    const hd = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + S.ttsKey };
    let r;
    try { r = await win.fetch(url, { method: 'POST', headers: hd, body }); } catch (e) {
      // 浏览器跨域拦截时, 改走酒馆自带的 CORS 代理(需在 config.yaml 里 enableCorsProxy: true)
      r = await win.fetch('/proxy/' + url, { method: 'POST', headers: Object.assign({}, ctx().getRequestHeaders(), hd), body }).catch(() => null);
      if (!r) throw new Error('连不上 MiniMax(可能被跨域拦截,可在酒馆 config.yaml 开启 enableCorsProxy)');
    }
    const j = await r.json().catch(() => ({}));
    if (!j.data || !j.data.audio) throw new Error('MiniMax: ' + ((j.base_resp && j.base_resp.status_msg) || r.status));
    const hex = j.data.audio, bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    return win.URL.createObjectURL(new win.Blob([bytes], { type: 'audio/mpeg' }));
  }
  async function speak(text, name) {
    if (!S.ttsOn) return;
    try {
      const u = await tts(text, name);
      if (!ttsAudio) ttsAudio = new win.Audio();
      ttsAudio.pause(); ttsAudio.src = u; await ttsAudio.play();
    } catch (e) { if (dead || e === CANCEL) return; toast(e.message || String(e)); }
  }
