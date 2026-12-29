// 6. Ask and answer. The whole screen is one conversation on color: a question, two or three answers, and a box to type in.
// New: say how the set felt, and the next rest gets longer or shorter. The blue gets deeper after a hard set.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Person } from './figure';
import { useFlow } from './flow';
import { Big, Daylight, Ground, PauseButton, Rise, Round, Soft, T, useType } from './kit';
import { REST, clock, did, infoOf, load, moveOf, nextOf, phaseWord, setsOf, totalSets, type Action, type State } from './model';
import { css } from './motion';
import { DoneList, Paused, doneLine } from './parts';
import { mix } from './tokens';

type Line = { id: number; who: 'coach' | 'you'; say: string };
type Answer = { say: string; do?: Action[]; ask?: 'fewer' | 'show' };

/** What the coach says when the workout moves on. */
function opening(s: State): string {
  const move = moveOf(s), next = nextOf(s), up = next ? moveOf(s, next.m) : move, side = move.side ? ' each side' : '';
  switch (s.phase) {
    case 'today': return s.short ? 'Then one set of each. That takes about 9 minutes. Shall we start?' : 'Today is legs and arms: reverse lunges, push-ups and biceps curls, two sets of each. About 18 minutes. Shall we start?';
    case 'ready': return `${s.log.length ? 'Now' : 'First,'} ${move.name.toLowerCase()}, ${move.reps}${side}${move.kg ? ` with ${s.kg} kg in each hand` : ', bodyweight'}. ${move.setUp}`;
    case 'work': return `Go ahead with set ${s.set + 1} of ${setsOf(s)}. ${move.cues[s.set % move.cues.length].say}. Tell me when you’re done.`;
    case 'rest': return `Saved ${did(s.log[s.log.length - 1])}. How did that feel?`;
    case 'done': return s.log.length === totalSets(s) ? `That was the last one. ${doneLine(s)}, all saved.${up ? '' : ''}` : `Then we stop here. ${doneLine(s)} saved.`;
  }
}
/** Reads a typed answer. Numbers are reps, then weight. Anything unclear gets an honest reply. */
export function hear(text: string, s: State): { actions: Action[]; reply?: string } {
  const say = text.toLowerCase(), n = (say.match(/\d+/g) ?? []).map(Number), has = (...w: string[]) => w.some((x) => say.includes(x));
  if (has('hurt', 'pain', 'sore')) return s.phase === 'today' || s.phase === 'done' ? { actions: [], reply: 'Then leave it for today. Nothing is lost.' } : { actions: [{ type: 'pause', on: true }], reply: 'Then stop there. I’ve paused.' };
  if (n.length && (s.phase === 'work' || s.phase === 'rest')) { const set: Action = { type: 'set', reps: n[0], ...(n[1] ? { kg: n[1] } : {}) }; return s.phase === 'work' ? { actions: [set, { type: 'log' }] } : { actions: [set], reply: `Changed. It now says ${did({ reps: n[0], kg: n[1] ?? s.log[s.log.length - 1].kg })}.` }; }
  if (has('swap', 'other', 'different', 'easier', 'knee')) return s.phase === 'ready' || s.phase === 'work' ? { actions: [{ type: 'swap' }] } : { actions: [], reply: 'I can change a movement just before you start it.' };
  if (has('undo', 'wrong', 'mistake')) return s.before ? { actions: [{ type: 'undo' }] } : { actions: [], reply: 'There’s nothing to take back right now.' };
  if (has('longer', 'more time', 'wait') && s.phase === 'rest') return { actions: [{ type: 'time', by: 30 }], reply: 'Take 30 seconds more.' };
  if (has('stop', 'finish', 'enough')) return { actions: [{ type: 'finish' }] };
  if (has('yes', 'ready', 'start', 'go', 'done', 'ok', 'next')) return { actions: [{ type: s.phase === 'today' ? 'begin' : s.phase === 'ready' ? 'go' : s.phase === 'work' ? 'log' : s.phase === 'rest' ? 'skip' : 'keep' }] };
  return { actions: [], reply: s.phase === 'work' ? 'Tell me how many you did, like “7” or “7 at 6”.' : 'I can start, change the movement, give you more rest or stop here.' };
}

export function V6() {
  const { s, act, tone, room } = useFlow(), [lines, setLines] = useState<Line[]>(() => [{ id: 0, who: 'coach', say: opening(s) }]), [text, setText] = useState(''), [ask, setAsk] = useState<Answer['ask'] | null>(null), [felt, setFelt] = useState(false), [again, setAgain] = useState(0), roll = useRef<ScrollView | null>(null), id = useRef(1), first = useRef(true), input = useType('body');
  const add = (...more: Omit<Line, 'id'>[]) => setLines((l) => [...l, ...more.map((x) => ({ ...x, id: id.current++ }))].slice(-14));
  const step = `${s.phase}/${s.m}/${s.set}/${s.short}/${s.plan[s.m]}/${s.log.length}`;
  useEffect(() => { setAsk(null); setFelt(false); if (first.current) { first.current = false; return; } add({ who: 'coach', say: opening(s) }); }, [step]);
  const move = moveOf(s), next = nextOf(s), up = next ? moveOf(s, next.m) : move, go = next?.m === s.m ? `Start set ${s.set + 2}` : `Go to ${up.name.toLowerCase()}`, swapTo = infoOf(move.other), canSwap = !s.log.some((e) => e.move === move.id) && !s.plan.includes(swapTo.id);
  const answers: Answer[] = ask === 'fewer' ? [1, 2, 3].map((n) => ({ say: String(Math.max(1, s.reps - n)), do: [{ type: 'set', reps: s.reps - n }, { type: 'log' }] }))
    : s.phase === 'today' ? [{ say: 'Yes, start', do: [{ type: 'begin' }] }, { say: s.short ? 'No, the full 18 minutes' : 'I only have 10 minutes', do: [{ type: 'short' }] }]
    : s.phase === 'ready' ? [{ say: 'I’m ready', do: [{ type: 'go' }] }, { say: 'Show me again', ask: 'show' as const }, ...(canSwap ? [{ say: `${swapTo.name} instead`, do: [{ type: 'swap' } as Action] }] : [])]
    : s.phase === 'work' ? [{ say: `Done, all ${s.reps}`, do: [{ type: 'log' }] }, { say: 'I did fewer', ask: 'fewer' }]
    : s.phase === 'rest' ? (felt ? [{ say: go, do: [{ type: 'skip' }] }, { say: '30 seconds more', do: [{ type: 'time', by: 30 }] }] : [{ say: 'Easy', do: [{ type: 'feel', how: 'easy' }] }, { say: 'About right', do: [{ type: 'feel', how: 'right' }] }, { say: 'Hard', do: [{ type: 'feel', how: 'hard' }] }])
    : [{ say: 'Back to today', do: [{ type: 'again' }] }];
  const answer = (a: Answer) => {
    add({ who: 'you', say: a.say }); if (a.ask) { setAsk(a.ask); if (a.ask === 'show') setAgain((n) => n + 1); add({ who: 'coach', say: a.ask === 'show' ? 'Here it is once more. You can turn the person with your finger.' : 'How many did you do?' }); }
    a.do?.forEach(act); const how = a.do?.[0]; if (how?.type === 'feel') { setFelt(true); add({ who: 'coach', say: `${how.how === 'hard' ? `Then rest longer, ${REST.hard} seconds.` : how.how === 'easy' ? `Then ${REST.easy} seconds is enough.` : `Good. ${REST.right} seconds, then.`} Next, ${next?.m === s.m ? `set ${s.set + 2}` : up.name.toLowerCase()}, ${load(next?.m === s.m ? s.kg : up.kg).toLowerCase()}.` }); } if (how?.type === 'time') add({ who: 'coach', say: 'Take 30 seconds more.' });
  };
  const send = () => { const said = text.trim(); if (!said) return; setText(''); const { actions, reply } = hear(said, s); add({ who: 'you', say: said }, ...(reply ? [{ who: 'coach' as const, say: reply }] : [])); actions.forEach(act); };
  const bg = s.phase === 'rest' && s.feel ? mix(tone.bg, s.feel === 'hard' ? '#6f93ab' : '#ffffff', s.feel === 'hard' ? 0.22 : s.feel === 'easy' ? 0.4 : 0) : tone.bg, last = lines.map((l) => l.who).lastIndexOf('coach');
  return (
    <Ground color={bg} style={[v.page, { paddingTop: room.top, paddingBottom: room.bottom + 10 }]}>
      <View style={v.bar}><View style={v.fill}><T role="label" color={tone.soft}>{phaseWord(s)}</T></View><Daylight /><PauseButton /></View>
      <View style={s.phase === 'done' && room.big ? null : { height: room.h * (room.big ? 0.14 : room.short ? 0.27 : 0.36) }}>
        {s.phase === 'rest' ? <View style={v.clock}><Big size={room.short ? 104 : 136} tight={1} accessibilityRole="timer">{clock(s.restLeft)}</Big></View>
          : s.phase === 'done' ? <View style={room.big ? null : v.clock}><DoneList /></View>
          : room.text > 1.3 ? null : <Person move={move.id} bg={bg} calm={room.calm} run={s.phase === 'work' ? 'hold' : 'once'} at={move.cues[s.set % move.cues.length].at} again={again} bottom={12} label={`3D person showing a ${move.name.toLowerCase()}`} />}
      </View>
      <ScrollView ref={roll} style={v.fill} contentContainerStyle={v.talk} onContentSizeChange={() => roll.current?.scrollToEnd({ animated: !room.calm })} showsVerticalScrollIndicator={false}>
        {lines.map((l, i) => l.who === 'you' ? <Rise key={l.id} style={[v.you, { backgroundColor: tone.lift }]}><T role="body">{l.say}</T></Rise>
          : <Rise key={l.id} style={i === last ? v.now : v.then}><T role={i === last ? 'head' : 'body'} size={i === last ? (room.short ? 23 : 29) : undefined} color={i === last ? tone.fg : tone.soft} accessibilityLiveRegion={i === last ? 'polite' : undefined}>{l.say}</T></Rise>)}
        {s.before ? <Soft label="Undo" icon="undo-2" spoken={`Undo. ${s.note ?? ''}`} onPress={() => act({ type: 'undo' })} testID="lg3-undo" style={v.back} /> : null}
      </ScrollView>
      <View style={v.answers}>{answers.map((a, i) => <Rise key={`${step}${ask}${felt}${a.say}`} wait={i * 70} style={ask === 'fewer' || (s.phase === 'rest' && !felt) ? v.third : undefined}><Soft label={a.say} selected={i === 0 && answers.length !== 3 || (i === 0 && s.phase === 'ready')} onPress={() => answer(a)} testID={i === 0 ? 'lg3-main' : `lg3-answer-${i}`} style={v.answer} /></Rise>)}</View>
      <View style={[v.box, { backgroundColor: tone.lift }]}>
        <TextInput value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send" accessibilityLabel="Type an answer" placeholder={s.phase === 'work' ? 'Or type it, like 7 at 6' : 'Or type an answer'} placeholderTextColor={tone.soft} style={[input, v.input, { color: tone.fg }, css({ outlineStyle: 'none' })]} testID="lg3-say" />
        <Round bare size={48} icon="send" label="Send" disabled={!text.trim()} onPress={send} testID="lg3-send" />
      </View>
      <Paused />
    </Ground>
  );
}
const v = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 20, overflow: 'hidden' }, fill: { flex: 1 }, bar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginRight: -10, gap: 4 }, clock: { flex: 1, justifyContent: 'center' }, talk: { flexGrow: 1, justifyContent: 'flex-end', gap: 12, paddingTop: 12, paddingBottom: 16 },
  you: { alignSelf: 'flex-end', maxWidth: '80%', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10 }, back: { alignSelf: 'flex-start' }, now: { paddingRight: 10 }, then: { paddingRight: 46 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, minHeight: 116, alignContent: 'flex-end', marginBottom: 12 }, answer: { minHeight: 53, borderRadius: 27, paddingHorizontal: 22 }, third: { flexGrow: 1 },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingLeft: 20, paddingRight: 4, minHeight: 56 }, input: { flex: 1, minHeight: 52, minWidth: 0 },
});
