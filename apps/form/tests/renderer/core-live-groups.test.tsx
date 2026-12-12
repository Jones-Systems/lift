import 'react-native-gesture-handler/jestSetup';
import { describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { CommunityRuntimeContext } from '../../src/FormRuntime';
import { CommunityResources } from '../../src/api/community';
import { ApiError, FormTransport } from '../../src/api/transport';
import { privateSharingFlags } from '../../src/community/sharing';
import { LiveGroups } from '../../src/coreLab/live/groups';
import { dawn } from '../../src/coreLab/dawn';
import { grove } from '../../src/coreLab/grove';
import { pace } from '../../src/coreLab/pace';
import { MotionProvider } from '../../src/features/shared/motionProvider';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const id = '11111111-1111-4111-8111-111111111111';
const memberId = '22222222-2222-4222-8222-222222222222';
const item = '33333333-3333-4333-8333-333333333333';
const token = 'A'.repeat(43);
const now = '2026-10-09T12:00:00.000Z';
const later = '2099-10-11T12:00:00.000Z';
const group = { id, memberId, name: 'River Walks', role: 'member', revision: 4 };
const me = { memberId, alias: 'Fern', role: 'member', revision: 3 };
const off = { revision: 6, generation: 1, state: 'cancelled', assignedGroupId: null, preferences: null,
  queuedAt: null, cooldownUntil: null, missedBatches: 0, relaxation: [] };

type Call = { path: string; method: string; body?: unknown; key?: string };
function fixture(reply: (call: Call) => unknown, generation = 'first') {
  const calls: Call[] = [];
  class Synthetic extends FormTransport {
    override async request<T = unknown>(url: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
      const path = url.slice('/v1/community'.length);
      const call = { path, method, body, key };
      calls.push(call);
      let result = await reply(call);
      if (result === undefined && method === 'GET') {
        if (path === '/groups') result = [group];
        if (path === '/me/matching') result = off;
        if (path === `/groups/${id}`) result = { ...group, members: [me] };
        if (path.split('?')[0] === `/groups/${id}/posts`) result = { posts: [], nextCursor: null };
      }
      if (result === undefined) throw new ApiError(404, 'community_not_found', 'Unexpected synthetic request');
      return result as T;
    }
  }
  const transport = new Synthetic('https://form.renderer.invalid', {
    load: async () => null, save: async () => {}, clear: async () => {},
  });
  const close = jest.fn();
  let current = true;
  const community = new CommunityResources(transport, () => current);
  const ctx = {
    sessionGeneration: generation, account: { accountId: 'same-account' }, community, close, isCurrentSession: () => current,
  } as unknown as CommunityRuntimeContext;
  return {
    calls, close, writes: () => calls.filter(call => call.key),
    end: () => { current = false; community.dispose(); },
    view: (design: typeof dawn | typeof pace | typeof grove = dawn) =>
      <MotionProvider reduceMotion><LiveGroups design={design} ctx={ctx} /></MotionProvider>,
  };
}
const press = async (name: string | RegExp, role: 'button' | 'checkbox' | 'radio' | 'tab' = 'button') =>
  fireEvent.press(await screen.findByRole(role, { name, disabled: false }));
const input = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);
const consent = () => press(/^I understand that group members/, 'checkbox');

describe('Account Community', () => {
  test('an eligibility failure shows no invented groups or admission, then a successful read can be empty', async () => {
    let admitted = false;
    const f = fixture(({ path }) => {
      if (path === '/groups') {
        if (!admitted) throw new ApiError(403, 'community_adult_eligibility_unavailable', 'private server detail');
        return [];
      }
    });
    await render(f.view(grove));
    expect(await screen.findByText(/couldn’t confirm eligibility/)).toBeTruthy();
    expect(screen.queryByText('private server detail')).toBeNull();
    expect(screen.queryByText('Create a group')).toBeNull();
    expect(screen.queryByText('No groups yet')).toBeNull();
    admitted = true;
    await press('Retry groups');
    expect(await screen.findByText('No groups yet')).toBeTruthy();
    expect(screen.queryByText('Morning Crew')).toBeNull();
    await press('Back');
    expect(f.close).toHaveBeenCalledTimes(1);
    expect(f.writes()).toHaveLength(0);
  });

  test('matching requires disclosure, retries only the original request and cancels using the reloaded revision', async () => {
    let match: unknown = off;
    let first = true;
    const f = fixture(({ path, body }) => {
      if (path === '/groups') return [];
      if (path === '/me/matching') return match;
      if (path === '/me/matching/enroll') {
        if (first) { first = false; throw new ApiError(0, 'offline', 'Unconfirmed', true); }
        return match = { ...off, state: 'queued', queuedAt: now, revision: 7, preferences: (body as { preferences: unknown }).preferences };
      }
      if (path === '/me/matching/cancel') return match = { ...off, revision: 8 };
    });
    await render(f.view(pace));
    await press('Find a group');
    await input('Group alias', 'Fern');
    await press('Encouragement', 'radio');
    await press('Mobility', 'checkbox');
    expect(screen.getByRole('button', { name: 'Start matching', disabled: true })).toBeTruthy();
    await consent();
    await press('Start matching');
    expect(await screen.findByText(/couldn’t confirm the outcome/)).toBeTruthy();
    expect(f.writes()).toHaveLength(1);
    expect(f.writes()[0].body).toEqual({
      expectedRevision: 6, preferences: { alias: 'Fern', intent: 'supportive_community', language: 'en', goals: ['mobility'],
        region: null, location: 'anywhere', priorities: ['goals', 'location'], relax: { broaderRegion: false, mixedGoals: false },
        willingHost: false, fillExistingGroups: false, membershipDisclosureAccepted: true, policyVersion: 'community-v1' },
    });
    await press('Retry this exact change');
    await press('Manage matching');
    expect(f.writes()[1]).toEqual(f.writes()[0]);
    await press('Cancel matching');
    expect(f.writes()).toHaveLength(2);
    await press('Confirm cancel matching');
    expect(await screen.findByText('Cancellation received.')).toBeTruthy();
    expect(f.writes()[2].body).toEqual({ expectedRevision: 7 });
  });

  test('an invitation preview is a read, and only the reviewed code, alias and consent are submitted', async () => {
    const f = fixture(({ path }) => {
      if (path === '/groups') return [];
      if (path === '/invitations/preview') return { name: group.name, expiresAt: later, membershipDisclosure: 'Visible to current members.' };
      if (path === '/invitations/join') return { groupId: id, memberId };
    });
    await render(f.view());
    await press('Use an invitation');
    await input('Invitation code', token);
    await press('Preview invitation');
    expect(await screen.findByText('Visible to current members.')).toBeTruthy();
    expect(screen.queryByText(token)).toBeNull();
    await input('Group alias', me.alias);
    expect(screen.getByRole('button', { name: 'Join group', disabled: true })).toBeTruthy();
    expect(f.writes()).toHaveLength(0);
    await consent();
    await press('Join group');
    expect(await screen.findByText('Here as Fern · member')).toBeTruthy();
    expect(f.writes()[0].body).toEqual({ token, alias: me.alias, membershipDisclosureAccepted: true });
    await press('Manage');
    await press('Leave group');
    expect(f.writes()).toHaveLength(1);
    await press('Cancel');
    expect(screen.getByText('Leave group')).toBeTruthy();
  });

  test('sharing previews only selected fields, drops dependent fields, and withdraws separately', async () => {
    const initial = { revision: 4, flags: privateSharingFlags(), enabledAt: {} };
    let settings: unknown = initial;
    const f = fixture(({ path, method, body }) => {
      if (path.endsWith('/me/sharing')) {
        if (method === 'PATCH') settings = { revision: 5, flags: (body as { flags: unknown }).flags, enabledAt: { planAdherence: now } };
        return settings;
      }
      if (path.endsWith('/me/withdraw')) { settings = initial; return { withdrawn: true }; }
    });
    await render(f.view());
    await press(group.name);
    await press('Sharing');
    await press('Workout status', 'checkbox');
    await press('Workout minutes', 'checkbox');
    await press('Plan adherence', 'checkbox');
    expect(screen.getByText('Workout status · Plan adherence · Workout minutes')).toBeTruthy();
    await press('Workout status', 'checkbox');
    expect(screen.queryByRole('checkbox', { name: 'Workout minutes' })).toBeNull();
    expect(screen.getByText('Visible to everyone in River Walks after saving')).toBeTruthy();
    expect(f.writes()).toHaveLength(0);
    await press('Save activity sharing');
    expect(await screen.findByRole('checkbox', { name: 'Plan adherence', checked: true })).toBeTruthy();
    expect(f.writes()[0].body).toEqual({ expectedRevision: 4, flags: { ...privateSharingFlags(), planAdherence: true } });
    await press('Stop all activity sharing');
    expect(f.writes()).toHaveLength(1);
    await press('Confirm stop all activity sharing');
    expect(await screen.findByText('No activity fields')).toBeTruthy();
    expect(f.writes()[1].path).toBe(`/groups/${id}/me/withdraw`);
  });

  test('a changed member identity cannot open the old group or start its private reads', async () => {
    const f = fixture(({ path }) => path === `/groups/${id}`
      ? { ...group, memberId: item, members: [{ ...me, memberId: item }] } : undefined);
    await render(f.view());
    await press(group.name);
    expect(await screen.findByText(/Things have changed/)).toBeTruthy();
    expect(screen.queryByText(/Here as/)).toBeNull();
    expect(f.calls.some(call => call.path.includes('/posts'))).toBe(false);
    expect(f.writes()).toHaveLength(0);
  });

  test('an unavailable summary never becomes a blank day or infers missing activity', async () => {
    let ready = false;
    const f = fixture(({ path }) => {
      if (path.includes('/summary?')) return ready ? { summaryStatus: 'available', members: [
        { memberId, alias: me.alias, days: [{ localDate: path.split('from=')[1].slice(0, 10), workout: 'unknown' }] },
      ] } : { summaryStatus: 'unavailable', members: [] };
    });
    await render(f.view());
    await press(group.name);
    await press('Together', 'tab');
    expect(await screen.findByText(/couldn’t load shared activity/)).toBeTruthy();
    expect(screen.queryByText('No shared details for this day.')).toBeNull();
    ready = true;
    await press('Retry shared activity');
    expect(await screen.findByText('Workout status · unknown')).toBeTruthy();
    expect(screen.queryByText(/Plan adherence/)).toBeNull();
  });

  test('creating a group requires an alias, then its one-time invitation can be revoked from refreshed metadata', async () => {
    const owner = { ...group, role: 'owner' };
    const invite = { id: item, groupId: id, revision: 2, state: 'pending', createdAt: now, expiresAt: later, tokenAvailable: false };
    let list: typeof invite[] = [];
    const f = fixture(({ path, method }) => {
      if (path === '/groups') return method === 'POST' ? owner : [];
      if (path === `/groups/${id}`) return { ...owner, members: [{ ...me, role: 'owner' }] };
      if (path.endsWith('/policy')) throw new ApiError(404, 'community_not_found', 'No matching policy');
      if (path.endsWith('/invitations')) {
        if (method === 'GET') return list;
        list = [invite];
        return { ...invite, tokenAvailable: true, token };
      }
      if (path.endsWith('/revoke')) {
        list = [{ ...invite, state: 'revoked', revision: 3 }];
        return list[0];
      }
    });
    await render(f.view());
    await press('Create a group');
    await input('Group name', group.name);
    expect(screen.getByRole('button', { name: 'Create group', disabled: true })).toBeTruthy();
    await input('Group alias', me.alias);
    await consent();
    await press('Create group');
    await press('Manage');
    await press('Invitations');
    await press('Create invitation');
    expect(await screen.findByText(token)).toBeTruthy();
    await press('Back');
    await press('Invitations');
    await press('Revoke invitation 1');
    expect(screen.queryByText(token)).toBeNull();
    expect(f.writes()).toHaveLength(2);
    await press('Confirm revoke invitation 1');
    expect(await screen.findByText('Invitation status · revoked')).toBeTruthy();
    expect(f.writes()[2].body).toEqual({ expectedRevision: 2 });
  });

  test('a pending check-in is never presented as published and can be hidden with its current revision', async () => {
    const post = { id: item, memberId, alias: me.alias, revision: 3, kind: 'check_in', template: 'checking_in',
      state: 'pending', createdAt: now, expiresAt: later };
    let posts: unknown[] = [];
    const f = fixture(({ path, method }) => {
      if (path.endsWith('/posts') && method === 'POST') { posts = [post]; return post; }
      if (path.split('?')[0].endsWith('/posts')) return { posts, nextCursor: null };
      if (path.endsWith('/hide')) { posts = []; return { id: item, revision: 4, state: 'hidden' }; }
    });
    await render(f.view());
    await press(group.name);
    await press('Check in or share a win');
    await press('Checking in', 'radio');
    expect(screen.getByText('Audience · members of River Walks')).toBeTruthy();
    expect(f.writes()).toHaveLength(0);
    await press('Submit for review');
    expect(await screen.findByText(/Pending review/)).toBeTruthy();
    expect(f.writes()[0].body).toEqual({ kind: 'check_in', template: 'checking_in', policyVersion: 'community-v1', audiencePreviewAccepted: true });
    await press('Hide post');
    await press('Confirm hide post');
    expect(await screen.findByText('No posts to show yet.')).toBeTruthy();
    expect(f.writes()[1].body).toEqual({ expectedRevision: 3 });
  });

  test('a re-sign-in of the same account discards a late directory read and all previous controls', async () => {
    let complete!: (value: unknown) => void;
    const pending = new Promise(resolve => { complete = resolve; });
    const old = fixture(() => pending);
    const next = fixture(({ path }) => path === '/groups' ? [] : undefined, 'second');
    const view = await render(old.view());
    expect(old.calls).toHaveLength(1);
    await view.rerender(next.view());
    await act(async () => { complete([group]); await pending; });
    expect(await screen.findByText('No groups yet')).toBeTruthy();
    expect(screen.queryByText(group.name)).toBeNull();
    await act(async () => { next.end(); });
    expect(screen.queryByText('Create a group')).toBeNull();
    expect(screen.getByText(/Community is unavailable/)).toBeTruthy();
  });
});
