const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('../../integration/tests/fixtures/authenticated-runtime.cjs');
const load = loader({ 'unicode-segmenter/grapheme': require('unicode-segmenter/grapheme') });
const { decodeUiCustomization } = load('api/uiCustomization');
const { defaultUiConfig } = load('features/shared/customization/defaults');
const { themePresets } = load('features/shared/customization/tokens');
const { contrast, resolveTheme } = load('features/shared/customization/resolver');
const { signInMethodLabel } = load('api/settings');

const saved = config => ({ revision: 7, derived: false, updatedAt: '2026-09-19T12:00:00.000Z', config });
const nav = (destination, label = null) => ({ destination, label, icon: null });
test('v1 preserves a complete customized document, including explicit order and nullable overrides', () => {
  const config = defaultUiConfig('advanced');
  config.navigation.items = [nav('coach', 'Chat'), { ...nav('home'), icon: 'sun' }];
  config.home.blocks.reverse();
  config.workouts.session.showCues = false;
  config.coach.inputDefault = 'voice';
  config.theme.preset = 'berry';
  assert.deepEqual(decodeUiCustomization(saved(config)), saved(config));
});

test('a derived revision zero decodes the server defaults, even before the local mode catches up', () => {
  const derived = { revision: 0, derived: true, updatedAt: null, config: defaultUiConfig('advanced') };
  assert.deepEqual(decodeUiCustomization(derived, 'basic'), derived);
});

test('unknown schemas, oversized and malformed envelopes cannot masquerade as derived defaults', () => {
  const config = defaultUiConfig('advanced');
  for (const input of [null, {}, { ...saved(config), revision: -1 }, { ...saved(config), revision: 0 },
    { ...saved(config), updatedAt: null }, { ...saved(config), revision: 0, derived: true },
    { ...saved(config), revision: 0, updatedAt: null }, { ...saved(config), derived: true, updatedAt: null },
    { revision: 0, derived: true, updatedAt: null, config: { schema: config.schema } },
    { revision: 0, derived: true, updatedAt: null, config: { ...config, workouts: null } },
    { ...saved(config), updatedAt: 'yesterday' }, { ...saved(config), derived: true },
    { ...saved(config), updatedAt: '2026-02-30T12:00:00Z' }, saved({ ...config, junk: 1 }),
    saved({ ...config, schema: 'form.ui-customization/v2' }), saved({ ...config, plans: 'x'.repeat(16384) })]) {
    assert.throws(() => decodeUiCustomization(input), /invalid_ui_customization/);
  }
});

test('without Intl.Segmenter the ten-grapheme tab limit still counts whole emoji and combining marks', t => {
  t.mock.property(Intl, 'Segmenter', undefined);
  for (const cluster of ['👩🏽‍💻', '👨‍👩‍👧‍👦', '♥️', '👍🏾', '🇺🇸', 'e\u0301', '1️⃣']) {
    const config = defaultUiConfig('basic');
    config.navigation.items = [nav('home'), nav('coach', cluster.repeat(10))];
    assert.deepEqual(decodeUiCustomization(saved(config)).config.navigation, config.navigation);
    config.navigation.items[1].label += 'x';
    assert.deepEqual(decodeUiCustomization(saved(config)).config.navigation, defaultUiConfig('basic').navigation);
  }
});

test('invalid sections fall back independently, unknown blocks are dropped, and locked blocks cannot be hidden', () => {
  const config = defaultUiConfig('advanced');
  config.home.blocks.splice(1, 0, { type: 'future', settings: { arbitrary: true } });
  config.reports.blocks[1].settings.maxReports = 2;
  config.plans.blocks[0].hidden = true;
  config.coach.quickChips.push('log_help');
  config.workouts.session = { showCues: 'true' };
  config.theme.colors.paper = '#abc';
  const actual = decodeUiCustomization(saved(config)).config;
  const expected = defaultUiConfig('basic');
  expected.home = defaultUiConfig('advanced').home;
  expected.coach.quickChips.push('log_help');
  assert.deepEqual(actual, expected);
});

test('navigation rejects duplicates, unsupported metadata, missing Home and fewer than two selectable screens', () => {
  const home = nav('home'), coach = nav('coach');
  for (const items of [[coach], [home, nav('plans')], [coach, nav('reports')], [home, coach, coach],
    [home, nav('coach', 'TODAY')], [home, nav('coach', ' head')], [home, nav('coach', '01234567890')],
    [home, nav('coach', 'A\nB')], [home, { ...coach, icon: 'unknown' }], [home, coach, nav('toString')],
    [home, coach, nav('reports'), nav('workouts'), nav('plans'), nav('profile'), nav('exercises')]]) {
    const config = defaultUiConfig('basic');
    config.navigation.items = items;
    config.theme.preset = 'lagoon';
    const actual = decodeUiCustomization(saved(config)).config;
    assert.deepEqual(actual.navigation, defaultUiConfig('basic').navigation);
    assert.equal(actual.theme.preset, 'lagoon');
  }
});

test('a bad block rejects its section, including disallowed, duplicate, hidden-only and contradictory settings', () => {
  const greeting = defaultUiConfig('basic').home.blocks[0];
  for (const blocks of [[greeting, greeting], [{ ...greeting, hidden: true }], [{ ...greeting, type: 'unknown' }],
    [{ ...greeting, type: 'totals', settings: {} }], [{ ...greeting, settings: { showIllustration: 1 } }],
    [{ ...greeting, type: 'report', settings: { range: '90d', viewMode: 'cards', reportTypes: ['movement_balance'], maxReports: 1 } }]]) {
    const input = defaultUiConfig('basic');
    input.home.blocks = blocks;
    assert.deepEqual(decodeUiCustomization(saved(input), 'advanced').config.home, defaultUiConfig('advanced').home);
  }
});

test('all eight palettes preserve approved colors and clamp unsafe custom pairs without changing the input', () => {
  assert.equal(Object.keys(themePresets).length, 8);
  for (const [preset, base] of Object.entries(themePresets)) {
    const theme = { ...defaultUiConfig('basic').theme, preset };
    const palette = resolveTheme(theme);
    for (const field of ['primary', 'accent', 'paper', 'surface', 'ink', 'secondary']) assert.equal(palette[field], base[field]);
    const selected = resolveTheme({ ...theme, colors: { ...theme.colors, primary: '#000000', surface: '#e7e7e7' } });
    assert.ok(contrast(selected.secondary, selected.selection) >= 4.5, preset);
    const colors = Object.freeze({ paper: '#000000', surface: '#333333', primary: '#888888', accent: '#777777' });
    const t = resolveTheme({ ...theme, colors, corners: 'sharp', density: 'compact', fontScale: 'larger' });
    assert.ok(t.radius.button < palette.radius.button && t.spacing < palette.spacing && t.fontScale > palette.fontScale);
    for (const bg of [t.surface, t.paper]) {
      for (const fg of [t.ink, t.secondary, t.actionText, t.success, t.error, t.warning]) assert.ok(contrast(fg, bg) >= 4.5);
      assert.ok(contrast(t.controlBorder, bg) >= 3);
    }
    for (const [fg, bg] of [[t.onAction, t.action], [t.onAction, t.actionPressed], [t.onAccent, t.accent],
      [t.ink, t.selection], [t.ink, t.atmosphere], [t.actionText, t.selection], [t.secondary, t.selection]]) assert.ok(contrast(fg, bg) >= 4.5);
    assert.ok(contrast(t.chart, t.surface) >= 3 && contrast(t.chartSecond, t.surface) >= 3);
  }
});

test('Facebook is recognized even when the account also has a phone suffix', () => {
  assert.equal(signInMethodLabel('facebook', '1234'), 'Facebook');
  assert.equal(signInMethodLabel('phone', '1234'), 'Phone · ending 1234');
  assert.equal(signInMethodLabel('google'), 'Google');
});
