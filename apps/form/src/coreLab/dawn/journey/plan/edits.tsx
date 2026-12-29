import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import type { Move } from '../../../contract';
import { withTargets, type Slot } from '../model';
import { useDawn } from '../state';
import { d } from '../ui';
import { MoveRow, type Fresh } from './MoveRow';
import { useSteps } from './steps';
import { p } from './tokens';
import { WayBack } from './WayBack';

type Picking = { slot: Slot; index?: number; place: string };
type Leaving = { place: string; index: number; move: Move };
const places = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];

/** The one open row, the choice sheet and every change to a workout, shared by the lists on a screen. */
export function useEdits() {
  const { plans, profile, reduced } = useDawn();
  const { change, reset, adjust, last, undo } = useSteps();
  const [open, setOpen] = useState<string>();
  const [picking, pick] = useState<Picking>();
  const [fresh, setFresh] = useState<Fresh>();
  const [leaving, leave] = useState<Leaving>();
  // A new exercise joins at the end, so the others have no reason to move.
  const still = useOpening(open) || fresh?.how === 'added';
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => leave(undefined), p.time.close);
    return () => clearTimeout(timer);
  }, [leaving]);
  const arrive = (id: string, how: Fresh['how']) => setFresh(old => ({ id, how, at: (old?.at ?? 0) + 1 }));

  const choose = (next: Move) => {
    if (!picking) return;
    const { slot, index, place } = picking, { moves } = plans[slot];
    const gone = index === undefined ? undefined : moves[index];
    change(slot, gone ? moves.map(move => move === gone ? next : move) : [...moves, next],
      gone ? `${gone.name} swapped for ${next.name}.` : `${next.name} added.`, { id: next.id });
    arrive(next.id, gone ? 'swapped' : 'added');
    setOpen(old => gone && old === `${place}/${gone.id}` ? `${place}/${next.id}` : undefined);
    pick(undefined);
    haptic('success');
  };
  const shift = (slot: Slot, from: number, to: number) => {
    const next = [...plans[slot].moves], [move] = next.splice(from, 1);
    next.splice(to, 0, move);
    haptic('light');
    // Closed, the two rows can be seen passing each other.
    setOpen(undefined);
    change(slot, next, `${move.name} is now ${places[to] ?? `number ${to + 1}`}.`, { id: move.id });
    arrive(move.id, 'moved');
  };
  const remove = (slot: Slot, place: string, index: number) => {
    const { moves } = plans[slot], move = moves[index];
    haptic('light');
    setOpen(undefined);
    setFresh(undefined);
    if (!reduced) leave({ place, index, move });
    change(slot, moves.filter(item => item !== move), `${move.name} removed.`, { gap: index });
  };
  const back = () => { haptic('light'); undo(); };
  const toggle = (key: string) => setOpen(old => old === key ? undefined : key);
  return { plans, profile, open, setOpen, toggle, picking, pick, fresh, leaving, still, choose, shift, remove, reset, adjust, last, back };
}
export type Edits = ReturnType<typeof useEdits>;

/** On a phone, blocks slide by themselves only while no row is opening or closing, because then the page already moves them. */
function useOpening(open?: string) {
  const [opening, setOpening] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (open) { setOpening(true); return; }
    const timer = setTimeout(() => setOpening(false), p.time.close);
    return () => clearTimeout(timer);
  }, [open]);
  return opening;
}

/** The exercises of one workout as rows. `place` keeps the same workout apart when it shows twice. */
export function MoveList({ edits, slot, place, editing }: { edits: Edits; slot: Slot; place: string; editing?: boolean }) {
  const { plans, profile, open, toggle, picking, pick, fresh, leaving, still, shift, remove, adjust, last, back } = edits;
  const { moves } = plans[slot];
  const gone = leaving?.place === place && !moves.some(move => move.id === leaving.move.id) ? leaving : undefined;
  const rows = gone ? [...moves.slice(0, gone.index), gone.move, ...moves.slice(gone.index)] : moves;
  const where = last?.slot === slot && last.where !== 'all' ? last.where : undefined;
  const way = last && <WayBack text={last.text} undo={back} />;
  const gap = where && 'gap' in where ? Math.min(where.gap, moves.length) : undefined;
  return (
    <View style={s.list}>
      {rows.map((move, row) => {
        const key = `${place}/${move.id}`, i = moves.indexOf(move), end = moves.length - 1;
        return (
          <View key={move.id}>
            {gap === i && !gone && way}
            <MoveRow move={move} unit={profile.unit} open={open === key} toggle={() => toggle(key)}
              fresh={fresh?.id === move.id ? fresh : undefined} leaving={move === gone?.move} covered={!!picking} still={still}
              note={where && 'id' in where && where.id === move.id ? way : undefined}
              swap={() => pick({ slot, index: i, place })}
              change={(targets, text) => adjust(slot, withTargets(move, targets), text)}
              editing={editing ? {
                up: i > 0 ? () => shift(slot, i, i - 1) : undefined,
                down: i >= 0 && i < end ? () => shift(slot, i, i + 1) : undefined,
                remove: end > 0 ? () => remove(slot, place, i) : undefined,
              } : undefined} />
          </View>
        );
      })}
      {gap === moves.length && !gone && way}
    </View>
  );
}

const s = StyleSheet.create({ list: { gap: d.gap.xs } });
