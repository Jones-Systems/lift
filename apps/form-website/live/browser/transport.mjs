export class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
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
        throw new ApiError(response.status, data?.error?.code ?? data?.code ?? 'request_failed');
      return data;
    } catch (error) {
      assertCurrent(ticket);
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
