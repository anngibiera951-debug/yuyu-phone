  /* ---------- 更新报告 ---------- */
  const BUILD = +'__BUILD__' || 0;
  // 有值得告诉玩家的更新时在最前面加一条(v 写当时的 build 号, 显示时用 ver() 换成 V1.0 这种); 弹窗只显示最新的一条;
  // 设置 → 本次更新 里: 最新一条展开, 之前的折叠(带小红点, 点开过就消失), 只保留最近 NEWS_KEEP 条;
  // 再早的只显示 s(20 字以内的一句话), 没写 s 的不显示 —— 一条快掉出最近 10 条时, 给它补一个 s 并可以删掉 items
  const NEWS_KEEP = 10;
  // 只是小修小补、不加条目的版本不会弹窗
  const NEWS = [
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
    { v: 41, date: '2026-12-13', items: [
      '正文里的微信群消息会显示成一张群聊卡片(群名、人数、头像、名字、气泡,和真的微信群一样),并且直接进手机里的那个群;手机里没有这个群会自动建。写法:【群聊】发言人→群名:内容',
      '修复:群名比较长(比如带书名号的项目群)时,正文里的群消息不显示成气泡',
      '设置里新增"角色自主行为":TA 主动发微信、来电、发表情包、加好友、偷看手机、写日记、听歌搭话、到点提醒都收在这里,上面有一个总开关,关掉后里面的全部不生效',
      '新开关:TA 可以发表情包(关掉后 TA 不再发表情包)',
      '新开关:剧情里的角色可以主动加我微信(正文里新认识的人会发好友申请,在"新的朋友"里通过或拒绝)',
      'NovelAI 生图支持最新的 V5 模型(nai-diffusion-5-full 等),在 设置 → 生图 → 选择模型 里选;NovelAI 和 MiniMax 的模型名都可以手填,官方出了新型号直接填名字就能用',
    ] },
    { v: 40, date: '2026-12-12', items: [
      '语音多了一种接法:OpenAI 兼容接口(中转站 / 自建的语音服务)。设置 → AI 接口、生图与语音 → 语音服务商里选它,填接口地址、密钥、模型和音色就能朗读',
    ] },
    { v: 39, date: '2026-12-12', items: [
      '设置重新整理成 7 个大类:外观和自定义美化放在一起,人设 / 多人卡和日期时间放在一起,AI 接口、生图、语音放在一起,聊天模式和通知铃声放在一起;里面的选项一个没少',
      '去掉了"全部展开"',
    ] },
    { v: 38, date: '2026-12-11', items: [
      'TA 的手机 → 购物 换成了淘宝"我的订单"的样子:店铺、订单状态、商品图(点一下生成)、实付款;以前生成的记录不用重来',
      'TA 的手机相册点 ↻ 刷新时,已经画出来的照片会留着(新照片排在前面,最多留 20 张),不会白画;重新生成正当壁纸的那张照片时,壁纸跟着换成新图',
      '备注名现在到处都生效:通知、锁屏、群里的发言人、搜索、查找、正文气泡上的名字',
      '修复:给模拟器 / 世界卡指定主角色后,"TA 的聊天"标题里主角色的名字出现两次',
      'TA 购物记录里的外卖订单认得更准了',
    ] },
    { v: 35, date: '2026-12-11', items: [
      'TA 的手机相册可以出图了:设置 → 生图 填好接口后,点照片就能生成;打开"自动生成配图"的话,刷新相册会自动一张张画出来',
      'TA 的手机可以换壁纸:TA 相册里的照片、你自己相册里的图都能设成 TA 的壁纸;TA 拍到你的照片,有一半可能被 TA 自己设成壁纸',
      '设置 → 生图 新增"我的外貌"(所有角色卡通用):画到你的时候会带上。聊天 ＋ 里新增"拍照",写一句描述就生成一张你的照片发给 TA',
      '能出图的地方都能生图了:TA 在微信里发的 [图片](小手机里和正文气泡里都是点一下生成,开了自动生成配图会自己画)、TA 和别人的聊天、你发帖时的"AI 生成配图"、聊天里的外卖 / 购物卡片(点卡片上的小图)、TA 购物记录里的商品。设置 → 生图 里还能写"TA 的外貌"(每张角色卡各写各的),画到 TA 时前后一致',
      '购物换成了淘宝那样的两列瀑布流:有促销标签、优惠前价格、已售数量,点进去是商品详情页(发货、保障、划重点、评价),商品图也能生成',
    ] },
    { v: 33, date: '2026-12-11', items: [
      '版本号换了写法:从这一版起叫 V1.0,之后 V1.1、V1.2 … 到 V1.9 的下一版是 V2.0',
      '设置 → 本次更新 里,之前的更新收成一行一行的,没看过的带小红点,点一下展开详情,看过红点就消失;只保留最近 10 次更新',
    ] },
    { v: 32, date: '2026-12-11', items: [
      '模拟器 / 世界卡可以指定主角色了:卡名是"XX模拟器"时,聊天右上角 ··· → 改角色名,或在某个联系人的 ··· 里点"设为主角色"(会把 TA 的聊天记录和手机内容并进主聊天)。之后主聊天、TA 的手机、备忘录、提醒都用这个角色的名字。这类卡第一次打开微信时会主动问一次',
      '新增备注名:聊天右上角 ··· → 备注名,只改手机里显示的名字,不影响剧情',
      'TA 的手机换了新样子:先是 TA 的主屏,点图标进备忘录、照片、Safari、购物、朋友圈,备忘录和照片可以点开看',
      '修复:正文里的 [收款] / [退回] 被重 roll 掉后,那笔转账会变回待收款,记的账也撤回',
      '修复:以前写在正文里、被收进小红书的【微博】旧帖,现在会自动搬到微博',
    ] },
    { v: 31, date: '2026-12-11', items: [
      '悬浮球不碰它几秒后会自动变淡(贴在屏幕边上时更淡),不再挡正文;碰一下就恢复',
      '新增拉黑:聊天右上角 ··· → 拉黑;正文气泡里点对方的头像也能拉黑。拉黑后收不到对方的微信,正文里 TA 发来的气泡会显示"被拒收"',
      '被拉黑的人会不会重新来加你,由 TA 的人设决定:会的话,好友申请出现在 微信 → 新的朋友(正文气泡里是一张申请卡片),可以通过或拒绝;黑名单也在这里管理',
    ] },
    { v: 30, date: '2026-12-10', items: [
      '微博回来了:主屏新增微博,顶上是热搜榜(点 ↻ 刷新),点一条热搜能看这个词条下面大家在说什么;正文里写的【微博】也会收进这里。设置 → 社交平台 可以给微博写自定义提示词',
      '新增提醒事项:在 备忘录 或 日历 里点"＋ 新提醒",写上要做的事和时间;到点手机会响,TA 也会来提醒你(不想让 TA 提醒可以关掉)',
    ] },
    { v: 29, date: '2026-12-10', items: [
      '正文里的小红书 / X / 微博 / 朋友圈:帖子和它的评论合成一张卡片显示;评论进手机后挂在帖子下面,不再变成单独的帖子(旧楼层可以在 设置 → 数据与诊断 → 从正文重建)',
      '新增 设置 → 日期与时间:手机可以用现实时间,也可以给当前聊天设一个剧情里的日期时间(可以让时间停住),AI 也会知道"现在"是什么时候',
      '小红书、X 的帖子和评论区也会显示你给这个人设的头像',
    ] },
    { v: 28, date: '2026-12-09', items: [
      '修复:正文里 TA 和别人先后给你发消息时,前半段被收进"TA 的聊天"、你这边只剩后半段(已经错位的,可以在 设置 → 数据与诊断 → 从正文重建)',
      '头像统一:朋友圈、群聊里的发言人、"TA 的聊天"里的 NPC,都会用你在通讯录里给这个人设的头像;"TA 的聊天"里也能直接换头像',
      '主屏的朋友圈图标收进微信了(微信底部的"朋友圈"),新动态的红点显示在微信图标上',
      '可以自己写提示词:设置 → AI 接口 里的"自定义提示词 / 破限词";设置 → 社交平台 里小红书和 X 各有一个自定义提示词',
    ] },
    { v: 27, date: '2026-12-08', items: [
      '新 App「天气」:填上你所在的城市,主屏显示实时天气和未来几天;TA 也会知道你那边的冷暖,在聊天和剧情里提醒你加衣、带伞',
      '小手机模式下,TA 每天会主动发一次微信关心天气(天气 App 里可以关;每天多调用一次 API)',
      '新 App「专注」(番茄钟):开始后酒馆和小手机会被锁住,到时间才能继续用;刷新也会接着锁,实在要提前结束就长按"放弃"2 秒',
      '专注结束后 TA 会来说两句(可以关)',
    ] },
    { v: 25, date: '2026-12-08', items: [
      '正文气泡:重 roll、切换、编辑、删除楼层后,手机里的微信和朋友圈会跟着更新,不再留着上一次的内容',
      '数据更稳:每次保存都在本机留一份备份,酒馆重启没存上时自动恢复;手机空了还能按正文找回(设置 → 数据与诊断 → 从正文重建)',
      '朋友圈:新的在上、先发的在下;发圈和评论的人会记得之前发过什么;正文里可以写"评论人→发圈的人"给朋友圈留评论',
      '朋友圈 / 小红书 / X 新增「管理」:批量删帖、逐条删评论、清空点赞',
      'AI 不会再替你点赞、评论;关掉"允许 AI 替我发帖"后,正文里替你发的帖也不会进手机',
      '换头像可以自己裁剪:拖动、缩放选出要用的那一块',
      '正文里的位置卡片和微信里的样子统一了',
      '新增更新报告(就是这个):以后每次更新了什么都会在这里告诉你',
    ] },
    { v: 24, date: '2026-12-07', items: ['看大图更容易关闭:点任意位置、点 ✕ 或往下滑', '修复滑动后第一次点击无效'] },
    { v: 23, date: '2026-12-07', items: ['看大图改在手机屏幕内显示,不再超出小手机'] },
    { v: 22, date: '2026-12-07', s: '自定义美化(CSS)', items: ['自定义美化:可以填写 / 上传 CSS,下载模板,导出分享'] },
    { v: 21, date: '2026-12-07', s: '设置页毛玻璃风格', items: ['设置页统一为毛玻璃风格'] },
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
