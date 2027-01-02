// The sheets over a check: the four ways out, stopping for now, and when to look again.
import { View } from 'react-native';
import { addDays, daysBetween, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, SheetBody, Txt } from '../../whole/kit';
import { space } from '../../whole/look';
import { WAYS_OUT } from '../before';
import { AGAIN_FROM, AGAIN_TO } from '../results';
import { fromParams } from './Do';
import { spreadOver, useFlow } from './flow';
import { Pick, Picks } from './parts';

export function Ways({ p }: { p: Params }) {
  const { back } = useForm(), flow = useFlow(), at = flow.more.at ?? fromParams(p), { id } = at, out = (id_: (typeof WAYS_OUT)[number]['id']) => {
    if (id_ === 'hurt') flow.keep({ at: { ...at, step: 'where' } });
    else if (id_ === 'unseen') flow.keep({ at: { ...at, step: 'show' }, blind: [...flow.more.blind, id] });
    else if (id_ === 'cant' && !flow.more.eased.includes(id)) flow.keep({ at: { ...at, step: 'easier' }, eased: [...flow.more.eased, id] });
    else { flow.say(id, { state: id_ }); flow.keep({ at: { ...at, step: 'changed' } }); }
    back();
  };
  return <SheetBody testID="check-ways-sheet"><Txt tone="soft">All of these are fine. None of them counts against you.</Txt>
    <View style={{ gap: space.s8 }}>{WAYS_OUT.filter((x) => x.id !== 'unseen' || flow.camera).map((x) => <Pick key={x.id} role="button" testID={`way-${x.id}`} label={x.name} sub={x.then} onPress={() => out(x.id)} />)}</View></SheetBody>;
}

export function Stop() {
  const { s, back, go, home, say } = useForm(), flow = useFlow(), left = flow.left.length, some = flow.doneCount > 0, next = spreadOver(s, flow.left);
  const leave = (spread: boolean) => { flow.keep({ spread }); home('today'); say(spread ? 'One check at the start of each workout.' : 'Your place is kept.'); };
  return <SheetBody testID="check-stop-sheet" footer={<Button icon="play" label="Keep going" testID="stop-on" onPress={back} />}>
    <Txt>{some ? `${flow.doneCount} of ${flow.mine.length} checks done. What you did is kept.` : 'Your place is kept.'}</Txt>
    <View style={{ gap: space.s8 }}>
      <Pick role="button" icon="house" testID="stop-later" label="Stop for now" sub="Pick up at the same spot from Today." onPress={() => leave(false)} />
      {left ? <Pick role="button" icon="dumbbell" testID="stop-sets" label="Go to my sets" sub={`Skip the ${left === 1 ? 'last check' : `other ${left} checks`}. Those parts start easy.`} onPress={() => go('check-carry')} /> : null}
      {left && next.length ? <Pick role="button" icon="calendar-days" testID="stop-spread" label="One check a day" sub={`The next one on ${longDay(next[0].w.date)}, before your sets.`} onPress={() => leave(true)} /> : null}
      <Pick role="button" icon="heart" testID="stop-unwell" label="I don’t feel well" sub="Ends the checks for today." onPress={() => { flow.patch({ unwell: true }); go('unwell'); }} />
    </View></SheetBody>;
}

export const inWeeks = (date: string) => `${Math.round(daysBetween(TODAY, date) / 7)} weeks`;
export function Again() {
  const { back } = useForm(), flow = useFlow(), now = flow.again ?? addDays(TODAY, 35), dates = Array.from({ length: (AGAIN_TO - AGAIN_FROM) / 7 + 1 }, (_, i) => addDays(TODAY, AGAIN_FROM + i * 7));
  return <SheetBody testID="check-again-sheet"><Txt tone="soft">Four to six weeks gives the work time to show.</Txt>
    <Picks label="When to look again">{dates.map((d) => <Pick key={d} testID={`again-${daysBetween(TODAY, d) / 7}`} label={`In ${inWeeks(d)}`} sub={`${longDay(d)}, ${shortDate(d)}`} on={d === now} onPress={() => { flow.setAgain(d, `Next check ${shortDate(d)}.`); back(); }} />)}</Picks></SheetBody>;
}
