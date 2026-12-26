import { memo, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { PaperFigure } from '../../../features/shared/illustration';
import { Button, laneOf, p, Round, Txt, useLarge } from '../kit';
import { clock, setWords } from '../model';
import { Counter, Lane, run, settle, stride, useBreath, useStill } from '../motion';
import { slotsOf, type Live } from './useSession';
import { MoveMark } from './Track';
import { w } from './workout.tokens';

const t = w.loop;

/** A lap from the top, clockwise, with a way to find any point and direction along it. */
function lapOf(width: number, height: number, lane: number) {
  const r = (height - lane) / 2;
  const top = lane / 2;
  const left = height / 2; const right = width - height / 2;
  const straight = Math.max(0, right - left);
  const bend = Math.PI * r;
  const length = 2 * straight + 2 * bend;
  const d = `M${width / 2} ${top}H${right}A${r} ${r} 0 0 1 ${right} ${height - top}H${left}A${r} ${r} 0 0 1 ${left} ${top}H${width / 2}`;
  const at = (share: number) => {
    let s = share * length;
    if (s <= straight / 2) return { x: width / 2 + s, y: top, turn: 0 };
    s -= straight / 2;
    if (s <= bend) { const a = s / r; return { x: right + Math.sin(a) * r, y: height / 2 - Math.cos(a) * r, turn: a * 180 / Math.PI }; }
    s -= bend;
    if (s <= straight) return { x: right - s, y: height - top, turn: 180 };
    s -= straight;
    if (s <= bend) { const a = s / r; return { x: left - Math.sin(a) * r, y: height / 2 + Math.cos(a) * r, turn: 180 + a * 180 / Math.PI }; }
    s -= bend;
    return { x: left + s, y: top, turn: 360 };
  };
  return { d, length, at };
}

/** One footprint on the lap. It lands as the rest walks past it, and hops when the rest is over. */
const Print = memo(function Print({ x, y, turn, side, lit, color, cheer, order, small }: {
  x: number; y: number; turn: number; side: 1 | -1; lit: boolean; color: string; cheer: boolean; order: number; small: boolean;
}) {
  const still = useStill();
  const land = useSharedValue(1);
  const hop = useSharedValue(0);
  const was = useRef(lit);
  useEffect(() => {
    if (lit && !was.current && !still) { land.value = 1.9; land.value = withSpring(1, stride); }
    was.current = lit;
  }, [land, lit, still]);
  useEffect(() => {
    if (!cheer || still) return;
    hop.value = withDelay(order * 26, withSequence(withTiming(1, run(150)), withSpring(0, stride)));
    return () => cancelAnimation(hop);
  }, [cheer, hop, order, still]);
  const angle = turn * Math.PI / 180;
  const off = side * (small ? 4 : 5.5);
  const motion = useAnimatedStyle(() => ({ transform: [
    { translateX: Math.sin(angle) * hop.value * 9 }, { translateY: -Math.cos(angle) * hop.value * 9 }, { rotate: `${turn}deg` }, { scale: land.value * (small ? 0.84 : 1) },
  ] }));
  return (
    <Animated.View style={[s.print, { left: x - Math.sin(angle) * off - 9, top: y + Math.cos(angle) * off - 4 }, motion]}>
      <View style={[s.heel, { backgroundColor: color }]} /><View style={[s.sole, { backgroundColor: color }]} />
    </Animated.View>
  );
});

/**
 * "Breathe in" and "Breathe out", in step with the lap as it swells and settles. Only the last word changes, and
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

function Lap({ live, width, height, index, short }: { live: Live; width: number; height: number; index: number; short: boolean }) {
  const { store } = live.rest;
  const still = useStill();
  const large = useLarge();
  const seconds = useSyncExternalStore(store.subscribe, () => Math.ceil((store.snapshot()?.remainingMs ?? 0) / 1000), () => 0);
  const rest = store.snapshot();
  const over = rest?.status === 'finished';
  const held = rest?.status === 'paused';
  const lane = laneOf(index);
  const wide = short ? t.laneShort : t.lane;
  const lap = useMemo(() => lapOf(width, height, wide), [height, wide, width]);
  const share = over ? 1 : rest ? Math.max(0, 1 - rest.remainingMs / (rest.durationSeconds * 1000)) : 0;
  const lit = Math.min(t.prints, Math.floor(share * t.prints + 0.02));
  const breath = useBreath(!held && !over);
  // The oval the athlete was standing on tips up to become the lap, then keeps breathing.
  const up = useSharedValue(still ? 1 : 0);
  useEffect(() => { up.value = still ? 1 : withSpring(1, { ...settle, stiffness: 90, damping: 14 }); return () => cancelAnimation(up); }, [still, up]);
  const swell = useAnimatedStyle(() => {
    const size = 0.968 + breath.value * 0.032;
    return { transform: [{ scaleX: size }, { scaleY: size * (0.42 + 0.58 * up.value) }] };
  });
  const lung = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + breath.value * 0.2 }] }));
  const chest = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + breath.value * 0.012 }, { scaleY: 0.992 + breath.value * 0.02 }] }));
  const athlete = Math.min(t.athlete, height * 0.68);
  const [w1, h1] = [width - wide * 2 - 22, height - wide * 2 - 22];
  return (
    <View style={[s.lap, { width, height }]} testID="rest-lap">
      <Animated.View style={[StyleSheet.absoluteFill, swell]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[s.lung, { left: wide + 11, top: wide + 11, width: w1, height: h1, borderRadius: h1 / 2, backgroundColor: lane.bed }, lung]} />
        <Svg width={width} height={height}>
          <Lane d={lap.d} length={lap.length} width={wide} color={lane.fill} bed={lane.bed} share={share} duration={over ? 500 : 900} />
          <Path d={`M${width / 2} ${wide * 0.06}V${wide * 0.94}`} stroke={p.theme.card} strokeWidth={5} />
        </Svg>
        {Array.from({ length: t.prints }, (_, i) => {
          const spot = lap.at((i + 0.7) / t.prints);
          return <Print key={i} {...spot} side={i % 2 ? 1 : -1} lit={i < lit} color={i < lit ? lane.deep : p.theme.card} cheer={over} order={i} small={short} />;
        })}
      </Animated.View>
      <View style={[s.inside, { paddingHorizontal: wide + height * 0.085 }]}>
        <View style={s.words}>
          {over ? (
            <View accessibilityLiveRegion="polite"><Txt role={short ? 'title' : 'display'}>All rested</Txt><Txt role="detail" color={lane.deep}>Go when it suits you</Txt></View>
          ) : (
            <>
              {held ? <Txt role="lead" color={lane.deep}>On hold</Txt> : <BreathWords breath={breath} color={lane.deep} />}
              <Counter value={clock(seconds)} size={short ? t.clockShort : t.clock} label={`${seconds} seconds of rest left`} maxScale={1.15} testID="rest-clock" />
            </>
          )}
        </View>
        {!large && (
          <Animated.View style={[s.athlete, { marginHorizontal: -athlete * 0.22 }, chest]}>
            <PaperFigure decorative movement="stand" size={athlete} state={over ? 'celebrate' : 'still'} />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

/** Rest between sets: a lap that breathes, what was just done behind you and what is coming ahead of you. */
export function Rest({ live, view, short }: { live: Live; view: { width: number; height: number }; short: boolean }) {
  const large = useLarge();
  const still = useStill();
  const { entries, plan, next, unit, rest } = live;
  const stamp = useSharedValue(still ? 1 : 0);
  useEffect(() => { stamp.value = still ? 1 : withDelay(80, withSpring(1, stride)); return () => cancelAnimation(stamp); }, [stamp, still]);
  // The tick drops onto the page like a footfall. It is readable from its first frame.
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: -16 * (1 - stamp.value) }, { rotate: `${-24 * (1 - stamp.value)}deg` }, { scale: 1.35 - 0.35 * stamp.value }] }));
  const last = slotsOf(plan)[entries.length - 1];
  const entry = entries.at(-1);
  if (!next || !last || !entry) return null;
  const over = rest.status === 'finished';
  const held = rest.status === 'paused';
  const before = laneOf(last.index);
  const width = Math.min(view.width - p.space.l * 2, 420);
  const height = Math.round(Math.max(t.least, Math.min(t.most, view.height - (short ? 452 : 540))));
  const fresh = next.number === 1;
  const brief = large || view.width < 380;
  return (
    <View style={s.page}>
      <ScrollView testID="workout-rest" style={s.page} contentContainerStyle={[s.body, short && s.bodyShort]} alwaysBounceVertical={false}>
        <View style={s.said} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Nice, that’s set ${last.number}. ${last.move.name}, ${setWords(entry, unit)}`}>
          <Animated.View style={[s.tick, { backgroundColor: before.fill }, drop]}><Icon name="check" size={24} color={p.theme.ink} /></Animated.View>
          <View style={s.saidWords}>
            <Txt role="title">{`Nice, that’s set ${last.number}`}</Txt>
            <Txt role="detail" color={p.theme.muted}>{`${last.move.name} · ${setWords(entry, unit)}`}</Txt>
          </View>
        </View>
        <Lap live={live} width={width} height={height} index={last.index} short={short} />
        <View style={s.controls}>
          {!over && <Button compact kind="soft" label="15 seconds less" text={brief ? '−15 sec' : '15 sec less'} onPress={() => rest.adjust(-15)} testID="rest-less" />}
          {!over && <Round icon={held ? 'play' : 'pause'} label={held ? 'Carry on resting' : 'Hold the rest'} onPress={() => held ? rest.resume() : rest.pause()} testID="rest-hold" />}
          <Button compact kind="soft" label="15 seconds more" text={brief ? '+15 sec' : '15 sec more'} onPress={() => rest.adjust(15)} testID="rest-more" />
        </View>
        <View style={s.next}>
          <MoveMark move={next.move} index={next.index} size={w.next.mark} />
          <View style={s.saidWords}>
            <Txt role="strong">{fresh ? `Next, ${next.move.name}` : `${next.move.name} again`}</Txt>
            <Txt role="detail" color={p.theme.muted}>{`Set ${next.number} of ${next.move.targets.length} · ${setWords(live.draft ?? next.draft, unit)}`}</Txt>
          </View>
        </View>
      </ScrollView>
      <View style={[s.dock, short && s.dockShort]}>
        <Button kind="soft" icon="chevron-left" label={`Back to set ${last.number}`} text={large ? 'Back' : `Set ${last.number}`} hint="Look at it again or change it" onPress={() => live.open(entries.length - 1)} testID="rest-back" style={s.back} />
        <Button grow label="Start next set" text={large ? 'Next' : `Start set ${next.number}`} trail="chevron-right" onPress={live.startNext} testID="rest-next" />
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
  tick: { flexShrink: 0, width: w.tick, height: w.tick, borderRadius: w.tick, alignItems: 'center', justifyContent: 'center' },
  lap: { alignSelf: 'center' },
  lung: { position: 'absolute' },
  print: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: p.size.hair },
  sole: { width: t.sole[0], height: t.sole[1], borderRadius: t.sole[1] },
  heel: { width: t.heel[0], height: t.heel[1], borderRadius: t.heel[1] },
  inside: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  words: { flexShrink: 1, gap: p.space.xxs },
  breathe: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.xs + 1 },
  athlete: { transformOrigin: 'bottom' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: p.space.m },
  next: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  dock: { flexDirection: 'row', gap: p.space.s, paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.m },
  dockShort: { paddingBottom: p.space.s, paddingTop: p.space.xs },
  back: { paddingHorizontal: p.space.ml },
});
