const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 200) => typeof value === 'string' && value.length > 0 && value.length <= max;
const id = value => text(value, 80) && /^[a-zA-Z0-9_-]+$/.test(value);
const revision = value => Number.isSafeInteger(value) && value >= 0;
const accountUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const exactKeys = (value, keys) => object(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const timestamp = value => {
  if (!text(value, 40) || !Number.isFinite(Date.parse(value))) return false;
  return new Date(value).toISOString() === value;
};
const coherentIdentity = value => object(value) && accountUuid(value.accountId) && value.appAccountToken === value.accountId;

const webPlans = new Set(['weekly', 'monthly', 'yearly']);
const offerLabel = value => text(value, 100) && value.trim() === value && !/[\u0000-\u001f\u007f]/.test(value);

function testCatalog(value, account) {
  const pending = object(value) && Object.hasOwn(value, 'resume');
  const keys = ['accountId', 'environment', 'plans'];
  if (!exactKeys(value, pending ? [...keys, 'resume'] : keys) || value.accountId !== account.accountId || value.environment !== 'test' ||
      !Array.isArray(value.plans) || !value.plans.length || value.plans.length > webPlans.size) return [];
  const seen = new Set();
  for (const item of value.plans) {
    if (!exactKeys(item, ['plan', 'label', 'priceLabel', 'intent']) || !webPlans.has(item.plan) || seen.has(item.plan) ||
        typeof item.intent !== 'string' || !/^[a-f0-9]{64}$/.test(item.intent) ||
        !offerLabel(item.label) || !offerLabel(item.priceLabel)) return [];
    seen.add(item.plan);
  }
  // A pending checkout can only be resumed for a plan in the authenticated catalog.
  return value.plans.filter(item => !pending || item.plan === value.resume)
    .map(item => Object.freeze({ ...item, resume: pending }));
}

function sameOffer(a, b) {
  return a.plan === b.plan && a.resume === b.resume && a.intent === b.intent &&
    a.label === b.label && a.priceLabel === b.priceLabel;
}

function testCheckoutUrl(value) {
  if (!exactKeys(value, ['url']) || !text(value.url, 8192)) throw new Error('invalid_checkout');
  const url = new URL(value.url);
  if (url.href !== value.url || url.origin !== 'https://checkout.stripe.com' || url.username || url.password ||
      !/^\/c\/pay\/cs_test_[A-Za-z0-9]{1,200}$/.test(url.pathname)) throw new Error('invalid_checkout');
  return url.href;
}

export function validateRuntimeConfig(value, browserOrigin) {
  try {
    if (!object(value) || typeof value.trackingEnabled !== 'boolean') return null;
    const api = new URL(value.apiBase), browser = new URL(browserOrigin), verified = new URL(value.verifiedBrowserOrigin);
    for (const url of [api, browser, verified]) {
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    }
    if (verified.origin !== browser.origin || value.apiBase !== api.origin || value.verifiedBrowserOrigin !== verified.origin) return null;
    return Object.freeze({ apiBase: api.origin, verifiedBrowserOrigin: verified.origin });
  } catch { return null; }
}

export function parseCapabilities(value) {
  const email = value?.authentication?.emailPassword;
  if (!exactKeys(email, ['status', 'registration', 'passwordRecovery', 'emailChange']) || !exactKeys(value?.authentication?.session, ['transport', 'expiresInSeconds']) || !['configured_unverified', 'unconfigured'].includes(email.status) ||
      !['closed', 'allowlist'].includes(email.registration) || ![email.passwordRecovery, email.emailChange].every(status => ['unconfigured', 'configured_unverified', 'verified'].includes(status)) ||
      value?.authentication?.session?.transport !== 'signed_bearer_or_cookie' || value.authentication.session.expiresInSeconds !== 604800) throw new Error('invalid_capabilities');
  // Mail metadata does not enable website credential or recovery actions.
  return Object.freeze({ status: email.status, registration: email.registration, passwordRecovery: email.passwordRecovery, emailChange: email.emailChange, recovery: 'unavailable' });
}

export function parseMe(value) {
  if (!coherentIdentity(value) || !revision(value.profile?.revision) || !object(value.profile) ||
      !text(value.profile.name, 100) || !revision(value.preferences?.revision) || !object(value.preferences) ||
      !revision(value.onboarding?.revision) || !['draft', 'completed'].includes(value.onboarding?.status)) throw new Error('invalid_account');
  return Object.freeze({ accountId: value.accountId, appAccountToken: value.appAccountToken, name: value.profile.name, onboardingComplete: value.onboarding.status === 'completed' });
}

export function parsePurchaseCapabilities(value) {
  if (!exactKeys(value, ['status', 'environment', 'chargesEnabled', 'verification', 'onlineCertificateRevocation']) ||
      !['unconfigured', 'configured_unverified'].includes(value.status) || value.environment !== 'Sandbox' ||
      value.chargesEnabled !== false || value.verification !== 'apple_jws_offline' || value.onlineCertificateRevocation !== false) throw new Error('invalid_purchase_capabilities');
  return Object.freeze({ ...value });
}

export function parseEntitlements(value, account) {
  if (!coherentIdentity(value) || !coherentIdentity(account) || value.accountId !== account.accountId || value.appAccountToken !== account.appAccountToken ||
      !exactKeys(value, ['accountId', 'appAccountToken', 'grants', 'active', 'purchases']) || !Array.isArray(value.active) || value.active.length > 20 ||
      value.active.some(x => x !== 'form_plus') || new Set(value.active).size !== value.active.length ||
      !Array.isArray(value.grants) || value.grants.length > 1000) throw new Error('invalid_entitlements');
  const purchaseCapabilities = parsePurchaseCapabilities(value.purchases), grantIds = new Set(), appleSourceIds = new Set();
  for (const grant of value.grants) {
    if (!object(grant) || !id(grant.id) || grantIds.has(grant.id) || grant.entitlement !== 'form_plus' ||
        typeof grant.active !== 'boolean' || !timestamp(grant.grantedAt)) throw new Error('invalid_entitlements');
    grantIds.add(grant.id);
    if (grant.source === 'promo') {
      if (!exactKeys(grant, ['id', 'entitlement', 'source', 'grantedAt', 'expiresAt', 'environment', 'active']) ||
          grant.environment !== 'zero_charge' || !timestamp(grant.expiresAt)) throw new Error('invalid_entitlements');
    } else if (grant.source === 'preview') {
      if (!exactKeys(grant, ['id', 'entitlement', 'source', 'grantedAt', 'expiresAt', 'environment', 'active']) ||
          !accountUuid(grant.id) || !grant.active || grant.environment !== 'zero_charge' || grant.expiresAt !== null)
        throw new Error('invalid_entitlements');
    } else if (grant.source === 'stripe') {
      if (!exactKeys(grant, ['id', 'entitlement', 'source', 'grantedAt', 'expiresAt', 'environment', 'active']) ||
          purchaseCapabilities.status !== 'configured_unverified' || grant.environment !== 'test' || !grant.active ||
          !/^[a-f0-9]{64}$/.test(grant.id) || !timestamp(grant.expiresAt) ||
          Date.parse(grant.expiresAt) <= Date.parse(grant.grantedAt)) throw new Error('invalid_entitlements');
    } else if (grant.source === 'apple') {
      if (!exactKeys(grant, ['id', 'entitlement', 'source', 'sourceId', 'grantedAt', 'expiresAt', 'environment', 'active']) ||
          purchaseCapabilities.status !== 'configured_unverified' || grant.environment !== 'Sandbox' ||
          typeof grant.sourceId !== 'string' || !/^[0-9]{1,64}$/.test(grant.sourceId) || appleSourceIds.has(grant.sourceId) ||
          (grant.expiresAt !== null && !timestamp(grant.expiresAt))) throw new Error('invalid_entitlements');
      appleSourceIds.add(grant.sourceId);
    } else throw new Error('invalid_entitlements');
  }
  const activeGrants = [...new Set(value.grants.filter(x => x.active).map(x => x.entitlement))];
  if (activeGrants.length !== value.active.length || activeGrants.some(x => !value.active.includes(x))) throw new Error('invalid_entitlements');
  return Object.freeze({ accountId: value.accountId, appAccountToken: value.appAccountToken,
    active: Object.freeze([...value.active]), purchases: 'unavailable', purchaseCapabilities });
}

// Configured source consumers must share their composition owner's operation dispatcher.
export function configuredSessionOptions(options) {
  const runtime = validateRuntimeConfig(options?.config, options?.browserOrigin);
  if (!runtime || typeof options?.fetchImpl !== 'function' || typeof options?.sessionDispatch?.run !== 'function') {
    throw new TypeError('configured_session_options_required');
  }
  return Object.freeze({ config: Object.freeze({ ...runtime, trackingEnabled: options.config.trackingEnabled }),
    browserOrigin: runtime.verifiedBrowserOrigin, fetchImpl: options.fetchImpl,
    sessionDispatch: Object.freeze({ run: options.sessionDispatch.run.bind(options.sessionDispatch) }) });
}

// Tests inject synthetic transports; configured source alone proves no deployed provider behavior.
function accountAdapter({ config, browserOrigin, fetchImpl = globalThis.fetch, onChange = () => {} } = {},
  { synthetic = false, sessionDispatch = null, checkout = null } = {}) {
  const runtime = validateRuntimeConfig(config, browserOrigin);
  const existingSession = sessionDispatch !== null || checkout !== null;
  let checkoutAttempt = null;
  let epoch = 0, queue = Promise.resolve(), capabilities = null;
  let state = Object.freeze({ status: 'unavailable', account: null, entitlements: null, message: 'Account service is unavailable in this preview.', ...(existingSession ? { error: null } : {}) });
  const emit = (status, message, account = null, entitlements = null, error = null) => {
    checkout?.hide();
    if (status === 'anonymous' || (checkoutAttempt && account && (account.accountId !== checkoutAttempt.accountId || entitlements.active.length))) {
      checkoutAttempt = null;
    }
    state = Object.freeze({ status, message, account, entitlements, ...(existingSession ? { error } : {}) }); onChange(state); return state;
  };
  const current = ticket => ticket === epoch;
  async function request(path, method = 'GET', body, key) {
    if (!runtime || typeof fetchImpl !== 'function') throw new Error('unavailable');
    const response = await fetchImpl(`${runtime.apiBase}${path}`, { method, credentials: 'include', cache: 'no-store', redirect: 'error',
      headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(key === undefined ? {} : { 'Idempotency-Key': key }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (!response.ok) { const error = new Error(response.status === 401 ? 'unauthenticated' : 'request_failed'); error.status = response.status; throw error; }
    return response.json();
  }
  function failure(error, ticket, effect = 'none') {
    if (!current(ticket)) return state;
    if (error?.message === 'account_changed') checkoutAttempt = null;
    const anonymous = error?.status === 401;
    const signIn = checkout?.hosted ? 'Sign in to the test service, then check readiness again.'
      : checkout ? 'No test session found. Check readiness after the test adapter signs in.'
      : 'Sign in to continue. Your session may have expired.';
    const code = checkout ? (anonymous ? 'unauthenticated' : 'account_unconfirmed') : error?.code ?? error?.message ?? 'unavailable';
    return emit(anonymous ? 'anonymous' : 'unavailable',
      anonymous ? signIn : 'Account readback failed. Access has not been confirmed.', null, null,
      existingSession ? Object.freeze({ code, status: error?.status ?? null, effect }) : null);
  }
  async function membership(ticket, expected) {
    const first = parseMe(await request('/v1/me'));
    if (!current(ticket)) return null;
    if (expected && first.accountId !== expected.accountId) throw new Error('account_changed');
    const entitlements = parseEntitlements(await request('/v1/entitlements'), first);
    if (!current(ticket)) return null;
    let plans = [];
    if (checkout && entitlements.purchaseCapabilities.status === 'configured_unverified' && !entitlements.active.length) {
      try { plans = testCatalog(await request('/v1/purchases/web/catalog'), first); }
      catch (error) {
        // An absent or blocked catalog must not disable ordinary account readback.
        if (error?.status === 401 || error?.status === 403) throw error;
      }
      if (!current(ticket)) return null;
    }
    const second = parseMe(await request('/v1/me'));
    if (!current(ticket)) return null;
    if (first.accountId !== second.accountId || first.appAccountToken !== second.appAccountToken || entitlements.accountId !== second.accountId || entitlements.appAccountToken !== second.appAccountToken) throw new Error('account_changed');
    return { account: second, entitlements, plans };
  }
  async function readback(ticket) {
    const result = await membership(ticket);
    if (!current(ticket)) return state;
    const { account, entitlements, plans } = result;
    emit('authenticated', 'Account confirmed by the server. App continuation is not configured.', account, entitlements);
    // Keep a lost create keyed to its exact offer across unavailable reads.
    if (checkoutAttempt && plans.length && !plans.some(item => sameOffer(item, checkoutAttempt.offer))) checkoutAttempt = null;
    const choices = checkoutAttempt && !checkoutAttempt.offer.resume
      ? plans.filter(item => sameOffer(item, checkoutAttempt.offer)) : plans;
    if (choices.length && current(ticket)) checkout.show(choices, offer => beginCheckout(ticket, account, offer));
    return state;
  }
  async function submitCheckout(attempt, { account, entitlements }, offer) {
    const { plan, intent, resume } = offer;
    if (checkoutAttempt?.accountId !== account.accountId || !sameOffer(checkoutAttempt.offer, offer)) {
      checkoutAttempt = { accountId: account.accountId, offer, key: globalThis.crypto.randomUUID() };
    }
    let url;
    try {
      const body = resume ? { plan, intent, resume: true } : { plan, intent };
      url = testCheckoutUrl(await request('/v1/purchases/web/checkout', 'POST', body, checkoutAttempt.key));
    } catch (error) {
      if (!current(attempt)) return;
      if (error?.status === 401 || error?.status === 403) return failure(error, attempt);
      if (error?.status === 409) {
        checkoutAttempt = null;
        return emit('authenticated', 'Checkout is blocked. Check your existing subscriptions before trying again.', account, entitlements);
      }
      return emit('authenticated', 'Test checkout could not be confirmed. Check readiness before trying again.', account, entitlements,
        Object.freeze({ code: 'checkout_unconfirmed', status: error?.status ?? null, effect: 'unknown' }));
    }
    if (!current(attempt)) return;
    try {
      const last = parseMe(await request('/v1/me'));
      if (!current(attempt)) return;
      if (last.accountId !== account.accountId || last.appAccountToken !== account.appAccountToken) throw new Error('account_changed');
      checkout.open(url);
    } catch (error) { return failure(error, attempt, 'unknown'); }
  }
  function beginCheckout(ticket, account, offer) {
    if (!current(ticket)) return;
    // Consume this set of controls synchronously, before even the first queued read.
    const attempt = ++epoch;
    checkout.busy();
    return serialized(async () => {
      if (!current(attempt)) return;
      try {
        const fresh = await membership(attempt, account);
        if (!current(attempt)) return;
        if (!fresh.plans.some(item => sameOffer(item, offer))) {
          return emit('authenticated', 'Membership or plan availability changed. Check readiness to see current options.', fresh.account, fresh.entitlements);
        }
        return await submitCheckout(attempt, fresh, offer);
      } catch (error) { return failure(error, attempt); }
    });
  }
  function serialized(operation) {
    if (sessionDispatch) return sessionDispatch.run(operation);
    const result = queue.then(operation); queue = result.catch(() => {}); return result;
  }
  async function capabilitiesRead(ticket) {
    const result = parseCapabilities(await request('/v1/capabilities'));
    if (!current(ticket)) return false;
    capabilities = result;
    // Compatible metadata permits readback only; it is not deployment qualification.
    return (synthetic || existingSession) && result.status === 'configured_unverified';
  }
  function refresh() {
    const ticket = ++epoch; emit('checking', 'Checking account readiness…');
    if (!runtime) return Promise.resolve(emit('unavailable', 'Account service is unavailable. Real credentials are disabled on this preview.'));
    return serialized(async () => {
      if (!current(ticket)) return state;
      try {
        if (!await capabilitiesRead(ticket)) return current(ticket) ? emit('unavailable', 'The account runtime has not been verified. Credential submission is disabled.') : state;
        if (!current(ticket)) return state;
        return await readback(ticket);
      } catch (error) { return failure(error, ticket); }
    });
  }
  function authenticate(kind, input) {
    const ticket = ++epoch;
    emit('checking', 'Previous account details cleared. Checking readiness…');
    return serialized(async () => {
      if (!current(ticket)) return state;
      try {
        if (!runtime || !await capabilitiesRead(ticket)) throw new Error('unavailable');
        if (!current(ticket)) return state;
        if (kind === 'signup' && capabilities.registration !== 'allowlist') return emit('registration-closed', 'Registration is closed.');
        if (!object(input) || !text(input.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ||
            !text(input.password, 128) || input.password.length < 12 || (kind === 'signup' && !text(input.name?.trim(), 100))) throw new Error('invalid_fields');
        // Serialize cookie mutations. A switch clears the old server session before another sign-in.
        const signedOut = await request('/api/auth/sign-out', 'POST', {});
        if (!object(signedOut) || signedOut.success !== true) throw new Error('invalid_signout');
        if (!current(ticket)) return state;
        const result = await request(kind === 'signup' ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email', 'POST',
          { email: input.email, password: input.password, rememberMe: false, ...(kind === 'signup' ? { name: input.name.trim() } : {}) });
        if (!object(result) || !id(result.user?.id)) throw new Error('invalid_auth');
        if (!current(ticket)) return state;
        return await readback(ticket);
      } catch (error) { return failure(error, ticket); }
    });
  }
  function signout() {
    const ticket = ++epoch; emit('anonymous', 'Account details cleared. Signing out…');
    if (!runtime) return Promise.resolve(emit('unavailable', 'Account service is unavailable; no server logout was performed.'));
    return serialized(async () => {
      if (sessionDispatch && !current(ticket)) return state;
      try {
        const result = await request('/api/auth/sign-out', 'POST', {});
        if (!object(result) || result.success !== true) throw new Error('invalid_signout');
        return current(ticket) ? emit('anonymous', checkout ? 'Test session signed out.' : 'Signed out. Sign in to continue.') : state;
      } catch (error) {
        const message = 'Local account details cleared. Server sign-out could not be confirmed; close this browser before sharing it.';
        const detail = existingSession ? Object.freeze({ code: 'signout_unconfirmed', status: error.status ?? null, effect: 'unknown' }) : null;
        if (current(ticket)) return emit(existingSession ? 'unknown' : 'unavailable', message, null, null, detail);
        // A local clear must not hide the outcome of an already-dispatched cookie mutation.
        return existingSession ? Object.freeze({ status: 'unknown', message, account: null, entitlements: null, error: detail }) : state;
      }
    });
  }
  function clear() {
    epoch++; capabilities = null; checkoutAttempt = null;
    return emit('unavailable', 'Local account details cleared. Local clear does not perform server sign-out.');
  }
  const credentialsUnavailable = () => { throw new Error('credential_submission_unavailable'); };
  return Object.freeze({ snapshot: () => state, capabilities: () => capabilities,
    refresh, me: refresh, entitlements: refresh,
    signin: existingSession ? credentialsUnavailable : input => authenticate('signin', input),
    signup: existingSession ? credentialsUnavailable : input => authenticate('signup', input), signout,
    switchAccount: existingSession ? credentialsUnavailable : input => authenticate('signin', input),
    ...(existingSession ? { clear, invalidate: clear } : {}) });
}

export function createAccountAdapter(options) { return accountAdapter(options); }

export function createConfiguredAccountAdapter(options) {
  const configured = configuredSessionOptions(options);
  return accountAdapter(configured, { sessionDispatch: configured.sessionDispatch });
}

// Explicit local contract seam; never used by the page mount or real runtime configuration.
export function createSyntheticContractAdapter(options) {
  const runtime = validateRuntimeConfig(options?.config, options?.browserOrigin);
  if (!runtime || ![runtime.apiBase, runtime.verifiedBrowserOrigin].every(origin => new URL(origin).hostname.endsWith('.invalid')) ||
      typeof options?.fetchImpl !== 'function' || options.fetchImpl === globalThis.fetch) throw new Error('synthetic_transport_required');
  return accountAdapter(options, { synthetic: true });
}

function testCheckoutPanel(root, openCheckout, hosted) {
  const panel = root.querySelector('[data-checkout]');
  if (!panel || typeof globalThis.crypto?.randomUUID !== 'function') return null;
  const choices = panel.querySelector('[data-checkout-plans]');
  const status = panel.querySelector('[data-checkout-status]');
  return {
    hosted,
    hide() {
      panel.hidden = true;
      choices.replaceChildren();
      status.textContent = '';
    },
    show(plans, select) {
      choices.replaceChildren(...plans.map(offer => {
        const button = root.ownerDocument.createElement('button');
        button.type = 'button';
        button.className = 'button button-outline';
        button.setAttribute('aria-describedby', 'checkout-help checkout-status');
        const label = root.ownerDocument.createElement('strong');
        label.textContent = offer.resume ? `Resume ${offer.label}` : offer.label;
        button.append(label, ' ', offer.priceLabel);
        button.addEventListener('click', event => {
          if (!hosted || event?.isTrusted === true) return select(offer);
        });
        return button;
      }));
      panel.hidden = false;
    },
    busy() {
      status.textContent = 'Checking your plan for test checkout. Please wait.';
      for (const button of choices.children) button.setAttribute('aria-disabled', 'true');
    },
    open(url) {
      openCheckout(url);
      status.textContent = hosted ? 'Opening Stripe test checkout…'
        : 'Test checkout link captured. Check readiness to review your membership.';
    },
  };
}

export async function mountAccount(root, {
  fetchImpl = globalThis.fetch, browserOrigin = globalThis.location?.origin, openCheckout, hostedTestOrigin,
} = {}) {
  const view = root.ownerDocument.defaultView;
  const hosted = hostedTestOrigin !== undefined;
  if (hosted) {
    const port = Number(view.location.port);
    if (!Number.isInteger(port) || port < 1024 || port > 65535 || hostedTestOrigin !== `https://127.0.0.1:${port}` ||
        view.location.origin !== hostedTestOrigin || view.top !== view || fetchImpl !== globalThis.fetch ||
        typeof openCheckout !== 'function') throw new Error('checkout_origin_mismatch');
    browserOrigin = hostedTestOrigin;
    fetchImpl = (url, init) => view.fetch(url, { ...init, mode: 'same-origin' });
  }
  let config = null;
  try {
    const response = await fetchImpl('/assets/runtime-config.json', { credentials: 'omit', cache: 'no-store', redirect: 'error' });
    if (response.ok) config = await response.json();
  } catch {}
  const status = root.querySelector('[data-account-status]'), member = root.querySelector('[data-member]');
  const forms = [...root.querySelectorAll('form')];
  // A static file alone cannot opt the page into account requests or hosted navigation.
  const synthetic = fetchImpl !== globalThis.fetch && typeof openCheckout === 'function' &&
    browserOrigin === 'https://account.example.test';
  const checkout = (hosted || synthetic) && validateRuntimeConfig(config, browserOrigin) &&
    exactKeys(config, ['apiBase', 'verifiedBrowserOrigin', 'trackingEnabled', 'checkout', 'download']) &&
    config.apiBase === (hosted ? hostedTestOrigin : 'https://api.example.test') && !config.trackingEnabled && config.download === null &&
    exactKeys(config.checkout, ['enabled', 'environment']) && config.checkout.enabled === true &&
    config.checkout.environment === 'test' ? testCheckoutPanel(root, openCheckout, hosted) : null;
  const adapter = accountAdapter({ config: checkout ? config : null, browserOrigin, fetchImpl, onChange(state) {
    status.textContent = state.message;
    member.textContent = state.account ? `${state.account.name} · ${state.account.onboardingComplete ? 'Onboarding complete' : 'Onboarding in progress'} · ${state.entitlements.active.includes('form_plus') ? 'Form Plus entitlement confirmed' : 'No active Form Plus entitlement'}.` : '';
    member.hidden = !state.account;
    for (const form of forms) form.querySelector('fieldset').disabled = true;
    root.querySelector('[data-signout]').disabled = !checkout;
    root.querySelector('[data-registration]').textContent = 'Registration and credential entry are disabled in this preview.';
  } }, { checkout });
  if (checkout) {
    view.addEventListener('pagehide', adapter.clear);
    view.addEventListener('pageshow', event => { if (event.persisted) return adapter.refresh(); });
  }
  for (const form of forms) form.addEventListener('submit', event => event.preventDefault());
  root.querySelector('[data-signout]').addEventListener('click', event => {
    if (hosted && event?.isTrusted !== true) return;
    forms.forEach(form => form.reset());
    return adapter.signout();
  });
  root.querySelector('[data-refresh]').addEventListener('click', () => adapter.refresh());
  await adapter.refresh();
  return adapter;
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('[data-account]');
  // Each disposable checkout distribution owns its account mount.
  if (root && !root.querySelector('[data-checkout]')) mountAccount(root);
}
