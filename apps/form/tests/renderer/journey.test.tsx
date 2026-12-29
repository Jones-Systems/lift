// One person's first day: the app's own screens over a real server process, with its connection failing on the way.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { FormRuntime } from '../../src/FormRuntime';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import type { Account, Plan, Stats, WorkoutSession } from '../../src/api/domain';
import { TrainingSlot } from '../../src/features/training';
import { baselineKey, createBaselineStore } from '../../src/features/baseline/store';
import { EMPTY_INJURY, serializeInjury } from '../../src/features/onboarding/model';

const mockPhoneStorage = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only', isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockPhoneStorage.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockPhoneStorage.set(key, value); },
  deleteItemAsync: async (key: string) => { mockPhoneStorage.delete(key); },
}));
jest.mock('expo-crypto', () => {
  const crypto = jest.requireActual<typeof import('node:crypto')>('node:crypto');
  return { randomUUID: () => crypto.randomUUID(), CryptoDigestAlgorithm: { SHA256: 'sha256' },
    digestStringAsync: async (algorithm: string, value: string) => crypto.createHash(algorithm).update(value).digest('hex') };
});

const origin = 'https://form.journey.invalid', email = 'sam@journey.invalid', password = 'Synthetic-journey-password-1';
const secondEmail = 'lee@journey.invalid';
const deliveredCode = (address: string) => readFileSync(join(directory, address), 'utf8');
const cli = resolve(__dirname, '../../../../services/api/dist/src/cli.js');
let directory: string, port: number, server: ChildProcess | null = null, output = '', signIn: string | null = null;

type Answer = { status: number; headers: Record<string, string>; text: string };
const call = (method: string, path: string, headers: Record<string, string> = {}, body?: string) => new Promise<Answer>((done, fail) => {
  const outgoing = request({ host: '127.0.0.1', port, method, path, headers, agent: false }, incoming => {
    let text = '';
    incoming.setEncoding('utf8').on('data', part => { text += part; }).on('error', fail).on('end', () => done({ status: incoming.statusCode!, text,
      headers: Object.fromEntries(Object.entries(incoming.headers).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) }));
  });
  outgoing.on('error', fail).end(body);
});
/** Below the ports that systems give to outgoing connections, so nothing takes it while the server restarts. */
async function freePort(): Promise<number> {
  const candidate = 20_000 + Math.floor(Math.random() * 12_000), probe = createServer();
  const free = await new Promise<boolean>(done => { probe.once('error', () => done(false)).listen(candidate, '127.0.0.1', () => probe.close(() => done(true))); });
  return free ? candidate : freePort();
}
async function startServer() {
  server = spawn(process.execPath, ['--require', join(__dirname, 'journey-inbox.cjs'), cli], { stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, NODE_ENV: 'production',
    FORM_DATABASE_PATH: join(directory, 'form.sqlite'), FORM_BASE_URL: origin, FORM_PORT: String(port), FORM_STARTER_FIRST_PLAN: 'true',
    BETTER_AUTH_SECRET: 'synthetic-journey-secret-longer-than-32-characters', FORM_REGISTRATION: JSON.stringify({ mode: 'allowlist', emails: [email, secondEmail] }) } });
  for (const stream of [server.stdout!, server.stderr!]) stream.on('data', part => { output += part; });
  const started = server;
  for (const end = Date.now() + 30_000; Date.now() < end && started.exitCode === null;) {
    if (await call('GET', '/health').then(answer => answer.status === 200, () => false)) return;
    await new Promise(next => setTimeout(next, 25));
  }
  throw new Error(`The server did not start: ${output}`);
}
const killServer = () => new Promise<void>(done => {
  const running = server; server = null;
  if (!running || running.exitCode !== null || running.signalCode !== null) return done();
  running.once('exit', () => done()); running.kill('SIGKILL');
});

/** What goes wrong with the next request to a route. In all but the first case the server has already acted on it. */
type Failure = 'never sent' | 'reply lost' | 'server killed' | 'app closed';
const failures: [route: string, failure: Failure][] = [];
const writes: { route: string; body: unknown }[] = [];
let app = { closed: false };
const connect = (own: typeof app) => (async (url: unknown, init?: RequestInit) => {
  const { pathname, search } = new URL(String(url)), method = init?.method ?? 'GET', route = `${method} ${pathname.replace(/[0-9a-f-]{36}/, ':id')}`;
  const at = failures.findIndex(([failing]) => failing === route), failure = at < 0 ? null : failures.splice(at, 1)[0]![1];
  if (own.closed || failure === 'never sent') throw new TypeError('Network request failed');
  if (pathname.startsWith('/v1/') && init?.body) writes.push({ route, body: JSON.parse(String(init.body)) });
  const answer = await call(method, pathname + search, Object.fromEntries(new Headers(init?.headers).entries()), init?.body == null ? undefined : String(init.body));
  if (failure === 'server killed') { await killServer(); await startServer(); }
  if (failure === 'app closed') own.closed = true;
  if (failure) throw new TypeError('Network request failed');
  const response = new Response(answer.status === 204 ? null : answer.text, { status: answer.status, headers: answer.headers });
  // Node's own json() makes objects from outside Jest's environment, which the app's strict decoders refuse.
  return Object.assign(response, { json: async () => JSON.parse(answer.text) });
}) as typeof fetch;

const transportFor = (own: typeof app) => new FormTransport(origin, {
  load: async () => signIn, save: async value => { signIn = value; }, clear: async () => { signIn = null; },
}, connect(own));
async function openApp() {
  app = { closed: false };
  const transport = transportFor(app);
  await render(<FormRuntime resources={new FormResources(transport)} reminders={null} renderSettings={() => null} renderHome={ctx => <TrainingSlot {...ctx} />} />);
}
const words = () => { const found: string[] = [];
  const walk = (node: unknown): void => { if (typeof node === 'string') found.push(node); else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') walk((node as { children?: unknown }).children); };
  walk(screen.toJSON()); return found; };
/** Waits for the screen instead of a fixed time, so a slow computer only makes the test slower. */
async function until(what: string, check: () => boolean) {
  for (const end = Date.now() + 20_000; Date.now() < end;) {
    if (check()) return;
    await act(async () => { await new Promise(next => setTimeout(next, 2)); });
  }
  throw new Error(`Waited for ${what}. Failures left: ${JSON.stringify(failures)}. On screen: ${words().join(' | ')}. The server said: ${output.slice(-500)}`);
}
const ready = (id: string) => { const found = screen.queryByTestId(id); return !!found && !found.props.accessibilityState?.disabled && !found.props.accessibilityState?.busy; };
const tap = async (id: string) => { await until(id, () => ready(id)); await fireEvent.press(screen.getByTestId(id)); };
const type = async (id: string, text: string) => { await until(id, () => ready(id)); await fireEvent.changeText(screen.getByTestId(id), text); };
const buttons = (name: string) => screen.queryAllByRole('button', { name, disabled: false });
const tapNamed = async (name: string) => { await until(`"${name}"`, () => buttons(name).length > 0); await fireEvent.press(buttons(name)[0]!); };
const shows = (id: string) => until(id, () => screen.queryByTestId(id) !== null);
const goesWrong = (route: string, failure: Failure) => { failures.push([route, failure]); };
async function chooseWeight() {
  await shows('a-workout-start-guide');
  expect(screen.getByTestId('a-workout-target')).toHaveTextContent(/^2 sets · 8–12 reps · choose your weight$/);
  expect(screen.getByTestId('a-workout-primary')).toBeDisabled();
  await tapNamed('Increase Weight, kg');
}
/** Confirms the set on screen, then waits until the app says that this set is saved. */
async function confirmSet(number: number, total: number, recover?: () => Promise<void>) {
  await until(`set ${number} to confirm`, () => words().includes(`Set ${number} of ${total}`) && buttons('Confirm set').length > 0);
  await tap('a-workout-primary'); await recover?.();
  await until(`set ${number} to be saved`, () => words().filter(word => word === 'Saved').length === number);
}
const saved = async <T,>(path: string) =>
  JSON.parse((await call('GET', path, { authorization: `Bearer ${(JSON.parse(signIn!) as { token: string }).token}` })).text) as T;

beforeEach(async () => {
  failures.length = 0; writes.length = 0; signIn = null; output = ''; mockPhoneStorage.clear();
  // Jest cannot run the import() behind this method, so it gets the same module directly.
  jest.spyOn(FormResources.prototype, 'sourceTraining').mockImplementation(async function (this: FormResources) {
    const own = this as unknown as { request: Parameters<typeof createSourceTrainingResources>[0] };
    return createSourceTrainingResources((...input) => own.request(...input), () => {});
  });
  directory = realpathSync(mkdtempSync(join(tmpdir(), 'lift-journey-')));
  port = await freePort();
  await startServer();
}, 60_000);
afterEach(async () => {
  await cleanup(); await killServer();
  rmSync(directory, { recursive: true, force: true });
});

test('a first day from sign-up to Progress survives lost replies, a crashing server and a closing app', async () => {
  await openApp();
  await tap('a-signin-email'); await tap('a-email-mode');
  await type('a-name-field-input', 'Sam'); await type('a-email-field-input', email); await type('a-password-field-input', password);
  await tap('a-email-submit');
  await shows('a-signup-code-input'); await type('a-signup-code-input', deliveredCode(email));
  goesWrong('POST /api/auth/sign-up/email', 'reply lost');
  await tap('a-email-submit');
  // The account exists, so signing in works.
  await tap('a-email-mode'); await type('a-email-field-input', email); await type('a-password-field-input', password); await tap('a-email-submit');

  await shows('screen-onboarding-name'); await type('a-name-field-input', 'Sam'); await tap('a-continue');
  await shows('screen-onboarding-age'); await tapNamed('Increase Age, years'); await tap('a-continue');
  await shows('screen-onboarding-body'); await tap('a-skip');
  await shows('screen-onboarding-outcome-pain'); await tap('a-continue');
  await shows('screen-onboarding-goals'); await tap('a-goal-1');
  goesWrong('PATCH /v1/me/onboarding', 'server killed');
  await tap('a-continue'); await tapNamed('Try again');
  await until('the saved goals', () => buttons('Try again').length === 0 && ready('a-continue'));
  if (screen.queryByTestId('screen-onboarding-goals')) await tap('a-continue'); // The app shows them once more for checking.
  await shows('screen-onboarding-outcome-plans'); await tap('a-continue');
  await shows('screen-onboarding-experience'); await tap('a-exp-regular'); await tap('a-continue');
  await shows('screen-onboarding-injury'); await tap('a-continue');
  await shows('screen-onboarding-coach'); await fireEvent.press(screen.getAllByRole('radio')[0]!); await tap('a-continue');
  await shows('screen-baseline-start'); await tap('a-skip');
  await shows('screen-onboarding-plan'); await tap('a-days-3'); await tap('a-minutes-35'); await tap('a-equipment-dumbbells');
  goesWrong('POST /v1/plans/first', 'reply lost');
  await tap('a-build'); await tapNamed('Try again');
  await shows('screen-onboarding-ready');
  goesWrong('GET /v1/plans', 'never sent');
  await tap('a-go-today');
  // Today keeps the new plan although it could not load the list.
  await until('the failed plan list', () => failures.length === 0); await tap('a-today-primary'); await tap('a-start');

  await chooseWeight(); await confirmSet(1, 2);
  goesWrong('POST /v1/workout-sessions/:id/sets', 'server killed');
  await confirmSet(2, 2, async () => { await tapNamed('Try again'); });
  await tap('a-workout-primary'); await chooseWeight(); await confirmSet(1, 2);
  goesWrong('POST /v1/workout-sessions/:id/sets', 'app closed');
  await tap('a-workout-primary'); await until('the app to close', () => app.closed);
  await cleanup(); await openApp(); await tapNamed('Resume workout');
  // That set was saved, so the workout goes on with the third movement.
  await chooseWeight(); await confirmSet(1, 2); await confirmSet(2, 2);
  await tap('a-workout-primary');
  await chooseWeight(); await confirmSet(1, 2); await confirmSet(2, 2);
  await tap('a-workout-primary');
  await shows('a-workout-start-guide');
  expect(screen.getByTestId('a-workout-target')).toHaveTextContent('2 sets · 8–12 reps · body weight');
  await confirmSet(1, 2); await confirmSet(2, 2);
  await tap('a-workout-primary');
  goesWrong('POST /v1/workout-sessions/:id/complete', 'reply lost');
  await tap('a-finish-confirm'); await tapNamed('Try again');
  await shows('screen-session'); await tap('a-back'); await shows('screen-stats');
  await until('1 workout and 10 sets on Progress', () => /\|1\|workout finished\|10\|confirmed sets\|/.test(words().join('|')));

  expect(failures).toEqual([]);
  const [account, plans, history, stats] = [await saved<Account>('/v1/me'), await saved<{ items: Plan[] }>('/v1/plans'),
    await saved<{ items: WorkoutSession[] }>('/v1/history'), await saved<Stats>('/v1/stats')];
  expect(account.profile).toMatchObject({ name: 'Sam', goals: ['stronger'] });
  expect(plans.items.map(plan => plan.name).sort()).toEqual(['Full body A', 'Full body B', 'Full body C']);
  expect(history.items.map(({ status, planId }) => [status, planId])).toEqual([['completed', plans.items.find(plan => plan.name === 'Full body A')!.id]]);
  expect(new Set(history.items[0]!.sets.map(set => `${set.occurrenceId} ${set.setNumber}`)).size).toBe(10);
  expect(history.items[0]!.sets.map(set => [set.status, set.reps, set.weightKg])).toEqual([
    ...Array(8).fill(['confirmed', 12, 0.5]), ...Array(2).fill(['confirmed', 12, 0]),
  ]);
  expect(stats).toMatchObject({ completedSessions: 1, confirmedSets: 10 });

  // Reopen from the actual saved plans and history, including after another device archives the next workout.
  const next = async (plan: Plan) => {
    await cleanup(); await openApp(); await tap('a-today-primary'); await shows('screen-workout-start');
    await until('the next workout from history', () => {
      const state = screen.queryByTestId('a-start-plan-' + plan.id)?.props.accessibilityState;
      return ready('a-start') && (state?.selected ?? state?.checked) === true;
    });
  };
  const second = plans.items.find(plan => plan.name === 'Full body B')!;
  await next(second);
  const transport = transportFor({ closed: false });
  expect(await transport.restore()).toBe(true);
  expect((await new FormResources(transport).archivePlan(second, 'archive-next')).archived).toBe(true);
  await next(plans.items.find(plan => plan.name === 'Full body C')!);
  expect(screen.queryByTestId('a-start-plan-' + second.id)).toBeNull();
  expect(await saved('/v1/history')).toEqual(history);
}, 120_000);

// Use the authenticated adapter to reach the last question before the check. From there use the actual screens.
async function setupAccount(address: string, age: number | null, injuryHistory = serializeInjury(EMPTY_INJURY)) {
  const transport = transportFor({ closed: false });
  await transport.signUp('Sam', address, password);
  await transport.signUp('Sam', address, password, undefined, deliveredCode(address));
  const api = new FormResources(transport);
  const account = await api.account();
  await api.onboarding(account.onboarding, {
    step: 'injuries', answers: { name: 'Sam', age, goals: ['stronger'], trainingBackground: 'regular', injuryHistory },
    preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'] },
  });
  await openApp(); await shows('screen-onboarding-coach'); await tap('a-style-direct'); await tap('a-continue');
  await shows('screen-baseline-start');
  writes.length = 0;
  return { api, accountId: account.accountId };
}
const firstPlan = 'POST /v1/plans/first';
const build = async () => { await shows('screen-onboarding-plan'); await tap('a-build'); await shows('screen-onboarding-ready'); };
const restart = async () => { await cleanup(); await openApp(); };

async function reportWarning(failWrite: boolean) {
  await tap('a-continue'); await tap('a-unwell');
  const set = mockPhoneStorage.set.bind(mockPhoneStorage);
  const storage = jest.spyOn(mockPhoneStorage, 'set').mockImplementation((key, value) => {
    if (failWrite && key.startsWith('form.baseline.')) throw new Error('Storage unavailable');
    return set(key, value);
  });
  try {
    await tap(failWrite ? 'a-warning-worsening' : 'a-warning-chest_pain_or_pressure');
    await tap('a-back'); await shows('a-stopped');
    if (failWrite) await shows('a-baseline-unsaved');
  } finally { storage.mockRestore(); }
}

/** Try Build even if it only appears briefly while the device is checking for a stop. */
async function expectFollowUp(api: FormResources) {
  const stopped = () => !!screen.queryByTestId('a-ended') || !!screen.queryByTestId('screen-onboarding-injury');
  const finished = () => !!screen.queryByTestId('screen-onboarding-ready');
  await until('the check or Build', () => stopped() || ready('a-build') || finished());
  if (ready('a-build')) await fireEvent.press(screen.getByTestId('a-build'));
  await until('the result of Build', () => stopped() || finished());
  await act(async () => { expect((await api.plans()).items).toEqual([]); });
  expect(writes.some(write => write.route === firstPlan)).toBe(false);
  if (screen.queryByTestId('a-ended')) {
    expect(screen.queryByText('Start the check')).toBeNull();
    await tap('a-continue');
  }
  await shows('screen-onboarding-injury');
}

test.each(['deleted', 'unsaved'] as const)('a %s warning still blocks Build across restart and opening the injury question', async reason => {
  const { api } = await setupAccount(email, 30);
  await reportWarning(reason === 'unsaved');
  if (reason === 'deleted') { await tap('a-delete-notes'); await shows('a-ended'); }
  await restart(); await expectFollowUp(api);
  await restart(); await expectFollowUp(api);
  expect(writes).toEqual([]);
  await tap('a-skip'); await shows('screen-onboarding-coach'); await tap('a-continue');
  await shows('a-ended'); await tap('a-skip'); await build();
  expect((await api.account()).profile.injuryHistory).toBe('');
  expect((await api.plans()).items).toEqual([]);
}, 60_000);

test('Back after deleting a stop cannot build a pending plan from the completed profile', async () => {
  const { api } = await setupAccount(email, 30);
  await reportWarning(false); await cleanup();
  await api.completeOnboarding((await api.account()).onboarding, 'synthetic-other-device');
  expect((await api.account()).firstPlanPending).toBe(true);
  writes.length = 0;
  await openApp(); await shows('a-stopped'); await tap('a-delete-notes'); await shows('a-ended');
  await tap('a-back'); await expectFollowUp(api);
  expect(writes).toEqual([]);
  await tap('a-continue'); await tap('a-check-yes'); await tap('a-continue'); await shows('screen-onboarding-injury-pause');
  expect(writes.map(write => write.route)).toEqual(['PATCH /v1/me/profile']);
  await tap('a-continue'); await build();
  expect((await api.plans()).items).toEqual([]);
}, 60_000);

test('Back to Coach and skipping the check cannot dismiss an unsaved warning', async () => {
  const { api } = await setupAccount(email, 30);
  await reportWarning(true);
  await tap('a-back'); await shows('screen-onboarding-coach'); await tap('a-continue');
  await tap('a-skip'); await expectFollowUp(api);
  expect(writes.some(write => JSON.stringify(write.body).includes('injuryHistory'))).toBe(false);
}, 60_000);

test('an interrupted start needs a fresh answer without inventing an injury or repeating the check today', async () => {
  const { api, accountId } = await setupAccount(email, 30);
  const store = createBaselineStore();
  await tap('a-continue'); await shows('a-begin');
  await restart(); await expectFollowUp(api);
  expect(await store.load(accountId)).toMatchObject({ notes: null, pending: true, ended: true });
  expect(screen.getByTestId('a-area-other')).not.toBeChecked();
  expect(screen.getByTestId('a-continue')).toBeDisabled();
  expect(writes).toEqual([]);
  await tap('a-injury-none'); await tap('a-continue'); await shows('screen-onboarding-coach');
  expect(writes).toEqual([{ route: 'PATCH /v1/me/onboarding', body: { step: 'injuries',
    answers: { injuryHistory: serializeInjury(EMPTY_INJURY) }, expectedRevision: expect.any(Number) } }]);
  expect(await store.load(accountId)).toMatchObject({ notes: null, pending: false, ended: true });
  await tap('a-continue'); await shows('a-ended');
  expect(screen.queryByText('Start the check')).toBeNull();
  await tap('a-continue'); await build();
  expect((await api.account()).profile.injuryHistory).toBe(serializeInjury(EMPTY_INJURY));
  expect((await api.plans()).items).toHaveLength(3);
}, 60_000);

test('a completed profile also needs an explicit no-injury answer after an interrupted start', async () => {
  const { api, accountId } = await setupAccount(email, 30);
  await tap('a-continue'); await shows('a-begin'); await cleanup();
  await api.completeOnboarding((await api.account()).onboarding, 'synthetic-other-device');
  writes.length = 0;
  await openApp(); await expectFollowUp(api);
  expect(writes).toEqual([]);
  await tap('a-injury-none'); await tap('a-continue'); await shows('screen-onboarding-plan');
  expect(writes).toEqual([{ route: 'PATCH /v1/me/profile', body: {
    injuryHistory: serializeInjury(EMPTY_INJURY), expectedRevision: expect.any(Number) } }]);
  expect(await createBaselineStore().load(accountId)).toMatchObject({ pending: false, ended: true });
  await build(); expect((await api.plans()).items).toHaveLength(3);
}, 60_000);

test.each(['kept', 'deleted', 'unsaved'] as const)('a %s warning needs just one final answer after restarting at the worsening question', async reason => {
  const { api, accountId } = await setupAccount(email, 30);
  const store = createBaselineStore();
  await reportWarning(reason === 'unsaved');
  if (reason === 'deleted') { await tap('a-delete-notes'); await shows('a-ended'); }
  await tap('a-continue'); await shows('screen-onboarding-injury');
  await tap('a-continue'); await shows('screen-onboarding-injury-check');
  expect((await store.load(accountId))?.pending).toBe(true);
  await restart(); await shows('screen-onboarding-injury-check');
  await tap('a-check-no');
  expect((await store.load(accountId))?.pending).toBe(true);
  await tap('a-continue'); await shows('screen-onboarding-coach');
  const saved = (await api.account()).onboarding;
  expect(saved.answers.injuryHistory).toBe(serializeInjury({ ...EMPTY_INJURY, areas: ['other'], worsening: 'no' }));
  expect(await store.load(accountId)).toMatchObject({ pending: false, ended: true });
  await tap('a-continue'); await shows(reason === 'kept' ? 'a-stopped' : 'a-ended');
  await tap('a-continue'); await build();
  expect((await api.plans()).items).toEqual([]);
}, 60_000);

test('Back still requires a follow-up if the marker disappears after an unsaved warning', async () => {
  const { api, accountId } = await setupAccount(email, 30);
  await reportWarning(true);
  expect(mockPhoneStorage.delete(`${await baselineKey(accountId)}.check`)).toBe(true);
  await tap('a-back'); await shows('screen-onboarding-coach'); await tap('a-continue');
  await shows('screen-baseline-start'); await tap('a-skip');
  await expectFollowUp(api);
  expect(writes.some(write => JSON.stringify(write.body).includes('injuryHistory'))).toBe(false);
}, 60_000);

test('only a confirmed training choice crosses from the check into an account’s starter plan', async () => {
  const first = await setupAccount(email, 30);
  await tap('a-continue'); await tap('a-begin'); await tap('a-add-one'); await tap('a-stop');
  await tap('a-felt-shaky'); await tap('a-effort-hard'); await tap('a-effort-at-front_thighs');
  await tap('a-pain-new'); await tap('a-pain-at-knee'); await tap('a-continue');
  await shows('a-pain-stop'); await tap('a-note-sit-stand'); await tap('a-pain-none'); await tap('a-continue');
  await shows('a-easier');
  expect(writes).toEqual([]);
  await fireEvent(within(screen.getByTestId('a-easier')).getByRole('switch'), 'valueChange', true);
  goesWrong('PATCH /v1/me/onboarding', 'reply lost');
  await tap('a-continue'); await tapNamed('Try again');
  await build();
  const savedFirst = await first.api.account();
  expect(savedFirst.profile.trainingBackground).toBe('returning');
  const patch = { route: 'PATCH /v1/me/onboarding', body: { expectedRevision: expect.any(Number), step: 'preferences', answers: { trainingBackground: 'returning' } } };
  expect(writes).toEqual([patch, patch,
    { route: 'PATCH /v1/me/onboarding', body: { expectedRevision: expect.any(Number), step: 'review',
      preferences: { trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'] } } },
    { route: 'POST /v1/me/onboarding/complete', body: { expectedRevision: expect.any(Number) } },
    { route: firstPlan, body: { profileRevision: savedFirst.profile.revision, preferencesRevision: savedFirst.preferences.revision, workouts: 'rotation-v1' } }]);
  const plans = (await first.api.plans()).items;
  const targets = (week: Plan[]) => week.map(plan => [plan.name, plan.items.map(item => item.setTarget)]).sort();
  expect(targets(plans)).toEqual([['Full body A', [2, 2, 2, 2, 2]], ['Full body B', [2, 2, 2, 2, 1, 1]]]);
  await cleanup();
  const second = await setupAccount(secondEmail, 30);
  const local = createBaselineStore();
  expect(await local.load(second.accountId)).toBeNull();
  expect((await local.load(first.accountId))?.notes?.steps['sit-stand']).toMatchObject({
    amount: 1, sensation: ['shaky'], effortAt: ['front_thighs'], effort: 'hard', pain: 'none', painAreas: [],
  });
  expect((await second.api.plans()).items).toEqual([]);
  await tap('a-skip'); await build();
  const other = (await second.api.plans()).items;
  expect(other.every(plan => plans.every(saved => saved.id !== plan.id))).toBe(true);
  expect(targets(other)).toEqual([['Full body A', [2, 2, 2, 2, 2]], ['Full body B', [2, 2, 2, 2, 1, 1]], ['Full body C', [2, 2, 2, 2, 1, 1]]]);
  expect((await first.api.plans()).items).toEqual(plans);
  expect((await second.api.account()).profile.trainingBackground).toBe('regular');
  for (const [method, path] of [['PATCH', '/v1/me/onboarding'], ['POST', '/v1/plans/first']] as const) {
    expect((await call(method, path, { 'content-type': 'application/json' }, '{}')).status).toBe(401);
  }
}, 60_000);

test('a stop survives restart and a second close during follow-up, then only the confirmed injury reaches intake', async () => {
  const { api } = await setupAccount(email, 30, serializeInjury({ ...EMPTY_INJURY, note: 'Prior answer', worsening: 'no' }));
  await tap('a-continue'); await tap('a-unwell'); await tap('a-warning-worsening');
  await restart(); await shows('a-stopped'); await tap('a-continue'); await shows('screen-onboarding-injury');
  await restart(); await shows('a-stopped'); await tap('a-continue'); await shows('screen-onboarding-injury');
  expect(writes).toEqual([]);
  await tap('a-continue'); await shows('screen-onboarding-injury-check'); await tap('a-check-yes'); await tap('a-continue');
  await shows('screen-onboarding-injury-pause'); await tap('a-continue'); await shows('screen-onboarding-coach'); await tap('a-continue');
  await build();
  expect(JSON.parse((await api.account()).profile.injuryHistory)).toEqual({ format: 'form.injury.v1', areas: ['other'], note: 'Prior answer', worsening: 'yes' });
  expect(JSON.stringify(writes)).not.toMatch(/warnings|baseline|steps|effort|sensation|painAreas/);
  expect((await api.plans()).items).toEqual([]);
  expect(words().join(' ')).toContain('No plan was created.');
}, 60_000);

test('a pending first plan still waits for local pain reported before another device finished setup', async () => {
  const { api } = await setupAccount(email, 30);
  await tap('a-continue'); await tap('a-begin'); await tap('a-stop'); await tap('a-pain-new'); await tap('a-pain-at-knee');
  await cleanup();
  const draft = (await api.account()).onboarding;
  await api.completeOnboarding(draft, 'synthetic-other-device');
  const completed = await api.account();
  expect(completed.firstPlanPending).toBe(true);
  writes.length = 0;
  await openApp(); await shows('a-pain-stop');
  await tap('a-continue'); await shows('screen-onboarding-injury'); await tap('a-continue');
  await shows('screen-onboarding-injury-check'); await tap('a-check-yes');
  expect(writes).toEqual([]);
  goesWrong('PATCH /v1/me/profile', 'reply lost');
  await tap('a-continue'); await tapNamed('Try again'); await shows('screen-onboarding-injury-pause');
  const confirmed = await api.account();
  const injuryHistory = serializeInjury({ ...EMPTY_INJURY, areas: ['knee'], worsening: 'yes' });
  const patch = { route: 'PATCH /v1/me/profile', body: { injuryHistory, expectedRevision: completed.profile.revision } };
  expect(writes).toEqual([patch, patch]);
  expect(confirmed.profile.injuryHistory).toBe(injuryHistory);
  expect(confirmed.onboarding).toEqual(completed.onboarding);
  await tap('a-continue'); await build();
  expect(writes.at(-1)).toEqual({ route: firstPlan, body: { profileRevision: confirmed.profile.revision, preferencesRevision: confirmed.preferences.revision, workouts: 'rotation-v1' } });
  expect((await api.plans()).items).toEqual([]);
}, 60_000);

test('a missing or underage answer bars both the check and the starter', async () => {
  for (const [address, age] of [[email, null], [secondEmail, 17]] as const) {
    const young = await setupAccount(address, age);
    await shows('a-adults-only'); expect(screen.queryByText('Start the check')).toBeNull();
    await tap('a-skip'); await build();
    expect((await young.api.plans()).items).toEqual([]);
    expect(words().join(' ')).toContain('age of 18');
    await cleanup();
  }
}, 60_000);

test('skipping any number of parts never clears a skipped injury answer', async () => {
  const skipped = await setupAccount(email, 30, '');
  await tap('a-continue'); for (let i = 0; i < 4; i++) await tap('a-skip');
  await shows('screen-baseline-review'); await tap('a-continue'); await build();
  expect((await skipped.api.account()).profile.injuryHistory).toBe('');
  expect((await skipped.api.plans()).items).toEqual([]);
  expect(words().join(' ')).toContain('skipped the question about injuries');
}, 60_000);

test('hard effort and an uneven count alone leave the same starter as skipping the whole check', async () => {
  const first = await setupAccount(email, 30);
  await tap('a-continue'); await tap('a-begin'); await tap('a-add-one'); await tap('a-stop');
  await tap('a-effort-too_hard'); await tap('a-felt-shaky'); await tap('a-stop-tired'); await tap('a-continue');
  for (let i = 0; i < 3; i++) await tap('a-skip');
  await shows('a-easier'); await tap('a-continue'); await build();
  const reported = (await first.api.plans()).items;
  expect(reported).toHaveLength(3);
  expect((await first.api.account()).profile.trainingBackground).toBe('regular');
  await cleanup();
  const second = await setupAccount(secondEmail, 30);
  await tap('a-skip'); await build();
  const byWorkout = (plans: Plan[]) => plans.map(plan => [plan.name, plan.items]).sort();
  expect(byWorkout((await second.api.plans()).items)).toEqual(byWorkout(reported));
}, 60_000);
