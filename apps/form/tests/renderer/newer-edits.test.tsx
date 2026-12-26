import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { add, closed, openSettings, press, shows } from './editable-account';

// Edits made while a save is unconfirmed. Every edit sheet follows the one rule in features/shared/edits.tsx.
beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); });

type Fixture = Awaited<ReturnType<typeof openSettings>>;
const retry = async () => { await fireEvent.press(screen.getByRole('button', { name: 'Try again' })); };
const sent = (f: Fixture) => f.writes.map(write => write.body);
const otherDevice = (f: Fixture, key: 'profile' | 'preferences', changes: object) => {
  Object.assign(f.account, { [key]: { ...f.account[key], ...changes, revision: f.account[key].revision + 1 } });
};
const changedElsewhere = () => expect(screen.getAllByText(/changed on another device/).length).toBeGreaterThan(0);
/** Body, coach and work-around details are edited on the Account screen. */
const openAccountSheet = async (row: string) => {
  const f = await openSettings();
  await press(row);
  await press(row);
  return f;
};

// lose-request: the first save never arrived. lose-reply: it was stored, but the answer was lost.
describe.each(['lose-request', 'lose-reply'] as const)('Try again after %s', reply => {
  test('body: a unit change made before the retry is saved after the first one', async () => {
    const f = await openAccountSheet('a-row-body');
    f.replies.push(reply);
    await press('a-edit-body-units-imperial'); await press('a-edit-body-save');
    await press('a-edit-body-units-metric');
    await retry();
    expect(sent(f)).toEqual([
      { heightUnit: 'ft-in', loadUnit: 'lb', expectedRevision: 7 }, { heightUnit: 'ft-in', loadUnit: 'lb', expectedRevision: 7 },
      { heightUnit: 'cm', loadUnit: 'kg', expectedRevision: 8 }]);
    expect(f.account.preferences).toMatchObject({ heightUnit: 'cm', loadUnit: 'kg', revision: 9 });
    expect(screen.queryByTestId('a-edit-body-sheet')).toBeNull();
  });

  test('body: a weight entered while the unit change is unconfirmed is saved with it', async () => {
    const f = await openAccountSheet('a-row-body');
    f.replies.push(reply);
    await press('a-edit-body-units-imperial'); await press('a-edit-body-save');
    await add('Weight, lb');
    await retry();
    expect(f.account.profile).toMatchObject({ weightKg: 70, heightCm: null, revision: 5 });
    expect(f.account.preferences).toMatchObject({ loadUnit: 'lb', revision: 8 });
    expect(f.writes).toHaveLength(3);
    expect(screen.queryByTestId('a-edit-body-sheet')).toBeNull();
  });

  test('body: a weight changed again after an unconfirmed weight is saved', async () => {
    const f = await openAccountSheet('a-row-body');
    f.replies.push(reply);
    await add('Weight, kg'); await press('a-edit-body-save');
    await add('Weight, kg');
    await retry();
    expect(sent(f)).toEqual([{ weightKg: 70, expectedRevision: 4 }, { weightKg: 70, expectedRevision: 4 },
      { weightKg: 70.5, expectedRevision: 5 }]);
    expect(screen.queryByTestId('a-edit-body-sheet')).toBeNull();
  });

  test('details: a newer age is saved after the first one', async () => {
    const f = await openSettings();
    f.replies.push(reply);
    await press('a-row-age'); await add('Age, years'); await press('a-age-save');
    await add('Age, years');
    await retry();
    expect(sent(f)).toEqual([{ age: 41, expectedRevision: 4 }, { age: 41, expectedRevision: 4 }, { age: 42, expectedRevision: 5 }]);
    closed('age');
    shows('a-row-age', '42');
  });

  test('details: changing the answer back is saved too', async () => {
    const f = await openSettings();
    f.replies.push(reply);
    await press('a-row-schedule'); await press('a-days-5'); await press('a-schedule-save');
    await press('a-days-3');
    await retry();
    expect(f.account.preferences).toMatchObject({ trainingDaysPerWeek: 3, revision: 9 });
    closed('schedule');
    shows('a-row-schedule', '3 days');
  });

  test('details: Save changes instead of Try again settles the first save too', async () => {
    const f = await openSettings();
    f.replies.push(reply);
    await press('a-row-schedule'); await press('a-days-5'); await press('a-schedule-save');
    await press('a-minutes-60'); await press('a-schedule-save');
    expect(sent(f)).toEqual([{ trainingDaysPerWeek: 5, expectedRevision: 7 }, { trainingDaysPerWeek: 5, expectedRevision: 7 },
      { sessionMinutes: 60, expectedRevision: 8 }]);
    closed('schedule');
  });

  test('coach and work-around: the newer choice is saved', async () => {
    const f = await openAccountSheet('a-row-coach');
    f.replies.push(reply);
    await fireEvent.press(screen.getByText('Warm and encouraging')); await fireEvent.press(screen.getByText('Save changes'));
    await fireEvent.press(screen.getByText('Explain the why'));
    await retry();
    expect(f.account.preferences).toMatchObject({ coachVoice: 'calm', communication: 'detailed', revision: 9 });
    shows('a-row-coach', 'Explain the why');

    f.replies.push(reply);
    await press('a-row-injury');
    await fireEvent.press(screen.getByText('Knee')); await press('a-check-yes'); await fireEvent.press(screen.getByText('Save changes'));
    await fireEvent.press(screen.getByText('Neck')); await press('a-check-no');
    await retry();
    expect(JSON.parse(f.account.profile.injuryHistory)).toMatchObject({ areas: ['neck', 'knee'], worsening: 'no' });
    expect(f.account.profile.revision).toBe(6);
    shows('a-row-injury', 'Neck, knee');
  });
});

describe('a newer value from another device is never overwritten unseen', () => {
  test('body: only the weight that was edited is sent, and the other device’s height stays', async () => {
    const f = await openAccountSheet('a-row-body');
    f.replies.push('lose-request');
    await add('Weight, kg'); await press('a-edit-body-save');
    await add('Height, cm');
    otherDevice(f, 'profile', { weightKg: 81 });
    await retry();
    changedElsewhere();
    expect(f.account.profile).toMatchObject({ weightKg: 81, heightCm: null });
    // The latest weight is shown, and the height entered since is still there to save.
    expect(screen.getByText('81')).toBeTruthy();
    expect(screen.getByText('170')).toBeTruthy();
    await press('a-edit-body-save');
    expect(f.account.profile).toMatchObject({ weightKg: 81, heightCm: 170 });
    expect(screen.queryByTestId('a-edit-body-sheet')).toBeNull();
  });

  test('details: the first save landed, then another device changed the answer edited since', async () => {
    const f = await openSettings();
    f.replies.push('lose-reply');
    await press('a-row-schedule'); await press('a-days-5'); await press('a-schedule-save');
    await press('a-minutes-60');
    otherDevice(f, 'preferences', { sessionMinutes: 45 });
    await retry();
    changedElsewhere();
    expect(f.writes).toHaveLength(2);
    expect(f.account.preferences).toMatchObject({ trainingDaysPerWeek: 5, sessionMinutes: 45 });
    expect(screen.getByTestId('a-minutes-60')).toBeChecked();
    await press('a-schedule-save'); // Told about it, the person chooses to save theirs.
    expect(sent(f)[2]).toEqual({ sessionMinutes: 60, expectedRevision: 9 });
    closed('schedule');
  });

  test('details: another device replaced the answer the first save sent', async () => {
    const f = await openSettings();
    f.replies.push('lose-reply');
    await press('a-row-age'); await add('Age, years'); await press('a-age-save');
    await add('Age, years');
    otherDevice(f, 'profile', { age: 50 });
    await retry();
    changedElsewhere();
    expect(f.writes).toHaveLength(2);
    expect(f.account.profile.age).toBe(50);
    expect(screen.getByLabelText('Increase Age, years')).toBeTruthy();
  });
});

test('a retry that is still unconfirmed keeps the newer edit and the first save’s retry', async () => {
  const f = await openSettings();
  f.replies.push('lose-reply', 'lose-request');
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  await add('Age, years');
  await retry();
  expect(sent(f)).toHaveLength(2);
  await retry();
  expect(sent(f).at(-1)).toEqual({ age: 42, expectedRevision: 5 });
  closed('age');
  shows('a-row-age', '42');
});

test('an answer that cannot be saved waits on the sheet while the first save is confirmed', async () => {
  const f = await openSettings();
  f.replies.push('lose-reply');
  await press('a-row-name');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), 'Robin'); await press('a-name-save');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), ' ');
  await retry();
  expect(sent(f)).toEqual([{ name: 'Robin', expectedRevision: 4 }, { name: 'Robin', expectedRevision: 4 }]);
  expect(screen.getByTestId('a-name-sheet')).toBeTruthy();
  expect(screen.getByTestId('a-name-save')).toBeDisabled();
});

test('closing the sheet during a retry sends nothing more', async () => {
  const f = await openSettings();
  let release!: () => void;
  f.replies.push('lose-request');
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  await add('Age, years');
  f.holds.push(new Promise(resolve => { release = resolve; }));
  await retry();
  await press('a-age-close');
  await act(async () => { release(); });
  expect(sent(f)).toEqual([{ age: 41, expectedRevision: 4 }, { age: 41, expectedRevision: 4 }]);
  shows('a-row-age', '41');
});
