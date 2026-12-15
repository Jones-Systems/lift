// Reschedule: pick a day, then optionally a part of the day or an exact time, and see what the move would sit
// next to before committing. Overlaps offer the next free start. After a move, an in-flow toast offers Undo, and
// Undo is acknowledged in words ("Back on Friday, evening") so nobody wonders whether it worked.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../icons';
import { ControlSheet } from './ControlSheet';
import { InlineToast } from './InlineToast';
import {
  collisionsFor, DAY_KEYS, DAY_NAMES, describeTime, formatClock, moveItem, nextFreeStart, PERIOD_HINTS, PERIOD_LABELS,
  type Collision, type DayKey, type DayPeriod, type ScheduledItem, type TimeChoice,
} from './model';
import { ControlButton, CText, IconButton, useControls } from './skin';
import { controlLayout as L, hairline, selectionStroke, space } from './tokens';

const SHORT: Record<DayKey, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
const PERIODS: readonly DayPeriod[] = ['morning', 'midday', 'evening'];
type Mode = TimeChoice['kind'];

export type RescheduleSheetProps = {
  visible: boolean;
  week: readonly ScheduledItem[];
  itemId: string;
  onConfirm: (day: DayKey, time: TimeChoice) => void;
  onClose: () => void;
  /** Days before this one are unavailable ("It's already past"). */
  firstDay?: DayKey;
  /** Calendar dates shown under each weekday. */
  dates?: Readonly<Record<DayKey, number>>;
  testID?: string;
  inline?: boolean;
};

function defaultTarget(item: ScheduledItem, firstDay: DayKey): DayKey {
  const start = Math.max(DAY_KEYS.indexOf(firstDay), DAY_KEYS.indexOf(item.day) + 1);
  return DAY_KEYS[Math.min(DAY_KEYS.length - 1, start)];
}

/** Mounts only while visible, so every opening starts from the session's current day and time. */
export function RescheduleSheet(props: RescheduleSheetProps) {
  const item = props.week.find((entry) => entry.id === props.itemId);
  if (!props.visible || !item) return null;
  return <RescheduleContent {...props} item={item} />;
}

function RescheduleContent({ week, item, firstDay = 'mon', dates, onConfirm, onClose, testID = 'reschedule', inline }: RescheduleSheetProps & { item: ScheduledItem }) {
  const { large } = useControls();
  const [day, setDay] = useState<DayKey>(() => defaultTarget(item, firstDay));
  const [mode, setMode] = useState<Mode>(item.time.kind);
  const [period, setPeriod] = useState<DayPeriod>(item.time.kind === 'period' ? item.time.period : 'morning');
  const [minutes, setMinutes] = useState(item.time.kind === 'exact' ? item.time.minutes : 7 * 60 + 30);
  const time: TimeChoice = mode === 'any' ? { kind: 'any' } : mode === 'period' ? { kind: 'period', period } : { kind: 'exact', minutes };
  const collisions = collisionsFor(week, item.id, day, time);
  const overlap = collisions.find((c) => c.kind === 'overlap');
  const free = overlap ? nextFreeStart(week, item.id, day, minutes) : null;
  const unchanged = day === item.day && describeTime(time) === describeTime(item.time);
  const firstIndex = DAY_KEYS.indexOf(firstDay);
  const footer = (
    <View style={[s.footer, large && s.footerLarge]}>
      <ControlButton kind="secondary" label="Cancel" fill={!large} onPress={onClose} testID={`${testID}-cancel`} />
      <ControlButton label={unchanged ? 'No change' : overlap ? 'Move anyway' : `Move to ${SHORT[day]}`} fill={!large}
        disabled={unchanged} disabledReason="Pick a different day or time first."
        onPress={() => onConfirm(day, time)} testID={`${testID}-confirm`} />
    </View>
  );
  return (
    <ControlSheet visible inline={inline} title="Reschedule" onClose={onClose} testID={testID} footer={footer}
      subtitle={`${item.title} · ${item.duration} min · now ${DAY_NAMES[item.day]}, ${describeTime(item.time).toLowerCase()}`}>
      <View style={s.section}>
        <CText role="label" tone="secondary" accessibilityRole="header">Day</CText>
        {large ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={s.dayList}>
            {DAY_KEYS.map((key, index) => (
              <DayChoice key={key} day={key} week={week} itemId={item.id} selected={key === day} current={key === item.day}
                disabled={index < firstIndex} date={dates?.[key]} onPress={() => setDay(key)} stacked testID={`${testID}-day-${key}`} />
            ))}
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.dayStrip}
            accessibilityRole="radiogroup" accessibilityLabel="Day">
            {DAY_KEYS.map((key, index) => (
              <DayChoice key={key} day={key} week={week} itemId={item.id} selected={key === day} current={key === item.day}
                disabled={index < firstIndex} date={dates?.[key]} onPress={() => setDay(key)} testID={`${testID}-day-${key}`} />
            ))}
          </ScrollView>
        )}
      </View>

      <View style={s.section}>
        <CText role="label" tone="secondary" accessibilityRole="header">Time</CText>
        <Segmented
          options={[{ id: 'any', label: 'Any time' }, { id: 'period', label: 'Part of day' }, { id: 'exact', label: 'Exact time' }]}
          value={mode}
          onChange={(next) => setMode(next as Mode)}
          testID={`${testID}-mode`}
        />
        {mode === 'any' ? <CText role="meta" tone="secondary">Fits wherever the day allows. You’ll get one reminder that morning.</CText> : null}
        {mode === 'period' ? (
          <View accessibilityRole="radiogroup" accessibilityLabel="Part of day" style={[s.periods, large && s.periodsLarge]}>
            {PERIODS.map((p) => (
              <Chip key={p} label={PERIOD_LABELS[p]} hint={PERIOD_HINTS[p]} selected={p === period} onPress={() => setPeriod(p)} testID={`${testID}-period-${p}`} />
            ))}
          </View>
        ) : null}
        {mode === 'exact' ? <TimeStepper minutes={minutes} onChange={setMinutes} testID={`${testID}-time`} /> : null}
      </View>

      <View style={s.section}>
        <CText role="label" tone="secondary" accessibilityRole="header">{`What else is on ${DAY_NAMES[day]}`}</CText>
        <CollisionPreview collisions={collisions} day={day} />
        {overlap && free !== null ? (
          <ControlButton kind="secondary" compact icon="clock" label={`Use ${formatClock(free)} instead`} onPress={() => setMinutes(free)}
            testID={`${testID}-free`} />
        ) : null}
      </View>
    </ControlSheet>
  );
}

function DayChoice({ day, week, itemId, selected, current, disabled, date, onPress, stacked, testID }: {
  day: DayKey; week: readonly ScheduledItem[]; itemId: string; selected: boolean; current: boolean; disabled: boolean; date?: number;
  onPress: () => void; stacked?: boolean; testID: string;
}) {
  const { skin } = useControls();
  const items = week.filter((entry) => entry.day === day && entry.id !== itemId);
  const fg = selected ? 'onAction' : disabled ? 'secondary' : 'ink';
  const summary = items.length ? items.map((entry) => entry.title).join(', ') : 'Nothing planned';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={`${DAY_NAMES[day]}${date ? ` ${date}` : ''}${current ? ', current day' : ''}. ${summary}.${disabled ? ' Already past.' : ''}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [stacked ? s.dayRow : s.dayCell, {
        borderRadius: skin.radius.small,
        backgroundColor: selected ? skin.color.action : pressed ? skin.color.selection : disabled ? skin.color.sunken : skin.color.surface,
        borderColor: selected ? skin.color.action : current ? skin.color.ink : skin.color.line,
        borderWidth: current && !selected ? selectionStroke : hairline,
      }]}
    >
      {stacked ? (
        <>
          <View style={s.dayRowText}>
            <CText role="bodyStrong" tone={fg}>{`${DAY_NAMES[day]}${date ? ` ${date}` : ''}`}</CText>
            <CText role="meta" tone={selected ? 'onAction' : 'secondary'}>{current ? `Now · ${summary}` : summary}</CText>
          </View>
          {selected ? <Icon name="check" size="nav" color={skin.color.onAction} /> : null}
        </>
      ) : (
        <>
          <CText role="caption" tone={fg}>{SHORT[day]}</CText>
          <CText role="number" tone={fg}>{date ? String(date) : ' '}</CText>
          <View style={s.dots}>
            {items.slice(0, 3).map((entry) => (
              <View key={entry.id} style={[s.dot, {
                backgroundColor: entry.kind === 'strength' || entry.kind === 'commitment' ? (selected ? skin.color.onAction : skin.color.ink) : skin.color.transparent,
                borderColor: selected ? skin.color.onAction : skin.color.ink,
              }]} />
            ))}
          </View>
          <CText role="caption" tone={selected ? 'onAction' : 'secondary'}>{current ? 'Now' : ' '}</CText>
        </>
      )}
    </Pressable>
  );
}

export function Segmented({ options, value, onChange, testID }: {
  options: readonly { id: string; label: string }[]; value: string; onChange: (id: string) => void; testID: string;
}) {
  const { skin, large } = useControls();
  return (
    <View accessibilityRole="radiogroup" style={[s.segmented, large && s.segmentedLarge, { borderRadius: skin.radius.small, backgroundColor: skin.color.sunken, borderColor: skin.color.line }]}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable key={option.id} testID={`${testID}-${option.id}`} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.id)}
            style={[s.segment, large && s.segmentLarge, {
              borderRadius: skin.radius.small,
              backgroundColor: selected ? skin.color.surface : skin.color.transparent,
              borderColor: selected ? skin.color.ink : skin.color.transparent,
            }]}>
            <CText role="caption" tone={selected ? 'ink' : 'secondary'} align="center">{option.label}</CText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Chip({ label, hint, selected, onPress, testID }: { label: string; hint?: string; selected: boolean; onPress: () => void; testID: string }) {
  const { skin } = useControls();
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={hint ? `${label}, ${hint}` : label}
      onPress={onPress}
      style={({ pressed }) => [s.chip, {
        borderRadius: skin.radius.chip,
        backgroundColor: selected ? skin.color.selection : pressed ? skin.color.sunken : skin.color.surface,
        borderColor: selected ? skin.color.action : skin.color.line,
        borderWidth: selected ? selectionStroke : hairline,
      }]}>
      <CText role="bodyStrong" tone={selected ? 'action' : 'ink'}>{label}</CText>
      {hint ? <CText role="caption" tone="secondary">{hint}</CText> : null}
    </Pressable>
  );
}

const STEP_MINUTES = 15;

function TimeStepper({ minutes, onChange, testID }: { minutes: number; onChange: (minutes: number) => void; testID: string }) {
  const { skin } = useControls();
  const set = (value: number) => onChange(Math.min(22 * 60, Math.max(5 * 60, value)));
  return (
    <View style={[s.time, { borderRadius: skin.radius.field, borderColor: skin.color.controlBorder, backgroundColor: skin.color.surface }]}
      accessible accessibilityRole="adjustable" accessibilityLabel="Start time" accessibilityValue={{ text: formatClock(minutes) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => set(minutes + (event.nativeEvent.actionName === 'increment' ? STEP_MINUTES : -STEP_MINUTES))}>
      <IconButton icon="minus" label="15 minutes earlier" onPress={() => set(minutes - STEP_MINUTES)} testID={`${testID}-earlier`} />
      <CText role="value" align="center" style={s.timeValue} testID={`${testID}-value`}>{formatClock(minutes)}</CText>
      <IconButton icon="plus" label="15 minutes later" onPress={() => set(minutes + STEP_MINUTES)} testID={`${testID}-later`} />
    </View>
  );
}

function CollisionPreview({ collisions, day }: { collisions: readonly Collision[]; day: DayKey }) {
  const { skin } = useControls();
  if (!collisions.length) {
    return (
      <View style={[s.preview, { borderRadius: skin.radius.small, backgroundColor: skin.color.successSurface, borderColor: skin.color.success }]} accessibilityLiveRegion="polite">
        <Icon name="circle-check" size="notice" color={skin.color.success} />
        <CText role="body" tone="success" style={s.previewText}>{`${DAY_NAMES[day]} is clear. Nothing else is planned.`}</CText>
      </View>
    );
  }
  return (
    <View style={s.previewList} accessibilityLiveRegion="polite">
      {collisions.map((collision) => {
        const tone = collision.kind === 'overlap' ? 'error' : collision.kind === 'backToBack' ? 'warning' : 'ink';
        const bg = collision.kind === 'overlap' ? skin.color.errorSurface : collision.kind === 'backToBack' ? skin.color.warningSurface : skin.color.sunken;
        const border = collision.kind === 'overlap' ? skin.color.error : collision.kind === 'backToBack' ? skin.color.warning : skin.color.line;
        const icon = collision.kind === 'overlap' ? 'octagon-alert' : collision.kind === 'backToBack' ? 'info' : 'calendar';
        return (
          <View key={collision.item.id} style={[s.preview, { borderRadius: skin.radius.small, backgroundColor: bg, borderColor: border }]}>
            <Icon name={icon} size="notice" color={skin.color[tone]} />
            <CText role="body" tone={tone} style={s.previewText}>{collision.message}</CText>
          </View>
        );
      })}
    </View>
  );
}

/* ---------------- flow helper ---------------- */

type Ack = { kind: 'moved'; text: string } | { kind: 'undone'; text: string } | null;

/**
 * State for a reschedulable week: open/close the sheet, apply a move, undo it once, and the in-flow message that
 * reports each step. Render `status` where the person is looking (directly above the week or the action row).
 */
export function useReschedule(initial: readonly ScheduledItem[], itemId: string) {
  const [week, setWeek] = useState<readonly ScheduledItem[]>(initial);
  const [open, setOpen] = useState(false);
  const [previous, setPrevious] = useState<readonly ScheduledItem[] | null>(null);
  const [ack, setAck] = useState<Ack>(null);
  const item = week.find((entry) => entry.id === itemId);
  const confirm = (day: DayKey, time: TimeChoice) => {
    setPrevious(week);
    setWeek(moveItem(week, itemId, day, time));
    setOpen(false);
    setAck({ kind: 'moved', text: `Moved to ${DAY_NAMES[day]}, ${describeTime(time).toLowerCase()}` });
  };
  const undo = () => {
    if (!previous) return;
    const back = previous.find((entry) => entry.id === itemId);
    setWeek(previous);
    setPrevious(null);
    setAck(back ? { kind: 'undone', text: `Undone. Back on ${DAY_NAMES[back.day]}, ${describeTime(back.time).toLowerCase()}.` } : null);
  };
  const status = ack ? (
    <InlineToast
      tone={ack.kind === 'moved' ? 'success' : 'info'}
      title={ack.text}
      body={ack.kind === 'moved' ? 'Your other sessions stay where they are.' : undefined}
      action={ack.kind === 'moved' ? { label: 'Undo', icon: 'undo-2', onPress: undo, testID: 'reschedule-undo' } : undefined}
      onDismiss={() => setAck(null)}
      testID={`reschedule-${ack.kind}`}
    />
  ) : null;
  return { week, item, open, setOpen, confirm, undo, status, ack };
}

const s = StyleSheet.create({
  section: { gap: space.s8 },
  dayStrip: { gap: space.s4, paddingVertical: space.s2 },
  dayList: { gap: space.s8 },
  dayCell: { minWidth: L.day.minWidth, minHeight: L.day.minHeight, paddingVertical: space.s8, paddingHorizontal: space.s4, alignItems: 'center', gap: space.s2 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: L.cue.rowMinHeight, paddingHorizontal: space.s12, paddingVertical: space.s8 },
  dayRowText: { flex: 1, gap: space.s2 },
  dots: { flexDirection: 'row', gap: space.s2, minHeight: L.day.dot },
  dot: { width: L.day.dot, height: L.day.dot, borderRadius: L.day.dot / 2, borderWidth: hairline },
  segmented: { flexDirection: 'row', padding: space.s4, gap: space.s4, borderWidth: hairline },
  segmentedLarge: { flexDirection: 'column' },
  segment: { flex: 1, minHeight: L.target - space.s8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s4, borderWidth: hairline },
  segmentLarge: { flex: 0, minHeight: L.target },
  periods: { flexDirection: 'row', gap: space.s8 },
  periodsLarge: { flexDirection: 'column' },
  chip: { flex: 1, minHeight: L.chip.minHeight + space.s12, paddingHorizontal: space.s8, paddingVertical: space.s8, alignItems: 'center', justifyContent: 'center', gap: space.s2 },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.s8, borderWidth: hairline },
  timeValue: { flex: 1 },
  previewList: { gap: space.s8 },
  preview: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8, padding: space.s12, borderWidth: hairline },
  previewText: { flex: 1 },
  footer: { flexDirection: 'row', gap: L.paired.gap },
  footerLarge: { flexDirection: 'column-reverse' },
});
