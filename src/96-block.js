  /* ---------- 微信拉黑 + 好友申请 ----------
     c.blocked = 拉黑的时刻, c.blockAt = 拉黑时正文已有的楼层数(这之后的楼层里 TA 发的微信算"被拒收");
     c.rejR = 以前拉黑过的楼层区间(移出黑名单后, 那段时间里被拒收的消息也不会补进来)。
     D.freq = [{ id, name, msg, ts, st: new / ok / no / gone, src }] 好友申请。
     拉黑以后对方会不会重新来加: 小手机模式调一次 API 按人设判断; 正文模式写进提示里, 由正文的 AI 决定, 想加就写一行【微信】名字:[好友申请]验证消息 */
  function isRej(c, id) { return !!c && !c.group && ((!!c.blocked && id >= (c.blockAt || 0)) || (c.rejR || []).some((r) => id >= r[0] && id < r[1])); }
  function fqNew() { try { return ((D && D.freq) || []).filter((f) => f.st === 'new').length; } catch (e) { return 0; } }
  function blockText() {
    try {
      if (!D) return '';
      const bl = D.contacts.filter((c) => c.blocked && !c.group); if (!bl.length) return '';
      const u = userName();
      const one = (c) => { const n = cname(c), fs = (D.freq || []).filter((f) => f.name === n && f.ts >= c.blocked), wait = fs.some((f) => f.st === 'new'), no = fs.filter((f) => f.st === 'no').length, min = Math.round((Date.now() - c.blocked) / 60000); return `${n}(${min < 2 ? '刚刚拉黑' : min < 120 ? min + ' 分钟前拉黑' : Math.round(min / 60) + ' 小时前拉黑'}${wait ? `;已经发了好友申请,${u}还没处理` : no ? `;发过 ${no} 次好友申请,都被${u}拒绝了` : ''})`; };
      return `〔微信黑名单〕${u}在微信上把 ${bl.map(one).join('、')} 拉黑了。被拉黑的人给${u}发微信会显示"消息已发出,但被对方拒收了",${u}收不到。TA 发现自己被拉黑后怎么反应、会不会主动重新加${u}为好友,由 TA 的人设、和${u}的关系以及之前发生的事决定(有人马上低头求和,有人嘴硬不理,有人过一阵才来加,有人被拒绝后就不再加)。${inlineOn() ? `决定重新加好友时,在正文里单独写一行:【微信】名字:[好友申请]验证消息。申请被通过之前,TA 发的其它微信${u}都收不到;已经发了申请还没被处理时不要重复发。` : ''}`;
    } catch (e) { return ''; }
  }
  function addFreq(name, msg, src, quiet) {
    if (!D || !name || isMe(name)) return null;
    const c = D.contacts.find((x) => !x.group && cname(x) === name);
    if (c && !c.blocked) return null;   // 本来就是好友
    D.freq = D.freq || [];
    if (src != null && D.freq.some((f) => f.src === src && f.name === name)) return null;   // 这一楼的申请已经处理过了
    let f = D.freq.find((x) => x.name === name && x.st === 'new');
    msg = String(msg || '').trim().slice(0, 60) || '我是' + name;
    if (f) { f.msg = msg; f.ts = Date.now(); if (src != null) f.src = src; }
    else { f = { id: uid(), name, msg, ts: Date.now(), st: 'new' }; if (src != null) f.src = src; D.freq.unshift(f); D.freq.length = Math.min(D.freq.length, 30); }
    if (!quiet) notify(`${name}: 请求添加你为朋友`, '', src, 'wx');
    saveD(); syncInject(); badge(); if (shown) render();
    return f;
  }
  // 小手机模式: 被拉黑的人按人设决定要不要来加(调用一次 API)。申请被拒绝后还会再判断, 最多 3 次
  async function blockJudge(c, again) {
    const dref = D, name = cname(c);
    await sleep(again ? 5000 + Math.random() * 5000 : 3000 + Math.random() * 3000);
    try {
      if (D !== dref || !c.blocked || isMain() || !S.api) return;
      const fs = (D.freq || []).filter((f) => f.name === name && f.ts >= c.blocked), no = fs.filter((f) => f.st === 'no').length;
      if (no >= 3 || fs.some((f) => f.st === 'new')) return;
      const hist = chatOf(c.id).filter((m) => m.from !== 'sys').slice(-16).map((m) => line(m, c)).join('\n');
      const sys = `【手机微信模式】现在不是写小说。${userName()}刚刚在微信上把「${name}」拉黑了${c.note ? `(「${name}」的设定:${c.note})` : ''}${castNote(name) ? `(${castNote(name)})` : ''}。「${name}」再发消息时会看到"消息已发出,但被对方拒收了"。${no ? `「${name}」之前已经发过 ${no} 次好友申请,都被${userName()}拒绝了。` : ''}
请根据「${name}」的人设、和${userName()}的关系、以及拉黑前发生的事,判断「${name}」${no ? '被拒绝之后还会不会再' : '发现自己被拉黑后会不会主动重新'}申请加${userName()}为好友:有人会马上低头求和,有人嘴硬不理,有人自尊心强或者无所谓就不会加。要符合人设,不要为了剧情强行加。
只输出 JSON,不要其他文字:{"add":true 或 false,"msg":"好友申请里的验证消息(以「${name}」的口吻,30字以内;不加时留空)"}`;
      const j = await aiJSON(sys, `【拉黑前的微信聊天记录】\n${hist || '(暂无)'}`);
      if (D !== dref || !c.blocked) return;
      if (j && (j.add === true || j.add === 'true' || j.add === 1)) { delete c.bjNo; addFreq(name, j.msg); }
      else { c.bjNo = 1; saveD(); if (shown) render(); }
    } catch (e) { if (e !== CANCEL) console.warn('[小手机] 拉黑后的判断出错', e); }
  }
  function setBlock(c, on, via) {
    if (!D || !c || c.group) return;
    const name = cname(c), n = (ctx().chat || []).length;
    if (on) {
      if (c.blocked) return;
      c.blocked = Date.now(); c.blockAt = n; c.unread = 0; delete c.bjNo;
      notes = notes.filter((x) => x.cid !== c.id);
      push(c.id, { from: 'sys', type: 'text', text: `你已将"${name}"加入黑名单,不会再收到对方的消息` });
      if (!isMain() && S.api && au('freqOn')) blockJudge(c);
    } else {
      if (!c.blocked) return;
      if (n > (c.blockAt || 0)) c.rejR = (c.rejR || []).concat([[c.blockAt || 0, n]]).slice(-10);
      delete c.blocked; delete c.blockAt; delete c.bjNo;
      (D.freq || []).forEach((f) => { if (f.name === name && f.st === 'new') f.st = via === 'ok' ? 'ok' : 'gone'; });
      push(c.id, { from: 'sys', type: 'text', text: via === 'ok' ? `你已添加了${name},现在可以开始聊天了` : `你已将"${name}"移出黑名单` });
      if (!isMain() && S.api && via === 'ok') reply(c.id, 0, null, `【提示】${userName()}之前把你拉黑了,刚刚通过了你的好友申请。请按人设和你们现在的关系,给${userName()}发一两条微信。`);
    }
    saveD(); syncInject(); markRej(); badge(); refreshChat(); if (shown) render();
  }
  function fqDo(id, ok) {
    const f = ((D && D.freq) || []).find((x) => x.id === id && x.st === 'new'); if (!f) return false;
    let c = D.contacts.find((x) => !x.group && cname(x) === f.name);
    if (ok) {
      if (c) setBlock(c, false, 'ok');
      else { c = { id: uid(), name: f.name, note: '' }; D.contacts.push(c); push(c.id, { from: 'sys', type: 'text', text: `你已添加了${f.name},现在可以开始聊天了` }); }
      // "通过朋友验证"里填的备注 / 电话 / 标签 / 备忘存到联系人上
      if (c) { if (f.note) c.alias = String(f.note).slice(0, 20); if (f.phone) c.phone = f.phone; if (f.tag) c.tags = [f.tag]; if (f.memoText) c.fqMemo = f.memoText; }
      f.st = 'ok';
    } else { f.st = 'no'; if (c && c.blocked && !isMain() && S.api && au('freqOn')) blockJudge(c, true); }
    saveD(); syncInject(); badge(); if (shown) render();
    return true;
  }
  // 微信列表最上面的"新的朋友"(旧版用; 现在在通讯录里)
  function fqRow() {
    const n = fqNew(), bl = D.contacts.filter((c) => c.blocked).length, f = (D.freq || [])[0];
    if (!(D.freq || []).length && !bl) return '';
    return `<div class="row" data-act="freq"><span class="av" style="background:#fa9d3b;color:#fff">${ico('person-2-fill', 'width:24px;height:24px')}</span><div><b>新的朋友</b><p>${n && f ? esc(f.name + ': ' + f.msg) : bl ? `黑名单 ${bl} 人` : '没有新的申请'}</p></div><small>${n ? `<em>${n}</em>` : ''}</small></div>`;
  }
  const fqSt = { ok: '已添加', no: '已拒绝', gone: '已过期' };
  const blRow = (c) => `<div class="row">${av(cavatar(c), dname(c))}<div><b>${esc(dname(c))}</b><p>${(D.freq || []).some((f) => f.name === cname(c) && f.st === 'new') ? '发来了好友申请' : c.bjNo ? '对方暂时没有来加你' : '已拉黑'}</p></div><small data-act="unblk" data-cid="${c.id}" style="color:#576b95;font-size:14px">移出</small></div>`;
  // 新的朋友(仿微信): 每条申请一行, 新的右边一个绿色"接受"按钮; 点进去是"通过朋友验证"(备注/验证消息/电话/标签/备忘/照片)
  P.freq = (o) => {
    const bl = D.contacts.filter((c) => c.blocked);
    if (o.blk) return `<div class="app fqpage">${nb('黑名单')}<div class="body">${bl.map(blRow).join('') || '<p class="emp" style="padding:26px 0">黑名单是空的<br>聊天右上角 ··· 里可以拉黑</p>'}<p class="tip">拉黑后收不到对方的消息。对方会不会重新来加你,由 TA 的人设决定${isMain() ? '(正文模式下由正文的 AI 在接下来的剧情里决定)' : ''}。</p></div></div>`;
    return `<div class="app fqpage">${nb('新的朋友')}<div class="body">${(D.freq || []).map((f) => `<div class="row fq" data-act="fqopen" data-id="${f.id}">${av(nameAv(f.name), f.name)}<div><b>${esc(f.name)}</b><p>${esc(f.msg)}</p></div>${f.st === 'new' ? `<span class="fqb"><a data-act="fqok" data-id="${f.id}">接受</a></span>` : `<small>${fqSt[f.st] || ''}</small>`}</div>`).join('') || '<p class="emp" style="padding:26px 0">还没有好友申请</p>'}<div class="remh">黑名单</div>${bl.map(blRow).join('') || '<p class="emp" style="padding:16px 0">黑名单是空的</p>'}<p class="tip">拉黑后收不到对方的消息。对方会不会重新来加你,由 TA 的人设决定${isMain() ? '(正文模式下由正文的 AI 在接下来的剧情里决定)' : ''}。</p></div></div>`;
  };
  // 通过朋友验证(仿微信): 备注 / 验证消息 / 电话 / 标签 / 备忘 / 照片, 底部绿色"完成"; 也可以拒绝
  P.fq = (o) => {
    const f = ((D && D.freq) || []).find((x) => x.id === o.id); if (!f) return P.freq({});
    const done = f.st !== 'new', nm = f.note ? esc(f.note) : esc(f.name);
    return `<div class="app fqpage fqdet">${nb('通过朋友验证')}<div class="body">
<div class="fqtop">${av(nameAv(f.name), f.name)}<div><b>${nm}</b><p>请求添加你为朋友</p></div></div>
<div class="fqcard"><div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="note"><label>备注</label><div class="v">${f.note ? esc(f.note) : '<span class="ph">添加备注</span>'}</div></div></div>
<div class="fqmsg"><em>验证消息</em><p>${esc(f.msg)}</p><small>选词填入 <u>${esc(f.name)}</u> 的备注和标签</small></div>
<div class="fqcard">
  <div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="phone"><label>电话</label><div class="v">${f.phone ? esc(f.phone) : '<span class="ph">＋添加电话</span>'}</div></div>
  <div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="tag"><label>标签</label><div class="v">${f.tag ? esc(f.tag) : '<span class="ph">添加标签</span>'}<small>›</small></div></div>
  <div class="fqrow" data-act="fqset" data-id="${f.id}" data-k="memo"><label>备忘</label><div class="v">${f.memoText ? esc(f.memoText) : '<span class="ph">添加备忘</span>'}<small>›</small></div></div>
  <div class="fqrow" data-act="fqphoto" data-id="${f.id}"><label>照片</label><div class="v">${f.photo ? `<img src="${esc(f.photo)}">` : '<span class="ph">添加照片</span>'}<small>›</small></div></div>
</div>
${done ? `<p class="fqdone2">${fqSt[f.st] || '已处理'}</p>` : `<div class="fqbtns"><button class="fqdone" data-act="fqdone" data-id="${f.id}">完成</button><a class="fqrej" data-act="fqrej" data-id="${f.id}">拒绝申请</a></div>`}
</div></div>`;
  };
  Object.assign(A, {
    blk: () => { sheet = null; const c = contact(top().cid); setBlock(c, !c.blocked); },
    unblk: (d) => setBlock(D.contacts.find((c) => c.id === d.cid), false),
    freq: () => go({ p: 'freq' }),
    fqok: (d) => { fqDo(d.id, true); },
    fqno: (d) => { fqDo(d.id, false); },
    fqopen: (d) => { if ((D.freq || []).some((f) => f.id === d.id)) go({ p: 'fq', id: d.id }); },
    fqdone: (d) => { if (fqDo(d.id, true)) { const i = nav.length - 1; if (top().p === 'fq') { nav.pop(); render(); } } },
    fqrej: (d) => { fqDo(d.id, false); },
    fqset: (d) => {
      const f = ((D.freq) || []).find((x) => x.id === d.id); if (!f) return;
      const M = { note: ['备注名(通过后显示的名字;留空 = 去掉)', '例如:妈妈 / 同事小王', f.note], phone: ['电话', '手机号或座机', f.phone], tag: ['标签', '例如:同事 / 家人 / 同学', f.tag], memo: ['备忘', '描述、提醒…', f.memoText] }[d.k]; if (!M) return;
      const key = d.k === 'memo' ? 'memoText' : d.k;
      ask(M[0], [M[1]], (v) => { const f2 = (D.freq || []).find((x) => x.id === d.id); if (!f2) return; if (v) f2[key] = v.slice(0, 60); else delete f2[key]; saveD(); if (top().p === 'fq') render(); }, [M[2] || '']);
    },
    fqphoto: (d) => { pickImg(360, (u) => { const f = (D.freq || []).find((x) => x.id === d.id); if (!f) return; f.photo = u; saveD(); if (top().p === 'fq') render(); }); },
  });
  /* 正文里: 拉黑之后的楼层中, 被拉黑的人发来的微信气泡标成"被拒收"。
     只给楼层加一个属性 + 一段样式, 不改气泡本身的 HTML(否则会被当成正文变了而重新渲染) */
  let rejCss = null, rejOn = false;
  function markRej() {
    try {
      if (!D) return;
      const cs = D.contacts.filter((c) => !c.group && (c.blocked || (c.rejR || []).length));
      if (!cs.length && !rejOn) return;
      rejOn = cs.length > 0;
      if (!rejCss) { rejCss = doc.getElementById('myphone-rej') || doc.createElement('style'); rejCss.id = 'myphone-rej'; doc.head.appendChild(rejCss); }
      const q = (s) => String(s).replace(/["\\]/g, '\\$&');
      const css = cs.map((c) => { const n = q(cname(c)), sel = `#chat .mes[data-mprej*="|${n}|"] .mp-r[data-n="${n}"]:not(.mp-me):not(.mp-s):not(.mp-fqr)`; return `${sel}>div::after{content:"消息已发出,但被对方拒收了";display:block;margin-top:4px;font-size:12px;line-height:1.4;color:#9a9a9e}${sel}>div>em::after{content:"!";display:inline-block;margin-left:6px;width:15px;height:15px;border-radius:50%;background:#fa5151;color:#fff;font:700 11px/15px sans-serif;text-align:center;vertical-align:1px}${sel}{opacity:.72!important}`; }).join('');
      if (rejCss.textContent !== css) rejCss.textContent = css;
      doc.querySelectorAll('#chat .mes').forEach((el) => { const id = +el.getAttribute('mesid'), v = cs.filter((c) => isRej(c, id)).map((c) => cname(c)), s = v.length ? '|' + v.join('|') + '|' : ''; if ((el.dataset.mprej || '') !== s) { if (s) el.dataset.mprej = s; else delete el.dataset.mprej; } });
    } catch (e) { /* */ }
  }
  const rejIv = win.setInterval(markRej, 2000);
  /* ---------- 悬浮球: 不碰它几秒后自动变淡(贴着屏幕左右边缘时更淡、更快), 不挡正文; 碰一下恢复 ---------- */
  let dimT = 0;
  function ballWake() {
    try {
      ball.classList.remove('dim'); clearTimeout(dimT);
      const r = ball.getBoundingClientRect(), edge = r.width > 0 && (r.left < 18 || r.right > win.innerWidth - 18);
      ball.classList.toggle('edge', edge);
      dimT = setTimeout(() => ball.classList.add('dim'), edge ? 900 : 2600);
    } catch (e) { /* */ }
  }
  ['pointerdown', 'pointerup', 'pointerenter', 'pointermove', 'click'].forEach((ev) => ball.addEventListener(ev, ballWake));
  win.addEventListener('resize', ballWake);
  setTimeout(ballWake, 800);
  window.addEventListener('pagehide', () => { win.clearInterval(rejIv); clearTimeout(dimT); });
