// 6. Refined. Learned from museum audio guides: the movement has four short stops to hear in your headphones, and one press on
// the headphones asks about the stop you are at. A question stays pinned to its stop and is part of the guide next time.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, Heard, MicSign, SaidRow, SampleLines, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, openAt, reduce, type LineId, type Turn } from './model';
import { k, sp } from './tokens';

const LINES: readonly LineId[] = ['where', 'see', 'twelve', 'mumble', 'knee', 'dizzy'];
type Ears = 'found' | 'on' | 'out' | 'room';

export function V06({ at }: { at: string | null }) {
  const { skin, calm, short } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk, move = MOVES[s.move];
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work'), [ears, setEars] = useState<Ears>(!at || at === 'start' ? 'found' : at === 'out' ? 'out' : 'on'), [stop, setStop] = useState(at && at !== 'start' ? 1 : 0), [pinned, setPinned] = useState<Readonly<Record<number, number>>>(at === 'said' || at === 'later' ? { 1: 1 } : at === 'answer' ? { 1: 1 } : {});
  const live = s.mic === 'on', asking = s.stage === 'hearing' && s.saying?.id !== 'stop', turn = s.turn, answering = !!turn && turn.lineId !== 'stop';
  useScreen(`${view}-${s.phase}-${ears}-${stop}-${s.stage}-${answering}`);
  useEffect(() => { if (live && s.stage === 'answering') act({ type: 'mic', on: false }); }, [live, s.stage, act]);
  useEffect(() => { if (turn && turn.lineId !== 'stop') setPinned((all) => (all[stop] === turn.id ? all : { ...all, [stop]: turn.id })); /* a question belongs to the stop it was asked at */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [turn?.id]);
  const asked = s.turns.filter((x) => x.lineId !== 'stop'), at_ = (n: number): Turn | undefined => asked.find((x) => x.id === pinned[n]);
  const hear = (n: number) => { if (s.stage === 'answering') talk.cut(); setStop(n); say({ id: 'stop', say: '', n }, 'tapped'); };
  const press = () => { if (s.stage === 'answering' || s.counting !== null) { talk.cut(); return; } if (s.mic === 'blocked') return; act({ type: 'mic', on: !live }); };
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => { act({ type: 'rest-turn' }); setEars('on'); setView('work'); }}>
      <View style={z.gap}><T k="lead">Your guide to the Romanian deadlift has changed.</T><View style={[z.rule, { backgroundColor: skin.tint2 }]} /><T tone="soft">Stop two, Going down, now starts with your question from Tuesday:</T><T k="lead" quote>“Where should I feel this?”</T><T strong>{move.where[0]}</T><Btn small kind="plain" label="Take it out of the guide" onPress={() => { setPinned({}); setView('work'); }} style={b.start} testID="tlc-unpin" /></View>
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">Asked along the way</T>} right={<Sound />} /><Body>{asked.length ? move.stops.map(([name], n) => { const mine = at_(n); return mine ? <View key={name} style={z.pin}><T tone="soft">{`At stop ${n + 1}, ${name.toLowerCase()}`}</T><SaidRow talk={talk} turn={mine} /></View> : null; }) : <T k="lead" tone="soft">You listened and asked nothing.</T>}</Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const guide = move.stops.map(([name, text], n) => {
    const here = n === stop && ears !== 'found', mine = at_(n), speaking = here && turn?.lineId === 'stop' && turn.n === n;
    return (
      <View key={name}>
        <Pressable testID={`tlc-stop-${n}`} accessibilityRole="button" accessibilityLabel={`Stop ${n + 1}. ${name}. ${text}`} onPress={() => hear(n)} style={({ pressed }) => [z.stop, pressed && b.pressed]}><T k="title" tone={here ? 'main' : 'ink'} style={b.grow}>{name}</T>{speaking && s.stage === 'answering' ? <Icon name="volume-2" size={22} color={skin.main} /> : <Icon name="play" size={18} color={skin.soft} />}</Pressable>
        {here ? <Arrive><T k={short ? 'body' : 'lead'}>{text}</T></Arrive> : null}
        {mine && !(here && answering) ? <T tone="soft" quote>{`You asked: “${mine.said}”`}</T> : null}
      </View>
    );
  });
  return (
    <View style={b.fill}>
      <View style={[b.fill, { backgroundColor: live || asking ? skin.field : skin.paper }, ease(calm, 'background-color', 420)]}>
        <Top left={<MicSign talk={talk} off={ears === 'on' ? 'Mic off, headphones on' : 'Mic off'} />} right={<Sound />} />
        {ears === 'found' ? (
          <Body middle><T k="far">Your headphones are on.</T><T k="lead">Hear the {move.name} in four short stops, and ask by pressing the button on your headphones. The phone can stay on the floor.</T><View style={z.keys}><Btn label="Start the guide" onPress={() => { setEars('on'); hear(0); }} testID="tlc-guide" /><Btn kind="quiet" label="Not today" onPress={() => setEars('room')} testID="tlc-no-guide" /></View></Body>
        ) : ears === 'out' ? (
          <Body middle><T k="far">I’ve gone quiet.</T><T k="lead">Your headphones came off, so nothing plays out loud in the room. The words stay here to read.</T><View style={z.keys}><Btn label="They’re back on" onPress={() => { setEars('on'); }} testID="tlc-back-on" /><Btn kind="quiet" label="Read along without sound" onPress={() => setEars('room')} testID="tlc-read-along" /></View></Body>
        ) : (
          <Body>
            <Blocked talk={talk} />
            {live || asking ? <View style={z.ask}><T tone="soft">{`At stop ${stop + 1}, ${move.stops[stop][0].toLowerCase()}`}</T>{asking ? <Heard talk={talk} k="far" plain /> : <T k="far">Ask me.</T>}</View>
              : answering ? <Arrive key={turn.id} style={z.ask}><Heard talk={talk} /><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /><Answers talk={talk} /><Btn small kind="plain" icon="arrow-left" label="Back to the guide" onPress={() => act({ type: 'rest-turn' })} testID="tlc-back" style={b.start} /></Arrive>
                : <View style={z.stops}>{guide}</View>}
          </Body>
        )}
        {ears === 'on' || ears === 'room' ? (
          <View style={z.under}>
            {live ? <SampleLines talk={talk} ids={LINES} label={null} fill={skin.white} /> : null}
            {answering || live || s.mic === 'blocked' || ears === 'room' ? <TypeBox talk={talk} style={z.type} /> : null}
            {ears === 'on' ? <View style={z.press}><Btn testID="tlc-press" kind={live ? 'white' : 'main'} style={b.grow} icon={s.stage === 'answering' ? 'circle-stop' : 'mic'} label={s.stage === 'answering' ? 'Press: stop' : live ? 'Press: never mind' : 'Press: ask'} onPress={press} /><Btn testID="tlc-press-twice" kind={live ? 'white' : 'quiet'} style={b.grow} icon="repeat" label="Twice: again" onPress={() => { if (turn) act({ type: 'resume' }); else hear(stop); }} /></View> : <Chip label="Use the guide with sound" onPress={() => setEars('on')} />}
            {ears === 'on' && !live && !answering ? <Btn small kind="plain" label="Headphones came off" onPress={() => { talk.cut(); setEars('out'); }} testID="tlc-unplug" style={b.self} /> : null}
          </View>
        ) : null}
      </View>
      <Controls slim talk={talk} onStart={() => setStop(0)} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function opened(at: string | null) {
  const move = 'romanian-deadlift' as const;
  if (at === 'guide' || at === 'out') { const s = openAt(move, null); return reduce(reduce(reduce(s, { type: 'say', line: { id: 'stop', say: '', n: 1 }, via: 'tapped' }), { type: 'heard' }), { type: 'spoken' }); }
  return openAt(move, at);
}

const z = StyleSheet.create({
  gap: { gap: sp.s12 }, keys: { gap: sp.s8, marginTop: sp.s12 }, stops: { gap: sp.s10 }, stop: { flexDirection: 'row', alignItems: 'center', minHeight: k.target, gap: sp.s12 }, ask: { gap: sp.s12 }, pin: { gap: sp.s2, marginBottom: sp.s12 }, rule: { height: k.hair },
  under: { gap: sp.s8, paddingBottom: sp.s8, paddingTop: sp.s8 }, type: { marginHorizontal: k.gutter }, press: { flexDirection: 'row', gap: sp.s8, paddingHorizontal: k.gutter },
});
