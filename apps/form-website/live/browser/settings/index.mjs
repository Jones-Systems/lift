import { escape as h } from '../training/charts.mjs';
import { actionError } from '../account-actions.mjs';
import { equipment, labels } from '../welcome/plan.mjs';
import { privacyActions, security } from './privacy.mjs';

const methods = { emailPassword: 'Email and password', phone: 'Phone', google: 'Google', apple: 'Apple', facebook: 'Facebook' };
const lookOptions = {
  experience: { friendly: 'Friendly', muted: 'Muted', clinical: 'Clinical' },
  figure: { illustrated: 'Illustrated', anatomy: 'Anatomy' },
  lettering: { casual: 'Casual', formal: 'Formal' },
};
// Early versions save and apply. Nothing draws the detailed muscle figure yet.
const lookNotes = { muted: 'Early version', clinical: 'Early version', anatomy: 'Coming soon' };

export function membershipDetail({ entitlements, hasFormPlus }) {
  if (!hasFormPlus) return 'No active membership';
  const grants = entitlements.grants.filter(g => g.active && g.entitlement === 'form_plus');
  const dates = grants.map(g => Date.parse(g.expiresAt));
  if (!dates.length || !dates.every(Number.isFinite)) return 'Form Plus, active';
  return 'Form Plus, active through ' + new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(Math.max(...dates));
}

const row = (title, detail, control = '') => `<div class="settings-row">
  <div><b>${title}</b><p>${h(detail)}</p></div>${control}</div>`;
const edit = (title, detail, field, controls) => `<details><summary>${title}<span>${h(detail)}</span></summary>
  <form method="post" data-action="${field}">${controls}<button class="btn btn--compact">Save</button></form></details>`;
function choices(field, options, selected) {
  return `<div class="settings-options">${Object.entries(options).map(([key, label]) =>
    `<button class="pill" data-field="${field}" value="${key}" aria-pressed="${key === selected}"${
      key === 'anatomy' ? ' aria-disabled="true"' : ''}>${label}${Object.hasOwn(lookNotes, key) ? ' · ' + lookNotes[key] : ''}</button>`).join('')}</div>`;
}

function look(ctx) {
  if (!ctx.hasFormPlus) return row('Make Form your own', 'Look and Studio are available with Form Plus.');
  const appearance = ctx.customizationSync?.current?.config.appearance;
  const controls = ctx.serverSupportsV2 && appearance ? [
    ['Experience', 'experience'], ['Figures', 'figure'], ['Lettering', 'lettering'],
  ].map(([label, field]) => row(label, '', choices(field, lookOptions[field], appearance[field]))).join('') : '';
  return controls + row('Studio', 'Arrange your screens and choose a theme.', '<a class="link" href="/studio/">Open Studio</a>');
}

export function settingsContent(ctx, settings) {
  const { me, hasFormPlus } = ctx;
  const { profile, preferences: prefs } = me;
  const signIn = settings.identity.signInMethods.flatMap(key => Object.hasOwn(methods, key) ? [methods[key]] : []);
  const kit = prefs.equipment ?? [];
  const groups = [
    ['you', 'You'], ['workout', 'During a workout'], ['reading', 'Reading and motion'], ['look', 'Look'],
    ['membership', 'Membership'], ['security', 'Security'], ['privacy', 'Privacy and data'],
  ];
  const number = (title, key, min, max, unit) => edit(title, `${prefs[key]} ${unit}`, key,
    `<label>${title}<input type="number" name="${key}" value="${h(prefs[key])}" required min="${min}" max="${max}"></label>`);
  return `<nav aria-label="Settings sections"><h1 class="t-section">Settings</h1>
    ${groups.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</nav>
    <div class="settings-body">
    <section id="you"><h2 class="t-card">You</h2>
    ${edit('Display name', profile.name || 'Add a name', 'name',
      `<label>Display name<input name="name" required maxlength="100" value="${h(profile.name)}" autocomplete="name"></label>`)}
    ${row('Sign-in method', signIn.join(', ') || 'Ask support about your sign-in options.')}
    ${me.onboarding?.status !== 'completed' ? row("Setup isn't finished", 'Pick up where you left off.',
      '<a class="link" href="/app/welcome/">Finish setup</a>') : ''}
    </section>
    <section id="workout"><h2 class="t-card">During a workout</h2>
    ${row('Weight units', 'How weights appear in your log.', choices('loadUnit', { lb: 'lb', kg: 'kg' }, prefs.loadUnit))}
    ${number('Days per week', 'trainingDaysPerWeek', 1, 7, 'per week')}
    ${number('Session length', 'sessionMinutes', 5, 180, 'minutes')}
    ${edit('Equipment', labels(kit, equipment) || 'Choose equipment', 'equipment',
      Object.entries(equipment).map(([key, label]) => `<label class="settings-confirm"><input type="checkbox"
        name="equipment" value="${key}" ${kit.includes(key) ? 'checked' : ''}>${label}</label>`).join(''))}
    </section>
    <section id="reading"><h2 class="t-card">Reading and motion</h2>
    ${row('Detail level', 'Choose how much detail you see.', choices('appMode', { basic: 'Basic', advanced: 'Advanced' }, prefs.appMode))}
    </section>
    <section id="look"><h2 class="t-card">Look</h2>${look(ctx)}</section>
    <section id="membership"><h2 class="t-card">Membership</h2>
    ${row('Your membership', membershipDetail(ctx), '<a class="link" href="/account/#membership">Manage membership</a>')}
    ${hasFormPlus ? '' : row('Have a promo code?', 'Use it to unlock Form Plus.', '<a class="link" href="/account/#promo">Redeem code</a>')}
    </section>
    ${security(settings)}
    <p role="status"></p></div>`;
}

export async function mountSettingsView(root, ctx) {
  const { api, me, signal } = ctx;
  root.className = 'form-settings';
  root.innerHTML = '<p role="status">Opening settings…</p>';
  let settings;
  try {
    settings = await api.get('/v1/me/settings', { signal });
    signal.throwIfAborted();
    if (settings.accountId !== me.accountId) throw new Error();
  } catch {
    if (!signal.aborted) root.innerHTML = '<p>We couldn’t open settings. <a href="/app/settings/">Try again</a></p>';
    return;
  }
  root.innerHTML = settingsContent(ctx, settings);
  const status = root.querySelector('[role=status]');
  const actions = privacyActions(root, ctx);
  let profile = me.profile, prefs = me.preferences, busy = false;
  async function save(field, value) {
    if (Object.hasOwn(lookOptions, field)) {
      const sync = ctx.customizationSync;
      if (!ctx.serverSupportsV2 || !sync?.serverSupportsV2) return;
      const saved = await sync.patch({ appearance: { ...sync.current.config.appearance, [field]: value } }, { signal });
      ctx.applyCustomization(saved);
    } else if (field === 'name') {
      profile = await api.patch('/v1/me/profile', { name: value, expectedRevision: profile.revision }, { signal });
    } else {
      prefs = await api.patch('/v1/me/preferences', { [field]: value, expectedRevision: prefs.revision }, { signal });
    }
    signal.throwIfAborted();
    root.closest('#app').dataset.detail = prefs.appMode;
  }
  async function run(action, task) {
    if (busy || signal.aborted) return;
    busy = true;
    status.textContent = 'Working…';
    root.setAttribute('aria-busy', 'true');
    try {
      const message = await task();
      status.textContent = message ?? 'Saved.';
    } catch (error) {
      if (['exit', 'password'].includes(action)) await ctx.reconnect?.().catch(() => {});
      if (signal.aborted) return;
      status.textContent = actionError(error, ({
        delete: 'Deletion could not be confirmed. Check your account status before trying again.',
        export: 'Export stopped. Start a new export.',
        exit: 'Sign-out could not be confirmed. Check your account.',
        password: 'Password change could not be confirmed. Check your sign-in before trying again.',
      })[action] ?? (error.status === 409 ? 'Settings changed elsewhere. Reload before editing.' :
        'We couldn’t confirm that change. Reload to check your settings.'));
    } finally {
      busy = false;
      root.removeAttribute('aria-busy');
    }
  }
  // Keep section jumps out of the browser history and move focus with them.
  function jump(hash) {
    const section = [...root.querySelectorAll('section')].find(item => '#' + item.id === hash);
    if (!section) return;
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
    section.scrollIntoView();
  }
  if (location.hash) jump(location.hash);
  root.onclick = event => {
    const link = event.target.closest('nav a[href^="#"]');
    if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      history.replaceState(history.state, '', link.hash);
      jump(link.hash);
      return;
    }
    const button = event.target.closest('[data-field]');
    if (!button || button.matches('[aria-disabled=true], [aria-pressed=true]')) return;
    void run('choice', async () => {
      await save(button.dataset.field, button.value);
      for (const item of button.parentElement.children) item.setAttribute('aria-pressed', String(item === button));
    });
  };
  root.onsubmit = event => {
    event.preventDefault();
    const form = event.target, field = form.dataset.action;
    void run(field, async () => {
      if (['exit', 'password', 'export', 'delete'].includes(field)) return actions(form, field, event.submitter);
      const data = new FormData(form);
      const value = field === 'equipment' ? data.getAll(field) : field === 'name' ? data.get(field).trim() : Number(data.get(field));
      if (field === 'equipment' && !value.length) return 'Choose at least one option, including body weight if you have no equipment.';
      if (field === 'name' && !value) return 'Enter a display name.';
      await save(field, value);
      const details = form.closest('details');
      details.querySelector('span').textContent = ({
        name: profile.name, equipment: labels(prefs.equipment, equipment),
        trainingDaysPerWeek: `${prefs.trainingDaysPerWeek} per week`, sessionMinutes: `${prefs.sessionMinutes} minutes`,
      })[field];
      details.open = false;
      details.querySelector('summary').focus();
    });
  };
}
