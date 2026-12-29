// 5. Walk around the person: turning the body is how you move through the flow. The front asks what a mirror shows, the
// side asks about the head, and the back, which no mirror shows you, holds the explanation and the small exercises.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSmall, usePath } from './flow';
import { CARE, changeLine, checkOf, compare, describe, describeMove, figureSide, focusIn, FOCUS_NAME, HURTS, minutes, MOVES, optionOf, picksIn, PLACES, postureOf, TODAY_SHORT, weekOf, WEEKS, type CheckId, type FocusId } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import type { Camera } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, Round, s, T, Tint, TONES, Undo, useRoom } from './ui';
import { cameraFor } from './V1';

export type WalkStep = 'front' | 'side' | 'back' | 'doing' | 'saved';
export const WALK_FIRST: Record<string, WalkStep> = { check: 'front', noticed: 'side', why: 'back', small: 'back', doing: 'doing', saved: 'saved', again: 'back' };
export const TURNS: readonly number[] = [0, Math.PI / 2, Math.PI];
export const WALK: readonly WalkStep[] = ['front', 'side', 'back'];
const NAMES = ['Front', 'Side', 'Back'];
/** The three short answers beside each question. */
export const ROWS: Record<'front' | 'side', readonly { id: CheckId; ask: string; words: readonly [string, string, string] }[]> = {
  front: [{ id: 'shoulders', ask: 'Which shoulder is higher?', words: ['Left', 'Level', 'Right'] }, { id: 'knees', ask: 'Bend a little. Which knee drifts in?', words: ['Left', 'Neither', 'Right'] }],
  side: [{ id: 'head', ask: 'With your back to a wall, where is your head?', words: ['On the wall', 'Just off it', 'Further off'] }],
};

export function V5() {
  const { s: state, act, from, still, top, bottom, short, big } = useRoom(), path = usePath<WalkStep>(WALK_FIRST[from]), { step, go } = path;
  const [care, setCare] = useState(false), [areas, setAreas] = useState(false), [pick, setPick] = useState<MoveId | null>(null), [plays, setPlays] = useState(0), [turned, setTurned] = useState(from !== 'check'), [last, setLast] = useState<CheckId | null>(null);
  const small = useSmall(state, act, () => go('saved')), focus = focusIn(state), picks = picksIn(state), at = Math.max(0, WALK.indexOf(step)), walking = WALK.includes(step), chosen = pick && picks.includes(pick) ? pick : null, later = !!state.before && step === 'back';
  const turnTo = (i: number) => { setTurned(true); setCare(false); setPick(null); setLast(null); go(WALK[Math.max(0, Math.min(2, i))]); };
  const showing = step === 'doing' ? small.move ?? picks[0] : step === 'back' ? chosen : null, week = weekOf(state.weeks);
  const camera: Camera = showing ? cameraFor(showing) : step === 'saved' ? { yaw: 0.5, y: 0.9, tall: 2.1 } : { yaw: TURNS[at] - (step === 'back' ? 0.001 : 0), y: step === 'back' && focus.id === 'back' ? 1.08 : 0.9, tall: step === 'back' && focus.id === 'back' ? 1.6 : 2.06 };
  const posture = step === 'back' ? { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } : step === 'front' && last === 'knees' ? postureOf(state.answers, 'knees') : postureOf(state.answers);

  return (
    <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID={`v5-${step}`}><Tint tone="mist">
      <View style={v.stage}>
        <Person scene={showing ? { move: showing, side: figureSide(focus) } : { posture }} camera={camera} look="mist" guide={step === 'front' ? 'level' : step === 'side' ? 'stack' : 'none'} play={step === 'doing' ? small.play : plays} stops={TURNS} onStop={(i) => { if (walking) turnTo(i); }} label={showing ? describeMove(showing) : describe(state.answers)} still={still} style={[s.over, { top: top + (short ? 8 : 26) }]} />
        <View style={[v.head, { paddingTop: top }]} pointerEvents="box-none">
          {step === 'doing' || step === 'saved' ? <Link testID="v5-back" icon="chevron-left" label="Back" onPress={() => (path.canBack ? path.back() : go('back'))} style={v.backLink} /> : <T as="label" soft>{state.before ? `Last time: ${TODAY_SHORT}` : turned ? ' ' : 'Drag to walk around'}</T>}
          {step === 'doing' ? <T as="label" soft>{Math.min(small.at + 1, picks.length)} of {picks.length}</T> : null}
        </View>
        {walking ? <><Round testID="v5-prev" icon="chevron-left" label={at ? `Turn to the ${NAMES[at - 1].toLowerCase()}` : 'Already at the front'} disabled={at === 0} onPress={() => turnTo(at - 1)} style={[v.arrow, v.arrowLeft]} /><Round testID="v5-next" icon="chevron-right" label={at < 2 ? `Turn to the ${NAMES[at + 1].toLowerCase()}` : 'Already at the back'} disabled={at === 2} onPress={() => turnTo(at + 1)} style={[v.arrow, v.arrowRight]} /></> : null}
      </View>
      <Page style={[v.panel, { paddingBottom: walking ? 6 : bottom }]}>
        <Arrive on={`${step}${care}${focus.id}`} from={path.way === 'back' ? 'left' : 'right'} style={v.gap}>
          {care ? <><Care /><Link testID="v5-care-close" label="Close" onPress={() => setCare(false)} /></> : step === 'front' || step === 'side' ? <>
            {ROWS[step].map((row) => { const c = checkOf(row.id), then = state.before && optionOf(row.id, state.before.answers); return <View key={row.id} style={v.row}><T as="strong">{row.ask}</T><View style={[v.three, big && v.stack]}>{c.options.map((o, i) => <Choice key={o.id} testID={`v5-${row.id}-${o.id}`} label={row.words[i]} chosen={state.answers[row.id] === o.id} onPress={() => { setLast(row.id); act({ type: 'answer', id: row.id, value: o.id }); }} style={v.third} />)}</View>{state.undo?.at === row.id ? <Undo at={row.id} /> : then ? <T as="note" soft>Last time: {then.found.toLowerCase()}</T> : null}</View>; })}
          </> : later ? <><T as="title" heading>Then and now</T><T>{changeLine(state)}</T>{compare(state).map((x) => <T key={x.id} as={x.same ? 'note' : 'strong'} soft={x.same}>{x.now}{x.same ? ', as before' : ''}</T>)}</>
          : step === 'back' ? <>
            <T as="title" heading>{focus.title}</T>{chosen ? <View><View style={s.between}><T as="strong" style={s.shrink}>{MOVES[chosen].dose}</T><Link testID="v5-swap" icon="repeat" label="Swap" onPress={() => { act({ type: 'swap', move: chosen }); setPick(null); }} /></View><T>{MOVES[chosen].cue}</T></View> : <T>{focus.why}</T>}
            <View style={s.wrap}>{picks.map((m) => <Choice key={m} testID={`v5-move-${m}`} label={MOVES[m].name} chosen={chosen === m} onPress={() => { setPick(chosen === m ? null : m); setPlays((n) => n + 1); }} />)}</View>
            <Undo at={['focus', ...picks]} />
            {areas ? <View style={s.wrap}>{(['hip', 'back', 'feet'] as FocusId[]).filter((f) => f !== focus.id).map((f) => <Choice key={f} testID={`v5-focus-${f}`} label={FOCUS_NAME[f]} onPress={() => { setPick(null); setAreas(false); act({ type: 'focus', id: f }); }} />)}</View> : null}</>
          : step === 'doing' ? <><Undo at="sore" /><View style={s.between}><T as="title" heading style={s.shrink}>{MOVES[showing!].name}</T><Link testID="v5-show" icon="play" label="Show again" onPress={small.show} /></View><T as="strong">{MOVES[showing!].dose}</T><T>{MOVES[showing!].cue} {MOVES[showing!].feel}</T></>
          : <><T as="title" heading>{state.place === 'snack' ? 'That is all three' : 'Added to Thursday’s warm-up'}</T><T>{state.sore.length ? HURTS : state.place === 'snack' ? `Walk around once more on ${week.day}.` : `${PLACES.warmup.line}. Walk around once more on ${week.day}.`}</T><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v5-weeks-${x.weeks}`} label={x.short} chosen={state.weeks === x.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at={['weeks', 'place']} /></>}
        </Arrive>
        <View style={s.fill} />
        {care ? null : step === 'back' && !later ? <><Main testID="v5-start" label={`Do them now, ${minutes(picks)} minutes`} onPress={() => { act({ type: 'place', place: 'snack' }); go('doing'); }} /><View style={s.between}><Link testID="v5-plan" label="Add to Thursday" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} /><Link testID="v5-areas" label="Another area" onPress={() => setAreas(!areas)} /><Link testID="v5-care" label="See someone?" hint={CARE.title} onPress={() => setCare(true)} end /></View></>
          : later ? <><Main testID="v5-keep" label="Keep the same three" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} /><Link testID="v5-care" label={CARE.title} onPress={() => setCare(true)} style={v.middle} /></>
          : step === 'doing' ? <><Main testID="v5-done" label="Done" onPress={small.done} /><View style={s.between}><Link testID="v5-skip" label="Skip this one" onPress={small.skip} /><Link testID="v5-hurts" label="This hurts" onPress={small.sore} end /></View></>
          : step === 'saved' ? <Main testID="v5-again" label="Walk around again now" onPress={() => { act({ type: 'again' }); go('front'); }} /> : null}
      </Page>
      {walking ? <Tint tone="paper"><View style={[v.bar, { marginBottom: bottom }]} accessibilityRole="tablist">{NAMES.map((name, i) => <Choice key={name} testID={`v5-view-${name.toLowerCase()}`} label={name} chosen={at === i} onPress={() => turnTo(i)} style={[v.third, at === i ? null : v.clear]} />)}</View></Tint> : null}
    </Tint></View>);
}
const v = StyleSheet.create({
  stage: { flex: 1, minHeight: 170 }, head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22, minHeight: 44 }, backLink: { marginLeft: -6 }, arrow: { position: 'absolute', top: '46%', backgroundColor: '#fcfbf7' }, arrowLeft: { left: 14 }, arrowRight: { right: 14 },
  panel: { paddingHorizontal: 22, paddingTop: 8, gap: 10 }, gap: { gap: 10 }, row: { gap: 6 }, three: { flexDirection: 'row', gap: 8 }, stack: { flexDirection: 'column' }, third: { flex: 1, paddingHorizontal: 8 }, middle: { alignSelf: 'center' },
  bar: { flexDirection: 'row', gap: 4, marginHorizontal: 22, marginTop: 6, padding: 4, borderRadius: 30, backgroundColor: '#fcfbf7' }, clear: { backgroundColor: 'transparent' },
});
