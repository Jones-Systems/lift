import { useEffect, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { Button, laneFor, p, Round, Txt, useLarge } from '../kit';
import { clock, plural, setWords } from '../model';
import { Counter, Lane, run, useBreath, useStill } from '../motion';
import { Lap } from './Lap';
import { MoveMark } from './Track';
import { slotsOf, type Live } from './useSession';
import { w } from './workout.tokens';

const t = w.lap;

/** The tick for a set that was just logged. For the last set of an exercise, a lane also draws itself round it. */
function Tick({ fill, deep, whole, play }: { fill: string; deep: string; whole: boolean; play: boolean }) {
  const still = useStill() || !play;
  const on = useSharedValue(still ? 1 : 0);
  useEffect(() => { on.value = still ? 1 : withTiming(1, run(320)); return () => cancelAnimation(on); }, [on, still]);
  const settle = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + 0.2 * on.value }] }));
  const { size, ring } = w.tick;
  const full = size + ring * 4;
  const r = (full - ring) / 2;
  return (
    <View style={[s.tick, { width: whole ? full : size, height: whole ? full : size }]}>
      {whole && (
        <Svg width={full} height={full} style={StyleSheet.absoluteFill}>
          <Lane d={`M${full / 2} ${ring / 2}A${r} ${r} 0 1 1 ${full / 2} ${full - ring / 2}A${r} ${r} 0 1 1 ${full / 2} ${ring / 2}`} length={Math.PI * 2 * r} width={ring} color={deep} play={play} duration={900} delay={160} />
        </Svg>
      )}
      <Animated.View style={[s.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill }, settle]}><Icon name="check" size={24} color={p.theme.ink} /></Animated.View>
    </View>
  );
}

/** What was just done: one set, or a whole exercise when that was its last set. */
export function Said({ live, short, play = true }: { live: Live; short: boolean; play?: boolean }) {
  const large = useLarge();
  const { entries, plan, unit } = live;
  const slot = slotsOf(plan)[entries.length - 1];
  const entry = entries.at(-1);
  if (!slot || !entry) return null;
  const { move, number } = slot;
  const whole = number === move.targets.length;
  const lane = laneFor(move);
  const reps = entries.slice(entries.length - number).reduce((sum, one) => sum + one.reps, 0);
  const title = whole ? `That’s ${move.name.toLowerCase()} done` : `Nice, that’s set ${number}`;
  const detail = whole ? `${plural(number, 'set')}, ${plural(reps, 'rep')}` : `${move.name} · ${setWords(entry, unit)}`;
  return (
    <View style={s.said} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${title}. ${detail}`}>
      {!large && <Tick fill={lane.fill} deep={lane.deep} whole={whole} play={play} />}
      <View style={s.saidWords}>
        <Txt role={large ? 'lead' : whole && !short ? 'display' : 'title'}>{title}</Txt>
        {!(large && short) && <Txt role="detail" color={p.theme.muted}>{detail}</Txt>}
      </View>
    </View>
  );
}

/**
 * "Breathe in" and "Breathe out", in step with the round of air behind the athlete. Only the last word changes, and
 * the wider one always holds its place, so the clock below never moves whatever the typeface or text size.
 */
function BreathWords({ breath, color }: { breath: SharedValue<number>; color: string }) {
  const still = useStill();
  const word = useSharedValue(0);
  const out = useSharedValue(0);
  useAnimatedReaction(() => breath.value, now => {
    // The word turns only where the breath does: full lungs for "out", empty ones for "in".
    const goal = now > 0.996 ? 1 : now < 0.004 ? 0 : word.value;
    if (goal === word.value) return;
    word.value = goal;
    out.value = withTiming(goal, run(380));
  });
  const inward = useAnimatedStyle(() => ({ opacity: 1 - out.value }));
  const outward = useAnimatedStyle(() => ({ opacity: out.value }));
  if (still) return <Txt role="strong" color={color}>Breathe slow and easy</Txt>;
  return (
    <View accessible accessibilityLabel="Breathe slowly, in and out" style={s.breathe} testID="rest-breathe">
      <Txt role="lead" color={color}>Breathe</Txt>
      <View>
        <Animated.View style={outward}><Txt role="lead" color={color}>out</Txt></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, inward]}><Txt role="lead" color={color}>in</Txt></Animated.View>
      </View>
    </View>
  );
}

/** The rest itself: time left beside an athlete who is getting their breath back, inside a lap that fills as it passes. */
function Breather({ live, width, height, short }: { live: Live; width: number; height: number; short: boolean }) {
  const { store } = live.rest;
  const large = useLarge();
  const seconds = useSyncExternalStore(store.subscribe, () => Math.ceil((store.snapshot()?.remainingMs ?? 0) / 1000), () => 0);
  const rest = store.snapshot();
  const over = rest?.status === 'finished';
  const held = rest?.status === 'paused';
  const breath = useBreath();
  const lane = laneFor(slotsOf(live.plan)[live.entries.length - 1].move);
  const share = over ? 1 : rest ? Math.max(0, 1 - rest.remainingMs / (rest.durationSeconds * 1000)) : 0;
  return (
    <Lap width={width} height={height} lane={lane} share={share} stroll={!over && !held} breath={breath} short={short} bare={large && short}>
      {over ? <View accessibilityLiveRegion="polite"><Txt role="title">Ready when you are</Txt></View> : (
        <>
          {held ? <Txt role="lead" color={lane.deep}>On hold</Txt> : !large && <BreathWords breath={breath} color={lane.deep} />}
          <Counter value={clock(seconds)} size={short ? t.clockShort : t.clock} label={`${seconds} seconds of rest left`} maxScale={1.4} testID="rest-clock" />
        </>
      )}
    </Lap>
  );
}

/** The height a lap can have on this screen, so what matters below it stays in view. */
export function lapHeight(view: { height: number }, short: boolean, large: boolean, around: number, most: number = t.most) {
  return large ? (short ? t.largeShort : t.large) : Math.round(Math.max(t.least, Math.min(most, view.height - around + (short ? 80 : 0))));
}

/** Rest between sets: what was just done, a moment to breathe, and what is coming. */
export function Rest({ live, view, short }: { live: Live; view: { width: number; height: number }; short: boolean }) {
  const large = useLarge();
  const { entries, plan, next, unit, rest } = live;
  const last = slotsOf(plan)[entries.length - 1];
  if (!next || !last) return null;
  const over = rest.status === 'finished';
  const held = rest.status === 'paused';
  const width = Math.min(view.width - p.space.l * 2, 420);
  const brief = large || view.width < 380;
  const fresh = next.number === 1;
  const [behind, ahead] = [last.move.name.toLowerCase(), next.move.name.toLowerCase()];
  const upNext = (
    <View style={s.next}>
      {!large && <MoveMark move={next.move} size={w.next.mark} />}
      <View style={s.saidWords}>
        <Txt role={fresh ? 'lead' : 'strong'}>{fresh ? `Next, ${ahead}` : `${next.move.name} again`}</Txt>
        <Txt role="detail" color={p.theme.muted}>{`Set ${next.number} of ${next.move.targets.length} · ${setWords(live.draft ?? next.draft, unit)}`}</Txt>
      </View>
    </View>
  );
  return (
    <View style={s.page}>
      <ScrollView testID="workout-rest" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        <Said live={live} short={short} />
        {large && upNext}
        <Breather live={live} width={width} height={lapHeight(view, short, large, fresh ? 585 : 520)} short={short} />
        <View style={s.controls}>
          {!over && <Button compact kind="soft" label="15 seconds less" text={brief ? '−15 sec' : '15 sec less'} onPress={() => rest.adjust(-15)} testID="rest-less" />}
          {!over && <Round icon={held ? 'play' : 'pause'} label={held ? 'Carry on resting' : 'Hold the rest'} onPress={() => held ? rest.resume() : rest.pause()} testID="rest-hold" />}
          <Button compact kind="soft" label="15 seconds more" text={brief ? '+15 sec' : '15 sec more'} onPress={() => rest.adjust(15)} testID="rest-more" />
        </View>
        {!large && upNext}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        <Button kind="soft" icon="chevron-left" label={fresh ? `Back to ${behind}` : `Back to set ${last.number}`} text={large ? 'Back' : fresh ? undefined : `Set ${last.number}`}
          hint="Look at that set again or change it" onPress={() => live.open(entries.length - 1)} testID="rest-back" style={s.back} />
        <Button label={fresh ? `Start ${ahead}` : 'Start next set'} text={large ? 'Start' : fresh ? undefined : `Start set ${next.number}`} trail="chevron-right" onPress={live.startNext} testID="rest-next" style={s.go} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  body: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.ml, justifyContent: 'space-evenly', paddingVertical: p.space.s },
  bodyShort: { gap: p.space.sm, paddingVertical: p.space.xs },
  said: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  saidWords: { flexShrink: 1 },
  tick: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  breathe: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.xs + 1 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: p.space.m },
  next: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  // Side by side where both fit. Where they don't, the way back moves below the main button.
  dock: { flexDirection: 'row', flexWrap: 'wrap-reverse', gap: p.space.s, paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  dockShort: { paddingBottom: p.space.s, paddingTop: p.space.xs },
  back: { flexGrow: 1, paddingHorizontal: p.space.ml },
  go: { flexGrow: 3, paddingHorizontal: p.space.l },
});
