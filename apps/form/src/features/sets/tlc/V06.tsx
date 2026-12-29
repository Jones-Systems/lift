// 6. Refined. Learned from museum audio guides: the movement has four short stops to hear in your headphones, and the person on
// the page moves to each stop and waits there. One press on the headphones asks about the stop you are at. A question stays
// with its stop and is part of the guide next time.
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BodyPoint } from './BodyPoint';
import { Answers, Arrive, Blocked, Body, Btn, Controls, Foot, Heard, MicSign, SaidRow, SampleLines, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, sideways, useEnv, useScreen, useTalk } from './kit';
import { MOVES, followUp, openAt, reduce, type LineId, type Turn } from './model';
import { k, sp } from './tokens';

const LINES: readonly LineId[] = ['where', 'see', 'ten', 'mumble', 'knee', 'dizzy'];
/** Where in the rep each stop is, from standing to standing. */
const MOMENTS = [0, 0.33, 0.575, 0.8] as const;
const SIDE = 1.02;
type Ears = 'found' | 'on' | 'out' | 'room';

export function V06({ at }: { at: string | null }) {
  const { skin, calm, short, height } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk, move = MOVES[s.move];
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work'), [ears, setEars] = useState<Ears>(!at || at === 'start' ? 'found' : at === 'out' ? 'out' : 'on'), [stop, setStop] = useState(at === 'guide' ? 2 : at && at !== 'start' ? 1 : 0), [pinned, setPinned] = useState<Readonly<Record<number, number>>>(['said', 'later', 'answer'].includes(at ?? '') ? { 1: 1 } : {});
  const live = s.mic === 'on', asking = s.stage === 'hearing' && s.saying?.id !== 'stop', turn = s.turn, answering = !!turn && turn.lineId !== 'stop';
  useScreen(`${view}-${s.phase}-${ears}-${stop}-${s.stage}-${answering}`);
  useEffect(() => { if (live && s.stage === 'answering') act({ type: 'mic', on: false }); }, [live, s.stage, act]);
  useEffect(() => { if (turn && turn.lineId !== 'stop') setPinned((all) => (all[stop] === turn.id ? all : { ...all, [stop]: turn.id })); /* a question belongs to the stop it was asked at */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [turn?.id]);
  const asked = followUp(s).notes, at_ = (n: number): Turn | undefined => asked.find((x) => x.id === pinned[n]);
  const hear = (n: number) => { if (s.stage === 'answering') talk.cut(); setStop(n); say({ id: 'stop', say: '', n }, 'tapped'); };
  const press = () => { if (s.stage === 'answering' || s.counting !== null) { talk.cut(); return; } if (s.mic === 'blocked') return; act({ type: 'mic', on: !live }); };
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => { act({ type: 'restart' }); setStop(0); setEars('on'); setView('work'); }}>
      {move.stops.map(([label], n) => {
        const note = at_(n);
        return note ? <View key={label} style={z.gap}><T k="lead">Your guide to the reverse lunge has changed.</T><T tone="soft">Stop {n + 1}, {label}, now starts with your note from Tuesday:</T><T k="title" quote>“{note.said}”</T><T strong>{note.reply.big}</T><Btn small kind="plain" label="Take it out of the guide" onPress={() => setPinned((all) => { const next = { ...all }; delete next[n]; return next; })} style={b.start} testID="tlc-unpin" /></View> : null;
      })}
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">Asked along the way</T>} right={<Sound />} /><Body>{move.stops.some((_, n) => at_(n)) ? move.stops.map(([name], n) => { const mine = at_(n); return mine ? <View key={name} style={z.pin}><T tone="soft">{`At stop ${n + 1}, ${name.toLowerCase()}`}</T><SaidRow talk={talk} turn={mine} /></View> : null; }) : <T k="lead" tone="soft">You listened and asked nothing.</T>}</Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const busy = answering || asking || live, [name, text] = move.stops[stop], mine = at_(stop), guiding = (ears === 'on' || ears === 'room') && !busy;
  // The person gives way to the words when there is an answer to read, and leaves the small screen altogether.
  const stage = Math.round(height * (short ? (busy || s.mic === 'blocked' ? 0 : 0.3) : answering ? 0.24 : busy ? 0.3 : 0.385)), paper = live || asking ? skin.field : skin.paper;
  return (
    <View style={b.fill}>
      <View style={[b.fill, { backgroundColor: paper }, ease(calm, 'background-color', 420)]}>
        <Top left={<MicSign talk={talk} off={ears === 'on' ? 'Mic off, headphones on' : 'Mic off'} />} right={<Sound />} />
        <View style={stage ? { height: stage } : z.away}><BodyPoint marks={[]} onPoint={() => undefined} back={false} calm={calm} bottom={sp.s20} sky={paper} pose={{ file: s.move, t: MOMENTS[ears === 'found' ? 0 : stop], yaw: SIDE, label: `The reverse lunge, held at stop ${stop + 1}: ${name.toLowerCase()}` }} /></View>
        {guiding ? <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways} style={z.tabRow} contentContainerStyle={z.tabs}>{move.stops.map(([label, words], n) => <Pressable key={label} testID={`tlc-stop-${n}`} accessibilityRole="button" accessibilityState={{ selected: n === stop }} accessibilityLabel={`Stop ${n + 1}. ${label}. ${words}`} onPress={() => hear(n)} style={({ pressed }) => [z.tab, { borderRadius: skin.key, backgroundColor: n === stop ? skin.tint : skin.clear }, pressed && b.pressed]}><T strong tone={n === stop ? 'ink' : 'soft'}>{label}</T></Pressable>)}</ScrollView> : null}
        <Body style={z.words}>
          <Blocked talk={talk} />
          {ears === 'found' ? <><T k="far">Your headphones are on.</T><T k={short ? 'body' : 'lead'}>Hear the reverse lunge in four short stops. To ask something, press the button on your headphones. The phone can stay on the floor.</T></>
            : ears === 'out' ? <><T k="far">I’ve gone quiet.</T><T k={short ? 'body' : 'lead'}>Your headphones came off, so nothing plays out loud in the room. The words stay here to read.</T></>
              : asking ? <Heard talk={talk} k="far" plain />
                : live ? <><T k="far">Ask me.</T><T k="lead" tone="soft">{`You’re at stop ${stop + 1}, ${name.toLowerCase()}.`}</T></>
                  : answering ? <Arrive key={turn.id} style={z.ask}><Heard talk={talk} k="body" /><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /><Answers talk={talk} /><Btn small kind="plain" icon="arrow-left" label="Back to the guide" onPress={() => act({ type: 'rest-turn' })} testID="tlc-back" style={b.start} /></Arrive>
                    : <Arrive key={stop} from="side"><T k="far">{`${name}.`}</T><T k={short ? 'body' : 'lead'}>{text}</T>{mine ? <T tone="soft" quote style={z.asked}>{`You asked here: “${mine.said}”`}</T> : null}</Arrive>}
        </Body>
        <View style={z.under}>
          {live && !asking ? <SampleLines talk={talk} ids={LINES} label={null} fill={skin.white} /> : null}
          {(answering && !short) || live || s.mic === 'blocked' || (ears === 'room' && !answering) ? <TypeBox talk={talk} style={z.type} /> : null}
          {ears === 'found' ? <View style={z.press}><Btn style={b.grow} kind="quiet" label="Not today" onPress={() => setEars('room')} testID="tlc-no-guide" /><Btn style={b.grow} label="Start the guide" onPress={() => { setEars('on'); hear(0); }} testID="tlc-guide" /></View>
            : ears === 'out' ? <View style={z.press}><Btn style={b.grow} kind="quiet" label="Just read" onPress={() => setEars('room')} testID="tlc-read-along" /><Btn style={b.grow} label="They’re back on" onPress={() => setEars('on')} testID="tlc-back-on" /></View>
              : ears === 'on' ? <View style={z.press}><Btn testID="tlc-press" disabled={s.mic === 'blocked'} kind={live ? 'white' : 'main'} style={b.grow} icon={s.stage === 'answering' ? 'circle-stop' : 'mic'} label={s.stage === 'answering' ? 'Press: stop' : live ? 'Press: cancel' : 'Press: ask'} onPress={press} /><Btn testID="tlc-press-twice" kind={live ? 'white' : 'quiet'} style={b.grow} label={answering ? 'Twice: again' : 'Twice: next'} onPress={() => { if (answering) act({ type: 'resume' }); else hear((stop + 1) % move.stops.length); }} /></View>
                : null}
        </View>
      </View>
      <Controls slim talk={talk} onStart={() => setStop(0)} onFinish={() => setView('said')} right={ears === 'on' ? <Btn small kind="plain" label="Headphones off" onPress={() => { talk.cut(); act({ type: 'mic', on: false }); setEars('out'); }} testID="tlc-unplug" /> : ears === 'room' ? <Btn small kind="plain" label="Use headphones" onPress={() => setEars('on')} testID="tlc-use-ears" /> : null} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function opened(at: string | null) {
  const move = 'reverse-lunge' as const;
  if (at === 'guide' || at === 'out') { const s = openAt(move, null); return reduce(reduce(reduce(s, { type: 'say', line: { id: 'stop', say: '', n: at === 'guide' ? 2 : 1 }, via: 'tapped' }), { type: 'heard' }), { type: 'spoken' }); }
  return openAt(move, at);
}

const z = StyleSheet.create({
  gap: { gap: sp.s12 }, ask: { gap: sp.s10 }, pin: { gap: sp.s2, marginBottom: sp.s12 }, words: { paddingTop: sp.s8, paddingBottom: sp.s8, gap: sp.s8 }, asked: { marginTop: sp.s8 },
  away: { position: 'absolute', top: 0, left: 0, right: 0, height: k.target, opacity: 0, pointerEvents: 'none' }, tabRow: { flexGrow: 0 }, tabs: { paddingHorizontal: k.gutter - sp.s14, gap: sp.s2 }, tab: { minHeight: k.target, justifyContent: 'center', paddingHorizontal: sp.s14 },
  under: { gap: sp.s8, paddingBottom: sp.s4, paddingTop: sp.s4 }, type: { marginHorizontal: k.gutter }, press: { flexDirection: 'row', gap: sp.s8, paddingHorizontal: k.gutter },
});
