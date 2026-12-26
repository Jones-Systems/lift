import React, { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import type { ScheduleConflictChoice, ScheduleTime } from '../../api/domain';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Movement } from '../athlete/contract';
import { atOf, civil, dayText, makeWeek, minuteOf, monday, shift, timeText } from '../dates';
import type { Day, Journey } from '../model';
import type { Calendar } from '../port';
import { portraits } from '../portraits';
import { count } from '../progress/records';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Pull, Squeeze } from './motion';
import { color, s, spring } from './tokens';
import { weekKit as k, weekMove as m } from './today.tokens';
import { chosenState, Strand } from './todayBand';
import { Quiet } from './todayHero';
import { Action, CircleButton, Page, T } from './ui';
import { dayNumber, useColumns, WeekBand, weekTitle, WeekTurner } from './WeekBand';

const horizon = 28;

/** The workout hangs from its old day on a strand, and swings over to the new one. The further it is pulled, the thinner it gets. */
function Tether({ from, to, movement }: { from: number; to: number; movement?: Movement }) {
  const quiet = useReduceMotion();
  const { width } = useColumns();
  const x = useSharedValue(quiet ? to : from), down = useSharedValue(quiet ? 1 : 0.4);
  const hanging = useRef(false);
  useEffect(() => {
    if (quiet) { x.value = to; down.value = 1; return; }
    // It is seen on its old day first. After that it follows each choice at once.
    const wait = hanging.current ? 0 : m.wait;
    hanging.current = true;
    x.value = withDelay(wait, withSpring(to, spring.settle));
    down.value = withDelay(wait, withSpring(1, spring.stretch));
  }, [down, quiet, to, x]);
  const middle = m.lane - m.bead / 2 + 22;
  const strand = useAnimatedProps(() => {
    const end = middle * down.value, away = Math.abs(x.value - from);
    return { d: `M${from} ${m.start}C${from} ${end + m.sag} ${((from + x.value) / 2).toFixed(1)} ${(end + m.sag).toFixed(1)} ${x.value.toFixed(1)} ${end.toFixed(1)}`,
      strokeWidth: Math.max(m.thin, m.thick - away / m.thinning) };
  }, [from, middle]);
  const hung = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: middle * (down.value - 1) }] }), [middle]);
  return <View pointerEvents="none" style={k.lane} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={width} height={m.lane + m.sag} style={{ position: 'absolute' }}>
      <Strand animatedProps={strand} stroke={color.done} strokeLinecap="round" fill="none" />
    </Svg>
    <Animated.View style={[k.hung, hung]}>
      {movement ? <Image accessible={false} source={portraits[movement]} resizeMode="contain" style={k.hungPicture} /> : <Icon name="bell" size={24} />}
    </Animated.View>
  </View>;
}

const periods = ['any', 'morning', 'afternoon', 'evening', 'exact'] as const;
/** Where an exact time starts from each period, in minutes after midnight. */
const anchors = { any: 420, morning: 420, afternoon: 750, evening: 1080 };
const lastMinute = 1425;

function Step({ label, icon, off, onPress }: { label: string; icon: SymbolName; off: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} aria-disabled={off} onPress={() => { if (!off) onPress(); }} style={k.step}>
    <Icon name={icon} tint={off ? color.muted : color.ink} />
  </Squeeze>;
}
function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} {...(on === undefined ? {} : chosenState(on))} onPress={onPress} style={[k.chip, on && k.chipOn]}>
    <T kind="label" style={on ? s.white : null}>{label}</T>
  </Squeeze>;
}
function TimeOfDay({ time, setTime }: { time: ScheduleTime; setTime(next: ScheduleTime): void }) {
  const minute = time.kind === 'exact' ? minuteOf(time.at) : anchors[time.kind];
  const nudge = (delta: number) => setTime({ kind: 'exact', at: atOf(Math.min(lastMinute, Math.max(0, minute + delta))) });
  return <View style={k.section}>
    <T kind="sub" accessibilityRole="header">Time of day</T>
    <View style={k.chips}>
      {periods.map(kind => <Chip key={kind} label={kind === 'exact' ? 'Exact time' : timeText({ kind })} on={time.kind === kind}
        onPress={() => setTime(kind === 'exact' ? { kind, at: atOf(minute) } : { kind })} />)}
    </View>
    {time.kind === 'exact' && <Arrive from="below" style={s.stack}>
      <View style={k.clock}>
        <Step icon="minus" label="15 minutes earlier" off={minute <= 0} onPress={() => nudge(-15)} />
        <T kind="value" accessibilityLiveRegion="polite" style={[s.tabular, s.centered, s.shrink]}>{timeText(time)}</T>
        <Step icon="plus" label="15 minutes later" off={minute >= lastMinute} onPress={() => nudge(15)} />
      </View>
      <View style={k.hours}>
        <Chip label="1 hour earlier" onPress={() => nudge(-60)} />
        <Chip label="1 hour later" onPress={() => nudge(60)} />
      </View>
    </Arrive>}
  </View>;
}

function Option({ label, detail, on, onPress }: { label: string; detail: string; on: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail} {...chosenState(on)} onPress={onPress} style={[k.option, on && k.optionOn]}>
    <View style={[k.radio, on && k.radioOn]}>{on && <Icon name="check" size={14} tint={color.surface} />}</View>
    <View style={s.fill}><T kind="label">{label}</T><T kind="detail" style={s.muted}>{detail}</T></View>
  </Squeeze>;
}

/** Moves one planned workout to another day, and to a time of day. */
export function WeekMove({ j, calendar }: { j: Journey; calendar: Calendar }) {
  const { data } = j;
  const schedule = calendar.value;
  const today = schedule?.today ?? civil();
  const from = j.route.date ?? today;
  const taken = (date: string) => schedule?.days.find(row => row.date === date && row.status !== 'skipped');
  const [dest, setDest] = useState(() => Array.from({ length: 7 }, (_, n) => shift(from, n + 1)).find(date => date >= today && !taken(date)) ?? shift(from, 1));
  const [choice, choose] = useState<ScheduleConflictChoice>();
  const [time, setTime] = useState<ScheduleTime>(() => schedule?.days.find(row => row.date === from)?.time ?? { kind: 'any' });
  const [submitted, sent] = useState<{ date: string; time: ScheduleTime }>();
  const [turned, turning] = useState(0);
  const { at, width } = useColumns();
  const week = makeWeek(data, dest);
  const first = week.days[0].iso, anchor = monday(today);
  const held = week.days.findIndex(day => day.iso === dest);
  const row = schedule?.days.find(item => item.date === dest);
  const occupied = row?.status === 'planned', shifting = occupied && choice === 'shift';
  const following = schedule?.days.filter(item => item.status === 'planned' && item.date >= dest && item.date !== from).slice(0, 2) ?? [];
  const moving = schedule?.days.find(item => item.date === from)?.planName ?? 'This workout';
  const kept = data.paused?.sets.length ?? 0;
  const changed = schedule?.days.some(item => item.date === dest && item.movedFrom === from);
  useEffect(() => {
    if (!submitted || !changed || calendar.busy || calendar.problem) return;
    const when = calendar.times && submitted.time.kind !== 'any' ? ' · ' + timeText(submitted.time) : '';
    j.notify('Moved to ' + dayText(submitted.date, { weekday: 'long', month: 'short', day: 'numeric' }) + when + '.');
    j.go('week', { date: submitted.date });
  }, [submitted, changed, calendar.busy, calendar.problem]);
  const closed = (day: Day) => day.iso === from || day.done || day.iso < today;
  const pick = (date: string) => { choose(undefined); sent(undefined); setDest(date); };
  const turn = (weeks: number) => {
    const { days } = makeWeek(data, shift(first, weeks * 7));
    turning(weeks);
    pick((days.find(day => !closed(day) && !day.planned) ?? days.find(day => !closed(day)) ?? days[0]).iso);
  };
  const blocked = calendar.busy || dest === from || dest < today || row?.status === 'done' || occupied && !choice;
  const reason = calendar.busy || !blocked ? undefined : occupied ? 'Choose what happens to the workout already there.' : 'Choose a day from today on.';
  const start = from < first ? -m.edge : from > shift(first, 6) ? width + m.edge : at(week.days.findIndex(day => day.iso === from));
  return <Page id="tempo-reschedule" flush footer={<>
    <Action label={calendar.busy ? 'Moving…' : shifting ? 'Move and shift future workouts' : 'Move workout'} reason={reason} onPress={() => {
      if (blocked) return;
      sent({ date: dest, time });
      calendar.change({ kind: 'move', fromDate: from, toDate: dest, ...(occupied && choice ? { onConflict: choice } : {}) }, time);
    }} />
    <View style={k.foot}><Quiet label="Keep original day" ink={color.action} onPress={j.back} reason={calendar.busy ? 'Moving…' : undefined} /></View>
  </>}>
    <View style={k.bar}>
      <CircleButton icon="back" label="Back" onPress={j.back} />
      <T kind="title" testID="heading" accessibilityRole="header" style={s.shrink}>Pick a new day</T>
    </View>
    <WeekTurner title={weekTitle(first, today)} label={week.label} earlier={first > anchor} later={first < shift(anchor, horizon)} turn={turn} />
    <Pull key={first} direction={turned}>
      <WeekBand endless days={week.days} today={today} held={held} select={index => pick(week.days[index].iso)} blocked={closed} origin={from} />
    </Pull>
    <Tether key={start} from={start} to={at(held)} movement={data.plan?.moves[0]?.movement ?? undefined} />
    <View style={k.body}>
      <View style={[k.panel, k.panelUnder, k.plan]}>
        <T kind="value" accessibilityLiveRegion="polite" style={s.top8}>{dayText(dest, { weekday: 'long', month: 'short', day: 'numeric' })}</T>
        {occupied && <View style={k.options}>
          <T>{row.planName} is already planned here.</T>
          <Option label="Swap the two days" detail={`${dayNumber(from)} and ${dayNumber(dest)} trade places.`} on={choice === 'swap'} onPress={() => choose('swap')} />
          <Option label="Shift this and all later workouts" detail={following.map(item => `${dayNumber(item.date)} to ${dayNumber(shift(item.date, 1))}`).join(', ') + ', and so on.'} on={choice === 'shift'} onPress={() => choose('shift')} />
        </View>}
        {!occupied && <T>{moving} moves here from {dayText(from, { weekday: 'long' })}.</T>}
      </View>
      {calendar.times && <TimeOfDay time={time} setTime={setTime} />}
      {kept > 0 && <View style={k.kept}><Icon name="check" size={20} tint={color.limeInk} />
        <T style={s.shrink}>Your {count(kept, 'logged set')} {kept === 1 ? 'stays' : 'stay'} saved. Resume from Today whenever you’re ready.</T></View>}
    </View>
  </Page>;
}
