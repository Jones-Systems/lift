// The moments every layout passes through: the choice to begin, another way for today, and the end.
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Btn, CREDIT, doneLine, resumeLine, st, Txt, Undo, useFlow, useLook, waysOf } from './kit';
import { contentsOf, inWords, logsOf, minutesLeft, minutesOf, moveOf, movesOf, planOf } from './model';

/** Naming the workout and asking. The button to begin stands where the button to log will stand. */
export function StartBar({ style, begin }: { style?: StyleProp<ViewStyle>; begin?: string }) {
  const { s, act } = useFlow(), m = moveOf(s);
  if (s.screen === 'resume') {
    return (
      <View style={[p.bar, style]}>
        <View style={p.two}>
          <Btn testID="lq2-again" kind="plain" label="Start again" onPress={() => act({ type: 'again' })} />
          <Btn testID="lq2-finish" kind="plain" label="Finish here" onPress={() => act({ type: 'finish' })} />
        </View>
        <Btn testID="lq2-begin" label={`Continue with set ${s.at.set + 1}`} onPress={() => act({ type: 'begin' })} />
      </View>
    );
  }
  return (
    <View style={[p.bar, style]}>
      <Btn testID="lq2-else" kind="plain" label={s.choosing ? 'Keep this workout' : 'Something else today'} onPress={() => act({ type: 'choose', open: !s.choosing })} />
      <Btn testID="lq2-begin" label={begin ?? `Begin with the ${m.name.toLowerCase()}`} onPress={() => act({ type: 'begin' })} />
    </View>
  );
}

/** Ends the workout early. What was done is kept, and Undo stands on the next page. */
export function Stop({ style }: { style?: StyleProp<ViewStyle> }) { const { act } = useFlow(); return <Btn testID="lq2-stop" kind="plain" label="Stop here" onPress={() => act({ type: 'finish' })} style={[p.stop, style]} />; }

/** The other ways for today, as whole phrases to tap. */
export function Ways({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s, act } = useFlow(), look = useLook();
  return (
    <View style={[p.ways, style]}>
      {waysOf(s.plan).map((w) => (
        <Pressable key={w.id} testID={`lq2-way-${w.id}`} accessibilityRole="button" accessibilityLabel={`${w.label}. ${w.note}`} onPress={() => act(w.act)} style={({ pressed }) => [p.way, pressed && st.pressed]}>
          <Txt size="heading" color={look.deep}>{w.label}</Txt>
          <Txt size="small" soft>{w.note}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

/** Today's workout in one title and one sentence, or where it was left. */
export function useOpening(): { title: string; line: string; time: string } {
  const { s } = useFlow();
  if (s.screen === 'resume') return { title: planOf(s).name, line: resumeLine(s), time: `About ${minutesLeft(s)} minutes are left.` };
  return { title: planOf(s).name, line: contentsOf(s.plan), time: `About ${minutesOf(s.plan)} minutes` };
}

/** What was done, a sentence for each movement. */
export function Record({ style }: { style?: StyleProp<ViewStyle> }) {
  const { s } = useFlow();
  return (
    <View style={[p.record, style]}>
      {movesOf(s).map((m) => {
        const logs = logsOf(s, m.id), top = logs[logs.length - 1];
        return (
          <View key={m.id}>
            <Txt size="heading">{m.name}</Txt>
            <Txt size="small" soft>{top ? `${logs.length === 1 ? 'One set' : `${inWords(logs.length)[0].toUpperCase()}${inWords(logs.length).slice(1)} sets`}${top.load === null ? ', bodyweight' : `, ${m.inEachHand ? `${top.load} lb in each hand` : `${top.load} lb`}`}: ${logs.map((l) => l.reps).join(', ')} reps` : 'Not today'}</Txt>
          </View>
        );
      })}
    </View>
  );
}

/** The end, and the quiet page after moving a workout to tomorrow. */
export function EndPage() {
  const { s, act, room } = useFlow(), look = useLook(), later = s.screen === 'later', all = s.logs.length === movesOf(s).reduce((n, m) => n + m.sets, 0);
  return (
    <View style={[st.fill, { paddingTop: room.top + (room.low ? 14 : 40), paddingBottom: room.bottom, paddingHorizontal: room.side, backgroundColor: look.room }]}>
      <View style={st.fill}>
        <Txt testID="lq2-end" size="display" header>{later ? 'Today stays free.' : all ? 'That is all of it.' : 'That is enough for today.'}</Txt>
        <Txt size="lead" soft style={p.gap}>{later ? `${planOf(s).name} is waiting for you tomorrow.` : doneLine(s)}</Txt>
        <Undo style={p.gap} small />
        {later || !s.logs.length ? null : <Record style={{ marginTop: room.low ? 14 : 28, gap: room.low ? 10 : 18 }} />}
      </View>
      {later ? null : <Txt size="credit" soft style={p.credit}>{CREDIT}</Txt>}
      <Btn testID="lq2-home" label={later ? 'Look at it again' : 'Save and close'} onPress={() => act({ type: 'home' })} />
    </View>
  );
}

const p = StyleSheet.create({ stop: { marginRight: -8 }, bar: { gap: 6 }, two: { flexDirection: 'row', justifyContent: 'center', columnGap: 18, flexWrap: 'wrap' }, ways: { gap: 6 }, way: { minHeight: 60, justifyContent: 'center', paddingVertical: 6 }, record: { gap: 18 }, gap: { marginTop: 10 }, credit: { marginBottom: 12 } });
