// Shared controls say what they are for: a wait has a name, a group of choices has one, and repeats can be told apart.
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { GOALS } from '../../../src/features/onboarding/model';
import { QUESTION, daysAnswer, experienceNoteAnswer, goalsAnswer, minutesAnswer } from '../../../src/features/onboarding/questions';
import { ChipChoice, Choices, ChoiceRow, ChipSet, Segmented, Spinner, TextAnswer } from '../../../src/features/shared/ui';

afterEach(async () => { await cleanup(); });
const none = () => {};

test('a spinner on its own says what it waits for, and one beside its text is not said twice', async () => {
  await render(<Spinner label="Loading more workouts" />);
  expect(screen.getByRole('progressbar', { name: 'Loading more workouts', busy: true })).toBeTruthy();
  await screen.rerender(<Spinner />);
  expect(screen.queryByRole('progressbar')).toBeNull();
});

test('each choice in a bar says which question it answers', async () => {
  await render(<Segmented label="Weight" selected="kg" onSelect={none} items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} testID="unit" />);
  expect(screen.getByRole('radio', { name: 'kg, Weight', checked: true })).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'lb, Weight', checked: false })).toBeTruthy();
});

test('groups of rows and chips carry their name', async () => {
  await render(<><Choices label="Effort"><ChoiceRow title="Hard" selected onPress={none} /></Choices>
    <Choices multi label="Equipment"><ChoiceRow multi title="Bench" selected onPress={none} /></Choices>
    <ChipSet label="Side"><ChipChoice label="Left" selected onPress={none} /></ChipSet></>);
  for (const name of ['Effort', 'Equipment', 'Side']) expect(screen.getByLabelText(name)).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Hard' })).toBeTruthy();
  // iPhone reads no name from a group, so short labels carry it themselves.
  expect(screen.getByRole('checkbox', { name: 'Left, Side' })).toBeTruthy();
});

test('a chip or field that repeats on one page can say which one it is', async () => {
  await render(<><ChipSet label="Set 2 weight"><ChipChoice label="No added weight" selected={false} onPress={none} /></ChipSet>
    <TextAnswer label="Set 2 reps" spokenLabel="Set 2 reps, Exercise 1" value="8" onChangeText={none} /></>);
  expect(screen.getByRole('checkbox', { name: 'No added weight, Set 2 weight' })).toBeTruthy();
  expect(screen.getByText('Set 2 reps')).toBeTruthy();
  expect(screen.getByLabelText('Set 2 reps, Exercise 1')).toBeTruthy();
});

test('a choice bar that cannot be used for the moment says so and does nothing', async () => {
  const change = jest.fn();
  await render(<Segmented label="Weight" disabled selected="kg" onSelect={change} items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />);
  await fireEvent.press(screen.getByRole('radio', { name: 'lb, Weight', disabled: true }));
  expect(change).not.toHaveBeenCalled();
});

test('the short answers about a plan and the note about experience say what they answer', async () => {
  await render(<>{daysAnswer(3, none)}{minutesAnswer(45, none)}{experienceNoteAnswer('', none)}</>);
  expect(screen.getByRole('checkbox', { name: `3, ${QUESTION.days}`, checked: true })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: `45, ${QUESTION.minutes}`, checked: true })).toBeTruthy();
  expect(screen.getByLabelText(QUESTION.experienceNote).props.placeholder).toBe('Type it');
});

test('once three goals are chosen the others say they cannot be chosen, until one is taken back', async () => {
  const change = jest.fn();
  const [first, second, third, fourth] = GOALS;
  await render(goalsAnswer([first.key, second.key, third.key], change));
  await fireEvent.press(screen.getByRole('checkbox', { name: new RegExp(`^${fourth.title}`), checked: false, disabled: true }));
  expect(change).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('checkbox', { name: new RegExp(`^${first.title}`), checked: true, disabled: false }));
  expect(change).toHaveBeenCalledWith([second.key, third.key]);
  await screen.rerender(goalsAnswer([first.key, second.key], change));
  expect(screen.getByRole('checkbox', { name: new RegExp(`^${fourth.title}`), disabled: false })).toBeTruthy();
});
