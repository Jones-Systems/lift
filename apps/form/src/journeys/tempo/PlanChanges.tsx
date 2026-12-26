import { useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Journey } from '../model';
import type { Guide, Move, Routine, Setup } from '../port';
import { asMove, routineFor, shorter, weighted } from '../sample/routine';
import { step } from './plan.tokens';
import { targetsFor, useExtras } from './store';

const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(word => word.length > 2);
/** Movements that could stand in, with the ones that work the same area first. */
export function alternatives(catalog: Guide[], plan: Routine, setup: Setup, move?: Move) {
  const area = new Set(words(move?.focus ?? ''));
  const main = words(move?.focus ?? '')[0];
  const near = (guide: Guide) => words(guide.focus).filter(word => area.has(word)).length + Number(words(guide.focus)[0] === main);
  return catalog.filter(guide => guide.movement && guide.id !== 'forearm-plank' && (setup.gear === 'dumbbells' || !weighted(guide.movement))
    && !plan.moves.some(item => item.id === guide.id)).sort((a, b) => near(b) - near(a));
}

export type Change = { text: string; undo(): void };
/** Every edit is for today only, is saved at once and can be taken back. */
export function useChanges(j: Journey, plan: Routine) {
  const { data } = j;
  const sample = data.sample!;
  const extras = useExtras();
  const [last, setLast] = useState<Change | null>(null);
  const { setup } = sample;
  // Undo runs later, against the sample as it is by then.
  const live = useRef(sample);
  live.current = sample;

  function apply(next: Routine, text: string, also?: { redo(): void; undo(): void }) {
    if (data.busy || data.locked) return;
    const first = !sample.undoToday;
    sample.changeToday(next);
    also?.redo();
    setLast({ text, undo() {
      if (first) live.current.undoToday?.(); else live.current.changeToday(plan);
      also?.undo();
    } });
    AccessibilityInfo.announceForAccessibility?.(text);
  }
  const put = (moves: Move[], text: string, also?: { redo(): void; undo(): void }) => apply({ ...plan, moves }, text, also);
  return {
    last,
    clear: () => setLast(null),
    undo() { last?.undo(); setLast(null); },
    swap(move: Move, guide: Guide) {
      if (!guide.movement) return;
      const next = asMove(guide.movement, move.key, setup, move.sets, move.restSeconds);
      put(plan.moves.map(item => item.key === move.key ? next : item), `${guide.name} is in`);
    },
    sets(move: Move, count: number, without?: number) {
      if (count < 1 || count > step.setMax) return;
      const before = targetsFor(move, extras);
      const after = without === undefined ? Array.from({ length: count }, (_, i) => before[i] ?? before[before.length - 1])
        : before.filter((_, i) => i !== without);
      put(plan.moves.map(item => item.key === move.key ? { ...item, sets: count } : item),
        `${move.name}, ${count} ${count === 1 ? 'set' : 'sets'}`,
        { redo: () => extras.setTargets(move, after), undo: () => extras.setTargets(move, before) });
    },
    remove(move: Move) {
      if (plan.moves.length > 1) put(plan.moves.filter(item => item.key !== move.key), `${move.name} is out`);
    },
    add(guide: Guide) {
      if (!guide.movement || plan.moves.length >= step.moveMax) return;
      let n = plan.moves.length;
      while (plan.moves.some(item => item.key === 'm' + n)) n++;
      const sets = Math.min(step.setMax, plan.moves[0]?.sets ?? 2);
      put([...plan.moves, asMove(guide.movement, 'm' + n, setup, sets, data.prefs.restSeconds)], `${guide.name} is in`);
    },
    order(keys: string[]) {
      const moves = keys.flatMap(key => plan.moves.find(item => item.key === key) ?? []);
      if (moves.length === plan.moves.length && moves.some((item, i) => item.key !== plan.moves[i].key)) put(moves, 'New order saved');
    },
    length(minutes: Setup['minutes']) {
      const { history, prefs, schedule } = data;
      const today = schedule?.value?.today;
      const usual = routineFor({ ...setup, minutes: setup.minutes === 5 ? 20 : setup.minutes }, prefs.restSeconds, history, today);
      apply(minutes === 5 ? shorter(plan.minutes === 5 ? usual : plan, history, today) : routineFor({ ...setup, minutes }, prefs.restSeconds, history, today),
        `${minutes} minutes today`);
    },
  };
}
