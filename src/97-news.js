  /* ---------- 更新报告 ---------- */
  const BUILD = +'__BUILD__' || 0;
  // 有值得告诉玩家的更新时在最前面加一条(v 写当时的 build 号, 显示时用 ver() 换成 V1.0 这种); 弹窗只显示最新的一条;
  // 设置 → 本次更新 里: 最新一条展开, 之前的折叠(带小红点, 点开过就消失), 只保留最近 NEWS_KEEP 条;
  // 再早的只显示 s(20 字以内的一句话), 没写 s 的不显示 —— 一条快掉出最近 10 条时, 给它补一个 s 并可以删掉 items
  const NEWS_KEEP = 10;
  // 只是小修小补、不加条目的版本不会弹窗
  const NEWS = [
    { v: 51, date: '2026-12-28', items: [
      '修复:聊天里"我"的头像变成一块白(或没显示)的问题——现在优先用酒馆聊天里你自己消息旁边的那个头像,找不到再看酒馆的用户头像列表和设置里的头像;都没有就显示昵称第一个字',
      '设置 → 个人资料 新增"现在用的头像":一眼看出现在用的是酒馆头像还是你上传的;上传过的话旁边有"改回酒馆头像"一键清掉',
      '更新日志瘦身:只保留最近 10 次更新的完整内容,更早的版本各自收成一句话(V1.0 以前的全收起来了),脚本小了一圈',
    ] },
    { v: 50, date: '2026-12-28', items: [
      '微信/通讯录/发现/我的页面恢复了左上角返回箭头;另外新增手势:从手机屏幕左边缘往右滑 = 返回(iOS 那种滑动手势)——聊天里滑一下回到微信列表,再滑一下回到主屏,微信/通讯录/发现/我 滑一下直接回主屏。扫雷、俄罗斯方块、贪吃蛇和 2048 里不生效',
      '微信底部的"我"改成了仿微信的个人页:顶部显示我的头像、昵称和微信号,下面是 钱包 / 朋友圈 / 设置 入口(点顶部也能直接进设置)',
      '修复:我的头像在有些酒馆里显示不出来的问题(换了更稳的读取方式,找不到时还会试着从聊天记录里"我"的消息头像取)',
    ] },
    { v: 49, date: '2026-12-26', items: [
      '游戏里新增:俄罗斯方块、贪吃蛇、扫雷(不调用 API)。俄罗斯方块和贪吃蛇用屏幕按键、滑动或键盘方向键玩;扫雷可以切"插旗模式",电脑上右键也能插旗',
      '主屏图标可以自己换了:设置 → 外观与美化 → 主屏图标美化,点任意 App 图标,可以上传自己的图片,或者用 emoji / 1~2 个字加个背景色。改完主屏立刻生效,TA 的手机里同名的 App 也会跟着换',
      '设置界面重做成了 iOS 分组列表的样子:每个设置项一张圆角卡片,说明文字变成小标题,开关、输入框、按钮统一了样式',
      '通讯录来了(仿微信):微信底部变成了 微信 / 通讯录 / 发现 / 我 四个 tab。通讯录里有搜索、新的朋友、群聊、黑名单,下面按首字母 A–Z 分组列出联系人,右边有字母索引',
      '"新的朋友"仿微信重做了:点开一条申请进入"通过朋友验证"页,可以填备注、电话、标签、备忘、照片,点"完成"通过;也可以拒绝',
      'AI 识图改成跟着聊天用的 AI 接口和模型走,不再单独填识图接口:用的模型能看图(如 gpt-4o、gemini-2.5-flash、qwen-vl-max、glm-4v、claude 3.5 以上)就能识图,不能看图会提示失败,发图照旧手写描述',
      '电子书支持更多格式:除了 txt,现在还能导入 md、html、epub、docx(在浏览器里直接解出文字,章节、目录照常可用)',
      '修复:给 TA 的手机设了生成的壁纸后没有铺满全屏(只显示成一小块)的问题',
      '整体 UI 又向 iOS 靠拢了一些:字体、微信列表的行高和头像圆角、导航栏、底部分段条都调得更接近原生',
    ] },
    { v: 48, date: '2026-12-26', items: [
      '新功能 AI 识图:在聊天里点 ＋ → 图片 选好照片后,AI 先看图把内容写下来,预填在描述框里(可以改),再发给 TA —— TA 就知道照片里是什么了,能接着照片的内容回你;正文气泡模式下这段描述也会写进正文',
      '长按聊天里的图片(TA 发的或你发的)有"AI 识图";相册里看照片时也能点"AI 识图",结果会记在这张照片上',
      '识图用的是 OpenAI 兼容的 /chat/completions 接口,模型要支持看图(如 gpt-4o、gemini-2.5-flash、qwen-vl-max、glm-4v)。设置 → AI 接口、生图与语音 → AI 识图 里填接口地址、密钥、模型;留空会用"独立 API"里的配置',
      '默认开着"AI 识图";没配置识图接口时发图照旧手写描述,不会报错。识图会多调用一次 API,可以在设置里关掉',
    ] },
    { v: 47, date: '2026-12-16', items: [
      '修复:正文里把手机里聊过的话又写了一遍时,手机里会多出重复的消息;没写收件人时还可能记到别人聊天里。现在正文 AI 复述已有的消息不再重复记',
      '修复:引用消息时 emoji 被截成半个字符,个别接口会因此报 failed to read request body',
      '修复:点立即更新时,正在进行的那次回复不会在更新后把旧数据写回来',
    ] },
    { v: 46, date: '2026-12-15', items: [
      '正文里的语音 / 视频通话:电话里的每一句显示成一条通话气泡(和微信语音条一样穿插在正文中间,带一个小电话标记),打过来、挂断、未接是一行小字;开着语音时点一下气泡,会按说话人的音色读出来',
      '认的写法:【通话】【电话】【语音通话】【视频通话】开头的行,或者微信行里的 [来电] [打电话] [语音通话] [视频通话] [挂断] [未接] [拒接]',
      '小手机里只留一条通话记录(语音通话 / 未接来电),通话内容在正文里看',
    ] },
    { v: 45, date: '2026-12-15', items: [
      '生图可以和 柏宝绘(ST-BaiBai-Image,包括二创版 R3)联动:设置 → 生图 → 生图服务 选"柏宝绘联动",小手机里所有生图都交给柏宝绘来画,用的是你在柏宝绘里配好的后端、出图方案和画师串,这边不用再填 Key',
      '联动时生成的图可以同时存进柏宝绘的图库;小手机里没填"TA 的外貌"时,会用柏宝绘角色库里同名角色的外貌',
    ] },
    { v: 44, date: '2026-12-15', items: [
      '翻译不再额外调用 API:开着"外语消息带翻译"时,AI 写外语消息会顺手把译文附在后面(和 X 帖子一样),点"翻译"直接显示。不需要时把开关关掉,AI 就不写译文',
      '以前的消息、自己发的外语消息没有自带译文;想翻这些,可以在 设置 → 聊天模式 里另外打开"用 API 翻译"(默认关)',
    ] },
    { v: 43, date: '2026-12-15', items: [
      '以后更新不用刷新页面了:有新版本时会提示,到 设置 → 立即更新 点一下,小手机当场换成新版本(聊天和数据都在)。也可以随时点"检查更新"',
      '不会自己偷偷更新,什么时候换由你决定;正在生成回复时会让你等这条回完',
      '刷新页面的老办法照样能用',
    ] },
    { v: 42, date: '2026-12-15', items: [
      '外语消息可以翻译了:小手机里,外语气泡右下角有一个蓝色的"翻译",点一下译文出现在气泡下面;正文气泡直接点一下气泡。再点一下收起',
      '开关和"翻译成什么语言"在 设置 → 聊天与通知 → 聊天模式 里(默认开,默认翻成简体中文;每条翻译调用一次 API,翻过的会记住)',
      '正文里的微信群:群名由 AI 按剧情起,第一次出现时写清成员;我不在的群会收进"TA 的聊天"',
    ] },
    { v: 41, date: '2026-12-13', s: '角色自主行为开关、群聊、NAI V5' },
    { v: 40, date: '2026-12-12', s: '语音可选OpenAI兼容接口' },
    { v: 39, date: '2026-12-12', s: '设置整理成7个大类' },
    { v: 38, date: '2026-12-11', s: 'TA相册刷新保留已画照片' },
    { v: 35, date: '2026-12-11', s: 'TA相册可出图、换壁纸、购物瀑布流' },
    { v: 33, date: '2026-12-11', s: '版本号改叫V1.0;旧更新折叠' },
    { v: 32, date: '2026-12-11', s: '可指定主角色、备注名;TA手机换新样' },
    { v: 31, date: '2026-12-11', s: '拉黑、好友申请、悬浮球变淡' },
    { v: 30, date: '2026-12-10', s: '微博回归(热搜榜)、提醒事项' },
    { v: 29, date: '2026-12-10', s: '正文帖子+评论合成卡片;剧情时间' },
    { v: 28, date: '2026-12-09', s: '头像统一、自定义提示词' },
    { v: 27, date: '2026-12-08', s: '新App:天气、专注(番茄钟)' },
    { v: 25, date: '2026-12-08', s: '正文对账、本机备份、朋友圈管理' },
    { v: 24, date: '2026-12-07', s: '看大图更易关闭' },
    { v: 23, date: '2026-12-07', s: '看大图限制在手机屏幕内' },
    { v: 22, date: '2026-12-07', s: '自定义美化(CSS)' },
    { v: 21, date: '2026-12-07', s: '设置页毛玻璃风格' },
  ];
  let newsPending = false;
  /* 盖在手机屏幕上的卡片(不走 sheet: 切换聊天时 sheet 会被清掉)。all = 从设置里点进来, 连最近几版一起显示 */
  function showNews(all) {
    const old = root.getElementById('myphone-news'); if (old) old.remove();
    const mk = (tag, css, txt) => { const e = doc.createElement(tag); e.style.cssText = css; if (txt) e.textContent = txt; return e; };
    const d = mk('div', 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:59;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)'); d.id = 'myphone-news';
    const card = mk('div', 'width:312px;max-height:78%;display:flex;flex-direction:column;border-radius:20px;background:rgba(252,252,253,.97);color:#1c1c1e;box-shadow:0 18px 50px rgba(0,0,0,.35);overflow:hidden;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif');
    const head = mk('div', 'padding:20px 20px 10px;text-align:center');
    head.appendChild(mk('div', 'display:inline-block;padding:2px 10px;border-radius:10px;background:#ff9500;color:#fff;font-size:11.5px;font-weight:600;letter-spacing:.5px', 'V' + ver(NEWS[0].v) + ' · ' + NEWS[0].date));
    head.appendChild(mk('div', 'margin-top:8px;font-size:18px;font-weight:700', WM + ' 更新了什么'));
    const body = mk('div', 'flex:1;min-height:0;overflow-y:auto;padding:2px 20px 6px;-webkit-overflow-scrolling:touch');
    const item = (box, t, cur) => { const r = mk('div', 'display:flex;gap:9px;padding:6px 0;font-size:13.5px;line-height:1.5'); r.appendChild(mk('i', 'flex:none;width:6px;height:6px;margin-top:8px;border-radius:50%;background:' + (cur ? '#ff9500' : '#c7c7cc'))); r.appendChild(mk('span', 'flex:1;min-width:0', t)); box.appendChild(r); };
    NEWS[0].items.forEach((t) => item(body, t, true));
    if (all) {
      // 之前的更新: 只留最近 NEWS_KEEP 版, 折叠成一行(没点开过的带小红点), 点一下展开; 更早的只剩一句话
      const read = S.newsRead || {};
      if (NEWS.length > 1) body.appendChild(mk('div', 'margin:14px 0 4px;font-size:12px;font-weight:600;color:#8e8e93', '之前的更新'));
      NEWS.slice(1, NEWS_KEEP).forEach((n) => {
        const h = mk('div', 'display:flex;align-items:center;gap:7px;padding:10px 0;border-top:.5px solid #e5e5ea;font-size:13.5px;font-weight:600;cursor:pointer');
        const dot = mk('i', 'flex:none;width:7px;height:7px;border-radius:50%;background:#ff3b30;visibility:' + (read[n.v] ? 'hidden' : 'visible'));
        const arr = mk('span', 'flex:none;color:#c7c7cc;font-size:16px;font-weight:400;transition:transform .15s', '›');
        h.appendChild(mk('span', 'flex:none', 'V' + ver(n.v))); h.appendChild(mk('span', 'flex:1;font-weight:400;font-size:12px;color:#8e8e93', n.date)); h.appendChild(dot); h.appendChild(arr);
        const box = mk('div', 'display:none;padding:0 0 6px');
        n.items.forEach((t) => item(box, t, false));
        h.dataset.nv = n.v;
        h.addEventListener('click', () => {
          const open = box.style.display === 'none'; box.style.display = open ? 'block' : 'none'; arr.style.transform = open ? 'rotate(90deg)' : '';
          if (open && !(S.newsRead || {})[n.v]) { dot.style.visibility = 'hidden'; S.newsRead = S.newsRead || {}; S.newsRead[n.v] = 1; Object.keys(S.newsRead).forEach((k) => { if (!NEWS.slice(1, NEWS_KEEP).some((x) => String(x.v) === k)) delete S.newsRead[k]; }); saveS(); }
        });
        body.appendChild(h); body.appendChild(box);
      });
      const older = NEWS.slice(NEWS_KEEP).filter((n) => n.s);
      if (older.length) { body.appendChild(mk('div', 'margin:12px 0 4px;padding-top:10px;border-top:.5px solid #e5e5ea;font-size:12px;font-weight:600;color:#8e8e93', '更早')); older.forEach((n) => body.appendChild(mk('div', 'padding:2px 0;font-size:12px;line-height:1.5;color:#8e8e93', 'V' + ver(n.v) + '  ' + String(n.s).slice(0, 20)))); }
    }
    const foot = mk('div', 'padding:10px 20px 16px;text-align:center');
    const ok = mk('a', 'display:block;padding:11px 0;border-radius:13px;background:#007aff;color:#fff;font-size:15.5px;font-weight:600;cursor:pointer', '知道了');
    foot.appendChild(ok);
    if (!all) foot.appendChild(mk('div', 'margin-top:8px;font-size:11.5px;color:#8e8e93', '以后可以在 设置 → 本次更新 里再看'));
    const close = () => { d.remove(); if ((S.seenBuild || 0) < BUILD) { S.seenBuild = BUILD; saveS(); } };
    ['pointerdown', 'pointerup', 'click', 'mousedown', 'touchstart'].forEach((ev) => d.addEventListener(ev, (e) => e.stopPropagation()));
    ok.addEventListener('click', close);
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
    card.appendChild(head); card.appendChild(body); card.appendChild(foot); d.appendChild(card); $('.scr').appendChild(d);
  }
  function newsCheck() { if (!newsPending || !shown) return; newsPending = false; showNews(false); }
