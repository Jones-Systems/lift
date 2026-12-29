// 2. Standard. One idea, cut into parts that fit the rests of the workout. The log never moves; the reading stands above it
// and keeps your place. From e-readers, which say how much is left in this chapter instead of in the book.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { piece, planMove, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Button, Chip, Offline, Page, Sample, SetLog, T, Tap, Title, Undo, useLook, useRoom, Words, type SetDone } from './ui';

type Card = { kind: 'text'; text: string } | { kind: 'left' };
const text = (t: string): Card => ({ kind: 'text', text: t });
const PARTS: Record<'two-left' | 'rest' | 'slow', { cards: readonly Card[]; /** How many cards are there after one, two and three sets. */ until: readonly [number, number, number] }> = {
  'two-left': {
    cards: [
      text('“Two left in the tank” says where a set ends: you stop when two more good reps would still have been possible.'),
      text('You can feel it coming. The weight moves more slowly although you push as hard as before.'),
      { kind: 'left' },
      text('Good is the word that matters. A rep that only goes up because your back bends is not one you had left.'),
      { kind: 'left' },
      text('Your guess gets better with practice. Say a number after each set, as you did today.'),
    ], until: [2, 4, 6],
  },
  rest: { cards: [...piece('rest').full.map(text)], until: [1, 2, 3] },
  slow: { cards: piece('slow').full.map(text), until: [2, 4, 5] },
};
type Pick = keyof typeof PARTS;
const PICKS: readonly Pick[] = ['two-left', 'rest', 'slow'], REST = 90, MOVE = planMove('squat');
const LEFT = ['0', '1', '2', '3', '4+'] as const;
const clock = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

type Phase = 'before' | 'set' | 'rest' | 'done';
type Start = { phase: Phase; done: number; at: number; rest: number; pick?: Pick | null; offline?: boolean; note?: string };
const STARTS: Record<string, Start> = {
  set: { phase: 'set', done: 0, at: 0, rest: 0 }, rest: { phase: 'rest', done: 1, at: 0, rest: 84 }, question: { phase: 'rest', done: 2, at: 2, rest: 78 }, 'rest-over': { phase: 'rest', done: 1, at: 1, rest: 0 },
  'just-rest': { phase: 'rest', done: 1, at: 0, rest: 70, pick: null }, later: { phase: 'before', done: 0, at: 3, rest: 0 }, offline: { phase: 'before', done: 0, at: 0, rest: 0, offline: true }, done: { phase: 'done', done: 3, at: 5, rest: 0 },
};

export function V02({ initial = '', onScreen }: VersionProps) {
  const start = STARTS[initial] ?? { phase: 'before', done: 0, at: 0, rest: 0 }, room = useRoom(), { color } = useLook();
  const [phase, setPhase] = useState<Phase>(start.phase), [pick, setPick] = useState<Pick | null>(start.pick === undefined ? 'two-left' : start.pick), [last, setLast] = useState<Pick>(start.pick ?? 'two-left'), [at, setAt] = useState(start.at), [rest, setRest] = useState(start.rest);
  const [done, setDone] = useState<SetDone[]>(Array.from({ length: start.done }, () => ({ reps: 8, weight: 85 }))), [now, setNow] = useState<SetDone>({ reps: 8, weight: 85 }), [left, setLeft] = useState<string | null>(null), [was, setWas] = useState<number | null>(null), [kept, setKept] = useState(false);
  useEffect(() => onScreen?.(`${phase} ${done.length} ${at}`), [phase, done.length, at, onScreen]);
  // The reading scrolls by itself with large text, so the log under it stays where it is. A new part starts at its top, and an answer is brought into view.
  const reading = useRef<ScrollView | null>(null), answered = left !== null;
  useEffect(() => reading.current?.scrollTo({ y: 0, animated: false }), [phase, at, pick]);
  const resting = phase === 'rest' && rest > 0;
  useEffect(() => { if (!resting) return undefined; const id = setInterval(() => setRest((r) => Math.max(0, r - 1)), 1000); return () => clearInterval(id); }, [resting]);
  const choose = (p: Pick | null) => { setPick(p); if (p) { if (p !== last) setAt(0); setLast(p); } };

  if (phase === 'before') return (
    <Page testID="srd-v2" tab="workout" foot={<Button onPress={() => setPhase('set')} testID="srd-begin">Go to the first set</Button>}>
      <T as="note" c="soft">Wednesday, first movement</T>
      <Title>Back squat</Title>
      <T as="body" c="soft">3 × 8 at 85 lb, with about a minute and a half of rest</T>
      <View style={s.offer}>
        <T as="head">{at > 0 && pick ? 'Go on where you stopped' : 'Something to read while you rest?'}</T>
        <View style={s.picks} accessibilityRole="radiogroup" accessibilityLabel="What to read">
          {PICKS.map((p) => <Tap key={p} role="radio" on={pick === p} onPress={() => choose(p)} testID={`srd-pick-${p}`} fill={pick === p ? 'tint' : 'clear'} down="quiet" style={s.pick}>
            <T as="lead" c={pick === p ? 'accent' : 'ink'}>{piece(p).title}</T>
            <T as="note" c="soft">{pick === p && at > 0 ? `Part ${at + 1} of ${PARTS[p].cards.length} is next` : `Sample article · ${PARTS[p].until[0] > 1 ? 'two short parts' : 'one short part'} in each rest`}</T>
          </Tap>)}
          <Tap role="radio" on={pick === null} onPress={() => choose(null)} testID="srd-pick-none" fill={pick === null ? 'tint' : 'clear'} down="quiet" style={s.pick}><T as="lead" c={pick === null ? 'accent' : 'ink'}>Nothing, just rest</T></Tap>
        </View>
        {start.offline ? <Offline>Offline. All three are already on your phone.</Offline> : null}
      </View>
    </Page>
  );
  if (phase === 'done') return (
    <Page testID="srd-v2-done" full foot={<Button onPress={() => { setPhase('before'); setDone([]); setAt(0); setLeft(null); setWas(null); setNow({ reps: 8, weight: 85 }); }} testID="srd-next">Back to the workout</Button>}>
      <T as="note" c="soft">Back squat, 3 sets</T><Title>You read all of it while you rested.</Title>
      <View style={s.offer}>
        <T as="read">{piece(last).line}</T>
        {kept ? <Undo onUndo={() => setKept(false)}>Kept. It shows before your next squat.</Undo> : <Button tone="quiet" onPress={() => setKept(true)} testID="srd-keep">Show me this line before the next squat</Button>}
      </View>
    </Page>
  );

  const parts = PARTS[last], limit = done.length ? parts.until[Math.min(done.length, 3) - 1] : 0, card = pick && at < limit ? parts.cards[at] : null, over = done.length >= MOVE.sets, inRest = phase === 'rest';
  const log = () => { if (inRest) { if (over) setPhase('done'); else { setPhase('set'); setLeft(null); setWas(null); } return; } setDone((d) => [...d, now]); setRest(REST); setLeft(null); setWas(null); setPhase('rest'); };
  const said = (x: string) => { setLeft(x); setWas(null); };
  const by = left === '4+' ? 5 : left === '0' ? -5 : 0;
  return (
    <View style={[s.fill, { backgroundColor: color[inRest ? 'calm' : 'paper'] }]} testID="srd-v2-workout">
      <View style={{ height: room.top }} />
      <View style={s.head}>
        <View style={s.fill}><T as="head">Back squat</T><T as="note" c="soft">{inRest ? over ? 'All three sets logged' : `Rest before set ${done.length + 1}` : `Set ${done.length + 1} of 3`}</T></View>
        {inRest && !over ? <T as={rest ? 'number' : 'strong'} style={s.tabular} testID="srd-clock" accessibilityLabel={rest ? `${rest} seconds of rest left` : undefined}>{rest ? clock(rest) : 'Ready when you are'}</T> : null}
      </View>
      <ScrollView ref={reading} style={s.fill} contentContainerStyle={s.reading} showsVerticalScrollIndicator={false} onContentSizeChange={() => { if (answered) reading.current?.scrollToEnd({ animated: false }); }}>
        {!inRest ? <T as="lead">Sit between your feet. Whole foot flat.</T> : !pick ? <Arrive style={s.words}><T as="lead">Breathe. The next set is 8 at {String(now.weight)} lb.</T><Words onPress={() => choose(last)} testID="srd-bring" style={s.flush}>Bring the reading back</Words></Arrive>
          : card?.kind === 'left' ? (
            <Arrive key={at} style={s.words}>
              <T as="lead">How many good reps did you have left just now?</T>
              <View style={s.numbers}>{LEFT.map((x) => <Chip key={x} on={left === x} onPress={() => said(x)} testID={`srd-left-${x}`} style={s.number}>{x}</Chip>)}</View>
              {left ? <Arrive key={left} style={s.words}>
                {was !== null ? <Undo onUndo={() => { setNow((n) => ({ ...n, weight: was })); setWas(null); }}>{`Set ${done.length + 1} is now ${now.weight} lb`}</Undo>
                  : <T as="body">{by > 0 ? 'Four or more means there was room.' : by < 0 ? 'None means that was your limit.' : left === '2' ? 'Two is the spot. Stay with this weight.' : 'Close to two. Stay with this weight.'}</T>}
                <View style={s.pair}>
                  {by && !over && was === null ? <Button tone="quiet" onPress={() => { setWas(now.weight); setNow((n) => ({ ...n, weight: n.weight + by })); }} testID="srd-use">{`Use ${now.weight + by} lb next`}</Button> : null}
                  <Words onPress={() => { setAt(at + 1); setLeft(null); setWas(null); }} testID="srd-part" after="chevron-right" style={by && !over && was === null ? undefined : s.flush}>Go on</Words>
                </View>
              </Arrive> : null}
            </Arrive>
          ) : card ? (
            <Arrive key={at} style={s.words}>
              <T as="lead" testID="srd-part-text">{card.kind === 'text' ? card.text : ''}</T>
              <View style={s.pair}><Words onPress={() => setAt(at + 1)} testID="srd-part" after="chevron-right" style={s.flush}>{at + 1 < limit ? 'Next' : 'Done for this rest'}</Words>{at > 0 && parts.cards[at - 1].kind === 'text' ? <Words onPress={() => setAt(at - 1)} c="soft">Back</Words> : null}</View>
            </Arrive>
          ) : <Arrive key="rest" style={s.words}><T as="lead">{over ? 'That was the whole piece.' : 'That was this rest’s part. The next one comes after your next set.'}</T></Arrive>}
      </ScrollView>
      <View style={s.under}>
        {inRest && pick ? <>{room.large ? null : <Sample />}<T as="note" c="soft" style={s.tabular}>{`${Math.min(at + (card ? 1 : 0), parts.cards.length)} of ${parts.cards.length}`}</T><Words onPress={() => choose(null)} testID="srd-just-rest" c="soft">Just rest</Words></> : null}
      </View>
      <View style={[s.panel, { backgroundColor: color.paper, paddingBottom: room.bottom }]}>
        <SetLog move={MOVE} done={done} now={now} onStep={(f, x) => { setWas(null); setNow((n) => ({ ...n, [f]: Math.max(f === 'reps' ? 1 : 0, n[f] + x * (f === 'reps' ? 1 : 5)) })); }} action={inRest ? over ? 'Finish the squat' : `Start set ${done.length + 1}` : `Log set ${done.length + 1}`} onAction={log} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, tabular: { fontVariant: ['tabular-nums'] }, flush: { marginLeft: -sp[12] },
  offer: { marginTop: sp[28], gap: sp[12] }, picks: { marginHorizontal: -sp[14], gap: sp[2] }, pick: { paddingHorizontal: sp[14], paddingVertical: sp[10], gap: sp[2] },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: k.gutter, minHeight: sp[56], paddingTop: sp[8], gap: sp[12] },
  reading: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: k.gutter, paddingVertical: sp[10] }, words: { gap: sp[12] }, numbers: { flexDirection: 'row', gap: sp[8] }, number: { flex: 1, paddingHorizontal: sp[4] }, pair: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: sp[8] },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: k.gutter, paddingRight: sp[10], minHeight: k.target }, panel: { borderTopLeftRadius: k.round, borderTopRightRadius: k.round, paddingHorizontal: k.gutter, paddingTop: sp[8] },
});
