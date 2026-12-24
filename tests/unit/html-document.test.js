const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { parseHtmlDocument } = require('../../src/main/html-document');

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
