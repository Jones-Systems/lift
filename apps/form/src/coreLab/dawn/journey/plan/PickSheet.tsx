import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Move } from '../../../contract';
import { areaOf, moveFor, moveLabel, swapsFor } from '../model';
import { Rise, Tap } from '../motion';
import { Still } from '../Turnable';
import { Button, d, Sheet, Txt, useLarge } from '../ui';
import type { Edits } from './edits';
import { p } from './tokens';

/** Areas that share enough work to stand in for one another. */
const nearby: Readonly<Record<string, readonly string[]>> = {
  Legs: ['Legs', 'Hips', 'Calves'], Hips: ['Hips', 'Legs'], Calves: ['Calves', 'Legs'], Back: ['Back', 'Arms'], Middle: ['Middle', 'Hips'],
  'Chest and arms': ['Chest and arms', 'Shoulders', 'Arms'], Shoulders: ['Shoulders', 'Chest and arms', 'Arms'], Arms: ['Arms', 'Back', 'Chest and arms'],
};

/** Exercises to swap in or add. A swap leads with the ones that do the same work; the rest wait behind one button. */
export function PickSheet({ edits }: { edits: Edits }) {
  const { plans, profile, picking, pick, choose } = edits;
  const [all, showAll] = useState(false);
  if (!picking) return null;
  const plan = plans[picking.slot];
  const from = picking.index === undefined ? undefined : plan.moves[picking.index];
  const near = (move: Move) => !!from && !!nearby[areaOf(from)]?.includes(areaOf(move));
  // A new exercise can come from anywhere, so the ones for areas this workout does not touch yet lead.
  const covered = new Set(plan.moves.map(areaOf));
  const choices = from ? swapsFor(from, plan, profile)
    : swapsFor(plan.moves[0] ?? moveFor('squat', profile), plan, profile).map(move => ({ ...move, sets: 2 }))
      .sort((a, b) => Number(covered.has(areaOf(a))) - Number(covered.has(areaOf(b))));
  const first = from ? choices.filter(near) : choices.slice(0, 5);
  const rest = choices.filter(move => !first.includes(move));
  const open = all || !first.length;
  const close = () => { showAll(false); pick(undefined); };
  const take = (move: Move) => { showAll(false); choose(move); };
  const row = (move: Move, i: number) => <Choice key={move.id} move={move} index={i} unit={profile.unit} take={take} />;
  return (
    <Sheet title={from ? `Swap ${from.name}` : 'Add an exercise'} close={close} testID="dawn-pick"
      detail={!from ? 'These add something this workout doesn’t have yet.' : first.length ? 'These work the same or a nearby area.' : 'Nothing close is left, so here is something different.'}>
      {first.map(row)}
      {!!rest.length && !open && <Button kind="soft" label={from ? 'Show something different' : 'Show more'} onPress={() => showAll(true)} />}
      {open && !!first.length && !!from && <Txt role="title" header style={s.other}>Something different</Txt>}
      {open && rest.map(row)}
    </Sheet>
  );
}

function Choice({ move, index, unit, take }: { move: Move; index: number; unit: 'kg' | 'lb'; take(move: Move): void }) {
  const large = useLarge();
  const label = moveLabel(move, unit);
  return (
    <Rise index={index}>
      <Tap accessibilityLabel={`${move.name}. ${areaOf(move)}. ${label}`} onPress={() => take(move)} style={s.row}>
        <Still move={move} size={large ? p.still.small : p.still.choice} />
        <View style={s.fill}>
          <Txt role="strong">{move.name}</Txt>
          <Txt role="small" tone="accent">{areaOf(move)}</Txt>
          <Txt role="small" tone="muted">{label}</Txt>
        </View>
      </Tap>
    </Rise>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg, paddingVertical: d.gap.xs },
  other: { paddingTop: d.gap.sm },
});
