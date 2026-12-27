import React from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { bodyPrivacySummary } from '../../src/body';
import type { SettingsSlotContext } from '../../src/features/contract';
import { MC } from '../../src/features/movement/copy';
import { SettingsScreen } from '../../src/settings/SettingsScreen';

afterEach(async () => { await cleanup(); });

async function openPrivacy(bodyScan: boolean) {
  const ctx = {
    account: { accountId: 'synthetic', appAccountToken: 'synthetic-token',
      onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null },
      profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] },
      preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
        coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false } },
    appMode: 'basic', settings: null, capabilities: null, entitlements: null, resources: { api: { baseURL: 'https://form.renderer.invalid' } },
    openBody: () => undefined, bodyPrivacy: bodyPrivacySummary(undefined, { bodyScan }),
  } as unknown as SettingsSlotContext;
  await render(<SettingsScreen {...ctx} />);
  await fireEvent.press(screen.getByTestId('a-row-privacy'));
  expect(screen.getByTestId('screen-settings-privacy')).toBeTruthy();
}

test('Form Check says when it saves and how to delete, using the names on its own buttons', async () => {
  await openPrivacy(false);
  const formCheck = within(screen.getByTestId('a-form-check-privacy'));
  const save = formCheck.getByText(new RegExp(`Nothing, unless you tap ${MC.save}\\.`));
  expect(save.props.children).toMatch(/lift category, the date, whether you filmed the set live or chose a video, any links to a workout or set, and your rep count if you confirmed one/);
  expect(save.props.children).toMatch(/Older checks may still contain earlier measurements, scores and coaching notes/);
  expect(formCheck.getByText(new RegExp(`Open it from Progress or from its workout, then tap ${MC.delete}\\.`))).toBeTruthy();
});

test('Body Scan saving is described only in a build that offers Body Scan', async () => {
  await openPrivacy(false);
  expect(screen.queryByTestId('a-body-scan-privacy')).toBeNull();
  await cleanup();
  await openPrivacy(true);
  const scan = within(screen.getByTestId('a-body-scan-privacy'));
  // Button names from body/ScanResult.tsx and body/BodyFlow.tsx.
  expect(scan.getByText(/Nothing, unless you tap Save to profile\./)).toBeTruthy();
  expect(scan.getByText(/tap Delete saved scan\./)).toBeTruthy();
  expect(scan.queryByText(/Form Check can use|adjust what it expects/i)).toBeNull();
});

test('the page has no internal notes and never says saved results are unavailable', async () => {
  await openPrivacy(true);
  expect(screen.queryByText(/verified|persistence|qualified|capabilit/i)).toBeNull();
  expect(screen.queryByText('Save measurements and results')).toBeNull();
  expect(screen.getByText('Save lengths you enter')).toBeTruthy();
});
