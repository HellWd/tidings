const path = require('node:path');

const TITLE_BAR_HEIGHT = 32;
const NOTIFICATION_INTERVAL_MS = 30 * 60 * 1000;
const TRAY_ICON = path.join(__dirname, 'assets', 'tray.ico');
// One 32px cell per badge: 0 is a plain dot, 1 to 99 are numbers, 100 is "99+".
const BADGE_SHEET = path.join(__dirname, 'assets', 'taskbar-badges.png');
const BADGE_SIZE = 32;
const BADGE_COLUMNS = 16;

const COPY = {
  'zh-CN': {
    open: '打开 Tidings',
    refresh: '刷新全部订阅',
    quit: '退出 Tidings',
    unread: (count) => `${count} 篇未读`,
    hintTitle: 'Tidings 仍在后台运行',
    hintBody: '订阅会继续刷新。点击托盘图标可重新打开，右键可退出；也可在「设置 → 通用」中改为关闭窗口时直接退出。',
    newArticles: (count) => `${count} 篇新文章`,
    updateTitle: (version) => `Tidings ${version} 可以更新了`,
    updateBody: '打开「设置 → 关于」即可更新。',
    feedSeparator: '、',
    moreFeeds: (names, count) => `${names}等 ${count} 个订阅源`
  },
  'en-US': {
    open: 'Open Tidings',
    refresh: 'Refresh all feeds',
    quit: 'Quit Tidings',
    unread: (count) => `${count} unread`,
    hintTitle: 'Tidings is still running',
    hintBody: 'Feeds keep refreshing. Click the tray icon to reopen, or right-click it to quit. You can change this in Settings → General.',
    updateTitle: (version) => `Tidings ${version} is available`,
    updateBody: 'Open Settings → About to update.',
    newArticles: (count) => (count === 1 ? '1 new article' : `${count} new articles`),
    feedSeparator: ', ',
    moreFeeds: (names, count) => `${names} and more (${count} feeds)`
  }
};

function titleBarOverlay(dark) {
  // Transparent, so dialogs that dim the page dim the area behind the buttons too.
  return { color: '#00000000', symbolColor: dark ? '#e6e6e6' : '#3a3a3a', height: TITLE_BAR_HEIGHT };
}

function badgeCell(badge = {}) {
  if (!badge.enabled || !badge.unread) return null;
  return badge.icon === 'dot' ? 0 : Math.min(100, badge.unread);
}

// Articles a feed gained since its last refresh. A new subscription brings its
// whole history along, which is not news.
function newArticleSummary(results = []) {
  let count = 0;
  const feeds = [];
  for (const result of results) {
    if (!result?.ok || result.initialFetch || result.duplicate) continue;
    const added = Math.max(0, (Number(result.inserted) || 0) - (Number(result.autoRead) || 0));
    if (!added) continue;
    count += added;
    if (result.title && !feeds.includes(result.title)) feeds.push(result.title);
  }
  return { count, feeds };
}

// The parts of the app that live in the Windows shell: the tray icon, the
// taskbar badge, notifications, and the window that hides instead of closing.
class WindowsShell {
  constructor({ Tray, Menu, nativeImage, getSettings, onOpen, onRefresh, onQuit, onHintShown, isQuitting, now = Date.now }) {
    Object.assign(this, { Tray, Menu, nativeImage, getSettings, onOpen, onRefresh, onQuit, onHintShown, isQuitting, now });
    this.tray = null;
    this.win = null;
    this.badge = null;
    this.badgeSheet = null;
    this.pending = { count: 0, feeds: [] };
    this.lastNotifiedAt = -Infinity;
  }

  get copy() {
    return this.getSettings()?.general?.language === 'zh-CN' ? COPY['zh-CN'] : COPY['en-US'];
  }

  get hidesOnClose() {
    return !!this.tray && this.getSettings()?.general?.closeToTray !== false;
  }

  start() {
    this.tray = new this.Tray(TRAY_ICON);
    this.tray.on('click', () => this.onOpen());
    this.tray.on('balloon-click', () => this.onOpen());
    this.refreshLabels();
  }

  stop() {
    this.tray?.destroy();
    this.tray = null;
  }

  refreshLabels() {
    if (!this.tray) return;
    const { copy } = this;
    this.tray.setToolTip(this.badge?.unread ? `Tidings · ${copy.unread(this.badge.unread)}` : 'Tidings');
    const menu = this.Menu.buildFromTemplate([
      { label: copy.open, click: () => this.onOpen() },
      { label: copy.refresh, click: () => this.onRefresh() },
      { type: 'separator' },
      { label: copy.quit, click: () => this.onQuit() }
    ]);
    this.tray.setContextMenu(menu);
  }

  attachWindow(win) {
    this.win = win;
    win.on('close', (event) => {
      if (this.isQuitting() || !this.hidesOnClose) return;
      event.preventDefault();
      win.hide();
      if (this.getSettings()?.general?.trayHintShown) return;
      this.notify(this.copy.hintTitle, this.copy.hintBody);
      this.onHintShown();
    });
    // A hidden window has no taskbar button, so its badge is lost with it.
    win.on('show', () => this.showBadge());
    win.on('focus', () => { this.pending = { count: 0, feeds: [] }; });
    // Signing out or shutting down ends the process soon after this.
    win.on('session-end', () => this.onQuit());
    win.on('closed', () => { if (this.win === win) this.win = null; });
    this.showBadge();
  }

  setUnread(badge) {
    const labelChanged = badge?.unread !== this.badge?.unread;
    this.badge = badge;
    this.showBadge();
    if (labelChanged) this.refreshLabels();
  }

  showBadge() {
    if (!this.win || this.win.isDestroyed()) return;
    const cell = badgeCell(this.badge || {});
    if (cell === null) {
      this.win.setOverlayIcon(null, '');
      return;
    }
    this.badgeSheet ||= this.nativeImage.createFromPath(BADGE_SHEET);
    const icon = this.badgeSheet.crop({
      x: (cell % BADGE_COLUMNS) * BADGE_SIZE,
      y: Math.floor(cell / BADGE_COLUMNS) * BADGE_SIZE,
      width: BADGE_SIZE,
      height: BADGE_SIZE
    });
    this.win.setOverlayIcon(icon, this.copy.unread(this.badge.unread));
  }

  // Feeds refresh in small batches all day long. Collect what arrives while the
  // window is out of sight and mention it at most once per interval.
  reportRefresh(results) {
    if (!this.getSettings()?.general?.notifyNewArticles || this.win?.isFocused()) return;
    const { count, feeds } = newArticleSummary(results);
    this.pending.count += count;
    for (const feed of feeds) if (!this.pending.feeds.includes(feed)) this.pending.feeds.push(feed);
    if (!this.pending.count || this.now() - this.lastNotifiedAt < NOTIFICATION_INTERVAL_MS) return;
    const { copy } = this;
    const names = this.pending.feeds.slice(0, 3).join(copy.feedSeparator);
    const body = this.pending.feeds.length > 3 ? copy.moreFeeds(names, this.pending.feeds.length) : names;
    this.notify(copy.newArticles(this.pending.count), body);
    this.pending = { count: 0, feeds: [] };
    this.lastNotifiedAt = this.now();
  }

  announceUpdate(version) {
    if (this.win?.isFocused()) return;
    this.notify(this.copy.updateTitle(version), this.copy.updateBody);
  }

  notify(title, content) {
    // Unlike the Notification API, this also works for the portable version,
    // which has no Start menu shortcut to identify it to Windows.
    this.tray?.displayBalloon({ iconType: 'none', title, content: content || 'Tidings', respectQuietTime: true });
  }
}

module.exports = { NOTIFICATION_INTERVAL_MS, WindowsShell, badgeCell, newArticleSummary, titleBarOverlay };
