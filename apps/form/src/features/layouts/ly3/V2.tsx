// 2. Body map: one person in the middle, your left down one side and your right down the other. Everything can be tapped at
// once and nothing leads you through it. A tray below opens what a place on the body means; the map stays in sight.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { usePath, useSmall } from './flow';
import { CARE, changeLine, compare, describe, describeMove, figureSide, findings, focusIn, FOCUS_NAME, HURTS, minutes, mirrored, MOVES, picksIn, PLACES, postureOf, TODAY_SHORT, weekOf, WEEKS, type CheckId, type FocusId, type PlaceId, type Side } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { VIEW, type Points } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, T, Tint, TONES, Undo, useRoom, useTone } from './ui';
import { cameraFor } from './V1';

export type MapStep = 'check' | 'why' | 'small' | 'doing' | 'saved' | 'again';
export const MAP_FIRST: Record<string, MapStep> = { check: 'check', noticed: 'check', why: 'why', small: 'small', doing: 'doing', saved: 'saved', again: 'again' };
/** What can stand out at each height of the body. The words are short because the place says the rest. */
export const SPOTS: readonly { id: CheckId; joint: string; word: string; place: string }[] = [
  { id: 'shoulders', joint: 'shoulder', word: 'Higher', place: 'shoulder' }, { id: 'knees', joint: 'knee', word: 'Drifts in', place: 'knee' }, { id: 'weight', joint: 'foot', word: 'More weight', place: 'foot' },
];

export function V2() {
  const { s: state, act, from, still, top, bottom, short, w, big: large } = useRoom(), [lost, setLost] = useState(false), big = large || lost, path = usePath<MapStep>(MAP_FIRST[from]), { step, go } = path;
  const [points, setPoints] = useState<Points | null>(null), [care, setCare] = useState(false), [pick, setPick] = useState<MoveId | null>(null), [plays, setPlays] = useState(0), [side, setSide] = useState(false);
  const small = useSmall(state, act, () => go('saved')), focus = focusIn(state), picks = picksIn(state), seen = findings(state.answers), week = weekOf(state.weeks);
  const posture = postureOf(state.answers), showing = step === 'doing' ? small.move : step === 'small' ? pick : null, marked = step === 'why' || step === 'small', head = state.answers.head;
  const y = (joint: string) => (points ? (points[`${joint}L`].y + points[`${joint}R`].y) / 2 : null);
  const tap = (id: CheckId, value: Side) => { setSide(false); act({ type: 'answer', id, value: state.answers[id] === value ? null : value }); };
  const camera = showing ? cameraFor(showing) : marked ? (focus.id === 'hip' ? { ...VIEW.back, yaw: Math.PI + 0.5 } : focus.id === 'back' ? { ...VIEW.back, y: 1.05, tall: 1.5 } : { ...VIEW.back, y: 0.7, tall: 1.5 }) : side ? VIEW.side : VIEW.front;
  const map = step === 'check' && !big, tray = step === 'check' && !big ? (short ? 176 : 204) : undefined;

  return (
    <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID={`v2-${step}`}><Tint tone="mist">
      <View style={[v.stage, large && v.stageLarge]}>
        {step === 'again' ? <View style={[s.over, v.pair]}>{[state.before!.answers, state.answers].map((a, i) => <View key={i} style={s.fill}><Person scene={{ posture: mirrored(postureOf(a)) }} camera={{ ...VIEW.front, tall: 2.3, y: 0.98 }} look="mist" guide="level" label={describe(a)} still={still} style={s.fill} /><T as="strong" center style={v.under}>{i ? 'Today' : TODAY_SHORT}</T></View>)}</View>
          : <Person scene={showing ? { move: showing, side: figureSide(focus), at: step === 'small' ? 1 : 0 } : { posture: marked ? { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } : side ? posture : mirrored(posture) }}
            camera={{ ...camera, tall: camera.tall * (step === 'check' ? 1.21 : 1.12), y: camera.y + (step === 'check' ? 0.13 : 0.05) }} look="mist" guide={step === 'check' ? (side ? 'stack' : 'level') : 'none'} line="#0b6957aa" play={step === 'doing' ? small.play : plays} label={showing ? describeMove(showing) : describe(state.answers)} still={still} onPoints={side || step !== 'check' ? undefined : setPoints} onMissing={() => setLost(true)} style={[s.over, large && step === 'check' && { top: top + 48 }]} />}
        <View style={[v.head, { paddingTop: top }]} pointerEvents="box-none">
          {step !== 'check' ? <Link testID="v2-back" icon="chevron-left" label={step === 'why' || step === 'saved' ? 'Map' : 'Back'} onPress={() => { setPick(null); if (path.canBack) path.back(); else go('check'); }} style={v.back} /> : <T as="small" heading>What do you notice?</T>}
        </View>
        {map ? <Arrive on={step} from="fade" style={s.over}><View style={s.fill} pointerEvents="box-none">
          <View style={[v.sides, { top: top + 42 }]} pointerEvents="none"><T as="strong">Your left</T><T as="strong">Your right</T></View>
          {points ? SPOTS.map((spot) => (['left', 'right'] as Side[]).map((sd) => <Spot key={`${spot.id}${sd}`} id={`v2-${spot.id}-${sd}`} side={sd} word={spot.word} label={`${sd === 'left' ? 'Left' : 'Right'} ${spot.place}: ${spot.word.toLowerCase()}`} on={state.answers[spot.id] === sd} y={y(spot.joint)!} w={w} />)) : null}
          {points ? <View style={[v.crown, { top: top + 38 }]} pointerEvents="box-none"><HeadSpot value={head} onTap={() => { const next = !head || head === 'over' ? 'little' : head === 'little' ? 'more' : null; setSide(!!next); act({ type: 'answer', id: 'head', value: next }); }} /></View> : null}
        </View></Arrive> : null}
      </View>

      <Tint tone="paper"><View style={[v.tray, tray ? { minHeight: tray } : v.trayOpen, { backgroundColor: TONES.paper.bg }]}><Page style={[v.trayIn, { paddingBottom: bottom }]}>
        <Arrive on={`${step}${care}${pick}${step === 'doing' ? small.move : ''}${focus.id}`} style={v.gap}>
          {care ? <><Care /><Link testID="v2-care-close" label="Close" onPress={() => setCare(false)} /></> : step === 'check' ? <>
            {big ? <View style={v.gap}>{SPOTS.map((spot) => <View key={spot.id} style={v.gap}><T as="strong">{spot.word}</T><View style={s.wrap}>{(['left', 'right'] as Side[]).map((sd) => <Choice key={sd} testID={`v2-${spot.id}-${sd}`} label={`${sd === 'left' ? 'Left' : 'Right'} ${spot.place}`} chosen={state.answers[spot.id] === sd} onPress={() => tap(spot.id, sd)} />)}</View></View>)}<Choice testID="v2-head" label="Head forward" chosen={!!head && head !== 'over'} onPress={() => act({ type: 'answer', id: 'head', value: head ? null : 'little' })} /></View> : null}
            {state.undo ? <Undo /> : <T>{seen.length ? seen.length === 1 ? 'One thing noticed. Tap it again to take it back.' : `${['', '', 'Two', 'Three', 'Four'][seen.length]} things noticed. Tap one again to take it back.` : 'Face a mirror, bend your knees a little, and tap what you see. Nothing is an answer too.'}</T>}
          </> : step === 'why' ? <><T as="small" heading>{focus.title}</T><T>{focus.why}</T><T as="note" soft>{focus.because}</T><Undo at="focus" /><View style={[s.wrap, s.spread]}>{(['hip', 'back', 'feet'] as FocusId[]).filter((f) => f !== focus.id).map((f) => <Link key={f} testID={`v2-focus-${f}`} label={FOCUS_NAME[f]} onPress={() => act({ type: 'focus', id: f })} />)}</View></>
          : step === 'small' ? <><View style={s.between}><T as="small" heading style={s.shrink}>Three for this spot</T><T as="label" soft>{minutes(picks)} minutes</T></View>
            {picks.map((m) => <Pressable key={m} testID={`v2-move-${m}`} accessibilityRole="button" accessibilityState={{ expanded: pick === m }} onPress={() => { setPick(pick === m ? null : m); setPlays((n) => n + 1); }} style={[v.move, pick === m && { backgroundColor: TONES.mist.bg }]}>
              <View style={s.between}><T as="strong" style={s.shrink}>{MOVES[m].name}</T><T as="note" soft>{MOVES[m].short}</T></View>{pick === m ? <><T>{MOVES[m].cue}</T><Link testID="v2-swap" icon="repeat" label="Swap for another" onPress={() => { act({ type: 'swap', move: m }); setPick(null); }} /></> : null}</Pressable>)}
            <Undo at={[...picks]} /></>
          : step === 'doing' ? <><Undo at="sore" /><View style={s.between}><T as="small" heading style={s.shrink}>{MOVES[small.move ?? picks[0]].name}</T><Link testID="v2-show" icon="play" label="Show again" onPress={small.show} /></View><T as="strong">{MOVES[small.move ?? picks[0]].dose}</T><T>{MOVES[small.move ?? picks[0]].cue}</T></>
          : step === 'saved' ? <><T as="title" heading>{state.place === 'snack' ? 'Done for today' : `Added: ${PLACES[state.place ?? 'warmup'].name.toLowerCase().replace('thursday', 'Thursday')}`}</T><T>{state.sore.length ? HURTS : `The same map will ask you again on ${week.day}.`}</T><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v2-weeks-${x.weeks}`} label={x.short} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at={['weeks', 'place']} /></>
          : <><T as="small" heading>{changeLine(state)}</T>{compare(state).filter((x) => !x.same).map((x) => <T key={x.id}>{x.now}</T>)}</>}
        </Arrive>
        <View style={s.fill} />
        {care ? null : step === 'check' ? <Main testID="v2-next" label="What it can mean" onPress={() => { setSide(false); go(state.before ? 'again' : 'why'); }} /> : step === 'why' ? <Main testID="v2-next" label="Small exercises for this" onPress={() => go('small')} />
          : step === 'small' ? <View style={v.gap}><Main testID="v2-start" label="Do them now" onPress={() => { act({ type: 'place', place: 'snack' }); go('doing'); }} /><View style={[s.wrap, s.spread]}>{(['warmup', 'kettle'] as PlaceId[]).map((p) => <Link key={p} testID={`v2-place-${p}`} label={PLACES[p].name} onPress={() => { act({ type: 'place', place: p }); go('saved'); }} />)}</View></View>
          : step === 'doing' ? <View><Main testID="v2-done" label="Done" onPress={small.done} /><View style={s.links}><Link testID="v2-skip" label="Skip this one" onPress={small.skip} /><Link testID="v2-hurts" label="This hurts" onPress={small.sore} end /></View></View>
          : step === 'saved' ? <Main testID="v2-again" label="Check again now" onPress={() => { act({ type: 'again' }); go('check'); }} /> : <Main testID="v2-keep" label="Keep the same three" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} />}
        {care || step === 'doing' || step === 'small' ? null : <Link testID="v2-care" label={CARE.title} onPress={() => setCare(true)} style={v.middle} />}
      </Page></View></Tint>
    </Tint></View>);

  function Spot({ id, side: sd, word, label, on, y: at, w: wide }: { id: string; side: Side; word: string; label: string; on: boolean; y: number; w: number }) {
    const spot = SPOTS.find((x) => id.includes(x.id))!, edge = sd === 'left' ? { left: 14 } : { right: 14 };
    return <Choice testID={id} label={label} chosen={on} onPress={() => tap(spot.id, sd)} style={[v.spot, edge, { top: at - 24, maxWidth: wide * 0.32 }]}><T as="label" color={on ? TONES.mist.onMain : TONES.mist.ink} center>{word}</T></Choice>;
  }
}
function HeadSpot({ value, onTap }: { value?: string; onTap: () => void }) {
  const tone = useTone(), on = !!value && value !== 'over';
  return <Choice testID="v2-head" label={`Head: ${value === 'more' ? 'further forward' : on ? 'a little forward' : 'forward'}`} chosen={on} onPress={onTap}><T as="label" color={on ? tone.onMain : tone.ink} center>{value === 'more' ? 'Head far forward' : 'Head forward'}</T></Choice>;
}

const v = StyleSheet.create({
  stage: { flex: 1, minHeight: 150 }, stageLarge: { minHeight: 240 }, head: { paddingHorizontal: 20, minHeight: 44 }, back: { marginLeft: -6 }, sides: { position: 'absolute', left: 22, right: 22, minHeight: 40, alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, spot: { position: 'absolute', minHeight: 48, paddingHorizontal: 14, paddingVertical: 8 },
  pair: { flexDirection: 'row' }, crown: { position: 'absolute', left: 0, right: 0, alignItems: 'center' }, under: { paddingBottom: 10 }, tray: { borderTopLeftRadius: 28, borderTopRightRadius: 28 }, trayOpen: { maxHeight: '64%' }, trayIn: { padding: 22, paddingTop: 20, gap: 10 }, gap: { gap: 8 }, move: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 12, marginHorizontal: -14, minHeight: 48 }, middle: { alignSelf: 'center' },
});
