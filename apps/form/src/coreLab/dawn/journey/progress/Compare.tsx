import { StyleSheet, View } from 'react-native';
import { countOf } from '../model';
import { Fill } from '../motion';
import { d, Txt, useGround } from '../ui';
import { comparison, minutesText, weightText, type Sum, type Unit } from './data';
import { g } from './tokens';

/** The period on show beside the one before it: a plain sentence, then each amount as two bars of one scale. */
export function Compare({ now, before, noun, back, names, exercise, unit }: {
  now: Sum; before: Sum; noun: 'week' | 'month'; back: number; names: readonly [string, string]; /** Named when everything here is about one exercise. */ exercise?: string; unit: Unit;
}) {
  const ground = useGround();
  const [title, words] = comparison(now, before, noun, back, names[0], exercise);
  const pairs = ([
    ['Weight lifted', now.weight, before.weight, (value: number) => value ? weightText(value, unit) : `0 ${unit}`],
    ...exercise ? [
      ...now.weight + before.weight ? [] : [['Reps, bodyweight', now.reps, before.reps, (value: number) => countOf(value, 'rep')] as const],
      ['Sets', now.sets, before.sets, (value: number) => countOf(value, 'set')] as const,
    ] : [['Minutes', now.active + now.extra, before.active + before.extra, minutesText] as const],
  ] as const).filter(([, a, b]) => a + b > 0);
  return (
    <View>
      <Txt role="title" header>{title}</Txt>
      <Txt tone="muted">{words}</Txt>
      {pairs.map(([label, a, b, text]) => {
        const most = Math.max(a, b);
        return (
          <View key={label} accessible accessibilityLabel={`${label}. ${names[0]}, ${text(a)}. ${names[1]}, ${text(b)}.`} style={s.pair}>
            <Txt role="strong">{label}</Txt>
            {([[names[0], a, ground.mark], [names[1], b, ground.muted]] as const).map(([name, value, color], i) => (
              <View key={name} style={s.line}>
                <View style={s.words}>
                  <Txt role="small" tone={i ? 'muted' : 'ink'} style={s.name}>{name}</Txt>
                  <Txt role="small" tone={i ? 'muted' : 'ink'}>{text(value)}</Txt>
                </View>
                <Fill share={value / most} color={color} back={ground.track} height={g.bar} wait={i * 90} style={s.bar} />
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  pair: { paddingTop: d.gap.xl, gap: d.gap.sm },
  line: { gap: d.gap.xs },
  words: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.sm },
  name: { flexGrow: 1 },
  bar: { borderRadius: d.round.xs },
});
