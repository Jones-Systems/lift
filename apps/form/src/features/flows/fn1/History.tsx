// Every workout, by week. The one just finished is where it belongs, at the top. A row opens the same page as after finishing.
import { Pressable, ScrollView, View } from 'react-native';
import type { Act } from './FlowFn1';
import { earlier, lifted, monthDay, movesDone, nameOf, number, PER_WEEK, PLAN_NAME, shortened, TODAY, weekName, weekOf, wentUp, type Session, type State } from './model';
import { c, s } from './tokens';
import { Chip, Glyph, T } from './ui';

const FILTERS = [['all', 'All'], ['A', PLAN_NAME.A], ['B', PLAN_NAME.B]] as const;
const weekday = (date: string) => new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

export function History({ state, act }: { state: State; act: Act }) {
  const shown = state.sessions.filter((x) => state.filter === 'all' || x.plan === state.filter), weeks = [...new Set(shown.map((x) => weekOf(x.date)))];
  return (
    <View style={s.screenWide} testID="fn1-history">
      <ScrollView style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <T kind="title" accessibilityRole="header" style={s.gap12}>History</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.chipsBox, s.gap12]} contentContainerStyle={s.chips} accessibilityRole="radiogroup">
          {FILTERS.map(([id, label]) => <Chip key={id} label={label} on={state.filter === id} onPress={() => act({ type: 'filter', filter: id })} testID={`fn1-filter-${id}`} />)}
        </ScrollView>
        {weeks.map((week) => {
          const all = state.sessions.filter((x) => weekOf(x.date) === week).length;
          return (
            <View key={week}>
              <T color={c.soft} accessibilityRole="header" style={s.week}>{`${weekName(week)}, ${all} of ${PER_WEEK} workouts`}</T>
              {shown.filter((x) => weekOf(x.date) === week).map((x) => <Day key={x.id} state={state} act={act} session={x} />)}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Day({ state, act, session }: { state: State; act: Act; session: Session }) {
  const up = wentUp(session, earlier(state.sessions, session)[0]).map((x) => nameOf(x.e.move)), short = shortened(session), when = session.date === TODAY ? 'Today' : `${weekday(session.date)}, ${monthDay(session.date)}`;
  const facts = `${number(lifted(session))} lb, ${session.minutes} min${short ? `, ${movesDone(session).length} of ${session.entries.length} movements` : ''}`, ups = up.map((n, i) => (i ? n.toLowerCase() : n)).join(', ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${when}. ${PLAN_NAME[session.plan]}. ${facts}.${ups ? ` Went up: ${ups}.` : ''}${session.note ? ` Note: ${session.note}` : ''}`} onPress={() => act({ type: 'open', id: session.id })} testID={`fn1-day-row-${session.id}`} style={({ pressed }) => [s.past, session.id === state.added && s.pastNew, pressed && s.chipPressed]}>
      <View style={[s.row, s.between]}><T kind="name" style={s.shrink}>{when}</T><T color={c.soft}>{PLAN_NAME[session.plan]}</T></View>
      <T style={s.tabular}>{facts}</T>
      {ups ? <View style={[s.row, s.tight]}><Glyph name="trending-up" color={c.green} small /><T kind="small" color={c.green} style={s.shrink}>{ups}</T></View> : null}
      {session.note ? <T kind="small" color={c.soft} numberOfLines={2}>{session.note}</T> : null}
    </Pressable>
  );
}
