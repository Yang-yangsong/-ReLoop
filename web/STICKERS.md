# 转场私信表情

- 「卷仔」为本项目原创 SVG 与 CSS 动画，见 `src/RollSticker.vue`。
- 「动图」选用 Google 的 [Animated Noto Emoji](https://googlefonts.github.io/noto-emoji-animation/)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。源文件地址为 `https://fonts.gstatic.com/s/e/notoemoji/latest/{Unicode 小写十六进制码位}/512.webp`。本项目缩放、抽帧、压缩并提取静帧。文件见 `public/stickers/noto`。
- 「小蟹」使用 Turbo87 的 [Animated Ferris](https://github.com/Turbo87/animated-ferris/tree/8ab2523c20d70d44ca780efb66ec8c41e9b28c29)，基于 Karen Rustad Tölva 的公共领域绘图，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。[Telegram 原表情包](https://t.me/addstickers/ferris_rs) 的 23 个矢量动画通过 rlottie 渲染成透明循环 WebP，并提取静帧，见 `public/stickers/ferris`。

私信使用第一行的固定标签解析表情，后续行保留配文。历史消息只识别本地清单中完整匹配的标签。添加新表情时请保留原标签。

启动本机预览后，在项目根目录执行 `node web/scripts/stickers.mjs`。测试使用两个隔离窗口和内存数据库，检查双端消息收发、重试、历史记录、动效偏好和布局。
