// 1. Standard: take it with you. Everything about connection happens before the person leaves, as with an offline map.
// In the gym nothing about it is shown, because everything the workout needs is already on the phone.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { byExercise, type Done, doneWords, LIFTS, LIGHTER, liftOf, PLAN, plural, sendAll, type LiftId, upper, writeSet } from './model';
import { Person } from './Person';
import { Btn, Ico, Later, Page, Rise, Sheet, Step, Switch, T, Tap, Undo, useAfter, useSet, useStart, type VersionProps } from './ui';

type Item = 'sets' | 'last' | 'moves' | 'swaps' | 'cues';
type Scene = 'home' | 'none' | 'train' | 'free' | 'end' | 'later' | 'evening';
type S = { scene: Scene; day: 'usual' | 'first' | 'back' | 'next'; pack: 'off' | 'coming' | 'on'; here: number; press: 'missing' | 'coming' | 'here' | 'skip'; auto: boolean; sets: readonly Done[]; other: boolean; /** What each lift was swapped for today. */ swaps: Partial<Record<LiftId, string | undefined>>; /** Writing down sets with no plan. */ own: boolean; /** The workout before this one, once it is known. */ before: readonly Done[] };
const usual: S = { scene: 'home', day: 'usual', pack: 'off', here: 0, press: 'missing', auto: false, sets: [], other: false, swaps: {}, own: false, before: [] };
const with9 = PLAN.reduce<Done[]>((all, slot) => writeSet(all, slot.id, slot.n, { did: liftOf(slot.lift).name, weight: slot.weight, reps: slot.reps }), []);
const listed = (sets: readonly Done[]) => `${byExercise(sets).map((x) => `${x.did} ${x.sets.map(doneWords).join(', ')}`).join('. ')}.`;
const STATES: Record<string, S> = {
  home: usual,
  packed: { ...usual, pack: 'on', here: 5, press: 'here', auto: true },
  train: { ...usual, scene: 'train', pack: 'on', here: 5, press: 'here', sets: with9.slice(0, 1) },
  'no-signal': { ...usual, scene: 'none' },
  'own-sets': { ...usual, scene: 'free', own: true },
  end: { ...usual, scene: 'end', pack: 'on', here: 5, press: 'here', sets: with9 },
  evening: { ...usual, scene: 'evening', pack: 'on', here: 5, press: 'here', auto: true, sets: sendAll(with9) },
  thursday: { ...usual, day: 'next', before: sendAll(with9), pack: 'on', here: 5, press: 'here', auto: true },
  'day-one': { ...usual, day: 'first', pack: 'on', here: 5, press: 'here' },
  back: { ...usual, day: 'back' },
};
const ITEMS: readonly { id: Item; title: string }[] = [
  { id: 'sets', title: 'All 9 sets' }, { id: 'last', title: 'What you lifted last time' }, { id: 'moves', title: 'How each movement looks' }, { id: 'swaps', title: 'Six swaps, if a rack is busy' }, { id: 'cues', title: 'Cues and the rest timer' },
];
const SWAPS: Record<LiftId, readonly string[]> = { 'back-squat': ['Goblet squat', 'Leg press'], 'bent-over-row': ['Seated cable row', 'One-arm dumbbell row'], 'overhead-press': ['Seated dumbbell press', 'Landmine press'] };

export function V1({ state }: VersionProps) {
  const [now, set] = useStart(STATES, state), put = (next: Partial<S>) => set((old) => ({ ...old, ...next }));
  if (now.scene === 'none') return <NoSignal now={now} put={put} />;
  if (now.scene === 'train') return <Train now={now} put={put} />;
  if (now.scene === 'free') return <Free now={now} put={put} />;
  if (now.scene === 'end') return <End now={now} put={put} />;
  if (now.scene === 'later') return <Later when="Tuesday evening" time="7:40" onOpen={() => put({ scene: 'evening', sets: sendAll(now.sets) })} />;
  if (now.scene === 'evening') return <Evening now={now} put={put} />;
  return <Home now={now} put={put} />;
}
type Part = { now: S; put: (next: Partial<S>) => void };

function Home({ now, put }: Part) {
  const { k, low } = useSet(), [open, setOpen] = useState<Item | null>(null), [gone, setGone] = useState(false), [place, setPlace] = useState(false), [gym, setGym] = useState('Elm Street gym');
  useAfter(now.pack === 'coming', 420, () => put(now.here < 5 ? { here: now.here + 1 } : { pack: 'on' }));
  useAfter(now.press === 'coming', 900, () => put({ press: 'here' }));
  const on = now.pack === 'on', first = now.day === 'first', back = now.day === 'back', then = now.day === 'next', elm = gym === 'Elm Street gym';
  const lead = first ? 'Your first workout came with the app. It works with no signal.' : back ? 'The workout on this phone is from 9 November, so its weights are old.' : elm ? 'No signal there on your last two visits.' : 'You usually have signal there.';
  const detail = (id: Item) => {
    if (id === 'sets') return <T tone="soft">{now.sets.length ? `So far: ${listed(now.sets)} The plan: ` : ''}{LIFTS.map((l) => `${l.short} 3 × ${l.reps} at ${first ? 'a weight you choose' : `${back ? LIGHTER[l.id] : l.weight} lb`}`).join('. ')}.</T>;
    if (id === 'last') return <T tone="soft">{first ? 'Each lift starts at a light example. Change it before the first set, to a weight you could lift 12 times.' : then ? `Tuesday: ${listed(now.before)}` : `${back ? '9 November' : 'Thursday'}: squat 95 lb, row 65 lb, press 45 lb.`}</T>;
    if (id === 'swaps') return <T tone="soft">{Object.values(SWAPS).flat().join(', ')}. Any other movement needs signal.</T>;
    if (id === 'cues') return <T tone="soft">Two short cues for each lift. The timer runs on the phone alone.</T>;
    return (
      <View style={st.gap}>
        <View style={[st.person, { height: low ? 170 : 210, backgroundColor: k.wash }]}><Person move="back-squat" tone={k.wash} label="A person doing a back squat" /></View>
        <T v="small" tone="soft">Playing from this phone.</T>
      </View>
    );
  };
  return (
    <Page name={`home-${now.day}-${now.pack}`} foot={
      <View style={st.gapS}>
        {now.own && now.sets.length ? <Btn label="Go on writing down sets" onPress={() => put({ scene: 'free' })} /> : now.pack === 'off' && !now.sets.length ? <Btn label={back ? 'Bring today’s up to date' : 'Take it with me'} onPress={() => { setGone(false); put({ pack: 'coming', here: 0 }); }} /> : <Btn label={now.sets.length ? `Go on at set ${now.sets.length + 1}` : 'Start workout'} disabled={now.pack === 'coming'} onPress={() => put({ scene: 'train' })} />}
        {now.pack === 'off' && !now.sets.length ? <Btn kind="link" label="Start without it" onPress={() => put({ scene: 'none', own: false })} /> : null}
      </View>}>
      <T v="small" tone="soft">{first ? 'Today, your first day' : back ? 'Tuesday, 28 December' : then ? 'Thursday' : 'Tuesday'}</T>
      <T v="title">Squat, row and press</T>
      <T tone="soft" style={st.sub}>9 sets, about 35 minutes</T>
      <View style={[st.bag, { backgroundColor: k.quiet }]}>
        <Tap label={`Where you train: ${gym}. Change`} open={place} onPress={() => setPlace(!place)} style={st.place}><T v="head" style={st.grow}>{on ? 'With you, no signal needed' : gym}</T><Ico name={place ? 'chevron-up' : 'chevron-down'} /></Tap>
        {place ? <Rise style={st.places}>{['Elm Street gym', 'Home', 'Somewhere new'].map((name) => <Tap key={name} role="radio" selected={name === gym} label={name} onPress={() => { setGym(name); setPlace(false); }} style={[st.chip, { backgroundColor: name === gym ? k.main : k.raised }]}><T v="smallStrong" tone={name === gym ? 'onMain' : 'ink'}>{name}</T></Tap>)}</Rise> : null}
        <T tone="soft">{on && !first ? (then ? 'Form took it with you at 6:00 this morning.' : `On this phone, for ${gym}.`) : lead}</T>
        {gone ? <Undo text="Taken off this phone." onUndo={() => { setGone(false); put({ pack: 'on', here: 5 }); }} /> : null}
        <View style={st.items}>
          {ITEMS.map((item, i) => {
            const title = first && item.id === 'last' ? 'Help with your first weights' : item.title, has = on || i < now.here, half = item.id === 'moves' && now.press !== 'here' && !first;
            return (
              <View key={item.id}>
                <Tap label={`${title}. ${has ? (half ? 'Two of three are on this phone' : 'On this phone') : 'Not on this phone yet'}`} open={open === item.id} onPress={() => setOpen(open === item.id ? null : item.id)} style={st.item}>
                  <View style={[st.dot, has && !half ? { backgroundColor: k.main, borderColor: k.main } : { borderColor: k.soft }]}>{has && !half ? <Ico name="check" size={14} tone="onMain" /> : null}</View>
                  <T style={st.grow} tone={has ? 'ink' : 'soft'}>{title}</T>{half && has ? <T v="small" tone="soft">2 of 3</T> : null}
                </Tap>
                {half && has && now.press !== 'skip' ? (
                  <Rise style={st.under}><T v="small" tone="soft">{now.press === 'coming' ? 'Fetching the press again' : 'The press didn’t come down. Its written cues did.'}</T>
                    {now.press === 'missing' ? <View style={st.pair}><Btn kind="link" label="Try again" onPress={() => put({ press: 'coming' })} /><Btn kind="link" label="Go without it" onPress={() => put({ press: 'skip' })} /></View> : null}
                  </Rise>) : null}
                {open === item.id ? <Rise style={st.under}>{detail(item.id)}</Rise> : null}
              </View>
            );
          })}
        </View>
        {on && !first ? (
          <Rise style={st.gapS}>
            <View style={st.auto}><T style={st.grow}>Do this by itself before every {gym} day</T><Switch on={now.auto} label={`Take workouts for ${gym} by itself`} onChange={(auto) => put({ auto })} /></View>
            <Btn kind="link" label="Take it off this phone" style={st.start} onPress={() => { setGone(true); setOpen(null); put({ pack: 'off', here: 0 }); }} />
          </Rise>) : null}
      </View>
      <T v="small" tone="soft" style={st.stay}>Asking Coach something new still needs signal.</T>
    </Page>
  );
}

function NoSignal({ now, put }: Part) {
  const { k } = useSet(), [trying, setTrying] = useState(false), [tried, setTried] = useState(false);
  useAfter(trying, 1100, () => { setTrying(false); setTried(true); });
  const go = () => put({ scene: 'train', other: true });
  return (
    <Page name="no-signal" fill={k.wash} foot={<Btn kind="link" label={trying ? 'Looking for signal' : 'Try for today’s again'} disabled={trying} onPress={() => setTrying(true)} />}>
      <T v="title">Today’s workout isn’t on this phone</T>
      <T v="lead" tone="soft" style={st.sub}>{tried ? 'Still no signal down here. You can train with what is with you.' : 'It needs signal to load, and there is none here. You can still train.'}</T>
      <View style={st.ways}>
        <Tap label="Do Thursday’s workout again" onPress={go} style={[st.way, { backgroundColor: k.raised }]}><View style={st.grow}><T v="head">Thursday’s workout</T><T tone="soft">Same three lifts, 9 sets. It is still on this phone.</T></View><Ico name="chevron-right" /></Tap>
        <Tap label="Just write down sets" onPress={() => put({ scene: 'free', own: true })} style={[st.way, { backgroundColor: k.raised }]}><View style={st.grow}><T v="head">Just write down sets</T><T tone="soft">Do what you like, with no plan. It is kept as you write it.</T></View><Ico name="chevron-right" /></Tap>
      </View>
      <Btn kind="link" label="Back to Today" onPress={() => put({ scene: 'home' })} style={st.start} />
    </Page>
  );
}

function Train({ now, put }: Part) {
  const { k, low, big } = useSet(), at = Math.min(now.sets.length, 8), plan = PLAN[at], slot = now.day === 'back' || now.day === 'first' ? { ...plan, weight: LIGHTER[plan.lift] } : plan, lift = liftOf(slot.lift), last = now.sets[now.sets.length - 1];
  const [draft, setDraft] = useState({ weight: slot.weight, reps: slot.reps, at }), [swap, setSwap] = useState(false), [since, setSince] = useState(-1);
  const name = now.swaps[slot.lift] ?? null, setName = (to: string | null) => put({ swaps: { ...now.swaps, [slot.lift]: to ?? undefined } });
  const mine = draft.at === at ? draft : { weight: slot.weight, reps: slot.reps, at };
  const log = () => { const sets = writeSet(now.sets, slot.id, slot.n, { did: name ?? lift.name, weight: mine.weight, reps: mine.reps }); put(sets.length === 9 ? { sets, scene: 'end' } : { sets }); };
  return (
    <Page name="train" fill={k.wash} head={<View style={st.bar}><Btn kind="link" icon="chevron-left" label="Today" onPress={() => put({ scene: 'home' })} style={st.flushL} /><Btn kind="link" icon="repeat" label="Swap" onPress={() => setSwap(true)} /></View>}
      foot={<View style={st.gap}><View style={st.two}><Step label="Weight" unit="lb" value={mine.weight} by={5} fill={k.raised} style={st.grow} onChange={(weight) => setDraft({ ...mine, weight })} /><Step label="Reps" unit="reps" value={mine.reps} least={1} fill={k.raised} style={st.grow} onChange={(reps) => setDraft({ ...mine, reps })} /></View><Btn label={`Log set ${slot.n}`} onPress={log} /></View>}
      over={swap ? (
        <Sheet title={`Instead of the ${lift.short.toLowerCase()}`} onClose={() => setSwap(false)}>
          <T v="small" tone="soft" style={st.sheetLine}>With you now</T>
          {SWAPS[slot.lift].map((x) => <Tap key={x} label={x} onPress={() => { setName(x); setSince(at); setSwap(false); }} style={st.line}><T v="strong" style={st.grow}>{x}</T><Ico name="chevron-right" /></Tap>)}
          <T v="small" tone="soft" style={st.sheetLine}>Other movements appear here when you have signal.</T>
          <Btn kind="plain" label={`Stay with the ${lift.short.toLowerCase()}`} onPress={() => { setName(null); setSwap(false); }} />
        </Sheet>) : null}>
      <T tone="soft">{`Set ${slot.n} of 3`}</T>
      <T v="title">{name ?? lift.name}</T>
      <T v="lead" style={st.sub}>{name ? 'Same sets and reps. Pick a weight that leaves two reps in you.' : lift.cue}</T>
      {name ? <Undo text={`Swapped from ${lift.name.toLowerCase()}.`} onUndo={since === at ? () => setName(null) : undefined} /> : null}
      {name || big ? null : <View style={st.stage}><Person move={slot.lift} tone={k.wash} label={`A person doing a ${lift.name.toLowerCase()}`} /></View>}
      {last ? <View style={[st.last, low && st.lastLow]}><Undo key={last.id} text={`${last.did}, set ${last.n} logged: ${last.weight} lb, ${last.reps} reps.`} onUndo={() => put({ sets: now.sets.slice(0, -1) })} /></View> : null}
      {now.other && !last ? <T v="small" tone="soft" style={st.sub}>Using Thursday’s workout, which is on this phone.</T> : null}
    </Page>
  );
}

/** No plan: the person names the exercise, and the set is kept exactly as written. */
function Free({ now, put }: Part) {
  const { k, text } = useSet(), last = now.sets[now.sets.length - 1] as Done | undefined, [did, setDid] = useState(last?.did ?? ''), [weight, setWeight] = useState(last?.weight ?? 0), [reps, setReps] = useState(last?.reps ?? 8), typed = did.trim();
  const name = now.sets.find((x) => x.did.toLowerCase() === typed.toLowerCase())?.did ?? upper(typed), n = now.sets.filter((x) => x.did === name).length + 1;
  return (
    <Page name="own-sets" fill={k.wash} head={<View style={st.bar}><Btn kind="link" icon="chevron-left" label="Today" onPress={() => put({ scene: 'home' })} style={st.flushL} />{last ? <Btn kind="link" label="Finish" onPress={() => put({ scene: 'end' })} /> : null}</View>}
      foot={<View style={st.gap}><View style={st.two}><Step label="Weight" unit="lb" value={weight} by={5} fill={k.raised} style={st.grow} onChange={setWeight} /><Step label="Reps" unit="reps" value={reps} least={1} fill={k.raised} style={st.grow} onChange={setReps} /></View><Btn label="Write it down" disabled={!typed} onPress={() => put({ sets: writeSet(now.sets, `tue-own-${now.sets.length + 1}`, n, { did: name, weight, reps }) })} /></View>}>
      <T v="title">Write down sets</T>
      <T v="lead" tone="soft" style={st.sub}>No plan here. Name the exercise, then its weight and reps.</T>
      <TextInput value={did} onChangeText={setDid} placeholder="Exercise" placeholderTextColor={k.soft} accessibilityLabel="Exercise" returnKeyType="done" style={[st.write, { backgroundColor: k.raised, color: k.ink, fontSize: 18 * Math.min(text, 1.6) }]} />
      {byExercise(now.sets).map((x) => <View key={x.did} style={st.set}><T v="strong">{x.did}</T><T tone="soft">{x.sets.map(doneWords).join(', ')}</T></View>)}
      {last ? <Undo key={last.id} text={`${last.did}, set ${last.n} is on this phone.`} onUndo={() => put({ sets: now.sets.slice(0, -1) })} /> : null}
    </Page>
  );
}

function End({ now, put }: Part) {
  const { k } = useSet();
  return (
    <Page name="end" fill={k.wash} foot={<Btn label="Done" onPress={() => put({ scene: 'later' })} />}>
      <View style={st.middle}><T v="number">{now.sets.length}</T><T v="title">{now.sets.length === 1 ? 'set' : 'sets'}, on this phone</T>
        <T v="lead" tone="soft" style={st.sub}>They go to your account by themselves once you’re back in signal. You don’t need to keep Form open.</T></View>
    </Page>
  );
}

function Evening({ now, put }: Part) {
  const { k } = useSet(), [open, setOpen] = useState(false);
  return (
    <Page name="evening" foot={<Btn kind="plain" label="See Thursday’s workout" onPress={() => put({ ...usual, day: 'next', before: now.sets, auto: now.auto, pack: now.auto ? 'on' : 'off', here: now.auto ? 5 : 0, press: 'here' })} />}>
      <T v="small" tone="soft">Tuesday evening</T>
      <T v="title">Tuesday is in your account</T>
      <T v="lead" tone="soft" style={st.sub}>It arrived at 7:21, when you were back in signal.</T>
      <Tap label="See the sets" open={open} onPress={() => setOpen(!open)} style={st.line}><T v="strong" style={st.grow}>{plural(now.sets.length, 'set')} in your account</T><Ico name={open ? 'chevron-up' : 'chevron-down'} /></Tap>
      {open ? <Rise>{byExercise(now.sets).map((x) => <T key={x.did} tone="soft" style={st.set}>{x.did}: {x.sets.map(doneWords).join(', ')}</T>)}</Rise> : null}
      <View style={[st.bag, { backgroundColor: k.quiet }]}>
        <T v="head">Thursday, Elm Street gym</T>
        <T tone="soft">{now.auto ? 'Form takes it with you at 6 on Thursday morning, if the phone has signal then.' : 'No signal there on your last three visits.'}</T>
        <View style={st.auto}><T style={st.grow}>Take it with me by itself</T><Switch on={now.auto} label="Take Thursday’s workout by itself" onChange={(auto) => put({ auto })} /></View>
      </View>
      <T v="small" tone="soft" style={st.stay}>{plural(3, 'workout')} logged so far.</T>
    </Page>
  );
}

const st = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 }, gap: { gap: 12 }, gapS: { gap: 4 }, sub: { marginTop: 6 }, start: { alignSelf: 'flex-start', marginLeft: -10 },
  bag: { borderRadius: 28, padding: 20, marginTop: 20, gap: 8 }, place: { flexDirection: 'row', alignItems: 'center', gap: 8 }, places: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4 }, chip: { borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center' },
  items: { marginTop: 4 }, item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 }, dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  under: { paddingLeft: 36, paddingBottom: 8, gap: 2 }, pair: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -10 }, person: { borderRadius: 20, overflow: 'hidden' }, auto: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }, stay: { marginTop: 14 },
  ways: { gap: 12, marginVertical: 24 }, way: { borderRadius: 28, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  bar: { flexDirection: 'row', justifyContent: 'space-between' }, flushL: { marginLeft: -12 }, two: { flexDirection: 'row', gap: 10 }, stage: { flex: 1, minHeight: 150, marginTop: 8, marginHorizontal: -24 }, last: { marginTop: 'auto', paddingTop: 10 }, lastLow: { paddingTop: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }, sheetLine: { paddingVertical: 8 }, middle: { flex: 1, justifyContent: 'center' }, set: { paddingVertical: 4 }, write: { minHeight: 56, borderRadius: 28, paddingHorizontal: 20, marginTop: 16, marginBottom: 8, fontFamily: 'AtkinsonNext400' },
});
