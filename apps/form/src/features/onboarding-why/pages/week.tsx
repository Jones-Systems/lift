// The week: which days hold strength, and which hold rest.
import { StyleSheet, View } from 'react-native';
import { Chip, T, useBook } from '../kit';
import { DAY_KEYS, DAY_NAMES, toggleDay, weekAdvice } from '../model';
import { sp } from '../tokens';
import { Question } from './questions';
import type { PageProps } from './index';

export function WeekPage({ answers, update }: PageProps) {
  const { large } = useBook();
  return (
    <>
      <Question title="Which days suit you?" />
      <View style={s.chips}>
        {DAY_KEYS.map((day, i) => <Chip key={day} index={i} label={large ? DAY_NAMES[day] : DAY_NAMES[day].slice(0, 3)} on={answers.days.includes(day)} testID={`why-day-${day}`}
          onPress={() => update({ days: toggleDay(answers.days, day) })} />)}
      </View>
      <T accessibilityLiveRegion="polite" testID="why-week-advice">{weekAdvice(answers.days)}</T>
    </>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
});
