// 8. The body map of version 2 in another hand: cool white, no buttons on the body and no tray. Thin lines run from a word
// to its place and draw themselves when you tap; the weight of the word says whether it is chosen. For an explanation the
// person steps aside and the page reads beside them.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { usePath, useSmall } from './flow';
import { CARE, changeLine, compare, describe, describeMove, figureSide, findings, focusIn, FOCUS_NAME, HURTS, minutes, mirrored, MOVES, picksIn, postureOf, weekOf, WEEKS, type CheckId, type FocusId, type Side } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { VIEW, type Camera, type Points } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, T, Tint, Undo, useRoom, type Tone } from './ui';
import { cameraFor } from './V1';
import { MAP_FIRST, SPOTS, type MapStep } from './V2';

const WHITE: Tone = { bg: '#f1f5f5', ink: '#193d38', soft: '#4b655f', fill: '#ffffff', press: '#dfe8e8', line: '#193d3833', main: '#0b6957', onMain: '#fcfbf7', link: '#0b6957', lip: '#07493d' };

export function V8() {
  const { s: state, act, from, still, top, bottom, short, w, big: large } = useRoom(), [lost, setLost] = useState(false), big = large || lost, path = usePath<MapStep>(MAP_FIRST[from]), { step, go } = path;
  const [points, setPoints] = useState<Points | null>(null), [care, setCare] = useState(false), [pick, setPick] = useState<MoveId | null>(null), [plays, setPlays] = useState(0), [side, setSide] = useState(false);
  const small = useSmall(state, act, () => go('saved')), focus = focusIn(state), picks = picksIn(state), week = weekOf(state.weeks), seen = findings(state.answers), aside = step !== 'check' && step !== 'doing', showing = step === 'doing' ? small.move ?? picks[0] : step === 'small' ? pick : null;
  const posture = postureOf(state.answers), head = state.answers.head, marked = step === 'why' || step === 'small';
  const camera: Camera = showing ? cameraFor(showing) : marked ? focus.id === 'hip' ? { ...VIEW.back, yaw: Math.PI + 0.5 } : VIEW.back : side ? VIEW.side : VIEW.front;
  const tap = (id: CheckId, value: Side) => { setSide(false); act({ type: 'answer', id, value: state.answers[id] === value ? null : value }); };
  const joint = (name: string, sd: Side) => points?.[`${name}${sd === 'left' ? 'R' : 'L'}`] ?? null;

  return (
    <Tint tone={WHITE}><View style={[s.fill, { backgroundColor: WHITE.bg }]} testID={`v8-${step}`}>
      <View style={[v.head, { paddingTop: top }]}>
        {step === 'check' ? <T as="title" heading>{state.before ? 'And today?' : 'What do you notice?'}</T> : <Link testID="v8-back" icon="chevron-left" label="Map" onPress={() => { setPick(null); setCare(false); if (path.canBack) path.back(); else go('check'); }} style={v.back} />}
      </View>
      <View style={s.fill}>
        {large && aside ? null : <Person scene={showing ? { move: showing, side: figureSide(focus), at: step === 'small' ? 1 : 0 } : { posture: marked ? { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } : side ? posture : mirrored(posture) }}
          camera={{ ...camera, tall: camera.tall * (step === 'check' ? 1.09 : aside ? 1.18 : 1.06), y: camera.y + (step === 'check' ? 0.07 : 0.03), x: aside ? -0.29 : camera.x }} look="white" guide="none" play={step === 'doing' ? small.play : plays} label={showing ? describeMove(showing) : describe(state.answers)} still={still} onPoints={step === 'check' && !side ? setPoints : undefined} onMissing={() => setLost(true)} style={s.over} />}
        {step === 'check' && !big && points ? <View style={s.over} pointerEvents="box-none">
          {SPOTS.map((spot) => (['left', 'right'] as Side[]).map((sd) => { const at = joint(spot.joint, sd); return at ? <Thread key={`${spot.id}${sd}`} testID={`v8-${spot.id}-${sd}`} side={sd} label={`${sd === 'left' ? 'Left' : 'Right'} ${spot.place}: ${spot.word.toLowerCase()}`} place={`${sd === 'left' ? 'Left' : 'Right'} ${spot.place}`} word={spot.word.toLowerCase()} on={state.answers[spot.id] === sd} to={at} w={w} still={still} onPress={() => tap(spot.id, sd)} /> : null; }))}
          <Pressable testID="v8-head" accessibilityRole="button" accessibilityLabel={`Head ${head === 'more' ? 'further forward' : head === 'little' ? 'a little forward' : 'forward'}`} accessibilityState={{ selected: !!head && head !== 'over' }} onPress={() => { const next = !head || head === 'over' ? 'little' : head === 'little' ? 'more' : null; setSide(!!next); act({ type: 'answer', id: 'head', value: next }); }} style={[v.crown, { left: w / 2 + 34, top: Math.max(0, points.crown.y - 30) }]}><T as="note" color={head && head !== 'over' ? WHITE.link : WHITE.soft}>Head</T><T as={head && head !== 'over' ? 'label' : 'note'} color={head && head !== 'over' ? WHITE.link : WHITE.soft}>{head === 'more' ? 'further forward' : head === 'little' ? 'a little forward' : 'forward'}</T><View style={[v.under, !!head && head !== 'over' && v.underOn]} /></Pressable>
        </View> : null}
        {aside ? <View style={[v.read, large && v.readLarge]}><Page style={v.readIn}><Arrive on={`${step}${care}${pick}${focus.id}`} from="right" style={v.gap}>
          {care ? <><Care /><Link testID="v8-care-close" label="Close" onPress={() => setCare(false)} /></> : step === 'why' ? <><T as="small" heading>{focus.title}</T><T>{focus.why}</T><Undo at="focus" />{(['hip', 'back', 'feet'] as FocusId[]).filter((f) => f !== focus.id).map((f) => <Link key={f} testID={`v8-focus-${f}`} label={FOCUS_NAME[f]} onPress={() => act({ type: 'focus', id: f })} />)}</>
            : step === 'small' ? <><T as="small" heading>Three for this place</T>{picks.map((m) => <Pressable key={m} testID={`v8-move-${m}`} accessibilityRole="button" accessibilityState={{ expanded: pick === m }} onPress={() => { setPick(pick === m ? null : m); setPlays((n) => n + 1); }} style={v.move}><T as="strong" color={pick === m ? WHITE.link : undefined}>{MOVES[m].name}</T>{pick === m ? <T>{MOVES[m].cue}</T> : <T as="note" soft>{MOVES[m].short}</T>}</Pressable>)}{pick ? <Link testID="v8-swap" label="Swap this one" onPress={() => { act({ type: 'swap', move: pick }); setPick(null); }} /> : null}<Undo at={[...picks]} /></>
            : step === 'saved' ? <><T as="small" heading>{state.place === 'snack' ? 'Done for today' : 'In Thursday’s warm-up'}</T><T>{state.sore.length ? HURTS : `The map asks again on ${week.day}.`}</T>{WEEKS.filter((x) => x.weeks !== state.weeks).map((x) => <Link key={x.weeks} testID={`v8-weeks-${x.weeks}`} label={`Make it ${x.short}`} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}<Undo at={['weeks', 'place']} /></>
            : <><T as="small" heading>Three weeks on</T><T>{changeLine(state)}</T>{compare(state).map((x) => <T key={x.id} as={x.same ? 'note' : 'strong'} soft={x.same}>{x.now}</T>)}</>}
        </Arrive></Page></View> : null}
      </View>
      <View style={[v.foot, { paddingBottom: bottom }]}>
        {step === 'check' ? <>
          {big ? <Page fit style={s.wrap}>{SPOTS.flatMap((spot) => (['left', 'right'] as Side[]).map((sd) => <Choice key={`${spot.id}${sd}`} testID={`v8-${spot.id}-${sd}`} label={`${sd === 'left' ? 'Left' : 'Right'} ${spot.place}: ${spot.word.toLowerCase()}`} chosen={state.answers[spot.id] === sd} onPress={() => tap(spot.id, sd)} />))}<Choice testID="v8-head" label="Head forward" chosen={!!head && head !== 'over'} onPress={() => act({ type: 'answer', id: 'head', value: head ? null : 'little' })} /></Page> : null}
          <View style={v.say}>{state.undo ? <Undo style={v.sayUndo} /> : <T center soft>{seen.length ? 'Tap a word again to take it back.' : 'Face a mirror and bend a little. Tap what you see.'}</T>}</View>
          <Main testID="v8-next" label="What it can mean" onPress={() => { setSide(false); go(state.before ? 'again' : 'why'); }} /></>
          : step === 'doing' ? <><Undo at="sore" /><View style={s.between}><T as="small" heading style={s.shrink}>{MOVES[showing!].name}</T><T as="label" soft>{MOVES[showing!].short}</T></View><T>{MOVES[showing!].cue}</T><Main testID="v8-done" label="Done" onPress={small.done} /><View style={s.links}><Link testID="v8-skip" label="Skip" onPress={small.skip} /><Link testID="v8-show" label="Show again" onPress={small.show} /><Link testID="v8-hurts" label="This hurts" onPress={small.sore} /></View></>
          : step === 'why' ? <Main testID="v8-next" label="Small exercises for this" onPress={() => { setCare(false); go('small'); }} /> : step === 'small' ? <><Main testID="v8-start" label={`Do them now, ${minutes(picks)} minutes`} onPress={() => { act({ type: 'place', place: 'snack' }); go('doing'); }} /><Link testID="v8-plan" label="Add to Thursday’s warm-up" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} style={v.middle} /></>
          : <Main testID="v8-again" label={step === 'saved' ? 'Check again now' : 'Keep the same three'} onPress={() => { if (step === 'saved') { act({ type: 'again' }); go('check'); } else { act({ type: 'place', place: 'warmup' }); go('saved'); } }} />}
        {step === 'doing' || step === 'small' || care ? null : <Link testID="v8-care" label={CARE.title} onPress={() => { setCare(true); if (step === 'check') go('why'); }} style={v.middle} />}
        {short ? null : <View style={v.air} />}
      </View>
    </View></Tint>);
}

/** A word at the edge of the page and a thin line to its place on the body. The line draws itself when the word is chosen. */
function Thread({ testID, side, label, place, word, on, to, w, still, onPress }: { testID: string; side: Side; label: string; place: string; word: string; on: boolean; to: { x: number; y: number }; w: number; still: boolean; onPress: () => void }) {
  const drawn = useRef(new Animated.Value(on ? 1 : 0)).current, reach = Math.max(10, side === 'left' ? to.x - 20 : w - 20 - to.x);
  useEffect(() => { if (still) drawn.setValue(on ? 1 : 0); else Animated.timing(drawn, { toValue: on ? 1 : 0, duration: 260, useNativeDriver: false }).start(); }, [on, still, drawn]);
  const edge = side === 'left' ? { left: 20 } : { right: 20 };
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={[v.thread, edge, { top: to.y - 49, width: reach }]}>
    <View style={[v.words, side === 'right' && v.wordsRight]}><T as="note" soft={!on} color={on ? WHITE.link : undefined} lines={1}>{place}</T><T as={on ? 'label' : 'note'} color={on ? WHITE.link : WHITE.soft} lines={1}>{word}</T></View>
    <View style={[v.wire, edge0(side)]} /><Animated.View style={[v.wire, v.wireOn, edge0(side), { width: drawn.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /><View style={[v.dot, side === 'left' ? { right: -4 } : { left: -4 }, on && v.dotOn]} />
  </Pressable>;
}
const edge0 = (side: Side) => (side === 'left' ? { left: 0 } : { right: 0 });

const v = StyleSheet.create({
  head: { paddingHorizontal: 22, minHeight: 44 }, back: { marginLeft: -6 }, read: { position: 'absolute', left: '47%', right: 0, top: 0, bottom: 0 }, readLarge: { left: 22 }, readIn: { paddingRight: 20, justifyContent: 'center' }, gap: { gap: 10 }, move: { minHeight: 52, justifyContent: 'center', gap: 2 },
  thread: { position: 'absolute', height: 58, overflow: 'visible' }, words: { height: 46, justifyContent: 'flex-end' }, wordsRight: { alignItems: 'flex-end' }, wire: { position: 'absolute', top: 48, height: 1.5, width: '100%', backgroundColor: '#193d3840' }, wireOn: { backgroundColor: '#0b6957', height: 2.5 }, dot: { position: 'absolute', top: 44.5, width: 9, height: 9, borderRadius: 5, backgroundColor: '#f1f5f5', borderWidth: 1.5, borderColor: '#193d3880' }, dotOn: { backgroundColor: '#0b6957', borderColor: '#0b6957' },
  crown: { position: 'absolute', minHeight: 48, justifyContent: 'center' }, under: { height: 1.5, backgroundColor: '#193d3840', marginTop: 3 }, underOn: { height: 2.5, backgroundColor: '#0b6957' }, foot: { paddingHorizontal: 22, paddingTop: 6, gap: 8, maxHeight: '56%' }, say: { minHeight: 50, justifyContent: 'center' }, sayUndo: { justifyContent: 'center' }, middle: { alignSelf: 'center' }, air: { height: 0 },
});
