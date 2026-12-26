import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Rise } from '../motion';
import { Card, d, light, Txt, useGutter, useLarge } from '../ui';
import type { DayTotal, News } from './data';
import { MoverFigure } from './Figures';
import { RaySun } from './RaySun';

const looks: Record<News['kind'], { color: string; cut: keyof typeof d.cut }> = {
  set: { color: light.butter, cut: 'a' }, week: { color: light.peach, cut: 'c' }, total: { color: light.sky, cut: 'b' }, snacks: { color: light.leaf, cut: 'a' },
};
const Stones = () => (
  <Svg width={d.progress.newsArt} height={d.progress.newsArt * 0.62} viewBox="0 0 100 62">
    <Path d="M8 56Q6 42 26 41H76Q94 42 92 56Z" fill={light.matDeep} />
    <Path d="M20 41Q18 26 38 25H66Q82 26 80 41Z" fill={light.mat} />
    <Path d="M32 25Q32 13 50 13Q68 13 68 25Z" fill={light.water} />
    <Circle cx={50} cy={7} r={6} fill={light.sun} />
    <Path d="M12 48Q30 45 44 46M25 33Q36 30 44 31M37 20Q42 17 48 17" fill="none" stroke={light.rim} strokeWidth={2} strokeLinecap="round" opacity={0.7} />
  </Svg>
);

function beams(days: readonly DayTotal[]) {
  const top = Math.max(1, ...days.map(day => day.seconds));
  return days.map((day, petal) => ({ share: day.seconds / top, petal: petal % 3 }));
}

function Art({ news }: { news: News }) {
  if (news.mover) return <MoverFigure mover={news.mover} size={d.progress.newsArt} />;
  if (news.days) return <RaySun beams={beams(news.days)} width={d.progress.newsArt} />;
  if (news.kind === 'total') return <Stones />;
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
