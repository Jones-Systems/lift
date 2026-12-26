// One week across the top of the plan, with its neighbours a page away. The ring closes round the day being read.
import { StyleSheet, View } from 'react-native';
import { dateOf, longDate, mondayOf } from '../core/history';
import { doneOn, plannedOn, type State } from '../core/model';
import { BrushButton, c, Doodle, paint, PageTurn, PencilCircle, sp, Stamp, Tap, Txt } from './kit';

const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** The day to open when a week is turned to: today, else the first workout in it, else its Monday. */
export function openingDay(state: State, monday: number): number {
  if (monday === mondayOf(0)) return 0;
  const days = DAYS.map((n) => monday + n);
  return days.find((day) => plannedOn(state, day) || doneOn(state, day).some((entry) => entry.kind === 'workout')) ?? monday;
}

const WEEK_NAMES: Record<number, string> = { [-7]: 'Last week', 0: 'This week', 7: 'Next week' };
function weekSpan(monday: number): string {
  const from = dateOf(monday);
  const to = dateOf(monday + 6);
  return from.month === to.month ? `${from.month} ${from.date} to ${to.date}` : `${from.monthShort} ${from.date} to ${to.monthShort} ${to.date}`;
}

export function PlanWeek({ state, direction, onDay }: { state: State; direction: 1 | -1; onDay: (day: number) => void }) {
  const monday = mondayOf(state.selectedDay);
  const first = mondayOf(Math.min(0, ...state.history.map((entry) => entry.day)));
  const last = Math.max(7, mondayOf(Math.max(0, ...state.plan.map((workout) => workout.day))));
  const name = WEEK_NAMES[monday - mondayOf(0)];
  return (
    <View>
      <View style={styles.head}>
        <BrushButton variant="icon" icon="back" label="The week before" disabled={monday <= first} color={monday <= first ? c.pencilPale : c.ink} onPress={() => onDay(openingDay(state, monday - 7))} />
        <View accessible accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.name}>
          <Txt role="hand" align="center">{name ?? weekSpan(monday)}</Txt>
          {name ? <Txt role="small" color={c.pencil} align="center">{weekSpan(monday)}</Txt> : null}
        </View>
        <BrushButton variant="icon" icon="forward" label="The week after" disabled={monday >= last} color={monday >= last ? c.pencilPale : c.ink} onPress={() => onDay(openingDay(state, monday + 7))} />
      </View>
      <PageTurn id={`week${monday}`} direction={direction}>
        <View style={styles.week}>
          {DAYS.map((n) => <Day key={n} state={state} day={monday + n} onPress={onDay} />)}
        </View>
      </PageTurn>
    </View>
  );
}

function Day({ state, day, onPress }: { state: State; day: number; onPress: (day: number) => void }) {
  const date = dateOf(day);
  const entries = doneOn(state, day);
  const worked = entries.some((entry) => entry.kind === 'workout');
  const planned = day >= 0 ? plannedOn(state, day) : null;
  const here = day === state.selectedDay;
  const said = worked ? 'workout done' : planned ? planned.title : entries.length ? 'an exercise snack' : 'a rest day';
  return (
    <Tap accessibilityLabel={`${day === 0 ? 'Today, ' : ''}${longDate(day)}, ${said}`} accessibilityState={{ selected: here }} onPress={() => onPress(day)} style={styles.day}>
      <Txt role="day" color={day === 0 ? paint.coral.deep : here ? c.ink : c.pencil}>{day === 0 ? 'Today' : date.weekdayShort}</Txt>
      <View style={styles.mark}>
        {worked ? <Stamp on tilt={day % 2 ? 8 : -6}><Doodle name="sun" size={32} tint="honey" /></Stamp>
          : planned ? <Doodle name="dumbbell" size={28} color={here ? c.ink : c.pencil} tint={here ? 'sage' : undefined} />
            : entries.length ? <Doodle name="kettle" size={26} color={c.pencil} tint="sky" />
              : <Doodle name="tea" size={24} color={c.pencilPale} />}
      </View>
      <PencilCircle on={here} seed={4 + (((day % 5) + 5) % 5)} spread={5} width={2} color={paint.coral.deep}>
        <Txt role="smallStrong" color={here ? c.ink : c.inkSoft} align="center" style={styles.number}>{date.date}</Txt>
      </PencilCircle>
    </Tap>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -sp[10] },
  name: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', gap: sp[8] },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -sp[8] },
  day: { flex: 1, alignItems: 'center', minWidth: 0, gap: sp[1] },
  mark: { minHeight: sp[32], alignItems: 'center', justifyContent: 'center' },
  number: { minWidth: sp[24] },
});
