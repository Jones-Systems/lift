// 2. Standard. The rest is the conversation: the line opens when a set is logged and closes when the next one starts, so
// nothing listens while someone lifts. Shows the first microphone question and the first question that would leave the phone.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, Heard, MicSign, PhoneAsks, SaidList, SampleLines, ServiceKeys, ServiceQuestion, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, followUp, line, needsService, openAt, reduce, understand, type Line, type LineId } from './model';
import { k, sp } from './tokens';

const LINES: readonly LineId[] = ['where', 'twelve', 'other', 'mumble', 'knee', 'dizzy'];
const REST = 90;
const clock = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
type Agreed = 'ask' | 'rests' | 'never';

export function V02({ at }: { at: string | null }) {
  const { skin, calm, short, tight } = useEnv(), talk = useTalk(openedAt(at)), { s, act, say } = talk;
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work');
  const [agreed, setAgreed] = useState<Agreed>(!at || at === 'start' || at === 'first' ? 'ask' : 'rests'), [asks, setAsks] = useState(false), [away, setAway] = useState<Line | null>(at === 'service' ? line('other') : null), [left, setLeft] = useState(REST);
  const resting = s.phase === 'rest', live = s.mic === 'on', move = MOVES[s.move];
  useScreen(`${view}-${s.phase}-${agreed}-${asks}-${away ? 'away' : s.stage}`);
  useEffect(() => { if (!resting) { setLeft(REST); return undefined; } const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearInterval(id); }, [resting, s.set]);
  const speak = (l: Line, via: 'voice' | 'tapped' | 'typed') => { if (s.stage === 'answering') talk.cut(); if (needsService(l) && s.service === 'ask') setAway(l); else say(l, via); };
  const { question } = followUp(s), listening = agreed === 'rests' && s.mic !== 'blocked';
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => { act({ type: 'restart' }); setView('work'); }}>
      <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T strong>{listening ? 'While you rest, the line is open' : 'The line stays closed during rests'}</T><T tone="soft">{listening ? 'It closes with every set.' : 'You can tap and type.'}</T><View style={b.answers}><Chip fill={skin.white} label="Open in rests" on={agreed === 'rests'} onPress={() => setAgreed('rests')} /><Chip fill={skin.white} label="Keep it closed" on={agreed === 'never'} onPress={() => setAgreed('never')} /></View></View>
      {question ? <View style={z.kept}><T tone="soft">You asked on Tuesday</T><T k="lead">“{question.said}”</T>{question.said === line('other').say ? <T>Your plan leaves a day between and puts it here, on Thursday.</T> : null}</View> : null}
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">Said while you rested</T>} right={<Sound />} /><Body><SaidList talk={talk} /></Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const open = () => { setAgreed('rests'); setAsks(true); };
  const body = away ? <ServiceQuestion question={away.say} />
    : agreed === 'ask' && resting ? (
      <Arrive style={z.ask}><T k="far">Shall I listen while you rest?</T><T k="lead">The microphone opens when a rest starts and closes with your next set. You always see which it is.</T>
        <View style={z.keys}><Btn label="Yes, in every rest" onPress={open} testID="tlc-agree" /><Btn kind="white" label="No, I’ll tap and type" onPress={() => setAgreed('never')} testID="tlc-decline" /></View></Arrive>
    ) : resting || live ? (
      <>
        <Blocked talk={talk} fill={skin.white} />
        {s.stage === 'hearing' ? <Heard talk={talk} k="far" plain /> : s.turn ? <Arrive key={s.turn.id} style={z.gap}><Heard talk={talk} k="body" /><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /><Answers talk={talk} fill={skin.white} onPick={(id) => speak(line(id, s.move), 'tapped')} /></Arrive>
          : <><T k="far">{live ? 'What’s on your mind?' : 'Anything you want to ask?'}</T><View style={z.list}>{LINES.slice(0, s.mic === 'blocked' ? 2 : short ? 3 : 5).map((id) => <Chip key={id} quote fill={skin.white} label={line(id, s.move).say} testID={`tlc-say-${id}`} onPress={() => speak(line(id, s.move), live ? 'voice' : 'tapped')} />)}</View></>}
      </>
    ) : <><T k="far">{s.phase === 'done' ? 'Three sets done.' : move.cue}</T><T k="lead" tone="soft">{s.phase === 'done' ? 'The line is closed.' : agreed === 'never' ? 'Coach is quiet. Ask by tapping when you rest.' : 'I can’t hear your set. We can talk when you rest.'}</T></>;
  return (
    <View style={b.fill}>
      <View testID="tlc-line" style={[b.fill, { backgroundColor: live ? skin.field : resting ? skin.tint : skin.paper }, ease(calm, 'background-color', 420)]}>
        <Top left={<T strong>{resting ? 'Rest' : move.name}</T>} right={<><Sound />{resting ? <T k="num" accessibilityLabel={`${left} seconds of rest left`}>{clock(left)}</T> : null}</>} />
        <View style={z.sign}><MicSign talk={talk} off={agreed === 'never' || s.phase === 'done' ? 'Mic off' : resting ? 'Mic off' : 'Mic off until you rest'} onPress={agreed === 'ask' ? undefined : () => act({ type: 'mic', on: !live })} />{live ? <T tone="soft" style={b.shrink}>until your next set</T> : null}</View>
        <Body middle={!resting && !live}>{body}</Body>
        {away ? <View style={z.service}><ServiceKeys talk={talk} fill="white" onDone={() => { const l = away; setAway(null); say(l); }} /></View> : null}
        {(resting || live) && agreed !== 'ask' && !away ? <View style={z.under}>{s.turn && !tight ? <SampleLines talk={talk} ids={LINES} label={null} fill={skin.white} onSay={(id) => speak(line(id, s.move), live ? 'voice' : 'tapped')} /> : null}<TypeBox talk={{ ...talk, type: (text) => { if (text.trim()) speak(understand(text, s.move), 'typed'); } }} style={z.type} /></View> : null}
      </View>
      <Controls talk={talk} onLog={() => { if (agreed === 'rests' && s.set < s.sets.length - 1) act({ type: 'mic', on: true }); }} onStart={() => { setAway(null); act({ type: 'mic', on: false }); }} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
      {asks ? <PhoneAsks why="So you can talk to Coach while you rest." onAllow={() => { setAsks(false); act({ type: 'mic', on: true }); }} onDeny={() => { setAsks(false); setAgreed('never'); act({ type: 'block' }); }} /> : null}
    </View>
  );
}

function openedAt(at: string | null) {
  const move = 'romanian-deadlift', rest = (from: string | null) => reduce(openAt(move, from), { type: 'log' });
  if (!at || at === 'start') return openAt(move, null);
  if (at === 'first') return rest(null);
  if (at === 'blocked') return rest('blocked');
  if (at === 'said' || at === 'later' || at === 'set') return openAt(move, at);
  const s = openAt(move, at === 'rest' || at === 'service' ? null : at); return { ...reduce(s, { type: 'log' }), mic: 'on' as const };
}

const z = StyleSheet.create({
  sign: { paddingHorizontal: k.gutter, flexDirection: 'row', alignItems: 'center', gap: sp.s12 }, ask: { gap: sp.s14 }, list: { gap: sp.s8, alignItems: 'flex-start' }, keys: { gap: sp.s8, marginTop: sp.s8 }, gap: { gap: sp.s12 },
  service: { paddingHorizontal: k.gutter, paddingVertical: sp.s10 }, under: { gap: sp.s8, paddingBottom: sp.s12 }, type: { marginHorizontal: k.gutter }, card: { padding: sp.s16, gap: sp.s10 }, kept: { gap: sp.s4, paddingHorizontal: sp.s4 },
});
