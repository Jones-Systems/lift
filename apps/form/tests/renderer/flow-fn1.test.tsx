// After a workout: finishing, the one true thing it says, correcting a set in place with Undo, a note, History, and a
// shortened workout. The live 3D person needs WebGL and is not drawn here.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FlowFn1 } from '../../src/features/flows/fn1/FlowFn1';
import { compare, lifted, opened, recognise, reduce, screenName, startAt, STARTS, versusOf, type Action, type State } from '../../src/features/flows/fn1/model';

afterEach(async () => { await cleanup(); });
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const said = (id: string) => [screen.getByTestId(id).props.children].flat().join('');
const run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s);

describe('after a workout', () => {
  test('from the last set to History: finish, correct a set, undo it, add a note, open the day again', async () => {
    await render(<FlowFn1 start="logged" />);
    await press('fn1-log');
    expect(said('fn1-said')).toBe('Back squat, up\u00a05\u00a0pounds.');
    await press('fn1-see');
    expect(said('fn1-total')).toBe('7,080 lb');
    expect(said('fn1-weight-change')).toBe('lifted, 315 lb more');

    await press('fn1-move-back-squat');
    await press('fn1-set-3');
    await press('fn1-fix-reps-less');
    await press('fn1-fix-reps-less');
    expect(said('fn1-total')).toBe('6,890 lb');
    expect(screen.getByText('Was 95 lb × 8')).toBeTruthy();
    await press('fn1-undo-set');
    expect(said('fn1-total')).toBe('7,080 lb');

    await press('fn1-note');
    await press('fn1-starter-felt');
    await press('fn1-note-save');
    await press('fn1-close');
    expect(screen.getByText('Felt strong.')).toBeTruthy();
    await press('fn1-day-row-2026-12-29');
    await press('fn1-versus-2026-12-08');
    expect(said('fn1-change-back-squat')).toBe('10 lb more');
    await press('fn1-back');
    expect(screen.getByTestId('fn1-history')).toBeTruthy();
  });

  test('sets left ask first, and a shortened workout is compared only on what both days share', () => {
    const asked = run(startAt('workout'), { type: 'finish' });
    expect([asked.screen, asked.asking]).toEqual(['workout', true]);
    const short = run(asked, { type: 'finish-anyway' }, { type: 'see-changes' }), today = opened(short), then = versusOf(short)!;
    expect(lifted(today)).toBeLessThan(lifted(then));
    expect(compare(today, then)).toMatchObject({ weight: '315 lb more', note: 'Compared on three movements with' });
    expect(run(short, { type: 'back-to-workout' }, { type: 'log' }).entries[3].sets).toHaveLength(1);
  });

  test('what it says follows a correction and never claims a gain that is gone', () => {
    let s = startAt('correct');
    for (const n of [1, 2, 3]) s = run(s, ...(s.set === `2026-12-29-back-squat-${n}` ? [] : [{ type: 'set', id: `2026-12-29-back-squat-${n}` } as const]), { type: 'change-set', field: 'lb', by: -5 });
    expect(recognise(opened(s), s.sessions).title.replaceAll('\u00a0', ' ')).toBe('Push-up, 4 more reps.');
    const plain = run(startAt('changes'), { type: 'open', id: '2026-12-01' });
    expect(recognise(opened(plain), plain.sessions).title).toBe('Every set done.');
  });

  test('every named state opens on the screen it names', () => {
    const same: Record<string, string> = { 'last-set': 'workout', logged: 'workout', compare: 'changes', 'history-short': 'history' };
    for (const name of Object.keys(STARTS)) expect(screenName(startAt(name))).toBe(same[name] ?? name);
  });
});
