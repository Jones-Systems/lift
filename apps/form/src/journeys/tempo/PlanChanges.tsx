import { useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { Journey } from '../model';
import type { Guide, Move, Routine, Session, Setup } from '../port';
import { count } from '../progress/records';
import { asMove, routineFor, shorter, weighted } from '../sample/routine';
import { step } from './plan.tokens';
import { targetsFor, useExtras, type SetTarget } from './store';

const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(word => word.length > 2);
/** Exercises that could stand in, with the ones that work the same area first. */
export function alternatives(catalog: Guide[], plan: Routine, setup: Setup, move?: Move) {
  const area = new Set(words(move?.focus ?? ''));
  const main = words(move?.focus ?? '')[0];
  const near = (guide: Guide) => words(guide.focus).filter(word => area.has(word)).length + Number(words(guide.focus)[0] === main);
  return catalog.filter(guide => guide.movement && guide.id !== 'forearm-plank' && (setup.gear === 'dumbbells' || !weighted(guide.movement))
    && !plan.moves.some(item => item.id === guide.id)).sort((a, b) => near(b) - near(a));
}

/** Whether an exercise trains the same part of the body as this one. */
export const alike = (guide: Guide, move: Move) => words(guide.focus).some(word => words(move.focus).includes(word));

const signed = (plan: Routine) => plan.minutes + ':' + plan.moves.map(move => `${move.key}/${move.id}/${move.sets}`).join();
const total = (moves: Move[]) => moves.reduce((n, move) => n + move.sets, 0);
/** The same workout at another length: the same order, and nothing that was taken out comes back. */
export function fit(base: Routine, minutes: Setup['minutes'], history: Session[], today?: string): Routine {
  if (minutes === base.minutes) return base;
  const { moves } = base, ratio = minutes / base.minutes;
  const goal = Math.max(1, Math.round(total(moves) * ratio));
  if (minutes === 5 || goal < moves.length) {
    const short = shorter(base, history, today);
    const kept = minutes === 5 ? moves.filter(move => short.moves.some(item => item.key === move.key)) : moves.slice(0, goal);
    return { ...minutes === 5 ? short : base, minutes, moves: kept.map(move => ({ ...move, sets: 1 })) };
  }
  // Every exercise keeps its share of the sets; the largest remainders round up until the time is filled.
  const next = moves.map(move => ({ ...move, sets: Math.min(step.setMax, Math.max(1, Math.floor(move.sets * ratio))) }));
  const owed = (i: number) => moves[i].sets * ratio - next[i].sets;
  while (total(next) < goal) {
    const room = next.map((_, i) => i).filter(i => next[i].sets < step.setMax).sort((a, b) => owed(b) - owed(a) || a - b);
    if (!room.length) break;
    next[room[0]].sets++;
  }
  return { ...base, minutes, moves: next };
}
/** The workout as it was before its length changed, so a shorter day can grow back exactly. */
type Whole = { day: string; of: string; plan: Routine };
const whole = 'plan.whole';

export type Change = { text: string; undo(): void; /** The exercise it happened to, so Undo can stand right there. */ at?: string; swap?: boolean; tuned?: boolean; /** With the exercise's name, for when the news stands apart from it. */ full?: string; was?: SetTarget[] };
type Where = Pick<Change, 'at' | 'swap' | 'full'>;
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

  function apply(next: Routine, text: string, also?: { redo(): void; undo(): void }, where?: Where) {
    if (data.busy || data.locked) return;
    const first = !sample.undoToday;
    sample.changeToday(next);
    also?.redo();
    setLast({ ...where, text, undo() {
      if (first) live.current.undoToday?.(); else live.current.changeToday(plan);
      also?.undo();
    } });
    AccessibilityInfo.announceForAccessibility?.(text);
  }
  // Minutes follow the sets, at the pace of the weekly plan.
  const lasting = (moves: Move[]) => {
    const usual = routineFor(setup, data.prefs.restSeconds, data.history, data.schedule?.value?.today);
    return Math.max(1, Math.round(total(moves) * usual.minutes / Math.max(1, total(usual.moves))));
  };
  const put = (moves: Move[], text: string, also?: { redo(): void; undo(): void }, where?: Where) => apply({ ...plan, moves, minutes: total(moves) === total(plan.moves) ? plan.minutes : lasting(moves) }, text, also, where);
  return {
    last,
    clear: () => setLast(null),
    undo() { last?.undo(); setLast(null); },
    swap(move: Move, guide: Guide) {
      if (!guide.movement) return;
      const next = asMove(guide.movement, move.key, setup, move.sets, move.restSeconds);
      put(plan.moves.map(item => item.key === move.key ? next : item), `Swapped for ${guide.name.toLowerCase()}`, undefined, { at: move.key, swap: true });
    },
    sets(move: Move, sets: number, without?: number) {
      if (sets < 1 || sets > step.setMax) return;
      const before = targetsFor(move, extras);
      const after = without === undefined ? Array.from({ length: sets }, (_, i) => before[i] ?? before[before.length - 1])
        : before.filter((_, i) => i !== without);
      put(plan.moves.map(item => item.key === move.key ? { ...item, sets } : item),
        `Now ${count(sets, 'set')}`,
        { redo: () => extras.setTargets(move, after), undo: () => extras.setTargets(move, before) }, { at: move.key, full: `${move.name}, ${count(sets, 'set')}` });
    },
    /** New numbers for the sets. Stepping through several values in a row is one change, taken back in one go. */
    tune(move: Move, targets: SetTarget[]) {
      const before = last?.tuned && last.at === move.key ? last.was! : targetsFor(move, extras);
      extras.setTargets(move, targets);
      setLast({ at: move.key, tuned: true, was: before, text: 'Changed', full: `${move.name} changed`, undo: () => extras.setTargets(move, before) });
    },
    remove(move: Move) {
      if (plan.moves.length > 1) put(plan.moves.filter(item => item.key !== move.key), `${move.name} removed`);
    },
    add(guide: Guide) {
      if (!guide.movement || plan.moves.length >= step.moveMax) return;
      let n = plan.moves.length;
      while (plan.moves.some(item => item.key === 'm' + n)) n++;
      const sets = Math.min(step.setMax, plan.moves[0]?.sets ?? 2);
      put([...plan.moves, asMove(guide.movement, 'm' + n, setup, sets, data.prefs.restSeconds)], `${guide.name} added`);
    },
    order(keys: string[]) {
      const moves = keys.flatMap(key => plan.moves.find(item => item.key === key) ?? []);
      if (moves.length === plan.moves.length && moves.some((item, i) => item.key !== plan.moves[i].key)) put(moves, 'New order saved');
    },
    length(minutes: Setup['minutes']) {
      const { history, prefs, schedule } = data;
      const day = schedule?.value?.today ?? '';
      const usual = (length: number) => {
        const full = routineFor({ ...setup, minutes: length === 5 ? setup.minutes === 5 ? 20 : setup.minutes : length as Setup['minutes'] }, prefs.restSeconds, history, day);
        return length === 5 ? shorter(full, history, day) : full;
      };
      const kept = extras.views[whole] as Whole | null | undefined;
      const base = kept?.day === day && kept.of === signed(plan) ? kept.plan : plan;
      const next = signed(base) === signed(usual(base.minutes)) ? usual(minutes) : fit(base, minutes, history, day);
      // Added sets follow the last set someone chose for that exercise.
      const grown = next.moves.flatMap(move => {
        const was = base.moves.find(item => item.key === move.key && item.id === move.id);
        if (!was || move.sets <= was.sets) return [];
        const before = targetsFor(was, extras), end = before[before.length - 1];
        if (before.every(set => set.reps === was.reps && set.kg === was.kg)) return [];
        return [{ move, before, after: Array.from({ length: move.sets }, (_, i): SetTarget => before[i] ?? end) }];
      });
      const [now, was] = [next.moves.length, base.moves.length];
      apply({ ...next, name: plan.name }, `${minutes} minutes, ${now < was ? `${now} of ${was} exercises` : count(now, 'exercise')}`, {
        redo() {
          grown.forEach(({ move, after }) => extras.setTargets(move, after));
          extras.setView(whole, { day, of: signed(next), plan: base } satisfies Whole);
        },
        undo() {
          grown.forEach(({ move, before }) => extras.setTargets(move, before));
          extras.setView(whole, kept ?? null);
        },
      });
    },
  };
}
