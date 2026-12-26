import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { FormRuntime } from '../../../src/FormRuntime';
import { FormResources } from '../../../src/api/resources';
import { createSourceTrainingResources } from '../../../src/api/sourceTrainingResources';
import { FormTransport } from '../../../src/api/transport';
import * as capture from '../../../src/body/qualifiedCapture';
import { TrainingSlot } from '../../../src/features/training/TrainingSlot';
import { deviceSecureItems } from '../../../src/features/onboarding/draft';
import { consent, next, scan, scanCamera, timedScan } from '../body/scanCamera';
import { account, plan, press, settle, tab, tap, workout } from '../support/trainingHome';

jest.mock('expo-crypto', () => ({
  randomUUID: () => require('node:crypto').randomUUID(),
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, value: string) => require('node:crypto').createHash(algorithm).update(value).digest('hex'),
}));
const mockDevice = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
  getItemAsync: async (key: string) => mockDevice.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockDevice.set(key, value); },
  deleteItemAsync: async (key: string) => { mockDevice.delete(key); },
}));

const origin = 'https://form.renderer.invalid';
const history = '/v1/history', active = '/v1/workout-sessions/active', latest = '/v1/body/scans/latest';
const title = 'Before your first workout';
const offered = () => screen.queryByText(title);
function json(value: unknown, status = 200) {
  // The training decoder requires plain objects from the caller's JS realm.
  const text = JSON.stringify(value);
  return Object.assign(new Response(text, { status }), { json: async () => JSON.parse(text) });
}
const size = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };

beforeEach(() => {
  // Keep the dynamic import out of Jest while exercising the real response decoders and account binding.
  jest.spyOn(FormResources.prototype, 'sourceTraining').mockImplementation(async function (this: FormResources) {
    const session = this.sessionRequest();
    return createSourceTrainingResources(session.request, () => { if (!session.isCurrent()) throw new Error('Expired'); });
  });
  const camera = scanCamera();
  jest.spyOn(capture, 'qualifiedCapture').mockReturnValue({
    Preview: camera.Preview, Live: camera.Live, savedHeight: async () => ({ heightCm: 180, unit: 'cm' }),
    port: {
      ...camera.port, availability: async () => ({ ready: true, reason: 'ready' }),
      permissionStatus: async () => ({ status: 'granted' }),
      permissionRetirement: operation => ({ operation, status: 'retired' }),
      requestPermission: async (_, requestId) => ({ requestId, status: 'granted' }),
      acquire: async ({ leaseId, requestId }) => ({ leaseId, requestId, operationId: 'operation' }),
      cancel: async ({ leaseId }) => ({ leaseId, status: 'released' }),
      isAnalysisCurrent: () => true,
      analyze: async (_, decision) => scan.pair(decision, { score: 0.8 }),
    },
  });
});
afterEach(async () => { await cleanup(); jest.useRealTimers(); mockDevice.clear(); Dimensions.set(size); });

function phone(id = account.accountId) {
  const calls: string[] = [];
  const replies = new Map<string, () => Response | Promise<Response>>();
  const me = { ...account, accountId: id };
  const first = workout('first', plan.name, { sets: [] });
  let saved: unknown = null;
  const api = new FormTransport(origin, {
    load: async () => JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic-session' }), save: async () => {}, clear: async () => {},
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    calls.push(path);
    const reply = replies.get(path);
    if (reply) return reply();
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 'synthetic', token: 'synthetic-session', userId: id,
        expiresAt: new Date(Date.now() + 3600000).toISOString() }, user: { id } });
      case '/v1/me': return json(me);
      case '/v1/me/settings': return json({ accountId: id, identity: { displayName: me.profile.name, email: null,
        signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null, emailVerified: true }, capabilities: {}, policies: {} });
      case '/v1/entitlements': return json({ accountId: id, grants: [], active: [] });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      case history: return json({ items: [], nextBefore: null });
      case active: return json({ session: null });
      case '/v1/stats': return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [],
        units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
      case '/v1/workout-sessions':
        replies.set(active, () => json({ session: first }));
        return json({ started: true, session: first }, 201);
      case latest: return json({ scan: saved });
      case '/v1/body/scans':
        saved = { ...JSON.parse(String(init?.body)), id: 'scan-1', createdAt: '2026-12-25T10:00:00.000Z' };
        return json(saved, 201);
      default: return json({ error: { code: 'not_found', message: 'Unavailable' } }, 404);
    }
  });
  const resources = new FormResources(api);
  const app = (enabled = true) => <FormRuntime key={id} resources={resources} guidedPhotos={enabled} reminders={null}
    renderHome={ctx => <TrainingSlot {...ctx} />} renderSettings={() => null} />;
  return { app, calls, replies, first, async open(enabled = true) {
    const view = await render(app(enabled));
    await settle();
    expect(screen.getByTestId('a-today-primary')).toBeTruthy();
    return view;
  } };
}

test('Today offers the scan above Create a plan, with labels and wrapping text at 320 pt', async () => {
  Dimensions.set({ ...size, window: { ...size.window, width: 320, fontScale: 2 } });
  await phone().open();
  expect(screen.getByRole('header', { name: title })).toBeTruthy();
  const scanLabel = screen.getByText('Start Body Scan');
  expect(scanLabel.props.numberOfLines).toBeUndefined();
  expect(StyleSheet.flatten(scanLabel.props.style)).toMatchObject({ flexShrink: 1, textAlign: 'center' });
  expect(screen.getByText('Take a Body Scan to estimate your arm span and leg length. It takes about a minute, and your photos are never saved.').props.numberOfLines).toBeUndefined();
  const labels = screen.getAllByRole('button').map(node => node.props.testID);
  expect(labels.indexOf('a-start-body-scan')).toBeGreaterThanOrEqual(0);
  expect(labels.indexOf('a-start-body-scan')).toBeLessThan(labels.indexOf('a-today-primary'));
  expect(screen.getByRole('button', { name: 'Not now' })).toBeEnabled();
  await press('Create a plan');
  expect(screen.getByTestId('screen-plans')).toBeTruthy();
});

test('the switch off leaves only manual Body and makes no scan requests', async () => {
  const f = phone(); await f.open(false);
  expect(offered()).toBeNull();
  await tap('a-entry-body');
  expect(screen.getByTestId('body-continue')).toBeTruthy();
  expect(screen.queryByTestId('body-guided-photos')).toBeNull();
  expect(f.calls).not.toContain(latest);
  expect(capture.qualifiedCapture).not.toHaveBeenCalled();
});

test.each([history, active, latest])('no offer before %s answers, or when the refresh fails', async path => {
  const f = phone();
  let answer!: (reply: Response) => void;
  f.replies.set(path, () => new Promise<Response>(resolve => { answer = resolve; }));
  await f.open();
  expect(f.calls).toContain(path);
  expect(offered()).toBeNull();
  answer(json(path === history ? { items: [], nextBefore: null } : path === active ? { session: null } : { scan: null }));
  await settle();
  expect(offered()).toBeTruthy();
  f.replies.set(path, () => json({ error: { code: 'unavailable', message: 'Unavailable' } }, 503));
  await tab('Today');
  expect(offered()).toBeNull();
});

test.each(['completed', 'active', 'unknown', 'incomplete history'])('no offer or scan read for %s workout state', async state => {
  const f = phone();
  if (state === 'completed') f.replies.set(history, () => json({ items: [{ ...f.first, status: 'completed', completedAt: f.first.startedAt }], nextBefore: null }));
  if (state === 'incomplete history') f.replies.set(history, () => json({ items: [], nextBefore: 'older' }));
  if (state === 'active') f.replies.set(active, () => json({ session: f.first }));
  if (state === 'unknown') f.replies.set(active, () => json({ error: { code: 'not_found', message: 'Old server' } }, 404));
  await f.open();
  expect(offered()).toBeNull();
  expect(f.calls).not.toContain(latest);
});

test('Not now survives a restart, keeps Body assessment, and belongs to just that account', async () => {
  const a = phone(); const view = await a.open();
  await press('Not now');
  expect(offered()).toBeNull();
  await tap('a-entry-body');
  expect(screen.getByTestId('body-guided-photos')).toBeTruthy();
  await view.unmount();
  const restart = await phone().open();
  expect(offered()).toBeNull();
  await restart.rerender(phone('account-2').app()); await settle();
  expect(offered()).toBeTruthy();
});

test('a late reply cannot insert the card after interaction or carry over to another account', async () => {
  const a = phone();
  let answer!: (reply: Response) => void;
  a.replies.set(latest, () => new Promise<Response>(resolve => { answer = resolve; }));
  const view = await a.open();
  await fireEvent(screen.getByTestId('screen-today'), 'touchStart');
  answer(json({ scan: null })); await settle();
  expect(offered()).toBeNull();
  await tab('Workout'); await tab('Today');
  expect(a.calls.filter(path => path === latest)).toHaveLength(2);
  const b = phone('account-2');
  b.replies.set(active, () => json({ session: b.first }));
  await view.rerender(b.app()); await settle();
  answer(json({ scan: null })); await settle();
  expect(screen.getByRole('button', { name: 'Resume workout' })).toBeTruthy();
  expect(offered()).toBeNull();
});

test('a locked keychain and a missing camera binding both leave the offer hidden', async () => {
  const read = jest.spyOn(deviceSecureItems, 'getItem').mockRejectedValue(new Error('Locked'));
  const f = phone(); await f.open();
  expect(offered()).toBeNull();
  read.mockRestore();
  jest.mocked(capture.qualifiedCapture).mockReturnValue(null);
  await tab('Today');
  expect(offered()).toBeNull();
  expect(f.calls).not.toContain(latest);
});

test.each(['Back to Today', 'Cancel'])('direct entry opens unchecked consent and %s returns to Today', async action => {
  await phone().open();
  await press('Start Body Scan');
  expect(screen.getByTestId('photo-consent')).toBeTruthy();
  expect(screen.getByTestId('photo-next')).toBeDisabled();
  expect(screen.queryByTestId('body-continue')).toBeNull();
  await press(action);
  expect(screen.getByTestId('a-today-primary')).toBeTruthy();
  expect(screen.queryByTestId('photo-consent')).toBeNull();
  await tap('a-entry-body');
  await tap('body-guided-photos');
  await press('Back to Body');
  expect(screen.getByTestId('body-continue')).toBeTruthy();
});

async function resultScreen() {
  const f = phone(); await f.open();
  await press('Start Body Scan');
  jest.useFakeTimers({ doNotFake: ['setImmediate'] });
  await consent(); await timedScan(); await next();
  return f;
}

test('a saved result removes the offer on returning to Today', async () => {
  const f = await resultScreen();
  await tap('scan-save');
  expect(f.calls).toContain('/v1/body/scans');
  await tap('scan-done');
  expect(screen.getByTestId('a-today-primary')).toBeTruthy();
  expect(offered()).toBeNull();
  await tap('a-entry-body');
  expect(screen.getByTestId('body-saved-scan')).toBeTruthy();
});

test('leaving a save in flight cannot redisplay an offer based on the previous empty scan list', async () => {
  const f = await resultScreen();
  let finish!: (reply: Response) => void;
  f.replies.set('/v1/body/scans', () => new Promise<Response>(resolve => { finish = resolve; }));
  await tap('scan-save');
  await press('Back to Today');
  expect(screen.getByTestId('a-today-primary')).toBeTruthy();
  expect(offered()).toBeNull();
  finish(json({ error: { code: 'unavailable', message: 'Unavailable' } }, 503)); await settle();
  expect(offered()).toBeTruthy();
});

test('Start remains available and the first workout removes the offer', async () => {
  const f = phone();
  f.replies.set('/v1/plans', () => json({ items: [plan] }));
  await f.open();
  expect(offered()).toBeTruthy();
  await tap('a-today-primary'); await tap('a-start');
  expect(f.calls).toContain('/v1/workout-sessions');
  await tab('Today');
  expect(screen.getByRole('button', { name: 'Resume workout' })).toBeTruthy();
  expect(offered()).toBeNull();
});
