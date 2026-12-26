import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Caption } from '../../groups/ui';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { scenery, together } from './horizon.tokens';
import { fullSun, visibleCheckIns, type Room } from './model';
import { lift, useSeen } from './motion';

const { sun, trail, head } = together.week;

function Day({ theme, rise, count, peak, index, seen, today, color }: {
  theme: Theme; rise: number; count: number; peak: number; index: number; seen: boolean; today: boolean; color: string;
}) {
  const reduced = useReduceMotion();
  const level = count / peak;
  const up = useSharedValue(reduced ? level : 0);
  useEffect(() => {
    if (reduced) up.value = level;
    else if (seen) up.value = withDelay(index * 30, withSpring(level, lift));
    return () => cancelAnimation(up);
  }, [reduced, seen, level, index, up]);
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: -up.value * rise }] }));
  // The light under each sun is a full-height strip slid up from below the hill, so nothing is ever stretched.
  const glow = useAnimatedStyle(() => ({ transform: [{ translateY: rise + sun / 2 - up.value * rise }] }));
  return (
    <View style={styles.day}>
      <View style={styles.shaft}><Animated.View style={[styles.trail, { height: rise + sun, backgroundColor: today ? crew.color.warm : crew.color.warmSoft }, glow]} /></View>
      <Animated.View style={[styles.riser, rising]}>
        {count > 0 && <Words theme={theme} role="strong" style={styles.number}>{count}</Words>}
        <View style={[styles.sun, { backgroundColor: today ? color : crew.color.sun }, today && { borderColor: theme.ink }]} />
      </Animated.View>
    </View>
  );
}

/** The whole crew's week. It counts check-ins, never people by name, and never a run of days. */
export function TogetherWeek({ theme, room }: { theme: Theme; room: Room }) {
  const colors = scenery(theme.id, room.group.art);
  const { ref, seen } = useSeen();
  const today = visibleCheckIns(room).length;
  const days = [...room.week, { day: 'Today', count: today }];
  const peak = Math.max(fullSun, ...days.map(day => day.count));
  const quiet = days.every(day => !day.count);
  // A week that has not started keeps its suns low and takes little room.
  const rise = quiet ? together.week.resting : together.week.rise;
  const letters = useStudioFontScale() > 1.2;
  const short = (day: string, i: number) => !letters ? day : (i === 6 ? new Date().toLocaleDateString('en-US', { weekday: 'short' }) : day).slice(0, 1);
  const spoken = days.map(({ day, count }) => `${day} ${count}`).join(', ');
  return (
    <View style={styles.week}>
      <View ref={ref} collapsable={false} accessible accessibilityRole="image"
        accessibilityLabel={quiet ? 'This week’s suns have not come up yet.' : `Check-ins from the whole crew each day: ${spoken}.`}>
        <View style={[styles.sky, { height: rise + sun + (quiet ? 0 : head) }]}>
          {days.map(({ day, count }, i) => (
            <Day key={day + i} theme={theme} rise={rise} count={count} peak={peak} index={i} seen={seen} today={i === 6} color={colors.sun} />
          ))}
          <View style={styles.hill} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="0 0 350 22" preserveAspectRatio="none">
              <Path d="M0 10C50 0 96 8 150 7S270 0 350 9V22H0Z" fill={colors.near} />
              <Path d="M0 15C70 8 130 18 200 14S310 9 350 15V22H0Z" fill={colors.ink} />
              <Path d="M0 20C80 13 150 22 230 19S320 15 350 19V23H0Z" fill={theme.paper} />
            </Svg>
          </View>
        </View>
        <View style={styles.names}>
          {days.map(({ day }, i) => (
            <View key={day + i} style={styles.name}>
              <Words theme={theme} role={i === 6 ? 'noteStrong' : 'note'} color={i === 6 ? theme.ink : theme.muted} style={styles.dayName}>{short(day, i)}</Words>
            </View>
          ))}
        </View>
      </View>
      <Caption theme={theme}>{quiet ? 'Each day with a check-in brings up a sun.'
        : 'Everyone’s check-ins together. Shared workouts don’t count here.'}</Caption>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { gap: v3.space.s12, alignSelf: 'center', width: '100%', maxWidth: together.max },
  sky: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  shaft: { position: 'absolute', bottom: 0, top: 0, width: trail, overflow: 'hidden', justifyContent: 'flex-end' },
  trail: { borderTopLeftRadius: trail / 2, borderTopRightRadius: trail / 2 },
  riser: { alignItems: 'center', gap: v3.space.s2, marginBottom: v3.space.s2 },
  number: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22 },
  sun: { width: sun, height: sun, borderRadius: sun, borderWidth: v3.stroke.focus, borderColor: v3.color.transparent },
  hill: { position: 'absolute', left: -v3.space.s24, right: -v3.space.s24, bottom: 0, height: v3.size.pt22 },
  names: { flexDirection: 'row' },
  // Wider than its sun, so "Today" stays whole in any lettering. Its neighbors are always shorter.
  name: { flex: 1, alignItems: 'center', marginHorizontal: -v3.space.s8 },
  dayName: { textAlign: 'center' },
});
