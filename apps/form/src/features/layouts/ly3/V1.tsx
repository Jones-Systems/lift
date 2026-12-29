// 1. Who stands like you: three people side by side fill the screen, and you tap the one like you. The same line-up then
// shows the three small exercises, and later you beside yourself.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLater, usePath, useSmall } from './flow';
import { answered, CARE, changeLine, CHECKS, COMMON, describe, describeMove, figureSide, findings, focusIn, FOCUS_NAME, HURTS, minutes, mirrored, MOVES, optionOf, picksIn, PLACES, postureOf, TODAY_SHORT, UNSURE, weekOf, WEEKS, type CheckId, type FocusId } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { VIEW, type Camera } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, Soft, T, Tint, TONES, Undo, useRoom } from './ui';

type Step = CheckId | 'you' | 'why' | 'small' | 'doing' | 'saved' | 'again';
const FIRST: Record<string, Step> = { check: 'shoulders', noticed: 'you', why: 'why', small: 'small', doing: 'doing', saved: 'saved', again: 'again' };
const CAMERA: Record<CheckId, Camera> = { shoulders: { yaw: 0, y: 0.98, tall: 2.0 }, weight: { yaw: 0, y: 0.92, tall: 2.12 }, knees: { yaw: 0, y: 0.84, tall: 2.0 }, head: { yaw: -Math.PI / 2, y: 0.98, tall: 1.98 } };

export function V1() {
  const room = useRoom(), { s: state, act, still, top, bottom, short, big } = room, path = usePath<Step>(FIRST[room.from]), { step, go } = path, check = CHECKS.find((c) => c.id === step);
  const [care, setCare] = useState(false), [areas, setAreas] = useState(false), [look, setLook] = useState<MoveId | null>(null), [plays, setPlays] = useState(0);
  const small = useSmall(state, act, () => go('saved')), focus = focusIn(state), picks = picksIn(state), seen = findings(state.answers), week = weekOf(state.weeks);
  const at = CHECKS.findIndex((c) => c.id === step), pad = { paddingHorizontal: 22 }, foot = { paddingBottom: bottom }, open = look && picks.includes(look) ? look : picks[0];
  const { later, stop } = useLater(still), back = () => { stop(); path.back(); };
  const answer = (value: string) => { if (!check) return; act({ type: 'answer', id: check.id, value }); const next = CHECKS.slice(at + 1).find((c) => !state.answers[c.id] || state.before); later(() => go(next ? next.id : state.before ? 'again' : 'you')); };
  const head = (title: string, line?: string) => (
    <View style={[pad, { paddingTop: top }]}>
      <View style={s.between}>{path.canBack ? <Link testID="v1-back" icon="chevron-left" label="Back" onPress={back} style={v.back} /> : <View style={s.link} />}{check ? <T as="label" soft>{check.name}, {at + 1} of {CHECKS.length}</T> : null}</View>
      <Arrive on={title}><T as="title" heading>{title}</T>{line ? <T style={v.line}>{line}</T> : null}</Arrive>
    </View>);

  if (check) return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID="v1-check">
      {head(state.before ? 'And today?' : 'Who stands like you?', check.how)}
      <View style={[v.stage, short && v.stageShort, v.stageAll]} accessibilityRole="radiogroup" accessibilityLabel={check.ask}>
        {check.options.map((o) => { const chosen = state.answers[check.id] === o.id, p = postureOf({ [check.id]: o.id }, check.id), last = state.before && optionOf(check.id, state.before.answers)?.id === o.id; return (
          <Tint key={o.id} tone={chosen ? 'sage' : 'mist'}><Pressable testID={`v1-${check.id}-${o.id}`} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: chosen }} onPress={() => answer(o.id)} style={[v.one, { backgroundColor: chosen ? TONES.sage.bg : TONES.mist.bg }]}>
            <View style={s.fill} pointerEvents="none"><Person scene={{ posture: check.view === 'front' ? mirrored(p) : p }} camera={{ ...CAMERA[check.id], tall: CAMERA[check.id].tall * (short ? 1.04 : 1.2) }} look={chosen ? 'sage' : 'mist'} guide={check.id === 'shoulders' ? 'level' : check.id === 'head' ? 'stack' : 'none'} line={chosen ? '#0b6957' : '#0b695799'} label={o.label} still={still} style={s.fill} /></View>
            <View style={v.name}><T as="label" center>{o.label}</T>{last ? <T as="note" soft center>Last time</T> : null}</View>
          </Pressable></Tint>); })}
      </View>
      <View style={[pad, v.below, foot]}>{state.undo ? <Undo /> : <Link testID="v1-unsure" label="I can’t tell" onPress={() => answer(UNSURE)} style={v.middle} />}</View>
    </View>);

  if (step === 'small') return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID="v1-small">
      {head('Three small ones', `About ${minutes(picks)} minutes, no equipment.`)}
      <Tint tone="mist"><View style={[v.stage, short && v.stageShort, v.stageAll]}>
        {picks.map((m) => { const on = m === open; return (
          <Pressable key={m} testID={`v1-move-${m}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${MOVES[m].name}, ${MOVES[m].dose}`} onPress={() => { setLook(m); setPlays((n) => n + 1); }} style={[v.one, { backgroundColor: on ? TONES.paper.bg : TONES.mist.bg }]}>
            <View style={s.fill} pointerEvents="none"><Person scene={{ move: m, side: figureSide(focus), at: 1 }} camera={cameraFor(m)} look={on ? 'paper' : 'mist'} play={on ? plays : 0} label={describeMove(m)} still={still} style={s.fill} /></View>
            <View style={v.name}><T as="label" center>{MOVES[m].name}</T></View>
          </Pressable>); })}
      </View></Tint>
      <Page fit style={[pad, v.panel, foot]}>
        <Arrive on={open}><View style={s.between}><T as="strong" style={s.shrink}>{MOVES[open].dose}</T><Link testID="v1-swap" icon="repeat" label="Swap" onPress={() => { act({ type: 'swap', move: open }); setLook(null); }} /></View><T>{MOVES[open].cue}</T></Arrive>
        <Undo at={[...picks]} /><View style={s.fill} />
        <Main testID="v1-start" label={`Do them now, ${minutes(picks)} minutes`} onPress={() => { act({ type: 'place', place: 'snack' }); go('doing'); }} />
        <Soft testID="v1-plan" label="Add to Thursday’s warm-up" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} />
      </Page>
    </View>);

  if (step === 'doing') { const m = small.move ?? picks[0]; return (
    <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID="v1-doing"><Tint tone="mist">
      <View style={[pad, s.between, { paddingTop: top }]}><Link testID="v1-back" icon="chevron-left" label="Back" onPress={back} style={v.back} /><T as="label" soft>{Math.min(small.at + 1, picks.length)} of {picks.length}</T></View>
      <View style={v.solo}><Person scene={{ move: m, side: figureSide(focus) }} camera={{ ...cameraFor(m), tall: m === 'chin-back' || m === 'blades' ? 1.05 : 2.02 }} look="mist" play={small.play} label={describeMove(m)} still={still} style={s.fill} /></View>
      <Tint tone="paper"><Page fit style={[pad, v.panel, foot, { backgroundColor: TONES.paper.bg }]}>
        <Undo at="sore" /><Arrive on={m} from="right"><View style={s.between}><T as="small" heading style={s.shrink}>{MOVES[m].name}</T><Link testID="v1-show" icon="play" label="Show again" onPress={small.show} /></View><T as="strong">{MOVES[m].dose}</T><T>{MOVES[m].cue} {MOVES[m].feel}</T></Arrive>
        <View style={s.fill} /><Main testID="v1-done" label={small.left.length > 1 ? `Done, next is ${MOVES[small.left[1]].name.toLowerCase()}` : 'Done'} onPress={small.done} />
        <View style={s.links}><Link testID="v1-skip" label="Skip this one" onPress={small.skip} /><Link testID="v1-hurts" label="This hurts" onPress={small.sore} end /></View>
      </Page></Tint></Tint>
    </View>); }

  const two = step === 'again', title = two ? 'You, then and now' : step === 'you' ? 'How you stand today' : step === 'why' ? focus.title : state.place === 'warmup' ? 'Added to Thursday' : state.place === 'kettle' ? 'While the kettle boils' : `${state.done.length || picks.length} small ones done`;
  return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID={`v1-${step}`}>
      {head(title, step === 'you' ? (short ? undefined : COMMON) : two ? changeLine(state) : undefined)}
      <View style={[v.stage, short && v.stageShort, v.stageAll, v.stageOne, two && v.pair]}>
        {(two ? [state.before!.answers, state.answers] : [state.answers]).map((a, i) => (
          <View key={i} style={s.fill}><Person scene={step === 'why' ? { posture: { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } } : { posture: mirrored(postureOf(a)) }} camera={step === 'why' ? focus.id === 'hip' ? VIEW.hips : focus.id === 'back' ? VIEW.upperBack : { ...VIEW.legs, yaw: Math.PI - 0.5 } : VIEW.front} look="mist" guide={step === 'why' ? 'none' : 'level'} label={describe(a)} still={still} style={s.fill} />
            {two ? <View style={v.name}><T as="strong" center>{i ? 'Today' : TODAY_SHORT}</T></View> : null}</View>))}
      </View>
      <Page fit style={[pad, v.panel, foot]}><Arrive on={`${step}${focus.id}${care}`} style={v.gap}>
        {care ? <><Care /><Link testID="v1-care-close" label="Close" onPress={() => setCare(false)} /></> : step === 'you' ? <>
          {seen.length ? seen.map((f) => <View key={f.id} style={s.between}><T style={s.shrink}>{f.option.found}</T>{big ? null : <Link testID={`v1-change-${f.id}`} label="Change" onPress={() => go(f.id)} />}</View>) : <T>Nothing stood out. That is a good answer too.</T>}
        </> : step === 'why' ? <>
          <T>{focus.why}</T><T as="note" soft>{focus.because}</T><Undo at="focus" />
          {areas ? <View style={s.wrap}>{(['hip', 'back', 'feet'] as FocusId[]).map((f) => <Choice key={f} testID={`v1-focus-${f}`} label={FOCUS_NAME[f]} chosen={focus.id === f} onPress={() => { act({ type: 'focus', id: f }); setAreas(false); }} />)}</View> : <Link testID="v1-areas" label="Choose another area" onPress={() => setAreas(true)} />}
        </> : step === 'saved' ? <>
          <T>{state.place === 'snack' ? state.sore.length ? HURTS : 'That was enough for today. Do them again whenever you like.' : `${picks.map((m) => MOVES[m].name).join(', ')}. ${PLACES[state.place ?? 'warmup'].line}.`}</T>
          <T as="strong">Look again {week.day}</T><View style={s.wrap}>{WEEKS.map((w) => <Choice key={w.weeks} testID={`v1-weeks-${w.weeks}`} label={`${w.weeks} weeks`} chosen={state.weeks === w.weeks} onPress={() => act({ type: 'weeks', weeks: w.weeks })} />)}</View><Undo at={['weeks', 'place']} />
        </> : <>{CHECKS.map((c) => { const a = optionOf(c.id, state.before!.answers), b = optionOf(c.id, state.answers); return a && b ? <T key={c.id} as={a.id === b.id ? 'body' : 'strong'} soft={a.id === b.id}>{a.id === b.id ? `${b.found}, as before` : b.found}</T> : null; })}</>}
      </Arrive>
        <View style={s.fill} />
        {step === 'you' ? <Main testID="v1-next" label="What could help" disabled={!answered(state.answers)} onPress={() => { setCare(false); go('why'); }} /> : step === 'why' ? <Main testID="v1-next" label="Show me three small exercises" onPress={() => { setCare(false); go('small'); }} /> : step === 'saved' ? <Soft testID="v1-again" label="Check again now" onPress={() => { act({ type: 'again' }); go('shoulders'); }} /> : <Main testID="v1-keep" label="Keep going for three weeks" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} />}
        {care ? null : <Link testID="v1-care" label={CARE.title} onPress={() => setCare(true)} style={v.middle} />}
      </Page>
    </View>);
}
export const cameraFor = (m: MoveId): Camera => (m === 'chin-back' ? { yaw: -Math.PI / 2, y: 1.2, tall: 1.5 } : m === 'blades' ? { yaw: Math.PI, y: 1.15, tall: 1.6 } : m === 'heel-raise' ? { yaw: Math.PI - 0.7, y: 0.9, tall: 2.05 } : m === 'small-bend' ? { yaw: 0.35, y: 0.9, tall: 2.05 } : m === 'side-leg' ? { yaw: Math.PI, y: 0.92, tall: 2.3, x: 0.04 } : { yaw: 0.5, y: 0.92, tall: 2.1 });

const v = StyleSheet.create({
  back: { marginLeft: -6 }, line: { marginTop: 4, minHeight: 25 }, stage: { flexDirection: 'row', height: '56%', marginTop: 10 }, stageAll: { flex: 1, height: undefined, minHeight: 190 }, stageShort: { height: '50%', marginTop: 4 }, stageOne: { backgroundColor: TONES.mist.bg }, pair: { gap: 2 },
  one: { flex: 1 }, solo: { flex: 1, minHeight: 200 }, name: { minHeight: 56, paddingHorizontal: 6, paddingBottom: 10, justifyContent: 'center' }, below: { minHeight: 96, paddingTop: 14 }, middle: { alignSelf: 'center' }, panel: { paddingTop: 12, gap: 10 }, gap: { gap: 8 },
});
