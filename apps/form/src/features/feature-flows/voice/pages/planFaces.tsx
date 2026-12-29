// How a day looks in the plan before it is opened. Today is the largest, a workout still to come has its picture on
// the page, a finished one is a single line, and a free day is only words.
import { Pressable, StyleSheet, View } from 'react-native';
import { useFlowEnv } from '../../kit';
import { PersonStill } from '../body/PersonStill';
import type { Block } from '../model';
import { Turn } from '../turn';
import { Glyph, hidden, Say } from '../ui';
import { plan } from './plan.tokens';
import { pictureOf, type Entry } from './planData';
import { MoveName, PartMark } from './todayParts';

const amount = (entry: Entry, list: readonly Block[]) => `${entry.minutes} min${list.length ? `, ${list.length} ${list.length === 1 ? 'exercise' : 'exercises'}` : ''}`;

/** What was really done of a workout that was stopped early. */
export const partWords = ({ part }: Entry) => (part ? `${part.done} of ${part.total} sets` : '');

export function EntryFace({ entry, list, onOpen }: { entry: Entry; list: readonly Block[]; onOpen: () => void }) {
  const { compact, large } = useFlowEnv();
  const label = `${entry.today ? 'Today, ' : ''}${entry.when}: ${entry.title}, ${entry.minutes} minutes${entry.part ? `, part done, ${partWords(entry)}` : entry.done ? ', done' : ''}`;
  const id = `plan-day-${entry.day ?? entry.id}`;
  if (entry.kind === 'walk') {
    return (
      <View accessible accessibilityLabel={label} testID={id} style={s.line}>
        <Glyph name="footprints" tone="soft" />
        <View style={s.fill}>
          <Turn face={entry.when}><Say role="meta" tone="soft">{entry.when}</Say></Turn>
          <MoveName role="bodyStrong" name={entry.title} />
        </View>
        <Say role="body" tone="soft">{`${entry.minutes} min`}</Say>
      </View>
    );
  }
  const press = { testID: id, accessibilityRole: 'button' as const, accessibilityLabel: label, accessibilityHint: 'Opens every exercise and set', accessibilityState: { expanded: false }, onPress: onOpen };
  /* Very large words on a narrow screen take the whole line. */
  const bare = compact && large;
  const minutes = `${entry.minutes} min`;
  if (entry.done) {
    return (
      <Pressable {...press} style={({ pressed }) => [s.line, pressed && s.pressed]}>
        {entry.part ? <PartMark share={entry.part.done / entry.part.total} /> : <Glyph name="check" tone="good" />}
        <View style={s.fill}>
          <Say role="meta" tone="soft">{entry.today ? `Today, ${entry.when}` : entry.when}</Say>
          <MoveName role="bodyStrong" name={entry.title} />
          {entry.part ? <Say role="meta" tone="soft">{`Part done: ${partWords(entry)}, ${minutes}`}</Say> : bare ? <Say role="body" tone="soft">{minutes}</Say> : null}
        </View>
        {bare || entry.part ? null : <Say role="body" tone="soft">{large || compact ? minutes : `Done, ${minutes}`}</Say>}
      </Pressable>
    );
  }
  const size = entry.today ? (compact || large ? plan.today.artCompact : plan.today.art) : compact || large ? plan.planned.artCompact : plan.planned.art;
  const room = entry.today ? (compact || large ? plan.today.roomCompact : plan.today.room) : compact || large ? plan.planned.roomCompact : plan.planned.room;
  return (
    <Pressable {...press} style={({ pressed }) => [entry.today ? s.today : s.planned, compact && (entry.today ? s.todayCompact : null), pressed && s.pressed]}>
      {list.length && !bare ? <View style={[s.art, entry.today ? s.artToday : null]} {...hidden}><PersonStill move={pictureOf(entry, list)} size={size} /></View> : null}
      <View style={bare ? null : { paddingRight: room }}>
        <Turn face={entry.when}><Say role="meta" tone={entry.today ? 'accent' : 'soft'}>{entry.today ? `Today, ${entry.when}` : entry.when}</Say></Turn>
        <MoveName role={entry.today && !large ? 'exerciseTitle' : 'sectionTitle'} name={entry.title} />
        <Turn face={amount(entry, list)}><Say role="body" tone="soft">{amount(entry, list)}</Say></Turn>
      </View>
    </Pressable>
  );
}

/** A day with nothing on it. From today on, a tap asks the coach what could go there. */
export function FreeFace({ when, day, today, past, onAsk }: { when: string; day: string; today: boolean; past: boolean; onAsk: () => void }) {
  const words = <Turn face={when} style={s.fill}><Say role="body" tone="soft">{today ? <><Say role="body" tone="accent">{`Today, ${when.replace(' ', '\u00a0')}`}</Say>: rest day</> : `${when}, free`}</Say></Turn>;
  if (past) return <View accessible accessibilityLabel={`${when}: free day`} style={[s.free, s.past]}>{words}</View>;
  return (
    <Pressable testID={`plan-day-${day}`} accessibilityRole="button" accessibilityLabel={`${today ? 'Today, ' : ''}${when}: free day`} accessibilityHint="Asks your coach what could go here" onPress={onAsk} style={({ pressed }) => [s.free, pressed && s.pressed]}>
      {words}
      <Glyph name="plus" size="notice" tone="soft" />
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  pressed: { backgroundColor: plan.pressed },
  line: { paddingHorizontal: plan.outset, minHeight: plan.done.minHeight, borderRadius: plan.done.radius, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: plan.medium },
  free: { paddingHorizontal: plan.outset, minHeight: plan.free.minHeight, borderRadius: plan.done.radius, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center', gap: plan.medium },
  past: { minHeight: plan.free.past },
  today: { minHeight: plan.today.minHeight, borderRadius: plan.today.radius, borderCurve: 'continuous', padding: plan.today.padding, justifyContent: 'center', backgroundColor: plan.today.fill },
  todayCompact: { minHeight: plan.today.minHeightCompact, padding: plan.today.paddingCompact },
  planned: { minHeight: plan.planned.minHeight, borderRadius: plan.today.radius, borderCurve: 'continuous', paddingVertical: plan.planned.paddingY, paddingHorizontal: plan.outset, justifyContent: 'center' },
  art: { position: 'absolute', right: plan.outset, bottom: 0 },
  artToday: { right: plan.today.artRight },
});
