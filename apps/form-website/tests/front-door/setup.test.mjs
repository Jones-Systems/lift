import test from 'node:test';
import assert from 'node:assert/strict';
import { mountWelcomeView } from '../../live/browser/welcome/index.mjs';
import { annualTime, movement, movementNoted, resumeStep, weeklyRotation } from '../../live/browser/welcome/plan.mjs';
import { settingsContent } from '../../live/browser/settings/index.mjs';

const profile = { revision: 3, name: 'Member', goals: ['stronger'], age: 25, trainingBackground: 'new' };
const preferences = { revision: 8, trainingDaysPerWeek: 2, sessionMinutes: 30, equipment: ['dumbbells'] };
const onboarding = { revision: 7, status: 'completed', step: 'review', answers: profile, preferences };
const me = { accountId: 'member', profile, preferences, onboarding };
const plan = { id: 'first', name: 'Full body A', minutes: 25,
  items: [{ id: 'starter-w1of2-a', exerciseId: 'movement', setTarget: 2, repMin: 8, repMax: 12 }] };
const other = { ...plan, id: 'other', name: 'Full body B', items: [{ ...plan.items[0], id: 'starter-w2of2-b' }] };

test('setup resumes at the next missing answer and keeps native movement details', () => {
  const draft = { ...onboarding, status: 'draft', step: 'preferences', preferences: {} };
  assert.equal(resumeStep({ ...draft, revision: 0, step: 'welcome' }, profile), 'welcome');
  assert.equal(resumeStep({ ...draft, answers: {} }, profile), 'goals');
  assert.equal(resumeStep({ ...draft, step: 'background' }, profile), 'background');
  assert.equal(resumeStep(draft, profile), 'time');
  draft.preferences = { ...preferences, equipment: [] };
  assert.equal(resumeStep(draft, profile), 'equipment');
  draft.preferences = preferences;
  assert.equal(resumeStep({ ...draft, step: 'injuries' }, profile), 'injuries');
  draft.answers = { ...profile, injuryHistory: '' };
  assert.equal(resumeStep({ ...draft, step: 'review' }, profile), 'review');
  assert.equal(resumeStep(onboarding, profile), 'build');
  assert.match(annualTime(2, 30), /Two 30-minute sessions a week is about 52 hours a year/);
  const history = { format: 'form.injury.v1', areas: ['test'], worsening: null, note: 'Saved note' };
  assert.deepEqual(movement(JSON.stringify(history)), history);
  assert.equal(movement('Earlier text').note, 'Earlier text');
});

async function open({ plus = true, plans = [], refusal, scheduled, injuryHistory, detail, draft = onboarding, schedule = {}, saveError } = {}) {
  const me = { accountId: 'member', profile: { ...profile, injuryHistory }, preferences, onboarding };
  const form = { querySelector: key => form[key] ??= {} };
  const nodes = { form, '[role=alert]': {}, dl: {}, '.welcome-summary': {}, h1: { focus() {} }, '[data-ready]': {}, '[data-unlock]': {}, '[data-edit]': {} };
  const root = { querySelector: key => nodes[key], scrollIntoView() {} };
  const calls = [];
  const ctx = {
    me, hasFormPlus: plus, signal: new AbortController().signal,
    api: { async get(path) {
      calls.push(path);
      if (path === '/v1/me/onboarding') return draft;
      if (path === '/v1/me') return me;
      if (path === '/v1/plans') return { items: plans };
      if (path === '/v1/exercises') return { items: [{ id: 'movement', name: 'Squat <test>' }] };
      if (path.startsWith('/v1/schedule?')) {
        const today = new URLSearchParams(path.split('?')[1]).get('from');
        return { revision: 5, zone: 'UTC', today, derived: false, template: [{ weekday: 1, planId: scheduled ?? 'other' }],
          days: [{ status: 'planned', planId: scheduled, date: today }], ...schedule };
      }
      throw new Error('Unexpected read');
    }, async put(path, body, options) {
      calls.push({ put: path, body, options });
      if (saveError) throw { status: saveError };
    } },
    async createFirstPlan(body, options) {
      calls.push({ body, options });
      if (refusal) throw { status: refusal, detail };
      plans = [other, plan];
      return { plan };
    },
    navigate: destination => calls.push(destination),
  };
  await mountWelcomeView(root, ctx);
  return { html: root.innerHTML, nodes, calls };
}

test('pre-membership setup avoids gated reads and handles a late 402 or an unavailable planner', async () => {
  const locked = await open({ plus: false });
  assert.deepEqual(locked.calls, ['/v1/me/onboarding']);
  for (const result of [locked, await open({ refusal: 402 })]) {
    assert.match(result.html, /Your answers are saved/);
    assert.match(result.html, /Membership and promo codes/);
    assert.doesNotMatch(result.html, /See my first workout/);
  }
  assert.match((await open({ refusal: 503 })).html, /We couldn't build your plan yet. Your answers are saved./);
});

test('movement limits lead to a self-made plan, before and after paying', async () => {
  const injuryHistory = JSON.stringify({ ...movement(''), note: 'Sore knee' });
  const locked = await open({ plus: false, injuryHistory });
  assert.match(locked.html, /can’t account for your movement notes/);
  assert.doesNotMatch(locked.html, /come right back here to build your plan/);
  const declined = await open({ refusal: 422, injuryHistory, detail: 'Starter plans can’t adjust <yet>.' });
  assert.match(declined.html, /can’t adjust &lt;yet&gt;/);
  assert.match(declined.html, /<a class="btn" href="\/app\/plans\/">Make my own plan/);
  assert.equal(typeof declined.nodes['[data-edit]'].onclick, 'function');
  const other = await open({ refusal: 422 });
  assert.match(other.html, /Check your goals, equipment and time/);
  assert.match(other.html, /<button class="btn" data-edit>/);
  assert.equal(movementNoted(JSON.stringify({ ...movement(''), worsening: 'no' })), false);
  assert.equal(movementNoted(JSON.stringify({ ...movement(''), areas: ['knee'] })), true);
  assert.equal(movementNoted('Earlier text'), true);
  assert.equal(movementNoted(''), false);
});

test('confirm saved revisions once and preview the same plan as Workout Ready without starting it', async () => {
  const { calls, html, nodes } = await open();
  const writes = calls.filter(call => call.body);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].body, { profileRevision: 3, preferencesRevision: 8, workouts: 'rotation-v1' });
  assert.ok(writes[0].options.idempotencyKey);
  assert.match(html, /<h2[^>]*>Full body B/);
  assert.match(html, /Squat &lt;test&gt;/);
  assert.equal(html.match(/Because you said/g).length, 3);
  await nodes['[data-ready]'].onclick();
  assert.equal(calls.at(-1), 'workouts');
  assert.ok(!calls.some(path => String(path).includes('workout-sessions')));
  const existing = await open({ plans: [other, plan], scheduled: 'first' });
  assert.match(existing.html, /<h2[^>]*>Full body A/);
  assert.ok(!existing.calls.some(call => call.body));
  assert.match((await open({ plans: [{ ...other, archived: true }] })).html, /archived/);
});

test('an existing plan does not hide unfinished setup', async t => {
  const { FormData } = globalThis;
  globalThis.FormData = class { get() { return ''; } getAll() { return []; } };
  t.after(() => { globalThis.FormData = FormData; });
  const draft = { ...onboarding, status: 'draft', step: 'preferences', preferences: { ...preferences, equipment: [] } };
  const { html, calls } = await open({ plans: [plan], draft });
  assert.match(html, /What do you have handy/);
  assert.doesNotMatch(html, /Your week is ready/);
  assert.deepEqual(calls, ['/v1/me/onboarding']);
});

test('the week shows the server schedule and saves a new rotation only when confirmed', async () => {
  const template = [1, 2, 4, 5].map(weekday => ({ weekday, planId: 'other' }));
  const saved = await open({ plans: [other, plan], schedule: { template } });
  const shown = [...saved.html.matchAll(/class="sr">(\w+): ([^<]+)/g)].map(m => m[1] + ' ' + m[2]);
  assert.deepEqual(shown, ['Monday Full body B', 'Tuesday Full body B', 'Wednesday open', 'Thursday Full body B',
    'Friday Full body B', 'Saturday open', 'Sunday open']);
  await saved.nodes['[data-ready]'].onclick();
  assert.ok(!saved.calls.some(call => call.put));

  const suggestion = { derived: true, template, today: '2027-01-06', days: [] }; // a Wednesday
  const { html, nodes, calls } = await open({ plans: [other, plan], schedule: suggestion });
  assert.match(html, /We’ll save this as your weekly schedule/);
  assert.ok(!calls.some(call => call.put));
  await nodes['[data-ready]'].onclick();
  const write = calls.find(call => call.put);
  assert.equal(write.put, '/v1/schedule/template?include=sessions');
  // Full body B opens first, on Thursday. The days after it alternate.
  assert.deepEqual(write.body, { expectedRevision: 5, zone: 'UTC', effectiveFrom: '2027-01-06', template: [
    { weekday: 1, planId: 'other' }, { weekday: 2, planId: 'first' }, { weekday: 4, planId: 'other' }, { weekday: 5, planId: 'first' }] });
  assert.ok(write.options.idempotencyKey);
  assert.equal(calls.at(-1), 'workouts');

  const failed = await open({ plans: [other, plan], schedule: suggestion, saveError: 503 });
  await failed.nodes['[data-ready]'].onclick();
  await failed.nodes['[data-ready]'].onclick();
  assert.match(failed.nodes['[role=alert]'].innerHTML, /couldn’t confirm your weekly schedule/);
  assert.notEqual(failed.calls.at(-1), 'workouts');
  const keys = failed.calls.filter(call => call.put).map(call => call.options.idempotencyKey);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);

  const base = { derived: true, template, today: '2027-01-06' };
  assert.equal(weeklyRotation({ ...base, derived: false }, [other, plan]), null);
  assert.equal(weeklyRotation(base, [plan]), null);
  assert.equal(weeklyRotation(base, [plan, { ...other, items: [{ id: 'mine' }] }]), null);
});

test('settings keeps account controls before Plus, hides unsupported choices and translates account details', () => {
  const settings = { identity: { signInMethods: ['emailPassword', 'unknownMethod'] },
    capabilities: { changePassword: { supported: true }, revokeAllSessions: { supported: true }, accountDeletion: { supported: true } },
    stagedAccountLifecycle: { passwordActionReauthentication: true, export: true, wholeAccountDeletionComplete: true } };
  const before = settingsContent({ me: { ...me, onboarding: { status: 'draft' } }, hasFormPlus: false }, settings);
  const ctx = { me, hasFormPlus: true, entitlements: { grants: [{ source: 'promo', active: true, entitlement: 'form_plus',
    expiresAt: '2030-03-14T12:00:00Z' }] }, customizationSync: { current: { config: { appearance: { figure: 'anatomy' } } } } };
  const legacy = settingsContent(ctx, settings);
  const plus = settingsContent({ ...ctx, serverSupportsV2: true }, settings);
  for (const page of [before, legacy, plus]) {
    assert.doesNotMatch(page, /emailPassword|unknownMethod|draft|form_plus|2030-03-14|promo ·/);
    for (const label of ['Email and password', 'Sign out everywhere', 'Export my data', 'Permanently delete my account'])
      assert.ok(page.includes(label));
  }
  assert.match(before, /Finish setup/);
  assert.match(before, /available with Form Plus/);
  assert.doesNotMatch(before + legacy, /Anatomy/);
  assert.match(legacy, /Open Studio/);
  assert.match(plus, /Form Plus, active through .*2030/);
  assert.match(plus, /value="anatomy" aria-pressed="true"/);
  assert.doesNotMatch(plus, /Finish setup|Redeem code/);
  assert.match(plus, /value="anatomy"[^>]* aria-disabled="true"[^·]*· Coming soon/);
  assert.equal(plus.match(/Coming soon|aria-disabled/g).length, 2);
  assert.equal(plus.match(/Early version/g).length, 2);
  for (const version of ['friendly', 'muted', 'clinical'])
    assert.match(plus, new RegExp(`data-field="experience" value="${version}"`));
});
