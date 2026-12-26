import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Counter, run, settle, stride, useStill } from './motion';
import { p, Txt, useTextScale } from './kit';
import { plural } from './model';
import { r } from './recap.tokens';
import { Strider, strideLength } from './recapStrider';
import { SetTrack, trackFor, type TrackLane } from './SetTrack';

const ease = Easing.out(Easing.quad);

/** When the athlete reaches the ribbon, from the same easing the run uses. */
const reaches = (share: number) => r.time.run * (1 - Math.sqrt(1 - share));

/* ---------- the ribbon ---------- */

function Post({ x, foot, tall, near }: { x: number; foot: number; tall: number; near?: boolean }) {
  return (
    <View style={[s.post, { left: x - r.post.width / 2, top: foot - tall, height: tall, width: r.post.width, borderRadius: r.post.width }]}>
      <View style={[s.knob, near && s.nearKnob]} />
    </View>
  );
}

/** Half of the finish ribbon. It is pulled forward as the athlete runs through, then swings down from its post. */
function Tail({ x, y, long, held, broken, wave }: { x: number; y: number; long: number; held: number; broken: SharedValue<number>; wave: number }) {
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${held + (wave - held) * broken.value}deg` }] }));
  return (
    <Animated.View style={[s.tail, { left: x, top: y - r.ribbon.width / 2, width: long }, motion]}>
      <Svg width={long} height={r.ribbon.width} viewBox={`0 0 ${long} ${r.ribbon.width}`} preserveAspectRatio="none">
        <Path d={`M4 4.5Q${long * 0.3} 1 ${long * 0.5} 4.5T${long - 4} 4.5`} fill="none" stroke={p.theme.action} strokeWidth={6} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

/* ---------- the scene ---------- */

/**
 * The finish line after a whole workout. Lanes draw round the bend, the athlete jogs the home straight and breaks the
 * ribbon, and the sun brightens behind them. It plays once. Opened again later, everything is already in place.
 */
export function Finish({ lanes, sets, width, height, fresh }: {
  lanes: readonly TrackLane[]; sets: number; width: number; height: number;
  /** The workout was finished just now. */
  fresh: boolean;
}) {
  const still = useStill();
  const large = useTextScale() > 1.2;
  const play = fresh && !still;
  const track = useMemo(() => trackFor(lanes.length, width, height), [lanes.length, width, height]);
  const ground = track.middle + track.radii[0] - track.wide * 0.6;
  const figure = height * r.athlete.share;
  const line = width * r.athlete.line;
  const finish = width * r.athlete.finish;
  const contact = reaches((line - figure * 0.06 - r.athlete.start) / (finish - r.athlete.start));

  const ran = useSharedValue(play ? 0 : 1);
  const pace = useSharedValue(play ? 1 : 0);
  const cheer = useSharedValue(fresh && still ? 1 : 0);
  const hop = useSharedValue(0);
  const broken = useSharedValue(play ? 0 : 1);
  const glow = useSharedValue(0);
  const sun = useSharedValue(play ? 0 : 1);
  const [count, setCount] = useState(play ? undefined : sets);

  useEffect(() => {
    if (!play) return;
    ran.value = withTiming(1, run(r.time.run, ease));
    pace.value = withDelay(r.time.run - 330, withTiming(0, run(330)));
    sun.value = withDelay(150, withTiming(1, run(1100)));
    broken.value = withDelay(contact, withSpring(1, { ...stride, stiffness: 60, damping: 11 }));
    cheer.value = withDelay(contact + 60, withSpring(1, settle));
    glow.value = withDelay(contact, withSequence(withTiming(1, run(420)), withTiming(0, run(1100, Easing.inOut(Easing.quad)))));
    // One light hop as the athlete comes to a stop.
    hop.value = withDelay(r.time.run - 60, withSequence(withTiming(0.5, run(170)), withTiming(0, run(200, Easing.in(Easing.quad)))));
    return () => { [ran, pace, sun, broken, cheer, glow, hop].forEach(cancelAnimation); };
    // The run plays once for the size it opened at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The infield is clear until the athlete has run past it. Then the last few laps tick up to the real count.
  const clear = reaches(Math.min(0.97, (track.bend + track.infield + figure * 0.18 - r.athlete.start) / (finish - r.athlete.start)));
  useEffect(() => {
    if (!play || count === sets) return;
    const timer = setTimeout(() => setCount(old => old === undefined ? Math.max(1, sets - 3) : old + 1), count === undefined ? clear : r.time.beat);
    return () => clearTimeout(timer);
  }, [clear, count, play, sets]);

  const x = useDerivedValue(() => r.athlete.start + (finish - r.athlete.start) * ran.value);
  const phase = useDerivedValue(() => (x.value - finish) / (figure * strideLength.jog));
  const running = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - figure / 2 }] }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - sun.value) * height * 0.4 }, { scale: 0.7 + 0.3 * sun.value }] }));
  const glowing = useAnimatedStyle(() => ({ transform: [{ scale: 1 + glow.value * 0.2 }] }));
  const drive = useMemo(() => ({ phase, pace, cheer, hop }), [phase, pace, cheer, hop]);

  const near = { x: line - r.post.slant / 2, foot: height - 4 };
  const far = { x: line + r.post.slant / 2, foot: track.middle + track.infield - 2 };
  const tall = height * r.post.tall;
  const chest = tall * 0.86;
  const span = Math.hypot(far.x - near.x, far.foot - near.foot);
  const tilt = Math.atan2(far.foot - near.foot, far.x - near.x) * 180 / Math.PI;
  const size = r.sun.share * height * 2;
  const stripes = [0, 1].flatMap(column => Array.from({ length: 5 }, (_, row) => ({ column, row }))).filter(({ column, row }) => (column + row) % 2 === 0);
  const strip = (row: number) => {
    const share = row / 5;
    return [far.x + (near.x - far.x) * share, far.foot + 2 + (near.foot - far.foot - 2) * share] as const;
  };
  const numeral = large ? r.count.small : r.count.size * Math.min(1, track.infield / 48);

  return (
    <View style={{ width, height }}>
      <Animated.View style={[s.sun, { left: finish - size / 2, top: height * r.sun.top - size / 2 }, rising]}>
        <Animated.View style={[StyleSheet.absoluteFill, glowing]}><Svg width={size} height={size} viewBox="0 0 100 100"><Circle cx={50} cy={50} r={50} fill={p.color.sunBed} /></Svg></Animated.View>
        <Svg width={size} height={size} viewBox="0 0 100 100"><Circle cx={50} cy={50} r={37} fill={p.color.sun} /></Svg>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}>
        <SetTrack lanes={lanes} track={track} drawn={!fresh} />
      </View>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height}>
          <Path d={`M${far.x} ${far.foot}L${near.x} ${near.foot}h14L${far.x + 14} ${far.foot}Z`} fill={p.color.chalk} />
          {stripes.map(({ column, row }) => {
            const [ax, ay] = strip(row); const [bx, by] = strip(row + 1);
            return <Path key={`${column}${row}`} d={`M${ax + column * 7} ${ay}h7L${bx + column * 7 + 7} ${by}h-7Z`} fill={p.theme.ink} />;
          })}
        </Svg>
      </View>
      <View style={[s.infield, { left: track.bend - track.infield, top: track.middle - track.infield, width: track.infield * 2, height: track.infield * 2 }]}
        accessible accessibilityLabel={plural(sets, 'set')}>
        {count !== undefined && (
          <>
            <Counter fresh={play} value={String(count)} size={numeral} align="center" maxScale={1} label=" " />
            {/* Larger words would run over the lanes. The line above the picture says it as well. */}
            {!large && <Txt role="small" color={p.theme.muted} center style={s.close}>{sets === 1 ? 'set' : 'sets'}</Txt>}
          </>
        )}
      </View>
      <Post x={far.x} foot={far.foot} tall={tall} />
      <Tail x={far.x} y={far.foot - chest} long={span / 2 + 4} held={tilt + 180} wave={96} broken={broken} />
      <Animated.View style={[s.athlete, { top: ground - figure * 226 / 240 }, running]}>
        <Strider size={figure} gait="jog" drive={drive} />
      </Animated.View>
      <Tail x={near.x} y={near.foot - chest} long={span / 2 + 4} held={tilt} wave={82} broken={broken} />
      <Post x={near.x} foot={near.foot} tall={tall} near />
    </View>
  );
}

const s = StyleSheet.create({
  sun: { position: 'absolute' },
  infield: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  close: { marginTop: -p.space.xs },
  athlete: { position: 'absolute', left: 0 },
  post: { position: 'absolute', backgroundColor: r.color.post, alignItems: 'center' },
  knob: { width: r.post.knob, height: r.post.knob, borderRadius: r.post.knob, backgroundColor: p.color.sun, marginTop: -r.post.knob / 2 },
  nearKnob: { backgroundColor: p.theme.action },
  tail: { position: 'absolute', transformOrigin: 'left center' },
});
