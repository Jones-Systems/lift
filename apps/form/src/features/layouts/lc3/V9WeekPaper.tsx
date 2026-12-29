// 9. Layout 2 in paper and large type: the open day is a white sheet lifted off a blue-grey page, its date the one big number.
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../../../variants/a/theme';
import { WEEK } from './data';
import { useApi } from './state';
import { c, st, z } from './tokens';
import { Enter, Icon, Link, NoGroup, PrivacyButton, Said, Screen, Txt } from './ui';
import { DayInside, useWeek } from './V2Week';

export default function WeekPaper() {
  const { d } = useApi(), week = useWeek();
  if (!d.inGroup) return <Screen tone={c.mist}><NoGroup tone={c.white} /></Screen>;
  return (
    <Screen tone={c.mist}>
      <View style={[st.gutter, st.between]}><Txt role="button" style={st.shrink}>{week.picking ? 'Tap the days you’re away' : 'Morning Crew'}</Txt><PrivacyButton tone={c.paper} /></View>
      <ScrollView style={st.fill} contentContainerStyle={s.list} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {WEEK.map((day, i) => {
          const open = week.open === day.id && !week.picking, away = d.away.includes(day.id), can = !week.picking || i > 2;
          return open ? (
            <Enter key={`${day.id}-open`} style={[s.sheet, st.lift]}>
              <Pressable testID={`lc3-day-${day.id}`} accessibilityRole="button" accessibilityState={{ expanded: true }} accessibilityLabel={`${day.long}. ${week.line(day)}`} onPress={() => week.tap(day.id)} style={st.row}>
                <Txt role="stat">{String(day.date)}</Txt><View style={st.fill}><Txt role="body" style={st.soft}>{day.long}</Txt><Txt role="button">{week.line(day)}</Txt></View>
              </Pressable>
              <DayInside day={day} plan={week.plan} setPlan={week.setPlan} tone={c.mist} />
            </Enter>
          ) : (
            <Pressable key={day.id} testID={`lc3-day-${day.id}`} disabled={!can} accessibilityRole={week.picking ? 'checkbox' : 'button'} accessibilityState={week.picking ? { checked: away, disabled: !can } : { expanded: false }} accessibilityLabel={`${day.long}. ${week.line(day)}`} onPress={() => week.tap(day.id)} style={({ pressed }) => [s.day, pressed && st.pressed, !can && st.faded]}>
              <Txt role="button" style={s.date}>{String(day.date)}</Txt><Txt role="body" style={[st.fill, day.id === 'wed' || i > 2 ? null : st.soft]}>{week.line(day)}</Txt>{away ? <Icon name="check" size={z.icon} color={c.green} /> : null}
            </Pressable>
          );
        })}
        <View style={st.g8}><Said at="away" tone={c.white} /><Link label={week.picking ? 'Done' : 'I’ll be away some days'} onPress={() => week.setPicking(!week.picking)} testID="lc3-away" style={s.away} /></View>
      </ScrollView>
    </Screen>
  );
}
const g = t.space;
const s = StyleSheet.create({
  list: { paddingHorizontal: g.s12, paddingBottom: g.s12 }, sheet: { backgroundColor: c.white, borderRadius: z.sheet, padding: g.s20, gap: g.s12, marginVertical: g.s8 },
  day: { flexDirection: 'row', alignItems: 'center', gap: g.s12, minHeight: z.target, paddingHorizontal: g.s12 }, date: { width: z.markSmall }, away: { paddingHorizontal: g.s12 },
});
