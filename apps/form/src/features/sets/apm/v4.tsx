// 4. Where will your phone be? The person answers something about their own training, never about permissions. Each place sets
// the workout up differently, and only a place that needs the iPhone's say-so leads to its question. Every place also works after a no.
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { B, Back, Btn, Go, I, inside, melt, Page, PIC, Pill, Rise, Said, T, Tap, Word, type Pic } from './kit';
import { ABOUT, found, KINDS, NOTHING_BACK, repsWord, SQUAT, statusOf, WORKOUT, works, type Kind } from './model';
import { CameraView, Chips, Credit, Moves, Say, SetFoot, TapCount, TodayHead, useLead, useSet } from './parts';
import { useScreen, useX } from './store';
import { plain } from './system';
import { MOVE } from './tokens';

type Place = 'hand' | 'floor' | 'pocket' | 'bag';
type Spot = { id: Place; name: string; short: string; needs: Kind | null; what: string; need: string; without: string; shows: [large: string, small: string]; /** The same, after a no. */ hand?: [large: string, small: string] };
const SPOTS: readonly Spot[] = [
  { id: 'hand', name: 'In my hand', short: 'in your hand', needs: null, what: 'The whole screen counts your taps, and the numbers sit under your thumb.', need: 'Needs nothing from your iPhone.', without: '', shows: ['+1', 'for every tap'] },
  { id: 'floor', name: 'On the floor, facing me', short: 'on the floor', needs: 'camera', what: 'Form counts your reps while you lift, in numbers you can read from the mat.', need: 'Uses the camera. The counting happens on this phone.', without: 'Works without the camera too: one big number, and a tap anywhere counts.', shows: ['7', 'reps, large enough to read from the mat'], hand: ['7', 'one tap anywhere for each rep'] },
  { id: 'pocket', name: 'In my pocket', short: 'in your pocket', needs: 'mic', what: 'You hear the cues, and say your numbers when the set is done.', need: 'Uses the microphone, only after you press Speak. Hearing cues needs nothing.', without: 'You still hear the cues. Type the numbers at the end of the set.', shows: ['“Ten at forty”', 'and the set is filled in'], hand: ['10 at 40', 'typed when the set is done'] },
  { id: 'bag', name: 'In my bag', short: 'in your bag', needs: 'health', what: 'Train without a screen. Afterwards the plan is filled in and you correct what was different.', need: 'Can check Apple Health for a workout your watch recorded.', without: 'Fill it in from memory. It takes a few taps.', shows: ['3 × 10', 'at 40 kg, filled in for you'] },
];

export default function V4() {
  const { s, go, opening, tight, calm, top, bottom, scale } = useX(), inSet = ['ask', 'yes', 'no', 'settings', 'back'].includes(opening);
  const [at, setAt] = useState<'today' | 'where' | 'set' | 'between' | 'see'>(inSet ? 'set' : opening === 'some' ? 'set' : opening === 'see' ? 'see' : 'today'), [place, setPlace] = useState<Place | null>(inSet ? 'floor' : opening === 'some' ? 'bag' : opening === 'later' ? 'hand' : null), [seenFeet, setFeet] = useState(opening !== 'yes'), [heard, setHeard] = useState(''), [near, setNear] = useState<'near' | 'away' | null>(null), [day, setDay] = useState<0 | 1>(opening === 'later' ? 1 : 0), x = useSet();
  const lead = useLead();
  useScreen(`${at}-${place}-${x.phase}-${day}-${lead.open}`);
  const spot = SPOTS.find((p) => p.id === place) ?? SPOTS[0], st = spot.needs ? statusOf(s, spot.needs, spot.needs === 'health' ? ['workouts'] : undefined) : 'on';
  const start = (p: Spot) => { setPlace(p.id); setAt('set'); setHeard(''); setFeet(p.id !== 'floor'); if (p.needs) go({ type: 'ask', kind: p.needs, types: ['workouts'] }); };

  if (at === 'see') return <Page id="see" head={<Back label="Today" onPress={() => setAt('today')} />}>
    <T s={34} f="title" head>What Form can see</T><T s={17} c="soft" mt={6} mb={14}>It depends on where you put your phone.</T>
    {KINDS.map((k) => { const v = statusOf(s, k, ['workouts', 'sleep']), p = SPOTS.find((y) => y.needs === k); return <B key={k} row mid g={12} minH={76}><I n={PIC[k]} c={v === 'on' ? 'main' : 'soft'} /><View style={{ flex: 1 }}><T s={17} f="strong">{ABOUT[k].name}</T><T s={16} c="soft">{`${p ? `When it’s ${p.short}` : 'Between workouts'}. ${plain(v)}.`}</T></View>{v === 'on' ? <Btn small kind="line" id={`stop-${k}`} label="Stop" onPress={() => go({ type: 'use', kind: k, on: false, say: `${ABOUT[k].name} is not used any more.` })} /> : v === 'off' || v === 'nothing' ? <Btn small kind="line" id={`fix-${k}`} label="Settings" onPress={() => go({ type: 'trip', kind: k })} /> : null}</B>; })}
    <Said mt={12} />
  </Page>;

  if (at === 'where') return <B f={1} bg="paper" pt={top} pb={bottom}>
    <B px={22}><Back label="Today" onPress={() => setAt('today')} /><T s={34} f="title" head>Where will your phone be?</T></B>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[inside(12, 6, 14), { flexGrow: 1 }]} showsVerticalScrollIndicator={false}>{SPOTS.map((p) => { const open = place === p.id, v = p.needs ? statusOf(s, p.needs, p.needs === 'health' ? ['workouts'] : undefined) : 'on', [large, small] = (v === 'off' && p.hand) || p.shows; return (
      <View key={p.id} style={[{ flexGrow: open ? 5 : 1, flexShrink: 0, flexBasis: 'auto', minHeight: tight ? 62 : 74 }, melt('flex-grow', MOVE.calm, calm)]}>
        <Tap id={`place-${p.id}`} role="radio" on={open} label={p.name} onPress={() => setPlace(open ? null : p.id)} f={1} r={28} px={20} py={14} bg={open ? 'deep' : 'mist'} style={{ justifyContent: open ? 'space-between' : 'center' }}>
          <B row mid spread><T s={open ? 28 : 22} f="title">{p.name}</T>{open ? null : <I n="chevron-down" c="soft" />}</B>
          {open ? <Rise id={p.id} style={{ flex: 1 }}><B f={1} g={tight ? 6 : 10}><B f={1} minH={tight ? 62 : 96} style={{ justifyContent: 'center' }}><T s={large.length > 3 ? (tight ? 32 : 38) : tight ? 52 : 76} f="number" lh={1.05}>{large}</T><T s={16} c="soft">{small}</T></B><T s={18}>{v === 'off' || v === 'nothing' ? p.without : p.what}</T>{v === 'off' || v === 'nothing' ? null : <T s={16} c="soft">{p.need}</T>}<Btn id={`go-${p.id}`} label="Set up this way" onPress={() => start(p)} /></B></Rise> : null}
        </Tap></View>); })}</ScrollView>
  </B>;

  if (lead.page) return lead.page;
  if (at === 'between') return <Page id="between" foot={<Btn id="done" label="Done" onPress={() => { setDay(1); setAt('today'); }} />}>
    <T s={34} f="title" head mt={24}>Workout saved</T><T s={17} c="soft">{`Back squat, 3 sets at ${x.weight} kg`}</T>
    <T s={24} f="title" mt={34} mb={12}>And until Friday, where’s your phone?</T>
    <B g={10}><Pill id="near" label="Near me, a reminder is fine" on={near === 'near'} onPress={() => { setNear('near'); lead.ask('notify'); }} /><Pill id="away" label="Out of sight, leave me be" on={near === 'away'} onPress={() => { setNear('away'); if (works(s, 'notify')) go({ type: 'use', kind: 'notify', on: false }); }} /></B>
    {near ? <Rise id={`${near}-${statusOf(s, 'notify')}`}><T s={17} mt={16}>{near === 'away' ? 'Nothing will reach you. Today shows Friday’s workout whenever you open Form.' : works(s, 'notify') ? '“Time to train”, Mon, Wed and Fri at 6:00 PM. Nothing else.' : statusOf(s, 'notify') === 'off' ? 'Then nothing is sent. Friday’s workout waits on Today.' : ''}</T>{near === 'near' && statusOf(s, 'notify') === 'off' ? <Word id="notify-settings" label="Change it in iPhone Settings" onPress={() => go({ type: 'trip', kind: 'notify' })} /> : null}</Rise> : null}
  </Page>;

  if (at === 'set') {
    const lift = x.phase === 'lift', high = tight ? 214 : 350, off = st === 'off' || st === 'nothing';
    const fix = spot.needs ? <Word id="fix" label="Change it in iPhone Settings" s={16} onPress={() => go({ type: 'trip', kind: spot.needs! })} /> : null;
    const quiet = (words: string, extra?: ReactNode) => <B mt={8}><T s={16} c="soft">{words}</T>{extra}</B>;
    let work: ReactNode;
    if (place === 'floor' && st === 'on') work = <><CameraView x={x} height={high} r={28} problem={seenFeet ? undefined : <B bg="card" r={22} p={16} g={10}><T s={18} f="strong">Form can’t see your feet</T><T s={16}>Move the phone back a little, about three steps from you.</T><B row wrap g={10}><Btn small id="moved" label="I moved it" onPress={() => setFeet(true)} /><Btn small kind="line" id="tap-instead" label="Tap instead" onPress={() => { setPlace('hand'); }} /></B></B>} /><Credit /></>;
    else if (place === 'pocket') work = <B g={10}><B bg="mist" r={28} p={20} g={4}><T s={16} c="soft">You hear</T><T s={24} f="title">{SQUAT.cues[x.set]}</T></B>{st === 'on' ? <B h={tight ? 150 : 210}><Say bg="mist" note={heard} words="Ten at forty" ask="Say your reps and weight" onText={(t) => { setHeard(t); if (t) x.put(10, 40); }} /></B> : <B bg="mist" r={28} p={20}><T s={18}>Type your reps and weight below when the set is done.</T>{off ? fix : null}</B>}</B>;
    else if (place === 'bag') work = <B bg="mist" r={28} p={18} g={6}><T s={22} f="title">Filled in from your plan</T><T s={17} c="soft">Correct what was different, then confirm.</T>{found(s, 'workouts') === 'found' && works(s, 'health', ['workouts']) ? <B bg="card" r={20} p={14} mt={8}><T s={17} f="strong">Your watch recorded 38 minutes</T><T s={16} c="soft">Read from Apple Health. It has no reps or weights.</T></B> : st === 'nothing' ? <B mt={6}><T s={16}>{NOTHING_BACK}</T>{fix}</B> : null}</B>;
    else work = <B h={high} bg="mist" r={28} p={8}><TapCount x={x} note={place === 'floor' ? 'Tap anywhere here for each rep' : 'Tap here for each rep'} /></B>;
    return <Page id={`${place}-${x.phase}`} foot={<SetFoot x={x} onPress={lift ? x.confirm : x.last ? () => setAt('between') : x.next} />} head={<Back label="Today" onPress={() => setAt('today')} right={<Tap id="move-phone" label={`Phone ${spot.short}. Change`} onPress={() => setAt('where')} row mid g={6} px={14} r={24} bg="mist"><I n="phone" s={18} /><T s={16} f="strong">{spot.short.replace('your ', '')}</T></Tap>} />}>
      <B g={tight ? 8 : 12}><T s={30} f="title" head>{SQUAT.name}</T><Chips x={x} />
        {lift ? <View>{work}{off && place === 'floor' ? quiet(s.news?.from === 'question' ? 'The phone can stay where it is. One big number, one tap for each rep.' : 'Tapping counts here.', fix) : null}{s.news?.from === 'trip' ? quiet(st === 'on' ? 'The camera is on. Your set is as you left it.' : 'Nothing changed. Tapping works as before.') : null}</View>
          : <Rise id="rest"><B bg="mist" r={28} p={22} centre minH={high * 0.7} g={4}><T s={17} c="soft">Rest</T><T s={scale > 1.4 ? 64 : 84} f="number">1:30</T><T s={17}>{`${repsWord(x.value)} at ${x.weight} kg logged`}</T><Word id="undo-set" label="Undo" onPress={x.undo} style={{ alignSelf: 'center' }} /></B></Rise>}
      </B></Page>;
  }

  return <Page id={`today-${day}`} head={<TodayHead day={day} />} foot={<Btn id="start" label="Start workout" onPress={() => setAt(place ? 'set' : 'where')} />}>
    <T s={34} f="title" head mt={8}>{WORKOUT.name}</T><T s={17} c="soft" mb={10}>{WORKOUT.about}</T>
    <Moves />
    <Tap id="where" label={place ? `Phone ${spot.short}. Change` : 'Where will your phone be?'} onPress={() => setAt('where')} row mid g={14} bg="mist" r={28} p={18} mt={18}><B w={48} h={48} r={48} bg="card" centre><I n={'phone' as Pic} s={24} /></B><View style={{ flex: 1 }}><T s={19} f="strong">{place ? `Your phone is ${spot.short}` : 'Where will your phone be?'}</T><T s={16} c="soft">{place ? 'Same as last time. Tap to change.' : 'Form sets the workout up for that spot.'}</T></View><I n="chevron-right" c="soft" /></Tap>
    <B mt={10}><Go id="see" pic="eye" label="What Form can see" onPress={() => setAt('see')} /></B>{day === 1 && statusOf(s, 'notify') === 'on' ? <T s={16} c="soft">Next reminder: Mon, 6:00 PM</T> : null}
  </Page>;
}
