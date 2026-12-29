// 4. Left half, right half: the screen is split down the middle and each half is one large control for that side of your
// body. New here: a one-leg timer you start and stop with a tap anywhere on its half, so nothing small has to be hit while
// you balance. Later the line moves over and the side that needs more gets more room.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useLater, usePath, useSeconds, useSmall } from './flow';
import { cap, CARE, changeLine, CHECKS, describe, describeMove, focusIn, heldLine, HURTS, minutes, mirrored, MOVES, optionOf, other, picksIn, PLACES, postureOf, TODAY_SHORT, UNSURE, weekOf, WEEKS, type CheckId, type PlaceId, type Side } from './model';
import { Person } from './person/Person';
import type { MoveId } from './person/poses';
import { VIEW } from './person/props';
import { Arrive, Care, Choice, Link, Main, Page, s, T, Tint, TONES, Undo, useRoom } from './ui';
import { cameraFor } from './V1';

export type HalfStep = 'hold' | CheckId | 'noticed' | 'why' | 'small' | 'doing' | 'saved' | 'again';
export const HALF_FIRST: Record<string, HalfStep> = { check: 'hold', noticed: 'noticed', why: 'why', small: 'small', doing: 'doing', saved: 'saved', again: 'again' };
const SIDES: readonly Side[] = ['left', 'right'];
const FACT: Record<CheckId, string> = { shoulders: 'Shoulder a little higher', weight: 'Carries more weight', knees: 'Knee drifts in', head: '' };
/** Under “Left” and “Right” while a question is open. */
const WORD: Record<CheckId, string> = { shoulders: 'sits higher', weight: 'carries more', knees: 'drifts in', head: '' };
const ORDER: readonly HalfStep[] = ['hold', 'knees', 'weight', 'shoulders'];

/** One balance timer per side: three counts to get ready, then seconds until the next tap. */
export function useHold(onHeld: (side: Side, seconds: number) => void) {
  const [on, setOn] = useState<{ side: Side; ready: boolean } | null>(null), n = useSeconds(!!on, 0), counted = on?.ready ? n : 0, latest = useRef(onHeld); latest.current = onHeld;
  useEffect(() => { if (on && !on.ready && n >= 3) setOn({ side: on.side, ready: true }); }, [on, n]);
  useEffect(() => { if (on?.ready && counted >= 60) { latest.current(on.side, 60); setOn(null); } }, [on, counted]);
  return { on, count: on && !on.ready ? 3 - Math.min(2, n) : counted, tap: (side: Side) => { if (!on) setOn({ side, ready: false }); else if (on.ready) { latest.current(on.side, Math.max(1, counted)); setOn(null); } else setOn(null); }, stop: () => setOn(null) };
}

export function V4() {
  const { s: state, act, from, still, top, bottom, short, w, big } = useRoom(), path = usePath<HalfStep>(HALF_FIRST[from]), { step, go } = path;
  const [words, setWords] = useState(0), clear = Math.max(top + (short ? 146 : 168), words + 8), [care, setCare] = useState(false), [counts, setCounts] = useState({ left: 0, right: 0 }), focus = focusIn(state), picks = picksIn(state), small = useSmall(state, act, () => go('saved')), week = weekOf(state.weeks);
  const hold = useHold((side, seconds) => act({ type: 'hold', side, seconds })), check = CHECKS.find((c) => c.id === step), weak = focus.side ?? 'right', m = small.move ?? picks[0], both = state.hold.left !== null && state.hold.right !== null;
  // How much of the screen the left half has.
  const share = step === 'why' ? (weak === 'right' ? 0.16 : 0.84) : 0.5, split = useRef(new Animated.Value(share)).current;
  useEffect(() => { if (still) split.setValue(share); else Animated.timing(split, { toValue: share, duration: 420, useNativeDriver: false }).start(); }, [share, still, split]);
  useEffect(() => setCounts({ left: 0, right: 0 }), [m]);
  const forward = () => { const i = ORDER.indexOf(step); go(ORDER[i + 1] ?? (state.before ? 'again' : 'noticed')); };
  const { later, stop } = useLater(still);
  const say = (value: string) => { if (!check) return; act({ type: 'answer', id: check.id, value }); later(forward); };
  const reps = m === 'one-leg' ? 20 : m === 'side-leg' ? 8 : null;

  const title = step === 'hold' ? (hold.on ? hold.on.ready ? 'Tap when your foot comes down' : `Lift your ${other(hold.on.side)} foot` : both ? 'Try again, or go on' : 'Stand on one leg') : check ? check.ask : step === 'noticed' ? 'Your two sides today' : step === 'small' ? 'Three for both sides' : step === 'doing' ? MOVES[m].name : step === 'again' ? 'Both sides, three weeks on' : step === 'saved' ? (state.place === 'snack' ? 'Both sides done' : cap(PLACES[state.place ?? 'warmup'].name)) : '';
  const line = step === 'hold' ? (hold.on ? '' : both ? '' : 'Beside a counter you can hold. Tap the side you stand on.') : check ? check.how : step === 'small' ? `${minutes(picks)} minutes. Start with your ${weak} side.` : step === 'doing' ? MOVES[m].cue : step === 'noticed' ? `${heldLine(state.hold)}. Differences like this are common.` : step === 'again' ? changeLine(state) : '';

  const half = (side: Side) => {
    const running = hold.on?.side === side, value = state.hold[side], chosen = check && state.answers[check.id] === side, tone = running || chosen ? 'sage' : side === 'left' ? 'paper' : 'mist', option = check?.options.find((o) => o.side === side), act1 = step === 'hold' ? () => hold.tap(side) : check ? () => say(side) : step === 'doing' && reps ? () => setCounts((c) => ({ ...c, [side]: c[side] ? 0 : reps })) : null;
    const body = step === 'hold' ? <>
        <T as="hero" testID={`v4-count-${side}`}>{running ? hold.count : value ?? 0}</T><T as="label" soft>{running ? (hold.on!.ready ? 'seconds' : 'get ready') : value !== null ? 'seconds' : `Tap to start`}</T></>
      : check ? <T soft center>{WORD[check.id]}</T>
      : step === 'noticed' || step === 'again' ? <><T as="hero">{state.hold[side] ?? '–'}</T><T as="label" soft center>{step === 'again' && state.before ? `seconds, ${state.before.hold[side] ?? 0} on ${TODAY_SHORT}` : 'seconds'}</T>{big ? CHECKS.map((c) => (optionOf(c.id, state.answers)?.side === side ? <T key={c.id} as="note" center>{FACT[c.id]}</T> : null)) : null}</>
      : step === 'doing' && reps ? <><T as="hero">{counts[side] || reps}</T><T as="label" soft>{counts[side] ? 'Done' : m === 'one-leg' ? 'seconds' : 'times'}</T><T as="note" soft>{counts[side] ? ' ' : 'Tap when done'}</T></> : null;
    const box = [s.fill, v.half, { backgroundColor: step === 'doing' && counts[side] ? TONES.sage.bg : TONES[tone].bg }];
    return <Tint tone={step === 'doing' && counts[side] ? 'sage' : tone}>{act1 ? <Pressable testID={`v4-half-${side}`} accessibilityRole="button" accessibilityLabel={`${cap(side)}: ${step === 'hold' ? (running ? 'stop' : value !== null ? `${value} seconds, start again` : 'start') : step === 'doing' ? 'done' : option?.label}`} accessibilityState={{ selected: !!chosen }} onPress={act1} style={box}><Inside side={side}>{body}</Inside></Pressable> : <View style={box}><Inside side={side}>{body}</Inside></View>}</Tint>;
  };
  function Inside({ side, children }: { side: Side; children: React.ReactNode }) { return <View style={[s.fill, { paddingTop: clear }]} pointerEvents="none">{step === 'doing' && !reps ? null : <T as="small" center>{cap(side)}</T>}<View style={[s.fill, v.inside]}>{children}</View></View>; }

  const look = (side: Side) => hold.on?.side === side || (check && state.answers[check.id] === side) || (step === 'doing' && !!counts[side]), splitLook = look('left') && look('right') ? 'sage' as const : look('left') ? 'splitLeft' as const : look('right') ? 'splitRight' as const : 'split' as const;
  const middle = step === 'hold' ? <Person scene={hold.on ? { move: 'one-leg', side: hold.on.side === 'left' ? 'R' : 'L', at: 1 } : { posture: {} }} camera={{ ...VIEW.front, tall: 2.1 }} look={splitLook} label={hold.on ? `3D person standing on the ${hold.on.side} leg` : '3D person standing on both legs'} still={still} style={s.fill} />
    : step === 'noticed' || step === 'again' ? big ? null : <Person scene={{ posture: mirrored(postureOf(state.answers)) }} camera={{ ...VIEW.front, tall: 2.1 }} look="split" label={describe(state.answers)} still={still} style={s.fill} /> : check ? <Person scene={{ posture: mirrored(postureOf(state.answers, check.id)) }} camera={VIEW.front} look={splitLook} guide="level" label={describe(state.answers)} still={still} style={s.fill} />
    : step === 'doing' ? <Person scene={{ move: m, side: weak === 'left' ? 'L' : 'R' }} camera={{ ...cameraFor(m), x: 0 }} look={splitLook} play={small.play} label={describeMove(m)} still={still} style={s.fill} /> : null;
  const wide = step === 'why' || step === 'small' || step === 'saved';
  return (
    <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} testID={`v4-${step}`}>
      <View style={[s.over, v.halves]}><Animated.View style={{ width: split.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }}>{step === 'why' && weak === 'right' ? <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} /> : wide ? <View style={[s.fill, { backgroundColor: TONES.paper.bg }]} /> : half('left')}</Animated.View><View style={s.fill}>{wide ? <View style={[s.fill, { backgroundColor: TONES.mist.bg }]} /> : half('right')}</View></View>
      {middle ? <View style={[v.person, { top: check ? clear + (big ? 130 : 66) : step === 'doing' && !reps ? clear - 24 : clear + (short ? 130 : 162) + (step === 'doing' ? 20 : 0) + (big ? 56 : 0), bottom: bottom + (check ? 66 : step === 'hold' ? 78 : 122) }]} pointerEvents="none">{middle}{step === 'noticed' || step === 'again' ? CHECKS.map((c) => { const side = optionOf(c.id, state.answers)?.side; return side ? <View key={c.id} style={[v.fact, side === 'right' ? v.factRight : v.factLeft, { top: { shoulders: '12%', weight: '44%', knees: '66%', head: '0%' }[c.id] as `${number}%` }]}><T as="note" style={side === 'right' ? s.right : undefined}>{FACT[c.id]}</T></View> : null; }) : null}</View> : null}

      <View style={[v.top, { paddingTop: top }]} pointerEvents="box-none" onLayout={(e) => setWords(Math.round(e.nativeEvent.layout.height))}><View style={s.between}>{path.canBack ? <Link testID="v4-back" icon="chevron-left" label="Back" onPress={() => { stop(); hold.stop(); path.back(); }} style={v.back} /> : <View style={s.link} />}{step === 'hold' && both && !hold.on ? <Link testID="v4-clear" label="Clear" onPress={() => { act({ type: 'hold', side: 'left', seconds: null }); act({ type: 'hold', side: 'right', seconds: null }); }} end /> : null}</View>
        {title ? <Arrive on={title} style={v.words}><View style={v.plate}><T as="title" heading center live>{title}</T>{line ? <T center soft>{line}</T> : null}</View></Arrive> : null}</View>

      {step === 'why' ? <Arrive on="why" from={weak === 'right' ? 'right' : 'left'} style={s.fill}><Page style={[v.wide, weak === 'right' ? { paddingLeft: w * 0.16 + 20 } : { paddingRight: w * 0.16 + 20 }, { paddingTop: 6, paddingBottom: bottom }]}>
        <T as="title" heading>{focus.title}</T><View style={[v.picture, short && v.pictureShort]}><Person scene={{ posture: { marks: focus.marks, markSide: focus.side === 'left' ? 'L' : focus.side ? 'R' : null } }} camera={focus.id === 'back' ? VIEW.upperBack : { ...VIEW.hips, y: 1.12, tall: 1.55 }} look="mist" label={`The place: ${focus.title.toLowerCase()}`} still={still} style={s.fill} /></View>
        {care ? <Care /> : <><T>{focus.why}</T><T as="note" soft>{focus.because}</T></>}<View style={s.fill} /><Main testID="v4-next" label="Even it out a little" onPress={() => { setCare(false); go('small'); }} /><Link testID="v4-care" label={care ? 'Close' : CARE.title} onPress={() => setCare(!care)} style={v.middle} />
      </Page></Arrive> : step === 'small' ? <Page style={[v.wide, { paddingTop: 12, paddingBottom: bottom }]}>
        {picks.map((p) => <View key={p} style={v.move}><View style={[v.thumb, short && v.thumbShort]}><Thumb m={p} still={still} side={weak} /></View><View style={v.moveWords}><T as="strong">{MOVES[p].name}</T><T soft>{MOVES[p].dose}</T><Link testID={`v4-swap-${p}`} label="Swap" onPress={() => act({ type: 'swap', move: p })} /></View></View>)}
        <Undo at={[...picks]} /><View style={s.fill} /><Main testID="v4-start" label="Do them now" onPress={() => { act({ type: 'place', place: 'snack' }); go('doing'); }} /><View style={[s.wrap, s.spread]}>{(['warmup', 'kettle'] as PlaceId[]).map((p) => <Link key={p} testID={`v4-place-${p}`} label={PLACES[p].name} onPress={() => { act({ type: 'place', place: p }); go('saved'); }} />)}</View>
      </Page> : step === 'saved' ? <Page style={[v.wide, { paddingBottom: bottom }]}><View style={v.saved}><T center>{state.sore.length ? HURTS : state.place === 'snack' ? 'Time both legs again in a few weeks. It takes one minute.' : `${PLACES[state.place ?? 'warmup'].line}. Time both legs again in a few weeks.`}</T><T as="small" center>{week.day}</T><View style={[s.wrap, s.mid]}>{WEEKS.map((x) => <Choice key={x.weeks} testID={`v4-weeks-${x.weeks}`} label={`${x.weeks} weeks`} chosen={x.weeks === state.weeks} onPress={() => act({ type: 'weeks', weeks: x.weeks })} style={x.weeks === state.weeks ? undefined : v.onPaper} />)}</View><Undo at={['weeks', 'place']} /></View><Main testID="v4-again" label="Time both legs again now" onPress={() => { act({ type: 'again' }); go('hold'); }} /></Page>
      : <View style={s.fill} pointerEvents="box-none"><View style={s.fill} pointerEvents="none" />
        <View style={[v.bottom, { paddingBottom: bottom }]} pointerEvents="box-none">
          {step === 'hold' ? (hold.on ? <View style={v.quiet} /> : both ? <Main testID="v4-next" label="Go on" onPress={forward} /> : <Link testID="v4-next" label="I’d rather not balance today" onPress={forward} style={v.middle} />)
            : check ? <View style={v.gap}><Undo at={check.id} /><View style={[s.wrap, s.mid]}><Choice testID={`v4-${check.id}-even`} label={check.options.find((o) => o.even)!.label} chosen={state.answers[check.id] === 'even'} onPress={() => say('even')} style={state.answers[check.id] === 'even' ? undefined : v.onTop} /><Choice testID={`v4-${check.id}-unsure`} label="I can’t tell" chosen={state.answers[check.id] === UNSURE} onPress={() => say(UNSURE)} style={state.answers[check.id] === UNSURE ? undefined : v.onTop} /></View></View>
            : step === 'noticed' ? <><Main testID="v4-next" label={focus.side ? `Look at the ${weak} side` : 'What could help'} onPress={() => go('why')} /><Link testID="v4-redo" label="Time my legs again" onPress={() => go('hold')} style={v.middle} /></>
            : step === 'doing' ? <><Undo at="sore" /><Main testID="v4-done" label="Next" onPress={small.done} /><View style={s.links}><Link testID="v4-skip" label="Skip this one" onPress={small.skip} /><Link testID="v4-hurts" label="This hurts" onPress={small.sore} end /></View></>
            : <><Main testID="v4-keep" label="Keep going" onPress={() => { act({ type: 'place', place: 'warmup' }); go('saved'); }} /><Link testID="v4-care" label={CARE.title} onPress={() => { setCare(true); go('why'); }} style={v.middle} /></>}
        </View></View>}
    </View>);
}
const Thumb = ({ m, still, side }: { m: MoveId; still: boolean; side: Side }) => <Person scene={{ move: m, side: side === 'left' ? 'L' : 'R', at: 1 }} camera={{ ...cameraFor(m), tall: 1.98 }} look="paper" label={describeMove(m)} still={still} style={s.fill} />;

const v = StyleSheet.create({
  halves: { flexDirection: 'row' }, half: {}, inside: { alignItems: 'center', paddingHorizontal: 12, gap: 4 }, fact: { position: 'absolute', width: '29%' }, factLeft: { left: 20 }, factRight: { right: 20 }, person: { position: 'absolute', left: 0, right: 0 },
  top: { paddingHorizontal: 20 }, back: { marginLeft: -6 }, words: { alignItems: 'center' }, plate: { maxWidth: 350, gap: 4 }, wide: { paddingHorizontal: 22, gap: 12 }, picture: { height: 270, marginHorizontal: -20 }, pictureShort: { height: 170 }, move: { flexDirection: 'row', alignItems: 'center' }, thumb: { width: '54%', height: 152, marginLeft: -22, paddingRight: 0 }, thumbShort: { height: 126 }, moveWords: { flex: 1, paddingLeft: 26 },
  saved: { flex: 1, justifyContent: 'center', gap: 14 }, onPaper: { backgroundColor: '#ffffffb8' }, onTop: { backgroundColor: '#ffffff' }, bottom: { paddingHorizontal: 22, gap: 6 }, quiet: { height: 56 }, gap: { gap: 6 }, middle: { alignSelf: 'center' },
});
