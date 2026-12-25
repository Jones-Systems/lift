import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Preferences, Profile } from '../../src/api/domain';
import { ApiError } from '../../src/api/transport';
import type { SaveResult } from '../../src/features/contract';
import { BodySheet } from '../../src/features/account/AccountScreens';
import { FoundationProvider } from '../../src/features/shared/foundation';

// The body editor saves in two phases (units, then measurements) and reports partial and unconfirmed outcomes separately.

const flush = async () => { await act(async () => { await new Promise(resolve => setImmediate(resolve)); }); };
const tap = async (testID: string) => { await fireEvent.press(screen.getByTestId(testID)); await flush(); };
const state = (testID: string) => screen.getByTestId(testID).props.accessibilityState as Record<string, unknown> | undefined;
/** All text at or under a node: its own children when it is a Text, plus every Text inside it. */
const text = (testID: string) => {
  const node = screen.getByTestId(testID);
  const own = typeof node.props.children === 'string' ? [node.props.children] : [];
  return [...own, ...within(node).queryAllByText(/./).map(child => child.props.children)].flat().join(' ');
};

const profile = (over: Partial<Profile> = {}): Profile => ({ revision: 4, name: 'Sam', age: 40, heightCm: 170, weightKg: 70,
  trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'], ...over });
const preferences = (over: Partial<Preferences> = {}): Preferences => ({ revision: 7, appMode: 'basic', mascot: 'none',
  animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3,
  sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false, ...over });
const refused = () => new ApiError(422, 'validation_failed', 'Synthetic refusal');

/* ---------------- body details: units first, then measurements ---------------- */

type Ports = {
  savePreferences: jest.Mock<(changes: Partial<Omit<Preferences, 'revision'>>) => Promise<SaveResult<Preferences>>>;
  saveProfile: jest.Mock<(changes: Partial<Omit<Profile, 'revision'>>) => Promise<SaveResult<Profile>>>;
};
const savedPrefs = (changes: Partial<Preferences>): SaveResult<Preferences> => ({ status: 'saved', value: preferences({ ...changes, revision: 8 }) });
const savedProfile = (changes: Partial<Profile>): SaveResult<Profile> => ({ status: 'saved', value: profile({ ...changes, revision: 5 }) });

function ports(prefs: (changes: Partial<Preferences>) => Promise<SaveResult<Preferences>>,
  prof: (changes: Partial<Profile>) => Promise<SaveResult<Profile>> = async changes => savedProfile(changes)): Ports {
  return { savePreferences: jest.fn(prefs), saveProfile: jest.fn(prof) };
}

function renderBody(p: Ports, over: { onClose?: () => void } = {}) {
  const onClose = over.onClose ?? jest.fn();
  return render(
    <FoundationProvider reduceMotion scopeKey="body">
      <BodySheet visible profile={profile()} preferences={preferences()} onClose={onClose}
        savePreferences={p.savePreferences} saveProfile={p.saveProfile} />
    </FoundationProvider>,
  );
}

describe('BodySheet partial and unknown saves', () => {
  test('Save waits for a change', async () => {
    const p = ports(async changes => savedPrefs(changes));
    await renderBody(p);
    expect(state('a-edit-body-save')).toMatchObject({ disabled: true });
    await tap('a-edit-body-units-imperial');
    expect(state('a-edit-body-save')).toMatchObject({ disabled: false });
    await tap('a-edit-body-units-metric');
    expect(state('a-edit-body-save')).toMatchObject({ disabled: true });
  });

  test('an unconfirmed unit change says so per phase, holds Save, and Try again replays the exact unit retry', async () => {
    const exactRetry = jest.fn(async (): Promise<SaveResult<Preferences>> => savedPrefs({ heightUnit: 'ft-in', loadUnit: 'lb' }));
    const p = ports(async () => ({ status: 'unknown', retry: exactRetry }));
    const onClose = jest.fn();
    await renderBody(p, { onClose });
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(p.savePreferences.mock.calls).toEqual([[{ heightUnit: 'ft-in', loadUnit: 'lb' }]]);
    expect(p.saveProfile).not.toHaveBeenCalled();
    expect(text('a-edit-body-units-status')).toContain('Units: change to feet and pounds not confirmed');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: not sent yet');
    expect(text('a-edit-body-notice')).toContain('We couldn’t confirm your unit change');
    expect(screen.queryByText(/changed on another device/)).toBeNull();
    // While the unit change is unconfirmed, a new Save cannot send a second, different write.
    expect(state('a-edit-body-save')).toMatchObject({ disabled: true });
    await tap('a-edit-body-retry');
    expect(exactRetry).toHaveBeenCalledTimes(1);
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile.mock.calls).toEqual([[{ weightKg: 70.5 }]]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('units saved, measurements unknown: the units line confirms the save and Try again replays only the profile retry', async () => {
    const profileRetry = jest.fn(async (): Promise<SaveResult<Profile>> => savedProfile({}));
    const p = ports(async changes => savedPrefs(changes), async () => ({ status: 'unknown', retry: profileRetry }));
    const onClose = jest.fn();
    await renderBody(p, { onClose });
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(text('a-edit-body-units-status')).toContain('Units: saved as feet and pounds');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: not confirmed');
    expect(text('a-edit-body-notice')).toContain('Your units are saved. We couldn’t confirm your height and weight.');
    await tap('a-edit-body-retry');
    expect(profileRetry).toHaveBeenCalledTimes(1);
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('units saved, measurements refused: the sheet stays, says what saved, and a new Save never resends the units', async () => {
    let first = true;
    const p = ports(async changes => savedPrefs(changes), async changes => {
      if (first) { first = false; return { status: 'failed', error: refused() }; }
      return savedProfile(changes);
    });
    const onClose = jest.fn();
    await renderBody(p, { onClose });
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(text('a-edit-body-units-status')).toContain('Units: saved as feet and pounds');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: didn’t save');
    expect(onClose).not.toHaveBeenCalled();
    await tap('a-edit-body-retry');
    expect(p.savePreferences).toHaveBeenCalledTimes(1);
    expect(p.saveProfile).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('a unit change rejected as stale reloads the units and sends no measurements', async () => {
    const p = ports(async () => ({ status: 'stale', latest: preferences({ revision: 9 }) }));
    await renderBody(p);
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(p.saveProfile).not.toHaveBeenCalled();
    expect(text('a-edit-body-units-status')).toContain('Units: changed on another device');
    expect(screen.queryByTestId('a-edit-body-retry')).toBeNull();
    expect(screen.getByTestId('a-edit-body-units-metric').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('a refused unit change sends no measurements, and Try again sends both', async () => {
    let first = true;
    const p = ports(async changes => {
      if (first) { first = false; return { status: 'failed', error: refused() }; }
      return savedPrefs(changes);
    });
    const onClose = jest.fn();
    await renderBody(p, { onClose });
    await fireEvent.press(screen.getByLabelText('Increase Weight, kg'));
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(p.saveProfile).not.toHaveBeenCalled();
    expect(text('a-edit-body-units-status')).toContain('Units: didn’t save');
    expect(text('a-edit-body-measurements-status')).toContain('Height and weight: not sent yet');
    await tap('a-edit-body-retry');
    expect(p.savePreferences).toHaveBeenCalledTimes(2);
    expect(p.saveProfile.mock.calls).toEqual([[{ weightKg: 70.5 }]]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('each save sends only what changed', async () => {
    const units = ports(async changes => savedPrefs(changes));
    const view = await renderBody(units);
    await tap('a-edit-body-units-imperial');
    await tap('a-edit-body-save');
    expect(units.savePreferences).toHaveBeenCalledTimes(1);
    expect(units.saveProfile).not.toHaveBeenCalled();
    await view.unmount();
    const height = ports(async changes => savedPrefs(changes));
    await renderBody(height);
    await fireEvent.press(screen.getByLabelText('Increase Height, cm'));
    await tap('a-edit-body-save');
    expect(height.saveProfile.mock.calls).toEqual([[{ heightCm: 171 }]]);
    expect(height.savePreferences).not.toHaveBeenCalled();
  });
});
