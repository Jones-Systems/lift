import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { api } from '../../live/browser/transport.mjs';
import { maySignOut, session } from '../../live/browser/session.mjs';
import { v2SchemaId } from '../../live/browser/customization.mjs';
import { defaultUiConfig } from '../../live/browser/studio/schema.mjs';
// Load what the shell imports before any page exists. Some of it reads the page once.
import '../../live/browser/app-shell.mjs';
import '../../live/browser/settings/index.mjs';
import '../../live/browser/training/index.mjs';

const accountId = 'member';
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)); };

// Enough of the DOM for the real shell and views. A selector always finds the same stand-in.
function element() {
  const found = new Map(), node = new EventTarget();
  return Object.assign(node, {
    dataset: {}, style: { setProperty() {}, removeProperty() {} }, classList: { add() {}, remove() {} }, children: [], innerHTML: '',
    ownerDocument: { documentElement: { style: {} } }, attributes: {}, focused: 0,
    querySelector(key) { if (!found.has(key)) found.set(key, element()); return found.get(key); },
    querySelectorAll: () => [], closest: () => element(), reset() {}, insertAdjacentHTML() {}, remove() {},
    setAttribute(key, value) { this.attributes[key] = value; }, removeAttribute(key) { delete this.attributes[key]; },
    replaceChildren(...nodes) { this.children = nodes; }, append(...nodes) { this.children.push(...nodes); },
    focus() { this.focused++; },
  });
}

function layout(revision = 1) {
  const { schema, navigation, ...rest } = defaultUiConfig();
  const config = { ...rest, schema: v2SchemaId, screens: [], appearance: { experience: 'friendly', figure: 'illustrated', lettering: 'casual' },
    navigation: { items: ['home', 'plans', 'workouts'].map(destination => ({ destination, label: null, icon: null })) } };
  return { revision, derived: false, updatedAt: '2027-01-01T00:00:00.000Z', config };
}

async function openShell(t, pathname, answers = {}) {
  const page = new EventTarget(), requests = [];
  const nodes = Object.fromEntries(['#app', '#workspace', '#tabs', '#exit', '#studio', '#library'].map(key => [key, element()]));
  nodes['#app'].dataset.modules = './settings/index.mjs ./training/index.mjs';
  nodes['#library'].hidden = true;
  const me = { accountId, profile: { name: 'Member', revision: 1 }, onboarding: { status: 'completed' },
    preferences: { revision: 1, appMode: 'basic', loadUnit: 'lb', zone: 'UTC', trainingDaysPerWeek: 2, sessionMinutes: 30, equipment: [] } };
  const replies = {
    'GET /v1/me': me,
    'GET /v1/entitlements': { accountId, active: ['form_plus'], grants: [] },
    'GET /v1/capabilities': {},
    'GET /v1/library/articles': { schemaVersion: 1, articles: [] },
    'GET /v1/me/ui-customization': layout(),
    ...answers,
  };
  t.mock.method(session, 'refresh', async () => me);
  async function reply(method, path, body) {
    const key = method + ' ' + path.split('?')[0];
    requests.push(key);
    const value = typeof replies[key] === 'function' ? replies[key](body) : replies[key];
    if (value === undefined) throw Object.assign(new Error('Unexpected ' + key), { status: 404 });
    if (value instanceof Error) throw value;
    return structuredClone(value);
  }
  t.mock.method(api, 'get', path => reply('GET', path));
  for (const verb of ['post', 'patch']) t.mock.method(api, verb, (path, body) => reply(verb.toUpperCase(), path, body));
  t.mock.method(api, 'request', (path, { method = 'GET', body } = {}) => reply(method, path, body));
  const location = { pathname, search: '', hash: '', origin: 'https://form.invalid', moves: [],
    replace(path) { this.moves.push(path); }, assign(path) { this.moves.push(path); } };
  const globals = { document: Object.assign(new EventTarget(), { querySelector: key => nodes[key] ?? null, createElement: element }),
    window: page, location, addEventListener: page.addEventListener.bind(page), history: { pushState() {}, replaceState() {} },
    FormData: class { constructor(form) { this.values = form.values ?? {}; } get(key) { return this.values[key] ?? null; } has(key) { return key in this.values; } } };
  const before = Object.fromEntries(Object.keys(globals).map(key => [key, globalThis[key]]));
  Object.assign(globalThis, globals);
  t.after(() => {
    page.dispatchEvent(new Event('pagehide'));
    for (const key of Object.keys(globals)) if (before[key] === undefined) delete globalThis[key]; else globalThis[key] = before[key];
  });
  await import('../../live/browser/app-shell.mjs?shell-' + encodeURIComponent(t.name));
  await settle();
  return { nodes, root: nodes['#workspace'], page, requests, replies, location };
}

const plan = { id: 'first', revision: 1, name: 'Full body A', minutes: 25, updatedAt: '2027-01-01T00:00:00.000Z',
  items: [{ id: 'one', exerciseId: 'squat', setTarget: 2, repMin: 8, repMax: 12, targetKg: 0 }] };
const date = new Date().toISOString().slice(0, 10);
const today = {
  'GET /v1/plans': { items: [plan] },
  'GET /v1/exercises': { items: [{ id: 'squat', name: 'Squat' }] },
  'GET /v1/workout-sessions/active': { session: null },
  'GET /v1/history': { items: [], nextBefore: null },
  'GET /v1/schedule': { revision: 1, zone: 'UTC', today: date, template: [], changes: [],
    days: [{ date, sessionId: 't:' + date + ':first', planId: 'first', planName: 'Full body A', status: 'planned' }] },
};

test('Today opens through the shell with the saved plan, not an empty placeholder', async t => {
  const { root, requests } = await openShell(t, '/app/', today);
  const hero = root.children[0].children[0].querySelector('[data-today]');
  assert.ok(requests.includes('GET /v1/plans'));
  assert.match(hero.innerHTML, /Full body A/);
  assert.doesNotMatch(hero.innerHTML, /Your first plan takes/);
});

test('the skip link moves focus without reopening the view', async t => {
  const { root, page, requests, location } = await openShell(t, '/app/', today);
  const open = root.children[0], count = requests.length;
  location.hash = '#workspace';
  for (let i = 0; i < 2; i++) page.dispatchEvent(new Event('popstate'));
  await settle();
  assert.equal(root.children[0], open);
  assert.equal(requests.length, count);
  location.pathname = '/app/home/';
  page.dispatchEvent(new Event('popstate'));
  await settle();
  assert.notEqual(root.children[0], open);
});

test('a layout that did not load says so and can be tried again', async t => {
  const failure = Object.assign(new Error('unavailable'), { status: 503 });
  const { root, replies } = await openShell(t, '/app/', { ...today, 'GET /v1/me/ui-customization': failure });
  const [notice, view] = root.children;
  assert.ok(view);
  assert.equal(notice.attributes.role, 'alert');
  assert.match(notice.children[0].textContent, /couldn’t load your saved look/);
  replies['GET /v1/me/ui-customization'] = layout();
  await notice.children[1].onclick();
  await settle();
  assert.equal(root.children.length, 1);
});

test('the library link appears only when there are articles', async t => {
  const { nodes } = await openShell(t, '/app/', { ...today, 'GET /v1/library/articles': { schemaVersion: 1, articles: [{}] } });
  assert.equal(nodes['#library'].hidden, false);
  nodes['#library'].hidden = true;
});

test('an empty library stays out of the header', async t => {
  assert.equal((await openShell(t, '/app/', today)).nodes['#library'].hidden, true);
});

const settingsPage = { 'GET /v1/me/settings': { accountId, identity: { signInMethods: ['emailPassword'] },
  capabilities: { changePassword: { supported: true }, revokeAllSessions: { supported: true } } } };
function submitter(view) {
  return async (action, values, name) => {
    view.onsubmit({ preventDefault() {}, target: Object.assign(element(), { dataset: { action }, values }), submitter: { name } });
    await settle();
    return view.querySelector('[role=status]').textContent;
  };
}

test('work on this device can stop a sign-out, and is asked about once', async t => {
  const signOut = t.mock.method(session, 'signOut', async () => {});
  const { nodes, root, page, location } = await openShell(t, '/app/settings/', settingsPage);
  let asked = 0, keep = true;
  page.addEventListener('form:before-sign-out', event => { asked++; if (keep) event.preventDefault(); });
  const submit = submitter(root.children[0]);
  assert.match(await submit('exit', {}, 'here'), /still signed in/);
  assert.match(await submit('exit', {}, 'everywhere'), /still signed in/);
  await nodes['#exit'].onclick();
  assert.equal(asked, 3);
  assert.equal(signOut.mock.callCount(), 0);
  assert.deepEqual(location.moves, []);
  keep = false;
  await nodes['#exit'].onclick();
  assert.equal(asked, 4);
  assert.equal(signOut.mock.callCount(), 1);
  assert.deepEqual(location.moves, ['/login/']);
  assert.equal(maySignOut(undefined), true);
});

test('Look still saves after a refused password change', async t => {
  let revision = 1;
  const { root, replies } = await openShell(t, '/app/settings/', { ...settingsPage,
    'POST /api/auth/change-password': Object.assign(new Error('INVALID_PASSWORD'), { status: 400, code: 'INVALID_PASSWORD' }),
    'PATCH /v1/me/ui-customization': ({ appearance }) => {
      const saved = layout(++revision);
      saved.config.appearance = appearance;
      return replies['GET /v1/me/ui-customization'] = saved;
    } });
  const view = root.children[0];
  const message = await submitter(view)('password', { password: 'not-the-password', newPassword: 'a-new-password' }, 'change');
  assert.match(message, /password isn’t right/);
  const button = Object.assign(element(), { dataset: { field: 'experience' }, value: 'clinical', matches: () => false,
    parentElement: { children: [] } });
  view.onclick({ target: { closest: key => key === '[data-field]' ? button : null } });
  await settle();
  assert.equal(view.querySelector('[role=status]').textContent, 'Saved.');
  assert.equal(replies['GET /v1/me/ui-customization'].config.appearance.experience, 'clinical');
});

test('app link colour leaves link buttons readable', async () => {
  const css = await readFile(new URL('../../live/browser/styles/app-shell.css', import.meta.url), 'utf8');
  // An id selector outranks .btn, so a plain "#app a" paints button text the button's own colour.
  assert.match(css, /#app a:where\(:not\(\.btn\)\) \{\s*color:/);
  assert.doesNotMatch(css, /#app a\s*[,{]/);
});
