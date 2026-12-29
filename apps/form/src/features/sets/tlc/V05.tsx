// 5. Refined. Learned from a prompter in the theatre: the talk happens before the start, not during. You agree up to three
// things out loud, each with its moment. Then the microphone is off for the whole workout and Coach says those and nothing else.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Answers, Arrive, Blocked, Body, Btn, Chip, Controls, Foot, Heard, MicSign, SaidList, SampleRow, Sound, Spoken, StopScreen, T, Today, Top, TypeBox, Unsure, aloudNow, b, ease, useEnv, useScreen, useTalk } from './kit';
import { CUES, agreed, cap, cueLine, cueOf, line, openAt, openState, reduce, told, understand, whenWord, word, type Line, type State, type Turn, type When } from './model';
import { k, sp } from './tokens';

const MOST = 3, HOLD = 3400;
/** What a loud room leaves of a sentence. */
const HALF: Line = { id: 'lastSet', say: 'Tw… kilos for the last set' };
const WHENS: readonly (readonly [When, string])[] = [['before', 'Every set'], ['last', 'Last set'], ['rest', 'When I rest']];
const isCue = (x: Turn | null) => x?.lineId === 'cue' || x?.lineId === 'lastSet';
/** What a typed sentence becomes: a warning sign or a question is answered, a weight is written, anything else is kept in the person's own words. */
export function agreeTo(text: string): Line {
  const l = understand(text, 'reverse-lunge');
  if (/\d|kilo/i.test(text) && /last|kilo|kg/i.test(text) && l.id === 'twelve') return { id: 'lastSet', say: text.trim() };
  const warns = ['chest', 'dizzy', 'sharp', 'knee', 'scratch'].includes(l.id), asks = l.id !== 'twelve' && /\?$|^(where|when|how|what|am|is|are|do|does|should|can)\b/i.test(text.trim());
  return warns || asks ? l : cueLine(text);
}

export function V05({ at }: { at: string | null }) {
  const { skin, calm, short, tight, aloud } = useEnv(), talk = useTalk(opened(at)), { s, act, say } = talk;
  const [view, setView] = useState<'agree' | 'work' | 'said' | 'later'>(at === 'said' ? 'said' : at === 'later' ? 'later' : ['set', 'quiet', 'rest'].includes(at ?? '') ? 'work' : 'agree');
  const [when, setWhen] = useState<Readonly<Record<number, When>>>({}), [open, setOpen] = useState<number | null>(null), [now, setNow] = useState<number | null>(null), [full, setFull] = useState(false), [times, setTimes] = useState<Readonly<Record<number, number>>>(at === 'said' ? { 1: 3, 2: 3, 3: 1 } : {});
  const live = s.mic === 'on', list = agreed(s), turn = s.turn, answering = !!turn && !isCue(turn) && s.stage !== 'hearing', unsure = !!turn?.reply.unsure, working = view === 'work';
  const moment = useCallback((x: Turn): When => when[x.id] ?? (x.lineId === 'lastSet' ? 'last' : cueOf({ say: x.said, n: x.n }).when), [when]);
  const last = s.set === s.sets.length - 1;
  const words = (x: Turn) => (x.lineId === 'lastSet' ? `${cap(word(s.sets[s.sets.length - 1].kg))} kilos ${working && last ? 'this time' : 'for the last set'}.` : x.reply.big);
  const due = useMemo(() => list.filter((x) => { const m = moment(x); return s.phase === 'rest' ? m === 'rest' : s.phase === 'set' && (m === 'before' || (m === 'last' && last)); }).map((x) => x.id), [list, moment, s.phase, last]), dueKey = due.join();
  useScreen(`${view}-${s.phase}-${s.set}-${list.length}-${s.stage}-${now}-${open}`);
  useEffect(() => { if (live && s.stage === 'answering' && (!isCue(turn) || unsure)) act({ type: 'mic', on: false }); }, [live, s.stage, turn, unsure, act]);
  // A fourth thing is not taken on. One of the three has to go first.
  useEffect(() => { if (turn && isCue(turn) && list.length > MOST) { act({ type: 'forget', id: turn.id }); setFull(true); } }, [turn, list.length, act]);
  // At its moment each line is said once, one after the other. Then it is quiet again. A line added later is said by itself.
  const done = useRef(new Set<string>());
  useEffect(() => {
    if (!working || !dueKey) { setNow(null); return undefined; }
    const mark = (id: number) => `${s.set}-${s.phase}-${id}`, ids = dueKey.split(',').map(Number).filter((id) => !done.current.has(mark(id))); let i = 0; if (!ids.length) { setNow(null); return undefined; } const next = () => { const id = ids[i]; i += 1; if (id === undefined) { setNow(null); clearInterval(clock); return; } done.current.add(mark(id)); setNow(id); setTimes((all) => ({ ...all, [id]: (all[id] ?? 0) + 1 })); };
    const clock = setInterval(next, HOLD); next(); return () => clearInterval(clock);
  }, [working, dueKey, s.set, s.phase]);
  useEffect(() => { if (now === null) return undefined; const id = setTimeout(() => setNow((n) => (n === now ? null : n)), HOLD + 300); return () => clearTimeout(id); }, [now]);
  useEffect(() => { const x = list.find((y) => y.id === now); if (x && aloud) aloudNow(words(x)); /* said when its moment comes, not when the words change */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [now, aloud]);
  const begin = (keep: boolean) => { act({ type: 'restart', keep }); setOpen(null); done.current.clear(); setView(keep ? 'work' : 'agree'); };
  if (view === 'later') return (
    <Today day="Thursday" start={list.length ? `Start with the same ${word(list.length)}` : 'Start workout'} onStart={() => { setTimes({}); begin(list.length > 0); }} second={list.length ? <Btn kind="quiet" label="Agree something new" onPress={() => begin(false)} testID="tlc-new" /> : undefined}>
      <View style={z.gap}><T tone="soft">{list.length ? 'What you asked me to say on Tuesday' : 'On Tuesday you asked me to say nothing.'}</T>{list.map((x) => <T key={x.id} k="title">{words(x)}</T>)}</View>
    </Today>
  );
  if (view === 'said') return (
    <><Top left={<T k="title" accessibilityRole="header">What I said</T>} right={<Sound />} />
      <Body>{list.length ? list.map((x) => <View key={x.id} style={z.kept}><T k="title">{words(x)}</T><T tone="soft">{times[x.id] ? `Said ${times[x.id] === 1 ? 'once' : times[x.id] === 2 ? 'twice' : `${word(times[x.id])} times`}, ${whenWord[moment(x)]}` : 'Its moment didn’t come this time'}</T><Btn small kind="plain" label="Don’t offer it again" onPress={() => act({ type: 'forget', id: x.id })} testID={`tlc-drop-${x.id}`} style={b.start} /></View>) : <T k="lead" tone="soft">Nothing. That’s what you asked for.</T>}
        {s.turns.some((x) => !isCue(x)) ? <SaidList talk={{ ...talk, s: { ...s, turns: s.turns.filter((x) => !isCue(x)) } }} /> : null}</Body>
      <Foot><Btn label="Done" onPress={() => setView('later')} testID="tlc-done" /></Foot></>
  );
  const stack = list.map((x) => {
    const lit = now === x.id, mine = open === x.id;
    return (
      <View key={x.id} style={z.item}>
        <Pressable testID={`tlc-cue-${x.id}`} accessibilityRole="button" accessibilityState={{ expanded: mine }} accessibilityLabel={`${words(x)} ${cap(whenWord[moment(x)])}`} onPress={() => setOpen(mine ? null : x.id)} style={({ pressed }) => [z.line, pressed && b.pressed]}>
          <T k={working ? 'far' : 'title'} tone={!working || lit || now === null ? 'ink' : 'soft'} style={[working && now !== null && !lit ? b.waiting : null, ease(calm, 'opacity', 420)]}>{words(x)}</T>
          <T tone="soft">{cap(whenWord[moment(x)])}</T>
        </Pressable>
        {mine ? <Arrive style={z.opened}><View style={b.answers}>{WHENS.map(([id, label]) => <Chip key={id} label={label} on={moment(x) === id} fill={live ? skin.white : undefined} onPress={() => setWhen((all) => ({ ...all, [x.id]: id }))} testID={`tlc-when-${id}`} />)}</View><View style={z.links}><Btn small kind="plain" label="Say it now" icon="volume-2" onPress={() => { setOpen(null); setNow(x.id); }} testID="tlc-say-now" /><Btn small kind="plain" label="Leave it out" onPress={() => { setOpen(null); act({ type: 'forget', id: x.id }); }} testID="tlc-leave-out" /></View></Arrive> : null}
      </View>
    );
  });
  // One weight for the last set: saying another takes the place of the first.
  const send = (l: Line, via: 'voice' | 'tapped' | 'typed') => { setFull(false); const old = l.id === 'lastSet' ? s.turns.find((x) => x.lineId === 'lastSet') : undefined; if (old) act({ type: 'forget', id: old.id }); say(l, via); };
  const typed = { ...talk, type: (text: string) => { if (text.trim()) send(agreeTo(text), 'typed'); } }, tell = (l: Line) => send(l, live ? 'voice' : 'tapped');
  const answer = answering ? <Arrive key={turn.id} style={z.gap}><Heard talk={talk} /><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Answers talk={talk} /><Btn small kind="plain" icon="arrow-left" label="Back" onPress={() => act({ type: 'rest-turn' })} testID="tlc-back" style={b.start} /></Arrive> : null;
  const plenty = full ? <Arrive style={z.gap}><T k="far">Three is plenty.</T><T k="lead">More than that and you stop hearing me. Leave one out first, and I’ll take the new one.</T><Btn small kind="plain" icon="arrow-left" label="Back to the three" onPress={() => setFull(false)} testID="tlc-back" style={b.start} /></Arrive> : null;
  const weight = list.some((x) => x.lineId === 'lastSet'), first = !list.length && !answering && !unsure && !full && s.stage !== 'hearing' && s.mic !== 'blocked';
  const spare = CUES.map((_, i) => i).filter((i) => !s.turns.some((x) => x.lineId === 'cue' && x.n === i));
  if (view === 'agree') return (
    <View style={b.fill}>
      <View style={[b.fill, { backgroundColor: live ? skin.field : skin.paper }, ease(calm, 'background-color', 420)]}>
        <Top left={<MicSign talk={talk} off="Mic off" />} right={<Sound />} />
        <Body>
          <Blocked talk={talk} />
          {s.stage === 'hearing' ? <Heard talk={talk} k="far" plain />
            : answer ?? (unsure ? <Arrive style={z.gap}><Heard talk={talk} /><Spoken talk={talk} more={short ? 'body' : 'lead'} /><Unsure talk={talk} /></Arrive>
              : plenty ?? <><T k={list.length ? 'lead' : 'far'} tone={list.length ? 'soft' : 'ink'}>{list.length ? 'I’ll say this, and nothing else.' : 'What shall I say while you lift?'}</T>{list.length ? <View style={z.stack}>{stack}</View> : <T k="lead" tone="soft">Up to three things, each at its moment. After that the microphone is off until you finish.</T>}{first ? <View style={z.first}><T tone="soft">Say, for example</T>{[cueLine(1), cueLine(0), line('lastSet'), HALF].slice(0, tight ? 2 : 4).map((l, i) => <Pressable key={l.say} testID={`tlc-first-${i}`} accessibilityRole="button" onPress={() => tell(l)} style={({ pressed }) => [z.line, pressed && b.pressed]}><T k="lead" quote>{`“${l.say}”`}</T></Pressable>)}</View> : null}</>)}
        </Body>
        {full || unsure || answering ? null : <View style={z.under}><SampleRow fill={live ? skin.white : undefined} lines={first ? [cueLine(3), line('knee')] : [...spare.map((i) => cueLine(i)), ...(weight ? [] : [line('lastSet'), HALF]), line('knee')]} onSay={tell} /><TypeBox talk={typed} placeholder="Or type it in your own words" style={z.type} /></View>}
      </View>
      <Foot><View style={b.rowTight}><Btn kind={live ? 'field' : 'quiet'} icon={live ? 'mic-off' : 'mic'} label={live ? 'That’s all' : 'Tell Coach'} disabled={s.mic === 'blocked'} onPress={() => { act({ type: 'rest-turn' }); setFull(false); act({ type: 'mic', on: !live }); }} testID="tlc-tell" style={b.grow} /><Btn label={list.length ? 'Start set 1' : 'Start in silence'} disabled={unsure} onPress={() => { act({ type: 'rest-turn' }); act({ type: 'mic', on: false }); setOpen(null); setView('work'); }} testID="tlc-begin" style={b.grow} /></View></Foot>
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
  return (
    <View style={b.fill}>
      <Top left={<MicSign talk={talk} off="Mic off all workout" />} right={<Sound />} />
      <Body middle={!answering && !full && open === null}>
        {answer ?? plenty ?? (list.length ? <View style={z.stackWide}>{stack}</View> : <><T k="far">{s.phase === 'done' ? 'Three sets done.' : 'I’m saying nothing.'}</T><T k="lead" tone="soft">{s.phase === 'done' ? 'Finish whenever you like.' : 'You asked for silence. Type below if you need something.'}</T></>)}
      </Body>
      <TypeBox talk={typed} placeholder={list.length < MOST ? 'Ask, or add one more thing' : 'Ask something'} style={z.typeLow} />
      <Controls slim talk={talk} onStart={() => setOpen(null)} onFinish={() => setView('said')} />
      <StopScreen talk={talk} onEnd={() => setView('said')} />
    </View>
  );
}

function opened(at: string | null): State {
  const move = 'reverse-lunge' as const, fresh = reduce(openState(move), { type: 'restart' }), idle = { turn: null, stage: 'idle' as const }, three = { ...told(fresh, cueLine(0), cueLine(1), line('lastSet')), ...idle };
  switch (at) {
    case null: case 'start': return fresh;
    case 'listening': return { ...told(fresh, cueLine(1)), ...idle, mic: 'on' };
    case 'blocked': return { ...fresh, mic: 'blocked' };
    case 'loud': return told(fresh, cueLine(1), { id: 'lastSet', say: 'Tw… kilos for the last set' });
    case 'quiet': return fresh;
    case 'rest': return reduce({ ...told(fresh, cueLine(1), cueLine(3), line('lastSet')), ...idle }, { type: 'log' });
    case 'wrote': case 'set': case 'agreed': return three;
    case 'said': case 'later': return { ...three, set: 2, phase: 'done', sets: three.sets.map((r) => ({ ...r, done: true })) };
    default: { const asked = openAt(move, at); return { ...told(fresh, line(at === 'stop' ? 'chest' : at === 'knee' ? 'knee' : 'where', move)), mic: asked.mic === 'blocked' ? 'blocked' : 'off' }; }
  }
}

const z = StyleSheet.create({
  first: { marginTop: sp.s10, gap: sp.s2 }, gap: { gap: sp.s14 }, stack: { gap: sp.s14 }, stackWide: { gap: sp.s28 }, item: { gap: sp.s4 }, line: { minHeight: k.target, justifyContent: 'center', gap: sp.s4 }, opened: { gap: sp.s4 }, links: { flexDirection: 'row', gap: sp.s24 }, kept: { gap: sp.s2, marginBottom: sp.s12 },
  under: { gap: sp.s8, paddingBottom: sp.s12 }, type: { marginHorizontal: k.gutter }, typeLow: { marginHorizontal: k.gutter, marginBottom: sp.s4 },
});
