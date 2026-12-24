const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { parseHtmlDocument, htmlLinks } = require('../../src/main/html-document');

test('keeps documents that share a window apart', () => {
  const first = parseHtmlDocument('<title>One</title><a href="page">link</a>', 'https://one.example/dir/');
  const second = parseHtmlDocument('<a href="page">link</a>', 'https://two.example/');
  const plain = parseHtmlDocument('<main>text</main>');
  assert.equal(first.querySelector('a').href, 'https://one.example/dir/page');
  assert.equal(second.querySelector('a').href, 'https://two.example/page');
  assert.equal(first.title, 'One');
  assert.equal(second.title, '');
  assert.equal(plain.baseURI, 'about:blank');
});

test('lists page links the way a document would', () => {
  const html = `<!doctype html><head><LINK REL="icon" HREF="/a.png?x=1&amp;y=2" href="/ignored.png"><link rel=shortcut\\ icon href=b.ico>
    <link rel="stylesheet"><link href="/only"><!-- <link rel="icon" href="/comment"> -->
    <script>"<link rel=icon href=/script>"</script><title><link rel="icon" href="/title"></title>
    <noscript><link rel="icon" href="/noscript"></noscript></head><body><p><link rel="icon" href="/body/>`;
  const fromDocument = [...parseHtmlDocument(html).querySelectorAll('link[rel][href]')]
    .map((link) => [link.getAttribute('rel'), link.getAttribute('href')]);
  assert.deepEqual(htmlLinks(html).map((link) => [link.rel, link.href]), fromDocument);
  assert.ok(fromDocument.length >= 3);
  assert.deepEqual(htmlLinks(null), []);
});

test('runs no scripts from the parsed page', () => {
  const document = parseHtmlDocument('<body><script>document.body.id = "ran"</script><img src="x" onerror="document.body.id = \'ran\'"></body>');
  assert.equal(document.body.id, '');
});

test('starting the app does not load jsdom', () => {
  const service = path.resolve(__dirname, '../../src/main/app-service');
  const loaded = execFileSync(process.execPath, ['-e', `
    require(${JSON.stringify(service)});
    console.log(Object.keys(require.cache).some((file) => /node_modules.jsdom/.test(file)));
  `], { encoding: 'utf8' });
  assert.equal(loaded.trim(), 'false');
});
