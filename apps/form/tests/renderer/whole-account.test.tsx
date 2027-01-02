// More, membership, settings, permissions, the account, and when things go wrong: nothing logged is ever lost, and every way out works.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { screens } from '../../src/whole/areas';
import { accountOf, copyLines, erase, healthLines, loseNet, nextUp, sendAll, waiting } from '../../src/whole/areas/account/facts';
import { Catch } from '../../src/whole/areas/account/Trouble';
import { beginWorkout, endRest, finishWorkout, logSet, nameOf, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { FormProvider, launch } from '../../src/whole/core/store';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const open = (at: string, state?: string) => render(<WholeApp start={() => launch(at, state)} />), T0 = Date.UTC(2027, 0, 6, 12);
const tap = (id: string) => fireEvent.press(screen.getByTestId(id)), behind = { includeHiddenElements: true };
/** The preview takes a moment to hand someone back. */
const arrive = () => act(async () => { await new Promise((done) => { setTimeout(done, 950); }); });
const mine = ['more', 'account', 'your-data', 'sign-in', 'sign-out', 'signed-out', 'delete-account', 'delete-last', 'deleted', 'membership', 'pay', 'change-plan', 'cancel-plan', 'restore', 'plus-code', 'settings', 'today-parts', 'permissions', 'ask-camera', 'ask-mic', 'ask-health', 'ask-alerts', 'help', 'trouble', 'tell-us', 'waiting', 'old-version', 'broken'];

test.each(mine.flatMap((at) => Object.keys(screens[at].states ?? {}).map((state) => [at, state])))('%s opens at %s', async (at, state) => {
  await open(at, state); expect(screen.queryByText('This screen stopped working') === null).toBe(at !== 'broken');
});

describe('nothing logged is lost', () => {
  const started = () => beginWorkout(sample(), todays(sample())!, T0);
  test('only sets logged after the connection was lost are waiting, and sending clears them', () => {
    let f = endRest(logSet(started(), T0)); f = loseNet(f); expect(waiting(f).sets).toBe(0);
    f = endRest(logSet(logSet(f, T0), T0)); f = endRest(logSet(f, T0)); expect(waiting(f)).toMatchObject({ sets: 2, live: [{ id: 'goblet-squat', sets: [{ reps: 8, load: 30 }, { reps: 8, load: 30 }] }] });
    f = finishWorkout(f, T0); expect(waiting(f).sessions).toHaveLength(1); expect(f.sessions).toHaveLength(sample().sessions.length + 1);
    const sent = sendAll(f); expect(waiting(sent).sets).toBe(0); expect(sent.sessions).toEqual(f.sessions);
  });
  test('the line shows in a workout, lists each set, and sends', async () => {
    await open('trouble', 'offline'); await tap('live-strip'); expect(screen.getByTestId('trouble-line').props.accessibilityLabel).toMatch(/^No internet\. 2 sets kept on this phone/);
    await tap('log'); expect(screen.getByTestId('trouble-line').props.accessibilityLabel).toMatch(/3 sets/);
    await tap('trouble-line'); expect(screen.getAllByText('8 reps').length).toBeGreaterThan(1); await tap('send');
    expect(screen.getByText('Back online. 3 sets sent to your account.')).toBeTruthy(); expect(screen.queryByTestId('trouble-line')).toBeNull(); expect(screen.getByTestId('workout')).toBeTruthy();
  });
  test('signing out saves an open workout first and keeps what was not sent', async () => {
    await open('sign-out', 'offline'); await tap('sign-out-yes'); expect(screen.getByText(/waiting on this phone/)).toBeTruthy();
    await tap('sign-in-google'); await arrive(); expect(screen.getByText(/sent to your account/)).toBeTruthy(); expect(screen.getAllByText('Done today')[0]).toBeTruthy();
  });
  test('a screen that breaks says so and opens again', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined); let bad = true; const Bad = () => { if (bad) throw new Error('sample'); return <Text>Fine now</Text>; };
    await render(<FormProvider start={() => launch('more')}><Catch><Bad /></Catch></FormProvider>); expect(screen.getByText('This screen stopped working')).toBeTruthy();
    bad = false; await tap('broken-again'); expect(screen.getByText('Fine now')).toBeTruthy(); quiet.mockRestore();
  });
  test('a note written offline is kept', async () => { await open('tell-us', 'offline'); await fireEvent.changeText(screen.getByTestId('tell-words'), 'It froze'); await tap('tell-send'); expect(screen.getByText(/Kept on this phone/)).toBeTruthy(); });
});

describe('membership', () => {
  test('both prices, the dates and what stays theirs are on the page before anyone pays, and nothing is called free', async () => {
    await open('membership', 'choose'); for (const words of ['$79.99', '$9.99', '$79.99. Everything is on, with 30 credits.', 'Every workout you logged', /Sample prices/]) expect(screen.getByText(words)).toBeTruthy(); expect(screen.queryByText(/free|trial/i)).toBeNull();
    await tap('pay-month'); expect(screen.getByText('$9.99. Everything is on, with 30 credits.')).toBeTruthy();
  });
  test('start, cancel, and change your mind', async () => {
    await open('membership', 'choose'); await tap('pay-month'); await tap('try'); await tap('phone-yes'); expect(screen.getByText(/^Renews /)).toBeTruthy(); expect(screen.getByText(/\$9\.99 a month/)).toBeTruthy();
    await tap('cancel'); await tap('cancel-yes'); expect(screen.getByText(/^Ends /)).toBeTruthy(); await tap('keep-plus'); expect(screen.getByText(/^Renews /)).toBeTruthy();
  });
  test('saying no to the payment changes nothing', async () => { await open('membership', 'choose'); await tap('try'); await tap('phone-no'); expect(screen.getByText('Nothing was charged')).toBeTruthy(); await tap('sheet-close'); expect(screen.getByTestId('try')).toBeTruthy(); });
  test('a failed payment can be fixed, and an ended one found', async () => {
    jest.useFakeTimers(); await open('membership', 'unpaid'); await tap('fix-pay'); await tap('phone-yes'); expect(screen.getByTestId('plus-status')).toBeTruthy(); await cleanup();
    await open('restore', 'found'); await act(async () => { jest.advanceTimersByTime(1500); }); expect(screen.getByTestId('plus-status')).toBeTruthy();
  });
  test('nobody on hold is asked to pay', async () => { await open('membership', 'hold'); expect(screen.queryByTestId('try')).toBeNull(); expect(screen.getByText('Hold off on this for now')).toBeTruthy(); });
  test('the example is a real logged set, and never a movement this person avoids', () => {
    const up = nextUp(sample())!; expect(sample().sessions.find((s) => s.date === up.date)!.moves.find((m) => m.id === up.id)!.sets).toEqual(up.last);
    expect(nextUp({ ...sample(), profile: { ...sample().profile, limits: ['floor'] } })!.id).not.toBe('floor-press'); expect(nextUp({ ...sample(), sessions: [] })).toBeNull();
  });
});

describe('settings', () => {
  test('each choice shows at once, and the big ones can be put back', async () => {
    await open('settings'); expect(screen.getByTestId('sample-load')).toHaveTextContent('25'); await tap('units-kg'); expect(screen.getByTestId('sample-load')).toHaveTextContent('11');
    await tap('text-largest'); expect(screen.getByText('Text is now largest.')).toBeTruthy(); await tap('undo'); expect(screen.getByTestId('text-standard').props.accessibilityState.checked).toBe(true);
    await tap('settings-reset'); expect(screen.getByTestId('sample-load')).toHaveTextContent('25');
  });
  test('parts of Today turn off, and the picture follows', async () => { await open('today-parts'); await tap('show-group'); expect(screen.getByTestId('mini').props.accessibilityLabel).toBe('Today would show your workout, a short session, your week by body part'); });
});

describe('permissions', () => {
  test('the reason comes first, no is fine, and it can be turned on later', async () => {
    await open('ask-camera'); await tap('ask-go'); await tap('phone-no'); expect(screen.getByText('That’s fine. It stays off')).toBeTruthy();
    await tap('ask-settings'); await tap('phone-yes'); expect(screen.getByTestId('permission-camera').props.accessibilityLabel).toMatch(/On$/);
  });
  test('Apple Health reads the same whatever was answered, because Form can’t know', async () => {
    const seen: string[] = []; for (const answer of ['phone-yes', 'phone-no']) { await open('ask-health'); await tap('ask-go'); await tap(answer); seen.push(screen.getByTestId('permission-health').props.accessibilityLabel as string, screen.getByTestId('notice').props.testID as string); await cleanup(); }
    expect(seen.slice(0, 2)).toEqual(seen.slice(2)); expect(seen[0]).toMatch(/Asked$/);
  });
});

describe('the account', () => {
  test('deleting takes a tick, a last step and then everything is gone', async () => {
    await open('delete-account'); expect(screen.getByTestId('delete-next').props.accessibilityState.disabled).toBe(true); await tap('delete-sure'); await tap('delete-next'); await tap('delete-no'); expect(screen.getByTestId('delete-account')).toBeTruthy();
    await tap('delete-next'); await tap('delete-yes'); expect(screen.getByText('It’s deleted')).toBeTruthy(); const gone = erase(sample()); expect([gone.sessions, gone.workouts, gone.profile.name, accountOf(gone).way]).toEqual([[], [], '', null]);
  });
  test('the copy has every set', () => { const f = sample(), lines = copyLines(f, nameOf); expect(lines).toHaveLength(f.sessions.flatMap((s) => s.moves.flatMap((m) => m.sets)).length); expect(lines[3]).toEqual(['2027-01-04', 'Dumbbell floor press', '1', '10', '20 lb']); });
  test('the name is changed where it stands', async () => { await open('account'); await fireEvent.changeText(screen.getByTestId('name'), '  Sam '); await fireEvent(screen.getByTestId('name'), 'blur'); expect(screen.getByText('Your name is now Sam.')).toBeTruthy(); });
  test('each way in works from the account page, and the page then says which', async () => {
    for (const [id, said] of [['sign-in-google', 'With Google'], ['sign-in-apple', 'With Apple'], ['sign-in-facebook', 'With Facebook']]) { await open('account', 'guest'); await tap(id); await arrive(); expect(screen.getByText(said)).toBeTruthy(); expect(screen.queryByTestId('sign-in-ways')).toBeNull(); await cleanup(); }
  });
  test('email and a password sign in from the sheet, and nobody is asked for a code', async () => {
    await open('sign-in'); await tap('sign-in-email'); await fireEvent.changeText(screen.getByTestId('sign-in-email-field'), 'a@example.com'); await fireEvent.changeText(screen.getByTestId('sign-in-password-field'), 'a long passphrase');
    await tap('sign-in-send'); await arrive(); expect(screen.queryByTestId('sign-in-sheet')).toBeNull(); expect(screen.getByText('a@example.com')).toBeTruthy(); expect(screen.getByText('With email')).toBeTruthy(); expect(screen.queryByText(/code/)).toBeNull();
  });
  test('leaving a sign-in changes nothing, and sets still wait', async () => {
    await open('signed-out', 'waiting'); await tap('sign-in-apple'); await tap('sign-in-cancel'); expect(screen.getByTestId('sign-in-canceled')).toBeTruthy(); expect(screen.getByText(/waiting on this phone/)).toBeTruthy();
    await tap('sign-in-email'); expect(screen.queryByText('You’re signed out')).toBeNull(); expect(screen.getByText(/waiting on this phone/)).toBeTruthy(); await tap('sign-in-other'); expect(screen.getByText('You’re signed out')).toBeTruthy();
  });
  test('a name from the sign-in fills an empty one and never changes one someone chose', async () => {
    await open('account', 'guest'); await fireEvent.changeText(screen.getByTestId('name'), ''); await fireEvent(screen.getByTestId('name'), 'blur'); await tap('sign-in-google'); await arrive(); expect(screen.getByText(/^Signed in as Alex\./)).toBeTruthy(); await cleanup();
    await open('account', 'guest'); await fireEvent.changeText(screen.getByTestId('name'), 'Sam'); await fireEvent(screen.getByTestId('name'), 'blur'); await tap('sign-in-google'); await arrive(); expect(screen.getByTestId('name').props.value).toBe('Sam');
  });
  test('More names each text size as Settings does', async () => { for (const [id, said] of [['medium', 'Large'], ['large', 'Larger'], ['largest', 'Largest']]) { await open('settings'); await tap(`text-${id}`); await tap('tab-more'); await tap('tab-more'); expect(screen.getByText(`${said} text, rest, pounds`, behind)).toBeTruthy(); await cleanup(); } });
});

describe('every control does something', () => {
  // Where a tap is made, what is tapped, and what shows after it.
  const leads: [string, string, string[], string][] = [
    ['more', '', ['more-library'], 'library'], ['more', '', ['more-snacks'], 'snacks'], ['more', '', ['more-body'], 'body'], ['more', '', ['more-learn'], 'learn'], ['more', '', ['more-reminders'], 'reminders'], ['more', '', ['more-account'], 'account'], ['more', '', ['more-membership'], 'membership'], ['more', '', ['more-settings'], 'settings'], ['more', '', ['more-help'], 'help'], ['more', 'old', ['more-update'], 'old-version'], ['more', 'old', ['more-update', 'update'], 'more'],
    ['account', '', ['your-data'], 'your-data'], ['account', '', ['sign-out'], 'sign-out-sheet'], ['account', '', ['delete'], 'delete-account'], ['account', 'offline', ['kept'], 'waiting'], ['delete-account', 'plus', ['delete-cancel'], 'cancel-plan'], ['signed-out', '', ['no-account'], 'today'], ['deleted', '', ['start-over'], 'first'],
    ['membership', 'choose', ['restore'], 'restore-sheet'], ['membership', '', ['code'], 'code-sheet'], ['membership', 'plus', ['change-pay', 'pay-month', 'change-plan-yes'], 'plus-status'], ['settings', '', ['settings-today'], 'today-parts'], ['settings', '', ['settings-permissions'], 'permissions'],
    ['help', '', ['help-medical'], 'get-help'], ['help', '', ['help-coach'], 'coach'], ['help', '', ['help-trouble'], 'trouble'], ['help', '', ['help-tell'], 'tell-us'], ['help', '', ['ask-heavy', 'ask-heavy-go'], 'article'], ['help', '', ['ask-pay', 'ask-pay-go'], 'membership'], ['trouble', '', ['ask-camera', 'ask-camera-go'], 'ask-go'], ['trouble', '', ['ask-paid', 'ask-paid-go'], 'restore-sheet'], ['trouble', 'offline', ['ask-number', 'ask-number-go'], 'workout'], ['trouble', '', ['to-tell'], 'tell-us'],
    ['ask-mic', 'no', ['ask-without'], 'coach'], ['ask-camera', 'no', ['ask-without'], 'library'], ['ask-health', 'on', ['ask-stop'], 'permissions'], ['ask-alerts', '', ['ask-without'], 'home-screen'], ['broken', 'workout', ['broken-again'], 'workout'],
  ];
  test.each(leads)('%s %s: %j shows %s', async (at, state, taps, shown) => {
    await open(at, state || undefined); for (const id of taps) await tap(id);
    expect(screen.getAllByTestId(shown).length).toBeGreaterThan(0);
  });
  test('switches, the code, the copy and the other tablet', async () => {
    await open('settings'); for (const id of ['spoken', 'show-set-by-set', 'show-cue-corner', 'calm']) { const on = () => /, on$/.test(screen.getByTestId(id).props.accessibilityLabel), was = on(); await tap(id); expect(on()).toBe(!was); }
    await fireEvent(screen.getByTestId('rest'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } }); expect(screen.getByTestId('rest-value')).toHaveTextContent('1 min 30 sec'); await cleanup();
    await open('plus-code'); await fireEvent.changeText(screen.getByTestId('code-input'), 'nope'); await tap('code-use'); expect(screen.getByText(/didn’t match/)).toBeTruthy(); await fireEvent.changeText(screen.getByTestId('code-input'), 'family7'); await tap('code-use'); expect(screen.getByTestId('plus-status')).toBeTruthy(); await cleanup();
    await open('your-data'); await tap('copy-make'); await tap('copy-save'); expect(screen.getByTestId('notice')).toBeTruthy(); await tap('copy-cues'); expect(screen.getByText('Nothing here yet')).toBeTruthy(); await cleanup();
    await open('account'); await tap('tablet'); expect(screen.queryByTestId('tablet')).toBeNull(); await tap('undo'); expect(screen.getByTestId('tablet')).toBeTruthy();
  });
  test('More says what is sore and when a reminder comes', async () => {
    await open('more', 'sore'); expect(screen.getByText('Going easy: knee')).toBeTruthy(); await cleanup();
    await open('reminders'); await tap('remind-workout'); await tap('tab-more'); expect(screen.getByText('Workouts, 7:00 AM')).toBeTruthy();
  });
  test('limits and sore spots are health answers: listed, copied and erased', async () => {
    await open('permissions', 'health'); expect(screen.getByTestId('health-answers').props.accessibilityLabel).toMatch(/5$/); await tap('health-answers');
    for (const x of [/Getting down to the floor and up again, Can’t do it/, /Kneeling, Fine with help/, /Reaching overhead, Would rather not/, /Left knee, Hurts when used/, /Told to avoid, Heavy lifting above my head/]) expect(screen.getByText(x)).toBeTruthy();
    await tap('copy-make'); expect(screen.getByText('form-health.csv')).toBeTruthy(); await tap('health-change'); expect(screen.getByTestId('limits')).toBeTruthy();
    const base = sample(), gone = erase({ ...base, profile: { ...base.profile, limits: ['floor'], helped: ['kneel'], rather: ['overhead'], onHold: true }, areas: { ...base.areas, body: { sore: ['knee'], avoid: 'Heavy lifting' } } });
    expect(healthLines(gone)).toEqual([]); expect([gone.profile.limits, gone.profile.helped, gone.profile.rather, gone.areas.body]).toEqual([[], [], [], undefined]);
  });
});
