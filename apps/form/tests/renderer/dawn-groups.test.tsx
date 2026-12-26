import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { CoreLab, type Visit } from '../../src/coreLab';
import { discover, fromSession, join, loadText, sampleRoom, trimmed } from '../../src/coreLab/dawn/groups/model';
import { sampleHistory } from '../../src/coreLab/demoStore';

const open = (at: Visit) => render(<CoreLab launch={{ edition: 'dawn', at, still: true }} />);
const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' | 'tab' | 'switch' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name, disabled: false }));
const settle = () => act(async () => { jest.advanceTimersByTime(700); });
const enter = async () => { await open('groups'); await press(/^Open Morning Crew\./); await settle(); };

describe('Dawn groups', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('a person types their own reply, and it opens the thread it lands in', async () => {
    await enter();
    // Two replies show at first. The rest wait behind one control.
    expect(screen.getByText('Save me the comfy chair.')).toBeTruthy();
    expect(screen.queryByText('Comfy chair is yours, Otter.')).toBeNull();
    await press('Reply to Acorn');
    await fireEvent.changeText(screen.getByLabelText('Your reply to Acorn'), 'Two sugars, please.');
    await press('Post reply');
    await settle();
    expect(screen.getByText('Two sugars, please.')).toBeTruthy();
    expect(screen.getByText('Comfy chair is yours, Otter.')).toBeTruthy();
    await press('Take back your reply');
    expect(screen.queryByText('Two sugars, please.')).toBeNull();
  });

  test('sharing starts private, and only a chosen group receives the workout', async () => {
    await open('recap');
    await press('Share a win with a group');
    await settle();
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
    // Taking it back starts over: nothing is chosen from last time.
    expect(screen.getByRole('checkbox', { name: 'Morning Crew', checked: false })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep it private' })).toBeTruthy();
  });

  test('check-ins live in Together and only they move the shared count', async () => {
    await enter();
    await press('Together', 'tab');
    const hellos = (now: number) => screen.getByRole('progressbar', { name: 'Today’s hellos', value: { now, max: 5 } });
    expect(hellos(4)).toBeTruthy();
    await press('Taking it easy', 'radio');
    await press('Check in');
    await settle();
    expect(hellos(5)).toBeTruthy();
    await press('Take it back');
    expect(hellos(4)).toBeTruthy();
  });

  test('someone who is just reading is never asked to write', async () => {
    await enter();
    await press('Manage');
    await fireEvent.press(screen.getByLabelText('Just reading'));
    await press('Save changes');
    await settle();
    expect(screen.queryByRole('button', { name: 'Send to Morning Crew' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add an exercise or a workout' })).toBeNull();
    await press('Together', 'tab');
    expect(screen.queryByRole('radio', { name: 'Taking it easy' })).toBeNull();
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
    const room = join(discover[0], 'Firefly', { creating: true });
    expect([room.messages, room.checkIns, room.roster]).toEqual([[], [], []]);
    expect(sampleRoom().listed).toBe(false);
  });
});
