import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { BugDiagnostics } from '../../src/api/bugIntake';
import { FormResources } from '../../src/api/resources';
import { FormTransport, type SessionStorage } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { BugReportRoute } from '../../src/features/bug-intake/BugReportScreen';

// Synthetic transport only: the real FormTransport and BugIntakeResources run against an injected fetcher.
const origin = 'https://form.renderer.invalid';
const R = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const at = '2026-12-09T12:00:00.000Z';
const DIAGNOSTICS: BugDiagnostics = { platform: 'ios', appVersion: '1.0.0', buildNumber: '1', screen: 'settings' };
// `Response.json()` builds its objects in Node's realm; the strict wire decoders only accept this realm's plain objects.
const json = (value: unknown, status = 200, headers: Record<string, string> = {}) => {
  const text = JSON.stringify(value);
  const response = new Response(text, { status, headers });
  Object.defineProperty(response, 'json', { value: async () => JSON.parse(text) });
  return response;
};

type Call = { method: string; path: string; raw: string | undefined; key: string | undefined };
async function makeServer() {
  const calls: Call[] = [];
  const plan = { submit: [] as ('ok' | 'unknown')[] };
  const storage: SessionStorage = { load: async () => null, save: async () => undefined, clear: async () => undefined };
  const api = new FormTransport(origin, storage, async (url, init) => {
    const parsed = new URL(String(url));
    if (parsed.pathname === '/api/auth/sign-in/email') return json({ user: { id: 'synthetic' } }, 200, { 'set-auth-token': 'synthetic-session' });
    const headers = new Headers(init?.headers);
    const call: Call = { method: String(init?.method ?? 'GET'), path: parsed.pathname, raw: typeof init?.body === 'string' ? init.body : undefined,
      key: headers.get('Idempotency-Key') ?? undefined };
    calls.push(call);
    if (call.method === 'POST' && call.path === '/v1/bug-reports') {
      if ((plan.submit.shift() ?? 'ok') === 'unknown') throw new Error('synthetic connection lost');
      const body: unknown = JSON.parse(call.raw ?? '{}');
      return json({ report: { ...(body as object), id: R, state: 'received', createdAt: at }, replayed: false, duplicate: false });
    }
    if (call.method === 'GET' && call.path === '/v1/bug-reports') return json({ reports: [] });
    return json({ error: { code: 'not_found', message: 'Synthetic not found' } }, 404);
  });
  await api.signIn('synthetic@example.invalid', 'synthetic-password');
  return { api, calls, plan, posts: () => calls.filter((call) => call.method === 'POST' && call.path === '/v1/bug-reports') };
}

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const settle = async () => { for (let i = 0; i < 4; i++) await flush(); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await settle(); };
const label = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string;

beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => { jest.restoreAllMocks(); });

describe.each([false, true])('Bug intake (reduceMotion %s)', (reduceMotion) => {
  async function mount() {
    const server = await makeServer();
    const close = jest.fn();
    let keys = 0;
    await render(
      <FoundationProvider reduceMotion={reduceMotion} scopeKey="fpl17-bug">
        <BugReportRoute resources={new FormResources(server.api)} sessionGeneration="generation-1" isCurrentSession={() => true}
          close={close} keyFactory={() => `bug-key-${++keys}`} diagnostics={DIAGNOSTICS} />
      </FoundationProvider>,
    );
    await settle();
    return { ...server, close };
  }
  async function fill(title: string, description: string) {
    await fireEvent.changeText(screen.getByTestId('bug-title-input'), title);
    await fireEvent.changeText(screen.getByTestId('bug-description'), description);
    await settle();
  }

  test('capture → review shows exactly the payload → send → receipt', async () => {
    const { posts } = await mount();
    expect(screen.getByTestId('bug-step-capture')).toBeTruthy();
    await fill('  Timer stops after a set ', 'The rest timer froze after my second set of squats.');

    // Technical details are off until opted in; turning them on previews exactly what would be added.
    expect(screen.queryByTestId('bug-diagnostics-preview')).toBeNull();
    await fireEvent(screen.getByLabelText('Include technical details'), 'valueChange', true);
    await settle();
    expect(label('bug-diagnostic-platform')).toBe('Platform: iOS');
    expect(label('bug-diagnostic-appVersion')).toBe('App version: 1.0.0');
    expect(label('bug-diagnostic-buildNumber')).toBe('Build: 1');
    expect(label('bug-diagnostic-screen')).toBe('Screen: Settings');

    await tap('bug-review');
    expect(screen.getByTestId('bug-step-review')).toBeTruthy();
    expect(label('bug-payload-title')).toBe('Summary: Timer stops after a set');
    expect(label('bug-payload-description')).toBe('Details: The rest timer froze after my second set of squats.');
    expect(label('bug-payload-platform')).toBe('Platform: iOS');
    expect(label('bug-payload-screen')).toBe('Screen: Settings');
    expect(screen.getByTestId('bug-review-scope')).toBeTruthy();
    expect(posts()).toHaveLength(0);

    await tap('bug-send');
    expect(posts()).toHaveLength(1);
    expect(posts()[0].key).toBe('bug-key-1');
    expect(JSON.parse(posts()[0].raw ?? '')).toEqual({ title: 'Timer stops after a set',
      description: 'The rest timer froze after my second set of squats.', diagnosticConsent: true, diagnostics: DIAGNOSTICS });
    expect(screen.getByTestId('bug-step-receipt')).toBeTruthy();
    expect(screen.getByTestId('bug-receipt')).toBeTruthy();
    expect(label('bug-receipt-reference')).toBe('Reference: EEEEEEEE');
    expect(label('bug-receipt-status')).toBe('Status: Report received.');

    await tap('bug-new');
    expect(screen.getByTestId('bug-step-capture')).toBeTruthy();
    expect(screen.getByTestId('bug-title-input').props.value).toBe('');
  });

  test('an unconfirmed send keeps the reviewed report and Retry re-sends the same key and payload', async () => {
    const { posts, plan } = await mount();
    plan.submit.push('unknown');
    await fill('Plan names cut off', 'Long plan names are cut off on the Today card.');
    await tap('bug-review');
    expect(label('bug-payload-technical')).toBe('Technical details: Not included');

    await tap('bug-send');
    expect(posts()).toHaveLength(1);
    expect(screen.getByTestId('bug-unknown')).toBeTruthy();
    // The reviewed report stays on screen and cannot be re-sent as a new report.
    expect(label('bug-payload-title')).toBe('Summary: Plan names cut off');
    expect(screen.queryByTestId('bug-send')).toBeNull();
    expect(screen.queryByTestId('bug-back')).toBeNull();

    await tap('bug-unknown-retry');
    expect(posts()).toHaveLength(2);
    expect(posts()[1].key).toBe(posts()[0].key);
    expect(posts()[1].raw).toBe(posts()[0].raw);
    expect(JSON.parse(posts()[1].raw ?? '')).toEqual({ title: 'Plan names cut off',
      description: 'Long plan names are cut off on the Today card.', diagnosticConsent: false });
    expect(screen.getByTestId('bug-receipt')).toBeTruthy();
  });

  test('missing fields are flagged at review and nothing is sent', async () => {
    const { posts } = await mount();
    await tap('bug-review');
    expect(screen.getByTestId('bug-title-error')).toBeTruthy();
    expect(screen.getByTestId('bug-description-error')).toBeTruthy();
    expect(screen.getByTestId('bug-step-capture')).toBeTruthy();
    expect(posts()).toHaveLength(0);
  });

  test('editing after review returns to the form with the same text', async () => {
    await mount();
    await fill('Haptics too strong', 'The set-complete buzz is stronger than other alerts.');
    await tap('bug-review');
    await tap('bug-back');
    expect(screen.getByTestId('bug-step-capture')).toBeTruthy();
    expect(screen.getByTestId('bug-title-input').props.value).toBe('Haptics too strong');
  });
});
