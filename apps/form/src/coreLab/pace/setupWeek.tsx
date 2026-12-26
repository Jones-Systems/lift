import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { longDate, shortDay, WEEKDAY_LONG, WEEKDAY_SHORT } from '../../features/onboarding/v3/weekPlacement';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import type { Profile } from '../contract';
import { comingWeek, countLabel, dayNames, suggestDays } from '../intake/model';
import { Button, p, Txt, useLarge, useTextScale } from './kit';
import { plural } from './model';
import { Hop, Lane, settle, Tap, useStill } from './motion';
import { smooth } from './planWeek';
import { u } from './setup.tokens';
import { Group, HopOn, listWords, Pick, Room, type Setup } from './setupParts';

export const weekTotal = ({ days, minutes }: Profile) => `${days.length * minutes} min total`;

/** How much room the path of days takes. */
export function pathHigh(small?: boolean, scale = 1) {
  const g = small ? u.plan : u.days;
  return g.stop + g.wave * 2 + p.space.xs + u.days.names * scale;
}

/** Seven days from today along a winding lane, with the workout days lit. */
export function DayPath({ profile, today, width, flip, small }: {
  profile: Profile; today: Date; width: number; /** Puts a day in or takes it out. Without it the path is only a picture. */ flip?(day: number): void; small?: boolean;
}) {
  const g = small ? { ...u.plan, names: u.days.names } : u.days;
  const { days } = profile;
  const scale = useTextScale();
  const large = useLarge();
  const week = comingWeek(today);
  const x = (i: number) => g.edge + i * (width - g.edge * 2) / 6;
  const y = (i: number) => g.stop / 2 + g.wave + p.space.xs + g.wave * Math.sin(i * 1.12 + 0.2);
  const lane = smooth([{ x: -g.lane, y: y(-0.8) }, ...week.map((_, i) => ({ x: x(i), y: y(i) })), { x: width + g.lane, y: y(6.8) }]);
  const high = pathHigh(small, scale);
  const selected = week.filter(({ day }) => days.includes(day));
  const label = `Today, ${longDate(today)}. Workout days, ${selected.map(({ date }) => longDate(date)).join(', ')}`;
  return (
    <View style={{ height: high }} {...!flip && { accessible: true, accessibilityLabel: label }}>
      <Svg width={width} height={high} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Lane d={lane.d} length={lane.length} width={g.lane} color={p.color.skyBed} duration={u.time.lane} />
      </Svg>
      {week.map(({ day, date }, i) => {
        const on = days.includes(day);
        const spot = { left: x(i) - p.size.touch / 2, top: y(i) - p.size.touch / 2 };
        const disc = (
          <Hop beat={on} height={6}>
            <View style={[s.disc, { width: g.stop, height: g.stop }, on ? s.lit : s.open]}>
              <Txt role={small ? 'small' : 'detail'} color={on ? p.theme.ink : p.theme.muted} style={on && s.strong}>{date.getDate()}</Txt>
            </View>
          </Hop>
        );
        return (
          <View key={day}>
            {flip ? (
              <Tap label={`${i ? '' : 'Today, '}${longDate(date)}, ${on ? 'workout day' : 'open'}`} state={{ selected: on }} hint={on ? 'Makes this an open day' : 'Makes this a workout day'}
                onPress={() => flip(day)} testID={`intake-day-${day}`} style={[s.touch, spot]} give={0.88}>{disc}</Tap>
            ) : <View style={[s.touch, spot]}>{disc}</View>}
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.day, large && !i ? s.first : { left: x(i) - u.week.disc / 2 }, { top: y(i) + g.stop / 2 + p.space.xxs }]}>
              <Txt role="small" center={!large || !!i} color={on || !i ? p.theme.ink : p.theme.muted} style={(on || !i) && s.strong}>{i ? WEEKDAY_SHORT[day].slice(0, large ? 2 : 3) : 'Today'}</Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const counts = [2, 3, 4, 5] as const;

/** How many days, and the week they make. Any day on the path can be tapped in or out. */
export function DaysPath({ profile, today, update }: Setup) {
  const large = useLarge();
  const { days } = profile;
  const [notice, setNotice] = useState('');
  const flip = (day: number) => {
    const has = days.includes(day);
    haptic('selection');
    if (has && days.length <= 2) return setNotice('Two days is the smallest week. Tap another day to add it first.');
    if (!has && days.length >= 5) return setNotice('Five days is plenty. Tap one to free it up first.');
    setNotice(`${WEEKDAY_LONG[day]} is ${has ? 'open again' : 'a workout day'}.`);
    update({ days: (has ? days.filter(d => d !== day) : [...days, day]).sort((a, b) => a - b) });
  };
  return (
    <>
      <Room least={large ? u.days.least * 1.25 : u.days.least}>
        {({ width, height }) => {
          const size = Math.min(u.days.ball, (width - p.space.l * 2 - u.days.gap * 3) / 4);
          return (
            <View style={[s.days, { height }]}>
              <Group label="Workout days per week" style={s.counts}>
                {counts.map(count => {
                  const on = days.length === count;
                  return (
                    <Pick key={count} label={countLabel(count, 'day')} checked={on} testID={`intake-days-${count}`} choose={() => { setNotice(''); update({ days: suggestDays(count, today) }); }}>
                      <HopOn on={on}>
                        <View style={[s.count, { width: size, height: size, backgroundColor: on ? p.color.sun : p.theme.soft }]}>
                          <Txt role="display">{count}</Txt>
                          {!large && <Txt role="small" style={s.under}>days</Txt>}
                        </View>
                      </HopOn>
                    </Pick>
                  );
                })}
              </Group>
              <DayPath profile={profile} today={today} width={width} flip={flip} />
            </View>
          );
        }}
      </Room>
      <View accessibilityLiveRegion="polite" aria-live="polite">
        <Txt role="strong" center>{listWords(dayNames(days, today).split(', '))}</Txt>
        <Txt role="detail" center color={p.theme.muted}>{notice || 'Tap a day to add it or take it out.'}</Txt>
      </View>
    </>
  );
}

/* ---------- the week as a lap ---------- */

function DayDisc({ day, date, index, size, on, held, movable }: { day: number; date: Date; index: number; size: number; on: boolean; held: boolean; movable: boolean }) {
  const still = useStill();
  const up = useSharedValue(held ? 1 : 0);
  useEffect(() => { up.value = still ? Number(held) : withSpring(Number(held), settle); }, [held, still, up]);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * up.value }, { scale: 1 + (u.week.picked - 1) * up.value }] }));
  const arrive = useSharedValue(still ? 0 : 1);
  useEffect(() => { arrive.value = still ? 0 : withDelay(80 + index * 60, withSpring(0, settle)); }, [arrive, index, still]);
  const land = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * arrive.value }] }));
  return (
    <Animated.View style={land}>
      <Hop beat={on} height={6}>
        <Animated.View style={[s.stop, { width: size, height: size }, held ? s.held : on ? s.lit : movable ? s.free : s.open, lift]}>
          <Txt role="small" color={on ? p.theme.ink : p.theme.muted} style={[s.close, (on || !index) && s.strong]}>{index ? WEEKDAY_SHORT[day] : 'Today'}</Txt>
          {movable ? <Icon name="plus" size={p.size.iconS + 2} color={p.theme.action} /> : <Txt role="strong" color={on ? p.theme.ink : p.theme.muted} style={[s.close, on && s.number]}>{date.getDate()}</Txt>}
        </Animated.View>
      </Hop>
    </Animated.View>
  );
}

/** The next seven days as one lap of track, starting from today. Tap a workout and then an open day to move it. */
export function WeekLap({ profile, today, origin, notice, pick, edit }: { profile: Profile; today: Date } & {
  origin: number | null; notice: string; pick(day: number): void; edit(step: 'days' | 'minutes'): void;
}) {
  const large = useLarge();
  const { days, minutes } = profile;
  const week = comingWeek(today).map((item, index) => {
    const on = days.includes(item.day);
    const held = origin === item.day;
    const movable = !on && origin !== null;
    const action = held ? 'Cancel move' : on ? `${minutes} min` : movable ? 'Move here' : 'Open';
    const hint = on ? held ? 'Keep this workout here' : 'Select this workout to move it' : movable ? 'Place the selected workout here' : 'Select a workout first to move it here';
    return {
      ...item, index, on, held, movable, action,
      press: { label: `${index === 0 ? 'Today, ' : ''}${longDate(item.date)}, ${action}`, hint, state: { selected: held }, onPress: () => pick(item.day), testID: `intake-week-${item.day}` },
    };
  });
  const words = (
    <View style={s.infield} pointerEvents="none">
      <Txt role="lead" center={!large}>{countLabel(days.length, 'workout')} a week</Txt>
      <Txt role="detail" color={p.theme.muted} center={!large}>{weekTotal(profile)}</Txt>
      <View accessibilityLiveRegion="polite" aria-live="polite">
        <Txt role="detail" color={notice ? p.theme.accent : p.theme.ink} center={!large}>{notice || 'To move one, tap it and then an open day.'}</Txt>
      </View>
    </View>
  );
  return (
    <>
      {large ? (
        <>
          {words}
          <View>{week.map(day => (
            <Tap key={day.day} {...day.press} style={s.line}>
              <DayDisc {...day} size={u.week.disc} />
              <View style={s.shrink}>
                <Txt role="strong" color={day.on ? p.theme.ink : p.theme.muted}>{day.index ? '' : 'Today, '}{shortDay(day.date)}</Txt>
                <Txt role="detail" color={day.held || day.movable ? p.theme.accent : p.theme.muted}>{day.action}</Txt>
              </View>
            </Tap>
          ))}</View>
        </>
      ) : (
        <Room least={u.week.least} most={u.week.most}>
          {({ width, height }) => {
            const disc = height < u.week.least + 60 || width < 380 ? u.week.small : u.week.disc;
            const inset = disc / 2 + u.week.edge;
            const r = Math.min(width, height) / 2 - inset;
            const side = Math.max(0, height - inset * 2 - r * 2);
            const total = Math.PI * 2 * r + side * 2;
            const cx = width / 2; const top = inset + r; const low = height - inset - r;
            // Clockwise from the top of the lap: round the bend, down the back straight and home again.
            const place = (i: number) => {
              let far = i / 7 * total;
              const bend = Math.PI * r / 2;
              if (far <= bend) return { x: cx + Math.sin(far / r) * r, y: top - Math.cos(far / r) * r };
              far -= bend;
              if (far <= side) return { x: cx + r, y: top + far };
              far -= side;
              if (far <= bend * 2) return { x: cx + Math.cos(far / r) * r, y: low + Math.sin(far / r) * r };
              far -= bend * 2;
              if (far <= side) return { x: cx - r, y: low - far };
              far -= side;
              return { x: cx - Math.cos(far / r) * r, y: top - Math.sin(far / r) * r };
            };
            const lap = `M${cx} ${top - r}A${r} ${r} 0 0 1 ${cx + r} ${top}V${low}A${r} ${r} 0 0 1 ${cx - r} ${low}V${top}A${r} ${r} 0 0 1 ${cx} ${top - r}`;
            return (
              <>
                <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Lane d={lap} length={total} width={u.week.lane} color={p.color.skyBed} duration={1000} cap="butt" />
                </Svg>
                <View style={[s.absolute, { left: cx - r + disc / 2 + p.space.s, right: width - cx - r + disc / 2 + p.space.s, top: top - r * 0.6, bottom: height - low - r * 0.6 }, s.centre]} pointerEvents="none">{words}</View>
                {week.map(day => {
                  const { x, y } = place(day.index);
                  return <Tap key={day.day} {...day.press} give={0.9} style={[s.absolute, { left: x - disc / 2, top: y - disc / 2, zIndex: day.held ? 1 : 0 }]}><DayDisc {...day} size={disc} /></Tap>;
                })}
              </>
            );
          }}
        </Room>
      )}
      <View style={s.edits}>
        <Button compact kind="soft" icon="calendar-days" label={`Edit, Workout days, ${dayNames(days, today)}`} text={plural(days.length, 'day')} onPress={() => edit('days')} testID="intake-edit-days" />
        <Button compact kind="soft" icon="clock-3" label={`Edit, Time per workout, ${minutes} min`} text={`${minutes} min`} onPress={() => edit('minutes')} testID="intake-edit-minutes" />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  absolute: { position: 'absolute' },
  touch: { position: 'absolute', width: p.size.touch, height: p.size.touch, alignItems: 'center', justifyContent: 'center' },
  disc: { borderRadius: p.radius.pill, alignItems: 'center', justifyContent: 'center' },
  lit: { backgroundColor: p.color.sun, borderColor: p.color.sun },
  open: { backgroundColor: p.theme.paper, borderWidth: p.size.ring, borderColor: p.color.skyBed },
  free: { backgroundColor: p.color.sunBed, borderWidth: p.size.ring, borderColor: p.color.sun, borderStyle: 'dashed' },
  held: { backgroundColor: p.color.coral },
  strong: { fontFamily: p.theme.bold },
  number: { fontFamily: p.font.figure },
  day: { position: 'absolute', width: u.week.disc },
  first: { left: p.space.xs, width: 'auto' },
  days: { justifyContent: 'space-evenly' },
  counts: { flexDirection: 'row', justifyContent: 'center', gap: u.days.gap },
  count: { borderRadius: p.radius.pill, alignItems: 'center', justifyContent: 'center' },
  under: { marginTop: -p.space.s },
  stop: { borderRadius: p.radius.pill, alignItems: 'center', justifyContent: 'center' },
  close: { marginVertical: -p.size.hair },
  infield: { gap: p.space.xs },
  centre: { justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.big, paddingVertical: p.space.xs },
  shrink: { flexShrink: 1 },
  edits: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: p.space.s },
});
