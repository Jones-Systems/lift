import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { CoreLab, type Visit } from '../../src/coreLab';
import { discover, fromSession, join, loadText, sampleRoom, trimmed } from '../../src/coreLab/dawn/groups/model';
import { sampleHistory } from '../../src/coreLab/demoStore';

const open = (at: Visit) => render(<CoreLab launch={{ edition: 'dawn', at, still: true }} />);
const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' | 'tab' | 'switch' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name, disabled: false }));
const settle = () => act(async () => { jest.advanceTimersByTime(700); });
const enter = async () => { await open('groups'); await press('Open Morning Crew'); await settle(); };

describe('Dawn groups', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('a person types their own reply, and it opens the thread it lands in', async () => {
    await enter();
    // Two replies show at first. The rest wait behind one control.
    expect(screen.getByText('Slowing down changed everything for me.')).toBeTruthy();
    expect(screen.queryByText('Trying this on Thursday.')).toBeNull();
    await press('Reply to Walter');
    await fireEvent.changeText(screen.getByLabelText('Your reply to Walter'), 'Same for my back.');
    await press('Send reply');
    await settle();
    expect(screen.getByText('Same for my back.')).toBeTruthy();
    expect(screen.getByText('Trying this on Thursday.')).toBeTruthy();
    await press('More for your reply');
    await press('Take back your reply');
    expect(screen.queryByText('Same for my back.')).toBeNull();
    await press('Undo');
    expect(screen.getByText('Same for my back.')).toBeTruthy();
  });

  test('a person can change or take back their own message, and undo it', async () => {
    await enter();
    await fireEvent.changeText(screen.getByLabelText('Message Morning Crew'), 'See you at eight.');
    await press('Send to Morning Crew');
    await settle();
    await fireEvent.press(screen.getAllByRole('button', { name: 'More for your message' }).at(-1)!);
    await press('Edit your message');
    await fireEvent.changeText(screen.getByLabelText('Edit your words'), 'See you at nine.');
    await press('Save your words');
    await settle();
    expect(screen.getByText('See you at nine.')).toBeTruthy();
    expect(screen.getByText('Just now · edited')).toBeTruthy();
    await press('Take back your message');
    expect(screen.queryByText('See you at nine.')).toBeNull();
    await press('Undo');
    expect(screen.getByText('See you at nine.')).toBeTruthy();
  });

  test('sharing starts private, and only a chosen group receives the workout', async () => {
    await open('recap');
    await press('Share a win with a group');
    await settle();
    expect(screen.getByRole('radio', { name: 'Only me', checked: true })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Morning Crew', checked: false })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Show the weights', checked: false })).toBeTruthy();
    await press('Keep it private');
    await settle();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    await press('Share a win with a group');
    await settle();
    await press('Morning Crew', 'checkbox');
    await press('Share with Morning Crew');
    await settle();
    await press('Take it back');
    await settle();
    expect(screen.getByRole('button', { name: /^Put it back/ })).toBeTruthy();
    // Taking it back starts over: nothing is chosen from last time.
    expect(screen.getByRole('checkbox', { name: 'Morning Crew', checked: false })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep it private' })).toBeTruthy();
  });

  test('someone else’s exercise opens the log ready to fill in, and stays private unless a group is chosen', async () => {
    await enter();
    await press('See every set');
    await press('Log Deadlift for yourself');
    await settle();
    expect(screen.getByRole('radio', { name: 'Deadlift', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Set 3, 6 reps/ })).toBeTruthy();
    await press('Remove set 1');
    expect(screen.queryByRole('radio', { name: /^Set 3/ })).toBeNull();
    await press('Undo');
    expect(screen.getByRole('radio', { name: /^Set 3/ })).toBeTruthy();
    await press('Save for myself');
    await settle();
    expect(screen.getByText('Deadlift is saved in your history. Nobody here can see it.')).toBeTruthy();
  });

  test('check-ins live in Together, and nobody is counted as missing', async () => {
    await enter();
    await press('Together', 'tab');
    expect(screen.getByText('Four checked in today')).toBeTruthy();
    expect(screen.queryByText(/\d+ of \d+/)).toBeNull();
    await press('Taking it easy', 'radio');
    await press('Check in');
    await settle();
    expect(screen.getByText('Five checked in today')).toBeTruthy();
    await press('Undo your check-in');
    expect(screen.getByText('Four checked in today')).toBeTruthy();
  });

  test('hiding a message says so where it was, and one tap brings it back', async () => {
    await enter();
    await press('More for Ines’s message');
    await press('Flag or block Ines');
    await press('Flag and hide this message');
    await settle();
    expect(screen.queryByText(/^First morning back/)).toBeNull();
    await press('Undo');
    expect(screen.getByText(/^First morning back/)).toBeTruthy();
  });

  test('someone who is just reading is never asked to write', async () => {
    await enter();
    await press('Manage');
    await press('Just reading', 'switch');
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    await press('Morning Crew');
    await settle();
    expect(screen.queryByRole('button', { name: 'Send to Morning Crew' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add an exercise or a workout' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reply to Walter' })).toBeNull();
    await press('Together', 'tab');
    expect(screen.queryByRole('radio', { name: 'Taking it easy' })).toBeNull();
  });

  test('leaving asks first, and can be undone', async () => {
    await enter();
    await press('Manage');
    await press('Leave group');
    await press('Leave');
    await settle();
    expect(screen.queryByRole('button', { name: 'Open Morning Crew' })).toBeNull();
    await press('Undo');
    expect(screen.getByRole('button', { name: 'Open Morning Crew' })).toBeTruthy();
  });

  test('a new group takes the name it was given', async () => {
    await open('groups');
    await press('Start a group');
    expect(screen.getByRole('button', { name: 'Start group', disabled: true })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Group name'), 'River Street');
    await press('Start group');
    await settle();
    expect(screen.getByText('River Street')).toBeTruthy();
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
  });

  test('a private weight never reaches a room, and bodyweight is named', () => {
    const [session] = sampleHistory(Date.now());
    const full = fromSession(session, 'lb');
    const heavy = full.moves.find(move => move.weighted)!;
    expect(heavy.sets[0].kg).toBeGreaterThan(0);
    const hidden = trimmed(full, { weights: false, minutes: false });
    expect(hidden.moves.flatMap(move => move.sets).every(set => set.kg === 0)).toBe(true);
    expect(hidden.minutes).toBeUndefined();
    const shown = hidden.moves.find(move => move.weighted)!;
    expect(loadText(hidden, shown, shown.sets[0])).toBe('weight kept private');
    const free = hidden.moves.find(move => !move.weighted)!;
    expect(loadText(hidden, free, free.sets[0])).toBe('bodyweight');
  });

  test('a new group starts empty, and nobody is listed until they choose to be', () => {
    const room = join(discover[0], 'A.', { creating: true });
    expect([room.messages, room.checkIns, room.roster]).toEqual([[], [], []]);
    expect(sampleRoom().listed).toBe(false);
  });
});
