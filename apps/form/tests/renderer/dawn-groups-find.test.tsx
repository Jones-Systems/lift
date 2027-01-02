import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { find, findable, fresh, loosen, noFilters } from '../../src/coreLab/dawn/groups/finding';
import { more, pageOf, talk } from '../../src/coreLab/dawn/groups/listings';
import { discover, invitation, join, sampleRoom, visibleMessages, visibleRoster } from '../../src/coreLab/dawn/groups/model';
import { block, carried, hush } from '../../src/coreLab/dawn/groups/neighbors';

const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' | 'tab' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name, disabled: false }));
const settle = () => act(async () => { jest.advanceTimersByTime(700); });
const open = () => render(<CoreLab launch={{ edition: 'dawn', at: 'groups', still: true }} />);
const enter = async () => { await open(); await press(/^Open Morning Crew\./); await settle(); };
const names = (groups: { title: string }[]) => groups.map(group => group.title);

describe('finding a group', () => {
  const all = findable([]);

  test('words, ages in numbers and filters all narrow the list, and every filter value finds someone', () => {
    expect(names(find(all, { ...fresh, words: 'heavy' }))[0]).toBe('Heavy Tuesdays');
    expect(names(find(all, { ...fresh, words: 'a group for parents' }))).toContain('Between School Runs');
    const sixty = find(all, { ...fresh, words: 'over 60' });
    expect(names(sixty)).toContain('Plates and Pancakes');
    expect(names(sixty)).not.toContain('Heavy Tuesdays');
    const starting = find(all, { words: '', on: { ...noFilters, age: ['older'], start: ['starting'] } });
    expect(starting.length).toBeGreaterThan(1);
    expect(starting.every(group => pageOf(group).age === 'older' && pageOf(group).starts.includes('starting'))).toBe(true);
    // Any time of day suits someone who asked for evenings.
    expect(names(find(all, { words: '', on: { ...noFilters, hour: ['evening'] } }))).toContain('Late Shift');
    expect(find(all, { ...fresh, words: 'zebra' })).toEqual([]);
  });

  test('when nothing fits, it names the one thing to drop, and dropping it works', () => {
    const looking = { words: '', on: { ...noFilters, age: ['older'], pace: ['serious'], hour: ['evening'] } };
    expect(find(all, looking)).toEqual([]);
    const way = loosen(all, looking)!;
    expect(find(all, way.next)).toHaveLength(way.count);
    expect(way.count).toBeGreaterThan(0);
  });

  test('every sample group has a whole page and its own conversation', () => {
    for (const group of [...discover, invitation, ...more]) {
      const page = pageOf(group);
      expect([group.id, page.week.length > 1, page.rules.length > 1, page.words.length > 80]).toEqual([group.id, true, true, true]);
      const room = join(group, 'Firefly');
      expect(room.roster).toContain(page.by);
      if (talk[group.id]) expect(room.messages.map(message => message.text)).toEqual(talk[group.id].messages.map(message => message.text));
    }
  });
});

describe('the pages around a group', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('a search is still there after looking inside a group, and nothing said inside shows before joining', async () => {
    await open();
    await press('Find a group');
    await fireEvent.changeText(screen.getByLabelText('Search groups by name, words or goals'), 'kettle');
    expect(screen.getByText('One group fits')).toBeTruthy();
    await press(/^Look inside Kitchen Counter Club\. Mostly 55 to 75/);
    await settle();
    expect(screen.getByText(/in slippers, with one hand on the counter/)).toBeTruthy();
    for (const said of talk.counter.messages) expect(screen.queryByText(said.text)).toBeNull();
    await press('Back');
    expect(screen.getByText('One group fits')).toBeTruthy();
    await press(/^Look inside Kitchen Counter Club/);
    await press('Join this group');
    await press('Firefly', 'radio');
    await press('Join as Firefly');
    await settle();
    expect(screen.getByText(talk.counter.messages[0].text)).toBeTruthy();
  });

  test('a filter is chosen, counted, shown and cleared', async () => {
    await open();
    await press('Find a group');
    await press('Age');
    await press('Mostly 35 to 55', 'checkbox');
    await press('Age, 1 chosen');
    expect(screen.getByRole('button', { name: 'Remove Mostly 35 to 55' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Look inside Steady Steps/ })).toBeNull();
    await press('Clear all');
    expect(screen.getByRole('button', { name: /^Look inside Steady Steps/ })).toBeTruthy();
  });

  test('someone who starts a group says what it is like, and keeps those words', async () => {
    await open();
    await press('Create');
    await press(/^Choose Trail Friends\./);
    await fireEvent.changeText(screen.getByLabelText('What it’s like to be in your group'), 'Slow walks and long lunches.');
    await press('Mostly 55 to 75', 'radio');
    await press('Next');
    await press('Back');
    expect(screen.getByDisplayValue('Slow walks and long lunches.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Mostly 55 to 75', checked: true })).toBeTruthy();
    await press('Next');
    await press('Create it as Bluebird');
    await settle();
    expect(screen.getByRole('button', { name: 'Send to Trail Friends' })).toBeTruthy();
  });

  test('a message can be hidden without flagging, and blocking is only on the person’s page', async () => {
    await enter();
    await press('Flag or hide Acorn’s message');
    expect(screen.queryByRole('button', { name: /^Block/ })).toBeNull();
    await press('Just hide message');
    await settle();
    expect(screen.queryByText(/^Coffee’s on/)).toBeNull();
    await press('Undo');
    await settle();
    await press('Flag or hide Acorn’s message');
    await press(/^Is it about Acorn, not this message\?/);
    await press('Block Acorn');
    // It asks once and says what it does.
    expect(screen.getByText('Block Acorn?')).toBeTruthy();
    await press('Block Acorn');
    expect(screen.getByText('Acorn is blocked')).toBeTruthy();
    await press('Back');
    await settle();
    expect(screen.queryByText(/^Coffee’s on/)).toBeNull();
    await press('Manage');
    await press('Unblock Acorn');
    await press('Back');
    await settle();
    expect(screen.getByText(/^Coffee’s on/)).toBeTruthy();
  });

  test('a face in People opens that person, with a cheer to give and their messages to hide', async () => {
    await enter();
    await press('People', 'tab');
    await press('Otter');
    expect(screen.getByText('Firmly in favor of rest days.')).toBeTruthy();
    expect(screen.getByText('Morning Crew and Easy Does It')).toBeTruthy();
    await press('Cheer for Otter');
    expect(screen.getByText('You cheered for Otter')).toBeTruthy();
    await press('Hide their messages', 'checkbox');
    await press('Report Otter');
    expect(screen.getByText(/This demo sends no report/)).toBeTruthy();
    await press('Unkind or pushy', 'radio');
    await press('Note it here');
    expect(screen.getByText('On this device only. No report was sent.')).toBeTruthy();
    await press('Back');
    expect(within(screen.getByTestId('crew-people')).getByRole('button', { name: 'Otter' })).toBeTruthy();
    await press('Chat', 'tab');
    expect(screen.queryByText(/Setting tomorrow’s alarm/)).toBeNull();
  });

  test('a decision about a person holds in every group, and in one joined later', () => {
    const rooms = hush(block([sampleRoom(), join(discover[2], 'Bluebird')], 'Otter', true), 'Sunbeam', true);
    for (const room of [...rooms, carried(join(more[0], 'Bluebird'), rooms)]) {
      expect(visibleRoster(room)).not.toContain('Otter');
      expect(visibleMessages(room).some(message => message.author === 'Otter' || message.author === 'Sunbeam')).toBe(false);
    }
    expect(visibleRoster(rooms[0])).toContain('Sunbeam');
  });
});
