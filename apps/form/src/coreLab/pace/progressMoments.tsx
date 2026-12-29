import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { p, Txt, useLarge } from './kit';
import { plural, shortDate, weightWord, type PaceSession } from './model';
import { Counter, Line, Tap, useSeen } from './motion';
import { monthName, type Best } from './progressData';
import { g } from './progress.tokens';

const b = g.best;
type Entry = PaceSession['entries'][number];
const setWord = (entry: Entry, unit: 'lb' | 'kg') => `${plural(entry.reps, 'rep')}${entry.kg ? ` with ${weightWord(entry.kg, unit)}` : ''}`;

/** The best set of each month as one fine line that ends today. */
function Trend({ line, color, play }: { line: number[]; color: string; play: boolean }) {
  const edge = b.dot / 2 + 1;
  const [wide, high] = [b.wide - edge * 2, b.high - edge * 2];
  const points = line.map((value, i) => [edge + wide * i / Math.max(1, line.length - 1), edge + high * (1 - value)] as const);
  const length = points.reduce((sum, [x, y], i) => i ? sum + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0, 0);
  const [x, y] = points[points.length - 1];
  return (
    <Svg width={b.wide} height={b.high}>
      {points.length > 1 && <Line d={'M' + points.map(point => point.join(' ')).join('L')} length={length} width={b.line} color={color} play={play} duration={900} />}
      <Circle cx={x} cy={y} r={b.dot / 2} fill={color} />
    </Svg>
  );
}

/** Best sets, most trained first. Tapping one opens the workout it happened in. */
export function BestSets({ bests, unit, now, open }: { bests: readonly Best[]; unit: 'lb' | 'kg'; now: number; open(id: string): void }) {
  const { ref, seen } = useSeen();
  const large = useLarge();
  return (
    <View ref={ref} collapsable={false} style={s.bests}>
      {bests.map(({ one, entry, item, first, line }) => {
        // Only what changed is said: the reps, the weight, or both.
        const then = !first ? '' : first.entry.kg === entry.kg ? plural(first.entry.reps, 'rep') : first.entry.reps === entry.reps ? weightWord(first.entry.kg, unit) : setWord(first.entry, unit);
        const from = first ? `Up from ${then} in ${monthName(first.at, now)}` : `On ${shortDate(item.savedAt)}`;
        return (
          <Tap key={one.id} label={`${one.name}. Best set, ${setWord(entry, unit)}. ${from}`} hint="Opens that workout" onPress={() => open(item.id)} style={s.best} give={0.985} testID={`best-${one.id}`}>
            <View style={s.words}>
              <View style={s.name}><View style={[s.dot, { backgroundColor: one.fill }]} /><Txt role="detail" color={p.theme.muted}>{one.name}</Txt></View>
              <Txt role="lead">{setWord(entry, unit)}</Txt>
              <Txt role="small" color={p.theme.muted}>{from}</Txt>
            </View>
            {!large && line.length > 1 && <Trend line={line} color={one.fill} play={seen} />}
            <Icon name="chevron-right" size={p.size.iconS} color={p.theme.muted} />
          </Tap>
        );
      })}
    </View>
  );
}

/** Two or three totals side by side, as plain figures with their words under them. */
export function Figures({ items }: { items: readonly { value: string; word: string }[] }) {
  const large = useLarge();
  const shown = useMemo(() => items.filter(item => item.value !== '0'), [items]);
  return (
    <View style={[s.figures, large && s.stack]}>
      {shown.map(({ value, word }) => (
        <View key={word} accessible accessibilityLabel={`${value} ${word}`} style={large ? s.across : undefined}>
          <Counter value={value} size={g.figures.value} fresh />
          <Txt role="detail" color={p.theme.muted}>{word}</Txt>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  bests: { backgroundColor: p.theme.card, borderRadius: p.radius.xl, paddingVertical: p.space.s, paddingHorizontal: p.space.ml },
  best: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingVertical: p.space.sm, minHeight: p.size.big },
  words: { flex: 1 },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot / 2 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: p.space.l, rowGap: p.space.m },
  stack: { flexDirection: 'column' },
  across: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.s },
});
