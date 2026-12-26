import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react-native';
import type { EntitlementGrant, Entitlements } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { AccessScreen } from '../../src/features/account/AccountScreens';
import { ApiError } from '../../src/api/transport';
import { errorCopy, shortDate } from '../../src/features/shared/copy';

afterEach(async () => { await cleanup(); });

const SOON = '2027-03-10T12:00:00.000Z', LATER = '2027-06-20T12:00:00.000Z';
const grant = (source: string, expiresAt: string | null, active = true): EntitlementGrant => ({ id: `${source}-${expiresAt}`, entitlement: 'form_plus',
  source, grantedAt: '2026-12-01T12:00:00.000Z', expiresAt, environment: source === 'promo' ? 'zero_charge' : 'Sandbox', active });
const open = (...grants: EntitlementGrant[]) => {
  const entitlements: Entitlements = { accountId: 'synthetic', appAccountToken: 'synthetic-token', grants, active: ['form_plus'],
    purchases: { status: 'unconfigured', environment: 'Sandbox', chargesEnabled: false, verification: 'apple_jws_offline', onlineCertificateRevocation: false } };
  return render(<AccessScreen backLabel="Settings" resources={{} as FormResources} entitlements={entitlements} onBack={jest.fn()} onChanged={jest.fn()} onUnauthenticated={jest.fn()} />);
};
const saysNothingAboutBeingFree = () => {
  expect(screen.queryByText(/charged/)).toBeNull();
  expect(screen.queryByText('Charges')).toBeNull();
  expect(screen.queryByText('None')).toBeNull();
};

test('a promo code says it is free and when it ends', async () => {
  await open(grant('promo', SOON));
  expect(screen.getByText(`Form access is active until ${shortDate(SOON)}. You won’t be charged.`)).toBeTruthy();
  expect(screen.getByText('Promo code')).toBeTruthy();
  expect(screen.getByText('Charges')).toBeTruthy();
  expect(screen.getByText('None')).toBeTruthy();
  expect(screen.getByText(`No, ends ${shortDate(SOON)}`)).toBeTruthy();
});

test('an App Store subscription shows its date and where it is billed, and never says it is free', async () => {
  await open(grant('apple', SOON));
  expect(screen.getByText(`Form access is active until ${shortDate(SOON)}.`)).toBeTruthy();
  expect(screen.getByText('App Store')).toBeTruthy();
  expect(screen.getByText('Through the App Store')).toBeTruthy();
  expect(screen.queryByText('Renews')).toBeNull();
  saysNothingAboutBeingFree();
});

test('a promo code beside an App Store subscription does not hide it', async () => {
  await open(grant('promo', LATER), grant('apple', SOON));
  expect(screen.getByText(`Form access is active until ${shortDate(LATER)}.`)).toBeTruthy();
  expect(screen.getByText('Promo code, App Store')).toBeTruthy();
  saysNothingAboutBeingFree();
});

test('a Plus preview beside an App Store subscription still discloses billing', async () => {
  await open({ ...grant('preview', null), environment: 'zero_charge' }, grant('apple', SOON));
  expect(screen.getByText('Form Plus preview, App Store')).toBeTruthy();
  expect(screen.getByText('Through the App Store')).toBeTruthy();
  saysNothingAboutBeingFree();
});

test('an ended subscription does not change what a promo code says', async () => {
  await open(grant('apple', SOON, false), grant('promo', null));
  expect(screen.getByText('Form access is active. You won’t be charged.')).toBeTruthy();
  expect(screen.getByText('No end date')).toBeTruthy();
});

test('any other source makes no claim about charges', async () => {
  await open(grant('family', SOON));
  expect(screen.queryByText('Billing')).toBeNull();
  saysNothingAboutBeingFree();
});

test('a code used twice points to Settings, where Form access is', () => {
  expect(errorCopy(new ApiError(409, 'promo_already_redeemed', 'Synthetic server detail'))).toBe('You’ve already used this code. Your access is in Settings.');
});

test('a sign-up that found the same email already in use elsewhere asks for a moment, not for a better connection', () => {
  expect(errorCopy(new ApiError(503, 'credential_request_busy', 'Synthetic server detail', true)))
    .toBe('Form is still working on another request for this email. Wait a moment, then try again.');
});
