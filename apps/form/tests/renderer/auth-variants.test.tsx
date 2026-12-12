// AuthFlow's two v3 entry variants. With no variant the entry must be exactly what it was before: the first
// test compares the rendered tree to a snapshot taken from the base commit (a0b3647c) before the variants
// existed. The rest cover each variant's copy, its Back and the name that carries into account creation.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Capabilities } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { AuthFlow, type AuthVariant } from '../../src/features/auth/AuthFlow';

const capabilities: Capabilities = {
  authentication: {
    emailPassword: { status: 'configured', registration: 'allowlist', passwordRecovery: 'unconfigured' },
    google: { status: 'unconfigured' }, apple: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
    session: { transport: 'bearer', expiresInSeconds: 3600 },
  },
  transcription: { grok: { status: 'unconfigured' }, appleOnDevice: { status: 'unconfigured' } },
  purchases: { apple: { status: 'unconfigured' }, chargesEnabled: false },
  promos: { status: 'unconfigured', chargesEnabled: false },
};

const resources = () => new FormResources(new FormTransport('https://form.renderer.invalid', {
  async load() { return null; }, async save() { throw new Error('Unexpected session save'); }, async clear() {},
}, async () => { throw new Error('Auth variant tests must not reach the network'); }));

async function mount(extra: { variant?: AuthVariant; onBack?: () => void; prefillName?: string } = {}) {
  const shared = resources();
  const view = await render(
    <AuthFlow resources={shared} capabilities={capabilities} notice={null} onAuthenticated={jest.fn()} onRetryCapabilities={jest.fn()} {...extra} />,
  );
  return view;
}

const title = () => String(screen.getByTestId('a-signin-title').props.children);

beforeEach(() => { jest.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 2)); });
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

test('with no variant the entry renders exactly as it did at the base commit', async () => {
  const view = await mount();
  expect(view.toJSON()).toMatchSnapshot();
  expect(title()).toBe('Step onto the mat.');
  expect(screen.queryByTestId('a-back')).toBeNull();
  expect(screen.queryByTestId('a-save-existing')).toBeNull();
});

test('save-plan frames the entry as saving the plan, notes that sign-in works too, and offers Back', async () => {
  const onBack = jest.fn();
  await mount({ variant: 'save-plan', onBack });
  expect(title()).toBe('Save your plan');
  expect(screen.getByText('Create an account to build your plan and keep your workouts.')).toBeTruthy();
  expect(screen.getByText('Already have an account? These buttons sign you in too.')).toBeTruthy();
  expect(screen.getByText('Form is invite-only for now. Use the email you were invited with.')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-back'));
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('returning retitles the entry for someone who already has an account, with Back and no save-plan notes', async () => {
  const onBack = jest.fn();
  await mount({ variant: 'returning', onBack });
  expect(title()).toBe('Sign in to Form');
  expect(screen.getByText('Sign in to keep your plans, sets and coach notes with you.')).toBeTruthy();
  expect(screen.queryByTestId('a-save-existing')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-back'));
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('a variant without onBack keeps the wordmark entry and shows no Back', async () => {
  await mount({ variant: 'returning' });
  expect(screen.queryByTestId('a-back')).toBeNull();
});

test('save-plan opens email in create mode with the first name already filled in', async () => {
  await mount({ variant: 'save-plan', onBack: jest.fn(), prefillName: 'Rowan' });
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  expect(await screen.findByTestId('a-email-title')).toBeTruthy();
  expect(String(screen.getByTestId('a-email-title').props.children)).toBe('Create your account');
  expect(screen.getByTestId('a-name-field-input').props.value).toBe('Rowan');
});

test('without a variant, email opens in sign-in mode and the name field is not shown', async () => {
  await mount();
  await fireEvent.press(screen.getByTestId('a-signin-email'));
  expect(String((await screen.findByTestId('a-email-title')).props.children)).toBe('Sign in with email');
  expect(screen.queryByTestId('a-name-field-input')).toBeNull();
});
