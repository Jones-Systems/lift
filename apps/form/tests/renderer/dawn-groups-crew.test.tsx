import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { checkIn, feelings, join, marks, discover, listed, readers, sampleRoom, visibleCheckIns } from '../../src/coreLab/dawn/groups/model';

const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' | 'tab' | 'switch' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name, disabled: false }));
const settle = () => act(async () => { jest.advanceTimersByTime(700); });
const enter = async () => {
  await render(<CoreLab launch={{ edition: 'dawn', at: 'groups', still: true }} />);
  await press(/^Open Morning Crew\./);
  await settle();
};
const openShare = async () => {
  await enter();
  await press('Add an exercise or a workout');
  await press(/^Share a workout\./);
  await settle();
};
const openLog = async () => {
  await enter();
  await press('Add an exercise or a workout');
  await press(/^Log an exercise\./);
  await settle();
};
const words = 'Big workout today';

describe('Sharing with a crew', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('from a chat it already goes to that crew, and says who will see it', async () => {
    await openShare();
    expect(screen.getByText('This goes to Morning Crew')).toBeTruthy();
    expect(screen.getByText('Acorn, Sunbeam, Red Kite and Otter will see it, and so will people who join later.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send to Morning Crew', disabled: false })).toBeTruthy();
    expect(screen.queryByText(/Just me|Keep it private/)).toBeNull();
  });

  test('time and weights start off, and the line under them says what is left out', async () => {
    await openShare();
    expect(screen.getByRole('switch', { name: 'Show how long it took', checked: false })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Show the weights', checked: false })).toBeTruthy();
    expect(screen.getByText('They’ll see Bluebird’s exercises, sets and reps. They won’t see your time or weights.')).toBeTruthy();
    await press('Show the weights', 'switch');
    expect(screen.getByText('They’ll see Bluebird’s exercises, sets, reps and the weight on each set. They won’t see your time.')).toBeTruthy();
    await press('Show how long it took', 'switch');
    expect(screen.getByText('They’ll see Bluebird’s exercises, sets, reps, time and the weight on each set.')).toBeTruthy();
  });

  test('the words are the top of the card, the same before sending, after it and in the chat', async () => {
    await openShare();
    await fireEvent.changeText(screen.getByTestId('share-words'), words);
    const card = () => within(screen.getByTestId('workout-post'));
    expect(within(card().getByTestId('workout-words')).getByText(words)).toBeTruthy();
    expect(card().getByText('Not sent yet')).toBeTruthy();
    await press('Send to Morning Crew');
    await settle();
    expect(screen.getByText('Sent to Morning Crew')).toBeTruthy();
    expect(within(card().getByTestId('workout-words')).getByText(words)).toBeTruthy();
    expect(card().getByText('Just now')).toBeTruthy();
    await press('See it in the chat');
    await settle();
    // Red Kite's older workout is laid out the same way, so there are two posts and each holds its own words.
    const posts = screen.getAllByTestId('workout-post').map(post => within(within(post).getByTestId('workout-words')));
    expect(posts).toHaveLength(2);
    expect(posts[0].getByText('Slow and steady, and the knees said thank you.')).toBeTruthy();
    expect(posts[1].getByText(words)).toBeTruthy();
  });

  test('it can go to another crew instead, or to both', async () => {
    await openShare();
    await press('Change crew');
    expect(screen.getByRole('checkbox', { name: 'Morning Crew', checked: true })).toBeTruthy();
    await press('Easy Does It', 'checkbox');
    expect(screen.getByText('This goes to Morning Crew and Easy Does It')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send to Morning Crew and Easy Does It' })).toBeTruthy();
    await press('Morning Crew', 'checkbox');
    expect(screen.getByText('Otter, Red Kite and Sunbeam will see it, and so will people who join later.')).toBeTruthy();
    await press('Send to Easy Does It');
    await settle();
    expect(screen.getByText('Sent to Easy Does It')).toBeTruthy();
    await press('See it in the chat');
    await settle();
    // Only there: Morning Crew's own chat has nothing new in it.
    expect(screen.getAllByTestId('workout-post')).toHaveLength(1);
    await press('Groups');
    await settle();
    await press(/^Open Morning Crew\./);
    await settle();
    expect(screen.getAllByTestId('workout-post')).toHaveLength(1);
    expect(screen.getByText('Gentle full body')).toBeTruthy();
  });

  test('a crew that has a workout is not sent it twice', async () => {
    await openShare();
    await press('Send to Morning Crew');
    await settle();
    await press('See it in the chat');
    await settle();
    await press('Add an exercise or a workout');
    await press(/^Share a workout\./);
    await settle();
    expect(screen.getByText('Morning Crew already has this one')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send to Morning Crew' })).toBeNull();
    expect(screen.getByRole('button', { name: 'See it in the chat' })).toBeTruthy();
  });

  test('sharing outside leaves the crew, and comes back to the same words and switches', async () => {
    await openShare();
    await fireEvent.changeText(screen.getByTestId('share-words'), words);
    await press('Show the weights', 'switch');
    await press('Share outside Form');
    await settle();
    await press(/Back|Morning Crew/);
    await settle();
    expect(within(screen.getByTestId('workout-words')).getByText(words)).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Show the weights', checked: true })).toBeTruthy();
    expect(screen.getByText('This goes to Morning Crew')).toBeTruthy();
  });

  test('a logged exercise is always kept, and posting it is a separate choice', async () => {
    await openLog();
    expect(screen.getByText('It’s always saved to your own history.')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Also post in Morning Crew', checked: false })).toBeTruthy();
    expect(screen.queryByText('Just me')).toBeNull();
    await press('Save to my history');
    await settle();
    expect(screen.getAllByText(/Only you can see it/).length).toBeGreaterThan(0);
    // Nothing of the reader's own is in the chat, only Red Kite's workout from before.
    expect(screen.getAllByTestId('workout-post')).toHaveLength(1);
    expect(screen.queryByText('You')).toBeNull();
  });

  test('a logged exercise can also be posted, with its words on the card', async () => {
    await openLog();
    await press('Also post in Morning Crew', 'switch');
    await fireEvent.changeText(screen.getByTestId('log-words'), words);
    expect(within(screen.getByTestId('workout-words')).getByText(words)).toBeTruthy();
    await press('Save and post in Morning Crew');
    await settle();
    expect(screen.getAllByTestId('workout-post')).toHaveLength(2);
    expect(screen.getByText(words)).toBeTruthy();
  });
});

describe('How are you today?', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  const together = async () => { await enter(); await press('Together', 'tab'); };

  test('the row says it is people’s answers to the question', async () => {
    await together();
    expect(screen.getByText('How are you today?')).toBeTruthy();
    expect(screen.getByText('This morning’s answers')).toBeTruthy();
    expect(screen.getByText('What people said to “How are you today?”')).toBeTruthy();
  });

  test('picking shows the answer where it will stand, and who will see it, and sends nothing', async () => {
    await together();
    await press('Rest day', 'radio');
    await fireEvent.changeText(screen.getByTestId('check-in-words'), 'Feet up.');
    const card = within(screen.getByTestId('check-in-preview'));
    expect(card.getByText('Rest day')).toBeTruthy();
    expect(card.getByText('Feet up.')).toBeTruthy();
    expect(screen.getByText('Acorn, Sunbeam, Red Kite and Otter will see it from Bluebird.')).toBeTruthy();
    expect(screen.getByText('Four checked in today')).toBeTruthy();
    await press('Never mind, don’t check in');
    expect(screen.queryByTestId('check-in-preview')).toBeNull();
    expect(screen.getByText('Four checked in today')).toBeTruthy();
  });

  test('someone can write their own, with a picture they choose', async () => {
    await together();
    await press('Write your own');
    expect(screen.getAllByRole('radio')).toHaveLength(marks.length);
    // Without words there is nothing to send yet, and it says so.
    expect(screen.getByRole('button', { name: 'Check in with Morning Crew', disabled: true })).toBeTruthy();
    expect(screen.getByText('Write a few words first.')).toBeTruthy();
    await press('Rain', 'radio');
    await fireEvent.changeText(screen.getByTestId('check-in-words'), 'Gray out, but up');
    expect(within(screen.getByTestId('check-in-preview')).getByText('Gray out, but up')).toBeTruthy();
    await press('Check in with Morning Crew');
    await settle();
    expect(screen.getByText('Five checked in today')).toBeTruthy();
    expect(screen.getByText('Gray out, but up')).toBeTruthy();
    expect(screen.queryByTestId('check-in-preview')).toBeNull();
  });

  test('an answer keeps its picture with its words, and one sample person wrote their own', () => {
    const room = checkIn(sampleRoom(), { mark: 'eclipse', feeling: 'Not a morning person' });
    expect(visibleCheckIns(room).at(-1)).toMatchObject({ author: 'me', mark: 'eclipse', feeling: 'Not a morning person' });
    const ready = feelings.map(answer => answer.feeling);
    expect(visibleCheckIns(sampleRoom()).filter(item => !ready.includes(item.feeling))).toHaveLength(1);
  });

  test('someone blocked is still counted among those who will see it', () => {
    const room = { ...sampleRoom(), blocked: ['Otter' as const] };
    expect(readers([room]).names).toBe('Acorn, Sunbeam, Red Kite and someone you blocked');
    expect(readers([join(discover[0], 'Bluebird', { creating: true })]).names).toBe('');
    expect(listed(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 others');
  });
});
