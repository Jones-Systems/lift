import './public-interactions.mjs';
import { api } from './transport.mjs';
import { session, notifyTabs } from './session.mjs';
import { accountActions } from './account-actions.mjs';

const configured = (value) =>
  ['configured_unverified', 'verified', 'configured'].includes(value?.status ?? value);
const hosts = { google: 'accounts.google.com', apple: 'appleid.apple.com', facebook: 'www.facebook.com' };
export function nextPath(path) {
  return typeof path === 'string' && /^\/(?:app(?:\/(?:workouts|home|coach|reports|exercises|plans|calendar|settings|welcome|history|library|s_[a-z0-9]{1,16}))?|account|studio|pricing)\/?$/.test(
    path,
  )
    ? path
    : '/account/';
}
export async function social(client, provider, capabilities, origin, next) {
  if (!Object.hasOwn(hosts, provider) || !configured(capabilities?.authentication?.[provider]))
    throw new Error('unconfigured');
  const callbackURL = origin + nextPath(next);
  const result = await client.post('/api/auth/sign-in/social', {
    provider,
    callbackURL,
    newUserCallbackURL: callbackURL,
    errorCallbackURL: origin + '/login/',
    disableRedirect: true,
  });
  const url = new URL(result.url);
  if (url.origin !== 'https://' + hosts[provider] || url.username || url.password)
    throw new Error('unexpected_provider');
  return url.href;
}
export async function redeem(client, code) {
  if (!/^[a-z0-9_-]{3,64}$/i.test(code)) throw new Error('invalid_code');
  await client.post('/v1/promo-redemptions', { code });
  return client.get('/v1/entitlements');
}
const rates = { weekly: [7, 'week'], monthly: [20, 'month'], yearly: [150, 'year'] };
export function offerFor(catalog, accountId, plan) {
  if (
    !catalog ||
    !accountId ||
    !Object.hasOwn(rates, plan) ||
    catalog?.accountId !== accountId ||
    catalog.environment !== 'test' ||
    !Array.isArray(catalog.plans) ||
    (catalog.resume && catalog.resume !== plan)
  )
    return null;
  const [price, unit] = rates[plan];
  const offer = catalog.plans.find((p) => p.plan === plan);
  if (offer?.priceLabel !== `$${price}.00 USD / ${unit}` || !/^[0-9a-f]{64}$/.test(offer.intent)) return null;
  return { plan, intent: offer.intent, ...(catalog.resume ? { resume: true } : {}) };
}
export async function checkout(client, offer, key) {
  const result = await client.post('/v1/purchases/web/checkout', offer, { idempotencyKey: key });
  const url = new URL(result.url);
  if (
    url.origin !== 'https://checkout.stripe.com' ||
    url.username ||
    url.password ||
    !/^\/c\/pay\/cs_test_[a-zA-Z0-9]{1,200}$/.test(url.pathname)
  )
    throw new Error('invalid_checkout');
  return url.href;
}
const $ = (s) => document.querySelector(s);
function submit(selector, handler, output, failure) {
  const form = $(selector);
  if (!form) return;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector('button:not([type=button])');
    if (button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    button.disabled = true;
    try {
      await handler(Object.fromEntries(new FormData(form)));
    } catch (error) {
      output.textContent = error.status === 429 ? 'Too many tries. Wait a minute and try again.' :
        typeof failure === 'function' ? failure(error) : failure;
    } finally {
      button.disabled = false;
    }
  };
}
function passwordControls() {
  for (const b of document.querySelectorAll('[data-show]'))
    b.onclick = () => {
      const field = b.form.elements.password;
      field.type = field.type === 'password' ? 'text' : 'password';
      b.textContent = field.type === 'password' ? 'Show password' : 'Hide password';
    };
}
export function authError(error, signup) {
  if (error.status === 429) return 'Too many tries. Wait a minute and try again.';
  if (error.code === 'network_error') return 'Could not reach Form. Check your connection and try again.';
  if (error.code === 'registration_mail_unavailable') return 'Email sign-up is off. Sign in with your usual method.';
  if (error.code === 'INVALID_OTP') return 'Check the code or request another one.';
  if (error.status >= 500) return 'Form is having trouble. Try again later.';
  if (error.code === 'registration_closed') return 'Registration is closed.';
  if (error.code === 'registration_unavailable') return 'Use the email address on your invitation.';
  if (['SIGN_IN_REQUIRED', 'USER_ALREADY_EXISTS', 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'EMAIL_ALREADY_EXISTS'].includes(error.code))
    return 'Try signing in with your usual method or resetting your password.';
  if (!signup && (error.status === 401 || ['INVALID_EMAIL_OR_PASSWORD', 'INVALID_PASSWORD'].includes(error.code)))
    return 'Check your email and password or reset your password.';
  return signup ? 'Could not create your account. Check your details.' : 'Could not sign in. Try again.';
}

async function auth() {
  const message = $('#message'),
    signup = $('[data-auth]').dataset.auth === 'signup';
  const params = new URLSearchParams(location.search);
  const next = nextPath(params.get('next') ?? '/app/');
  passwordControls();
  const notice = signup && $('#credentials > p a')?.previousSibling;
  if (notice) notice.textContent = 'Checking registration… ';
  const capabilities = await api.get('/v1/capabilities');
  const email = capabilities.authentication.emailPassword;
  const ready = configured(email) && (!signup || ['open', 'allowlist'].includes(email.registration));
  if (notice) notice.textContent = !ready ? '' : email.registration === 'open'
    ? 'Registration is open. ' : 'Use the email address on your invitation. ';
  $('#email fieldset').disabled = !ready;
  const recovery = configured(email.passwordRecovery);
  function mode() {
    const reset = !signup && location.hash === '#reset';
    $('#credentials').hidden = reset;
    if (!signup) {
      $('#reset').hidden = !reset;
      $('#request fieldset').disabled = !recovery;
    }
    message.textContent = reset
      ? recovery
        ? 'Codes expire in ten minutes.'
        : 'Password reset is not connected on this server yet.'
      : ready
        ? ''
        : signup
          ? 'Registration is closed.'
          : 'Email sign-in is not connected on this server yet.';
  }
  addEventListener('hashchange', mode);
  mode();
  if (params.has('error')) {
    message.textContent = 'That sign-in didn’t finish. Try again or use email.';
    history.replaceState(null, '', location.pathname);
  }
  for (const b of document.querySelectorAll('[data-provider]')) {
    const provider = b.dataset.provider;
    if (!configured(capabilities.authentication[provider])) continue;
    b.setAttribute('aria-disabled', 'false');
    b.querySelector('small').hidden = true;
    b.onclick = async () => {
      b.disabled = true;
      try {
        location.assign(
          await session.change(() => social(api, provider, capabilities, location.origin, next)),
        );
      } catch {
        message.textContent = 'Could not open sign-in. Try again or use email.';
        b.disabled = false;
      }
    };
  }
  submit(
    '#email',
    async (data) => {
      if (!ready) return;
      message.textContent = 'Checking your account…';
      const result = await session.email(data, signup);
      if (signup && result?.status === 'check_email') {
        const form = $('#email'), code = form.elements.otp;
        message.textContent = 'Check your email for an 8-digit code. If you already have an account, sign in instead.';
        const clear = () => {
          code.value = '';
          code.disabled = true;
          $('#signup-code').hidden = true;
          form.querySelector('.btn').textContent = 'Create account';
        };
        form.elements.email.oninput = clear;
        $('#signup-resend').onclick = () => { clear(); form.requestSubmit(); };
        $('#signup-code').hidden = false;
        code.disabled = false;
        code.value = '';
        form.querySelector('.btn').textContent = 'Confirm code';
        code.focus();
        return;
      }
      if (!result?.user?.id) throw new Error('invalid_auth');
      notifyTabs();
      location.assign(next);
    },
    message,
    error => authError(error, signup),
  );
  let address;
  submit(
    '#request',
    async ({ email }) => {
      if (!recovery) return;
      await api.post('/api/auth/email-otp/request-password-reset', { email });
      address = email;
      message.textContent = 'If that address has a Form password, a code is on its way.';
      $('#confirm').hidden = false;
      $('#request button').textContent = 'Send another code';
    },
    message,
    'Could not request a code. Try again.',
  );
  submit(
    '#confirm',
    async ({ otp, password }) => {
      if (!recovery || !address) return;
      await session.change(() =>
        api.post('/api/auth/email-otp/reset-password', { email: address, otp, password }),
      );
      notifyTabs();
      location.replace('/login/');
    },
    message,
    'That code didn’t work. Check it or request another.',
  );
}

// A missing preview route on older servers must leave ordinary checkout usable.
export async function offerPreview(client, accountId, panel, onAccess, signal) {
  const path = '/v1/me/plus-preview';
  const ticket = client.generation();
  const current = () => !signal?.aborted && panel.isConnected && ticket === client.generation();
  const eligible = (result) => result?.accountId === accountId && result.eligible === true;
  const status = await client.get(path).catch(() => null);
  if (!current() || !eligible(status) || status.skipped !== false) return false;

  const button = panel.querySelector('#skip-payment');
  const message = panel.querySelector('#preview-status');
  let idempotencyKey;
  button.onclick = async () => {
    if (!current() || button.disabled || panel.hidden) return;
    button.disabled = true;
    message.textContent = 'Checking Form Plus access…';
    try {
      idempotencyKey ??= crypto.randomUUID();
      const result = await client.post(path, { accountId }, { idempotencyKey });
      if (!current()) return;
      if (!eligible(result) || result.skipped !== true) throw new Error('preview_unconfirmed');
      const access = await client.get('/v1/entitlements');
      if (!current()) return;
      if (!hasFormPlus(access, accountId))
        throw new Error('access_unconfirmed');
      if (!access.grants.some(grant => grant?.source === 'preview' && grant.entitlement === 'form_plus' &&
          grant.environment === 'zero_charge' && grant.active === true && grant.expiresAt === null))
        throw new Error('preview_unconfirmed');
      onAccess(access);
    } catch {
      if (!current()) return;
      message.textContent = 'Could not confirm Form Plus. Check your membership or try again.';
      button.disabled = false;
    }
  };
  panel.hidden = false;
  return true;
}

export function hasFormPlus(value, accountId) {
  if (!accountId || value?.accountId !== accountId || !Array.isArray(value.active) || !Array.isArray(value.grants))
    throw new Error('invalid_membership');
  return value.active.includes('form_plus');
}

// Stripe returns to Account. Remember only the workspace path in this tab.
// A return URL never proves payment. Reopen the requested view after a fresh check.
const returnKey = 'form.checkout.workspace';
function checkoutReturn() {
  try {
    const path = nextPath(sessionStorage.getItem(returnKey));
    sessionStorage.removeItem(returnKey);
    if (!/^\/(app|studio)(\/|$)/.test(path) || location.hash) return;
    const controller = new AbortController();
    addEventListener('pagehide', () => controller.abort(), { once: true });
    return { signal: controller.signal, onActive: () => location.replace(path) };
  } catch {
    // Storage may be unavailable. Account still shows the current membership and Open app.
  }
}

export async function billing({ member, access, onActive, signal } = {}) {
  const preview = $('#preview');
  const form = $('#checkout'),
    availability = $('#availability'),
    cta = form.querySelector('button');
  form.onsubmit = (event) => event.preventDefault();
  let catalog,
    active = false,
    accountId,
    displayedPlan,
    attempt;
  function update() {
    if (signal?.aborted) return;
    const plan = form.elements.plan.value;
    if (plan !== displayedPlan) {
      form.elements.consent.checked = false;
      displayedPlan = plan;
    }
    const [amount, unit] = rates[plan];
    const canSkip = preview && !preview.hidden && !active;
    $('#terms').textContent = canSkip
      ? `Standard price is $${amount}.00 per ${unit}. Skip payment for free access with no renewal.`
      : `$${amount}.00 today, then $${amount}.00 every ${unit} until canceled. No free trial. Cancel before renewal to keep access through the paid ${unit} and avoid the next charge.`;
    const enabled = !active && !!offerFor(catalog, accountId, plan);
    cta.setAttribute('aria-disabled', String(!enabled || !form.elements.consent.checked));
    if (!accountId) return;
    if (canSkip) {
      availability.textContent = 'Checkout is off for your test account. Review any plan, then skip payment.';
      return;
    }
    if (active) availability.textContent = 'Buying is paused while your current membership is active.';
    else if (!enabled) availability.textContent = 'Test checkout is not available for this plan on this server.';
    else availability.textContent = form.elements.consent.checked
      ? 'Stripe test mode only. No real charges.'
      : 'Agree to automatic renewal to start test checkout. No real charges.';
  }
  form.onchange = update;
  update();
  const me = member ?? await session.refresh();
  if (!me) {
    const login = document.createElement('a');
    login.href = '/login/?next=/account/';
    login.textContent = 'Sign in to check membership, redeem a code or try test checkout.';
    availability.replaceChildren(login);
    if ($('#access')) {
      $('#access').textContent = 'Sign in to view your account.';
      $('#grant').replaceChildren(login.cloneNode(true));
      $('#promo').hidden = true;
      $('#settings').hidden = true;
    }
    return;
  }
  accountId = me.accountId;
  if ($('#signout')) {
    $('#signout').hidden = false;
    $('#signout').onclick = async () => {
      try {
        await session.signOut();
        notifyTabs();
        location.replace('/login/');
      } catch {
        $('#profile').textContent = 'Could not confirm sign-out. Try again.';
      }
    };
  }
  function membership(value) {
    if (signal?.aborted) return;
    active = hasFormPlus(value, accountId);
    if (active && preview) preview.hidden = true;
    if ($('#access')) {
      $('#access').textContent = active
        ? 'Form Plus is active'
        : location.search
          ? 'Waiting for payment confirmation'
          : 'No active membership';
      $('#grant').textContent = value.grants
        .map((g) =>
          [g.source, g.active ? 'active' : 'ended', g.expiresAt?.slice(0, 10)].filter(Boolean).join(' · '),
        )
        .join(' / ');
    }
    update();
    if (active) onActive?.();
  }
  if ($('#profile')) {
    passwordControls();
    $('#profile').textContent = me.profile.name;
    const settings = await api.get('/v1/me/settings').catch(() => null);
    if (settings?.accountId === accountId)
      $('#profile').textContent = [
        me.profile.name,
        settings.identity.email,
        settings.identity.signInMethods.join(', '),
        me.onboarding?.status,
      ].filter(Boolean).join(' · ');
    accountActions(api, accountId, settings, submit);
  }
  const entitlements = access ?? await api.get('/v1/entitlements');
  membership(entitlements);
  if (onActive && !active) {
    // Checkout may be confirmed asynchronously or a code may be used in another tab.
    let checking = false;
    const refresh = async () => {
      if (checking || active || document.hidden || signal.aborted) return;
      checking = true;
      try {
        const value = await api.get('/v1/entitlements', { signal });
        if (hasFormPlus(value, accountId)) membership(value);
      } catch {
        // Leave the gate in place while confirmation is unavailable.
      } finally { checking = false; }
    };
    const timer = setInterval(refresh, 5000);
    signal.addEventListener('abort', () => clearInterval(timer), { once: true });
    addEventListener('focus', refresh, { signal });
    document.addEventListener('visibilitychange', refresh, { signal });
  }
  if ($('#promo')) {
    $('#promo button').disabled = false;
    submit(
      '#promo',
      async ({ code }) => {
        $('#redeemed').textContent = 'Checking code…';
        membership(await redeem(api, code));
        if (active) notifyTabs();
        $('#redeemed').textContent = 'Code accepted. Membership refreshed.';
      },
      $('#redeemed'),
      'Could not confirm the code. Check your membership before trying again.',
    );
  }
  if (!active && preview) {
    const offered = await offerPreview(api, accountId, preview, (value) => {
      membership(value);
      notifyTabs();
      if (!onActive) location.replace('/app/');
    }, signal);
    if (signal?.aborted) return;
    if (offered) {
      if (active) preview.hidden = true;
      update();
      return;
    }
  }
  // An unconfigured server does not mount the test checkout routes.
  if (active || entitlements.purchases?.status === 'unconfigured') return;
  catalog = await api.get('/v1/purchases/web/catalog').catch(() => null);
  if (signal?.aborted) return;
  if (catalog?.resume && Object.hasOwn(rates, catalog.resume)) form.elements.plan.value = catalog.resume;
  update();
  submit(
    '#checkout',
    async ({ plan, consent }) => {
      const offer = offerFor(catalog, accountId, plan);
      if (!offer || active || !consent || plan !== displayedPlan) return;
      if (attempt?.intent !== offer.intent) attempt = { intent: offer.intent, key: crypto.randomUUID() };
      const inputs = form.querySelectorAll('input');
      const ticket = api.generation();
      const current = () => !active && !signal?.aborted && ticket === api.generation() &&
        plan === displayedPlan && form.elements.plan.value === plan && form.elements.consent.checked;
      for (const input of inputs) input.disabled = true;
      try {
        membership(await api.get('/v1/entitlements'));
        if (!current()) return;
        availability.textContent = 'Opening Stripe test checkout…';
        const url = await checkout(api, offer, attempt.key);
        if (!current()) return;
        if (member && onActive) {
          try { sessionStorage.setItem(returnKey, nextPath(location.pathname)); } catch { /* optional */ }
        }
        location.assign(url);
      } finally {
        for (const input of inputs) input.disabled = false;
        update();
      }
    },
    availability,
    'Could not confirm test checkout. Check membership before retrying.',
  );
}
if (typeof document !== 'undefined') {
  if ($('[data-auth]'))
    auth().catch(() => {
      $('#message').textContent = 'Cannot check sign-in options. Reload to try again.';
    });
  else if ($('#checkout'))
    billing(checkoutReturn()).catch(() => {
      $('#availability').textContent = 'Cannot check membership. Reload to try again.';
      if ($('#access')) $('#access').textContent = 'Membership unavailable';
    });
}
