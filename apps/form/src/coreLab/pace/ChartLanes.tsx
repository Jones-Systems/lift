import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { p, Txt, useTextScale } from './kit';
import { run, settle, Tap, useStill } from './motion';
import type { Column, Exercise } from './progressData';
import { g } from './progress.tokens';
import { previewText } from './textSize';

const c = g.chart;
const Drawn = Animated.createAnimatedComponent(Path);

/** Bar heights move from wherever they were. */
function useTop(target: number, delay: number) {
  const still = useStill();
  const top = useSharedValue(still ? target : 0);
  useEffect(() => { top.value = still ? target : withDelay(delay, withTiming(target, run(650))); }, [delay, still, target, top]);
  return top;
}

/** One lane, drawn upward from the start line. It starts under the line, so its height is exact at any size. */
function Rise({ x, high, target, color, delay }: { x: number; high: number; target: number; color: string; delay: number }) {
  const top = useTop(target, delay);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: high - top.value, strokeOpacity: top.value < 0.5 ? 0 : 1 }));
  return <Drawn d={`M${x} ${high + c.lane / 2}V${c.lane / 2}`} fill="none" stroke={color} strokeWidth={c.lane} strokeLinecap="round"
    strokeDasharray={[high, high + c.lane * 2]} animatedProps={drawn} />;
}

/** The number that rides on a bar. The chosen one is larger. */
function Value({ text, left, wide, room, target, delay, chosen, hidden }: {
  text: string; left: number; wide: number; /** The whole chart, which no number may leave. */ room: number; target: number; delay: number; chosen: boolean; hidden: boolean;
}) {
  const top = useTop(target, delay);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -top.value }] }));
  if (hidden) return null;
  // A phone scales this text itself, up to the same limit.
  const size = (chosen ? c.chosenValue : c.value) * Math.min(c.grow, previewText);
  return (
    <Animated.View pointerEvents="none" style={[s.value, { left: Math.max(p.space.xxs, Math.min(room - wide - p.space.xxs, left - wide / 2)), width: wide }, motion]}>
      <Text maxFontSizeMultiplier={c.grow} numberOfLines={1} style={[s.number, { fontSize: size, lineHeight: size * 1.3, color: chosen ? p.theme.ink : p.theme.muted }]}>{text}</Text>
    </Animated.View>
  );
}

/** A pale morning sun that comes up behind the bars when the chart opens. */
function Sunrise({ high }: { high: number }) {
  const still = useStill();
  // Low enough to be whole at the top, and cut only by the start line.
  const size = Math.min(c.sun, high + c.sunDrop);
  const down = useSharedValue(still ? 0 : 1);
  useEffect(() => { down.value = still ? 0 : withDelay(80, withSpring(0, settle)); }, [down, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * 90 }] }));
  return (
    <View pointerEvents="none" style={[s.sky, { height: high }]}>
      <Animated.View style={[s.sun, { width: size, height: size, borderRadius: size / 2 }, motion]} />
    </View>
  );
}

/**
 * Lanes that rise from the start line, one for each day, week or month, with their numbers above them.
 * The parts of a bar are exercises in their lane colours. Tap a bar to read it.
 */
export function ChartLanes({ columns, exercises, chosen, onChoose, say, spoken }: {
  columns: readonly Column[]; exercises: readonly Exercise[]; chosen: number; onChoose(index: number): void;
  /** The number over a bar. */ say(amount: number): string; /** The whole bar, read aloud. */ spoken(column: Column): string;
}) {
  const { width: screen, height: tall } = useWindowDimensions();
  const [measured, setMeasured] = useState(Math.min(screen, 440));
  const scale = Math.min(c.grow, Math.max(1, useTextScale()));
  const high = tall < c.small ? c.highSmall : c.high;
  // Many months scroll sideways, starting at the newest, before the lanes get too narrow to tap.
  const width = Math.max(measured, columns.length * c.slot * Math.min(1.2, scale) + c.edge * 2);
  const slot = (width - c.edge * 2) / Math.max(1, columns.length);
  const x = (index: number) => Math.round(c.edge + slot * (index + 0.5));
  const peak = Math.max(...columns.map(column => column.amount), 1);
  const height = (amount: number) => Math.round(amount / peak * high);
  const best = columns.findIndex(column => column.amount === peak);
  const delay = (index: number) => index * 38;
  // Typefaces differ, so the room each number needs comes from the drawn width of its own figures.
  const [figure, setFigure] = useState(c.value * scale * 0.62);
  const wide = (index: number) => [...say(columns[index].amount)].reduce((sum, mark) => sum + (/\d/.test(mark) ? figure : figure * 0.5), 0) * (index === chosen ? c.chosenValue / c.value : 1) + 2;
  const level = (index: number) => height(columns[index].amount);
  // When the numbers can't all fit, the chosen, best and current bars keep theirs first. A tap shows any other.
  const kept: number[] = [];
  for (const index of [chosen, best, columns.findIndex(column => column.current), ...columns.keys()]) {
    if (index < 0 || !columns[index]?.amount || kept.includes(index)) continue;
    const clash = kept.some(other => Math.abs(x(other) - x(index)) < (wide(other) + wide(index)) / 2 && Math.abs(level(other) - level(index)) < c.value * scale * 1.4);
    if (!clash) kept.push(index);
  }
  const axis = Math.min(1.3, scale);
  const body = (
    <View style={{ width }}>
      <View style={{ height: high + c.chosenValue * scale * 1.35 }}>
        <Sunrise high={high + c.sunRoom} />
        <Svg width={width} height={high} style={s.lanes}>
          {columns.map((column, i) => {
            const tops = exercises.map((_, k) => column.parts.slice(0, k + 1).reduce((sum, part) => sum + part, 0));
            return exercises.map((_, back) => exercises.length - 1 - back).map(k => {
              // An exercise with nothing here waits just inside the lane in front, ready to grow when it is chosen.
              const target = Math.max(0, height(tops[k]) - (column.parts[k] ? 0 : 3));
              const above = column.parts.slice(k + 1).some(part => part > 0);
              const lane = { x: x(i), high, delay: delay(i) };
              return [
                <Rise key={`${i}-${exercises[k].id}-gap`} {...lane} color={p.theme.paper} target={above && column.parts[k] ? target + c.gap : Math.max(0, target - 3)} />,
                <Rise key={`${i}-${exercises[k].id}`} {...lane} color={exercises[k].fill} target={target} />,
              ];
            });
          })}
        </Svg>
        {columns.map((column, i) => !column.amount && !column.later && i !== chosen && (
          <View key={i} pointerEvents="none" style={[s.none, { left: x(i) - c.none / 2 }]} />
        ))}
        {columns.map((column, i) => (
          <Value key={i} text={say(column.amount)} room={width} left={x(i)} wide={Math.max(slot, wide(i) + 10)} target={height(column.amount)} delay={delay(i)}
            chosen={i === chosen} hidden={!kept.includes(i)} />
        ))}
      </View>
      <View pointerEvents="none" style={s.ground}>
        {columns.slice(1).map((_, i) => <View key={i} style={[s.tick, { left: c.edge + slot * (i + 1) - c.tick / 2 }]} />)}
      </View>
      <View style={{ height: c.axis * axis }} />
      <View style={[StyleSheet.absoluteFill, s.targets]}>
        {columns.map((column, i) => (
          <Tap key={i} role="radio" label={spoken(column)} state={{ checked: i === chosen }} feel="selection" onPress={() => onChoose(i)} style={[s.target, { width: slot }]} give={0.94}
            testID={`bar-${i}`}>
            <View style={[s.day, i === chosen && s.dayChosen]}>
              <Text maxFontSizeMultiplier={1.3} numberOfLines={1}
                style={[s.axis, { fontSize: c.value * (previewText > 1 ? axis : 1) }, column.current && s.now, i === chosen && s.axisChosen]}>
                {column.label}
              </Text>
            </View>
          </Tap>
        ))}
      </View>
    </View>
  );
  return (
    <View style={s.bleed} onLayout={event => setMeasured(event.nativeEvent.layout.width)} accessibilityRole="radiogroup" accessibilityLabel="Chart. Choose a bar to read it.">
      <View style={s.measure} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text maxFontSizeMultiplier={c.grow} onLayout={event => setFigure(event.nativeEvent.layout.width / 10)} style={[s.number, { fontSize: c.value * Math.min(c.grow, previewText) }]}>0000000000</Text>
      </View>
      {width > measured + 1 ? <Sideways>{body}</Sideways> : body}
    </View>
  );
}

/** A wide chart that scrolls sideways and opens at the newest end. */
export function Sideways({ children }: { children: ReactNode }) {
  const ref = useRef<ScrollView>(null);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}>{children}</ScrollView>;
}

/** The chosen bar in words, for people who would rather read than look. */
export function Readout({ title, detail, parts = [], onPress, hint }: {
  title: string; detail: string; parts?: readonly { name: string; amount: string; color: string }[]; onPress?(): void; hint?: string;
}) {
  const words = (
    <View style={s.words}>
      <Txt role="strong" live>{title}</Txt>
      <Txt role="detail" color={p.theme.muted}>{detail}</Txt>
      {parts.length > 1 && <View style={s.parts}>
        {parts.map(({ name, amount, color }) => (
          <View key={name} style={s.part}><View style={[s.bead, { backgroundColor: color }]} /><Txt role="small">{name} {amount}</Txt></View>
        ))}
      </View>}
    </View>
  );
  if (!onPress) return <View style={s.readout}>{words}</View>;
  return (
    <Tap label={[title, detail, ...parts.map(part => `${part.name} ${part.amount}`)].join('. ')} hint={hint} onPress={onPress} style={s.readout} testID="read-bar">
      {words}<Icon name="chevron-right" size={p.size.icon} color={p.theme.accent} />
    </Tap>
  );
}

const s = StyleSheet.create({
  measure: { position: 'absolute', opacity: 0, alignItems: 'flex-start' },
  bleed: { marginHorizontal: -p.space.l },
  sky: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  sun: { position: 'absolute', right: c.sunRight, bottom: -c.sunDrop, backgroundColor: p.color.sunBed },
  lanes: { position: 'absolute', left: 0, bottom: 0 },
  none: { position: 'absolute', bottom: p.space.xs, width: c.none, height: c.none, borderRadius: c.none / 2, backgroundColor: p.theme.line },
  value: { position: 'absolute', bottom: p.space.xxs, alignItems: 'center' },
  number: { fontFamily: p.font.figure, textAlign: 'center' },
  ground: { height: c.ground, backgroundColor: p.theme.soft },
  tick: { position: 'absolute', top: 0, bottom: 0, width: c.tick, backgroundColor: p.theme.paper },
  targets: { flexDirection: 'row', paddingHorizontal: c.edge },
  target: { justifyContent: 'flex-end', alignItems: 'center' },
  day: { paddingHorizontal: p.space.s, paddingVertical: p.space.xxs, borderRadius: p.radius.pill, alignItems: 'center' },
  dayChosen: { backgroundColor: p.theme.ink },
  axis: { fontFamily: p.theme.body, color: p.theme.muted, textAlign: 'center' },
  now: { fontFamily: p.theme.bold, color: p.theme.accent },
  axisChosen: { fontFamily: p.theme.bold, color: p.theme.paper },
  readout: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.button, paddingVertical: p.space.s, paddingHorizontal: p.space.l, borderRadius: p.radius.xl, backgroundColor: p.theme.soft },
  words: { flex: 1 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.m },
  part: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  bead: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot / 2 },
});
