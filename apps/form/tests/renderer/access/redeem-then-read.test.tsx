import React, { useState } from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Entitlements } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { FormTransport } from '../../../src/api/transport';
import { AccessScreen } from '../../../src/features/account/AccountScreens';

afterEach(async () => { await cleanup(); });

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const access = (active: boolean): Entitlements => ({ accountId: 'synthetic', appAccountToken: 'synthetic-token', active: active ? ['form_plus'] : [],
  grants: active ? [{ id: 'synthetic-grant', entitlement: 'form_plus', source: 'promo', grantedAt: '2026-12-01T12:00:00.000Z', expiresAt: null, environment: 'zero_charge', active }] : [],
  purchases: { status: 'unconfigured', environment: 'Sandbox', chargesEnabled: false, verification: 'apple_jws_offline', onlineCertificateRevocation: false } });

/** A server that honours each code once. `reads` answers the access reads in turn; after them, reads tell the truth. */
async function open({ redeemed = false, expired = false, reads = [] as Response[] } = {}) {
  const calls: string[] = [], onUnauthenticated = jest.fn();
  let used = redeemed;
  const api = new FormTransport('https://form.renderer.invalid', { load: async () => 'synthetic-session', save: async () => {}, clear: async () => {} },
    async (url, init) => {
      const path = new URL(String(url)).pathname;
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path === '/v1/entitlements') return reads.shift() ?? json(access(used && !expired));
      if (path !== '/v1/promo-redemptions') throw new Error(`Unexpected synthetic request: ${path}`);
      if (used) return json({ error: { code: 'promo_already_redeemed', message: 'Synthetic server detail' } }, 409);
      used = true;
      return json({ grant: {}, charged: false }, 201);
    });
  await api.restore();
  const resources = new FormResources(api);
  function Host() {
    const [entitlements, setEntitlements] = useState(access(false));
    return <AccessScreen resources={resources} entitlements={entitlements} backLabel="Settings" onBack={jest.fn()}
      onChanged={setEntitlements} onUnauthenticated={onUnauthenticated} />;
  }
  await render(<Host />);
  await fireEvent.changeText(screen.getByTestId('a-code-field-input'), 'SYNTHETIC');
  return { calls, onUnauthenticated };
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const redeem = 'POST /v1/promo-redemptions', read = 'GET /v1/entitlements';
const down = () => json({ error: { code: 'unavailable', message: 'Synthetic outage' } }, 503);

test('a code that worked says so when access can’t be read, and trying again only reads access', async () => {
  const { calls } = await open({ reads: [down()] });
  await press('Redeem code');
  expect(screen.getByText('This code is on your account, but we couldn’t load your access. Try again.')).toBeTruthy();
  await press('Try again');
  expect(screen.getByText('Form access is active. You won’t be charged.')).toBeTruthy();
  expect(calls).toEqual([redeem, read, read]);
});

test('a code used earlier shows the access it gave', async () => {
  const { calls } = await open({ redeemed: true });
  await press('Redeem code');
  expect(screen.getByText('Form access is active. You won’t be charged.')).toBeTruthy();
  expect(calls).toEqual([redeem, read]);
});

test('a code used earlier whose access has ended says it was used', async () => {
  await open({ redeemed: true, expired: true });
  await press('Redeem code');
  expect(screen.getByText(/already used this code/)).toBeTruthy();
  expect(screen.queryByText(/Form access is active/)).toBeNull();
});

test('a session that ended before access was read goes back to sign-in', async () => {
  const { onUnauthenticated } = await open({ reads: [json({ error: { code: 'unauthenticated', message: 'Synthetic' } }, 401)] });
  await press('Redeem code');
  expect(onUnauthenticated).toHaveBeenCalledTimes(1);
});
