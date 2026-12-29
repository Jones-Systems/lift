import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { FIGURE_FLOOR } from '../../athlete3d/stage';
import { p } from '../deep';
import { Button, laneFor, Round, Txt, useLarge, useTextScale } from '../kit';
import { clock, plural, setWords, type PaceMove } from '../model';
import { Line, run, useStill } from '../motion';
import { MovePicture } from '../readyMoves';
import { FigureCredit } from '../TurnFigure';
import { Changed } from './Changed';
import { Clock } from './Clock';
import { Person } from './Person';
import { slotsOf, type Live } from './useSession';
import { w } from './workout.tokens';

const t = w.rest;

/** The light behind the whole screen swells as you breathe in and sinks as you breathe out. It is only there during a rest. */
export function Swell({ on, breath }: { on: boolean; breath: SharedValue<number> }) {
  const id = `swell${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const still = useStill();
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => { shown.value = withTiming(on ? 1 : 0, run(still ? 0 : w.time.swell, Easing.inOut(Easing.quad))); }, [on, shown, still]);
  const { color, peak, travel, low } = w.swell;
  const motion = useAnimatedStyle(() => ({ opacity: shown.value * (low + (1 - low) * breath.value), transform: [{ translateY: (0.5 - breath.value) * travel }] }));
  return (
    <Animated.View style={[s.swell, motion]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor={color} stopOpacity={0} />
          <Stop offset={0.22} stopColor={color} stopOpacity={peak * 0.12} />
          <Stop offset={0.52} stopColor={color} stopOpacity={peak} />
          <Stop offset={0.8} stopColor={color} stopOpacity={peak * 0.3} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** The mark for a set that was just logged. A line closes round it, then the tick is written in. */
function Tick({ fill, ink }: { fill: string; ink: string }) {
  const { size, ring } = w.tick;
  const r = (size - ring) / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Line d={`M${size / 2} ${ring / 2}A${r} ${r} 0 1 1 ${size / 2} ${size - ring / 2}A${r} ${r} 0 1 1 ${size / 2} ${ring / 2}`} length={Math.PI * 2 * r} width={ring} color={fill} duration={700} delay={60} />
      <Line d={`M${size * 0.31} ${size * 0.52}l${size * 0.13} ${size * 0.13}l${size * 0.25} ${-size * 0.28}`} length={size * 0.56} width={ring + 0.6} color={ink} duration={360} delay={420} />
    </Svg>
  );
}

/** What was just done, with the way to take it back beside it: one set, a whole exercise when that was its last set, or the whole workout. */
export function Said({ live, short }: { live: Live; short: boolean }) {
  const large = useLarge();
  const { entries, plan, unit } = live;
  const slot = slotsOf(plan)[entries.length - 1];
  const entry = entries.at(-1);
  if (!slot || !entry) return null;
  const { move, number } = slot;
  const whole = number === move.targets.length;
  const lane = laneFor(move, p.color);
  const reps = entries.slice(entries.length - number).reduce((sum, one) => sum + one.reps, 0);
  const all = entries.length === plan.total;
  // On a small phone, larger words say it in fewer of them, so the clock stays on the first screen.
  const brief = large && short;
  const title = all ? 'That’s everything' : whole ? brief ? `${move.name} done` : `That’s ${move.name.toLowerCase()} done` : brief ? `Set ${number} done` : `Nice, that’s set ${number}`;
  const detail = all ? plan.total === 1 ? 'One set done' : `All ${plan.total} sets done` : whole ? `${plural(number, 'set')}, ${plural(reps, 'rep')}` : `${move.name} · ${setWords(entry, unit)}`;
  return (
    <View style={[s.said, brief && s.saidBrief]}>
      {!large && <Tick fill={lane.fill} ink={lane.deep} />}
      <View style={s.saidWords} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${title}. ${detail}`}>
        <Txt role={large || short ? 'lead' : 'title'}>{title}</Txt>
        {!brief && <Txt role="detail" color={w.dusk.muted}>{detail}</Txt>}
      </View>
      <Button compact kind="soft" label="Undo" hint={`Opens set ${number} of ${move.name.toLowerCase()} again`} onPress={live.undo} testID="rest-undo" style={[s.undo, s.glass]} />
    </View>
  );
}

/**
 * "Breathe in" and "Breathe out", in step with the light and the person. Only the last word changes, and the wider one
 * always holds its place, so the clock below never moves whatever the typeface or text size.
 */
function BreathWords({ breath }: { breath: SharedValue<number> }) {
  const still = useStill();
  const scale = Math.max(1, useTextScale());
  const word = useSharedValue(0);
  const out = useSharedValue(0);
  useAnimatedReaction(() => breath.value, now => {
    // The word turns only where the breath does: full lungs for "out", empty ones for "in".
    const goal = now > 0.996 ? 1 : now < 0.004 ? 0 : word.value;
    if (goal === word.value) return;
    word.value = goal;
    out.value = withTiming(goal, run(600));
  });
  const inward = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ translateY: -4 * out.value }] }));
  const outward = useAnimatedStyle(() => ({ opacity: out.value, transform: [{ translateY: 4 * (1 - out.value) }] }));
  if (still) return <Txt role="lead">Breathe slow and easy</Txt>;
  return (
    <View accessible accessibilityLabel="Breathe slowly, in and out" style={[s.breathe, { columnGap: t.space * scale }]} testID="rest-breathe">
      <Txt role="lead">Breathe</Txt>
      <View>
        <Animated.View style={outward}><Txt role="lead">out</Txt></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, inward]}><Txt role="lead">in</Txt></Animated.View>
      </View>
    </View>
  );
}

/** The rest itself: the time that is left beside someone breathing. */
function Breather({ live, move, breath, width, short }: { live: Live; /** What was just done. */ move: PaceMove; breath: SharedValue<number>; width: number; short: boolean }) {
  const { store } = live.rest;
  const large = useLarge();
  const [tall, setTall] = useState(0);
  const seconds = useSyncExternalStore(store.subscribe, () => Math.ceil((store.snapshot()?.remainingMs ?? 0) / 1000), () => 0);
  const rest = store.snapshot();
  const over = rest?.status === 'finished';
  const held = rest?.status === 'paused';
  // Larger words need the room more than the person does.
  const person = large ? 0 : Math.min((tall - p.credit.lineHeight) / t.person, width * t.wide);
  return (
    <View style={[s.scene, { minHeight: large ? undefined : short ? t.leastShort : t.least }]} onLayout={event => setTall(event.nativeEvent.layout.height)} testID="rest-scene">
      {person > 0 && (
        <View style={[s.person, { width: person, height: person, left: width * t.stand - person / 2, bottom: p.credit.lineHeight - person * FIGURE_FLOOR * 0.4 }]}><Person size={person} move={move} label="Someone resting between sets" /></View>
      )}
      <View style={[s.words, !large && { maxWidth: width * t.words }]} pointerEvents="none">
        {over ? <View accessibilityLiveRegion="polite"><Txt role="display">Ready when you are</Txt></View> : (
          <>
            {held ? <Txt role="lead">On hold</Txt> : <BreathWords breath={breath} />}
            {/* The first figure sits in the middle of its own cell. This brings its edge back to the words above it. */}
            <View style={{ marginLeft: -t.tuck * (short ? t.clockShort : t.clock) }}>
              <Clock time={clock(seconds)} size={short ? t.clockShort : t.clock} label={`${seconds} seconds of rest left`} testID="rest-clock" />
            </View>
          </>
        )}
        <Txt color={w.dusk.muted}>{`${live.entries.length} of ${plural(live.plan.total, 'set')} done`}</Txt>
      </View>
    </View>
  );
}

/** Rest between sets: what was just done, a moment to breathe, and what is coming. */
export function Rest({ live, view, short, breath }: { live: Live; view: { width: number; height: number }; short: boolean; breath: SharedValue<number> }) {
  const large = useLarge();
  const { entries, plan, next, unit, rest } = live;
  const last = slotsOf(plan)[entries.length - 1];
  if (!next || !last) return null;
  const over = rest.status === 'finished';
  const held = rest.status === 'paused';
  const fresh = next.number === 1;
  const [behind, ahead] = [last.move.name.toLowerCase(), next.move.name.toLowerCase()];
  const backTo = fresh ? `Back to ${behind}` : `Back to set ${last.number}`;
  const backHint = 'Look at that set again or change it';
  const upNext = (
    <View style={s.next}>
      {!large && <MovePicture move={next.move} kg={(live.draft ?? next.draft).kg} size={short ? w.next.markShort : w.next.mark} />}
      <View style={s.saidWords}>
        <Txt role={fresh ? 'lead' : 'strong'}>{fresh ? `Next, ${ahead}` : `${next.move.name} again`}</Txt>
        <Txt role="detail" color={w.dusk.muted}>{`Set ${next.number} of ${next.move.targets.length} · ${setWords(live.draft ?? next.draft, unit)}`}</Txt>
      </View>
    </View>
  );
  return (
    <View style={s.page}>
      <ScrollView testID="workout-rest" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        {live.changed ? <Changed live={live} brief={large && short} /> : <Said live={live} short={short} />}
        <Breather live={live} move={last.move} breath={breath} width={view.width - p.space.l * 2} short={short} />
        <View style={s.controls}>
          {!over && <Button compact grow={large} kind="soft" label="15 seconds less" text={large ? '−15' : '−15 sec'} onPress={() => rest.adjust(-15)} testID="rest-less" style={[s.glass, large && s.third]} />}
          {!over && <Button compact grow={large} kind="soft" label={held ? 'Carry on resting' : 'Hold the rest'} text={held ? large ? 'Go on' : 'Carry on' : 'Hold'} onPress={() => held ? rest.resume() : rest.pause()} testID="rest-hold" style={[s.glass, large ? s.third : s.hold]} />}
          <Button compact grow={large} kind="soft" label="15 seconds more" text={large && !over ? '+15' : '+15 sec'} onPress={() => rest.adjust(15)} testID="rest-more" style={[s.glass, large && s.third]} />
          {!large && !short && <View style={s.credit}><FigureCredit /></View>}
        </View>
        {upNext}
        {!large && short && <FigureCredit />}
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        {large ? <Round icon="chevron-left" label={backTo} hint={backHint} onPress={() => live.open(entries.length - 1)} size={p.size.button} fill={w.dusk.soft} testID="rest-back" />
          : <Button kind="soft" icon="chevron-left" label={backTo} text={fresh ? undefined : `Set ${last.number}`} hint={backHint} onPress={() => live.open(entries.length - 1)} testID="rest-back" style={[s.back, s.glass]} />}
        <Button label={fresh ? `Start ${ahead}` : 'Start next set'} text={large ? 'Start' : fresh ? undefined : `Start set ${next.number}`} trail="chevron-right" onPress={live.startNext} testID="rest-next" style={s.go} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Past the edges, so its slow movement never shows an end.
  swell: { position: 'absolute', left: 0, right: 0, top: -w.swell.travel, bottom: -w.swell.travel },
  page: { flex: 1, minHeight: 0 },
  body: { flexGrow: 1, paddingHorizontal: p.space.l, gap: p.space.m, paddingTop: p.space.s, paddingBottom: p.space.xs },
  bodyShort: { gap: p.space.s, paddingTop: p.space.xxs },
  said: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  saidBrief: { gap: p.space.xs },
  saidWords: { flexShrink: 1, flexGrow: 1, flexBasis: 0 },
  undo: { flexShrink: 0, paddingHorizontal: p.space.m },
  scene: { flexGrow: 1, flexShrink: 1, justifyContent: 'center' },
  person: { position: 'absolute' },
  words: { gap: p.space.xxs },
  breathe: { flexDirection: 'row', flexWrap: 'wrap' },
  // Darker than the light behind it, so words on it stay easy to read while the light swells.
  glass: { backgroundColor: w.dusk.soft },
  hold: { minWidth: t.hold },
  // Larger words share the row in three equal parts.
  third: { paddingHorizontal: 0 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: p.space.s },
  credit: { position: 'absolute', right: 0, top: -p.credit.lineHeight - p.space.s },
  next: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  // Side by side where both fit. Where they don't, the way back moves below the main button.
  dock: { flexDirection: 'row', flexWrap: 'wrap-reverse', gap: p.space.s, paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  dockShort: { paddingBottom: p.space.s, paddingTop: p.space.xs },
  back: { flexGrow: 1, paddingHorizontal: p.space.ml },
  go: { flexGrow: 3, paddingHorizontal: p.space.l },
});
