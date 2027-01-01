// Which days, with rest days shown as part of the week, and how long a workout is, shown by the moves that fit in it.
import { Pressable, StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { buildPlan, DAY_KEYS, DAY_NAMES, dropDay, listed, MINUTE_CHOICES, toggle, type DayKey } from '../model';
import { Choice, Panel, Question, TextButton, Tick, Wonder } from '../parts';
import { Credit, Person } from '../Person';
import { ENOUGH, questionOf, TWENTY } from '../questions';
import { M, person as P, week as W } from '../tokens';
import type { StepProps } from '../types';

function weekWords(days: readonly DayKey[]): string {
  const rest = 7 - days.length, names = listed(days.map((day) => DAY_NAMES[day]));
  if (!days.length) return 'Every other day is for rest. Two or three workouts a week is a good start.';
  return `${names}. ${rest === 0 ? 'No rest days' : rest === 1 ? 'One day to rest' : `${rest} days to rest`}${days.length === 1 ? ', and room for a second workout if you want one.' : '.'}`;
}

export function WeekStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const { c } = look;
  const pick = (day: DayKey) => { const next = toggle(a.days, day); set({ days: DAY_KEYS.filter((key) => next.includes(key)) }); };
  return (
    <View style={s.page}>
      <View>
        <Question title={questionOf('week', a)}>Your muscles grow stronger on the days between, so we suggest at least two days of rest a week.</Question>
        <View style={look.roomy ? s.stack : s.week}>
          {DAY_KEYS.map((day) => {
            const on = a.days.includes(day);
            return (
              <Pressable key={day} testID={`ets-day-${day}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${DAY_NAMES[day]}, ${on ? 'workout' : 'rest'}`} onPress={() => pick(day)}
                style={({ pressed }) => [look.roomy ? s.long : s.day, { backgroundColor: on ? c.action : c.tile, borderColor: on ? c.action : c.line, borderWidth: c.lineWidth }, pressed && s.pressed]}>
                {look.roomy ? <><Say role="strong" color={on ? c.onAction : c.ink} style={s.fill}>{DAY_NAMES[day]}</Say><Say role="small" color={on ? c.onAction : c.soft}>{on ? 'Workout' : 'Rest'}</Say></>
                  : <><Say role="strong" color={on ? c.onAction : c.ink} style={s.letters}>{DAY_NAMES[day].slice(0, 3)}</Say><Tick on={on} size={W.letter} /></>}
              </Pressable>
            );
          })}
        </View>
      </View>
      <Panel testID="ets-week-words" tone={a.days.length > 5 ? 'care' : 'quiet'}>
        <Say role="strong" color={a.days.length > 5 ? c.onCare : undefined}>{weekWords(a.days)}</Say>
        {a.days.length > 5 ? <TextButton label="Keep two days for rest" testID="ets-rest" onPress={() => { let days: readonly DayKey[] = a.days; while (days.length > 5) days = dropDay(days); set({ days: DAY_KEYS.filter((day) => days.includes(day)) }); }} /> : null}
      </Panel>
      <Wonder label="How much is enough?" onPress={() => ask(ENOUGH)} testID="ets-ask-rest" />
    </View>
  );
}

/** The people doing the moves of a plan, side by side. */
export function MoveLine({ moves }: { moves: ReturnType<typeof buildPlan>['moves'] }) {
  return <View style={s.line} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{moves.map((move) => move.pose ? <View key={move.name} style={s.lap}><Person pose={move.pose} size={P.moves} /></View> : null)}</View>;
}

export function TimeStep({ a, set, ask }: StepProps) {
  return (
    <View style={s.page}>
      <Question title={questionOf('time', a)}>Rest between sets is included. You can change it on any day.</Question>
      <View accessibilityRole="radiogroup" style={s.list}>
        {MINUTE_CHOICES.map((item) => (
          <Choice key={item.minutes} title={`${item.minutes} minutes`} detail={item.detail} on={a.minutes === item.minutes} onPress={() => set({ minutes: item.minutes })} testID={`ets-minutes-${item.minutes}`}>
            <MoveLine moves={buildPlan({ ...a, minutes: item.minutes }).moves} />
          </Choice>
        ))}
      </View>
      <Wonder label="Is 20 minutes worth it?" onPress={() => ask(TWENTY)} testID="ets-ask-twenty" />
      <Credit />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, page: { gap: M.gap }, list: { gap: M.gap - M.hair }, pressed: { opacity: M.faded }, week: { flexDirection: 'row', gap: W.gap }, stack: { gap: M.tight },
  day: { flex: 1, minHeight: W.tall, borderRadius: W.radius, alignItems: 'center', justifyContent: 'center', gap: M.hair }, long: { flexDirection: 'row', alignItems: 'center', minHeight: M.target, borderRadius: W.radius, paddingHorizontal: M.gap, paddingVertical: M.tight }, letters: { fontSize: W.text, lineHeight: W.text * 1.3 },
  line: { flexDirection: 'row', paddingHorizontal: M.tight, paddingBottom: M.tight }, lap: { marginRight: P.lap },
});
