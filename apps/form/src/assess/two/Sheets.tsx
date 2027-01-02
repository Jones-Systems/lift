// The sheets over a check: one more check, stopping for now, and when to look again.
import { View } from 'react-native';
import { addDays, daysBetween, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import { Button, SheetBody, Txt } from '../../whole/kit';
import { space } from '../../whole/look';
import { AGAIN_FROM, AGAIN_TO } from '../results';
import { useFlow } from './flow';
import { Pick, Picks } from './parts';

/** Any other check, for someone who wants one. Each says what it can change, and none is called better. */
export function More() {
  const flow = useFlow(), later = !!flow.finished;
  return <SheetBody testID="check-more-sheet"><Txt tone="soft">{flow.others.length ? 'Pick one. The others keep for another day.' : 'Nothing else would change your sets today.'}</Txt>
    <View style={{ gap: space.s8 }}>{flow.others.map((c) => <Pick key={c.id} role="button" testID={`more-${c.id}`} label={c.name} sub={`${c.changes} You need ${c.need[0].toLowerCase()}${c.need.slice(1)}.`} onPress={() => flow.add(c.id, later ? 'later' : undefined)} />)}</View></SheetBody>;
}

export function Stop() {
  const { back, go, home, say } = useForm(), flow = useFlow(), left = flow.left.length;
  return <SheetBody testID="check-stop-sheet" footer={<Button icon="play" label="Keep going" testID="stop-on" onPress={back} />}>
    <Txt>{flow.doneCount ? `${flow.doneCount} of ${flow.mine.length} checks done. What you did is kept.` : 'Your place is kept.'}</Txt>
    <View style={{ gap: space.s8 }}>
      <Pick role="button" icon="house" testID="stop-later" label="Stop for now" sub="Pick up at the same spot from Today." onPress={() => { home('today'); say('Your place is kept.'); }} />
      {left ? <Pick role="button" icon="dumbbell" testID="stop-sets" label="Go to my sets" sub={`Skip ${left === 1 ? 'the last check' : 'both checks'}. Those parts start easy.`} onPress={() => go('check-carry')} /> : null}
      <Pick role="button" icon="heart" testID="stop-unwell" label="I don’t feel well" sub="Ends your workout for today." onPress={() => { flow.patch({ unwell: true }); go('unwell'); }} />
    </View></SheetBody>;
}

export const inWeeks = (date: string) => `${Math.round(daysBetween(TODAY, date) / 7)} weeks`;
export function Again() {
  const { back } = useForm(), flow = useFlow(), now = flow.again ?? addDays(TODAY, 35), dates = Array.from({ length: (AGAIN_TO - AGAIN_FROM) / 7 + 1 }, (_, i) => addDays(TODAY, AGAIN_FROM + i * 7));
  return <SheetBody testID="check-again-sheet"><Txt tone="soft">Four to six weeks gives the work time to show.</Txt>
    <Picks label="When to look again">{dates.map((d) => <Pick key={d} testID={`again-${daysBetween(TODAY, d) / 7}`} label={`In ${inWeeks(d)}`} sub={`${longDay(d)}, ${shortDate(d)}`} on={d === now} onPress={() => { flow.setAgain(d, `Next check ${shortDate(d)}.`); back(); }} />)}</Picks></SheetBody>;
}
