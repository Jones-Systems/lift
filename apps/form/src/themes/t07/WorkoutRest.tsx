// Resting: the time floats in a circle that breathes with you, on the draining colour. Touch it and the liquid moves.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  cancelAnimation, Easing, interpolate, ReduceMotion, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { clock, currentItem, restMsLeft, restNotes, type Session } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { focusRing, keyboardFocus, MoveBall, Pill, Roll, Round, springOf, Txt, useCalm, useShell } from './kit';
import { c, fade, radius, sp } from './tokens';

/** In for four seconds, out for four. */
const BREATH_MS = 8000;
const never = { reduceMotion: ReduceMotion.Never } as const;

export function WorkoutRest({ app, session, onStir }: { app: FormApp; session: Session; onStir: () => void }) {
  const { act, now } = app;
  const { bottom } = useShell();
  const { height } = useWindowDimensions();
  const { large } = useThemeText();
  const left = restMsLeft(session, now);
  const over = left <= 0;
  const { last } = session;
  const next = currentItem(session);
  const back = <Pill small tone="white" icon={large ? undefined : 'back'} label="Back to last set" disabled={!last} onPress={() => { if (last) act({ type: 'go-to', at: last }); }} />;
  const more = <Pill small tone="white" label="+15 s" hint="Rest 15 seconds longer" onPress={() => act({ type: 'more-rest', ms: 15000, now: Date.now() })} />;
  const pair = <View style={[s.pair, large && s.pairLarge]}>{back}{more}</View>;
  const middle = (
    <>
      <Breath size={height > 740 ? sp[240] : sp[180]} over={over} time={clock(left)} onStir={onStir} />
      <Notes session={session} exerciseId={next.exerciseId} />
      {large ? pair : null}
    </>
  );
  return (
    <>
      {/* A scroll view cuts the ripples at its edge, so it is only there when the words need it. */}
      {large || height < 620 ? <ScrollView style={s.fill} contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>{middle}</ScrollView>
        : <View style={[s.fill, s.page]}>{middle}</View>}
      <View style={[s.foot, { paddingBottom: bottom - sp[72] }]}>
        {large ? null : pair}
        <Pill wide icon="play" label="Start now" hint={`Set ${session.at.set + 1} of ${next.sets.length}`} onPress={() => act({ type: 'end-rest' })} testID="t07-start-now" />
      </View>
    </>
  );
}

function Breath({ size, over, time, onStir }: { size: number; over: boolean; time: string; onStir: () => void }) {
  const calm = useCalm();
  const { large } = useThemeText();
  const wide = large ? size * 1.32 : size;
  const cycle = useSharedValue(0);
  const poke = useSharedValue(0);
  const arrive = useSharedValue(calm ? 1 : 0.84);
  const [inward, setInward] = useState(true);
  const [beat, setBeat] = useState(0);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (calm) {
      const timer = setInterval(() => setInward((was) => !was), BREATH_MS / 2);
      return () => clearInterval(timer);
    }
    arrive.value = withSpring(1, springOf('swing'));
    cycle.value = withRepeat(withTiming(1, { duration: BREATH_MS, easing: Easing.linear, ...never }), -1, false);
    return () => cancelAnimation(cycle);
  }, [calm, arrive, cycle]);
  useAnimatedReaction(() => cycle.value < 0.5, (now, before) => { if (before !== null && now !== before) runOnJS(setInward)(now); });
  const touch = () => {
    setBeat((n) => n + 1);
    onStir();
    if (!calm) poke.value = withSequence(withTiming(1, { duration: 90, ...never }), withSpring(0, { stiffness: 260, damping: 7, mass: 1, ...never }));
  };
  const disc = useAnimatedStyle(() => ({ transform: [{ scale: arrive.value * (0.88 + 0.12 * lung(cycle.value)) }, { scaleX: 1 + poke.value * 0.09 }, { scaleY: 1 - poke.value * 0.09 }] }));
  const round = { width: wide, height: wide, borderRadius: wide / 2 };
  return (
    <Pressable onPress={touch} accessibilityRole="button" accessibilityLabel={over ? 'Ready when you are' : `${time} of rest left. Breathing circle`} accessibilityHint="Makes ripples"
      onFocus={(e) => setFocused(keyboardFocus(e))} onBlur={() => setFocused(false)} style={[s.breath, { minHeight: wide * 1.04 }]}>
      <Halo cycle={cycle} arrive={arrive} round={round} reach={0.28} lag={0.05} />
      <Halo cycle={cycle} arrive={arrive} round={round} reach={0.15} lag={0.025} />
      {[0, 1, 2].map((n) => <Ripple key={n} order={n} beat={beat} round={round} />)}
      <Reanimated.View style={[s.disc, round, focused && focusRing, disc]} />
      <View style={[s.face, { maxWidth: wide * (over ? 0.64 : 0.92) }]}>
        {over ? null : <Roll role="giant" text={time} />}
        <Txt role={over ? 'heading' : 'lead'} align="center" live={over}>{over ? 'Ready when you are.' : inward ? 'Breathe in' : 'Breathe out'}</Txt>
      </View>
    </Pressable>
  );
}
/** 0 empty, 1 full, over one breath. */
function lung(at: number): number {
  'worklet';
  return (1 - Math.cos(at * Math.PI * 2)) / 2;
}

/** A pale ring that follows the circle a moment late, so the breath spreads outward. */
function Halo({ cycle, arrive, round, reach, lag }: { cycle: SharedValue<number>; arrive: SharedValue<number>; round: object; reach: number; lag: number }) {
  const spread = useAnimatedStyle(() => ({ transform: [{ scale: arrive.value * (0.88 + (0.12 + reach) * lung(cycle.value - lag)) }] }));
  return <Reanimated.View style={[s.disc, s.halo, round, spread]} />;
}

function Ripple({ order, beat, round }: { order: number; beat: number; round: object }) {
  const calm = useCalm();
  const at = useSharedValue(1);
  const seen = useRef(beat);
  useEffect(() => {
    if (seen.current === beat) return;
    seen.current = beat;
    if (calm) return;
    at.value = 0;
    at.value = withDelay(order * 170, withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad), ...never }));
  }, [beat, calm, order, at]);
  const ring = useAnimatedStyle(() => ({ opacity: at.value === 0 ? 0 : interpolate(at.value, [0, 0.1, 1], [0, 1, 0]), transform: [{ scale: 0.92 + at.value * 0.8 }] }));
  return <Reanimated.View pointerEvents="none" style={[s.ripple, round, ring]} />;
}

/** Things worth a glance, flicked through by hand or stepped with the buttons. Never moves by itself. */
function Notes({ session, exerciseId }: { session: Session; exerciseId: Parameters<typeof MoveBall>[0]['id'] }) {
  const calm = useCalm();
  const { width: screen } = useWindowDimensions();
  const { large } = useThemeText();
  const [width, setWidth] = useState(Math.min(screen, 402));
  const [at, setAt] = useState(0);
  const scroll = useRef<ScrollView | null>(null);
  const notes = restNotes(session);
  const show = (n: number) => { setAt(n); scroll.current?.scrollTo({ x: n * width, animated: !calm }); };
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} accessibilityLabel="Notes for your rest"
        onScroll={(e) => { const n = Math.round(e.nativeEvent.contentOffset.x / width); if (n !== at && n >= 0 && n < notes.length) setAt(n); }}>
        {notes.map((note, n) => (
          <View key={note.id} style={[s.page1, { width }]} accessibilityElementsHidden={n !== at} aria-hidden={n !== at || undefined}>
            <View style={s.note}>
              {n === 0 && !large ? <MoveBall id={exerciseId} size={sp[64]} playing={at === 0} /> : null}
              <View style={s.fill}><Txt role="lead">{note.title}</Txt><Txt role="body">{note.text}</Txt></View>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={s.steps}>
        <Round icon="back" label="Previous note" size={sp[48]} fill={c.white} disabled={at === 0} onPress={() => show(at - 1)} />
        <View style={s.dots} accessible accessibilityLabel={`Note ${at + 1} of ${notes.length}`}>
          {notes.map((note, n) => <View key={note.id} style={[s.dot, n === at && s.dotOn]} />)}
        </View>
        <Round icon="forward" label="Next note" size={sp[48]} fill={c.white} disabled={at === notes.length - 1} onPress={() => show(at + 1)} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'space-evenly' },
  breath: { alignItems: 'center', justifyContent: 'center' },
  disc: { position: 'absolute', backgroundColor: c.white },
  halo: { opacity: fade.ghost },
  ripple: { position: 'absolute', borderWidth: sp[6], borderColor: c.white },
  face: { alignItems: 'center' },
  page1: { paddingHorizontal: sp[16] },
  note: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: sp[14], minHeight: sp[96], paddingHorizontal: sp[20], paddingVertical: sp[14], borderRadius: radius.blob, backgroundColor: c.white },
  steps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp[14], paddingTop: sp[8] },
  dots: { flexDirection: 'row', alignItems: 'center', gap: sp[6], minHeight: sp[32], paddingHorizontal: sp[14], borderRadius: radius.pill, backgroundColor: c.white },
  dot: { width: sp[8], height: sp[8], borderRadius: sp[4], backgroundColor: c.mistDeep },
  dotOn: { width: sp[24], backgroundColor: c.ink },
  foot: { zIndex: 2, paddingHorizontal: sp[20], paddingTop: sp[8], gap: sp[8] },
  pair: { flexDirection: 'row', justifyContent: 'space-between', gap: sp[8] },
  pairLarge: { flexWrap: 'wrap', paddingHorizontal: sp[20], paddingVertical: sp[12] },
});
