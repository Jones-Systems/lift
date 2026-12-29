// What comes up from below: choosing what to share, asking a question, and reporting. The conversation stays behind it.
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { quietArt } from './art';
import { GROUPS, MOVES, MOVE_LIST, MY_WORKOUTS, REASONS, setsOf, type Item, type Move } from './data';
import { findMessage, type Flow } from './model';
import type { Send, Sheet } from './nav';
import { color, move, radius, size, space, stroke } from './tokens';
import { Arrive, Button, Choice, Field, IconButton, Link, T } from './ui';

function Up({ title, note, children, foot, close, bottom }: { title: string; note?: string; children: ReactNode; foot?: ReactNode; close: () => void; bottom: number }) {
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close]);
  return (
    <View style={u.over} accessibilityViewIsModal>
      <Pressable testID="sheet-behind" accessibilityLabel="Close" accessibilityRole="button" onPress={close} style={StyleSheet.absoluteFill} />
      <Arrive from={move.sheetRise} style={u.sheet}>
        <View style={u.head}><View style={u.grow}><T as="title" heading>{title}</T></View><IconButton testID="sheet-close" name="x" label="Close" onPress={close} /></View>
        {note ? <T tone="soft" style={u.pad}>{note}</T> : null}
        <ScrollView style={u.scroll} contentContainerStyle={[u.body, !foot && { paddingBottom: bottom + space.l }]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        {foot ? <View style={[u.foot, { paddingBottom: bottom + space.s }]}>{foot}</View> : null}
      </Arrive>
    </View>
  );
}
const lastTime = (x: Move) => `Last time you did ${setsOf({ sets: x.lastSets, reps: x.lastReps })}`;

type Props = { s: Flow; send: Send; close: () => void; bottom: number };
function PickExercise({ send, close, bottom }: Props) {
  return (
    <Up title="Share an exercise" note="It goes into your message. You can change the sets before you send." close={close} bottom={bottom}>
      {MOVE_LIST.map((x) => (
        <Pressable key={x.id} testID={`pick-${x.id}`} accessibilityRole="button" onPress={() => { send({ do: 'draft', patch: { attach: { kind: 'exercise', move: x.id, sets: x.lastSets, reps: x.lastReps }, replyTo: null, editing: null } }); close(); }} style={({ pressed }) => [u.pick, pressed && u.pressed]}>
          <View style={u.thumb}><Image source={quietArt[x.id]} resizeMode="contain" style={u.art} accessible={false} /></View>
          <View style={u.grow}><T as="strong">{x.name}</T><T as="small" tone="soft">{lastTime(x)}</T></View>
        </Pressable>
      ))}
    </Up>
  );
}
function PickWorkout({ send, close, bottom }: Props) {
  return (
    <Up title="Share a workout" note="People see the exercises and sets, never your weights." close={close} bottom={bottom}>
      {MY_WORKOUTS.map(({ from, ...w }) => (
        <Pressable key={w.name} testID={`pick-${w.name}`} accessibilityRole="button" onPress={() => { send({ do: 'draft', patch: { attach: w, replyTo: null, editing: null } }); close(); }} style={({ pressed }) => [u.workout, pressed && u.pressed]}>
          <T as="head">{w.name}</T><T as="small" tone="soft">{`${from}, about ${w.minutes} minutes`}</T><T>{w.items.map((i) => MOVES[i.move].name).join(', ')}</T>
        </Pressable>
      ))}
    </Up>
  );
}

const READY: readonly (readonly string[])[] = [['Yes', 'No', 'Sometimes'], ['Barbell', 'Dumbbells', 'Bodyweight'], ['Morning', 'Midday', 'Evening']];
function Chip({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [u.chip, pressed && u.pressed]}><T as="smallStrong">{label}</T></Pressable>;
}
function Ask({ send, close, bottom }: Props) {
  const [text, setText] = useState(''), [options, setOptions] = useState<readonly string[]>([]), [about, setAbout] = useState<Item | undefined>(), [picking, setPicking] = useState(false);
  const real = options.map((x) => x.trim()).filter(Boolean), twice = new Set(real).size < real.length;
  const missing = !text.trim() ? 'Write your question first.' : options.length && real.length < 2 ? 'Add a second answer, or take the answers away.' : twice ? 'Two answers are the same.' : null;
  return (
    <Up title="Ask a question" close={close} bottom={bottom} foot={(
      <>
        {missing && (text || options.length) ? <T as="small" tone="accent" live>{missing}</T> : null}
        <Button testID="ask-send" label="Ask the group" off={!!missing} hint={missing ?? undefined} onPress={() => { send({ do: 'ask', text, options: real, about }); close(); }} />
      </>
    )}>
      <Field testID="ask-text" accessibilityLabel="Your question" placeholder="What do you want to know?" value={text} onChangeText={setText} multiline numberOfLines={2} />
      <T as="strong" heading style={u.later}>Answers people can tap</T>
      {options.length ? (
        <>
          {options.map((o, i) => (
            <View key={i} style={u.answer}>
              <Field testID={`ask-answer-${i}`} accessibilityLabel={`Answer ${i + 1}`} placeholder={`Answer ${i + 1}`} value={o} onChangeText={(x) => setOptions(options.map((y, j) => (j === i ? x : y)))} style={u.grow} />
              <IconButton testID={`ask-drop-${i}`} name="x" tone="soft" label={`Remove answer ${i + 1}`} onPress={() => setOptions(options.filter((_, j) => j !== i))} />
            </View>
          ))}
          {options.length < 4 ? <Link testID="ask-more" icon="plus" label="Another answer" onPress={() => setOptions([...options, ''])} /> : null}
        </>
      ) : (
        <>
          <T as="small" tone="soft">Leave this out and people just reply in words.</T>
          <View style={u.chips}>
            {READY.map((r) => <Chip key={r[0]} testID={`ask-ready-${r[0]}`} label={r.join(', ')} onPress={() => setOptions(r)} />)}
            <Chip testID="ask-own" label="Write my own" onPress={() => setOptions(['', ''])} />
          </View>
        </>
      )}
      <T as="strong" heading style={u.later}>About an exercise</T>
      {about ? <View style={u.answer}><T style={u.grow}>{MOVES[about.move].name}</T><Link testID="ask-about-clear" label="Remove" onPress={() => setAbout(undefined)} /></View>
        : picking ? <View style={u.chips}>{MOVE_LIST.map((x) => <Chip key={x.id} testID={`ask-about-${x.id}`} label={x.name} onPress={() => { setAbout({ move: x.id, sets: x.lastSets, reps: x.lastReps }); setPicking(false); }} />)}</View>
        : <Link testID="ask-about" icon="plus" label="Add one, so people can see and try it" onPress={() => setPicking(true)} />}
    </Up>
  );
}

function Report({ s, send, close, bottom, id }: Props & { id: string }) {
  const m = findMessage(s, id), [reason, setReason] = useState<string | null>(null), [note, setNote] = useState(''), g = GROUPS.find((x) => x.id === s.group)!;
  if (!m) return null;
  return (
    <Up title="Report this message" close={close} bottom={bottom} note={`This goes to ${g.runBy}, who look after the group. ${m.from} isn't told it was you.`}
      foot={<Button testID="report-send" label="Send report" off={!reason} hint={reason ? undefined : 'Choose what is wrong first'} onPress={() => { if (reason) send({ do: 'report', id, reason }); close(); }} />}>
      <View style={u.quote}><T as="smallStrong">{m.from}</T><T>{m.text}</T></View>
      <View accessibilityRole="radiogroup" accessibilityLabel="What is wrong">{REASONS.map((x) => <Choice key={x} testID={`reason-${x}`} label={x} chosen={reason === x} onPress={() => setReason(x)} />)}</View>
      {reason ? <Field testID="report-note" accessibilityLabel="Anything to add" placeholder="Anything to add?" value={note} onChangeText={setNote} multiline numberOfLines={2} /> : null}
    </Up>
  );
}

export function Sheets({ sheet, ...props }: Props & { sheet: Sheet }) {
  if (!sheet) return null;
  switch (sheet.at) {
    case 'exercise': return <PickExercise {...props} />;
    case 'workout': return <PickWorkout {...props} />;
    case 'question': return <Ask {...props} />;
    case 'report': return <Report {...props} id={sheet.id} />;
  }
}

const u = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, backgroundColor: color.scrim, justifyContent: 'flex-end' }, grow: { flex: 1 },
  sheet: { maxHeight: size.sheetShare, backgroundColor: color.paper, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: space.l },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space.xl, paddingRight: space.s }, pad: { paddingHorizontal: space.xl, paddingBottom: space.s },
  scroll: { flexGrow: 0, flexShrink: 1 }, body: { paddingHorizontal: space.xl, paddingVertical: space.s, gap: space.s }, foot: { paddingHorizontal: space.xl, paddingTop: space.s, gap: space.s },
  pick: { flexDirection: 'row', alignItems: 'center', gap: space.l, borderRadius: radius.control }, thumb: { backgroundColor: color.quiet, borderRadius: radius.control, padding: space.xs }, art: { width: size.setTall, height: size.setTall }, pressed: { backgroundColor: color.quietDown },
  workout: { backgroundColor: color.quiet, borderRadius: radius.panel, padding: space.l, gap: space.xs },
  later: { marginTop: space.m }, answer: { flexDirection: 'row', alignItems: 'center', gap: space.xs }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { maxWidth: size.full, minHeight: size.target, justifyContent: 'center', borderRadius: radius.control, borderWidth: stroke.line, borderColor: color.edge, paddingHorizontal: space.m, paddingVertical: space.s },
  quote: { backgroundColor: color.quiet, borderRadius: radius.panel, padding: space.l },
});
