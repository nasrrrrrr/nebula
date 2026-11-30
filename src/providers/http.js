'use strict';

class UpstreamError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'UpstreamError';
    this.status = status;
  }
}

/**
 * GET a URL. Resolves to { status, body } for 2xx and 404 (404 is a normal
 * "not available" answer for VidSrc). Anything else throws UpstreamError.
 */
async function get(url, { as = 'json', timeoutMs = 10000, notFound = [404] } = {}) {
  let response;
  try {
    response = await fetch(url, {
      headers: { accept: as === 'json' ? 'application/json' : 'text/plain', 'user-agent': 'Nebula/2 (+desktop)' },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    throw new UpstreamError(error?.name === 'TimeoutError' ? 'Provider timed out' : 'Provider unreachable');
  }
  if (notFound.includes(response.status)) {
    let body = null;
    try { body = as === 'json' ? await response.json() : await response.text(); } catch { /* empty */ }
    return { status: 404, body, upstreamStatus: response.status };
  }
  if (!response.ok) throw new UpstreamError(`Provider answered HTTP ${response.status}`);
  try {
    return { status: response.status, body: as === 'json' ? await response.json() : await response.text() };
  } catch {
    throw new UpstreamError('Provider returned an unreadable response');
  }
}

module.exports = { get, UpstreamError };
