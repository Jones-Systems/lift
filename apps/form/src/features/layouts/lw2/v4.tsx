// 4. A conversation. The workout is something you and Coach talk through: one message at a time, answers to tap and a box
// for your own words, always at the foot. Added feature: Say it your way. "9 reps with 7 kg" is read and saved as a set.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { answer, brief, clock, current, lastLog, lastWorked, logged, moveOf, planned, readSet, setNumber, setsDone, setsLeft, WORKOUT, type State } from './data';
import { Figure } from './Figure';
import { FEELS } from './feels';
import { T } from './text';
import { c, share, z } from './tokens';
import { Ask, Come, doneLine, Listing, PanelBody, PanelTop, Results, Round, Soft, Steps, useApi, useOpen } from './ui';

type Line = { who: 'you' | 'coach'; text: string };
type Reply = { label: string; go: () => void; id: string; first?: boolean };

export function V4() {
  const { s, act, top, bottom, short } = useApi(), { open, pause } = useOpen(), [text, setText] = useState(''), [counting, setCounting] = useState(false), [talk, setTalk] = useState<Line[]>(() => { const x = lastWorked(s), l = x && lastLog(x); return x && l ? [{ who: 'coach', text: `${moveOf(x.move).name}, set ${x.done.length} of ${x.sets}. Take your time, then tell me how many you did.` }, { who: 'you', text: logged(l, moveOf(x.move).each) }] : []; }), scroll = useRef<ScrollView | null>(null), i = current(s), m = moveOf(i.move);
  const [shown, setShown] = useState(false);
  const add = (...lines: Line[]) => setTalk((t) => [...t, ...lines].slice(-6)), you = (t: string): Line => ({ who: 'you', text: t }), coach = (t: string): Line => ({ who: 'coach', text: t });
  useEffect(() => { setCounting(false); setShown(!short && !i.done.length && s.phase === 'set'); }, [i.move, s.phase, i.done.length, short]);
  useEffect(() => { const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60); return () => clearTimeout(id); }, [talk, s.phase, s.panel, shown, counting]);
  const save = (d: State['draft']) => { act({ type: 'reps', to: d.reps }); if (d.kg !== null) act({ type: 'kg', to: d.kg }); act({ type: 'log' }); add(you(logged(d, m.each))); };
  const send = () => {
    const w = text.trim(); if (!w) return; setText('');
    const set = s.phase === 'set' ? readSet(w) : null;
    if (set) save({ reps: set.reps, kg: m.kg === null ? null : set.kg ?? s.draft.kg }); else add(you(w), coach(answer(w, s)));
  };
  const felt = lastWorked(s), feel = felt ? lastLog(felt)?.feel : undefined;
  const says = s.phase === 'start' ? `Good morning. I have ${WORKOUT.name} ready for you: four exercises and ten sets, in about ${WORKOUT.minutes} minutes. Shall we begin?`
    : s.phase === 'set' ? `${i.done.length ? `Set ${setNumber(s)} of ${i.sets}.` : `${m.name}, ${planned(i).replace(', bodyweight', ' with bodyweight')}. ${m.ready}`} Take your time, then tell me how many you did.`
    : s.phase === 'rest' ? (felt && !feel ? 'That is saved. How did it feel?' : s.undo?.where === 'weight' ? s.undo.text : `Thank you. ${i.done.length ? `Set ${setNumber(s)} is next` : `${m.name} is next`}, whenever you are ready.`)
    : s.phase === 'done' ? setsDone(s) ? `That is everything for today. ${doneLine(s)} Shall I save it?` : 'We can leave it there. Nothing was saved, and this workout will wait for you.' : 'Saved. I will have the next workout ready when you are.';
  const replies: Reply[] = s.phase === 'start' ? [{ label: 'Yes, start', go: () => { add(you('Yes, let us begin.')); act({ type: 'begin' }); }, id: 'begin', first: true }]
    : s.phase === 'set' ? [{ label: brief({ ...s.draft }, m.each), go: () => save(s.draft), id: 'log', first: true }, { label: counting ? 'Close numbers' : 'Another number', go: () => setCounting(!counting), id: 'other' }, { label: shown ? 'Hide the movement' : 'Show me the movement', go: () => setShown(!shown), id: 'show' }]
    : s.phase === 'rest' ? (felt && !feel ? FEELS.map(([id, label]) => ({ label, id: `feel-${id}`, go: () => { add(coach('That is saved. How did it feel?'), you(label)); act({ type: 'feel', feel: id }); } })) : [{ label: i.done.length ? `Start set ${setNumber(s)}` : 'Start', go: () => { add(you('I am ready.')); act({ type: 'ready' }); }, id: 'ready', first: true }, { label: 'Thirty seconds more', go: () => act({ type: 'more-rest' }), id: 'more' }])
    : s.phase === 'done' && setsDone(s) ? [{ label: 'Save workout', go: () => act({ type: 'save' }), id: 'save', first: true }] : [{ label: 'Back to the beginning', go: () => { setTalk([]); act({ type: 'again' }); }, id: 'again' }];
  if (s.phase === 'rest' && felt && !feel) replies.push({ label: 'Skip', go: () => { act({ type: 'ready' }); }, id: 'ready' });
  const going = s.phase === 'set' || s.phase === 'rest';
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: z.n24, paddingRight: z.n12, minHeight: z.n56 }}><View style={{ flex: 1 }}><T k="strong" accessibilityRole="header">{going ? m.name : WORKOUT.name}</T><T k="note" quiet>{going ? `Set ${setNumber(s)} of ${i.sets}` : 'With Coach'}</T></View>{going ? <><Round icon="list" label="What is left" onPress={() => open('plan')} testID="lw2-plan" tone={c.clear} color={c.ink} /><Round icon="repeat" label="Use another exercise" onPress={() => open('swap')} testID="lw2-swap" tone={c.clear} color={c.ink} /><Round icon="pause" label="Pause" onPress={pause} testID="lw2-pause" tone={c.clear} color={c.ink} /></> : null}</View>
      <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} onLayout={() => scroll.current?.scrollToEnd({ animated: false })} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: z.n24, gap: z.n16, paddingBottom: z.n14, paddingTop: z.n10 }} keyboardShouldPersistTaps="handled">
        {talk.map((l, n) => l.who === 'you' ? <View key={`${n}-${l.text}`} style={{ alignSelf: 'flex-end', maxWidth: share.said, backgroundColor: c.wash, borderRadius: z.n22, borderBottomRightRadius: z.n6, paddingHorizontal: z.n18, paddingVertical: z.n10 }}><T>{l.text}</T></View> : <T key={`${n}-${l.text}`} quiet style={{ maxWidth: share.answer }}>{l.text}</T>)}
        <Come key={says}><T k="cue" testID="lw2-says">{says}</T></Come>
        {s.phase === 'start' ? <Listing figures={!short} gap={2} /> : null}{s.phase === 'done' ? <Results gap={8} /> : null}
        {s.phase === 'set' && !counting ? <View style={{ gap: z.n6 }}>{m.cues.map((q) => <T key={q}>{q}</T>)}</View> : null}
        {shown ? <Come from={0}><Figure move={i.move} ground={c.paper} auto style={{ height: short ? 170 : 230 }} /></Come> : null}
        {s.phase === 'rest' ? <T quiet style={{ fontVariant: ['tabular-nums'] }}>{s.rest > 0 ? `Resting, ${clock(s.rest)}. ${setsLeft(s)}.` : setsLeft(s)}</T> : null}
      </ScrollView>
      {s.panel ? <Come key={s.panel} from={16} style={{ backgroundColor: c.white, borderTopLeftRadius: z.n28, borderTopRightRadius: z.n28, maxHeight: share.panel, paddingBottom: bottom }}><PanelTop back /><ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: z.n24, paddingBottom: z.n12 }}><PanelBody /></ScrollView></Come> : (
        <View style={{ paddingHorizontal: z.n16, paddingBottom: bottom + 8, gap: z.n10 }}>
          {counting && s.phase === 'set' ? <Come from={8} style={{ paddingHorizontal: z.n8 }}><Steps /></Come> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: z.n8, minHeight: z.n104 }}>{replies.map((r) => <Soft key={r.id} label={r.label} on={r.first} onPress={r.go} testID={`lw2-${r.id}`} />)}{s.undo && s.phase !== 'saved' ? <Soft bare label="Undo" icon="undo-2" onPress={() => { act({ type: 'undo' }); add(coach('I have taken that back.')); }} testID="lw2-undo" style={{ paddingHorizontal: z.n8 }} /> : null}</View>
          <Ask value={text} onChange={setText} onSend={send} label={s.phase === 'set' ? 'Or say it your way' : 'Ask Coach anything'} />
        </View>
      )}
    </View>
  );
}
