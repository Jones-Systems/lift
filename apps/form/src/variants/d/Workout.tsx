// The workout. The body stays on screen while you log: how to move and the next button are always in one view.
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { fixtures } from '../a/generatedfixtures';
import { clock, remainingRest, restName } from '../a/model';
import { Txt } from '../a/primitives';
import { t, tabular } from '../a/theme';
import { StageBox, useApi, usePlayback, useStageHeight } from './app';
import { currentMove, elapsed, load, moveDone, planMoves, planTotals, setsOf, shorthand, spoken, type State } from './model';
import { moveInfo } from './moves';
import { k, skin } from './tokens';
import { Credit, Figurine, Glyph, Link, MoveRow, Push, RepChips, Rise, RoundButton, Stepper, Trail, useRoomy, worldOf } from './ui';

export const WorkoutScreen = () => (useApi().state.session ? <Going /> : <StartPage />);

/** What you are about to start. Opening the tab never starts a workout; this button does. */
function StartPage() {
  const { state, act, top } = useApi(), moves = planMoves(state.plan), totals = planTotals(state.plan), playback = usePlayback(moves[0].id), height = useStageHeight(k.startStage);
  return (
    <View style={s.fill} testID="d-screen-workout-start">
      <StageBox testID="d-stage" height={height} move={moves[0].id} playback={playback} show="glow" scene top={top} hint />
      <ScrollView style={s.panel} contentContainerStyle={s.panelIn} showsVerticalScrollIndicator={false}>
        <Txt role="exerciseTitle" accessibilityRole="header" testID="d-start-heading">Full-body strength</Txt>
        <Txt role="meta" style={[tabular, s.soft, s.gapSmall]}>{`${totals.minutes} min · ${totals.sets} sets`}</Txt>
        {moves.map((m, i) => <Rise key={m.id} order={i}><MoveRow small move={m.id} name={m.name} detail={shorthand(m, state.plan)} spokenDetail={spoken(m, state.plan)} seed={i} onPress={() => act({ type: 'open-moves', id: m.id })} testID={`d-start-${m.id}`} /></Rise>)}
        {state.plan === 'full' ? <Link label="Only have 20 minutes?" onPress={() => act({ type: 'open-adjust', from: 'workout' })} testID="d-start-short" /> : null}
        <Credit style={s.credit} />
      </ScrollView>
      <View style={s.foot}><Push label="Start workout" onPress={() => act({ type: 'begin', now: Date.now() })} testID="d-begin" /></View>
    </View>
  );
}

function Going() {
  const { state, act, now, top } = useApi(), roomy = useRoomy(), session = state.session, m = currentMove(state), moves = planMoves(state.plan), playback = usePlayback(m.id);
  const [breath, setBreath] = useState('in'), height = useStageHeight(k.stage.workout);
  const onPhase = useCallback((p: string) => { if (p === 'in' || p === 'out') setBreath(p); }, []);
  if (!session) return null;
  const { status } = session, total = setsOf(m, state.plan), left = remainingRest(session, session.pausedAt ?? now), resting = status === 'resting';
  const done = (move: number, set: number) => state.logged.some((c) => c.move === move && c.set === set);
  return (
    <View style={s.fill} testID="d-screen-workout">
      <StageBox testID="d-stage" height={height} move={m.id} playback={playback} mode={status === 'active' && !session.pausedAt ? undefined : 'rest'} sun={resting ? left / fixtures.restSeconds : null} marks={status === 'active'} scene={status === 'complete'} onPhase={onPhase}
        top={top + k.play + k.markNow + t.space.s12} hint label={resting ? 'The 3D figure stands and breathes while you rest' : undefined}>
        <View style={[s.over, { paddingTop: top }]} pointerEvents="box-none">
          <View style={s.bar} pointerEvents="box-none">
            <Pressable accessibilityRole="button" accessibilityLabel={`Pause. Workout time ${clock(elapsed(session, now))}`} onPress={() => act({ type: 'pause', now: Date.now() })} testID="d-pause" style={({ pressed }) => [s.timer, pressed && s.pressed]}><Glyph name="pause" /><Txt role="bodyStrong" maxFontSizeMultiplier={1.3} style={tabular} testID="d-timer">{clock(elapsed(session, now))}</Txt></Pressable>
            <RoundButton icon="circle-question-mark" label={`How to do a ${m.name.toLowerCase()}`} onPress={() => act({ type: 'open-moves', id: m.id })} testID="d-how" />
          </View>
          <Trail moves={moves.map((x) => ({ id: x.id, name: x.name, sets: setsOf(x, state.plan) }))} at={session.move} set={session.set} done={done} resting={status !== 'active'} complete={status === 'complete'} />
        </View>
      </StageBox>
      <ScrollView style={s.panel} contentContainerStyle={s.panelIn} showsVerticalScrollIndicator={false}>
        {status === 'active' ? (
          <View key={m.id}>
            <Txt role="exerciseTitle" accessibilityRole="header" testID="d-workout-heading">{m.name}</Txt>
            <Txt role="body" style={s.soft}>{moveInfo(m.id).cue}</Txt>
            <Txt role="meta" style={[tabular, s.setLine]} testID="d-set-line">{`Set ${session.set} of ${total}  ·  aim for ${m.reps}`}</Txt>
            <View style={[s.steppers, roomy && s.steppersRoomy]}>
              <Stepper value={state.draft.reps} unit="reps" name={`${m.name} reps`} onStep={(direction) => act({ type: 'step', field: 'reps', direction })} testID="d-reps" />
              <Stepper value={state.draft.kg} unit={m.each ? 'kg each' : 'kg'} name={`${m.name} weight`} onStep={(direction) => act({ type: 'step', field: 'kg', direction })} testID="d-kg" />
            </View>
            <Push label="Log set" icon="check" onPress={() => act({ type: 'log-set', now: Date.now() })} testID="d-log" />
          </View>
        ) : status === 'resting' ? (
          <Rise key={`rest-${session.move}-${session.set}`}>
            <RestPages state={state} breath={breath} />
            <View style={s.restRow}>
              <View accessible accessibilityRole="timer" accessibilityLabel={restName(left)} testID="d-rest-clock"><Txt role="stat" maxFontSizeMultiplier={1.3}>{clock(left)}</Txt></View>
              <Push style={s.fill} tone="sun" label="Skip rest" onPress={() => act({ type: 'end-rest' })} testID="d-skip" />
            </View>
          </Rise>
        ) : status === 'ready-next' ? <Ready state={state} /> : (
          <Rise>
            <Txt role="exerciseTitle" accessibilityRole="header">That’s every set.</Txt>
            <Txt role="body" style={[s.soft, s.gapBelow]}>Save it, then take a bow.</Txt>
            <Push label="Save workout" icon="check" onPress={() => act({ type: 'save', now: Date.now() })} testID="d-save" />
          </Rise>
        )}
        <Link label={`All ${moves.length} movements`} onPress={() => act({ type: 'open-sheet', sheet: 'list' })} icon="chevron-right" testID="d-list" style={s.more} />
        <Credit style={s.credit} />
      </ScrollView>
    </View>
  );
}

const nextUp = (state: State) => { const over = moveDone(state), n = state.session!, next = over ? planMoves(state.plan)[n.move + 1] : currentMove(state); return { over, move: next, set: over ? 1 : n.set }; };

function Ready({ state }: { state: State }) {
  const { act } = useApi(), { over, move, set } = nextUp(state);
  return (
    <Rise key={`ready-${move.id}-${set}`}>
      <View style={s.next}><Figurine move={move.id} seed={1} size={k.nextSpot} art={k.nextArt} /><View style={s.fill}><Txt role="exerciseTitle" accessibilityRole="header">{over ? move.name : 'Ready?'}</Txt><Txt role="body" style={s.soft}>{moveInfo(move.id).cue}</Txt></View></View>
      <Push label={over ? `Start ${move.name.toLowerCase()}` : `Start set ${set}`} onPress={() => act({ type: 'next-set' })} testID="d-next" />
    </Rise>
  );
}

const PAGES = ['Breathe', 'What you did', 'Up next'] as const;
/** Three small pages to step through while you rest, forwards and back, by button or by swipe. They never turn by themselves. */
function RestPages({ state, breath }: { state: State; breath: string }) {
  const [page, setPage] = useState(0), last = state.logged[state.logged.length - 1], did = planMoves(state.plan)[last?.move ?? 0], { over, move, set } = nextUp(state);
  const step = useCallback((by: number) => setPage((p) => Math.min(PAGES.length - 1, Math.max(0, p + by))), []);
  useEffect(() => setPage(0), [last]);
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetX([-k.swipe, k.swipe]).failOffsetY([-k.swipe, k.swipe]).onEnd((e) => { if (Math.abs(e.translationX) > k.swipe) step(e.translationX < 0 ? 1 : -1); });
  return (
    <GestureDetector gesture={swipe}>
      <View testID="d-rest-pages">
        <View style={s.pageRow}>
          <RoundButton tone="quiet" icon="chevron-left" label="Previous page" disabled={page === 0} onPress={() => step(-1)} testID="d-rest-back" />
          <View style={s.page} accessibilityLiveRegion="polite">
            <Rise key={page}>
              {page === 0 ? <View style={s.middle}><Txt role="exerciseTitle" style={s.centre}>{breath === 'in' ? 'Breathe in' : 'Breathe out'}</Txt><Txt role="body" style={[s.soft, s.centre]}>Slow and easy.</Txt></View>
                : page === 1 ? <View style={s.middle}><Txt role="bodyStrong" style={s.centre}>{`${did.name} · ${load(last?.kg ?? did.kg, did.each)}`}</Txt><RepChips world={worldOf(did.id)} reps={state.logged.filter((c) => c.move === last?.move).map((c) => c.reps)} /></View>
                : <View style={s.next}><Figurine move={move.id} seed={2} /><View style={s.shrink}><Txt role="bodyStrong">{over ? move.name : `${move.name}, set ${set}`}</Txt><Txt role="meta" style={s.soft}>{moveInfo(move.id).cue}</Txt></View></View>}
            </Rise>
          </View>
          <RoundButton tone="quiet" icon="chevron-right" label="Next page" disabled={page === PAGES.length - 1} onPress={() => step(1)} testID="d-rest-forward" />
        </View>
        <View style={s.dots} accessible accessibilityLabel={`${PAGES[page]}, page ${page + 1} of ${PAGES.length}`}>{PAGES.map((name, i) => <View key={name} style={[s.dot, i === page && s.dotOn]} />)}</View>
      </View>
    </GestureDetector>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, soft: { color: skin.soft }, centre: { textAlign: 'center' }, middle: { alignItems: 'center' }, gapBelow: { marginBottom: t.space.s16 },
  over: { paddingHorizontal: t.space.s16, gap: t.space.s4 }, bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: k.play },
  timer: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, backgroundColor: skin.glass, borderRadius: k.radius, paddingHorizontal: t.space.s14, minHeight: k.play },
  panel: { flex: 1, backgroundColor: skin.panel }, panelIn: { paddingHorizontal: k.gutter, paddingTop: t.space.s4 },
  foot: { backgroundColor: skin.panel, paddingHorizontal: k.gutter, paddingTop: t.space.s4, paddingBottom: t.space.s8 }, gapSmall: { marginBottom: t.space.s8 }, pressed: { transform: [{ scale: k.pressed }] }, setLine: { marginTop: t.space.s8, color: skin.soft },
  steppers: { flexDirection: 'row', gap: t.space.s20, marginTop: t.space.s12, marginBottom: t.space.s16 }, steppersRoomy: { flexDirection: 'column', gap: t.space.s12 },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s20, marginTop: t.space.s14 }, next: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, marginBottom: t.space.s8 },
  pageRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: k.restPage }, page: { flex: 1, justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: t.space.s8, marginTop: t.space.s4 }, dot: { width: k.pageDot, height: k.pageDot, borderRadius: k.radius, backgroundColor: skin.quietLip }, dotOn: { backgroundColor: skin.ink, width: k.pageDot * 2 },
  more: { marginTop: t.space.s12 }, credit: { paddingHorizontal: 0 },
});
