  /* ---------- 天气 + 番茄钟(专注) ---------- */
  /* 天气: 设置里填城市 → 用 Open-Meteo(免费、不用密钥)查实时和未来几天; 结果缓存在设置里, 一小时内不重复查。
     天气会写进给 AI 的提示里(正文和手机聊天都带), TA 可以自然地提醒加衣带伞; 小手机模式下每天还能主动发一次微信 */
  const WX_ICO = {
    sun: '<circle cx="24" cy="24" r="9" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.600 10.600l3.500 3.500M33.900 33.900l3.500 3.500M10.600 37.400l3.500-3.500M33.900 14.100l3.500-3.500"/></g>',
    part: '<circle cx="17" cy="17" r="7" fill="currentColor" opacity=".75"/><path d="M15 38a8 8 0 0 1 1.200-15.900A10 10 0 0 1 35.500 25 6.500 6.500 0 0 1 35 38z" fill="currentColor"/>',
    cloud: '<path d="M13 37a9 9 0 0 1 1.400-17.900A11.500 11.500 0 0 1 36.600 22 7.500 7.500 0 0 1 36 37z" fill="currentColor"/>',
    fog: '<g stroke="currentColor" stroke-width="3.400" stroke-linecap="round"><path d="M9 16h30M6 24h36M9 32h30"/></g>',
    rain: '<path d="M13 28a8 8 0 0 1 1.200-15.900A10.500 10.500 0 0 1 34.500 15 6.800 6.800 0 0 1 34 28z" fill="currentColor"/><g stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M16 33l-2 6M24 33l-2 6M32 33l-2 6"/></g>',
    snow: '<path d="M13 28a8 8 0 0 1 1.200-15.900A10.500 10.500 0 0 1 34.500 15 6.800 6.800 0 0 1 34 28z" fill="currentColor"/><g fill="currentColor"><circle cx="15" cy="36" r="2.200"/><circle cx="24" cy="38" r="2.200"/><circle cx="33" cy="36" r="2.200"/></g>',
    storm: '<path d="M13 27a8 8 0 0 1 1.200-15.900A10.500 10.500 0 0 1 34.500 14 6.800 6.800 0 0 1 34 27z" fill="currentColor"/><path d="M25 28l-6 9h5l-2 7 7-10h-5l3-6z" fill="currentColor"/>',
  };
  const wxKind = (c) => (c === 0 ? ['晴', 'sun'] : c <= 2 ? ['多云', 'part'] : c === 3 ? ['阴', 'cloud'] : c <= 48 ? ['雾', 'fog'] : c <= 57 ? ['毛毛雨', 'rain'] : c <= 67 ? ['雨', 'rain'] : c <= 77 ? ['雪', 'snow'] : c <= 82 ? ['阵雨', 'rain'] : c <= 86 ? ['阵雪', 'snow'] : ['雷雨', 'storm']);
  const wxIco = (c, size, color) => `<svg viewBox="0 0 48 48" width="${size}" height="${size}" style="color:${color || 'inherit'};flex:none;vertical-align:-.2em">${WX_ICO[wxKind(c)[1]]}</svg>`;
  const wxNow = () => { const c = String(S.wCity || '').trim(), w = S.wx; return c && w && w.city === c && w.cur && (w.days || []).length ? w : null; };
  let wxBusy = false, wxErr = '';
  async function wxFetch(force) {
    const city = String(S.wCity || '').trim(); if (!city || wxBusy) return null;
    const w = S.wx;
    if (!force && w && w.city === city && Date.now() - w.ts < 3600000) return w;
    wxBusy = true; wxErr = ''; if (force && shown) render();
    try {
      let g = w && w.city === city && w.lat != null ? w : null;
      if (!g) {
        const j = await (await xfetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name=' + encodeURIComponent(city))).json();
        const x = (j.results || [])[0]; if (!x) throw new Error('找不到这个城市,换个写法试试(例如:上海、成都、Tokyo)');
        g = { lat: x.latitude, lon: x.longitude, name: x.name || city, area: [x.admin1, x.country].filter((v) => v && v !== x.name).join(' · ') };
      }
      const j = await (await xfetch(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=4&past_days=1`)).json();
      if (!j.current || !j.daily) throw new Error('天气接口没有返回数据,稍后再试');
      const dl = j.daily, R = Math.round, day = (i) => ({ d: dl.time[i], code: dl.weather_code[i], hi: R(dl.temperature_2m_max[i]), lo: R(dl.temperature_2m_min[i]), pop: dl.precipitation_probability_max[i] == null ? null : R(dl.precipitation_probability_max[i]) });
      // past_days=1: 第 0 天是昨天(用来判断"比昨天降温"), 之后是今天和未来 3 天
      S.wx = { city, lat: g.lat, lon: g.lon, name: g.name, area: g.area || '', ts: Date.now(), cur: { t: R(j.current.temperature_2m), feel: R(j.current.apparent_temperature), code: j.current.weather_code, wind: R(j.current.wind_speed_10m), hum: R(j.current.relative_humidity_2m) }, yday: day(0), days: dl.time.slice(1).map((x, i) => day(i + 1)) };
      saveS(); syncInject();
    } catch (e) { wxErr = (e && e.message) || '天气获取失败'; if (force) toast(wxErr); }
    wxBusy = false; if (shown) render();
    wxDaily();
    return wxNow();
  }
  // 值得提醒的事(给界面上的小提示, 也告诉 AI)
  function wxTips(w) {
    const t = w.days[0], y = w.yday, a = [];
    if (y && t.hi <= y.hi - 5) a.push(`比昨天降温 ${y.hi - t.hi}°`); else if (y && t.hi >= y.hi + 5) a.push(`比昨天升温 ${t.hi - y.hi}°`);
    if ((t.pop != null && t.pop >= 50) || ['rain', 'storm'].includes(wxKind(t.code)[1])) a.push('有雨,出门带伞'); else if (wxKind(t.code)[1] === 'snow') a.push('有雪,路滑');
    if (t.lo <= 0) a.push('很冷,注意保暖'); else if (t.lo <= 10) a.push('偏冷,多穿点'); else if (t.hi >= 33) a.push('很热,注意防暑');
    if (t.hi - t.lo >= 10) a.push('早晚温差大');
    if (w.cur.wind >= 30) a.push('风大');
    return a;
  }
  const wxDayLine = (x) => `${wxKind(x.code)[0]} ${x.lo}~${x.hi}°C${x.pop != null ? `,降水概率 ${x.pop}%` : ''}`;
  // 写进提示词的天气(超过 6 小时没更新就不带, 免得说错)
  function wxText() {
    const w = wxNow(); if (!w || S.wTell === false || Date.now() - w.ts > 6 * 3600000) return '';
    const tips = wxTips(w);
    return `〔${userName()}所在城市「${w.name}」的天气〕现在${wxKind(w.cur.code)[0]},${w.cur.t}°C(体感 ${w.cur.feel}°C);今天${wxDayLine(w.days[0])}${tips.length ? '(' + tips.join(';') + ')' : ''};明天${w.days[1] ? wxDayLine(w.days[1]) : '未知'}。${charName()}知道这些(就像自己也看了天气预报),可以在合适的时候自然地关心一句(降温提醒加衣、下雨提醒带伞、太热提醒防暑等),不用每次都提,也不要像播报天气。`;
  }
  const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  // 小手机模式: 每个角色每天主动发一次天气关心(早上 6 点以后, 拿到当天的天气时)。会调用一次 API
  function wxDaily() {
    try {
      const w = wxNow();
      if (!w || S.autoOn === false || S.wPush === false || S.wTell === false || !S.api || isMain() || !D || busy || focusOn() || Object.values(typing).some(Boolean) || doc.body.dataset.generating) return;
      if (new Date().getHours() < 6 || Date.now() - w.ts > 2 * 3600000) return;
      S.wDay = S.wDay || {}; const who = cardName(); if (S.wDay[who] === dayKey()) return;
      S.wDay[who] = dayKey(); saveS();
      const tips = wxTips(w);
      reply(soloId(), 0, null, `【主动关心】你看了今天的天气:${userName()}那边(${w.name})现在${wxKind(w.cur.code)[0]} ${w.cur.t}°C,今天${wxDayLine(w.days[0])}${tips.length ? ',' + tips.join(',') : ''}。请主动给${userName()}发一两条微信,结合天气自然地关心一下(该加衣就提醒加衣,该带伞就提醒带伞;天气平平常常就随口聊一句),语气要符合人设和你们现在的关系,不要像天气预报播报。`);
    } catch (e) { /* */ }
  }
  const wxLine = () => { const w = wxNow(); return w ? `<p data-act="open" data-app="wea" style="margin-top:8px;font-size:14px;font-weight:500;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px">${wxIco(w.cur.code, 18)}${esc(w.name)} ${wxKind(w.cur.code)[0]} ${w.cur.t}° · ${w.days[0].lo}~${w.days[0].hi}°</p>` : ''; };
  P.wea = () => {
    const w = wxNow(), tgl = (k, lb, on) => `<label class="tg">${lb}<input type="checkbox" data-set="${k}" ${on ? 'checked' : ''}><i></i></label>`;
    const wk = (s) => { const d = new Date(s + 'T12:00:00'); return '周' + '日一二三四五六'[d.getDay()]; };
    const tips = w ? wxTips(w) : [];
    const card = w ? `<div class="wxc"><div class="wxh">${wxIco(w.cur.code, 64, '#fff')}<div><b>${w.cur.t}°</b><span>${wxKind(w.cur.code)[0]} · 体感 ${w.cur.feel}°</span></div></div><p>${esc(w.name)}${w.area ? ' · ' + esc(w.area) : ''}</p><p>今天 ${w.days[0].lo}° ~ ${w.days[0].hi}°${w.days[0].pop != null ? ' · 降水 ' + w.days[0].pop + '%' : ''} · 湿度 ${w.cur.hum}% · 风 ${w.cur.wind}km/h</p>${tips.length ? `<div class="wxt">${tips.map((t) => `<i>${esc(t)}</i>`).join('')}</div>` : ''}</div>
<div class="wxd">${w.days.map((x, i) => `<div><span>${i ? wk(x.d) : '今天'}</span>${wxIco(x.code, 24, '#5b8def')}<em>${wxKind(x.code)[0]}</em><small>${x.pop != null ? x.pop + '%' : ''}</small><b>${x.lo}° ~ ${x.hi}°</b></div>`).join('')}</div><p class="tip">${ago(w.ts)}更新 · 数据来自 Open-Meteo</p>`
      : `<p class="emp">${wxBusy ? '正在查天气…' : wxErr ? esc(wxErr) : '填上你所在的城市,主屏会显示天气,' + esc(charName()) + ' 也会知道你那边的冷暖'}</p>`;
    return `<div class="app wea">${nb('天气', S.wCity ? `<a data-act="wxgo" class="${wxBusy ? 'spin' : ''}">↻</a>` : '')}<div class="body form">${card}<label>我所在的城市<input id="wci" value="${esc(S.wCity || '')}" placeholder="例如:上海 / 成都 / Tokyo" enterkeyhint="done"></label><button data-act="wxgo" style="background:#007aff">${wxBusy ? '正在查…' : '保存并查询'}</button>${tgl('wTell', `把天气告诉 ${esc(charName())}(TA 会在聊天和剧情里自然地提醒你加衣、带伞;不额外调用 API)`, S.wTell !== false)}${tgl('wPush', `${esc(charName())} 每天主动发一次微信关心天气(小手机模式;每天调用一次 API)`, S.wPush !== false)}<p class="tip">城市只用来查天气,存在你自己的设置里。剧情不在现实世界、不想让 TA 提天气时,把上面两个开关关掉。</p></div></div>`;
  };

  /* 番茄钟: 开始后用一层遮罩盖住整个酒馆页面(包括小手机), 到时间才能继续用; 刷新页面会自动恢复。
     想提前结束要长按"放弃"2 秒。脚本拦不住换标签页、关浏览器 —— 这是给自己的约束, 不是真正的锁 */
  const focusOn = () => !!(S.pomo && S.pomo.end > Date.now());
  let focusEl = null, focusIv = 0, focusHold = 0;
  const focusKey = (e) => { if (!focusEl) return; if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return; e.stopPropagation(); e.preventDefault(); };
  const focusIn = (e) => { if (focusEl && e.target && !focusEl.contains(e.target) && e.target.blur) e.target.blur(); };
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  function focusClose() {
    win.clearInterval(focusIv); focusIv = 0; win.clearInterval(focusHold); focusHold = 0;
    doc.removeEventListener('keydown', focusKey, true); doc.removeEventListener('focusin', focusIn, true);
    if (focusEl) { focusEl.remove(); focusEl = null; }
  }
  const focusLogAdd = (p, ok, min) => { S.pomoLog = [{ ts: Date.now(), min, task: p.task || '', ok }].concat(S.pomoLog || []).slice(0, 40); };
  // 结束(ok=完成 / 放弃): 记一笔, 告诉 TA
  function focusEnd(ok, quiet) {
    const p = S.pomo; if (!p) return;
    const min = ok ? p.min : Math.max(0, Math.floor((Date.now() - p.start) / 60000));
    focusLogAdd(p, ok, min); S.pomo = null; saveS();
    if (quiet) { focusClose(); return; }
    if (ok) ping(true);
    if (focusEl) {
      win.clearInterval(focusIv); focusIv = 0;
      focusEl.querySelector('.mpf-box').innerHTML = `<div class="mpf-done">${ok ? '专注完成' : '这次先到这里'}</div><div class="mpf-sub">${ok ? `${p.min} 分钟${p.task ? ' · ' + esc(p.task) : ''},做得很好` : `坚持了 ${min} 分钟${p.task ? ' · ' + esc(p.task) : ''}`}</div><a class="mpf-ok">回到酒馆</a>`;
      focusEl.querySelector('.mpf-ok').addEventListener('click', () => { focusClose(); if (shown) render(); });
    }
    if (S.pomoTalk !== false && D) {
      const what = `${p.task ? `「${p.task}」` : '手头的事'}`;
      const note = ok ? `${userName()}刚刚放下手机,专心做${what},坚持了 ${p.min} 分钟,现在回来了` : `${userName()}本来打算专心做${what} ${p.min} 分钟,只坚持了 ${min} 分钟就回来了`;
      try {
        if (isMain()) nudge('main', note);
        else if (S.api) reply(soloId(), 0, null, `【刚刚发生】${note}。请主动给${userName()}发一两条微信:${ok ? '夸一夸、问问进展或让TA休息一下' : '按人设调侃、安慰或鼓励一下'},语气符合人设和你们现在的关系。`);
      } catch (e) { /* */ }
    }
  }
  function focusShow() {
    const p = S.pomo; if (!p) return;
    focusClose();
    const d = doc.createElement('div'); d.id = 'myphone-focus';
    d.style.cssText = 'position:fixed!important;left:0;top:0;right:0;bottom:0;z-index:2147483600!important;display:flex;align-items:center;justify-content:center;background:rgba(14,16,24,.94);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fff;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none';
    const C = 2 * Math.PI * 104;
    d.innerHTML = `<style>#myphone-focus .mpf-box{display:flex;flex-direction:column;align-items:center;text-align:center;padding:20px}#myphone-focus .mpf-t{font-size:15px;color:rgba(255,255,255,.6);letter-spacing:2px}#myphone-focus .mpf-task{margin-top:6px;font-size:19px;font-weight:600;max-width:300px;word-break:break-word}#myphone-focus .mpf-ring{position:relative;width:240px;height:240px;margin:26px 0 18px}#myphone-focus .mpf-ring svg{transform:rotate(-90deg)}#myphone-focus .mpf-ring b{position:absolute;left:0;right:0;top:50%;margin-top:-34px;font-size:54px;line-height:68px;font-weight:300;font-variant-numeric:tabular-nums}#myphone-focus .mpf-sub{font-size:14px;line-height:1.6;color:rgba(255,255,255,.6);max-width:300px}#myphone-focus .mpf-quit{position:relative;overflow:hidden;margin-top:34px;padding:10px 26px;border-radius:22px;background:rgba(255,255,255,.1);color:rgba(255,255,255,.75);font-size:14px;cursor:pointer;touch-action:none}#myphone-focus .mpf-quit i{position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,69,58,.75)}#myphone-focus .mpf-quit span{position:relative}#myphone-focus .mpf-done{font-size:30px;font-weight:700}#myphone-focus .mpf-ok{margin-top:30px;padding:12px 40px;border-radius:24px;background:#34c759;color:#fff;font-size:16px;font-weight:600;cursor:pointer}</style>
<div class="mpf-box"><div class="mpf-t">专 注 中</div>${p.task ? `<div class="mpf-task">${esc(p.task)}</div>` : ''}<div class="mpf-ring"><svg width="240" height="240" viewBox="0 0 240 240"><circle cx="120" cy="120" r="104" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10"/><circle class="mpf-arc" cx="120" cy="120" r="104" fill="none" stroke="#ff6b5e" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg><b></b></div><div class="mpf-sub">和 ${esc(soloName())} 说好了,到点再回来。<br>这段时间酒馆和小手机都先锁上。</div><a class="mpf-quit"><i></i><span>放弃(长按 2 秒)</span></a></div>`;
    ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel', 'contextmenu'].forEach((ev) => d.addEventListener(ev, (e) => e.stopPropagation()));
    d.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    d.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    const time = d.querySelector('.mpf-ring b'), arc = d.querySelector('.mpf-arc'), quit = d.querySelector('.mpf-quit'), bar = quit.querySelector('i');
    const total = Math.max(1, p.end - p.start);
    const upd = () => { const left = p.end - Date.now(); if (left <= 0) return focusEnd(true); time.textContent = mmss(left); arc.setAttribute('stroke-dashoffset', String(C * (1 - left / total))); };
    let t0 = 0;
    const stop = () => { win.clearInterval(focusHold); focusHold = 0; bar.style.width = '0'; };
    quit.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); t0 = Date.now(); focusHold = win.setInterval(() => { const k = (Date.now() - t0) / 2000; bar.style.width = Math.min(100, k * 100) + '%'; if (k >= 1) { stop(); focusEnd(false); } }, 50); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => quit.addEventListener(ev, stop));
    doc.body.appendChild(d); focusEl = d;
    doc.addEventListener('keydown', focusKey, true); doc.addEventListener('focusin', focusIn, true);
    try { if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur(); } catch (e) { /* */ }
    upd(); focusIv = win.setInterval(upd, 250);
  }
  // 脚本加载时: 还在专注中(比如刷新了页面)→ 遮罩恢复; 离开期间已经到点 → 记为完成
  function focusResume() {
    const p = S.pomo; if (!p) return;
    if (p.end > Date.now()) return focusShow();
    focusLogAdd(p, true, p.min); S.pomo = null; saveS(); toast(`${WM} 上一次 ${p.min} 分钟的专注已完成`);
  }
  P.pomo = (o) => {
    const min = o.min || S.pomoMin || 25, today = new Date().toDateString();
    const log = S.pomoLog || [], td = log.filter((x) => new Date(x.ts).toDateString() === today), sum = td.reduce((a, x) => a + (x.min || 0), 0);
    return `<div class="app pomo">${nb('专注')}<div class="body form"><div class="pmh"><b>${min}</b><span>分钟</span></div><div class="pmc">${[15, 25, 45, 60].map((n) => `<a data-act="pomomin" data-n="${n}" class="${n === min ? 'on' : ''}">${n}</a>`).join('')}</div><label>自定义时长(分钟,1~180)<input id="pmn" type="number" inputmode="numeric" value="${min}"></label><label>这段时间要做什么(可不填)<input id="pmt" value="${esc(o.task || '')}" placeholder="例如:背单词 / 写作业 / 睡觉"></label><button data-act="pomostart" style="background:#ff5a4f">开始专注</button><p class="tip">开始后整个酒馆页面(包括小手机)会被锁住,到时间才能继续用;刷新页面也会接着锁。实在要提前结束:长按"放弃"2 秒。</p><label class="tg">结束后告诉 ${esc(soloName())},让 TA 说两句(小手机模式会调用一次 API;正文气泡模式随下一条消息带上)<input type="checkbox" data-set="pomoTalk" ${S.pomoTalk !== false ? 'checked' : ''}><i></i></label><h4>今天专注了 ${sum} 分钟 · ${td.filter((x) => x.ok).length} 次完成</h4>${log.slice(0, 8).map((x) => `<div class="row"><div><b>${x.ok ? '完成' : '放弃'} · ${x.min} 分钟${x.task ? ' · ' + esc(x.task) : ''}</b><p>${new Date(x.ts).toLocaleString()}</p></div></div>`).join('') || '<p class="emp" style="padding:16px">还没有记录</p>'}</div></div>`;
  };
  G.wea = svg('<circle cx="18" cy="18" r="7.500" fill="#ffd60a"/><path d="M15 38a8 8 0 0 1 1.200-15.900A10 10 0 0 1 35.500 25 6.500 6.500 0 0 1 35 38z" fill="#fff"/>');
  G.pomo = svg('<circle cx="24" cy="27" r="14" fill="#fff"/><path d="M24 18v9l6 4" fill="none" stroke="#ff5a4f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 8h10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>');
  G.wb = svg('<path d="M25.500 5c.8 7.500 9.500 11 9.500 21.500a11 11 0 0 1-22 0c0-5.500 3.200-9 5.300-12.300.9 3.200 2.300 4.900 4.400 5.900-.3-5.600.300-10.300 2.800-15.100z" fill="#fff"/>');
  /* ---------- 提醒事项 ----------
     D.rems = [{ id, text, at(现实时间戳), done }]。填的是手机时间, 存的时候减掉手机时间和现实的差值。
     到点: 手机响一下 + 通知; 再让 TA 来提醒一句(小手机模式调一次 API 发微信, 正文模式是在下一次正文里带一句提示) */
  const p2d = (n) => String(n).padStart(2, '0');
  function remFmt(at) { const d = new Date(at + clkOff()), n = pnow(); return (d.toDateString() === n.toDateString() ? '今天' : `${d.getFullYear() !== n.getFullYear() ? d.getFullYear() + '年' : ''}${d.getMonth() + 1}月${d.getDate()}日`) + ` ${p2d(d.getHours())}:${p2d(d.getMinutes())}`; }
  function remHtml() {
    const l = ((D && D.rems) || []).slice().sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.done ? b.at - a.at : a.at - b.at));
    return `<div class="remh">提醒事项<a data-act="remadd">＋ 新提醒</a></div>${l.map((r) => `<div class="row ${r.done ? 'rdone' : ''}"><div><b>${esc(r.text)}</b><p>⏰ ${remFmt(r.at)}${r.done ? ' · 已提醒' : ''}</p></div><small data-act="remdel" data-id="${r.id}">删除</small></div>`).join('') || '<p class="emp" style="padding:14px 0">设一个提醒,到点手机会响</p>'}<label class="tg" style="margin:10px 12px 0">到点时让 ${esc(charName())} 也来提醒我<input type="checkbox" data-set="remTalk" ${S.remTalk !== false ? 'checked' : ''}><i></i></label>`;
  }
  function remText() {
    try {
      if (!D || !au('remTalk')) return '';
      const now = Date.now(), l = (D.rems || []).filter((r) => !r.done && r.at - now < 48 * 3600000).sort((a, b) => a.at - b.at).slice(0, 5);
      if (!l.length) return '';
      return `〔${userName()}手机里的提醒事项(${userName()}跟${charName()}提过,${charName()}记得;快到时间时可以自然地提一句,不用每次都说)〕\n${l.map((r) => `- ${remFmt(r.at)} ${r.text}`).join('\n')}`;
    } catch (e) { return ''; }
  }
  function remCheck() {
    try {
      if (!D || !Array.isArray(D.rems) || focusOn()) return;
      const now = Date.now(), due = D.rems.filter((r) => !r.done && r.at <= now);
      if (!due.length) return;
      due.forEach((r) => { r.done = true; });
      D.rems = D.rems.filter((r) => !r.done || now - r.at < 30 * 864e5).slice(-60);
      saveD(); syncInject();
      ping(true); toast('⏰ 提醒:' + due.map((r) => r.text).join('、')); notify('提醒: ' + due[0].text, '', null, 'memo'); render();
      const fresh = due.filter((r) => now - r.at < 3 * 3600000);   // 过了很久才补响的(比如一直没开酒馆), 就不让 TA 再来说了
      if (!fresh.length || !au('remTalk')) return;
      const what = fresh.map((r) => `"${r.text}"`).join('、');
      if (isMain()) nudge('main', `${userName()}手机上设的提醒到点了:${what}。${charName()}知道这件事,可以在接下来的正文里自然地提醒或催一下`);
      else if (S.api && !busy && !Object.values(typing).some(Boolean) && !doc.body.dataset.generating) reply(soloId(), 0, null, `【提醒】${userName()}之前在手机里设了提醒:${what},现在时间到了。请主动给${userName()}发一两条微信提醒或催一下这件事,语气符合人设和你们现在的关系,不要像闹钟播报。`);
    } catch (e) { console.warn('[小手机] 提醒出错', e); }
  }
  Object.assign(A, {
    remadd: () => {
      const d = new Date(pnow().getTime() + 3600000);
      sheet = `<h3>新提醒</h3><input id="sf0" placeholder="提醒我做什么" maxlength="60"><input id="sf1" type="datetime-local" value="${d.getFullYear()}-${p2d(d.getMonth() + 1)}-${p2d(d.getDate())}T${p2d(d.getHours())}:${p2d(d.getMinutes())}"><div><a data-act="closesheet">取消</a><a class="ok" data-act="sheetok">确定</a></div>`;
      askCb = (text, when) => {
        const t = new Date(when).getTime();
        if (!text) return toast('写一下要提醒什么');
        if (isNaN(t)) return toast('选一个提醒的时间');
        D.rems = (D.rems || []).concat({ id: uid(), text: text.slice(0, 60), at: t - clkOff(), done: false });
        saveD(); syncInject(); remCheck();
      };
      render(); const e = view.querySelector('#sf0'); if (e) e.focus();
    },
    remdel: (d) => { D.rems = (D.rems || []).filter((r) => r.id !== d.id); saveD(); syncInject(); render(); },
    wxgo: async () => { const e = view.querySelector('#wci'), v = e ? e.value.trim() : String(S.wCity || ''); if (!v) { S.wCity = ''; S.wx = null; saveS(); syncInject(); return render(); } if (v !== S.wCity) { S.wCity = v; saveS(); } await wxFetch(true); },
    pomomin: (d) => { const o = top(), t = view.querySelector('#pmt'); o.min = +d.n; if (t) o.task = t.value; render(); },
    pomostart: () => {
      const o = top(), n = view.querySelector('#pmn'), t = view.querySelector('#pmt');
      const min = Math.max(1, Math.min(180, Math.round(+(n && n.value) || o.min || 25))), task = String((t && t.value) || '').trim().slice(0, 40);
      S.pomoMin = min; S.pomo = { start: Date.now(), end: Date.now() + min * 60000, min, task }; saveS(); focusShow();
    },
  });
  // 每分钟: 天气过期了就更新(页面在前台时), 顺便看今天的天气关心发了没有
  const lifeIv = win.setInterval(() => { try { if (doc.visibilityState !== 'hidden' && S.wCity && !focusOn()) { const w = wxNow(); if (!w || Date.now() - w.ts > 3600000) wxFetch(); else wxDaily(); } } catch (e) { /* */ } }, 60000);
  const remIv = win.setInterval(remCheck, 20000);
  setTimeout(remCheck, 4000);
  window.addEventListener('pagehide', () => { win.clearInterval(lifeIv); win.clearInterval(remIv); focusClose(); });
  setTimeout(() => { try { focusResume(); if (S.wCity) wxFetch(); } catch (e) { console.warn('[小手机] 天气/专注启动出错', e); } }, 1200);
