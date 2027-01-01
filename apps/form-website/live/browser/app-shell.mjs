import { api } from './transport.mjs';
import { maySignOut, session, notifyTabs } from './session.mjs';
import { billing, hasFormPlus, nextPath } from './auth-billing.mjs';
import { createCustomizationSync, saveAppMode, validUiConfig } from './customization.mjs';
import { mix, resolveUiTheme } from './studio/theme.mjs';
import { createReportDataAdapter } from './training/pieces.mjs';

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
  history: 'History',
  settings: 'Settings',
  welcome: 'Welcome',
  library: 'Library',
};
export function navigation(config) {
  const items = config?.navigation?.items;
  const custom = new Set(config?.screens?.map(screen => 'screen:' + screen.id));
  if (
    Array.isArray(items) &&
    items.length >= 2 &&
    items.length <= 6 &&
    items.every((item) => Object.hasOwn(labels, item?.destination) || custom.has(item?.destination)) &&
    items.some((item) => item.destination === 'home') &&
    items.some((item) => ['coach', 'reports', 'workouts', 'history'].includes(item.destination) || custom.has(item.destination)) &&
    new Set(items.map((item) => item.destination)).size === items.length
  )
    return items;
  return ['home', 'plans', 'workouts', 'coach', 'reports'].map((destination) => ({ destination }));
}
let renderIcon, destinations, legacyStudio;

export function applyLook(root, theme = {}, appearance = {}, detail = 'basic') {
  const { experience = 'friendly', figure = 'illustrated', lettering = 'casual' } = appearance;
  const preset = { open_mat: 'daylight', coral: 'terracotta', lagoon: 'coastal', big_sky: 'swiss',
    berry: 'sunrise' }[theme.preset] ?? theme.preset ?? 'daylight';
  Object.assign(root.dataset, { experience, figure, lettering, detail,
    formTheme: experience === 'friendly' ? preset : 'daylight',
    corners: theme.corners ?? 'pill', density: theme.density ?? 'comfortable', fontScale: theme.fontScale ?? 'standard' });
  const palette = resolveUiTheme(theme);
  const values = { ...palette, glowWarm: palette.accent,
    actionLight: preset === 'daylight' && !theme.colors?.primary ? null : mix(palette.onAction, palette.action, 0.06),
    actionRgb: palette.action.slice(1).match(/../g).map(byte => parseInt(byte, 16)).join(' ') };
  for (const [name, value] of Object.entries(values)) {
    const key = '--form-' + name.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
    if (experience === 'friendly' && (name === 'actionRgb' || /^#[0-9a-f]{6}$/i.test(value)))
      root.style.setProperty(key, value);
    else root.style.removeProperty(key);
  }
}
export function applyTheme(root, theme = {}, appearance, detail) {
  applyLook(root, theme, appearance, detail);
  root.ownerDocument.documentElement.style.fontSize =
    { large: '112.5%', larger: '125%' }[theme.fontScale] ?? '100%';
}
const href = (name) =>
  name === 'profile' ? '/account/' : name === 'studio' ? '/studio/' : '/app/' + name.replace(/^screen:/, '') + '/';
async function loadModules(files) {
  const entries = [
    ...['welcome', 'settings', 'history', 'screen', 'library'].flatMap(name =>
      ['./' + name + '.mjs', './' + name + '/index.mjs', './training/' + name + '.mjs']),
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
    if (module.mountStudio) legacyStudio = module.mountStudio;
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
function layoutNotice(retry) {
  const notice = document.createElement('div'), text = document.createElement('p'), button = document.createElement('button');
  notice.className = 'app-notice';
  notice.setAttribute('role', 'alert');
  text.textContent = 'We couldn’t load your saved look and layout, so this may look different. Your choices are still saved.';
  button.type = 'button';
  button.className = 'btn btn--quiet btn--compact';
  button.textContent = 'Try again';
  button.onclick = retry;
  notice.append(text, button);
  return notice;
}
export function workspaceRoute(path) {
  if (nextPath(path) !== path) return null;
  if (/^\/studio\/?$/.test(path)) return { name: 'studio' };
  if (!/^\/app(?:\/|$)/.test(path)) return null;
  const name = path.split('/')[2] || 'home';
  return name.startsWith('s_') ? { name: 'screen', screenId: name } : { name };
}

export function start() {
  const app = document.querySelector('#app'), root = document.querySelector('#workspace');
  const tabs = document.querySelector('#tabs'), exit = document.querySelector('#exit');
  const studioLink = document.querySelector('#studio'), libraryLink = document.querySelector('#library');
  const lifetime = new AbortController();
  let active, modules, sync, accountId, generation, shown;
  const here = () => location.pathname + (location.search ?? '');
  let libraryReady;
  // Link to the library only when it has something to read. Never hold up the workspace for it.
  async function hasArticles() {
    try {
      return Boolean((await api.get('/v1/library/articles', { signal: lifetime.signal }))?.articles?.length);
    } catch {
      libraryReady = undefined;
      return false;
    }
  }
  function unmount() {
    const previous = active;
    active = undefined;
    previous?.controller.abort();
    previous?.dispose?.();
  }
  function cleanup() {
    lifetime.abort();
    unmount();
    studioLink.hidden = tabs.hidden = true;
    if (libraryLink) libraryLink.hidden = true;
  }
  addEventListener('pagehide', cleanup, { once: true });
  addEventListener('subscriptionrequired', () => {
    if (active?.gate) return;
    void transition(true);
  }, { signal: lifetime.signal });
  api.onSessionExpired(() => {
    cleanup();
    exit.hidden = true;
    message(root, 'Your session expired.', 'Sign in', '/login/?next=' + encodeURIComponent(location.pathname));
  }, { signal: lifetime.signal });
  exit.onclick = async () => {
    if (!maySignOut()) return;
    cleanup();
    root.textContent = 'Signing out…';
    try {
      await session.signOut();
      notifyTabs();
      location.replace('/login/');
    } catch {
      message(root, 'Sign-out could not be confirmed.', 'Try again', '/account/');
    }
  };
  function go(path) {
    if (lifetime.signal.aborted || !workspaceRoute(path)) return;
    if (location.pathname !== path) history.pushState(null, '', path);
    return transition();
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    const link = event.target.closest('a[href]');
    if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin ||
        link.search || link.hash || !workspaceRoute(link.pathname)) return;
    event.preventDefault();
    void go(link.pathname);
  }, { signal: lifetime.signal });
  addEventListener('popstate', () => {
    // A jump inside the open view, such as the skip link, only moves focus.
    if (location.hash && here() === shown) return;
    void transition();
  }, { signal: lifetime.signal });

  async function transition(forceGate = false) {
    if (lifetime.signal.aborted) return;
    unmount();
    shown = here();
    const route = active = { controller: new AbortController(), gate: forceGate };
    const { signal } = route.controller;
    const { name, screenId } = workspaceRoute(location.pathname) ?? {};
    root.classList.remove?.('subscription');
    root.textContent = 'Opening your workspace…';
    tabs.hidden = studioLink.hidden = true;
    if (libraryLink) libraryLink.hidden = true;
    try {
      const me = await session.refresh({ signal });
      signal.throwIfAborted();
      if (!me) {
        exit.hidden = true;
        message(root, 'Sign in to open ' + (name === 'studio' ? 'Studio' : 'your workspace'),
          'Sign in', '/login/?next=' + encodeURIComponent(location.pathname));
        return;
      }
      exit.hidden = false;
      let ticket = api.generation();
      function check() {
        signal.throwIfAborted();
        api.assertCurrent(ticket);
      }
      if (generation !== ticket || accountId !== me.accountId) {
        generation = ticket;
        accountId = me.accountId;
        sync = createCustomizationSync(api);
      }
      const entitlements = await api.get('/v1/entitlements', { signal });
      check();
      const plus = hasFormPlus(entitlements, me.accountId);
      if (!plus && (forceGate || !['settings', 'welcome'].includes(name))) {
        route.gate = true;
        root.classList.add('subscription');
        root.replaceChildren(document.querySelector('#subscription').content.cloneNode(true));
        await billing({ member: me, access: entitlements, signal, onActive: () => location.reload() });
        return;
      }
      modules ??= loadModules(app.dataset.modules.split(' '));
      let layoutFailed = false;
      const [customization, capabilities] = await Promise.all([
        plus ? sync.load({ signal }).catch(error => {
          check();
          if (error.status === 401 || error.status === 402) throw error;
          layoutFailed = true;
          return sync.current;
        }) : undefined,
        api.get('/v1/capabilities', { signal }),
        modules,
      ]);
      check();
      let preferences = me.preferences;
      const studio = name === 'studio';
      studioLink.hidden = !plus;
      if (plus && libraryLink) void (libraryReady ??= hasArticles()).then(ready => {
        if (!signal.aborted) libraryLink.hidden = !ready;
      });
      studioLink.textContent = studio ? 'Back to app' : 'Studio';
      studioLink.href = studio ? '/app/' : '/studio/';
      function applyCustomization(value) {
        check();
        const config = value?.config ?? value;
        if (config && !validUiConfig(config)) throw new TypeError('Invalid layout');
        applyTheme(app, config?.theme, config?.appearance, preferences?.appMode);
        tabs.replaceChildren(...navigation(config).map(({ destination, label, icon }) => {
          const screen = config?.screens?.find(s => 'screen:' + s.id === destination);
          const link = document.createElement('a');
          link.href = href(destination);
          link.textContent = label || screen?.title || labels[destination];
          const symbol = icon ?? screen?.icon ?? destinations?.[destination]?.icon;
          // Only Studio's fixed SVG paths enter markup. User labels stay plain text.
          if (renderIcon && symbol) link.insertAdjacentHTML('afterbegin', renderIcon(symbol));
          if (name === destination || screen?.id && screen.id === screenId) link.setAttribute('aria-current', 'page');
          return link;
        }));
        tabs.hidden = studio || !plus;
        // A long or enlarged tab row can scroll on a phone. Start with the open view in sight.
        const current = tabs.querySelector?.('[aria-current]');
        if (current) tabs.scrollLeft = current.offsetLeft - (tabs.clientWidth - current.offsetWidth) / 2;
      }
      applyCustomization(customization);
      const mount = views.get(name);
      if (!mount) {
        message(root, (labels[name] ?? 'This view') + ' isn’t available in this build.', 'View account', '/account/');
        return;
      }
      const [plans, workout, exercises] = name === 'coach' ? await Promise.all([
        api.get('/v1/plans', { signal }), api.get('/v1/workout-sessions/active', { signal }),
        api.get('/v1/exercises', { signal }).catch(() => ({ items: [] })),
      ]) : [];
      check();
      const data = createReportDataAdapter(api, { signal,
        zone: me.preferences?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone });
      // Isolate late writes by an asynchronous mount in its detached container.
      const container = document.createElement('div');
      root.replaceChildren(...(layoutFailed ? [layoutNotice(() => transition())] : []), container);
      // Move screen readers to the new view without outlining all of it. The skip link still shows its focus.
      root.dataset.quietFocus = '';
      root.onblur = () => { delete root.dataset.quietFocus; };
      root.focus();
      const legacy = mount === legacyStudio && sync.serverSupportsV2;
      let routeSync = sync;
      const context = {
        api, request: api, transport: api, session, me, account: me, preferences: me.preferences,
        capabilities, entitlements, hasFormPlus: plus, signal, screenId,
        // Only Coach gets these up front. Other views see undefined and read what they need.
        plans: plans?.items, exercises: exercises?.items, workoutInProgress: workout && Boolean(workout.session),
        customization: legacy ? undefined : customization, uiConfig: customization?.config ?? {},
        customizationSync: plus ? routeSync : undefined, serverSupportsV2: plus && sync.serverSupportsV2,
        applyCustomization, applyLook,
        // Existing Studio reads the server's v1 projection. Re-read the complete
        // document after a legacy write so retained v2-only fields stay visible.
        onSaved: legacy ? () => routeSync.load({ signal }).then(applyCustomization).catch(() => {}) : applyCustomization,
        navigate(destination) {
          check();
          if (destination === 'profile') return location.assign('/account/');
          return go(destination.startsWith('/') ? destination : href(destination));
        },
        reportData: data, invalidateCache: data.invalidate,
        async saveAppMode(mode) {
          check();
          const saved = await saveAppMode(api, mode, preferences.revision, { signal });
          check();
          preferences = saved;
          app.dataset.detail = saved.appMode;
          return saved;
        },
        createFirstPlan(body, options) {
          check();
          if (!plus) return transition(true);
          return api.post('/v1/plans/first', body, { ...options, signal });
        },
        // A refused password change or sign-out leaves the person signed in, but fences this view's
        // requests. Confirm the same account, then let the view carry on.
        async reconnect() {
          const again = await session.refresh({ signal });
          signal.throwIfAborted();
          if (again?.accountId !== me.accountId) return transition();
          ticket = generation = api.generation();
          context.customizationSync = undefined;
          routeSync = sync = createCustomizationSync(api);
          if (!plus) return;
          await routeSync.load({ signal });
          context.customizationSync = routeSync;
        },
      };
      const handle = await mount(container, context);
      route.dispose = typeof handle === 'function' ? handle : () => handle?.destroy?.();
      if (signal.aborted) route.dispose();
    } catch (error) {
      if (signal.aborted) return;
      unmount();
      message(root, 'Couldn’t open this workspace.', error.status === 401 ? 'Sign in' : 'Try again',
        error.status === 401 ? '/login/' : location.pathname);
    }
  }
  return transition();
}
if (typeof document !== 'undefined' && document.querySelector('#app')) void start();
