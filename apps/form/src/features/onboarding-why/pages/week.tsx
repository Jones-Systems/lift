// The week: which days hold strength, and which hold rest. The houses in the picture are the answers; this page
// says what the street means, and lists the days in words when the houses would be too small to tap.
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { Chip, T, useBook, useSpringTo } from '../kit';
import { DAY_KEYS, DAY_NAMES, sentence, toggleDay, weekAdvice, type DayKey } from '../model';
import { daysInWords } from '../scenes/Week';
import { Sticker } from '../stickers';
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
      <Question title="Which days suit you?" note={words ? 'Tap each day you’d like to train.' : book.small ? undefined : 'Light a house for each strength day.'} />
      {words ? (
        <View style={s.chips}>
          {DAY_KEYS.map((day, i) => <Chip key={day} index={i} label={DAY_NAMES[day]} on={answers.days.includes(day)} testID={`why-day-${day}`} onPress={() => update((a) => ({ days: toggleDay(a.days, day) }))} />)}
        </View>
      ) : null}
      {roomy ? (
        <View style={book.large ? s.stack : s.notes}>
          <Note side="lit" count={days.length} title="Strength days" text={names(days)} />
          <Note side="rest" count={7 - days.length} title="Rest days" text={restLine(7 - days.length)} />
        </View>
      ) : null}
      {/* Room for the longest advice, so the street never moves under a finger. */}
      <View style={words ? null : { minHeight: type.body.lineHeight * book.scale * (roomy ? 2 : 3) }}><T accessibilityLiveRegion="polite" testID="why-week-advice">{weekAdvice(answers.days)}</T></View>
    </>
  );
}

/** A paper note whose picture tips a little each time its share of the week changes. */
function Note({ side, count, title, text }: { side: 'lit' | 'rest'; count: number; title: string; text: string }) {
  const book = useBook();
  const lit = side === 'lit';
  const v = useSpringTo(count);
  const nod = useAnimatedStyle(() => ({ transform: [{ rotate: `${(v.value - count) * 6}deg` }] }));
  return (
    <View style={[book.large ? null : lit ? s.lit : s.rest, s.note, lit ? cut.a : cut.b, { backgroundColor: lit ? paint.plans : paint.mist, borderColor: book.easy ? book.ink : paint.clear }]}>
      <Reanimated.View style={[s.mark, nod]}><Sticker id={lit ? 'home' : 'moon'} size={sp.s32} /></Reanimated.View>
      <T role="strong">{title}</T>
      <T role="small">{text}</T>
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s8 },
  notes: { flexDirection: 'row', gap: sp.s10, paddingTop: sp.s12 },
  stack: { gap: sp.s20, paddingTop: sp.s12 },
  lit: { flex: 5 },
  rest: { flex: 6 },
  note: { paddingHorizontal: sp.s14, paddingTop: sp.s12, paddingBottom: sp.s10, borderWidth: geo.hair, boxShadow: '0 2px 0 #193d381f' },
  mark: { position: 'absolute', top: -sp.s20, right: sp.s8 },
});
