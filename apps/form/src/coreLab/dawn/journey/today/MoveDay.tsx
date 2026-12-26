import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Icon } from '../../../../features/shared/icons';
import { haptic } from '../../../../features/shared/motion';
import { webChoice } from '../../../../features/shared/webChoice';
import { scheduleLabel, type Period, type Schedule } from '../../../Reschedule';
import { dayFrom } from '../model';
import { Tap } from '../motion';
import { useDawn } from '../state';
import { Button, Card, d, light, Sheet, theme, Txt, useGutter, useLarge } from '../ui';
import { ArcLine, ArcSun, dipAt } from './DayArc';
import { longDate } from './WeekSuns';

const g = d.move;
const periods: readonly { id: Period; label: string }[] = [
  { id: 'any', label: 'Any time' }, { id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon' }, { id: 'evening', label: 'Evening' },
];
const times: Record<Exclude<Period, 'any'>, readonly string[]> = {
  morning: ['6:00 AM', '7:00 AM', '8:00 AM', '9:00 AM'],
  afternoon: ['12:00 PM', '1:30 PM', '3:00 PM', '4:30 PM'],
  evening: ['5:30 PM', '6:30 PM', '7:30 PM', '8:30 PM'],
};

/**
 * Moves today's workout to another day and, if wanted, a part of the day or a time. Logged sets belong to the
 * workout, so they move with it. A failed save keeps the earlier day and the new choice, beside Retry.
 */
export function MoveDay({ save, close }: { /** Returns false when the change was not saved. */ save(next: Schedule): boolean | void; close(): void }) {
  const { now, plan, active, schedule: current, coming } = useDawn();
  const [draft, setDraft] = useState(current);
  const [failed, setFailed] = useState(false);
  const large = useLarge();
  const narrow = useWindowDimensions().width < 360;
  const logged = active?.entries.length ?? 0;
  const changed = draft.day !== current.day || draft.period !== current.period || draft.time !== current.time;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = dayFrom(now, i);
    return { date, other: coming.find(item => !item.moved && item.date.toDateString() === date.toDateString())?.plan.name };
  });
  const chosen = days[draft.day];
  const submit = () => {
    if (save(draft) !== false) return;
    setFailed(true);
    haptic('error');
  };
  const choose = (next: Schedule) => { setDraft(next); haptic('selection'); };

  return (
    <Sheet title="Reschedule" detail={(active?.plan ?? plan).name} close={close} testID="reschedule"
      footer={(
        <>
          {failed && (
            <Card flat cut="b" color={light.peach} testID="reschedule-failed" style={s.failed}>
              <View accessibilityRole="alert" accessibilityLiveRegion="assertive">
                <Txt role="strong">Couldn’t save the change</Txt>
                <Txt role="small">{`Still set for ${scheduleLabel(current, now)}. Your new choice is still selected.`}</Txt>
              </View>
            </Card>
          )}
          <View style={s.pair}>
            <Button wide kind="soft" label="Cancel" onPress={close} />
            <Button wide label={failed ? 'Retry' : 'Save'} icon={failed ? 'rotate-cw' : undefined} onPress={submit} disabled={!changed && !failed}
              hint={changed || failed ? undefined : 'Choose another day or time to save.'} testID="reschedule-save" />
          </View>
        </>
      )}>
      {logged > 0 && (
        <View style={s.kept}>
          <Icon name="circle-check" size={20} color={theme.action} />
          <Txt>{`Your ${logged === 1 ? 'logged set stays' : `${logged} logged sets stay`} with this workout.`}</Txt>
        </View>
      )}
      <DaySky days={days} chosen={draft.day} choose={day => choose({ ...draft, day })} />
      <View accessibilityLiveRegion="polite">
        <Txt role="title">{draft.day ? longDate(chosen.date) : 'Today'}</Txt>
        <Txt tone="muted">
          {draft.day === current.day ? 'It’s planned for this day now.' : chosen.other ? `${chosen.other} is planned that day too.` : 'Nothing else is planned that day.'}
        </Txt>
      </View>

      <Group label="Time of day">
        {periods.map(({ id, label }) => (
          <Pick key={id} label={label} checked={draft.period === id} style={large ? s.half : narrow ? [s.half, s.beside] : s.quarter} onPress={() => choose({ day: draft.day, period: id })}>
            {!large && <TimeMark period={id} />}
          </Pick>
        ))}
      </Group>
      {draft.period !== 'any' && (
        <Group label="Start time">
          <Pick label="No set time" checked={!draft.time} style={s.time} onPress={() => choose({ day: draft.day, period: draft.period })} />
          {times[draft.period].map(time => (
            <Pick key={time} label={time} checked={draft.time === time} style={s.time} onPress={() => choose({ ...draft, time })} />
          ))}
        </Group>
      )}
    </Sheet>
  );
}

/** The next seven days under one arc. The workout's sun rides to whichever day is chosen. */
function DaySky({ days, chosen, choose }: { days: readonly { date: Date; other?: string }[]; chosen: number; choose(day: number): void }) {
  const [width, setWidth] = useState(0);
  const gutter = useGutter();
  const large = useLarge();
  const spoken = (i: number) => i ? longDate(days[i].date) : `Today, ${longDate(days[i].date)}`;
  const short = (i: number) => i ? days[i].date.toLocaleDateString('en-US', { weekday: 'short' }) : 'Today';
  if (large) {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={s.options}>
        {days.map(({ date }, i) => (
          <Pick key={i} label={`${short(i)} ${date.getDate()}`} spoken={spoken(i)} checked={i === chosen} style={s.half} onPress={() => choose(i)} />
        ))}
      </View>
    );
  }
  const step = width / days.length;
  const arc = { width, crest: g.crest, dip: g.dip };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Day" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={[s.sky, { marginHorizontal: -gutter }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="dawn-move-sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={theme.paper} /><Stop offset="0.5" stopColor={light.butter} /><Stop offset="1" stopColor={light.peach} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dawn-move-sky)" />
      </Svg>
      {!!width && (
        <>
          <ArcLine {...arc} color={light.gold} />
          <Svg pointerEvents="none" width={width} height={g.sky} style={StyleSheet.absoluteFill}>
            {days.map(({ other }, i) => other && (
              <Circle key={i} cx={step * (i + 0.5)} cy={g.crest + dipAt(i, g.dip)} r={g.other} fill={light.butter} stroke={light.goldDeep} strokeWidth={2} strokeDasharray="4 4" />
            ))}
          </Svg>
          <ArcSun {...arc} at={chosen} size={g.sun}>
            <Svg width="100%" height="100%" viewBox="0 0 48 48">
              <Circle cx={24} cy={24} r={23} fill={light.sun} />
              <Path d="M1.2 27Q22 33 46.6 21C49 36 38 47 24 47C12 47 2.4 39 1.2 27Z" fill={light.sunDeep} />
            </Svg>
          </ArcSun>
        </>
      )}
      <View pointerEvents="none" style={s.hill}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Path d="M0 22Q26 2 52 8T100 18V100H0Z" fill={light.water} />
          <Path d="M0 31Q28 10 54 15T100 28V100H0Z" fill={light.leaf} />
        </Svg>
      </View>
      <View style={s.columns}>
        {days.map(({ date }, i) => {
          const checked = i === chosen;
          return (
            <Tap key={i} accessibilityRole="radio" accessibilityLabel={spoken(i)} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
              depth={0.94} onPress={() => { if (!checked) choose(i); }} style={s.column}>
              <Txt role="small" center style={checked && s.bold}>{short(i)}</Txt>
              <Txt role={checked ? 'strong' : 'body'} center>{date.getDate()}</Txt>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={s.group}>
      <View style={s.heading}><Txt role="strong">{label}</Txt><Txt role="small" tone="muted">Optional</Txt></View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.options}>{children}</View>
    </View>
  );
}

/** One of a few choices. The chosen one is lit the way today is lit in the week. */
function Pick({ label, spoken = label, checked, onPress, style, children }: {
  label: string; spoken?: string; checked: boolean; onPress(): void; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  return (
    <Tap accessibilityRole="radio" accessibilityLabel={spoken} accessibilityState={{ checked }} {...webChoice('radio', { checked })}
      onPress={() => { if (!checked) onPress(); }} style={[s.pick, checked && s.picked, style]}>
      {children}
      <Txt role={children ? 'small' : 'body'} center style={checked && s.bold}>{label}</Txt>
    </Tap>
  );
}

/** Where the sun stands at that time of day. */
function TimeMark({ period }: { period: Period }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={g.mark * 1.8} height={g.mark} viewBox="0 0 54 30">
        {period === 'any' && <Path d="M7 25Q27 -8 47 25" fill="none" stroke={light.goldDeep} strokeWidth={3} strokeDasharray="0.5 6.5" strokeLinecap="round" />}
        {period === 'morning' && <Path d="M5 25A10 10 0 0 1 25 25Z" fill={light.goldDeep} />}
        {period === 'afternoon' && <Circle cx={27} cy={11} r={9} fill={light.goldDeep} />}
        {period === 'evening' && <Path d="M29 25A10 10 0 0 1 49 25Z" fill={light.ember} />}
        <Path d="M3 26H51" stroke={theme.action} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  failed: { paddingVertical: d.gap.md },
  pair: { flexDirection: 'row', gap: d.gap.sm },
  kept: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, backgroundColor: light.foam, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md, ...d.cut.a },
  sky: { height: g.sky, overflow: 'hidden' },
  hill: { position: 'absolute', left: 0, right: 0, bottom: 0, height: g.hill },
  columns: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 0, justifyContent: 'flex-end', paddingBottom: d.gap.sm },
  bold: { fontFamily: theme.bold },
  group: { gap: d.gap.sm },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: d.gap.md },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  pick: { minHeight: d.touch, alignItems: 'center', justifyContent: 'center', gap: d.gap.hair, paddingHorizontal: d.gap.xs, paddingVertical: d.gap.sm, borderRadius: d.round.lg, backgroundColor: light.foam, borderWidth: d.gap.hair, borderColor: light.foam },
  picked: { backgroundColor: light.butter, borderColor: light.goldDeep },
  quarter: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: g.quarter },
  half: { flexGrow: 1, minWidth: g.half },
  beside: { flexDirection: 'row', gap: d.gap.sm },
  time: { flexGrow: 1, minWidth: g.time },
});
