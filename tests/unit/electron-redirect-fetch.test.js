const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { createRedirectAwareFetch } = require('../../src/main/electron-redirect-fetch');
const { derivedPublicPolicy, fetchWithPolicy, readTextBounded } = require('../../src/main/network-policy');

// Mimics Electron: session.fetch() rejects on any redirect in manual mode, while
// net.request() reports the redirect through an event.
function electronDouble(routes) {
  const requests = [];
  const session = {
    fetch: async (url, options) => {
      requests.push({ via: 'fetch', url, options });
      const route = routes[url];
      if (route.location) throw new Error('Redirect was cancelled');
      if (route.error) throw route.error;
      return new Response(route.body, { status: 200 });
    }
  };
  const request = (options) => {
    const client = new EventEmitter();
    const entry = { via: 'request', url: options.url, options, headers: {}, aborted: false };
    requests.push(entry);
    client.setHeader = (name, value) => { entry.headers[name] = value; };
    client.abort = () => { entry.aborted = true; };
    client.end = () => setImmediate(() => {
      const route = routes[options.url];
      if (route.hang) return;
      if (route.requestError) client.emit('error', route.requestError);
      else if (route.requestOk) client.emit('response', {});
      else client.emit('redirect', route.status, 'GET', route.location);
    });
    return client;
  };
  return { fetch: createRedirectAwareFetch({ session, request }), request, requests, session };
}

const lookup = async () => [{ address: '93.184.216.34', family: 4 }];
const proxied = (fetch) => ({ resolveProxy: async () => 'PROXY 127.0.0.1:7890', fetch });

for (const status of [301, 302, 303, 307, 308]) {
  test(`rebuilds a ${status} response from a redirect Electron cancelled`, async () => {
    const electron = electronDouble({ 'https://a.example/feed': { status, location: 'https://b.example/feed' } });
    const response = await electron.fetch('https://a.example/feed', {
      redirect: 'manual', headers: { accept: 'text/xml' }
    });
    assert.equal(response.status, status);
    assert.equal(response.headers.get('location'), 'https://b.example/feed');
    const probe = electron.requests[1];
    assert.equal(probe.options.redirect, 'manual');
    assert.equal(probe.options.credentials, 'omit');
    assert.equal(probe.options.session, electron.session);
    assert.equal(probe.headers.accept, 'text/xml');
    assert.equal(probe.aborted, true);
  });
}

test('follows proxied redirects hop by hop and drops credentials across origins', async () => {
  const electron = electronDouble({
    'https://a.example/feed': { status: 301, location: 'https://a.example/feed/' },
    'https://a.example/feed/': { status: 302, location: 'https://b.example/rss' },
    'https://b.example/rss': { body: 'ok' }
  });
  const response = await fetchWithPolicy('https://a.example/feed', {
    policy: derivedPublicPolicy(), lookup, headers: { authorization: 'secret', accept: 'text/xml' },
    systemProxyTransport: proxied(electron.fetch)
  });
  assert.equal(response.url, 'https://b.example/rss');
  assert.equal(await readTextBounded(response, 1024), 'ok');
  const last = electron.requests.at(-1);
  assert.equal(last.options.headers.authorization, undefined);
  assert.equal(last.options.headers.accept, 'text/xml');
});

test('still refuses a proxied redirect to a private address', async () => {
  const electron = electronDouble({ 'https://a.example/feed': { status: 302, location: 'http://192.168.1.20/admin' } });
  await assert.rejects(fetchWithPolicy('https://a.example/feed', {
    policy: derivedPublicPolicy(), lookup, systemProxyTransport: proxied(electron.fetch)
  }), { code: 'NETWORK_POLICY_DENIED' });
  assert.equal(electron.requests.some(({ url }) => url.includes('192.168.1.20')), false);
});

test('stops a proxied redirect loop', async () => {
  const electron = electronDouble({ 'https://a.example/feed': { status: 302, location: 'https://a.example/feed' } });
  await assert.rejects(fetchWithPolicy('https://a.example/feed', {
    policy: derivedPublicPolicy(), lookup, systemProxyTransport: proxied(electron.fetch)
  }), { code: 'NETWORK_TOO_MANY_REDIRECTS' });
});

test('does not ask again for other errors, POST requests or automatic redirects', async () => {
  const closed = new Error('net::ERR_CONNECTION_CLOSED');
  const electron = electronDouble({
    'https://closed.example/': { error: closed },
    'https://a.example/': { status: 302, location: 'https://b.example/' }
  });
  await assert.rejects(electron.fetch('https://closed.example/', { redirect: 'manual' }), closed);
  await assert.rejects(electron.fetch('https://a.example/', { redirect: 'manual', method: 'POST' }), /Redirect was cancelled/);
  await assert.rejects(electron.fetch('https://a.example/'), /Redirect was cancelled/);
  assert.equal(electron.requests.some(({ via }) => via === 'request'), false);
});

test('keeps the original error when the redirect target cannot be read', async () => {
  const electron = electronDouble({
    'https://a.example/': { location: 'x', requestError: new Error('net::ERR_FAILED') },
    'https://b.example/': { location: 'x', requestOk: true }
  });
  await assert.rejects(electron.fetch('https://a.example/', { redirect: 'manual' }), /Redirect was cancelled/);
  await assert.rejects(electron.fetch('https://b.example/', { redirect: 'manual' }), /Redirect was cancelled/);
});

test('cancels the second request when the caller aborts', async () => {
  const electron = electronDouble({ 'https://a.example/': { location: 'x', hang: true } });
  const controller = new AbortController();
  const pending = electron.fetch('https://a.example/', { redirect: 'manual', signal: controller.signal });
  setTimeout(() => controller.abort(), 20);
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(electron.requests.at(-1).aborted, true);
});
