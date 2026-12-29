// 7. In the rests: today's workout runs sideways, set by set, and a small exercise fits into the rest right after a set
// showed why it helps. New here: the rest does the noticing and the waking up. The log keeps its place below throughout.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { announce, useSeconds, VERSION_TITLE } from './flow';
import { CARE, describeMove, figureSide, focusIn, HURTS, MOVES, picksIn, weekOf, WEEKS, type Side } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { Arrive, Care, Choice, Link, Main, Page, Round, s, T, Tint, TONES, Undo, useRoom } from './ui';
import { cameraFor } from './V1';

const SETS = 3, REST = 90;
type Slot = { kind: 'set' | 'rest'; n: number };
const TRACK: readonly Slot[] = [{ kind: 'set', n: 1 }, { kind: 'rest', n: 1 }, { kind: 'set', n: 2 }, { kind: 'rest', n: 2 }, { kind: 'set', n: 3 }];
type Filled = Partial<Record<number, 'open' | 'done'>>;
type After = 'steadier' | 'same' | 'hurts';
const AFTER: Record<After, string> = { steadier: 'Good to notice. One more round of the same small one, then your last set.', same: 'That is normal on the first day. One more round of the same small one, then your last set.', hurts: HURTS };
const START: Record<string, number> = { check: 0, noticed: 1, why: 1, small: 1, doing: 1, saved: 5, again: 3 };

export function V7() {
  const { s: state, act, from, still, top, bottom, short, big } = useRoom(), [at, setAt] = useState(START[from]), [log, setLog] = useState([1, 2, 3].map(() => ({ reps: 8, weight: 95 }))), [undone, setUndone] = useState<number | null>(null);
  const [filled, setFilled] = useState<Filled>(from === 'saved' ? { 1: 'done', 2: 'done' } : from === 'again' ? { 1: 'done' } : {}), [after, setAfter] = useState<After | null>(null), [why, setWhy] = useState(from === 'why'), [plays, setPlays] = useState(from === 'doing' ? 1 : 0), [care, setCare] = useState(false), [keep, setKeep] = useState(true), [bench, setBench] = useState(false);
  const [answered, setAnswered] = useState(from !== 'check' && from !== 'noticed'), slot = TRACK[at] ?? null, resting = slot?.kind === 'rest', gone = useSeconds(resting, 0), left = Math.max(0, REST - gone), focus = focusIn(state), move: MoveId = picksIn(state)[0], n = slot ? Math.min(SETS, resting ? slot.n + 1 : slot.n) : SETS, row = log[n - 1], week = weekOf(state.weeks);
  useEffect(() => { const id = setTimeout(() => announce(VERSION_TITLE.now), 0); return () => clearTimeout(id); }, [at]);
  const step = (field: 'reps' | 'weight', by: number) => setLog((l) => l.map((x, i) => (i === n - 1 ? { ...x, [field]: Math.max(field === 'reps' ? 1 : 0, x[field] + by) } : x)));
  const on = () => { setWhy(false); setCare(false); setUndone(resting ? null : at); if (!resting && slot?.n === 1) setAnswered(bench); setAt(at + 1); };
  const knee = (side: Side | 'even') => { act({ type: 'answer', id: 'knees', value: side }); setAnswered(true); if (side !== 'even') { setFilled((f) => ({ ...f, 1: 'open' })); setPlays((p) => p + 1); } };
  const even = state.answers.knees === 'even', turns = Object.values(filled).filter((x) => x === 'done').length, open = bench ? false : resting && slot.n === 1 ? answered && state.answers.knees !== 'even' : resting && !!after && after !== 'hurts', now = resting ? filled[slot.n] : undefined, clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

  if (!slot) return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID="v7-saved"><Page style={[v.end, { paddingTop: top, paddingBottom: bottom }]}>
      <Track at={at} filled={filled} big={big} /><Arrive on="end" style={v.gap}><T as="title" heading>{bench ? 'Bench press done' : turns ? 'Squats done, and your hip had its turn' : 'Squats done'}</T><T>{bench ? 'Two exercises down, two to go.' : turns ? `${turns === 1 ? 'One round' : 'Two rounds'} of ${MOVES[move].name.toLowerCase()} while you rested. Your workout took no longer.` : 'You rested between sets today. That is fine too.'}</T></Arrive>
      <View style={[v.endPicture, short && v.endShort]}><Person scene={{ move, side: figureSide(focus), at: 1 }} camera={cameraFor(move)} look="paper" label={describeMove(move)} still={still} style={s.fill} /></View>
      <Pressable testID="v7-keep" accessibilityRole="switch" accessibilityState={{ checked: keep }} accessibilityLabel="Use my rests this way" onPress={() => setKeep(!keep)} style={[s.between, v.switch]}><View style={s.shrink}><T as="strong">Use my rests this way</T><T soft>{keep ? 'On squat days, next on Thursday' : 'Off. Rests stay plain'}</T></View><View style={[v.track, keep && { backgroundColor: TONES.paper.main }]}><View style={[v.knob, keep && v.knobOn]} /></View></Pressable>
      <View style={v.gap}><T as="strong">Form asks about your knees again {week.day}</T><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v7-weeks-${x.weeks}`} label={x.short} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at="weeks" /></View>
      <View style={s.fill} />{care ? <Care /> : null}<Main testID="v7-next" label={bench ? 'Back to squats' : 'Next: bench press'} onPress={() => { setBench(!bench); setFilled({}); setAfter(null); setUndone(null); setAt(0); }} /><Link testID="v7-care" label={care ? 'Close' : CARE.title} onPress={() => setCare(!care)} style={v.middle} />
    </Page></View>);

  return (
    <View style={[s.fill, { backgroundColor: resting ? TONES.mist.bg : TONES.paper.bg }]} testID={`v7-${slot.kind}-${slot.n}`}><Tint tone={resting ? 'mist' : 'paper'}>
      <View style={[v.head, { paddingTop: top }]}><View style={s.between}><T as="label" soft>Tuesday strength</T><T as="label" soft>{bench ? 2 : 1} of 4</T></View><Track at={at} filled={filled} big={big} /></View>
      <Page style={v.stage}><Arrive on={`${at}${answered}${after}${now}`} from="right" style={[s.fill, v.gap]}>
        {!resting ? <View style={[s.fill, v.set]}><T as="strong" soft>{bench ? 'Bench press' : 'Back squat'}</T><T as="big" heading>{bench ? ['Shoulder blades back and down', 'Both feet stay on the floor', 'Last set. Lower it slowly'][slot.n - 1] : slot.n === 1 ? 'Let each knee follow its second toe' : slot.n === 2 ? 'Notice both knees on the way up' : 'Last set. Stand tall between reps'}</T>{slot.n > 1 ? <T soft>Last set: {log[slot.n - 2].reps} at {log[slot.n - 2].weight} lb</T> : <T soft>{bench ? 'Three sets.' : 'Three sets. Watch your knees in the mirror if you have one.'}</T>}</View>
          : care ? <><Care /><Link testID="v7-care-close" label="Close" onPress={() => setCare(false)} /></>
          : slot.n === 1 && !answered && !bench ? <View style={[s.fill, v.set]}><T as="title" heading>Did a knee drift in?</T><T>On the way up, where it is hardest to hide.</T><View style={v.three}><Choice testID="v7-knee-left" label="Left" onPress={() => knee('left')} style={v.third} /><Choice testID="v7-knee-even" label="Neither" onPress={() => knee('even')} style={v.third} /><Choice testID="v7-knee-right" label="Right" onPress={() => knee('right')} style={v.third} /></View></View>
          : slot.n === 2 && !after && !bench && !even ? <View style={[s.fill, v.set]}><T as="title" heading>And this time?</T><T>Last time your {focus.side ?? 'right'} knee drifted in.</T><View style={v.gap}>{([['steadier', 'It felt steadier'], ['same', 'About the same'], ['hurts', 'Something hurts']] as [After, string][]).map(([id, label]) => <Choice key={id} testID={`v7-after-${id}`} label={label} onPress={() => { setAfter(id); if (id !== 'hurts') { setFilled((f) => ({ ...f, 2: 'open' })); setPlays((p) => p + 1); } }} />)}</View></View>
          : !open ? <View style={[s.fill, v.set]}><T as="title" heading>{after === 'hurts' ? 'Let’s leave it there' : 'Then just rest'}</T><T>{after === 'hurts' ? HURTS : `${bench ? '' : 'Both knees stayed put. '}Breathe, and take the time you need.`}</T><Link testID="v7-care" label={CARE.title} onPress={() => setCare(true)} /></View>
          : <><View style={[s.fill, v.picture, short && v.pictureShort]}><Person scene={{ move, side: figureSide(focus) }} camera={cameraFor(move)} look="mist" play={plays} label={describeMove(move)} still={still} style={s.over} /><View style={v.over}><Link testID="v7-show" icon="play" label="Show again" onPress={() => setPlays((p) => p + 1)} /></View></View>
            {why ? <View style={v.gap}><T>{focus.why}</T><Link testID="v7-why-close" label="Got it" onPress={() => setWhy(false)} /></View> : now === 'done' ? <View style={v.gap}><T as="small" heading>That’s your {focus.side ?? 'right'} hip awake</T><T>Rest until you are ready.</T></View> : <View><T as="small" heading>{MOVES[move].name}, {MOVES[move].short}</T><T>{after ? AFTER[after] : `${MOVES[move].cue} Start on your ${focus.side ?? 'right'} leg.`}</T></View>}
            <Undo at={['knees', move]} />
            {now === 'done' || why ? null : <View style={s.links}><Link testID="v7-why" label="Why this?" onPress={() => setWhy(true)} /><Link testID="v7-swap" label="Another one" onPress={() => { act({ type: 'swap', move }); setPlays((p) => p + 1); }} /><Link testID="v7-small-done" icon="check" label="Did it" onPress={() => setFilled((f) => ({ ...f, [slot.n]: 'done' }))} end /></View>}</>}
      </Arrive></Page>
      <Tint tone="paper"><View style={[v.log, { paddingBottom: bottom, backgroundColor: TONES.paper.bg }, !resting && v.logSet]}>
        <View style={[s.between, v.logTop]}><T as="label">{resting ? `Next, set ${n} of ${SETS}` : `Set ${n} of ${SETS}`}</T>{resting ? <T as="label" testID="v7-clock">Rest {left ? clock : 'is over'}</T> : null}{undone !== null && resting ? <Link testID="v7-undo-set" label="Undo set" onPress={() => { setAt(undone); setUndone(null); setAfter(null); }} end /> : null}</View>
        <View style={[v.numbers, big && v.numbersBig]}>{([['reps', 'reps', 1], ['weight', 'lb', 5]] as ['reps' | 'weight', string, number][]).map(([field, unit, by]) => <View key={field} style={v.number}><Round testID={`v7-${field}-less`} icon="minus" label={`Less ${field}`} onPress={() => step(field, -by)} /><View style={v.value}><T as="title" testID={`v7-${field}`} center>{row[field]}</T><T as="note" soft center>{unit}</T></View><Round testID={`v7-${field}-more`} icon="plus" label={`More ${field}`} onPress={() => step(field, by)} /></View>)}</View>
        <Main testID="v7-main" label={resting ? `Start set ${n}` : `Log set ${n}`} onPress={on} />
      </View></Tint>
    </Tint></View>);
}
/** The workout from left to right. A rest that holds a small exercise is filled. */
function Track({ at, filled, big }: { at: number; filled: Filled; big: boolean }) {
  return <View style={v.line} accessible accessibilityLabel={`Step ${Math.min(at + 1, TRACK.length)} of ${TRACK.length}: set, rest, set, rest, set`}>{TRACK.map((slot, i) => slot.kind === 'set' ? <View key={i} style={[v.setMark, i === at && v.setNow, i < at && v.past]}><T as="label" color={i < at ? TONES.paper.onMain : i === at ? TONES.paper.ink : TONES.paper.soft} center>{slot.n}</T></View> : <View key={i} style={[v.restMark, (i < at || filled[slot.n]) && v.restPast, i === at && v.restNow]}><View style={[v.wire, i < at && v.wirePast]} />{!big && (filled[slot.n] || i === at) ? <T as="label" color={filled[slot.n] === 'done' ? TONES.paper.onMain : TONES.paper.ink} center lines={1} style={[v.restWord, filled[slot.n] === 'done' && v.restDone]}>{filled[slot.n] ? 'Hip' : 'Rest'}</T> : null}</View>)}</View>;
}
const v = StyleSheet.create({
  head: { paddingHorizontal: 22, gap: 10 }, stage: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 8 }, gap: { gap: 10 }, set: { justifyContent: 'center', gap: 12 }, three: { flexDirection: 'row', gap: 8, marginTop: 8 }, third: { flex: 1, minHeight: 60, borderRadius: 30, paddingHorizontal: 8 }, picture: { minHeight: 200, marginHorizontal: -22 }, pictureShort: { minHeight: 120 }, over: { position: 'absolute', right: 22, top: 0 }, middle: { alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 }, setMark: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#193d3814' }, setNow: { backgroundColor: '#fcfbf7', borderWidth: 2, borderColor: TONES.paper.main }, past: { backgroundColor: TONES.paper.main }, restMark: { flex: 1, minHeight: 28, borderRadius: 14, justifyContent: 'center' }, wire: { position: 'absolute', left: 0, right: 0, height: 3, borderRadius: 2, backgroundColor: '#193d381f' }, wirePast: { backgroundColor: TONES.paper.main }, restPast: {}, restNow: {}, restWord: { alignSelf: 'center', overflow: 'hidden', borderRadius: 14, paddingVertical: 3, paddingHorizontal: 12, backgroundColor: '#fcfbf7' }, restDone: { backgroundColor: TONES.paper.main },
  log: { paddingHorizontal: 22, paddingTop: 14, gap: 12, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, logSet: { borderTopLeftRadius: 0, borderTopRightRadius: 0 }, logTop: { minHeight: 44 }, numbers: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, numbersBig: { flexDirection: 'column' }, number: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flex: 1 }, value: { minWidth: 58 },
  end: { paddingHorizontal: 22, gap: 14 }, endPicture: { height: 214 }, endShort: { height: 130 }, switch: { minHeight: 56 }, track: { width: 58, height: 34, borderRadius: 17, backgroundColor: '#a9bcb9', padding: 4 }, knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff' }, knobOn: { marginLeft: 24 },
});
