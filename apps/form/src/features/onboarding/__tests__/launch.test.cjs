const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

// Transpile the actual TypeScript modules in memory; native modules are stubbed.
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
const launch = loader()('v3/launch.ts');

const account = status => ({ onboarding: { status } });
const marker = (stage, extra = {}) => ({ version: 1, accountKey: 'a'.repeat(64), updatedAt: '2026-12-02T10:00:00.000Z', stage, ...extra });
const plan = (id, archived = false) => ({ id, name: 'P', archived, minutes: 35, items: [] });

test('an unfinished account with no marker resumes its answers', () => {
  assert.deepEqual(launch.resolveLaunchPhase(account('draft'), null), { phase: 'onboarding', mode: 'signed-in-resume' });
});

test('a finished account with no marker goes straight to Today', () => {
  assert.deepEqual(launch.resolveLaunchPhase(account('completed'), null), { phase: 'ready' });
});

test('a marker resumes the handoff for an unfinished or a finished account, whatever its stage', () => {
  for (const status of ['draft', 'completed']) for (const stage of ['complete', 'plan', 'schedule', 'ready']) {
    const m = marker(stage);
    assert.deepEqual(launch.resolveLaunchPhase(account(status), m), { phase: 'onboarding', mode: 'resume-handoff', marker: m }, `${status}/${stage}`);
  }
});

test('complete and plan markers replay the plan stage, with or without a command key', () => {
  assert.equal(launch.resolveHandoffResume(marker('complete'), []), 'replay-plan');
  const command = { key: 'k1', profileRevision: 2, preferencesRevision: 3 };
  assert.equal(launch.resolveHandoffResume(marker('plan', { planCommand: command }), []), 'replay-plan');
  assert.equal(launch.resolveHandoffResume(marker('plan', { planCommand: command }), [plan('x')]), 'replay-plan', 'the key is replayed even if a plan already exists');
});

test('a schedule marker with a live plan finishes the schedule then shows Ready', () => {
  const m = marker('schedule', { planId: 'p1', weekdays: [3, 5, 7] });
  assert.equal(launch.resolveHandoffResume(m, [plan('p1')]), 'schedule-then-ready');
});

test('a ready marker with a live plan adopts it', () => {
  assert.equal(launch.resolveHandoffResume(marker('ready', { planId: 'p1', outcome: 'created' }), [plan('p1')]), 'adopt');
});

test('a ready marker for an unavailable plan shows Unavailable again, whatever the plans now say', () => {
  const m = marker('ready', { outcome: 'unavailable' });
  assert.equal(launch.resolveHandoffResume(m, []), 'unavailable');
  assert.equal(launch.resolveHandoffResume(m, [plan('later')]), 'unavailable');
});

test('a marked plan that is missing or archived has nothing to claim, so the person goes to Today', () => {
  const m = marker('ready', { planId: 'p1', outcome: 'created' });
  assert.equal(launch.resolveHandoffResume(m, []), 'exit-today');
  assert.equal(launch.resolveHandoffResume(m, [plan('p1', true)]), 'exit-today');
  assert.equal(launch.resolveHandoffResume(m, [plan('other')]), 'exit-today');
  const s = marker('schedule', { planId: 'p1' });
  assert.equal(launch.resolveHandoffResume(s, [plan('p1', true)]), 'exit-today');
});

test('markedPlan returns the live marked plan or null', () => {
  const m = marker('ready', { planId: 'p1', outcome: 'created' });
  const live = plan('p1');
  assert.equal(launch.markedPlan(m, [plan('p0'), live]), live);
  assert.equal(launch.markedPlan(m, [plan('p1', true)]), null);
  assert.equal(launch.markedPlan(marker('complete'), [live]), null);
});

test("Today's Build my plan replays a marker's launch as it is, and runs the plan stage fresh for everything else", () => {
  const m = marker('plan', { planCommand: { key: 'k1', profileRevision: 2, preferencesRevision: 3 } });
  const replay = launch.resolveLaunchPhase(account('completed'), m);
  assert.equal(launch.firstPlanRecoveryLaunch(replay), replay, 'the same launch (same key), so a lost response never creates a second plan');
  assert.deepEqual(launch.firstPlanRecoveryLaunch({ phase: 'ready' }), { phase: 'onboarding', mode: 'first-plan-recovery' });
  assert.deepEqual(launch.firstPlanRecoveryLaunch({ phase: 'onboarding', mode: 'signed-in-resume' }), { phase: 'onboarding', mode: 'first-plan-recovery' });
  assert.deepEqual(launch.firstPlanRecoveryLaunch(launch.resolveLaunchPhase(account('completed'), null)), { phase: 'onboarding', mode: 'first-plan-recovery' });
});
