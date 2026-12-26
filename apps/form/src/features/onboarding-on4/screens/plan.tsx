import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dayName } from '../model';
import { makePlan, type PlanMove } from '../plan';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { Person } from '../person';
import { round, sp, white } from '../tokens';
import { Button, Pop, Tap, Txt, useUi } from '../ui';
import { Icon } from '../../shared/icons';

export function PlanScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const plan = makePlan(answers);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Page heroH={heroHeight('plan', ui)} scrollY={scrollY} footer={<NextBar label="I like it" onNext={() => next()} />}>
      <Txt role="title" accessibilityRole="header">{plan.name}</Txt>
      <Txt role="lead">{`${plan.minutes} minutes on ${plan.days.map((d) => dayName(d)).join(', ')}.`}</Txt>
      {plan.leftOut ? <Txt role="strong" tone="care">{`Left out until it’s been checked: anything that loads your ${plan.leftOut}.`}</Txt> : null}
      <View style={s.list}>{plan.moves.map((m, i) => <Pop key={m.id} index={i}><Move move={m} open={open === m.id} onOpen={() => setOpen(open === m.id ? null : m.id)} onSwap={() => set({ swaps: { ...answers.swaps, [m.id]: ((answers.swaps[m.id] ?? 0) + 1) % m.swaps.length } })} reduce={ui.reduce} /></Pop>)}</View>
      <Txt role="heading">Why this plan</Txt>
      {plan.reasons.map((r) => <Txt key={r.because}><Txt role="strong">{r.because}: </Txt>{`${r.so}.`}</Txt>)}
    </Page>
  );
}
function Move({ move, open, onOpen, onSwap, reduce }: { move: PlanMove; open: boolean; onOpen: () => void; onSwap: () => void; reduce: boolean }) {
  return (
    <View style={s.move}>
      <Tap label={`${move.name}, ${move.sets.length} sets. ${open ? 'Close' : 'Open'}`} onPress={onOpen} testID={`on4-plan-${move.id}`} style={s.row}>
        <Person move={move.figure} size={64} reduce playing={false} weight={move.weighted} />
        <View style={s.fill}><Txt role="strong">{move.name}</Txt><Txt role="meta" tone="soft">{`${move.sets.length} × ${move.sets[0].reps} · ${move.sets[0].load}`}</Txt></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </Tap>
      {open ? <View style={s.open}><Person move={move.figure} size={200} reduce={reduce} weight={move.weighted} style={s.center} />
        <Txt>{move.why}</Txt>{move.cues.map((c) => <Txt key={c} role="strong">{c}</Txt>)}{move.sets.map((x, i) => <Txt key={i}>{`Set ${i + 1}: ${x.reps} reps, ${x.load}`}</Txt>)}
        <Button kind="soft" label={`Swap for ${move.swaps[(move.swaps.indexOf(move.name) + 1) % move.swaps.length]}`} onPress={onSwap} testID={`on4-swap-${move.id}`} /></View> : null}
    </View>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, center: { alignSelf: 'center' }, list: { gap: sp.s10 }, move: { backgroundColor: white, borderRadius: round.l, padding: sp.s12 }, row: { flexDirection: 'row', alignItems: 'center', gap: sp.s12 }, open: { gap: sp.s10, padding: sp.s8 } });
