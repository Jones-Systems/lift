import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { p, Txt, useTextScale } from './kit';
import { run, settle, stride, Tap, useStill } from './motion';
import type { Column, Exercise } from './progressData';
import { g } from './progress.tokens';
import { previewText } from './textSize';

const c = g.chart;
const Drawn = Animated.createAnimatedComponent(Path);
const hopMs = 190;

/** Bar heights move from wherever they were. A bar gives a little when the athlete lands on it. */
function useTop(target: number, delay: number, landed = false) {
  const still = useStill();
  const top = useSharedValue(still ? target : 0);
  const was = useRef({ landed, target });
  useEffect(() => {
    const arrived = landed && !was.current.landed && was.current.target === target;
    was.current = { landed, target };
    if (still) top.value = target;
    else if (arrived && target > 8) top.value = withDelay(hopMs * 2 - 30, withSequence(withTiming(target - 5, run(80)), withSpring(target, stride)));
    else top.value = withDelay(delay, withTiming(target, run(650)));
  }, [delay, landed, still, target, top]);
  return top;
}

/** One lane, drawn upward from the start line. It starts under the line, so its height is exact at any size. */
function Rise({ x, high, target, color, delay, landed }: { x: number; high: number; target: number; color: string; delay: number; landed: boolean }) {
  const top = useTop(target, delay, landed);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: high - top.value, strokeOpacity: top.value < 0.5 ? 0 : 1 }));
  return <Drawn d={`M${x} ${high + c.lane / 2}V${c.lane / 2}`} fill="none" stroke={color} strokeWidth={c.lane} strokeLinecap="round"
    strokeDasharray={[high, high + c.lane * 2]} animatedProps={drawn} />;
}

/** The number that rides on a bar. Over the chosen bar it sits above the athlete. */
function Value({ text, left, wide, target, delay, chosen, hidden, headroom }: {
  text: string; left: number; wide: number; target: number; delay: number; chosen: boolean; hidden: boolean; headroom: number;
}) {
  const still = useStill();
  const top = useTop(target, delay, chosen);
  const raised = useSharedValue(chosen ? 1 : 0);
  useEffect(() => { raised.value = still ? Number(chosen) : withDelay(chosen ? 60 : 150, withTiming(Number(chosen), run(hopMs * 2 - 60))); }, [chosen, raised, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -top.value - raised.value * headroom }] }));
  if (hidden) return null;
  const size = (chosen ? c.chosenValue : c.value) * previewText;
  return (
    <Animated.View pointerEvents="none" style={[s.value, { left: left - wide / 2, width: wide }, motion]}>
      <Text maxFontSizeMultiplier={1.4} numberOfLines={1} style={[s.number, { fontSize: size, lineHeight: size * 1.3, color: chosen ? p.theme.ink : p.theme.muted }]}>{text}</Text>
    </Animated.View>
  );
}

/** The athlete stands on the chosen bar and jumps to the next one. */
function Runner({ x, top, delay, cheer }: { x: number; top: number; delay: number; cheer: boolean }) {
  const still = useStill();
  const at = useSharedValue(x);
  const ground = useSharedValue(still ? top : 0);
  const jump = useSharedValue(0);
  const squash = useSharedValue(0);
  const last = useRef(x);
  useEffect(() => {
    const moved = last.current !== x;
    last.current = x;
    if (still) { at.value = x; ground.value = top; return; }
    if (!moved) { ground.value = withDelay(delay, withTiming(top, run(650))); return; }
    at.value = withTiming(x, run(hopMs * 2, Easing.inOut(Easing.quad)));
    ground.value = withTiming(top, run(hopMs * 2, Easing.inOut(Easing.quad)));
    jump.value = withSequence(withTiming(1, run(hopMs, Easing.out(Easing.quad))), withTiming(0, run(hopMs, Easing.in(Easing.quad))));
    squash.value = withDelay(hopMs * 2, withSequence(withTiming(1, run(70)), withSpring(0, stride)));
  }, [at, delay, ground, jump, squash, still, top, x]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: at.value - c.runner / 2 }, { translateY: -ground.value - jump.value * 34 },
      { translateY: squash.value * 3 }, { scaleY: 1 - squash.value * 0.07 }, { scaleX: 1 + squash.value * 0.05 }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[s.runner, motion]}>
      <PaperFigure decorative movement="stand" size={c.runner} state={cheer ? 'celebrate' : 'still'} />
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
 * The parts of a bar are exercises in their lane colours. Tap a bar and the athlete hops over to it.
 */
export function ChartLanes({ columns, exercises, chosen, onChoose, say, spoken }: {
  columns: readonly Column[]; exercises: readonly Exercise[]; chosen: number; onChoose(index: number): void;
  /** The number over a bar. */ say(amount: number): string; /** The whole bar, read aloud. */ spoken(column: Column): string;
}) {
  const { width: screen, height: tall } = useWindowDimensions();
  const [measured, setMeasured] = useState(Math.min(screen, 440));
  const scale = Math.min(1.4, Math.max(1, useTextScale()));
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
  const headroom = c.runner * 0.88;
  const level = (index: number) => height(columns[index].amount) + (index === chosen ? headroom : 0);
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
      <View style={{ height: high + headroom + c.chosenValue * scale * 1.35 }}>
        <Sunrise high={high + headroom} />
        <Svg width={width} height={high} style={s.lanes}>
          {columns.map((column, i) => {
            const tops = exercises.map((_, k) => column.parts.slice(0, k + 1).reduce((sum, part) => sum + part, 0));
            return exercises.map((_, back) => exercises.length - 1 - back).map(k => {
              // An exercise with nothing here waits just inside the lane in front, ready to grow when it is chosen.
              const target = Math.max(0, height(tops[k]) - (column.parts[k] ? 0 : 3));
              const above = column.parts.slice(k + 1).some(part => part > 0);
              const lane = { x: x(i), high, delay: delay(i), landed: i === chosen };
              return [
                <Rise key={`${i}-${exercises[k].id}-gap`} {...lane} color={p.theme.paper} target={above && column.parts[k] ? target + c.gap : Math.max(0, target - 3)} />,
                <Rise key={`${i}-${exercises[k].id}`} {...lane} color={exercises[k].fill} target={target} />,
              ];
            });
          })}
        </Svg>
        {columns.map((column, i) => !column.amount && !column.later && i !== chosen && (
          <View key={i} pointerEvents="none" style={[s.print, { left: x(i) - c.print / 2 }]}><Icon name="footprints" size={c.print} color={p.theme.muted} /></View>
        ))}
        <Runner x={x(chosen)} top={height(columns[chosen]?.amount ?? 0)} delay={delay(chosen)} cheer={columns[chosen]?.amount === peak && columns.length > 1} />
        {columns.map((column, i) => (
          <Value key={i} text={say(column.amount)} left={x(i)} wide={Math.max(slot, wide(i) + 10)} target={height(column.amount)} delay={delay(i)}
            chosen={i === chosen} hidden={!kept.includes(i)} headroom={headroom} />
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
        <Text maxFontSizeMultiplier={1.4} onLayout={event => setFigure(event.nativeEvent.layout.width / 10)} style={[s.number, { fontSize: c.value * previewText }]}>0000000000</Text>
      </View>
      {width > measured + 1 ? <Sideways>{body}</Sideways> : body}
    </View>
  );
}

function Sideways({ children }: { children: React.ReactNode }) {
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
  print: { position: 'absolute', bottom: p.space.xxs },
  runner: { position: 'absolute', left: 0, bottom: -c.runner * 14 / 240, transformOrigin: 'bottom' },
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
