// A workout as a wandering pencil trail: a big painted mark for each exercise, small dots between them for its sets.
// Every set done paints its stretch of the path and its dot.
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Reanimated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { type Session, type Spot } from '../core/model';
import { EXERCISES } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { Tap, Txt, useBox, useGrow, useMotion } from './base';
import { DECIDED, InkDraw } from './ink';
import { blot, jitter, smooth, wobbleCircle, type Point } from './paths';
import { areaColor, c, size, sp, time } from './tokens';

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);
const MARK = 34;
const DOT = 13;
const TALL = 60;
const NAME = 18;
/** Closer than this, names under the marks would run into one another. */
const NAME_ROOM = 44;

export type TrailProps = {
  session: Pick<Session, 'items' | 'at'>;
  /** Goes to an exercise: its first set still to do, or its first set. Without it the trail is only a drawing. */
  onPick?: (at: Spot) => void;
  /** Writes each exercise's short name under its mark, where there is room. Adds 18 to the height. */
  names?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Trail({ session, onPick, names = false, style }: TrailProps) {
  const [box, onLayout] = useBox();
  const grow = useGrow(1.2);
  const { large } = useThemeText();
  const { items, at } = session;
  const art = useMemo(() => {
    const natural = items.reduce((sum, item) => sum + MARK + item.sets.length * DOT, 0);
    const stretch = Math.max(0.62, Math.min(1.7, (box.w - 6) / natural));
    let x = 3;
    let n = 0;
    const height = (px: number) => TALL / 2 + Math.sin(px / 34) * 9 + jitter(5, n) * 2;
    const stops = items.map((item) => {
      const mark: Point = [x + (MARK * stretch) / 2, 0];
      x += MARK * stretch;
      n += 1;
      const dots = item.sets.map((): Point => { const p: Point = [x + (DOT * stretch) / 2, 0]; x += DOT * stretch; return p; });
      const lift = ([px]: Point): Point => [px, height(px)];
      return { mark: lift(mark), dots: dots.map(lift) };
    });
    const points = stops.flatMap((stop) => [stop.mark, ...stop.dots]);
    const near = Math.min(...stops.slice(1).map((stop, i) => stop.mark[0] - stops[i].mark[0]), Infinity);
    return { stops, points, path: smooth(points), r: Math.min(17, 15.5 * stretch), near };
  }, [items, box.w]);
  /** The stretch of path that leads to each point is painted once that set, or the exercise before that mark, is done. */
  const painted = items.flatMap((item, i) => [
    { color: areaColor(items[Math.max(0, i - 1)].exerciseId), done: i > 0 && items[i - 1].sets.every((set) => set.done) },
    ...item.sets.map((set) => ({ color: areaColor(item.exerciseId), done: set.done })),
  ]);
  const before = useRef(painted.filter((stretch) => stretch.done).length).current;
  const named = names && !large && art.near >= NAME_ROOM;
  const height = named ? TALL + NAME : TALL;
  return (
    <View onLayout={onLayout} style={[{ height }, style]}>
      {box.w ? (
        <Svg width={box.w} height={height} style={StyleSheet.absoluteFill}>
          <InkDraw d={art.path} color={c.pencilPale} width={1.8} duration={700} />
          {painted.map((stretch, k) => (k ? (
            <InkDraw key={k} d={smooth([art.points[k - 1], art.points[k]])} on={stretch.done} color={stretch.color.mid} width={6} opacity={0.62} delay={k <= before + 1 ? k * 45 : 0} duration={260} />
          ) : null))}
          {art.stops.map((stop, i) => {
            const item = items[i];
            const color = areaColor(item.exerciseId);
            const done = item.sets.every((set) => set.done);
            const here = i === at.item;
            const { r } = art;
            return (
              <G key={item.key}>
                <G transform={`translate(${stop.mark[0] - r} ${stop.mark[1] - r})`}>
                  <Path d={blot(r * 2, r * 2, i + 3, 0.07, 10)} fill={c.paper} />
                  <Path d={blot(r * 2, r * 2, i + 3, 0.07, 10)} fill={done ? color.mid : color.wash} stroke={color.mid} strokeWidth={1.2} />
                  {here ? <G transform="translate(-3 -3)"><InkDraw key={at.item} d={wobbleCircle(r * 2 + 6, r * 2 + 6, i + 4)} width={2.2} duration={360} /></G> : null}
                </G>
                {stop.dots.map(([x, y], s) => <Dot key={s} x={x} y={y} done={item.sets[s].done} here={here && s === at.set} color={color} />)}
              </G>
            );
          })}
        </Svg>
      ) : null}
      {box.w ? art.stops.map((stop, i) => {
        const item = items[i];
        const { name, short } = EXERCISES[item.exerciseId];
        const left = item.sets.filter((set) => !set.done).length;
        const here = i === at.item;
        const target = { left: stop.mark[0] - size.target / 2, top: stop.mark[1] - size.target / 2 };
        const mark = <Txt role="tab" maxFontSizeMultiplier={grow}>{i + 1}</Txt>;
        const label = named ? <View pointerEvents="none" style={styles.name}><Txt role="tab" align="center" numberOfLines={1} color={here ? c.ink : c.pencil}>{short}</Txt></View> : null;
        if (!onPick) return <View key={item.key} pointerEvents="none" style={[styles.mark, target]}>{mark}{label}</View>;
        const open = item.sets.findIndex((set) => !set.done);
        return (
          <Tap key={item.key} accessibilityLabel={`${name}, ${left ? `${item.sets.length - left} of ${item.sets.length} sets done` : 'done'}`} accessibilityState={{ selected: here }}
            onPress={() => onPick({ item: i, set: Math.max(0, open) })} style={[styles.mark, target]}>{mark}{label}</Tap>
        );
      }) : null}
    </View>
  );
}

/** One set: a pencil ring, then a dab of paint that lands heavy and settles. */
function Dot({ x, y, done, here, color }: { x: number; y: number; done: boolean; here: boolean; color: { mid: string; deep: string } }) {
  const { reduceMotion } = useMotion();
  const r = done ? 5 : here ? 5.6 : 4.2;
  const reach = useSharedValue<number>(r);
  const was = useRef(done);
  useEffect(() => {
    if (done && !was.current && !reduceMotion) reach.value = 13;
    was.current = done;
    reach.value = reduceMotion ? r : withTiming(r, { duration: time.settle, easing: DECIDED });
  }, [done, r, reach, reduceMotion]);
  const props = useAnimatedProps(() => ({ r: reach.value }));
  return <AnimatedCircle cx={x} cy={y} r={r} animatedProps={props} fill={done ? color.mid : c.paper} stroke={here ? c.ink : done ? color.deep : c.pencil} strokeWidth={here ? 2.2 : 1.3} />;
}

const styles = StyleSheet.create({
  mark: { position: 'absolute', width: sp[48], height: sp[48], alignItems: 'center', justifyContent: 'center' },
  name: { position: 'absolute', top: sp[44], left: -sp[12], right: -sp[12], alignItems: 'center' },
});
