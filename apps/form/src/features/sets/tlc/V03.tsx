// 3. Standard. Coach speaks first and asks one short thing when a set is logged. The microphone is on for eight seconds after
// a question and never otherwise. No answer is an answer: Coach leaves it blank and, after two in a row, asks less.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, Heard, IconBtn, MicSign, SaidList, SampleLines, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, followUp, feelWord, openAt, reduce, type LineId } from './model';
import { k, sp } from './tokens';

type Often = 'every' | 'new' | 'never';
const WINDOW = 8;
const SHORT = { easy: 'easy', fine: 'right', heavy: 'heavy' } as const;
const QUESTIONS: readonly (readonly [string, readonly (readonly [LineId, string])[]])[] = [
  ['How did that feel?', [['easy', 'Easy'], ['fine', 'About right'], ['heavy', 'Heavy']]],
  ['How did that feel?', [['easy', 'Easy'], ['fine', 'About right'], ['heavy', 'Heavy']]],
  ['Anything for next time?', [['same', 'Keep the weight'], ['lighter', 'Go lighter'], ['knee', 'Something hurt']]],
];
type Ask = 'none' | 'open' | 'blank' | 'mine';

export function V03({ at }: { at: string | null }) {
  const { skin, calm, short, tight } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk;
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work'), [ask, setAsk] = useState<Ask>(at === 'question' || at === 'blocked' ? 'open' : at === 'blank' ? 'blank' : at && !['start', 'often'].includes(at) ? 'mine' : 'none');
  const [left, setLeft] = useState(WINDOW), [missed, setMissed] = useState(at === 'blank' ? 1 : 0), [often, setOften] = useState<Often>('every'), [choosing, setChoosing] = useState(at === 'often');
  const live = s.mic === 'on', question = QUESTIONS[s.set], answered = s.stage !== 'idle' || !!s.turn, blocked = s.mic === 'blocked';
  useScreen(`${view}-${s.phase}-${ask}-${s.stage}-${choosing}`);
  useEffect(() => {
    if (ask !== 'open' || answered || blocked) return undefined;
    setLeft(WINDOW); act({ type: 'mic', on: true });
    const id = setInterval(() => setLeft((n) => n - 1), 1000); return () => clearInterval(id);
  }, [ask, answered, blocked, s.set, act]);
  useEffect(() => { if (ask === 'open' && !answered && left <= 0) { act({ type: 'mic', on: false }); setAsk('blank'); setMissed((n) => n + 1); } }, [ask, answered, left, act]);
  useEffect(() => { if (s.stage === 'answering' && live) act({ type: 'mic', on: false }); }, [s.stage, live, act]);
  if (view === 'later') return <Later heavy={followUp(s).heavy} onStart={(kg) => { act({ type: 'restart', kg }); setAsk('none'); setView('work'); }} />;
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">Asked and answered</T>} right={<Sound />} /><Body><SaidList talk={talk} empty="You left every question blank. That’s fine." /></Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const logged = () => { act({ type: 'rest-turn' }); if (often === 'never' || (often === 'new' && s.set !== s.sets.length - 1)) { setAsk('none'); return; } setAsk('open'); };
  const words = choosing ? (
    <Arrive style={z.gap}><T k="title">How often may I ask?</T>{([['every', 'After every set'], ['new', 'Once, at the end'], ['never', 'Not at all']] as const).map(([id, label]) => <Btn key={id} kind={often === id ? 'field' : 'white'} label={label} onPress={() => { setOften(id); setChoosing(false); setMissed(0); }} testID={`tlc-often-${id}`} />)}</Arrive>
  ) : s.stage === 'hearing' ? <Heard talk={talk} k="far" plain />
    : s.turn ? <Arrive key={s.turn.id} style={z.gap}><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /><Answers talk={talk} fill={skin.white} /><TypeBox talk={talk} /></Arrive>
      : ask === 'open' ? (
        <Arrive style={short ? z.gapShort : z.gap}><T k={short ? 'title' : 'far'}>{question[0]}</T><View style={short ? z.bigShort : z.big}>{question[1].map(([id, label]) => (
          <Pressable key={id} testID={`tlc-big-${id}`} accessibilityRole="button" accessibilityLabel={label} onPress={() => say(id, live ? 'voice' : 'tapped')} style={({ pressed }) => [z.answer, short && z.answerShort, { backgroundColor: skin.white, borderRadius: skin.radius }, pressed && b.pressed]}><T k="title">{label}</T></Pressable>
        ))}</View></Arrive>
      ) : ask === 'blank' ? (
        <Arrive style={z.gap}><T k="title">No answer is fine. I left it blank.</T>{missed >= 2 ? <T k="lead">Shall I ask only once, at the end?</T> : null}<View style={b.answers}>{missed >= 2 ? <Chip fill={skin.white} label="Yes, ask less" onPress={() => { setOften('new'); setAsk('none'); setMissed(0); }} /> : null}<Chip fill={skin.white} label="Answer it now" onPress={() => setAsk('open')} testID="tlc-answer-now" /></View></Arrive>
      ) : ask === 'mine' ? <Arrive style={z.gap}><T k="far">Your turn. Ask me.</T></Arrive>
        : <><T k="far">{s.phase === 'done' ? 'Three sets done.' : MOVES[s.move].cue}</T><T k="lead" tone="soft">{s.phase === 'done' ? 'Finish whenever you like.' : often === 'never' ? 'I won’t ask anything today.' : often === 'new' ? 'I’ll ask one thing, at the end.' : 'Log it, and I’ll ask one short thing.'}</T></>;
  return (
    <View style={b.fill}>
      <Top left={<T strong>{MOVES[s.move].name}</T>} right={<><Sound /><IconBtn icon="settings-2" label="How often Coach asks" onPress={() => setChoosing((x) => !x)} testID="tlc-often" /></>} />
      <View style={z.sets} testID="tlc-sets">{s.sets.map((r, i) => (
        <View key={i} style={[z.set, { borderBottomColor: i === s.set ? skin.main : skin.tint2 }]} accessible accessibilityLabel={`Set ${i + 1}: ${r.done ? `${r.reps} reps${r.feel ? `, ${feelWord[r.feel]}` : ''}` : 'to do'}`}><T k="small" tone="soft">{`Set ${i + 1}`}</T><T strong>{r.done ? `${r.reps}${r.feel ? `, ${SHORT[r.feel]}` : ''}` : 'to do'}</T></View>
      ))}</View>
      <Controls talk={talk} style={z.controls} onLog={logged} onStart={() => { setAsk('none'); act({ type: 'mic', on: false }); }} onFinish={() => setView('said')} />
      <View style={[b.fill, { backgroundColor: live ? skin.field : skin.tint }, ease(calm, 'background-color', 300)]}>
        <View style={z.sign}><MicSign talk={talk} on={ask === 'open' ? `Mic on, ${Math.max(0, left)} s` : 'Mic on'} off="Mic off" />{ask === 'open' || live || choosing ? null : <Btn small kind="plain" icon="mic" label="Ask Coach" onPress={() => { act({ type: 'rest-turn' }); setAsk('mine'); if (s.mic !== 'blocked') act({ type: 'mic', on: true }); }} testID="tlc-ask" />}</View>
        <Body style={short && ask === 'open' && !s.turn ? z.tight : null}><Blocked talk={talk} fill={skin.white} />{words}</Body>
        {!s.turn && (ask === 'open' || ask === 'mine') ? <View style={z.under}>{tight && ask === 'open' ? null : <SampleLines talk={talk} ids={ask === 'open' ? ['twelve', 'mumble', 'knee', 'sharp'] : ['where', 'see', 'setsLeft', 'knee', 'chest']} label={null} fill={skin.white} />}<TypeBox talk={talk} style={z.type} /></View> : null}
      </View>
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function Later({ heavy, onStart }: { heavy: boolean; onStart: (kg?: number) => void }) {
  const { skin } = useEnv(), [kg, setKg] = useState<number | null>(null);
  return (
    <Today day="Thursday" onStart={() => onStart(kg ?? undefined)}>
      {heavy ? <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T tone="soft">One question before you start</T><T k="title">{kg === null ? 'The reverse lunge felt heavy on Tuesday. Go lighter?' : kg === 8 ? 'Eight kilos today.' : 'Ten kilos again.'}</T><View style={b.answers}><Chip fill={skin.white} label="Yes, 8 kg" on={kg === 8} onPress={() => setKg(8)} /><Chip fill={skin.white} label="No, keep 10 kg" on={kg === 10} onPress={() => setKg(10)} /></View></View> : null}
    </Today>
  );
}

function opened(at: string | null) {
  const s = openAt('reverse-lunge', at === 'question' || at === 'blank' || at === 'often' ? null : at);
  return at === 'question' || at === 'blank' || at === 'blocked' ? reduce(s, { type: 'log' }) : at === 'wrote' ? { ...reduce(s, { type: 'log' }) } : s;
}

const z = StyleSheet.create({
  sets: { flexDirection: 'row', gap: sp.s10, paddingHorizontal: k.gutter, paddingTop: sp.s4 }, set: { flex: 1, borderBottomWidth: k.mark, paddingBottom: sp.s8 }, controls: { paddingBottom: sp.s14 },
  gap: { gap: sp.s12 }, gapShort: { gap: sp.s6 }, tight: { paddingVertical: sp.s2 }, big: { gap: sp.s8 }, bigShort: { gap: sp.s6 }, answerShort: { minHeight: k.target }, answer: { minHeight: k.button, justifyContent: 'center', paddingHorizontal: sp.s18 }, sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: k.gutter, paddingTop: sp.s8 },
  under: { gap: sp.s8, paddingBottom: sp.s10 }, type: { marginHorizontal: k.gutter }, card: { padding: sp.s16, gap: sp.s10 },
});
