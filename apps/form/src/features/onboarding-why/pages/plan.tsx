// The first plan, with the reason for every line of it.
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PaperFigure } from '../../shared/illustration';
import { Chip, PaperButton, T, useBook } from '../kit';
import { buildPlan, DAY_KEYS, DAY_NAMES, defaults, movementLine, planReasons, setLabel, type PlanMove } from '../model';
import { Sticker } from '../stickers';
import { cuts, geo, paint, sp } from '../tokens';
import { Question } from './questions';
import type { PageProps } from './index';

export function PlanPage({ answers }: PageProps) {
  const plan = useMemo(() => buildPlan(answers), [answers]);
  const reasons = planReasons(answers, plan);
  const { days } = defaults(answers);
  const [open, setOpen] = useState<string | null>(null);
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  return (
    <>
      <Question title={plan.name} note={`${plan.minutes} minutes, ${plan.moves.length} movements. ${DAY_KEYS.filter((day) => days.includes(day)).map((day) => DAY_NAMES[day].slice(0, 3)).join(', ')}.`} />
      <View style={s.reasons} testID="why-plan-reasons">
        {reasons.map((reason) => <View key={reason.text} style={s.reason}><Sticker id={reason.sticker} size={34} /><T style={s.flex}>{reason.text}</T></View>)}
      </View>
      <View style={s.list}>
        {plan.moves.map((move, i) => (
          <MoveRow key={move.id} move={move} name={swaps[move.id] ?? move.name} index={i} open={open === move.id} onToggle={() => setOpen(open === move.id ? null : move.id)}
            onSwap={(name) => setSwaps((current) => ({ ...current, [move.id]: name }))} rest={plan.restSeconds} />
        ))}
        {plan.leftOut.map((item) => <T key={item.name} role="small" tone="soft">{`${item.name}. ${item.reason}`}</T>)}
      </View>
    </>
  );
}

function MoveRow({ move, name, index, open, onToggle, onSwap, rest }: { move: PlanMove; name: string; index: number; open: boolean; onToggle: () => void; onSwap: (name: string) => void; rest: number }) {
  const { reduce } = useBook();
  const [swapping, setSwapping] = useState(false);
  const swapped = name !== move.name;
  return (
    <View style={[s.move, cuts[index % cuts.length]]}>
      <Pressable testID={`why-move-${move.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${name}. ${movementLine(move)}`} onPress={onToggle} style={s.moveHead}>
        <Sticker id={move.sticker} size={44} />
        <View style={s.flex}><T role="strong">{name}</T><T role="small" tone="soft">{movementLine(move)}</T></View>
        <T role="title">{open ? '–' : '+'}</T>
      </Pressable>
      {open ? (
        <View style={s.moveBody}>
          <T>{move.why}</T>
          {move.softened ? <T role="strong">{move.softened}</T> : null}
          {move.figure && !swapped ? <View style={s.figure}><PaperFigure movement={move.figure} state={reduce ? 'still' : 'demo'} size={150} decorative />{move.figureNote ? <T role="small" tone="soft" align="center">{move.figureNote}</T> : null}</View> : null}
          {move.cues.map((cue) => <T key={cue}>{cue}</T>)}
          <View style={s.sets}>{move.sets.map((set, i) => <View key={i} style={s.set}><T role="small" tone="soft">{`Set ${i + 1}`}</T><T role="strong">{setLabel(set)}</T></View>)}</View>
          <T role="small" tone="soft">{`Rest about ${rest} seconds between sets.`}</T>
          {swapping ? <View style={s.sets}>{[move.name, ...move.swaps].map((item, i) => <Chip key={item} index={i} multi={false} label={item} on={name === item} onPress={() => { onSwap(item); setSwapping(false); }} />)}</View>
            : <PaperButton kind="quiet" label="Swap this movement" onPress={() => setSwapping(true)} testID={`why-swap-${move.id}`} />}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  reasons: { gap: sp.s8 },
  reason: { flexDirection: 'row', gap: sp.s10, alignItems: 'center' },
  list: { gap: sp.s10 },
  move: { backgroundColor: paint.white, paddingHorizontal: sp.s12 },
  moveHead: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: geo.card.minHeight },
  moveBody: { gap: sp.s8, paddingBottom: sp.s14 },
  figure: { alignItems: 'center' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  set: { paddingRight: sp.s12 },
});
