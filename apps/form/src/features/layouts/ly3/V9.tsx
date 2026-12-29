// 9. The two halves of version 4 as a surface that fills: one calm colour rises on the side you hold and stays where you
// stopped, so the difference between your legs is something you see before you read it. Very large numbers, very few words.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useLater, usePath, useSmall } from './flow';
import { cap, CARE, changeLine, describe, describeMove, figureSide, focusIn, gained, heldLine, HURTS, mirrored, MOVES, other, picksIn, PLACES, postureOf, TODAY_SHORT, weekOf, WEEKS, type Side } from './model';
import { Person } from './person/Person';
import { VIEW } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, T, Tint, TONES, Undo, useRoom, useType } from './ui';
import { cameraFor } from './V1';
import { useHold } from './V4';

type Step = 'hold' | 'knees' | 'noticed' | 'why' | 'doing' | 'saved' | 'again';
const FIRST: Record<string, Step> = { check: 'hold', noticed: 'noticed', why: 'why', small: 'why', doing: 'doing', saved: 'saved', again: 'again' };
const SIDES: readonly Side[] = ['left', 'right'], FULL = 20;

export function V9() {
  const { s: state, act, from, still, top, bottom, short, w, h } = useRoom(), path = usePath<Step>(FIRST[from]), { step, go } = path;
  const [care, setCare] = useState(false), [counts, setCounts] = useState({ left: 0, right: 0 }), focus = focusIn(state), picks = picksIn(state), [foot, setFoot] = useState(190), [words, setWords] = useState(0), small = useSmall(state, act, () => go('saved')), week = weekOf(state.weeks);
  const hold = useHold((side, seconds) => act({ type: 'hold', side, seconds })), m = small.move ?? picks[0], goal = m === 'one-leg' ? 20 : 8, both = state.hold.left !== null && state.hold.right !== null, weak: Side = focus.side ?? 'right', huge = useType('hero'), stage = step === 'doing' || step === 'knees' ? Math.round(h * (short ? 0.43 : 0.45)) : null, numbers = step === 'hold' || step === 'noticed' || step === 'again';
  useEffect(() => setCounts({ left: 0, right: 0 }), [m]);
  const level = (side: Side) => step === 'doing' ? counts[side] / goal : step === 'knees' ? (state.answers.knees === side ? 1 : 0) : numbers ? (hold.on?.side === side ? (hold.on.ready ? hold.count / FULL : 0) : (state.hold[side] ?? 0) / FULL) : 0;
  const count = (side: Side) => setCounts((c) => ({ ...c, [side]: Math.min(goal, c[side] + (m === 'one-leg' ? 5 : 1)) }));
  const { later, stop } = useLater(still, 520);
  const tap = (side: Side) => { if (step === 'hold') hold.tap(side); else if (step === 'doing') count(side); else if (step === 'knees') { act({ type: 'answer', id: 'knees', value: side }); later(() => go(state.before ? 'again' : both ? 'noticed' : 'why')); } };
  const line = step === 'hold' ? hold.on ? (hold.on.ready ? 'Tap when your foot comes down' : `Lift your ${other(hold.on.side)} foot`) : both ? 'Tap a side to try again' : 'Stand on one leg and tap that side' : step === 'knees' ? 'Bend a little. Tap the knee that drifts in' : step === 'noticed' ? heldLine(state.hold) : step === 'again' ? gained(state) ?? changeLine(state) : step === 'doing' ? MOVES[m].name : '';

  if (step === 'why' || step === 'saved') return (
    <View style={[s.fill, { backgroundColor: TONES.sage.bg }]} testID={`v9-${step}`}><Tint tone="sage"><Page style={[v.page, { paddingTop: top, paddingBottom: bottom }]}>
      <Link testID="v9-back" icon="chevron-left" label="Both sides" onPress={() => (path.canBack ? path.back() : go('noticed'))} style={v.back} />
      <Arrive on={`${step}${care}`} style={v.gap}><T as="big" heading>{step === 'why' ? focus.title : state.place === 'snack' ? 'Both sides done' : 'Added to Thursday'}</T>
        {care ? <Care /> : step === 'why' ? <T as="read">{focus.why}</T> : <T as="read">{state.sore.length ? HURTS : `${state.place === 'snack' ? '' : `${PLACES.warmup.line}. `}Hold both legs again on ${week.day}.`}</T>}</Arrive>
      {care ? <View style={s.fill} /> : <View style={[v.picture, short && v.pictureShort]}><Person scene={{ posture: { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } }} camera={focus.id === 'back' ? VIEW.upperBack : { ...VIEW.hips, y: 1.12, tall: 1.55 }} look="sage" label={describe(state.answers)} still={still} style={s.over} /></View>}
      {step === 'saved' ? <><View style={[s.wrap, s.mid]}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v9-weeks-${x.weeks}`} label={`${x.weeks} weeks`} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at={['weeks', 'place']} /><Main testID="v9-again" label="Hold both again now" onPress={() => { act({ type: 'again' }); go('hold'); }} /></>
        : <><Main testID="v9-start" label="Three small ones, now" onPress={() => { act({ type: 'place', place: 'snack' }); setCare(false); go('doing'); }} /><View style={s.links}><Link testID="v9-plan" label="Add to Thursday" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} /><Link testID="v9-care" label={care ? 'Close' : CARE.title} onPress={() => setCare(!care)} end /></View></>}
    </Page></Tint></View>);

  return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID={`v9-${step}`}>
      <View style={[s.over, v.halves, stage ? { bottom: undefined, height: stage } : null]}>{SIDES.map((side) => { const running = hold.on?.side === side, value = step === 'doing' ? counts[side] : running ? hold.count : state.hold[side] ?? 0, live = step === 'hold' || step === 'doing' || step === 'knees', last = state.before?.hold[side], sided = MOVES[m].sided; return (
        <Pressable key={side} testID={`v9-half-${side}`} disabled={!live} accessibilityRole={live ? 'button' : undefined} accessibilityLabel={`${cap(side)}: ${step === 'knees' ? 'knee drifts in' : step === 'doing' ? `${value} of ${goal}` : `${value} seconds`}`} onPress={() => tap(side)} style={[s.fill, side === 'left' && v.seam]}>
          <Fill to={level(side)} still={still} quick={step !== 'hold' || !running} />
          {numbers && last ? <View style={[v.mark, { bottom: `${Math.min(1, last / FULL) * 100}%` }]}><T as="note" soft style={v.markWord}>{TODAY_SHORT}: {last}</T></View> : null}
          <View style={[v.inside, { paddingTop: Math.max(words + 6, top + (step === 'knees' ? (short ? 150 : 186) : stage ? (short ? 82 : 112) : short ? 150 : 172)) }]} pointerEvents="none"><T as={step === 'knees' ? 'title' : 'strong'}>{cap(side)}</T>
            {step === 'knees' ? <T soft center>drifts in</T> : <><T as="hero" style={{ fontSize: Math.min(huge.fontSize! * (stage ? 1.1 : 1.5), w * (stage ? 0.27 : 0.36)), lineHeight: Math.min(huge.fontSize! * (stage ? 1.1 : 1.5), w * (stage ? 0.27 : 0.36)) * 1.02 }} testID={`v9-count-${side}`}>{step === 'noticed' && state.hold[side] === null ? '–' : value}</T><T soft>{running && !hold.on!.ready ? 'get ready' : step === 'noticed' && state.hold[side] === null ? 'not counted' : step === 'doing' ? `of ${goal}${m === 'one-leg' ? ' seconds' : ''}${sided ? '' : ' in all'}` : 'seconds'}</T></>}</View>
        </Pressable>); })}</View>
      <View style={[v.top, { paddingTop: top }]} pointerEvents="box-none" onLayout={(e) => setWords(Math.round(e.nativeEvent.layout.height))}><View style={[s.between, v.bar]} pointerEvents="box-none">{path.canBack ? <Link testID="v9-back" icon="chevron-left" label="Back" onPress={() => { stop(); hold.stop(); path.back(); }} style={v.back} /> : <View />}{step === 'doing' ? <T as="label" soft>{Math.min(small.at + 1, picks.length)} of {picks.length}</T> : null}</View>
        <Arrive on={line} from="fade"><T as="title" heading center live>{line}</T>{step === 'hold' && !hold.on && !both ? <T center soft>Keep a hand near a counter.</T> : null}</Arrive></View>
      <View style={s.fill} pointerEvents="none" />
      {stage ? <View style={[v.mover, { top: stage, bottom: foot }]} pointerEvents="none"><Person scene={step === 'knees' ? { posture: mirrored({ ...postureOf(state.answers, 'knees'), bend: 0.8 }) } : { move: m, side: figureSide(focus) }} camera={step === 'knees' ? { yaw: 0, y: 0.92, tall: 2.02 } : { ...cameraFor(m), tall: cameraFor(m).tall * 0.92 }} look="paper" play={step === 'doing' ? small.play : 0} label={step === 'knees' ? describe(state.answers) : describeMove(m)} still={still} style={s.over} /></View> : null}
      <View style={[v.foot, { paddingBottom: bottom }]} pointerEvents="box-none" onLayout={(e) => setFoot(Math.round(e.nativeEvent.layout.height))}>
        {step === 'hold' ? hold.on ? <View style={v.hold} /> : both ? <Main testID="v9-next" label="Go on" onPress={() => go('knees')} /> : <Link testID="v9-next" label="I’d rather not balance today" onPress={() => go('knees')} style={v.middle} />
          : step === 'knees' ? <View style={[s.wrap, s.mid]}><Choice testID="v9-knees-even" label="Both stay put" chosen={state.answers.knees === 'even'} onPress={() => { act({ type: 'answer', id: 'knees', value: 'even' }); go(state.before ? 'again' : both ? 'noticed' : 'why'); }} /></View>
          : step === 'noticed' ? <><Main testID="v9-next" label="Why that may be" onPress={() => go('why')} /><Link testID="v9-redo" label="Hold them again" onPress={() => go('hold')} style={v.middle} /></>
          : step === 'again' ? <Main testID="v9-keep" label="Keep going" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} />
          : <><Undo at="sore" /><T center>{MOVES[m].cue} Tap a side for each {m === 'one-leg' ? 'five seconds' : 'one'}.</T><Main testID="v9-done" label={counts.left + counts.right >= goal * (MOVES[m].sided ? 2 : 1) ? 'Next' : 'Done early, go on'} onPress={small.done} /><View style={s.links}><Link testID="v9-uncount" label="Take one back" onPress={() => setCounts((c) => { const side: Side = c[weak] >= c[other(weak)] ? weak : other(weak); return { ...c, [side]: Math.max(0, c[side] - (m === 'one-leg' ? 5 : 1)) }; })} /><Link testID="v9-skip" label="Skip" onPress={small.skip} /><Link testID="v9-hurts" label="This hurts" onPress={small.sore} end /></View></>}
      </View>
    </View>);
}
/** The colour rises from the floor and rests where the count rests. */
function Fill({ to, still, quick }: { to: number; still: boolean; quick: boolean }) {
  const at = useRef(new Animated.Value(Math.min(1, to))).current;
  useEffect(() => { const aim = Math.min(1, to); if (still) at.setValue(aim); else Animated.timing(at, { toValue: aim, duration: quick ? 520 : 960, useNativeDriver: false }).start(); }, [to, still, quick, at]);
  return <Animated.View style={[v.fill, { height: at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />;
}
const v = StyleSheet.create({
  halves: { flexDirection: 'row' }, seam: { borderRightWidth: 1, borderRightColor: '#193d3826' }, fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: TONES.sage.bg }, mark: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderTopColor: '#0b695766' }, markWord: { paddingHorizontal: 14, paddingTop: 4 }, inside: { alignItems: 'center', gap: 2 },
  top: { paddingHorizontal: 22 }, bar: { minHeight: 44 }, back: { marginLeft: -6 }, foot: { paddingHorizontal: 22, gap: 8 }, hold: { minHeight: 60 }, middle: { alignSelf: 'center' }, page: { paddingHorizontal: 24, gap: 12 }, gap: { gap: 12 }, picture: { flexGrow: 1, minHeight: 250, marginHorizontal: -24 }, pictureShort: { minHeight: 170 }, mover: { position: 'absolute', left: 0, right: 0 },
});
