// 8. Clinical: two devices on one clock. The record of a workout is a timeline with a lane for each device and the joined
// record between them. Form joins what matches, adds what only one has, and asks about a difference. Lost signal shows
// afterwards, as a plain stretch of time on the same clock.
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { arrive, changeSet, type Clash, done, join, LIFTS, liftOf, PLAN, removeSet, type SetRecord } from './model';
import { Btn, Ico, Later, Page, Rise, Step, T, Tap, Undo, useAfter, useGlide, useSet, useStart, type VersionProps } from './ui';

type S = { scene: 'home' | 'record' | 'later'; watch: 'both' | 'late' | 'none' | 'old'; answer: number | null; picked: string; taken: boolean; old: 'ask' | 'added' | 'out'; /** Sets logged so far in a workout that is under way. */ live: number; reps: Partial<Record<string, Partial<SetRecord>>>; did: boolean };
const base: S = { scene: 'home', watch: 'both', answer: null, picked: PLAN[2].id, taken: false, old: 'ask', live: 3, reps: {}, did: false };
const STATES: Record<string, S> = {
  home: base,
  record: { ...base, scene: 'record' },
  settled: { ...base, scene: 'record', answer: 9 },
  'watch-only': { ...base, scene: 'record', answer: 9, picked: PLAN[8].id },
  'watch-late': { ...base, scene: 'record', watch: 'late', picked: PLAN[3].id },
  'day-one': { ...base, scene: 'record', watch: 'none', picked: PLAN[0].id, live: 1 },
  back: { ...base, watch: 'old' },
};
const THIRD = PLAN[2].id, LAST = PLAN[8].id;
const phone = arrive(done(8)), wrist: SetRecord[] = done(9, 9, { [THIRD]: { reps: 9 } }).map((x) => ({ ...x, device: 'watch' as const })), both = join(phone, wrist), clash: Clash = both.clashes[0];
const minute = (at: string) => { const [h, m] = at.split(':').map(Number); return (h - 6) * 60 + m - 29; };

export function V8({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next }));
  if (now.scene === 'later') return <Later when="Wednesday" time="8:05" onOpen={() => put({ scene: 'home' })} />;
  return now.scene === 'home' ? <Home now={now} put={put} /> : <Record now={now} put={put} />;
}
type Part = { now: S; put: (next: Partial<S>) => void };
function recordOf(now: S): SetRecord[] {
  if (now.watch === 'none') return done(now.live, Math.min(now.live, 2), now.reps);
  if (now.watch === 'late') return phone;
  const sets = now.answer === null ? both.sets : changeSet(both.sets, THIRD, { reps: now.answer }, true);
  return now.taken ? removeSet(sets, LAST) : sets;
}

function Home({ now, put }: Part) {
  const { k, big } = useSet(), open = now.answer === null && now.watch === 'both', old = now.watch === 'old', sets = recordOf(now).length;
  return (
    <Page name={`home-${now.watch}-${open}`} foot={now.did ? <Btn kind="plain" label="Close Form" onPress={() => put({ scene: 'later', did: false })} /> : <Btn label={old ? 'Start lighter, 6 sets' : 'Start workout'} onPress={() => put({ scene: 'record', watch: 'none', picked: PLAN[0].id, live: 1 })} />}>
      <T v="small" tone="soft">{old ? 'Tuesday, 28 December' : 'Wednesday'}</T><T v="title">{old ? 'Welcome back. Squat and row' : now.did ? 'Done for today' : 'Squat, row and press'}</T>
      <View style={st.facts}><Fact n={old ? '6' : '9'} of="sets" /><Fact n={old ? '20' : now.did ? '36' : '35'} of="minutes" /><Fact n={old ? '65' : now.did ? '7' : '95'} of={now.did ? 'on this phone' : 'lb to start'} /></View>
      {old ? (
        <View style={[st.panel, { backgroundColor: k.raised }]}>
          <T v="head">{now.old === 'ask' ? 'Your watch sent 3 sets from 9 November' : now.old === 'added' ? '9 November now has 9 sets' : '9 November stays at 6 sets'}</T>
          {now.old === 'ask' ? <><T tone="soft">It hadn’t been near this phone since. That workout has 6 sets in your account, all rows and squats. These are presses, at 45 lb.</T><View style={st.two}><Btn label="Add them" style={st.grow} onPress={() => put({ old: 'added' })} /><Btn kind="plain" label="Leave out" style={st.grow} onPress={() => put({ old: 'out' })} /></View></>
            : <Undo text={now.old === 'added' ? 'Three presses added.' : 'They stay on the watch.'} onUndo={() => put({ old: 'ask' })} />}
        </View>
      ) : (
        <Tap label={`Tuesday’s record, ${sets} sets${open ? ', one to settle' : ''}`} onPress={() => put({ scene: 'record' })} style={[st.panel, { backgroundColor: k.raised }]}>
          <View style={big ? st.gapS : st.panelTop}><T v="head" style={!big && st.grow}>Tuesday</T><View style={st.panelTop}><T v="strong" style={big && st.grow} tone={open ? 'main' : 'soft'}>{open ? '1 set to settle' : 'In your account'}</T><Ico name="chevron-right" tone={open ? 'main' : 'soft'} /></View></View>
          <Mini now={now} /><T v="small" tone="soft">{sets} sets from your phone and your watch, on one clock.</T>
        </Tap>)}
    </Page>
  );
}
function Fact({ n, of }: { n: string; of: string }) { return <View style={st.fact}><T v="value">{n}</T><T v="small" tone="soft">{of}</T></View>; }
/** The whole record at a glance: the phone's sets above, the watch's below. */
function Mini({ now }: { now: S }) {
  const { k } = useSet();
  return <View style={st.mini}>{[phone, wrist].map((lane, y) => <View key={y} style={st.miniLane}>{lane.map((x) => <View key={x.id} style={[st.miniSet, { left: `${(minute(x.at) / 42) * 100}%`, backgroundColor: x.id === THIRD && now.answer === null ? k.main : y ? k.quietDown : k.soft }]} />)}</View>)}</View>;
}

const PX = 21, WIDE = 41 * PX;
function Record({ now, put }: Part) {
  const { k, low, calm, text } = useSet(), names = { height: 26 * Math.min(text, 1.6) }, sets = recordOf(now), open = now.watch === 'both' && now.answer === null, line = useRef<ScrollView | null>(null), [rules, setRules] = useState(false), [asking, setAsking] = useState(false);
  const at = PLAN.findIndex((x) => x.id === now.picked), alone = now.watch === 'none';
  useEffect(() => { line.current?.scrollTo({ x: Math.max(0, minute(['6:32', '6:36', '6:40', '6:46', '6:50', '6:54', '7:00', '7:04', '7:08'][at]) * PX - 236), animated: !calm }); }, [at, calm]);
  useAfter(asking, 1200, () => { setAsking(false); put({ watch: 'both', picked: THIRD }); });
  const lane = low ? 50 : 58;
  return (
    <Page name={`record-${now.watch}`} head={<Btn kind="link" icon="chevron-left" label="Today" onPress={() => put({ scene: 'home', ...(alone ? { watch: 'both' as const, picked: THIRD } : null) })} style={st.start} />}
      foot={<Detail now={now} put={put} sets={sets} />}>
      <View style={st.count}><T v="number">{sets.length}</T><View style={st.grow}><T v="head">{alone ? (sets.length === 1 ? 'set so far today' : 'sets so far today') : 'sets on Tuesday'}</T><T v="small" tone="soft">{alone ? 'From this phone. A watch or tablet gets its own lane here.' : now.watch === 'late' ? 'From this phone. The watch last reported at 6:40.' : `7 the same on both, ${now.taken ? 'none' : '1'} only on the watch${open ? ', 1 to settle' : ', 1 you settled'}`}</T></View></View>
      <ScrollView ref={line} horizontal showsHorizontalScrollIndicator={false} style={st.clockOut} contentContainerStyle={st.clockIn}>
        <View style={{ width: WIDE }}>
          <View style={[st.lifts, names]}>{LIFTS.slice(0, alone ? Math.ceil(sets.length / 3) : 3).map((l, i) => <T key={l.id} v="smallStrong" most={1.6} style={[st.liftName, { left: minute(['6:32', '6:46', '7:00'][i]) * PX - 22 }]}>{l.short}, {l.weight} lb</T>)}</View>
          <View style={[st.lanes, { height: alone ? lane : lane * 3 }]}>
            {alone ? null : <View style={[st.away, { left: minute('6:41') * PX + 14, width: 28 * PX - 20, backgroundColor: k.quiet }]} />}
            {sets.map((x) => <Joined key={x.id} set={x} now={now} lane={lane} onPress={() => put({ picked: x.id })} mine={!alone && phone.some((p) => p.id === x.id)} theirs={now.watch === 'both'} solo={alone} />)}
          </View>
          <View style={[st.lifts, names]}>{['6:30', '6:40', '6:50', '7:00', '7:10'].map((x) => <T key={x} v="small" tone="soft" most={1.6} style={[st.liftName, { left: minute(x) * PX - 14 }]}>{x}</T>)}</View>
        </View>
      </ScrollView>
      <View style={st.legend}><T v="small" tone="soft">{alone ? 'Your record' : 'Top: phone. Middle: your record. Bottom: watch.'}</T>{alone ? null : <View style={st.legendOne}><View style={[st.swatch, { backgroundColor: k.quietDown }]} /><T v="small" tone="soft">no signal, 6:41 to 7:09</T></View>}</View>
      {now.watch === 'late' ? <Btn kind="plain" label={asking ? 'Asking the watch' : 'Ask the watch again'} disabled={asking} onPress={() => setAsking(true)} style={st.below} /> : null}
      {alone ? null : <Tap label="How Form joins two devices" open={rules} onPress={() => setRules(!rules)} style={st.rules}><T v="strong" tone="main">How Form joins them</T><Ico name={rules ? 'chevron-up' : 'chevron-down'} tone="main" size={20} /></Tap>}
      {rules ? <Rise style={st.gapS}><T>The same set with the same numbers counts once.</T><T>A set only one device has is added, and you can take it out.</T><T>When the numbers differ, you choose. Form never picks for you.</T></Rise> : null}
    </Page>
  );
}
/** One set as it stands on both devices. Once the two agree they are drawn as one, in the middle. */
function Joined({ set, now, lane, onPress, mine, theirs, solo }: { solo: boolean; set: SetRecord; now: S; lane: number; onPress: () => void; mine: boolean; theirs: boolean }) {
  const { k } = useSet(), asks = set.id === THIRD && theirs && now.answer === null, on = now.picked === set.id, x = minute(set.at) * PX - 24, high = lane - 10, settled = useGlide(asks ? 0 : 1, 420), other = wrist.find((w) => w.id === set.id)!;
  const own = set.id === THIRD ? 8 : set.reps, small = { width: 48, height: high, borderRadius: 14 };
  return (
    <Tap label={`${liftOf(set.lift).name}, set ${set.n}, ${asks ? 'phone says 8, watch says 9' : `${set.reps} reps`}`} selected={on} onPress={onPress} style={[st.col, { left: x, width: 48, height: solo ? lane : lane * 3 }]}>
      {mine ? <View style={[st.blockAt, small, { top: 0, backgroundColor: k.quietDown }]}><T v="small">{own}</T></View> : null}
      {theirs ? <View style={[st.blockAt, small, { top: lane * 2, backgroundColor: k.quietDown }]}><T v="small">{other.reps}</T></View> : null}
      <View style={[st.blockAt, small, { top: solo ? 0 : lane, borderWidth: 2, borderColor: k.main, backgroundColor: k.paper }]}><Animated.View style={[st.fill, { backgroundColor: k.main, opacity: settled }]} /><T v="strong" tone={asks ? 'main' : 'onMain'}>{asks ? '?' : set.reps}</T></View>
      {on ? <View style={[st.under, { top: (solo ? lane : lane * 3) - 4, backgroundColor: k.ink }]} /> : null}
    </Tap>
  );
}
function Detail({ now, put, sets }: Part & { sets: readonly SetRecord[] }) {
  const { k } = useSet(), [other, setOther] = useState<number | null>(null), set = sets.find((x) => x.id === now.picked), slot = PLAN.find((x) => x.id === now.picked)!, asks = now.picked === THIRD && now.watch === 'both' && now.answer === null;
  const title = `${liftOf(slot.lift).short}, set ${slot.n}`, next = PLAN[now.live] as (typeof PLAN)[number] | undefined;
  if (now.watch === 'none') return <Live key={now.live} now={now} put={put} slot={next} last={set} />;
  return (
    <View style={[st.detail, { backgroundColor: k.raised }]}>
      {asks ? (other === null ? <>
        <T v="head">{title}: which is right?</T>
        <View style={st.two}><Choice n={clash.mine.reps} from="Phone" how="tapped in" onPress={() => put({ answer: 8 })} /><Choice n={clash.theirs.reps} from="Watch" how="counted" onPress={() => put({ answer: 9 })} /></View>
        <Btn kind="link" label="Neither, I’ll enter it" onPress={() => setOther(8)} style={st.start} /></>
        : <><T v="head">{title}</T><Step label="Reps" unit="reps" value={other} least={1} onChange={setOther} /><View style={st.two}><Btn label={`Use ${other}`} style={st.grow} onPress={() => { put({ answer: other }); setOther(null); }} /><Btn kind="plain" label="Back" style={st.grow} onPress={() => setOther(null)} /></View></>)
        : now.picked === LAST && now.watch === 'both' ? (
          <><T v="head">{title}: only on the watch</T>{now.taken ? <Undo text="Taken out of your record." onUndo={() => put({ taken: false })} /> : <><T tone="soft">8 reps at 7:08. You may have forgotten to tap it in, so Form added it.</T><Btn kind="link" label="I didn’t do this one" onPress={() => put({ taken: true })} style={st.start} /></>}</>)
          : <><T v="head">{set ? `${title}: ${set.reps} reps at ${set.weight} lb` : title}</T>
            {now.picked === THIRD && now.answer !== null && now.watch === 'both' ? <Undo text={`You settled this at ${now.answer}. It’s in your account.`} onUndo={() => put({ answer: null })} /> : <T tone="soft">{now.watch === 'both' ? 'Both devices agree, so it counts once.' : now.watch === 'late' ? 'From this phone, and in your account. If the watch reports later, its sets are joined here.' : 'From this phone, and in your account.'}</T>}
            {now.picked === THIRD && now.answer !== null ? <Btn kind="plain" label="Done" onPress={() => put({ scene: 'later' })} /> : null}</>}
    </View>
  );
}
function Live({ now, put, slot, last }: Part & { slot?: (typeof PLAN)[number]; last?: SetRecord }) {
  const { k } = useSet(), [reps, setReps] = useState(slot?.reps ?? 8);
  if (!slot) return <View style={[st.detail, { backgroundColor: k.raised }]}><T v="head">All nine are on your record</T><T tone="soft">Seven are on this phone until there is signal.</T><Btn label="Finish" onPress={() => put({ scene: 'home', watch: 'both', picked: THIRD, did: true })} /></View>;
  return (
    <View style={[st.detail, { backgroundColor: k.raised }]}>
      <View style={st.panelTop}><T v="head" style={st.grow}>{liftOf(slot.lift).short}, set {slot.n}, {slot.weight} lb</T>{last && now.live > 1 ? <Btn kind="link" icon="undo-2" label="Undo" onPress={() => put({ live: now.live - 1, picked: PLAN[now.live - 2].id })} /> : null}</View>
      <Step label="Reps" unit="reps" value={reps} least={1} onChange={setReps} /><Btn label="Log set" onPress={() => put({ live: now.live + 1, picked: slot.id, reps: { ...now.reps, [slot.id]: { reps } } })} />
    </View>
  );
}
function Choice({ n, from, how, onPress }: { n: number; from: string; how: string; onPress: () => void }) {
  const { k, big } = useSet();
  return <Tap label={`Use ${n}, from the ${from.toLowerCase()}, ${how}`} onPress={onPress} style={[st.choice, { backgroundColor: k.tint }]} down={{ backgroundColor: k.quietDown }}><T v="value">{n}</T><View style={st.grow}><T v="strong">{from}</T>{big ? null : <T v="small" tone="soft">{how}</T>}</View></Tap>;
}

const st = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, grow: { flex: 1, minWidth: 0 }, gapS: { gap: 6 }, start: { alignSelf: 'flex-start', marginLeft: -10 }, two: { flexDirection: 'row', gap: 10 }, below: { marginTop: 12 },
  facts: { flexDirection: 'row', gap: 28, marginTop: 14, marginBottom: 22, flexWrap: 'wrap' }, fact: {}, panel: { borderRadius: 24, padding: 18, gap: 12 }, panelTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mini: { gap: 5, paddingVertical: 4 }, miniLane: { height: 16 }, miniSet: { position: 'absolute', width: '7%', height: 16, borderRadius: 6 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 14 }, clockOut: { marginHorizontal: -24, marginTop: 14, flexGrow: 0 }, clockIn: { paddingHorizontal: 24 }, lifts: { height: 26 }, liftName: { position: 'absolute', top: 0 },
  lanes: { marginVertical: 4 }, away: { position: 'absolute', top: -2, bottom: -2, borderRadius: 18 }, col: { position: 'absolute', top: 0 }, blockAt: { position: 'absolute', left: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, under: { position: 'absolute', left: 14, width: 20, height: 4, borderRadius: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2 }, legendOne: { flexDirection: 'row', alignItems: 'center', gap: 6 }, swatch: { width: 14, height: 14, borderRadius: 5 }, rules: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detail: { borderRadius: 24, padding: 18, gap: 10, minHeight: 156, justifyContent: 'center', marginHorizontal: -8 }, choice: { flex: 1, minHeight: 72, borderRadius: 20, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
