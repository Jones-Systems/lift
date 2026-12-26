// A workout as a wandering pencil trail: a big painted mark for each exercise, small dots between them for its sets.
import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { type Session, type Spot } from '../core/model';
import { EXERCISES } from '../core/library';
import { Tap, Txt, useBox, useGrow } from './base';
import { InkDraw } from './ink';
import { blot, jitter, smooth, wobbleCircle, type Point } from './paths';
import { areaColor, c, size, sp } from './tokens';

const MARK = 34;
const DOT = 13;
const TALL = 60;

export type TrailProps = {
  session: Pick<Session, 'items' | 'at'>;
  /** Goes to an exercise: its first set still to do, or its first set. Without it the trail is only a drawing. */
  onPick?: (at: Spot) => void;
  style?: StyleProp<ViewStyle>;
};
export function Trail({ session, onPick, style }: TrailProps) {
  const [box, onLayout] = useBox();
  const grow = useGrow(1.2);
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
    return { stops, path: smooth(stops.flatMap((stop) => [stop.mark, ...stop.dots])), r: Math.min(17, 15.5 * stretch) };
  }, [items, box.w]);
  return (
    <View onLayout={onLayout} style={[{ height: TALL }, style]}>
      {box.w ? (
        <Svg width={box.w} height={TALL} style={StyleSheet.absoluteFill}>
          <InkDraw d={art.path} color={c.pencilPale} width={1.8} duration={700} />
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
                  {here ? <Path d={wobbleCircle(r * 2 + 6, r * 2 + 6, i + 4)} transform="translate(-3 -3)" fill="none" stroke={c.ink} strokeWidth={2} strokeLinecap="round" /> : null}
                </G>
                {stop.dots.map(([x, y], s) => {
                  const set = item.sets[s];
                  const now = here && s === at.set;
                  return <Circle key={s} cx={x} cy={y} r={now ? 5.6 : 4.2} fill={set.done ? color.mid : c.paper} stroke={now ? c.ink : set.done ? color.deep : c.pencil} strokeWidth={now ? 2.2 : 1.3} />;
                })}
              </G>
            );
          })}
        </Svg>
      ) : null}
      {box.w ? art.stops.map((stop, i) => {
        const item = items[i];
        const left = item.sets.filter((set) => !set.done).length;
        const target = { left: stop.mark[0] - size.target / 2, top: stop.mark[1] - size.target / 2 };
        const mark = <Txt role="tab" maxFontSizeMultiplier={grow}>{i + 1}</Txt>;
        if (!onPick) return <View key={item.key} pointerEvents="none" style={[styles.mark, target]}>{mark}</View>;
        const open = item.sets.findIndex((set) => !set.done);
        return (
          <Tap key={item.key} accessibilityLabel={`${EXERCISES[item.exerciseId].name}, ${left ? `${item.sets.length - left} of ${item.sets.length} sets done` : 'done'}`} accessibilityState={{ selected: i === at.item }}
            onPress={() => onPick({ item: i, set: Math.max(0, open) })} style={[styles.mark, target]}>{mark}</Tap>
        );
      }) : null}
    </View>
  );
}

const styles = StyleSheet.create({ mark: { position: 'absolute', width: sp[48], height: sp[48], alignItems: 'center', justifyContent: 'center' } });
