import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AppState } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FormResources } from '../../../src/api/resources';
import { FormTransport } from '../../../src/api/transport';
import { validateManualCommandConfirmation } from '../../../src/body/manualCommandConfirmation';
import { validateManualRetentionCommandConfirmation } from '../../../src/body/manualRetentionConfirmation';
import * as contract from '../../../src/body/manualRetentionContract';
import { createCommandCustody } from '../../../src/integration/commandCustody';
import { trendsAnswer } from '../../../src/features/progress/fixtures';
import { TrendsScreen } from '../../../src/features/progress/TrendsScreen';
import { useTrends } from '../../../src/features/progress/useTrends';
import { FoundationProvider } from '../../../src/features/shared/foundation';
import { account } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); jest.useRealTimers(); });

async function mount(unit: 'kg' | 'lb', enabled = true) {
  jest.useFakeTimers({ now: new Date('2026-12-25T12:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout', 'clearTimeout'] });
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} });
  const resources = new FormResources(api);
  resources.trends = async () => ({ ...trendsAnswer({ kind: 'none' }), zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const manual = { status: 'available', scope: 'manual_only', provenance: 'manual_reported' };
  const statement = contract.MANUAL_RETENTION_STATEMENT_BINDING;
  const caps = { schema: 'form.body-capabilities/v1', progress: manual, retainedMeasurements: manual, bodyDeletion: manual,
    operations: { list_progress: manual, save_manual_measurement: manual, delete_assessment: manual },
    manualRetention: { schema: contract.MANUAL_RETENTION_CAPABILITY_SCHEMA, protocol: contract.MANUAL_RETENTION_PROTOCOL,
      status: 'available', grant: 'available', revoke: 'available', current: 'available', statement } };
  const state = { lost: false, keys: [] as string[], grant: '', paths: [] as string[] };
  const rows = new Map<string, { measuredOn: string; [field: string]: unknown }>();
  api.request = async <T,>(path: string, method = 'GET', body?: unknown, key?: string, attempt?: Parameters<typeof api.request>[4]) => {
    state.paths.push(path);
    if (path === '/v1/body/capabilities') return (enabled ? caps : {}) as T;
    if (path === '/v1/body/manual-retention') {
      const { decisionId } = body as { decisionId: string };
      state.grant = decisionId;
      return { schema: contract.MANUAL_RETENTION_COMMAND_RESULT_SCHEMA, receipt: { operation: 'grant', decisionId, outcome: 'granted', decisionRevision: 1 },
        current: { decisionId, state: 'granted', revision: 1, statement } } as T;
    }
    if (path !== '/v1/body/measurements') throw Error('Unexpected request');
    if (method === 'GET') return { items: [{ kind: 'waist', id: 'other', unit: 'cm', originalUnit: 'cm', value: 67,
      measuredOn: '2026-12-25', provenance: 'manual_reported', note: null }, ...Array.from(rows.values()).sort((a, b) => a.measuredOn.localeCompare(b.measuredOn))] } as T;
    attempt?.assertCurrent();
    if (!state.grant || attempt?.manualRetention?.decisionId !== state.grant || !key) throw Error('Missing grant or key');
    state.keys.push(key);
    const input = body as { value: number; unit: string; measuredOn: string; replacesWeight?: string };
    if (input.replacesWeight) rows.delete(input.replacesWeight);
    rows.set(key, { id: key, value: input.value * (input.unit === 'lb' ? 0.45359237 : 1), kind: 'weight', unit: 'kg',
      measuredOn: input.measuredOn, originalUnit: input.unit, provenance: 'manual_reported', note: null });
    if (state.lost) throw Error('Lost reply');
    return rows.get(key) as T;
  };
  const isCurrent = () => true;
  const commandOwner = createCommandCustody({ accountId: account.accountId, sessionGeneration: 'first', transport: api,
    isCurrentSession: isCurrent, validateConfirmation: (intent, value) => intent.operation === 'save_manual_measurement'
      || intent.operation === 'delete_assessment' ? validateManualCommandConfirmation(intent, value) : validateManualRetentionCommandConfirmation(intent, value) });
  function Page() {
    const view = useTrends({ resources, shown: 'trends', isCurrent, onUnauthenticated() {} });
    return <TrendsScreen view={view} appMode="basic" exercises={{}} loadUnit={unit} onBack={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}}
      measurements={{ account, resources, commandOwner, sessionGeneration: 'first', isCurrentSession: isCurrent }} />;
  }
  await render(<FoundationProvider reduceMotion><Page /></FoundationProvider>);
  expect(await screen.findByTestId('a-trends-empty')).toBeTruthy();
  expect(state.paths).toEqual([]);
  await fireEvent.press(screen.getByTestId('a-trends-body-weight'));
  return { state, rows };
}

const tap = async (id: string) => fireEvent.press(await screen.findByTestId(id));
const fill = async (id: string, value: string) => fireEvent.changeText(screen.getByTestId(id + '-input'), value);

test('a first private weight, a lost reply and a correction work before any workouts', async () => {
  const { state, rows } = await mount('lb');
  expect(await screen.findByText('No body weight entries in this period.')).toBeTruthy();
  await tap('a-weight-add');
  await fill('a-weight-entry', '165.25');
  await fill('a-weight-date', '2026-02-30');
  await tap('a-weight-save');
  expect(screen.getByText(/Use a valid date/)).toBeTruthy();
  expect(state.grant).toBe('');
  await fill('a-weight-date', '2026-12-01');
  state.lost = true;
  await tap('a-weight-save');
  state.lost = false;
  await fireEvent.press(await screen.findByText('Agree and retry'));
  expect(state.keys).toEqual([state.keys[0], state.keys[0]]);
  expect(await screen.findByText('165.25 lb')).toBeTruthy();
  await tap('a-weight-range-week');
  expect(screen.queryByTestId('a-weight-chart')).toBeNull();
  await tap('a-weight-range-year');
  await tap('a-weight-correct');
  await fill('a-weight-entry', '165.5');
  await tap('a-weight-save');
  await tap('a-weight-range-all');
  expect(await screen.findByText('165.5 lb')).toBeTruthy();
  expect(rows.size).toBe(1);
  expect(screen.queryByText(/best at the time/i)).toBeNull();
  expect(state.paths.every(path => path.startsWith('/v1/body/'))).toBe(true);
});

test('kg history can step back, correct only the date and keep both entries', async () => {
  const { rows } = await mount('kg');
  for (const [value, date] of [['70.25', '2026-12-02'], ['71', '2026-12-20']]) {
    await tap('a-weight-add');
    await fill('a-weight-entry', value);
    await fill('a-weight-date', date);
    await tap('a-weight-save');
  }
  expect(await screen.findByText('71 kg')).toBeTruthy();
  await fireEvent.press(screen.getByText('Previous'));
  expect(screen.getByText('70.25 kg')).toBeTruthy();
  await tap('a-weight-correct');
  await fill('a-weight-date', '2026-11-29');
  await tap('a-weight-save');
  expect(await screen.findByText(/Entry saved for Nov 29/)).toBeTruthy();
  await tap('a-weight-range-all');
  expect(rows.size).toBe(2);
  expect(screen.getByText(/Nov 29/)).toBeTruthy();
});

test('backgrounding discards an unsubmitted weight and closes the private view', async () => {
  const listeners = new Set<(state: string) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
    const handler = listener as (state: string) => void;
    if (event === 'change') listeners.add(handler);
    return { remove() { listeners.delete(handler); } } as never;
  });
  const { state } = await mount('kg');
  await tap('a-weight-add');
  await fill('a-weight-entry', '72.1');
  await act(async () => { for (const handler of [...listeners]) handler('background'); });
  expect(screen.queryByTestId('a-weight-save')).toBeNull();
  await tap('a-trends-body-weight');
  await tap('a-weight-add');
  expect(screen.getByTestId('a-weight-entry-input').props.value).toBe('');
  expect(state.grant).toBe('');
  expect(state.keys).toEqual([]);
});

test('an unavailable measurement service does not accept weight or request consent', async () => {
  const { state } = await mount('kg', false);
  expect(await screen.findByText(/doesn’t support saved measurements/)).toBeTruthy();
  expect(state.paths).toEqual(['/v1/body/capabilities']);
  expect(screen.queryByTestId('a-weight-add')).toBeNull();
});
