import React from 'react';
import { Pressable, View } from 'react-native';
import Svg from 'react-native-svg';
import { dayText, monday } from '../dates';
import type { Day } from '../model';
import { Icon } from './Icon';
import { CircleButton, T, useLayout } from './ui';
import { color, s } from './tokens';
import { todayKit as t, tone, weekBand as w, weekKit as k } from './today.tokens';
import { Rider, Snap, Stretch, usePluck, type Pluck } from './todayBand';

export type DayStatus = 'done' | 'planned' | 'missed' | 'skipped' | 'open';
/** `Mon 28`: enough to name a day inside one or two weeks. */
export const dayNumber = (iso: string) => dayText(iso, { weekday: 'short' }) + ' ' + Number(iso.slice(-2));
export const statusOf = (day: Day, today: string): DayStatus => day.done ? 'done' : day.skipped ? 'skipped'
  : day.planned ? day.iso < today ? 'missed' : 'planned' : 'open';
export const spoken: Record<DayStatus, string> = {
  done: 'Done', planned: 'Planned', missed: 'Still open', skipped: 'Rest day', open: 'Rest day',
};

/** Done days join up across rest days. A planned day that is still open leaves a gap. */
function runs(days: Day[]) {
  const found: { from: number; to: number }[] = [];
  let open = false;
  days.forEach((day, i) => {
    if (day.done) {
      if (open) found[found.length - 1].to = i; else found.push({ from: i, to: i });
      open = true;
    } else if (day.planned) open = false;
  });
  return found;
}

export function useColumns() {
  const { width } = useLayout();
  const column = (width - 2 * w.gutter) / 7;
  return { width, column, at: (i: number) => w.gutter + column * (i + 0.5) };
}

type MarkProps = {
  day: Day; status: DayStatus; held: boolean; expanded?: boolean; blocked: boolean; origin: boolean;
  pluck: Pluck; x: number; width: number; top: number; order: number; hint?: string; select(): void;
};
function DayMark({ day, status, held, expanded, blocked, origin, pluck, x, width, top, order, hint, select }: MarkProps) {
  const { large } = useLayout();
  const disc = held ? [t.held, status === 'planned' && t.heldPlanned]
    : [t.dot, large && t.dotLarge, status === 'planned' && t.planned, status === 'missed' && t.missed, origin && t.origin];
  const ink = held ? s.white : status === 'planned' || origin ? s.accent : status === 'done' ? null : s.muted;
  const web = { 'aria-disabled': blocked, ...(expanded === undefined ? { 'aria-pressed': held } : { 'aria-expanded': expanded }) };
  return <Pressable accessibilityRole="button" accessibilityLabel={`${day.today ? 'Today, ' : ''}${dayText(day.iso)}, ${spoken[status]}`}
    accessibilityHint={hint} accessibilityState={{ selected: held, disabled: blocked, expanded }} {...web} disabled={blocked}
    onPress={select} style={[t.day, { left: x - width / 2, width, height: top + w.height }, blocked && !origin && t.blocked]}>
    <T kind="caption" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[t.dayName, large && t.dayLarge, day.today ? s.accent : s.muted]}>
      {day.today && !large ? 'Today' : day.name}</T>
    <Rider pluck={pluck} x={x} style={[t.markBox, { height: (top + w.base) * 2 }]}>
      <View style={disc}>
        <T kind="digit" maxFontSizeMultiplier={1.3} style={[t.number, ink]}>{day.day}</T>
        {day.done && <Snap index={order + 1} style={[t.badge, held ? t.badgeHeld : t.badgeDay]}>
          <Icon name="check" size={13} tint={color.done} />
        </Snap>}
      </View>
    </Rider>
  </Pressable>;
}

type BandProps = {
  days: Day[]; today: string;
  /** The day the band is pulled up at. */
  held: number; select(index: number): void;
  /** Set when a day opens its detail in place. */
  opened?: number | null;
  /** The band carries on past both edges of the screen, into the weeks around it. */
  endless?: boolean;
  blocked?(day: Day): boolean; origin?: string; hint?: string;
};
/** Seven days on one elastic band: done days join up in marigold, and the chosen day is pulled up. */
export function WeekBand({ days, today, held, select, opened, endless, blocked, origin, hint }: BandProps) {
  const { scale } = useLayout();
  const { width, column, at } = useColumns();
  const pluck = usePluck(at(held), column * w.spread);
  const top = Math.round((t.dayName.height as number) * scale);
  const ends = endless ? { from: -w.thick, to: width + w.thick } : { from: w.gutter + w.inset, to: width - w.gutter - w.inset };
  const cloth = { pluck, thick: w.thick };
  return <View testID="week" style={{ height: top + w.height }}>
    <Svg width={width} height={w.height} style={{ position: 'absolute', top }} accessible={false}>
      <Stretch {...cloth} {...ends} base={w.base + w.lip} tint={tone.waterEdge} index={-1} />
      <Stretch {...cloth} {...ends} base={w.base} tint={color.ice} index={-1} />
      {runs(days).map((run, i) => <React.Fragment key={days[run.from].iso + run.to}>
        <Stretch {...cloth} from={at(run.from)} to={at(run.to)} base={w.base + w.lip} tint={tone.sunEdge} index={i} />
        <Stretch {...cloth} from={at(run.from)} to={at(run.to)} base={w.base} tint={color.done} index={i} />
      </React.Fragment>)}
    </Svg>
    {days.map((day, i) => <DayMark key={day.iso} day={day} status={statusOf(day, today)} held={held === i} expanded={opened === undefined ? undefined : opened === i}
      blocked={!!blocked?.(day)} origin={origin === day.iso} pluck={pluck} x={at(i)} width={column} top={top} hint={hint}
      order={days.slice(0, i).filter(item => item.done).length} select={() => select(i)} />)}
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
