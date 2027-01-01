import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultUiConfig, validateUiConfig, layoutPresets, layoutConfig, createBlock, screenRules, uiConfigMaxBytes } from '../live/browser/studio/schema.mjs';
import { themePresets, contrastPairs, contrast, contrastFailures, resolveUiTheme, suggestReadableColor } from '../live/browser/studio/theme.mjs';
import { StudioModel, mergeConflictingConfigs, page } from '../live/browser/studio/model.mjs';
import { renderPreview } from '../live/browser/studio/preview.mjs';
import { renderPanel, renderHeader, renderInspector, renderRail, renderToolbar } from '../live/browser/studio/controls.mjs';
import { createStudioSync, mountStudioView, mountStudio } from '../live/browser/studio/studio.mjs';

import { v2SchemaId, validUiConfig, createCustomizationSync } from '../live/browser/customization.mjs';
import { draftStorage } from '../live/browser/studio/sync.mjs';
import { loadNumbers, measurement } from '../live/browser/studio/numbers.mjs';
import { metric, trendsPath } from '../live/browser/training/reports.mjs';
import { buildCalendarGrid } from '../live/browser/training/calendar.mjs';

const config = () => defaultUiConfig('advanced');
const saved = () => ({ revision: 7, config: config() });
const model = () => new StudioModel(saved());
const tab = (destination, label = null) => ({ destination, label, icon: null });
const html = m => renderPreview({ config: m.draft, flow: m.flow });

// Drive the mounted shadow-root listeners with rows from the actual rendered markup.
async function keyboardStudio(t) {
  const roots = [];
  class Element {
    isConnected = true;
    style = {};
    listeners = {};
    children = new Map();
    rows = [];
    append(node) { this.last = node; }
    remove() {}
    replaceChildren() {}
    attachShadow() { const root = new Element(); roots.push(root); return root; }
    querySelector(key) {
      if (!this.children.has(key)) this.children.set(key, new Element());
      return this.children.get(key);
    }
    addEventListener(type, handler) { this.listeners[type] = handler; }
    setAttribute(key, value) { this[key] = value; }
    removeAttribute(key) { delete this[key]; }
    set innerHTML(markup) {
      for (const row of this.rows) row.isConnected = false;
      this.rows = [...markup.matchAll(/<(?:section|fieldset) [^>]*data-index="\d+"[^>]*>/g)].map(([tag]) => {
        const row = new Element();
        row.dataset = { id: tag.match(/data-id="([^"]+)"/)[1], index: tag.match(/data-index="(\d+)"/)[1] };
        row.isConnected = true;
        row.parentElement = this;
        row.getRootNode = () => row.isConnected ? (this === roots[1].last ? roots[1] : roots[0]) : row;
        return row;
      });
    }
    querySelectorAll() { return this.rows; }
  }
  globalThis.document = Object.assign(new Element(), { createElement: () => new Element(), baseURI: 'https://form.invalid/' });
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  t.after(() => { delete globalThis.document; delete globalThis.ResizeObserver; });
  const view = await mountStudio(new Element(), { savedEnvelope: saved() });
  t.after(view.destroy);
  const [root, preview] = roots;
  function grip(scope = preview, index = 0) {
    const row = (scope === preview ? preview.last : root.last.querySelector('.inspector')).rows[index];
    const handle = new Element();
    handle.dataset = { act: 'grip', val: row.dataset.id };
    handle.closest = selector => selector.includes('grip') ? handle : row;
    handle.getRootNode = row.getRootNode;
    Object.defineProperty(handle, 'isConnected', { get: () => row.isConnected });
    handle.key = key => scope.listeners.keydown({ key, target: handle, preventDefault() {} });
    return handle;
  }
  function click(act, val) {
    const target = { dataset: { act, val }, closest: selector => selector === '[data-act]' ? target : null };
    root.listeners.click({ target });
  }
  return { ...view, grip, click, root, preview };
}

test('Escape away from the grip cancels a keyboard move before Studio navigation', async t => {
  const { model, grip, click, root } = await keyboardStudio(t);
  for (const scope of [undefined, root]) {
    if (scope) click('screen', 'navigation');
    const handle = grip(scope);
    handle.key(' ');
    handle.key('ArrowDown');
    let canceled = false;
    document.listeners.keydown({ key: 'Escape', target: document, preventDefault() { canceled = true; } });
    assert.equal(canceled, true);
    assert.equal(handle['aria-pressed'], undefined);
    handle.key(' ');
    assert.equal(handle['aria-pressed'], 'true');
    assert.deepEqual(model.draft, config());
  }
});

test('switching from Home to Reports cancels a picked-up block without moving a tab', async t => {
  const { model, grip, click } = await keyboardStudio(t);
  const moveTab = t.mock.method(model, 'moveTab');
  const home = grip();
  home.key(' ');
  home.key('ArrowDown');
  click('screen', 'reports');
  const reports = grip();
  reports.key(' ');
  assert.equal(moveTab.mock.callCount(), 0);
  assert.equal(home.isConnected, false);
  assert.equal(home['aria-pressed'], undefined);
  assert.equal(reports['aria-pressed'], 'true');
  reports.key('ArrowDown');
  reports.key(' ');
  assert.deepEqual(model.draft.reports.blocks.slice(0, 2).map(b => b.id), ['weeks', 'totals']);
  assert.deepEqual(model.draft.home, config().home);
  assert.deepEqual(model.draft.navigation, config().navigation);
});

test('Studio cancels a tab pickup on render and only drops from its original connected handle', async t => {
  const { model, grip, click, root } = await keyboardStudio(t);
  click('screen', 'navigation');
  const old = grip(root);
  old.key(' ');
  old.key('ArrowDown');
  click('mode', 'try_flow');
  assert.equal(old['aria-pressed'], undefined);
  click('mode', 'edit');
  const first = grip(root), second = grip(root, 1);
  first.key(' ');
  first.key('ArrowDown');
  second.key(' ');
  assert.deepEqual(model.draft.navigation, config().navigation);
  assert.equal(second['aria-pressed'], 'true');
  second.key('ArrowUp');
  second.key(' ');
  assert.deepEqual(model.draft.navigation.items.slice(0, 2).map(item => item.destination), ['plans', 'home']);
});

test('both derived defaults and all five layout presets obey the v1 contract', () => {
  assert.equal(config().schema, 'form.ui-customization/v1');
  assert.deepEqual(config().navigation.items.map(t => t.destination), ['home', 'plans', 'workouts', 'coach', 'reports']);
  assert.equal(defaultUiConfig('basic').home.blocks[2].hidden, true);
  assert.equal(config().home.blocks[2].hidden, false);
  assert.deepEqual(Object.values(layoutPresets), ['Form default', 'Simple', 'Numbers first', 'Coach led', 'Planner']);
  for (const layout of [config(), ...Object.keys(layoutPresets).map(name => layoutConfig(name))]) {
    assert.deepEqual(validateUiConfig(layout), []);
  }
  assert.equal(typeof mountStudioView, 'function');
  assert.notEqual(mountStudioView, mountStudio, 'registered view bypasses the legacy shell projection');
});

test('Studio preserves mobile shortcuts and labels web support in the inspector and preview', () => {
  const c = config();
  c.home.blocks = [createBlock('shortcuts')];
  assert.deepEqual(validateUiConfig(c), []);
  c.home.blocks[0].settings.items.push('plans');
  const m = new StudioModel({ revision: 1, config: c });
  const inspector = renderInspector(m, { screen: 'home', id: 'shortcuts' });
  for (const item of ['Activity', 'Community', 'Body']) {
    const label = new RegExp(item + '.*?mobile only', 'i');
    assert.match(inspector, label);
    assert.match(html(m), label);
  }
  assert.match(inspector, /Plans<\/label>/);
  assert.deepEqual(m.draft.home.blocks[0].settings.items, ['activity', 'community', 'body', 'plans']);
  assert.deepEqual(m.errors, []);
});

test('all 22 pairs of each palette and the studio save control meet contrast thresholds', () => {
  assert.deepEqual(Object.keys(themePresets), ['open_mat', 'citrus', 'coral', 'lagoon', 'big_sky', 'grape', 'meadow', 'berry']);
  for (const preset of Object.keys(themePresets)) {
    const theme = { ...config().theme, preset };
    const pairs = contrastPairs(theme);
    assert.equal(pairs.length, 22);
    assert.ok(pairs.every(pair => pair.ratio >= pair.required), preset);
    assert.equal(resolveUiTheme(theme).primary, themePresets[preset].primary);
  }
  assert.ok(contrast(themePresets.open_mat.primary, themePresets.open_mat.surface) >= 4.5);
  assert.equal(contrast('#000000', '#ffffff'), 21);
});

test('custom contrast can be repaired reversibly, including multiple failing fields', () => {
  const fixed = suggestReadableColor('#bbbbbb', '#ffffff', 4.5);
  assert.ok(contrast(fixed, '#ffffff') >= 4.5);
  assert.equal(suggestReadableColor(fixed, '#ffffff', 4.5), fixed);
  assert.equal(suggestReadableColor('#000000', '#777777', 21), null);
  const m = model();
  m.updateTheme({ colors: { primary: '#e0607a', paper: '#2b3440', surface: '#232323', accent: '#a67372' } });
  assert.ok(contrastFailures(m.draft.theme).length > 1);
  m.fixContrast();
  assert.deepEqual(m.errors, []);
  m.undo();
  assert.equal(m.draft.theme.colors.surface, '#232323');
});

const invalid = [
  ['one tab', '>=2', c => { c.navigation.items.length = 1; }],
  ['seven tabs', '<=6', c => c.navigation.items.push(tab('calendar'), tab('exercises'))],
  ['missing home', 'home_required', c => c.navigation.items.shift()],
  ['actions are not screens', 'two_screens_required', c => { c.navigation.items = [tab('home'), tab('plans')]; }],
  ['destination twice', 'duplicate_destination', c => { c.navigation.items[1] = tab('home', 'Other'); }],
  ['collision with default', 'duplicate_label', c => { c.navigation.items[1].label = 'today'; }],
  ['long label', 'label_format', c => { c.navigation.items[1].label = 'My workouts'; }],
  ['spaces', 'label_format', c => { c.navigation.items[1].label = ' Plan'; }],
  ['hidden start', 'locked_block_hidden', c => { c.workouts.blocks[0].hidden = true; }],
  ['missing plan list', 'locked_block_missing', c => { c.plans.blocks = [createBlock('workout')]; }],
  ['wrong screen', 'block_not_allowed', c => c.home.blocks.push(createBlock('plan_list'))],
  ['third workout', 'too_many_of_block', c => c.home.blocks.push(createBlock('workout', 'a'), createBlock('workout', 'b'))],
  ['repeated id', 'duplicate_block_id', c => c.home.blocks.push(createBlock('workout'))],
  ['all hidden', 'visible_block_required', c => c.home.blocks.forEach(block => { block.hidden = true; })],
  ['over max', 'more_than_selected', c => { c.reports.blocks[1].settings.maxReports = 3; }],
  ['monthly balance', 'movement_balance_weekly_only', c => Object.assign(c.reports.blocks[1].settings,
    { range: 'monthly', reportTypes: ['movement_balance'] })],
  ['button contrast', 'contrast:on-action', c => { c.theme.colors.primary = '#e0607a'; }],
  ['dark paper', 'contrast:ink-paper', c => { c.theme.colors.paper = '#2b3440'; }],
  ['unknown field', 'Unrecognized', c => { c.home.extra = 1; }],
  ['uppercase hex', 'must match', c => { c.theme.colors.primary = '#0B6957'; }],
  ['UTF-8 byte bound before stripping unknown fields', 'config_too_large', c => { c.extra = 'é'.repeat(uiConfigMaxBytes / 2); }],
  ['unknown block', 'block_not_allowed', c => { c.home.blocks[0].type = 'constructor'; }],
  ['malformed settings', 'invalid_object', c => { c.home.blocks[0].settings = null; }],
  ['wrong scalar', 'invalid_value', c => { c.workouts.session.showCues = 1; }],
  ['duplicate metric', 'invalid_value', c => { c.home.blocks[2].settings.reportTypes = ['volume', 'volume']; }],
  ['unexpected icon', 'invalid_value', c => { c.navigation.items[2].icon = 'not_an_icon'; }],
  ['unsafe label', 'label_format', c => { c.navigation.items[0].label = 'A\u202eB'; }],
];
for (const [name, code, edit] of invalid) {
  test('rejects ' + name, () => {
    const c = config();
    edit(c);
    const issues = validateUiConfig(c);
    assert.ok(issues.some(issue => Array.isArray(issue.path) && issue.message.includes(code)), JSON.stringify(issues));
  });
}

test('API labels count joined graphemes and compare effective labels in NFC', () => {
  const c = config();
  c.navigation.items[0].label = '👩‍💻'.repeat(10);
  assert.deepEqual(validateUiConfig(c), []);
  c.navigation.items[1].label = 'café';
  c.navigation.items[2].label = 'cafe\u0301';
  assert.deepEqual(validateUiConfig(c), [{ path: ['navigation', 'items'], message: 'duplicate_label' }]);
});

test('saved envelope is immutable, history holds 50 edits, and a new branch invalidates redo', () => {
  const original = saved(), m = new StudioModel(original);
  original.config.theme.preset = 'berry';
  assert.equal(m.saved.config.theme.preset, 'open_mat');
  assert.throws(() => { m.saved.config.home.blocks[1].hidden = true; }, TypeError);
  for (let i = 1; i <= 56; i++) m.updateTab(0, { label: 'A' + i });
  for (let i = 0; i < 50; i++) assert.equal(m.undo(), true);
  assert.equal(m.draft.navigation.items[0].label, 'A6');
  assert.equal(m.undo(), false);
  for (let i = 0; i < 50; i++) assert.equal(m.redo(), true);
  assert.equal(m.draft.navigation.items[0].label, 'A56');
  m.undo();
  m.updateSession({ showCues: false });
  assert.equal(m.redo(), false);
});

test('field reverts follow identity across moves and leave unrelated changes intact', () => {
  const m = model();
  m.updateTab(0, { label: 'Now', icon: 'sun' });
  m.moveTab(0, 2);
  m.moveBlock('home', 'workout', 0);
  m.updateSettings('home', 'workout', { listDays: 14 });
  m.updateTheme({ colors: { accent: '#ffbbcc' } });
  assert.equal(m.changes.length, 6);
  assert.ok(m.revertChange('navigation.items.home.label'));
  assert.deepEqual(m.draft.navigation.items[2], { ...tab('home'), icon: 'sun' });
  assert.ok(m.revertChange('home.blocks.workout.settings.listDays'));
  assert.equal(m.draft.home.blocks[0].settings.listDays, 7);
  for (const { id } of m.changes) assert.ok(m.revertChange(id));
  assert.deepEqual(m.draft, m.saved.config);
  assert.equal(m.dirty, false);
});

test('block quotas, visibility, ordering, locked blocks, additions and removals', () => {
  const m = model();
  assert.equal(m.addBlock('reports', 'greeting'), false);
  const id = m.addBlock('home', 'workout');
  assert.notEqual(id, 'workout');
  assert.equal(m.addBlock('home', 'workout'), false);
  m.moveBlock('home', id, 0);
  assert.equal(m.draft.home.blocks[0].id, id);
  m.setHidden('home', id, true);
  assert.equal(m.draft.home.blocks[0].hidden, true);
  m.setHidden('home', id, false);
  m.removeBlock('home', id);
  assert.equal(m.dirty, false);
  m.addBlock('workouts', 'workout');
  for (const [screen, id] of [['workouts', 'start'], ['plans', 'plans']]) {
    assert.equal(m.removeBlock(screen, id), false);
    assert.equal(m.setHidden(screen, id, true), false);
  }
  m.removeBlock('home', 'greeting');
  assert.ok(m.revertChange('home.blocks.greeting'));
  assert.equal(m.draft.home.blocks[0].id, 'greeting');
  m.applyLayout('simple');
  m.setHidden('home', 'workout', true);
  assert.equal(m.removeBlock('home', 'greeting'), false);
  assert.equal(m.setHidden('home', 'greeting', true), false);
});

test('navigation enforces destinations, required screens and bounds with comfort warning', () => {
  const m = model();
  assert.equal(m.removeTab(0), false);
  assert.equal(m.addTab('workouts'), false);
  assert.ok(m.addTab('calendar'));
  assert.match(m.comfortWarning, /Six tabs/);
  assert.equal(m.addTab('profile'), false);
  while (m.draft.navigation.items.length > 3) m.removeTab(3);
  assert.equal(m.updateTab(2, { destination: 'profile' }), false);
  m.removeTab(1);
  assert.equal(m.removeTab(1), false);
  assert.equal(m.comfortWarning, '');
  assert.equal(m.draft.navigation.items.length, 2);
});

test('layout-only keeps theme overrides and applying both can be undone in one step', () => {
  const m = model();
  m.applyTheme('berry');
  m.applyLayout('planner');
  assert.ok(m.hasTab('calendar'));
  assert.equal(m.draft.theme.preset, 'berry');
  m.applyLayout('coach_led', true);
  assert.ok(m.draft.coach.showPlanBanner);
  assert.equal(m.draft.theme.preset, 'grape');
  m.undo();
  assert.equal(m.draft.theme.preset, 'berry');
});

test('Try Flow switches real tabs, returns from overlays, logs sets and respects timer and cues', () => {
  const m = model();
  m.setMode('try_flow');
  m.navigate('reports');
  m.navigate('plans');
  assert.equal(m.flow.overlay, 'plans');
  assert.match(html(m), /‹ Back/);
  m.back();
  assert.equal(m.flow.currentScreen, 'reports');
  assert.equal(m.navigate('profile'), false);
  m.navigate('workouts');
  m.startWorkout();
  m.adjustSet('weight', 2.5);
  m.adjustSet('reps', 1);
  m.logSet();
  assert.deepEqual(m.flow.workoutState.sets, [{ reps: 9, weight: 22.5 }]);
  assert.equal(m.flow.workoutState.restSeconds, 60);
  assert.match(html(m), /data-rest/);
  m.finishWorkout();
  assert.match(html(m), /Workout complete/);
  assert.equal(m.dirty, false);
  m.updateSession({ showRestTimer: false, showCues: false });
  m.startWorkout();
  m.logSet();
  assert.equal(m.flow.workoutState.restSeconds, 0);
  assert.doesNotMatch(html(m), /data-rest|Sample cue/);
});

test('view overrides stay in the simulator until adopted, even with repeated IDs on other screens', () => {
  const m = model();
  m.setMode('try_flow');
  m.setView('home', 'week', '90d');
  m.setView('home', 'workout', 'calendar_week');
  assert.equal(m.dirty, false);
  assert.equal(html(m).match(/Use this view/g).length, 2);
  m.useView('home', 'week');
  assert.equal(m.draft.home.blocks[2].settings.range, '90d');
  assert.equal(m.draft.home.blocks[1].settings.viewMode, 'today_card');
  m.useView('home', 'workout');
  assert.equal(m.draft.home.blocks[1].settings.viewMode, 'calendar_week');
  m.addBlock('workouts', 'workout');
  m.setView('workouts', 'workout', 'list');
  assert.doesNotMatch(html(m), /Use this view/);
  m.navigate('workouts');
  assert.match(html(m), /Use this view/);
});

test('guided steps, coach settings, prompt escaping and missing-tab skips', () => {
  const m = model();
  m.updateCoach({ inputDefault: 'voice', showQuickChips: true, showPlanBanner: true });
  m.tour(1);
  assert.equal(m.flow.currentScreen, 'home');
  m.tour(2);
  assert.equal(m.flow.workoutState.status, 'active');
  m.logSet();
  m.tour(3);
  assert.equal(m.flow.currentScreen, 'reports');
  m.tour(4);
  assert.equal(m.flow.coachState.input, 'voice');
  assert.match(html(m), /Shorter today/);
  assert.match(html(m), /Strength foundations/);
  m.askCoach('<em>test</em>');
  assert.match(html(m), /&lt;em&gt;/);
  m.tour(5);
  assert.equal(m.flow.tourStep, null);
  m.removeTab(3);
  m.tour(4);
  assert.match(m.flow.tourMessage, /missing/);
  m.tour(0);
  assert.equal(m.flow.tourStep, null);
});

test('preview and controls escape account text, expose edit affordances and render both surfaces', () => {
  const m = model(), ui = { target: { screen: 'home' } };
  m.updateTab(0, { label: '"><img>' });
  for (const text of [html(m), renderInspector(m, { screen: 'navigation' })]) {
    assert.doesNotMatch(text, /<img>/);
    assert.match(text, /&quot;&gt;&lt;img&gt;/);
  }
  assert.match(html(m), /draggable="true"/);
  assert.match(html(m), /--primary:#0b6957/);
  assert.match(renderRail(m, ui.target), /Other pieces/);
  assert.match(renderToolbar(m, ui), /Try it/);
  assert.match(renderHeader(m, {}, ui), /data-act="save"[^>]*>Save<\/button>/);
  for (const screen of Object.keys(screenRules)) {
    for (const type of Object.keys(screenRules[screen].allowed)) {
      const example = model();
      const id = example.draft[screen].blocks.find(block => block.type === type)?.id ?? example.addBlock(screen, type);
      assert.match(renderInspector(example, { screen, id }), /This piece/);
    }
  }
  m.flow.surface = 'web';
  m.flow.currentScreen = 'workouts';
  assert.match(html(m), /device web/);
  assert.match(html(m), /Locked/);
  m.setMode('try_flow');
  assert.doesNotMatch(html(m), /draggable|<iframe/i);
  m.flow.sample = 'loading_failed';
  assert.match(html(m), /Try again/);
});

test('three-way merge takes each changed section once and lists overlapping edits', () => {
  const base = config(), mine = config(), theirs = config();
  mine.coach.showPlanBanner = true;
  theirs.workouts.session.showCues = false;
  mine.theme.preset = 'berry';
  theirs.theme.preset = 'meadow';
  mine.navigation.items[0].label = theirs.navigation.items[0].label = 'Now';
  const merged = mergeConflictingConfigs(base, mine, theirs);
  assert.deepEqual(merged.conflicts, ['theme']);
  assert.equal(merged.config.theme.preset, 'berry');
  assert.equal(merged.config.coach.showPlanBanner, true);
  assert.equal(merged.config.workouts.session.showCues, false);
  assert.equal(theirs.theme.preset, 'meadow');
});

test('sync gates invalid drafts and retries the same body and key without leaking simulator state', async () => {
  const m = model(), calls = [], events = [];
  const sync = createStudioSync(m, { transport: {
    async putUiCustomization(body, options) {
      calls.push({ body, key: options.idempotencyKey });
      if (calls.length === 1) throw new Error('offline');
      return { revision: 8, config: body.config };
    },
  }, onSaved: e => events.push(e) });
  m.updateTab(0, { label: 'too many words' });
  assert.equal(await sync.save(), false);
  assert.equal(calls.length, 0);
  m.updateTab(0, { label: 'Now' });
  m.tour(2);
  m.logSet();
  const saving = sync.save();
  assert.equal(sync.status, 'saving');
  assert.equal(await sync.save(), false);
  await saving;
  assert.equal(sync.status, 'error');
  assert.equal(m.saved.revision, 7);
  assert.ok(await sync.retry());
  assert.equal(sync.status, 'saved');
  assert.deepEqual(calls[0], calls[1]);
  assert.ok(calls[0].key);
  assert.deepEqual(calls[0].body, { expectedRevision: 7, config: m.draft });
  assert.equal(events[0].revision, 8);
  assert.equal(m.dirty, false);
});

test('stale save fetches latest and combines sections for review or loads saved outright', async () => {
  for (const combine of [true, false]) {
    const m = model(), remote = config(), keys = [];
    remote.coach.inputDefault = 'voice';
    const sync = createStudioSync(m, { transport: {
      async putUiCustomization(body, { idempotencyKey }) {
        keys.push(idempotencyKey);
        if (body.expectedRevision === 7) throw Object.assign(new Error(), { status: 409, code: 'stale_revision' });
        assert.equal(body.expectedRevision, 9);
        return { revision: 10, config: body.config };
      },
      async getUiCustomization() { return { revision: 9, config: remote }; },
    } });
    m.applyTheme('coral');
    await sync.save();
    assert.equal(sync.status, 'conflict');
    assert.equal(m.saved.revision, 7);
    assert.equal(await sync.save(), false);
    sync.resolve(combine);
    assert.equal(m.saved.revision, 9);
    assert.equal(m.draft.coach.inputDefault, 'voice');
    assert.equal(m.dirty, combine);
    if (combine) {
      assert.equal(m.draft.theme.preset, 'coral');
      assert.ok(await sync.save());
      assert.notEqual(keys[0], keys[1]);
    } else assert.deepEqual(m.draft, remote);
  }
});

test('shell transport routes, reset, and in-flight edits preserve the right revision', async () => {
  const m = model();
  const sync = createStudioSync(m, { transport: {
    async put(path, body, options) {
      assert.equal(path, '/v1/me/ui-customization');
      assert.ok(options.idempotencyKey);
      return { revision: 8, config: body.config };
    },
    async post(path, body, options) {
      assert.equal(path, '/v1/me/ui-customization/reset');
      assert.deepEqual(body, { expectedRevision: 8 });
      assert.ok(options.idempotencyKey);
      return { revision: 9, config: defaultUiConfig() };
    },
  } });
  m.applyTheme('grape');
  const pending = sync.save();
  m.applyTheme('berry');
  assert.ok(await pending);
  assert.equal(m.saved.config.theme.preset, 'grape');
  assert.equal(m.draft.theme.preset, 'berry');
  assert.ok(m.dirty);
  assert.ok(await sync.reset());
  assert.deepEqual(m.draft, defaultUiConfig());
  assert.equal(m.saved.revision, 9);
});

test('editing after a failed Reset invalidates Retry and preserves the new draft', async () => {
  const m = model(), keys = [];
  const sync = createStudioSync(m, { transport: {
    async resetUiCustomization(body, { idempotencyKey }) {
      keys.push(idempotencyKey);
      if (keys.length === 1) throw new Error('Offline');
      return { revision: 8, config: defaultUiConfig() };
    },
  } });
  assert.equal(await sync.reset(), false);
  assert.match(renderHeader(m, sync, {}), /data-act="retry"/);
  assert.ok(m.updateTab(0, { label: 'Mine' }));
  const retried = await sync.retry();
  assert.equal(m.draft.navigation.items[0].label, 'Mine');
  assert.ok(m.dirty && m.canUndo);
  assert.equal(retried, false);
  assert.equal(keys.length, 1);
  assert.doesNotMatch(renderHeader(m, sync, {}), /data-act="retry"/);
  assert.ok(await sync.reset());
  assert.notEqual(keys[0], keys[1]);
  assert.deepEqual(m.draft, defaultUiConfig());
});

test('a failed Reset can retry the same confirmation only while the draft is unchanged', async () => {
  const m = model(), keys = [];
  const sync = createStudioSync(m, { transport: {
    async resetUiCustomization(body, { idempotencyKey }) {
      keys.push(idempotencyKey);
      throw new Error('Offline');
    },
  } });
  m.applyTheme('berry');
  assert.equal(await sync.reset(), false);
  assert.equal(await sync.retry(), false);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  assert.ok(m.undo());
  assert.ok(m.redo());
  assert.equal(await sync.retry(), false);
  assert.equal(keys.length, 2);
  assert.equal(m.draft.theme.preset, 'berry');
});

test('an in-flight Reset locks edits and history until defaults replace the whole draft', async () => {
  const m = model(), response = Promise.withResolvers();
  const sync = createStudioSync(m, { transport: { resetUiCustomization: () => response.promise } });
  m.applyTheme('berry');
  m.updateTab(0, { label: 'Before' });
  m.undo();
  const pending = sync.reset();
  const renamed = m.updateTab(0, { label: 'Mine' });
  const snapshot = m.draft;
  const undone = m.undo(), redone = m.redo();
  const header = renderHeader(m, sync, {});
  response.resolve({ revision: 8, config: defaultUiConfig() });
  assert.ok(await pending);
  assert.deepEqual(m.draft, defaultUiConfig());
  assert.deepEqual(m.draft, m.saved.config);
  assert.equal(m.dirty || m.canUndo || m.canRedo, false);
  assert.equal(snapshot.theme.preset, 'berry');
  assert.equal(snapshot.navigation.items[0].label, null);
  assert.deepEqual([renamed, undone, redone], [false, false, false]);
  assert.match(header, /Resetting/);
  assert.ok(m.updateTab(0, { label: 'After' }));
});

test('a changed destination at the two-tab minimum can be reverted in one operation', () => {
  const envelope = saved();
  envelope.config.navigation.items = [tab('home'), tab('reports')];
  const m = new StudioModel(envelope);
  assert.ok(m.updateTab(1, { destination: 'workouts' }));
  assert.equal(m.changes.length, 1);
  assert.ok(m.revertChange(m.changes[0].id));
  assert.equal(m.dirty, false);
});

test('a Calendar action without a workout card offers an explicit, undoable Home view', () => {
  const m = model();
  m.removeBlock('home', 'workout');
  m.addTab('calendar');
  m.removeTab(4);
  m.tour(3);
  assert.equal(m.flow.overlay, 'calendar');
  assert.ok(m.setView('calendar', 'calendar', 'calendar_week'));
  assert.match(html(m), /Use this view/);
  assert.ok(m.useView('calendar', 'calendar'));
  assert.equal(m.draft.home.blocks.at(-1).settings.viewMode, 'calendar_week');
  assert.deepEqual(m.errors, []);
  m.undo();
  assert.equal(m.draft.home.blocks.some(item => item.type === 'workout'), false);
});

test('an interrupted mount cannot commit a late response into a different account', async () => {
  const m = model(), controller = new AbortController();
  m.applyTheme('meadow');
  const events = [];
  const sync = createStudioSync(m, { signal: controller.signal, onSaved: e => events.push(e),
    transport: { async putUiCustomization({ config }) { return { revision: 8, config }; } } });
  const pending = sync.save();
  controller.abort();
  assert.equal(await pending, false);
  assert.equal(m.saved.revision, 7);
  assert.deepEqual(events, []);
});

function v2() {
  return { ...config(), schema: v2SchemaId, screens: [],
    appearance: { experience: 'friendly', figure: 'illustrated', lettering: 'casual' } };
}
const editor = () => new StudioModel({ config: v2(), revision: 2 });

test('v2 keeps independent looks out of v1 and detail out of both wire documents', () => {
  const m = editor(), ui = { step: 0, target: { screen: 'home' } };
  assert.equal((renderPanel(m, ui).match(/Early version/g) ?? []).length, 2);
  assert.equal((renderPanel(m, ui).match(/Coming soon/g) ?? []).length, 1);
  assert.doesNotMatch(renderPanel(model(), ui), /Early version|Coming soon|data-act="detail"/);
  assert.doesNotMatch(renderPanel(model(), { ...ui, step: 1 }), /New page|History/);
  assert.match(renderPanel(m, { ...ui, step: 1 }), /New page/);
  for (const [key, value] of Object.entries({ experience: 'clinical', lettering: 'formal', figure: 'anatomy' })) {
    const before = m.draft.appearance;
    assert.ok(m.setLook(key, value));
    assert.deepEqual(m.draft.appearance, { ...before, [key]: value });
  }
  assert.doesNotMatch(renderPanel(m, ui), /data-act="theme"/);
  m.setDetail('advanced');
  assert.doesNotMatch(JSON.stringify(m.draft), /detail|appMode/);
  assert.match(renderPreview({ config: m.draft, detail: m.detail }),
    /data-experience="clinical" data-figure="anatomy" data-lettering="formal" data-detail="advanced".*form-look/);
  m.undo();
  assert.equal(m.detail, 'basic');
  assert.equal(m.draft.appearance.lettering, 'formal');
});

test('blank starter cannot be sent until filled, cross-page transfers preserve order, size and unique IDs', () => {
  const m = editor();
  const key = m.addScreen('  Weekly  ', 'sun', 'blank');
  assert.match(key, /^screen:s_[a-z0-9]{1,16}$/);
  assert.equal(page(m.draft, key).title, 'Weekly');
  assert.equal(m.errors[0].message, 'blank_page');
  const id = m.addMetric('home', 'volume');
  m.updateSettings('home', id, { viewMode: 'chart' });
  assert.equal(m.transfer('home', id, key), id);
  assert.deepEqual(m.errors, []);
  assert.equal(page(m.draft, key).blocks[0].settings.viewMode, 'chart');
  const again = m.addMetric('home', 'volume');
  assert.notEqual(m.transfer('home', again, key), id);
  assert.equal(page(m.draft, key).blocks.length, 2);
  assert.ok(m.undo());
  assert.equal(page(m.draft, key).blocks.length, 1);
  assert.ok(m.redo());
  assert.ok(m.moveBlock(key, id, 1));
  assert.ok(m.removeBlock(key, id));
  assert.equal(m.transfer(key, page(m.draft, key).blocks[0].id, 'reports'), false);
  assert.equal((renderRail(m, { screen: key }).match(/data-act="metric"/g) ?? []).length, 8);
  assert.match(renderRail(m, { screen: key }), /On Weekly/);
});

test('page titles count graphemes, tabs follow changes, and deleting the only other screen repairs navigation atomically', () => {
  const m = editor();
  const key = m.addScreen('👩‍💻'.repeat(20), 'heart', 'numbers');
  assert.ok(key);
  assert.equal(m.updateScreen(key, { title: '👩‍💻'.repeat(21) }), false);
  assert.equal(m.updateScreen(key, { icon: 'unknown' }), false);
  assert.ok(m.updateScreen(key, { title: '<week>', icon: 'zap' }));
  assert.ok(m.addTab(key));
  assert.match(html(m), /&lt;week&gt;/);
  assert.ok(m.addScreen('Second', 'star', 'week'));
  assert.ok(m.moveScreen(0, 1));
  assert.equal(m.draft.screens[1].title, '<week>');
  assert.ok(m.addScreen('Third', 'heart', 'numbers'));
  assert.ok(m.addScreen('Fourth', 'heart', 'numbers'));
  assert.equal(m.addScreen('Fifth', 'heart', 'numbers'), false);
  while (m.draft.navigation.items.length > 2) assert.ok(m.removeTab(1));
  assert.ok(m.updateTab(0, { label: 'Progress' }));
  const before = m.draft;
  assert.ok(m.deleteScreen(key));
  assert.equal(m.hasTab(key), false);
  assert.ok(m.hasTab('reports'));
  assert.ok(validUiConfig(m.draft));
  m.undo();
  assert.deepEqual(m.draft, before);
  assert.ok(m.addTab('history'));
  assert.ok(m.navigate('history'));
  assert.match(html(m), /Recent workouts/);
});

test('v2 enforces report, stack and byte limits, preserving the last valid draft', () => {
  const m = editor();
  const key = m.addScreen('Week', 'star', 'blank');
  m.removeBlock('reports', 'recent');
  for (const [screen, count] of [['home', 5], ['reports', 11], [key, 8]]) {
    for (let i = 0; i < count; i++) assert.ok(m.addMetric(screen, 'streak'));
    assert.equal(m.addMetric(screen, 'volume'), false);
  }
  assert.equal(m.draft.reports.blocks.length, 16);
  assert.equal(m.addBlock('reports', 'recent_workouts'), false);
  assert.equal(m.updateScreen(key, { title: 'a' + '\u0301'.repeat(17000) }), false);
  assert.ok(validUiConfig(m.draft));
});

test('a failed preference write retries only detail with the original identity after the layout succeeds', async () => {
  const m = editor(), keys = [];
  let layouts = 0;
  const sync = createStudioSync(m, { preferences: { revision: 4 }, transport: {
    async put(path, body) {
      layouts++;
      assert.doesNotMatch(JSON.stringify(body), /appMode|detail/);
      return { revision: 3, config: body.config };
    },
    async patch(path, body, options) {
      assert.equal(path, '/v1/me/preferences');
      assert.deepEqual(body, { appMode: 'advanced', expectedRevision: 4 });
      keys.push(options.idempotencyKey);
      if (keys.length === 1) throw new Error('offline');
      return { revision: 5, appMode: 'advanced' };
    },
  } });
  m.setLook('experience', 'muted');
  m.setDetail('advanced');
  assert.equal(await sync.save(), false);
  assert.match(sync.detailError, /Layout saved/);
  assert.ok(m.detailDirty && !m.layoutDirty);
  assert.ok(await sync.retry());
  assert.equal(keys[0], keys[1]);
  assert.equal(layouts, 1);
  assert.equal(m.dirty, false);
});

test('restore is account scoped, reuses a pending save key, and excludes report data', async t => {
  const records = new Map();
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => records.get(k) ?? null, setItem: (k, v) => records.set(k, v), removeItem: k => records.delete(k),
  } });
  t.after(() => { if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage; });
  const storage = draftStorage('account-a'), keys = [], m = editor();
  const transport = { async put(path, body, options) {
    keys.push(options.idempotencyKey);
    if (keys.length === 1) throw new Error('expired');
    return { revision: 3, config: body.config };
  } };
  m.flow.numbers = { privateValue: 687231 };
  m.addMetric('home', 'repetitions');
  assert.equal(await createStudioSync(m, { storage, transport }).save(), false);
  assert.doesNotMatch([...records.values()][0], /privateValue|687231/);
  assert.equal(draftStorage('account-b').load(), null);
  const next = editor(), sync = createStudioSync(next, { storage, transport });
  assert.ok(sync.restored);
  assert.deepEqual(next.draft, m.draft);
  assert.ok(await sync.retry());
  assert.equal(keys[0], keys[1]);
  assert.equal(records.size, 0);
  m.setDetail('advanced');
  createStudioSync(m, { storage, transport }).persist();
  storage.clear();
  assert.equal(storage.load(), null);
});

test('stale restored drafts require a decision before saving against a newer revision', async () => {
  const m = editor();
  m.setLook('figure', 'anatomy');
  const record = { base: m.saved, config: m.draft, detail: 'basic', savedDetail: 'basic' };
  const remote = v2();
  remote.theme.preset = 'lagoon';
  const other = new StudioModel({ revision: 3, config: remote });
  const sync = createStudioSync(other, { storage: { load: () => record, write() {} } });
  assert.equal(sync.status, 'conflict');
  assert.equal(await sync.save(), false);
  sync.resolve(true);
  assert.equal(other.draft.appearance.figure, 'anatomy');
  assert.equal(other.draft.theme.preset, 'lagoon');
  assert.equal(other.saved.revision, 3);
});

test('negotiated v1 fallback still saves and resets via the unversioned endpoint', async () => {
  const paths = [];
  const view = revision => ({ revision, derived: false, updatedAt: new Date().toISOString(), config: config() });
  const wire = createCustomizationSync({
    generation: () => 1, assertCurrent() {},
    async get(path) {
      paths.push(path);
      if (path.includes('?')) throw Object.assign(new Error(), { status: 404 });
      return view(1);
    },
    async put(path, body) { paths.push(path); return { ...view(2), config: body.config }; },
    async post(path) { paths.push(path); return view(3); },
  });
  const m = new StudioModel(await wire.load());
  const sync = createStudioSync(m, { customizationSync: wire });
  assert.equal(wire.serverSupportsV2, false);
  m.applyTheme('berry');
  assert.ok(await sync.save());
  assert.ok(await sync.reset());
  assert.deepEqual(paths, ['?version=2', '', '', '/reset'].map(suffix => '/v1/me/ui-customization' + suffix));
});

test('empty history selects samples, transport failures propagate and missing measurements stay empty', async () => {
  assert.equal(await loadNumbers({ stats: async () => ({ completedSessions: 0, confirmedSets: 0 }) }), null);
  await assert.rejects(loadNumbers({ stats: async () => { throw new Error('offline'); } }), /offline/);
  const quiet = { volumeKg: 0, confirmedSets: 0 };
  const data = { series: { items: [quiet, quiet, quiet, { volumeKg: null, confirmedSets: 31 }] }, exercise: null };
  const flow = { sample: 'real', numbers: { weekly: data, unit: 'kg' } };
  assert.equal(measurement(flow, 'estimated_strength').display, '—');
  assert.equal(measurement(flow, 'confirmed_sets').display, '31');
  assert.equal(measurement(flow, 'volume').display, '—');
  assert.match(renderToolbar({ flow: { sample: 'error' } }, {}), /Couldn't load your numbers.*Try again.*Use samples/);
});

// Made-up account: one workout in the oldest week, two in each later week.
async function account() {
  const monday = Date.parse(buildCalendarGrid(new Date().toISOString().slice(0, 10), 'calendar_week')[0]);
  const weeks = Array.from({ length: 104 }, (_, i) => {
    const n = i ? 2 : 1;
    return { start: new Date(monday - (103 - i) * 7 * 86400000).toISOString().slice(0, 10),
      completedSessions: n, confirmedSets: n * 10, repetitions: n * 80, volumeKg: n * 500 };
  });
  const series = { streak: { weeks: 9 }, allTime: {} };
  const trends = path => {
    const count = Number(new URLSearchParams(path.split('?')[1]).get('count'));
    return { series: { ...series, items: weeks.slice(-count) }, records: { items: [] }, groups: { items: [] },
      exercises: [{ exerciseId: 'goblet-squat' }], exercise: { exerciseId: 'goblet-squat',
        items: [{ date: '2026-01-05', status: 'completed', e1rm: { e1rmKg: 30 } }, { date: '2026-01-12', status: 'completed', e1rm: { e1rmKg: 33 } }] } };
  };
  const stats = { completedSessions: 207, confirmedSets: 2070, repetitions: 16560, volumeKg: 103500,
    byExercise: [{ exerciseId: 'goblet-squat', confirmedSets: 2070, repetitions: 16560, volumeKg: 103500 }] };
  const plan = { id: 'p', name: 'Made-up plan', minutes: 35, items: [{ exerciseId: 'goblet-squat' }] };
  const get = async path => path.startsWith('/v1/stats/trends') ? trends(path) : path === '/v1/stats' ? stats :
    path.startsWith('/v1/history') ? { items: [] } : path === '/v1/plans' ? { items: [plan] } :
    path.startsWith('/v1/schedule') ? { days: [] } : path.startsWith('/v1/workout-sessions/active') ? { session: null } :
    path === '/v1/exercises' ? { items: [{ id: 'goblet-squat', name: 'Goblet squat' }] } : { items: [] };
  return { trends, numbers: await loadNumbers({ get, stats: () => get('/v1/stats') }, { zone: 'UTC' }) };
}

test('the preview shows the same report readings as Progress for every period and size', async () => {
  const { numbers, trends } = await account();
  const m = editor(), key = m.addScreen('Numbers', 'star', 'blank');
  const id = m.addMetric(key, 'volume');
  Object.assign(m.flow, { numbers, sample: 'real', currentScreen: key });
  const clean = text => text.replace(/<select.*?<\/select>|<b class="picked">.*?<\/b>/gs, '');
  for (const range of ['weekly', '90d']) for (const viewMode of ['cards', 'compact', 'chart']) {
    for (const type of ['volume', 'confirmed_sets', 'workouts_completed', 'repetitions']) {
      m.updateSettings(key, id, { reportTypes: [type], range, viewMode });
      const data = trends(trendsPath('UTC', range, undefined, viewMode === 'chart'));
      const finishedWeeks = data.series.items.length - 1;
      const real = clean(metric({ ...data, finishedWeeks }, type, { range, viewMode }, { unit: 'kg', names: new Map() }, 320));
      assert.ok(clean(html(m)).includes(real), [type, range, viewMode].join(' '));
    }
  }
  assert.equal(measurement(m.flow, 'volume').display, '4,000 kg');
  assert.equal(measurement(m.flow, 'volume', '90d').display, '13,000 kg');
});

test('account pieces use exercise and plan names, and samples never stand in for them', async () => {
  const { numbers } = await account();
  const m = editor(), key = m.addScreen('Mine', 'star', 'blank');
  for (const type of ['totals', 'by_movement', 'plan_summary', 'workout']) assert.ok(m.addBlock(key, type));
  Object.assign(m.flow, { numbers, sample: 'real', currentScreen: key });
  const text = html(m);
  assert.match(text, /207 workouts/);
  assert.match(text, /Goblet squat · 2070 sets/);
  assert.match(text, /Made-up plan/);
  assert.doesNotMatch(text, />goblet-squat|Full body A|Strength foundations/);
});

test('the Web preview opens Today like the website, and the undrawn figure can’t be chosen', async () => {
  const { numbers } = await account();
  const m = editor();
  Object.assign(m.flow, { numbers, sample: 'real', surface: 'web' });
  const today = () => { m.setMode('try_flow'); return renderPreview({ config: m.draft, flow: m.flow, name: '<Sam>' }); };
  assert.match(today(), /class="card lead".*Welcome, &lt;Sam&gt;.*Rest day\./s);
  m.setHidden('home', 'greeting', true);
  m.setHidden('home', 'workout', true);
  assert.match(today(), /class="card lead".*<h2>Today<\/h2>/s);
  assert.doesNotMatch(today(), /Welcome/);
  assert.match(renderPanel(m, { step: 0, target: { screen: 'home' } }), /data-val="anatomy"[^>]*disabled/);
});

test('the chosen text size starts inside the preview, where the app look can’t override it', () => {
  const css = readFileSync(new URL('../live/browser/styles/studio-preview.css', import.meta.url), 'utf8');
  const look = readFileSync(new URL('../live/browser/styles/app-look.css', import.meta.url), 'utf8');
  assert.match(look, /:is\(#app, ?\.form-look\)\[data-lettering\] \{[^}]*font:/);
  assert.match(css, /\.device > \* \{ font: 400 var\(--base\)/);
});

test('a hidden piece explains why its settings don’t show in the preview', () => {
  const m = editor(), inspector = () => renderInspector(m, { screen: 'home', id: 'workout' });
  assert.doesNotMatch(inspector(), /This piece is hidden/);
  m.setHidden('home', 'workout', true);
  assert.match(inspector(), /This piece is hidden\. Choose Show/);
});

test('icon menus use plain names', () => {
  const m = editor(), ui = { step: 1, target: { screen: 'home' }, newPage: { title: '', icon: 'zap', starter: 'blank' } };
  const menus = renderPanel(m, ui).match(/<select[^>]*data-field="(?:icon|new-icon)"[\s\S]*?<\/select>/g);
  assert.ok(menus.length > 5);
  for (const menu of menus) assert.doesNotMatch(menu, />[^<]*\w-\w[^<]*<\/option>/);
});

test('the Coach sample follows the chosen sample account', () => {
  const m = editor();
  m.updateCoach({ showPlanBanner: true });
  m.flow.currentScreen = 'coach';
  for (const [sample, banner] of [['typical', /Using Strength foundations/], ['new_account', /No plan yet/], ['long_names', /Using Full-body strength/]]) {
    m.flow.sample = sample;
    assert.match(html(m), banner);
  }
  m.addBlock('home', 'plan_summary');
  m.flow.currentScreen = 'home';
  m.flow.sample = 'new_account';
  assert.doesNotMatch(html(m), /Strength foundations|Squat, press/);
});

test('changing the sample account keeps the open tab but leaves a practice workout', async t => {
  const { model, root } = await keyboardStudio(t);
  const choose = value => root.listeners.change({ target: { dataset: { field: 'scenario' }, value, type: 'select-one', closest: () => null } });
  model.setMode('try_flow');
  model.navigate('plans');
  choose('new_account');
  assert.equal(model.flow.sample, 'new_account');
  assert.equal(model.flow.overlay, 'plans');
  model.flow.overlay = 'session';
  choose('typical');
  assert.equal(model.flow.overlay, null);
});
