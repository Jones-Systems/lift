// FPL-05: responsive code cells, unknown-result retry custody on the phone screens, route entrances, the password
// length meter and the account data screen. Everything renders against synthetic ports, a synthetic transport and a
// synthetic lifecycle API; nothing here reaches a network. Layout is driven by explicit `layout` events, so these
// tests prove the sizing rules on the rendered tree, not on a device.
import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo, StyleSheet, type ViewStyle } from 'react-native';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ApiError } from '../../src/api/client';
import type { Capabilities } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import { AccountLifecycleScreen } from '../../src/account-lifecycle/AccountLifecycleScreen';
import { EXPORT_MAX_BYTES } from '../../src/account-lifecycle/contracts';
import type { LifecycleContext } from '../../src/account-lifecycle/controller';
import { AuthFlow } from '../../src/features/auth/AuthFlow';
import { CodeCells, codeFilledAnnouncement } from '../../src/features/auth/CodeCells';
import type { IdentityPorts, PhoneAuthPort, PhoneChallenge } from '../../src/features/contract';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { t } from '../../src/features/shared/tokens';
import { TextScaleOverride } from '../../src/variants/a/theme';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const hidden = { includeHiddenElements: true } as const;
const flat = (style: unknown) => StyleSheet.flatten(style as ViewStyle) ?? {};
const pendingCleanup: (() => void)[] = [];

beforeEach(() => {
  jest.spyOn(Haptics, 'notificationAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'impactAsync').mockResolvedValue(undefined);
  jest.spyOn(Haptics, 'selectionAsync').mockResolvedValue(undefined);
});
afterEach(async () => {
  await cleanup();
  await act(async () => { pendingCleanup.splice(0).forEach(finish => finish()); });
});

/* ---------------- responsive code cells ---------------- */

function Cells({ initial = '', fontScale = 1 }: { initial?: string; fontScale?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <TextScaleOverride fontScale={fontScale}>
      <CodeCells testID="a-otp-field" value={value} onChangeText={next => setValue(next.replace(/\D/g, '').slice(0, 10))}
        error={null} shakeKey={0} />
    </TextScaleOverride>
  );
}

async function layoutCells(width: number) {
  await fireEvent(screen.getByTestId('a-otp-field-frame'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 0 } } });
}

function measuredCells(count: number) {
  const container = flat(screen.getByTestId('a-otp-field-cells', hidden).props.style);
  const block = flat(screen.getByTestId('a-otp-field').props.style);
  const cells = Array.from({ length: count }, (_, index) => flat(screen.getByTestId(`a-otp-field-cell-${index}`, hidden).props.style));
  return { container, block, cells };
}

const DIGITS: Record<6 | 7 | 10, string> = { 6: '', 7: '1234567', 10: '1234567890' };
// iPhone content widths with the 24 pt gutter: 375 pt (SE, mini), 402 pt (6.3"), 440 pt (Max).
const WIDTHS = [327, 354, 392] as const;
// Standard, xxxLarge, AX1 and AX2: every size below the Large switch, where the cells are drawn.
const SCALES = [1, 1.35, 1.65, 1.94] as const;

describe('code cells fit every iPhone width and text size', () => {
  for (const digits of [6, 7, 10] as const) {
    for (const width of WIDTHS) {
      for (const scale of SCALES) {
        test(`${digits} cells in ${width} pt at text scale ${scale}`, async () => {
          await render(<Cells initial={DIGITS[digits]} fontScale={scale} />);
          await layoutCells(width);
          const { container, block, cells } = measuredCells(digits);
          expect(container.width).toBeLessThanOrEqual(width);
          const digitWidth = Math.ceil(t.type.value.fontSize * scale * 0.7);
          const lineHeight = Math.ceil(t.type.value.lineHeight * scale);
          for (const cell of cells) {
            expect(cell.width).toBeGreaterThanOrEqual(digitWidth);
            expect(cell.height).toBeGreaterThanOrEqual(lineHeight);
          }
          const cellWidth = Number(cells[0].width);
          const gap = Number(container.columnGap);
          const perRow = Math.round((Number(container.width) + gap) / (cellWidth + gap));
          const rows = Math.ceil(digits / perRow);
          expect(block.height).toBe(rows * Number(cells[0].height) + (rows - 1) * t.space.s8);
        });
      }
    }
  }

  test('six digits keep one row of standard 48 × 56 cells at standard text on a 6.3" phone', async () => {
    await render(<Cells />);
    await layoutCells(354);
    const { container, block, cells } = measuredCells(6);
    expect(cells.every(cell => cell.width === t.space.s48 && cell.height === 56)).toBe(true);
    expect(container.width).toBe(6 * t.space.s48 + 5 * t.space.s8);
    expect(block.height).toBe(56);
  });

  test('ten digits wrap into two rows of five on a 375 pt phone instead of overflowing it', async () => {
    await render(<Cells initial="1234567890" />);
    await layoutCells(327);
    const { container, block, cells } = measuredCells(10);
    expect(container.width).toBeLessThanOrEqual(327);
    expect(container.flexWrap).toBe('wrap');
    expect(block.height).toBe(2 * Number(cells[0].height) + t.space.s8);
  });

  test('the row re-measures when its width changes, such as a rotation or a split view', async () => {
    await render(<Cells initial="1234567890" />);
    await layoutCells(392);
    expect(measuredCells(10).block.height).toBe(56);
    await layoutCells(327);
    expect(measuredCells(10).block.height).toBe(2 * 56 + t.space.s8);
  });

  test('Large text still swaps the cells for one labelled field', async () => {
    await render(<Cells fontScale={2} />);
    expect(screen.queryByTestId('a-otp-field-cells', hidden)).toBeNull();
    expect(screen.getByTestId('a-otp-field-input').props.accessibilityLabel).toBe('6-digit code');
  });
});

describe('code cell focus, autofill and announcements', () => {
  test('the focused field marks its next cell with a steady caret, and only while focused', async () => {
    await render(<Cells initial="12" />);
    expect(screen.queryByTestId('a-otp-field-cell-2-caret', hidden)).toBeNull();
    await fireEvent(screen.getByTestId('a-otp-field-input'), 'focus');
    expect(screen.getByTestId('a-otp-field-cell-2-caret', hidden)).toBeTruthy();
    expect(flat(screen.getByTestId('a-otp-field-cell-2', hidden).props.style).borderColor).toBe(t.color.action);
    await fireEvent(screen.getByTestId('a-otp-field-input'), 'blur');
    expect(screen.queryByTestId('a-otp-field-cell-2-caret', hidden)).toBeNull();
  });

  test('a paste or autofill is announced once; typing digit by digit is not', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(<Cells />);
    const input = () => screen.getByTestId('a-otp-field-input');
    await fireEvent.changeText(input(), '1');
    await fireEvent.changeText(input(), '12');
    expect(announce.mock.calls.filter(([text]) => String(text).startsWith('Code filled in'))).toHaveLength(0);
    await fireEvent.changeText(input(), '');
    await fireEvent.changeText(input(), 'Your Form code is 482913');
    expect(input().props.value).toBe('482913');
    expect(announce).toHaveBeenCalledWith(codeFilledAnnouncement(6));
    expect(announce.mock.calls.filter(([text]) => String(text).startsWith('Code filled in'))).toHaveLength(1);
    expect(input().props.accessibilityValue).toEqual({ text: '6 of 6 digits entered' });
  });
});

/* ---------------- phone: unknown-result retry custody ---------------- */

function capabilitiesWith(phone: 'unconfigured' | 'configured_unverified'): Capabilities {
  return {
    authentication: {
      emailPassword: { status: 'configured', registration: 'allowlist', passwordRecovery: 'unconfigured' },
      google: { status: 'unconfigured' }, apple: { status: 'unconfigured' }, phone: { status: phone },
      session: { transport: 'bearer', expiresInSeconds: 3600 },
    },
    transcription: { grok: { status: 'unconfigured' }, appleOnDevice: { status: 'unconfigured' } },
    purchases: { apple: { status: 'unconfigured' }, chargesEnabled: false },
    promos: { status: 'unconfigured', chargesEnabled: false },
  };
}

const json = (value: unknown, status = 200, headers = {}) => new Response(JSON.stringify(value), { status, headers });
function resources() {
  return new FormResources(new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() {}, async clear() {},
  }, async (url) => {
    const path = new URL(String(url)).pathname;
    if (path === '/api/auth/sign-in/email' || path === '/api/auth/sign-up/email') return json({}, 200, { 'set-auth-token': 'synthetic-session' });
    throw new Error(`Unexpected synthetic request: ${path}`);
  }));
}

function challengeFor(number: string): PhoneChallenge {
  return {
    challengeId: '00000000-0000-4000-8000-000000000001', phoneNumber: number, status: 'pending',
    expiresAt: new Date(Date.now() + 600_000).toISOString(), resendAfter: new Date(Date.now() + 30_000).toISOString(),
  };
}

const lost = () => new ApiError(0, 'network_unknown', 'Synthetic lost response', true);
type Call = { number?: string; code?: string; key: string };
function phonePort(script: { challenge?: (count: number) => Promise<PhoneChallenge> | null; verify?: (count: number) => Promise<unknown> | null }) {
  const calls = { challenge: [] as Call[], verify: [] as Call[] };
  const port: PhoneAuthPort & { dispose(): void } = {
    challenge: async (number, key) => {
      calls.challenge.push({ number, key });
      return (await script.challenge?.(calls.challenge.length)) ?? challengeFor(number);
    },
    resend: async challenge => challenge,
    verify: async (_challenge, code, key) => {
      calls.verify.push({ code, key });
      return script.verify?.(calls.verify.length) ?? undefined;
    },
    dispose() {},
  };
  const identity: IdentityPorts = { phoneFactory: () => port };
  return { identity, calls };
}

async function mountAuth(identity: IdentityPorts | undefined, options: { onAuthenticated?: () => void; reduceMotion?: boolean; phone?: boolean } = {}) {
  return render(
    <MotionProvider reduceMotion={options.reduceMotion ?? false}>
      <TextScaleOverride fontScale={1}>
        <AuthFlow resources={resources()} capabilities={capabilitiesWith(options.phone === false ? 'unconfigured' : 'configured_unverified')}
          identity={identity} notice={null} onAuthenticated={options.onAuthenticated ?? jest.fn()} onRetryCapabilities={jest.fn()} />
      </TextScaleOverride>
    </MotionProvider>,
  );
}

const enter = (id: string, value: string) => fireEvent.changeText(screen.getByTestId(`${id}-input`), value);
const retryNotice = 'Form couldn’t confirm the result. Retry the same action without changing it.';

async function reachCode(number = '(202) 555-0101') {
  await fireEvent.press(await screen.findByTestId('a-signin-phone'));
  await enter('a-phone-field', number);
  await fireEvent.press(screen.getByRole('button', { name: 'Text me a code' }));
  await screen.findByTestId('a-otp-field');
}

describe('an unconfirmed Verify keeps its own explicit retry', () => {
  test('editing the code never removes the retry: Retry previous check restores the code and replays the same key', async () => {
    const done = jest.fn();
    const { identity, calls } = phonePort({ verify: count => (count === 1 ? Promise.reject(lost()) : null) });
    await mountAuth(identity, { onAuthenticated: done });
    await reachCode();
    await enter('a-otp-field', '123456');
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
    await screen.findByText(retryNotice);
    expect(screen.getByRole('button', { name: 'Retry previous check' })).toBeTruthy();
    expect(screen.queryByTestId('a-otp-retry-hint')).toBeNull();

    // A new digit no longer silently strands the person: Verify pauses, says why, and the retry stays available.
    await enter('a-otp-field', '123457');
    expect(screen.getByRole('button', { name: 'Verify', disabled: true })).toBeTruthy();
    expect(screen.getByTestId('a-otp-retry-hint')).toBeTruthy();
    const retry = screen.getByRole('button', { name: 'Retry previous check' });
    expect(retry.props.accessibilityState?.disabled).not.toBe(true);
    expect(calls.verify).toHaveLength(1);

    await fireEvent.press(retry);
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(calls.verify).toHaveLength(2);
    expect(calls.verify[1]).toEqual(calls.verify[0]);
    expect(calls.verify[1].code).toBe('123456');
  });

  test('with the code unchanged, Verify and Retry previous check send the identical request', async () => {
    const { identity, calls } = phonePort({ verify: count => (count < 3 ? Promise.reject(lost()) : null) });
    await mountAuth(identity);
    await reachCode();
    await enter('a-otp-field', '654321');
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
    await screen.findByText(retryNotice);
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(calls.verify).toHaveLength(2));
    await screen.findByRole('button', { name: 'Retry previous check' });
    await fireEvent.press(screen.getByRole('button', { name: 'Retry previous check' }));
    await waitFor(() => expect(calls.verify).toHaveLength(3));
    expect(new Set(calls.verify.map(call => `${call.code}:${call.key}`)).size).toBe(1);
  });

  test('a definite rejection ends the retry: no retry control, and editing clears the code’s message', async () => {
    const rejected = new ApiError(400, 'invalid_phone_code', 'That code is not right.');
    const { identity } = phonePort({ verify: () => Promise.reject(rejected) });
    await mountAuth(identity);
    await reachCode();
    await enter('a-otp-field', '111111');
    await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
    await screen.findByTestId('a-otp-field-error');
    expect(screen.queryByRole('button', { name: 'Retry previous check' })).toBeNull();
    await enter('a-otp-field', '11111');
    expect(screen.queryByTestId('a-otp-field-error')).toBeNull();
    expect(screen.queryByText('That code is not right.')).toBeNull();
  });

  test('an unconfirmed send keeps Retry previous request after the number is edited, with the same number and key', async () => {
    const { identity, calls } = phonePort({ challenge: count => (count === 1 ? Promise.reject(lost()) : null) });
    await mountAuth(identity);
    await fireEvent.press(await screen.findByTestId('a-signin-phone'));
    await enter('a-phone-field', '(202) 555-0101');
    await fireEvent.press(screen.getByRole('button', { name: 'Text me a code' }));
    await screen.findByText(retryNotice);
    await enter('a-phone-field', '(202) 555-0199');
    expect(screen.getByRole('button', { name: 'Text me a code', disabled: true })).toBeTruthy();
    expect(screen.getByTestId('a-phone-retry-hint')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry previous request' }));
    await screen.findByTestId('a-otp-field');
    expect(calls.challenge).toHaveLength(2);
    expect(calls.challenge[1]).toEqual(calls.challenge[0]);
    expect(calls.challenge[1].number).toBe('+12025550101');
  });

  test('the resend countdown is read in words, not clock digits', async () => {
    const { identity } = phonePort({});
    await mountAuth(identity);
    await reachCode();
    const countdown = screen.getByTestId('a-resend-countdown');
    expect(String(countdown.props.children)).toMatch(/^Send a new code in 0:(29|30)$/);
    expect(countdown.props.accessibilityLabel).toMatch(/^You can send a new code in (29|30) seconds\.$/);
  });
});

/* ---------------- route entrances and the password meter ---------------- */

describe('auth route entrances', () => {
  for (const reduceMotion of [false, true]) {
    test(`each route is interactive the moment it appears (Reduce Motion ${reduceMotion ? 'on' : 'off'})`, async () => {
      const { identity } = phonePort({});
      await mountAuth(identity, { reduceMotion });
      await fireEvent.press(await screen.findByTestId('a-signin-email-link'));
      await enter('a-email-field', 'rowan@example.com');
      expect(screen.getByTestId('a-email-field-input').props.value).toBe('rowan@example.com');
      await fireEvent.press(screen.getByTestId('a-back'));
      await fireEvent.press(await screen.findByTestId('a-signin-phone'));
      await enter('a-phone-field', '2025550101');
      expect(screen.getByText('We’ll text (202) 555-0101.')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('a-back'));
      expect(await screen.findByTestId('screen-sign-in')).toBeTruthy();
    });
  }

  test('going back and forth mid-flight lands on the latest route, once', async () => {
    await mountAuth(undefined, { phone: false });
    await fireEvent.press(screen.getByTestId('a-signin-email'));
    await fireEvent.press(screen.getByTestId('a-back'));
    await fireEvent.press(screen.getByTestId('a-signin-email'));
    expect(screen.getAllByTestId('screen-email')).toHaveLength(1);
    expect(screen.queryByTestId('screen-sign-in')).toBeNull();
  });
});

describe('the new-password length meter', () => {
  const lit = () => screen.queryAllByTestId('a-password-meter-lit', hidden).length;
  test('it fills a quarter per three characters and turns to success at 12, with the hint in words', async () => {
    await mountAuth(undefined, { phone: false });
    await fireEvent.press(screen.getByTestId('a-signin-email'));
    await fireEvent.press(await screen.findByTestId('a-email-mode'));
    await screen.findByTestId('a-password-meter', hidden);
    expect(lit()).toBe(0);
    await enter('a-password-field', 'abcdef');
    expect(lit()).toBe(2);
    expect(screen.getByText('6 of 12 characters')).toBeTruthy();
    await enter('a-password-field', 'abcdefghijkl');
    expect(lit()).toBe(4);
    const segments = screen.getAllByTestId('a-password-meter-lit', hidden).map(view => flat(view.props.style).backgroundColor);
    expect(new Set(segments)).toEqual(new Set([t.color.success]));
    expect(screen.getByText('12 or more characters.')).toBeTruthy();
  });

  test('signing in shows no meter', async () => {
    await mountAuth(undefined, { phone: false });
    await fireEvent.press(screen.getByTestId('a-signin-email'));
    await screen.findByTestId('a-email-title');
    expect(screen.queryByTestId('a-password-meter', hidden)).toBeNull();
  });
});

/* ---------------- account data (lifecycle) screen ---------------- */

const REQUEST_ID = '11111111-1111-4111-8111-111111111111';
const categories = ['form_training_history', 'phone_challenges', 'purchase_proofs', 'auth_identity', 'backups', 'providers', 'activity', 'community'];
const recovery = () => ({ accountId: 'account-a', baseURL: 'https://synthetic.invalid', requestId: REQUEST_ID, commandKey: 'command-one', statusSecret: 's'.repeat(43) });
const deletion = (disabled: boolean) => ({
  requestId: REQUEST_ID, phase: disabled ? 'disabled_pending_purge' : 'awaiting_reauthentication', initiated: true, disabled,
  localPurged: false, complete: false, requestedAt: '2026-10-11T12:00:00Z', backupExpiryAt: null, billingCancellation: 'not_performed',
  reauthentication: 'password_only_qualified_source',
  // A receipt still waiting for the password has every category pending; once disabled, history is retained.
  steps: categories.map((category, index) => ({ category, status: disabled && index === 0 ? 'retained' : 'pending', retain_until_ms: null })),
});
const settings = () => ({ accountId: 'account-a', stagedAccountLifecycle: { status: 'configured_unverified', initiation: true,
  passwordActionReauthentication: true, phoneActionReauthentication: false, oauthActionReauthentication: false,
  wholeAccountDeletionComplete: false, exportMaxBytes: EXPORT_MAX_BYTES, billingCancellation: 'not_performed' } });

function lifecycle(overrides: { saved?: unknown; settings?: unknown } = {}) {
  const calls: string[] = [];
  let saved: unknown = overrides.saved ?? null;
  const context: LifecycleContext = {
    accountId: 'account-a', sessionKey: 'session-a', isCurrent: () => true, actionsQualified: true,
    api: {
      baseURL: 'https://synthetic.invalid',
      settings: async () => overrides.settings ?? settings(),
      grant: async purpose => { calls.push('grant'); return { grant: 'g'.repeat(43), purpose, method: 'password', expiresAt: '2099-01-01T00:00:00Z' }; },
      export: async () => { calls.push('export'); throw new Error('unused'); },
      initiate: async () => { calls.push('initiate'); return deletion(false); },
      confirm: async () => { calls.push('confirm'); return deletion(true); },
      status: async () => { calls.push('status'); return deletion(false); },
    },
    onAccessDisabled: async () => { calls.push('access-disabled'); },
    receipts: { load: async () => saved, save: async receipt => { calls.push('save'); saved = receipt; } },
    createReceipt: async () => recovery(),
    deliverExport: async () => 'delivered',
  };
  return { context, calls };
}

const factValue = (key: string) => String(screen.getByTestId(`lifecycle-fact-${key}`).props.accessibilityLabel);

describe('account data screen', () => {
  test('ready: four distinct facts, an export card and a two-step danger zone starting at review', async () => {
    const { context } = lifecycle();
    await render(<AccountLifecycleScreen context={context} onBack={jest.fn()} />);
    await screen.findByText('Review what happens before continuing.');
    expect(factValue('access')).toBe('Account access: Active');
    expect(factValue('erasure')).toBe('Erasure: Not requested');
    expect(factValue('backups')).toMatch(/^Backups: Expiry unknown/);
    expect(factValue('billing')).toMatch(/^Billing: Not cancelled/);
    expect(screen.getByTestId('lifecycle-export-card')).toBeTruthy();
    expect(screen.getByTestId('lifecycle-danger')).toBeTruthy();
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
    expect(screen.getAllByTestId('lifecycle-password')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Start deletion request' }).props.accessibilityState?.disabled).toBe(false);
    expect(screen.queryByTestId('lifecycle-receipt')).toBeNull();
  });

  test('review → confirm → disabled keeps the exact controller sequence and shows an unmistakable receipt', async () => {
    const { context, calls } = lifecycle();
    await render(<AccountLifecycleScreen context={context} onBack={jest.fn()} />);
    await screen.findByText('Review what happens before continuing.');
    await fireEvent.press(screen.getByRole('button', { name: 'Start deletion request' }));
    await screen.findByText('Step 2 of 2');
    expect(calls).toEqual(['save', 'initiate']);
    // The one password field moved into the confirmation step.
    expect(screen.getAllByTestId('lifecycle-password')).toHaveLength(1);
    expect(screen.getByTestId('lifecycle-receipt-id').props.children).toBe(`Request ${REQUEST_ID}`);
    expect(screen.getByTestId('lifecycle-receipt-phase').props.children).toBe('Waiting for verification');
    expect(String(screen.getByTestId('lifecycle-receipt-step-form_training_history').props.accessibilityLabel)).toBe('Training history: Pending');
    // Export is hidden while a request is open, so the one password field is the confirmation's.
    expect(screen.queryByTestId('lifecycle-export-card')).toBeNull();
    expect(factValue('access')).toBe('Account access: Active until you confirm with your password');

    const confirm = () => screen.getByRole('button', { name: 'Disable account and request erasure' });
    expect(confirm().props.accessibilityState?.disabled).toBe(true);
    await enter('lifecycle-password', 'synthetic-password');
    expect(confirm().props.accessibilityState?.disabled).toBe(true);
    await enter('lifecycle-confirmation', 'DELETE');
    expect(confirm().props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(confirm());
    await waitFor(() => expect(factValue('access')).toBe('Account access: Disabled'));
    expect(calls).toEqual(['save', 'initiate', 'grant', 'confirm', 'access-disabled']);
    expect(screen.getByText('Access disabled. Server cleanup is pending.')).toBeTruthy();
    expect(String(screen.getByTestId('lifecycle-receipt-step-form_training_history').props.accessibilityLabel)).toBe('Training history: Retained');
    expect(screen.getByText('Training history · retained')).toBeTruthy();
    expect(screen.getByText('Not performed')).toBeTruthy();
    expect(screen.queryByTestId('lifecycle-password')).toBeNull();
    expect(screen.getByRole('button', { name: 'Check deletion status' })).toBeTruthy();
  });

  test('unavailable settings say so and keep every action off', async () => {
    const { context, calls } = lifecycle({ settings: { accountId: 'account-a' } });
    await render(<AccountLifecycleScreen context={context} onBack={jest.fn()} />);
    await screen.findByText('Account deletion requires a supported service, password sign-in and secure receipt storage.');
    expect(screen.getByText('Account deletion is unavailable. Secure recovery receipt storage and a configured service are required.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start deletion request' }).props.accessibilityState?.disabled).toBe(true);
    expect(screen.queryByTestId('lifecycle-password')).toBeNull();
    expect(calls).toEqual([]);
  });

  test('a retained request with an unknown result offers only a status check and marks access unconfirmed', async () => {
    const { context, calls } = lifecycle({ saved: recovery() });
    await render(<AccountLifecycleScreen context={context} onBack={jest.fn()} />);
    await screen.findByText('A retained deletion request needs a status check before any further action.');
    expect(factValue('access')).toMatch(/Unconfirmed/);
    expect(screen.queryByRole('button', { name: 'Start deletion request' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Check deletion status' }));
    await screen.findByText('Step 2 of 2');
    expect(calls).toEqual(['status']);
  });
});
