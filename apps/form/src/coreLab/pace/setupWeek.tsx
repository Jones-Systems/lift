import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { longDate, shortDay, WEEKDAY_LONG, WEEKDAY_SHORT } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import type { Profile } from '../contract';
import { comingWeek, countLabel, dayNames, suggestDays } from '../intake/model';
import { Button, p, Txt, useLarge } from './kit';
import { plural } from './model';
import { Counter, settle, Tap, useStill } from './motion';
import { u } from './setup.tokens';
import { Fresh, listWords, Segments, useShort, type Setup } from './setupParts';
import { previewText } from './textSize';

export const weekTotal = ({ days, minutes }: Profile) => `${days.length * minutes} min total`;

function Day({ day, date, index, on, flip }: { day: number; date: Date; index: number; on: boolean; flip?(day: number): void }) {
  const still = useStill();
  const large = useLarge();
  // Seven days share one row, so their letters stop growing where a circle is full.
  const system = useWindowDimensions().fontScale;
  const [size, line] = p.type.strong.map(at => at * Math.min(system * previewText, u.day.grow) / system);
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => { lit.value = still ? Number(on) : withSpring(Number(on), settle); }, [lit, on, still]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, lit.value), transform: [{ scale: 0.7 + 0.3 * lit.value }] }));
  const words = (
    <>
      <Txt role="small" center color={index ? p.theme.muted : p.theme.ink} style={[!index && s.bold, large && { fontSize: size, lineHeight: line }]}>{index ? WEEKDAY_SHORT[day].slice(0, large ? 2 : 3) : large ? 'To' : 'Today'}</Txt>
      <View style={s.date}>
        <Animated.View style={[StyleSheet.absoluteFill, s.lit, fill]} />
        <Txt role="strong" center color={on ? p.theme.onAction : p.theme.ink} style={{ fontSize: size, lineHeight: line }}>{date.getDate()}</Txt>
      </View>
    </>
  );
  return flip ? (
    <Tap label={`${index ? '' : 'Today, '}${longDate(date)}, ${on ? 'workout day' : 'open'}`} state={{ selected: on }} hint={on ? 'Makes this an open day' : 'Makes this a workout day'}
      onPress={() => flip(day)} testID={`intake-day-${day}`} style={s.day} give={0.92}>{words}</Tap>
  ) : <View style={s.day}>{words}</View>;
}

/** Seven days from today, with the workout days filled in. */
export function DayRow({ profile, today, flip }: { profile: Profile; today: Date; /** Puts a day in or takes it out. Without it the row is only a picture. */ flip?(day: number): void }) {
  const { days } = profile;
  const week = comingWeek(today);
  const label = `Today, ${longDate(today)}. Workout days, ${week.filter(({ day }) => days.includes(day)).map(({ date }) => longDate(date)).join(', ')}`;
  return (
    <View style={s.days} {...!flip && { accessible: true, accessibilityLabel: label }}>
      {week.map(({ day, date }, index) => <Day key={day} day={day} date={date} index={index} on={days.includes(day)} flip={flip} />)}
    </View>
  );
}

const counts = [2, 3, 4, 5] as const;

/** How many days, and the week they make. Any day can be tapped in or out. */
export function DayAnswers({ profile, today, update }: Setup) {
  const { days } = profile;
  const short = useShort();
  const [notice, setNotice] = useState('');
  const flip = (day: number) => {
    const has = days.includes(day);
    haptic('selection');
    if (has && days.length <= 2) return setNotice('Two days is the smallest week. Add another day first.');
    if (!has && days.length >= 5) return setNotice('Five days is plenty. Free one up first.');
    setNotice(`${WEEKDAY_LONG[day]} is ${has ? 'open again' : 'a workout day'}.`);
    update({ days: (has ? days.filter(d => d !== day) : [...days, day]).sort((a, b) => a - b) });
  };
  return (
    <>
      <View style={s.number}>
        <Counter value={`${days.length}`} label={`${days.length} days a week`} size={short ? u.counter.big : u.counter.huge} maxScale={1.2} />
        <Txt role="lead" style={s.shrink}>days a week</Txt>
      </View>
      <Segments label="Workout days per week" id="days" value={days.length as typeof counts[number]} options={counts.map(value => ({ value, text: `${value}`, spoken: countLabel(value, 'day') }))}
        choose={count => { setNotice(''); update({ days: suggestDays(count, today) }); }} />
      <View style={s.week}>
        <DayRow profile={profile} today={today} flip={flip} />
      </View>
      <View accessibilityLiveRegion="polite" aria-live="polite" style={s.words}>
        <Fresh on={days.join()}><Txt role="strong">{listWords(dayNames(days, today).split(', '))}</Txt></Fresh>
        <Txt role="detail" color={p.theme.muted}>{notice || 'Tap a day to add it or take it out.'}</Txt>
      </View>
    </>
  );
}

/* ---------- moving workouts between days ---------- */

/** The next seven days, starting from today. Tap a workout and then an open day to move it. */
export function WeekList({ profile, today, origin, notice, pick, edit, undo }: { profile: Profile; today: Date } & {
  origin: number | null; notice: string; pick(day: number): void; edit(step: 'days' | 'minutes'): void; undo?(): void;
}) {
  const { days, minutes } = profile;
  return (
    <>
      <View style={s.totals}>
        <Txt role="lead">{countLabel(days.length, 'workout')} a week</Txt>
        <Txt role="detail" color={p.theme.muted}>{weekTotal(profile)}</Txt>
      </View>
      <View style={s.list}>
        {comingWeek(today).map(({ day, date }, index) => {
          const on = days.includes(day);
          const held = origin === day;
          const movable = !on && origin !== null;
          const action = held ? 'Cancel move' : on ? `${minutes} min` : movable ? 'Move here' : 'Open';
          const hint = on ? held ? 'Keep this workout here' : 'Select this workout to move it' : movable ? 'Place the selected workout here' : 'Select a workout first to move it here';
          return (
            <Tap key={day} label={`${index === 0 ? 'Today, ' : ''}${longDate(date)}, ${action}`} hint={hint} state={{ selected: held }} give={0.985}
              onPress={() => pick(day)} testID={`intake-week-${day}`} style={[s.row, held && s.held]}>
              <View style={[s.dot, on && s.dotOn, movable && s.dotOpen]} />
              <Txt role={on ? 'strong' : 'body'} color={on ? p.theme.ink : p.theme.muted} style={s.fill}>{index ? '' : 'Today, '}{shortDay(date)}</Txt>
              <Fresh on={action} from="right" style={s.action}>
                <Txt role={on || movable ? 'strong' : 'detail'} color={held || movable ? p.theme.accent : on ? p.theme.ink : p.theme.muted}>{action}</Txt>
                {movable && <Icon name="plus" size={p.size.iconS} color={p.theme.accent} />}
              </Fresh>
            </Tap>
          );
        })}
      </View>
      <View style={s.notice}>
        <View style={s.fill} accessibilityLiveRegion="polite" aria-live="polite">
          <Txt role="detail" color={notice ? p.theme.ink : p.theme.muted}>{notice || 'To move one, tap it and then an open day.'}</Txt>
        </View>
        {undo && <Button compact kind="plain" icon="undo-2" label="Undo move" text="Undo" onPress={undo} testID="intake-week-undo" />}
      </View>
      <View style={s.edits}>
        <Button compact kind="soft" icon="calendar-days" label={`Edit, Workout days, ${dayNames(days, today)}`} text={plural(days.length, 'day')} onPress={() => edit('days')} testID="intake-edit-days" />
        <Button compact kind="soft" icon="clock-3" label={`Edit, Time per workout, ${minutes} min`} text={`${minutes} min`} onPress={() => edit('minutes')} testID="intake-edit-minutes" />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  bold: { fontFamily: p.theme.bold },
  number: { flexDirection: 'row', alignItems: 'baseline', gap: p.space.s },
  week: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, paddingHorizontal: p.space.xs, paddingVertical: p.space.s },
  words: { gap: p.space.xxs },
  days: { flexDirection: 'row' },
  day: { flex: 1, minHeight: p.size.big, alignItems: 'center', justifyContent: 'center', gap: p.space.xs },
  date: { width: u.day.least, height: u.day.least, maxWidth: '100%', alignItems: 'center', justifyContent: 'center' },
  lit: { borderRadius: p.radius.pill, backgroundColor: p.theme.action },
  totals: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: p.space.m },
  list: { backgroundColor: p.theme.soft, borderRadius: p.radius.l, padding: p.space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: u.day.row, paddingHorizontal: p.space.m, borderRadius: p.radius.l - p.space.xs },
  held: { backgroundColor: p.theme.card },
  action: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot },
  dotOn: { backgroundColor: p.theme.action },
  dotOpen: { borderWidth: p.size.hair * 1.5, borderColor: p.theme.accent },
  notice: { flexDirection: 'row', alignItems: 'center', gap: p.space.s, minHeight: p.size.touch },
  edits: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
});
