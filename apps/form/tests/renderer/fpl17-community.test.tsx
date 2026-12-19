import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, Dimensions } from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CommunityResources } from '../../src/api/community';
import { FormTransport, type SessionStorage } from '../../src/api/transport';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { CommunityScreen } from '../../src/community/CommunityScreen';

// Synthetic, public-safe Community: one group, two aliases, no account, health or contact data.
const origin = 'https://form.renderer.invalid';
const G = '11111111-1111-4111-8111-111111111111';
const M = '22222222-2222-4222-8222-222222222222';
const I = '33333333-3333-4333-8333-333333333333';
const P = '44444444-4444-4444-8444-444444444444';
const O = '55555555-5555-4555-8555-555555555555';
const Q = '66666666-6666-4666-8666-666666666666';
const S = '77777777-7777-4777-8777-777777777777';
const at = '2026-12-09T12:00:00.000Z';
const later = '2026-12-16T12:00:00.000Z';
const FIELDS = ['participation', 'workout', 'exerciseSnack', 'planAdherence', 'workoutMinutes', 'exerciseCount', 'streakDays'] as const;
type Flags = Record<typeof FIELDS[number], boolean>;
const noFlags = (): Flags => ({ participation: false, workout: false, exerciseSnack: false, planAdherence: false, workoutMinutes: false,
  exerciseCount: false, streakDays: false });

// `Response.json()` builds its objects in Node's realm; the strict wire decoders only accept this realm's plain objects.
const json = (value: unknown, status = 200, headers: Record<string, string> = {}) => {
  const text = JSON.stringify(value);
  const response = new Response(text, { status, headers });
  Object.defineProperty(response, 'json', { value: async () => JSON.parse(text) });
  return response;
};

type Call = { method: string; path: string; raw: string | undefined; body: Record<string, unknown> | undefined; key: string | undefined };
async function makeCommunity() {
  const calls: Call[] = [];
  const plan = { post: [] as ('ok' | 'unknown')[] };
  const sharing = { revision: 1, flags: noFlags() };
  const group = { id: G, memberId: M, name: 'Morning movers', role: 'member', revision: 1 };
  const members = [{ memberId: M, alias: 'Leaf', role: 'member', revision: 1 }, { memberId: O, alias: 'Oak', role: 'owner', revision: 1 }];
  const othersPost = { id: Q, revision: 1, kind: 'check_in', state: 'published', createdAt: at, expiresAt: later, template: 'checking_in', memberId: O, alias: 'Oak' };
  const sharingWire = () => ({ revision: sharing.revision, flags: sharing.flags,
    enabledAt: Object.fromEntries(FIELDS.filter((field) => sharing.flags[field]).map((field) => [field, at])) });
  const respond = (call: Call): Response => {
    const key = `${call.method} ${call.path}`;
    switch (key) {
      case 'GET /groups': return json([group]);
      case 'GET /me/removed-memberships': return json([]);
      case `GET /groups/${G}`: return json({ ...group, members });
      case `GET /groups/${G}/me/sharing`: return json(sharingWire());
      case `PATCH /groups/${G}/me/sharing`: {
        const flags = call.body?.flags as Flags;
        if (call.body?.expectedRevision !== sharing.revision) return json({ error: { code: 'stale_revision', message: 'Synthetic stale' } }, 409);
        sharing.revision += 1; sharing.flags = { ...flags };
        return json(sharingWire());
      }
      case 'GET /me/matching': return json({ revision: 0, generation: 0, state: 'cancelled', assignedGroupId: null, preferences: null,
        queuedAt: null, cooldownUntil: null, missedBatches: 0, relaxation: [] });
      case `GET /groups/${G}/posts`: return json({ posts: [othersPost], nextCursor: null });
      case `POST /groups/${G}/posts`:
        return json({ id: P, revision: 1, kind: 'check_in', state: 'pending', createdAt: at, expiresAt: later, template: call.body?.template, memberId: M, alias: 'Leaf' });
      case `POST /groups/${G}/safety-references`: return json({ id: I, expiresAt: later });
      case 'POST /reports': return json({ id: S, revision: 1, state: 'pending', createdAt: at, expiresAt: later, support: 'unavailable' });
      default: return json({ error: { code: 'not_found', message: `Synthetic ${key}` } }, 404);
    }
  };
  const storage: SessionStorage = { load: async () => null, save: async () => undefined, clear: async () => undefined };
  const api = new FormTransport(origin, storage, async (url, init) => {
    const parsed = new URL(String(url));
    if (parsed.pathname === '/api/auth/sign-in/email') return json({ user: { id: 'synthetic' } }, 200, { 'set-auth-token': 'synthetic-session' });
    const headers = new Headers(init?.headers);
    const raw = typeof init?.body === 'string' ? init.body : undefined;
    const call: Call = { method: String(init?.method ?? 'GET'), path: parsed.pathname.replace('/v1/community', ''), raw,
      body: raw ? JSON.parse(raw) as Record<string, unknown> : undefined, key: headers.get('Idempotency-Key') ?? undefined };
    calls.push(call);
    if (call.method === 'POST' && call.path === `/groups/${G}/posts` && (plan.post.shift() ?? 'ok') === 'unknown') throw new Error('synthetic connection lost');
    return respond(call);
  });
  await api.signIn('synthetic@example.invalid', 'synthetic-password');
  const writes = (method: string, path: string) => calls.filter((call) => call.method === method && call.path === path);
  return { community: new CommunityResources(api), calls, plan, sharing, writes };
}

const flush = async () => { await act(async () => { await new Promise((resolve) => setImmediate(resolve)); }); };
const settle = async () => { for (let i = 0; i < 5; i++) await flush(); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await settle(); };
const label = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel as string;

beforeEach(() => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => { jest.restoreAllMocks(); });

describe.each([false, true])('Community (reduceMotion %s)', (reduceMotion) => {
  async function mount() {
    const fake = await makeCommunity();
    const close = jest.fn();
    let keys = 0;
    await render(
      <FoundationProvider reduceMotion={reduceMotion} scopeKey="fpl17-community">
        <CommunityScreen community={fake.community} close={close} newKey={() => `community-key-${++keys}`} />
      </FoundationProvider>,
    );
    await settle();
    return { ...fake, close };
  }
  const openGroup = async () => { await tap(`community-groups-${G}`); expect(screen.getByTestId('community-group')).toBeTruthy(); };

  test('home states privacy first, lists groups, and opens a group page with its disclosure pills', async () => {
    await mount();
    expect(within(screen.getByTestId('community-privacy')).getByLabelText('Private: Private until you share it')).toBeTruthy();
    expect(screen.getByTestId('community-matching')).toBeTruthy();
    expect(within(screen.getByTestId(`community-groups-${G}`)).getByText('Morning movers')).toBeTruthy();

    await openGroup();
    expect(within(screen.getByTestId('community-group-meta')).getByText('You appear as Leaf')).toBeTruthy();
    expect(within(screen.getByTestId('community-group-checkins-composer-audience')).getByLabelText(/^Visible to: /)).toBeTruthy();
    expect(screen.getByTestId(`community-group-checkins-post-${Q}`)).toBeTruthy();
  });

  test('sharing toggles flip their audience badge, gate dependent fields, and save the exact flags', async () => {
    const { writes } = await mount();
    await openGroup();
    expect(label('community-group-sharing-participation-scope')).toBe('Private: Only you');
    expect(screen.getByTestId('community-group-sharing-workoutMinutes-switch').props.disabled).toBe(true);
    const before = String(screen.getByTestId('community-group-sharing-audience').props.children);

    await fireEvent(screen.getByTestId('community-group-sharing-participation-switch'), 'valueChange', true);
    await settle();
    expect(label('community-group-sharing-participation-scope')).toBe('Visible to: Morning movers');
    expect(String(screen.getByTestId('community-group-sharing-audience').props.children)).not.toBe(before);
    expect(writes('PATCH', `/groups/${G}/me/sharing`)).toHaveLength(0);

    await tap('community-group-sharing-save');
    const saved = writes('PATCH', `/groups/${G}/me/sharing`);
    expect(saved).toHaveLength(1);
    expect(saved[0].body).toEqual({ flags: { ...noFlags(), participation: true }, expectedRevision: 1 });
    expect(saved[0].key).toBe('community-key-1');
    expect(screen.getByTestId('community-group-sharing-saved')).toBeTruthy();
  });

  test('an unconfirmed check-in share keeps its intent and Retry re-sends the same post and key', async () => {
    const { writes, plan } = await mount();
    plan.post.push('unknown');
    await openGroup();
    await tap('community-group-checkins-composer-at_my_pace');
    await tap('community-group-checkins-composer-share');

    expect(screen.getByTestId('community-group-checkins-composer-unknown')).toBeTruthy();
    expect(screen.queryByTestId('community-group-checkins-composer-share')).toBeNull();
    await tap('community-group-checkins-composer-unknown-retry');

    const sent = writes('POST', `/groups/${G}/posts`);
    expect(sent).toHaveLength(2);
    expect(sent[1].key).toBe(sent[0].key);
    expect(sent[1].raw).toBe(sent[0].raw);
    expect(sent[0].body).toEqual({ kind: 'check_in', template: 'at_my_pace', policyVersion: 'community-v1', audiencePreviewAccepted: true });
    expect(screen.getByTestId('community-group-checkins-composer-shared')).toBeTruthy();
    expect(screen.queryByTestId('community-group-checkins-composer-unknown')).toBeNull();
  });

  test('reporting another member’s check-in goes privately to the Form team and ends on a receipt', async () => {
    const { writes } = await mount();
    await openGroup();
    await tap(`community-group-checkins-post-${Q}-report`);
    expect(screen.getByTestId('community-report')).toBeTruthy();
    expect(label('community-report-scope')).toBe('Visible to: Form team only');

    await tap('community-report-harassment');
    await fireEvent.changeText(screen.getByTestId('community-report-note'), 'Repeated unkind replies after check-ins.');
    await tap('community-report-send');

    const reference = writes('POST', `/groups/${G}/safety-references`);
    const report = writes('POST', '/reports');
    expect(reference).toHaveLength(1);
    expect(reference[0].body).toEqual({ kind: 'post', resourceId: Q });
    expect(report).toHaveLength(1);
    expect(report[0].body).toEqual({ category: 'harassment', text: 'Repeated unkind replies after check-ins.', safetyReference: I });
    expect(report[0].key).not.toBe(reference[0].key);
    expect(screen.getByTestId('community-report-receipt')).toBeTruthy();
  });
});
