// Meeting notes: everything understood so far, each line open to change without losing the rest.
import { StyleSheet, View } from 'react-native';
import { useFlow } from './flow';
import { AGES, areaNouns, count, daysPhrase, EXPERIENCES, gearPhrase, LIFTS, listOf, MISSED, remindWords, signOf, wantOf, type ScreenId } from './model';
import { Pick, T, TextLink } from './ui';
import { space } from './tokens';

export function NotesSheet() {
  const f = useFlow(), { a } = f;
  const upper = (x: string) => x.replace(/^./, (y) => y.toUpperCase());
  const lines: { id: ScreenId; label: string; text: string | null }[] = [
    { id: 'want', label: 'You’d like to', text: a.want ? upper(wantOf(a).phrase) : null },
    { id: 'sign', label: 'You’ll know when', text: a.sign !== null ? upper(signOf(a).phrase) : null },
    { id: 'experience', label: 'Experience', text: EXPERIENCES.find((e) => e.id === a.experience)?.title ?? null },
    { id: 'place', label: 'Where', text: a.place ? upper(gearPhrase(a)) : null },
    { id: 'lift', label: 'Easy to lift today', text: a.lift ? upper(LIFTS.find((l) => l.id === a.lift)?.phrase ?? '') : null },
    { id: 'week', label: 'Your week', text: a.days.length ? `${daysPhrase(a.days)}, ${a.minutes} minutes` : null },
    { id: 'missed', label: 'After a missed week', text: a.missed ? upper(MISSED.find((m) => m.id === a.missed)?.phrase ?? '') : null },
    { id: 'careful', label: 'Careful with', text: a.areasDone === 'none' ? 'Nothing at the moment' : a.areasDone === 'skipped' ? 'Skipped' : a.areas.length ? upper(areaNouns(a)) : null },
    { id: 'health', label: 'Health', text: a.health === 'no' ? 'No to both questions' : a.health === 'yes' ? 'See a doctor before the first session' : a.health === 'skipped' ? 'Skipped' : null },
    { id: 'age', label: 'Age group', text: a.age === 'skipped' ? 'Skipped' : upper(AGES.find((g) => g.id === a.age)?.phrase ?? '') || null },
    { id: 'keep', label: 'Reminders', text: a.remind ? remindWords(a) : null },
  ];
  const said = lines.filter((l) => l.text);
  return (
    <>
      <View style={n.look} accessibilityRole="radiogroup" accessibilityLabel="How the app looks">
        <Pick testID="notes-standard" style={n.fill} label="Standard" selected={!a.easier} onPress={() => f.set({ easier: false })} />
        <Pick testID="notes-easier" style={n.fill} label="Easier to see" selected={a.easier} onPress={() => f.set({ easier: true })} />
      </View>
      {said.length === 0 ? <T role="body" tone="soft">Nothing written down yet. Each answer is noted here as you give it, and you can change any of them.</T> : null}
      {said.map((l) => (
        <View key={l.id} style={n.line}>
          <View style={n.fill}><T role="label" tone="soft">{l.label}</T><T role="note">{l.text}</T></View>
          {l.id === f.screen ? null : <TextLink testID={`notes-change-${l.id}`} label="Change" accessibilityLabel={`Change ${l.label.toLowerCase()}`} onPress={() => f.revisit(l.id)} />}
        </View>
      ))}
      <TextLink testID="consult-restart" label="Start the consultation again" onPress={f.restart} />
    </>
  );
}
export { count, listOf };
const n = StyleSheet.create({ fill: { flex: 1 }, look: { flexDirection: 'row', gap: space.s10, marginBottom: space.s6 }, line: { flexDirection: 'row', alignItems: 'center', gap: space.s12 } });
