# yuyu-phone（鱼鱼小手机）

SillyTavern 酒馆助手（Tavern Helper / JS-Slash-Runner）脚本：一个 shadow DOM 里的 iOS 风格小手机。

## 结构

整个脚本是**一个大 IIFE**，按文件名顺序把 `src/NN-*.js` 逐字节拼接而成（不是 ES 模块，所有文件共享同一个作用域；`00-core.js` 开头是 `(function () {`，`99-boot.js` 结尾是 `})();`）。**只改 `src/`，不要改 `dist/`**。

| 文件 | 内容 |
|---|---|
| `src/00-core.js` | 小工具、设置 `S`（localStorage + 酒馆服务器同步 `pushS`/`saveS`）、聊天数据 `D`（`loadD`/`flushD`/`saveD`） |
| `src/10-stickers.js` | 表情包数据（一行 2 万字符，基本不用读）、`findStk` |
| `src/20-ai.js` | `ai()`、人设锁定、JSON 解析、`xfetch`（跨域代理兜底）、`fetchModels` |
| `src/30-wechat.js` | 同步注入 `syncInject`、微信解析 `parseReply`、`reply()`、发到正文 |
| `src/40-social.js` | 朋友圈/小红书/X 生成、评论、生图 `genImage`/`uploadData` |
| `src/50-voice.js` | `tts()`：MiniMax（`ttsMinimax`）/ ElevenLabs（`ttsEleven`、`elVoiceList`）、`speak()` |
| `src/60-music.js` | 查找定位、音乐播放、一起听、共享歌单 |
| `src/70-shell.js` | 界面骨架和**主 CSS（一行 3.8 万字符）**、布局、`pickFile`/`pickImg` |
| `src/80-pages-main.js` | 主屏、微信、聊天、社交、音乐、设置页 `P.set` |
| `src/81-pages-more.js` | 群聊、通话、TA 的手机、日历、购物、锁屏 |
| `src/82-pages-read-game.js` | 阅读、游戏 |
| `src/90-actions.js` | `render()`、事件表 `A`、点击/输入/change 监听、拖动 |
| `src/95-inline.js` | 正文气泡：`inlinePrompt`、`LINE`/`USERLINE`、`transform`、`scanInline`、`importInline`、气泡 CSS |
| `src/96-block.js` | 微信拉黑(`setBlock`、`blockText` 写进提示词、`blockJudge` 小手机模式按人设判断会不会来加)、好友申请 `D.freq`(`addFreq`/`fqDo`、`P.freq`)、正文里"被拒收"标记 `markRej`、悬浮球静置变淡 `ballWake` |
| `src/96-life.js` | 天气(`wxFetch`、`wxText` 写进提示词、`wxDaily` 每日关心、`P.wea`)和番茄钟(`focusShow` 遮罩、`focusEnd`、`P.pomo`);用 `Object.assign(A, …)` 加自己的事件 |
| `src/97-news.js` | 更新报告 `NEWS`(有值得告诉玩家的更新时在最前面加一条)、`showNews` |
| `src/99-boot.js` | `boot()`、`afterLoad()`(本机备份恢复 / 按正文重建 / 对账)、酒馆事件绑定、卸载清理、版本号 |
| `docs/guide/` | 功能介绍图 `1~5.png`(作者自己拿去发布用, 不在小手机里显示)和源文件 `guide.html`(见里面的 README) |
| `src/loader.js` | 加载器（不参与拼接）：从 jsDelivr 镜像拉 `dist/phone.js` 并运行，带本地缓存 |
| `meta.json` | 脚本导出的外壳（名字、id、按钮、info），`content` 由构建填入；`loader` 字段是加载器脚本自己的 id 和名字（和完整版分开，两个可以同时导入），不会出现在导出文件里 |

改动前先用 Grep 定位函数，再只读相关文件的相关行；`10-stickers.js` 和 `70-shell.js` 的超长行不要整行读。

## 构建 / 测试 / 发布

本机没有 node / python，用 PowerShell 和无头 Edge。

```bash
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1   # 生成 dist/
./test/check.sh ../dist/phone.js                                 # 语法检查，输出 SYNTAX_OK
# 冒烟测试（假酒馆环境），看 RESULT…END 之间的输出，ERRORS 应只有测试自身的 MISSING .lock
cd test && timeout 100 "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless --disable-gpu --allow-file-access-from-files --virtual-time-budget=40000 --dump-dom "file:///$(pwd -W)/smoke13.html" 2>/dev/null | sed -n '/RESULT/,/END/p'
```

发布：改 `src` → 把 `00-core.js` 开头的 `yuyu-build:N` 加 1(加载器靠它判断新旧,不加的话用户收不到更新;给玩家看的版本号是 `ver(build)`:build 33 = V1.0,每次 +0.1,43 = V2.0;其余版本号都由构建从它推导:代码里的 `__BUILD__`、`meta.json` info 里的 `vN`、`manifest.json` 的 `version`,不要手改)→ 构建 → 测试 → commit（`dist/` 也要提交，jsDelivr 从仓库读）→ push → 访问 `https://purge.jsdelivr.net/gh/anngibiera951-debug/yuyu-phone@main/dist/phone.js` 刷新缓存。

正文导入的内容靠"来源对账"保持和正文一致:`D.sig[楼层]` 是导入时这一楼文字的指纹,`reconcile()`(`95-inline.js`)发现文字变了就清掉重导,不依赖酒馆事件。`test/smoke25.html` 覆盖这部分(第二轮加 `?keep`,要和第一轮共用同一个浏览器用户目录,测本机备份恢复)。`test/preview.html?go=…` 是各页面的截图预览。

角色名有三层:`cardName()` 是酒馆角色卡名(按卡存的设置 `S.cav/S.persona/S.cast/S.shared/S.plans` 都用它当键);`charName()` 是这个聊天的主角色(`D.mainName`,没设就是卡名;模拟器/世界卡用 `setMain()` 指定并合并联系人);`dname(c)` 是界面显示名(备注名 `c.alias` 优先)。提示词和正文认人用 `charName()`/`cname(c)`,不要用 `dname`。

## 约定

- 文件一律 UTF-8 无 BOM；`build.ps1` 只能用 ASCII。
- 不要把任何 API 密钥写进仓库；导出数据时 `SECRET` 里的键会被剔除。
- 成人向内容的提示词里“所有人物必须是成年人”的限制不能去掉。
- 版权水印 `WM` 和作者署名保持原样。
