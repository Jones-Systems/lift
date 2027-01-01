import { api, ApiError } from './transport.mjs';

export function createSession(client = api) {
  let account = null,
    queue = Promise.resolve();
  client.onSessionExpired(() => { account = null; });
  function invalidate() {
    account = null;
    return client.invalidate();
  }
  // Fence immediately, but serialize operations that can replace the session cookie.
  function change(operation) {
    const ticket = invalidate();
    const next = queue.then(async () => {
      client.assertCurrent(ticket);
      const result = await operation();
      client.assertCurrent(ticket);
      return result;
    });
    queue = next.catch(() => undefined);
    return next;
  }
  async function refresh({ signal } = {}) {
    const ticket = client.generation();
    try {
      const session = await client.get('/api/auth/get-session', { signal });
      client.assertCurrent(ticket);
      if (!session?.user) {
        invalidate();
        return null;
      }
      const me = await client.get('/v1/me', { sessionProbe: true, signal });
      client.assertCurrent(ticket);
      if (!me?.accountId) throw new ApiError(0, 'invalid_account');
      if (account && account.accountId !== me.accountId) invalidate();
      account = me;
      return me;
    } catch (error) {
      if (error.status !== 401) throw error;
      client.assertCurrent(ticket);
      invalidate();
      return null;
    }
  }
  function email({ email, password, name }, signup = false) {
    if (typeof password !== 'string' || password.length < 12 || password.length > 128)
      throw new TypeError('Invalid password length');
    return change(() =>
      client.post(signup ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email', {
        email: email.trim(),
        password,
        rememberMe: false,
        ...(signup ? { name: name.trim() } : {}),
      }),
    );
  }
  async function signOut() {
    const response = await change(() => client.post('/api/auth/sign-out', {}));
    if (!response?.success) throw new ApiError(0, 'signout_unconfirmed');
  }
  return {
    refresh,
    signOut,
    email,
    change,
    invalidate,
    get account() {
      return account;
    },
  };
}
export const session = createSession();
if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === 'form.session.event') {
      session.invalidate();
      location.reload();
    }
  });
}
// Work that only this browser holds, such as unsent sets, can cancel this event to keep the person signed in.
// Ask once per sign-out, before anything closes.
export function maySignOut(page = globalThis.window) {
  return page?.dispatchEvent?.(new Event('form:before-sign-out', { cancelable: true })) ?? true;
}
export function notifyTabs() {
  try {
    localStorage.setItem('form.session.event', crypto.randomUUID());
  } catch {
    return false;
  }
}
