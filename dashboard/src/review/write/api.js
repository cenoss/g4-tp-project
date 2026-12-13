// Calls to the local review server through the dev server's /review-api proxy (dev only; never in a build).
const API = '/review-api';

/** An error from a call: `code` is one of src/lib/reviewErrors.js ERROR_CODES; `net` marks an unreachable server. */
export class CallError extends Error {
  constructor(message, { code = 'server_error', status = 0, net = false } = {}) { super(message); this.code = code; this.status = status; this.net = net; }
}

/** GETs time out after 2.5 s (probe), writes after 15 s. A 5xx from the proxy means the server is down. */
export async function call(path, { method = 'GET', body, pin, timeout = method === 'GET' ? 2500 : 15000 } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(API + path, {
      method, cache: 'no-store', signal: ctl.signal,
      headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(pin ? { 'x-review-pin': pin } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    clearTimeout(timer);
    const timedOut = e?.name === 'AbortError';
    throw new CallError(timedOut ? 'The review server did not answer in time' : e?.message ?? 'Network error', { code: timedOut && method !== 'GET' ? 'timeout' : 'offline', net: true });
  }
  clearTimeout(timer);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    const proxyDown = res.status >= 500 && !json?.code; // the Vite proxy answers 500 when the server is not running
    throw new CallError(json?.error ?? `${res.status} ${res.statusText}`, { code: proxyDown ? 'offline' : json?.code ?? 'server_error', status: res.status, net: proxyDown });
  }
  return json;
}
