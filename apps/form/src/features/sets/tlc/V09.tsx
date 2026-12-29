// 9. Clinical. Learned from a rowing cox: Coach does the talking and keeps the count; you only call out changes over it. The
// number fills the screen, a light tone rises and falls with the beat, and the pace you asked for is there next time.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, MicSign, SaidList, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, aloudNow, sideways, b, ease, useEnv, useScreen, useTalk } from './kit';
import { MOVES, cap, line, openAt, reduce, understand, word, type LineId } from './model';
import { k, sp } from './tokens';

type Run = Readonly<{ on: 'ready' | 'lead' | 'count' | 'check'; rep: number; beat: number; pace: number; goal: number; said: string | null }>;
const READY: Run = { on: 'ready', rep: 0, beat: 0, pace: 3, goal: 12, said: null };
/** One rep: a second up, a second held, then `pace` seconds down. */
const beats = (r: Run) => 2 + r.pace;
export function onBeat(r: Run): Run {
  if (r.on === 'lead') return r.beat <= 1 ? { ...r, on: 'count', rep: 1, beat: 0 } : { ...r, beat: r.beat - 1 };
  if (r.on !== 'count') return r;
  if (r.beat + 1 < beats(r)) return { ...r, beat: r.beat + 1 };
  return r.rep >= r.goal ? { ...r, on: 'check', beat: 0 } : { ...r, rep: r.rep + 1, beat: 0 };
}
const phaseOf = (r: Run) => (r.beat === 0 ? 'Up' : r.beat === 1 ? 'Hold' : r.beat === 2 ? 'Down' : `Down, ${word(r.beat - 1)}`);
type Call = 'slower' | 'faster' | 'more' | 'where' | 'stop';
const CALLS: readonly (readonly [Call, string])[] = [['slower', 'Slower'], ['more', 'Two more'], ['where', 'Where do I feel it?'], ['stop', 'Stop']];

export function V09({ at }: { at: string | null }) {
  const { skin, calm, short } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk, move = MOVES[s.move], { aloud } = useEnv();
  const [view, setView] = useState<'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : 'work');
  const [run, setRun] = useState<Run>(at === 'counting' || at === 'listening' || at === 'loud' ? { ...READY, on: 'count', rep: 7, beat: 2 } : at === 'check' ? { ...READY, on: 'check', rep: 9 } : READY), [loud, setLoud] = useState(at === 'loud'), latest = useRef(run); latest.current = run;
  const going = run.on === 'lead' || run.on === 'count', live = s.mic === 'on';
  useScreen(`${view}-${s.phase}-${run.on}-${s.stage}`);
  useEffect(() => { if (!going) return undefined; const id = setInterval(() => setRun((r) => onBeat(r)), 1000); return () => clearInterval(id); }, [going]);
  useEffect(() => { if (run.on === 'check') act({ type: 'mic', on: false }); }, [run.on, act]);
  useEffect(() => { if (aloud && run.on === 'count' && run.beat === 0) aloudNow(word(run.rep)); if (aloud && run.on === 'lead') aloudNow(word(run.beat)); }, [aloud, run.on, run.rep, run.beat]);
  useEffect(() => { if (!run.said) return undefined; const id = setTimeout(() => setRun((r) => ({ ...r, said: null })), 3200); return () => clearTimeout(id); }, [run.said]);
  if (view === 'later') return (
    <Today day="Thursday" onStart={() => { setRun({ ...READY, pace: run.pace }); act({ type: 'restart' }); setView('work'); }}>
      <View style={[z.card, { backgroundColor: skin.tint, borderRadius: skin.radius }]}><T tone="soft">Calf raise, your count from Tuesday</T><T k="title">{`${cap(word(run.pace))} seconds down`}</T><T>{run.pace > 3 ? 'You asked for slower. I’ll start there.' : 'I’ll start at the same pace. Say slower whenever you like.'}</T><View style={b.answers}><Chip fill={skin.white} on={run.pace === 3} label="Three seconds" onPress={() => setRun((r) => ({ ...r, pace: 3 }))} /><Chip fill={skin.white} on={run.pace === 4} label="Four seconds" onPress={() => setRun((r) => ({ ...r, pace: 4 }))} /></View></View>
    </Today>
  );
  if (view === 'said') return <><Top left={<T k="title" accessibilityRole="header">Counted and called</T>} right={<Sound />} /><Body><SaidList talk={talk} empty="Nothing was said. The sets are in your log." /></Body><Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>;
  const begin = () => { act({ type: 'rest-turn' }); setRun((r) => ({ ...READY, pace: r.pace, goal: move.reps, on: 'lead', beat: 3 })); if (s.mic !== 'blocked') act({ type: 'mic', on: true }); };
  const halt = () => setRun((r) => (r.on === 'lead' ? { ...r, on: 'ready' } : { ...r, on: 'check', rep: Math.max(1, r.beat >= 2 ? r.rep : r.rep - 1) }));
  const call = (c: Call) => {
    if (c === 'stop') halt();
    else if (c === 'where') setRun((r) => ({ ...r, said: move.where[0] }));
    else setRun((r) => { const pace = Math.min(5, Math.max(2, r.pace + (c === 'slower' ? 1 : c === 'faster' ? -1 : 0))), goal = c === 'more' ? r.goal + 2 : r.goal; return { ...r, pace, goal, beat: Math.min(r.beat, 1 + pace), said: c === 'more' ? `${cap(word(goal))}, then.` : `${cap(word(pace))} seconds down.` }; });
  };
  const typed = (text: string) => { const l = understand(text, s.move); if (['chest', 'dizzy', 'sharp', 'knee'].includes(l.id)) { setRun(READY); act({ type: 'mic', on: false }); say(l, 'typed'); } else if (going && /slow/i.test(text)) call('slower'); else if (going && /stop/i.test(text)) call('stop'); else if (going && l.id === 'where') call('where'); else { if (going) halt(); say(l, 'typed'); } };
  const urgent = (id: LineId) => { setRun(READY); act({ type: 'mic', on: false }); say(id); };
  const write = (n: number) => { setRun((r) => ({ ...READY, pace: r.pace })); say({ id: 'twelve', say: `That was ${word(n)}` }, 'tapped'); };
  const level = run.on !== 'count' || calm ? 0 : run.beat <= 1 ? 100 : Math.round(100 * (1 - (run.beat - 1) / run.pace)), rise = run.beat === 0 ? 900 : 1000;
  return (
    <View style={b.fill}>
      <View style={[b.fill, { backgroundColor: going ? skin.tint : skin.paper }]}>
        {going ? <View pointerEvents="none" style={[z.level, { height: `${level}%`, backgroundColor: skin.field }, ease(calm, 'height', rise)]} /> : null}
        <Top left={<MicSign talk={talk} off="Mic off" onPress={going && s.mic !== 'blocked' ? () => act({ type: 'mic', on: !live }) : undefined} />} right={<Sound />} />
        {going ? (
          <Pressable testID="tlc-count-pad" accessibilityRole="button" accessibilityLabel="Stop the count" onPress={halt} style={z.pad}>
            <T k="count" centre accessibilityLiveRegion="polite" testID="tlc-number">{run.on === 'lead' ? run.beat : run.rep}</T>
            <T k="far" centre>{run.said ?? (run.on === 'lead' ? 'Ready' : phaseOf(run))}</T>
            <T centre tone="soft">{loud ? 'Too loud to hear you. Touch anywhere to stop.' : `of ${run.goal}. Touch anywhere to stop.`}</T>
          </Pressable>
        ) : (
          <Body middle={!s.turn}>
            <Blocked talk={talk} />
            {run.on === 'check' ? <Arrive style={z.gap}><T k="far">{`I counted ${word(run.rep)}.`}</T><T k="lead">I keep the beat. I can’t see your reps, so you have the last word.</T><View style={z.numbers}>{[run.rep - 1, run.rep, run.rep + 1].filter((n) => n > 0).map((n) => <Btn key={n} style={b.grow} kind={n === run.rep ? 'main' : 'quiet'} label={String(n)} hint={`${n} reps`} onPress={() => write(n)} testID={`tlc-was-${n}`} />)}</View><Btn small kind="plain" icon="rotate-cw" label="Count again from one" onPress={begin} testID="tlc-recount" style={b.start} /></Arrive>
              : s.turn || s.stage === 'hearing' ? <Arrive key={s.turn?.id ?? 0} style={z.gap}><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} />{s.counting !== null ? <Btn kind="quiet" icon="circle-stop" label="Stop" onPress={talk.cut} testID="tlc-stop-count" /> : <><Answers talk={talk} /><TypeBox talk={{ ...talk, type: typed }} /><Btn small kind="plain" icon="arrow-left" label="Back to the count" onPress={() => act({ type: 'rest-turn' })} testID="tlc-back" style={b.start} /></>}</Arrive>
                : <><T k="far">{s.phase === 'done' ? 'Three sets done.' : s.phase === 'rest' ? 'Rest. I’m quiet.' : 'I’ll count. You move.'}</T>{s.phase === 'done' ? null : <T k="lead">{`${cap(word(move.reps))} reps: up, hold, ${word(run.pace)} seconds down.`}</T>}
                  {s.phase === 'set' ? <><View style={z.pace}><Chip label="Slower" onPress={() => setRun((r) => ({ ...r, pace: Math.min(5, r.pace + 1) }))} testID="tlc-slower" /><Chip label="Faster" onPress={() => setRun((r) => ({ ...r, pace: Math.max(2, r.pace - 1) }))} testID="tlc-faster" /></View><Btn label="Count me in" icon="play" onPress={begin} testID="tlc-begin" /><Btn kind="quiet" label={`Count a ${move.hold}-second hold`} onPress={() => say('count', 'tapped')} testID="tlc-hold" /></> : null}</>}
          </Body>
        )}
        {going ? <ScrollView horizontal showsHorizontalScrollIndicator={false} {...sideways} contentContainerStyle={z.calls} style={z.callRow} testID="tlc-calls">{CALLS.map(([id, label]) => <Chip key={id} quote fill={skin.white} label={label} onPress={() => call(id)} testID={`tlc-call-${id}`} />)}<Chip quote fill={skin.white} label={line('sharp').say} onPress={() => urgent('sharp')} testID="tlc-say-sharp" />{live && !loud ? <Chip fill={skin.clear} label="It’s loud here" onPress={() => setLoud(true)} testID="tlc-loud" /> : null}</ScrollView> : null}
      </View>
      <Controls slim talk={talk} onLog={() => { setRun((r) => ({ ...READY, pace: r.pace })); act({ type: 'mic', on: false }); }} onStart={() => setRun((r) => ({ ...READY, pace: r.pace }))} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function opened(at: string | null) {
  const s = openAt('calf-raise', at === 'loud' || at === 'counting' ? 'listening' : at === 'check' ? null : at);
  return at === 'rest' ? reduce(s, { type: 'rest-turn' }) : s;
}

const z = StyleSheet.create({
  level: { position: 'absolute', left: 0, right: 0, bottom: 0 }, pad: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: k.gutter, gap: sp.s4 }, gap: { gap: sp.s14 }, numbers: { flexDirection: 'row', gap: sp.s8 }, pace: { flexDirection: 'row', gap: sp.s8 },
  callRow: { flexGrow: 0 }, calls: { flexDirection: 'row', gap: sp.s8, paddingHorizontal: k.gutter, paddingBottom: sp.s12 }, card: { padding: sp.s16, gap: sp.s10 },
});
