import { StyleSheet, View } from 'react-native';
import { DAY_KEYS } from '../../shared/controls/model';
import { dayName, MINUTE_CHOICES, ready, sortedDays, toggle } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { round, sp, state, white } from '../tokens';
import { Pill, Tap, Txt, useUi, Why } from '../ui';

export function WeekScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const heroH = heroHeight('week', ui);
  const n = answers.days.length;
  return (
    <Page heroH={heroH} scrollY={scrollY} footer={<NextBar onNext={() => next()} note={ready('week', answers)} />}
      hero={<View style={s.days}>{DAY_KEYS.map((d) => {
        const on = answers.days.includes(d);
        return <View key={d} style={s.fill}><Tap role="checkbox" on={on} label={dayName(d)} onPress={() => set({ days: sortedDays(toggle(answers.days, d)) })} testID={`on4-day-${d}`} style={[s.day, { height: heroH }]}>
          <View style={[s.letter, { backgroundColor: on ? ui.ink : white }]}><Txt role="strong" tone={on ? 'white' : 'ink'}>{dayName(d).slice(0, ui.large ? 1 : 3)}</Txt></View></Tap></View>;
      })}</View>}>
      <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>Which days suit you?</Txt>
        <Why label="Why rest days help" title="Room to rest"><Txt>We suggest a day between strength days so you feel fresh for the next one. Back to back is fine too; the second day is just lighter.</Txt></Why></View>
      <Txt role="lead">Tap a day and watch it rise.</Txt>
      <Txt role="heading">How long can you give it?</Txt>
      <View style={s.row} accessibilityRole="radiogroup">{MINUTE_CHOICES.map((m) => <Pill key={m} role="radio" label={`${m} min`} on={m === answers.minutes} onPress={() => set({ minutes: m })} testID={`on4-minutes-${m}`} style={s.grow} />)}</View>
      <Txt role="strong" accessibilityLiveRegion="polite" testID="on4-week-total">{n ? `${n} ${n === 1 ? 'day' : 'days'}, ${n * answers.minutes} minutes a week.` : 'No days yet.'}</Txt>
    </Page>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, head: { flexDirection: 'row', alignItems: 'center' }, row: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  days: { flexDirection: 'row', flex: 1 }, day: { justifyContent: 'flex-end', alignItems: 'center', backgroundColor: state.clear }, letter: { minWidth: sp.s48 - sp.s4, height: sp.s40, borderRadius: round.pill, alignItems: 'center', justifyContent: 'center' },
});
