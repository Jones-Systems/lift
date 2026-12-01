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
const flow = loader()('flow.ts');

const account = (onboarding = {}, profile = {}, preferences = {}) => ({
  accountId: 'acct-1', appAccountToken: 'acct-1',
  profile: { revision: 2, name: '', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [], ...profile },
  preferences: { revision: 3, appMode: 'basic', mascot: 'scholarly', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false, ...preferences },
  onboarding: { revision: 4, step: 'name', answers: {}, preferences: {}, status: 'draft', completedAt: null, ...onboarding },
});

test('the screen order is the account-last sequence', () => {
  assert.deepEqual([...flow.ONBOARDING_SCREENS], ['welcome', 'try', 'name', 'goals', 'experience', 'equipment', 'days', 'length',
    'body', 'work-around', 'work-around-check', 'work-around-pause', 'week', 'commit', 'save', 'building', 'ready', 'reminders']);
  assert.equal(flow.isOnboardingScreen('days'), true);
  assert.equal(flow.isOnboardingScreen('coach'), false);
  assert.ok(flow.screenIndex('week') > flow.screenIndex('work-around-pause'));
});

test('three chapters count eight questions and the check and pause stay on question 8', () => {
  assert.deepEqual(flow.CHAPTERS.map(c => c.title), ['You', 'Your week', 'Your body']);
  assert.equal(flow.stepPosition('name').label, 'You · 1 of 8');
  assert.equal(flow.stepPosition('days').label, 'Your week · 5 of 8');
  assert.equal(flow.stepPosition('body').label, 'Your body · 7 of 8');
  assert.equal(flow.stepPosition('work-around-check').label, 'Your body · 8 of 8');
  assert.equal(flow.stepPosition('work-around-pause').question, 8);
  for (const screen of ['welcome', 'try', 'week', 'commit', 'save', 'building', 'ready', 'reminders']) {
    assert.equal(flow.stepPosition(screen), null, screen);
  }
});

test('Skip is offered on the practice set, body, work-around and commit only', () => {
  assert.deepEqual(flow.ONBOARDING_SCREENS.filter(flow.isSkippable), ['try', 'body', 'work-around', 'commit']);
});

test('spreadWeekdays starts today with rest days between and returns Monday first', () => {
  assert.deepEqual(flow.spreadWeekdays(3, 2), [2, 4, 6]);
  assert.deepEqual(flow.spreadWeekdays(2, 1), [1, 4]);
  assert.deepEqual(flow.spreadWeekdays(4, 1), [1, 3, 5, 7]);
  assert.deepEqual(flow.spreadWeekdays(5, 1), [1, 3, 5, 6, 7]);
  assert.deepEqual(flow.spreadWeekdays(3, 6), [1, 3, 6]);
  for (const count of [2, 3, 4, 5]) {
    for (let today = 1; today <= 7; today++) {
      const days = flow.spreadWeekdays(count, today);
      assert.equal(days.length, count);
      assert.equal(new Set(days).size, count);
      assert.ok(days.includes(today));
      assert.ok(days.every(d => Number.isInteger(d) && d >= 1 && d <= 7));
      assert.deepEqual(days, [...days].sort((a, b) => a - b));
    }
  }
  assert.throws(() => flow.spreadWeekdays(6, 1), RangeError);
  assert.throws(() => flow.spreadWeekdays(3, 0), RangeError);
});

test('weekdayOf uses Monday as 1 from the local calendar', () => {
  assert.equal(flow.weekdayOf(new Date(2026, 11, 1)), 2);
  assert.equal(flow.weekdayOf(new Date(2026, 11, 6)), 7);
  assert.equal(flow.weekdayOf(new Date(2026, 11, 7)), 1);
});

test('draftFromAccount carries structured answers and asked preferences, never notes or coach style', () => {
  const injuryHistory = JSON.stringify({ format: 'form.injury.v1', areas: ['knee', 'lower-back'], worsening: 'no', note: 'Synthetic sore knee note' });
  const draft = flow.draftFromAccount(account(
    { step: 'injuries', answers: { name: '  Rowan Test  ', goals: ['stronger', 'unknown-goal', 'build-muscle'], trainingBackground: 'returning',
      age: 41, injuryHistory, trainingContext: 'Synthetic context note' },
      preferences: { equipment: ['dumbbells', 'kettlebell', 'bands'], trainingDaysPerWeek: 4, coachVoice: 'direct' } },
    { heightCm: 172 }, { sessionMinutes: 45, loadUnit: 'lb' }), new Date('2026-12-01T12:00:00.000Z'));
  assert.deepEqual(draft, {
    version: 1, updatedAt: '2026-12-01T12:00:00.000Z', screen: 'work-around',
    answers: { name: 'Rowan Test', goals: ['stronger', 'build-muscle'], trainingBackground: 'returning', age: 41, heightCm: 172, weightKg: null,
      injury: { areas: ['knee', 'lower-back'], worsening: 'no', skipped: false } },
    preferences: { equipment: ['dumbbells', 'bands'], trainingDaysPerWeek: 4, sessionMinutes: 45, heightUnit: 'cm', loadUnit: 'lb' },
  });
  assert.doesNotMatch(JSON.stringify(draft), /Synthetic|coach|communication|reminders/i);
  assert.deepEqual(flow.notesFromAccount(account({ answers: { injuryHistory, trainingContext: 'Synthetic context note' } })),
    { trainingContext: 'Synthetic context note', injury: 'Synthetic sore knee note' });
});

test('draftFromAccount resumes signed-in people past Welcome and drops values the flow cannot show', () => {
  const steps = { welcome: 'name', name: 'name', measurements: 'body', goals: 'goals', background: 'experience',
    injuries: 'work-around', preferences: 'equipment', review: 'week' };
  for (const [step, screen] of Object.entries(steps)) assert.equal(flow.draftFromAccount(account({ step })).screen, screen);
  const draft = flow.draftFromAccount(account({}, { name: 'x'.repeat(101), injuryHistory: 'Synthetic legacy free text' },
    { trainingDaysPerWeek: 6, sessionMinutes: 30 }));
  assert.equal(draft.answers.name, undefined);
  assert.deepEqual(draft.answers.injury, { areas: [], worsening: null, skipped: false });
  assert.equal(draft.preferences.trainingDaysPerWeek, undefined);
  assert.equal(draft.preferences.sessionMinutes, undefined);
  assert.equal(draft.preferences.equipment, undefined);
  assert.deepEqual(flow.notesFromAccount(account({}, { injuryHistory: 'Synthetic legacy free text' })), { injury: 'Synthetic legacy free text' });
});
