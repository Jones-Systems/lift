import React from 'react';
import { expect } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { Account } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { FormRuntime } from '../../src/FormRuntime';
import { SettingsSlot } from '../../src/settings';

// The real shell, resources and Settings run against an in-memory account that checks revisions like the server.
const origin = 'https://form.renderer.invalid';
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
// Response.json() builds objects outside the test realm, which the strict schedule decoder refuses.
const parsedHere = (value: unknown) => Object.assign(json(value), { json: async () => JSON.parse(JSON.stringify(value)) });
const failure = (status: number, code: string, message = 'Synthetic failure') => json({ error: { code, message } }, status);
export type Write = { path: string; body: Record<string, unknown> };
export type Reply = 'refuse' | 'lose-request' | 'lose-reply';

export async function openSettings() {
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
    profile: { revision: 4, name: 'Rowan', age: 40, heightCm: null, weightKg: null, trainingBackground: 'new',
      trainingContext: 'Rowing', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 7, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35,
      equipment: ['dumbbells'], remindersEnabled: false },
  };
  const writes: Write[] = [];
  const replies: Reply[] = [];
  const holds: Promise<void>[] = [];
  const api = new FormTransport(origin, {
    async load() { return JSON.stringify({ version: 1, baseURL: origin, token: 'synthetic' }); }, async save() {}, async clear() {},
  }, async (url, init) => {
    const path = new URL(String(url)).pathname;
    if (init?.method === 'PATCH' && (path === '/v1/me/profile' || path === '/v1/me/preferences')) {
      const body = JSON.parse(String(init.body)) as Write['body'];
      writes.push({ path, body });
      const reply = replies.shift();
      await holds.shift();
      if (reply === 'refuse') return failure(422, 'invalid_request', 'That answer was refused.');
      if (reply === 'lose-request') return failure(503, 'unavailable');
      const key = path === '/v1/me/profile' ? 'profile' : 'preferences';
      const { expectedRevision, ...changes } = body;
      if (expectedRevision !== account[key].revision) return failure(409, 'stale_revision');
      Object.assign(account, { [key]: { ...account[key], ...changes, revision: account[key].revision + 1 } });
      return reply === 'lose-reply' ? failure(503, 'unavailable') : json(account[key]);
    }
    switch (path) {
      case '/api/auth/get-session': return json({ session: { id: 'synthetic-session', token: 'synthetic', userId: account.accountId,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString() }, user: { id: account.accountId } });
      case '/v1/capabilities': return json({ authentication: {
        emailPassword: { status: 'configured', registration: 'closed', passwordRecovery: 'unconfigured' },
        apple: { status: 'unconfigured' }, google: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
        session: { transport: 'bearer', expiresInSeconds: 3600 } } });
      case '/v1/me': return json(account);
      case '/v1/me/settings': return json({ accountId: account.accountId, identity: { displayName: account.profile.name,
        email: 'rowan@example.invalid', signInMethods: ['emailPassword'], displayNameSource: 'formProfile', phoneNumber: null,
        emailVerified: true }, capabilities: {}, policies: {} });
      case '/v1/entitlements': return json({ accountId: account.accountId, grants: [], active: [], purchases: { status: 'unconfigured' } });
      case '/v1/plans': case '/v1/exercises': return json({ items: [] });
      case '/v1/schedule': return parsedHere({ revision: 0, derived: true, zone: 'UTC', today: '2027-03-03', template: [], changes: [],
        days: [{ date: '2027-03-03', sessionId: 't:2027-03-03:upper', planId: 'upper', planName: 'Upper', status: 'planned' }] });
      default: throw new Error(`Unexpected synthetic request: ${path}`);
    }
  });
  await render(<FormRuntime resources={new FormResources(api)} renderSettings={ctx => <SettingsSlot {...ctx} />} />);
  await screen.findByTestId('screen-today');
  await fireEvent.press(screen.getByTestId('a-account-entry'));
  return { account, writes, replies, holds };
}

export const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
export const add = async (label: string) => { await fireEvent.press(screen.getByLabelText(`Increase ${label}`)); };
export const shows = (row: string, value: string) => expect(screen.getByTestId(row)).toHaveTextContent(value, { exact: false });
export const closed = (detail: string) => expect(screen.queryByTestId(`a-${detail}-sheet`)).toBeNull();
export const PROFILE = '/v1/me/profile', PREFERENCES = '/v1/me/preferences';
