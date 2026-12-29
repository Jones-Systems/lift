import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { alternatives, AREAS, offered, opening, reduce, setsDone, setsLeft, suggest, understand, type Answers } from '../../src/features/flows/to3/flow';
import { Flow } from '../../src/features/flows/to3/FlowTo3';
import { findGalleryPage } from '../../src/gallery/registry';

const tap = (id: string) => fireEvent.press(screen.getByTestId(id));
const words = (id: string) => [screen.getByTestId(id).props.children].flat().join('');

describe('the next best thing', () => {
  test('one suggestion, a better one after "Not this", a workout left part way, and that workout first', async () => {
    expect(findGalleryPage('flow-to3')).not.toBeNull();
    await render(<Flow start="" reduceMotion />);
    expect(words('to3-title')).toBe('Legs and hips');
    expect(words('to3-reason')).toMatch(/last trained legs on Thursday/);

    await tap('to3-notthis'); await tap('to3-why-sore'); await tap('to3-sore-knee');
    expect(words('to3-title')).toBe('Upper body');
    await tap('to3-undo');
    expect(words('to3-title')).toBe('Legs and hips');

    await tap('to3-start');
    expect(words('to3-title')).toBe('Back squat');
    await tap('to3-weight-more'); await tap('to3-log');
    expect(words('to3-note')).toBe('Set 1 logged.');
    await tap('to3-leave');
    expect(words('to3-size')).toBe('10 of 11 sets left, about 30 minutes');
    await tap('to3-start');
    expect(words('to3-weight')).toBe('100');
  });

  test('looking at a workout and leaving without logging leaves nothing behind', () => {
    const left = [{ type: 'start' }, { type: 'leave' }] as const;
    expect(left.reduce(reduce, opening('today'))).toMatchObject({ screen: 'today', session: null });
  });

  test('every mix of answers gives a workout that respects them, or an honest day off', () => {
    const flags = [false, true];
    for (const long of flags) for (const tired of flags) for (const home of flags) for (const did of [undefined, 'legs', 'upper', 'both'] as const) for (const sore of [undefined, ...AREAS.map((a) => a.id)]) {
      const answers: Answers = { long, tired, home, did, sore }, plan = suggest(answers);
      if (!plan) { expect(sore || did).toBeTruthy(); continue; }
      const moves = plan.items.map((i) => i.move);
      if (long) expect(moves.length).toBeLessThan(3);
      if (home) expect(plan.items.every((i) => i.weight === 0)).toBe(true);
      if (did === 'legs') expect(moves).not.toEqual(expect.arrayContaining(['back-squat']));
      if (long) expect(setsLeft(plan.items)).toBeLessThan(setsLeft(suggest({ home, did, sore })!.items));
      if (sore === 'knee') expect(moves).not.toEqual(expect.arrayContaining(['reverse-lunge']));
      expect(plan.items.every((i) => i.sets > 0)).toBe(true);
    }
  });

  test('finished sets survive every change to an unfinished workout', () => {
    const start = opening('unfinished'), done = setsDone(start.session!.items);
    const shorter = reduce(start, { type: 'say', answers: { long: true }, note: '' }), plan = offered(shorter)!;
    expect(setsDone(plan.items)).toBe(done);
    expect(setsLeft(plan.items)).toBe(2);
    const saved = reduce(start, { type: 'finishHere' });
    expect(setsDone(saved.finished!.items)).toBe(done);
    expect(reduce(saved, { type: 'undo' }).session).toEqual(start.session);
  });

  test('"Something else today" really is something else, with the unfinished one kept beside it', () => {
    const aside = reduce(opening('unfinished'), { type: 'aside' });
    expect(offered(aside)!.title).toBe('Upper body');
    expect(alternatives(aside)[0].id).toBe('resume');
  });

  test('own words are matched to an answer or admitted as not understood', () => {
    expect(understand('my knee is a bit off and I only have 15 minutes')).toEqual({ answers: { sore: 'knee', long: true }, rest: false });
    expect(understand('purple')).toBeNull();
    expect(reduce(opening('notthis'), { type: 'words', text: 'purple' })).toMatchObject({ ask: 'why', lost: true });
  });
});
