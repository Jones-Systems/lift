import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { webChoice } from '../../../../features/shared/webChoice';
import { sameDay } from '../../../demoStore';
import { countOf, dayFrom, type Ahead } from '../model';
import { Tap } from '../motion';
import { Card, d, light, theme, Txt, useLarge } from '../ui';
import { Pose } from './paper';

export function dayTitle(date: Date) {
  if (sameDay(date.getTime(), dayFrom(Date.now(), 1).getTime())) return 'Tomorrow';
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

const skies = [light.butter, light.peach, light.sky, light.dusk];
const hills = [light.blush, light.coral, light.water, light.blush];

/** A morning still to come: its movements wait on a hill, and the nearer the day, the higher its sun. */
export function DayCard({ ahead: { date, plan, moved }, index, open, press }: { ahead: Ahead; index: number; open: boolean; press(): void }) {
  const large = useLarge();
  const when = dayTitle(date);
  return (
    <Tap accessibilityLabel={`${when}. ${plan.name}. ${plan.minutes} min, ${countOf(plan.moves.length, 'exercise')}`}
      accessibilityHint={open ? 'Closes this workout' : 'Shows what is in this workout'}
      accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })} onPress={press}>
      <Card cut={(['a', 'b', 'c'] as const)[index % 3]} color={skies[index % skies.length]} style={[s.card, large && s.large, open && s.open]}>
        <Txt role="strong" style={s.when}>{when}</Txt>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.art}>
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 172 58" preserveAspectRatio="none">
            <Circle cx={128 - index * 26} cy={34 + index * 8} r={28} fill={light.sun} />
            <Path fill={hills[index % hills.length]} opacity={0.7} d="M0 44Q44 28 92 40Q136 50 172 34V58H0Z" />
            <Path fill={theme.card} d="M0 52Q60 42 108 50Q146 55 172 47V58H0Z" />
          </Svg>
          {plan.moves.slice(0, 3).map(move => <Pose key={move.id} move={move} size={d.plan.dayFigure} />)}
        </View>
        <View style={s.words}>
          <Txt role="strong">{plan.name}</Txt>
          <Txt role="small" tone="muted">{`${plan.minutes} min${moved ? ' · moved' : ''}`}</Txt>
        </View>
      </Card>
    </Tap>
  );
}

const s = StyleSheet.create({
  card: { width: d.plan.day, flexGrow: 1, padding: 0, paddingTop: d.gap.md, overflow: 'hidden', borderWidth: d.gap.hair, borderColor: theme.card },
  large: { width: d.plan.day * 2 - d.gap.xxl * 3 },
  when: { paddingHorizontal: d.gap.md },
  open: { borderColor: theme.action },
  art: { height: d.plan.dayGround, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' },
  words: { flexGrow: 1, minHeight: d.touch * 1.9, backgroundColor: theme.card, paddingHorizontal: d.gap.md, paddingTop: d.gap.xs, paddingBottom: d.gap.md },
});
