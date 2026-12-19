<div align="center">
  <img src="src/main/assets/icon.png" width="88" alt="Tidings">
  <h1>Tidings 2.0</h1>
  <p><strong>Never miss a post from the writer who publishes twice a year.</strong></p>
  <p>Follow blogs, news, communities, videos and podcasts in one desktop RSS reader. Pick the sources you love and catch up on your own time.</p>
  <p><strong>Free and open source forever</strong> · Unlimited subscriptions · No account required · Local-first</p>
  <p>
    <a href="https://tidings.info/download/macos?arch=arm64"><strong>Mac · Apple Silicon</strong></a> ·
    <a href="https://tidings.info/download/macos?arch=x64"><strong>Mac · Intel</strong></a>
  </p>
  <p><a href="README.md">简体中文</a> · <a href="#new-to-rss">New to RSS?</a> · <a href="https://github.com/fuxiaoai/tidings-rss">Curated feeds</a> · <a href="https://tidings.info/">Website</a> · <a href="BUILDING.md#english">Build your own</a></p>
</div>

[![Summary above the article](docs/screenshots/ai-summary-en.webp)](docs/screenshots/ai-summary-en.webp)

## New to RSS?

You have a favorite essayist, a weekly podcast and a handful of sites you check every morning. What if you could open one window and see everything they’ve published since your last visit?

**RSS is like a newspaper where you choose the bylines.** Subscribe once and new posts arrive in your reader. Leave a Monday essay unread and it’ll still be waiting on Saturday. Tidings adds no sponsored posts or algorithmic recommendations to your feed. You can take your subscriptions with you if you ever switch readers.

<table>
  <tr>
    <td width="36%" align="center"><img src="docs/screenshots/start-en.png" width="240" alt="Import the Top 200 button in an empty Tidings 2.0 library"></td>
    <td>
      <h3>One click to fill your first library</h3>
      <p>Open Tidings with an empty local library and click <strong>Import the Top 200</strong> in the middle pane. No file download, feed address or account needed.</p>
      <p>Our companion project <a href="https://github.com/fuxiaoai/tidings-rss"><strong>Tidings RSS</strong></a> has picked 200 feeds across 14 topics. While they refresh, pick a category on the left and open a story.</p>
      <p>Prefer a smaller selection? Choose a bundle below or click <strong>+</strong> and paste a favorite blog’s address.</p>
    </td>
  </tr>
</table>

### Start with a topic

An OPML file is a list of subscriptions. Download one below and select **+ → Import OPML** in Tidings. This also works with an existing library. Duplicate addresses are skipped.

| What do you feel like reading? | Get the feeds |
| --- | --- |
| A mix of English and Chinese sources | [Top 200](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-top200.opml) |
| New models, products and experiments | [AI](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-ai.opml) · [Technology media](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-tech-media.opml) |
| Personal essays and long reads | [Chinese independent blogs](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-blogs.opml) |
| An episode for the commute | [Podcasts](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-podcasts.opml) · [Videos](https://github.com/fuxiaoai/tidings-rss/releases/latest/download/tidings-videos.opml) |

[Browse the full catalog](https://github.com/fuxiaoai/tidings-rss) · [A beginner’s guide to RSS](https://github.com/fuxiaoai/tidings-rss/blob/main/RSS-GUIDE.md)

## Ten minutes before work. What’s worth reading?

A dozen outlets covered the same announcement overnight. **Radar** brings the coverage together so you can see what happened, then follow the links to compare different takes. Choose topics to follow and decide how detailed your daily brief should be.

Found an interesting benchmark halfway down a review? Select a passage and ask, “Under what conditions did they get that result?” Keep the article in view while you check the answer.

| See today’s topics | Ask a question in context |
| --- | --- |
| [![Tidings Radar groups unread stories by topic and links back to the reporting](docs/screenshots/ai-radar-en.webp)](docs/screenshots/ai-radar-en.webp) | [![Question and answer alongside the original article](docs/screenshots/ask-article-en.webp)](docs/screenshots/ask-article-en.webp) |

## Read the original, even in another language

Press `T` for a paragraph-by-paragraph translation. Check a phrase, figure or quote against the original without switching tabs. Press `Cmd/Ctrl + Enter` to give a long read the whole window.

[![Original and translated paragraphs in Tidings](docs/screenshots/bilingual-en.webp)](docs/screenshots/bilingual-en.webp)

> **AI is optional.** Add your provider in Settings → AI Provider, then assign models under AI. Once authorized, relevant content goes to the service you choose. It may charge for usage. For manual briefs only, turn off **Generate daily** before granting access. Reading, notes and exports work without AI.

## Find the thought you had last week

You remember a line but can’t recall the headline. Open **Notes**, find the passage you marked and jump back to the paragraph around it. Add your own thoughts as you read, then export the collection as Markdown.

| Select a passage to highlight it | Revisit a note in context |
| --- | --- |
| [![Highlight toolbar, Chinese interface](docs/screenshots/reading-highlights.webp)](docs/screenshots/reading-highlights.webp) | [![Notes beside the original passage, Chinese interface](docs/screenshots/reading-notes.webp)](docs/screenshots/reading-notes.webp) |

Use **Obsidian**? Enable it under Settings → Integrations and select your vault to save an article with its source link. You can also export individual articles as Markdown or PDF.

## Listen while you browse

Start a podcast and switch to an article. The mini player stays in the sidebar. Skip back 15 seconds to catch a name or return to the show notes to follow a link.

[![Podcast controls and sidebar player, Chinese interface](docs/screenshots/podcast-player.webp)](docs/screenshots/podcast-player.webp)

| Pick a video by its thumbnail | Browse a gallery of photo updates |
| --- | --- |
| [![Video cards](docs/screenshots/videos-feed-en.webp)](docs/screenshots/videos-feed-en.webp) | [![Photo feed](docs/screenshots/images-feed-en.webp)](docs/screenshots/images-feed-en.webp) |

<details>
<summary><strong>Read the replies, too</strong></summary>

Supported forums show replies under the original post. Press `B` to open the original site when full text or embedded playback is unavailable.

![Forum thread and replies](docs/screenshots/forum-en.webp)

</details>

## Install and use Tidings

- **Mac** Open Apple menu → About This Mac. Choose [Apple Silicon](https://tidings.info/download/macos?arch=arm64) for M-series chips or [Intel](https://tidings.info/download/macos?arch=x64) for Intel processors. Requires macOS 12 or later. Unzip one archive and drag Tidings.app into Applications. The builds are not notarized by Apple, so macOS may block them. Check the [release and SHA-256 digests](https://github.com/fuxiaoai/tidings/releases/latest) or [build from source](BUILDING.md#english).
- **Windows** Follow the [source and build guide](BUILDING.md#english). Keep the generated Tidings folder together and run `Tidings.exe`.
- **Migration and sync** Back up your library first. OPML transfers subscriptions only. Notes and read status stay behind. Connect your own FreshRSS server in Settings → Sync accounts if you want to sync. Importing into FreshRSS writes to that server.
- **Shortcuts** Use `J` / `K` to navigate, `M` to toggle read status, `Cmd/Ctrl + G` to search and `B` to open the original.

<details>
<summary><strong>Where does my data go?</strong></summary>

Your library lives in `~/Library/Application Support/TidingsReader` on macOS or `%APPDATA%\TidingsReader` on Windows. Keep OPML and configuration exports private. They may contain personal feed URLs, local paths and optional credentials.

The starter feeds are added only when you choose to import them. Refreshing, fetching full text and loading media contact the relevant sites. Adding a failing `rsshub.app` feed may send its route and query to public mirrors. Use a trusted private instance for private content.

</details>

## Get involved

[Build](BUILDING.md#english) · [Contribute](CONTRIBUTING.md#english) · [Report an issue](https://github.com/fuxiaoai/tidings/issues) · [Suggest a feed](https://github.com/fuxiaoai/tidings-rss/blob/main/CONTRIBUTING.md)

Tidings 2.0 is maintained by **fuxiaoai** under the [Apache License 2.0](LICENSE). Commercial use is permitted. Include the license when redistributing, retain applicable attribution notices and mark modified files. See [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY_NOTICES.md). Contact [fxapps@163.com](mailto:fxapps@163.com).

## Friends

[FuXiao Apps · Personal site](https://fxapp.cc/) · [DirDeck · File mind maps](https://dirdeck.com/)
