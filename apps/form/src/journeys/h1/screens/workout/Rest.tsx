// Resting. The whole screen's colour rises as the time passes, the next set is already moving, and someone can walk back to correct
// what they logged or ahead to see what is coming. The clock never forces anything: past the end it simply counts on.
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { type CSSAnimationKeyframes } from 'react-native-reanimated';
import { Icon } from '../../../shared/Icon';
import { clock, commas, MOVES } from '../../data';
import { Num, useCalm, useNow } from '../../motion';
import { key, spots, tally, useForm, type Live } from '../../store';
import { useLight } from '../../theme';
import { size, space } from '../../tokens';
import { Button, Press, Round, T, useSay } from '../../ui';
import { Digits, Frame, full, lastDone, leftWords, moveAt, Nothing, Numbers, recent, roomFor, said, spotOf, Strip, Turn, type Done } from './parts';
import { Stage } from './Stage';

export function Rest() { const { s } = useForm(); return s.live && s.live.restFor ? <Resting live={s.live} /> : <Nothing />; }

function Resting({ live }: { live: Live }) {
  const { s, act, workout, advanced } = useForm(), l = useLight(), say = useSay(), calm = useCalm(), w = workout(live.workout), { height: tall, width } = useWindowDimensions(), now = useNow(250), warm = l.id === 'friendly';
  const all = spots(w), next = key(live.at), [seen, look] = useState<string | null>(null), [way, setWay] = useState<'next' | 'prev'>('next'), here = seen && all.some(x => key(x) === seen) ? seen : next, n = all.findIndex(x => key(x) === here), at = all[n], it = w.items[at.item], set = said(live, w, at), done = !!live.log[here], move = moveAt(live, w, at);
  const last = lastDone(live), just = live.log[last] as Done | undefined, plan = just && w.items[spotOf(last).item]?.sets[spotOf(last).set];
  // Correcting a set logs it again, which would start the rest over. `ran` keeps the time that had already passed.
  const ran = useRef(recent.run === live.started ? recent.ran : 0), since = (now - live.restFrom + ran.current) / 1000, left = live.restFor - since, up = left <= 0;
  const change = (x: Done) => {
    if (here === next) { act({ do: 'draft', set: x }); return; }
    act({ do: 'spot', at });
    if (done) { ran.current = Date.now() - live.restFrom + ran.current; Object.assign(recent, { run: live.started, at: last, ran: ran.current }); const kept: Done = { ...x, move }; act({ do: 'draft', set: kept }); act({ do: 'log', set: kept }); act({ do: 'spot', at: live.at }); act({ do: 'rest', add: live.restFor - it.rest }); }
    else { act({ do: 'draft', set: x }); act({ do: 'spot', at: live.at }); }
    act({ do: 'go', screen: 'rest', replace: true });
  };
  const [beat, setBeat] = useState(0); useEffect(() => { const id = setTimeout(() => setBeat(1), 450); return () => clearTimeout(id); }, []);
  const [view, setView] = useState(0), [a, setA] = useState(0), [b, setB] = useState(0), high = roomFor(tall, view && a && b ? view - a - b - space.small * 3 : null);
  const walk = (d: 1 | -1) => { setWay(d > 0 ? 'next' : 'prev'); look(key(all[n + d])); }, sum = tally(live);
  const off = just && plan ? [just.lb !== null && plan.lb !== null && just.lb !== plan.lb ? `${Math.abs(just.lb - plan.lb)} lb ${just.lb > plan.lb ? 'over' : 'under'} plan` : '', just.reps !== plan.reps ? `${Math.abs(just.reps - plan.reps)} rep${Math.abs(just.reps - plan.reps) === 1 ? '' : 's'} ${just.reps > plan.reps ? 'more' : 'fewer'}` : ''].filter(Boolean).join(', ') || 'as planned' : '';
  const kind = sum.sets === 1 ? 'First one in. Lovely start.' : sum.sets * 2 >= all.length && (sum.sets - 1) * 2 < all.length ? 'That’s you past half way.' : off === 'as planned' || !just?.lb ? 'That one’s in. Lovely steady work.' : 'That one’s in, just the way you did it.';
  const add = (d: number) => <Press label={`${Math.abs(d)} seconds ${d > 0 ? 'more' : 'less'}`} testID={d > 0 ? 'rest-more' : 'rest-less'} disabled={up && d < 0} onPress={() => act({ do: 'rest', add: up ? Math.ceil(-left) + d : d })} style={{ width: width < 350 ? size.control : size.field, alignItems: 'center', justifyContent: 'center', borderRadius: l.round.button, backgroundColor: l.plate }}><T kind="button" color={l.action}>{d > 0 ? '+' : '−'}{Math.abs(d)}</T></Press>;
  const label = here === next ? 'Next' : done ? here === last ? 'Just logged' : 'Done' : 'Coming up';
  return <Frame live={live} filled={Math.min(1, Math.max(0, since / live.restFor))} foot={here === next || done ? <Button testID="go" label={up ? `Start set ${live.at.set + 1}` : say('I’m ready, go now', 'Go now')} onPress={() => act({ do: 'work' })} /> : <Button testID="go" label="Do this one next" onPress={() => act({ do: 'spot', at })} />}>
    <ScrollView onLayout={e => setView(e.nativeEvent.layout.height)} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, gap: space.small, paddingBottom: space.tight }} showsVerticalScrollIndicator={false}>
      <View onLayout={e => setA(e.nativeEvent.layout.height)} style={{ gap: space.tight }}>
        <Strip w={w} live={live} fresh={last} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {add(-15)}
          <View accessibilityRole="timer" accessibilityLabel={up ? `Rest is over, ${clock(-left)} ago` : `${clock(left)} of rest left`} style={{ alignItems: 'center' }}><T kind="label" soft>{up ? say('Ready when you are', 'Rest is over') : say('Have a breather', 'Rest')}</T><Digits kind={width < 350 || up ? 'big' : 'giant'} testID="rest-time" text={`${up ? '+' : ''}${clock(up ? Math.floor(-left) : Math.ceil(left))}`} /></View>
          {add(15)}
        </View>
        {just && <Said warm={warm} calm={calm}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small }}>
          <Icon name="check" color={l.action} size={22} />
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.small }}>{warm ? <><T kind="label">{kind}</T><T kind="note" soft>{full(just)}</T></> : <><Num kind="title" text={full(just)} /><T kind="note" soft>{off}</T></>}</View>
          {advanced && <View style={{ alignItems: 'flex-end' }}><Num kind="head" text={commas(sum.lb)} /><T kind="small" soft>lb so far</T></View>}
        </View></Said>}
      </View>
      <Stage move={move} height={high} beat={beat} />
      <View onLayout={e => setB(e.nativeEvent.layout.height)} style={{ gap: space.small }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.small }}>
          {n > 0 ? <Round icon="back" tone="plate" label="See the set before" onPress={() => walk(-1)} /> : <View style={{ width: size.touch }} />}
          <Turn of={here} way={way} style={{ flex: 1 }}><T kind="note" soft center>{label}, set {at.set + 1} of {it.sets.length}</T><T kind="head" center>{MOVES[move].name}</T>{!done && <T kind="note" center>{say(MOVES[move].kindCues, MOVES[move].cues)[s.cues[move] ?? 0]}</T>}</Turn>
          {n < all.length - 1 ? <Round icon="next" tone="plate" label="See the set after" onPress={() => walk(1)} /> : <View style={{ width: size.touch }} />}
        </View>
        <Numbers set={set} plan={it.sets[at.set]} onChange={change} />
        {here !== next && <Press testID="to-next" onPress={() => { setWay(done ? 'next' : 'prev'); look(null); }} style={{ alignItems: 'center', justifyContent: 'center' }}><T kind="label" color={l.action}>{done ? 'Changes are saved. ' : ''}Back to the next set</T></Press>}
        {advanced && here === next && just?.left !== undefined && <T kind="note" soft center>Last set: {leftWords(just.left)}</T>}
      </View>
    </ScrollView>
  </Frame>;
}
/** The answer to a logged set: friendly gives a little under it, clinical clicks into place. */
function Said({ warm, calm, children }: { warm: boolean; calm: boolean; children: React.ReactNode }) {
  const l = useLight(), [move] = useState<CSSAnimationKeyframes>((): CSSAnimationKeyframes => warm
    ? { from: { transform: [{ scale: 0.9 }], backgroundColor: l.actionSoft }, '40%': { transform: [{ scale: 1.045 }], backgroundColor: l.actionSoft }, to: { transform: [{ scale: 1 }], backgroundColor: l.plate } }
    : { from: { transform: [{ translateX: -14 }], backgroundColor: l.actionSoft }, '28%': { transform: [{ translateX: 0 }], backgroundColor: l.actionSoft }, to: { transform: [{ translateX: 0 }], backgroundColor: l.plate } });
  return <Animated.View testID="just-logged" style={[{ borderRadius: l.round.inner, paddingHorizontal: space.medium, paddingVertical: space.snug, minHeight: size.touch, justifyContent: 'center', backgroundColor: l.plate }, !calm && { animationName: move, animationDuration: warm ? 620 : 760, animationTimingFunction: warm ? 'ease-out' : 'cubic-bezier(0.2, 0.9, 0.25, 1)' as never }]}>{children}</Animated.View>;
}
