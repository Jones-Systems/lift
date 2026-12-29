// 6. Refined: read back at the end. Nothing about connection or devices is said while someone trains. After the last set Form
// reads the workout back in plain sentences, asks the few things that aren't clear, one at a time, and is done.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { arrive, changeSet, done, inWords, LIFTS, liftOf, LIGHTER, logSet, PLAN, type SetRecord, upper } from './model';
import { Btn, Ico, Later, Page, Rise, Step, T, Tap, Undo, useAfter, useSet, useStart, type VersionProps } from './ui';

type Scene = 'train' | 'read' | 'signed' | 'later' | 'evening' | 'back';
type Asked = 'watch' | 'gap';
type S = { scene: Scene; day: 'usual' | 'first'; sets: readonly SetRecord[]; asks: readonly Asked[]; undo: { text: string; sets: readonly SetRecord[]; asks: readonly Asked[] } | null; lateStill: boolean; again: boolean; light: boolean };
const base: S = { scene: 'train', day: 'usual', sets: done(7, 2), asks: ['watch'], undo: null, lateStill: false, again: false, light: false };
const STATES: Record<string, S> = {
  train: base,
  'read-back': { ...base, scene: 'read', sets: done(8, 2), asks: ['watch', 'gap'] },
  agreed: { ...base, scene: 'read', sets: done(9, 2), asks: [] },
  signed: { ...base, scene: 'signed', sets: done(9, 2), asks: [] },
  evening: { ...base, scene: 'evening', sets: done(9), asks: [] },
  'still-waiting': { ...base, scene: 'evening', sets: done(9, 2), asks: [], lateStill: true },
  'day-one': { ...base, scene: 'read', day: 'first', sets: done(1, 0), asks: [] },
  back: { ...base, scene: 'back', sets: done(9), asks: [] },
};
const THIRD = PLAN[2].id, nth = ['first', 'second', 'third'];

export function V6({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, undo: null, ...next }));
  if (now.scene === 'train') return <Train key={now.sets.length} now={now} put={put} />;
  if (now.scene === 'read') return <ReadBack now={now} put={put} />;
  if (now.scene === 'signed') return <Signed now={now} put={put} />;
  if (now.scene === 'later') return <Later when="Tuesday evening" time="8:10" onOpen={() => put({ scene: 'evening', sets: arrive(now.sets) })} />;
  if (now.scene === 'back') return <Back put={put} />;
  return <Evening now={now} put={put} />;
}
type Part = { now: S; put: (next: Partial<S>) => void };

/** A set done at another weight than the first says so. */
const timesOf = (x: SetRecord, mine: readonly SetRecord[]) => (x.weight === mine[0].weight ? String(x.reps) : `${x.reps} at ${x.weight}`);
/** 8, 8 and 8 */
const listed = (reps: readonly string[]) => (reps.length < 2 ? reps.join('') : `${reps.slice(0, -1).join(', ')} and ${reps[reps.length - 1]}`);
function Train({ now, put }: Part) {
  const { k } = useSet(), at = Math.min(now.sets.length, 8), slot = PLAN[at], lift = liftOf(slot.lift), [weight, setWeight] = useState(now.light ? LIGHTER[slot.lift] : slot.weight), [reps, setReps] = useState(slot.reps), left = 9 - now.sets.length;
  const finish = (sets: readonly SetRecord[]) => put({ scene: 'read', sets, asks: now.light || sets.length < 3 ? [] : sets.length === 8 ? ['watch', 'gap'] : ['watch'] });
  return (
    <Page name={`train-${at}`} foot={<View style={st.gap}><View style={st.two}><Step label="Weight" unit="pounds" value={weight} by={5} onChange={setWeight} style={st.grow} /><Step label="Reps" unit="times" value={reps} least={1} onChange={setReps} style={st.grow} /></View>
      <Btn label="Log this set" onPress={() => { const sets = logSet(now.sets, slot, { weight, reps }, false); if (sets.length === 9) finish(sets); else put({ sets }); }} /><Btn kind="link" label={now.sets.length ? 'Finish here' : 'Not now'} onPress={() => (now.sets.length ? finish(now.sets) : put({ scene: 'back' }))} /></View>}>
      <T tone="soft">{left === 1 ? 'The last set today' : `${upper(inWords(left))} sets left`}</T>
      <T v="title" style={st.sub}>{lift.name}, the {nth[slot.n - 1]} of three</T>
      <T v="lead" style={st.para}>{lift.cue}</T>
      {now.sets.length ? (
        <View style={[st.soFar, { borderColor: k.line }]}><T v="small" tone="soft">Written down so far</T>
          {LIFTS.map((l) => { const mine = now.sets.filter((x) => x.lift === l.id); return mine.length ? <T key={l.id} v="lead">{l.short}, {mine[0].weight} pounds: {listed(mine.map((x) => timesOf(x, mine)))}{mine.length === 3 ? '.' : ' …'}</T> : null; })}
        </View>) : null}
    </Page>
  );
}

function ReadBack({ now, put }: Part) {
  const { k } = useSet(), [open, setOpen] = useState<string | null>(null), first = now.day === 'first', ask = now.asks[0], one = now.sets.find((x) => x.id === open), total = now.asks.length, asked = ask === 'gap' ? 8 : 2;
  const answer = (text: string, sets: readonly SetRecord[] = now.sets) => put({ sets, asks: now.asks.slice(1), undo: { text, sets: now.sets, asks: now.asks } });
  const foot = ask ? (
    <Rise key={ask} style={[st.ask, { backgroundColor: k.quiet }]}>
      <T v="small" tone="soft">{total === 2 ? 'Two things aren’t clear. The first:' : now.undo ? 'And the last one:' : 'One thing isn’t clear:'}</T>
      <T v="head">{ask === 'watch' ? 'Was the third squat 8 or 9?' : 'Did you do a third press?'}</T>
      <T>{ask === 'watch' ? 'You logged 8. Your watch counted 9.' : 'The plan had one. There isn’t one here.'}</T>
      <View style={st.two}>{ask === 'watch' ? <><Btn label="8" say="It was 8" style={st.grow} onPress={() => answer('The third squat stays at 8.')} /><Btn kind="raised" label="9" say="It was 9" style={st.grow} onPress={() => answer('The third squat is now 9.', changeSet(now.sets, THIRD, { reps: 9 }, false))} /></>
        : <><Btn label="I did it" style={st.grow} onPress={() => answer('Added, 8 times at 45 pounds.', logSet(now.sets, PLAN[8], PLAN[8], false))} /><Btn kind="raised" label="I stopped" style={st.grow} onPress={() => answer('Two presses, then.')} /></>}</View>
    </Rise>
  ) : <View style={st.gapS}><Btn label="That’s right" onPress={() => put({ scene: now.again ? 'evening' : 'signed' })} /><T v="small" tone="soft" center>{now.again ? 'You can change this until midnight.' : 'Then you can put the phone away.'}</T></View>;
  return (
    <Page name={`read-${total}`} foot={foot}>
      <T tone="soft">{first ? 'Your first workout' : 'Tuesday, 6:32 to 7:08'}</T>
      <T v="title" style={st.sub}>Read back to you</T>
      <View style={st.prose}>
        {LIFTS.filter((l) => now.sets.some((x) => x.lift === l.id)).map((l) => {
          const mine = now.sets.filter((x) => x.lift === l.id);
          return (
            <View key={l.id}>
              <View style={st.sentence}><T v="lead" style={st.about}>{l.short}, {first ? 'no weight' : `${mine[0].weight} pounds`}:</T>
                {mine.map((x) => <Tap key={x.id} label={`${nth[x.n - 1]} set, ${x.reps} times at ${x.weight} pounds. Change`} selected={open === x.id} onPress={() => setOpen(open === x.id ? null : x.id)} style={[st.word, { backgroundColor: open === x.id ? k.main : ask && x.id === PLAN[asked].id ? k.quietDown : k.tint }]}><T v="lead" tone={open === x.id ? 'onMain' : 'ink'}>{timesOf(x, mine)}</T></Tap>)}
                {l.id === 'overhead-press' && ask === 'gap' ? <View style={[st.word, st.gapWord, { borderColor: k.soft }]}><T v="lead" tone="soft">?</T></View> : null}
              </View>
              {one && one.lift === l.id ? <Rise style={st.fix}><Step label={`Times, ${nth[one.n - 1]} set`} unit={`times, ${nth[one.n - 1]} set`} value={one.reps} least={1} onChange={(reps) => put({ sets: changeSet(now.sets, one.id, { reps }, false) })} /></Rise> : null}
            </View>);
        })}
      </View>
      {now.undo ? <Undo text={now.undo.text} onUndo={() => put({ sets: now.undo!.sets, asks: now.undo!.asks })} /> : <T v="small" tone="soft">{first ? 'One set is the whole record, and it’s enough to begin from. ' : ''}Tap any number to change it.</T>}
    </Page>
  );
}

function Signed({ now, put }: Part) {
  const { k } = useSet();
  return (
    <Page name="signed" fill={k.wash} foot={<View style={st.gapS}><Btn label="Done" onPress={() => put({ scene: 'later' })} /><Btn kind="link" label="Go back to it" onPress={() => put({ scene: 'read' })} /></View>}>
      <View style={st.middle}><T v="title">You can put the phone away</T><T v="lead" style={st.para}>{upper(inWords(now.sets.length))} {now.sets.length === 1 ? 'set is' : 'sets are'} on this phone. When there is signal, Form takes {now.sets.length === 1 ? 'it' : 'them'} to your account by itself and leaves a line on Today.</T></View>
    </Page>
  );
}

function Evening({ now, put }: Part) {
  const { k } = useSet(), late = now.lateStill, [trying, setTrying] = useState(false), [tried, setTried] = useState(false);
  useAfter(trying, 1000, () => { setTrying(false); if (tried) put({ lateStill: false, sets: arrive(now.sets) }); else setTried(true); });
  return (
    <Page name="evening" foot={<Btn kind="plain" label="Read it back again" onPress={() => put({ scene: 'read', again: true })} />}>
      <T tone="soft">Tuesday evening</T>
      <T v="title" style={st.sub}>{late ? 'Tuesday is still on this phone' : 'Tuesday is in your account'}</T>
      <T v="lead" style={st.para}>{late ? (tried ? 'Still no way through. Form keeps trying tonight. The only thing to do is keep this phone.' : 'There has been no signal since 6:40. It isn’t lost, and it goes by itself.') : `All ${inWords(now.sets.length)} sets arrived at 7:31.`}</T>
      {late ? <Btn kind="link" label={trying ? 'Trying' : 'Try now'} disabled={trying} onPress={() => setTrying(true)} style={st.start} /> : null}
      <View style={[st.next, { backgroundColor: k.quiet }]}><T v="head">Thursday</T><T>Lunge, pull and press, about 30 minutes. Squats stay at 95 pounds next Tuesday.</T></View>
    </Page>
  );
}
function Back({ put }: Pick<Part, 'put'>) {
  const { k } = useSet(), [open, setOpen] = useState(false);
  const start = (light: boolean) => put({ scene: 'train', sets: [], light, again: false });
  return (
    <Page name="back" foot={<View style={st.gap}><Btn label="Lighter today" onPress={() => start(true)} /><Btn kind="plain" label="The same as then" onPress={() => start(false)} /></View>}>
      <T tone="soft">Tuesday, 28 December</T>
      <T v="title" style={st.sub}>Last time, read back</T>
      <T v="lead" style={st.para}>On 9 November you did squats at 95 pounds, rows at 65 and presses at 45, three sets each.</T>
      <T v="lead">Does that still sound right for today?</T>
      <Tap label="What lighter means" open={open} onPress={() => setOpen(!open)} style={st.more}><T v="strong" tone="main">What lighter means</T><Ico name={open ? 'chevron-up' : 'chevron-down'} tone="main" /></Tap>
      {open ? <Rise style={[st.next, { backgroundColor: k.quiet }]}><T>Squats at 65, rows at 45, presses at 35. You can go up during the workout, or finish early.</T></Rise> : null}
    </Page>
  );
}

const st = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 }, gap: { gap: 12 }, gapS: { gap: 6 }, sub: { marginTop: 4 }, para: { marginTop: 14, marginBottom: 12 }, middle: { flex: 1, justifyContent: 'center' }, start: { alignSelf: 'flex-start', marginLeft: -10 }, two: { flexDirection: 'row', gap: 10 },
  ask: { borderRadius: 28, padding: 20, gap: 8, marginHorizontal: -8 }, prose: { marginTop: 18, marginBottom: 10, gap: 14 }, sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }, about: { minWidth: 158 }, soFar: { borderTopWidth: 1, marginTop: 14, paddingTop: 16, gap: 4 }, word: { minWidth: 46, minHeight: 44, borderRadius: 22, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' }, gapWord: { borderWidth: 1.5 }, fix: { marginTop: 10 },
  next: { borderRadius: 24, padding: 20, gap: 4, marginTop: 10 }, more: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
});
