import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import type { Training } from '../../src/journeys/model';
import type { Entry, JourneyPort, Move, Session } from '../../src/journeys/port';
import { useTraining } from '../../src/journeys/training';

const move = (key: string, values: Partial<Move> = {}): Move => ({
  key, id: 'row', name: 'Row', kind: 'weighted', sets: 1, reps: 8, kg: 10.123456, restSeconds: 60,
  movement: null, cues: ['Slow return'], constraints: [], steps: [], focus: '', equipment: '', loadLabel: 'Load',
  ...values,
});
const set = (key: string, values: Partial<Entry> = {}): Entry => ({
  key, id: 'set-' + key, number: 1, reps: 8, kg: 10.123456, ...values,
});
const session = (moves: Move[], sets: Entry[] = []): Session => ({
  id: 'today', startedAt: '2026-01-02T12:00:00Z', completedAt: null, sets,
  routine: { id: 'plan', name: 'Morning', minutes: 20, moves },
});

async function mount(active: Session | null, options: Partial<JourneyPort> = {}) {
  const save = jest.fn<JourneyPort['save']>(), remove = jest.fn<JourneyPort['remove']>(), finish = jest.fn();
  const noop = () => {};
  const notify = jest.fn();
  let data: JourneyPort = {
    variant: 'harbor', name: 'Athlete', catalog: [], primary: {}, plans: [], plan: null, history: [],
    prefs: { unit: 'lb', reducedMotion: false, advanced: false, speak: false, rate: 1, restSeconds: 45, largeText: false },
    busy: false, locked: false, historyLoading: false, active, paused: null, receipt: null,
    updatePrefs: noop, pin: noop, selectPlan: noop, start: noop, resume: noop, leave: noop, clearReceipt: noop,
    save, remove, finish, ...options,
  };
  const view = await renderHook((port: JourneyPort) => useTraining(port, notify), { initialProps: data });
  const run = () => view.result.current!;
  const perform = (action: (training: Training) => void) => act(async () => { action(run()); });
  async function update(changes: Partial<JourneyPort>) {
    data = { ...data, ...changes };
    await view.rerender(data);
  }
  return { run, perform, update, save, remove, finish, unmount: view.unmount };
}

afterEach(() => { jest.useRealTimers(); });

describe('training journey', () => {
  test('keys drafts and skips by occurrence, wraps around and resolves history by exercise', async () => {
    const today = session([move('a'), move('b', { reps: 5 }), move('c', { id: 'press' })]);
    const row = set('old-row', { reps: 11 });
    const past = { ...session([move('old-row'), move('a', { id: 'press' })], [row, set('a')]),
      id: 'past', completedAt: '2026-01-02T12:20:00Z' };
    const f = await mount(null, { history: [past], primary: { row: 'Stay steady' } });
    expect(f.run()).toBeNull();
    await f.update({ active: today });
    expect(f.run()).toMatchObject({ previous: row, cue: 'Stay steady', index: 0 });
    await f.perform(t => t.changeReps(7));
    await f.perform(t => t.choose(1));
    expect(f.run()).toMatchObject({ reps: 5, draft: { key: 'b' } });
    await f.perform(t => t.skipMove());
    expect(f.run().index).toBe(2);
    await f.perform(t => t.skipMove());
    expect(f.run()).toMatchObject({ index: 0, reps: 7 });
    await f.perform(t => t.skipMove());
    expect(f.run()).toMatchObject({ needsSet: false, canSave: false });
    await f.perform(t => t.choose(0));
    expect(f.run()).toMatchObject({ needsSet: true, reps: 7 });
    const stale = f.run().save;
    await f.update({ active: { ...today, id: 'different-session' } });
    expect(f.run().reps).toBe(8);
    await act(async () => { stale(); });
    expect(f.save).not.toHaveBeenCalled();
    expect(f.finish).not.toHaveBeenCalled();
  });

  test('guards double taps, keeps a failed display-unit draft and ignores later unrelated readback', async () => {
    const today = session([move('a', { sets: 2 }), move('b')]);
    const f = await mount(today);
    await f.perform(t => { t.changeLoad(50.25); t.changeReps(6); });
    await f.perform(t => { t.save(); t.save(); });
    expect(f.save.mock.calls).toEqual([[{ key: 'a', number: 1, kg: 22.793, reps: 6 }]]);
    expect(f.run()).toMatchObject({ canSave: false, number: 1, rest: null });
    await f.update({ busy: true, locked: true });
    await f.update({ busy: false, problem: { message: 'Still checking' } });
    await f.perform(t => t.save());
    expect(f.save).toHaveBeenCalledTimes(1);
    await f.update({ locked: false, problem: { message: 'Rejected' } });
    expect(f.run()).toMatchObject({ canSave: true, load: 50.25, reps: 6, rest: null });
    const other = set('b', { kg: 22.793, reps: 6 });
    await f.update({ problem: undefined, active: { ...today, sets: [other] } });
    expect(f.run().rest).toBeNull();
    await f.perform(t => t.save());
    await f.update({ busy: true });
    await f.update({ busy: false, active: { ...today, sets: [other, set('a', { reps: 5 })] } });
    expect(f.run()).toMatchObject({ number: 2, reps: 5, rest: null });
  });

  test('uses exact confirmed values across repeats, edit, undo and final review', async () => {
    const today = session([move('a', { sets: 2 })]);
    const f = await mount(today);
    await f.perform(t => { t.changeLoad(t.load); t.changeReps(9); });
    await f.perform(t => t.save());
    const first = set('a', { reps: 9 });
    expect(f.save).toHaveBeenCalledWith({ key: 'a', number: 1, reps: 9, kg: 10.123456 });
    await f.update({ active: { ...today, sets: [first] } });
    expect(f.run()).toMatchObject({ number: 2, draft: { reps: 9, kg: first.kg }, rest: { entry: first } });
    await f.perform(t => { t.rest!.undo(); t.rest!.undo(); });
    expect(f.remove.mock.calls).toEqual([[first.id]]);
    expect(f.run().number).toBe(2);
    await f.update({ active: today });
    expect(f.run()).toMatchObject({ number: 1, rest: null, editing: null, draft: { reps: 9, kg: first.kg } });
    expect(f.run().draft.id).toBeUndefined();
    await f.perform(t => t.save());
    await f.update({ active: { ...today, sets: [first] } });
    await f.perform(t => t.rest!.skip());
    await f.perform(t => t.changeReps(7));
    await f.perform(t => t.edit(first));
    await f.perform(t => t.changeReps(10));
    await f.perform(t => t.save());
    const edited = { ...first, reps: 10 };
    expect(f.save).toHaveBeenLastCalledWith(edited);
    await f.update({ active: { ...today, sets: [edited] } });
    expect(f.run()).toMatchObject({ rest: null, editing: null, number: 2, reps: 7 });
    await f.perform(t => t.save());
    const second = set('a', { id: 'second', number: 2, reps: 7 });
    await f.update({ active: { ...today, sets: [edited, second] } });
    expect(f.run()).toMatchObject({ needsSet: false, canSave: false, rest: null });
    expect(f.finish).not.toHaveBeenCalled();
    await f.perform(t => t.edit(second));
    await f.perform(t => t.cancelEdit());
    await f.perform(t => t.remove(edited));
    await f.update({ active: { ...today, sets: [second] } });
    expect(f.run()).toMatchObject({ needsSet: true, draft: { number: 1 } });
  });

  test('restore puts back a corrected or removed set exactly, without starting a rest', async () => {
    const first = set('a', { reps: 9 });
    const today = session([move('a', { sets: 3 })], [first]);
    const f = await mount(today);
    const edited = { ...first, reps: 10 };
    await f.update({ active: { ...today, sets: [edited] } });
    await f.perform(t => { t.restore(first); t.restore(first); });
    expect(f.save.mock.calls).toEqual([[first]]);
    await f.update({ active: { ...today, sets: [first] } });
    expect(f.run()).toMatchObject({ rest: null, editing: null, number: 2 });
    await f.perform(t => t.remove(first));
    await f.update({ active: { ...today, sets: [] } });
    await f.perform(t => t.restore(first));
    const { id, ...values } = first;
    expect(f.save).toHaveBeenLastCalledWith(values);
    await f.update({ active: { ...today, sets: [{ ...values, id: id + '-again' }] } });
    expect(f.run()).toMatchObject({ rest: null, editing: null, number: 2 });
  });

  test('account numbers can jump over voided slots without skipping targets or carrying rest across sessions', async () => {
    const noop = () => {};
    const today = session([move('a', { sets: 3 })], [set('a', { number: 2 })]);
    const f = await mount(today, { account: { settings: noop, plans: noop, cues: noop } });
    expect(f.run()).toMatchObject({ number: 2, rest: null });
    await f.perform(t => t.changeReps(0));
    await f.perform(t => t.save());
    expect(f.save).not.toHaveBeenCalled();
    await f.perform(t => { t.changeLoad(50.25); t.changeReps(12); });
    await f.perform(t => t.save());
    const accepted = set('a', { id: 'higher', reps: 12, kg: 22.793, number: 4 });
    await f.update({ active: { ...today, sets: [...today.sets, accepted] } });
    expect(f.run()).toMatchObject({ number: 3, needsSet: true, reps: 12, load: 50.25, rest: { entry: accepted } });
    const undo = f.run().rest!.undo;
    await f.update({ active: null, paused: today });
    await act(async () => { undo(); });
    expect(f.remove).not.toHaveBeenCalled();
    expect(f.run()).toBeNull();
  });

  test('preserves omitted source reports, exact explicit units and basis, and practice without reps', async () => {
    const today = session([move('a', { kind: 'source-reps', kg: null }),
      move('b', { kind: 'source-practice', reps: null, kg: null, sets: 2 })]);
    const f = await mount(today);
    await f.perform(t => t.save());
    expect(f.save.mock.calls[0][0]).toStrictEqual({ key: 'a', number: 1, reps: 8, kg: null });
    const a = set('a', { kg: null });
    await f.update({ active: { ...today, sets: [a] } });
    await f.perform(t => t.rest!.skip());
    await f.perform(t => { t.changeReps(9); t.changeLoad(20); });
    const reported = { state: 'knownValue', value: 12.34567, unit: 'kg', basis: 'assistance' } as const;
    await f.perform(t => t.changeReported({ ...reported, value: 501 }));
    expect(f.run().canSave).toBe(false);
    await f.perform(t => t.changeReported(reported));
    await f.perform(t => t.save());
    expect(f.save).toHaveBeenLastCalledWith({ key: 'b', number: 1, reps: null, kg: null, reported });
    const b = set('b', { kg: null, reps: null, reported });
    await f.update({ active: { ...today, sets: [a, b] } });
    await f.perform(t => t.edit(b));
    expect(f.run().draft).toEqual(b);
    await f.perform(t => t.changeReported({ state: 'unknown', confirmed: true }));
    await f.perform(t => t.save());
    expect(f.save).toHaveBeenLastCalledWith({ ...b, reported: { state: 'unknown', confirmed: true } });
  });

  test('reconciles the deadline on foreground and preserves a paused fractional second across extension', async () => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
    const listeners = new Set<(state: AppStateStatus) => void>();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((event, listener) => {
      const change = listener as (state: AppStateStatus) => void;
      if (event === 'change') listeners.add(change);
      return { remove: () => { listeners.delete(change); } };
    });
    const app = (state: AppStateStatus) => act(async () => { listeners.forEach(change => change(state)); });
    const today = session([move('a', { restSeconds: 20 }), move('b')]);
    const f = await mount(today);
    await f.perform(t => t.save());
    await f.update({ active: { ...today, sets: [set('a')] } });
    expect(f.run().rest).toMatchObject({ seconds: 20, total: 20, move: { key: 'a' } });
    await act(async () => { jest.advanceTimersByTime(2500); });
    await f.perform(t => t.rest!.toggle());
    await f.perform(t => t.rest!.extend());
    await act(async () => { jest.advanceTimersByTime(60000); });
    expect(f.run().rest).toMatchObject({ seconds: 33, total: 35, paused: true });
    await f.perform(t => t.rest!.toggle());
    await app('background');
    jest.setSystemTime(Date.now() + 31500);
    await app('active');
    expect(f.run().rest?.seconds).toBe(1);
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(f.run().rest).toBeNull();
    expect(listeners.size).toBe(0);
    await f.unmount();
  });
});
