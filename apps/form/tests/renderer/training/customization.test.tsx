import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AppState, StyleSheet, type AppStateStatus } from 'react-native';
import { act, cleanup, render, screen } from '@testing-library/react-native';
import type { AppMode, Exercise, Schedule, StoredPlan } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import type { NavigationItem, UiCustomizationConfig } from '../../../src/api/uiCustomization';
import { decodeTrends } from '../../../src/api/trainingCodec';
import { trendExercises, trendsAnswer } from '../../../src/features/progress/fixtures';
import { civilToday, deviceZone, periodStart } from '../../../src/features/progress/model';
import { defaultUiConfig } from '../../../src/features/shared/customization/defaults';
import { UiCustomizationProvider, useUiCustomization } from '../../../src/features/shared/customization/provider';
import { contrast, resolveTheme } from '../../../src/features/shared/customization/resolver';
import { themePresets } from '../../../src/features/shared/customization/tokens';
import { PaperFigure } from '../../../src/features/shared/illustration';
import { HiddenScreens } from '../../../src/features/shared/screenFocus';
import { FoundationProvider } from '../../../src/features/shared/foundation';
import { t } from '../../../src/features/shared/tokens';
import { ChoiceRow, Txt } from '../../../src/features/shared/ui';
import { FormAccountApp } from '../../../src/features/shell/FormAccountApp';
import { WorkoutSchedule } from '../../../src/features/training/Schedule';
import { TrainingSlot } from '../../../src/features/training/TrainingSlot';
import { ready } from '../../../src/features/training/model';
import { pendingSetStore } from '../../../src/features/training/pendingSets';
import { ReportBlock } from '../../../src/features/training/ReportBlock';
import { TabBar } from '../../../src/variants/a/frame';
import { account, plan, press, savedSet, server, settle, tab, tap, workout } from '../support/trainingHome';

const { v2 } = require('../../../../../services/api/tests/fixtures/ui-customization-v2.json') as {
  v2: Extract<UiCustomizationConfig, { schema: 'form.ui-customization/v2' }>;
};

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  isAvailableAsync: async () => true,
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
}));
afterEach(async () => { await cleanup(); mockDevice.clear(); jest.restoreAllMocks(); });

const item = (destination: NavigationItem['destination'], label: string | null = null): NavigationItem =>
  ({ destination, label, icon: null });
const labels = () => screen.getAllByRole('tab').map(node => node.props.accessibilityLabel);
const styleOf = (node: { props: Record<string, unknown> }) => StyleSheet.flatten(node.props.style as object) as Record<string, unknown>;
const current = () => true;
const saved = (config: UiCustomizationConfig, revision = 1) =>
  ({ revision, config, derived: false, updatedAt: '2026-09-19T12:00:00Z' } as const);
const derived = (config: UiCustomizationConfig) => ({ revision: 0, config, derived: true, updatedAt: null } as const);

test('Calendar keeps distinct sessions of a starter workout on the same day', async () => {
  const errors = jest.spyOn(console, 'error');
  const resources = { schedule: async (from: string) => {
    const row = { date: from, planId: 'weekly-a', planName: 'Full body A' };
    return { revision: 2, derived: false, today: from, zone: 'UTC', template: [], changes: [],
      days: [{ ...row, status: 'done' as const }, { ...row, status: 'planned' as const }] };
  } };
  await render(<FoundationProvider reduceMotion>
    <WorkoutSchedule resources={resources} settings={{ viewMode: 'list', listDays: 7 }} onPlans={() => {}} />
  </FoundationProvider>);
  await settle();
  expect(screen.getAllByText('Full body A')).toHaveLength(2);
  expect(screen.getByText('done')).toBeTruthy();
  expect(screen.getByText('planned')).toBeTruthy();
  expect(errors.mock.calls.filter(args => /same key/.test(String(args[0])))).toEqual([]);
});

test('gallery and uncustomized usage keep the original five labels, bar height and targets', async () => {
  const select = jest.fn();
  await render(<TabBar current="today" bottomInset={8} onSelect={select} />);
  expect(labels()).toEqual(['Today', 'Plan', 'Workout', 'Coach', 'Progress']);
  expect(styleOf(screen.getByTestId('a-tabbar')).height).toBe(t.layout.frame.tabHeight + 8);
  await tab('Plan');
  expect(select).toHaveBeenCalledWith('plan');
});

test('two and three tabs preserve selection, order, custom labels and icons', async () => {
  const select = jest.fn();
  const items: NavigationItem[] = [{ ...item('home', 'My day'), icon: 'sun' }, item('reports')];
  const view = await render(<TabBar current="progress" bottomInset={0} items={items} onSelect={select} />);
  expect(labels()).toEqual(['My day', 'Progress']);
  expect(screen.getByRole('tab', { selected: true }).props.accessibilityLabel).toBe('Progress');
  await tab('My day');
  expect(select).toHaveBeenCalledWith('today');
  await view.rerender(<TabBar current="today" bottomInset={0} items={[...items, item('coach')]} onSelect={select} />);
  expect(labels()).toEqual(['My day', 'Progress', 'Coach']);
  await tab('Coach');
  expect(select).toHaveBeenLastCalledWith('coach');
});

function currentTrends(bucket: 'week' | 'month') {
  const answer = trendsAnswer({ bucket });
  answer.zone = deviceZone()!;
  answer.today = civilToday(answer.zone, new Date());
  answer.series.items.at(-1)!.start = periodStart(bucket, answer.today);
  return answer;
}

const exercise: Exercise = {
  id: 'row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {},
  requiredConstraints: [{ id: 'range', text: 'Comfortable range', required: true }],
  cues: [{ id: 'steady', text: 'Steady tempo', required: false }, { id: 'brace', text: 'Brace first', required: false }],
};

const cues: FormResources['cues'] = async exerciseId => ({
  exerciseId, revision: 1, requiredConstraints: exercise.requiredConstraints, availableCues: exercise.cues,
  kept: ['steady', 'brace'], order: ['steady', 'brace'], primary: ['brace'], rejected: [], replacementRequested: [],
});

async function open(config: UiCustomizationConfig | null, storedPlans: StoredPlan[] = [plan], appMode: AppMode = 'basic',
  catalog = [exercise], backend = server(), readWeek?: () => Promise<Schedule>) {
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, backend.fetcher);
  const resources = new FormResources(api);
  resources.cues = cues;
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => undefined);
  resources.trends = async args => currentTrends(args.bucket === 'month' ? 'month' : 'week');
  const schedule = jest.fn<FormResources['schedule']>(async from => ({
    revision: 0, derived: true, zone: 'UTC', today: from, template: [], changes: [],
    days: [{ date: from, planId: plan.id, planName: 'Scheduled session', status: 'planned' }],
  }));
  resources.schedule = schedule;
  let next = config ? saved(config) : derived(defaultUiConfig(appMode));
  resources.uiCustomization = async () => next;
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const change = listener as (state: AppStateStatus) => void;
    if (event === 'change') listeners.add(change);
    return { remove() { listeners.delete(change); } } as ReturnType<typeof AppState.addEventListener>;
  });
  const openWeek = jest.fn();
  if (readWeek) resources.sessionRequest = () => ({ isCurrent: current, request: readWeek });
  const actions = { openSettings: jest.fn(), openPlans: jest.fn(), openCuesIndex: jest.fn(), openCalendar: jest.fn() };
  const app = (exercises: Exercise[], hidden = false) => <FoundationProvider reduceMotion><HiddenScreens hidden={hidden}>
    <UiCustomizationProvider scopeKey="session" resources={resources} isCurrentSession={current} appMode={appMode}>
      <TrainingSlot account={account} resources={resources} appMode={appMode} sessionGeneration="session" isCurrentSession={current}
        openWeek={readWeek ? openWeek : undefined} plans={readWeek ? [plan, second] : [plan]} storedPlans={storedPlans} activePlan={plan} exercises={exercises} entitlements={null} openAccount={() => undefined}
        openPlan={() => undefined} openCues={() => undefined} savedFirstPlanDestination={() => null} reload={async () => undefined} {...actions} />
    </UiCustomizationProvider>
  </HiddenScreens></FoundationProvider>;
  const view = await render(app(catalog));
  await settle();
  return { ...actions, openWeek, cover: (hidden: boolean) => view.rerender(app(catalog, hidden)), backend, resources, schedule, updateCatalog: (items: Exercise[]) => view.rerender(app(items)), refresh: async (config: UiCustomizationConfig) => {
    next = saved(config, next.revision + 1);
    await act(async () => { for (const listener of listeners) listener('active'); });
    await settle();
  } };
}

test.each(['default', 'enabled'])('workout shows starred cues and required constraints with cues %s', async setting => {
  await open(setting === 'default' ? null : defaultUiConfig('advanced'), [plan], 'advanced');
  await press('Resume workout');
  expect(screen.getByText('Comfortable range')).toBeTruthy();
  expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Brace first');
  expect(screen.getByText('Steady tempo')).toBeTruthy();
});

test.each(['basic', 'advanced'] as const)('%s workout keeps required constraints after syncing Show cues off', async mode => {
  const { refresh } = await open(defaultUiConfig(mode), [plan], mode);
  const updated = defaultUiConfig(mode);
  updated.workouts.session.showCues = false;
  await refresh(updated);
  await press('Resume workout');
  expect(screen.getByText('Comfortable range')).toBeTruthy();
  expect(screen.queryByText('Brace first')).toBeNull();
  expect(screen.queryByTestId('a-workout-cues')).toBeNull();
  expect(screen.queryByText('Other cues')).toBeNull();
  expect(screen.queryByText('Steady tempo')).toBeNull();
});

const unavailable = 'Current safety constraints are unavailable for this movement.';
for (const mode of ['basic', 'advanced'] as const) {
  test.each([true, false])(`${mode} keeps late constraints and the newer Plans retry warning with Show cues %s`, async showCues => {
    const config = defaultUiConfig(mode);
    config.workouts.session.showCues = showCues;
    const backend = server(), baseURL = 'https://form.renderer.invalid';
    const api = new FormTransport(baseURL, {
      async load() { return JSON.stringify({ version: 1, baseURL, token: 'synthetic' }); }, async save() {}, async clear() {},
    }, async (url, init) => {
      const json = (value: unknown) => {
        const text = JSON.stringify(value), response = new Response(text);
        response.json = async () => JSON.parse(text);
        return response;
      };
      switch (new URL(String(url)).pathname) {
        case '/v1/me': return json({ ...account, preferences: { ...account.preferences, appMode: mode } });
        case '/v1/entitlements': return json({ accountId: account.accountId, grants: [], active: [] });
        case '/v1/me/settings': return json({ accountId: account.accountId });
        case '/v1/capabilities': return json({});
        case '/v1/plans': return json({ items: [plan] });
        default: return backend.fetcher(url, init);
      }
    });
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const late = { ...exercise, requiredConstraints: [{ id: 'pause', text: 'Pause at the top', required: true }] };
    const exercises = jest.fn<FormResources['exercises']>()
      .mockResolvedValueOnce({ items: [exercise] })
      .mockRejectedValueOnce(new Error('Refresh failed'))
      .mockImplementationOnce(async () => { await held; return { items: [late] }; })
      .mockRejectedValueOnce(new Error('Newer retry failed'));
    const resources = new FormResources(api), bind = resources.boundTo.bind(resources);
    resources.boundTo = current => Object.assign(bind(current), {
      sourceTraining: async () => createSourceTrainingResources(api.request.bind(api), () => undefined),
      uiCustomization: async () => saved(config), exercises, cues,
    });
    let reload!: () => Promise<void>;
    await render(<FoundationProvider reduceMotion>
      <FormAccountApp appMode={mode} resources={resources} renderSettings={() => null}
        renderHome={ctx => { reload = ctx.reload; return <TrainingSlot {...ctx} />; }} />
    </FoundationProvider>);
    await settle();
    await act(async () => { await reload(); });
    await tab('Plan');
    await press('Try again');
    await press('Try again');
    expect(exercises).toHaveBeenCalledTimes(4);
    await tap('a-back');
    await press('Resume workout');
    expect(screen.getByText(unavailable)).toBeVisible();
    expect(screen.queryByText('Pause at the top')).toBeNull();
    expect(!!screen.queryByText('Brace first')).toBe(showCues);
    await act(async () => { release(); });
    await settle();
    expect(screen.getByText(unavailable)).toBeVisible();
    expect(screen.getByText('Comfortable range')).toBeVisible();
    expect(screen.getByText('Pause at the top')).toBeVisible();
  });

  test.each([true, false])(`${mode} warns through set confirmation without a catalog entry when Show cues is %s`, async showCues => {
    const config = defaultUiConfig(mode);
    config.workouts.session.showCues = showCues;
    const { backend, updateCatalog } = await open(config, [plan], mode, []);
    await press('Resume workout');
    expect(screen.getByText(unavailable)).toBeVisible();
    expect(!!screen.queryByText('Brace first')).toBe(showCues);
    expect(!!screen.queryByText('Steady tempo')).toBe(showCues && mode === 'advanced');
    expect(screen.getByText('Comfortable range')).toBeVisible();
    await press('Confirm set');
    expect(backend.open.sets).toHaveLength(2);
    expect(screen.getByText(unavailable)).toBeVisible();
    await updateCatalog([exercise]);
    expect(screen.queryByText(unavailable)).toBeNull();
    expect(screen.getByText('Comfortable range')).toBeVisible();
  });
}

test('a partial catalog keeps known constraints until a loaded movement reports none', async () => {
  const config = defaultUiConfig('basic');
  config.workouts.session.showCues = false;
  const { updateCatalog } = await open(config);
  await press('Resume workout');
  await updateCatalog([{ ...exercise, id: 'press' }]);
  expect(screen.getByText(unavailable)).toBeVisible();
  expect(screen.getByText('Comfortable range')).toBeVisible();
  await updateCatalog([{ ...exercise, requiredConstraints: [] }]);
  expect(screen.queryByText(unavailable)).toBeNull();
  expect(screen.queryByTestId('a-workout-required')).toBeNull();
});

test('six flexible tabs send actions to the existing shell and leave the previous screen selected', async () => {
  const config = defaultUiConfig('basic');
  config.navigation.items = [item('home'), item('reports', 'Milestones'), item('plans'), item('profile'), item('calendar'), item('exercises')];
  const { openSettings, openPlans, openCuesIndex, openCalendar } = await open(config);
  expect(labels()).toEqual(['Today', 'Milestones', 'Plan', 'You', 'Calendar', 'Exercises']);
  const long = screen.getByRole('tab', { name: 'Milestones' });
  expect(styleOf(long)).toMatchObject({ height: 'auto', minWidth: t.layout.frame.minimumTarget });
  expect(screen.getByText('Milestones').props.numberOfLines).toBeUndefined();
  await tab('Milestones');
  expect(screen.getByTestId('screen-stats')).toBeTruthy();
  await tab('Plan'); await tab('You'); await tab('Calendar'); await tab('Exercises');
  for (const action of [openSettings, openPlans, openCalendar, openCuesIndex]) expect(action).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('tab', { selected: true }).props.accessibilityLabel).toBe('Milestones');
});

test('ordered Home hides the card, keeps a pinned Resume action, and holds foreground changes until workout completion', async () => {
  const config = defaultUiConfig('basic');
  config.navigation.items = [item('home'), item('reports')];
  config.home.blocks = [
    { id: 'talk', type: 'coach_prompt', hidden: false, settings: { style: 'compact' } },
    { id: 'hello', type: 'greeting', hidden: false, settings: { showIllustration: false } },
    { ...config.home.blocks[1]!, hidden: true },
  ];
  config.theme = { ...config.theme, colors: { ...config.theme.colors, surface: '#fffafc' }, preset: 'grape', corners: 'sharp', fontScale: 'large' };
  const { refresh } = await open(config);
  const text = screen.getAllByText(/Ask Coach|Hello, Sam/).map(n => n.props.children);
  expect(text).toEqual(['Ask Coach', 'Hello, Sam.']);
  expect(screen.queryByTestId('a-open-mat-art')).toBeNull();
  expect(screen.queryByTestId('a-today-primary')).toBeNull();
  expect(styleOf(screen.getByTestId('a-today-title'))).toMatchObject({ color: themePresets.grape.ink, fontSize: t.type.display.fontSize * 1.12 });
  const bar = screen.getByRole('tab', { name: 'Today' }).parent!;
  expect(bar.props.accessibilityRole).toBe('tablist');
  expect(styleOf(bar).backgroundColor).toBe('#fffafc');
  expect(screen.getByTestId('screen-today-footer')).toBeTruthy();
  await press('Ask Coach'); await press('Back to Today');
  await press('Workout in progress · Resume');
  expect(screen.getByTestId('a-workout-target')).toBeTruthy();
  await refresh(defaultUiConfig('basic'));
  expect(labels()).toEqual(['Today', 'Progress']);
  await press('Finish'); await tap('a-finish-confirm');
  expect(screen.getByText('Completed')).toBeTruthy();
  expect(labels()).toEqual(['Today', 'Plan', 'Workout', 'Coach', 'Progress']);
  expect(t.color.ink).toBe(themePresets.open_mat.ink);
});

test('Today returns to the local unsaved workout when a newer session takes over Resume and Workout is hidden', async () => {
  const config = defaultUiConfig('basic');
  config.navigation.items = [item('home'), item('coach')];
  const { backend } = await open(config);
  expect(labels()).toEqual(['Today', 'Coach']);
  await press('Resume workout');
  backend.failing = route => !route.startsWith('GET');
  await press('Confirm set');
  expect(screen.getByRole('button', { name: 'Try again, set 2' })).toBeTruthy();
  backend.add(workout('newer', 'Later session', { startedAt: '2026-01-02T13:00:00.000Z' }));
  await tab('Today');
  expect(screen.getByText('Later session')).toBeTruthy();
  await press('Return to open workout');
  expect(screen.getByText('Morning session')).toBeTruthy();
  backend.failing = () => false;
  await press('Try again, set 2');
  expect(backend.open.sets).toHaveLength(2);
});

test('source-unavailable Today keeps Settings and Plan reachable with only Today and Coach', async () => {
  const config = defaultUiConfig('basic');
  config.navigation.items = [item('home'), item('coach')];
  const { openSettings, openPlans, refresh } = await open(config, [plan, {
    ...plan, id: 'source', schema: 'form.source-prescription-plan/v1', items: [],
    origin: { kind: 'form-adaptation', id: 'synthetic-origin', revision: '1' },
    duration: { kind: 'estimated-range', minMinutes: 20, maxMinutes: 30 },
  }]);
  expect(labels()).toEqual(['Today', 'Coach']);
  expect(screen.getByText('Source training display is unavailable.')).toBeTruthy();
  await press('Settings');
  expect(openSettings).toHaveBeenCalledTimes(1);
  await press('Plan');
  expect(openPlans).toHaveBeenCalledTimes(1);
  await refresh(v2);
  await tab('My numbers');
  expect(screen.getByTestId('a-custom-title')).toHaveTextContent('My numbers');
  expect(screen.getByText('Ask Coach')).toBeVisible();
  await press('View plans');
  expect(openPlans).toHaveBeenCalledTimes(2);
  await press('View workout');
  expect(screen.getByText('Source training display is unavailable.')).toBeVisible();
});

test('a selected row keeps secondary text readable on the actual tinted surface', async () => {
  const config = defaultUiConfig('basic');
  config.theme.colors = { ...config.theme.colors, primary: '#000000', surface: '#e7e7e7' };
  await render(<UiCustomizationProvider scopeKey="session" resources={{ uiCustomization: async () => saved(config) }}
    isCurrentSession={current} appMode="basic">
    <ChoiceRow title="Row" detail="Selected movement" selected onPress={jest.fn()} />
  </UiCustomizationProvider>);
  await settle();
  const { color } = styleOf(screen.getByText('Selected movement'));
  const { backgroundColor } = styleOf(screen.getByRole('radio', { checked: true }));
  expect(contrast(String(color), String(backgroundColor))).toBeGreaterThanOrEqual(4.5);
});

test('opening two recent workouts from Today returns to Progress in one Back', async () => {
  const config = defaultUiConfig('basic');
  config.home.blocks = [{ id: 'recent', type: 'recent_workouts', hidden: false, settings: { count: 2 } }];
  await open(config);
  await tap('a-history-done');
  expect(screen.getByTestId('a-session-title')).toHaveTextContent('Evening session');
  await tab('Today');
  await tap('a-history-open');
  expect(screen.getByTestId('a-session-title')).toHaveTextContent('Morning session');
  await tap('a-back');
  expect(screen.queryByTestId('screen-session')).toBeNull();
  expect(screen.getByTestId('screen-stats')).toBeVisible();
});

async function openWithQueuedSet(config: UiCustomizationConfig, mode: AppMode, catalog = [exercise]) {
  const pending = pendingSetStore({ baseURL: 'https://form.renderer.invalid', accountId: account.accountId, sessionId: 'open' });
  const entry = { key: '00000000-0000-4000-8000-000000000001', kind: 'add',
    set: { occurrenceId: 'occ', status: 'confirmed', reps: 6, weightKg: 10 } } as const;
  await pending.save({ entries: [entry], finish: null, unreadable: [] });
  const backend = server();
  backend.failing = route => !route.startsWith('GET');
  return { pending, entry, ...await open(config, [plan], mode, catalog, backend) };
}

test('a restored workout keeps late required constraints when Show cues turns off with a queued set', async () => {
  const { pending, entry, resources, refresh } = await openWithQueuedSet(defaultUiConfig('advanced'), 'advanced', []);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const request = jest.spyOn(resources, 'cues').mockImplementation(async exerciseId => {
    await held;
    return { ...await cues(exerciseId), requiredConstraints: [{ id: 'range', text: 'Comfortable range.', required: true }] };
  });
  await press('Resume workout');
  expect(request).toHaveBeenCalledWith('row');
  expect(screen.getByText(unavailable)).toBeVisible();
  expect(screen.queryByTestId('a-workout-required')).toBeNull();
  expect(screen.getByRole('button', { name: 'Try again, set 2' })).toBeVisible();

  const updated = defaultUiConfig('advanced');
  updated.workouts.session.showCues = false;
  await refresh(updated);
  await act(async () => { release(); });
  await settle();
  expect(screen.getByText('Comfortable range.')).toBeVisible();
  expect(screen.getByText(unavailable)).toBeVisible();
  expect(screen.queryByText('Brace first')).toBeNull();
  expect(screen.queryByText('Steady tempo')).toBeNull();
  expect(screen.queryByTestId('a-workout-cues')).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
  expect((await pending.load()).entries).toEqual([entry]);
});

test('a cold start applies cue visibility but keeps the layout and queued set until the workout is idle', async () => {
  const config = defaultUiConfig('basic');
  config.navigation.items = [item('home'), item('coach')];
  config.workouts.session.showCues = false;
  const { pending, entry, backend, refresh } = await openWithQueuedSet(config, 'basic');
  expect(labels()).toHaveLength(5);
  await press('Resume workout');
  expect(labels()).toHaveLength(5);
  expect(screen.getByText('Comfortable range')).toBeVisible();
  expect(screen.queryByTestId('a-workout-cues')).toBeNull();
  expect((await pending.load()).entries).toEqual([entry]);
  await refresh({ ...config, workouts: defaultUiConfig('basic').workouts });
  expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Brace first');
  expect(labels()).toHaveLength(5);
  expect((await pending.load()).entries).toEqual([entry]);
  backend.failing = () => false;
  await press('Try again, set 2');
  expect(backend.open.sets).toHaveLength(2);
  expect(backend.open.sets[1]).toMatchObject({ id: entry.key, ...entry.set });
  expect((await pending.load()).entries).toEqual([]);
  expect(labels()).toHaveLength(5);
  await press('Finish'); await tap('a-finish-confirm');
  expect(labels()).toEqual(['Today', 'Coach']);
  await press('Back to Today');
  expect(screen.getByTestId('screen-today')).toBeTruthy();
});

test('a list uses its inclusive date window and Reports orders monthly metrics before totals and caps their count', async () => {
  const config = defaultUiConfig('basic');
  config.home.blocks = [{ id: 'list', type: 'workout', hidden: false, settings: { viewMode: 'list', listDays: 14 } }];
  config.reports.blocks = [
    { id: 'stats', type: 'report', hidden: false, settings: { range: 'monthly', viewMode: 'cards', reportTypes: ['confirmed_sets', 'repetitions'], maxReports: 1 } },
    config.reports.blocks[0]!,
  ];
  const { schedule } = await open(config);
  const [from, to] = schedule.mock.calls[0]!;
  expect(Date.parse(to) - Date.parse(from)).toBe(13 * 86400000);
  expect(screen.getByText('Scheduled session')).toBeTruthy();
  await tab('Progress');
  expect(screen.getAllByText(/This month|Confirmed sets ·|workout finished/).map(x => x.props.children))
    .toEqual(['This month', 'Confirmed sets · 90', 'workout finished']);
  expect(screen.queryByText(/^Repetitions ·/)).toBeNull();
  expect(screen.queryByText('Recent workouts')).toBeNull();
});

test('estimated strength labels the returned movement and the session cap, even with fewer samples', async () => {
  const trends = trendsAnswer({ exercise: 'supported-row' });
  await render(<ReportBlock settings={{ range: 'weekly', viewMode: 'cards',
    reportTypes: ['estimated_strength'], maxReports: 1 }}
    weeks={ready(trends)} data={{ months: { status: 'loading' }, loadUnit: 'kg', exercises: trendExercises,
      history: { status: 'loading' }, onLoadMore: jest.fn(), onRetry: jest.fn() }} />);
  expect(screen.getByText('Estimated strength · 38 kg')).toBeVisible();
  expect(screen.getByText('Supported row · Up to 12 most recent sessions')).toBeVisible();
});

test('a weekly report flags an incomplete personal record count when a newer record falls in the week', async () => {
  const answer = trendsAnswer();
  const trends = decodeTrends({ ...answer, records: { ...answer.records,
    items: [{ ...answer.records.items[0], kind: 'most-reps', date: answer.today }] } });
  await render(<ReportBlock settings={{ range: 'weekly', viewMode: 'compact', reportTypes: ['personal_records'], maxReports: 1 }}
    weeks={ready(trends)} data={{ months: { status: 'loading' }, loadUnit: 'kg', exercises: trendExercises,
      history: ready({ items: [], nextBefore: null }), onLoadMore: jest.fn(), onRetry: jest.fn() }} />);
  expect(screen.getByText('Personal records · Update the app to see the total')).toBeTruthy();
  expect(screen.queryByText('Personal records · 0')).toBeNull();
});

test('the 90-day window counts confirmed sets and completions on their own dates in the account zone', async () => {
  const trends = { ...trendsAnswer(), today: '2026-03-31', zone: 'America/New_York' };
  const items = [workout('done', 'Completed', {
    status: 'completed', completedAt: '2026-01-01T05:01:00Z',
    sets: [
      savedSet(1, { createdAt: '2026-01-01T04:59:00Z' }),
      savedSet(2, { createdAt: '2026-01-01T05:00:00Z' }),
    ],
  }), workout('open', 'Active', { sets: [
    savedSet(3, { createdAt: '2026-04-01T03:59:00Z' }),
    savedSet(4, { createdAt: '2026-04-01T04:00:00Z' }),
    savedSet(5, { status: 'draft' }),
  ] })];
  await render(<ReportBlock settings={{ range: '90d', viewMode: 'compact',
    reportTypes: ['workouts_completed', 'confirmed_sets', 'repetitions'], maxReports: 3 }}
    weeks={ready(trends)} data={{ months: { status: 'loading' }, loadUnit: 'kg', exercises: trendExercises,
      history: ready({ items, nextBefore: null }), onLoadMore: jest.fn(), onRetry: jest.fn() }} />);
  expect(screen.getByText('Workouts finished · 1')).toBeTruthy();
  expect(screen.getByText('Confirmed sets · 2')).toBeTruthy();
  expect(screen.getByText('Repetitions · 16')).toBeTruthy();
});

function BoundTabs() {
  return <TabBar current="today" bottomInset={0} items={useUiCustomization().config?.navigation.items} onSelect={() => undefined} />;
}
test('a new scope resets immediately while its first response is pending and revision zero ignores overridden values', async () => {
  const config = defaultUiConfig('basic');
  config.navigation.items = [item('home'), item('coach')];
  const request = jest.fn<FormResources['uiCustomization']>().mockResolvedValueOnce(saved(config));
  let finish = () => {};
  request.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve(derived(config)); }));
  const view = (scopeKey: string) => <UiCustomizationProvider scopeKey={scopeKey} resources={{ uiCustomization: request }}
    isCurrentSession={current} appMode="basic"><BoundTabs /></UiCustomizationProvider>;
  const mounted = await render(view('A'));
  await settle(); expect(labels()).toEqual(['Today', 'Coach']);
  await mounted.rerender(view('B'));
  expect(labels()).toHaveLength(5);
  finish(); await settle();
  expect(labels()).toHaveLength(5);
});

test('custom and History tabs resolve their labels and render ordered, visible report pieces with live typography', async () => {
  const { refresh } = await open(v2);
  expect(labels()).toEqual(['Today', 'History', 'My numbers', 'You', 'Workout', 'Progress']);
  expect(styleOf(screen.getByTestId('a-today-title')).fontFamily).toBe('SchibstedGrotesk_700Bold');
  await tab('My numbers');
  expect(screen.getByRole('tab', { selected: true }).props.accessibilityLabel).toBe('My numbers');
  expect(screen.getByTestId('a-custom-title')).toHaveTextContent('My numbers');
  expect(screen.queryByText(/^Confirmed sets ·/)).toBeNull();
  expect(screen.getAllByText(/^(Workouts finished|Repetitions|Volume|Estimated strength|Personal records|Movement balance|Current streak) ·/)
    .map(node => node.props.children.split(' · ')[0])).toEqual([
      'Workouts finished', 'Repetitions', 'Volume', 'Estimated strength', 'Personal records', 'Movement balance', 'Current streak',
    ]);
  expect(screen.getByText('Ask Coach')).toBeVisible();
  expect(screen.getByTestId('a-progress-trends')).toBeVisible();
  await tab('History');
  expect(screen.getByTestId('screen-history')).toBeVisible();
  expect(screen.getByRole('tab', { selected: true }).props.accessibilityLabel).toBe('History');
  await tab('Progress');
  expect(screen.getByTestId('screen-stats')).toBeVisible();
  expect(screen.getByText(/^Confirmed sets ·/)).toBeVisible();
  // Both the eight-metric group and the independent streak piece are visible.
  expect(screen.getAllByText(/^Current streak ·/)).toHaveLength(2);
  await tab('My numbers');
  await refresh(defaultUiConfig('basic'));
  expect(screen.getByTestId('screen-today')).toBeVisible();
  expect(styleOf(screen.getByTestId('a-today-title')).fontFamily).toBe('Bricolage700');
});

test('appearance selects registered figures, regular lettering and decorative fills without changing default tokens', async () => {
  const renderers = (['illustrated', 'anatomy'] as const).map(figure => ({ id: figure, figure, supports: () => true,
    Figure: () => <Txt>{figure}</Txt> }));
  const view = (config: UiCustomizationConfig) => <FoundationProvider renderers={renderers} reduceMotion>
    <UiCustomizationProvider scopeKey={config.appearance?.experience ?? 'default'} resources={{ uiCustomization: async () => saved(config) }}
      isCurrentSession={current} appMode="basic">
      <PaperFigure movement="stand" size={t.space.s32} />
      <ChoiceRow title="Selected" detail="Visible" selected onPress={jest.fn()} testID="choice" />
    </UiCustomizationProvider>
  </FoundationProvider>;
  const rendered = await render(view(v2));
  await settle();
  expect(styleOf(screen.getByText('anatomy', { includeHiddenElements: true })).fontFamily).toBe('SchibstedGrotesk_400Regular');
  const muted = styleOf(screen.getByTestId('choice')).backgroundColor;
  await rendered.rerender(view({ ...v2, appearance: { ...v2.appearance, experience: 'clinical' as const } }));
  await settle();
  const clinical = styleOf(screen.getByTestId('choice')).backgroundColor;
  expect(clinical).toBe(resolveTheme(v2.theme, 'clinical').selection);
  expect(muted).not.toBe(clinical);
  expect(clinical).not.toBe(v2.theme.colors.surface);
  await rendered.rerender(view(defaultUiConfig('basic')));
  await settle();
  expect(styleOf(screen.getByText('illustrated', { includeHiddenElements: true })).fontFamily).toBe('AtkinsonNext400');
});


const second = { ...plan, id: 'second', name: 'Second workout' };
const savedWeek = (): Schedule => ({ revision: 3, derived: false, zone: 'UTC', today: '2027-03-03', template: [], changes: [],
  days: [
    { date: '2027-03-03', planId: plan.id, planName: plan.name, sessionId: 'a:skipped', status: 'skipped' },
    { date: '2027-03-03', planId: second.id, planName: second.name, sessionId: 'a:second', status: 'planned' },
    { date: '2027-03-05', planId: plan.id, planName: plan.name, sessionId: 'a:first', status: 'planned' },
  ] });
const finishedBackend = () => {
  const api = server();
  api.other({ status: 'completed', completedAt: '2026-01-02T12:30:00.000Z' });
  return api;
};

test('Today opens Move with the dated session, then reads both sides of a swap on return', async () => {
  const week = savedWeek();
  const view = await open(null, [plan, second], 'basic', [exercise], finishedBackend(), async () => week);
  expect(screen.getByRole('button', { name: 'Move Second workout from Wed, Mar 3' })).toBeTruthy();
  await tap('a-today-move');
  expect(view.openWeek).toHaveBeenCalledWith({ revision: 3, sessionId: 'a:second', date: week.today, planId: second.id });
  await view.cover(true);
  week.revision++;
  week.days[1].date = '2027-03-05';
  week.days[2].date = week.today;
  week.days.reverse();
  await view.cover(false);
  await settle();
  await tap('a-today-move');
  expect(view.openWeek).toHaveBeenLastCalledWith({ revision: 4, sessionId: 'a:first', date: week.today, planId: plan.id });
  await tap('a-today-primary');
  expect(screen.getByTestId(`a-start-plan-${plan.id}`)).toBeChecked();
});

test('Today shows a future day, keeps a failed refresh separate and retries an empty week without guessing a plan', async () => {
  const week = savedWeek();
  week.days[1].status = 'done';
  let failed = false;
  const view = await open(null, [plan, second], 'basic', [exercise], finishedBackend(), async () => {
    if (failed) throw new Error('offline');
    return week;
  });
  expect(screen.getByText('Next · Fri, Mar 5')).toBeTruthy();
  await view.cover(true);
  failed = true;
  await view.cover(false);
  await settle();
  expect(screen.queryByTestId('a-today-move')).toBeNull();
  expect(screen.getByText('Couldn’t load your week.')).toBeTruthy();
  failed = false;
  week.days = [];
  await press('Try again');
  expect(screen.getByText('No upcoming workouts scheduled.')).toBeTruthy();
  await tap('a-today-week');
  expect(view.openWeek).toHaveBeenCalled();
});

test('an active workout keeps Resume and never offers a direct Move', async () => {
  await open(null, [plan, second], 'basic', [exercise], server(), async () => savedWeek());
  expect(screen.getByText('Resume workout')).toBeTruthy();
  expect(screen.queryByTestId('a-today-move')).toBeNull();
});

test.each([
  ['today', '2027-03-03', '2027-03-04'],
  ['tomorrow', '2027-03-04', '2027-03-05'],
])('after Undo of a move from %s, Today looks and acts exactly as it did before', async (_when, date, toDate) => {
  const row = { planId: plan.id, planName: plan.name, sessionId: `t:${date}:${plan.id}`, status: 'planned' as const };
  const suggested: Schedule = { ...savedWeek(), derived: true, revision: 1_000_000_007, days: [{ ...row, date }] };
  let week = suggested;
  const view = await open(null, [plan, second], 'basic', [exercise], finishedBackend(), async () => week);
  const show = async (next: Schedule) => { await view.cover(true); week = next; await view.cover(false); await settle(); };
  const before = JSON.stringify(screen.toJSON());
  expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();

  await show({ ...suggested, derived: false, revision: 1, days: [{ ...row, date: toDate, movedFrom: date }] });
  expect(screen.getByRole('button', { name: 'View workout' })).toBeTruthy();
  // The server calls the week suggested again once its only change is undone, and keeps the stored revision.
  await show({ ...suggested, revision: 2 });
  expect(JSON.stringify(screen.toJSON())).toBe(before);
  await tap('a-today-move');
  expect(view.openWeek).toHaveBeenLastCalledWith({ revision: 2, sessionId: row.sessionId, date, planId: plan.id });
  await press('Start');
  expect(screen.getByTestId(`a-start-plan-${plan.id}`)).toBeChecked();
});
