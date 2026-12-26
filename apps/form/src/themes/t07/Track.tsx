// The workout as a ribbon: a big ball for each movement in its own colour, small dots for its sets. Used on Today while a
// workout runs and at the top of the workout itself, where a logged set flies up from its ball and lands on its dot.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { EXERCISES } from '../core/library';
import type { Session, SessionItem } from '../core/model';
import { Glyph, Mover, Splash, springOf, Squash, useCalm } from './kit';
import { c, fade, hueOf, radius, sp } from './tokens';

const BIG = sp[44];
const SLOT = sp[40];
const DOT = sp[10];
/** A movement that is not the current one, as a share of the big ball. */
const SMALL = 0.7;
const UP = 340;
const DOWN = 150;
/** How far above its place a flying ball peaks before it drops in. */
const PEAK = -30;
const FLYING = 6;
/** Quick, then slower. Holds still if the first frame comes early, or the ball would start by jumping back. */
const away = (t: number) => {
  'worklet';
  return 1 - (1 - Math.max(0, t)) ** 2;
};

export type Launch = { x: number; y: number };

/**
 * `onItem` makes the movements tappable; without it the track is a picture with one spoken summary. `from` holds the window
 * position a newly logged set takes off from; without it the dot simply drops into place.
 */
export function Track({ session, ink, onItem, from }: { session: Session; ink: string; onItem?: (index: number) => void; from?: RefObject<Launch | null> }) {
  const total = session.items.reduce((sum, item) => sum + item.sets.length, 0);
  const done = session.items.reduce((sum, item) => sum + item.sets.filter((set) => set.done).length, 0);
  // A swap part-way through a movement adds one, so a long workout keeps its balls but tightens them.
  const { width: screen } = useWindowDimensions();
  const tight = session.items.length > 5 || total > 13 || screen < 350;
  return (
    <View style={s.track} accessible={!onItem} accessibilityLabel={onItem ? undefined : `${done} of ${total} sets done`}>
      <View style={[s.ribbon, { backgroundColor: ink }]} />
      {session.items.map((item, n) => {
        const current = n === session.at.item;
        const logged = item.sets.filter((set) => set.done).length;
        const inside = (
          <>
            <View style={[s.slot, tight && (screen < 350 ? s.slotSmall : s.slotTight)]}><Ball item={item} current={current} finished={logged === item.sets.length} tight={tight} /></View>
            <View style={s.dots}>
              {item.sets.map((set, m) => <Dot key={m} done={set.done} here={current && m === session.at.set} ink={ink} from={from} />)}
            </View>
          </>
        );
        const width = { flexGrow: item.sets.length };
        return onItem ? (
          <View key={item.key} style={[s.group, width]}>
            <Squash onPress={() => onItem(n)} give={0.12} state={{ selected: current }} style={s.target}
              label={`${EXERCISES[item.exerciseId].name}, ${logged} of ${item.sets.length} sets done`}>{inside}</Squash>
          </View>
        ) : <View key={item.key} style={[s.group, width]}><View style={s.target}>{inside}</View></View>;
      })}
    </View>
  );
}

/** Swells when its movement is the current one, and pops as its last set lands. */
function Ball({ item, current, finished, tight }: { item: SessionItem; current: boolean; finished: boolean; tight: boolean }) {
  const calm = useCalm();
  const hue = hueOf(item.exerciseId);
  const to = (current ? 1 : SMALL) * (tight ? 0.86 : 1);
  const size = useSharedValue(to);
  const pop = useSharedValue(1);
  const was = useRef(finished);
  useEffect(() => { size.value = calm ? to : withSpring(to, springOf('bounce')); }, [to, calm, size]);
  useEffect(() => {
    if (finished && !was.current && !calm) pop.value = withDelay(UP + DOWN, withSequence(withTiming(1.35, { duration: 110, reduceMotion: ReduceMotion.Never }), withSpring(1, springOf('bounce'))));
    was.current = finished;
  }, [finished, calm, pop]);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: size.value * pop.value }] }));
  return (
    <Reanimated.View style={[s.ball, { backgroundColor: hue.base }, scale]}>
      {finished ? <Glyph name="check" size={BIG * 0.6} color={hue.on} weight={3.6} /> : <Mover id={item.exerciseId} hue={hue} size={BIG * 0.8} floor={false} fit />}
    </Reanimated.View>
  );
}

/** A set: an open ring until done, then a full dot. A set logged in the workout flies here from its ball, drops, squashes and rings. */
function Dot({ done, here, ink, from }: { done: boolean; here: boolean; ink: string; from?: RefObject<Launch | null> }) {
  const calm = useCalm();
  const place = useRef<View | null>(null);
  const was = useRef(done);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const size = useSharedValue(1);
  const flat = useSharedValue(0);
  const [landed, setLanded] = useState(0);
  useEffect(() => {
    const now = done && !was.current;
    was.current = done;
    if (!now || calm) return;
    const never = { reduceMotion: ReduceMotion.Never } as const;
    const land = () => setLanded((n) => n + 1);
    const fly = (dx: number, dy: number, start: number) => {
      x.value = dx;
      y.value = dy;
      size.value = start;
      x.value = withTiming(0, { duration: UP + DOWN, easing: away, ...never });
      y.value = withSequence(withTiming(PEAK, { duration: UP, easing: away, ...never }), withTiming(0, { duration: DOWN, easing: Easing.in(Easing.quad), ...never }, (end) => { if (end) runOnJS(land)(); }));
      size.value = withSequence(withTiming(2, { duration: UP, easing: away, ...never }), withTiming(1.5, { duration: DOWN, ...never }), withSpring(1, springOf('bounce')));
      flat.value = withDelay(UP + DOWN, withSequence(withTiming(1, { duration: 70, ...never }), withSpring(0, springOf('bounce'))));
    };
    const start = from?.current;
    if (!start) { fly(0, PEAK, 1.6); return; }
    place.current?.measureInWindow((left, top, width, height) => fly(start.x - left - width / 2, start.y - top - height / 2, FLYING));
  }, [done, calm, from, x, y, size, flat]);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scaleX: size.value * (1 + flat.value * 0.5) }, { scaleY: size.value * (1 - flat.value * 0.45) }],
  }));
  return (
    <View ref={place} collapsable={false} style={s.place}>
      <Reanimated.View style={[s.dot, { borderColor: ink }, done ? { backgroundColor: ink } : here && s.here, move]} />
      <Splash beat={landed} color={ink} size={sp[40]} />
    </View>
  );
}

const s = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', minHeight: sp[48] },
  ribbon: { position: 'absolute', left: sp[12], right: sp[4], height: sp[6], borderRadius: radius.pill, opacity: fade.faint },
  group: { minWidth: sp[48] },
  target: { flexDirection: 'row', alignItems: 'center', minHeight: sp[48] },
  slot: { width: SLOT, alignItems: 'center', justifyContent: 'center' },
  slotTight: { width: sp[36] },
  slotSmall: { width: sp[32] },
  ball: { width: BIG, height: BIG, borderRadius: BIG / 2, alignItems: 'center', justifyContent: 'center', borderWidth: sp[3], borderColor: c.white, overflow: 'hidden' },
  dots: { flex: 1, minWidth: DOT, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },
  place: { width: DOT, height: DOT, alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: sp[2] },
  here: { width: sp[14], height: sp[14], borderRadius: sp[8], borderWidth: sp[4], backgroundColor: c.white },
});
