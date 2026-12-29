// One set at a time. The figure and its first cue on top, the numbers under the thumb. Everything typed lives in the store, so
// folding the figure, changing the light or walking to another set loses nothing.
import React, { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { Icon } from '../../../shared/Icon';
import { commas, load, MOVES } from '../../data';
import { key, spots, tally, useForm, type Live } from '../../store';
import { useLight } from '../../theme';
import { size, space } from '../../tokens';
import { Button, focusOn, Press, T, useSay } from '../../ui';
import { ChipRow } from '../record/bits';
import { brief, EFFORT, Frame, full, leftWords, moveAt, Nothing, Numbers, recent, roomFor, said, Strip, Turn, type Done } from './parts';
import { Cues, Stage } from './Stage';

export function WorkSet() { const { s } = useForm(); return s.live ? <Working live={s.live} /> : <Nothing />; }

function Working({ live }: { live: Live }) {
  const { s, act, workout, advanced } = useForm(), l = useLight(), say = useSay(), w = workout(live.workout), tall = useWindowDimensions().height, short = tall < 720;
  const { item, set } = live.at, it = w.items[item], plan = it.sets[set], now = said(live, w), logged = live.log[key(live.at)], n = it.sets.length, all = spots(w), before = set ? said(live, w, { item, set: set - 1 }) : null, sum = tally(live), move = moveAt(live, w);
  // The figure takes whatever the rest of the screen leaves it, measured once with the figure open.
  const [view, setView] = useState(0), [rest, setRest] = useState(0), high = roomFor(tall, view && rest ? view - rest - size.touch - space.small * 3 : null);
  const change = (x: Done) => act({ do: 'draft', set: x });
  const log = () => { Object.assign(recent, { run: live.started, at: key(live.at), ran: 0 }); act({ do: 'log', set: { ...now, move } as Done }); };
  const more = now.lb !== null && before?.lb != null ? now.lb - before.lb : 0, off = now.lb !== null && plan.lb !== null ? now.lb - plan.lb : 0;
  const kind = logged ? 'This one is done. You can still put it right.' : !before ? 'Take the first one easy and find your rhythm.' : more > 0 ? 'A little heavier this time.' : more < 0 ? 'A little lighter this time.' : set === n - 1 ? 'Last one of these. You know how it goes.' : now.reps < before.reps ? 'The same weight, and a few less reps.' : now.reps > before.reps ? 'The same weight, and a few more reps.' : 'Same as before, nice and steady.';
  const cool = `Planned ${full(plan)}${off ? `, now ${Math.abs(off)} lb ${off > 0 ? 'more' : 'less'}` : more ? `, ${Math.abs(more)} lb ${more > 0 ? 'up' : 'down'} from set ${set}` : ''}`;
  return <Frame live={live} status={`${MOVES[move].name}, set ${set + 1} of ${n}, ${full(now)}`} foot={<Button testID="log" label={logged ? `Save set ${set + 1}` : say(`I’ve done set ${set + 1}`, `Log set ${set + 1}`)} icon="check" onPress={log} />}>
    <ScrollView onLayout={e => setView(e.nativeEvent.layout.height)} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, gap: space.small, paddingBottom: space.tight }} showsVerticalScrollIndicator={false}>
      <Strip w={w} live={live} />
      <Stage move={move} height={high} folded={s.folded}>
        <Press label="Hide the figure" testID="hide-figure" onPress={() => { act({ do: 'fold', on: true }); focusOn('show-figure'); }} style={{ position: 'absolute', top: space.small, right: space.small, flexDirection: 'row', alignItems: 'center', gap: space.snug, paddingHorizontal: space.medium, borderRadius: l.round.button, backgroundColor: l.plate }}><Icon name="minus" color={l.ink} size={18} /><T kind="note" color={l.ink}>Hide</T></Press>
        {!sum.sets && <View pointerEvents="none" style={{ position: 'absolute', bottom: space.small, left: space.small, paddingHorizontal: space.medium, paddingVertical: space.tight, borderRadius: l.round.button, backgroundColor: l.plate }}><T kind="note" soft>Drag to turn</T></View>}
      </Stage>
      <View onLayout={e => { if (!s.folded) setRest(e.nativeEvent.layout.height); }} style={{ gap: s.folded ? space.large : space.cosy, flexGrow: s.folded ? 1 : 0 }}>
        <Cues move={move} part={short ? 'first' : undefined} folded={s.folded} onShow={() => { act({ do: 'fold', on: false }); focusOn('hide-figure'); }} />
        <Turn of={key(live.at)} way="next"><View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.small }}><T kind={say('title', 'head')} style={{ flex: 1 }}>{MOVES[move].name}</T><T kind="label">Set {set + 1} of {n}</T></View>
          {tall >= 600 && <T kind="note" soft>{say(kind, cool)}</T>}</Turn>
        <SetRow many={n > 4} at={set}>{it.sets.map((_, k) => { const at = { item, set: k }, on = k === set, done = live.log[key(at)], x = said(live, w, at); return <Press key={k} testID={`set-${k}`} selected={on} label={`Set ${k + 1}, ${x.reps} reps, ${load(x)}${done ? ', done' : ''}`} onPress={() => act({ do: 'spot', at })} style={{ ...(n > 4 ? { paddingHorizontal: space.medium } : { flex: on ? 1.25 : 1, minWidth: 0 }), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.tight, borderRadius: l.round.inner, backgroundColor: on ? l.actionSoft : done ? l.plate : 'transparent' }}>
          {done && <Icon name="check" color={on ? l.onActionSoft : l.mark} size={16} />}<T kind={on ? 'label' : 'note'} color={on ? l.onActionSoft : l.soft}>{brief(x)}</T></Press>; })}</SetRow>
        <Numbers set={now} plan={plan} tall={s.folded} onChange={change} />
        {short && !s.folded && <Cues move={move} part="others" />}
        {advanced && <View style={{ gap: space.tight }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T kind="note" soft>Reps you had left{now.left !== undefined ? `: ${leftWords(now.left).replace(' left', '')}` : ''}</T><T kind="note" soft>{commas(sum.lb)} lb, {sum.sets} of {all.length} sets</T></View>
          <View accessibilityRole="radiogroup" accessibilityLabel="Reps you had left" style={{ flexDirection: 'row', gap: space.tight, borderRadius: l.round.inner, backgroundColor: l.well }}>{EFFORT.map((e, k) => { const on = now.left === k; return <Press key={e} role="radio" selected={on} label={leftWords(k)} testID={`left-${k}`} onPress={() => change({ ...now, left: k })} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderRadius: l.round.inner, backgroundColor: on ? l.action : 'transparent' }}><T kind="label" color={on ? l.onAction : l.ink}>{e}</T></Press>; })}</View>
        </View>}
      </View>
    </ScrollView>
  </Frame>;
}
/** Up to four sets share the width. More than that run sideways, with the one under way in view. */
function SetRow({ many, at, children }: { many: boolean; at: number; children: React.ReactNode }) {
  return many ? <ChipRow label="Sets" at={at}>{children}</ChipRow> : <View style={{ flexDirection: 'row', gap: space.snug }}>{children}</View>;
}
