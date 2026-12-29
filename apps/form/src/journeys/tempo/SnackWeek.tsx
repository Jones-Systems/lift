import React, { useState } from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Figure } from './Figure';
import { useTone } from './Ground';
import { useCount } from './motion';
import { k, snackShape } from './snack.tokens';
import { Land } from './SnackParts';
import { useExtras } from './store';
import { daySkin, line, todayKit as t } from './today.tokens';
import { s } from './tokens';
import { T, useLayout } from './ui';
import { spoken, StateMark, statusOf } from './WeekBand';

/** Today's snack minutes, counting on from what was there before this snack. */
function Minutes({ before, now }: { before: number; now: number }) {
  const shown = before + useCount(now - before);
  return <>{Math.round(shown)} min</>;
}

/** The same seven days Today shows, with the snack minutes on each. Only to look at: it proves that a snack counted, or no longer does. */
export function SnackWeek({ j, fresh = 0 }: { j: Journey; /** Minutes of the snack this page is about. */ fresh?: number }) {
  const { snacks } = useExtras();
  const { scale, large } = useLayout();
  const skin = daySkin[useTone()];
  const { days } = j.week, today = days.find(day => day.today)?.iso ?? '';
  const minutes = days.map(day => snacks.reduce((sum, row) => sum + (row.day === day.iso ? row.minutes : 0), 0));
  const below = days.some((day, i) => minutes[i] > 0 && (day.done || day.planned));
  const grow = Math.min(scale, line.grow), sized = (face: { fontSize: number; lineHeight: number }) => ({ fontSize: face.fontSize * grow, lineHeight: face.lineHeight * grow });
  return <View style={k.week} accessible accessibilityRole="image" accessibilityLabel={'This week. ' + days.map((day, i) => {
    const status = statusOf(day, today);
    return `${dayText(day.iso, { weekday: 'long' })}, ${spoken[status].toLowerCase()}${minutes[i] ? ', ' + count(minutes[i], 'snack minute') : ''}.`;
  }).join(' ')}>
    {days.map((day, i) => {
      const status = statusOf(day, today), rest = status === 'open' || status === 'skipped';
      const spent = minutes[i] > 0 && <T kind="caption" maxFontSizeMultiplier={1.2} numberOfLines={1} style={[sized(line.minutes), { color: skin.now }]}>
        {day.today ? <Minutes before={Math.max(0, minutes[i] - fresh)} now={minutes[i]} /> : `${minutes[i]} min`}</T>;
      return <View key={day.iso} style={[s.expand, t.day]}>
        {day.today && <View style={[k.weekNow, skin.chosen]} />}
        <T kind="caption" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[t.centered, { color: day.today ? skin.now : skin.soft }]}>{day.today && !large ? 'Today' : day.name}</T>
        <T kind="value" maxFontSizeMultiplier={1.3} style={[t.number, sized(line.digits), { color: day.today ? skin.now : rest ? skin.soft : skin.ink }]}>{day.day}</T>
        <View style={t.state}>{rest && spent ? (day.today && fresh ? <Land>{spent}</Land> : spent) : <StateMark status={status} />}</View>
        {below && <View style={t.snackRow}>{!rest && spent}</View>}
      </View>;
    })}
  </View>;
}

/** The person at ease, wherever a page leaves enough room for them. The page never grows to fit them in. */
export function AtEase() {
  const [tall, measure] = useState(0);
  return <View style={k.ease} onLayout={event => measure(event.nativeEvent.layout.height)}>
    {tall >= snackShape.room && <Figure movement="calf-raise" name="Standing at ease" breathe turn={false} style={k.easePerson} />}
  </View>;
}
