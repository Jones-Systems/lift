import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { haptic } from '../../../../features/shared/motion';
import type { Move } from '../../../contract';
import { areaOf, loadText, moveFor, moveLabel, swapsFor, withMoves, withTargets, type Slot } from '../model';
import { Rise, Tap } from '../motion';
import { useDawn } from '../state';
import { Button, Card, d, IconButton, light, Sheet, Txt, useGutter, useLarge } from '../ui';
import { MoveRow } from './MoveRow';
import { Spot, useSlipRise } from './paper';

type Picking = { slot: Slot; index?: number; place: string };
type Said = { id: number; text: string; undo(): void };
type Fresh = { id: string; how: 'swapped' | 'added' };

/** The one open row, the swap sheet and the way back from the last change, shared by every list on a screen. */
export function useEdits() {
  const { plans, setPlan, resetPlan, edited, profile } = useDawn();
  const [open, setOpen] = useState<string>();
  const [picking, pick] = useState<Picking>();
  const [said, say] = useState<Said>();
  const [fresh, setFresh] = useState<Fresh>();
  const write = (slot: Slot, moves: Move[]) => { say(undefined); setPlan(slot, withMoves(plans[slot], moves)); };
  /** Remembers a workout as it is now, so one tap can bring it back. */
  const remember = (slot: Slot) => {
    const before = plans[slot], had = edited(slot);
    return () => { if (had) setPlan(slot, before); else resetPlan(slot); };
  };
  const tell = (text: string, undo: () => void) => say(old => ({ id: (old?.id ?? 0) + 1, text, undo }));
  const choose = (next: Move) => {
    if (!picking) return;
    const { slot, index, place } = picking, { moves } = plans[slot], undo = remember(slot);
    const gone = index === undefined ? undefined : moves[index];
    write(slot, gone ? moves.map(move => move === gone ? next : move) : [...moves, next]);
    setFresh({ id: next.id, how: gone ? 'swapped' : 'added' });
    setOpen(gone ? `${place}/${next.id}` : undefined);
    pick(undefined);
    haptic('success');
    tell(gone ? `Swapped to ${next.name}.` : `${next.name} is in your workout.`, undo);
  };
  return { plans, profile, open, setOpen, picking, pick, said, say, fresh, write, remember, tell, choose };
}
type Edits = ReturnType<typeof useEdits>;

/** The movements of one workout as rows. `place` keeps the same workout apart when it shows twice. */
export function MoveList({ edits, slot, place, editing }: { edits: Edits; slot: Slot; place: string; editing?: boolean }) {
  const { plans, profile, open, setOpen, pick, fresh, write, remember, tell } = edits;
  const { moves } = plans[slot];
  const shift = (from: number, to: number) => {
    const next = [...moves];
    next.splice(to, 0, ...next.splice(from, 1));
    haptic('light');
    write(slot, next);
  };
  return (
    <View style={s.list}>
      {moves.map((move, i) => {
        const key = `${place}/${move.id}`;
        return (
          <MoveRow key={move.id} move={move} unit={profile.unit} index={i} open={open === key} toggle={() => setOpen(open === key ? undefined : key)}
            fresh={fresh?.id === move.id ? fresh.how : undefined} swap={() => pick({ slot, index: i, place })}
            change={targets => write(slot, moves.map((item, at) => at === i ? withTargets(item, targets) : item))}
            editing={editing ? {
              earlier: i > 0 ? () => shift(i, i - 1) : undefined,
              later: i < moves.length - 1 ? () => shift(i, i + 1) : undefined,
              remove: moves.length > 1 ? () => {
                const undo = remember(slot);
                haptic('light');
                write(slot, moves.filter((_, at) => at !== i));
                tell(`${move.name} is out for now.`, undo);
              } : undefined,
            } : undefined} />
        );
      })}
    </View>
  );
}

/** Movements to swap in or add. The closest ones come first, with the figure large enough to recognise. */
export function PickSheet({ edits }: { edits: Edits }) {
  const { plans, profile, picking, pick, choose } = edits;
  const [all, showAll] = useState(false);
  const large = useLarge();
  if (!picking) return null;
  const plan = plans[picking.slot];
  const from = picking.index === undefined ? undefined : plan.moves[picking.index];
  // A new movement can come from anywhere, so the ones for areas this workout does not touch yet lead.
  const covered = new Set(plan.moves.map(areaOf));
  const choices = from ? swapsFor(from, plan, profile)
    : swapsFor(plan.moves[0] ?? moveFor('squat', profile), plan, profile).map(move => ({ ...move, sets: 2 }))
      .sort((a, b) => Number(covered.has(areaOf(a))) - Number(covered.has(areaOf(b))));
  const first = choices.slice(0, 4), rest = choices.slice(4);
  const amount = (move: Move) => moveLabel(move, profile.unit).split(' · ').slice(0, 2).join(' · ');
  const load = (move: Move) => loadText(move.kg, profile.unit);
  const close = () => { showAll(false); pick(undefined); };
  const take = (move: Move) => { showAll(false); choose(move); };
  return (
    <Sheet title={from ? `Swap ${from.name}` : 'Add an exercise'} close={close} testID="dawn-pick"
      detail={from ? 'These work the same or a nearby area.' : 'Something your workout doesn’t have yet.'}>
      <View style={s.grid}>
        {first.map((move, i) => (
          <Rise key={move.id} index={i} tilt={i % 2 ? -2 : 2} style={large ? s.whole : s.half}>
            <Tap accessibilityLabel={`${move.name}. ${areaOf(move)}. ${moveLabel(move, profile.unit)}`} onPress={() => take(move)} style={s.choice}>
              <Card cut={(['a', 'b', 'c', 'a'] as const)[i]} style={s.choiceCard}>
                <Spot move={move} size={d.plan.pick} patch={i} />
                <Txt role="strong" center>{move.name}</Txt>
                <Txt role="small" center tone="accent">{areaOf(move)}</Txt>
                <Txt role="small" center tone="muted">{amount(move)}</Txt>
                <Txt role="small" center tone="muted">{load(move)}</Txt>
              </Card>
            </Tap>
          </Rise>
        ))}
      </View>
      {!!rest.length && !all && <Button kind="soft" label="Show more" icon="chevron-down" onPress={() => showAll(true)} />}
      {all && rest.map((move, i) => (
        <Rise key={move.id} index={i} tilt={i % 2 ? -1 : 1}>
          <Tap accessibilityLabel={`${move.name}. ${areaOf(move)}. ${moveLabel(move, profile.unit)}`} onPress={() => take(move)} style={s.more}>
            <Spot move={move} size={d.plan.pickSmall} patch={i + 1} />
            <View style={s.words}>
              <Txt role="strong">{move.name}</Txt>
              <Txt role="small" tone="muted"><Txt role="small" tone="accent">{areaOf(move)}</Txt>{` · ${moveLabel(move, profile.unit)}`}</Txt>
            </View>
          </Tap>
        </Rise>
      ))}
    </Sheet>
  );
}

/** Says what just changed, with the way back beside it. It waits for the person and never covers the list. */
export function Slip({ edits }: { edits: Edits }) {
  const { said } = edits;
  return said ? <SlipPaper key={said.id} edits={edits} said={said} /> : null;
}
function SlipPaper({ edits, said }: { edits: Edits; said: Said }) {
  const gutter = useGutter();
  const motion = useSlipRise();
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[s.slip, { marginHorizontal: gutter }, motion]}>
      <Txt style={s.words}>{said.text}</Txt>
      <Button kind="sun" icon="undo-2" label="Undo" onPress={() => { haptic('light'); said.undo(); edits.say(undefined); }} />
      <IconButton label="Dismiss" icon="x" fillColor={light.butter} onPress={() => edits.say(undefined)} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  list: { gap: d.gap.xs, paddingBottom: d.gap.md },
  words: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.md },
  half: { flexGrow: 1, flexShrink: 1, flexBasis: '45%' },
  whole: { width: '100%' },
  choice: { flex: 1 },
  choiceCard: { flex: 1, alignItems: 'center', padding: d.gap.md },
  more: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.plan.pickSmall },
  slip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: d.gap.sm, padding: d.gap.sm, paddingLeft: d.gap.lg, marginVertical: d.gap.sm, backgroundColor: light.butter, ...d.cut.b },
});
