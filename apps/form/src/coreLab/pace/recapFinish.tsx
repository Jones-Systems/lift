import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Counter, run, stride, Tap, useStill } from './motion';
import { laneOf, p, Txt, useTextScale } from './kit';
import { plural } from './model';
import { r } from './recap.tokens';
import { Strider, strideLength } from './recapStrider';
import { SetTrack, trackFor, type TrackSet } from './SetTrack';

const ease = Easing.out(Easing.quad);
const clockwork = Easing.linear;

/** When the athlete reaches the ribbon, from the same easing the run uses. */
const reaches = (share: number) => r.time.run * (1 - Math.sqrt(1 - share));

/* ---------- paper confetti ---------- */

type Scrap = { kind: 'pill' | 'dot' | 'step'; color: string; x: number; y: number; high: number; turn: number; late: number; drift: number };
/** Fixed scatter, so the pieces come to rest in the same tidy places every time. */
const toss = (seed: number) => { const n = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return n - Math.floor(n); };

function scrapsFor(sets: readonly TrackSet[], width: number, height: number, ground: number, count: number): Scrap[] {
  const colors = [...new Set(sets.map(set => set.color)), laneOf(3).fill, laneOf(4).fill, p.theme.action];
  return Array.from({ length: count }, (_, i) => ({
    kind: (['pill', 'dot', 'pill', 'step'] as const)[i % 4], color: colors[i % colors.length],
    x: width * (0.04 + 0.92 * ((i + toss(i)) / count)),
    // Most land on the home straight and a few skip on past it.
    y: ground + (toss(i + 40) - 0.42) * height * 0.15,
    high: height * (0.42 + toss(i + 80) * 0.5), turn: (toss(i + 120) - 0.5) * 900, late: toss(i + 160) * 0.1, drift: (toss(i + 200) - 0.5) * 30,
  }));
}

function Confetto({ scrap, clock, from }: { scrap: Scrap; clock: SharedValue<number>; from: [number, number] }) {
  const [wide, tall] = r.piece[scrap.kind];
  const motion = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (clock.value - scrap.late) / (1 - scrap.late)));
    const out = 1 - (1 - t) * (1 - t);
    const fall = t * t * (3 - 2 * t);
    return {
      opacity: clock.value > scrap.late ? 1 : 0,
      transform: [
        { translateX: from[0] + (scrap.x - from[0]) * out + Math.sin(t * 9) * scrap.drift * (1 - t) },
        { translateY: from[1] + (scrap.y - from[1]) * fall - 4 * scrap.high * t * (1 - t) * (1 - t * 0.35) },
        { rotate: `${scrap.turn * out}deg` }, { scaleY: 1 - 0.7 * Math.abs(Math.sin(t * 13)) * (1 - t) },
      ],
    };
  });
  return <Animated.View style={[s.scrap, { width: wide, height: tall, borderRadius: tall, backgroundColor: scrap.color }, motion]} />;
}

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
 * The finish line. Set lanes draw round the bend, the athlete jogs the home straight and breaks the ribbon, and paper
 * confetti settles on the track. It plays once. When still, or opened later, everything is already in place.
 */
export function Finish({ sets, width, height, mood, planned }: {
  sets: readonly TrackSet[]; width: number; height: number; planned: number;
  /** `finish` plays the celebration, `happy` holds its last moment, `calm` is the same place later on, and `waiting` has the ribbon still up. */
  mood: 'finish' | 'happy' | 'calm' | 'waiting';
}) {
  const still = useStill();
  const large = useTextScale() > 1.2;
  const celebrate = mood === 'finish';
  const play = celebrate && !still;
  const done = sets.filter(set => set.done).length;
  const track = useMemo(() => trackFor(sets, width, height), [sets, width, height]);
  const ground = track.middle + track.infield + track.thick * 0.55;
  const figure = height * r.athlete.share;
  const waiting = mood === 'waiting';
  const line = width * (waiting ? r.athlete.waitLine : r.athlete.line);
  const finish = width * (waiting ? r.athlete.waitAt : r.athlete.finish);
  const contact = reaches((line - figure * 0.06 - r.athlete.start) / (finish - r.athlete.start));

  const ran = useSharedValue(play ? 0 : 1);
  const pace = useSharedValue(play ? 1 : 0);
  const cheer = useSharedValue(play || mood === 'calm' || waiting ? 0 : 1);
  const hop = useSharedValue(0);
  const broken = useSharedValue(play || waiting ? 0 : 1);
  const burst = useSharedValue(play ? 0 : 1);
  const sun = useSharedValue(play ? 0 : 1);
  const [count, setCount] = useState(play ? undefined : done);

  useEffect(() => {
    if (waiting && !still) {
      // Keen to go: two light bounces on the spot.
      hop.value = withDelay(500, withSequence(withTiming(0.4, run(150)), withTiming(0, run(170)), withTiming(0.4, run(150)), withTiming(0, run(170))));
      return () => cancelAnimation(hop);
    }
    if (!play) return;
    ran.value = withTiming(1, run(r.time.run, ease));
    pace.value = withDelay(r.time.run - 330, withTiming(0, run(330)));
    sun.value = withDelay(150, withSpring(1, { ...stride, stiffness: 70, damping: 14 }));
    broken.value = withDelay(contact, withSpring(1, { ...stride, stiffness: 60, damping: 5 }));
    cheer.value = withDelay(contact + 60, withSpring(1, stride));
    burst.value = withDelay(contact, withTiming(1, run(r.time.burst, clockwork)));
    // Two happy hops once the athlete has stopped.
    const up = withTiming(1, run(170));
    const down = withTiming(0, run(200, Easing.in(Easing.quad)));
    hop.value = withDelay(r.time.run - 60, withSequence(up, down, withTiming(0.7, run(150)), withTiming(0, run(170, Easing.in(Easing.quad)))));
    return () => { [ran, pace, sun, broken, cheer, burst, hop].forEach(cancelAnimation); };
    // The run plays once for the size it opened at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The infield is clear until the athlete has run past it. Then the last few laps tick up to the real count.
  const clear = reaches(Math.min(0.97, (track.bend + track.infield + figure * 0.18 - r.athlete.start) / (finish - r.athlete.start)));
  useEffect(() => {
    if (!play || count === done) return;
    const timer = setTimeout(() => setCount(old => old === undefined ? Math.max(1, done - 3) : old + 1), count === undefined ? clear : r.time.beat);
    return () => clearTimeout(timer);
  }, [clear, count, done, play]);

  const again = () => {
    if (still || !celebrate) return;
    hop.value = withSequence(withTiming(1, run(170)), withTiming(0, run(200, Easing.in(Easing.quad))));
    cheer.value = withSequence(withTiming(0.55, run(120)), withSpring(1, stride));
    burst.value = 0;
    burst.value = withTiming(1, run(r.time.burst, clockwork));
  };

  const x = useDerivedValue(() => r.athlete.start + (finish - r.athlete.start) * ran.value);
  const phase = useDerivedValue(() => (x.value - finish) / (figure * strideLength.jog));
  const running = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - figure / 2 }] }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - sun.value) * height * 0.4 }, { scale: 0.7 + 0.3 * sun.value }] }));
  const scraps = useMemo(() => scrapsFor(sets, width, height, ground, play ? 30 : 12), [sets, width, height, ground, play]);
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
    <Tap role={celebrate && !still ? 'button' : 'none'} label={celebrate && !still ? 'Cheer again' : undefined} give={1} onPress={again} style={{ width, height }}>
      <Animated.View style={[s.sun, { left: finish - size / 2, top: height * r.sun.top - size / 2 }, rising]}>
        <Svg width={size} height={size} viewBox="0 0 100 100"><Circle cx={50} cy={50} r={50} fill={p.color.sunBed} /><Circle cx={50} cy={50} r={37} fill={p.color.sun} /></Svg>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}>
        <SetTrack sets={sets} track={track} drawn={mood === 'calm'} />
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
        accessible accessibilityLabel={waiting ? `Set ${Math.min(done + 1, planned)} of ${planned}` : done < planned ? `${done} of ${plural(planned, 'set')}` : plural(done, 'set')}>
        {count !== undefined && (
          <>
            {waiting && <Txt role="small" color={p.theme.muted} center style={s.close}>Set</Txt>}
            <Counter fresh={play} value={String(waiting ? Math.min(done + 1, planned) : count)} size={numeral} align="center" maxScale={1} label=" " />
            <Txt role="small" color={p.theme.muted} center style={s.close}>{waiting ? `of ${planned}` : done < planned ? `of ${planned} sets` : done === 1 ? 'set' : 'sets'}</Txt>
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
      {(mood === 'finish' || mood === 'happy') && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {scraps.map((scrap, i) => <Confetto key={i} scrap={scrap} clock={burst} from={[line, near.foot - chest - 10]} />)}
        </View>
      )}
    </Tap>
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
  scrap: { position: 'absolute', left: 0, top: 0 },
});
