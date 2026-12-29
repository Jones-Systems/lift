// 3. Standard. Questions instead of a library. Nothing is offered as an article: you tap a question or type your own, and any
// part of an answer can be asked about where it stands. It ends by asking whether that answered it.
// From good help pages, whose contents are the questions people really ask.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { find, piece, PIECES, useReading, type PieceId, type State, type VersionProps } from './model';
import { k, sp } from './tokens';
import { answer, Arrive, Box, Button, Offline, Page, Sample, Source, T, Tap, Title, Undo, useLook, Words } from './ui';

/** What each question has to do with the plan, in the plan's own numbers. */
const YOURS: Partial<Record<PieceId, string>> = {
  weight: 'Your squat is at 85 lb. If you had four or more left after the first set today, go to 90.',
  'two-left': 'Your squat is 3 × 8. Two left means a ninth and a tenth rep would still go up well.',
  slow: 'Your row is 55 lb. With three slow counts down, start at 50.',
  hinge: 'Your Romanian deadlift today is this hinge, 3 × 10 at 65 lb.',
  rest: 'Your plan has a minute and a half between squat sets. Take longer if you need it.',
};
const FROM_TODAY: readonly PieceId[] = ['weight', 'slow', 'two-left'], ANY: readonly PieceId[] = ['hinge', 'rest', 'light-first', 'sore'];
type Shown = { id: PieceId | null; q: string };
type Start = { shown?: Shown; state?: Partial<State>; asked?: Shown[] };
const STARTS: Record<string, Start> = {
  answer: { shown: { id: 'slow', q: piece('slow').question } }, 'ask-a-part': { shown: { id: 'slow', q: piece('slow').question } }, unknown: { shown: { id: null, q: 'Should I train before breakfast?' } },
  hurts: { shown: { id: 'sore', q: 'My shoulder hurts when I press' } }, offline: { state: { offline: true }, shown: { id: null, q: 'Should I train before breakfast?' } },
  later: { asked: [{ id: 'slow', q: piece('slow').question }], state: { place: { slow: 2 }, fewer: ['Resting'] } },
};

export function V03({ initial = '', onScreen }: VersionProps) {
  const start = STARTS[initial] ?? {}, [state, go] = useReading(start.state), [shown, setShown] = useState<Shown | null>(start.shown ?? null), [asked, setAsked] = useState<Shown[]>(start.asked ?? (start.shown ? [start.shown] : []));
  useEffect(() => onScreen?.(shown ? `answer ${shown.id}` : 'questions'), [shown, onScreen]);
  const open = (x: Shown) => { setShown(x); setAsked((a) => [x, ...a.filter((y) => y.q !== x.q)]); }, ask = (q: string) => open({ id: find(q), q });
  if (shown) return <Answer key={shown.q} x={shown} state={state} at={initial === 'ask-a-part' ? 1 : null} onPlace={(at) => shown.id && go({ type: 'place', id: shown.id, at })} onBack={() => setShown(null)} onAsk={ask} onHide={() => { if (shown.id) go({ type: 'hide', id: shown.id }); setShown(null); }} />;
  const seen = (id: PieceId) => asked.some((a) => a.id === id), can = (id: PieceId) => !state.hidden.includes(id) && !seen(id), first = FROM_TODAY.filter(can), away = PIECES.filter((p) => state.hidden.includes(p.id));
  return (
    <Page testID="srd-v3" tab="coach" foot={<Box onSend={ask} prompt="Ask in your own words" testID="srd-question" />}>
      <Title>What would you like to know?</Title>
      {asked.length ? <View style={s.group}><T as="note" c="soft">You asked</T>{asked.slice(0, 3).map((a) => <Question key={a.q} as="head" q={a.q} onPress={() => setShown(a)} note={a.id && state.place[a.id] ? 'Go on where you stopped' : undefined} />)}</View> : null}
      {first.length ? <View style={s.group}><T as="note" c="soft">Because of today’s workout</T>{first.map((id, i) => <Question key={id} as={i === 0 && !asked.length ? 'lead' : 'head'} q={piece(id).question} onPress={() => open({ id, q: piece(id).question })} testID={`srd-q-${id}`} />)}</View> : null}
      <View style={s.group}><T as="note" c="soft">Any day</T>{ANY.filter(can).map((id) => <Question key={id} as="head" q={piece(id).question} onPress={() => open({ id, q: piece(id).question })} testID={`srd-q-${id}`} />)}</View>
      {away.map((p) => <View key={p.id} style={s.group}><Undo onUndo={() => go({ type: 'show', id: p.id })}>{`Put away: ${p.question}`}</Undo>{state.fewer.includes(p.topic) ? <T as="note" c="soft">{`Fewer questions about ${p.topic.toLowerCase()} from now on.`}</T> : <Words onPress={() => go({ type: 'fewer', topic: p.topic, on: true })} testID="srd-fewer" style={s.flush}>{`Fewer about ${p.topic.toLowerCase()}`}</Words>}</View>)}
    </Page>
  );
}
const Question = ({ q, onPress, as, note, testID }: { q: string; onPress: () => void; as: 'lead' | 'head'; note?: string; testID?: string }) => <Tap onPress={onPress} testID={testID} down="quiet" style={s.question}><T as={as}>{q}</T>{note ? <T as="note" c="accent">{note}</T> : null}</Tap>;

type AnswerProps = { x: Shown; state: State; at: number | null; onPlace: (at: number) => void; onBack: () => void; onAsk: (q: string) => void; onHide: () => void };
function Answer({ x, state, at, onPlace, onBack, onAsk, onHide }: AnswerProps) {
  const p = x.id ? piece(x.id) : null, pain = x.id === 'sore', [more, setMore] = useState(at !== null || !!(x.id && state.place[x.id])), [on, setOn] = useState<number | null>(at), [said, setSaid] = useState<Record<number, { q: string; a: string }[]>>({}), [end, setEnd] = useState<'yes' | 'no' | null>(null), [waits, setWaits] = useState(false), { color } = useLook(), page = useRef<ScrollView | null>(null);
  if (!p) return (
    <Page onBack={onBack} back="Questions" testID="srd-v3-unknown" foot={<Box onSend={onAsk} prompt="Put it another way" testID="srd-question" />}>
      <T as="body" c="soft">You asked</T><Title>{x.q}</Title>
      <View style={s.group}>
        {state.offline ? <Offline>You’re offline</Offline> : null}
        <T as="lead">{state.offline ? 'Nothing on this phone answers that. Coach can, once you’re back.' : 'I don’t have a good answer to that one.'}</T>
        {waits ? <Undo onUndo={() => setWaits(false)}>{state.offline ? 'Your question waits for a connection' : 'Put aside for your next talk with Coach'}</Undo> : <Button tone="quiet" onPress={() => setWaits(true)} testID="srd-wait">{state.offline ? 'Ask when I’m back online' : 'Take it to Coach'}</Button>}
      </View>
      <View style={s.group}><T as="note" c="soft">These may be close</T>{(['light-first', 'rest'] as const).map((id) => <Question key={id} as="head" q={piece(id).question} onPress={() => onAsk(piece(id).question)} />)}</View>
    </Page>
  );
  const about = (i: number, q: string) => {
    const a = q === 'What does that mean for me?' ? YOURS[p.id] ?? p.line : q === 'Say it shorter' ? p.line : (() => { const f = answer(q, state.offline); return f.a === p.short.join(' ') ? YOURS[p.id] ?? p.line : f.a; })();
    setSaid((all) => ({ ...all, [i]: [...(all[i] ?? []), { q, a }] }));
  };
  return (
    <Page onBack={onBack} back="Questions" testID="srd-v3-answer" scroll={page}>
      <Title>{x.q}</Title>
      <View style={s.group}>
        <T as="lead">{p.line}</T>
        {pain ? p.short.map((t) => <T key={t} as="read">{t}</T>) : YOURS[p.id] ? <T as="body" c="accent">{YOURS[p.id]}</T> : null}
        {pain ? null : <Sample minutes={p.minutes} />}
      </View>
      {pain ? null : !more ? <Button tone="quiet" onPress={() => { setMore(true); onPlace(1); }} testID="srd-why" style={s.group}>Tell me more</Button> : (
        <Arrive style={s.parts}>
          <T as="note" c="soft">Tap any part to ask about it</T>
          {p.full.map((t, i) => (
            <View key={i}>
              <Tap onPress={() => { setOn(on === i ? null : i); onPlace(i); }} open={on === i} fill={on === i ? 'tint' : 'clear'} down="quiet" style={s.part} testID={`srd-part-${i}`}>
                {state.place[p.id] === i && i > 1 && on === null ? <T as="note" c="accent">You stopped here</T> : null}<T as="read">{t}</T>
              </Tap>
              {on === i || said[i] ? <Arrive style={[s.under, { borderLeftColor: color.accent }]}>
                {said[i]?.map((a, n) => <Arrive key={n} style={s.said}><T as="strong">{a.q}</T><T as="body">{a.a}</T></Arrive>)}
                {on === i ? <>{['What does that mean for me?', 'Say it shorter'].filter((q) => !said[i]?.some((a) => a.q === q)).map((q) => <Tap key={q} onPress={() => about(i, q)} fill="quiet" style={s.suggest} testID={`srd-about-${q === 'Say it shorter' ? 'short' : 'me'}`}><T as="strong">{q}</T></Tap>)}<Box onSend={(q) => about(i, q)} prompt="Ask about this part" testID="srd-about" /></> : null}
              </Arrive> : null}
            </View>
          ))}
          <Source of={p} />
        </Arrive>
      )}
      {pain ? null : <View style={s.end}>
        <T as="head">{end === 'yes' ? 'Good. It stays under “You asked”.' : end === 'no' ? 'What is still open?' : 'Did that answer it?'}</T>
        {end === null ? <View style={s.pair}><Button tone="quiet" onPress={() => { setEnd('yes'); onPlace(0); }} testID="srd-yes" style={s.half}>Yes</Button><Button tone="quiet" onPress={() => setEnd('no')} testID="srd-no" style={s.half}>Not quite</Button></View> : null}
        {end === 'yes' ? <Button onPress={onBack} testID="srd-done">Back to the questions</Button> : null}
        {end === 'no' ? <Box onSend={onAsk} prompt="Ask it another way" testID="srd-again" /> : null}
        <Words onPress={onHide} testID="srd-hide" c="soft" style={s.flush}>Not for me</Words>
      </View>}
    </Page>
  );
}
const s = StyleSheet.create({
  group: { marginTop: sp[20], gap: sp[8] }, flush: { marginLeft: -sp[12] }, question: { marginHorizontal: -sp[12], paddingHorizontal: sp[12], paddingVertical: sp[8] },
  parts: { marginTop: sp[20], gap: sp[4] }, part: { marginHorizontal: -sp[12], paddingHorizontal: sp[12], paddingVertical: sp[8] }, under: { borderLeftWidth: k.stroke, marginLeft: sp[2], paddingLeft: sp[14], gap: sp[8], marginVertical: sp[8] }, said: { gap: sp[2] }, suggest: { paddingHorizontal: sp[16], paddingVertical: sp[10] },
  end: { marginTop: sp[28], gap: sp[10] }, pair: { flexDirection: 'row', gap: sp[10] }, half: { flex: 1 },
});
