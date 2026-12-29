// 3. Standard: the guide answers first. Asked in the middle of a workout, a question gets the written answer from the phone at
// once. AI is only offered under that answer, for that one question. Borrowed from phone assistants that ask before they pass a
// request to another service. The set, weight, reps and Log stay where they are the whole time.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AI, ASK, dateOf, guideFor, type Line } from './model';
import { App, Btn, Composer, From, IconBtn, Mine, Nav, Pair, Screen, Show, s, T, Title, Undone, useAic, useEnv, useRoomy, useScreen, useSkin, Who } from './kit';
import { k, rad, sp } from './tokens';

const WEIGHT = 'Is 60 kg right for me today?', HEELS = 'My heels lift at the bottom. What helps?';
const PAGES: Record<string, { guide: string | null; ai: string }> = {
  [WEIGHT]: { guide: 'It’s right if the last two reps are hard and still look like the first two. If you could do three more, add 2.5 kg next time. If the shape changes, take 5 kg off.', ai: 'Your last three squat days were 55, 57.5 and 57.5 kg, all with six steady reps. 60 kg is the next small step. If set 1 felt slower than last week, stay at 57.5.' },
  [HEELS]: { guide: 'Stand a little wider, turn your toes out slightly, and stop just above the point where the heels rise. Small plates under your heels also help.', ai: 'This started at 57.5 kg in your notes and not at 55. Do today’s sets at 55 kg, stop just above the point where your heels rise, and see if they stay down.' },
  [ASK]: { guide: guideFor(ASK), ai: AI[ASK] },
};
const GOES: readonly Line[] = [{ id: 'q', text: 'This question' }, { id: 's', text: 'Your last three squat days, with weights and reps' }];
type Offer = 'folded' | 'asked' | 'yes' | 'no' | 'quiet';

export function V3({ start }: { start: string }) {
  const later = start === 'later', [state, act] = useAic(...(later ? [{ type: 'answer' as const, kind: 'typed' as const, answer: 'no' as const }, { type: 'days' as const, days: 30 }] : []));
  const [q, setQ] = useState<string | null>(start === 'start' || later ? null : start === 'nothing' ? 'Can I squat in socks?' : WEIGHT), [offer, setOffer] = useState<Offer>(start === 'offer' ? 'asked' : start === 'answer' ? 'yes' : start === 'no' ? 'no' : later ? 'quiet' : 'folded');
  const [writing, setWriting] = useState(false), [text, setText] = useState(''), [set, setSet] = useState(2), [kg, setKg] = useState(60), [reps, setReps] = useState(6), [seen, setSeen] = useState(false), skin = useSkin(), low = useEnv().height < k.tall, tight = useRoomy() && low;
  useScreen(`${q}${offer}`);
  const ask = (x: string) => { setQ(x); setWriting(false); setText(''); setSeen(false); setOffer(state.grants.typed.answer === 'no' ? 'quiet' : 'folded'); };
  const yes = () => { act({ type: 'send', approved: true, pack: { kind: 'typed', title: q ?? '', lines: [q ?? '', GOES[1].text], use: 'one answer' } }); setOffer('yes'); };
  const page = q ? PAGES[q] : null, guide = page?.guide ?? null;

  return (
    <App home="workout">
      <Screen testID="v3" pin follow={`${offer}${q}`} head={<Nav title="Back squat" right={q || writing ? <Btn kind="link" label="Close" onPress={() => { setQ(null); setWriting(false); }} testID="close-ask" /> : null} />}
        footer={
          <View style={[v.dock, { backgroundColor: skin.panel, borderColor: skin.quiet }]} testID="v3-dock">
            {tight ? null : <View style={v.set}><T r="strong">{set > 3 ? 'All three sets logged' : `Set ${set} of 3`}</T><T c="soft">Target 6 reps</T></View>}
            <View style={s.row}>
              <Step label="kg" value={kg} onLess={() => setKg(Math.max(0, kg - 2.5))} onMore={() => setKg(kg + 2.5)} />
              <Step label="reps" value={reps} onLess={() => setReps(Math.max(0, reps - 1))} onMore={() => setReps(reps + 1)} />
            </View>
            <Btn label={set > 3 ? 'Undo set 3' : `Log set ${set}`} onPress={() => setSet(set > 3 ? 3 : set + 1)} testID="log" />
          </View>
        }>
        {q ? (
          <Show key={q} style={v.talk}>
            {low && offer === 'asked' ? null : <Mine>{q}</Mine>}
            {guide ? <><T>{guide}</T><From ai={false} /></> : <><T r="lead">The guide has nothing on that.</T><T c="soft">Your question is still only on this phone.</T></>}
            <OfferAI offer={offer} known={!!guide} seen={seen} onSeen={() => setSeen(!seen)} answer={page?.ai ?? 'A design sample has no real answer to this one. In the app, it would appear here, under the guide’s.'} onOpen={() => setOffer('asked')} onYes={yes}
              onNo={() => { act({ type: 'answer', kind: 'typed', answer: 'no' }); setOffer('no'); }} onUndo={() => { act({ type: 'undo' }); setOffer('folded'); }} />
          </Show>
        ) : writing ? <View style={s.m8}><Title r="section">Ask about this lift</Title><View style={s.m16}><Composer value={text} onChange={setText} onSend={() => ask(text)} placeholder="Ask about this lift" chips={text ? [] : [WEIGHT, HEELS]} /></View></View> : (
          <Show still key="cue">
            <Title style={s.m8}>Sit between your heels.</Title>
            <T c="soft" style={s.m8}>Three seconds down. Chest stays tall.</T>
            {later ? <T style={s.m8}>AI has been off since {dateOf(0)}.</T> : null}
            <View style={[v.chips, low ? s.m16 : s.m32]}><Btn kind="line" label={WEIGHT} onPress={() => ask(WEIGHT)} testID="ask-weight" /><Btn kind="line" label={HEELS} onPress={() => ask(HEELS)} testID="ask-heels" /><Btn kind="link" label="Ask something else" icon="message-circle" onPress={() => setWriting(true)} testID="ask-own" /></View>
          </Show>
        )}
      </Screen>
    </App>
  );
}

function OfferAI({ offer, known, seen, onSeen, answer, onOpen, onYes, onNo, onUndo }: { offer: Offer; known: boolean; seen: boolean; onSeen: () => void; answer: string; onOpen: () => void; onYes: () => void; onNo: () => void; onUndo: () => void }) {
  const skin = useSkin();
  if (offer === 'yes') return <Show style={v.talk}><T>{answer}</T><From ai note="Written by AI, for this question only" /><Btn kind="link" label={seen ? 'Hide what went' : 'See what went'} icon={seen ? 'chevron-up' : 'chevron-down'} onPress={onSeen} testID="seen" />{seen ? <Show>{GOES.map((g) => <T key={g.id}>{g.text}</T>)}</Show> : null}</Show>;
  if (offer === 'no') return <Undone text="AI won’t be offered again." onUndo={onUndo} />;
  // After a no there is no offer, only a way back in for someone who goes looking.
  if (offer === 'quiet') return <Btn kind="link" label="More ways to answer" icon="ellipsis" onPress={onOpen} testID="more" />;
  if (offer === 'folded') return <Btn kind="link" label={known ? 'Want one that uses your own sets?' : 'Could AI answer it?'} icon="chevron-down" onPress={onOpen} testID="offer" />;
  return (
    <Show style={[v.offer, { backgroundColor: skin.quiet }]}>
      <T>That needs AI. This question and your last three squat days would go to <Who kind="typed" />, for this one answer.</T>
      <Pair no={{ label: 'No, that’s enough', onPress: onNo, testID: 'no' }} yes={{ label: 'Yes, just this once', onPress: onYes, testID: 'yes' }} />
    </Show>
  );
}
function Step({ label, value, onLess, onMore }: { label: string; value: number; onLess: () => void; onMore: () => void }) {
  const skin = useSkin();
  return (
    <View style={v.step}><IconBtn icon="minus" label={`Less ${label}`} onPress={onLess} fill={skin.tint} color={skin.accent} testID={`less-${label}`} /><View style={v.value}><T r="section">{value}</T><T c="soft">{label}</T></View><IconBtn icon="plus" label={`More ${label}`} onPress={onMore} fill={skin.tint} color={skin.accent} testID={`more-${label}`} /></View>
  );
}

const v = StyleSheet.create({
  dock: { marginHorizontal: -sp.s12, borderRadius: rad.selectedPlan, borderWidth: k.line, padding: sp.s12, gap: sp.s8 }, set: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: sp.s4 },
  step: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, value: { alignItems: 'center' }, talk: { gap: sp.s12 }, chips: { gap: sp.s8 }, offer: { borderRadius: rad.message, padding: sp.s16, gap: sp.s12, marginHorizontal: -sp.s12 },
});
