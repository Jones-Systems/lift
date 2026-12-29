import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { dayText, minutes, monday } from '../dates';
import type { Day } from '../model';
import type { Entry, Move, Session, Unit } from '../port';
import { count } from '../progress/records';
import { targetText } from '../shared/Workout';
import { useTone } from './Ground';
import { Icon } from './Icon';
import { loadText, planText, type SetTarget } from './store';
import { color, s, spring } from './tokens';
import { shortLine } from './Track';
import { CircleButton, T, useLayout } from './ui';
import { daySkin, line, todayKit as t, weekKit as k } from './today.tokens';
import { Along } from './todayBand';

export type DayStatus = 'done' | 'planned' | 'missed' | 'skipped' | 'open';
/** `Mon 28`: enough to name a day inside one or two weeks. */
export const dayNumber = (iso: string) => dayText(iso, { weekday: 'short' }) + ' ' + Number(iso.slice(-2));
export const statusOf = (day: Day, today: string): DayStatus => day.done ? 'done' : day.skipped ? 'skipped'
  : day.planned ? day.iso < today ? 'missed' : 'planned' : 'open';
export const spoken: Record<DayStatus, string> = {
  done: 'Done', planned: 'Planned', missed: 'Still open', skipped: 'Rest day', open: 'Rest day',
};

/** Where a heading stands for a screen reader, when its size alone would say something else. */
export const headingLevel = (level: 1 | 2) => ({ accessibilityRole: 'header' as const, 'aria-level': level });

/** What an exercise asks for, set by set. `targets` are the person's own numbers; a plan from elsewhere keeps its own words. */
export const moveText = (move: Move, unit: Unit, targets?: SetTarget[]) => targets ? planText(move, targets, unit)
  : targetText({ ...move, kg: null }, unit) + (move.kind === 'weighted' && move.kg !== null ? ' · ' + loadText(move.kg, unit) : '');
/** What was really done of an exercise: "1 of 2 sets · 20 lb × 8". */
export function loggedText(move: Move, sets: Entry[], unit: Unit) {
  const lines = sets.map(set => shortLine(set, move, unit));
  return `${sets.length < move.sets ? `${sets.length} of ${count(move.sets, 'set')}` : count(sets.length, 'set')} · ${new Set(lines).size === 1 ? lines[0] : lines.join(', ')}`;
}
/** The time a finished day really took. */
export const spentText = (sessions: Session[]) => `${sessions.reduce((sum, session) => sum + minutes(session), 0) || '<1'} min`;

/** A day's state as a shape: a check, a ring, a dashed ring or a short dash. */
export function StateMark({ status }: { status: DayStatus }) {
  const skin = daySkin[useTone()];
  if (status === 'done') return <View style={[t.mark, t.markDone]}><Icon name="check" size={15} /></View>;
  if (status === 'planned') return <View style={[t.mark, t.markPlanned, { borderColor: skin.ring }]} />;
  if (status === 'missed') return <View style={[t.mark, t.markMissed, { borderColor: skin.soft }]} />;
  return <View style={[t.markRest, { backgroundColor: skin.dash }]} />;
}

type MarkProps = {
  day: Day; status: DayStatus; chosen: boolean; expanded?: boolean; blocked: boolean; origin: boolean; lent: boolean; order: number;
  /** Snack minutes on this day. They stand in for the dash of a rest day, and go under the mark (`below`) of any other. */
  snack: number; below: boolean; hint?: string; select(): void; grab?(): void; letGo(): void;
};
function DayMark({ day, status, chosen, expanded, blocked, origin, lent, order, snack, below, hint, select, grab, letGo }: MarkProps) {
  const skin = daySkin[useTone()];
  const { scale, large } = useLayout();
  // Seven columns leave little room to grow, so larger text stops before the numbers touch.
  const grow = Math.min(scale, line.grow), sized = (face: { fontSize: number; lineHeight: number }) => ({ fontSize: face.fontSize * grow, lineHeight: face.lineHeight * grow });
  const rest = status === 'open' || status === 'skipped', minutes = snack > 0 && <T kind="caption" maxFontSizeMultiplier={1.2} numberOfLines={1} style={[sized(line.minutes), { color: skin.now }]}>{snack} min</T>;
  const ink = day.today ? skin.now : rest ? skin.soft : skin.ink;
  const web = Platform.OS === 'web' ? { 'aria-disabled': blocked, ...(expanded === undefined ? { 'aria-pressed': chosen } : { 'aria-expanded': expanded }) } : null;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${day.today ? 'Today, ' : ''}${dayText(day.iso)}, ${spoken[status]}`}
    accessibilityHint={hint} accessibilityValue={snack ? { text: snack + ' snack minutes' } : undefined}
    accessibilityState={{ selected: chosen, disabled: blocked, expanded }} {...web} disabled={blocked}
    onPress={select} onLongPress={grab} delayLongPress={line.hold} onPressOut={letGo}
    style={({ pressed }) => [s.expand, t.day, blocked && !origin && t.blocked, lent && t.lent, pressed && s.pressed]}>
    <T kind="caption" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[t.centered, { color: day.today ? skin.now : skin.soft }]}>
      {day.today && !large ? 'Today' : day.name}</T>
    <T kind="value" maxFontSizeMultiplier={1.3} style={[t.number, sized(line.digits), { color: ink }]}>{day.day}</T>
    <Along index={order} style={t.state}>{rest && !origin && minutes || <StateMark status={origin ? 'missed' : status} />}</Along>
    {below && <View style={t.snackRow}>{!rest && minutes}</View>}
  </Pressable>;
}

/** Lets a planned workout be held and carried along the week. */
export type Carry = { can(day: Day): boolean; over(from: number, to: number | null): void; drop(from: number, to: number): void };
type LineProps = {
  days: Day[]; today: string;
  /** The day the selection rests on. */
  held: number; select(index: number): void;
  /** Set when a day opens its detail in place. */
  opened?: number | null;
  blocked?(day: Day): boolean; origin?: string; hint?: string; carry?: Carry;
  /** Snack minutes for a day. */
  snack?(iso: string): number;
};
const still = { userSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'pan-y' } as never;

/** Tempo's week: seven days along one line. The selection travels to the day you choose. */
export function WeekLine({ days, today, held, select, opened, blocked, origin, hint, carry, snack }: LineProps) {
  const { width } = useLayout();
  const quiet = useReduceMotion();
  const skin = daySkin[useTone()];
  const column = (width - 2 * line.gutter) / 7;
  const [grabbed, grab] = useState<{ from: number; to: number } | null>(null);
  const live = useRef({ from: -1, to: -1, moving: false, column, carry, days });
  Object.assign(live.current, { column, carry, days });
  const spot = grabbed?.to ?? held;
  const minutes = days.map(day => snack?.(day.iso) ?? 0);
  const below = days.some((day, i) => minutes[i] > 0 && (day.done || day.planned));
  const at = useSharedValue(line.gutter + spot * column), finger = useSharedValue(0);
  useEffect(() => {
    const to = line.gutter + spot * column;
    at.value = quiet ? to : withSpring(to, spring.settle);
  }, [at, column, quiet, spot]);
  const travelling = useAnimatedStyle(() => ({ transform: [{ translateX: at.value }] }));
  const following = useAnimatedStyle(() => ({ transform: [{ translateX: finger.value }] }));

  const release = (drop: boolean) => {
    const now = live.current, { from, to } = now;
    now.from = now.to = -1;
    now.moving = false;
    if (from < 0) return;
    grab(null);
    now.carry?.over(from, null);
    if (drop && to !== from) now.carry?.drop(from, to);
  };
  const act = useRef(release);
  act.current = release;
  const middle = (index: number) => line.gutter + (index + 0.5) * live.current.column;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: () => live.current.from >= 0,
    onMoveShouldSetPanResponderCapture: () => live.current.from >= 0,
    onPanResponderGrant: () => { live.current.moving = true; },
    onPanResponderMove: (_, drag) => {
      const now = live.current;
      if (now.from < 0) return;
      const x = Math.max(middle(0), Math.min(middle(6), middle(now.from) + drag.dx));
      finger.value = x;
      const to = Math.max(0, Math.min(6, Math.floor((x - line.gutter) / now.column)));
      if (to === now.to) return;
      now.to = to;
      haptic('selection');
      grab({ from: now.from, to });
      now.carry?.over(now.from, to);
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => act.current(true),
    onPanResponderTerminate: () => act.current(false),
  })).current;
  const pick = (index: number) => {
    const now = live.current;
    now.from = now.to = index;
    finger.value = middle(index);
    haptic('selection');
    grab({ from: index, to: index });
    carry?.over(index, index);
  };
  return <View testID="week" {...pan.panHandlers} style={[t.days, Platform.OS === 'web' && still]}>
    <Animated.View pointerEvents="none" style={[t.chosen, { width: column - 2 * line.inset }, skin.chosen, travelling]} />
    {days.map((day, i) => <DayMark key={day.iso} day={day} status={statusOf(day, today)} chosen={spot === i} expanded={opened === undefined ? undefined : opened === i}
      blocked={!!blocked?.(day)} origin={origin === day.iso} lent={grabbed?.from === i && grabbed.to !== i} order={i} hint={hint} snack={minutes[i]} below={below}
      select={() => select(i)} grab={carry?.can(day) ? () => pick(i) : undefined}
      // Letting go before moving puts the workout straight back.
      letGo={() => { if (live.current.from === i && !live.current.moving) setTimeout(() => { if (!live.current.moving) release(false); }); }} />)}
    {grabbed && <Animated.View pointerEvents="none" style={[t.carried, below && t.carriedOver, following]}><Icon name="bell" size={20} tint={color.ink} /></Animated.View>}
  </View>;
}

export function weekTitle(first: string, today: string) {
  const away = Math.round((Date.parse(first) - Date.parse(monday(today))) / 6048e5);
  return away === 0 ? 'This week' : away === 1 ? 'Next week' : away === -1 ? 'Last week' : away > 0 ? `In ${away} weeks` : `${-away} weeks ago`;
}

/** Which week this is, with the weeks before and after it one tap away. */
export function WeekTurner({ title, label, earlier, later, turn }: {
  title: string; label: string; earlier: boolean; later: boolean; turn(weeks: number): void;
}) {
  return <View style={k.turner}>
    <View style={s.fill} accessible accessibilityLiveRegion="polite">
      <T kind="sub">{title}</T>
      <T kind="detail" style={s.muted}>{label}</T>
    </View>
    <CircleButton icon="back" label="Previous week" reason={earlier ? undefined : 'This is the earliest week here.'} onPress={() => turn(-1)} />
    <CircleButton icon="next" label="Next week" reason={later ? undefined : 'This is the latest week here.'} onPress={() => turn(1)} />
  </View>;
}
