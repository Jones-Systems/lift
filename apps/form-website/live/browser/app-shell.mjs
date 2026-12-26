import { api } from './transport.mjs';
import { session, notifyTabs } from './session.mjs';
import { billing, hasFormPlus } from './auth-billing.mjs';

const views = new Map();
// Siblings may register at module evaluation or export mount<Name>View.
// mount(container, context) may return a disposer or a { destroy() } handle.
export function registerAppView(name, mountFn) {
  if (!/^[a-z][a-z0-9-]*$/.test(name) || typeof mountFn !== 'function') throw new TypeError('Invalid view');
  views.set(name, mountFn);
}
const labels = {
  home: 'Today',
  workouts: 'Workout',
  coach: 'Coach',
  reports: 'Progress',
  plans: 'Plan',
  exercises: 'Exercises',
  calendar: 'Calendar',
  profile: 'You',
};
export function navigation(config) {
  const items = config?.navigation?.items;
  if (
    Array.isArray(items) &&
    items.length >= 2 &&
    items.length <= 6 &&
    items.every((item) => Object.hasOwn(labels, item?.destination)) &&
    items.some((item) => item.destination === 'home') &&
    items.some((item) => ['coach', 'reports', 'workouts'].includes(item.destination)) &&
    new Set(items.map((item) => item.destination)).size === items.length
  )
    return items;
  return ['home', 'plans', 'workouts', 'coach', 'reports'].map((destination) => ({ destination }));
}
let resolveTheme, renderIcon, destinations;
export function applyTheme(root, theme = {}) {
  const colors = theme.colors ?? {};
  const preset =
    {
      open_mat: 'daylight',
      coral: 'terracotta',
      lagoon: 'coastal',
      big_sky: 'swiss',
      meadow: 'citrus',
      berry: 'sunrise',
    }[theme.preset] ??
    theme.preset ??
    'daylight';
  root.dataset.formTheme = preset;
  const values =
    resolveTheme && theme.preset
      ? resolveTheme({ ...theme, colors })
      : { ...colors, action: colors.primary, glowWarm: colors.accent };
  for (const [name, value] of Object.entries(values)) {
    const key = '--form-' + name.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
    if (/^#[0-9a-f]{6}$/i.test(value)) root.style.setProperty(key, value);
    else root.style.removeProperty(key);
  }
  root.dataset.corners = theme.corners ?? 'pill';
  root.dataset.density = theme.density ?? 'comfortable';
  root.dataset.fontScale = theme.fontScale ?? 'standard';
  root.ownerDocument.documentElement.style.fontSize =
    { large: '112.5%', larger: '125%' }[theme.fontScale] ?? '100%';
}
const href = (name) =>
  name === 'profile' ? '/account/' : name === 'studio' ? '/studio/' : '/app/' + name + '/';
async function loadModules(files) {
  const entries = [
    './workouts-reports.mjs',
    './training/index.mjs',
    './coach.mjs',
    './coach/index.mjs',
    './studio/studio.mjs',
    './studio/index.mjs',
    './studio/theme.mjs',
    './studio/preview.mjs',
    './studio/schema.mjs',
  ];
  const results = await Promise.allSettled(
    entries.filter((path) => files.includes(path)).map((path) => import(path)),
  );
  for (const result of results) {
    if (result.status === 'rejected') {
      console.warn('A Form workspace module could not load.');
      continue;
    }
    const module = result.value;
    if (module.icon) renderIcon = module.icon;
    if (module.destinations) destinations = module.destinations;
    if (module.resolveUiTheme) resolveTheme = module.resolveUiTheme;
    for (const [key, mount] of Object.entries(module)) {
      const match = /^mount([A-Z][a-z]+)View$/.exec(key);
      if (match && !views.has(match[1].toLowerCase())) registerAppView(match[1].toLowerCase(), mount);
    }
  }
}
function message(root, text, label, url) {
  const panel = document.createElement('section');
  panel.className = 'panel stack';
  const title = document.createElement('h1');
  title.className = 't-section';
  title.textContent = text;
  const link = document.createElement('a');
  link.href = url;
  link.textContent = label;
  panel.append(title, link);
  root.replaceChildren(panel);
}
async function start() {
  const app = document.querySelector('#app'),
    root = document.querySelector('#workspace'),
    tabs = document.querySelector('#tabs'),
    exit = document.querySelector('#exit');
  const studio = /^\/studio(?:\/|$)/.test(location.pathname);
  const name = studio ? 'studio' : location.pathname.split('/')[2] || 'home';
  const navigate = (destination) => location.assign(href(destination));
  const controller = new AbortController();
  const studioLink = document.querySelector('#studio');
  let dispose;
  function cleanup() {
    controller.abort();
    dispose?.();
    dispose = undefined;
  }
  addEventListener('pagehide', cleanup, { once: true });
  addEventListener('subscriptionrequired', () => {
    cleanup();
    api.invalidate();
    studioLink.hidden = tabs.hidden = true;
    root.textContent = 'Checking membership…';
    location.reload();
  }, { signal: controller.signal });
  api.onSessionExpired(() => {
    cleanup();
    studioLink.hidden = exit.hidden = tabs.hidden = true;
    message(root, 'Your session expired.', 'Sign in', '/login/?next=' + encodeURIComponent(location.pathname));
  }, { signal: controller.signal });
  try {
    const me = await session.refresh();
    if (!me) {
      message(
        root,
        'Sign in to open ' + (studio ? 'Studio' : 'your workspace'),
        'Sign in',
        '/login/?next=' + encodeURIComponent(location.pathname),
      );
      return;
    }
    exit.hidden = false;
    exit.onclick = async () => {
      cleanup();
      studioLink.hidden = tabs.hidden = true;
      root.textContent = 'Signing out…';
      try {
        await session.signOut();
        notifyTabs();
        location.replace('/login/');
      } catch {
        message(root, 'Sign-out could not be confirmed.', 'Try again', '/account/');
      }
    };
    const generation = api.generation();
    const entitlements = await api.get('/v1/entitlements', { signal: controller.signal });
    api.assertCurrent(generation);
    if (!hasFormPlus(entitlements, me.accountId)) {
      root.classList.add('subscription');
      root.replaceChildren(document.querySelector('#subscription').content.cloneNode(true));
      await billing({ member: me, access: entitlements, signal: controller.signal, onActive: () => location.reload() });
      return;
    }
    studioLink.hidden = false;
    const [customization, capabilities, plans, workout, exercises] = await Promise.all([
      api.get('/v1/me/ui-customization').catch((error) => {
        if (error.status === 404) return null;
        throw error;
      }),
      api.get('/v1/capabilities'),
      name === 'coach' ? api.get('/v1/plans') : { items: [] },
      name === 'coach' ? api.get('/v1/workout-sessions/active') : { session: null },
      name === 'coach' ? api.get('/v1/exercises').catch(() => ({ items: [] })) : { items: [] },
      loadModules(document.querySelector('[data-modules]').dataset.modules.split(' ')),
    ]);
    api.assertCurrent(generation);
    function applyCustomization(value) {
      api.assertCurrent(generation);
      const config = value?.config ?? value;
      applyTheme(app, config?.theme);
      tabs.replaceChildren(
        ...navigation(config).map(({ destination, label, icon }) => {
          const link = document.createElement('a');
          link.href = href(destination);
          link.textContent = label || labels[destination];
          const symbol = icon ?? destinations?.[destination]?.icon;
          // Only Studio's fixed SVG paths enter markup. User labels stay plain text.
          if (renderIcon && symbol) link.insertAdjacentHTML('afterbegin', renderIcon(symbol));
          if (name === destination) link.setAttribute('aria-current', 'page');
          return link;
        }),
      );
      tabs.hidden = false;
    }
    applyCustomization(customization);
    const mount = views.get(name);
    if (!mount) {
      message(
        root,
        (labels[name] ?? 'This view') + ' isn’t available in this build.',
        'View account',
        '/account/',
      );
      return;
    }
    root.replaceChildren();
    const handle = await mount(root, {
      api,
      request: api,
      transport: api,
      session,
      me,
      account: me,
      preferences: me.preferences,
      capabilities,
      plans: plans.items,
      exercises: exercises.items,
      workoutInProgress: Boolean(workout.session),
      customization,
      uiConfig: customization?.config ?? {},
      applyCustomization,
      onSaved: applyCustomization,
      navigate,
      signal: controller.signal,
    });
    dispose = typeof handle === 'function' ? handle : () => handle?.destroy?.();
    if (controller.signal.aborted) cleanup();
  } catch (error) {
    if (!controller.signal.aborted)
      message(
        root,
        'Couldn’t open this workspace.',
        error.status === 401 ? 'Sign in' : 'Try again',
        error.status === 401 ? '/login/' : location.pathname,
      );
  }
}
if (typeof document !== 'undefined' && document.querySelector('#app')) void start();
