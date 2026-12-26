// The whole workout as one curved thread: a large orb for each exercise, its sets as steps after it, and one last mark at the end.
// The exercise you are on opens out, so its steps read at a glance: ticked is done, white is now, a hollow ring is to come.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Circle, Defs, G, Path, RadialGradient, Stop, Svg } from 'react-native-svg';
import Reanimated, {
  Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { smooth, type Point } from '../t09t10core/curve';
import { AREAS, EXERCISES, type PlanItem } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { logKey, plural, useDemo, type Session } from '../t09t10core/store';
import { Icon, Press, Txt, useLight, useSvgId } from './kit';
import { areaLight, g, time10 } from './kit.tokens';
import { flight, jt, tint, w } from './Workout.tokens';

const ACircle = Reanimated.createAnimatedComponent(Circle);
const APath = Reanimated.createAnimatedComponent(Path);

export type JourneyMap = {
  width: number; height: number; orbs: Point[]; beads: { x: number; y: number; share: number }[][];
  /** Every orb, then every bead, then the thread's own points, as x, y pairs: one list to glide from old to new. */
  flat: number[];
};

/** Where every orb and bead sits while exercise `now` is open. Fills the width; grows past it (and scrolls) only when it must. */
export function journeyMap(items: readonly PlanItem[], view: number, compact: boolean, now: number): JourneyMap {
  const height = compact ? jt.heightCompact : jt.height;
  const swing = compact ? jt.swingCompact : jt.swing;
  const big = compact ? jt.nowCompact : jt.now;
  const orb = compact ? jt.orbCompact : jt.orb;
  const natural = items.map((item, index) => {
    const steps = item.sets.length - 1;
    return index === now ? big + orb + (jt.clear + jt.nowClear) * 2 + steps * (compact ? jt.nowStepCompact : jt.nowStep) : Math.max(jt.touch, orb * 2 + jt.clear * 2 + steps * jt.beadStep);
  });
  const extra = Math.max(0, view - jt.pad - jt.tail - natural.reduce((sum, size) => sum + size, 0)) / items.length;
  let x = jt.pad;
  const orbs = natural.map((size, index): Point => {
    const at: Point = [x, height / 2 + (index % 2 ? -swing : swing)];
    x += size + extra;
    return at;
  });
  const { length, at, samples } = smooth([...orbs, [x, height / 2 + (items.length % 2 ? -swing : swing)]], 0.75);
  const perPiece = (samples.length - 1) / items.length;
  const walked = [0];
  samples.forEach(([sx, sy], index) => {
    if (index) walked.push(walked[index - 1] + Math.hypot(sx - samples[index - 1][0], sy - samples[index - 1][1]));
  });
  const beads = items.map((item, index) => {
    const open = index === now;
    const from = walked[index * perPiece] + (open ? big + jt.nowClear : orb) + jt.clear;
    const to = walked[(index + 1) * perPiece] - (index === items.length - 1 ? jt.end / 2 : orb) - jt.clear - (open ? jt.nowClear : 0);
    return item.sets.map((_, set) => {
      const share = (item.sets.length === 1 ? (from + to) / 2 : from + ((to - from) * set) / (item.sets.length - 1)) / length;
      const [bx, by] = at(share);
      return { x: bx, y: by, share };
    });
  });
  return { width: Math.max(view, x + jt.tail), height, orbs, beads, flat: [...orbs.flat(), ...beads.flat().flatMap((bead) => [bead.x, bead.y]), ...samples.flat()] };
}

export function Journey({ session, view, onScroll }: { session: Session; view: number; onScroll: (x: number) => void }) {
  const { act } = useDemo();
  const { compact, reduce } = useStage();
  const id = useSvgId();
  const { items, ex, set, beat, last, phase } = session;
  const full = phase === 'done';
  const done = (entry: PlanItem, index: number) => logKey(entry, index) in session.log;
  // After a log the light waits here until the pulse has landed, then walks on to the next step.
  const [shown, setShown] = useState({ ex, set, full });
  const seen = useRef(beat);
  useEffect(() => {
    const wait = seen.current === beat || reduce ? 0 : flight.after;
    seen.current = beat;
    if (!wait) { setShown({ ex, set, full }); return undefined; }
    const timer = setTimeout(() => setShown({ ex, set, full }), wait);
    return () => clearTimeout(timer);
  }, [ex, set, full, beat, reduce]);
  const map = useMemo(() => journeyMap(items, view, compact, shown.ex), [items, view, compact, shown.ex]);
  const here = shown.full ? 1 : map.beads[shown.ex][Math.min(shown.set, items[shown.ex].sets.length - 1)].share;

  const lit = useSharedValue(0);
  const mix = useSharedValue(1);
  const from = useSharedValue(map.flat);
  const to = useSharedValue(map.flat);
  const spots = useDerivedValue(() => (mix.value >= 1 || from.value.length !== to.value.length ? to.value : to.value.map((value, index) => from.value[index] + (value - from.value[index]) * mix.value)));
  useEffect(() => {
    const glide = { duration: reduce ? 0 : time10.sweep, easing: Easing.inOut(Easing.quad) };
    if (to.value !== map.flat) {
      from.value = spots.value;
      to.value = map.flat;
      mix.value = 0;
      mix.value = withTiming(1, glide);
    }
    lit.value = withTiming(here, glide);
  }, [map, here, reduce, lit, mix, from, to, spots]);
  const scroller = useRef<ScrollView>(null);
  const overflow = map.width > view + 1;
  useEffect(() => {
    if (overflow) scroller.current?.scrollTo({ x: Math.max(0, map.orbs[shown.ex][0] - view * 0.3), animated: !reduce });
  }, [overflow, map, shown.ex, view, reduce]);

  const beadAt = items.map((_, index) => items.length + items.slice(0, index).reduce((sum, entry) => sum + entry.sets.length, 0));
  const threadAt = items.length + items.reduce((sum, entry) => sum + entry.sets.length, 0);
  const end = map.flat.length / 2 - 1;
  return (
    <ScrollView ref={scroller} horizontal scrollEnabled={overflow} showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
      onScroll={(event) => onScroll(event.nativeEvent.contentOffset.x)} style={{ height: map.height, flexGrow: 0 }} accessibilityLabel="Your workout so far">
      <View style={{ width: map.width, height: map.height }}>
        <Svg width={map.width} height={map.height}>
          <Defs>
            {AREAS.map((area) => (
              <RadialGradient key={area} id={`${id}${area}`} cx="0.38" cy="0.34" r="0.7"><Stop offset="0" stopColor={g.white} /><Stop offset="0.5" stopColor={areaLight[area]} /><Stop offset="1" stopColor={areaLight[area]} stopOpacity={0.82} /></RadialGradient>
            ))}
            {AREAS.map((area) => (
              <RadialGradient key={area} id={`${id}${area}glow`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0.3" stopColor={areaLight[area]} stopOpacity={0.6} /><Stop offset="1" stopColor={areaLight[area]} stopOpacity={0} /></RadialGradient>
            ))}
          </Defs>
          <Trail spots={spots} first={threadAt} lit={lit} marker={!shown.full}>
            {items.map((entry, index) => {
              const { area } = EXERCISES[entry.exerciseId];
              const now = index === shown.ex && !shown.full;
              return (
                <G key={entry.key}>
                  {entry.sets.map((_, order) => (
                    <Step key={order} spots={spots} at={beadAt[index] + order} color={areaLight[area]} open={now} lit={done(entry, order)} wait={last?.ex === index && last.set === order ? flight.arrive : 0} />
                  ))}
                  <Orb spots={spots} at={index} now={now} done={entry.sets.every((_, order) => done(entry, order))} fill={`url(#${id}${area})`} glow={`url(#${id}${area}glow)`} color={areaLight[area]}
                    size={compact ? jt.orbCompact : jt.orb} big={compact ? jt.nowCompact : jt.now} />
                </G>
              );
            })}
          </Trail>
        </Svg>
        <Rider spots={spots} at={end} size={jt.end}><Icon name="circle-check" size={jt.end} color={shown.full ? g.gold : tint.bead} /></Rider>
        {items.map((entry, index) => {
          const exercise = EXERCISES[entry.exerciseId];
          const count = entry.sets.filter((_, order) => done(entry, order)).length;
          const complete = count === entry.sets.length;
          const now = index === shown.ex && !shown.full;
          const open = entry.sets.findIndex((_, order) => !done(entry, order));
          return (
            <Rider key={entry.key} spots={spots} at={index} size={jt.touch}>
              <Press selected={now} label={`Exercise ${index + 1} of ${items.length}, ${exercise.name}, ${count} of ${plural(entry.sets.length, 'set')} logged`} testID={`t10-journey-${index}`}
                onPress={() => act({ type: 'goto', ex: index, set: Math.max(0, open) })} style={w.orbTouch}>
                {complete && !now ? <Icon name="check" size={jt.check} color={tint.onMint} /> : <Txt role="strong" color={now || complete ? tint.onMint : g.ink} style={w.orbNumber}>{index + 1}</Txt>}
              </Press>
            </Rider>
          );
        })}
      </View>
    </ScrollView>
  );
}

type Spots = Readonly<SharedValue<number[]>>;

/** Something that sits on the thread and rides with it when the thread opens out. */
function Rider({ spots, at, size, children }: { spots: Spots; at: number; size: number; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: spots.value[at * 2] - size / 2 }, { translateY: spots.value[at * 2 + 1] - size / 2 }] }));
  return <Reanimated.View pointerEvents="box-none" style={[w.rider, { width: size, height: size }, style]}>{children}</Reanimated.View>;
}

/** The thread itself: faint all the way, lit up to where you are, with the bright "now" light at the head of it. */
function Trail({ spots, first, lit, marker, children }: { spots: Spots; first: number; lit: SharedValue<number>; marker: boolean; children: React.ReactNode }) {
  const drawn = useDerivedValue(() => {
    const all = spots.value;
    const last = all.length / 2 - 1;
    const step = (i: number) => Math.sqrt((all[i * 2 + 2] - all[i * 2]) ** 2 + (all[i * 2 + 3] - all[i * 2 + 1]) ** 2);
    let length = 0;
    for (let i = first; i < last; i += 1) length += step(i);
    let left = Math.min(1, Math.max(0, lit.value)) * length;
    let x = all[first * 2];
    let y = all[first * 2 + 1];
    let track = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    let light = track;
    for (let i = first; i < last; i += 1) {
      const nx = all[i * 2 + 2];
      const ny = all[i * 2 + 3];
      track += ` L${nx.toFixed(1)} ${ny.toFixed(1)}`;
      if (left > 0) {
        const long = step(i);
        const u = long > 0 ? Math.min(1, left / long) : 1;
        x = all[i * 2] + (nx - all[i * 2]) * u;
        y = all[i * 2 + 1] + (ny - all[i * 2 + 1]) * u;
        light += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        left -= long;
      }
    }
    return { track, light, x, y };
  });
  const track = useAnimatedProps(() => ({ d: drawn.value.track }));
  const light = useAnimatedProps(() => ({ d: drawn.value.light }));
  const head = useAnimatedProps(() => ({ cx: drawn.value.x, cy: drawn.value.y }));
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <G>
      <APath animatedProps={track} {...line} stroke={g.faint} strokeOpacity={0.6} strokeWidth={jt.thread} />
      <APath animatedProps={light} {...line} stroke={g.mint} strokeOpacity={0.2} strokeWidth={jt.thread * 3.4} />
      <APath animatedProps={light} {...line} stroke={g.mint} strokeWidth={jt.thread} />
      {children}
      {marker ? <G>
        <ACircle animatedProps={head} r={jt.hereGlow} fill={g.white} fillOpacity={0.16} />
        <ACircle animatedProps={head} r={jt.hereRing} fill={tint.sky} stroke={g.white} strokeWidth={2} />
        <ACircle animatedProps={head} r={jt.here} fill={g.white} />
      </G> : null}
    </G>
  );
}

/** One set. Small while its exercise is closed; opened out it is a hollow ring to do, then a filled light with a tick. */
function Step({ spots, at, color, open, lit, wait }: { spots: Spots; at: number; color: string; open: boolean; lit: boolean; wait: number }) {
  const light = useLight(lit, time10.ignite, wait);
  const near = useLight(open, time10.travel);
  // Each of these reads the spots itself: a shared value hidden inside a helper would not count as an input, and would go stale.
  const seat = useAnimatedProps(() => ({ cx: spots.value[at * 2], cy: spots.value[at * 2 + 1], r: jt.bead + near.value * (jt.openRing - jt.bead), fillOpacity: 1 - near.value, strokeOpacity: near.value }));
  const under = useAnimatedProps(() => ({ cx: spots.value[at * 2], cy: spots.value[at * 2 + 1], r: near.value * jt.openRing }));
  const core = useAnimatedProps(() => ({ cx: spots.value[at * 2], cy: spots.value[at * 2 + 1], r: light.value * (jt.beadLit + near.value * (jt.openDone - jt.beadLit)) }));
  const halo = useAnimatedProps(() => ({ cx: spots.value[at * 2], cy: spots.value[at * 2 + 1], r: 3 + light.value * (6 + near.value * 5), opacity: light.value * 0.3 }));
  const flash = useAnimatedProps(() => ({ cx: spots.value[at * 2], cy: spots.value[at * 2 + 1], r: 4 + light.value * 18, opacity: light.value * (1 - light.value) * 2.6 }));
  const tick = useAnimatedProps(() => {
    const x = spots.value[at * 2];
    const y = spots.value[at * 2 + 1];
    return { d: `M${x - 3.4} ${y + 0.2} L${x - 1} ${y + 2.7} L${x + 3.6} ${y - 2.6}`, opacity: light.value * near.value };
  });
  return (
    <G>
      <ACircle animatedProps={under} fill={tint.sky} />
      <ACircle animatedProps={seat} fill={tint.bead} stroke={tint.ring} strokeWidth={2} />
      <ACircle animatedProps={flash} fill={color} />
      <ACircle animatedProps={halo} fill={color} />
      <ACircle animatedProps={core} fill={color} />
      <APath animatedProps={tick} fill="none" stroke={tint.onMint} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

function Orb({ spots, at, now, done, fill, glow, color, size, big }: { spots: Spots; at: number; now: boolean; done: boolean; fill: string; glow: string; color: string; size: number; big: number }) {
  const near = useLight(now, time10.travel);
  const light = useLight(now || done, time10.ignite);
  const place = (all: number[], r: number, opacity = 1) => { 'worklet'; return { cx: all[at * 2], cy: all[at * 2 + 1], r, opacity }; };
  const body = useAnimatedProps(() => place(spots.value, size + near.value * (big - size)));
  const bright = useAnimatedProps(() => place(spots.value, size + near.value * (big - size), light.value * (0.84 + near.value * 0.16)));
  const halo = useAnimatedProps(() => place(spots.value, size + 6 + near.value * 12, 0.25 + light.value * 0.2 + near.value * 0.55));
  return (
    <G>
      <ACircle fill={glow} animatedProps={halo} />
      <ACircle fill={tint.orbOff} animatedProps={body} />
      <ACircle fill={color} fillOpacity={0.14} animatedProps={body} />
      <ACircle fill={fill} animatedProps={bright} />
    </G>
  );
}
