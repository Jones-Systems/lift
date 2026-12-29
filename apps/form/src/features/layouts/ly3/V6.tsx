// 6. Prop it up: you stand at a mirror with free hands and the phone leans on a shelf. New here: words and a count you can
// read from across the room lead you through four looks and later through the small exercises. Nothing asks for a tap
// while you stand; a tap anywhere pauses, and you answer once you are back.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { usePath } from './flow';
import { CARE, changeLine, checkOf, compare, describe, describeMove, figureSide, focusIn, HURTS, minutes, mirrored, MOVES, optionOf, other, picksIn, PLACES, postureOf, UNSURE, weekOf, WEEKS, type CheckId, type Focus, type Side } from './model';
import { Person } from './person/Person';
import type { MoveId, Scene } from './person/poses';
import { VIEW, type Camera, type Guide } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, T, Tint, TONES, Undo, useRoom, useType } from './ui';
import { cameraFor } from './V1';

type Step = 'set' | 'look' | 'tell' | 'why' | 'follow' | 'saved' | 'again';
const FIRST: Record<string, Step> = { check: 'set', noticed: 'tell', why: 'why', small: 'why', doing: 'follow', saved: 'saved', again: 'again' };
/** One thing at a time: a few huge words, a line to go with them, and a count. */
type Beat = { id: string; big: string; say: string; count: number; every: number; down?: boolean; unit: string; scene: Scene; camera: Camera; guide?: Guide; move?: MoveId };

const LOOKS: readonly Beat[] = [
  { id: 'back', big: 'Step back', say: 'Two big steps. Face your mirror.', count: 6, every: 1000, down: true, unit: 'seconds', scene: { posture: {} }, camera: VIEW.front },
  { id: 'shoulders', big: 'Shoulders', say: 'Is one higher?', count: 8, every: 1000, down: true, unit: 'seconds to look', scene: { posture: {} }, camera: { yaw: 0, y: 1.28, tall: 1.16 }, guide: 'level' },
  { id: 'weight', big: 'Both feet', say: 'Which one carries more?', count: 8, every: 1000, down: true, unit: 'seconds to feel', scene: { posture: {} }, camera: VIEW.front },
  { id: 'knees', big: 'Bend a little', say: 'Does a knee drift in?', count: 8, every: 1000, down: true, unit: 'seconds to look', scene: { posture: { bend: 0.8 } }, camera: VIEW.front, guide: 'level' },
  { id: 'head', big: 'Lean on a wall', say: 'Does your head rest on it easily?', count: 10, every: 1000, down: true, unit: 'seconds to feel', scene: { posture: {} }, camera: { yaw: Math.PI / 2, y: 1.26, tall: 1.2 }, guide: 'stack' },
];
const WORDS: Record<CheckId, readonly [string, string, string]> = { shoulders: ['Left', 'Level', 'Right'], weight: ['Left', 'Even', 'Right'], knees: ['Left', 'Neither', 'Right'], head: ['Easily', 'Nearly', 'Not yet'] };
const ASK: Record<CheckId, string> = { shoulders: 'Which shoulder was higher?', weight: 'Which foot carried more?', knees: 'Which knee drifted in?', head: 'Did your head rest on the wall?' };

/** The small exercises as beats: your quieter side first, a pause to change, then the other side. */
function followed(picks: readonly MoveId[], focus: Focus): Beat[] {
  const weak: Side = focus.side ?? 'right';
  return picks.flatMap((m, i) => {
    const seen = (side: Side): Camera => m === 'one-leg' ? { yaw: Math.PI - 0.4, y: 0.92, tall: 2.1 } : { ...cameraFor(m), x: side === 'left' ? -0.03 : 0.03 };
    const one = (side: Side): Beat => ({ id: `${m}-${side}`, move: m, big: m === 'side-leg' ? `Lift your ${other(side)} leg` : m === 'one-leg' ? `Stand on your ${side} leg` : MOVES[m].name, say: m === 'side-leg' ? 'Hips stay level' : m === 'one-leg' ? 'A counter is close by' : 'Slowly', count: m === 'one-leg' ? 20 : 8, every: m === 'one-leg' ? 1000 : 3000, unit: m === 'one-leg' ? 'of 20 seconds' : 'of 8', scene: { move: m, side: side === 'left' ? 'L' : 'R' }, camera: seen(side) });
    const ready: Beat = { id: `${m}-ready`, move: m, big: i ? 'Next' : 'Get ready', say: MOVES[m].name, count: 5, every: 1000, down: true, unit: 'seconds', scene: { posture: {} }, camera: { ...seen(weak), tall: 2.1, y: 0.92 } };
    return MOVES[m].sided ? [ready, one(weak), one(other(weak))] : [ready, one(weak)];
  });
}
const voice = () => (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

export function V6() {
  const { s: state, act, from, still, top, bottom, short, big } = useRoom(), path = usePath<Step>(FIRST[from]), { step, go } = path, [aloud, setAloud] = useState(false), [care, setCare] = useState(false);
  const focus = focusIn(state), picks = picksIn(state), week = weekOf(state.weeks), foot = { paddingBottom: bottom };
  if (step === 'look') return <Beats key="look" beats={LOOKS} aloud={aloud} onEnd={() => go('tell')} onLeave={() => go('tell')} leave="I’m back, let me answer" />;
  if (step === 'follow') return <Follow aloud={aloud} onEnd={() => go('saved')} />;
  const page = step === 'set' ? <>
      <T as="big" heading>Prop your phone up and step back</T><T as="read">Four short looks, hands free. You can read every word from across the room.</T>
    </> : step === 'why' ? <><T as="title" heading>{focus.title}</T><T>{focus.why}</T>
      <View>{picks.map((m) => <View key={m} style={s.between}><T as="strong" style={s.shrink}>{MOVES[m].name}</T><Link testID={`v6-swap-${m}`} label="Swap" hint={`Swap ${MOVES[m].name.toLowerCase()} for another`} onPress={() => act({ type: 'swap', move: m })} end /></View>)}</View><Undo at={[...picks]} /></>
    : step === 'saved' ? <><T as="big" heading>{state.place === 'snack' ? 'That’s enough for today' : 'Ready for Thursday'}</T><T as="read">{state.sore.length ? HURTS : `${state.place === 'snack' ? '' : `${PLACES.warmup.line}. `}Prop your phone up again on ${week.day}.`}</T><View style={s.wrap}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v6-weeks-${x.weeks}`} label={x.short} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} />)}</View><Undo at={['weeks', 'place']} /></>
    : <><T as="title" heading>Three weeks later</T><T as="read">{changeLine(state)}</T>{compare(state).filter((x) => !x.same).map((x) => <T key={x.id} as="strong">{x.now}</T>)}</>;

  if (step === 'tell') return (
    <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} testID="v6-tell"><Page style={[v.page, { paddingTop: top }, foot]}>
      <View style={[v.answers, short && v.answersShort]}><T as={short ? 'title' : 'big'} heading style={s.fill}>What did you see?</T>{big ? null : <View style={[v.me, short && v.meShort]}><Person scene={{ posture: mirrored(postureOf(state.answers)) }} camera={VIEW.front} look="paper" label={describe(state.answers)} still={still} style={s.fill} /></View>}</View>
      <View style={v.asks}>{(['shoulders', 'weight', 'knees', 'head'] as CheckId[]).map((id) => { const then = state.before && optionOf(id, state.before.answers); return <View key={id} style={v.row}><T as="strong">{ASK[id]}{then ? <T as="note" soft>  Last time: {WORDS[id][checkOf(id).options.findIndex((o) => o.id === then.id)].toLowerCase()}</T> : null}</T><View style={[v.three, big && v.stack]}>{checkOf(id).options.map((o, i) => <Choice key={o.id} testID={`v6-${id}-${o.id}`} label={WORDS[id][i]} chosen={state.answers[id] === o.id} onPress={() => act({ type: 'answer', id, value: o.id })} style={v.third} />)}</View></View>; })}</View>
      {state.undo ? <Undo /> : <View style={v.kept} />}
      <Main testID="v6-next" label="What it can mean" onPress={() => { for (const id of ['shoulders', 'weight', 'knees', 'head'] as CheckId[]) if (!state.answers[id]) act({ type: 'answer', id, value: UNSURE }); go(state.before ? 'again' : 'why'); }} />
      <Link testID="v6-relook" label="Look once more" onPress={() => go('look')} style={v.middle} />
    </Page></View>);

  return (
    <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID={`v6-${step}`}><Tint tone="mist">
      {care ? <View style={{ height: top + 20 }} /> : <View style={[v.picture, { paddingTop: top }]}><Person scene={{ posture: step === 'why' ? { marks: focus.marks, markSide: focus.side ? figureSide(focus) : null } : step === 'again' ? mirrored(postureOf(state.answers)) : {} }} camera={step === 'why' ? focus.id === 'back' ? { ...VIEW.upperBack, tall: 1.1 } : focus.id === 'feet' ? { yaw: Math.PI - 0.5, y: 0.5, tall: 1.2 } : { yaw: Math.PI + 0.6, y: 0.92, tall: 2.06 } : VIEW.front} look="mist" guide={step === 'again' ? 'level' : 'none'} label={describe(state.answers)} still={still} style={s.fill} /></View>}
      <Page fit style={[v.page, foot]}><Arrive on={`${step}${care}`} style={v.gap}>{care ? <><Care /><Link testID="v6-care-close" label="Close" onPress={() => setCare(false)} /></> : page}</Arrive>
        {care ? null : step === 'set' ? <>
          {voice() ? <Choice testID="v6-aloud" label={aloud ? 'It will read aloud' : 'Read it aloud too'} chosen={aloud} onPress={() => setAloud(!aloud)} style={v.aloud} /> : null}
          <Main testID="v6-start" label="Start" hint="Six seconds to step back" onPress={() => go('look')} /><View style={s.links}><Link testID="v6-hold" label="I’ll hold my phone" onPress={() => go('tell')} /><Link testID="v6-care" label="See someone?" hint={CARE.title} onPress={() => setCare(true)} end /></View></>
          : step === 'why' ? <><Main testID="v6-follow" label={`Follow along, ${minutes(picks)} minutes`} onPress={() => { act({ type: 'place', place: 'snack' }); go('follow'); }} /><View style={s.links}><Link testID="v6-plan" label="Add to Thursday" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} /><Link testID="v6-care" label="See someone?" hint={CARE.title} onPress={() => setCare(true)} end /></View></>
          : step === 'saved' ? <Main testID="v6-again" label="Look again now" onPress={() => { act({ type: 'again' }); go('set'); }} /> : <Main testID="v6-keep" label="Keep the same three" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} />}
      </Page>
    </Tint></View>);
}

/** The exercises keep the order they started with, so leaving one out never changes what comes next. */
function Follow({ aloud, onEnd }: { aloud: boolean; onEnd: () => void }) {
  const { s: state, act } = useRoom(), [first] = useState(state), beats = useMemo(() => followed(picksIn(first), focusIn(first)), [first]);
  return <Beats beats={beats} aloud={aloud} onEnd={onEnd} onLeave={onEnd} leave="Stop here" onMove={(m) => act({ type: 'done', move: m })} onSore={(m) => act({ type: 'sore', move: m })} />;
}

function Beats({ beats, aloud, onEnd, onLeave, leave, onMove, onSore }: { beats: readonly Beat[]; aloud: boolean; onEnd: () => void; onLeave: () => void; leave: string; onMove?: (m: MoveId) => void; onSore?: (m: MoveId) => void }) {
  const { act, still, top, bottom, short, w } = useRoom(), [at, setAt] = useState(0), [n, setN] = useState(0), [paused, setPaused] = useState(false), [hurt, setHurt] = useState<{ back: number; move: MoveId } | null>(null), beat = beats[at], hero = useType('hero'), line = useType('read'), ends = useRef({ onEnd, onMove }); ends.current = { onEnd, onMove };
  const jump = (to: number) => { setN(0); if (to >= beats.length) ends.current.onEnd(); else setAt(Math.max(0, to)); };
  useEffect(() => {
    if (paused) return undefined;
    const id = setTimeout(() => { if (n + 1 < beat.count + (beat.down ? 0 : 1)) { setN(n + 1); return; } if (beat.move && beats[at + 1]?.move !== beat.move) ends.current.onMove?.(beat.move); jump(at + 1); }, beat.every);
    return () => clearTimeout(id);
  // `jump` only moves within these beats.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, n, at, beat, beats]);
  useEffect(() => { const v2 = voice(); if (!aloud || !v2 || paused) return undefined; v2.cancel(); v2.speak(new SpeechSynthesisUtterance(`${beat.big}. ${beat.say}`)); return () => v2.cancel(); }, [aloud, beat, paused]);
  const pastMove = () => { let to = at + 1; while (beats[to] && beats[to].move === beat.move) to += 1; return to; }, longest = Math.max(...beat.big.split(' ').map((x) => x.length)), size = Math.min(short ? 54 : 68, (w - 44) / (0.58 * longest)), shown = beat.down ? beat.count - n : n;
  return (
    <Tint tone="mist"><Pressable testID="v6-beat" accessibilityRole="button" accessibilityLabel={paused ? 'Go on' : `${beat.big}. ${beat.say}. Tap to pause`} onPress={() => { setHurt(null); setPaused(!paused); }} style={[s.fill, { backgroundColor: TONES.mist.bg }]}>
      <View style={[v.words, { paddingTop: top }]} pointerEvents="none"><Arrive on={beat.id} style={v.gapSmall}><T heading live as="hero" style={{ fontSize: size, lineHeight: size * 1.03, letterSpacing: -1.5 }}>{beat.big}</T><T as="read" style={{ fontSize: Math.max(28, line.fontSize!), lineHeight: Math.max(28, line.fontSize!) * 1.25 }}>{beat.say}</T></Arrive></View>
      <View style={v.fig} pointerEvents="none"><Person scene={beat.scene} camera={beat.camera} look="mist" guide={beat.guide ?? 'none'} play={beat.move ? at + 1 : 0} label={beat.move ? describeMove(beat.move) : `3D person: ${beat.big.toLowerCase()}`} still={still} style={s.over} /></View>
      {paused ? <Tint tone="paper"><View style={[v.pause, { paddingBottom: bottom }]}>
        {hurt ? <><T>{HURTS}</T><View style={s.between}><T as="note" soft style={s.shrink}>{MOVES[hurt.move].name} left out.</T><Link testID="v6-undo-hurt" label="Undo" onPress={() => { act({ type: 'undo' }); jump(hurt.back); setHurt(null); }} /></View></> : <T as="strong">Paused at {shown} {beat.unit.startsWith('of') ? beat.unit : 'seconds'}</T>}
        <Main testID="v6-go-on" label="Go on" onPress={() => { setHurt(null); setPaused(false); }} />
        <View style={s.links}>{beat.move ? <><Link testID="v6-skip" label="Skip" onPress={() => jump(pastMove())} />{hurt ? null : <Link testID="v6-hurts" label="This hurts" onPress={() => { const m = beat.move!, back = at, to = pastMove(); onSore?.(m); if (to >= beats.length) onEnd(); else { setHurt({ back, move: m }); jump(to); } }} />}</> : <Link testID="v6-back" label="Back one" onPress={() => jump(at - 1)} />}<Link testID="v6-leave" label={leave} onPress={onLeave} end /></View>
      </View></Tint> : <Tint tone="paper"><View style={[v.count, { paddingBottom: bottom }]} pointerEvents="none"><T testID="v6-count" style={[hero, { fontSize: hero.fontSize! * (short ? 1 : 1.25), lineHeight: hero.fontSize! * (short ? 1 : 1.25) }]}>{shown}</T><View style={v.unit}><T as="strong">{beat.unit}</T><T soft>Tap anywhere to pause</T></View></View></Tint>}
    </Pressable></Tint>);
}

const v = StyleSheet.create({
  picture: { flex: 1, minHeight: 150 }, page: { paddingHorizontal: 22, paddingTop: 8, gap: 10 }, gap: { gap: 10 }, gapSmall: { gap: 2 }, aloud: { alignSelf: 'flex-start' }, middle: { alignSelf: 'center' }, kept: { height: 0 },
  answers: { flexDirection: 'row', flexGrow: 1, alignItems: 'flex-end', minHeight: 190 }, answersShort: { minHeight: 96 }, me: { width: 160, alignSelf: 'stretch', marginRight: -14 }, meShort: { width: 96 }, asks: { gap: 10 }, row: { gap: 4 }, three: { flexDirection: 'row', gap: 8 }, stack: { flexDirection: 'column' }, third: { flex: 1, minHeight: 48, paddingHorizontal: 6 },
  words: { paddingHorizontal: 22 }, fig: { flex: 1, minHeight: 0 }, count: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 22, paddingTop: 12, gap: 16, backgroundColor: TONES.paper.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, unit: { paddingBottom: 14, flexShrink: 1 }, pause: { backgroundColor: TONES.paper.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 20, gap: 8 },
});
