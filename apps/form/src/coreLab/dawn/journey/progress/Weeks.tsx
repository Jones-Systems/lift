import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { useStudioFontScale } from '../../../typeScale';
import { hop, useFirstSight } from '../motion';
import { d, light, Txt, useGutter } from '../ui';
import { minutesText, type WeekTotal } from './data';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const reach = d.progress.glint;

/** Half a sun. Above the line it is the week on show; turned over in the water it is the same day one week earlier. */
function Half({ share, index, mirrored, begun }: { share: number; index: number; mirrored?: boolean; begun: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) { up.value = 1; return; }
    if (begun) up.value = withDelay((mirrored ? 420 : 0) + index * 65, withSpring(1, hop));
    return () => cancelAnimation(up);
  }, [begun, index, mirrored, reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (mirrored ? -1 : 1) * (1 - up.value) * reach }] }));
  // Area, not width, follows the minutes, so a long day is not made to look longer than it was.
  const radius = share ? Math.max(6, Math.sqrt(share) * (reach / 2 - 1)) : 0;
  return (
    <View style={s.half}>
      <Animated.View style={[StyleSheet.absoluteFill, motion]}>
        {!!share && (
          <Svg width="100%" height="100%" viewBox={`0 0 ${reach} ${reach / 2}`}>
            {mirrored ? (
              <G><Circle cx={reach / 2} cy={0} r={radius} fill={light.mat} opacity={v3.alpha.a60} /></G>
            ) : (
              <G>
                <Circle cx={reach / 2} cy={reach / 2} r={radius} fill={light.sun} />
                <Path d={`M${reach / 2 - radius} ${reach / 2}Q${reach / 2} ${reach / 2 - radius * 0.1} ${reach / 2 + radius * 0.92} ${reach / 2 - radius * 0.4}V${reach / 2}Z`} fill={light.sunDeep} />
              </G>
            )}
          </Svg>
        )}
      </Animated.View>
    </View>
  );
}

/** The week on show stands on the water and the one before it lies under it, day for day. `today` is -1 when it is another week. */
export function Weeks({ week, last, names, words, today }: {
  week: WeekTotal; last: WeekTotal; names: readonly [string, string]; words: readonly [string, string]; today: number;
}) {
  const reduced = useReduceMotion();
  const [begun, begin] = useState(reduced);
  const ref = useFirstSight(() => begin(true), !reduced);
  const scale = useStudioFontScale();
  const gutter = useGutter();
  const most = Math.max(1, ...week.days.map(day => day.minutes), ...last.days.map(day => day.minutes));
  const spell = (name: string, total: WeekTotal) => `${name}: ${total.days.map((day, i) => day.minutes ? `${weekdays[i]} ${minutesText(day.minutes)}` : '').filter(Boolean).join(', ') || 'no minutes yet'}`;
  return (
    <View style={s.wrap}>
      <Txt role="title" header>{words[0]}</Txt>
      <Txt>{words[1]}</Txt>
      <View ref={ref} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={`Minutes by day. ${spell(names[0], week)}. ${spell(names[1], last)}.`} style={s.days}>
        <View style={[s.water, { left: -gutter, right: -gutter }]} />
        {week.days.map((day, i) => (
          <View key={`${week.start}-${i}`} style={s.day}>
            <Half share={day.minutes / most} index={i} begun={begun} />
            <View style={s.gap} />
            <Half share={last.days[i].minutes / most} index={i} mirrored begun={begun} />
            <Txt role={i === today ? 'strong' : 'small'} center lines={1} tone={i === today ? 'ink' : 'muted'} style={d.type.small}>{scale > 1.25 ? weekdays[i][0] : weekdays[i]}</Txt>
          </View>
        ))}
      </View>
      <View style={s.key}>
        <View style={s.item}><View style={[s.chip, { backgroundColor: light.sun }]} /><Txt role="small">{`${names[0]}, ${minutesText(week.minutes)}`}</Txt></View>
        {!!last.minutes && <View style={s.item}><View style={[s.chip, s.under]} /><Txt role="small">{`${names[1]}, ${minutesText(last.minutes)}`}</Txt></View>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: d.gap.xs },
  days: { flexDirection: 'row', marginTop: d.gap.md },
  water: { position: 'absolute', top: reach / 2 + d.gap.hair, height: reach / 2 + d.gap.sm, backgroundColor: light.foam },
  day: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center' },
  half: { width: reach, height: reach / 2, overflow: 'hidden' },
  gap: { height: d.gap.hair },
  key: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xl, rowGap: d.gap.xs, marginTop: d.gap.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  chip: { width: d.gap.xl, height: d.gap.xl / 2, borderTopLeftRadius: d.gap.xl, borderTopRightRadius: d.gap.xl },
  under: { backgroundColor: light.mat, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: d.gap.xl, borderBottomRightRadius: d.gap.xl, opacity: v3.alpha.a60 },
});
