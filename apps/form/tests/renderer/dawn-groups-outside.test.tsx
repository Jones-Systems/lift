import { describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { theme } from '../../src/coreLab/dawn/common';
import { dawn } from '../../src/coreLab/dawn';
import { fromSession, type SharedWorkout } from '../../src/coreLab/dawn/groups/model';
import { contentsOf, describe as spoken, details, offered, shownOf, type Choices } from '../../src/coreLab/dawn/groups/OutsideModel';
import { Picture } from '../../src/coreLab/dawn/groups/OutsidePicture';
import { OutsideShare, type OutsideStart } from '../../src/coreLab/dawn/groups/OutsideShare';
import { fit, widthOf } from '../../src/coreLab/dawn/groups/OutsideType';
import { sampleHistory } from '../../src/coreLab/demoStore';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const session = sampleHistory(Date.UTC(2027, 0, 2, 12))[0];
const workout: SharedWorkout = { ...fromSession(session, 'lb'), weights: true };
const day = session.savedAt!;
const plain: Choices = { look: 'sunrise', shape: 'tall', place: 'bottom', on: [], words: '', name: 'Bluebird' };
const open = (start?: OutsideStart, back = () => {}) => render(
  <MotionProvider reduceMotion><OutsideShare theme={theme} design={dawn} reduced workout={workout} day={day} name="Bluebird" start={start} back={back} /></MotionProvider>,
);
const picture = (look: string) => screen.getByTestId(`outside-picture-${look}`).props.accessibilityLabel as string;
// The page ignores a second tap that lands at once. Here each tap is its own.
const later = () => { const now = performance.now(); jest.spyOn(performance, 'now').mockReturnValue(now + 1000); };
const press = async (id: string) => { later(); await fireEvent.press(screen.getByTestId(id)); };

describe('sharing outside Form', () => {
  test('a picture starts with a name and two counts, and holds nothing else', () => {
    const shown = shownOf(workout, day, plain);
    expect(shown).toEqual({ title: workout.title, exercises: 3, sets: 7, moves: workout.moves.map(move => ({ sets: move.sets.map(() => ({})) })) });
    expect(contentsOf(shown, offered(workout, day))).toEqual({
      on: 'workout name, 3 exercises and 7 sets', off: 'reps, weights, time, date and your name', personal: '',
    });
    expect(spoken(shown, 'sunrise', 'bottom', false, 6)).not.toMatch(/reps|lb|min|Bluebird|Squat/);
  });

  test('each detail arrives only by its own switch', () => {
    const text = { reps: /reps/, weights: /15 lb/, minutes: /20 min/, day: /December 31/, name: /Bluebird/ };
    for (const one of details) {
      const said = spoken(shownOf(workout, day, { ...plain, on: [one] }), 'sunrise', 'bottom', false, 6);
      for (const other of details) expect(text[other].test(said)).toBe(other === one);
    }
    // There is no switch for a check-in or anything about health, so no picture can carry one.
    expect(details).toEqual(['reps', 'weights', 'minutes', 'day', 'name']);
  });

  test('a detail that does not exist is never offered, or said to be left out', () => {
    const bare = { ...workout, weights: false, minutes: undefined };
    expect(offered(bare)).toEqual(['reps', 'name']);
    expect(contentsOf(shownOf(bare, undefined, { ...plain, look: 'list', on: details }), offered(bare)).on)
      .toBe('workout name, exercise names, 3 exercises, 7 sets, reps and your name');
  });

  test('a switch changes the picture, and the line says who could see it', async () => {
    await open();
    expect(picture('sunrise')).not.toContain('15 lb');
    await press('outside-details');
    expect(screen.getByText(/^Nothing personal is on it yet/)).toBeTruthy();
    for (const name of ['reps', 'weights', 'long it took', 'date', 'name']) expect(screen.getByRole('switch', { name: new RegExp(name), checked: false })).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Put the weights on the picture' }));
    await fireEvent.changeText(screen.getByTestId('outside-words'), '  Felt   good. ');
    expect(picture('sunrise')).toContain('15 lb');
    expect(picture('sunrise')).toContain('Your words: Felt good.');
    expect(screen.getByText('Anyone who gets this picture can see your weights and words, and can pass it on.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Put the weights on the picture' }));
    expect(picture('sunrise')).not.toContain('15 lb');
  });

  test('the last step shows the same picture, sends nothing, and coming back keeps every choice', async () => {
    const back = jest.fn();
    await open('list-more', back);
    const before = picture('list');
    await press('outside-done');
    await press('outside-next');
    expect(picture('list')).toBe(before);
    expect(screen.getByText('This is a demo. Nothing is sent, posted, saved or copied.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox', { name: /^Send it in a message/ }));
    expect(picture('list')).toBe(before);
    await press('outside-change');
    expect(picture('list')).toBe(before);
    expect(back).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledTimes(1);
  });

  test('everything said about a long list is also drawn in it', async () => {
    const long = { ...fromSession(sampleHistory(Date.UTC(2027, 0, 2, 12))[1], 'lb'), weights: true };
    const shown = shownOf(long, day, { ...plain, look: 'list', on: details, words: 'Went anyway, and so glad I did.' });
    expect(shown.moves).toHaveLength(5);
    for (const shape of ['tall', 'square'] as const) {
      const view = await render(<MotionProvider reduceMotion><Picture theme={theme} look="list" shape={shape} place="bottom" shown={shown} width={300} /></MotionProvider>);
      const drawn = JSON.stringify(view.toJSON());
      for (const move of shown.moves) for (const word of move.name!.split(' ')) expect(drawn).toContain(word);
      for (const load of new Set(shown.moves.flatMap(move => move.sets.map(set => set.load!)))) expect(drawn.split(`"${load}"`).length - 1)
        .toBe(shown.moves.filter(move => move.sets[0].load === load).length);
      await view.unmount();
    }
  });

  test('words of any length stay inside the picture', () => {
    for (const words of ['Hi', 'First one back. It felt good.', 'Supercalifragilisticexpialidocious', 'W'.repeat(60), 'ありがとう、今日も元気に動けました。明日もまた続けます。']) {
      const { size, lines } = fit(words, 'display', 30, 308, 2);
      expect(lines.join('').replaceAll(' ', '')).toBe(words.replaceAll(' ', ''));
      for (const line of lines) expect(widthOf(line, 'display', size)).toBeLessThanOrEqual(308);
    }
  });
});
