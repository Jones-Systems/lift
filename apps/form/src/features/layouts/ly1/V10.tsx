// 10. Version 1's body and answers, in glass and daylight. One person fills the screen and turns to the view each question needs;
// what you noticed stays pinned to the body as short labels, and a clear sheet lies over the floor with the answers on it.
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { compare, Dose, Flags, HurtLink, PlaceRow, ShareSheet } from './blocks';
import { Bar, Body, Btn, both, IconBtn, k_, leanOf, Levels, Pick, Plumb, Press, Rise, SeeLink, sideColor, STEEL, T, Undo, unitOf, useCounter, useFlow, useLook, type Theme } from './kit';
import { againOn, COMMON, COUNTS, countsDone, extraMinutes, findingOf, inline, LOOKS, lookOf, looksDone, MOVES, MUSCLES, nextCount, nextLook, placeWords, sideWord, spares, type LookId, type MoveId, type Side, type Step } from './model';
import type { Points } from './person/types';

export const GLASS: Theme = { ...STEEL, bg: '#e6eef4', panel: '#ffffff', tint: '#ffffffb8', press: '#ffffff', line: '#b3c5d3', dress: 'cast', main: '#28536f' };
const glass = (Platform.OS === 'web' ? { backgroundColor: '#f6fafcb3', backdropFilter: 'blur(22px) saturate(1.25)', boxShadow: '0 -1px 0 #ffffffd9 inset, 0 1px 0 #ffffff inset, 0 18px 50px #1a2f4026' } : { backgroundColor: '#f6fafcf2' }) as ViewStyle;
const BACK: Partial<Record<Step, Step>> = { count: 'look', noticed: 'count', why: 'noticed', moves: 'noticed', place: 'moves', done: 'place' };
const PIN: Record<LookId, (b: Points) => readonly [number, number]> = { head: (b) => b.ear.L, shoulders: (b) => b.shoulder.R, hips: (b) => b.hip.L, knees: (b) => b.knee.R, feet: (b) => b.ankle.L };
const TAG: Record<LookId, Partial<Record<string, string>>> = { head: { even: 'Over shoulder', forward: 'A little forward' }, shoulders: { L: 'Left higher', even: 'Level', R: 'Right higher' }, hips: { L: 'Left higher', even: 'Level', R: 'Right higher' }, knees: { L: 'Left drifts in', even: 'Over toes', R: 'Right drifts in' }, feet: { L: 'More on left', even: 'Even', R: 'More on right' } };

export function V10() {
  const f = useFlow(), { s, act, small, wide, tall, big } = f, c = useLook(), counter = useCounter();
  const [spot, setSpot] = useState<LookId>(() => nextLook(s) ?? 'shoulders'), [open, setOpen] = useState<MoveId>(s.moves[0]), [again, setAgain] = useState(0), [why, setWhy] = useState(false), [share, setShare] = useState(false), [turn, setTurn] = useState(0), [low, setLow] = useState(0);
  useEffect(() => { if (!s.moves.includes(open)) setOpen(s.moves[0]); }, [s.moves, open]);
  const look = lookOf(spot), finding = findingOf(s), next = nextCount(s), now = counter.running ?? next ?? { id: 'stand' as const, side: 'R' as const }, two = s.round === 2, looking = s.step === 'look';
  const base = looking ? (look.view === 'side' ? Math.PI / 2 : 0) : s.step === 'count' ? 0.2 : s.step === 'moves' ? (open === 'chin' ? 1.2 : Math.PI * 0.82) : finding.key === 'neck' ? 0.6 : Math.PI * 0.86, yaw = base + turn * (Math.PI / 2);
  useEffect(() => setTurn(0), [spot, s.step, open]);
  // The body stands between the title and the sheet, whatever height the sheet has.
  const free = Math.max(small ? 250 : 330, tall - low - 46 - f.bottom), pose = s.step === 'count' ? (now.id === 'stand' ? 'hipstand' : 'heel') : s.step === 'moves' ? open : 'stand';
  const answer = (a: Parameters<typeof act>[0]) => { act(a); const rest = LOOKS.find((l) => l.id !== spot && s.looks[l.id] === null); if (rest) setTimeout(() => setSpot(rest.id), f.calm ? 0 : 640); };
  const title = looking ? 'How you line up' : s.step === 'count' ? 'One leg at a time' : s.step === 'moves' ? MOVES[open].name : s.step === 'place' ? 'Where they go' : s.step === 'done' ? 'In your plan' : two ? 'Then and now' : 'What stood out';
  return (
    <View style={k_.fill}>
      <Svg width={wide} height={tall} style={StyleSheet.absoluteFill}><Defs><LinearGradient id="day" x1="0" y1="0" x2="0.35" y2="1"><Stop offset="0" stopColor="#f8fbfd" /><Stop offset="0.55" stopColor="#e9f0f5" /><Stop offset="1" stopColor="#dce7ef" /></LinearGradient></Defs><Rect width={wide} height={tall} fill="url(#day)" /></Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: f.top + 40, height: free }}>
        <Body style={k_.fill} pose={pose} play={s.step === 'moves'} again={again} mirror={s.step === 'count' ? now.side === 'L' : true} lean={s.step === 'count' ? {} : leanOf(s)} side={s.step === 'count' ? 'L' : s.step === 'moves' ? 'both' : finding.side ?? 'both'}
          lit={looking || (finding.key === 'close' && s.step !== 'moves') ? [] : s.step === 'count' ? [now.id === 'stand' ? 'hip' : 'calf'] : s.step === 'moves' ? [MOVES[open].muscle] : finding.key === 'close' ? [] : [finding.key]} shots={[{ yaw, zoom: 1.03 }]} label="You, turned to the side being looked at">
          {([b], box) => !looking || turn ? null : (
            <>
              {look.view === 'side' ? <Plumb p={b} box={box} color={c.main} /> : <Levels p={b} box={box} at={['shoulder', 'hip', 'knee']} reach={26} color={c.main} strong={spot === 'shoulders' ? 'shoulder' : spot === 'hips' ? 'hip' : spot === 'knees' ? 'knee' : null} />}
              <Svg width={box[0]} height={box[1]} style={k_.over}>{LOOKS.filter((l) => l.view === look.view).map((l) => { const [x, y] = PIN[l.id](b), right = x > box[0] / 2, end = right ? box[0] - 118 : 118; return s.looks[l.id] === null && spot !== l.id ? null : <Path key={l.id} d={`M ${x} ${y} L ${end} ${y}`} stroke={spot === l.id ? c.accent : c.main} strokeWidth={1.5} opacity={0.7} />; })}{LOOKS.filter((l) => l.view === look.view).map((l) => { const [x, y] = PIN[l.id](b); return <Circle key={l.id} cx={x} cy={y} r={spot === l.id ? 6 : 4} fill={spot === l.id ? c.accent : c.main} />; })}</Svg>
              {LOOKS.filter((l) => l.view === look.view).map((l) => { const [x, y] = PIN[l.id](b), right = x > box[0] / 2, a = s.looks[l.id]; return <Press key={l.id} onPress={() => setSpot(l.id)} label={`${l.name}${a ? `: ${TAG[l.id][a] ?? 'Couldn’t tell'}` : ''}`} accessibilityState={{ selected: spot === l.id }} testID={`ly1-spot-${l.id}`} style={[p.pin, { top: y - 24 }, right ? p.pinR : p.pinL]}><T size={16} w={1} most={1.2} style={right ? p.right : undefined}>{l.name}</T>{a ? <T size={16} most={1.2} color={a === 'even' || a === 'skip' ? c.soft : c.accent} style={right ? p.right : undefined}>{TAG[l.id][a] ?? 'Can’t tell'}</T> : null}</Press>; })}
            </>
          )}
        </Body>
      </View>
      <View style={[p.top, { paddingTop: f.top }]}>
        {BACK[s.step] ? <IconBtn icon="chevron-left" label="Back" onPress={() => { counter.cancel(); act({ type: 'step', to: BACK[s.step]! }); }} testID="ly1-back" /> : null}
        <T size={24} most={1.1} w={2} style={k_.fill} accessibilityRole="header">{title}</T>
        <IconBtn icon="rotate-cw" label="Turn the body" onPress={() => setTurn(turn + 1)} testID="ly1-turn" />
      </View>
      <View style={p.push} pointerEvents="none" />
      <View onLayout={(e) => setLow(e.nativeEvent.layout.height)} style={[p.sheet, glass, { maxHeight: big ? tall * 0.62 : tall * (small ? 0.6 : 0.56), marginBottom: Math.max(10, f.bottom - 4) }]}>
        <ScrollView contentContainerStyle={p.inner}>
          {looking ? (
            <>
              <Rise k={spot} from={6}><T size={22} w={2}>{look.ask}</T>{small ? null : <T size={16} color={c.soft}>{look.how}</T>}</Rise>
              <View style={p.answers}>{look.options.map(([a, label]) => <Pick key={a} label={label} on={s.looks[spot] === a} onPress={() => answer({ type: 'look', id: spot, answer: a })} testID={`ly1-answer-${a}`} style={p.answer} />)}</View>
              <Undo at="look" />
              {looksDone(s) === LOOKS.length ? <Btn label="Count both sides" onPress={() => act({ type: 'step', to: 'count' })} testID="ly1-next" /> : s.undo ? null : <View style={k_.between}><SeeLink />{big ? null : <T size={16} num color={c.soft}>{`${looksDone(s)} of ${LOOKS.length}`}</T>}</View>}
            </>
          ) : s.step === 'count' ? (
            <>
              <View style={k_.between}><T size={22} w={2} style={k_.shrink}>{COUNTS[now.id].name}</T><T size={16} num color={c.soft}>{`${countsDone(s)} of 4`}</T></View>
              <View style={p.pair}>{both((side: Side) => { const live = counter.running?.side === side, n = live ? counter.n : s.counts[now.id][side]; return <View key={side} style={[k_.fill, side === 'R' && p.end]}><T size={16} w={1} color={c.soft}>{`${sideWord(side)}, was ${s.before[now.id][side]}`}</T><View style={k_.base}><T size={68} num color={live ? c.ink : n === null ? c.line : sideColor(c, side)}>{n ?? '0'}</T><T size={17} color={c.soft}>{unitOf(now.id, n ?? 0)}</T></View></View>; })}</View>
              {counter.running ? <Btn kind="accent" label={`Stop ${sideWord(counter.running.side).toLowerCase()}`} onPress={counter.stop} testID="ly1-stop" /> : next ? <View style={k_.row8}><Btn label={`Start ${sideWord(next.side).toLowerCase()}`} onPress={() => counter.begin(next.id, next.side)} style={k_.fill} testID="ly1-start" /><Btn kind="quiet" label="Sample" a11y="Use sample counts" onPress={() => act({ type: 'fill' })} testID="ly1-fill" /></View> : <Btn label="What stood out" onPress={() => act({ type: 'step', to: 'noticed' })} testID="ly1-next" />}
              {small ? null : <T size={16} color={c.soft}>{COUNTS[now.id].how}</T>}
            </>
          ) : s.step === 'noticed' || s.step === 'why' ? (
            <>
              <T size={24} w={2}>{two ? compare(s).title : finding.title}</T>
              {both((side) => { const n = s.counts[finding.count][side] ?? 0; return <View key={side} style={p.bar}><T size={16} w={1} style={p.side}>{sideWord(side)}</T><View style={k_.fill}><Bar value={n} most={36} color={sideColor(c, side)} height={12} back="#ffffffb0" /></View><T size={20} num>{n}</T></View>; })}
              {why ? <Rise><T>{finding.why}</T><T size={16} color={c.soft} style={p.gap}>{COMMON}</T><Flags /></Rise> : null}
              <View style={k_.row8}>{why ? null : <Btn kind="quiet" label="Why?" onPress={() => setWhy(true)} testID="ly1-why" />}<Btn label={s.added ? 'My plan' : 'Three exercises'} onPress={() => act({ type: 'step', to: s.added ? 'done' : 'moves' })} style={k_.fill} testID="ly1-next" /></View>
              <SeeLink />
            </>
          ) : s.step === 'moves' ? (
            <>
              <View style={p.tabs}>{s.moves.map((id) => <Press key={id} onPress={() => { setOpen(id); setAgain(again + 1); }} label={MOVES[id].name} accessibilityState={{ selected: open === id }} testID={`ly1-move-${id}`} style={[p.tab, open === id && { backgroundColor: c.main }]}><T size={16} w={1} most={1.2} centre color={open === id ? c.onMain : c.ink}>{MOVES[id].short}</T></Press>)}</View>
              <Rise k={open} from={6}><T w={1}>{`${MOVES[open].cues[0]}. ${MOVES[open].cues[1]}.`}</T>{small ? null : <T size={16} color={c.soft}>{`${MUSCLES[MOVES[open].muscle].name}, ${MUSCLES[MOVES[open].muscle].latin}`}</T>}</Rise>
              <Dose id={open} /><Undo at="move" />
              <View style={k_.between}>{spares(s)[0] ? <Btn small kind="quiet" icon="repeat" label="Swap" a11y={`Swap for ${inline(spares(s)[0])}`} onPress={() => { const to = spares(s)[0]; act({ type: 'swap', from: open, to }); setOpen(to); }} testID="ly1-swap" /> : <View />}<HurtLink id={open} /></View>
              <Btn label="Choose when" onPress={() => act({ type: 'step', to: 'place' })} testID="ly1-next" />
            </>
          ) : s.step === 'place' ? <><PlaceRow /><Undo at="place" /><Undo at="added" /><Btn label="Add to my plan" onPress={() => act({ type: 'commit' })} testID="ly1-next" /></> : (
            <>
              <T size={24} w={2}>{`${s.moves.length} exercises, ${extraMinutes(s) ? `+${extraMinutes(s)} min` : 'no extra time'}`}</T><T color={c.soft}>{`${placeWords(s)}. Next check ${againOn(s)}.`}</T>
              <View style={k_.row8}><Btn small kind="quiet" label="Change" onPress={() => act({ type: 'step', to: 'moves' })} style={k_.fill} testID="ly1-change" /><Btn small kind="quiet" label="Share a page" onPress={() => setShare(true)} style={k_.fill} testID="ly1-share" /></View>
              <Btn label="Check again now" onPress={() => { setWhy(false); setSpot('head'); act({ type: 'recheck' }); }} testID="ly1-recheck" />
            </>
          )}
        </ScrollView>
      </View>
      {share ? <ShareSheet onClose={() => setShare(false)} /> : null}
    </View>
  );
}
const p = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 }, push: { flex: 1 }, sheet: { marginHorizontal: 10, borderRadius: 34, overflow: 'hidden' }, inner: { padding: 18, gap: 12 }, answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, answer: { flexGrow: 1, minWidth: '46%' },
  pin: { position: 'absolute', minHeight: 48, width: 112, justifyContent: 'center' }, pinL: { left: 20 }, pinR: { right: 20, alignItems: 'flex-end' }, right: { textAlign: 'right' }, pair: { flexDirection: 'row' }, end: { alignItems: 'flex-end' }, bar: { flexDirection: 'row', alignItems: 'center', gap: 12 }, side: { minWidth: 44 }, gap: { marginTop: 8 },
  tabs: { flexDirection: 'row', borderRadius: 26, padding: 4, backgroundColor: '#ffffffa6' }, tab: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
