// 3. Standard. A question that narrows to your answer. You are shown two statements and tap the one that is true of you; what
// that means appears under it, and after two of them you have a page made of your own answers, with one thing to do.
// From the keys naturalists use to name a plant: two statements at a time, never a list to search.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { find, piece, type PieceId, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Arrive, Ask, Box, Button, Offline, Page, Sample, Source, T, Tap, Title, Undo, useCalm, useLook, Words } from './ui';

type KeyId = 'weight' | 'hinge' | 'rest' | 'sore';
type Way = { say: string; means: string; /** The next pair, or how it ends. */ to: string };
type Pair = { ways: readonly [Way, Way]; /** How to find out, for someone who can't say yet. */ tell: string };
type End = { title: string; text: string; act?: { say: string; done: string }; /** Not something an app can answer. */ see?: boolean };
type Key = { ask: string; about: string; from: PieceId; first: string; pairs: Record<string, Pair>; ends: Record<string, End> };

const SEE: End = { see: true, title: 'Stop, and have someone look at it', text: 'An app can’t tell you what it is. A doctor or physical therapist can. If you have chest pain, faint or suddenly can’t get your breath, call emergency services.', act: { say: 'Leave this out today', done: 'Left out today. The rest of the workout is as it was.' } };
const KEYS: Record<KeyId, Key> = {
  weight: {
    ask: 'Is 85 lb the right weight for me?', about: 'Back squat, 3 × 8', from: 'weight', first: 'speed',
    pairs: {
      speed: { tell: 'Watch the last two reps of your next squat set. You only need to notice whether they slow down.', ways: [
        { say: 'The last reps slowed down', means: 'When a rep slows although you push just as hard, you are getting close to your limit. So the weight is doing its job.', to: 'form' },
        { say: 'Every rep went up at the same speed', means: 'Then the end of the set was still some way from your limit. The question is how far.', to: 'spare' },
      ] },
      form: { tell: 'Ask someone to watch your last two reps, or film one set from the side.', ways: [
        { say: 'They still looked like the first ones', means: 'Slow and tidy is what you want at the end of a set. It usually means about two more good reps were there.', to: 'stay' },
        { say: 'I had to lean or bounce to finish', means: 'A rep that only goes up because your form changes is not one you had to spare. A lighter weight done well is worth more.', to: 'less' },
      ] },
      spare: { tell: 'After your next set, say a number before you put the bar down: how many more could you have done just as well?', ways: [
        { say: 'I could have done one or two more', means: 'That is a good place to stop. There was room for a rep that goes wrong, and the set still counted.', to: 'stay' },
        { say: 'I could have done four or more', means: 'That is a lot of room. The smallest step up is enough, because one step changes the last reps more than the first ones.', to: 'more' },
      ] },
    },
    ends: {
      stay: { title: 'Stay at 85 lb today', text: 'Nothing to change. Ask yourself again next Wednesday, because a short night or a long day moves it a little.' },
      less: { title: 'Take 80 lb for the next set', text: 'If that one looks tidy to the end, stay there for today.', act: { say: 'Use 80 lb for the next set', done: 'Next squat set: 80 lb' } },
      more: { title: 'Take 90 lb for the next set', text: 'Then ask the same question again. If it is about two, you have found it.', act: { say: 'Use 90 lb for the next set', done: 'Next squat set: 90 lb' } },
    },
  },
  hinge: {
    ask: 'Am I doing the hinge right?', about: 'Romanian deadlift, 3 × 10', from: 'hinge', first: 'where',
    pairs: {
      where: { tell: 'Do five slow ones without weight and stop at the lowest point. Notice where it pulls.', ways: [
        { say: 'I feel it in the back of my thighs', means: 'That is where a hinge should pull. Your hips went back and your knees stayed almost where they were.', to: 'back' },
        { say: 'I feel it mostly in my lower back', means: 'That can happen when the bar drifts away from your legs, or when you go lower than your hips can.', to: 'kind' },
      ] },
      back: { tell: 'Film one set from the side, or hold a broomstick along your back. It should touch your head, your upper back and your hips all the way.', ways: [
        { say: 'My back stays long all the way down', means: 'Then you have it. How low you get doesn’t matter.', to: 'good' },
        { say: 'It rounds near the bottom', means: 'The last part is further than your hips go today. The movement ends where your back starts to round, even if that is at your knees.', to: 'higher' },
      ] },
      kind: { tell: 'If you are not sure whether it hurts, treat it as if it does.', ways: [
        { say: 'It is tired, like any muscle', means: 'Keep the bar against your thighs, stop higher and take less weight while you learn where the pull should be.', to: 'lighter' },
        { say: 'It hurts', means: 'That is not something to train through.', to: 'see' },
      ] },
    },
    ends: {
      good: { title: 'That is the hinge', text: 'Keep doing it this way at 65 lb. There is nothing to fix.' },
      higher: { title: 'Stop at your knees today', text: 'You lose nothing by stopping there. The stretch gets longer by itself with practice.', act: { say: 'Remind me: stop at the knees', done: 'Shown above your Romanian deadlift' } },
      lighter: { title: 'Do it at 55 lb today', text: 'Close to your legs, down to your knees. If it still goes to your back, leave it out and ask a trainer to look.', act: { say: 'Use 55 lb today', done: 'Romanian deadlift: 55 lb today' } },
      see: SEE,
    },
  },
  rest: {
    ask: 'Am I resting long enough?', about: 'Between squat sets, 1½ minutes', from: 'rest', first: 'breath',
    pairs: {
      breath: { tell: 'At the end of your next rest, say a full sentence out loud. If you need a breath in the middle, you are not there yet.', ways: [
        { say: 'My breathing is calm before I start', means: 'Then your breath is ready. The last set shows whether your legs are too.', to: 'last' },
        { say: 'I’m still breathing hard', means: 'The clock is a suggestion. The rest is there so that you can do the next set as well as the last one.', to: 'wait' },
      ] },
      last: { tell: 'Compare the last three reps of your second and third set today.', ways: [
        { say: 'My last set goes as well as the others', means: 'That is all a rest has to do.', to: 'fine' },
        { say: 'My last set falls apart early', means: 'The weight was the same in every set. What changed was how rested you were.', to: 'longer' },
      ] },
    },
    ends: {
      fine: { title: 'Your rests are long enough', text: 'If you feel ready before the clock says so, go.' },
      wait: { title: 'Wait until you can talk easily', text: 'Big movements that use your legs and back usually need longer than small ones.', act: { say: 'Rest 2 minutes between squat sets', done: 'Squat rests: 2 minutes, was 1½' } },
      longer: { title: 'Rest longer before the last set', text: 'If time is short, a lighter last set does much the same job.', act: { say: 'Rest 2½ minutes before set 3', done: 'Before squat set 3: 2½ minutes, was 1½' } },
    },
  },
  sore: {
    ask: 'I’m sore. Should I train today?', about: 'Today, legs and back', from: 'sore', first: 'kind',
    pairs: {
      kind: { tell: 'If you are not sure, treat it as the second one.', ways: [
        { say: 'Tired and tender, in muscles I used', means: 'Tender muscles after something new or harder are common.', to: 'warm' },
        { say: 'Sharp or sudden, in a joint, or it stays', means: 'That is not something to train through.', to: 'see' },
      ] },
      warm: { tell: 'Walk around for five minutes, sit down and stand up a few times, then come back to this.', ways: [
        { say: 'It eases once I move around', means: 'Then moving is fine if you feel like it. The first, light sets tell you more than this page can.', to: 'light' },
        { say: 'It is just as bad after five minutes', means: 'Then today is not the day for those muscles. A workout moved by two days is still the same workout.', to: 'move' },
      ] },
    },
    ends: {
      light: { title: 'Train, and start light', text: 'If a light set already feels heavy, stay there or stop. Both are a good workout today.', act: { say: 'Start every movement light today', done: 'A light first set comes before each movement' } },
      move: { title: 'Leave your legs for Friday', text: 'If it doesn’t get better, or you are not sure what it is, see someone who can look at it.', act: { say: 'Move this workout to Friday', done: 'Legs and back is on Friday now' } },
      see: SEE,
    },
  },
};
const ORDER: readonly KeyId[] = ['weight', 'hinge', 'rest', 'sore'];
/** Which of the four a typed question belongs to. The others have one answer for everyone. */
const CLOSE: Partial<Record<PieceId, KeyId>> = { weight: 'weight', hinge: 'hinge', rest: 'rest', sore: 'sore' };

/** Soreness has two questions. Anything typed about pain goes straight to seeing someone. */
export const isPain = (q: string) => find(q) === 'sore' && /hurt|pain|ache|injur|dizz|faint|chest|numb|swoll|sharp|joint|knee|shoulder|elbow|wrist|ankle|neck/i.test(q);

type Path = readonly (0 | 1)[];
/** Follows the answers through the key: the pairs passed, and the pair or the end that comes next. */
export function follow(id: KeyId, path: Path) {
  const key = KEYS[id], passed: { pair: Pair; way: Way; other: Way; pick: 0 | 1 }[] = []; let at = key.first;
  for (const pick of path) { const pair = key.pairs[at]; if (!pair) break; passed.push({ pair, way: pair.ways[pick], other: pair.ways[1 - pick], pick }); at = pair.ways[pick].to; }
  return { passed, pair: key.pairs[at] as Pair | undefined, end: key.ends[at] as End | undefined };
}

type Shown = { kind: 'key'; id: KeyId } | { kind: 'plain'; id: PieceId; q: string } | { kind: 'none'; q: string };
type Start = { shown?: Shown; paths?: Partial<Record<KeyId, Path>>; waits?: KeyId; done?: KeyId; unsure?: boolean; offline?: boolean };
const STARTS: Record<string, Start> = {
  pair: { shown: { kind: 'key', id: 'weight' } }, half: { shown: { kind: 'key', id: 'weight' }, paths: { weight: [0] } }, end: { shown: { kind: 'key', id: 'weight' }, paths: { weight: [0, 1] } }, changed: { shown: { kind: 'key', id: 'weight' }, paths: { weight: [0, 1] }, done: 'weight' },
  hurts: { shown: { kind: 'key', id: 'hinge' }, paths: { hinge: [1, 1] } }, 'cannot-tell': { shown: { kind: 'key', id: 'weight' }, unsure: true }, later: { waits: 'weight' }, plain: { shown: { kind: 'plain', id: 'slow', q: piece('slow').question } },
  pain: { shown: { kind: 'plain', id: 'sore', q: 'My shoulder hurts when I press' } }, unknown: { shown: { kind: 'none', q: 'Should I train before breakfast?' } }, offline: { offline: true, shown: { kind: 'none', q: 'Should I train before breakfast?' } },
};

export function V03({ initial = '', onScreen }: VersionProps) {
  const start: Start = STARTS[initial] ?? {}, [shown, setShown] = useState<Shown | null>(start.shown ?? null), [paths, setPaths] = useState<Partial<Record<KeyId, Path>>>(start.paths ?? {}), [waits, setWaits] = useState<KeyId | null>(start.waits ?? null), [done, setDone] = useState<readonly KeyId[]>(start.done ? [start.done] : []), [away, setAway] = useState<readonly KeyId[]>([]);
  useEffect(() => onScreen?.(shown ? `${shown.kind} ${shown.kind === 'none' ? '' : shown.id} ${shown.kind === 'key' ? (paths[shown.id] ?? []).join('') : ''}` : 'questions'), [shown, paths, onScreen]);
  const back = () => setShown(null), open = (id: KeyId) => { setShown({ kind: 'key', id }); if (waits === id) setWaits(null); };
  const ask = (q: string) => { const id = find(q), key = id && !isPain(q) && CLOSE[id]; if (key) open(key); else setShown(id ? { kind: 'plain', id, q } : { kind: 'none', q }); };

  if (shown?.kind === 'key') { const { id } = shown; return (
    <Narrow key={id} id={id} path={paths[id] ?? []} done={done.includes(id)} unsure={!!start.unsure} onPath={(p) => { setPaths((x) => ({ ...x, [id]: p })); setDone((d) => d.filter((x) => x !== id)); }} onDone={(on) => setDone((d) => (on ? [...d, id] : d.filter((x) => x !== id)))}
      onWait={() => { setWaits(id); back(); }} onHide={() => { setAway((a) => [...a, id]); back(); }} onBack={back} />
  ); }
  if (shown?.kind === 'plain' && shown.id === 'sore') return (
    <Page onBack={back} back="Questions" testID="srd-v3-pain" foot={<Button onPress={back} tone="quiet" testID="srd-done">Back to the questions</Button>}>
      <T as="body" c="soft">You asked</T><T as="head">{shown.q}</T>
      <View style={s.group}><Title>{SEE.title}</Title><T as="lead">{piece('sore').short[1]}</T><T as="read">{SEE.text}</T></View>
    </Page>
  );
  if (shown?.kind === 'plain') { const p = piece(shown.id); return (
    <Page onBack={back} back="Questions" testID="srd-v3-plain" foot={<Button onPress={back} tone="quiet" testID="srd-done">Back to the questions</Button>}>
      <Title>{shown.q}</Title><T as="body" c="soft" style={s.under}>This one has the same answer for everyone.</T>
      <View style={s.group}><T as="lead">{p.line}</T>{p.short.slice(1).map((x) => <T key={x} as="read">{x}</T>)}<Source of={p} /><Sample minutes={1} /></View>
      <View style={s.group}><Ask first={['How do I know which weight to pick?', 'How long should I rest between sets?']} onAsk={(x) => ask(x.q)} /></View>
    </Page>
  ); }
  if (shown) return <Unknown q={shown.q} offline={!!start.offline} onAsk={ask} onOpen={open} onBack={back} />;

  const list = ORDER.filter((id) => !away.includes(id) && id !== waits);
  return (
    <Page testID="srd-v3" tab="coach" foot={<Box onSend={ask} prompt="Ask in your own words" testID="srd-question" />}>
      <Title>What are you wondering about?</Title>
      {waits ? <View style={s.group}><T as="note" c="soft">You were going to watch one set</T><Question id={waits} note={KEYS[waits].pairs[KEYS[waits].first].tell} onPress={() => open(waits)} go="Now I can say" /></View> : null}
      <View style={s.list}>{list.map((id) => <Question key={id} id={id} note={KEYS[id].about} result={resultOf(id, paths[id])} onPress={() => open(id)} />)}</View>
      {away.map((id) => <View key={id} style={s.group}><Undo onUndo={() => setAway((a) => a.filter((x) => x !== id))}>{`Put away: ${KEYS[id].ask}`}</Undo></View>)}
      {away.length ? <T as="note" c="soft" style={s.under}>You won’t be offered it again. You can still ask.</T> : null}
      <T as="note" c="soft">Sample answers. Each takes two taps.</T>
    </Page>
  );
}
const resultOf = (id: KeyId, path?: Path) => { if (!path?.length) return undefined; const { end } = follow(id, path); return end ? `You found: ${end.title.charAt(0).toLowerCase()}${end.title.slice(1)}` : 'Go on where you stopped'; };
function Question({ id, note, result, go, onPress }: { id: KeyId; note: string; result?: string; go?: string; onPress: () => void }) {
  return <Tap onPress={onPress} testID={`srd-q-${id}`} down="quiet" style={s.question}><T as="lead">{KEYS[id].ask}</T><T as="note" c={result ? 'accent' : 'soft'}>{result ?? note}</T>{go ? <T as="strong" c="accent" style={s.go}>{go}</T> : null}</Tap>;
}
function Unknown({ q, offline, onAsk, onOpen, onBack }: { q: string; offline: boolean; onAsk: (q: string) => void; onOpen: (id: KeyId) => void; onBack: () => void }) {
  const [waits, setWaits] = useState(false);
  return (
    <Page onBack={onBack} back="Questions" testID="srd-v3-unknown" foot={<Box onSend={onAsk} prompt="Put it another way" testID="srd-question" />}>
      <T as="body" c="soft">You asked</T><Title>{q}</Title>
      <View style={s.group}>
        {offline ? <Offline>You’re offline</Offline> : null}
        <T as="lead">{offline ? 'Nothing on this phone answers that. Coach can, once you’re back.' : 'I don’t have a good answer to that one.'}</T>
        {waits ? <Undo onUndo={() => setWaits(false)}>{offline ? 'Your question waits for a connection' : 'Put aside for your next talk with Coach'}</Undo> : <Button tone="quiet" onPress={() => setWaits(true)} testID="srd-wait">{offline ? 'Ask when I’m back online' : 'Take it to Coach'}</Button>}
      </View>
      <View style={s.group}><T as="note" c="soft">{offline ? 'These work offline' : 'These may be close'}</T>{(['sore', 'rest'] as const).map((id) => <Question key={id} id={id} note={KEYS[id].about} onPress={() => onOpen(id)} />)}</View>
    </Page>
  );
}

type NarrowProps = { id: KeyId; path: Path; done: boolean; unsure: boolean; onPath: (p: Path) => void; onDone: (on: boolean) => void; onWait: () => void; onHide: () => void; onBack: () => void };
function Narrow({ id, path, done, unsure: first, onPath, onDone, onWait, onHide, onBack }: NarrowProps) {
  const key = KEYS[id], { passed, pair, end } = follow(id, path), [unsure, setUnsure] = useState(first), [asking, setAsking] = useState(false), { color } = useLook(), calm = useCalm(), page = useRef<ScrollView | null>(null), taps = useRef(0), trailAt = useRef(0), tops = useRef<Record<number, number>>({});
  // Only a tap moves the page: to the answer just given, with what it means and what comes next under it.
  useEffect(() => { if (!taps.current || !path.length) return undefined; const id = setTimeout(() => { const y = tops.current[path.length - 1]; if (y !== undefined) page.current?.scrollTo({ y: Math.max(0, trailAt.current + y - sp[16]), animated: !calm }); }, 60); return () => clearTimeout(id); }, [path, calm]);
  const pick = (p: Path) => { taps.current += 1; setUnsure(false); setAsking(false); onPath(p); };
  return (
    <Page onBack={onBack} back="Questions" testID="srd-v3-key" scroll={page} right={<Words onPress={onHide} c="soft" testID="srd-hide">Not for me</Words>}>
      <T as="note" c="soft">{key.about}</T><Title>{key.ask}</Title>
      <View style={s.trail} onLayout={(e) => { trailAt.current = e.nativeEvent.layout.y; }}>
        {passed.map((x, i) => (
          <View key={`${i}${x.pick}`} onLayout={(e) => { tops.current[i] = e.nativeEvent.layout.y; }}><Arrive style={[s.said, { borderLeftColor: color.accent }]}>
            <T as="head">{x.way.say}</T><T as="read">{x.way.means}</T>
            <Words onPress={() => pick([...path.slice(0, i), x.pick ? 0 : 1])} testID={`srd-other-${i}`} c="soft" style={s.flush}>{`No. ${x.other.say}`}</Words>
          </Arrive></View>
        ))}
      </View>
      <View>
        {pair ? (
          <Arrive key={path.join('')} style={s.pair}>
            <T as="body" c="soft">{passed.length ? 'And which of these is true?' : 'Which of these is true?'}</T>
            {pair.ways.map((w, i) => <Tap key={w.say} onPress={() => pick([...path, i as 0 | 1])} fill="quiet" style={s.way} testID={`srd-way-${i}`}><T as="lead">{w.say}</T></Tap>)}
            {unsure ? <Arrive style={s.tell}><T as="body">{pair.tell}</T><View style={s.row}><Words onPress={onWait} testID="srd-wait" style={s.flush}>I’ll come back to this</Words><Words onPress={() => setUnsure(false)} c="soft">Close</Words></View></Arrive> : <Words onPress={() => setUnsure(true)} testID="srd-unsure" style={s.flush}>I can’t tell</Words>}
          </Arrive>
        ) : end ? (
          <Arrive key={path.join('')} style={s.pair}>
            <T as="title" accessibilityRole="header" testID="srd-end">{end.title}</T><T as="read">{end.text}</T>
            {end.act ? done ? <Undo onUndo={() => onDone(false)}>{end.act.done}</Undo> : <Button onPress={() => onDone(true)} testID="srd-act">{end.act.say}</Button> : <Button tone="quiet" onPress={onBack} testID="srd-done">That helps</Button>}
            {end.see ? null : <>{asking ? <Ask first={['What if it is different tomorrow?', 'What does “two left in the tank” mean?']} /> : <Words onPress={() => setAsking(true)} testID="srd-ask-open" style={s.flush}>Ask about it</Words>}<Source of={piece(key.from)} /><Sample minutes={1} /></>}
          </Arrive>
        ) : null}
      </View>
    </Page>
  );
}
const s = StyleSheet.create({
  group: { marginTop: sp[20], gap: sp[8] }, under: { marginTop: sp[8] }, flush: { marginLeft: -sp[12] }, row: { flexDirection: 'row', flexWrap: 'wrap' }, go: { marginTop: sp[4] },
  list: { marginTop: sp[16], marginBottom: sp[16], gap: sp[8] }, question: { marginHorizontal: -sp[12], paddingHorizontal: sp[12], paddingVertical: sp[10], gap: sp[2] },
  trail: { marginTop: sp[14], gap: sp[14] }, said: { borderLeftWidth: k.stroke, paddingLeft: sp[16], gap: sp[4] }, pair: { gap: sp[10], marginTop: sp[14] }, way: { paddingHorizontal: sp[18], paddingVertical: sp[18] }, tell: { gap: sp[2] },
});
