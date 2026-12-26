import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Move } from '../../../contract';
import { areaOf, loadText, moveFor, moveLabel, swapsFor } from '../model';
import { Rise, Tap } from '../motion';
import { Button, Card, d, Sheet, Txt, useLarge } from '../ui';
import type { Edits } from './edits';
import { Spot } from './paper';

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
  const first = from ? choices.filter(near) : choices.slice(0, 4);
  const rest = choices.filter(move => !first.includes(move));
  const open = all || !first.length;
  const close = () => { showAll(false); pick(undefined); };
  const take = (move: Move) => { showAll(false); choose(move); };
  const row = (move: Move, i: number) => <ChoiceRow key={move.id} move={move} index={i} unit={profile.unit} take={take} />;
  return (
    <Sheet title={from ? `Swap ${from.name}` : 'Add an exercise'} close={close} testID="dawn-pick"
      detail={!from ? 'These add something your workout doesn’t have yet.' : first.length ? 'These work the same or a nearby area.' : 'Nothing close is left, so here is something different.'}>
      {first.length > 2 ? (
        <View style={s.grid}>{first.slice(0, 4).map((move, i) => <ChoiceCard key={move.id} move={move} index={i} unit={profile.unit} take={take} />)}</View>
      ) : first.map(row)}
      {first.slice(4).map(row)}
      {!!rest.length && !open && <Button kind="soft" label={from ? 'Something different' : 'Show more'} icon="chevron-down" onPress={() => showAll(true)} />}
      {open && !!first.length && !!from && <Txt role="title" header style={s.other}>Something different</Txt>}
      {open && rest.map(row)}
    </Sheet>
  );
}

type Choice = { move: Move; index: number; unit: 'kg' | 'lb'; take(move: Move): void };
const spoken = ({ move, unit }: Choice) => `${move.name}. ${areaOf(move)}. ${moveLabel(move, unit)}`;

function ChoiceCard(props: Choice) {
  const { move, index, unit, take } = props;
  const large = useLarge();
  return (
    <Rise index={index} tilt={index % 2 ? -2 : 2} style={large ? s.whole : s.half}>
      <Tap accessibilityLabel={spoken(props)} onPress={() => take(move)} style={s.fill}>
        <Card cut={(['a', 'b', 'c', 'a'] as const)[index % 4]} style={s.card}>
          <Spot move={move} size={d.plan.pick} />
          <Txt role="strong" center>{move.name}</Txt>
          <Txt role="small" center tone="accent">{areaOf(move)}</Txt>
          <Txt role="small" center tone="muted">{moveLabel(move, unit).split(' · ').slice(0, 2).join(' · ')}</Txt>
          <Txt role="small" center tone="muted">{loadText(move.kg, unit)}</Txt>
        </Card>
      </Tap>
    </Rise>
  );
}

function ChoiceRow(props: Choice) {
  const { move, index, unit, take } = props;
  return (
    <Rise index={index} tilt={index % 2 ? -1 : 1}>
      <Tap accessibilityLabel={spoken(props)} onPress={() => take(move)}>
        <Card cut={(['b', 'c', 'a'] as const)[index % 3]} style={s.row}>
          <Spot move={move} size={d.plan.pickSmall} />
          <View style={s.fill}>
            <Txt role="strong">{move.name}</Txt>
            <Txt role="small" tone="accent">{areaOf(move)}</Txt>
            <Txt role="small" tone="muted">{moveLabel(move, unit)}</Txt>
          </View>
        </Card>
      </Tap>
    </Rise>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.md },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: '45%' },
  whole: { width: '100%' },
  card: { flex: 1, alignItems: 'center', padding: d.gap.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, padding: d.gap.md },
  other: { paddingTop: d.gap.sm },
});
