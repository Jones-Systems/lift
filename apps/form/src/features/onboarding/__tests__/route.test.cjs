const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

// Transpile the actual TypeScript modules in memory; no scratch output and no native modules.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const out = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    const req = name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name.startsWith('.')) return load(resolve(dirname(file), name) + '.ts');
      throw new Error(`Unexpected import ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', out)(req, mod, mod.exports);
    return mod.exports;
  };
  return relative => load(resolve(__dirname, '..', relative));
}
const load = loader();
const route = load('v3/route.ts');
const flow = load('flow.ts');

const INSTANT = '2026-12-02T10:00:00.000Z';
const state = (draft = {}, notes = {}) => ({
  draft: { version: 1, updatedAt: INSTANT, screen: 'welcome', answers: {}, preferences: {}, ...draft }, notes,
});
const answered = (extra = {}) => state({
  answers: { name: 'Alex', goals: ['stronger'], trainingBackground: 'new', ...extra.answers },
  preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3, sessionMinutes: 35, ...extra.preferences },
  weekdays: [3, 5, 7], ...extra.draft,
}, extra.notes);
const fresh = { mode: 'fresh', signedIn: false };
const signedIn = { mode: 'signed-in-resume', signedIn: true };

test('nextScreen follows every row of the screen table, signed out', () => {
  const s = answered();
  const chain = [];
  let screen = 'welcome';
  while (screen !== 'exit') { chain.push(screen); screen = route.nextScreen(screen, s, fresh); }
  assert.deepEqual(chain, ['welcome', 'try', 'name', 'goals', 'experience', 'equipment', 'days', 'length', 'body', 'work-around',
    'week', 'commit', 'save', 'building', 'ready']);
});

test('signed in, Commit goes straight to Building and never through Save', () => {
  assert.equal(route.nextScreen('commit', answered(), signedIn), 'building');
  assert.equal(route.nextScreen('commit', answered(), fresh), 'save');
  assert.equal(route.nextScreen('save', answered(), fresh), 'building');
  assert.equal(route.nextScreen('building', answered(), signedIn), 'ready');
  assert.equal(route.nextScreen('ready', answered(), signedIn), 'exit');
});

test('work-around branches on detail, and the check on the answer; nothing routes to reminders', () => {
  const none = answered({ answers: { injury: { areas: [], worsening: null, skipped: false } } });
  assert.equal(route.nextScreen('work-around', none, fresh), 'week');
  const skipped = answered({ answers: { injury: { areas: [], worsening: null, skipped: true } }, notes: { injury: 'ignored' } });
  assert.equal(route.nextScreen('work-around', skipped, fresh), 'week');
  const knee = answered({ answers: { injury: { areas: ['knee'], worsening: null, skipped: false } } });
  assert.equal(route.nextScreen('work-around', knee, fresh), 'work-around-check');
  const noteOnly = answered({ answers: { injury: { areas: [], worsening: null, skipped: false } }, notes: { injury: 'Old surgery' } });
  assert.equal(route.nextScreen('work-around', noteOnly, fresh), 'work-around-check');
  for (const [worsening, next] of [['no', 'week'], ['yes', 'work-around-pause'], ['unsure', 'work-around-pause']]) {
    const s = answered({ answers: { injury: { areas: ['knee'], worsening, skipped: false } } });
    assert.equal(route.nextScreen('work-around-check', s, fresh), next, worsening);
  }
  assert.equal(route.nextScreen('work-around-pause', knee, fresh), 'week');
  for (const screen of flow.ONBOARDING_SCREENS) {
    assert.notEqual(route.nextScreen(screen, knee, fresh), 'reminders', screen);
    assert.notEqual(route.nextScreen(screen, knee, signedIn), 'reminders', screen);
  }
});

test('isQuestionComplete follows each row of the table', () => {
  assert.equal(route.isQuestionComplete('name', state()), false);
  assert.equal(route.isQuestionComplete('name', state({ answers: { name: '   ' } })), false);
  assert.equal(route.isQuestionComplete('name', state({ answers: { name: 'A' } })), true);
  assert.equal(route.isQuestionComplete('name', state({ answers: { name: 'x'.repeat(101) } })), false);
  assert.equal(route.isQuestionComplete('goals', state({ answers: { goals: [] } })), false);
  assert.equal(route.isQuestionComplete('goals', state({ answers: { goals: ['stronger'] } })), true);
  assert.equal(route.isQuestionComplete('experience', state({ answers: { trainingBackground: null } })), false);
  assert.equal(route.isQuestionComplete('experience', state({ answers: { trainingBackground: 'regular' } })), true);
  assert.equal(route.isQuestionComplete('work-around-check', state({ answers: { injury: { areas: ['knee'], worsening: null, skipped: false } } })), false);
  assert.equal(route.isQuestionComplete('work-around-check', state()), false);
  for (const worsening of ['no', 'yes', 'unsure']) {
    assert.equal(route.isQuestionComplete('work-around-check', state({ answers: { injury: { areas: ['knee'], worsening, skipped: false } } })), true, worsening);
  }
  assert.equal(route.isQuestionComplete('equipment', state({ preferences: { equipment: [] } })), false);
  assert.equal(route.isQuestionComplete('equipment', state({ preferences: { equipment: ['bands'] } })), true);
  assert.equal(route.isQuestionComplete('days', state()), false);
  assert.equal(route.isQuestionComplete('length', state({ preferences: { sessionMinutes: 20 } })), true);
  assert.equal(route.isQuestionComplete('body', state()), true);
  assert.equal(route.isQuestionComplete('work-around', state()), true);
  assert.equal(route.isQuestionComplete('week', state({ preferences: { trainingDaysPerWeek: 3 }, weekdays: [1, 3] })), false);
  assert.equal(route.isQuestionComplete('week', state({ preferences: { trainingDaysPerWeek: 3 }, weekdays: [1, 3, 5] })), true);
});

test('firstIncompleteQuestion finds the earliest unanswered required question', () => {
  assert.equal(route.firstIncompleteQuestion(state()), 'name');
  assert.equal(route.firstIncompleteQuestion(answered()), null);
  assert.equal(route.firstIncompleteQuestion(answered({ preferences: { sessionMinutes: undefined } })), 'length');
  assert.equal(route.firstIncompleteQuestion(answered({ answers: { goals: [] } })), 'goals');
});

test('firstScreen per mode: fresh uses the device draft, Building or later maps to Save', () => {
  assert.equal(route.firstScreen(state(), fresh), 'welcome');
  assert.equal(route.firstScreen(state({ screen: 'try' }), fresh), 'try');
  assert.equal(route.firstScreen(answered({ draft: { screen: 'days' } }), fresh), 'days');
  assert.equal(route.firstScreen(answered({ draft: { screen: 'save' } }), fresh), 'save');
  for (const screen of ['building', 'ready', 'reminders']) assert.equal(route.firstScreen(answered({ draft: { screen } }), fresh), 'save', screen);
  assert.equal(route.firstScreen(state({ screen: 'days' }), fresh), 'name', 'a screen past an unanswered question is pulled back');
});

test('firstScreen: a branch screen its answers cannot support is pulled back to its question', () => {
  const noDetail = answered({ draft: { screen: 'work-around-check' } });
  assert.equal(route.firstScreen(noDetail, fresh), 'work-around');
  const noWorsening = answered({ answers: { injury: { areas: ['knee'], worsening: 'no', skipped: false } }, draft: { screen: 'work-around-pause' } });
  assert.equal(route.firstScreen(noWorsening, fresh), 'work-around-check');
  const ok = answered({ answers: { injury: { areas: ['knee'], worsening: 'yes', skipped: false } }, draft: { screen: 'work-around-pause' } });
  assert.equal(route.firstScreen(ok, fresh), 'work-around-pause');
});

test('firstScreen: signed-in resume goes to Building from Save or Building, else the resume point', () => {
  for (const screen of ['save', 'building']) assert.equal(route.firstScreen(answered({ draft: { screen } }), signedIn), 'building', screen);
  assert.equal(route.firstScreen(answered({ draft: { screen: 'equipment' } }), signedIn), 'equipment');
  assert.equal(route.firstScreen(answered({ draft: { screen: 'week' } }), signedIn), 'week');
  assert.equal(route.firstScreen(state({ screen: 'name' }), signedIn), 'name');
  assert.equal(route.firstScreen(state({ screen: 'welcome' }), signedIn), 'name', 'Welcome is never shown signed in');
  assert.equal(route.firstScreen(state({ screen: 'try' }), signedIn), 'name', 'the practice set is never shown signed in');
  assert.equal(route.firstScreen(state({ screen: 'week' }), signedIn), 'name', 'a missing required answer pulls the resume earlier');
  assert.equal(route.firstScreen(answered({ draft: { screen: 'ready' } }), signedIn), 'week');
});

test('firstScreen: handoff and recovery modes open on Building', () => {
  assert.equal(route.firstScreen(answered(), { mode: 'resume-handoff', signedIn: true }), 'building');
  assert.equal(route.firstScreen(state(), { mode: 'first-plan-recovery', signedIn: true }), 'building');
});

test('legacy RESUME steps land on the right screen and a missing answer pulls the resume earlier', () => {
  const account = step => ({ accountId: 'a', appAccountToken: 'a',
    profile: { revision: 1, name: 'Alex', age: null, heightCm: null, weightKg: null, trainingBackground: 'new', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'calm',
      communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false },
    onboarding: { revision: 1, step, answers: {}, preferences: {}, status: 'draft', completedAt: null } });
  const expected = { welcome: 'name', name: 'name', goals: 'goals', background: 'experience', measurements: 'body',
    injuries: 'work-around', preferences: 'equipment', review: 'week' };
  for (const [step, screen] of Object.entries(expected)) {
    const acct = account(step);
    const draft = flow.draftFromAccount(acct, new Date(INSTANT));
    draft.weekdays = [1, 3, 5];
    assert.equal(route.firstScreen({ draft, notes: flow.notesFromAccount(acct) }, signedIn, acct), screen, step);
  }
  const acct = account('review');
  acct.profile.goals = [];
  const draft = flow.draftFromAccount(acct, new Date(INSTANT));
  assert.equal(route.firstScreen({ draft, notes: {} }, signedIn, acct), 'goals');
});

test('rebuildHistory walks the same branches so Back returns where the person came from', () => {
  const s = answered();
  assert.deepEqual(route.rebuildHistory('welcome', s, fresh), []);
  assert.deepEqual(route.rebuildHistory('name', s, fresh), ['welcome', 'try']);
  assert.deepEqual(route.rebuildHistory('name', s, signedIn), []);
  assert.deepEqual(route.rebuildHistory('goals', s, signedIn), ['name']);
  assert.deepEqual(route.rebuildHistory('week', s, fresh).slice(-2), ['body', 'work-around']);
  const knee = answered({ answers: { injury: { areas: ['knee'], worsening: 'no', skipped: false } } });
  assert.deepEqual(route.rebuildHistory('week', knee, fresh).slice(-3), ['body', 'work-around', 'work-around-check']);
  const pause = answered({ answers: { injury: { areas: ['knee'], worsening: 'yes', skipped: false } } });
  assert.deepEqual(route.rebuildHistory('week', pause, signedIn).slice(-4), ['body', 'work-around', 'work-around-check', 'work-around-pause']);
  assert.deepEqual(route.rebuildHistory('save', s, fresh).slice(-2), ['week', 'commit']);
  assert.deepEqual(route.rebuildHistory('building', s, signedIn).slice(-2), ['week', 'commit']);
  assert.deepEqual(route.rebuildHistory('welcome', s, signedIn), [], 'an unreachable target gives nothing');
});

test('canGoBack is false on Welcome, Building, Ready and with nothing behind the screen', () => {
  assert.equal(route.canGoBack([], 'welcome'), false);
  assert.equal(route.canGoBack(['welcome'], 'welcome'), false);
  assert.equal(route.canGoBack(['x'], 'building'), false);
  assert.equal(route.canGoBack(['x'], 'ready'), false);
  assert.equal(route.canGoBack([], 'name'), false, 'the first screen of a signed-in mode');
  assert.equal(route.canGoBack(['name'], 'goals'), true);
  assert.equal(route.canGoBack(['welcome'], 'try'), true);
});

test('mergeResumeDraft: a defined device field wins, null counts as defined, the account fills the rest', () => {
  const account = { version: 1, updatedAt: INSTANT, screen: 'equipment', answers: { name: 'Account', goals: ['stronger'], age: 40, heightCm: 170, weightKg: 70 },
    preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3 } };
  const device = { version: 1, updatedAt: '2026-12-02T11:00:00.000Z', screen: 'week', answers: { name: 'Device', age: null, heightCm: undefined },
    preferences: { trainingDaysPerWeek: 4 }, weekdays: [1, 3, 5, 6], metrics: { furthest: 'week', skipped: [], seconds: {} } };
  const merged = route.mergeResumeDraft(account, device);
  assert.equal(merged.answers.name, 'Device');
  assert.deepEqual(merged.answers.goals, ['stronger']);
  assert.equal(merged.answers.age, null);
  assert.equal(merged.answers.heightCm, 170);
  assert.equal(merged.answers.weightKg, 70);
  assert.equal(merged.preferences.trainingDaysPerWeek, 4);
  assert.deepEqual(merged.preferences.equipment, ['dumbbells']);
  assert.deepEqual(merged.weekdays, [1, 3, 5, 6]);
  assert.equal(merged.screen, 'equipment', 'the account resume point stays unless the device draft is at Save or Building');
  assert.equal(merged.updatedAt, INSTANT);
  assert.equal(route.mergeResumeDraft(account, { ...device, screen: 'save' }).screen, 'save');
  assert.equal(route.mergeResumeDraft(account, { ...device, screen: 'building' }).screen, 'building');
  assert.equal(route.mergeResumeDraft(account, null), account);
});

test('blankDraft opens at Welcome with nothing answered', () => {
  const draft = route.blankDraft(new Date(INSTANT));
  assert.equal(draft.screen, 'welcome');
  assert.deepEqual(draft.answers, {});
  assert.deepEqual(draft.preferences, {});
});

test('blockedReason names what a dimmed Continue is waiting for, and nothing once the screen can continue', () => {
  const empty = state();
  const cases = [
    ['name', 'name'], ['goals', 'goals'], ['experience', 'experience'], ['equipment', 'equipment'],
    ['days', 'days'], ['length', 'length'], ['work-around-check', 'check'], ['week', 'week'],
  ];
  for (const [screen, reason] of cases) assert.equal(route.blockedReason(screen, empty), reason, screen);
  assert.equal(route.blockedReason('name', state({ answers: { name: '   ' } })), 'name', 'a blank name still waits');
  const done = answered({ answers: { injury: { areas: ['knee'], worsening: 'no', skipped: false } } });
  for (const [screen] of cases) assert.equal(route.blockedReason(screen, done), null, screen);
  // Screens without a completion rule (or with optional answers) never report a reason.
  for (const screen of ['welcome', 'try', 'body', 'work-around', 'work-around-pause', 'commit', 'building', 'ready']) {
    assert.equal(route.blockedReason(screen, empty), null, screen);
  }
  assert.equal(route.blockedReason('week', answered({ draft: { weekdays: [3, 5] } })), 'week', 'two of three workouts placed');
});
