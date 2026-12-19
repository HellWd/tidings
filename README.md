<div align="center">
  <img src="src/main/assets/icon.png" width="88" alt="Tidings">
  <h1>Tidings 2.0</h1>
  <p><strong>喜欢的作者，哪怕半年只写一篇，也别错过。</strong></p>
  <p>把博客、新闻、公众号、视频和播客收进同一个 RSS 阅读器。你来选读什么，Tidings 帮你跟进更新。</p>
  <p><strong>永久开源免费</strong> · 不限订阅 · 无需注册</p>
  <p>
    <a href="https://tidings.info/download/macos?arch=arm64"><strong>Mac 下载 · Apple 芯片</strong></a>　·　
    <a href="https://tidings.info/download/macos?arch=x64"><strong>Mac 下载 · Intel</strong></a>
  </p>
  <p><a href="README.en.md">English</a> · <a href="#第一次用-rss">新手入门</a> · <a href="https://github.com/fuxiaoai/tidings-rss/blob/main/README.zh-CN.md">精选订阅源</a> · <a href="https://tidings.info/">官网</a> · <a href="BUILDING.md">构建</a></p>
</div>

[![文章顶部的 AI 总结](docs/screenshots/ai-summary-zh.webp)](docs/screenshots/ai-summary-zh.webp)

## 第一次用 RSS？

想想你每天会打开的几个地方。一个很少更新的独立博客，一档每周一更的播客，还有几个常看的技术社区。以前你得挨个去看，才能知道今天有没有新内容。

**RSS 像一份由你自己选作者的报纸。** 订阅一次，以后有更新就会出现在阅读器里。周一没空看的文章，周末可以回到未读列表接着看。Tidings 不往列表里插推荐帖或信息流广告。哪天想换个阅读器，还能把订阅清单一起带走。

<table>
  <tr>
    <td width="36%" align="center"><img src="docs/screenshots/start-zh.png" width="240" alt="Tidings 2.0 空阅读库中的一键导入精选 200 按钮"></td>
    <td>
      <h3>第一次打开，点一下就有内容可读</h3>
      <p>在空阅读库的中间栏点击 <strong>一键导入精选 200</strong>。无需找地址、下载文件或注册账号。</p>
      <p>配套项目 <a href="https://github.com/fuxiaoai/tidings-rss/blob/main/README.zh-CN.md"><strong>Tidings RSS</strong></a> 已经把 200 个订阅源整理成 14 个主题。导入后，Tidings 会在后台刷新。点开左边感兴趣的分类，选一篇文章开始读。</p>
      <p>想从小一点的清单开始？选下面的主题包，或点 <strong>＋</strong> 粘贴你常看的博客地址。</p>
    </td>
  </tr>
</table>

### 先挑你喜欢的几类

OPML 是一份订阅清单。下载后，在 Tidings 里点 **＋ → 导入 OPML**，选择刚下载的文件即可。已有订阅的读者也可以用这个方法补充内容，重复地址会自动跳过。

| 最近想读什么 | 下载订阅清单 |
| --- | --- |
| 想从不同领域各挑几篇 | [精选 200](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-top200.opml) |
| 想跟进新模型，也想看独立开发者怎么用 | [AI](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-ai.opml) · [科技媒体](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-tech-media.opml) |
| 想读点个人经历、观点和长文 | [中文独立博客](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-blogs.opml) |
| 通勤时听一期，晚饭后看一集 | [播客](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-podcasts.opml) · [视频](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-videos.opml) |

[浏览 Tidings RSS 全部主题和来源](https://github.com/fuxiaoai/tidings-rss/blob/main/README.zh-CN.md) · [RSS 入门指南](https://github.com/fuxiaoai/tidings-rss/blob/main/RSS-GUIDE.zh-CN.md)

## 早上只有十分钟，先读哪一篇？

同一场发布会，十几家媒体都写了报道。打开 **信息雷达**，相关报道会归到同一个主题下。先看发生了什么，再点进原文，对照不同作者的判断。你也可以写下自己关注的话题，调整每天简报的详略。

碰到一篇很长的测评，先看摘要。对其中一句有疑问？选中它，直接问「这个结论是在哪些条件下测出来的？」原文就在旁边，随时可以对照。

| 先看今天有哪些话题 | 带着原文继续问 |
| --- | --- |
| [![Tidings 信息雷达将今天的未读文章按主题整理，点击来源就能回到原文](docs/screenshots/ai-radar-zh.webp)](docs/screenshots/ai-radar-zh.webp) | [![在文章旁边展开问答窗口](docs/screenshots/ask-article-zh.webp)](docs/screenshots/ask-article-zh.webp) |

## 等中文报道，还是直接读第一手资料？

遇到英文博客、论文或产品公告，按 `T` 打开翻译。原文和译文逐段排在一起，术语、数字和作者的原话都能就地核对。按 `⌘ / Ctrl + Enter` 收起列表，留出整个窗口读长文。

[![双语阅读，原文和译文按段落交错显示](docs/screenshots/bilingual-zh.webp)](docs/screenshots/bilingual-zh.webp)

> **AI 按需使用。** 在「设置 → AI Provider」添加自己的服务，再到「AI」里为雷达、翻译、总结和问答选择模型。授权后，相关内容会发给你选的服务，可能产生费用。只想手动生成简报，可以先关闭「每日自动生成」。不用 AI 也能订阅、阅读、记笔记和导出。

## 读过的好文章，下次用得上

下次写文章，想起上周读到的一个观点，却忘了标题。打开**笔记**，找到当时划的那句话，点一下就能回到原文。选中文字时还可以写下自己的想法，日后一起导出为 Markdown。

| 看到好句子，选中就能划线 | 从笔记回到当时的上下文 |
| --- | --- |
| [![选中文字后划线、写想法或问 AI](docs/screenshots/reading-highlights.webp)](docs/screenshots/reading-highlights.webp) | [![笔记列表与原文中的划线位置](docs/screenshots/reading-notes.webp)](docs/screenshots/reading-notes.webp) |

用 **Obsidian** 整理资料？在「设置 → 三方集成」里启用它，选好仓库目录，就能把文章和原文链接直接存进去。单篇文章也能导出为 Markdown 或 PDF。

## 一边听播客，一边翻今天的更新

播放一集播客，再切回文章。侧栏的小播放器会继续播放，遇到没听清的地方可以退回 15 秒。想细看节目里提到的内容，随时切回节目介绍。

[![Tidings 播客播放界面和侧栏迷你播放器](docs/screenshots/podcast-player.webp)](docs/screenshots/podcast-player.webp)

| 看视频，先从封面挑一集 | 逛图片，连着看一组作品 |
| --- | --- |
| [![视频订阅卡片](docs/screenshots/videos-feed-zh.webp)](docs/screenshots/videos-feed-zh.webp) | [![图片订阅瀑布流](docs/screenshots/images-feed-zh.webp)](docs/screenshots/images-feed-zh.webp) |

<details>
<summary><strong>还喜欢逛论坛？展开看看帖子和回帖</strong></summary>

对于支持的社区，帖子下面就能读到回复。站点限制全文或嵌入播放时，按 `B` 在浏览器里打开原文。

![论坛主题与回复](docs/screenshots/forum-zh.webp)

</details>

## 安装与日常使用

- **Mac** 打开苹果菜单 →「关于本机」。M 系列选 [Apple 芯片版](https://tidings.info/download/macos?arch=arm64)，Intel 处理器选 [Intel 版](https://tidings.info/download/macos?arch=x64)。支持 macOS 12 及以上。解压一个 ZIP，将 Tidings.app 拖入「应用程序」。当前包未经 Apple 公证，系统可能阻止打开。可核对 [Release 和 SHA-256](https://github.com/fuxiaoai/tidings/releases/latest)，或[自己构建](BUILDING.md)。
- **Windows** 目前提供[源码运行与构建指南](BUILDING.md)。构建后保留整个 Tidings 文件夹，打开 `Tidings.exe`。
- **迁移与同步** 旧版用户请先备份数据。可用 OPML 迁移订阅列表，划线和阅读记录不在 OPML 中。需要跨设备同步时，在「设置 → 同步账户」连接自己的 FreshRSS 服务器。导入到 FreshRSS 会写入该服务器。
- **常用快捷键** `J` / `K` 切换文章，`M` 切换已读，`⌘ / Ctrl + G` 全局搜索。按 `B` 打开原文。

<details>
<summary><strong>我的数据保存在哪里？</strong></summary>

阅读库默认在 macOS 的 `~/Library/Application Support/TidingsReader` 或 Windows 的 `%APPDATA%\TidingsReader`。请妥善保管 OPML 和配置导出，它们可能含私人订阅地址、本机路径或可选凭据。

只有主动导入精选清单后，应用才会订阅这些来源。刷新、提取全文和加载媒体会访问相关站点。添加 `rsshub.app` 地址失败时，应用可能向公共备用实例发送路由和查询参数。私有内容请使用可信的自建实例。

</details>

## 参与项目

[构建指南](BUILDING.md) · [二次开发与贡献](CONTRIBUTING.md) · [反馈问题](https://github.com/fuxiaoai/tidings/issues) · [推荐订阅源](https://github.com/fuxiaoai/tidings-rss/blob/main/CONTRIBUTING.zh-CN.md)

Tidings 2.0 由 **fuxiaoai** 维护，采用 [Apache License 2.0](LICENSE)，允许商用。分发时请附上许可证，保留适用的署名和声明，并标明修改过的文件。详见 [NOTICE](NOTICE) 与 [第三方声明](THIRD_PARTY_NOTICES.md)。联系 [fxapps@163.com](mailto:fxapps@163.com)。

## 友链

[福晓 Apps · 个人网站](https://fxapp.cc/)　·　[DirDeck · 文件思维导图](https://dirdeck.com/)
