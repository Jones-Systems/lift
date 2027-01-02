import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { clipFor } from '../../src/movements/figure/clips';
import { stills } from '../../src/movements/figure/body/stills';
import { sheets } from '../../src/movements/figure/sheets';
import { forgetPlace } from '../../src/movements/place';
import { alone, LibraryScreen, movementById, movements, MovementScreen, muscles, pathOf, searchMovements, works, type LibraryHost, type LibraryKeep } from '../../src/movements';

jest.mock('../../src/movements/figure/Mover', () => ({ Mover: () => null }));
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));

const calls = { workout: 0, back: 0 };
function App({ keep: first, start, during, said }: { said?: LibraryHost['said']; keep?: Partial<LibraryKeep>; start?: string; during?: boolean }) {
  const [keep, set] = useState<LibraryKeep>({ view: 'pictures', sort: 'area', favorites: [], limits: false, ...first }), [today, setToday] = useState(['goblet-squat']), [stack, setStack] = useState<string[]>(start ? [start] : []);
  const host: LibraryHost = {
    today, keep, calm: true, during, said, insets: { top: 0, bottom: 0 }, setKeep: next => set(was => ({ ...was, ...next })),
    add: id => { setToday(was => [...was, id]); return () => setToday(was => was.filter(x => x !== id)); },
    openWorkout: () => { calls.workout++; }, openMovement: id => setStack(was => [...was, id]), back: () => { calls.back++; setStack(was => was.slice(0, -1)); },
  };
  const id = stack[stack.length - 1];
  return id ? <MovementScreen host={host} id={id} /> : <LibraryScreen host={host} />;
}
const press = async (id: string) => { await act(async () => { fireEvent.press(screen.getByTestId(id)); }); };
const show = async (ui: React.ReactElement) => { await act(async () => { await render(ui); }); };
beforeEach(() => { forgetPlace(); calls.workout = 0; calls.back = 0; });

describe('what the library knows', () => {
  it('has pictures, muscles and a pose for every movement', () => {
    for (const { id, main } of movements) {
      expect(stills[id]).toHaveLength(2); expect(sheets[id]).toHaveLength(2); expect(clipFor(id)).toBeTruthy();
      for (const muscle of main) { expect(muscles[muscle].proper).toBeTruthy(); expect(works[id].most[muscle]).toBeTruthy(); }
    }
  });
  it('links easier and harder both ways, never downhill', () => {
    for (const item of movements) {
      if (item.harder) { const next = movementById[item.harder.id]; expect(next.easier?.id).toBe(item.id); expect(next.level).toBeGreaterThanOrEqual(item.level); }
      if (item.easier) expect(movementById[item.easier.id].harder?.id).toBe(item.id);
      if (pathOf(item.id).length < 2) expect(alone[item.id]).toBeTruthy();
    }
  });
  it('combines equipment, body part, muscle and level', () => {
    const found = searchMovements(movements, { gear: 'none', family: 'legs', muscle: 'glutes' });
    expect(found.length).toBeGreaterThan(0);
    for (const item of found) { expect(item.gear).not.toContain('dumbbells'); expect(item.family).toBe('legs'); expect([...item.main, ...item.also]).toContain('glutes'); }
  });
});

describe('the library screen', () => {
  it('keeps filters when the view changes, and remembers the view', async () => {
    await show(<App />);
    await press('area-hips'); await press('gear-none');
    const said = screen.getByTestId('summary').props.children;
    await press('view-list'); await act(async () => { await new Promise(done => setTimeout(done, 200)); });
    expect(screen.getByTestId('summary').props.children).toBe(said);
    expect(screen.getByTestId('view-list').props.accessibilityState.checked).toBe(true);
    expect(screen.queryByTestId('open-push-up')).toBeNull();
    await press('clear');
    expect(screen.getByTestId('open-push-up')).toBeTruthy();
  });
  it('comes back from a movement with the filters still on', async () => {
    await show(<App />);
    await press('area-chest'); await press('open-push-up'); await press('movement-back');
    expect(screen.queryByTestId('open-bodyweight-squat')).toBeNull();
    expect(screen.getByTestId('open-push-up')).toBeTruthy();
  });
  it('offers a way out when nothing matches', async () => {
    await show(<App />);
    await press('area-hips'); await press('open-level'); await press('level-4'); await press('level-done');
    expect(screen.getByTestId('nothing')).toBeTruthy();
    await press('without-level');
    expect(screen.queryByTestId('nothing')).toBeNull();
  });
  it('does not answer something that hurts with movements', async () => {
    await show(<App />);
    await act(async () => { fireEvent.changeText(screen.getByTestId('search'), 'sore knees'); });
    expect(screen.getByTestId('about-pain')).toBeTruthy();
    expect(screen.queryByTestId('open-knee-push-up')).toBeNull();
    await press('see-gentle');
    expect(screen.getByTestId('open-sit-to-stand')).toBeTruthy();
    expect(screen.queryByTestId('open-push-up')).toBeNull();
  });
  it('leaves Extreme out for someone with movement limits', async () => {
    const extreme = movements.filter(m => m.level === 4); expect(extreme.length).toBeGreaterThan(0);
    await show(<App keep={{ limits: true }} />);
    for (const { id } of extreme) expect(screen.queryByTestId(`open-${id}`)).toBeNull();
  });
  it('keeps a favorite', async () => {
    await show(<App />);
    await press('heart-push-up'); await press('only-favorites');
    expect(screen.getByTestId('open-push-up')).toBeTruthy(); expect(screen.queryByTestId('open-wall-sit')).toBeNull();
  });
});

describe('what someone said is hard or sore', () => {
  const said: LibraryHost['said'] = id => id === 'incline-push-up' ? { never: true, words: 'Leans on your left shoulder' } : id === 'wall-push-up' ? { words: 'With a counter to hold.' } : undefined;
  it('is on the card, in both views, and hides nothing', async () => {
    for (const view of ['pictures', 'list'] as const) {
      await show(<App said={said} keep={{ view }} />);
      expect(screen.getByTestId('said-incline-push-up')).toHaveTextContent('Not for now: leans on your left shoulder');
      expect(screen.getByTestId('said-wall-push-up')).toHaveTextContent('With a counter to hold.');
      expect(screen.queryByTestId('said-push-up')).toBeNull(); await screen.unmount();
    }
  });
  it('keeps the path away from a step that is not for now, without borrowing its words', async () => {
    await show(<App said={said} start="knee-push-up" />);
    expect(screen.queryByTestId('step-incline-push-up')).toBeNull(); expect(screen.getByTestId('step-wall-push-up')).toBeTruthy(); expect(screen.getByTestId('steps-out')).toBeTruthy();
    expect(screen.queryByText(movementById['knee-push-up'].easier!.how)).toBeNull(); expect(screen.getByTestId('step-push-up')).toBeTruthy();
  });
  it('still opens one that is not for now, and says when every other step is out', async () => {
    await show(<App said={id => id === 'push-up' ? undefined : { never: true, words: 'Starts on the floor' }} start="push-up" />);
    expect(screen.getByTestId('movement-push-up')).toBeTruthy(); expect(screen.queryByTestId('step-knee-push-up')).toBeNull(); expect(screen.getByTestId('steps-out')).toBeTruthy(); expect(screen.queryByTestId('path-top')).toBeNull();
  });
});

describe('a movement', () => {
  it('adds to today, undoes it, and opens the workout', async () => {
    await show(<App start="push-up" />);
    await press('add'); expect(screen.getByTestId('in-workout')).toBeTruthy();
    await press('undo-add'); expect(screen.queryByTestId('in-workout')).toBeNull();
    await press('add'); await press('see-workout'); expect(calls.workout).toBe(1);
  });
  it('walks the steps, and stops before Extreme for someone with limits', async () => {
    await show(<App start="knee-push-up" keep={{ limits: true }} />);
    expect(screen.queryByTestId('step-one-arm-push-up')).toBeNull();
    await press('step-push-up'); expect(screen.getByTestId('movement-push-up')).toBeTruthy(); expect(screen.getByTestId('steps-out')).toHaveTextContent(/Extreme/); expect(screen.queryByTestId('path-top')).toBeNull();
  });
  it('says what a muscle does in daily life when it is tapped', async () => {
    await show(<App start="push-up" />);
    await press('works-chest'); expect(screen.getByTestId('daily')).toBeTruthy();
  });
  it('offers the way back to the set, and no adding, during a workout', async () => {
    await show(<App start="goblet-squat" during />);
    expect(screen.queryByTestId('add')).toBeNull(); expect(screen.queryByTestId('in-workout')).toBeNull();
    await press('movement-back'); expect(calls.back).toBe(1);
  });
});
