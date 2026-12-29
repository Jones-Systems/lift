// 10. Clinical: see both before you choose. The same question is answered twice, once on the phone and once with AI, and one
// switch flips between them together with what each costs in privacy. A month later the app shows the person's own questions
// the same way, so they can see whether the yes was worth it. Borrowed from comparing two versions of a photo edit.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { AI, aiFor, ASK, ASK_WARM, dateOf, guideFor, mayLeave, NO_GUIDE, USE, type Action } from './model';
import { App, Btn, Choice, Composer, From, Mine, Nav, Note, Pair, Screen, Show, s, T, Title, Undone, useAic, useRoomy, useScreen, useSkin, Who } from './kit';
import { k, sp } from './tokens';

type Side = 'phone' | 'ai';
const FLIP = [{ value: 'phone' as const, label: 'On this phone' }, { value: 'ai' as const, label: 'With AI' }];
/** What changes with the switch, and only that. */
const COST: readonly { name: string; phone: string; ai: ReactNode }[] = [
  { name: 'Goes to', phone: 'Nobody', ai: <Who kind="typed" first /> },
  { name: 'What goes', phone: 'Nothing', ai: 'Your question and 3 squat days' },
  { name: 'Knows your own sets', phone: 'No', ai: 'Yes' },
  { name: 'Works offline', phone: 'Yes', ai: 'No' },
];
const MONTH: readonly { q: string; guide: string | null; ai: string; day: number }[] = [
  { q: ASK, guide: guideFor(ASK), ai: AI[ASK], day: 0 },
  { q: ASK_WARM, guide: guideFor(ASK_WARM), ai: AI[ASK_WARM], day: 6 },
  { q: 'Why did my press stall this week?', guide: null, ai: 'You pressed the day after a heavy bench session both times it stalled. Move it to Saturday and see.', day: 13 },
  { q: 'How long should I rest between rows?', guide: 'Two minutes for the heavier sets, a little less for the lighter ones. Start when your breathing has settled.', ai: 'Two minutes. In your last sessions you rested about ninety seconds and lost a rep on set 3.', day: 20 },
];

export function V10({ start }: { start: string }) {
  const month = start === 'month', seed: Action[] = month ? [{ type: 'answer', kind: 'typed', answer: 'yes' }, { type: 'days', days: 30 }] : start === 'yes' ? [{ type: 'answer', kind: 'typed', answer: 'yes' }] : [];
  const [state, act] = useAic(...seed), [page, setPage] = useState<'both' | 'coach' | 'month'>(month ? 'month' : start === 'yes' ? 'coach' : 'both'), [side, setSide] = useState<Side>(start === 'ai' ? 'ai' : 'phone'), [q, setQ] = useState(start === 'none' ? MONTH[2].q : ASK);
  const [text, setText] = useState(''), [turns, setTurns] = useState<readonly { q: string; ai: boolean }[]>([]), [open, setOpen] = useState<number | null>(month ? 0 : null), [flips, setFlips] = useState<Record<number, Side>>({}), [said, setSaid] = useState(false), skin = useSkin(), roomy = useRoomy();
  useScreen(`${page}${side}${q}`);
  const yes = mayLeave(state, 'typed'), sample = MONTH.find((m) => m.q === q), answer = side === 'ai' ? sample?.ai ?? aiFor(q) : sample?.guide ?? NO_GUIDE;
  const choose = (a: 'yes' | 'no') => { act({ type: 'answer', kind: 'typed', answer: a }); setSaid(true); setPage('coach'); };
  const send = () => { act({ type: 'send', pack: { kind: 'typed', title: text, lines: [text], use: 'one answer' } }); setTurns((t) => [...t, { q: text, ai: yes }]); setText(''); setSaid(false); };

  if (page === 'both') {
    return (
      <App home="coach">
        <Screen testID="v10-both" tone={side === 'ai' ? skin.quiet : skin.paper} head={<Nav title="Coach" right={<Btn kind="link" label="Next example" onPress={() => setQ(q === ASK ? MONTH[2].q : ASK)} testID="other" />} />}
          footer={<Pair no={{ label: 'Stay on this phone', onPress: () => choose('no'), testID: 'no' }} yes={{ label: 'Use AI for questions', onPress: () => choose('yes'), testID: 'yes' }} />}>
          <Title>{q}</Title>
          <View style={s.m16}><Flip side={side} onChange={setSide} testID="side" /></View>
          <Show key={`${side}${q}`} still style={v.answer}><T>{answer}</T></Show>
          <View style={v.costs}>
            {COST.map((c) => <View key={c.name} style={v.cost}><T c="soft" style={v.costName}>{c.name}</T><Show key={side} still style={s.fill}><T r="strong">{c[side]}</T></Show></View>)}
          </View>
          <T c="soft" style={s.m12}>{side === 'ai' ? `Only ${USE.typed}. This example was written ahead.` : 'This example was written ahead. Nothing has gone anywhere.'}</T>
        </Screen>
      </App>
    );
  }
  if (page === 'coach') {
    return (
      <App home="coach">
        <Screen testID="v10-coach" follow={turns.length} head={<Nav title="Coach" right={<Btn kind="link" label="Compare" icon="chevrons-left-right" onPress={() => setPage('both')} testID="compare" />} />}
          footer={<Composer value={text} onChange={setText} onSend={send} chips={text ? [] : turns.length ? [ASK_WARM] : [ASK, ASK_WARM]} label={yes ? 'Send to AI' : 'Ask the guide'} />}>
          <Title>{yes ? 'AI answers your questions.' : 'The guide answers your questions.'}</Title>
          <T c="soft" style={s.m4}>{yes ? <>They go to <Who kind="typed" />. Photos and voice are separate and still off.</> : 'Your questions stay on this phone. Workouts, logging, history and your plan are the same.'}</T>
          {said ? <Undone text="That’s your choice for now." onUndo={state.before ? () => { act({ type: 'undo' }); setSaid(false); setPage('both'); } : undefined} /> : null}
          {turns.map((t, i) => <Show key={i} style={v.turn}><Mine>{t.q}</Mine><T>{t.ai ? aiFor(t.q) : guideFor(t.q) ?? NO_GUIDE}</T><From ai={t.ai} /></Show>)}
        </Screen>
      </App>
    );
  }
  return (
    <App home="coach">
      <Screen testID="v10-month" head={<Nav title="A month of AI answers" />}
        footer={said ? <Btn label="Back to Coach" onPress={() => setPage('coach')} testID="back-coach" /> : <Pair no={{ label: 'Go back to the guide', onPress: () => { act({ type: 'answer', kind: 'typed', answer: 'no' }); setSaid(true); }, testID: 'no' }} yes={{ label: 'Keep AI on', onPress: () => { act({ type: 'answer', kind: 'typed', answer: 'yes' }); setSaid(true); }, testID: 'yes' }} />}>
        <View style={[v.sum, roomy && v.sumRoomy]}><T r="stat">3 of 4</T><T style={!roomy && s.fill}>questions also had an answer in the guide on this phone.</T></View>
        {said ? <Undone text={yes ? 'AI stays on for questions.' : 'Questions stay on this phone from now on.'} onUndo={state.before ? () => { act({ type: 'undo' }); setSaid(false); } : undefined} /> : <T c="soft" style={s.m4}>You said yes on {dateOf(0)}. Open a question to compare.</T>}
        <View style={v.month}>
          {MONTH.map((m, i) => { const on = open === i, f = flips[i] ?? 'ai'; return (
            <View key={m.q}>
              <Pressable testID={`month-${i}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : i)} style={({ pressed }) => [v.row, pressed && s.dim]}>
                <View style={s.fill}><T r="strong">{m.q}</T><T c="soft">{dateOf(m.day)}{m.guide ? '' : '. Not in the guide'}</T></View><Icon name={on ? 'chevron-up' : 'chevron-down'} size={k.iconSmall} color={skin.soft} />
              </Pressable>
              {on ? <Show style={v.open}><Flip side={f} onChange={(x) => setFlips((l) => ({ ...l, [i]: x }))} testID={`flip-${i}`} /><T>{f === 'ai' ? m.ai : m.guide ?? NO_GUIDE}</T></Show> : null}
            </View>
          ); })}
        </View>
        <View style={s.m16}><Note icon="info">This count is made on your phone, from your own questions.</Note></View>
      </Screen>
    </App>
  );
}
const Flip = ({ side, onChange, testID }: { side: Side; onChange: (s: Side) => void; testID: string }) => <Choice testID={testID} label="Which answer" value={side} options={FLIP} onChange={onChange} />;

const v = StyleSheet.create({
  answer: { marginTop: sp.s16, minHeight: k.answer }, costs: { marginTop: sp.s16, gap: sp.s8 }, cost: { flexDirection: 'row', gap: sp.s12 }, costName: { width: k.half }, turn: { marginTop: sp.s24, gap: sp.s12 },
  sum: { flexDirection: 'row', alignItems: 'center', gap: sp.s16 }, sumRoomy: { flexDirection: 'column', alignItems: 'flex-start', gap: sp.s4 }, month: { marginTop: sp.s12 }, row: { minHeight: k.button, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingVertical: sp.s8 }, open: { gap: sp.s12, paddingBottom: sp.s12 },
});
