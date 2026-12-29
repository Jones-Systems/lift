// 8. The mirror of version 2 on plain white, measured. One thin line crosses the whole screen at the height being asked about:
// it slides there and tilts to what you answer. Large numerals beside the body; no panels at all.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, View } from 'react-native';
import { compare, Dose, Hurt, HurtLink, PlaceRow, SwapRow } from './blocks';
import { Body, Btn, both, Icon, IconBtn, k_, leanOf, Plumb, Press, Rise, sideColor, STEEL, T, Undo, unitOf, useCounter, useFlow, useGlide, useLook, type Theme } from './kit';
import { againOn, COMMON, COUNT_IDS, COUNTS, countsDone, doseWords, extraMinutes, findingOf, inline, LOOKS, lookOf, looksDone, MOVES, MUSCLES, nextCount, nextLook, placeWords, sideWord, type Answer, type CountId, type LookId, type MoveId, type Side } from './model';
import type { Points } from './person/types';

export const WHITE: Theme = { ...STEEL, bg: '#ffffff', panel: '#f1f5f8', tint: '#e8eff4', line: '#c9d6e0', main: '#1f4058' };
const WORDS: Record<LookId, readonly (readonly [Answer, string])[]> = {
  head: [['even', 'Over shoulder'], ['forward', 'Forward']], shoulders: [['L', 'Left'], ['even', 'Level'], ['R', 'Right']], hips: [['L', 'Left'], ['even', 'Level'], ['R', 'Right']], knees: [['L', 'Left'], ['even', 'Neither'], ['R', 'Right']], feet: [['L', 'Left'], ['even', 'Even'], ['R', 'Right']],
};
const ASK: Record<LookId, string> = { head: 'Ear over shoulder?', shoulders: 'Which shoulder is higher?', hips: 'Which hip is higher?', knees: 'Which knee drifts in?', feet: 'Which side takes more weight?' };
const joint = (b: Points, id: LookId) => b[id === 'head' ? 'ear' : id === 'shoulders' ? 'shoulder' : id === 'hips' ? 'hip' : id === 'knees' ? 'knee' : 'ankle'];

/** Large numerals, set straight on the page. */
function Reading({ n, size, color, unit, right }: { n: number | string; size: number; color: string; unit?: string; right?: boolean }) {
  const c = useLook();
  return <Text allowFontScaling={false} style={[p.reading, { fontSize: size, lineHeight: Math.round(size * 1.05), color }, right && p.right]}>{n}{unit ? <Text style={[p.unit, { color: c.soft }]}>{` ${unit}`}</Text> : null}</Text>;
}
/** The line itself: it glides to a height and leans by a few degrees. */
function Line({ y, tilt, color }: { y: number; tilt: number; color: string }) {
  const { calm } = useFlow(), at = useRef(new Animated.Value(y)).current, lean = useRef(new Animated.Value(tilt)).current;
  useEffect(() => { Animated.parallel([Animated.timing(at, { toValue: y, duration: calm ? 0 : 420, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }), Animated.timing(lean, { toValue: tilt, duration: calm ? 0 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: false })]).start(); }, [y, tilt, calm, at, lean]);
  return <Animated.View style={[p.line, { backgroundColor: color, top: at, transform: [{ rotate: lean.interpolate({ inputRange: [-1, 1], outputRange: ['-3deg', '3deg'] }) }] }]} />;
}
/** Grows out from the body, to the left for the left side and to the right for the right. */
function Wing({ side, value, most, y, room, onPress, id, was }: { side: Side; value: number; most: number; y: number; room: number; onPress: () => void; id: CountId; was: number | null }) {
  const c = useLook(), { small } = useFlow(), v = useGlide(value / most, 620);
  return (
    <Press onPress={onPress} label={`${COUNTS[id].name}, ${sideWord(side).toLowerCase()}: ${value} ${unitOf(id, value)}. Count again`} testID={`ly1-redo-${id}-${side}`} style={[p.wing, { top: y - 58, width: room }, side === 'L' ? p.wingL : p.wingR]}>
      <Reading n={value} size={small ? 44 : 46} color={sideColor(c, side)} unit={unitOf(id, value)} right={side === 'R'} />
      <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: sideColor(c, side), width: v.interpolate({ inputRange: [0, 1], outputRange: [0, room - 10] }), alignSelf: side === 'L' ? 'flex-end' : 'flex-start' }} />
      <T size={16} color={c.soft}>{`was ${was}`}</T>
    </Press>
  );
}

export function V8() {
  const f = useFlow(), { s, act, small, wide } = f, c = useLook(), counter = useCounter(), [held, setHeld] = useState<LookId | null>(null), [why, setWhy] = useState(false);
  const asked = nextLook(s), look = held ?? asked, next = nextCount(s), now = counter.running ?? next, finding = findingOf(s), phase = look ? 'look' : now ? 'count' : 'read';
  const high = f.big ? 390 : small ? 384 : 560, two = s.round === 2;
  if (s.step === 'moves' || s.step === 'place' || s.step === 'done') return <Work />;
  // The answer stays on screen for a moment, so the line can be seen to tilt before it moves on.
  const answer = (id: LookId, a: Answer) => { act({ type: 'look', id, answer: a }); setHeld(id); setTimeout(() => setHeld(null), f.calm ? 120 : 620); };
  const back = () => { counter.cancel(); setWhy(false); const c2 = countsDone(s) ? [...COUNT_IDS].reverse().flatMap((id) => (['L', 'R'] as const).map((side) => ({ id, side }))).find((x) => s.counts[x.id][x.side] !== null) : null; if (c2) act({ type: 'count', ...c2, n: null }); else { const l = [...LOOKS].reverse().find((x) => s.looks[x.id] !== null); if (l) act({ type: 'look', id: l.id, answer: null }); } };
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}>
        <IconBtn icon="chevron-left" label="Back one step" bg="transparent" onPress={back} testID="ly1-back" style={looksDone(s) ? null : p.faint} />
        <T size={16} color={c.soft} style={k_.fill} centre>{phase === 'read' ? (two ? 'Dec 29 and today' : 'As in a mirror') : `${looksDone(s) + countsDone(s)} of ${LOOKS.length + 4}`}</T>
        <IconBtn icon="info" label="When to see someone" bg="transparent" onPress={f.see} testID="ly1-see" />
      </View>
      <View style={p.ask}><Rise k={`${look}${phase}${now?.id}`} from={4}><T size={small ? 24 : 28} w={2} centre>{phase === 'look' && look ? ASK[look] : phase === 'count' && now ? COUNTS[now.id].name : two ? compare(s).title : finding.title}</T></Rise></View>
      <View style={{ height: high, marginTop: 4 }}>
        <Body style={k_.fill} pose={phase === 'count' && now ? (now.id === 'stand' ? 'hipstand' : 'heel') : 'stand'} mirror={phase === 'count' && now ? now.side === 'L' : true} lean={phase === 'count' ? {} : leanOf(s)} side={phase === 'count' ? 'L' : finding.side ?? 'both'} lit={phase === 'count' && now ? [now.id === 'stand' ? 'hip' : 'calf'] : phase === 'read' && finding.key !== 'close' ? [finding.key] : []}
          shots={[{ yaw: phase === 'look' && look === 'head' ? Math.PI / 2 : phase === 'read' && finding.key !== 'neck' ? Math.PI : 0, x: 0.1, w: 0.8 }]} label="You, as in a mirror: your left is on the left">
          {([b], box) => {
            const at = look ? joint(b, look) : b.hip, y = phase === 'look' ? (at.L[1] + at.R[1]) / 2 + (look === 'feet' ? 14 : 0) : b.ankle.L[1] + 14, a = look ? s.looks[look] : null, tilt = phase === 'look' ? (a === 'L' ? 1 : a === 'R' ? -1 : 0) : 0, room = wide / 2 - (small ? 62 : 78) - 22;
            return (
              <>
                {phase === 'look' && look === 'head' ? <Plumb p={b} box={box} color={a ? c.accent : c.main} /> : phase === 'read' ? null : <Line y={y} tilt={tilt} color={a ? c.accent : c.main} />}
                {phase === 'count' && now ? both((side) => { const live = counter.running?.side === side, n = live ? counter.n : s.counts[now.id][side]; return <View key={side} style={[p.half, side === 'L' ? p.halfL : p.halfR, { top: box[1] * 0.2 }]}><T size={18} w={1} color={now.side === side ? c.ink : c.soft}>{sideWord(side)}</T><Reading n={n ?? '–'} size={live ? 92 : 64} color={live ? c.ink : n === null ? c.line : sideColor(c, side)} right={side === 'R'} /><T size={16} color={c.soft}>{`was ${s.before[now.id][side]}`}</T></View>; }) : null}
                {phase === 'read' ? COUNT_IDS.map((id) => both((side) => <Wing key={id + side} id={id} side={side} value={s.counts[id][side] ?? 0} was={s.before[id][side]} most={id === 'stand' ? 36 : 26} y={id === 'stand' ? b.hip.L[1] - (small ? 16 : 40) : b.knee.L[1] + (small ? 60 : 78)} room={room} onPress={() => act({ type: 'count', id, side, n: null })} />)) : null}
              </>
            );
          }}
        </Body>
      </View>
      <View style={[p.foot, { paddingBottom: f.bottom }]}>
        {phase === 'look' && look ? (
          <>
            <View style={p.choice}>{WORDS[look].map(([a, label]) => { const on = s.looks[look] === a; return <Press key={a} onPress={() => answer(look, a)} label={label} accessibilityState={{ selected: on }} testID={`ly1-answer-${a}`} style={[p.seg, { backgroundColor: on ? c.main : c.tint }]}><T size={18} w={1} color={on ? c.onMain : c.ink} most={1.5}>{label}</T></Press>; })}</View>
            <View style={k_.between}><T size={16} color={c.soft} style={k_.shrink}>{lookOf(look).how}</T><Btn kind="bare" label="Can’t tell" onPress={() => answer(look, 'skip')} testID="ly1-answer-skip" /></View>
          </>
        ) : phase === 'count' && now ? (
          <>
            <T size={16} color={c.soft} centre>{COUNTS[now.id].how}</T>
            {counter.running ? <Btn kind="accent" label="Stop" onPress={counter.stop} style={p.tall} testID="ly1-stop" /> : <View style={k_.row8}><Btn label={`Start ${sideWord(now.side).toLowerCase()}`} onPress={() => counter.begin(now.id, now.side)} style={[p.tall, k_.fill]} testID="ly1-begin" /><Btn kind="quiet" label="Sample" a11y="Use sample counts" onPress={() => act({ type: 'fill' })} style={p.tall} testID="ly1-fill" /></View>}
          </>
        ) : (
          <>
            {why ? <Rise><T>{finding.why}</T><T size={16} color={c.soft}>{COMMON}</T></Rise> : <Btn kind="bare" label="Why?" after="chevron-down" onPress={() => setWhy(true)} testID="ly1-why" />}
            <Btn label={s.added ? 'Back to my plan' : 'Three small exercises'} onPress={() => act({ type: 'step', to: s.added ? 'done' : 'moves' })} style={p.tall} testID="ly1-next" />
          </>
        )}
      </View>
    </View>
  );
}
/** The exercises on white: one large, the others as plain lines under it. */
function Work() {
  const f = useFlow(), { s, act, small } = f, c = useLook(), [open, setOpen] = useState<MoveId>(s.moves[0]), [again, setAgain] = useState(0), id = s.moves.includes(open) ? open : s.moves[0], m = MOVES[id];
  return (
    <View style={[k_.fill, { paddingTop: f.top }]}>
      <View style={p.top}><IconBtn icon="chevron-left" label="Back" bg="transparent" onPress={() => act({ type: 'step', to: s.step === 'done' ? 'place' : s.step === 'place' ? 'moves' : 'noticed' })} testID="ly1-back" /><T size={16} color={c.soft} style={k_.fill} centre>{s.step === 'done' ? 'In your plan' : s.step === 'place' ? 'Where they go' : `${extraMinutes({ ...s, place: 'warmup' })} minutes in all`}</T><IconBtn icon="info" label="When to see someone" bg="transparent" onPress={f.see} testID="ly1-see" /></View>
      <ScrollView contentContainerStyle={p.work}>
        <Hurt />
        {s.step === 'place' ? <><T size={28} w={2}>When will you do them?</T><PlaceRow /><Undo at="place" /><Undo at="added" /></> : s.step === 'done' ? (
          <><View style={p.sum}><Reading n={extraMinutes(s) ? `+${extraMinutes(s)}` : `${s.moves.length}`} size={small ? 96 : 128} color={c.ink} unit={extraMinutes(s) ? 'min' : 'exercises'} /></View><T size={18}>{placeWords(s)}</T><T size={18} color={c.soft}>{`Next check ${againOn(s)}`}</T>{s.moves.map((x) => <View key={x} style={p.item}><T w={1} style={k_.fill}>{MOVES[x].name}</T><T num color={c.soft} size={16}>{doseWords(s, x)}</T></View>)}</>
        ) : (
          <>
            <View style={{ height: small ? 230 : 350 }}><Body style={k_.fill} pose={id} play again={again} lit={[m.muscle]} mirror shots={[{ x: 0, w: 0.52, yaw: id === 'chin' ? 0.4 : Math.PI }, { x: 0.48, w: 0.52, yaw: Math.PI / 2 }]} label={`${m.name}, shown twice`} /><IconBtn icon="rotate-ccw" label="Show it again" onPress={() => setAgain(again + 1)} style={p.replay} testID="ly1-again" /></View>
            <Rise k={id} from={6} style={k_.gap8}><T size={28} w={2}>{m.name}</T><T>{`${m.cues[0]}. ${m.cues[1]}.`}</T><Dose id={id} /><View style={k_.wrap}><SwapRow id={id} onSwap={setOpen} /><HurtLink id={id} /></View></Rise><Undo at="move" />
            {s.moves.filter((x) => x !== id).map((x) => <Press key={x} onPress={() => setOpen(x)} label={`Show ${inline(x)}`} testID={`ly1-move-${x}`} style={p.item}><View style={k_.fill}><T w={1}>{MOVES[x].name}</T><T size={16} color={c.soft}>{MUSCLES[MOVES[x].muscle].name}</T></View><T num color={c.soft} size={16}>{doseWords(s, x)}</T><Icon name="chevron-right" size={20} color={c.soft} /></Press>)}
          </>
        )}
      </ScrollView>
      <View style={[p.foot, { paddingBottom: f.bottom }]}>{s.step === 'done' ? <View style={k_.row8}><Btn kind="quiet" label="Change" onPress={() => act({ type: 'step', to: 'moves' })} style={[p.tall, k_.fill]} testID="ly1-change" /><Btn label="Check again" onPress={() => act({ type: 'recheck' })} style={[p.tall, k_.fill]} testID="ly1-recheck" /></View> : <Btn label={s.step === 'place' ? 'Add to my plan' : 'Choose when'} onPress={() => act(s.step === 'place' ? { type: 'commit' } : { type: 'step', to: 'place' })} style={p.tall} testID="ly1-next" />}</View>
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }, faint: { opacity: 0.25 }, ask: { paddingHorizontal: 24, minHeight: 40, justifyContent: 'center' }, reading: { fontFamily: 'Bricolage700', letterSpacing: -1, fontVariant: ['tabular-nums'] }, unit: { fontFamily: 'AtkinsonNext400', fontSize: 17, letterSpacing: 0 }, right: { textAlign: 'right' },
  line: { position: 'absolute', left: -20, right: -20, height: 2 }, wing: { position: 'absolute', gap: 4, minHeight: 60 }, wingL: { left: 22, alignItems: 'flex-start' }, wingR: { right: 22, alignItems: 'flex-end' }, half: { position: 'absolute' }, halfL: { left: 24, alignItems: 'flex-start' }, halfR: { right: 24, alignItems: 'flex-end' },
  foot: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 22, paddingTop: 8, gap: 10 }, choice: { flexDirection: 'row', gap: 6 }, seg: { flex: 1, minHeight: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }, tall: { minHeight: 60, borderRadius: 30 },
  work: { paddingHorizontal: 24, gap: 12, paddingBottom: 12 }, item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 }, replay: { position: 'absolute', right: 0, bottom: 6 }, sum: { marginTop: 40 },
});
