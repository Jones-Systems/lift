import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import type { Move } from '../../../contract';
import { withTargets, type Slot } from '../model';
import { useDawn } from '../state';
import { d } from '../ui';
import { MoveRow, type Fresh } from './MoveRow';
import { foldTime } from './paper';
import { useSteps } from './steps';

type Picking = { slot: Slot; index?: number; place: string };
type Leaving = { place: string; index: number; move: Move };
const places = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];

/** The one open row, the choice sheet and every change to a workout, shared by the lists on a screen. */
export function useEdits() {
  const { plans, profile, reduced } = useDawn();
  const { change, reset, adjust } = useSteps();
  const [open, setOpen] = useState<string>();
  const [picking, pick] = useState<Picking>();
  const [fresh, setFresh] = useState<Fresh>();
  const [leaving, leave] = useState<Leaving>();
  const still = useFolding(open);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => leave(undefined), foldTime);
    return () => clearTimeout(timer);
  }, [leaving]);
  const arrive = (id: string, how: Fresh['how']) => setFresh(old => ({ id, how, at: (old?.at ?? 0) + 1 }));

  const choose = (next: Move) => {
    if (!picking) return;
    const { slot, index, place } = picking, { moves } = plans[slot];
    const gone = index === undefined ? undefined : moves[index];
    change(slot, gone ? moves.map(move => move === gone ? next : move) : [...moves, next], gone ? `${gone.name} swapped for ${next.name}.` : `${next.name} added.`);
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
    change(slot, next, `${move.name} is now ${places[to] ?? `number ${to + 1}`}.`);
    arrive(move.id, 'moved');
  };
  const remove = (slot: Slot, place: string, index: number) => {
    const { moves } = plans[slot], move = moves[index];
    haptic('light');
    setOpen(undefined);
    if (!reduced) leave({ place, index, move });
    change(slot, moves.filter(item => item !== move), `${move.name} removed.`);
  };
  const toggle = (key: string) => setOpen(old => old === key ? undefined : key);
  return { plans, profile, open, setOpen, toggle, picking, pick, fresh, leaving, still, choose, shift, remove, reset, adjust };
}
export type Edits = ReturnType<typeof useEdits>;

/** On a phone, blocks slide by themselves only while no sheet is opening or closing, because then the page already moves them. */
function useFolding(open?: string) {
  const [folding, setFolding] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (open) { setFolding(true); return; }
    const timer = setTimeout(() => setFolding(false), foldTime);
    return () => clearTimeout(timer);
  }, [open]);
  return folding;
}

/** The exercises of one workout as rows. `place` keeps the same workout apart when it shows twice. */
export function MoveList({ edits, slot, place, editing }: { edits: Edits; slot: Slot; place: string; editing?: boolean }) {
  const { plans, profile, open, toggle, picking, pick, fresh, leaving, still, shift, remove, adjust } = edits;
  const { moves } = plans[slot];
  const gone = leaving?.place === place && !moves.some(move => move.id === leaving.move.id) ? leaving : undefined;
  const rows = gone ? [...moves.slice(0, gone.index), gone.move, ...moves.slice(gone.index)] : moves;
  return (
    <View style={editing ? s.cards : s.list}>
      {rows.map((move, row) => {
        const key = `${place}/${move.id}`, i = moves.indexOf(move), last = moves.length - 1;
        return (
          <MoveRow key={move.id} move={move} unit={profile.unit} index={row} open={open === key} toggle={() => toggle(key)}
            fresh={fresh?.id === move.id ? fresh : undefined} leaving={move === gone?.move} covered={!!picking} still={still}
            swap={() => pick({ slot, index: i, place })} change={targets => adjust(slot, withTargets(move, targets))}
            editing={editing ? {
              up: i > 0 ? () => shift(slot, i, i - 1) : undefined,
              down: i >= 0 && i < last ? () => shift(slot, i, i + 1) : undefined,
              remove: last > 0 ? () => remove(slot, place, i) : undefined,
            } : undefined} />
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: d.gap.xs, paddingBottom: d.gap.md },
  cards: { gap: d.gap.md, paddingBottom: d.gap.md },
});
