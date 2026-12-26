import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { Rise } from '../motion';
import { Card, d, light, Txt, useGutter, useLarge } from '../ui';
import type { DayTotal, News } from './data';
import { MoverFigure } from './Figures';
import { RaySun } from './RaySun';

const looks: Record<News['kind'], { color: string; cut: keyof typeof d.cut }> = {
  set: { color: light.butter, cut: 'a' }, week: { color: light.peach, cut: 'c' }, total: { color: light.sky, cut: 'b' }, snacks: { color: light.leaf, cut: 'a' },
};
/** One bar a week, oldest first and the newest one lit. A week without weight keeps a low mark. */
function SixWeeks({ weeks }: { weeks: readonly number[] }) {
  const top = Math.max(1, ...weeks);
  return (
    <Svg width={d.progress.newsArt} height={d.progress.newsArt * 0.7} viewBox="0 0 96 67">
      {weeks.map((weight, i) => {
        const x = i * 16 + 2, tip = 66 - Math.max(3, weight / top * 62), newest = i === weeks.length - 1;
        return (
          <G key={i}>
            <Path d={`M${x} 67V${tip + 3}Q${x} ${tip + 1} ${x + 3} ${tip + 0.6}L${x + 12} ${tip}V67Z`} fill={newest ? light.gold : light.mat} />
            <Path d={`M${x + 7} 67V${tip + 0.4}L${x + 12} ${tip}V67Z`} fill={newest ? light.ember : light.matDeep} />
          </G>
        );
      })}
    </Svg>
  );
}

function beams(days: readonly DayTotal[]) {
  const top = Math.max(1, ...days.map(day => day.minutes));
  return days.map((day, petal) => ({ share: day.minutes / top, petal: petal % 3 }));
}

function Art({ news }: { news: News }) {
  if (news.mover) return <MoverFigure mover={news.mover} size={d.progress.newsArt} />;
  if (news.days) return <RaySun beams={beams(news.days)} width={d.progress.newsArt} />;
  if (news.weeks) return <SixWeeks weeks={news.weeks} />;
  return <MoverFigure mover={{ id: 'calf', name: 'Heel raises', movement: 'calf', kg: 0 }} size={d.progress.newsArt} />;
}

/** A few good moments, passed sideways like cards. */
export function GoodNews({ news }: { news: readonly News[] }) {
  const gutter = useGutter();
  const large = useLarge();
  const room = useWindowDimensions().width - gutter * 2;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]}>
      {news.map((item, i) => (
        <Rise key={item.kind} index={i} tilt={i % 2 ? -3 : 3} distance={44}>
          <Card flat color={looks[item.kind].color} cut={looks[item.kind].cut} style={[s.card, large && s.stacked, { width: large ? room : Math.min(room, d.progress.news) }, i % 2 === 1 && s.low]}>
            <View accessible accessibilityLabel={`${item.big}. ${item.words}`} style={s.words}>
              <Txt role="big">{item.big}</Txt>
              <Txt>{item.words}</Txt>
            </View>
            <View style={s.art}><Art news={item} /></View>
          </Card>
        </Rise>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  strip: { gap: d.gap.md, paddingVertical: d.gap.sm, alignItems: 'flex-start' },
  card: { flexDirection: 'row', alignItems: 'flex-end', gap: d.gap.xs, paddingRight: d.gap.md },
  stacked: { flexDirection: 'column' },
  low: { marginTop: d.gap.md },
  words: { gap: d.gap.xs, flexGrow: 1, flexShrink: 1, alignSelf: 'flex-start' },
  art: { width: d.progress.newsArt, justifyContent: 'flex-end' },
});
