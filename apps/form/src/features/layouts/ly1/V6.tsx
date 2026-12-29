// 6. A conversation. Coach asks, shows what it means on the body, and you tap an answer or write one. Your own replies stay in
// the talk and can be changed there. What has been found so far is one line at the top.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { compare } from './blocks';
import { Bar, Body, Btn, Icon, IconBtn, k_, leanOf, Levels, Pick, Plumb, Press, Rise, sideColor, T, Undo, unitOf, useCounter, useFlow, useLook } from './kit';
import { againOn, checked, COMMON, COUNT_IDS, COUNTS, doseWords, extraMinutes, findingOf, lineOf, inline, LOOKS, looksDone, MOVES, nextCount, nextLook, placeWords, SEE, sideWord, SIDES, spares, type Action, type Answer, type LookId, type State } from './model';

type Talk = Readonly<{ me: string; coach: string }>;
type Option = Readonly<{ label: string; id: string; onPress: () => void }>;

/** Turns what someone wrote into the same actions the buttons send. */
export function hear(text: string, s: State): Readonly<{ acts: readonly Action[]; say?: string; see?: boolean }> {
  const w = text.toLowerCase(), look = nextLook(s), next = nextCount(s), has = (...list: string[]) => list.some((x) => new RegExp(`\\b${x}`).test(w));
  if (has('pain', 'hurt', 'numb', 'tingl', 'dizz', 'ache')) return { acts: [], see: true, say: `Leave the exercises for now. ${SEE.lead}` };
  if (has('undo', 'go back')) return { acts: [{ type: 'undo' }], say: 'Put back.' };
  if (look) {
    const q = LOOKS.find((l) => l.id === look)!, a: Answer | null = has('can.t', 'cannot', 'not sure', 'unsure', 'don.t know', 'no idea') ? 'skip' : has('forward') ? 'forward' : has('left') ? 'L' : has('right') ? 'R' : has('level', 'even', 'fine', 'same', 'both', 'over', 'yes') ? 'even' : null;
    if (a && q.options.some(([o]) => o === a)) return { acts: [{ type: 'look', id: look, answer: a }] };
  } else if (next) { const n = Number.parseInt(w.replace(/\D+/g, ' ').trim(), 10); if (Number.isFinite(n)) return { acts: [{ type: 'count', ...next, n }] }; }
  if (checked(s)) {
    if (has('why', 'how come', 'normal')) return { acts: [], say: `${findingOf(s).why} ${COMMON}` };
    if (has('swap', 'different', 'instead', 'other')) { const to = spares(s)[0], from = s.moves[s.moves.length - 1]; if (to) return { acts: [{ type: 'step', to: 'moves' }, { type: 'swap', from, to }], say: `${MOVES[to].name} is in, ${inline(from)} is out.` }; }
    if (has('snack', 'lunch')) return { acts: [{ type: 'place', id: 'snack' }], say: 'As a snack, weekdays at 12:30.' };
    if (has('warm')) return { acts: [{ type: 'place', id: 'warmup' }], say: 'In your warm-ups.' };
    if (has('rest', 'between')) return { acts: [{ type: 'place', id: 'rests' }], say: 'Between your sets. No extra time.' };
  }
  return { acts: [], say: 'I didn’t catch that. Pick an answer below, or say it another way.' };
}

const Coach = ({ children, k }: { children: ReactNode; k?: string }) => <Rise k={k} style={p.coach}>{children}</Rise>;
function Me({ label, onPress, id }: { label: string; onPress?: () => void; id?: string }) {
  const c = useLook();
  return <Press disabled={!onPress} onPress={onPress ?? (() => undefined)} label={onPress ? `You said: ${label}. Change` : `You said: ${label}`} testID={id} style={[p.me, { backgroundColor: c.main }]}><T color={c.onMain}>{label}</T>{onPress ? <Icon name="pencil" size={14} color={c.onMain} /> : null}</Press>;
}

export function V6() {
  const f = useFlow(), { s, act, big } = f, c = useLook(), counter = useCounter(), list = useRef<ScrollView | null>(null);
  const [words, setWords] = useState(''), [talk, setTalk] = useState<readonly Talk[]>([]), [again, setAgain] = useState(0), [showing, setShowing] = useState(s.moves[0]);
  const look = nextLook(s), next = nextCount(s), now = counter.running ?? next, all = checked(s), finding = findingOf(s), two = s.round === 2;
  const say = (me: string, coach: string) => setTalk((t) => [...t.slice(-3), { me, coach }]), to = (step: State['step']) => act({ type: 'step', to: step });
  const send = () => { const text = words.trim(); if (!text) return; const h = hear(text, s); h.acts.forEach(act); if (h.say) say(text, h.say); if (h.see) f.see(); setWords(''); };
  const stage = look ? 'look' : now ? 'count' : s.step === 'look' || s.step === 'count' ? 'noticed' : s.step;
  useEffect(() => { const t = setTimeout(() => list.current?.scrollToEnd({ animated: !f.calm }), 90); return () => clearTimeout(t); }, [look, now?.id, now?.side, stage, talk.length, showing, f.calm]);

  const options: readonly Option[] = look ? LOOKS.find((l) => l.id === look)!.options.map(([a, label]) => ({ label, id: `ly1-answer-${a}`, onPress: () => act({ type: 'look', id: look, answer: a }) }))
    : now ? (counter.running ? [{ label: `Stop at ${counter.n}`, id: 'ly1-stop', onPress: counter.stop }] : [{ label: `Start ${sideWord(now.side).toLowerCase()}`, id: 'ly1-start', onPress: () => counter.begin(now.id, now.side) }, { label: 'Use sample numbers', id: 'ly1-fill', onPress: () => act({ type: 'fill' }) }])
      : stage === 'noticed' || stage === 'why' ? [...(stage === 'noticed' ? [{ label: 'Why is that?', id: 'ly1-why', onPress: () => to('why') }] : []), { label: s.added ? 'Back to my plan' : 'What can I do?', id: 'ly1-next', onPress: () => to(s.added ? 'done' : 'moves') }]
        : stage === 'moves' ? [{ label: 'Looks good', id: 'ly1-next', onPress: () => to('place') }, ...(spares(s)[0] ? [{ label: f.small && !big ? 'Swap it' : `${MOVES[spares(s)[0]].name} instead`, id: 'ly1-swap', onPress: () => { const x = spares(s)[0]; act({ type: 'swap', from: showing, to: x }); setShowing(x); } }] : []), { label: 'This one hurts', id: 'ly1-hurt', onPress: () => { act({ type: 'hurt', id: showing }); f.see(); } }]
          : stage === 'place' ? [{ label: 'In my warm-ups', id: 'ly1-place-warmup', onPress: () => { act({ type: 'place', id: 'warmup' }); act({ type: 'commit' }); } }, { label: 'Between sets', id: 'ly1-place-rests', onPress: () => { act({ type: 'place', id: 'rests' }); act({ type: 'commit' }); } }, { label: 'As a snack', id: 'ly1-place-snack', onPress: () => { act({ type: 'place', id: 'snack' }); act({ type: 'commit' }); } }]
            : [{ label: 'Somewhere else', id: 'ly1-change', onPress: () => to('place') }, { label: 'Take them out', id: 'ly1-remove', onPress: () => act({ type: 'remove' }) }, { label: 'Check again now', id: 'ly1-recheck', onPress: () => { setTalk([]); act({ type: 'recheck' }); } }];
  const high = big ? 260 : Math.max(178, f.tall - (look ? 478 : 520)), after = stage !== 'look' && stage !== 'count', shown = s.moves.includes(showing) ? showing : s.moves[0];
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={[p.top, { borderColor: c.line }]}>
        <View style={k_.fill}><T size={20} w={2} accessibilityRole="header">Coach</T>
          <T size={16} color={c.soft} accessibilityLiveRegion="polite">{all ? `One leg: left ${s.counts.stand.L} s, right ${s.counts.stand.R} s` : `Self-check, ${looksDone(s) + COUNT_IDS.reduce((n, id) => n + SIDES.filter((x) => s.counts[id][x] !== null).length, 0)} of ${LOOKS.length + 4}`}</T></View>
        <Btn kind="bare" label="See someone?" a11y={SEE.title} onPress={f.see} testID="ly1-see" />
      </View>
      <ScrollView ref={list} contentContainerStyle={p.list} style={k_.fill}>
        <Coach><T>{two ? 'Four weeks on. Same check, same order, so the numbers can be compared.' : 'Two minutes at a mirror. First how you line up, then how long each side holds you.'}</T></Coach>
        {LOOKS.map((l) => s.looks[l.id] === null && l.id !== look ? null : (
          <View key={l.id} style={k_.gap8}>
            <Coach><T w={l.id === look ? 1 : 0}>{l.ask}</T>{l.id === look ? <T size={16} color={c.soft}>{l.how}</T> : null}
              {l.id === look ? <View style={{ height: high }}><Body style={k_.fill} pose="stand" mirror fade lean={leanOf(s)} shots={[l.view === 'side' ? { yaw: Math.PI / 2, at: 1.36, zoom: 1.95 } : { yaw: 0, at: l.id === 'shoulders' ? 1.35 : l.id === 'hips' ? 1.02 : l.id === 'knees' ? 0.52 : 0.28, zoom: 1.8 }]} label={l.name}>{([b], box) => l.view === 'side' ? <Plumb p={b} box={box} /> : l.id === 'feet' ? null : <Levels p={b} box={box} at={[l.id === 'shoulders' ? 'shoulder' : l.id === 'hips' ? 'hip' : 'knee']} />}</Body></View> : null}</Coach>
            {s.looks[l.id] !== null ? <Me label={lineOf(s, l.id) ?? ''} id={`ly1-edit-${l.id}`} onPress={() => act({ type: 'look', id: l.id as LookId, answer: null })} /> : null}
          </View>
        ))}
        <Undo at="look" />
        {!look ? COUNT_IDS.map((id) => { const pair = s.counts[id], here = now?.id === id; return pair.L === null && pair.R === null && !here ? null : (
          <View key={id} style={k_.gap8}>
            <Coach k={id}><T w={here ? 1 : 0}>{`${COUNTS[id].name}. ${here ? `${sideWord(now!.side)} leg first.` : ''}`.replace('Left leg first', s.counts[id].R !== null ? 'Now the left leg' : 'Left leg first').replace('Right leg first', s.counts[id].L !== null ? 'Now the right leg' : 'Right leg first')}</T>
              {here ? <><T size={16} color={c.soft}>{COUNTS[id].how}</T><View style={[big ? null : p.live, { minHeight: high }]}><View style={[k_.fill, { minHeight: high }]}><Body style={k_.fill} pose={id === 'stand' ? 'hipstand' : 'heel'} mirror={now!.side === 'L'} side="L" lit={[id === 'stand' ? 'hip' : 'calf']} shots={[{ yaw: id === 'stand' ? 0.2 : 1.3, zoom: id === 'stand' ? (f.small ? 1.1 : 1.3) : 1.05 }]} label={COUNTS[id].name} /></View><View style={p.clock}><T size={72} num color={counter.running ? c.ink : c.line}>{counter.running ? counter.n : 0}</T><T color={c.soft}>{COUNTS[id].units}</T></View></View></> : null}</Coach>
            {SIDES.some((x) => pair[x] !== null) ? <Me label={SIDES.filter((x) => pair[x] !== null).map((x) => `${sideWord(x)} ${pair[x]} ${unitOf(id, pair[x]!)}`).join(', ')} id={`ly1-edit-${id}`} onPress={() => SIDES.forEach((side) => act({ type: 'count', id, side, n: null }))} /> : null}
          </View>
        ); }) : null}
        {after ? (
          <Coach k="found"><T size={22} w={2}>{two ? compare(s).title : finding.title}</T>
            {finding.gap ? SIDES.map((side) => <View key={side} style={p.row}><T w={1} style={p.side}>{sideWord(side)}</T><View style={k_.fill}><Bar value={s.counts[finding.count][side] ?? 0} most={36} color={sideColor(c, side)} height={12} /></View><T num>{`${s.counts[finding.count][side]}`}</T></View>) : null}</Coach>
        ) : null}
        {after && stage !== 'noticed' ? <><Me label={stage === 'why' ? 'Why is that?' : 'What can I do?'} />
          {stage === 'why' ? <Coach k="why"><T>{finding.why}</T><T size={16} color={c.soft}>{COMMON}</T></Coach> : <Coach k="moves"><T>{`${s.moves.length} small exercises. Tap one to see it.`}</T>
            {stage === 'moves' ? <View style={{ height: high }}><Body style={k_.fill} pose={shown} play again={again} lit={[MOVES[shown].muscle]} mirror shots={[{ w: 0.5, yaw: shown === 'chin' ? 0.4 : Math.PI * 0.85 }, { x: 0.5, w: 0.5, yaw: Math.PI / 2 }]} label={`${MOVES[shown].name}, shown twice`} /></View> : null}
            {s.moves.map((id) => <Press key={id} onPress={() => { setShowing(id); setAgain(again + 1); if (stage !== 'moves') to('moves'); }} label={`${MOVES[id].name}, ${doseWords(s, id)}`} accessibilityState={{ selected: shown === id }} testID={`ly1-move-${id}`} style={[p.move, big && p.stacked, stage === 'moves' && shown === id && { backgroundColor: c.tint }]}><View style={big ? null : k_.fill}><T w={1}>{MOVES[id].name}</T>{stage === 'moves' && shown === id ? <T size={16} color={c.soft}>{MOVES[id].cues[1]}</T> : null}</View><T size={16} num color={c.soft}>{doseWords(s, id)}</T></Press>)}<Undo at="move" /></Coach>}</> : null}
        {stage === 'place' || stage === 'done' ? <><Me label="Looks good" /><Coach k="place"><T>{`Where should they go? In a warm-up they take ${extraMinutes({ ...s, place: 'warmup' })} minutes. Between sets they take none.`}</T></Coach></> : null}
        {stage === 'done' ? <><Me label={placeWords(s)} /><Coach k={`done-${s.place}`}><T>{`Done. I’ll ask about the check again on ${againOn(s)}. If something hurts, tell me and we stop that one.`}</T></Coach></> : null}
        {talk.map((x, i) => <View key={`${i}${x.me}`} style={k_.gap8}><Me label={x.me} /><Coach><T>{x.coach}</T></Coach></View>)}
        <Undo at="place" /><Undo at="added" />
      </ScrollView>
      <View style={[p.foot, { paddingBottom: f.bottom, backgroundColor: c.panel }]}>
        <View style={k_.wrap}>{options.map((o, i) => <Press key={o.id} onPress={o.onPress} label={o.label} testID={o.id} style={[p.option, { backgroundColor: counter.running ? c.accent : i === 0 && !look && stage !== 'place' ? c.main : c.tint }]}><T w={1} color={counter.running || (i === 0 && !look && stage !== 'place') ? c.onMain : c.ink} most={1.6}>{o.label}</T></Press>)}</View>
        <View style={[p.box, { backgroundColor: c.bg }]}>
          <TextInput value={words} onChangeText={setWords} onSubmitEditing={send} placeholder={look ? 'Or say what you see' : now ? 'Or write the number' : 'Ask or tell Coach'} placeholderTextColor={c.soft} accessibilityLabel="Write to Coach" testID="ly1-say" style={[p.input, { color: c.ink, fontSize: Math.round(17 * Math.min(1.6, f.scale)) }]} />
          <IconBtn icon="send" size={20} label="Send" onPress={send} bg={words.trim() ? c.main : c.tint} color={words.trim() ? c.onMain : c.soft} testID="ly1-send" />
        </View>
      </View>
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: 22, paddingRight: 12, paddingBottom: 8 }, list: { paddingHorizontal: 18, paddingVertical: 8, gap: 10 }, coach: { gap: 8, paddingRight: 24, paddingVertical: 4 }, me: { alignSelf: 'flex-end', maxWidth: '82%', minHeight: 44, borderRadius: 22, borderBottomRightRadius: 8, paddingHorizontal: 16, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 }, live: { flexDirection: 'row', alignItems: 'center' }, clock: { flex: 1, alignItems: 'flex-start' }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 }, side: { minWidth: 44 }, move: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderRadius: 20, paddingHorizontal: 12, marginHorizontal: -12, paddingVertical: 6 },
  foot: { paddingHorizontal: 16, paddingTop: 14, gap: 12, borderTopLeftRadius: 30, borderTopRightRadius: 30 }, option: { minHeight: 48, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center', flexGrow: 1, alignItems: 'center' }, box: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingLeft: 18, paddingRight: 5, minHeight: 56 }, input: { flex: 1, minWidth: 0, minHeight: 46, fontFamily: 'AtkinsonNext400', ...({ outlineStyle: 'none' } as object) },
});
