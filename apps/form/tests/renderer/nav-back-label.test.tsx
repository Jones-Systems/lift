import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { Dimensions, Text } from 'react-native';
import { cleanup, render, screen } from '@testing-library/react-native';
import type { Capabilities } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { AuthFlow, type AuthVariant } from '../../src/features/auth/AuthFlow';
import { Nav, backAccessibilityLabel } from '../../src/features/shared/ui';
import { draftAt, mountFlow } from './onboarding-v3-harness';

// DGR-1: the accessible name of a Back control. A destination reads "Back to {destination}"; the bare word "Back"
// reads "Back" (it used to read "Back to Back").

afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const label = () => screen.getByTestId('a-back').props.accessibilityLabel as string;
const fontScale = (value: number) => {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 402, height: 874, scale: 3, fontScale: value } as never);
};

describe('backAccessibilityLabel', () => {
  test.each([
    ['Back', 'Back'],
    [' back ', 'Back'],
    ['BACK', 'Back'],
    ['Today', 'Back to Today'],
    ['Sign in', 'Back to Sign in'],
    ['Back to Today', 'Back to Today'],
    ['back to Today', 'back to Today'],
    ['Backstage', 'Back to Backstage'],
  ])('%j reads %j', (input, expected) => {
    expect(backAccessibilityLabel(input)).toBe(expected);
  });
});

describe('Nav', () => {
  test('the bare word reads "Back", and a destination reads "Back to {destination}" with its own words still visible', async () => {
    fontScale(1);
    await render(<Nav back="Back" onBack={jest.fn()} />);
    expect(label()).toBe('Back');
    expect(screen.getByText('Back')).toBeTruthy();
    await cleanup();
    await render(<Nav back="Settings" onBack={jest.fn()} />);
    expect(label()).toBe('Back to Settings');
    expect(screen.getByText('Settings')).toBeTruthy();
  });

  test('collapsed to a chevron at Large text with a trailing action, the label is the same', async () => {
    fontScale(2.35);
    await render(<Nav back="Settings" onBack={jest.fn()} trailing={<Text>Edit</Text>} />);
    expect(label()).toBe('Back to Settings');
    expect(screen.queryByText('Settings')).toBeNull();
    await cleanup();
    await render(<Nav back="Back" onBack={jest.fn()} trailing={<Text>Edit</Text>} />);
    expect(label()).toBe('Back');
  });
});

describe('the callers that said "Back to Back"', () => {
  test('v3 onboarding steps read "Back"', async () => {
    fontScale(1);
    await mountFlow({ mode: 'fresh', seed: draftAt('goals') });
    await screen.findByTestId('a-back');
    expect(label()).toBe('Back');
  });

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
  }, async () => { throw new Error('Nav label tests must not reach the network'); }));

  test.each<AuthVariant>(['save-plan', 'returning'])('AuthFlow %s reads "Back"', async variant => {
    fontScale(1);
    await render(<AuthFlow resources={resources()} capabilities={capabilities} notice={null} variant={variant} onBack={jest.fn()}
      onAuthenticated={jest.fn()} onRetryCapabilities={jest.fn()} />);
    expect(label()).toBe('Back');
  });
});
