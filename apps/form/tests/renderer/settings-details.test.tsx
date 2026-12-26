import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, screen } from '@testing-library/react-native';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { PREFERENCES, PROFILE, add, closed, openSettings, press, shows, type Write } from './editable-account';

beforeEach(() => { jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); });
afterEach(async () => { await cleanup(); });

const cases: { detail: string; edit: () => Promise<void>; path: string; body: Write['body']; value: string }[] = [
  { detail: 'name', path: PROFILE, body: { name: 'Robin', expectedRevision: 4 }, value: 'Robin',
    edit: async () => { await fireEvent.changeText(screen.getByTestId('a-name-field-input'), '  Robin '); } },
  { detail: 'age', path: PROFILE, body: { age: 41, expectedRevision: 4 }, value: '41', edit: () => add('Age, years') },
  { detail: 'experience', path: PROFILE, value: 'Regular, most weeks',
    body: { trainingBackground: 'regular', trainingContext: 'Rowing and climbing', expectedRevision: 4 },
    edit: async () => { await press('a-exp-regular'); await fireEvent.changeText(screen.getByTestId('a-exp-notes-input'), 'Rowing and climbing'); } },
  { detail: 'goals', path: PROFILE, body: { goals: ['stronger', 'build-muscle'], expectedRevision: 4 }, value: 'Get stronger, Build muscle',
    edit: () => press('a-goal-4') },
  { detail: 'schedule', path: PREFERENCES, body: { trainingDaysPerWeek: 4, sessionMinutes: 60, expectedRevision: 7 }, value: '4 days · 60 min',
    edit: async () => { await press('a-days-4'); await press('a-minutes-60'); } },
  { detail: 'equipment', path: PREFERENCES, body: { equipment: ['dumbbells', 'bands'], expectedRevision: 7 }, value: 'Dumbbells, Bands',
    edit: () => press('a-equipment-bands') },
];

test.each(cases)('$detail saves only its own field and Settings shows the new value', async ({ detail, edit, path, body, value }) => {
  const f = await openSettings();
  await press(`a-row-${detail}`);
  expect(screen.queryByTestId('screen-account')).toBeNull();
  await edit();
  expect(f.writes).toEqual([]);
  await press(`a-${detail}-save`);
  expect(f.writes).toEqual([{ path, body }]);
  closed(detail);
  shows(`a-row-${detail}`, value);
});

test.each(cases)('closing $detail saves nothing and forgets the edit', async ({ detail, edit }) => {
  const f = await openSettings();
  const before = JSON.stringify(f.account);
  await press(`a-row-${detail}`);
  await edit();
  await press(`a-${detail}-close`);
  closed(detail);
  await press(`a-row-${detail}`);
  await press(`a-${detail}-save`); // Nothing differs from the saved answer, so nothing is sent.
  closed(detail);
  expect(f.writes).toEqual([]);
  expect(JSON.stringify(f.account)).toBe(before);
});

test('the saved name also replaces the name in the Settings heading', async () => {
  await openSettings();
  await press('a-row-name');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), 'Robin');
  await press('a-name-save');
  expect(screen.getByText('Robin · rowan@example.invalid')).toBeTruthy();
});

test.each(['', '   '])('a person whose sign-in provider sent the name "%s" can add one', async sent => {
  const f = await openSettings(sent);
  expect(screen.getByTestId('a-settings-identity')).toHaveTextContent('rowan@example.invalid');
  shows('a-row-name', 'Not set');
  await press('a-row-name');
  expect(screen.getByTestId('a-name-save')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), 'Robin');
  await press('a-name-save');
  expect(f.writes).toEqual([{ path: PROFILE, body: { name: 'Robin', expectedRevision: 4 } }]);
  closed('name');
  shows('a-row-name', 'Robin');
});

test('age can be withdrawn, and an empty name or no goals cannot be saved', async () => {
  const f = await openSettings();
  await press('a-row-age'); await press('a-age-clear'); await press('a-age-save');
  expect(f.writes).toEqual([{ path: PROFILE, body: { age: null, expectedRevision: 4 } }]);
  shows('a-row-age', 'Not shared');
  await press('a-row-name');
  await fireEvent.changeText(screen.getByTestId('a-name-field-input'), '   ');
  expect(screen.getByTestId('a-name-save')).toBeDisabled();
  await press('a-name-close');
  await press('a-row-goals'); await press('a-goal-1');
  expect(screen.getByTestId('a-goals-save')).toBeDisabled();
  expect(f.writes).toHaveLength(1);
});

test('Work around asks again whether it is getting worse, and takes the answer back once the person has been seen', async () => {
  const f = await openSettings();
  const injury = (worsening: string | null, areas = ['knee']) => JSON.stringify({ format: 'form.injury.v1', areas, worsening, note: '' });
  await press('a-row-injury');
  expect(screen.queryByTestId('a-check-no')).toBeNull();
  await fireEvent.press(screen.getByText('Knee'));
  expect(screen.getByTestId('a-injuries-save')).toBeDisabled();
  await press('a-check-yes');
  expect(screen.getByTestId('a-injury-pause')).toHaveTextContent(/checked by a clinician.*load your knee.*once you’ve been seen/);
  await press('a-injuries-save');
  await press('a-row-injury');
  expect(screen.getByTestId('a-check-yes')).toBeChecked();
  await fireEvent.press(screen.getByText('Neck')); // An answer about the knee says nothing about the neck.
  expect(screen.getByTestId('a-injuries-save')).toBeDisabled();
  await fireEvent.press(screen.getByText('Neck'));
  await press('a-check-no');
  expect(screen.queryByTestId('a-injury-pause')).toBeNull();
  await press('a-injuries-save');
  closed('injuries');
  await press('a-row-injury');
  await fireEvent.press(screen.getAllByText('Knee').at(-1)!); // The row behind the sheet says Knee too.
  await press('a-injuries-save');
  expect(f.writes.map(write => write.body.injuryHistory)).toEqual([injury('yes'), injury('no'), injury(null, [])]);
});

test('Body weight only and equipment replace each other', async () => {
  const f = await openSettings();
  await press('a-row-equipment'); await press('a-equipment-bodyweight');
  expect(screen.getByTestId('a-equipment-dumbbells')).not.toBeChecked();
  await press('a-equipment-save');
  await press('a-row-equipment'); await press('a-equipment-bands'); await press('a-equipment-save');
  expect(f.writes.map(write => write.body.equipment)).toEqual([['bodyweight'], ['bands']]);
});

test('an edit made against an older answer loads the latest, keeps the edit and saves on confirmation', async () => {
  const f = await openSettings();
  await press('a-row-schedule');
  await press('a-days-5');
  f.account.preferences = { ...f.account.preferences, sessionMinutes: 45, revision: 8 }; // another device
  await press('a-schedule-save');
  expect(screen.getByText('This changed on another device. We’ve loaded the latest, so check it and save again.')).toBeTruthy();
  expect(screen.getByTestId('a-days-5')).toBeChecked();
  expect(screen.getByTestId('a-minutes-45')).toBeChecked();
  await press('a-schedule-save');
  expect(f.writes.map(write => write.body)).toEqual([
    { trainingDaysPerWeek: 5, expectedRevision: 7 }, { trainingDaysPerWeek: 5, expectedRevision: 8 }]);
  closed('schedule');
  shows('a-row-schedule', '5 days · 45 min');
});

test.each(['lose-request', 'lose-reply'] as const)('an unconfirmed save (%s) is retried unchanged and settles once', async (reply) => {
  const f = await openSettings();
  f.replies.push(reply);
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  expect(screen.getByTestId('a-age-sheet')).toBeTruthy();
  expect(screen.getByText(/could not be confirmed/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(f.writes.map(write => write.body)).toEqual([{ age: 41, expectedRevision: 4 }, { age: 41, expectedRevision: 4 }]);
  closed('age');
  shows('a-row-age', '41');
  expect(f.account.profile).toMatchObject({ age: 41, revision: 5 });
});

test.each(['lose-request', 'lose-reply'] as const)('a mode change whose answer was lost (%s) is not blamed on another device', async reply => {
  const f = await openSettings();
  f.replies.push(reply);
  await press('a-mode-advanced');
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.queryByText(/another device/)).toBeNull();
  expect(screen.getByTestId('a-mode-advanced')).toBeChecked();
  expect(f.account.preferences).toMatchObject({ appMode: 'advanced', revision: 8 });
});

test('a mode change whose answer was lost still says when another device changed the settings since', async () => {
  const f = await openSettings();
  f.replies.push('lose-reply');
  await press('a-mode-advanced');
  f.account.preferences = { ...f.account.preferences, sessionMinutes: 45, revision: 9 }; // another device
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText(/another device/)).toBeTruthy();
  shows('a-row-schedule', '3 days · 45 min');
});

test('closing an unconfirmed save shows what the account really holds', async () => {
  const f = await openSettings();
  f.replies.push('lose-reply');
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  shows('a-row-age', '40');
  await press('a-age-close');
  closed('age');
  shows('a-row-age', '41');
  expect(f.writes).toHaveLength(1);
});

test('a refused save explains itself, keeps the edit and leaves the saved answer alone', async () => {
  const f = await openSettings();
  f.replies.push('refuse');
  await press('a-row-equipment'); await press('a-equipment-barbell'); await press('a-equipment-save');
  expect(screen.getByText('That answer was refused.')).toBeTruthy();
  expect(screen.getByTestId('a-equipment-barbell')).toBeChecked();
  shows('a-row-equipment', 'Dumbbells');
  expect(f.account.preferences.equipment).toEqual(['dumbbells']);
  await press('a-equipment-save');
  closed('equipment');
  shows('a-row-equipment', 'Dumbbells, Barbell');
});

test('an answer changed while its save is in flight stays open for another save', async () => {
  const f = await openSettings();
  let release!: () => void;
  f.holds.push(new Promise(resolve => { release = resolve; }));
  await press('a-row-age'); await add('Age, years'); await press('a-age-save');
  await add('Age, years');
  await act(async () => { release(); });
  expect(screen.getByTestId('a-age-sheet')).toBeTruthy();
  await press('a-age-save');
  expect(f.writes.map(write => write.body)).toEqual([{ age: 41, expectedRevision: 4 }, { age: 42, expectedRevision: 5 }]);
  closed('age');
  shows('a-row-age', '42');
});

test('Your week opens from Settings and returns there', async () => {
  // Jest cannot load the lazy import. Use the same plan reader and the bound session.
  const port = jest.spyOn(FormResources.prototype, 'sourceTraining').mockImplementation(async function (this: FormResources) {
    const session = this.sessionRequest();
    return createSourceTrainingResources(session.request, () => expect(session.isCurrent()).toBe(true));
  });
  try {
    await openSettings();
    await press('a-row-week');
    expect(await screen.findByTestId('a-week-row-2027-03-03')).toHaveTextContent('Upper', { exact: false });
    await press('a-back');
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
  } finally { port.mockRestore(); }
});

test('Body details, Work around and Coach style open and save on Settings, not on another page', async () => {
  const f = await openSettings();
  const stillOnSettings = () => {
    expect(screen.queryByTestId('screen-account')).toBeNull();
    expect(screen.getByTestId('screen-settings')).toBeTruthy();
  };
  await press('a-row-body');
  stillOnSettings();
  await add('Height, cm'); await add('Weight, kg');
  await press('a-edit-body-save');
  expect(screen.queryByTestId('a-edit-body-sheet')).toBeNull();
  shows('a-row-body', '170 cm');

  await press('a-row-injury');
  stillOnSettings();
  await fireEvent.press(screen.getByText('Knee')); await press('a-check-no');
  await fireEvent.press(screen.getByText('Save changes'));
  expect(screen.queryByTestId('a-injury-close')).toBeNull();
  shows('a-row-injury', 'Knee');

  await press('a-row-coach');
  stillOnSettings();
  await fireEvent.press(screen.getByText('Explain the why'));
  await fireEvent.press(screen.getByText('Save changes'));
  expect(screen.queryByTestId('a-coach-close')).toBeNull();
  shows('a-row-coach', 'Explain the why');
  expect(f.writes.map(write => write.path)).toEqual([PROFILE, PROFILE, PREFERENCES]);
});

test('Back on Form access names Settings, the page it returns to', async () => {
  await openSettings();
  await press('a-row-access');
  expect(screen.getByTestId('screen-access')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Back to Settings'));
  expect(screen.getByTestId('screen-settings')).toBeTruthy();
});
