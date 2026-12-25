const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { TidingsService } = require('../../src/main/app-service');
const { buildConfigPackage } = require('../../src/main/config-package');
const { exportOpml, parseOpmlFile } = require('../../src/main/opml');
const { normalizeRssHubBaseUrl, rssHubRequestUrl } = require('../../src/main/rsshub-instance');
const { SecretCodec } = require('../../src/main/secret-codec');
const { JsonStore } = require('../../src/main/store');
const { parseFeedUrl } = require('../../src/main/feed-service');
const { entryNetworkRoot } = require('../../src/main/media-protocol');

const baseUrl = 'https://rsshub.example.com';
const SOURCE = 'https://rsshub.bestblogs.dev/anthropic/news';

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidings-rsshub-instance-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

async function startServer(t, handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('validates instance addresses', () => {
  assert.equal(normalizeRssHubBaseUrl(' https://RSSHub.example.com/sub/ '), 'https://rsshub.example.com/sub');
  assert.equal(normalizeRssHubBaseUrl('http://192.168.1.5:1200'), 'http://192.168.1.5:1200');
  assert.equal(normalizeRssHubBaseUrl(''), '');
  for (const invalid of ['rsshub.example.com', 'ftp://example.com', 'https://u:p@example.com', 'https://example.com/?key=x', 'https://example.com/#x']) {
    assert.equal(normalizeRssHubBaseUrl(invalid), null, invalid);
  }
});

test('requests known RSSHub routes from the configured instance only', () => {
  assert.equal(rssHubRequestUrl(SOURCE, {}), '');
  assert.equal(rssHubRequestUrl(SOURCE, { baseUrl }), `${baseUrl}/anthropic/news`);
  assert.equal(rssHubRequestUrl('https://rsshub.app/a/b?limit=5', { baseUrl: `${baseUrl}/sub` }), `${baseUrl}/sub/a/b?limit=5`);
  assert.equal(rssHubRequestUrl('https://rss.littlebaby.life/rsshub/a/b', { baseUrl }), `${baseUrl}/a/b`);
  assert.equal(rssHubRequestUrl('https://rss.littlebaby.life/other', { baseUrl }), '');
  assert.equal(rssHubRequestUrl('https://example.org/feed.xml', { baseUrl, accessKey: 'k' }), '');
  assert.equal(rssHubRequestUrl('https://rsshub.app/', { baseUrl }), '');
  assert.equal(rssHubRequestUrl('https://rsshub.app/a/b?key=other', { baseUrl }), '');
  assert.equal(rssHubRequestUrl('not a url', { baseUrl }), '');
});

test('signs the route with the access code from the RSSHub documentation', () => {
  const settings = { baseUrl: `${baseUrl}/sub`, accessKey: 'ILoveRSSHub' };
  const expected = `${baseUrl}/sub/qdaily/column/59?code=0f820530128805ffc10351f22b5fd121`;
  assert.equal(rssHubRequestUrl('https://rsshub.app/qdaily/column/59', settings), expected);
  assert.equal(rssHubRequestUrl(`${baseUrl}/sub/qdaily/column/59`, settings), expected);
});

test('covers every RSSHub feed in the bundled collection', () => {
  const { feeds } = parseOpmlFile(path.join(__dirname, '../../src/main/assets/tidings-top200.opml'));
  const rssHubFeeds = feeds.filter((feed) => feed.xmlUrl.includes('rsshub'));
  assert.equal(rssHubFeeds.length, 10);
  assert.equal(rssHubFeeds.every((feed) => rssHubRequestUrl(feed.xmlUrl, { baseUrl }).startsWith(`${baseUrl}/`)), true);
});

test('keeps the feed address and entry ids when another instance serves the feed', async (t) => {
  const requests = [];
  const origin = await startServer(t, (req, res) => {
    requests.push(req.url);
    if (req.headers['if-none-match']) {
      res.writeHead(304);
      res.end();
      return;
    }
    if (req.url.startsWith('/html')) {
      res.setHeader('content-type', 'text/html');
      res.end('<html><head><link rel="alternate" type="application/rss+xml" href="/anthropic/news"></head></html>');
      return;
    }
    res.setHeader('content-type', 'application/rss+xml');
    res.end('<rss version="2.0"><channel><title>News</title><link>https://example.org</link><item><title>One</title><link>https://example.org/1</link><guid>1</guid></item></channel></rss>');
  });
  const settings = { baseUrl: origin, accessKey: 'secret' };
  const requestUrl = rssHubRequestUrl(SOURCE, settings);
  const options = { fetchIcon: false, requestUrl };
  const parsed = await parseFeedUrl(SOURCE, options);
  const own = await parseFeedUrl(`${origin}/anthropic/news`, { fetchIcon: false });
  assert.match(requests[0], /^\/anthropic\/news\?code=[0-9a-f]{32}$/);
  assert.equal(parsed.feedUrl, SOURCE);
  assert.equal(parsed.entries.length, 1);
  assert.notEqual(parsed.entries[0].id, own.entries[0].id);
  assert.doesNotMatch(JSON.stringify(parsed), /code=|127\.0\.0\.1/);

  const unchanged = await parseFeedUrl(SOURCE, { ...options, requestHeaders: { 'if-none-match': '"v1"' } });
  assert.equal(unchanged.notModified, true);
  assert.equal(unchanged.canonicalFeedUrl, SOURCE);

  // A page served by the instance must not replace the subscription address.
  await assert.rejects(parseFeedUrl('https://rsshub.app/html', {
    fetchIcon: false,
    requestUrl: rssHubRequestUrl('https://rsshub.app/html', settings)
  }));
});

test('refreshes through the instance and restores the original source when cleared', async (t) => {
  const calls = [];
  const service = new TidingsService(tempDir(t), {
    parseFeed: async (url, options) => {
      calls.push({ url, requestUrl: options.requestUrl, headers: options.requestHeaders });
      return { title: 'News', feedUrl: url, entries: [], etag: '"v1"' };
    }
  });
  t.after(() => service.shutdown?.());
  const feed = service.store.upsertFeed({ title: 'News', xmlUrl: SOURCE });
  const other = service.store.upsertFeed({ title: 'Other', xmlUrl: 'https://example.org/feed.xml' });
  const refresh = (id) => service.refreshFeed(id, { fetchIcon: false });
  const current = (id) => service.data.feeds.find((item) => item.id === id);

  await refresh(feed.id);
  await refresh(other.id);
  assert.equal(calls[0].requestUrl, undefined);
  assert.equal(current(feed.id).httpEtag, '"v1"');
  Object.assign(current(feed.id), { refreshFailureCount: 3, nextRefreshAt: '2999-01-01T00:00:00.000Z' });

  service.updateSettings({ rsshub: { baseUrl: `${baseUrl}/` } });
  assert.equal(current(feed.id).httpEtag, '');
  assert.equal(current(feed.id).refreshFailureCount, 0);
  assert.equal(current(feed.id).nextRefreshAt, '');
  assert.equal(current(other.id).httpEtag, '"v1"');

  await refresh(feed.id);
  await refresh(other.id);
  assert.equal(calls[2].url, SOURCE);
  assert.equal(calls[2].requestUrl, `${baseUrl}/anthropic/news`);
  assert.equal(calls[3].requestUrl, undefined);
  assert.equal(current(feed.id).xmlUrl, SOURCE);
  assert.equal(entryNetworkRoot(service, {}, current(feed.id), ''), `${baseUrl}/anthropic/news`);

  service.updateSettings({ rsshub: { baseUrl: '' } });
  await refresh(feed.id);
  assert.equal(calls[4].requestUrl, undefined);
});

test('masks the access key and drops it when the server changes', (t) => {
  const service = new TidingsService(tempDir(t));
  t.after(() => service.shutdown?.());
  const rsshub = () => service.data.settings.rsshub;
  service.updateSettings({ rsshub: { accessKey: ' secret ' } });
  const masked = service.updateSettings({ rsshub: { baseUrl } }).rsshub;
  assert.deepEqual(rsshub(), { baseUrl, accessKey: 'secret' });
  assert.equal(masked.accessKey, '••••');

  service.updateSettings({ rsshub: { accessKey: '••••' } });
  service.updateSettings({ rsshub: { baseUrl: `${baseUrl}/sub` } });
  assert.equal(rsshub().accessKey, 'secret');
  assert.throws(() => service.updateSettings({ rsshub: { baseUrl: 'nonsense' } }), { code: 'RSSHUB_BASE_URL_INVALID' });
  assert.equal(rsshub().baseUrl, `${baseUrl}/sub`);

  service.updateSettings({ rsshub: { baseUrl: 'https://other.example.com' } });
  assert.equal(rsshub().accessKey, '');
  service.updateSettings({ rsshub: { accessKey: 'next' } });
  service.updateSettings({ rsshub: { accessKey: '' } });
  assert.equal(rsshub().accessKey, '');
});

test('does not offer public instances for a feed that uses the configured one', async (t) => {
  const service = new TidingsService(tempDir(t), { parseFeed: async () => { throw new Error('down'); } });
  t.after(() => service.shutdown?.());
  service.updateSettings({ rsshub: { baseUrl } });
  service.detectRssHubFallback = async () => assert.fail('must not probe public instances');
  const result = await service.addFeeds({ text: 'https://rsshub.app/a/b' });
  assert.equal(result.abnormal, 1);
});

test('encrypts the access key on disk and leaves the instance out of exports', (t) => {
  let available = true;
  const secretCodec = new SecretCodec({
    isEncryptionAvailable: () => available,
    encryptString: (value) => Buffer.from(`enc:${value}`).reverse(),
    decryptString: (value) => Buffer.from(value).reverse().toString().slice(4)
  });
  const dir = tempDir(t);
  const store = new JsonStore(dir, { secretCodec });
  store.load();
  store.updateSettings({ rsshub: { baseUrl, accessKey: 'top-secret' } });
  store.upsertFeed({ title: 'News', xmlUrl: SOURCE });
  store.save({ immediate: true });
  const file = path.join(dir, 'tidings-data.json');
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /top-secret/);
  assert.equal(new JsonStore(dir, { secretCodec }).load().settings.rsshub.accessKey, 'top-secret');

  // Losing the keychain must neither expose the stored key nor erase it.
  const protectedKey = JSON.parse(fs.readFileSync(file, 'utf8')).settings.rsshub.accessKey;
  available = false;
  store.save({ immediate: true });
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).settings.rsshub.accessKey, protectedKey);

  const data = store.getData();
  const exported = JSON.stringify(buildConfigPackage(data, { includeSecrets: true })) + exportOpml(data);
  assert.match(exported, /rsshub\.bestblogs\.dev/);
  assert.doesNotMatch(exported, /top-secret|rsshub\.example\.com/);
});
