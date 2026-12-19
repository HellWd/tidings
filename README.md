# Tidings

**把博客、论坛、图片、视频和播客放进同一个桌面阅读器。**

[English](#english) · [下载安装](#下载安装) · [自己构建](BUILDING.md) · [二次开发与贡献](CONTRIBUTING.md) · [MIT](LICENSE)

Tidings 支持 macOS 和 Windows，能订阅 RSS、Atom 和 JSON Feed。你来选信息源，Tidings 把更新收进本机阅读库。打开应用，左边选订阅，中间浏览标题，右边读正文。遇到长文，按 `⌘/Ctrl + Enter` 隐藏列表，专心读完这一篇。

- **按内容换读法。** 看图时浏览瀑布流，找视频时翻卡片，读论坛时展开支持站点的回帖。播客可以快进、回退 15 秒，切到另一篇文章后还能用侧栏播放器继续听。
- **从划线回到原文。** 选中一段话，划线或写下想法。以后从笔记列表点回上下文，或将笔记导出为 Markdown。单篇文章也能导出为 Markdown、PDF，或直接存到 Obsidian。
- **从未读里挑出今天值得看的内容。** 可选的「信息雷达」把相关报道归到同一主题，保留原文入口。你可以调整关注话题、屏蔽话题和摘要格式，也可以选用自己的模型翻译、总结或追问选中的段落。

本地阅读无需注册、付费或配置 AI。已有 FreshRSS 服务器的读者可以按需连接。

## 下载安装

在 [Releases](https://github.com/fuxiaoai/tidings/releases) 中展开对应版本的 **Assets**。如果只看到 Source code，那是源码，请按[构建指南](BUILDING.md)运行。

**Mac** 点击屏幕左上角的苹果菜单 →「关于本机」，按下表只下载一个 ZIP。双击解压，把 `Tidings.app` 拖进「应用程序」。

| 关于本机 | 选择文件名以此结尾的包 |
| --- | --- |
| 芯片为 Apple M 系列 | `macOS-Apple-Silicon-arm64.zip` |
| 处理器为 Intel | `macOS-Intel-x64.zip` |

**Windows** 如果版本提供 Windows 压缩包，先全部解压，再打开文件夹中的 `Tidings.exe`。请保留同目录的其他文件。也可以[在 Windows 上自行构建](BUILDING.md)。

## 第一次阅读

1. 点击 **＋**，粘贴博客首页或订阅地址。多个地址每行一个。已有其他阅读器的订阅列表，可以选择「导入 OPML」。第一次试用建议把目标选为本地。
2. 等后台刷新完成，选中一篇文章。用 `J` / `K` 切换文章，`M` 切换已读状态，`⌘/Ctrl + G` 全局搜索。遇到无法提取全文或播放的站点，按 `B` 用浏览器打开原文。
3. 在「设置 → 订阅源」管理订阅。在「设置 → 三方集成」启用 Obsidian 并选择仓库目录，之后即可在文章工具栏导出。
4. 需要同步时，在「设置 → 同步账户」填写 FreshRSS 服务器地址、用户名和 **API 密码**。导入 OPML 时请核对目标账户，选中 FreshRSS 会写入服务器。

## 数据与隐私

- **阅读库** 默认保存在 macOS 的 `~/Library/Application Support/TidingsReader` 或 Windows 的 `%APPDATA%\TidingsReader`。开发、试用时可[指定独立目录](BUILDING.md)。OPML 可能含私人订阅链接，配置导出可能包含本机路径和可选的密钥，请勿公开分享。
- **网络请求** 刷新、加载图片、提取全文和播放媒体会访问相应站点。添加 `rsshub.app` 地址失败时，应用可能将路由和查询参数发送到公共备用实例以检测可用性。私有内容请使用受信任的自建实例。
- **AI** 在「设置 → AI Provider」配置服务和模型，再到「AI」为各项任务选择模型。授权前请确认接收内容的服务和可能产生的费用。信息雷达的「每日自动生成」默认开启，配置并授权后会在本地时间 09:00 处理未读内容，错过时可在下次启动补跑。只想手动使用时，请在授权前关闭该选项。

## 从源码启动

安装 [Node.js 24](https://nodejs.org/) 和随附的 npm。解压源码，在含有 `package.json` 的目录打开终端，逐行运行。

```sh
npm ci
npm start
```

[构建指南](BUILDING.md)介绍环境准备、隔离阅读库、分架构打包和产物校验。[贡献指南](CONTRIBUTING.md)从修改一个快捷键开始，说明代码结构和测试方法。代码采用 [MIT 许可](LICENSE)，另见[第三方声明](THIRD_PARTY_NOTICES.md)。

由 **fuxiaoai** 维护 · [fxapps@163.com](mailto:fxapps@163.com)

## English

**Tidings brings blogs, discussions, photos, videos and podcasts into one desktop reader for macOS and Windows.** Subscribe to RSS, Atom and JSON Feed. Pick a feed on the left, scan headlines in the middle and read on the right. Press `Cmd/Ctrl + Enter` to focus on a long article.

- Browse photo grids and video cards, read replies on supported forums and keep a podcast playing in the sidebar as you switch articles. Skip forward or back 15 seconds.
- Highlight a passage and add a thought. Revisit it in context from your notes or export notes as Markdown. Save articles as Markdown, PDF or directly to an Obsidian vault.
- Optional Radar groups unread stories by topic and links back to the sources. Choose topics, customize the brief or use your own model for translation, summaries and questions.

### Install and read

Open [Releases](https://github.com/fuxiaoai/tidings/releases) and expand **Assets**. If only source archives are available, follow the [build guide](BUILDING.md#english).

- **Mac** Open Apple menu → About This Mac. Pick just one ZIP ending in `macOS-Apple-Silicon-arm64.zip` for an Apple M chip or `macOS-Intel-x64.zip` for Intel. Unzip it and drag `Tidings.app` into Applications.
- **Windows** If a Windows archive is available, extract the entire folder and run `Tidings.exe`. Keep its neighboring files together.

Click **+** and paste a site or feed URL, one per line, or import OPML into your local library. Use `J` / `K` to navigate, `M` to toggle read status, `Cmd/Ctrl + G` to search and `B` to open the original. Enable Obsidian under Settings → Integrations and select your vault.

### Your data

Local reading requires no account, payment or AI key. Your library lives in `~/Library/Application Support/TidingsReader` on macOS or `%APPDATA%\TidingsReader` on Windows. Keep OPML and configuration exports private. They can contain personal feed URLs, local paths and optional credentials.

Refreshing feeds, fetching full text and loading media contact the relevant sites. When adding a failing `rsshub.app` feed, Tidings may probe public mirrors with its route and query. Use a trusted private instance for private content. For optional FreshRSS sync, enter the server URL, username and API password under Settings → Sync accounts. Choosing that account for OPML import writes to the server.

For AI, configure a provider and assign models in Settings. Review what will be sent and any provider costs before granting access. Radar defaults to daily generation at 09:00 local time once configured and authorized. Missed runs can resume at startup. Turn off **Generate daily** before granting access for manual use only.

### Run from source

Install [Node.js 24](https://nodejs.org/) with npm. In the directory containing `package.json`, run `npm ci` and then `npm start`. See [builds and isolated profiles](BUILDING.md#english), [development and tests](CONTRIBUTING.md#english), the [MIT license](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

Maintained by **fuxiaoai** · [fxapps@163.com](mailto:fxapps@163.com)
