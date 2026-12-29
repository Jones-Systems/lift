import React from 'react';
import { Pressable, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { weekday } from '../dates';
import type { Journey } from '../model';
import { Copy, useHarbor } from './controls';
import { dayPart, daySlop, plan } from './setup.tokens';
import { dateToday } from './Today';
import { useTone } from './tone';
import { s, size } from './tokens';

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function Day({ day, on, minutes, today, toggle }: {
  day: number; on: boolean; minutes: number; today: boolean; toggle?: () => void;
}) {
  const tone = useTone();
  const name = names[day - 1];
  const ink = on ? tone.onAction : tone.muted;
  const cell = [plan.day, on ? { backgroundColor: tone.action, borderColor: tone.action } : { borderColor: tone.border }];
  const body = <>
    <Copy style={[plan.small, { color: ink }]}>{today ? dayPart.today : name.slice(0, 3)}</Copy>
    <Copy style={[on ? plan.minutes : plan.small, { color: ink }]}>{on ? minutes : dayPart.rest}</Copy>
  </>;
  if (!toggle) return <View style={cell}>{body}</View>;
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={name + (today ? ', today' : '')} hitSlop={daySlop}
    accessibilityValue={{ text: on ? minutes + ' minutes' : 'Rest day' }} accessibilityState={{ checked: on }}
    onPress={toggle} style={({ pressed }) => [...cell, pressed && s.press]}>{body}</Pressable>;
}

/** The week at a glance: the minutes planned on each day, and rest on the others. */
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
      <Copy face="small" quiet>{live ? 'Tap a day to change it' : 'Minutes per day'}</Copy>
    </View>
    <View style={plan.week} accessible={!live} accessibilityLabel={live ? undefined : 'Your week: ' + summary}>
      {names.map((name, i) => <Day key={name} day={i + 1} on={setup.days.includes(i + 1)} minutes={setup.minutes}
        today={today === i + 1} toggle={live ? () => toggle(i + 1) : undefined} />)}
    </View>
  </View>;
}
