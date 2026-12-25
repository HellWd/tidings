const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function isCancelledRedirect(error) {
  return /redirect (?:was )?cancelled/i.test(String(error?.message || error));
}

function abortError() {
  const error = new Error('The operation was aborted');
  error.name = 'AbortError';
  error.code = 'ABORT_ERR';
  return error;
}

// Ask for the same URL again only to learn where it redirects. The redirect is
// never followed here, so callers can still check each target themselves.
function readRedirect(request, url, { session, headers = {}, signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    let settled = false;
    let clientRequest = null;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener?.('abort', onAbort);
      callback(value);
      clientRequest?.abort();
    };
    const onAbort = () => finish(reject, abortError());
    signal?.addEventListener?.('abort', onAbort, { once: true });
    try {
      clientRequest = request({
        url, session, method: 'GET', redirect: 'manual', credentials: 'omit', cache: 'no-store'
      });
      // Aborting can still report an error, so this listener stays attached.
      clientRequest.on('error', (error) => finish(reject, error));
      clientRequest.on('redirect', (status, _method, location) => finish(resolve, { status, location }));
      clientRequest.on('response', () => finish(resolve, null));
      for (const [name, value] of new Headers(headers)) clientRequest.setHeader(name, value);
      clientRequest.end();
    } catch (error) {
      finish(reject, error);
    }
  });
}

// Electron's session.fetch() rejects with "Redirect was cancelled" when asked
// for a manual redirect, instead of returning the 3xx response. Rebuild that
// response so the network policy can inspect and follow the next hop.
function createRedirectAwareFetch({ session, request }) {
  return async (url, options = {}) => {
    try {
      return await session.fetch(url, options);
    } catch (error) {
      const method = String(options.method || 'GET').toUpperCase();
      if (options.redirect !== 'manual' || method !== 'GET' || !isCancelledRedirect(error)) throw error;
      let redirect;
      try {
        redirect = await readRedirect(request, String(url), { session, headers: options.headers, signal: options.signal });
      } catch (redirectError) {
        if (redirectError?.name === 'AbortError') throw redirectError;
        throw error;
      }
      if (!redirect || !REDIRECT_STATUSES.has(redirect.status) || !redirect.location) throw error;
      return new Response(null, { status: redirect.status, headers: { location: redirect.location } });
    }
  };
}

module.exports = { createRedirectAwareFetch };
