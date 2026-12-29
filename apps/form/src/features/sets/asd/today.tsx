// The parts of the normal app these takes start from: today's plan, and one set being done. The log controls never move.
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { COACH_LINE, load, PLAN, type Line } from './data';
import { Button, Glyph, Link, Page, st, Txt, useForm, useSafe } from './kit';

export function PlanLines({ weight, under }: { weight?: (line: Line, i: number) => ReactNode; /** Opens directly below a line. */ under?: (i: number) => ReactNode }) {
  const { s, look } = useForm();
  return <View style={{ gap: look.id === 'clinical' ? 10 : 14 }}>{PLAN.map((l, i) => <View key={l.name}><View style={st.between}><View style={{ flex: 1 }}><Txt as="strong">{l.name}</Txt><Txt as="small" tone={look.soft}>{l.amount}</Txt></View>{l.kg === null ? null : weight ? weight(l, i) : <Txt as="head" style={st.tabular}>{load(l.kg, s.settings.unit)}</Txt>}</View>{under?.(i)}</View>)}</View>;
}
export function CoachSays() { const { s, look } = useForm(); return <View style={{ backgroundColor: look.quiet, borderRadius: look.small, padding: 14, flexDirection: 'row', gap: 10 }}><Glyph name="message-circle" size={20} tone={look.deep} /><Txt style={{ flex: 1 }}>{COACH_LINE[s.settings.voice](s.settings.unit)}</Txt></View>; }

/** One set in progress. `over` is laid on top of the upper part only, so the weight, reps and Log button stay where they are. */
export function Workout({ onBack, backLabel = 'Today', top, over }: { onBack: () => void; backLabel?: string; top?: ReactNode; over?: ReactNode }) {
  const { s, look } = useForm(), safe = useSafe(), [reps, setReps] = useState(8), [set, setSet] = useState(2), [logged, setLogged] = useState<string | null>(null), done = set > 3;
  const step = (icon: 'minus' | 'plus', by: number, name: string) => <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => setReps((r) => Math.max(0, Math.min(30, r + by)))} style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? look.quietDown : look.quiet })}><Glyph name={icon} /></Pressable>;
  return (
    <View style={{ flex: 1 }}>
      <Page foot={<>
        <View style={st.between}><Txt as="number">{load(11.34, s.settings.unit)}</Txt><View style={[st.row, { gap: 12 }]}>{step('minus', -1, 'One rep fewer')}<View style={{ alignItems: 'center', minWidth: 44 }}><Txt as="title" style={st.tabular}>{reps}</Txt><Txt as="small" tone={look.soft}>reps</Txt></View>{step('plus', 1, 'One rep more')}</View></View>
        <Button testID="log-set" label={done ? 'Done' : `Log set ${set}`} onPress={() => { if (done) { onBack(); return; } setLogged(`Set ${set}: ${reps} reps at ${load(11.34, s.settings.unit)}`); setSet(set + 1); }} />
      </>}>
        {top}
        <Link icon="arrow-left" label={backLabel} onPress={onBack} tone={look.ink} style={{ marginLeft: -10 }} />
        <View style={{ gap: 8, marginTop: 8 }}>
          <Txt as="title">Goblet squat</Txt><Txt as="head" tone={look.soft}>{done ? 'All three sets logged' : `Set ${set} of 3`}</Txt>
          <Txt as="head" style={{ marginTop: 14 }}>Sit between your knees.</Txt><Txt>Chest tall. Let your elbows brush the inside of your knees, then stand up through your whole foot.</Txt>
          <View style={{ marginTop: 10 }}><CoachSays /></View>
          {logged ? <Txt as="small" tone={look.soft} accessibilityLiveRegion="polite" style={{ marginTop: 6 }}>{`${logged}. ${s.settings.rest === 'sound' ? 'A sound' : s.settings.rest === 'buzz' ? 'A buzz' : 'Nothing but the screen'} tells you when rest is over.`}</Txt> : null}
        </View>
      </Page>
      {over ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, paddingTop: safe.top }} pointerEvents="box-none">{over}</View> : null}
    </View>
  );
}
