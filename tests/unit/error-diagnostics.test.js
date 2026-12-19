const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createErrorDiagnostic,
  formatErrorDiagnostic,
  sanitizeDiagnosticText
} = require('../../src/main/error-diagnostics');

test('builds a bounded diagnostic that keeps network evidence and removes secrets', () => {
  const error = new Error([
    'connect EHOSTUNREACH 2001:db8::52:443',
    'Authorization: Bearer bearer-secret',
    'Cookie: session=cookie-secret',
    'https://user:password@example.com/feed?token=query-secret&category=tech',
    '/home/reader/private/tidings'
  ].join('\n'));
  error.code = 'EHOSTUNREACH';
  error.errno = -65;
  error.syscall = 'connect';
  error.stack = `${error.name}: ${error.message}\n    at lookup (/home/reader/project/src/main/network-policy.js:210:14)`;

  const diagnostic = createErrorDiagnostic(error, {
    phase: 'feed-refresh',
    url: 'https://user:password@example.com/feed?api_key=url-secret&category=tech',
    appVersion: '1.1.4',
    platform: 'darwin',
    arch: 'arm64',
    now: '2026-08-11T10:00:00.000Z'
  });
  const text = formatErrorDiagnostic(diagnostic);

  assert.match(text, /EHOSTUNREACH/);
  assert.match(text, /2001:db8::52:443/);
  assert.match(text, /lookup/);
  assert.match(text, /category=tech/);
  assert.doesNotMatch(text, /bearer-secret|cookie-secret|query-secret|url-secret|user:password|\/home\/reader/);
  assert.ok(Buffer.byteLength(text, 'utf8') <= 8192);
});

test('sanitizes standalone secret headers, Windows home paths and oversized stacks', () => {
  const source = Array.from({ length: 100 }, (_, index) => (
    `line ${index} Proxy-Authorization: Basic proxy-secret C:\\Users\\Alice\\private api_token=token-${index}`
  )).join('\n');
  const cleaned = sanitizeDiagnosticText(source);
  assert.doesNotMatch(cleaned, /proxy-secret|token-\d+|Users\\Alice/);
  assert.ok(cleaned.split('\n').length <= 40);
  assert.ok(Buffer.byteLength(cleaned, 'utf8') <= 8192);
});

test('normalizes non-Error throws without leaking object secrets', () => {
  const diagnostic = createErrorDiagnostic({
    message: 'request failed',
    code: 'EAI_AGAIN',
    authorization: 'Bearer object-secret',
    cause: { cookie: 'cookie-secret' }
  }, { phase: 'feed-refresh' });
  const text = formatErrorDiagnostic(diagnostic);
  assert.match(text, /EAI_AGAIN/);
  assert.doesNotMatch(text, /object-secret|cookie-secret/);
});
