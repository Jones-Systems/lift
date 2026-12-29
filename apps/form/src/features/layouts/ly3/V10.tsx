// 10. The walk of version 5 seen close: the camera glides from place to place on one large person who fills the page, and
// the names of the places are the way through. One place, one question, one clear band of words over the picture.
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { usePath, useSmall } from './flow';
import { CARE, changeLine, checkOf, compare, describe, describeMove, figureSide, focusIn, HURTS, minutes, mirrored, MOVES, optionOf, picksIn, postureOf, weekOf, WEEKS, type CheckId } from './model';
import { Person } from './person/Person';
import type { Camera } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, T, Tint, TONES, Undo, useRoom, type Tone } from './ui';

type Stop = 'shoulders' | 'knees' | 'head' | 'behind' | 'work';
type Step = Stop | 'saved';
const FIRST: Record<string, Step> = { check: 'shoulders', noticed: 'head', why: 'behind', small: 'work', doing: 'work', saved: 'saved', again: 'behind' };
const STOPS: readonly { id: Stop; name: string }[] = [{ id: 'shoulders', name: 'Shoulders' }, { id: 'knees', name: 'Knees' }, { id: 'head', name: 'Head' }, { id: 'behind', name: 'Behind' }, { id: 'work', name: 'Wake up' }];
/** What to look at: from which side, and which part of the body, in metres from the floor, fills the space between the names and the words. */
type Near = { yaw: number; from: number; to: number; x?: number };
const NEAR: Record<Step, Near> = { shoulders: { yaw: 0, from: 1.0, to: 1.88 }, knees: { yaw: 0, from: -0.06, to: 0.92 }, head: { yaw: Math.PI / 2, from: 1.02, to: 1.88, x: 0.06 }, behind: { yaw: Math.PI + 0.5, from: 0.42, to: 1.3 }, work: { yaw: Math.PI + 0.35, from: -0.06, to: 1.9 }, saved: { yaw: 0.5, from: -0.06, to: 1.9 } };
const CLOSE: Tone = { ...TONES.mist, fill: '#e4ecee', press: '#cfdcdf' };

export function V10() {
  const { s: state, act, from, still, top, bottom, short, big, h } = useRoom(), path = usePath<Step>(FIRST[from]), { step, go } = path, names = useRef<ScrollView | null>(null), places = useRef<Partial<Record<Stop, number>>>({});
  const [head, setHead] = useState(110), [words, setWords] = useState(240), [care, setCare] = useState(false), [plays, setPlays] = useState(from === 'doing' ? 1 : 0), [chosen, setChosen] = useState(0);
  const small = useSmall(state, act, () => go('saved')), focus = focusIn(state), picks = picksIn(state), week = weekOf(state.weeks), check = step === 'shoulders' || step === 'knees' || step === 'head' ? checkOf(step as CheckId) : null, m = small.move ?? picks[Math.min(chosen, picks.length - 1)], at = STOPS.findIndex((x) => x.id === step), later = !!state.before && step === 'behind';
  const visit = (next: Step) => { setCare(false); go(next); if (next !== 'saved') names.current?.scrollTo({ x: Math.max(0, (places.current[next] ?? 0) - 22), animated: !still }); };
  const answer = (value: string) => { if (!check) return; act({ type: 'answer', id: check.id, value }); };
  const near: Near = later || step === 'saved' ? NEAR.saved : step === 'work' && (m === 'chin-back' || m === 'blades') ? { yaw: m === 'blades' ? Math.PI : Math.PI / 2, from: 0.75, to: 1.9 } : step === 'behind' && focus.id === 'back' ? { yaw: Math.PI - 0.3, from: 0.95, to: 1.88 } : step === 'behind' && focus.id === 'feet' ? { yaw: Math.PI - 0.4, from: -0.06, to: 0.6 } : NEAR[step];
  const tall = h - head, clear = Math.max(120, tall - words - bottom - 14), metre = (near.to - near.from) / clear, view: Camera = { yaw: near.yaw, x: near.x, tall: metre * tall, y: near.to - (tall / 2) * metre };

  return (
    <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID={`v10-${step}`}>
      <Person scene={step === 'work' ? { move: m, side: figureSide(focus) } : { posture: step === 'behind' && !later ? { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } : check ? step === 'head' ? postureOf(state.answers, 'head') : { ...mirrored(postureOf(state.answers, check.id)), bend: step === 'knees' ? 0.8 : 0 } : postureOf(state.answers) }}
        camera={view} look="mist" guide="none" play={step === 'work' ? small.play + plays : 0} label={step === 'work' ? describeMove(m) : describe(state.answers)} still={still} style={[s.over, { top: head }]} />
      <View style={[v.head, { paddingTop: top }]} onLayout={(e) => setHead(Math.round(e.nativeEvent.layout.height))}>
        <ScrollView ref={names} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={v.names} onContentSizeChange={() => { if (at > 0) names.current?.scrollTo({ x: Math.max(0, (places.current[STOPS[at].id] ?? 0) - 22), animated: false }); }} accessibilityRole="tablist">
          {STOPS.map((x, i) => <Pressable key={x.id} testID={`v10-stop-${x.id}`} accessibilityRole="tab" accessibilityState={{ selected: i === at }} onPress={() => visit(x.id)} onLayout={(e) => { places.current[x.id] = e.nativeEvent.layout.x; }} style={v.name}><T as={i === at ? 'title' : 'small'} soft={i !== at}>{x.name}</T></Pressable>)}
        </ScrollView>
      </View>
      <View style={s.fill} pointerEvents="none" />
      <Tint tone={CLOSE}><View style={[v.band, short && v.bandShort, big && v.bandBig, { marginBottom: bottom }]} onLayout={(e) => setWords(Math.round(e.nativeEvent.layout.height))}><Page fit style={v.bandIn}><Arrive on={`${step}${care}${step === 'work' ? m : ''}`} from={path.way === 'back' ? 'left' : 'right'} style={v.gap}>
        {care ? <><Care /><Link testID="v10-care-close" label="Close" onPress={() => setCare(false)} /></> : check ? <>
          <T as="strong">{check.ask}</T><T soft>{check.how}</T><View style={[v.three, big && v.stack]}>{check.options.map((o) => <Choice key={o.id} testID={`v10-${check.id}-${o.id}`} label={{ left: 'Left', right: 'Right', even: check.id === 'knees' ? 'Neither' : 'Level', over: 'No, in line', little: 'A little', more: 'Further' }[o.id]!} chosen={state.answers[check.id] === o.id} onPress={() => answer(o.id)} style={v.third} />)}</View>
          {state.undo?.at === check.id ? <Undo at={check.id} /> : state.before && optionOf(check.id, state.before.answers) ? <T as="note" soft>Last time: {optionOf(check.id, state.before.answers)!.found.toLowerCase()}</T> : null}
          <Main testID="v10-next" label={state.answers[check.id] ? `On to ${STOPS[at + 1].name.toLowerCase() === 'behind' ? 'the view from behind' : STOPS[at + 1].name.toLowerCase()}` : 'I can’t tell, go on'} onPress={() => { if (!state.answers[check.id]) answer('unsure'); visit(STOPS[at + 1].id); }} /></>
          : later ? <><T as="strong">Three weeks on</T><T>{changeLine(state)}</T>{compare(state).filter((x) => !x.same).map((x) => <T key={x.id}>{x.now}</T>)}<Main testID="v10-keep" label="Keep the same three" onPress={() => { act({ type: 'place', place: 'warmup' }); visit('saved'); }} /></>
          : step === 'behind' ? <><T as="strong">{focus.title}</T><T>{focus.why}</T><Main testID="v10-next" label="Wake it up" onPress={() => visit('work')} /><Link testID="v10-care" label={CARE.title} onPress={() => setCare(true)} style={v.middle} /></>
          : step === 'work' ? <><Undo at={['sore', ...picks]} /><View style={s.between}><T as="strong" style={s.shrink}>{MOVES[m].name}</T><T as="label" soft>{picks.indexOf(m) + 1} of {picks.length}, {MOVES[m].short}</T></View><T>{MOVES[m].cue}</T>
            <Main testID="v10-done" label={small.left.length > 1 ? 'Done, next one' : 'Done'} onPress={() => { act({ type: 'place', place: 'snack' }); small.done(); setChosen(0); }} />
            <View style={s.links}><Link testID="v10-show" label="Show me" onPress={() => setPlays((n) => n + 1)} /><Link testID="v10-swap" label="Swap" onPress={() => { act({ type: 'swap', move: m }); setPlays((n) => n + 1); }} /><Link testID="v10-plan" label="Thursday" hint="Add to Thursday’s warm-up" onPress={() => { act({ type: 'place', place: 'warmup' }); visit('saved'); }} /><Link testID="v10-hurts" label="It hurts" onPress={small.sore} /></View></>
          : <><T as="strong">{state.place === 'warmup' ? 'Added to Thursday’s warm-up' : 'That is all three'}</T><T>{state.sore.length ? HURTS : `${state.place === 'warmup' ? `About ${minutes(picks)} minutes before Strength.` : 'Enough for today.'} Form asks again on ${week.day}.`}</T><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v10-weeks-${x.weeks}`} label={x.short} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at={['weeks', 'place']} /><Main testID="v10-again" label="Look again now" onPress={() => { act({ type: 'again' }); visit('shoulders'); }} /></>}
      </Arrive></Page></View></Tint>
    </View>);
}
const v = StyleSheet.create({
  head: { backgroundColor: TONES.paper.bg, paddingBottom: 6 }, names: { paddingLeft: 22, paddingRight: 220, gap: 22, alignItems: 'flex-end' }, name: { minHeight: 48, justifyContent: 'flex-end' }, band: { marginHorizontal: 12, borderRadius: 30, backgroundColor: '#fcfbf7f2', maxHeight: '62%', overflow: 'hidden' }, bandShort: { marginHorizontal: 8, borderRadius: 26 }, bandBig: { maxHeight: '78%' }, bandIn: { padding: 18, paddingBottom: 16 }, gap: { gap: 10 }, three: { flexDirection: 'row', gap: 8 }, stack: { flexDirection: 'column' }, third: { flex: 1, paddingHorizontal: 6 }, middle: { alignSelf: 'center' },
});
