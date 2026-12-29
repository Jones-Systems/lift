// 8. Clinical. A short course in three workouts: read a minute, do one thing in a set, see what your own numbers say. The next
// part waits for the next workout, whenever that is. From flight training: brief, fly, debrief.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { piece, planMove, type VersionProps } from './model';
import { k, sp } from './tokens';
import { Ask, Button, Chip, Offline, Page, Sample, T, Tap, Title, Undo, useLook, Words } from './ui';

const SQUAT = planMove('squat'), CALF = planMove('calf');
type Part = { day: string; name: string; read: string; brief: readonly string[]; job: string };
const PARTS: readonly Part[] = [
  { day: 'Today', name: 'Say a number', read: 'What “two left” means', brief: piece('two-left').short, job: 'After each squat set, say how many good reps were left.' },
  {
    day: 'Friday', name: 'Check it', read: 'How close is the guess?', job: 'On the last calf raise set, say a number, then go on and count.',
    brief: ['A guess is only useful if it is close.', 'So this time you say a number, then go on and count what was really there.', 'Do it on the calf raise, where you can simply put the weight down.', 'Stop when a rep would no longer look like the first.'],
  },
  {
    day: 'Monday', name: 'Use it', read: 'What the number is for', job: 'Decide if the plan may use your number.',
    brief: ['The number tells you what to do with the weight.', 'Four or more left means there is room: one step up next time.', 'None left means it was too much: one step down.', 'Anything in between stays.'],
  },
];
type Stage = 'plan' | 'read' | 'do' | 'see';
type Course = { part: number; stage: Stage; on: boolean; left: readonly (number | null)[]; guess: number | null; did: number | null; rule: boolean };
const FRESH: Course = { part: 0, stage: 'plan', on: false, left: [null, null, null], guess: null, did: null, rule: false };
const STARTS: Record<string, Partial<Course> & { missed?: boolean; offline?: boolean; stopped?: boolean }> = {
  course: { on: true }, read: { on: true, stage: 'read' }, do: { on: true, stage: 'do', left: [4, null, null] }, see: { on: true, stage: 'see', left: [4, 3, 2] }, check: { on: true, part: 1, stage: 'see', left: [4, 3, 2], guess: 2, did: 5 },
  later: { on: true, part: 1, left: [4, 3, 2] }, missed: { on: true, part: 1, left: [4, 3, 2], missed: true }, use: { on: true, part: 2, stage: 'see', left: [4, 3, 2], guess: 2, did: 5, rule: true }, stopped: { stopped: true }, offline: { on: true, stage: 'read', offline: true },
};
const WORKOUTS = ['Legs and back', 'Whole body', 'Legs and back'] as const;
const say = (n: number) => (n >= 5 ? '5+' : String(n));

export function V08({ initial = '', onScreen }: VersionProps) {
  const { missed, offline, stopped: wasStopped, ...start } = STARTS[initial] ?? {}, [c, setC] = useState<Course>({ ...FRESH, ...start }), [stopped, setStopped] = useState(!!wasStopped), [asking, setAsking] = useState(false), { color } = useLook();
  const p = PARTS[Math.min(c.part, 2)], finished = c.part > 2, complete = c.part === 0 ? c.left.every((x) => x !== null) : c.part === 1 ? c.guess !== null && c.did !== null : true;
  const set = (x: Partial<Course>) => { setAsking(false); setC((y) => ({ ...y, ...x })); };
  useEffect(() => onScreen?.(`${c.stage} ${c.part}`), [c.stage, c.part, onScreen]);

  if (c.stage === 'plan') return (
    <Page testID="srd-v8" tab="plan" foot={finished ? undefined : c.on ? <Button onPress={() => set({ stage: 'read' })} testID="srd-go">{`Part ${c.part + 1}: read, one minute`}</Button> : <Button onPress={() => { set({ on: true }); setStopped(false); }} testID="srd-add">Add it to my next three workouts</Button>}>
      <T as="note" c="soft">Short course, in your plan</T><Title>Know how hard a set was</Title>
      <T as="body" c="soft" style={s.small}>Three workouts. One minute to read, one thing to do, then your own numbers.</T>
      {stopped && !c.on ? <View style={s.gap}><Undo onUndo={() => { setStopped(false); set({ on: true }); }}>Course taken out of your plan</Undo></View> : null}
      {missed && c.part === 1 ? <View style={s.gap}><T as="body">You didn’t train on Friday, so part 2 waits for your next workout. Nothing is lost.</T></View> : null}
      <View style={s.parts}>
        {PARTS.map((x, i) => {
          const done = i < c.part, here = i === c.part && c.on, when = done ? 'Done' : missed && i === 1 ? 'Next workout' : x.day, mark = done ? color.accent : here ? color.accent : color.line;
          return (
            <Tap key={x.name} onPress={() => { if (here) set({ stage: 'read' }); else if (done) set({ part: i, stage: 'see' }); }} disabled={!here && !done} down="quiet" style={[s.part, s.solid]} testID={`srd-part-${i}`} label={`${when}, part ${i + 1}, ${x.name}`}>
              <View style={s.rope}><View style={[s.knot, { borderColor: mark, backgroundColor: done ? color.accent : color.paper }]} />{i < 2 ? <View style={[s.thread, { backgroundColor: done ? color.accent : color.line }]} /> : null}</View>
              <View style={s.partWords}>
                <T as="note" c={here ? 'accent' : 'soft'}>{`${when} · ${WORKOUTS[i]}`}</T><T as="head">{x.name}</T>
                {here || !c.on ? <T as="body">{x.job}</T> : done && i === 0 ? <T as="body" c="soft">{`Your squat sets had ${c.left.map((y) => say(y ?? 0)).join(', ')} left.`}</T> : done ? <T as="body" c="soft">{`You said ${say(c.guess ?? 0)} and did ${say(c.did ?? 0)}.`}</T> : null}
              </View>
            </Tap>
          );
        })}
      </View>
      {finished ? <View style={s.gap}><T as="head">That was the course.</T><T as="body">{c.rule ? 'Your plan now uses the number you say after a set.' : 'Your plan stays as it was. The number is for you.'}</T><Words onPress={() => set({ ...FRESH, on: true })} testID="srd-again" style={s.flush}>Do it once more</Words></View> : null}
      {c.on && !finished ? <Words onPress={() => { setStopped(true); set({ on: false }); }} testID="srd-stop" c="soft" style={s.stop}>Take the course out</Words> : null}
    </Page>
  );
  const stages = (
    <View style={s.stages} accessibilityRole="tablist">
      {(['read', 'do', 'see'] as const).map((x, i) => (
        <Tap key={x} onPress={() => set({ stage: x })} disabled={x === 'see' && !complete} on={c.stage === x} role="tab" down="quiet" style={[s.stage, { borderBottomColor: c.stage === x ? color.accent : color.line }]} testID={`srd-stage-${x}`}><T as="strong" c={c.stage === x ? 'accent' : 'soft'}>{['Read', 'Do', 'See'][i]}</T></Tap>
      ))}
    </View>
  );
  if (c.stage === 'read') return (
    <Page onBack={() => set({ stage: 'plan' })} back="Course" testID="srd-v8-read" foot={<Button onPress={() => set({ stage: 'do' })} testID="srd-to-do">Now do it</Button>}>
      {stages}<T as="note" c="soft" style={s.gap}>{`Part ${c.part + 1} of 3`}</T><Title>{p.read}</Title>
      {offline ? <View style={s.small}><Offline>Offline. All three parts are on your phone.</Offline></View> : null}
      <View style={s.lines}>{p.brief.map((x) => <T key={x} as="read">{x}</T>)}</View>
      <Sample minutes={1} />
      <View style={s.gap}><T as="strong">{p.job}</T></View>
      {asking ? <View style={s.gap}><Ask first={['What if I had four left?', 'What if it hurts?']} offline={offline} /></View> : <Words onPress={() => setAsking(true)} testID="srd-ask-open" style={s.flush}>Ask about it</Words>}
    </Page>
  );
  if (c.stage === 'do') return (
    <Page onBack={() => set({ stage: 'read' })} back="Read" testID="srd-v8-do" foot={<Button onPress={() => set({ stage: 'see' })} disabled={!complete} testID="srd-to-see">{complete ? 'See what it says' : c.part === 0 ? 'Answer after each set' : 'Say both numbers first'}</Button>}>
      {stages}
      {c.part === 0 ? <>
        <Title style={s.gap}>{SQUAT.name}</Title><T as="body" c="soft">How many good reps were left?</T>
        {c.left.map((x, i) => <View key={i} style={s.ask}><T as="strong">{`Set ${i + 1}, ${SQUAT.reps} at ${SQUAT.weight} lb`}</T><Numbers value={x} onPick={(n) => set({ left: c.left.map((y, j) => (j === i ? n : y)) })} id={`left-${i}`} /></View>)}
      </> : c.part === 1 ? <>
        <Title style={s.gap}>{`${CALF.name}, last set`}</Title>
        <View style={s.ask}><T as="strong">{`At rep ${CALF.reps}, how many are left?`}</T><Numbers value={c.guess} onPick={(n) => set({ guess: n })} id="guess" /></View>
        <View style={s.ask}><T as="strong">Go on. How many more did you do well?</T><Numbers value={c.did} onPick={(n) => set({ did: n })} id="did" /></View>
        <T as="note" c="soft" style={s.gap}>Leave this out if anything hurts, and put the weight down whenever you like.</T>
      </> : <>
        <Title style={s.gap}>May the plan use it?</Title>
        <T as="read" style={s.small}>When you say four or more, the next workout goes up one step. When you say none, it goes down one. You see every change before it counts.</T>
        {c.rule ? <Undo onUndo={() => set({ rule: false })}>From your next workout on</Undo> : <View style={s.lines}><Button tone="quiet" onPress={() => set({ rule: true })} testID="srd-rule">Yes, use my number</Button><Button tone="quiet" onPress={() => set({ stage: 'see' })} testID="srd-no-rule">No, I decide myself</Button></View>}
      </>}
    </Page>
  );
  const off = (c.did ?? 0) - (c.guess ?? 0), first = c.left[0] ?? 0, last = c.left[2] ?? 0, sets = c.left.map((x, i) => ({ name: `Set ${i + 1}`, said: x ?? 0 }));
  return (
    <Page onBack={() => set({ stage: 'do' })} back="Do" testID="srd-v8-see" foot={<Button onPress={() => set({ part: c.part + 1, stage: 'plan' })} testID="srd-next">{c.part < 2 ? `Done. Part ${c.part + 2} is on ${PARTS[c.part + 1].day}` : 'Finish the course'}</Button>}>
      {stages}
      {c.part === 0 ? <>
        <Title style={s.gap}>{last >= 4 ? 'There was still room.' : last === 0 ? 'The last set took everything.' : 'You ended close to two.'}</Title><Strip rows={sets} />
        <T as="read">{first > last ? 'The number went down from set to set at the same weight. That is what getting tired looks like, and it is fine.' : 'The number stayed about the same or rose. The weight and the rest suited you today.'}</T>
      </> : c.part === 1 ? <>
        <Title style={s.gap}>{off === 0 ? 'Your guess was right.' : `You were off by ${Math.abs(off)}.`}</Title><Strip rows={[{ name: CALF.name, said: c.guess ?? 0, did: c.did ?? 0 }]} />
        <T as="read">{off > 0 ? 'There was more left than you thought. You can say a higher number next time.' : off < 0 ? 'There was less left than you thought. Good to know before you add weight.' : 'One set is only one set. Check again some other day.'}</T>
      </> : <>
        <Title style={s.gap}>{c.rule ? 'The plan uses your number.' : 'You decide yourself.'}</Title><Strip rows={sets} />
        <T as="read">{!c.rule ? 'Keep saying the number if it helps. Nothing in the plan depends on it.' : `Your last squat set had ${say(last)} left, so ${last >= 4 ? `Wednesday would go up to ${SQUAT.weight + 5} lb` : last === 0 ? `Wednesday would come down to ${SQUAT.weight - 5} lb` : `Wednesday stays at ${SQUAT.weight} lb`}.`}</T>
        {c.rule ? <View style={s.gap}><Undo onUndo={() => set({ rule: false })}>From your next workout on</Undo></View> : null}
      </>}
    </Page>
  );
}
function Numbers({ value, onPick, id }: { value: number | null; onPick: (n: number) => void; id: string }) {
  return <View style={s.numbers} accessibilityRole="radiogroup">{[0, 1, 2, 3, 4, 5].map((n) => <Chip key={n} on={value === n} onPress={() => onPick(n)} testID={`srd-${id}-${n}`} style={s.number}>{say(n)}</Chip>)}</View>;
}
/** Reps left on a line from none to five or more. A ring is what you said, a full dot what you then did. Every value is also written out. */
function Strip({ rows }: { rows: readonly { name: string; said: number; did?: number }[] }) {
  const { color } = useLook(), both = rows.some((r) => r.did !== undefined), place = (n: number) => `${(Math.min(n, 5) / 5) * 100}%` as const;
  return (
    <View style={s.strip} testID="srd-strip">
      {rows.map((r) => (
        <View key={r.name} style={s.line} accessible accessibilityLabel={`${r.name}: ${say(r.said)} left${r.did === undefined ? '' : `, did ${say(r.did)}`}`}>
          <View style={s.lineWords}><T as="body">{r.name}</T><T as="strong" style={s.tabular}>{r.did === undefined ? `${say(r.said)} left` : `said ${say(r.said)}, did ${say(r.did)}`}</T></View>
          <View style={s.track}>
            <View style={[s.rail, { backgroundColor: color.line }]} />
            {r.did === undefined ? null : <View style={[s.dot, { left: place(r.did), backgroundColor: color.accent, borderColor: color.accent }]} />}
            <View style={[s.dot, { left: place(r.said), backgroundColor: r.did === undefined ? color.accent : r.did === r.said ? color.clear : color.paper, borderColor: r.did === r.said ? color.ink : color.accent }]} />
          </View>
        </View>
      ))}
      <View style={s.lineWords}><T as="note" c="soft">None left</T><T as="note" c="soft">Five or more</T></View>
      {both ? <T as="note" c="soft">Ring: what you said. Full dot: what you did.</T> : null}
    </View>
  );
}
const s = StyleSheet.create({
  gap: { marginTop: sp[16], gap: sp[4] }, small: { marginTop: sp[6] }, flush: { marginLeft: -sp[12] }, stop: { marginLeft: -sp[12], marginTop: sp[16] }, solid: { opacity: sp[1] }, tabular: { fontVariant: ['tabular-nums'] },
  parts: { marginTop: sp[20], marginHorizontal: -sp[8] }, part: { flexDirection: 'row', justifyContent: 'flex-start', gap: sp[14], paddingHorizontal: sp[8], borderRadius: k.small }, partWords: { flex: 1, paddingBottom: sp[20], gap: sp[2] },
  rope: { width: k.dot, alignItems: 'center', paddingTop: sp[4] }, knot: { width: k.dot, height: k.dot, borderRadius: k.dot, borderWidth: k.stroke }, thread: { flex: 1, width: k.stroke },
  stages: { flexDirection: 'row' }, stage: { flex: 1, alignItems: 'center', borderBottomWidth: k.stroke, borderRadius: sp[0] }, lines: { gap: sp[10], marginTop: sp[12], marginBottom: sp[12] },
  ask: { marginTop: sp[18], gap: sp[8] }, numbers: { flexDirection: 'row', gap: sp[6] }, number: { flex: 1, paddingHorizontal: sp[2] },
  strip: { gap: sp[14], marginVertical: sp[20] }, line: { gap: sp[4] }, lineWords: { flexDirection: 'row', justifyContent: 'space-between', gap: sp[8] }, track: { height: k.dot, marginHorizontal: k.dot / 2, justifyContent: 'center' }, rail: { height: k.stroke, marginHorizontal: -k.dot / 2, borderRadius: k.stroke },
  dot: { position: 'absolute', width: k.dot, height: k.dot, marginLeft: -k.dot / 2, borderRadius: k.dot, borderWidth: k.stroke },
});
