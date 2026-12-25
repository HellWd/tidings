const crypto = require('node:crypto');
const { hasUrlSecretParameters } = require('./config-package');
const { RSSHUB_PUBLIC_INSTANCE_BASES } = require('./rsshub-fallback');

const DEFAULT_RSSHUB_BASE_URL = (process.env.TIDINGS_RSSHUB_BASE_URL || 'https://rsshub.rssforever.com').replace(/\/+$/, '');

// Feeds under these bases are RSSHub routes, so any other instance can serve them.
const KNOWN_RSSHUB_BASES = Object.freeze([
  'https://rsshub.app',
  'https://rsshub.bestblogs.dev',
  DEFAULT_RSSHUB_BASE_URL,
  ...RSSHUB_PUBLIC_INSTANCE_BASES
]);

// Returns '' for an empty value and null for one that cannot be used.
function normalizeRssHubBaseUrl(value = '') {
  const source = String(value || '').trim();
  if (!source) return '';
  let parsed;
  try {
    parsed = new URL(source);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  return parsed.toString().replace(/\/+$/, '');
}

function routeUnderBase(url, base) {
  let baseUrl;
  try {
    baseUrl = new URL(base);
  } catch {
    return '';
  }
  if (url.host !== baseUrl.host) return '';
  const prefix = baseUrl.pathname.replace(/\/+$/, '');
  if (!url.pathname.startsWith(`${prefix}/`)) return '';
  const route = url.pathname.slice(prefix.length);
  return route === '/' ? '' : route;
}

// The address to request for a feed when a private instance is configured, or ''
// when the feed should be requested at its own address. The stored address never
// changes, so clearing the setting restores the original source.
function rssHubRequestUrl(feedUrl, { baseUrl = '', accessKey = '' } = {}) {
  const base = normalizeRssHubBaseUrl(baseUrl);
  if (!base) return '';
  let source;
  try {
    source = new URL(String(feedUrl || ''));
  } catch {
    return '';
  }
  if (!['http:', 'https:'].includes(source.protocol) || source.username || source.password) return '';
  // A feed with its own credentials was set up for one specific instance.
  if (hasUrlSecretParameters(source)) return '';
  const route = [base, ...KNOWN_RSSHUB_BASES].map((known) => routeUnderBase(source, known)).find(Boolean);
  if (!route) return '';
  const target = new URL(`${base}${route}`);
  target.search = source.search;
  if (accessKey) {
    // RSSHub accepts md5(route + key), which keeps the key itself out of the URL.
    target.searchParams.set('code', crypto.createHash('md5').update(`${route}${accessKey}`).digest('hex'));
  }
  return target.toString();
}

function withoutAccessCode(value = '') {
  try {
    const url = new URL(value);
    url.searchParams.delete('code');
    return url.toString();
  } catch {
    return value;
  }
}

module.exports = {
  DEFAULT_RSSHUB_BASE_URL,
  normalizeRssHubBaseUrl,
  rssHubRequestUrl,
  withoutAccessCode
};
