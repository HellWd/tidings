const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { NOTIFICATION_INTERVAL_MS, WindowsShell, badgeCell, newArticleSummary, titleBarOverlay } = require('../../src/main/windows-shell');

class FakeTray extends EventEmitter {
  balloons = [];
  setToolTip(value) { this.toolTip = value; }
  setContextMenu(menu) { this.menu = menu; }
  displayBalloon(options) { this.balloons.push(options); }
  destroy() { this.destroyed = true; }
}

class FakeWindow extends EventEmitter {
  visible = true;
  focused = false;
  overlays = [];
  isDestroyed() { return false; }
  isFocused() { return this.focused; }
  hide() { this.visible = false; }
  setOverlayIcon(icon, description) { this.overlays.push([icon, description]); }
  // Returns whether the window would really close.
  requestClose() {
    let prevented = false;
    this.emit('close', { preventDefault: () => { prevented = true; } });
    return !prevented;
  }
}

function setup(general = {}) {
  const settings = { general: { language: 'zh-CN', closeToTray: true, ...general } };
  const calls = [];
  const state = { now: 0, quitting: false };
  const shell = new WindowsShell({
    Tray: FakeTray,
    Menu: { buildFromTemplate: (template) => template },
    nativeImage: { createFromPath: () => ({ crop: (area) => area }) },
    getSettings: () => settings,
    isQuitting: () => state.quitting,
    now: () => state.now,
    onOpen: () => calls.push('open'),
    onRefresh: () => calls.push('refresh'),
    onQuit: () => calls.push('quit'),
    onHintShown: () => { settings.general.trayHintShown = true; }
  });
  shell.start();
  const win = new FakeWindow();
  shell.attachWindow(win);
  return { shell, win, settings, calls, state, tray: shell.tray };
}

const refreshed = (title, inserted, extra = {}) => ({ ok: true, title, inserted, autoRead: 0, ...extra });

test('closing the window hides it in the tray and explains that once', () => {
  const { win, tray } = setup();
  assert.equal(win.requestClose(), false);
  assert.equal(win.visible, false);
  assert.equal(tray.balloons.length, 1);
  assert.match(tray.balloons[0].title, /后台运行/);
  win.requestClose();
  assert.equal(tray.balloons.length, 1);
});

test('closing the window ends the app when quitting, when turned off, or without a tray', () => {
  const quitting = setup();
  quitting.state.quitting = true;
  assert.equal(quitting.win.requestClose(), true);
  assert.equal(setup({ closeToTray: false }).win.requestClose(), true);
  const stopped = setup();
  stopped.shell.stop();
  assert.equal(stopped.win.requestClose(), true);
});

test('signing out of Windows quits instead of hiding', () => {
  const { win, calls } = setup();
  win.emit('session-end');
  assert.deepEqual(calls, ['quit']);
});

test('tray icon and menu open, refresh and quit', () => {
  const { tray, calls, settings, shell } = setup();
  tray.emit('click');
  tray.emit('balloon-click');
  tray.menu.filter((item) => item.click).forEach((item) => item.click());
  assert.deepEqual(calls, ['open', 'open', 'open', 'refresh', 'quit']);
  settings.general.language = 'en-US';
  shell.refreshLabels();
  assert.equal(tray.menu[0].label, 'Open Tidings');
});

test('taskbar badge follows the unread state and returns with the window', () => {
  assert.equal(badgeCell({ enabled: false, unread: 5 }), null);
  assert.equal(badgeCell({ enabled: true, unread: 0 }), null);
  assert.equal(badgeCell({ enabled: true, unread: 5, icon: 'dot' }), 0);
  assert.equal(badgeCell({ enabled: true, unread: 42, icon: 'default' }), 42);
  assert.equal(badgeCell({ enabled: true, unread: 5000, icon: 'default' }), 100);

  const { shell, win, tray } = setup();
  shell.setUnread({ enabled: true, unread: 17, icon: 'default' });
  const shown = [{ x: 32, y: 32, width: 32, height: 32 }, '17 篇未读'];
  assert.deepEqual(win.overlays.at(-1), shown);
  assert.equal(tray.toolTip, 'Tidings · 17 篇未读');
  win.overlays.length = 0;
  win.emit('show');
  assert.deepEqual(win.overlays, [shown]);
  shell.setUnread({ enabled: true, unread: 0 });
  assert.deepEqual(win.overlays.at(-1), [null, '']);
  assert.equal(tray.toolTip, 'Tidings');
});

test('new article summary ignores failures, new subscriptions and articles that start out read', () => {
  assert.deepEqual(newArticleSummary([
    refreshed('A', 3, { autoRead: 1 }),
    refreshed('B', 2, { autoRead: 2 }),
    refreshed('C', 40, { initialFetch: true }),
    { ok: false, title: 'D', inserted: 4 },
    null
  ]), { count: 2, feeds: ['A'] });
});

test('notifications are opt-in and stay quiet while the window has focus', () => {
  const off = setup();
  off.shell.reportRefresh([refreshed('A', 3)]);
  assert.equal(off.tray.balloons.length, 0);
  const focused = setup({ notifyNewArticles: true });
  focused.win.focused = true;
  focused.shell.reportRefresh([refreshed('A', 3)]);
  assert.equal(focused.tray.balloons.length, 0);
});

test('notifications collect refreshes between intervals and start over once the window is seen', () => {
  const { shell, win, tray, state } = setup({ notifyNewArticles: true });
  shell.reportRefresh([refreshed('A', 1)]);
  assert.equal(tray.balloons.at(-1).title, '1 篇新文章');
  assert.equal(tray.balloons.at(-1).content, 'A');

  state.now += NOTIFICATION_INTERVAL_MS - 1;
  shell.reportRefresh([refreshed('B', 2), refreshed('C', 1)]);
  assert.equal(tray.balloons.length, 1);
  state.now += 1;
  shell.reportRefresh([refreshed('D', 1), refreshed('E', 1)]);
  assert.equal(tray.balloons.at(-1).title, '5 篇新文章');
  assert.equal(tray.balloons.at(-1).content, 'B、C、D等 4 个订阅源');

  shell.reportRefresh([refreshed('F', 9)]);
  win.emit('focus');
  state.now += NOTIFICATION_INTERVAL_MS;
  shell.reportRefresh([]);
  assert.equal(tray.balloons.length, 2);
});

test('window buttons stay visible in both themes', () => {
  assert.notEqual(titleBarOverlay(true).symbolColor, titleBarOverlay(false).symbolColor);
});
