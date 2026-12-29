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
    await fireEvent.changeText(screen.getByLabelText('Editing your message'), 'See you at nine.');
    await press('Save your message');
    await settle();
    expect(screen.getByText('See you at nine.')).toBeTruthy();
    expect(screen.getByText('Just now · edited')).toBeTruthy();
    await fireEvent.press(screen.getAllByRole('button', { name: 'More for your message' }).at(-1)!);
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
    await press('Hide or block Ines');
    await press('Hide this message');
    await settle();
    expect(screen.queryByText(/^First morning back/)).toBeNull();
    await press('Undo');
    expect(screen.getByText(/^First morning back/)).toBeTruthy();
  });

  test('undo puts back one thing and keeps everything done since', async () => {
    await enter();
    await press('More for Ines’s message');
    await press('Hide or block Ines');
    await press('Block Ines');
    await settle();
    expect(screen.queryByText(/^First morning back/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Message Morning Crew'), 'Written afterwards.');
    await press('Send to Morning Crew');
    await settle();
    // The way back is still there after a look at another page.
    await press('Together', 'tab');
    await press('Chat', 'tab');
    await press('Undo');
    expect(screen.getByText(/^First morning back/)).toBeTruthy();
    expect(screen.getByText('Written afterwards.')).toBeTruthy();
  });

  test('two messages taken back can each be put back, in their own place', async () => {
    await enter();
    for (const words of ['One.', 'Two.']) {
      await fireEvent.changeText(screen.getByLabelText('Message Morning Crew'), words);
      await press('Send to Morning Crew');
      await settle();
    }
    for (let i = 0; i < 2; i += 1) {
      await fireEvent.press(screen.getAllByRole('button', { name: 'More for your message' }).at(-1)!);
      await press('Take back your message');
      await settle();
    }
    expect([screen.queryByText('One.'), screen.queryByText('Two.')]).toEqual([null, null]);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Undo' }).at(-1)!);
    await press('Undo');
    const order = screen.getAllByText(/^(One|Two)\.$/).map(node => node.props.children);
    expect(order).toEqual(['One.', 'Two.']);
  });

  test('someone who was just reading and writes can take part, and can go back to reading', async () => {
    await enter();
    await press('Manage');
    await press('Just reading', 'switch');
    await press('Morning Crew');
    await settle();
    await press('Write something');
    await fireEvent.changeText(screen.getByLabelText('Message Morning Crew'), 'Hello from me.');
    await press('Send to Morning Crew');
    await settle();
    expect(screen.queryByText('Just reading')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reply to Walter' })).toBeTruthy();
    await press('Just read');
    expect(screen.getByText('Just reading')).toBeTruthy();
    expect(screen.getByText('Hello from me.')).toBeTruthy();
  });

  test('a half-filled form is still there on return, but never who gets to see it', async () => {
    await enter();
    await press('Add an exercise or a workout');
    await press(/^Log an exercise/);
    await settle();
    await press('All exercises');
    await fireEvent.changeText(screen.getByLabelText('Find an exercise'), 'bench');
    await press('Bench press', 'radio');
    await press('More reps');
    await press('Morning Crew', 'checkbox');
    await press('Morning Crew');
    await settle();
    await press('Add an exercise or a workout');
    await press(/^Log an exercise/);
    await settle();
    expect(screen.getByRole('radio', { name: 'Bench press', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Set 1, 9 reps/ })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Morning Crew', checked: false })).toBeTruthy();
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

  test('sharing from a chat can be taken back, put back and followed into the chat', async () => {
    await enter();
    await press('Add an exercise or a workout');
    await press(/^Share a workout/);
    await settle();
    await press('Morning Crew', 'checkbox');
    await press('Share with Morning Crew');
    await settle();
    // It lands in the chat it was shared from, with the way back beside it. Only one page is ever on screen.
    expect(screen.getByTestId('chat')).toBeTruthy();
    expect(screen.queryByTestId('share')).toBeNull();
    const before = screen.getAllByRole('button', { name: 'More for your message' }).length;
    await press('Take it back');
    expect(screen.queryAllByRole('button', { name: 'More for your message' })).toHaveLength(before - 1);
    expect(screen.getByText('Taken back. It is only yours again.')).toBeTruthy();
    await press('Undo');
    expect(screen.getAllByRole('button', { name: 'More for your message' })).toHaveLength(before);
  });

  test('half-written words wait while someone looks at another page, and Manage returns to where it was opened', async () => {
    await enter();
    await fireEvent.changeText(screen.getByLabelText('Message Morning Crew'), 'I was going to say');
    await press('Together', 'tab');
    await press('Manage');
    await press('Morning Crew');
    expect(screen.getByRole('tab', { name: 'Together', selected: true })).toBeTruthy();
    await press('Chat', 'tab');
    expect(screen.getByLabelText('Message Morning Crew').props.value).toBe('I was going to say');
    await press('Reply to Walter');
    expect(screen.getByLabelText('Your reply to Walter').props.value).toBe('');
    await press('Stop replying');
    expect(screen.getByLabelText('Message Morning Crew').props.value).toBe('I was going to say');
  });

  test('a new name is kept without a separate button, and can be undone', async () => {
    await enter();
    await press('Manage');
    const name = screen.getByLabelText('Your name here');
    await fireEvent.changeText(name, 'Sam');
    await fireEvent(name, 'blur');
    expect(screen.getByText(/^You are Sam here now/)).toBeTruthy();
    await press('Undo');
    expect(screen.getByLabelText('Your name here').props.value).toBe('Alex');
  });

  test('an exercise saved privately can be taken back out of the history', async () => {
    await enter();
    await press('Add an exercise or a workout');
    await press(/^Log an exercise/);
    await settle();
    await press('Save for myself');
    await settle();
    await press('Undo');
    await press('Add an exercise or a workout');
    await press(/^Share a workout/);
    await settle();
    expect(screen.queryByRole('radio', { name: /^Back squat/ })).toBeNull();
  });

  test('a new group takes the name it was given', async () => {
    await open('groups');
    await press('Start a group');
    // Without a name the button says what is missing instead of doing nothing.
    await press('Start group');
    expect(screen.getByText('Give the group a name first.')).toBeTruthy();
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
