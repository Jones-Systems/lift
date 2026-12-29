// 1. Standard. Today's workout with short notes beside the movements. A note opens where it stands, and what you try is
// written into the workout right there. From annotated cookbooks: the note stands beside the step it is about.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { amount, changed, CHANGES, offered, piece, pounds, TODAY, TODAY_MINUTES, TODAY_NAME, useReading, type Change, type MoveId, type PieceId, type State, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Ask, Button, InWorkout, Offline, Page, Sample, Source, T, Tap, Title, Undo, useCalm, useLook, useRoom, Words } from './ui';

type Note = { move: MoveId; id: PieceId; beside: string; plan: string; change: Change; ask: readonly string[] };
const NOTES: readonly Note[] = [
  { move: 'squat', id: 'two-left', beside: 'What “two left in the tank” means', plan: 'Your squat is 3 × 8 at 85 lb. Two left means a ninth and a tenth rep would still go up well.', change: CHANGES.leaveTwo, ask: ['What if I had four left?', 'How do I know when to stop?'] },
  { move: 'hinge', id: 'hinge', beside: 'How to set up a hinge', plan: 'It is the setup for your Romanian deadlift today.', change: CHANGES.practiceHinge, ask: ['Is a hinge the same as a squat?', 'What if my back hurts?'] },
  { move: 'row', id: 'slow', beside: 'Why slow lowering is harder', plan: 'Your row is 3 × 10 at 55 lb. Slower, 50 lb will feel about right to start with.', change: CHANGES.slowRow, ask: ['Will I be sore tomorrow?', 'How many counts is slow?'] },
];
const STARTS: Record<string, Partial<State> & { open?: PieceId }> = {
  open: { open: 'slow' }, tried: { changes: [CHANGES.slowRow], finished: ['slow'] }, later: { place: { 'two-left': 3 }, changes: [CHANGES.slowRow], finished: ['slow'], kept: ['slow'] },
  'not-for-me': { hidden: ['slow'] }, empty: { finished: ['two-left', 'hinge', 'slow'] }, offline: { offline: true, open: 'hinge' },
};

export function V01({ initial = '', onScreen }: VersionProps) {
  const { open: first = null, ...start } = STARTS[initial] ?? {}, [state, go] = useReading(start), [open, setOpen] = useState<PieceId | null>(first), [asking, setAsking] = useState(false), [training, setTraining] = useState(false), room = useRoom(), { color } = useLook();
  const screen = training ? 'workout' : open ? `note ${open}` : 'today';
  useEffect(() => onScreen?.(screen), [screen, onScreen]);
  const page = useRef<ScrollView | null>(null), tops = useRef<Partial<Record<MoveId, number>>>({}), listAt = useRef(0), calm = useCalm(), shown = NOTES.find((n) => n.id === open)?.move;
  useEffect(() => { if (!shown) return undefined; const id = setTimeout(() => { const y = tops.current[shown]; if (y !== undefined) page.current?.scrollTo({ y: listAt.current + y - sp[8], animated: !calm }); }, 60); return () => clearTimeout(id); }, [shown, calm]);
  const show = (id: PieceId | null) => { setOpen(id); setAsking(false); if (id && !state.place[id]) go({ type: 'place', id, at: 0 }); };
  if (training) return <InWorkout moves={TODAY.map((x) => { const m = changed(x, state.changes); return { move: m, line: m.note ? `${m.note}.` : undefined, from: m.note ? 'From the note you read today' : undefined }; })} at={Math.max(0, TODAY.findIndex((m) => state.changes.some((c) => c.move === m.id)))} onBack={() => setTraining(false)} back="Today" />;
  const left = NOTES.filter((n) => !state.finished.includes(n.id) && !state.hidden.includes(n.id)).length;
  return (
    <Page testID="srd-v1" tab="today" scroll={page} foot={open ? undefined : <Button onPress={() => setTraining(true)} testID="srd-start">Go to the workout</Button>}>
      <T as="note" c="soft">Wednesday</T>
      <Title>{TODAY_NAME}</Title>
      <T as="body" c="soft">{`${TODAY.length} movements, about ${TODAY_MINUTES} minutes`}</T>
      {state.offline ? <View style={s.above}><Offline>Offline. Today’s notes are already on your phone.</Offline></View> : null}
      <View style={s.list} onLayout={(e) => { listAt.current = e.nativeEvent.layout.y; }}>
        {TODAY.map((plan) => {
          const n = NOTES.find((x) => x.move === plan.id), m = changed(plan, state.changes), isOpen = !!n && open === n.id, done = !!n && state.finished.includes(n.id), hidden = !!n && state.hidden.includes(n.id), at = n ? state.place[n.id] ?? 0 : 0;
          return (
            <View key={plan.id} style={s.item} onLayout={(e) => { tops.current[plan.id] = e.nativeEvent.layout.y; }}>
              <View style={[s.row, room.large && s.stacked]}>
                <View style={s.move}>
                  <T as="head">{m.name}</T>
                  <T as="body" c={m.weight !== plan.weight ? 'accent' : 'soft'} style={s.tabular}>{`${amount(m)} · ${pounds(m)}`}</T>
                  {m.note ? <T as="note" c="accent">{m.note}</T> : null}
                </View>
                {n && offered(state, n.id) && !isOpen ? (
                  <Tap onPress={() => show(n.id)} testID={`srd-note-${n.id}`} open={false} down="quiet" style={[s.beside, room.large && s.besideLarge, { borderLeftColor: done ? color.line : color.accent }]}>
                    <T as="note" c={done ? 'soft' : 'accent'}>{at > 0 && !done ? `Go on reading: ${piece(n.id).title.toLowerCase()}` : done ? 'Read' : n.beside}</T>
                  </Tap>
                ) : null}
              </View>
              {n && hidden ? <Hidden n={n} fewer={state.fewer.includes(piece(n.id).topic)} onUndo={() => go({ type: 'show', id: n.id })} onFewer={() => go({ type: 'fewer', topic: piece(n.id).topic, on: true })} /> : null}
              {n && isOpen ? <Open n={n} at={at} kept={state.kept.includes(n.id)} tried={state.changes.includes(n.change)} asking={asking} offline={state.offline}
                onMore={() => go({ type: 'place', id: n.id, at: at + 1 })} onKeep={() => go({ type: 'keep', id: n.id })} onAsk={() => setAsking((a) => !a)}
                onClose={() => { if (at === 0 || at >= piece(n.id).full.length) go({ type: 'finish', id: n.id }); show(null); }} onHide={() => { go({ type: 'hide', id: n.id }); show(null); }}
                onTry={() => { go({ type: 'change', change: n.change }); go({ type: 'finish', id: n.id }); }} onUndo={() => go({ type: 'undo', move: n.move })} /> : null}
              {n && !isOpen && state.changes.includes(n.change) ? <Undo onUndo={() => go({ type: 'undo', move: n.move })} testID={`srd-undo-${n.move}`}>For today only</Undo> : null}
            </View>
          );
        })}
      </View>
      {left === 0 ? <Arrive style={s.end}><T as="body" c="soft">No new notes today. The next ones come with Friday’s workout.</T><Words onPress={() => NOTES.forEach((n) => { go({ type: 'again', id: n.id }); go({ type: 'show', id: n.id }); })} testID="srd-again" style={s.flush}>Show today’s notes again</Words></Arrive> : null}
    </Page>
  );
}
const Hidden = ({ n, fewer, onUndo, onFewer }: { n: Note; fewer: boolean; onUndo: () => void; onFewer: () => void }) => {
  const topic = piece(n.id).topic.toLowerCase();
  return <View style={s.hidden}><Undo onUndo={onUndo}>{fewer ? `Fewer notes about ${topic} from now on` : 'Note put away'}</Undo>{fewer ? null : <Words onPress={onFewer} testID="srd-fewer" style={s.flush}>{`Fewer notes about ${topic}`}</Words>}</View>;
};

type OpenProps = { n: Note; at: number; kept: boolean; tried: boolean; asking: boolean; offline: boolean; onMore: () => void; onKeep: () => void; onAsk: () => void; onClose: () => void; onHide: () => void; onTry: () => void; onUndo: () => void };
function Open({ n, at, kept, tried, asking, offline, onMore, onKeep, onAsk, onClose, onHide, onTry, onUndo }: OpenProps) {
  const p = piece(n.id), { color } = useLook(), end = at >= p.full.length;
  return (
    <Arrive style={[s.open, { backgroundColor: color.quiet }]} testID={`srd-open-${n.id}`}>
      <Sample topic={p.topic} />
      <T as="head" accessibilityRole="header">{p.title}</T>
      {at === 0 ? <T as="read">{p.short.join(' ')}</T> : p.full.slice(0, at).map((x, i) => <Arrive key={i}><T as="read" c={i === at - 1 ? 'ink' : 'soft'}>{x}</T></Arrive>)}
      {end ? <Source of={p} /> : <Words onPress={onMore} testID="srd-more" icon="chevron-down" style={s.flush}>{at === 0 ? `Read all of it, ${p.minutes} min` : at === p.full.length - 1 ? 'Last part' : `Go on, ${p.full.length - at} more parts`}</Words>}
      <View style={s.plan}>
        <T as="strong">In your workout</T><T as="body">{n.plan}</T>
        {tried ? <Undo onUndo={onUndo} testID="srd-try-undo">Written into today’s workout</Undo> : <Button onPress={onTry} testID="srd-try">{n.change.label}</Button>}
      </View>
      {asking ? <Ask first={n.ask} offline={offline} /> : null}
      <View style={s.ways}>
        <Words onPress={onAsk} testID="srd-ask-open">{asking ? 'Close question' : 'Ask about it'}</Words>
        <Words onPress={onKeep} testID="srd-keep" on={kept}>{kept ? 'Saved' : 'Save'}</Words>
        <Words onPress={onHide} testID="srd-hide">Not for me</Words>
        <Words onPress={onClose} testID="srd-close" icon="chevron-up">Close</Words>
      </View>
    </Arrive>
  );
}

const s = StyleSheet.create({
  above: { marginTop: sp[10] }, list: { marginTop: sp[24], gap: sp[28] }, item: { gap: sp[10] }, row: { flexDirection: 'row', gap: sp[14] }, stacked: { flexDirection: 'column' }, move: { flex: 1, gap: sp[2] }, tabular: { fontVariant: ['tabular-nums'] },
  beside: { width: k.margin, paddingLeft: sp[12], borderLeftWidth: k.stroke, borderRadius: sp[0], alignSelf: 'flex-start' }, besideLarge: { width: k.full },
  open: { marginHorizontal: -k.gutter, paddingHorizontal: k.gutter, paddingVertical: sp[18], gap: sp[10] }, plan: { gap: sp[8], marginTop: sp[4] }, ways: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[12] },
  hidden: { gap: sp[4] }, flush: { marginLeft: -sp[12] }, end: { marginTop: sp[24], gap: sp[4] },
});
