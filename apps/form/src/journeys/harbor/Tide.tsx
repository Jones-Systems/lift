import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { haptic } from '../../features/shared/motion';
import { weekday } from '../dates';
import type { Journey } from '../model';
import { Copy, useHarbor } from './controls';
import { dateToday } from './Today';
import { motion, s, size } from './tokens';

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function Column({ day, on, minutes, today, quiet, toggle }: {
  day: number; on: boolean; minutes: number; today: boolean; quiet: boolean; toggle?: () => void;
}) {
  // The well holds a full-length session; the tide rises to this plan's minutes.
  const height = on ? Math.max(size.tideLow, size.tide * Math.min(minutes, size.tideFull) / size.tideFull) : 0;
  const tide = useAnimatedStyle(() => ({
    height: quiet ? height : withTiming(height, { duration: motion.response, easing: Easing.bezier(...motion.out) }),
  }), [height, quiet]);
  const name = names[day - 1];
  const body = <>
    <View style={[s.tideWell, !on && s.tideRest]}><Animated.View style={[s.tideBar, tide]} /></View>
    <View style={[s.date, today && s.today]}>
      <Copy face="day" style={!on && !today && s.muted}>{name.slice(0, 1)}</Copy>
    </View>
  </>;
  if (!toggle) return <View style={s.tideDay}>{body}</View>;
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={name + (today ? ', today' : '')}
    accessibilityValue={{ text: on ? minutes + ' minutes' : 'Rest day' }} accessibilityState={{ checked: on }}
    onPress={toggle} style={({ pressed }) => [s.tideDay, pressed && s.press]}>{body}</Pressable>;
}

/** A live picture of the week: one well per day, filled to the minutes planned. */
export function Tide({ j, interactive }: { j: Journey; interactive?: boolean }) {
  const { setup } = j;
  const { large, contentWidth, fontScale } = useHarbor();
  if (large || fontScale > size.scaleUp) return null;
  const live = interactive && contentWidth >= size.daysWidth;
  const today = weekday(dateToday(j));
  const toggle = (day: number) => {
    const on = setup.days.includes(day);
    if (on && setup.days.length === 1) return j.notify('Keep at least one day in your week.');
    haptic('selection');
    j.setSetup({ days: on ? setup.days.filter(n => n !== day) : [...setup.days, day].sort((a, b) => a - b) });
  };
  const summary = setup.days.map(day => names[day - 1]).join(', ') + ', ' + setup.minutes + ' minutes each';
  return <View style={s.stack} testID="harbor-tide">
    <View style={s.between}>
      <Copy face="label">Your week</Copy>
      {live && <Copy face="small" style={s.muted}>Tap a day to change it</Copy>}
    </View>
    <View style={s.tide} accessible={!live} accessibilityLabel={live ? undefined : 'Your week: ' + summary}>
      {names.map((name, i) => <Column key={name} day={i + 1} on={setup.days.includes(i + 1)} minutes={setup.minutes}
        today={today === i + 1} quiet={j.quiet} toggle={live ? () => toggle(i + 1) : undefined} />)}
    </View>
  </View>;
}
