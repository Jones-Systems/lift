// The workout as a ribbon: a big ball for each movement in its own colour, small dots for its sets. Used on Today while a
// workout runs and at the top of the workout itself.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { EXERCISES } from '../core/library';
import type { Session } from '../core/model';
import { Glyph, Mover, springOf, Squash, useCalm } from './kit';
import { c, fade, hueOf, radius, sp } from './tokens';

const BIG = sp[44];
const BALL = sp[30];
const DOT = sp[10];

/** `onItem` makes the balls tappable; without it the track is a picture with one spoken summary. */
export function Track({ session, ink, onItem }: { session: Session; ink: string; onItem?: (index: number) => void }) {
  const total = session.items.reduce((sum, item) => sum + item.sets.length, 0);
  const done = session.items.reduce((sum, item) => sum + item.sets.filter((set) => set.done).length, 0);
  return (
    <View style={s.track} accessible={!onItem} accessibilityLabel={onItem ? undefined : `${done} of ${total} sets done`}>
      <View style={[s.ribbon, { backgroundColor: ink }]} />
      {session.items.map((item, n) => {
        const hue = hueOf(item.exerciseId);
        const current = n === session.at.item;
        const finished = item.sets.every((set) => set.done);
        const size = current ? BIG : BALL;
        const ball = (
          <View style={[s.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: hue.base, borderColor: c.white }]}>
            {finished ? <Glyph name="check" size={size * 0.6} color={hue.on} weight={3.6} /> : <Mover id={item.exerciseId} hue={hue} size={size * 0.8} floor={false} fit />}
          </View>
        );
        return (
          <View key={item.key} style={[s.group, { flexGrow: item.sets.length }]}>
            {onItem ? (
              <Squash onPress={() => onItem(n)} give={0.2} state={{ selected: current }} style={s.target}
                label={`${EXERCISES[item.exerciseId].name}, ${item.sets.filter((set) => set.done).length} of ${item.sets.length} sets done`}>{ball}</Squash>
            ) : <View style={s.target}>{ball}</View>}
            <View style={s.dots} aria-hidden>
              {item.sets.map((set, m) => <Dot key={m} done={set.done} here={current && m === session.at.set} ink={ink} />)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A set: hollow until done, then a full ball that lands with a squash. */
function Dot({ done, here, ink }: { done: boolean; here: boolean; ink: string }) {
  const calm = useCalm();
  const was = useRef(done);
  const drop = useSharedValue(0);
  useEffect(() => {
    if (done && !was.current && !calm) drop.value = withSequence(withTiming(-26, { duration: 0 }), withSpring(0, springOf('bounce')));
    was.current = done;
  }, [done, calm, drop]);
  const land = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value }, { scaleY: 1 - Math.max(0, drop.value) * 0.05 }] }));
  return (
    <Reanimated.View style={[s.dot, { backgroundColor: ink, opacity: done || here ? fade.full : fade.ghost }, here && !done && [s.here, { borderColor: ink }], land]} />
  );
}

const s = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', minHeight: sp[48] },
  ribbon: { position: 'absolute', left: sp[12], right: sp[4], height: sp[6], borderRadius: radius.pill, opacity: fade.faint },
  group: { flexDirection: 'row', alignItems: 'center', flexBasis: 0, minWidth: sp[48] },
  target: { width: sp[44], minHeight: sp[48], alignItems: 'center', justifyContent: 'center' },
  ball: { alignItems: 'center', justifyContent: 'center', borderWidth: sp[3], overflow: 'hidden' },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  here: { width: sp[16], height: sp[16], borderRadius: sp[8], borderWidth: sp[4], backgroundColor: c.white },
});
