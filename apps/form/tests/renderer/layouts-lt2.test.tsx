import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Lt2App, VERSIONS } from '../../src/features/layouts/lt2/Lt2Gallery';
import { initial, isRest, planFor, recorded, reduce, setsIn, type State } from '../../src/features/layouts/lt2/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { findGalleryPage } from '../../src/gallery/registry';

afterEach(cleanup);
const logAll = (s: State): State => { let at = s; for (let i = 0; i < 40 && at.flow === 'workout'; i += 1) at = reduce(at, { type: 'log', now: 0 }); return at; };

describe('Today, refined', () => {
  test('is registered, with ten differently named versions', () => {
    expect(findGalleryPage('layouts-lt2')?.title).toBe('Today, refined');
    expect(new Set(VERSIONS.map((v) => v.title)).size).toBe(10);
  });
  test('a workout asks first, records every set and is saved on today', () => {
    let s = reduce(initial('ready'), { type: 'ask' }); expect(s.flow).toBe('ask');
    s = logAll(reduce(s, { type: 'begin' })); expect(s.flow).toBe('finish'); expect(recorded(s)).toBe(setsIn(planFor(35)));
    s = reduce(s, { type: 'save' }); expect(s.days[7]).toBe('done'); expect(s.flow).toBe('saved');
  });
  test('a change of length, a move and a recorded set can each be undone', () => {
    const s = initial('ready');
    for (const change of [{ type: 'minutes', minutes: 20 }, { type: 'reschedule', from: 7, to: 8 }] as const) expect(reduce(reduce(s, change), { type: 'undo' }).days).toEqual(s.days);
    const w = initial('workout'), logged = reduce({ ...w, reps: 9 }, { type: 'log', now: 0 }); expect(logged.log[0]).toHaveLength(2);
    const back = reduce(logged, { type: 'undo' }); expect(back.log[0]).toHaveLength(1); expect(back.reps).toBe(9); expect(back.restFrom).toBeNull();
  });
  test('a missed day can be let go, and taken back', () => {
    const s = reduce(initial('missed'), { type: 'let-go' }); expect(isRest(s)).toBe(true); expect(s.days[9]).toBe('planned');
    expect(reduce(s, { type: 'undo' }).days[7]).toBe('missed');
  });
  test.each(VERSIONS.map((v, i) => [v.title, i + 1] as const))('%s asks before a workout and lets you stay', async (_, version) => {
    await render(<MotionProvider reduceMotion><Lt2App version={version} /></MotionProvider>);
    if (version === 6) { await fireEvent.press(screen.getByTestId('lt2-a-35')); await fireEvent.press(screen.getByTestId('lt2-fresh')); }
    await fireEvent.press(screen.getByTestId('lt2-start')); expect(screen.getByTestId('lt2-begin')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('lt2-not-now')); expect(screen.queryByTestId('lt2-begin')).toBeNull();
  });
});
