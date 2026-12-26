// The week: which days hold strength, and which hold rest. The houses in the picture are the answers; this page
// says what the street means, and lists the days in words when the houses would be too small to tap.
import { StyleSheet, View } from 'react-native';
import { Chip, T, useBook } from '../kit';
import { DAY_KEYS, DAY_NAMES, sentence, toggleDay, weekAdvice, type DayKey } from '../model';
import { daysInWords } from '../scenes/Week';
import { cut, geo, paint, sp, type } from '../tokens';
import { Question } from './questions';
import type { PageProps } from './index';

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
/** Short names once there are more than two, so the line stays one glance long. */
function names(days: readonly DayKey[]): string {
  return sentence(days.map((day) => (days.length > 2 ? DAY_NAMES[day].slice(0, 3) : DAY_NAMES[day])));
}
function restLine(count: number): string {
  if (!count) return 'None yet. Leave at least a couple free.';
  return `${NUMBER[count]} ${count === 1 ? 'day' : 'days'} for everything else.`;
}

export function WeekPage({ answers, update }: PageProps) {
  const book = useBook();
  const words = daysInWords(book);
  const days = DAY_KEYS.filter((day) => answers.days.includes(day));
  // The houses come first: a short phone gives its room to them, and the two little notes are left out.
  const roomy = !book.small && days.length > 0 && (words || book.height >= geo.shortWindow);
  return (
    <>
      <Question title="Which days suit you?" note={words ? 'Tap each day you’d like to train.' : book.small ? undefined : 'Tap a house for each day you’d like to train.'} />
      {words ? (
        <View style={s.chips}>
          {DAY_KEYS.map((day, i) => <Chip key={day} index={i} label={DAY_NAMES[day]} on={answers.days.includes(day)} testID={`why-day-${day}`} onPress={() => update((a) => ({ days: toggleDay(a.days, day) }))} />)}
        </View>
      ) : null}
      {roomy ? (
        <View style={book.large ? s.stack : s.notes}>
          <Note side="lit" title="Strength days" text={names(days)} />
          <Note side="rest" title="Rest days" text={restLine(7 - days.length)} />
        </View>
      ) : null}
      {/* Room for the longest advice, so the street never moves under a finger. */}
      <View style={words ? null : { minHeight: type.body.lineHeight * book.scale * (roomy ? 2 : 3) }}><T accessibilityLiveRegion="polite" testID="why-week-advice">{weekAdvice(answers.days)}</T></View>
    </>
  );
}

/** What the choice means for the week, in words. */
function Note({ side, title, text }: { side: 'lit' | 'rest'; title: string; text: string }) {
  const book = useBook();
  const lit = side === 'lit';
  return (
    <View style={[book.large ? null : lit ? s.lit : s.rest, s.note, lit ? cut.a : cut.b, { backgroundColor: lit ? paint.plans : paint.white, borderColor: book.easy ? book.ink : paint.clear }]}>
      <T role="strong">{title}</T>
      <T role="small">{text}</T>
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  notes: { flexDirection: 'row', gap: sp.s10, paddingTop: sp.s4 },
  stack: { gap: sp.s10, paddingTop: sp.s4 },
  lit: { flex: 5 },
  rest: { flex: 6 },
  note: { paddingHorizontal: sp.s14, paddingTop: sp.s12, paddingBottom: sp.s10, borderWidth: geo.hair, boxShadow: '0 1px 2px #193d3824' },
});
