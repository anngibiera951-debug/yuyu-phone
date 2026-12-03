  /* ---------- 语音(MiniMax / ElevenLabs) ---------- */
  const ttsCache = new Map();
  let ttsAudio = null;
  const isEl = () => S.ttsProv === 'eleven';
  async function tts(text, name) {
    const el = isEl();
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
    } catch (e) { toast(e.message || String(e)); }
  }
