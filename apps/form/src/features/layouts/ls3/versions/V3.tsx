// 3. A conversation. Coach offers, counts and closes the snack in a thread; the answers stay pinned at the thumb. New here:
// log a set in your own words, such as "12 with 15 lb".
import { useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { Figure } from '../Figure';
import { Btn, C, Enter, F, IconBtn, Row, T, useSettings, useTop } from '../kit';
import { clock, cueNow, didText, moments, planText, SNACKS, tonight, weightText, type Flow } from '../model';
import type { MoveId } from '../moves';

type Msg = { who: 'coach' | 'me'; text: string; show?: MoveId; undoable?: boolean };
/** Reads "12", "12 with 15 lb" or "ten". */
export function readSet(text: string): { reps: number; weight: number | null } | null {
  const words: Record<string, number> = { six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 }, plain = text.toLowerCase().replace(/[a-z]+/g, (w) => (w in words ? `${words[w]}` : w));
  const load = /(\d+)\s*(lb|lbs|pound|pounds)/.exec(plain), reps = /\d+/.exec(load ? plain.replace(load[0], '') : plain);
  return reps && Number(reps[0]) > 0 && Number(reps[0]) <= 60 ? { reps: Number(reps[0]), weight: load ? Math.min(200, Number(load[1])) : null } : null;
}
const first = (f: Flow): Msg[] => {
  const { s } = f, snack = SNACKS[s.snack], out: Msg[] = [{ who: 'coach', text: `You have 20 minutes before your project review. Room for ${snack.name.toLowerCase()}? ${planText(s)}, about 5 minutes.` }];
  if (s.view === 'offer') return out;
  out.push({ who: 'me', text: 'Start now' }, { who: 'coach', text: `${snack.cues[0]} How many did you do?`, show: 'squat' });
  s.done.forEach((e, i) => out.push({ who: 'me', text: `${e.reps}` }, { who: 'coach', text: i === 0 ? `${e.reps} saved. Rest until you’re ready, then set 2.` : `That’s ${didText(s)}. Tonight is now ${tonight(s).minutes} minutes instead of 33. All right?`, undoable: true }));
  return out;
};

export function V3({ f }: { f: Flow }) {
  const { s, act } = f, { height } = useSettings(), space = useTop(), [msgs, setMsgs] = useState<Msg[]>(() => first(f)), [back, setBack] = useState<Msg[] | null>(null), [text, setText] = useState(''), [cue, setCue] = useState(0), [pick, setPick] = useState(false), [asked, setAsked] = useState(false), scroll = useRef<ScrollView | null>(null);
  const add = (...m: Msg[]) => setMsgs((was) => [...was, ...m]), lastFigure = msgs.map((m) => !!m.show).lastIndexOf(true);
  const begin = (move = s.snack as MoveId, said = 'Start now') => { act({ type: 'choose', snack: move }); act({ type: 'start' }); setCue(cue + 1); setPick(false); add({ who: 'me', text: said }, { who: 'coach', text: `${SNACKS[move].cues[0]} How many did you do?`, show: move }); };
  const log = (reps: number, weight: number | null, said: string) => {
    const w = weight ?? s.weight, last = s.done.length + 1 >= s.sets, after = { ...s, done: [...s.done, { move: s.snack, reps, seconds: null, weight: w }] };
    setBack(msgs); act({ type: 'log', reps, weight: w });
    add({ who: 'me', text: said }, { who: 'coach', undoable: true, text: last ? `That’s ${didText(after)}. Tonight is now ${tonight(after).minutes} minutes instead of 33. All right?` : `${reps} saved${w ? ` with ${weightText(w)}` : ''}. Rest until you’re ready, then set 2. ${cueNow(after)}` });
  };
  const send = () => {
    const said = text.trim(); if (!said) return; setText(''); const set = readSet(said);
    if (s.view === 'doing' && set) log(set.reps, set.weight, said);
    else if (s.view === 'doing') add({ who: 'me', text: said }, { who: 'coach', text: 'I can save a number, like “10” or “12 with 15 lb”. Or stop here, and I’ll keep what you’ve done.' });
    else if (s.view === 'offer' && /later|busy|not now|no\b/i.test(said)) later(said);
    else if (s.view === 'offer' && /yes|start|ok|sure/i.test(said)) begin(undefined, said);
    else add({ who: 'me', text: said }, { who: 'coach', text: 'I can help with this snack: start it, change the movement, or find a later time.' });
  };
  const later = (said: string) => { act({ type: 'view', view: 'later' }); add({ who: 'me', text: said }, { who: 'coach', text: `Fine. Your next free moments are ${moments(s).map(clock).join(' and ')}. Shall I ask then?` }); setAsked(false); };
  const undo = () => { act({ type: 'undo' }); setMsgs(back ?? msgs.slice(0, -2)); setBack(null); };
  const stop = () => { act({ type: 'stop' }); add({ who: 'me', text: 'Stop here' }, { who: 'coach', text: s.done.length ? `Good call. ${didText(s)} saved. Tonight is now ${tonight(s).minutes} minutes instead of 33. All right?` : 'No problem. Nothing was saved. It’s here if you change your mind.' }); };
  const answers: { label: string; go: () => void; main?: boolean }[] =
    pick ? (['calf', 'pushup', 'lunge'] as MoveId[]).map((m) => ({ label: SNACKS[m].name, go: () => begin(m, SNACKS[m].name) }))
      : s.view === 'doing' ? [{ label: `${s.reps}`, main: true, go: () => log(s.reps, null, `${s.reps}`) }, { label: `${s.reps - 2}`, go: () => log(s.reps - 2, null, `${s.reps - 2}`) }, { label: `${s.reps + 2}`, go: () => log(s.reps + 2, null, `${s.reps + 2}`) }, { label: 'Stop here', go: stop }]
        : s.view === 'done' ? [{ label: 'Yes, shorten tonight', main: true, go: () => { act({ type: 'view', view: 'later' }); setAsked(false); add({ who: 'me', text: 'Yes, shorten tonight' }, { who: 'coach', text: `Done. Your next free moments are ${moments(s).map(clock).join(' and ')}. Shall I ask then?` }); } }, { label: 'Keep tonight full', go: () => { act({ type: 'set', patch: { counts: false } }); act({ type: 'view', view: 'later' }); setAsked(false); add({ who: 'me', text: 'Keep tonight full' }, { who: 'coach', text: 'Tonight stays at 33 minutes, and these count as extra. Shall I ask again this afternoon?' }); } }]
          : s.view === 'later' ? (asked ? [{ label: 'Start another now', main: true, go: () => begin('calf', 'Start another now') }] : [{ label: 'Ask me at 2:30', main: true, go: () => { setAsked(true); add({ who: 'me', text: 'Ask me at 2:30' }, { who: 'coach', text: 'One reminder at 2:30, and only if you’re still free.' }); } }, { label: 'Not today', go: () => { act({ type: 'remind', patch: { paused: 'today' } }); setAsked(true); add({ who: 'me', text: 'Not today' }, { who: 'coach', text: 'No more reminders today.' }); } }])
            : [{ label: 'Start now', main: true, go: () => begin() }, { label: 'Another movement', go: () => setPick(true) }, { label: 'Later', go: () => later('Later') }];
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, height }}>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: space.top, paddingHorizontal: 22, paddingBottom: 12, gap: 14 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} showsVerticalScrollIndicator={false}>
        <View style={{ flexGrow: 1 }}><T kind="title" header>Coach</T></View>
        {msgs.map((m, i) => (
          <Enter key={`${i}${m.text}`} style={m.who === 'me' ? { alignSelf: 'flex-end', maxWidth: '78%', backgroundColor: C.mist, borderRadius: 24, borderBottomRightRadius: 8, paddingHorizontal: 18, paddingVertical: 10 } : { maxWidth: '94%' }}>
            <T kind={m.who === 'me' ? 'strong' : 'body'} size={m.who === 'coach' && i === msgs.length - 1 ? 21 : undefined} line={m.who === 'coach' && i === msgs.length - 1 ? 29 : undefined} color={m.who === 'coach' && i < msgs.length - 1 ? C.soft : C.ink} live={i === msgs.length - 1}>{m.text}</T>
            {m.show && i === lastFigure ? <View style={{ height: height < 740 ? 170 : 250, marginTop: 8, width: '100%', alignSelf: 'stretch' }}><Figure move={m.show} bg={C.paper} mat={C.mist} cue={cue} label={`3D person doing ${SNACKS[m.show].name.toLowerCase()}`} /><Btn label="Show me" look="plain" icon="play" tall={44} style={{ position: 'absolute', right: 0, bottom: 0 }} onPress={() => setCue(cue + 1)} /></View> : null}
            {m.undoable && i === msgs.length - 1 && s.undo ? <Btn label="Undo that set" look="plain" tall={44} start icon="undo-2" onPress={undo} /> : null}
          </Enter>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingBottom: space.bottom, paddingTop: 10, gap: 10, backgroundColor: C.paper }}>
        <Row gap={8} style={{ flexWrap: 'wrap', minHeight: 52 }}>{answers.map((a) => <Btn key={a.label} label={a.label} look={a.main ? 'solid' : 'soft'} tall={52} style={{ paddingHorizontal: 18 }} onPress={a.go} />)}</Row>
        <Row gap={8}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={send} accessibilityLabel="Write to Coach" placeholder={s.view === 'doing' ? 'Or type: 12 with 15 lb' : 'Or write to Coach'} placeholderTextColor={C.soft} style={{ flex: 1, minHeight: 52, borderRadius: 26, borderWidth: 1.5, borderColor: '#9db8b4', paddingHorizontal: 18, fontFamily: F.body, fontSize: 18, color: C.ink, backgroundColor: C.paper }} />
          <IconBtn icon="send" label="Send" onPress={send} bg={C.mist} size={52} />
        </Row>
      </View>
    </View>
  );
}
