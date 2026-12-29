// 6. In conversation. Coach says one cue at a time and every answer is a tap or a few typed words, all at the bottom edge.
// Feature: say how a set felt, and the next one is made lighter or heavier to match.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type ScrollView } from 'react-native';
import { useTextScale } from '../../../variants/a/theme';
import { Arrive, Body, Btn, Mover, st, Txt, useFlow, useLook } from './kit';
import { contentsOf, cueOf, inWords, loadText, minutesOf, moveOf, planOf, setText, type Cue, type MoveId } from './model';
import { EndPage, Stop, useOpening } from './parts';

type Line = { id: number; who: 'coach' | 'you'; text: string; cue?: Cue; move?: MoveId; /** Taking this line back also takes back the change it made. */ undo?: boolean; /** Said in large letters. */ loud?: boolean };
type Answer = { id: string; label: string; go: () => void };
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.'; };

export function V6() {
  const { s, act, room } = useFlow(), look = useLook(), { fontScale } = useTextScale(), opening = useOpening(), page = useRef<ScrollView | null>(null), count = useRef(0), [typed, setTyped] = useState(''), [felt, setFelt] = useState(() => !(s.screen === 'work' && s.note !== null && s.logs.length > 0)), [explained, setExplained] = useState('');
  const line = (who: Line['who'], text: string, more: Partial<Line> = {}): Line => { count.current += 1; return { id: count.current, who, text, ...more }; };
  const cueLines = (): Line[] => { const m = moveOf(s), c = cueOf(s); return [...(s.at.set === 0 ? [line('coach', `${s.at.move === 0 && !s.logs.length ? 'We start with' : 'Next comes'} the ${m.name.toLowerCase()}: ${m.sets} sets of ${m.reps}, ${loadText(m, s.draft.load)}. ${m.setup}`)] : []), line('coach', s.at.set === 0 ? 'In this first set, think of one thing.' : `For set ${inWords(s.at.set + 1)}:`, { cue: c, move: m.id })]; };
  const welcome = (): Line[] => (s.screen === 'resume' ? [line('coach', `${greeting()} ${opening.line} The weights are still where you left them.`)] : [line('coach', greeting(), { loud: true }), line('coach', `${planOf(s).name} is ready for you. ${opening.time}: ${contentsOf(s.plan).toLowerCase()}`), line('coach', `We would start with the ${moveOf(s).name.toLowerCase()}. Shall we begin?`)]);
  const [talk, setTalk] = useState<Line[]>(() => (s.screen === 'work' ? [...s.logs.slice(-1).map((l) => line('you', `${setText(moveOf({ ...s, at: { ...s.at, move: Math.max(0, planOf(s).moves.indexOf(l.move)) } }), l.reps, l.load)}. Done.`, { undo: true })), ...cueLines()] : welcome()));
  const say = (...lines: Line[]) => setTalk((was) => [...was, ...lines]);

  // Coach answers what happened in the workout, wherever it was done from.
  const key = `${s.screen}:${s.plan}:${s.logs.length}`, last = useRef(key), undone = useRef(false);
  useEffect(() => {
    if (last.current === key) return; const [screen, plan, logs] = last.current.split(':'); last.current = key; setExplained('');
    if (undone.current) { undone.current = false; return; }
    if (s.screen === 'work' && (screen !== 'work' || Number(logs) !== s.logs.length)) { setFelt(!s.logs.length || screen !== 'work'); say(...cueLines()); } else if (s.screen === 'open' && plan !== s.plan) say(line('coach', `Of course. ${planOf(s).name}, about ${minutesOf(s.plan)} minutes: ${contentsOf(s.plan).toLowerCase()} Shall we begin?`, { undo: true }));
    // Only a change in the workout makes Coach speak.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => { const id = setTimeout(() => page.current?.scrollToEnd({ animated: !room.still }), 60); return () => clearTimeout(id); }, [talk, room.still]);
  if (s.screen === 'done' || s.screen === 'later') return <EndPage />;

  const m = moveOf(s), cue = cueOf(s), work = s.screen === 'work', latest = [...talk].reverse().find((l) => l.undo)?.id;
  const undo = () => { undone.current = true; act({ type: 'undo' }); setTalk((was) => { const i = was.findIndex((l) => l.id === latest); return i < 0 ? was : [...was.slice(0, i), line('coach', 'That is undone. We are back where we were.')]; }); setFelt(true); };
  const log = (reps = s.draft.reps, load = s.draft.load, words?: string) => { say(line('you', words ?? `${setText(m, reps, load)}. Done.`, { undo: true })); act({ type: 'log', now: Date.now(), reps, load }); };
  const lighter = (by: number, words: string, why = '') => { const next = s.draft.load === null ? null : Math.max(0, s.draft.load + by * m.step); if (words) say(line('you', words)); if (next === null) { act({ type: 'reps', by: by * 2 }); say(line('coach', `${why}Let us make it ${Math.max(0, s.draft.reps + by * 2)} reps.`)); } else { act({ type: 'load', by }); say(line('coach', `${why}The next set is ${loadText(m, next)}.`)); } };
  const feel = (hard: boolean, words: string) => { setFelt(true); if (hard) lighter(-1, words, 'Thank you for saying so. '); else { say(line('you', words), line('coach', 'Good. We keep it as it is.')); } };
  const explain = () => { setExplained(cue.id); say(line('you', 'Tell me more.'), line('coach', cue.more)); };

  const answers: Answer[] = s.screen === 'resume' ? [{ id: 'again', label: 'Start again', go: () => { say(line('you', 'Let us start again.')); act({ type: 'again' }); } }, { id: 'finish', label: 'Finish here', go: () => act({ type: 'finish' }) }]
    : !work ? [{ id: 'short', label: s.plan === 'short' ? 'All of it' : 'Shorter', go: () => { say(line('you', s.plan === 'short' ? 'The whole workout, please.' : 'Something shorter, please.')); act({ type: 'plan', to: s.plan === 'short' ? 'full' : 'short' }); } }, { id: 'later', label: 'Tomorrow', go: () => act({ type: 'later' }) }]
    : !felt ? [{ id: 'easy', label: 'That felt right', go: () => feel(false, 'That felt right.') }, { id: 'hard', label: 'That was hard', go: () => feel(true, 'That was hard.') }]
    : [explained === cue.id ? { id: 'heavier', label: 'A little heavier', go: () => lighter(1, 'A little heavier, please.') } : { id: 'more', label: 'Tell me more', go: explain }, { id: 'lighter', label: s.draft.load === null ? 'Fewer reps' : 'Make it lighter', go: () => lighter(-1, s.draft.load === null ? 'Fewer reps, please.' : 'Make it lighter, please.') }];
  const send = () => {
    const words = typed.trim(); if (!words) return; setTyped(''); const low = words.toLowerCase(), numbers = (low.match(/\d+/g) ?? []).map(Number);
    if (work && numbers.length) { log(numbers[0], s.draft.load === null ? null : numbers[1] ?? s.draft.load, words); return; }
    if (!work && /tomorrow|not today|later/.test(low)) { act({ type: 'later' }); return; }
    if (!work && /short|less|quick/.test(low)) { say(line('you', words)); act({ type: 'plan', to: 'short' }); return; }
    if (!work && /barbell|no bar|dumbbell/.test(low)) { say(line('you', words)); act({ type: 'plan', to: 'nobar' }); return; }
    if (!work && /yes|begin|start|continue|ok|go/.test(low)) { say(line('you', words)); act({ type: 'begin' }); return; }
    if (work && /stop|finish|enough/.test(low)) { act({ type: 'finish' }); return; }
    if (work && /hard|heavy|tired|lighter|less/.test(low)) { setFelt(true); lighter(-1, words); return; }
    if (work && /easy|light|more weight|heavier/.test(low)) { setFelt(true); lighter(1, words); return; }
    if (work && /hurt|pain|sore/.test(low)) { say(line('you', words), line('coach', 'Then leave this one for today. Shall we stop here, or say “lighter” to go on gently? You can also type “stop”.')); return; }
    say(line('you', words), line('coach', work ? `I can change the weight, explain the cue or finish early. To log, type your reps, like “${s.draft.reps}”.` : 'I can make it shorter, leave out the barbell or move it to tomorrow.'));
  };
  const main = s.screen === 'resume' ? `Continue with set ${s.at.set + 1}` : work ? `Done: ${s.draft.reps} reps${s.draft.load === null ? '' : ` at ${s.draft.load} lb`}` : 'Yes, let us begin';
  return (
    <View style={[st.fill, { paddingTop: room.top + (room.low ? 2 : 6), paddingBottom: room.bottom }]}>
      <View style={[v.head, { paddingHorizontal: room.side }]}><Txt size="lead" face="serifStrong" header>Coach</Txt><Txt size="small" soft style={st.fill}>{work && !room.big ? `Set ${s.at.set + 1} of ${m.sets}` : ''}</Txt>{work ? <Stop /> : null}</View>
      <Body refTo={page} style={[v.talk, { paddingHorizontal: room.side }]}>
        {!work && !room.big && talk.length < 4 ? <Mover quiet at={0} style={v.hello} /> : null}
        {talk.map((l, i) => l.who === 'you' ? (
          <View key={l.id} style={v.mine}>
            <View style={[v.bubble, { backgroundColor: look.tint, borderRadius: look.round }]}><Txt size="body">{l.text}</Txt></View>
            {l.id === latest && s.before ? <Pressable testID="lq2-undo" accessibilityRole="button" onPress={undo} style={v.undo}><Txt size="label" face="strong" color={look.deep} style={st.line}>Undo</Txt></Pressable> : null}
          </View>
        ) : (
          <Arrive key={l.id} id={String(l.id)} style={v.theirs}>
            <Txt size={l.loud ? 'display' : 'lead'} soft={!l.loud && i < talk.length - 3}>{l.text}</Txt>
            {l.undo && l.id === latest && s.before ? <Pressable testID="lq2-undo" accessibilityRole="button" onPress={undo} style={v.undo}><Txt size="label" face="strong" color={look.deep} style={st.line}>Undo</Txt></Pressable> : null}
            {l.cue && l.cue.id === cue.id && work ? <View><Txt testID="lq2-cue" size={room.low ? 'title' : 'display'} color={look.deep} style={v.cue}>{l.cue.lead}</Txt>{room.big ? null : <Mover style={[v.picture, { height: room.low ? 112 : Math.min(300, room.h * 0.26) }]} />}</View> : l.cue ? <Txt size="heading" soft>{l.cue.lead}</Txt> : null}
          </Arrive>
        ))}
        {work && !felt ? <Txt size="lead" style={v.ask}>And how did that set feel?</Txt> : null}
      </Body>
      <View style={[v.answers, { paddingHorizontal: room.side }]}>
        <View style={room.big ? v.stack : st.row}>{answers.map((a) => <Btn key={a.id} testID={`lq2-say-${a.id}`} kind="quiet" label={a.label} onPress={a.go} style={[v.answer, room.big ? null : st.fill]} />)}</View>
        <View style={v.main}>
        {work ? <Btn testID="lq2-reps-less" kind="quiet" label="−" spoken="Fewer reps" onPress={() => act({ type: 'reps', by: -1 })} style={v.sign} /> : null}
        <Btn testID={work ? 'lq2-log' : 'lq2-begin'} label={main} style={v.done} onPress={() => { if (work) log(); else { say(line('you', s.screen === 'resume' ? 'Let us continue.' : 'Yes, let us begin.')); act({ type: 'begin' }); } }} />
        {work ? <Btn testID="lq2-reps-more" kind="quiet" label="+" spoken="More reps" onPress={() => act({ type: 'reps', by: 1 })} style={v.sign} /> : null}
        </View>
        <View style={[v.type, { borderColor: look.soft, borderRadius: look.round }]}>
          <TextInput testID="lq2-type" accessibilityLabel="Write to Coach" value={typed} onChangeText={setTyped} onSubmitEditing={send} placeholder={room.big ? 'Or write here' : work ? 'Or write, like “7 at 90”' : 'Or tell Coach something'} placeholderTextColor={look.soft} returnKeyType="send" style={[v.input, { fontFamily: look.text, color: look.ink, fontSize: Math.round(18 * Math.min(1.35, Math.max(1, fontScale))) }]} />
          <Pressable testID="lq2-send" accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={v.send}><Txt size="label" face="strong" color={look.deep}>Send</Txt></Pressable>
        </View>
      </View>
    </View>
  );
}
const v = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }, talk: { justifyContent: 'flex-end', gap: 14, paddingVertical: 12 }, theirs: { gap: 4, paddingRight: 10 }, mine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14 }, bubble: { flexShrink: 1, paddingHorizontal: 16, paddingVertical: 10 }, undo: { minHeight: 44, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end', alignSelf: 'flex-end' },
  hello: { flex: 1, minHeight: 120 }, main: { flexDirection: 'row', gap: 8 }, done: { flex: 1, paddingHorizontal: 8 }, sign: { width: 52, paddingHorizontal: 0 }, cue: { marginTop: 4 }, picture: { marginHorizontal: -10 }, ask: { marginTop: 2 }, answers: { gap: 8, paddingTop: 8 }, stack: { gap: 8 }, answer: { minHeight: 48, paddingHorizontal: 10 }, type: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, minHeight: 50 }, input: { flex: 1, minWidth: 0, fontSize: 18, paddingHorizontal: 14, minHeight: 48 }, send: { minHeight: 48, minWidth: 64, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
});
