// 5. Refined: a bookmark at your last set. However Form was closed (a dead battery, another device, seven weeks away), it
// opens on the last set you did, with one way on. Connection is one quiet line on that page.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { changeSet, done, inWords, liftOf, LIGHTER, logSet, PLAN, removeSet, type SetRecord, upper } from './model';
import { Btn, Ico, Later, Page, Rise, Step, T, Undo, useSet, useStart, type VersionProps } from './ui';

type Scene = 'died' | 'place' | 'set' | 'later' | 'ahead' | 'end' | 'weeks' | 'first';
type S = { scene: Scene; sets: readonly SetRecord[]; /** Where the phone is opened next. */ next: Scene; ahead: boolean; undo: { text: string; sets: readonly SetRecord[]; scene: Scene } | null; light: boolean; /** Where "Not now" goes when nothing is logged yet. */ from: Scene };
const base: S = { scene: 'died', sets: done(5, 2), next: 'ahead', ahead: true, undo: null, light: false, from: 'first' };
const STATES: Record<string, S> = {
  closed: base,
  place: { ...base, scene: 'place', sets: done(6, 2) },
  set: { ...base, scene: 'set', sets: done(6, 2) },
  tablet: { ...base, scene: 'ahead', sets: done(6, 2) },
  end: { ...base, scene: 'end', sets: done(9, 2) },
  back: { ...base, scene: 'weeks', sets: done(9) },
  'day-one': { ...base, scene: 'first', sets: [], ahead: false },
};
const nth = ['first', 'second', 'third'];
const placeOf = (set: SetRecord) => `${nth[set.n - 1]} ${liftOf(set.lift).short.toLowerCase()}`;

export function V5({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, undo: null, ...next }));
  const last = now.sets[now.sets.length - 1], next = PLAN[now.sets.length];
  if (now.scene === 'later') return <Later when={now.next === 'weeks' ? 'Seven weeks later' : 'A few minutes later'} time={now.next === 'weeks' ? '6:15' : '7:02'} onOpen={() => put({ scene: now.next, ahead: false })} />;
  if (now.scene === 'died') return <Died now={now} put={put} />;
  if (now.scene === 'set') return <OneSet key={next.id} now={now} put={put} />;
  if (now.scene === 'ahead') return <Ahead now={now} put={put} />;
  if (now.scene === 'end') return (
    <Page name="end" foot={<Btn label="Close Form" onPress={() => put({ scene: 'later', next: 'weeks' })} />}>
      <View style={st.middle}><T v="title">The end of Tuesday</T><T v="lead" style={st.para}>{`${upper(inWords(now.sets.length))} sets. ${now.sets.some((x) => x.where === 'phone') ? 'They are on this phone, and go to your account when there is signal.' : 'They are in your account.'}`}</T><T tone="soft">Your place is kept either way.</T></View>
    </Page>);
  if (now.scene === 'weeks') return (
    <Page name="weeks" foot={<View style={st.gap}><Btn label="Begin a little lighter" onPress={() => put({ scene: 'set', sets: [], light: true, ahead: false, from: 'weeks' })} /><Btn kind="plain" label="Use the same weights" onPress={() => put({ scene: 'set', sets: [], light: false, ahead: false, from: 'weeks' })} /></View>}>
      <T tone="soft">You were here on 9 November</T><T v="title" style={st.sub}>The {last ? `${placeOf(last)}, ${last.weight} pounds, ${last.reps} times` : 'third press, 45 pounds, 8 times'}</T>
      <T v="lead" style={st.para}>That is seven weeks ago. Everything before it is kept. Lighter today would be squat 65, row 45 and press 35.</T></Page>);
  if (now.scene === 'first') return (
    <Page name="first" foot={<Btn label="Begin with a squat" onPress={() => put({ scene: 'set', light: true })} />}>
      <View style={st.middle}><T tone="soft">Your first day</T><T v="title" style={st.sub}>There is no page before this one</T><T v="lead" style={st.para}>After your first set, Form always opens where you stopped. You can put the phone down at any moment.</T></View></Page>);
  return <Place now={now} put={put} />;
}
type Part = { now: S; put: (next: Partial<S>) => void };
const kept = (set: SetRecord) => (set.device === 'tablet' ? 'from your tablet' : set.where === 'account' ? 'in your account' : 'on this phone');

function Died({ now, put }: Part) {
  const { k } = useSet(), slot = PLAN[now.sets.length], lift = liftOf(slot.lift), [other, setOther] = useState(false), [reps, setReps] = useState(slot.reps - 2);
  const yes = (n: number) => put({ scene: 'place', sets: logSet(now.sets, slot, { weight: slot.weight, reps: n }, false), undo: { text: `The third row is logged, ${n} times.`, sets: now.sets, scene: 'died' } });
  return (
    <Page name="closed" foot={other ? <View style={st.gap}><Step label="Reps" unit="reps" value={reps} least={1} onChange={setReps} /><Btn label={`Log ${reps}`} onPress={() => yes(reps)} /><Btn kind="link" label="Back" onPress={() => setOther(false)} /></View>
      : <View style={st.gap}><Btn label={`Yes, ${slot.reps} times`} onPress={() => yes(slot.reps)} /><Btn kind="plain" label="Yes, but not 10" onPress={() => setOther(true)} /><Btn kind="link" label="No, not yet" onPress={() => put({ scene: 'place' })} /></View>}>
      <T tone="soft">Tuesday, 6:58</T>
      <T v="title" style={st.sub}>Did you do the third row?</T>
      <T v="lead" style={st.para}>Form closed while that set was open: {lift.name.toLowerCase()}, {slot.weight} pounds.</T>
      <View style={[st.quietBox, { backgroundColor: k.quiet }]}><T v="strong">Your last logged set is safe</T><T tone="soft">The second row, 10 times at 6:50. It is on this phone.</T></View>
    </Page>
  );
}

/** Every set done so far is a page. They turn sideways, and it opens on the last one. */
function Place({ now, put }: Part) {
  const { k, low } = useSet(), window = useWindowDimensions(), wide = Math.min(window.width, 440) - 84, line = useRef<ScrollView | null>(null), last = now.sets[now.sets.length - 1], next = PLAN[now.sets.length] as (typeof PLAN)[number] | undefined;
  const [fix, setFix] = useState(false), here = now.sets.length - 1;
  if (!last) return <Page name="place" foot={<Btn label="Go on" onPress={() => put({ scene: 'set' })} />}><T v="title">Nothing before this</T><T v="lead" style={st.para}>Your place is the first squat.</T></Page>;
  const go = () => put(next ? { scene: 'set' } : { scene: 'end' });
  return (
    <Page name={`place-${now.sets.length}`} foot={fix ? null : <View style={st.gapS}><Btn label={next ? `Go on to the ${nth[next.n - 1]} ${liftOf(next.lift).short.toLowerCase()}` : 'Finish Tuesday'} onPress={go} /><View style={st.pair}><Btn kind="link" label="Put the phone down" onPress={() => put({ scene: 'later', next: now.ahead && now.sets.length < 8 ? 'ahead' : 'place' })} /><Btn kind="link" label="Stop here today" onPress={() => put({ scene: 'end' })} /></View></View>}>
      <T tone="soft">Set {inWords(now.sets.length)} of nine</T>
      <T v="title" style={st.sub}>You were here</T>
      <ScrollView ref={line} horizontal showsHorizontalScrollIndicator={false} snapToInterval={wide + 12} decelerationRate="fast" style={st.pagesOut} contentContainerStyle={st.pages} onContentSizeChange={() => line.current?.scrollTo({ x: here * (wide + 12), animated: false })}>
        {now.sets.map((x, i) => (
          <View key={x.id} style={[st.leaf, low && st.leafLow, { width: wide, backgroundColor: i === here ? k.raised : k.tint, borderColor: i === here ? k.main : 'transparent' }]}>
            <T v="head">{upper(placeOf(x))}</T><View><T v="number">{x.reps}</T><T v="lead" tone="soft">times at {x.weight} pounds</T></View><T v="small" tone="soft">{x.at}, {kept(x)}</T>
          </View>))}
      </ScrollView>
      {now.undo ? <Undo text={now.undo.text} onUndo={() => put({ sets: now.undo!.sets, scene: now.undo!.scene })} />
        : fix ? (
          <Rise style={st.gap}><Step label="Reps" unit="reps" value={last.reps} least={1} onChange={(reps) => put({ sets: changeSet(now.sets, last.id, { reps }, false) })} /><View style={st.pair}><Btn kind="plain" label="That’s right now" onPress={() => setFix(false)} /><Btn kind="link" label="I didn’t do it" onPress={() => { setFix(false); put({ sets: removeSet(now.sets, last.id), undo: { text: `The ${placeOf(last)} is taken out.`, sets: now.sets, scene: 'place' } }); }} /></View></Rise>)
          : <View><T tone="soft">No signal since 6:40. Your place doesn’t need it.</T><Btn kind="link" label="That isn’t right" onPress={() => setFix(true)} style={st.start} /></View>}
    </Page>
  );
}

function OneSet({ now, put }: Part) {
  const { k } = useSet(), slot = PLAN[now.sets.length], lift = liftOf(slot.lift), from = now.light ? LIGHTER[slot.lift] : slot.weight, [weight, setWeight] = useState(from), [reps, setReps] = useState(slot.reps);
  return (
    <Page name="set" foot={<View style={st.gap}><View style={st.two}><Step label="Weight" unit="pounds" value={weight} by={5} onChange={setWeight} style={st.grow} /><Step label="Reps" unit="times" value={reps} least={1} onChange={setReps} style={st.grow} /></View><Btn label="Log this set" onPress={() => put({ scene: 'place', sets: logSet(now.sets, slot, { weight, reps }, false) })} /></View>}>
      <Btn kind="link" icon="bookmark" label={now.sets.length ? 'Back to your place' : 'Not now'} onPress={() => put({ scene: now.sets.length ? 'place' : now.from })} style={st.start} />
      <T v="title" style={st.sub}>{upper(nth[slot.n - 1])} {lift.name.toLowerCase()}</T>
      <T v="lead" style={st.para}>{lift.cue}</T>
      <View style={st.edges} accessible accessibilityLabel={`${now.sets.length} of nine sets done`}>
        {PLAN.map((p, i) => { const x = now.sets[i], on = i === now.sets.length; return (
          <View key={p.id} style={[st.edge, i % 3 === 0 && i > 0 && st.edgeNew, { backgroundColor: x ? k.quiet : on ? k.raised : 'transparent', borderColor: on ? k.main : x ? 'transparent' : k.line }, on && st.edgeOn]}>{on ? <Ico name="bookmark" size={18} tone="main" /> : x ? <T v="smallStrong" most={1.1}>{x.reps}</T> : null}</View>); })}
      </View>
      <T v="small" tone="soft">{now.sets.length ? `${upper(inWords(now.sets.length))} done, ${inWords(9 - now.sets.length)} to go.` : 'Nine pages, all blank.'}</T>
    </Page>
  );
}

function Ahead({ now, put }: Part) {
  const { k } = useSet(), last = now.sets[now.sets.length - 1], slot = PLAN[now.sets.length], theirs = logSet(now.sets, slot, slot, true, 'tablet');
  return (
    <Page name="tablet" foot={<View style={st.gap}><Btn label="Go to the tablet’s place" onPress={() => put({ scene: 'place', sets: theirs, ahead: false, undo: { text: 'You are at the tablet’s place. Its set is added.', sets: now.sets, scene: 'ahead' } })} /><Btn kind="plain" label="Stay at this phone’s place" onPress={() => put({ scene: 'place', ahead: false })} /></View>}>
      <T v="title">Your tablet is one set further on</T>
      <T v="lead" style={st.para}>Nothing is lost either way. The two are joined, and a set that is on both counts once.</T>
      <View style={st.places}>
        <View style={[st.spot, { backgroundColor: k.tint }]}><T tone="soft">This phone, {last.at}</T><T v="head">{upper(placeOf(last))}</T><T>{last.reps} times at {last.weight} pounds</T></View>
        <View style={[st.spot, st.spotOn, { backgroundColor: k.raised, borderColor: k.main }]}><T tone="soft">Tablet, 7:00</T><T v="head">{upper(nth[slot.n - 1])} {liftOf(slot.lift).short.toLowerCase()}</T><T>{slot.reps} times at {slot.weight} pounds</T></View>
      </View>
    </Page>
  );
}

const st = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 }, gap: { gap: 12 }, gapS: { gap: 6 }, sub: { marginTop: 4 }, para: { marginTop: 14, marginBottom: 10 }, middle: { flex: 1, justifyContent: 'center' }, start: { alignSelf: 'flex-start', marginLeft: -10 }, two: { flexDirection: 'row', gap: 10 }, pair: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  quietBox: { borderRadius: 24, padding: 20, marginTop: 14, gap: 4 },
  pagesOut: { marginHorizontal: -24, marginTop: 18, marginBottom: 12, flexGrow: 0 }, pages: { paddingLeft: 24, paddingRight: 48, gap: 12 }, leaf: { minHeight: 270, borderRadius: 28, borderWidth: 1.5, padding: 24, justifyContent: 'space-between', gap: 10 }, leafLow: { minHeight: 200, padding: 18 },
  edges: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 18, marginBottom: 10, height: 104 }, edge: { flex: 1, height: 76, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' }, edgeNew: { marginLeft: 8 }, edgeOn: { height: 104 },
  places: { marginTop: 14, gap: 12 }, spot: { borderRadius: 24, padding: 20, marginRight: 36, gap: 2 }, spotOn: { marginRight: 0, marginLeft: 36, borderWidth: 1.5 },
});
