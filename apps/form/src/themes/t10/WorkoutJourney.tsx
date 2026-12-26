// The whole workout as one curved thread: a large orb for each exercise, its sets as small beads after it, and a star at
// the end. Lit so far, brightest where you are. Tap an orb to go there.
import { useEffect, useMemo, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { Circle, Defs, G, RadialGradient, Stop, Svg } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { smooth, type Curve, type Point } from '../t09t10core/curve';
import { AREAS, EXERCISES, type PlanItem } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { logKey, plural, useDemo, type Session } from '../t09t10core/store';
import { Icon, Press, Thread, Txt, useLight, useSvgId } from './kit';
import { areaLight, g, time10 } from './kit.tokens';
import { flight, jt, tint, w } from './Workout.tokens';

const ACircle = Reanimated.createAnimatedComponent(Circle);

export type JourneyMap = { width: number; height: number; curve: Curve; end: Point; orbs: Point[]; beads: { x: number; y: number; share: number }[][] };

/** Where every orb and bead sits. Spreads to fill the width; grows past it (and scrolls) only when it must. */
export function journeyMap(items: readonly PlanItem[], view: number, compact: boolean): JourneyMap {
  const height = compact ? jt.heightCompact : jt.height;
  const swing = compact ? jt.swingCompact : jt.swing;
  const now = compact ? jt.nowCompact : jt.now;
  const orb = compact ? jt.orbCompact : jt.orb;
  const natural = items.map((item) => Math.max(jt.touch, now + orb + jt.clear * 2 + (item.sets.length - 1) * jt.beadStep));
  const extra = Math.max(0, view - jt.pad - jt.tail - natural.reduce((sum, size) => sum + size, 0)) / items.length;
  let x = jt.pad;
  const orbs = natural.map((size, index): Point => {
    const at: Point = [x, height / 2 + (index % 2 ? -swing : swing)];
    x += size + extra;
    return at;
  });
  const end: Point = [x, height / 2 + (items.length % 2 ? -swing : swing)];
  const curve = smooth([...orbs, end], 0.75);
  const perPiece = (curve.samples.length - 1) / items.length;
  const walked = [0];
  curve.samples.forEach(([sx, sy], index) => {
    if (index) walked.push(walked[index - 1] + Math.hypot(sx - curve.samples[index - 1][0], sy - curve.samples[index - 1][1]));
  });
  const beads = items.map((item, index) => {
    const last = index === items.length - 1;
    const from = walked[index * perPiece] + now + jt.clear;
    const to = walked[(index + 1) * perPiece] - (last ? jt.star / 2 : orb) - jt.clear;
    return item.sets.map((_, set) => {
      const share = (item.sets.length === 1 ? (from + to) / 2 : from + ((to - from) * set) / (item.sets.length - 1)) / curve.length;
      const [bx, by] = curve.at(share);
      return { x: bx, y: by, share };
    });
  });
  return { width: Math.max(view, x + jt.tail), height, curve, end, orbs, beads };
}

export function Journey({ session, map, view, onScroll }: { session: Session; map: JourneyMap; view: number; onScroll: (x: number) => void }) {
  const { act } = useDemo();
  const { compact, reduce } = useStage();
  const id = useSvgId();
  const { items, ex, set, beat, last, phase } = session;
  const done = (entry: PlanItem, index: number) => logKey(entry, index) in session.log;
  const full = phase === 'done';
  const here = full ? 1 : map.beads[ex][set].share;
  const lit = useSharedValue(reduce ? here : 0);
  const seen = useRef(beat);
  const scroller = useRef<ScrollView>(null);
  const overflow = map.width > view + 1;
  useEffect(() => {
    // After a log the light waits for the pulse to land, then walks on to the next bead.
    const wait = seen.current === beat ? 0 : flight.after;
    seen.current = beat;
    lit.value = reduce ? here : withDelay(wait, withTiming(here, { duration: time10.sweep, easing: Easing.inOut(Easing.quad) }));
    if (!overflow) return undefined;
    const timer = setTimeout(() => scroller.current?.scrollTo({ x: Math.max(0, map.orbs[ex][0] - view * 0.36), animated: !reduce }), wait);
    return () => clearTimeout(timer);
  }, [here, beat, reduce, lit, overflow, map, ex, view]);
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
          <Thread curve={map.curve} lit={lit} width={jt.thread} pulse={false} />
          {items.map((entry, index) => {
            const { area } = EXERCISES[entry.exerciseId];
            const [x, y] = map.orbs[index];
            return (
              <G key={entry.key}>
                {map.beads[index].map((bead, order) => (
                  <Bead key={order} x={bead.x} y={bead.y} color={areaLight[area]} lit={done(entry, order)} wait={last?.ex === index && last.set === order ? flight.arrive : 0} />
                ))}
                <Orb x={x} y={y} now={index === ex && !full} done={entry.sets.every((_, order) => done(entry, order))} fill={`url(#${id}${area})`} glow={`url(#${id}${area}glow)`} color={areaLight[area]} size={compact ? jt.orbCompact : jt.orb} big={compact ? jt.nowCompact : jt.now} />
              </G>
            );
          })}
          {full ? null : <Here curve={map.curve} at={lit} />}
        </Svg>
        <View pointerEvents="none" style={[w.star, { left: map.end[0] - jt.star / 2, top: map.end[1] - jt.star / 2 }]}><Icon name="star" size={jt.star} color={full ? g.gold : tint.bead} /></View>
        {items.map((entry, index) => {
          const exercise = EXERCISES[entry.exerciseId];
          const count = entry.sets.filter((_, order) => done(entry, order)).length;
          const complete = count === entry.sets.length;
          const now = index === ex && !full;
          const open = entry.sets.findIndex((_, order) => !done(entry, order));
          return (
            <Press key={entry.key} selected={now} label={`Exercise ${index + 1} of ${items.length}, ${exercise.name}, ${count} of ${plural(entry.sets.length, 'set')} logged`} testID={`t10-journey-${index}`}
              onPress={() => act({ type: 'goto', ex: index, set: Math.max(0, open) })}
              style={[w.orbTouch, { left: map.orbs[index][0] - jt.touch / 2, top: map.orbs[index][1] - jt.touch / 2 }]}>
              {complete && !now ? <Icon name="check" size={jt.check} color={tint.onMint} /> : <Txt role="strong" color={now || complete ? tint.onMint : g.ink} style={{ fontSize: jt.check, lineHeight: jt.check + 5 }}>{index + 1}</Txt>}
            </Press>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** The brightest point: the set on screen. It rides the thread, so moving on is something you can watch. */
function Here({ curve, at }: { curve: Curve; at: SharedValue<number> }) {
  const flat = curve.samples.flatMap(([x, y]) => [x, y]);
  const { length } = curve;
  const spot = useAnimatedProps(() => {
    let left = at.value * length;
    let i = 0;
    let x = flat[0];
    let y = flat[1];
    while (i * 2 + 3 < flat.length) {
      const dx = flat[i * 2 + 2] - flat[i * 2];
      const dy = flat[i * 2 + 3] - flat[i * 2 + 1];
      const step = Math.sqrt(dx * dx + dy * dy);
      const u = step > 0 ? Math.min(1, left / step) : 1;
      x = flat[i * 2] + dx * u;
      y = flat[i * 2 + 1] + dy * u;
      if (left <= step) break;
      left -= step;
      i += 1;
    }
    return { cx: x, cy: y };
  });
  return <G><ACircle r={jt.hereGlow} fill={g.white} fillOpacity={0.2} animatedProps={spot} /><ACircle r={jt.here + 3} fill={g.white} fillOpacity={0.3} animatedProps={spot} /><ACircle r={jt.here} fill={g.white} animatedProps={spot} /></G>;
}

/** A set. Dark until logged, then it catches light with one small flash. */
function Bead({ x, y, color, lit, wait }: { x: number; y: number; color: string; lit: boolean; wait: number }) {
  const light = useLight(lit, time10.ignite, wait);
  const core = useAnimatedProps(() => ({ r: jt.beadLit * light.value, opacity: light.value > 0.01 ? 1 : 0 }));
  const halo = useAnimatedProps(() => ({ r: 3 + light.value * 7, opacity: light.value * 0.32 }));
  const flash = useAnimatedProps(() => ({ r: 4 + light.value * 16, opacity: light.value * (1 - light.value) * 2.6 }));
  return (
    <G>
      <Circle cx={x} cy={y} r={jt.bead} fill={tint.bead} />
      <ACircle cx={x} cy={y} fill={color} animatedProps={flash} />
      <ACircle cx={x} cy={y} fill={color} animatedProps={halo} />
      <ACircle cx={x} cy={y} fill={color} animatedProps={core} />
    </G>
  );
}

function Orb({ x, y, now, done, fill, glow, color, size, big }: { x: number; y: number; now: boolean; done: boolean; fill: string; glow: string; color: string; size: number; big: number }) {
  const near = useLight(now, time10.travel);
  const light = useLight(now || done, time10.ignite, done && !now ? flight.arrive : 0);
  const body = useAnimatedProps(() => ({ r: size + near.value * (big - size) }));
  const bright = useAnimatedProps(() => ({ r: size + near.value * (big - size), opacity: light.value * (0.84 + near.value * 0.16) }));
  const halo = useAnimatedProps(() => ({ r: size + 6 + near.value * 12, opacity: 0.25 + light.value * 0.2 + near.value * 0.55 }));
  return (
    <G>
      <ACircle cx={x} cy={y} fill={glow} animatedProps={halo} />
      <ACircle cx={x} cy={y} fill={tint.orbOff} animatedProps={body} />
      <ACircle cx={x} cy={y} fill={color} fillOpacity={0.14} animatedProps={body} />
      <ACircle cx={x} cy={y} fill={fill} animatedProps={bright} />
    </G>
  );
}
