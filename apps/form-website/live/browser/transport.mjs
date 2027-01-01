// Browsers offer crypto.randomUUID only on https and localhost. Every page that creates ids loads this
// module, so a plain-http preview can still sign in, save and log. getRandomValues works everywhere.
export function randomId(source = globalThis.crypto) {
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
if (globalThis.crypto && !globalThis.crypto.randomUUID) globalThis.crypto.randomUUID = () => randomId();

export class ApiError extends Error {
  // detail is the server's own sentence, when it sent one. Treat it as plain text.
  constructor(status, code, detail) {
    super(code);
    this.status = status;
    this.code = code;
    this.detail = typeof detail === 'string' && detail !== code ? detail : '';
  }
}

// All domains share this boundary, including multipart voice uploads.
export function createTransport({ fetchImpl = globalThis.fetch, page = globalThis.window ?? new EventTarget() } = {}) {
  let generation = 0;
  const invalidate = () => ++generation;
  function assertCurrent(ticket) {
    if (generation !== ticket) throw new ApiError(0, 'account_changed');
  }
  async function request(path, { method = 'GET', body, idempotencyKey, signal, headers = {}, sessionProbe = false } = {}) {
    let ticket = generation;
    if (
      typeof path !== 'string' ||
      !/^\/(v1|api\/auth)\//.test(path) ||
      /[\\#\s]/.test(path) ||
      new URL(path, 'https://form.invalid').pathname !== path.split('?')[0]
    )
      throw new TypeError('Expected a same-origin API path');
    method = method.toUpperCase();
    const outgoing = new Headers(headers);
    outgoing.set('Accept', 'application/json');
    if (!['GET', 'HEAD'].includes(method))
      outgoing.set(
        'Idempotency-Key',
        idempotencyKey ?? outgoing.get('Idempotency-Key') ?? crypto.randomUUID(),
      );
    if (
      body !== undefined &&
      !(body instanceof FormData) &&
      !(body instanceof Blob) &&
      !(body instanceof ArrayBuffer) &&
      !ArrayBuffer.isView(body)
    ) {
      outgoing.set('Content-Type', 'application/json');
      body = JSON.stringify(body);
    }
    try {
      const response = await fetchImpl(path, {
        method,
        headers: outgoing,
        body,
        signal,
        credentials: 'include',
        mode: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
      });
      assertCurrent(ticket);
      if (response.status === 401 && path.startsWith('/v1/') &&
          path.split('?')[0] !== '/v1/capabilities' && !sessionProbe) {
        // Fence siblings and stop media before even a slow or malformed body is read.
        ticket = invalidate();
        page.dispatchEvent(new Event('sessionexpired'));
      }
      let data = null;
      if (response.status !== 204) {
        try {
          data = await response.json();
        } catch {
          throw new ApiError(response.status, 'invalid_response');
        }
      }
      assertCurrent(ticket);
      if (response.status === 402 && data?.error === 'subscription_required' && data.entitlement === 'form_plus') {
        page.dispatchEvent(new Event('subscriptionrequired'));
        throw new ApiError(402, data.error);
      }
      if (!response.ok)
        throw new ApiError(response.status, data?.error?.code ?? data?.code ?? (typeof data?.error === 'string' ? data.error : 'request_failed'),
          data?.error?.message);
      return data;
    } catch (error) {
      assertCurrent(ticket);
      if (error instanceof TypeError && !signal?.aborted) throw new ApiError(0, 'network_error');
      throw error;
    }
  }
  request.get = (path, options) => request(path, { ...options, method: 'GET' });
  for (const verb of ['post', 'put', 'patch', 'delete'])
    request[verb] = (path, body, options) => request(path, { ...options, method: verb, body });
  return Object.assign(request, {
    request,
    invalidate,
    onSessionExpired: (handler, options) => page.addEventListener('sessionexpired', handler, options),
    generation: () => generation,
    assertCurrent,
  });
}
export const api = createTransport();
export const request = api;
