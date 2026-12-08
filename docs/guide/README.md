# 功能介绍图

`1.png` ~ `5.png` 是给玩家看的使用说明(1280 宽),由作者自己拿去发布(帖子、角色卡说明等);小手机里不显示它们。

- 版式和文字在 `guide.html`(`?p=1..5`);`img/` 里是用 `test/preview.html?go=…` 截的真实界面。
- 界面有变化时:先重新截 `img/`,再用无头 Edge 以 2 倍缩放、宽 640 截 `guide.html?p=N`(页面高度写在 `document.title` 里)。
