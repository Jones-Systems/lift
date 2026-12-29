import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { p, Txt, useTextScale } from './kit';
import { run, Tap, useStill } from './motion';
import type { Column } from './progressData';
import { g } from './progress.tokens';
import { previewText } from './textSize';

const c = g.bars;

/** Moves from wherever it was to a new height. */
function useRise(target: number, delay: number) {
  const still = useStill();
  const top = useSharedValue(still ? target : 0);
  useEffect(() => { top.value = still ? target : withDelay(delay, withTiming(target, run(620))); }, [delay, still, target, top]);
  return top;
}

/** One slim bar rising from the line, with its number riding on it. */
function Bar({ target, behind, high, delay, color, chosen, text, behindText, wide }: {
  target: number; /** The same day a week before, as a pale bar at its back. */ behind: number; high: number; delay: number; color: string; chosen: boolean; text?: string; behindText?: string; wide: number;
}) {
  const still = useStill();
  const top = useRise(target, delay);
  const strong = useSharedValue(chosen ? 1 : c.quiet);
  useEffect(() => { strong.value = withTiming(chosen ? 1 : c.quiet, run(still ? 0 : 200)); }, [chosen, still, strong]);
  const bar = useAnimatedStyle(() => ({ opacity: strong.value, transform: [{ translateY: high - top.value }] }));
  const number = useAnimatedStyle(() => ({ transform: [{ translateY: -top.value }] }));
  // A phone scales this text itself, up to the same limit.
  const size = c.value * Math.min(c.grow, previewText);
  return (
    <View pointerEvents="none" style={[s.column, { height: high }]}>
      {behind > 0 && <View style={[s.behind, { height: behind }]} />}
      <View style={s.clip}><Animated.View style={[s.bar, { height: high, backgroundColor: color }, bar]} /></View>
      {!text && !!behindText && (
        <View style={[s.value, { width: wide, bottom: behind + p.space.xxs }]}>
          <Text maxFontSizeMultiplier={c.grow} numberOfLines={1} style={[s.number, { fontSize: size, lineHeight: size * 1.35 }]}>{behindText}</Text>
        </View>
      )}
      {!!text && (
        <Animated.View style={[s.value, { width: wide }, number]}>
          <Text maxFontSizeMultiplier={c.grow} numberOfLines={1} style={[s.number, { fontSize: size, lineHeight: size * 1.35 }, chosen && s.numberOn]}>{text}</Text>
        </Animated.View>
      )}
    </View>
  );
}

/** Slim bars, one for each day, week or month, with their numbers above them. Tap one to read it. */
export function ChartWeight({ columns, behind, behindName, color, chosen, onChoose, say, spoken }: {
  columns: readonly Column[]; /** Earlier amounts to stand behind the bars, and what to call them. */ behind?: readonly number[]; behindName?: string; color: string; chosen: number; onChoose(index: number): void;
  /** The number over a bar. */ say(amount: number): string; /** The whole bar, read aloud. */ spoken(column: Column): string;
}) {
  const { width: screen, height: tall } = useWindowDimensions();
  const [measured, setMeasured] = useState(Math.min(screen, 440) - p.space.l * 2);
  const scale = Math.min(c.grow, Math.max(1, useTextScale()));
  const high = tall < c.small ? c.highSmall : c.high;
  // Many months scroll sideways, starting at the newest, before the bars get too narrow to tap.
  const slot = Math.max(measured / Math.max(1, columns.length), c.slot * Math.min(1.3, scale));
  const past = behind?.some(amount => amount > 0) ? behind : undefined;
  const peak = Math.max(...columns.map(column => column.amount), ...past ?? [], 1);
  const height = (amount: number) => amount ? Math.max(c.least, Math.round(amount / peak * high)) : 0;
  const width = (text: string) => [...text].reduce((sum, mark) => sum + (/\d/.test(mark) ? 0.6 : 0.35), 0) * c.value * scale;
  const body = (
    <View style={[s.row, { width: slot * columns.length, paddingTop: c.value * scale * 1.5 }]}>
      <View style={[s.ground, { top: c.value * scale * 1.5 + high }]} />
      {columns.map((column, i) => {
        const on = i === chosen;
        const text = say(column.amount);
        const crowded = width(text) > slot && !on && Math.abs(i - chosen) < 2;
        return (
          <Tap key={column.from} role="radio" label={spoken(column)} state={{ checked: on }} feel="selection" onPress={() => onChoose(i)} style={[s.slot, { width: slot }]} give={0.97} testID={`bar-${i}`}>
            <Bar target={height(column.amount)} behind={height(past?.[i] ?? 0)} high={high} delay={i * 40} color={color} chosen={on} wide={Math.max(slot, width(text) + p.space.s)}
              text={column.amount && !crowded ? text : undefined} behindText={past?.[i] && !column.amount ? say(past[i]) : undefined} />
            <Text maxFontSizeMultiplier={1.3} numberOfLines={1}
              style={[s.axis, { fontSize: c.value * Math.min(1.3, previewText) }, column.current && s.now, on && s.axisOn]}>{column.label}</Text>
            <View style={[s.under, on && s.underOn]} />
          </Tap>
        );
      })}
    </View>
  );
  return (
    <View onLayout={event => setMeasured(event.nativeEvent.layout.width)} accessibilityRole="radiogroup" accessibilityLabel="Chart. Choose a bar to read it.">
      {past && <View style={s.legend}><View style={s.swatch} /><Txt role="small" color={p.theme.muted}>{behindName}</Txt></View>}
      {slot * columns.length > measured + 1 ? <Sideways>{body}</Sideways> : body}
    </View>
  );
}

/** A wide chart that scrolls sideways and opens at the newest end. */
export function Sideways({ children }: { children: ReactNode }) {
  const ref = useRef<ScrollView>(null);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.bled} onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}>{children}</ScrollView>;
}

export type Part = { id: string; name: string; amount: number; color: string };
/** What the chosen bar is made of: one thin line in the colours of its exercises, each named with its amount. */
export function Split({ parts, say }: { parts: readonly Part[]; say(amount: number): string }) {
  return (
    <View style={s.split}>
      <View style={s.line} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {parts.map(part => <Share key={part.id} amount={part.amount} color={part.color} />)}
      </View>
      <View style={s.parts}>
        {parts.map(part => (
          <View key={part.id} style={s.part} accessible accessibilityLabel={`${part.name}, ${say(part.amount)}`}>
            <View style={[s.dot, { backgroundColor: part.color }]} />
            <Txt role="detail">{part.name} <Txt role="detail" color={p.theme.muted}>{say(part.amount)}</Txt></Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

function Share({ amount, color }: { amount: number; color: string }) {
  const still = useStill();
  const share = useSharedValue(still ? amount : 0);
  useEffect(() => { share.value = still ? amount : withTiming(amount, run(420)); }, [amount, share, still]);
  const size = useAnimatedStyle(() => ({ flexGrow: Math.max(0.001, share.value) }));
  return <Animated.View style={[s.share, { backgroundColor: color }, size]} />;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row' },
  bleed: { marginHorizontal: -p.space.l, flexGrow: 0 },
  bled: { paddingHorizontal: p.space.l },
  ground: { position: 'absolute', left: 0, right: 0, height: p.size.hair, backgroundColor: p.theme.line },
  slot: { alignItems: 'center' },
  column: { alignItems: 'center', justifyContent: 'flex-end' },
  behind: { position: 'absolute', bottom: 0, width: c.wide, borderTopLeftRadius: c.corner, borderTopRightRadius: c.corner, backgroundColor: p.theme.line },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: p.space.s },
  swatch: { width: c.key, height: c.key, borderRadius: c.corner, backgroundColor: p.theme.line },
  clip: { width: c.wide, flex: 1, overflow: 'hidden' },
  bar: { width: c.wide, borderTopLeftRadius: c.corner, borderTopRightRadius: c.corner },
  value: { position: 'absolute', bottom: p.space.xxs, alignItems: 'center' },
  number: { fontFamily: p.font.figure, color: p.theme.muted, textAlign: 'center' },
  numberOn: { fontFamily: p.font.strong, color: p.theme.ink },
  axis: { fontFamily: p.theme.body, color: p.theme.muted, textAlign: 'center', paddingTop: p.space.sm, paddingBottom: p.space.xs },
  now: { color: p.theme.accent },
  axisOn: { fontFamily: p.theme.bold, color: p.theme.ink },
  under: { width: c.wide, height: c.mark, borderRadius: c.mark },
  underOn: { backgroundColor: p.theme.ink },
  split: { gap: p.space.s },
  line: { flexDirection: 'row', height: g.split.high, gap: g.split.gap },
  share: { flexBasis: 0, height: g.split.high, borderRadius: g.split.high / 2 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.ml, rowGap: p.space.xxs },
  part: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, flexShrink: 1 },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot / 2 },
});
